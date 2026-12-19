// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ScriptEngine/host contract only. No Source admission, world adapter,
// speech styling, playback or audience implementation is supplied here.
import type {
  ScriptDefinition,
  ScriptFloatingSpeechRequest,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptTransactionDraft,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let assertSpeechRequest: typeof import('../dist-types/shared/scripting/ScriptEngine').assertScriptFloatingSpeechRequest
let api: typeof import('../dist-types/shared/scripting/ScriptApi')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine,assertScriptFloatingSpeechRequest as assertSpeechRequest} from './shared/scripting/ScriptEngine';export * as api from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-floating-speech-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const file = __filename + '.bundle.cjs',
    compiled = new Module(file, module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  compiled.filename = file
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, file)
  ;({ Engine, api, assertSpeechRequest } = compiled.exports)
})
interface Speech {
  scriptId: string
  line: number
  targetId: string | null
}
function fixture(initial: ServerHandler, missing = false) {
  let handler = initial,
    records: Speech[] = [],
    selected = ['b', 'a', 'b'],
    discards = 0,
    applies = 0
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['a', { id: 'a', type: 'Npc' }],
    ['b', { id: 'b', type: 'Npc' }],
  ])
  const pending = new WeakMap<ScriptTransactionDraft, { before: Speech[]; after: Speech[] }>()
  const requests: ScriptFloatingSpeechRequest[] = [],
    published: Speech[] = [],
    messages: string[] = [],
    trace: string[] = [],
    producers: number[] = []
  let engine: InstanceType<typeof Engine>
  const stage = (request: ScriptFloatingSpeechRequest, line: number, targets: readonly (ScriptObject | null)[]) => {
    engine.assertDraft(request.draft)
    if (!targets.length) return
    let candidate = pending.get(request.draft)
    if (!candidate) {
      candidate = { before: records, after: [...records] }
      pending.set(request.draft, candidate)
      const saved = candidate
      let applied = false
      request.draft.enlist({
        apply() {
          assert.equal(records === saved.before, true, 'speech baseline')
          records = saved.after
          applied = true
          applies++
        },
        rollback() {
          if (applied) {
            assert.equal(records === saved.after, true, 'speech candidate')
            records = saved.before
            applied = false
          }
        },
        discard() {
          pending.delete(request.draft)
          discards++
        },
        publish() {
          published.push(...saved.after.slice(saved.before.length))
        },
      })
    }
    for (const target of targets)
      candidate.after.push({ scriptId: request.scriptId, line, targetId: target?.id ?? null })
  }
  const resolveAndStage = (request: ScriptFloatingSpeechRequest) =>
    stage(request, request.resolveLine(), request.resolveTargets())
  let dispatch: (request: ScriptFloatingSpeechRequest) => unknown = resolveAndStage
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    select(selector) {
      trace.push('producer:' + selector)
      producers.push(selector)
      return selected.map(id => objects.get(id)!)
    },
    emitPresentation: effect => {
      assert.ok(effect.type === 'message')
      messages.push(effect.text)
    },
  }
  if (!missing)
    host.floatingSpeech = {
      floatLine(request) {
        requests.push(request)
        return dispatch(request) as void
      },
    }
  const definition: ScriptDefinition = {
    id: 'speech:main',
    name: 'Owned floating speech',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        return handler(ctx)
      },
    },
  }
  engine = new Engine({
    host,
    resolver: {
      contentIdentity: 'owned-floating-speech-sdk-v1',
      resolve: id => (id === definition.id ? definition : undefined),
    },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const invocation: ScriptInvocation = {
    scriptId: definition.id,
    attachmentPoint: 9,
    triggererId: 'pc',
    attacheeId: 'a',
    extraId: 'b',
    playerId: 'pc',
  }
  return {
    engine,
    host,
    invocation,
    objects,
    requests,
    published,
    messages,
    trace,
    producers,
    stage,
    resolveAndStage,
    prepare: (overrides: Partial<ScriptInvocation> = {}) => engine.prepare({ ...invocation, ...overrides }),
    setHandler(value: ServerHandler) {
      handler = value
    },
    setDispatch(value: typeof dispatch) {
      dispatch = value
    },
    setSelected(value: string[]) {
      selected = value
    },
    rows: () => records.map(row => ({ ...row })),
    get discards() {
      return discards
    },
    get applies() {
      return applies
    },
  }
}
function fault(code: string) {
  return (error: unknown) => {
    const value = error as {
      code?: string
      source?: { scriptId?: string; line?: number; operation?: string; opcode?: number }
    }
    return (
      value.code === code &&
      value.source?.scriptId === 'speech:main' &&
      value.source.line === 17 &&
      value.source.operation === 'floatLine' &&
      value.source.opcode === 23
    )
  }
}
const nilInvocation = { triggererId: null, attacheeId: null, extraId: null, playerId: null } as const

test('Source host authentication accepts only its engine’s current exact synchronous speech request', () => {
  const f = fixture(ctx => {
      ctx.at(17)
      ctx.game.actions.floatLine(400, ctx.attachee)
    }),
    other = fixture(() => {})
  f.setDispatch(request => {
    assert.doesNotThrow(() => assertSpeechRequest(f.engine, request))
    assert.throws(() => assertSpeechRequest(other.engine, request), { code: 'INVALID_INVOCATION' })
    assert.throws(() => assertSpeechRequest(f.engine, Object.freeze({ ...request })), { code: 'INVALID_INVOCATION' })
    f.resolveAndStage(request)
  })
  const tx = f.prepare()
  assert.throws(() => assertSpeechRequest(f.engine, f.requests[0]!), { code: 'INVALID_INVOCATION' })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.published, [{ scriptId: 'speech:main', line: 400, targetId: 'a' }])
  f.engine.dispose()
  other.engine.dispose()
})

