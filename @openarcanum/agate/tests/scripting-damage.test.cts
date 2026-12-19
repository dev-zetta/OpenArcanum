// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptOperand,
  ScriptDamageType,
  ScriptTransactionDraft,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: "export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-damage-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  ;({ Engine } = compiled.exports)
})
interface DamageCall {
  targetId: string | null
  amount: number
  damageType: ScriptDamageType
  draft: ScriptTransactionDraft
  invocation: Readonly<ScriptInvocation>
}
function script(id: string, entry: ServerHandler): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: { 0: entry } }
}
/** Reversible scalar port spy only. It is not a native damage/resistance,
 * attacker, armor, life or death implementation. */
function fixture(definitions: ScriptDefinition[], missing = false) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['wall', { id: 'wall', type: 'Wall' }],
  ])
  const definitionMap = new Map(definitions.map(value => [value.id, value]))
  let rows = new Map([
    ['pc', 100],
    ['npc', 80],
  ])
  const plans = new WeakMap<ScriptTransactionDraft, Map<string, number>>(),
    calls: DamageCall[] = [],
    effects: string[] = [],
    published: string[] = []
  let applies = 0,
    discards = 0,
    override: ((call: DamageCall) => unknown) | undefined
  const stage = (call: DamageCall): void => {
    if (call.targetId === null || !rows.has(call.targetId)) return
    let after = plans.get(call.draft)
    if (!after) {
      const previous = rows
      after = new Map(rows)
      const candidate = after
      plans.set(call.draft, candidate)
      let applied = false
      call.draft.enlist({
        apply() {
          assert.equal(rows === previous, true, 'damage port baseline')
          rows = candidate
          applied = true
          applies++
        },
        rollback() {
          if (applied) {
            assert.equal(rows === candidate, true, 'damage port candidate')
            rows = previous
            applied = false
          }
        },
        discard() {
          plans.delete(call.draft)
          discards++
        },
        publish() {
          published.push('damage')
        },
      })
    }
    after.set(call.targetId, after.get(call.targetId)! - call.amount)
  }
  let engine: InstanceType<typeof Engine>
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: effect => {
      assert.ok(effect.type === 'message')
      effects.push(effect.text)
    },
    resources: {
      read(id, draft) {
        engine.assertDraft(draft)
        const value = id === null ? undefined : (plans.get(draft) ?? rows).get(id)
        return value === undefined ? null : { hitPoints: value, maxHitPoints: 100, fatiguePoints: 20, maxFatigue: 20 }
      },
      healHp() {
        throw Error('unexpected healing substitute')
      },
      healFatigue() {
        throw Error('unexpected fatigue substitute')
      },
    },
  }
  if (!missing)
    host.resources!.damage = function (targetId, amount, damageType, draft, invocation) {
      assert.equal(this === host.resources, true, 'resource receiver retained')
      engine.assertDraft(draft)
      const call: DamageCall = { targetId, amount, damageType, draft, invocation }
      calls.push(call)
      return (override ? override(call) : stage(call)) as void
    }
  engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-damage-port-v1', resolve: id => definitionMap.get(id) },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const invocation: ScriptInvocation = {
    scriptId: 'damage:main',
    attachmentPoint: 1,
    triggererId: 'pc',
    attacheeId: 'npc',
    extraId: 'wall',
    playerId: 'pc',
  }
  return {
    engine,
    host,
    objects,
    calls,
    effects,
    published,
    invocation,
    stage,
    prepare: () => engine.prepare(invocation),
    setDamage(value: (call: DamageCall) => unknown) {
      override = value
    },
    snapshotRows: () => [...rows],
    get applies() {
      return applies
    },
    get discards() {
      return discards
    },
  }
}
function fault(code: string, line = 17, scriptId = 'damage:main') {
  return (error: unknown): boolean => {
    const value = error as {
      code?: string
      source?: { scriptId?: string; line?: number; operation?: string; opcode?: number }
    }
    return (
      value.code === code &&
      value.source?.scriptId === scriptId &&
      value.source.line === line &&
      value.source.operation === 'damage' &&
      value.source.opcode === 60
    )
  }
}
const facts = (calls: readonly DamageCall[]) =>
  calls.map(({ targetId, amount, damageType }) => ({ targetId, amount, damageType }))

