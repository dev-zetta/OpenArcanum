// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptOperand,
  ScriptTransactionDraft,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-resources-tests.ts',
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
  ;({ Engine, flow } = compiled.exports)
})
interface Resources {
  hitPoints: number
  maxHitPoints: number
  fatiguePoints: number
  maxFatigue: number
}
interface ReadCall {
  targetId: string | null
  draft: ScriptTransactionDraft
}
interface HealCall extends ReadCall {
  kind: 'hp' | 'fatigue'
  amount: number
}
function script(id: string, entries: ServerHandler | Record<number, ServerHandler>): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: typeof entries === 'function' ? { 0: entries } : entries }
}
/** Reversible scalar service spy, not a native healing/HP model. Its selected
 * null/noncritter policy belongs to the host; SDK tests assert only forwarding,
 * exact values, common draft ownership and transaction lifetime. */
function fixture(definitions: ScriptDefinition[], missing = false) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['wall', { id: 'wall', type: 'Wall' }],
  ])
  const definitionsById = new Map(definitions.map(value => [value.id, value]))
  let rows = new Map<string, Resources>([
    ['pc', { hitPoints: 7, maxHitPoints: 100, fatiguePoints: 9, maxFatigue: 50 }],
    ['npc', { hitPoints: -3, maxHitPoints: 80, fatiguePoints: -2, maxFatigue: 30 }],
  ])
  const candidates = new WeakMap<ScriptTransactionDraft, Map<string, Resources>>()
  const readCalls: ReadCall[] = [],
    healCalls: HealCall[] = [],
    effects: string[] = [],
    published: string[] = []
  let applies = 0,
    discards = 0,
    readOverride: ((call: ReadCall) => unknown) | undefined,
    healOverride: ((call: HealCall) => unknown) | undefined
  const stage = (call: HealCall): void => {
    if (call.targetId === null || !rows.has(call.targetId)) return
    let next = candidates.get(call.draft)
    if (!next) {
      const previous = rows
      next = new Map([...rows].map(([id, value]) => [id, { ...value }]))
      const after = next
      candidates.set(call.draft, after)
      let applied = false
      call.draft.enlist({
        apply() {
          assert.equal(rows === previous, true, 'resource baseline')
          rows = after
          applied = true
          applies++
        },
        rollback() {
          if (applied) {
            assert.equal(rows === after, true, 'resource candidate')
            rows = previous
            applied = false
          }
        },
        discard() {
          candidates.delete(call.draft)
          discards++
        },
        publish() {
          published.push('resources')
        },
      })
    }
    const row = next.get(call.targetId)!
    if (call.kind === 'hp') row.hitPoints += call.amount
    else row.fatiguePoints += call.amount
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
  }
  if (!missing)
    host.resources = {
      read(targetId, draft) {
        engine.assertDraft(draft)
        const call = { targetId, draft }
        readCalls.push(call)
        const row = targetId === null ? null : ((candidates.get(draft) ?? rows).get(targetId) ?? null)
        return (readOverride ? readOverride(call) : row && { ...row }) as Resources | null
      },
      healHp(targetId, amount, draft) {
        engine.assertDraft(draft)
        const call: HealCall = { kind: 'hp', targetId, amount, draft }
        healCalls.push(call)
        return (healOverride ? healOverride(call) : stage(call)) as void
      },
      healFatigue(targetId, amount, draft) {
        engine.assertDraft(draft)
        const call: HealCall = { kind: 'fatigue', targetId, amount, draft }
        healCalls.push(call)
        return (healOverride ? healOverride(call) : stage(call)) as void
      },
    }
  engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-resource-sdk-v1', resolve: id => definitionsById.get(id) },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const invocation: ScriptInvocation = {
    scriptId: 'resources:main',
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
    readCalls,
    healCalls,
    effects,
    published,
    stage,
    invocation,
    prepare: () => engine.prepare(invocation),
    setRead(value: (call: ReadCall) => unknown) {
      readOverride = value
    },
    setHeal(value: (call: HealCall) => unknown) {
      healOverride = value
    },
    snapshotRows: () => [...rows].map(([id, value]) => ({ id, ...value })),
    get applies() {
      return applies
    },
    get discards() {
      return discards
    },
  }
}
const fault =
  (code: string, operation: string, opcode: number, line = 17) =>
  (error: unknown): boolean => {
    const value = error as {
      code?: string
      source?: { scriptId?: string; line?: number; operation?: string; opcode?: number }
    }
    return (
      value.code === code &&
      value.source?.scriptId === 'resources:main' &&
      value.source.line === line &&
      value.source.operation === operation &&
      value.source.opcode === opcode
    )
  }