test('SCR23 gives the real host exact frozen context and lazy native operand ordering without premature publication', () => {
  let f: ReturnType<typeof fixture>, retained: ScriptFloatingSpeechRequest | undefined
  f = fixture(ctx => {
    ctx.at(17)
    const line = {
      kind: 'number-reference',
      get value() {
        f.trace.push('line')
        return 400
      },
    } as const
    ctx.game.actions.floatLine(
      () => line,
      () => {
        f.trace.push('targets')
        return ctx.game.select(8)
      },
    )
    ctx.ui.message('committed')
    return api.flow.skipDefault()
  })
  f.setDispatch(request => {
    retained = request
    f.engine.assertDraft(request.draft)
    assert.equal(request.scriptId, 'speech:main')
    assert.deepEqual(request.invocation, f.invocation)
    assert.deepEqual(request.source, { scriptId: 'speech:main', line: 17, operation: 'floatLine', opcode: 23 })
    assert.equal(
      Object.isFrozen(request) && Object.isFrozen(request.invocation) && Object.isFrozen(request.source),
      true,
    )
    f.trace.push('guard', 'first-PC')
    const line = request.resolveLine(),
      targets = request.resolveTargets()
    assert.equal(line, 400)
    assert.equal(Object.isFrozen(targets) && targets.every(Object.isFrozen), true)
    assert.deepEqual(
      targets.map(target => target?.id),
      ['b', 'a', 'b'],
    )
    f.trace.push('stage')
    f.stage(request, line, targets)
  })
  const tx = f.prepare()
  assert.ok(retained)
  assert.deepEqual(f.trace, ['guard', 'first-PC', 'line', 'targets', 'producer:8', 'stage'])
  assert.deepEqual(f.rows(), [])
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
  tx.commit()
  assert.deepEqual(
    f.rows().map(row => [row.line, row.targetId]),
    [
      [400, 'b'],
      [400, 'a'],
      [400, 'b'],
    ],
  )
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
  tx.flushEffects()
  tx.flushEffects()
  assert.equal(f.published.length, 3)
  assert.deepEqual(f.messages, ['committed'])
})

