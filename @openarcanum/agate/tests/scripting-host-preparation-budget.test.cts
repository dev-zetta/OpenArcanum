// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine with an explicitly owned host. These are accounting,
// fault-boundary and draft-lifetime tests, not Source gameplay acceptance.
import type { ScriptDefinition, ScriptHost, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: any, flow: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'scripting-host-preparation-budget.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  ;({ Engine, flow } = compiled.exports)
})
function definition(id: string, handler: (ctx: any) => any): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: { 0: handler } }
}
function fixture(definitions: ScriptDefinition[] = [], maxSteps = 1000) {
  const entries = new Map(definitions.map(value => [value.id, value])),
    off = new Map<string, boolean>(),
    messages: string[] = [],
    objects = new Map([
      ['pc', { id: 'pc', type: 'Pc', mapId: 'owned-map', location: [1, 2] as const }],
      ['npc', { id: 'npc', type: 'Npc', mapId: 'owned-map', location: [3, 4] as const }],
      ['item', { id: 'item', type: 'Food', mapId: 'owned-map', location: [3, 4] as const }],
    ])
  let lifecycle: (draft: ScriptTransactionDraft) => void = () => {}
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: id => off.get(id) ?? false,
    prepareObjectWrites(writes) {
      const previous = new Map(off)
      return {
        apply() {
          for (const value of writes) off.set(value.targetId, value.off)
        },
        rollback() {
          off.clear()
          for (const [id, value] of previous) off.set(id, value)
        },
      }
    },
    emitPresentation(effect) {
      assert.ok(effect.type === 'message')
      messages.push(effect.text)
    },
    items: {
      destroy(_id, draft) {
        lifecycle(draft)
      },
      destroyNamed() {
        throw Error('unreached named destroy')
      },
      isDestroyed() {
        return false
      },
    },
  }
  const engine = new Engine({
    host,
    maxSteps,
    seed: 17,
    resolver: { contentIdentity: 'owned-host-preparation-budget-v1', resolve: (id: string) => entries.get(id) },
  })
  return {
    engine,
    host,
    off,
    messages,
    invoke(draft: ScriptTransactionDraft, id: string) {
      return draft.invoke({ scriptId: id, attacheeId: 'npc', triggererId: 'pc', extraId: 'item', playerId: 'pc' })
    },
    setLifecycle(value: typeof lifecycle) {
      lifecycle = value
    },
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}

test('explicit trusted host preparation permits over one thousand fresh native checks and remains reversible', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let checks = 0,
    applied = 0
  try {
    const tx = f.engine.prepareHostDraft(
      (draft: ScriptTransactionDraft) => {
        for (let index = 0; index < 1500; index++)
          draft.guard(() => {
            assert.equal(draft.objectIsOff('npc'), false)
            checks++
          })
        assert.equal(Object.hasOwn(draft, 'prepareHostDraft'), false, 'the opt-in is not a script or draft capability')
        draft.setSharedFlag('owned', 1, 1)
        draft.random(1, 100)
        draft.enlist({
          apply() {
            applied++
          },
          rollback() {
            applied--
          },
        })
      },
      { scriptId: 'engine:owned-native-work', line: 0 },
    )
    assert.equal(checks, 1500)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(applied, 0)
    tx.commit()
    assert.equal(applied, 1)
    assert.equal(f.engine.snapshot().shared.flags['owned:1'], 1)
    tx.rollback()
    assert.equal(applied, 0)
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        draft.setSharedFlag('owned', 1, 1)
      }),
    )
    assert.equal(f.engine.snapshot().shared.flags['owned:1'], 1)
  } finally {
    f.engine.dispose()
  }
})

test('ordinary prepareDraft still shares the original one thousand operation budget and latches a caught exhaustion', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let first: unknown,
    completed = 0
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          try {
            for (let index = 0; index < 1001; index++)
              draft.guard(() => {
                completed++
              })
          } catch (error) {
            first = error
          }
          assert.throws(
            () => draft.gameClockMs(),
            error => error === first,
          )
        }),
      error => error === first && (error as any).code === 'SCRIPT_BUDGET',
    )
    assert.equal(completed, 1000)
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        draft.setSharedFlag('owned', 2, 1)
      }),
    )
    assert.equal(f.engine.snapshot().shared.flags['owned:2'], 1)
  } finally {
    f.engine.dispose()
  }
})

