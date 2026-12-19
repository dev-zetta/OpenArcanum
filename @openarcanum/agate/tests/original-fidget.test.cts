// SPDX-License-Identifier: GPL-3.0-or-later
// Authored numeric/call-order controls. No Source actor or slot/goal grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalActorGoalData'",
          "export * from './server/combat/OriginalFidget'",
          "export * from './server/authority/OriginalActorGoalSlots'",
          "export {readOriginalAttackGoalTable} from './server/authority/OriginalAttackGoalRun'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const calls: string[] = [],
    state: any = {
      network: 0,
      type: 16,
      canStart: 1,
      fidget: 0,
      main: 0,
      aid: 0x2a101828,
      animation: 0,
      prepare: true,
      insert: 1,
    },
    record = Object.freeze({ owned: 'initialized-goal' }),
    host: any = {
      guard: <T,>(body: () => T) => body(),
      legacyNetworkFlags() {
        calls.push('network')
        return state.network
      },
      objectType(id: string) {
        calls.push('type')
        assert.equal(id, 'actor')
        return state.type
      },
      assertionFailed(file: string, line: number, expression: string) {
        calls.push('assert')
        assert.equal(file, '00435BD0')
        assert.equal(line, 0x4015)
        assert.equal(expression, 'obj_type_is_critter(objType)')
      },
      canStart(id: string, cost: number) {
        calls.push('canStart')
        assert.equal(id, 'actor')
        assert.equal(cost, 0)
        return state.canStart
      },
      isFidgeting() {
        calls.push('fidget')
        return state.fidget
      },
      hasMainGoal() {
        calls.push('main')
        return state.main
      },
      currentAid() {
        calls.push('aid')
        return state.aid
      },
      artAnimation(aid: number) {
        calls.push('animation')
        assert.equal(aid, state.aid)
        return state.animation
      },
      prepareGoal(id: string, goal: number) {
        calls.push('prepare')
        assert.equal(id, 'actor')
        assert.equal(goal, 2)
        return state.prepare ? record : null
      },
      addGoal(value: object) {
        calls.push('insert')
        assert.equal(value === record, true)
        return state.insert
      },
    }
  return { calls, state, host, record }
}
test('fidget network suppression precedes null actor and all actor providers', () => {
  const f = fixture()
  f.state.network = 1
  assert.equal(api.requestOriginalFidget(null, f.host), 1)
  assert.deepEqual(f.calls, ['network'])
  f.calls.length = 0
  f.state.network = 0
  assert.equal(api.requestOriginalFidget(null, f.host), 0)
  assert.deepEqual(f.calls, ['network'])
})
test('fidget validates Critter type and follows exact canStart fidget and main-goal short circuit order', () => {
  const invalid = fixture()
  invalid.state.type = 5
  assert.equal(api.requestOriginalFidget('actor', invalid.host), 0)
  assert.deepEqual(invalid.calls, ['network', 'type', 'assert'])
  for (const [key, value, expected] of [
    ['canStart', 0, ['network', 'type', 'canStart']],
    ['fidget', 1, ['network', 'type', 'canStart', 'fidget']],
    ['main', 1, ['network', 'type', 'canStart', 'fidget', 'main']],
  ] as const) {
    const f = fixture()
    f.state[key] = value
    assert.equal(api.requestOriginalFidget('actor', f.host), 0)
    assert.deepEqual(f.calls, expected)
  }
})
test('fidget initializes and inserts goal2 only for Stand after both actual goal queries fail', () => {
  for (const type of [15, 16]) {
    const f = fixture()
    f.state.type = type
    assert.equal(api.requestOriginalFidget('actor', f.host), 1)
    assert.deepEqual(f.calls, [
      'network',
      'type',
      'canStart',
      'fidget',
      'main',
      'aid',
      'animation',
      'prepare',
      'insert',
    ])
  }
  const moving = fixture()
  moving.state.animation = 6
  assert.equal(api.requestOriginalFidget('actor', moving.host), 0)
  assert.equal(moving.calls.includes('prepare'), false)
  const noFrame = fixture()
  noFrame.state.prepare = false
  assert.equal(api.requestOriginalFidget('actor', noFrame.host), 0)
  assert.equal(noFrame.calls.includes('insert'), false)
  const refused = fixture()
  refused.state.insert = 0
  assert.equal(api.requestOriginalFidget('actor', refused.host), 0)
})
test('fidget rejects asynchronous scalar and initialized-goal providers without inspecting Proxy goal properties', async () => {
  const asyncScalar = fixture()
  asyncScalar.host.hasMainGoal = () => Promise.resolve(0)
  assert.throws(() => api.requestOriginalFidget('actor', asyncScalar.host), /synchronously/)
  const asynchronous = fixture()
  asynchronous.host.prepareGoal = () => Promise.resolve({})
  assert.throws(() => api.requestOriginalFidget('actor', asynchronous.host), /synchronously initialized/)
  let reads = 0
  const f = fixture()
  f.host.prepareGoal = () =>
    new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('supplier')
        },
        getPrototypeOf() {
          reads++
          throw Error('supplier')
        },
      },
    )
  assert.throws(() => api.requestOriginalFidget('actor', f.host), /initialized goal/)
  assert.equal(reads, 0)
  await Promise.resolve()
})
test('fidget header is the original goal2 metadata and busy Attack root excludes child-frame substitution', () => {
  const header = api.ORIGINAL_FIDGET_GOAL_HEADER
  assert.deepEqual(header, { goal: 2, priority: 1, header8: 0, aliases: [-1, -1, -1] })
  assert.equal(Object.isFrozen(header) && Object.isFrozen(header.aliases), true)
  const actor = { low: 31, high: 47 },
    h = api.readOriginalAttackGoalTable(18).header,
    metadata = [header, { goal: 18, priority: h[1], header8: h[2], aliases: h.slice(5, 8) }],
    slot = { slot: 7, idSlot: 7, flags: 0x41, goalDepth: 1, actor, rootGoal: 18, currentGoal: 19 }
  assert.equal(api.findOriginalActorCompatibleGoal([slot], actor, 2, metadata), null)
  assert.equal(api.findOriginalActorHeader8ZeroGoal([slot], actor, metadata).slot, 7)
  slot.currentGoal = 2
  assert.equal(api.findOriginalActorCompatibleGoal([slot], actor, 2, metadata), null, 'child2 is not a root fidget')
  slot.flags |= 2
  assert.equal(
    api.findOriginalActorHeader8ZeroGoal([slot], actor, metadata),
    null,
    'native pending removal bit2 excludes a slot',
  )
})
test('caught fidget insertion failure poisons the real Engine transaction and rolls back its earlier shared write', () => {
  const marker = Error('owned insertion fault'),
    script = api.defineScript({
      id: 'owned:fidget-credit',
      name: 'fidget credit',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 71
          return api.flow.runDefault()
        },
      },
    }),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites(writes: readonly unknown[]) {
          assert.equal(writes.length, 0)
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-fidget-control',
        resolve(id: string) {
          return id === 'owned:fidget-credit' ? script : undefined
        },
      },
    })
  const before = engine.snapshot()
  let caught = false
  try {
    assert.throws(() =>
      engine.prepareDraft((draft: any) => {
        draft.invoke({ scriptId: 'owned:fidget-credit', entryLine: 0 })
        const f = fixture()
        f.host.guard = (body: () => unknown) => draft.guard(body)
        f.host.addGoal = () => {
          throw marker
        }
        try {
          api.requestOriginalFidget('actor', f.host)
        } catch {
          caught = true
        }
      }),
    )
    assert.equal(caught, true)
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(engine.phase, 'idle')
    const tx = engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:fidget-credit', entryLine: 0 })
      const f = fixture()
      f.host.guard = (body: () => unknown) => draft.guard(body)
      assert.equal(api.requestOriginalFidget('actor', f.host), 1)
    })
    tx.commit()
    tx.flushEffects()
    assert.equal(engine.snapshot().shared.variables['owned:0'], 71)
    assert.deepEqual(tx.publicationErrors, [])
  } finally {
    engine.dispose()
  }
})
export type {}