test('host early guards and missing first-PC return without evaluating lazy line or target operands', () => {
  for (const guard of ['no-callback', 'no-script', 'no-first-PC']) {
    let reads = 0
    const f = fixture(ctx => {
      ctx.at(17)
      ctx.game.actions.floatLine(
        () => {
          reads++
          throw Error('unreached line')
        },
        () => {
          reads++
          throw Error('unreached targets')
        },
      )
    })
    f.setDispatch(() => {
      f.trace.push(guard)
    })
    f.prepare().commit()
    assert.equal(reads, 0)
    assert.deepEqual(f.trace, [guard])
    assert.deepEqual(f.producers, [])
    assert.deepEqual(f.rows(), [])
  }
})

test('resolved targets preserve all scalar nil selectors, ordered duplicates and empty quantified producers', () => {
  for (const selector of [0, 1, 10, 11, 12, 21]) {
    const f = fixture(ctx => {
      ctx.at(17)
      ctx.game.actions.floatLine(400, () => ctx.game.select(selector))
    })
    f.prepare(nilInvocation).commit()
    assert.deepEqual(f.rows(), [{ scriptId: 'speech:main', line: 400, targetId: null }])
    assert.deepEqual(f.producers, [])
  }
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.floatLine(400, ctx.attachee)
    ctx.game.actions.floatLine(401, null)
    ctx.game.actions.floatLine(402, () => ctx.game.select(2))
    ctx.game.actions.floatLine(403, () => ctx.game.select(3))
  })
  f.setSelected([])
  f.prepare().commit()
  assert.deepEqual(
    f.rows().map(row => [row.line, row.targetId]),
    [
      [400, 'a'],
      [401, null],
    ],
  )
  assert.deepEqual(f.producers, [2, 3])
})

test('SCR23 enforces its bounded target result and refuses compound nullable-tail selectors without changing other producers', () => {
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.floatLine(400, () => ctx.game.select(8))
  })
  f.setSelected(Array.from({ length: 100 }, () => 'a'))
  f.prepare().commit()
  assert.equal(f.rows().length, 100)
  const large = fixture(ctx => {
      ctx.at(17)
      ctx.game.actions.floatLine(400, () => ctx.game.select(8))
    }),
    before = large.engine.snapshot()
  large.setSelected(Array.from({ length: 101 }, () => 'a'))
  assert.throws(() => large.prepare(), fault('INVALID_OPERAND'))
  assert.deepEqual(large.engine.snapshot(), before)
  assert.deepEqual(large.rows(), [])
  for (const selector of [13, 14]) {
    const blocked = fixture(ctx => {
        ctx.at(17)
        try {
          ctx.game.actions.floatLine(400, () => ctx.game.select(selector))
        } catch {}
      }),
      snapshot = blocked.engine.snapshot()
    assert.throws(() => blocked.prepare(), fault('UNSUPPORTED_SELECTOR'))
    assert.deepEqual(blocked.engine.snapshot(), snapshot)
    assert.deepEqual(blocked.rows(), [])
  }
})

test('missing host faults before operand resolution and poisons caught SCR23 failure', () => {
  let reads = 0
  const f = fixture(ctx => {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.at(17)
      try {
        ctx.game.actions.floatLine(
          () => {
            reads++
            return 400
          },
          () => {
            reads++
            return null
          },
        )
      } catch {}
    }, true),
    before = f.engine.snapshot()
  assert.throws(() => f.prepare(), fault('UNSUPPORTED_OPERATION'))
  assert.equal(reads, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.rows(), [])
  assert.deepEqual(f.messages, [])
})