test('the fixed native host bound poisons caught exhaustion, discards staged work and names the actual host entry', () => {
  const f = fixture([definition('owned:once', () => flow.skipDefault())]),
    before = f.engine.snapshot()
  let first: unknown,
    completed = 0,
    applied = 0,
    discarded = 0
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft(
          (draft: ScriptTransactionDraft) => {
            // Leave a real previous SCR source in execution.source. Host exhaustion
            // must retain its own entry source rather than blame this last SCR line.
            f.invoke(draft, 'owned:once')
            draft.enlist({
              apply() {
                applied++
              },
              rollback() {
                applied--
              },
              discard() {
                discarded++
              },
            })
            draft.setSharedFlag('owned', 3, 1)
            try {
              for (let index = 0; index < 20001; index++)
                draft.guard(() => {
                  completed++
                })
            } catch (error) {
              first = error
            }
            assert.throws(
              () => draft.random(1, 100),
              error => error === first,
            )
          },
          { scriptId: 'engine:owned-native-bound', line: 17, operation: 'native-audit' },
        ),
      error => error === first && (error as any).code === 'HOST_BUDGET',
    )
    assert.equal(completed, 19997, 'invoke, enlist and shared flag consume the first three host operations')
    assert.deepEqual((first as any).source, {
      scriptId: 'engine:owned-native-bound',
      line: 17,
      operation: 'native-audit',
    })
    assert.equal(applied, 0)
    assert.equal(discarded, 1)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.messages, [])
  } finally {
    f.engine.dispose()
  }
})

test('real SCR line loops keep the one thousand instruction bound after substantial native host work', () => {
  let lines = 0
  const f = fixture([
      definition('owned:loop', ctx => {
        lines++
        ctx.shared.variable(0).value++
        return flow.jumpByLine(0)
      }),
    ]),
    before = f.engine.snapshot()
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          for (let index = 0; index < 1500; index++) draft.guard(() => {})
          f.invoke(draft, 'owned:loop')
        }),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.equal(lines, 1000)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.messages, [])
  } finally {
    f.engine.dispose()
  }
})

test('nested actual SCR calls share the same unchanged instruction counter inside host preparation', () => {
  let outer = 0,
    inner = 0
  const f = fixture([
      definition('owned:outer', ctx => {
        outer++
        ctx.game.call('owned:inner')
        return flow.skipDefault()
      }),
      definition('owned:inner', ctx => {
        inner++
        ctx.shared.variable(0).value++
        return flow.jumpByLine(0)
      }),
    ]),
    before = f.engine.snapshot()
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          for (let index = 0; index < 1500; index++) draft.guard(() => {})
          f.invoke(draft, 'owned:outer')
        }),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.equal(outer, 1)
    assert.equal(inner, 999)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('retained public game APIs and every nested draft guard still charge the SCR pool after a handler returned', () => {
  let retained: any,
    calls = 0,
    nested = 0,
    first: unknown
  const f = fixture(
      [
        definition('owned:retain', ctx => {
          retained = ctx
          return flow.skipDefault()
        }),
      ],
      5,
    ),
    before = f.engine.snapshot()
  f.setLifecycle(draft => {
    calls++
    draft.guard(() => {
      nested++
    })
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          f.invoke(draft, 'owned:retain')
          for (let index = 0; index < 1500; index++) draft.guard(() => {})
          try {
            for (let index = 0; index < 3; index++) retained.game.destroy(retained.extra)
          } catch (error) {
            first = error
          }
          assert.throws(
            () => draft.guard(() => {}),
            error => error === first,
          )
        }),
      error => error === first && (error as any).code === 'SCRIPT_BUDGET',
    )
    assert.equal(calls, 2)
    assert.equal(nested, 2, 'one SCR line plus two lifecycle/nested-guard pairs exhaust five steps')
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(() => retained.game.destroy(retained.extra), { code: 'EXPIRED_DRAFT' })
  } finally {
    f.engine.dispose()
  }
})