const healFacts = (calls: readonly HealCall[]) =>
  calls.map(({ kind, targetId, amount }) => ({ kind, targetId, amount }))

test('readable resource reads are frozen detached signed32 values in the current draft', () => {
  const returned: Readonly<{ current: number; maximum: number }>[] = [],
    raw = { hitPoints: -2147483648, maxHitPoints: 2147483647, fatiguePoints: -7, maxFatigue: -1 }
  const f = fixture([
    script('resources:main', ctx => {
      returned.push(ctx.game.hitPoints(ctx.playerObject), ctx.game.fatiguePoints(ctx.attachee))
      raw.hitPoints = 0
      raw.maxFatigue = 0
      assert.deepEqual(returned, [
        { current: -2147483648, maximum: 2147483647 },
        { current: -7, maximum: -1 },
      ])
      assert.equal(returned.every(Object.isFrozen), true)
    }),
  ])
  f.setRead(() => raw)
  f.prepare().commit()
  assert.deepEqual(
    f.readCalls.map(value => value.targetId),
    ['pc', 'npc'],
  )
  assert.equal(f.readCalls[0]!.draft === f.readCalls[1]!.draft, true)
})

test('original107/108 read one object once and write current then maximum destinations', () => {
  const f = fixture([
    script('resources:main', ctx => {
      const shared = ctx.localNumber(0)
      ctx.game.actions.getHitPoints(ctx.attachee, ctx.shared.variable(1), ctx.shared.variable(2))
      ctx.game.actions.getFatiguePoints({ kind: 'object-reference', value: ctx.playerObject }, shared, shared)
      assert.equal(shared.value, 50, 'same destination receives the second maximum write')
      ctx.shared.variable(3).value = shared.value
    }),
  ])
  f.prepare().commit()
  const state = f.engine.snapshot()
  assert.deepEqual(
    [
      state.shared.variables['resources:1'],
      state.shared.variables['resources:2'],
      state.shared.variables['resources:3'],
    ],
    [-3, 80, 50],
  )
  assert.deepEqual(
    f.readCalls.map(value => value.targetId),
    ['npc', 'pc'],
  )
})

test('75/76 preserve quantified target order and duplicates while evaluating numeric amount once', () => {
  let evaluations = 0,
    amount = 4
  const f = fixture([
    script('resources:main', ctx => {
      const reference = {
        kind: 'number-reference',
        get value() {
          evaluations++
          return amount
        },
      } as const
      const selection: ScriptOperand = {
        kind: 'selection',
        selector: 3,
        any: true,
        objects: [{ id: 'npc', type: 'Pc' }, ctx.playerObject!, ctx.attachee!],
      }
      ctx.game.actions.healHp(selection, reference)
      ctx.game.actions.healFatigue(ctx.playerObject, -3)
    }),
  ])
  f.setHeal(call => {
    f.stage(call)
    amount = 99
  })
  const tx = f.prepare()
  assert.equal(evaluations, 1)
  assert.deepEqual(healFacts(f.healCalls), [
    { kind: 'hp', targetId: 'npc', amount: 4 },
    { kind: 'hp', targetId: 'pc', amount: 4 },
    { kind: 'hp', targetId: 'npc', amount: 4 },
    { kind: 'fatigue', targetId: 'pc', amount: -3 },
  ])
  tx.commit()
  assert.deepEqual(
    f.snapshotRows().map(row => [row.id, row.hitPoints, row.fatiguePoints]),
    [
      ['pc', 11, 6],
      ['npc', 5, -2],
    ],
  )
})