test('SCR60 resolves and snapshots the full target list before evaluating amount and type once', () => {
  const events: string[] = [],
    selected = [{ id: 'pc' }, { id: 'npc' }]
  const f = fixture([
    script('damage:main', ctx => {
      events.length = 0
      const amount = {
        kind: 'number-reference',
        get value() {
          events.push('amount')
          selected[1] = { id: 'wall' }
          return 0x10000000a
        },
      } as const
      const type = {
        kind: 'number-reference',
        get value() {
          events.push('type')
          return 3
        },
      } as const
      ctx.at(17)
      ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: selected }, amount, type)
    }),
  ])
  f.host.getObject = id => {
    events.push('resolve:' + id)
    return f.objects.get(id) ?? null
  }
  f.setDamage(call => {
    events.push('damage:' + call.targetId)
    f.stage(call)
    if (call.targetId === 'pc') f.objects.delete('npc')
  })
  const tx = f.prepare()
  assert.deepEqual(events, ['resolve:pc', 'resolve:npc', 'amount', 'type', 'damage:pc', 'damage:npc'])
  assert.deepEqual(facts(f.calls), [
    { targetId: 'pc', amount: 10, damageType: 3 },
    { targetId: 'npc', amount: 10, damageType: 3 },
  ])
  assert.equal(f.calls[0]!.draft === f.calls[1]!.draft, true)
  for (const call of f.calls) {
    assert.equal(Object.isFrozen(call.invocation), true)
    assert.deepEqual(call.invocation, f.invocation)
    assert.equal(Object.hasOwn(call.invocation, 'attackerId'), false)
  }
  tx.rollback()
  assert.deepEqual(f.snapshotRows(), [
    ['pc', 100],
    ['npc', 80],
  ])
})

test('SCR60 preserves scalar null while quantified empty selections still evaluate both numeric operands', () => {
  let amounts = 0,
    types = 0
  const f = fixture([
    script('damage:main', ctx => {
      const amount = {
        kind: 'number-reference',
        get value() {
          amounts++
          return 4
        },
      } as const
      const type = {
        kind: 'number-reference',
        get value() {
          types++
          return 0
        },
      } as const
      for (const selector of [0, 1, 10, 11, 12, 21]) ctx.game.actions.damage(ctx.game.select(selector), amount, type)
      ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: [] }, amount, type)
      ctx.game.damage(null, -2147483648, 4)
    }),
  ])
  const invocation = { ...f.invocation, triggererId: null, attacheeId: null, extraId: null, playerId: null }
  const tx = f.engine.prepare(invocation)
  assert.equal(amounts, 7)
  assert.equal(types, 7)
  assert.equal(f.calls.length, 7)
  assert.deepEqual(
    f.calls.map(call => call.targetId),
    [null, null, null, null, null, null, null],
  )
  tx.rollback()
  const empty = fixture([script('damage:main', ctx => ctx.game.actions.damage(ctx.game.select(3), 1, 2))], true)
  empty.host.select = () => []
  empty.prepare().rollback()
  assert.equal(empty.calls.length, 0)
})

test('SCR60 refuses invalid full selections before any backend call and preserves source row diagnostics', () => {
  for (const objects of [
    [{ id: 'pc' }, { id: 'missing' }],
    [{ id: 'pc' }, null],
  ]) {
    const f = fixture([
      script('damage:main', ctx => {
        ctx.at(17)
        try {
          ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects } as ScriptOperand, 1, 0)
        } catch {}
      }),
    ])
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare(), fault(objects[1] === null ? 'INVALID_OPERAND' : 'OBJECT_NOT_FOUND'))
    assert.equal(f.calls.length, 0)
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('direct damage forwards exact signed32 amounts and only the five admitted channel IDs', () => {
  const f = fixture([
    script('damage:main', ctx => {
      for (const damageType of [0, 1, 2, 3, 4] as const)
        ctx.game.damage(null, damageType === 0 ? -2147483648 : 2147483647, damageType)
      ctx.game.actions.damage(
        null,
        { kind: 'number-reference', value: 0xffffffff },
        { kind: 'number-reference', value: 0x100000003 },
      )
    }),
  ])
  f.prepare().rollback()
  assert.deepEqual(
    f.calls.map(call => [call.amount, call.damageType]),
    [
      [-2147483648, 0],
      [2147483647, 1],
      [2147483647, 2],
      [2147483647, 3],
      [2147483647, 4],
      [-1, 3],
    ],
  )
  for (const [amount, channel] of [
    [0.5, 0],
    [2147483648, 0],
    [-2147483649, 0],
    [NaN, 0],
    [1, -1],
    [1, 5],
    [1, 0.5],
  ]) {
    const invalid = fixture([
      script('damage:main', ctx => {
        ctx.at(17)
        try {
          ctx.game.damage(null, amount!, channel as ScriptDamageType)
        } catch {}
      }),
    ])
    assert.throws(() => invalid.prepare(), fault('INVALID_STATE'))
    assert.equal(invalid.calls.length, 0)
  }
})