test('host accounting resumes after each SCR while repeated invocations never reset the shared SCR counter', () => {
  let lines = 0,
    retained: ScriptTransactionDraft | undefined
  const f = fixture(
      [
        definition('owned:once', () => {
          lines++
          return flow.skipDefault()
        }),
      ],
      2,
    ),
    before = f.engine.snapshot()
  try {
    const tx = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      retained = draft
      for (let index = 0; index < 1500; index++) draft.guard(() => {})
      f.invoke(draft, 'owned:once')
      for (let index = 0; index < 1500; index++) draft.guard(() => {})
      f.invoke(draft, 'owned:once')
    })
    assert.equal(lines, 2)
    assert.throws(() => retained!.guard(() => {}), { code: 'EXPIRED_DRAFT' })
    tx.rollback()
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          f.invoke(draft, 'owned:once')
          draft.guard(() => {})
          f.invoke(draft, 'owned:once')
          draft.guard(() => {})
          f.invoke(draft, 'owned:once')
        }),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.equal(lines, 4)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('trusted host preparation retains synchronous return checks and first-fault latching', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    fault = Error('owned native preparation fault')
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          draft.setSharedFlag('owned', 4, 1)
          try {
            draft.guard(() => {
              throw fault
            })
          } catch {}
          try {
            draft.guard(() => {})
          } catch {}
        }),
      error => (error as any).message.includes(fault.message),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          draft.guard(() => Promise.resolve())
        }),
      { code: 'INVALID_INVOCATION' },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        draft.setSharedFlag('owned', 4, 1)
      }),
    )
    assert.equal(f.engine.snapshot().shared.flags['owned:4'], 1)
  } finally {
    f.engine.dispose()
  }
})

function budgetParticipant(trace: string[], id: string) {
  return {
    apply() {
      trace.push('apply:' + id)
    },
    rollback() {
      trace.push('rollback:' + id)
    },
    discard() {
      trace.push('discard:' + id)
    },
  }
}

test('native engine effects inside actual public APIs share a reversible transaction without charging native checks as SCR lines', () => {
  const f = fixture([
      definition('owned:native-effect', ctx => {
        ctx.game.destroy(ctx.extra)
        return flow.skipDefault()
      }),
    ]),
    before = f.engine.snapshot()
  let checks = 0,
    applied = 0
  f.setLifecycle(draft =>
    f.engine.runNativeEffect(draft, () => {
      for (let i = 0; i < 1500; i++)
        draft.guard(() => {
          checks++
        })
      draft.enlist({
        apply() {
          applied++
        },
        rollback() {
          applied--
        },
      })
      assert.equal(Object.hasOwn(draft, 'runNativeEffect'), false)
    }),
  )
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      f.invoke(draft, 'owned:native-effect')
    })
    assert.equal(checks, 1500)
    tx.commit()
    assert.equal(applied, 1)
    tx.rollback()
    assert.equal(applied, 0)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('native effect scopes keep nested SCR loops and retained public API callbacks on the unchanged SCR budget', () => {
  let retained: any,
    lines = 0,
    nested = 0
  const f = fixture(
      [
        definition('owned:retain-native', ctx => {
          retained = ctx
          return flow.skipDefault()
        }),
        definition('owned:loop-native', () => {
          lines++
          return flow.jumpByLine(0)
        }),
      ],
      5,
    ),
    before = f.engine.snapshot()
  f.setLifecycle(draft => {
    nested++
    draft.guard(() => {})
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          f.invoke(draft, 'owned:retain-native')
          f.engine.runNativeEffect(draft, () => {
            for (let i = 0; i < 1500; i++) draft.guard(() => {})
            for (let i = 0; i < 3; i++) retained.game.destroy(retained.extra)
          })
        }),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.equal(nested, 2)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) =>
          f.engine.runNativeEffect(draft, () => {
            f.invoke(draft, 'owned:loop-native')
          }),
        ),
      { code: 'SCRIPT_BUDGET' },
    )
    assert.equal(lines, 5)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('native effect scopes share one finite host pool across entries and latch faults before retry', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let first: unknown,
    checks = 0
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          for (let pass = 0; pass < 2; pass++)
            try {
              f.engine.runNativeEffect(draft, () => {
                for (let i = 0; i < 15000; i++)
                  draft.guard(() => {
                    checks++
                  })
              })
            } catch (error) {
              first ??= error
            }
        }),
      error => error === first && (error as any).code === 'HOST_BUDGET',
    )
    assert.equal(checks, 19996)
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        f.engine.runNativeEffect(draft, () => {
          draft.setSharedFlag('owned', 5, 1)
        })
      }),
    )
  } finally {
    f.engine.dispose()
  }
})