test('scalar nil and noncritter healing reach host policy, including zero, while an empty selection does not', () => {
  const f = fixture([
    script('resources:main', ctx => {
      ctx.game.healHp(null, 0)
      ctx.game.healFatigue(ctx.extra, -2147483648)
      ctx.game.actions.healHp(null, 7)
      ctx.game.actions.healFatigue({ kind: 'selection', selector: 3, any: true, objects: [] }, 2)
    }),
  ])
  f.prepare().commit()
  assert.deepEqual(healFacts(f.healCalls), [
    { kind: 'hp', targetId: null, amount: 0 },
    { kind: 'fatigue', targetId: 'wall', amount: -2147483648 },
    { kind: 'hp', targetId: null, amount: 7 },
  ])
  assert.equal(f.applies, 0)
  let evaluations = 0
  const empty = fixture(
    [
      script('resources:main', ctx =>
        ctx.game.actions.healHp(
          { kind: 'selection', selector: 3, any: true, objects: [] },
          {
            kind: 'number-reference',
            get value() {
              evaluations++
              return 0
            },
          },
        ),
      ),
    ],
    true,
  )
  empty.prepare().commit()
  assert.equal(evaluations, 1)
})

test('null resource reads are unsupported with exact107/108 markers and poison caught errors', () => {
  for (const fatigue of [false, true]) {
    const f = fixture([
        script('resources:main', ctx => {
          ctx.shared.variable(1).value = ctx.game.random(1, 100)
          ctx.ui.message('discarded')
          ctx.at(17)
          try {
            if (fatigue) ctx.game.fatiguePoints(null)
            else ctx.game.hitPoints(null)
          } catch {
            ctx.shared.variable(2).value = 9
          }
        }),
      ]),
      before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      fault('UNSUPPORTED_OPERATION', fatigue ? 'getFatiguePoints' : 'getHitPoints', fatigue ? 108 : 107),
    )
    assert.deepEqual(
      f.readCalls.map(value => value.targetId),
      [null],
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
  }
})

