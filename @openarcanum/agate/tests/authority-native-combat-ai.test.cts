// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './shared/ai/NativeCombatDecision';export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';export {createAuthorityServer} from './server/authority/AuthorityServer'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(out.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const ready = () => ({
  clockMs: 250,
  actorAvailable: true,
  targetAvailable: true,
  targetVisible: true,
  nativeActive: false,
  nativePending: false,
  nativeCanYieldToAttack: false,
  nativeCanYieldToRetaliation: false,
})
test('module hostility resumes attacks after fidget while active combat and retreat retain execution', () => {
  let requests = 0,
    permissions = 0
  for (const [active, pending, root, expected] of [
    [false, false, null, 'attack'],
    [true, false, 19, 'continue-native'],
    [true, false, 2, 'attack'],
    [true, false, 4, 'continue-native'],
    [true, false, 7, 'attack'],
    [true, true, 2, 'continue-native'],
  ] as const) {
    const facts = {
      ...ready(),
      nativeActive: active,
      nativePending: pending,
      nativeCanYieldToAttack: api.nativeCombatGoalCanYield(active, pending, root),
    }
    assert.equal(api.chooseNativeCombatIntent(facts), expected)
    assert.equal(
      api.executeNativeCombatDecision(facts, {
        checkPermission() {
          permissions++
          return true
        },
        stillEligible: () => true,
        requestAttack() {
          requests++
          return true
        },
      }),
      expected === 'attack',
    )
  }
  assert.equal(requests, 3)
  assert.equal(permissions, 3)
  for (const root of [18, 19, 36, 45, 53, 79, 80]) assert.equal(api.nativeCombatGoalCanYield(true, false, root), false)
  assert.throws(() => api.nativeCombatGoalCanYield(1, false, 2))
  assert.throws(() => api.nativeCombatGoalCanYield(true, false, NaN))
})
test('Source retaliation requires a recorded fight focus and keeps committed Native goals', () => {
  const facts = { ...ready(), targetVisible: false, sourceFightFocus: true }
  assert.equal(api.chooseNativeRetaliationIntent(facts), 'retaliate')
  for (const key of ['actorAvailable', 'targetAvailable', 'sourceFightFocus'])
    assert.equal(api.chooseNativeRetaliationIntent({ ...facts, [key]: false }), 'wait')
  for (const key of ['nativeActive', 'nativePending'])
    assert.equal(api.chooseNativeRetaliationIntent({ ...facts, [key]: true }), 'continue-native')
  assert.equal(
    api.chooseNativeRetaliationIntent({ ...facts, nativeActive: true, nativeCanYieldToRetaliation: true }),
    'retaliate',
  )
  assert.throws(() => api.chooseNativeRetaliationIntent({ ...facts, sourceFightFocus: 1 }), /explicit booleans/)
  assert.throws(() => api.chooseNativeRetaliationIntent({ ...facts, nativeCanYieldToRetaliation: true }), /may yield/)
})
test('provoked retaliation rechecks the actual focus then reaches the fighting owner without a KOS discovery hook', () => {
  const facts = { ...ready(), sourceFightFocus: true },
    calls: string[] = []
  assert.equal(
    api.executeNativeRetaliation(facts, {
      stillEligible() {
        calls.push('fresh')
        return true
      },
      requestFightingAction() {
        calls.push('fighting')
        return true
      },
    }),
    true,
  )
  assert.deepEqual(calls, ['fresh', 'fighting'])
  calls.length = 0
  assert.equal(
    api.executeNativeRetaliation(facts, {
      stillEligible() {
        calls.push('lost-focus')
        return false
      },
      requestFightingAction() {
        calls.push('wrong')
        return true
      },
    }),
    false,
  )
  assert.deepEqual(calls, ['lost-focus'])
  calls.length = 0
  assert.equal(
    api.executeNativeRetaliation(
      { ...facts, sourceFightFocus: false },
      {
        stillEligible() {
          calls.push('wrong')
          return true
        },
        requestFightingAction() {
          calls.push('wrong')
          return true
        },
      },
    ),
    false,
  )
  assert.deepEqual(calls, [])
  const fault = Error('actual Native fighting owner fault')
  assert.throws(
    () =>
      api.executeNativeRetaliation(facts, {
        stillEligible: () => true,
        requestFightingAction() {
          throw fault
        },
      }),
    error => error === fault,
  )
})
test('a faster module pulse cannot rediscover a recorded Source focus between retaliation boundaries', () => {
  const facts = { ...ready(), sourceFightFocus: true }
  assert.equal(api.chooseNativeCombatAction(facts, false, true), 'wait')
  assert.equal(api.chooseNativeCombatAction(facts, true, true), 'retaliate')
  assert.equal(api.chooseNativeCombatAction({ ...facts, targetVisible: false }, true, false), 'retaliate')
  assert.equal(
    api.chooseNativeCombatAction({ ...facts, nativeActive: true, nativeCanYieldToRetaliation: true }, false, true),
    'continue-native',
  )
  assert.equal(api.chooseNativeCombatAction({ ...facts, nativeActive: true }, true, true), 'continue-native')
  assert.equal(api.chooseNativeCombatAction({ ...facts, sourceFightFocus: false }, false, true), 'attack')
  assert.equal(api.chooseNativeCombatAction({ ...facts, sourceFightFocus: false }, true, false), 'wait')
  assert.equal(
    api.chooseNativeCombatAction({ ...facts, sourceFightFocus: false, targetVisible: false }, true, true),
    'wait',
  )
  assert.throws(() => api.chooseNativeCombatAction(facts, 1, true), /explicit booleans/)
})
test('a wounded Native actor waits for its current action and uses only a reachable post', () => {
  const facts = { ...ready(), sourceFightFocus: true },
    returning = { posture: 'return-to-post', postReachable: true, ownsIdleGoal: false }
  assert.equal(api.chooseNativeCombatAction(facts, true, true, returning), 'return-to-post')
  assert.equal(api.chooseNativeCombatAction(facts, true, false, returning), 'wait')
  assert.equal(api.chooseNativeCombatAction(facts, true, true, { ...returning, postReachable: false }), 'wait')
  assert.equal(api.chooseNativeCombatAction({ ...facts, actorAvailable: false }, true, true, returning), 'wait')
  assert.equal(api.chooseNativeCombatAction({ ...facts, nativeActive: true }, true, true, returning), 'continue-native')
  assert.equal(
    api.chooseNativeCombatAction({ ...facts, nativePending: true }, true, true, returning),
    'continue-native',
  )
  assert.equal(
    api.chooseNativeCombatAction({ ...facts, nativeActive: true }, true, true, { ...returning, ownsIdleGoal: true }),
    'return-to-post',
  )
  assert.equal(api.chooseNativeCombatAction(facts, true, true, { ...returning, posture: 'hold-post' }), 'wait')
  assert.equal(api.chooseNativeCombatAction(facts, true, true, { ...returning, posture: 'defend-post' }), 'retaliate')
})
test('Source idle may yield after a retreat while the retreat run retains its movement', () => {
  const idle = {
    ...ready(),
    sourceFightFocus: true,
    nativeActive: true,
    nativeCanYieldToRetaliation: true,
    nativeCanYieldToAttack: false,
  }
  assert.equal(api.chooseNativeCombatAction(idle, true, false), 'retaliate')
  assert.equal(
    api.chooseNativeCombatAction({ ...idle, nativeCanYieldToRetaliation: false }, true, false),
    'continue-native',
  )
  assert.equal(api.chooseNativeCombatAction({ ...idle, sourceFightFocus: false }, false, true), 'continue-native')
  assert.equal(
    api.chooseNativeCombatAction({ ...idle, nativeCanYieldToRetaliation: false, nativePending: true }, true, false),
    'continue-native',
  )
  assert.throws(
    () => api.chooseNativeRetaliationIntent({ ...idle, nativeCanYieldToRetaliation: 1 }),
    /explicit booleans/,
  )
})
const options = () => ({
  dataPath: path.resolve(__dirname, '../../../examples/creation-workshop/data'),
  pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  nativeCombat: {
    profile: 'declared-source-native-combat-v1',
    actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
  },
  nativeCombatAi: { profile: 'module-hostile-player-v1', sightRangeTiles: 20, thinkGameMs: 250 },
})
test('native AI cadence follows saved game-clock boundaries and coalesces missed intervals', () => {
  for (const [before, after, expected] of [
    [0, 0, false],
    [0, 80, false],
    [240, 320, true],
    [320, 400, false],
    [0, 2000, true],
    [3344, 3424, false],
    [3424, 3504, true],
  ])
    assert.equal(api.nativeCombatDecisionDue(before, after, 250), expected)
  for (const args of [
    [2, 1, 250],
    [0, 1, 99],
    [0, 1, 5001],
    [0, 1, NaN],
    [0, Infinity, 250],
  ])
    assert.throws(() => api.nativeCombatDecisionDue(...args))
})
test('native AI chooses attack only for available visible actors and retains nonyielding native continuations', () => {
  assert.equal(api.chooseNativeCombatIntent(ready()), 'attack')
  for (const key of ['actorAvailable', 'targetAvailable', 'targetVisible'])
    assert.equal(api.chooseNativeCombatIntent({ ...ready(), [key]: false }), 'wait')
  for (const key of ['nativeActive', 'nativePending'])
    assert.equal(
      api.chooseNativeCombatIntent({ ...ready(), actorAvailable: false, targetAvailable: false, [key]: true }),
      'continue-native',
    )
  for (const key of [
    'actorAvailable',
    'targetAvailable',
    'targetVisible',
    'nativeActive',
    'nativePending',
    'nativeCanYieldToAttack',
  ])
    assert.throws(() => api.chooseNativeCombatIntent({ ...ready(), [key]: 1 }))
})
test('native AI preempts admitted local movement only for an eligible visible target and retains combat commitment', () => {
  const moving = { ...ready(), nativeActive: true, nativeCanYieldToAttack: true }
  assert.equal(api.chooseNativeCombatIntent(moving), 'attack')
  for (const key of ['actorAvailable', 'targetAvailable', 'targetVisible'])
    assert.equal(api.chooseNativeCombatIntent({ ...moving, [key]: false }), 'continue-native')
  assert.equal(api.chooseNativeCombatIntent({ ...moving, nativeCanYieldToAttack: false }), 'continue-native')
  assert.equal(
    api.chooseNativeCombatIntent({ ...moving, nativeCanYieldToAttack: false, nativePending: true }),
    'continue-native',
  )
  for (const invalid of [
    { ...ready(), nativeCanYieldToAttack: true },
    { ...moving, nativePending: true },
  ])
    assert.throws(() => api.chooseNativeCombatIntent(invalid), /may yield/)
})
test('native movement preemption still requires permission and fresh post-script eligibility before one request', () => {
  const facts = { ...ready(), nativeActive: true, nativeCanYieldToAttack: true },
    calls: string[] = []
  assert.equal(
    api.executeNativeCombatDecision(facts, {
      checkPermission() {
        calls.push('script')
        return true
      },
      stillEligible() {
        calls.push('fresh')
        return true
      },
      requestAttack() {
        calls.push('native')
        return true
      },
    }),
    true,
  )
  assert.deepEqual(calls, ['script', 'fresh', 'native'])
  calls.length = 0
  let current = facts
  assert.equal(
    api.executeNativeCombatDecision(facts, {
      checkPermission() {
        calls.push('script')
        current = { ...facts, nativeCanYieldToAttack: false }
        return true
      },
      stillEligible() {
        calls.push('fresh')
        return api.chooseNativeCombatIntent(current) === 'attack'
      },
      requestAttack() {
        calls.push('native')
        return true
      },
    }),
    false,
  )
  assert.deepEqual(calls, ['script', 'fresh'])
  calls.length = 0
  assert.equal(
    api.executeNativeCombatDecision(facts, {
      checkPermission() {
        calls.push('veto')
        return false
      },
      stillEligible() {
        calls.push('fresh')
        return true
      },
      requestAttack() {
        calls.push('native')
        return true
      },
    }),
    false,
  )
  assert.deepEqual(calls, ['veto'])
})
test('native AI tree checks script permission then fresh eligibility before exactly one native request', () => {
  const calls: string[] = [],
    host = {
      checkPermission() {
        calls.push('script')
        return true
      },
      stillEligible() {
        calls.push('fresh')
        return true
      },
      requestAttack() {
        calls.push('native')
        return true
      },
    }
  assert.equal(api.executeNativeCombatDecision(ready(), host), true)
  assert.deepEqual(calls, ['script', 'fresh', 'native'])
  for (const key of ['nativeActive', 'nativePending']) {
    calls.length = 0
    assert.equal(api.executeNativeCombatDecision({ ...ready(), [key]: true }, host), false)
    assert.deepEqual(calls, [])
  }
})
test('native AI veto and post-script invalidation cannot reach the native request', () => {
  let reads = 0,
    requests = 0
  assert.equal(
    api.executeNativeCombatDecision(ready(), {
      checkPermission: () => false,
      stillEligible() {
        reads++
        return true
      },
      requestAttack() {
        requests++
        return true
      },
    }),
    false,
  )
  assert.equal(reads, 0)
  assert.equal(requests, 0)
  assert.equal(
    api.executeNativeCombatDecision(ready(), {
      checkPermission: () => true,
      stillEligible: () => false,
      requestAttack() {
        requests++
        return true
      },
    }),
    false,
  )
  assert.equal(requests, 0)
  const fault = Error('owned permission fault')
  assert.throws(
    () =>
      api.executeNativeCombatDecision(ready(), {
        checkPermission() {
          throw fault
        },
        stillEligible: () => true,
        requestAttack() {
          requests++
          return true
        },
      }),
    error => error === fault,
  )
  assert.equal(requests, 0)
})
test('native AI module policy requires its Native owner and bounded own DATA without calling suppliers', () => {
  let touched = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('AI supplier')
      },
      ownKeys() {
        touched++
        throw Error('AI keys')
      },
    },
  )
  const value = options()
  delete (value as any).nativeCombat
  assert.throws(() => api.createAuthorityServer(value), /Native AI requires a declared Native owner/)
  assert.throws(() => api.createAuthorityServer({ ...options(), nativeCombatAi: proxy }), /explicit module policy DATA/)
  const getter = options()
  Object.defineProperty(getter.nativeCombatAi, 'sightRangeTiles', {
    get() {
      touched++
      throw Error('sight getter')
    },
  })
  assert.throws(() => api.createAuthorityServer(getter), /Native AI requires a declared Native owner/)
  const outer = options()
  Object.defineProperty(outer, 'nativeCombatAi', {
    get() {
      touched++
      throw Error('policy getter')
    },
  })
  assert.throws(() => api.createAuthorityServer(outer), /explicit module policy DATA/)
  assert.equal(touched, 0)
  for (const policy of [
    { ...options().nativeCombatAi, sightRangeTiles: 0 },
    { ...options().nativeCombatAi, sightRangeTiles: 31 },
    { ...options().nativeCombatAi, thinkGameMs: 99 },
    { ...options().nativeCombatAi, thinkGameMs: 5001 },
  ])
    assert.throws(() => api.createAuthorityServer({ ...options(), nativeCombatAi: policy }))
})
test('native AI policy is detached immutable and disabled unless explicitly declared', () => {
  const input = options(),
    server = api.createAuthorityServer(input)
  input.nativeCombatAi.sightRangeTiles = 1
  input.nativeCombatAi.thinkGameMs = 5000
  assert.deepEqual(server.options.nativeCombatAi, {
    profile: 'module-hostile-player-v1',
    sightRangeTiles: 20,
    thinkGameMs: 250,
  })
  assert.equal(Object.isFrozen(server.options.nativeCombatAi), true)
  const ordinary = options()
  delete (ordinary as any).nativeCombatAi
  assert.equal(api.createAuthorityServer(ordinary).options.nativeCombatAi, undefined)
})
test('Native retreat configuration accepts a percent and refuses invalid data without invoking accessors', () => {
  const base = options()
  const nativeCombatAi = { ...base.nativeCombatAi, retreatAtHealthPercent: 35 }
  const server = api.createAuthorityServer({ ...base, nativeCombatAi })
  nativeCombatAi.retreatAtHealthPercent = 60
  assert.equal(server.options.nativeCombatAi.retreatAtHealthPercent, 35)
  for (const value of [0, 100, 35.5, '35', NaN, undefined])
    assert.throws(() =>
      api.createAuthorityServer({ ...base, nativeCombatAi: { ...base.nativeCombatAi, retreatAtHealthPercent: value } }),
    )
  let called = 0
  const accessor = Object.defineProperty({ ...base.nativeCombatAi }, 'retreatAtHealthPercent', {
    get() {
      called++
      return 35
    },
  })
  assert.throws(() => api.createAuthorityServer({ ...base, nativeCombatAi: accessor }))
  assert.equal(called, 0)
})
function scriptFixture(handler: (ctx: any) => any) {
  const off = new Map<string, boolean>(),
    definition = { id: 'owned:kos', name: 'Owned WillKos', realm: 'server', entryPoints: { 0: handler } },
    objects = new Map([
      ['pc', { id: 'pc', type: 'Pc', mapId: 'owned', location: [1, 2] }],
      ['npc', { id: 'npc', type: 'Npc', mapId: 'owned', location: [2, 2] }],
    ])
  const engine = new api.Engine({
    seed: 17,
    resolver: {
      contentIdentity: 'owned-native-ai-v1',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    host: {
      getObject: (id: string) => objects.get(id) ?? null,
      isOff: (id: string) => off.get(id) ?? false,
      emitPresentation() {},
      prepareObjectWrites(writes: any[]) {
        const before = new Map(off)
        return {
          apply() {
            for (const row of writes) off.set(row.targetId, row.off)
          },
          rollback() {
            off.clear()
            for (const row of before) off.set(...row)
          },
        }
      },
    },
  })
  engine.registerAttachment('npc#22', { scriptId: definition.id })
  return {
    engine,
    off,
    permission(draft: any) {
      return draft.invoke({
        scriptId: definition.id,
        attachmentId: 'npc#22',
        attachmentPoint: 22,
        triggererId: 'pc',
        attacheeId: 'npc',
        playerId: 'pc',
      })
    },
  }
}
test('actual WillKos SkipDefault commits script effects while suppressing the native action', () => {
  const f = scriptFixture(ctx => {
      ctx.attachment.counter(0).value++
      return api.flow.skipDefault()
    }),
    before = f.engine.snapshot()
  let requests = 0
  try {
    const tx = f.engine.prepareHostDraft((draft: any) =>
      assert.equal(
        api.executeNativeCombatDecision(ready(), {
          checkPermission: () => f.permission(draft),
          stillEligible: () => true,
          requestAttack() {
            requests++
            return true
          },
        }),
        false,
      ),
    )
    tx.commit()
    tx.flushEffects()
    assert.equal(requests, 0)
    assert.equal(f.engine.snapshot().attachments['npc#22'].counters[0], before.attachments['npc#22'].counters[0] + 1)
  } finally {
    f.engine.dispose()
  }
})
test('actual script mutations and RNG roll back if the subsequent native request faults', () => {
  const f = scriptFixture(ctx => {
      ctx.attachment.counter(0).value++
      ctx.game.random(1, 100)
      return api.flow.runDefault()
    }),
    before = f.engine.snapshot(),
    fault = Error('owned native request failure')
  try {
    assert.throws(
      () =>
        f.engine.prepareHostDraft((draft: any) =>
          api.executeNativeCombatDecision(ready(), {
            checkPermission: () => f.permission(draft),
            stillEligible: () => true,
            requestAttack() {
              throw fault
            },
          }),
        ),
      error => (error as any).cause === fault || error === fault,
    )
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('a real WillKos Off write is observed by the staged eligibility recheck before native execution', () => {
  const f = scriptFixture(ctx => {
    ctx.game.toggleOff(ctx.attachee)
    return api.flow.runDefault()
  })
  let requests = 0
  try {
    const tx = f.engine.prepareHostDraft((draft: any) => {
      assert.equal(
        api.executeNativeCombatDecision(ready(), {
          checkPermission: () => f.permission(draft),
          stillEligible: () => !draft.objectIsOff('npc'),
          requestAttack() {
            requests++
            return true
          },
        }),
        false,
      )
      assert.equal(f.off.get('npc') ?? false, false, 'script effects remain pending until the common commit')
    })
    tx.commit()
    tx.flushEffects()
    assert.equal(requests, 0)
    assert.equal(f.off.get('npc'), true)
  } finally {
    f.engine.dispose()
  }
})