test('native effect entry rejects foreign expired and asynchronous work and retains no scope after a caught failure', () => {
  const f = fixture(),
    other = fixture(),
    before = f.engine.snapshot()
  let saved: ScriptTransactionDraft | undefined
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      saved = draft
      assert.throws(() => other.engine.runNativeEffect(draft, () => {}), { code: 'INVALID_INVOCATION' })
    })
    tx.rollback()
    assert.throws(() => f.engine.runNativeEffect(saved, () => {}), { code: 'INVALID_INVOCATION' })
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          try {
            f.engine.runNativeEffect(draft, () => Promise.resolve())
          } catch {}
        }),
      { code: 'INVALID_INVOCATION' },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          for (let i = 0; i < 1001; i++) draft.guard(() => {})
        }),
      { code: 'SCRIPT_BUDGET' },
    )
  } finally {
    f.engine.dispose()
    other.engine.dispose()
  }
})

test('native thirty-two and retained public sixteen participants share ordered commit and reverse rollback without sharing quotas', () => {
  let retained: any
  const f = fixture([
      definition('owned:retain-participants', ctx => {
        retained = ctx
        return flow.skipDefault()
      }),
    ]),
    before = f.engine.snapshot(),
    trace: string[] = []
  f.setLifecycle(draft => draft.enlist(budgetParticipant(trace, 'script:' + trace.length)))
  try {
    const tx = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      for (let index = 0; index < 32; index++) draft.enlist(budgetParticipant(trace, 'host:' + index))
      f.invoke(draft, 'owned:retain-participants')
      let index = 0
      f.setLifecycle(actual => {
        assert.equal(actual, draft)
        actual.enlist(budgetParticipant(trace, 'script:' + index++))
      })
      for (let n = 0; n < 16; n++) retained.game.destroy(retained.extra)
    })
    assert.deepEqual(trace, [])
    tx.commit()
    const ids = [
      ...Array.from({ length: 32 }, (_, i) => 'host:' + i),
      ...Array.from({ length: 16 }, (_, i) => 'script:' + i),
    ]
    assert.deepEqual(
      trace,
      ids.map(id => 'apply:' + id),
    )
    tx.rollback()
    assert.deepEqual(trace, [
      ...ids.map(id => 'apply:' + id),
      ...ids.toReversed().map(id => 'rollback:' + id),
      ...ids.toReversed().map(id => 'discard:' + id),
    ])
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(() => retained.game.destroy(retained.extra), { code: 'EXPIRED_DRAFT' })
  } finally {
    f.engine.dispose()
  }
})

test('native participant thirty-three latches the host entry fault and discards exactly the accepted prefix in reverse', () => {
  const f = fixture([definition('owned:earlier-source', () => flow.skipDefault())]),
    before = f.engine.snapshot(),
    trace: string[] = []
  let first: unknown,
    getters = 0
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft(
          (draft: ScriptTransactionDraft) => {
            f.invoke(draft, 'owned:earlier-source')
            for (let i = 0; i < 32; i++) draft.enlist(budgetParticipant(trace, String(i)))
            try {
              draft.enlist({
                get apply() {
                  getters++
                  return () => {}
                },
                rollback() {},
                discard() {
                  trace.push('unaccepted')
                },
              })
            } catch (error) {
              first = error
            }
            assert.throws(
              () => draft.guard(() => {}),
              error => error === first,
            )
          },
          { scriptId: 'engine:owned-native-participants', line: 23, operation: 'compose-native' },
        ),
      error => error === first && (error as any).code === 'HOST_BUDGET',
    )
    assert.equal(getters, 0)
    assert.deepEqual((first as any).source, {
      scriptId: 'engine:owned-native-participants',
      line: 23,
      operation: 'compose-native',
    })
    assert.deepEqual(
      trace,
      Array.from({ length: 32 }, (_, i) => 'discard:' + (31 - i)),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        draft.enlist({ apply() {}, rollback() {} })
      }),
    )
  } finally {
    f.engine.dispose()
  }
})