test('missing resource capabilities fault each native operation without silently using zero or skipping healing', () => {
  const cases: { operation: string; opcode: number; call(ctx: ServerScriptContext): void }[] = [
    {
      operation: 'getHitPoints',
      opcode: 107,
      call: ctx => {
        ctx.game.hitPoints(ctx.playerObject)
      },
    },
    {
      operation: 'getFatiguePoints',
      opcode: 108,
      call: ctx => {
        ctx.game.actions.getFatiguePoints(ctx.playerObject, ctx.localNumber(0), ctx.localNumber(1))
      },
    },
    { operation: 'healHp', opcode: 75, call: ctx => ctx.game.healHp(null, 0) },
    { operation: 'healFatigue', opcode: 76, call: ctx => ctx.game.actions.healFatigue(ctx.playerObject, 3) },
  ]
  for (const entry of cases) {
    const f = fixture(
        [
          script('resources:main', ctx => {
            ctx.shared.variable(1).value = 7
            ctx.at(17)
            try {
              entry.call(ctx)
            } catch {}
          }),
        ],
        true,
      ),
      before = f.engine.snapshot()
    assert.throws(() => f.prepare(), fault('UNSUPPORTED_OPERATION', entry.operation, entry.opcode))
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('read results require exactly four own signed32 data fields and never evaluate field getters', () => {
  let getterReads = 0
  const valid = { hitPoints: 1, maxHitPoints: 2, fatiguePoints: 3, maxFatigue: 4 }
  const getter = { ...valid }
  Object.defineProperty(getter, 'hitPoints', {
    get() {
      getterReads++
      return 1
    },
  })
  const inherited = Object.create(valid) as Resources
  const values: unknown[] = [
    undefined,
    false,
    0,
    [],
    {},
    { ...valid, extra: 0 },
    { hitPoints: 1, maxHitPoints: 2, fatiguePoints: 3 },
    getter,
    inherited,
    ...[NaN, Infinity, 0.5, 2147483648, -2147483649, '1'].map(hitPoints => ({ ...valid, hitPoints })),
  ]
  for (const result of values) {
    const f = fixture([
      script('resources:main', ctx => {
        ctx.game.healHp(ctx.playerObject, 2)
        ctx.at(17)
        try {
          ctx.game.hitPoints(ctx.playerObject)
        } catch {}
      }),
    ])
    f.setRead(() => result)
    const before = f.engine.snapshot(),
      rows = f.snapshotRows()
    assert.throws(() => f.prepare(), fault('INVALID_STATE', 'getHitPoints', 107))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.snapshotRows(), rows)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
  }
  assert.equal(getterReads, 0)
})

test('promise and thenable resource reads reject synchronously and consume later rejection', async () => {
  const results = [
    () => Promise.resolve({ hitPoints: 1, maxHitPoints: 2, fatiguePoints: 3, maxFatigue: 4 }),
    () => Promise.reject(Error('async resource read')),
    () => ({
      then(_resolve: unknown, reject: (error: Error) => void) {
        reject(Error('thenable read'))
      },
    }),
  ]
  for (const result of results) {
    const f = fixture([
      script('resources:main', ctx => {
        ctx.ui.message('discarded')
        ctx.at(17)
        try {
          ctx.game.fatiguePoints(ctx.playerObject)
        } catch {}
      }),
    ])
    f.setRead(() => result())
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare(), fault('INVALID_EFFECT', 'getFatiguePoints', 108))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('nonvoid and asynchronous healing results poison earlier staged resource writes', async () => {
  for (const result of [
    () => null,
    () => false,
    () => 0,
    () => ({}),
    () => Promise.resolve(),
    () => Promise.reject(Error('async heal')),
    () => ({
      then(_resolve: unknown, reject: (error: Error) => void) {
        reject(Error('thenable heal'))
      },
    }),
  ]) {
    const f = fixture([
      script('resources:main', ctx => {
        ctx.shared.variable(1).value = ctx.game.random(1, 100)
        ctx.at(17)
        try {
          ctx.game.actions.healHp(ctx.playerObject, 4)
        } catch {}
      }),
    ])
    f.setHeal(call => {
      f.stage(call)
      return result()
    })
    const before = f.engine.snapshot(),
      rows = f.snapshotRows()
    assert.throws(() => f.prepare(), fault('INVALID_EFFECT', 'healHp', 75))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.snapshotRows(), rows)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('readable heal amounts are exact signed32 while original operands retain numeric wrapping', () => {
  const f = fixture([
    script('resources:main', ctx => {
      ctx.game.healHp(null, -2147483648)
      ctx.game.healFatigue(null, 2147483647)
      ctx.game.actions.healHp(null, 0xffffffff)
      ctx.game.actions.healFatigue(null, { kind: 'number-reference', value: 0x100000007 })
    }),
  ])
  f.prepare().commit()
  assert.deepEqual(
    f.healCalls.map(value => value.amount),
    [-2147483648, 2147483647, -1, 7],
  )
  for (const amount of [NaN, Infinity, 1.5, 2147483648, -2147483649, '2']) {
    const invalid = fixture([
      script('resources:main', ctx => {
        ctx.at(17)
        try {
          ctx.game.healFatigue(ctx.playerObject, amount as number)
        } catch {}
      }),
    ])
    assert.throws(() => invalid.prepare(), fault('INVALID_STATE', 'healFatigue', 76))
    assert.equal(invalid.healCalls.length, 0)
  }
})

test('invalid quantified reads, target identities and write destinations poison the draft', () => {
  const operations: ((ctx: ServerScriptContext) => void)[] = [
    ctx =>
      ctx.game.actions.getHitPoints(
        { kind: 'selection', selector: 3, any: false, objects: [ctx.playerObject!, ctx.attachee!] },
        ctx.localNumber(0),
        ctx.localNumber(1),
      ),
    ctx => ctx.game.actions.healHp({ kind: 'selection', selector: 3, any: true, objects: [{ id: 'missing' }] }, 1),
    ctx => ctx.game.actions.getFatiguePoints(ctx.playerObject, ctx.localNumber(0), 0),
  ]
  for (const operation of operations) {
    const f = fixture([
        script('resources:main', ctx => {
          ctx.game.healHp(ctx.playerObject, 2)
          try {
            operation(ctx)
          } catch {}
        }),
      ]),
      before = f.engine.snapshot(),
      rows = f.snapshotRows()
    assert.throws(() => f.prepare())
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.snapshotRows(), rows)
    assert.equal(f.applies, 0)
  }
})

test('nested scripts read earlier host writes in one draft and commit, publication and rollback remain atomic', () => {
  const f = fixture([
    script('resources:main', ctx => {
      ctx.game.healHp(ctx.playerObject, 5)
      ctx.game.call('resources:nested')
      assert.equal(ctx.game.fatiguePoints(ctx.playerObject).current, 12)
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.ui.message('committed')
    }),
    script('resources:nested', ctx => {
      assert.equal(ctx.game.hitPoints(ctx.playerObject).current, 12)
      ctx.game.healFatigue(ctx.playerObject, 3)
    }),
  ])
  const before = f.engine.snapshot(),
    rows = f.snapshotRows(),
    tx = f.prepare()
  assert.deepEqual(f.snapshotRows(), rows)
  assert.equal(
    f.readCalls.every(value => value.draft === f.healCalls[0]!.draft),
    true,
  )
  tx.commit()
  assert.deepEqual(f.snapshotRows()[0], {
    id: 'pc',
    hitPoints: 12,
    maxHitPoints: 100,
    fatiguePoints: 12,
    maxFatigue: 50,
  })
  assert.deepEqual(f.effects, [])
  tx.rollback()
  assert.deepEqual(f.snapshotRows(), rows)
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  retry.flushEffects()
  assert.deepEqual(f.published, ['resources'])
  assert.deepEqual(f.effects, ['committed'])
})

test('late participant failure reverses resource state and RNG before retry publishes once', () => {
  const f = fixture([
    script('resources:main', ctx => {
      ctx.game.healHp(ctx.playerObject, 5)
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.ui.message('committed')
    }),
  ])
  const before = f.engine.snapshot(),
    rows = f.snapshotRows(),
    tx = f.engine.prepareDraft(draft => {
      draft.invoke(f.invocation)
      draft.enlist({
        apply() {
          throw Error('late resource participant')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /late resource participant/)
  assert.deepEqual(f.snapshotRows(), rows)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.equal(f.snapshotRows()[0]!.hitPoints, 12)
  assert.deepEqual(f.effects, ['committed'])
})

test('retained readable resource methods and host drafts expire without another host call', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture([
    script('resources:main', ctx => {
      retained = ctx
      ctx.game.hitPoints(ctx.playerObject)
      ctx.game.healHp(ctx.playerObject, 1)
    }),
  ])
  const tx = f.prepare(),
    reads = f.readCalls.length,
    heals = f.healCalls.length
  for (const operation of [
    () => retained!.game.hitPoints(retained!.playerObject),
    () => retained!.game.fatiguePoints(null),
    () => retained!.game.healHp(null, 0),
    () => retained!.game.healFatigue(retained!.attachee, 1),
    () => f.readCalls[0]!.draft.random(1, 2),
  ]) {
    assert.throws(operation, (error: unknown) => (error as { code?: string }).code === 'EXPIRED_DRAFT')
  }
  assert.equal(f.readCalls.length, reads)
  assert.equal(f.healCalls.length, heals)
  tx.rollback()
  assert.equal(f.applies, 0)
})

test('unsupported120 retains current-potion rollback boundary after destruction and before healing', () => {
  const sequence: string[] = []
  const f = fixture([
    script('resources:main', {
      0(ctx) {
        ctx.game.actions.getHitPoints(ctx.playerObject, ctx.localNumber(0), ctx.localNumber(1))
        ctx.game.destroy(ctx.attachee)
      },
      1(ctx) {
        ctx.game.actions.playScriptEyeCandy(35, ctx.playerObject)
      },
      2(ctx) {
        ctx.game.actions.healHp(ctx.playerObject, 30)
      },
    }),
  ])
  f.host.items = {
    destroy(id, draft) {
      sequence.push(`destroy:${id}`)
      draft.enlist({
        apply() {
          sequence.push('apply destroy')
        },
        rollback() {},
        discard() {
          sequence.push('discard destroy')
        },
      })
    },
    destroyNamed() {},
    isDestroyed() {
      return false
    },
  }
  const before = f.engine.snapshot(),
    rows = f.snapshotRows()
  assert.throws(() => f.prepare(), fault('UNSUPPORTED_OPERATION', 'playScriptEyeCandy', 120, 1))
  assert.deepEqual(sequence, ['destroy:npc', 'discard destroy'])
  assert.equal(f.healCalls.length, 0)
  assert.deepEqual(f.snapshotRows(), rows)
  assert.deepEqual(f.engine.snapshot(), before)
})

test('real scalar nil selectors forward one ordered resource call each while quantified empty amounts still evaluate once', () => {
  let amountReads = 0
  const f = fixture([
    script('resources:main', ctx => {
      const amount = {
        kind: 'number-reference',
        get value() {
          return ++amountReads
        },
      } as const
      for (const selector of [0, 1, 10, 11, 12, 21]) {
        const selected = ctx.game.select(selector)
        ctx.game.actions.healHp(selected, amount)
        ctx.game.actions.healFatigue(selected, -selector)
      }
      ctx.game.actions.healHp(ctx.game.select(2), amount)
      ctx.game.actions.healHp(ctx.game.select(3), amount)
    }),
  ])
  const producers: number[] = []
  f.host.select = selector => {
    assert.ok(selector === 2 || selector === 3)
    producers.push(selector)
    return []
  }
  const before = f.snapshotRows(),
    tx = f.engine.prepare({ ...f.invocation, triggererId: null, attacheeId: null, extraId: null, playerId: null })
  assert.equal(amountReads, 8)
  assert.deepEqual(
    healFacts(f.healCalls),
    [0, 1, 10, 11, 12, 21].flatMap((selector, index) => [
      { kind: 'hp', targetId: null, amount: index + 1 },
      { kind: 'fatigue', targetId: null, amount: -selector | 0 },
    ]),
  )
  assert.equal(f.healCalls.length, 12)
  assert.equal(
    f.healCalls.every(call => call.draft === f.healCalls[0]!.draft),
    true,
  )
  assert.deepEqual(producers, [2, 3])
  assert.deepEqual(f.snapshotRows(), before)
  assert.equal(f.applies, 0)
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.snapshotRows(), before)
  assert.deepEqual(f.published, [])
})

test('missing resource policy faults every real scalar nil selection and poisons caught failures', () => {
  for (const selector of [0, 1, 10, 11, 12, 21]) {
    const f = fixture(
        [
          script('resources:main', ctx => {
            ctx.shared.variable(1).value = ctx.game.random(1, 100)
            ctx.at(17)
            try {
              ctx.game.actions.healHp(ctx.game.select(selector), 0)
            } catch {}
          }),
        ],
        true,
      ),
      before = f.engine.snapshot()
    assert.throws(
      () => f.engine.prepare({ ...f.invocation, triggererId: null, attacheeId: null, extraId: null, playerId: null }),
      fault('UNSUPPORTED_OPERATION', 'healHp', 75),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
  }
})