test('native goal initialization preserves the exact sparse 376-byte field layout for nonzero actor handles', () => {
  const value = api.initializeOriginalActorGoalData({ low: 0x11223344, high: 0x88776655 }, 2),
    words = value.knownWords
  assert.equal(value.nativeByteLength, 376)
  assert.equal(value.goalType, 2)
  assert.deepEqual(value.self, { low: 0x11223344, high: 0x88776655 })
  // The two written contiguous spans plus separated sentinel/reset words are
  // independent byte-layout expectations, including the untouched native holes.
  const first = Array.from({ length: 17 }, (_, i) =>
    words[i] === undefined ? '????????' : words[i].toString(16).padStart(8, '0'),
  ).join(' ')
  assert.equal(
    first,
    '00000002 ???????? 11223344 88776655 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 ffffffff',
  )
  const tail = Array.from({ length: 27 }, (_, i) =>
    words[i + 17] === undefined ? '????????' : words[i + 17].toString(16).padStart(8, '0'),
  ).join(' ')
  assert.equal(
    tail,
    '???????? ffffffff ???????? ffffffff ???????? ffffffff ???????? ffffffff ???????? ffffffff ???????? 00000000 ???????? 00000000 ???????? 00000000 ???????? 00000000 ???????? 00000000 ???????? 00000000 ???????? 00000000 ???????? ffffffff ????????',
  )
  assert.equal(Object.keys(words).length, 29)
  assert.equal(words[93], undefined)
})
test('initialized goal DATA is immutable and cannot invent native stack contents or registration authority', () => {
  const self = { low: 31, high: 47 },
    value = api.initializeOriginalActorGoalData(self, 2)
  self.low = 99
  assert.equal(value.self.low, 31)
  assert.equal(Object.isFrozen(value) && Object.isFrozen(value.self) && Object.isFrozen(value.knownWords), true)
  assert.equal(Reflect.set(value.knownWords, '1', 0), false)
  assert.equal(Reflect.set(value, 'slot', 7), false)
  assert.deepEqual(Object.keys(value).sort(), ['goalType', 'knownWords', 'nativeByteLength', 'self'])
  assert.equal(value.slot, undefined)
  assert.equal(
    api.initializeOriginalActorGoalData({ low: 0, high: 0 }, 0).goalType,
    0,
    'null policy belongs to the original caller, not44D3B0',
  )
  assert.equal(api.initializeOriginalActorGoalData({ low: 0xffffffff, high: 0xffffffff }, 86).knownWords[2], 0xffffffff)
})
test('native goal initialization rejects handle accessors Proxies and out-of-domain words before supplier execution', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.initializeOriginalActorGoalData(supplier, 2), {
    code: 'UNSUPPORTED_ORIGINAL_ACTOR_GOAL_DATA',
  })
  assert.throws(
    () =>
      api.initializeOriginalActorGoalData(
        {
          get low() {
            calls++
            throw Error('getter')
          },
          high: 0,
        },
        2,
      ),
    { code: 'UNSUPPORTED_ORIGINAL_ACTOR_GOAL_DATA' },
  )
  for (const word of [-1, 0x100000000, NaN, 1.5, '1'])
    assert.throws(() => api.initializeOriginalActorGoalData({ low: word, high: 0 }, 2))
  for (const goal of [-1, 87, NaN, 1.5, '2'])
    assert.throws(() => api.initializeOriginalActorGoalData({ low: 1, high: 0 }, goal))
  assert.equal(calls, 0)
})