test('ordinary preparation still refuses participant seventeen and keeps the original sixteen-participant cleanup', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    trace: string[] = []
  let first: unknown,
    getters = 0
  try {
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          for (let i = 0; i < 16; i++) draft.enlist(budgetParticipant(trace, String(i)))
          try {
            draft.enlist({
              get apply() {
                getters++
                return () => {}
              },
              rollback() {},
            })
          } catch (error) {
            first = error
          }
          assert.throws(
            () => draft.gameClockMs(),
            error => error === first,
          )
        }),
      error => error === first && (error as any).code === 'SCRIPT_BUDGET',
    )
    assert.equal(getters, 0)
    assert.deepEqual(
      trace,
      Array.from({ length: 16 }, (_, i) => 'discard:' + (15 - i)),
    )
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('nested SCR and retained public lifecycle participants retain sixteen slots even beside thirty-two native participants', () => {
  let retained: any,
    scriptCount = 0,
    first: unknown
  const trace: string[] = [],
    f = fixture([
      definition('owned:outer-enlists', ctx => {
        ctx.game.call('owned:inner-enlists')
        return flow.skipDefault()
      }),
      definition('owned:inner-enlists', ctx => {
        retained = ctx
        for (let i = 0; i < 8; i++) ctx.game.destroy(ctx.extra)
        return flow.skipDefault()
      }),
    ]),
    before = f.engine.snapshot()
  f.setLifecycle(draft => {
    draft.enlist(budgetParticipant(trace, 'script:' + scriptCount))
    scriptCount++
  })
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          for (let i = 0; i < 32; i++) draft.enlist(budgetParticipant(trace, 'host:' + i))
          f.invoke(draft, 'owned:outer-enlists')
          for (let i = 0; i < 8; i++) retained.game.destroy(retained.extra)
          try {
            retained.game.destroy(retained.extra)
          } catch (error) {
            first = error
          }
          assert.throws(
            () => draft.enlist({ apply() {}, rollback() {} }),
            error => error === first,
          )
        }),
      error => error === first && (error as any).code === 'SCRIPT_BUDGET',
    )
    assert.equal(scriptCount, 16)
    const ids = [
      ...Array.from({ length: 32 }, (_, i) => 'host:' + i),
      ...Array.from({ length: 16 }, (_, i) => 'script:' + i),
    ]
    assert.deepEqual(
      trace,
      ids.toReversed().map(id => 'discard:' + id),
    )
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('recursive participant getters reserve native slots before capture and cannot recurse past the finite quota', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let getters = 0,
    discarded = 0,
    first: unknown
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          const next = (): any => ({
            get apply() {
              getters++
              try {
                draft.enlist(next())
              } catch (error) {
                first ??= error
              }
              return () => {}
            },
            rollback() {},
            discard() {
              discarded++
            },
          })
          try {
            draft.enlist(next())
          } catch (error) {
            assert.equal(error, first)
          }
          assert.throws(
            () => draft.gameClockMs(),
            error => error === first,
          )
        }),
      error => error === first && (error as any).code === 'HOST_BUDGET',
    )
    assert.equal(getters, 32)
    assert.equal(discarded, 32, 'every completed outer capture is discarded while the first fault unwinds')
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        for (let i = 0; i < 32; i++) draft.enlist({ apply() {}, rollback() {} })
      }),
    )
  } finally {
    f.engine.dispose()
  }
})