test('damage backend hooks use fresh locals and the same live ScriptDraft including earlier target writes', () => {
  let outer: ScriptTransactionDraft | undefined,
    nested = 0
  const f = fixture([
    script('damage:main', ctx => {
      ctx.localNumber(0).value = 9
      ctx.game.damage(ctx.playerObject, 3, 0)
      ctx.game.damage(ctx.playerObject, 2, 0)
      assert.equal(ctx.localNumber(0).value, 9)
      assert.equal(ctx.shared.variable(1).value, 2)
    }),
    script('damage:hook', ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      ctx.localNumber(0).value = 44
      assert.equal(ctx.game.hitPoints(ctx.playerObject).current, nested === 1 ? 97 : 95)
      ctx.shared.variable(1).value++
      ctx.game.adjustGold(null, 0)
    }),
  ])
  f.setDamage(call => {
    f.stage(call)
    outer ??= call.draft
    assert.equal(call.draft === outer, true)
    nested++
    assert.equal(
      call.draft.invoke({
        scriptId: 'damage:hook',
        attachmentPoint: 23,
        triggererId: null,
        attacheeId: call.targetId,
        playerId: 'pc',
      }),
      false,
    )
  })
  const tx = f.prepare()
  assert.equal(nested, 2)
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.snapshotRows(), [
    ['pc', 95],
    ['npc', 80],
  ])
  assert.deepEqual(f.published, ['damage'])
})

test('caught undefined damage faults remain sticky and discard staged damage, RNG, globals and messages', () => {
  const f = fixture([
    script('damage:main', ctx => {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.ui.message('discarded')
      ctx.at(17)
      try {
        ctx.game.actions.damage(ctx.playerObject, 3, 0)
      } catch {}
    }),
  ])
  f.setDamage(call => {
    f.stage(call)
    throw undefined
  })
  const before = f.engine.snapshot(),
    rows = f.snapshotRows()
  assert.throws(() => f.prepare(), fault('SCRIPT_FAILED'))
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.snapshotRows(), rows)
  assert.deepEqual(f.effects, [])
  assert.equal(f.applies, 0)
  assert.equal(f.discards, 1)
  f.setDamage(call => f.stage(call))
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.snapshotRows(), [
    ['pc', 97],
    ['npc', 80],
  ])
  assert.deepEqual(f.effects, ['discarded'])
})