test('host faults and nonvoid or asynchronous results roll back staged work with exact SCR23 diagnostics', async () => {
  const modes = [
    () => null,
    () => false,
    () => 0,
    () => ({}),
    () => Promise.resolve(),
    () => Promise.reject(Error('owned asynchronous speech')),
    () => {
      throw Error('owned floating speech fault')
    },
  ]
  for (const [index, result] of modes.entries()) {
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.ui.message('discarded')
      ctx.at(17)
      try {
        ctx.game.actions.floatLine(400, ctx.attachee)
      } catch {}
    })
    f.setDispatch(request => {
      f.resolveAndStage(request)
      return result()
    })
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare(), fault(index === modes.length - 1 ? 'SCRIPT_FAILED' : 'INVALID_EFFECT'))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.rows(), [])
    assert.deepEqual(f.published, [])
    assert.deepEqual(f.messages, [])
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('caught lazy operand faults still poison the current draft and preserve SCR23 source', async () => {
  for (const mode of ['number', 'async-line', 'missing-object']) {
    let targets = 0
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.at(17)
      ctx.game.actions.floatLine(
        (() =>
          mode === 'number'
            ? 'invalid'
            : mode === 'async-line'
              ? Promise.reject(Error('owned async operand'))
              : 400) as any,
        () => {
          targets++
          return { id: 'missing' }
        },
      )
    })
    f.setDispatch(request => {
      try {
        request.resolveLine()
        request.resolveTargets()
      } catch {}
    })
    const before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      fault(mode === 'number' ? 'INVALID_OPERAND' : mode === 'async-line' ? 'INVALID_EFFECT' : 'OBJECT_NOT_FOUND'),
    )
    assert.equal(targets, mode === 'missing-object' ? 1 : 0)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.rows(), [])
    assert.deepEqual(f.published, [])
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('retained operand functions close at host return and poison an active caller even after its source marker changes', () => {
  let retained: ScriptFloatingSpeechRequest | undefined,
    lineReads = 0
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.floatLine(() => {
      lineReads++
      return 400
    }, ctx.attachee)
    ctx.at(99, 'later-owned-operation')
    try {
      retained!.resolveLine()
    } catch {}
  })
  f.setDispatch(request => {
    retained = request
    f.resolveAndStage(request)
  })
  const before = f.engine.snapshot()
  assert.throws(() => f.prepare(), fault('EXPIRED_DRAFT'))
  assert.equal(lineReads, 1)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.rows(), [])
  assert.deepEqual(f.published, [])
  assert.equal(f.discards, 1)
  assert.throws(() => retained!.resolveTargets(), fault('EXPIRED_DRAFT'))
  assert.equal(lineReads, 1)
  f.setHandler(ctx => {
    ctx.at(17)
    ctx.game.actions.floatLine(401, ctx.attachee)
  })
  const retry = f.prepare()
  const saved = retained!
  assert.throws(() => saved.resolveLine(), fault('EXPIRED_DRAFT'))
  retry.rollback()
  assert.deepEqual(f.rows(), [])
  const committed = f.prepare()
  committed.commit()
  committed.flushEffects()
  assert.deepEqual(
    f.rows().map(row => row.line),
    [401],
  )
  assert.equal(f.published.length, 1)
})

test('a late outer apply failure rewinds staged speech, script RNG and messages before an exact retry publishes once', () => {
  const f = fixture(ctx => {
    ctx.shared.variable(1).value = ctx.game.random(1, 100)
    ctx.ui.message('committed')
    ctx.at(17)
    ctx.game.actions.floatLine(400, ctx.attachee)
  })
  const before = f.engine.snapshot(),
    tx = f.engine.prepareDraft(draft => {
      draft.invoke(f.invocation)
      draft.enlist({
        apply() {
          throw Error('owned late speech failure')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /owned late speech failure/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.rows(), [])
  assert.deepEqual(f.published, [])
  assert.deepEqual(f.messages, [])
  const retry = f.prepare()
  retry.commit()
  assert.deepEqual(f.published, [])
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(f.rows(), [{ scriptId: 'speech:main', line: 400, targetId: 'a' }])
  assert.equal(f.published.length, 1)
  assert.deepEqual(f.messages, ['committed'])
})