test('participant bind reentry keeps its original public origin and reserves the last script slot', () => {
  let retained: any,
    first: unknown,
    binds = 0
  const trace: string[] = [],
    f = fixture([
      definition('owned:retained-bind', ctx => {
        retained = ctx
        return flow.skipDefault()
      }),
    ]),
    before = f.engine.snapshot()
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          f.invoke(draft, 'owned:retained-bind')
          for (let i = 0; i < 31; i++) draft.enlist(budgetParticipant(trace, 'host:' + i))
          f.setLifecycle(actual => {
            actual.enlist(budgetParticipant(trace, 'script:' + trace.length))
          })
          for (let i = 0; i < 15; i++) retained.game.destroy(retained.extra)
          const apply = function () {}
          Object.defineProperty(apply, 'bind', {
            get() {
              binds++
              try {
                retained.game.destroy(retained.extra)
              } catch (error) {
                first = error
              }
              return Function.prototype.bind
            },
          })
          f.setLifecycle(actual =>
            actual.enlist({
              apply,
              rollback() {},
              discard() {
                trace.push('captured-outer')
              },
            }),
          )
          // This real public lifecycle call owns slot sixteen while .bind tries
          // another public lifecycle call. The spare native slot is unavailable.
          try {
            retained.game.destroy(retained.extra)
          } catch (error) {
            assert.equal(error, first)
          }
        }),
      error => error === first && (error as any).code === 'SCRIPT_BUDGET',
    )
    assert.equal(binds, 1)
    assert.equal(trace.length, 47)
    assert.equal(trace[0], 'captured-outer')
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})

test('physical attachment proofs use the original pool after native thirty-two and remain valid through post-revocation snapshot review', () => {
  let retained: any,
    scriptCount = 0
  const f = fixture([
      definition('owned:install-proof', ctx => {
        ctx.game.changeScript(ctx.attachee, 1, 'owned:proof-hook')
        return flow.skipDefault()
      }),
      definition('owned:proof-hook', () => flow.skipDefault()),
      definition('owned:retain-proof', ctx => {
        retained = ctx
        return flow.skipDefault()
      }),
    ]),
    trace: string[] = []
  ;(f.host as any).attachmentSlot = (object: any, point: number) => ({
    id: object.id + '#' + point,
    initial: { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
    validate() {
      assert.equal(object.id, 'npc')
    },
  })
  try {
    f.setLifecycle(actual => {
      actual.enlist(budgetParticipant(trace, 'script:' + scriptCount++))
    })
    const installed = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      for (let i = 0; i < 32; i++) draft.enlist(budgetParticipant(trace, 'host:' + i))
      f.invoke(draft, 'owned:install-proof')
    })
    commit(installed)
    assert.equal(f.engine.binding('npc#1').scriptId, 'owned:proof-hook')
    trace.length = 0
    const tx = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      for (let i = 0; i < 32; i++) draft.enlist(budgetParticipant(trace, 'host:' + i))
      // Snapshot validation must capture the existing optional slot AFTER the
      // draft is revoked, using the remaining original quota rather than native.
      f.invoke(draft, 'owned:retain-proof')
      for (let i = 0; i < 15; i++) retained.game.destroy(retained.extra)
    })
    commit(tx)
    assert.equal(scriptCount, 15)
    assert.equal(f.engine.binding('npc#1').scriptId, 'owned:proof-hook')
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          for (let i = 0; i < 32; i++) draft.enlist({ apply() {}, rollback() {} })
          f.invoke(draft, 'owned:retain-proof')
          for (let i = 0; i < 16; i++) retained.game.destroy(retained.extra)
        }),
      { code: 'SCRIPT_BUDGET' },
    )
  } finally {
    f.engine.dispose()
  }
})

test('duplicate identity and a throwing participant getter preserve first-fault identity and discard only completed captures', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    trace: string[] = [],
    participant = budgetParticipant(trace, 'one'),
    fault = Error('owned participant capture failed')
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          draft.enlist(participant)
          draft.enlist(participant)
        }),
      { code: 'INVALID_EFFECT' },
    )
    assert.deepEqual(trace, ['discard:one'])
    trace.length = 0
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          draft.enlist(participant)
          try {
            draft.enlist({
              get apply(): () => void {
                throw fault
              },
              rollback() {},
              discard() {
                trace.push('unaccepted')
              },
            })
          } catch (error) {
            assert.equal((error as Error).message.includes(fault.message), true)
          }
          draft.gameClockMs()
        }),
      error => (error as Error).message.includes(fault.message),
    )
    assert.deepEqual(trace, ['discard:one'])
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