test('nonvoid, Promise and thenable damage results are rejected synchronously with complete rollback', async () => {
  for (const result of [
    () => null,
    () => false,
    () => 0,
    () => ({}),
    () => Promise.resolve(),
    () => Promise.reject(Error('async damage')),
    () => ({
      then(_resolve: unknown, reject: (error: Error) => void) {
        reject(Error('thenable damage'))
      },
    }),
  ]) {
    const f = fixture([
      script('damage:main', ctx => {
        ctx.shared.variable(1).value = ctx.game.random(1, 100)
        ctx.at(17)
        try {
          ctx.game.damage(ctx.playerObject, 1, 3)
        } catch {}
      }),
    ])
    f.setDamage(call => {
      f.stage(call)
      return result()
    })
    const before = f.engine.snapshot(),
      rows = f.snapshotRows()
    assert.throws(() => f.prepare(), fault('INVALID_EFFECT'))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.snapshotRows(), rows)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('late common participant failure undoes damage and RNG before honest retry publishes once', () => {
  const f = fixture([
    script('damage:main', ctx => {
      ctx.game.damage(ctx.playerObject, 7, 3)
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.ui.message('committed')
    }),
  ])
  const before = f.engine.snapshot(),
    rows = f.snapshotRows()
  const tx = f.engine.prepareDraft(draft => {
    draft.invoke(f.invocation)
    draft.enlist({
      apply() {
        throw Error('late damage participant')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late damage participant/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.snapshotRows(), rows)
  assert.deepEqual(f.effects, [])
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(f.snapshotRows(), [
    ['pc', 93],
    ['npc', 80],
  ])
  assert.deepEqual(f.published, ['damage'])
  assert.deepEqual(f.effects, ['committed'])
})

test('missing damage backend and retained damage callbacks refuse without invoking healing', () => {
  for (const converted of [false, true]) {
    const missing = fixture(
      [
        script('damage:main', ctx => {
          ctx.at(17)
          try {
            if (converted) ctx.game.actions.damage(null, 1, 0)
            else ctx.game.damage(null, 1, 0)
          } catch {}
        }),
      ],
      true,
    )
    const before = missing.engine.snapshot()
    assert.throws(() => missing.prepare(), fault('UNSUPPORTED_OPERATION'))
    assert.deepEqual(missing.engine.snapshot(), before)
  }
  let retained: ServerScriptContext | undefined
  const f = fixture([
    script('damage:main', ctx => {
      retained = ctx
      ctx.game.damage(ctx.playerObject, 1, 0)
    }),
  ])
  const tx = f.prepare()
  assert.throws(() => retained!.game.damage(null, 1, 0), { code: 'EXPIRED_DRAFT' })
  assert.equal(f.calls.length, 1)
  tx.rollback()
})

test('SCR60 refuses compound selectors13 and14 before numeric operands or backend dispatch', () => {
  for (const selector of [13, 14])
    for (const prefix of [false, true]) {
      let producers = 0,
        amounts = 0,
        types = 0
      const f = fixture([
        script('damage:main', ctx => {
          ctx.shared.variable(1).value = ctx.game.random(1, 100)
          const amount = {
            kind: 'number-reference',
            get value() {
              amounts++
              return 10
            },
          } as const
          const type = {
            kind: 'number-reference',
            get value() {
              types++
              return 3
            },
          } as const
          ctx.at(17)
          try {
            ctx.game.actions.damage(ctx.game.select(selector), amount, type)
          } catch {}
        }),
      ])
      // This is the current nonnullable host contract, not a fabricated null
      // producer. Neither empty nor nonempty prefix can attest the native tail.
      f.host.select = () => {
        producers++
        return prefix ? [{ id: 'pc', type: 'Pc' }] : []
      }
      const before = f.engine.snapshot(),
        rows = f.snapshotRows()
      assert.throws(() => f.prepare(), fault('UNSUPPORTED_SELECTOR'))
      assert.equal(producers, 1)
      assert.equal(amounts, 0)
      assert.equal(types, 0)
      assert.equal(f.calls.length, 0)
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.snapshotRows(), rows)
    }
})

test('SCR60 admits100 targets in order and refuses101 before target mapping or numeric reads', () => {
  const ordered = Array.from({ length: 100 }, (_, index) => ({ id: index % 2 === 0 ? 'pc' : 'npc' }))
  const accepted = fixture([
    script('damage:main', ctx => {
      ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: ordered }, 0, 0)
    }),
  ])
  accepted.prepare().rollback()
  assert.equal(accepted.calls.length, 100)
  assert.deepEqual(
    accepted.calls.map(call => call.targetId),
    ordered.map(object => object.id),
  )
  let targetReads = 0,
    amounts = 0,
    types = 0
  const oversized = Array.from({ length: 101 }, () => ({
    get id() {
      targetReads++
      return 'pc'
    },
  }))
  const refused = fixture([
    script('damage:main', ctx => {
      const amount = {
        kind: 'number-reference',
        get value() {
          amounts++
          return 1
        },
      } as const
      const type = {
        kind: 'number-reference',
        get value() {
          types++
          return 0
        },
      } as const
      ctx.at(17)
      try {
        ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: oversized }, amount, type)
      } catch {}
    }),
  ])
  const before = refused.engine.snapshot()
  assert.throws(() => refused.prepare(), fault('INVALID_OPERAND'))
  assert.equal(targetReads, 0)
  assert.equal(amounts, 0)
  assert.equal(types, 0)
  assert.equal(refused.calls.length, 0)
  assert.deepEqual(refused.engine.snapshot(), before)
  // Indexed reads visit holes too; malformed sparse producers cannot turn a
  // missing target into an undefined backend argument.
  const sparse = fixture([
    script('damage:main', ctx => {
      ctx.at(17)
      try {
        ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: Array(1) }, 1, 0)
      } catch {}
    }),
  ])
  assert.throws(() => sparse.prepare(), fault('INVALID_OPERAND'))
  assert.equal(sparse.calls.length, 0)
  let iteratorReads = 0
  const custom = [{ id: 'pc' }]
  Object.defineProperty(custom, Symbol.iterator, {
    value: function* () {
      iteratorReads++
      for (let index = 0; index < 101; index++) yield { id: 'npc' }
    },
  })
  const noIterator = fixture([
    script('damage:main', ctx =>
      ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: custom }, 0, 0),
    ),
  ])
  noIterator.prepare().rollback()
  assert.equal(iteratorReads, 0)
  assert.deepEqual(
    noIterator.calls.map(call => call.targetId),
    ['pc'],
  )
  let armed = false,
    resolutions = 0
  const growing = [{ id: 'pc' }]
  const capturedCount = fixture([
    script('damage:main', ctx => {
      armed = true
      ctx.game.actions.damage({ kind: 'selection', selector: 3, any: true, objects: growing }, 0, 0)
    }),
  ])
  const originalGet = capturedCount.host.getObject
  capturedCount.host.getObject = (id, draft) => {
    if (armed) {
      resolutions++
      for (let index = 0; index < 101; index++) growing.push({ id: 'npc' })
    }
    return originalGet(id, draft)
  }
  capturedCount.prepare().rollback()
  assert.equal(resolutions, 1)
  assert.deepEqual(
    capturedCount.calls.map(call => call.targetId),
    ['pc'],
  )
})
