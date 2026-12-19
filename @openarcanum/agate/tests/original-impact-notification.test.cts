// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.join(root, '@openarcanum/agate/src/server/combat/OriginalImpactNotification.ts')],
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const calls: any[][] = [],
    state: any = {
      fields: { s: { [0x14f]: 16 }, t: { [0x14f]: 15 }, n: { [0x14f]: 16 }, o: { [0x14f]: 4 } },
      dead: false,
      sleeping: false,
      network: 0,
      resting: false,
      leader: null,
      pcLeader: null,
      followers: { s: [], t: [] },
      mode: true,
      hasGoal: false,
      idle: true,
      auto: false,
      goal19: false,
      turn: false,
      distance: 1,
      nearby: { s: [], t: [] },
    },
    record = (name: string, ...args: any[]) => {
      calls.push([name, ...args])
    },
    h: any = {
      guard: (body: () => unknown) => body(),
      intField: (id: string, key: number) => {
        record('field', id, key)
        return state.fields[id]?.[key] ?? 0
      },
      setNpcFlags: (...args: any[]) => {
        record('npc-flags', ...args)
      },
      isDead: () => {
        record('dead')
        return state.dead
      },
      isSleeping: () => {
        record('sleeping')
        return state.sleeping
      },
      wake: (...args: any[]) => {
        record('wake', ...args)
      },
      multiplayerFlags: () => {
        record('network')
        return state.network
      },
      leader: (id: string) => {
        record('leader', id)
        return state.leader
      },
      pcLeader: (id: string) => {
        record('pc-leader', id)
        return state.pcLeader
      },
      isResting: (id: string) => {
        record('resting', id)
        return state.resting
      },
      stopPartyResting: (...args: any[]) => {
        record('stop-rest', ...args)
      },
      followers: (id: string) => {
        record('followers', id)
        return state.followers[id] ?? []
      },
      notifyFollower: (...args: any[]) => {
        record('follower', ...args)
      },
      notifyNpcFromObject: (...args: any[]) => {
        record('object-attacker', ...args)
      },
      notifyNpcTarget: (...args: any[]) => {
        record('npc-tail', ...args)
      },
      notifyPcCallback: (...args: any[]) => {
        record('pc-callback', ...args)
      },
      isCombatMode: () => {
        record('combat-mode')
        return state.mode
      },
      enterCombat: (...args: any[]) => {
        record('enter', ...args)
      },
      localTurnActorEnabled: () => {
        record('turn-enabled')
        return state.turn
      },
      stageLocalTurnActor: (...args: any[]) => {
        record('turn-actor', ...args)
      },
      hasHeader8ZeroGoal: () => {
        record('goal')
        return state.hasGoal
      },
      isFirstGoalRootIdle: () => {
        record('idle')
        return state.idle
      },
      autoAttack: () => {
        record('auto')
        return state.auto
      },
      hasGoal19: () => {
        record('goal19')
        return state.goal19
      },
      startAutoAttack: (...args: any[]) => {
        record('attack', ...args)
      },
      distance: (...args: any[]) => {
        record('distance', ...args)
        return state.distance
      },
      nearbyNpcs: (id: string, radius: number) => {
        record('nearby', id, radius)
        return state.nearby[id]
      },
      notifyNearbyNpc: (...args: any[]) => {
        record('alarm', ...args)
      },
    }
  return {
    h,
    state,
    calls,
    notify: (flags = 0, loudness = 0, source = 's', target = 't') =>
      api.notifyOriginalCombatImpact(h, source, target, loudness, flags),
    effects: () =>
      calls.filter(
        row =>
          ![
            'field',
            'dead',
            'sleeping',
            'network',
            'pc-leader',
            'resting',
            'combat-mode',
            'goal',
            'idle',
            'auto',
            'goal19',
            'turn-enabled',
            'leader',
          ].includes(row[0]),
      ),
  }
}
test('impact NULL operands return before any object or gameplay supplier', () => {
  for (const [source, target] of [
    [null, 't'],
    ['s', null],
  ]) {
    const f = fixture()
    api.notifyOriginalCombatImpact(f.h, source, target, 99, 0)
    assert.deepEqual(f.calls, [])
  }
})
test('immune and dead targets stop before sleeping and base-field suppliers', () => {
  const immune = fixture()
  immune.state.fields.t[0xdb] = 0x200
  immune.notify()
  assert.deepEqual(immune.calls, [
    ['field', 't', 0x14f],
    ['field', 't', 0xdb],
  ])
  const dead = fixture()
  dead.state.dead = true
  dead.notify()
  assert.deepEqual(dead.calls, [['field', 't', 0x14f], ['field', 't', 0xdb], ['dead']])
})
test('sleeping wake precedes Off and self-target rejection', () => {
  const f = fixture()
  f.state.sleeping = true
  f.state.fields.t[0x13] = 2
  f.notify()
  assert.deepEqual(f.effects(), [['wake', 't']])
  assert.equal(
    f.calls.some(r => r[0] === 'network'),
    false,
  )
  const self = fixture()
  self.state.sleeping = true
  self.notify(0, 0, 's', 's')
  assert.deepEqual(self.effects(), [['wake', 's']])
})
test('Destroyed alone is not an impact-notification rejection mask', () => {
  const f = fixture()
  f.state.fields.t[0x13] = 1
  f.notify(2)
  assert.equal(
    f.calls.some(r => r[0] === 'field' && r[1] === 's'),
    true,
  )
  assert.equal(
    f.calls.some(r => r[0] === 'resting'),
    true,
  )
})
test('special name and wall targets return before network and follower work', () => {
  for (const fields of [{ [0x16]: 0x1a3f }, { [0x14f]: 0 }]) {
    const f = fixture()
    Object.assign(f.state.fields.t, fields)
    f.notify()
    assert.equal(
      f.calls.some(r => r[0] === 'network'),
      false,
    )
    assert.deepEqual(f.effects(), [])
  }
})
test('legacy client-only execution stops before attacker type reads', () => {
  const f = fixture()
  f.state.network = 1
  f.notify()
  assert.equal(
    f.calls.some(r => r[0] === 'field' && r[1] === 's'),
    false,
  )
  assert.deepEqual(f.effects(), [])
  f.state.network = 3
  f.calls.length = 0
  f.notify()
  assert.equal(
    f.calls.some(r => r[0] === 'pc-callback'),
    true,
  )
})
test('noncritter attackers notify only NPC targets without follower propagation', () => {
  const f = fixture()
  f.state.fields.t[0x14f] = 16
  f.notify(0, 0, 'o')
  assert.deepEqual(f.effects(), [['object-attacker', 't', 'o']])
  const pc = fixture()
  pc.notify(0, 0, 'o')
  assert.deepEqual(pc.effects(), [])
})
test('leader-only flags use direct leader and exact native override bits', () => {
  const f = fixture()
  f.state.leader = 'pc'
  f.notify(5)
  assert.deepEqual(f.effects(), [['follower', 's', 'pc', 't', 1, 0, 1]])
  const absent = fixture()
  absent.notify(4)
  assert.deepEqual(absent.effects(), [])
})
test('impact preserves both copied follower passes and does not insert their owners', () => {
  const f = fixture()
  f.state.followers.s = ['b', 'a', 'b']
  f.state.followers.t = ['c']
  f.notify(1)
  assert.deepEqual(f.effects(), [
    ['followers', 's'],
    ['follower', 'b', 's', 't', 1, 1, 0],
    ['follower', 'a', 's', 't', 1, 1, 0],
    ['follower', 'b', 's', 't', 1, 1, 0],
    ['pc-callback', 't'],
    ['followers', 't'],
    ['follower', 'c', 't', 's', 0, 1, 0],
  ])
})
test('follower propagation copies the native list before reached callbacks mutate its source', () => {
  const f = fixture()
  f.state.followers.s = ['a', 'b']
  f.h.notifyFollower = (...args: any[]) => {
    f.calls.push(['follower', ...args])
    f.state.followers.s.length = 0
  }
  api.propagateOriginalImpactFollowers(f.h, 's', 't', 1, 0)
  assert.deepEqual(f.effects(), [
    ['followers', 's'],
    ['follower', 'a', 's', 't', 1, 0, 0],
    ['follower', 'b', 's', 't', 1, 0, 0],
  ])
})
test('skip flag still stops resting and clears NPC bit800 before its target tail', () => {
  const f = fixture()
  f.state.fields.t[0x14f] = 16
  f.state.fields.t[0x118] = 0x842
  f.state.pcLeader = 'pc'
  f.state.resting = true
  f.notify(3)
  assert.deepEqual(f.effects(), [
    ['stop-rest', 'pc'],
    ['npc-flags', 't', 0x42],
    ['npc-tail', 't', 's', 16, 1],
  ])
})
test('noncritter targets receive attacker followers but no target combat or alarms', () => {
  const f = fixture()
  f.state.fields.t[0x14f] = 4
  f.state.followers.s = ['x']
  f.notify()
  assert.deepEqual(f.effects(), [
    ['followers', 's'],
    ['follower', 'x', 's', 't', 1, 0, 0],
  ])
})
test('PC impact callback and combat entry precede turn bookkeeping and auto attack', () => {
  const f = fixture()
  f.state.mode = false
  f.state.turn = true
  f.state.auto = true
  api.notifyOriginalPcCombatImpact(f.h, 't', 's')
  assert.deepEqual(f.calls, [
    ['pc-callback', 't'],
    ['combat-mode'],
    ['enter', 't'],
    ['turn-enabled'],
    ['turn-actor', 's'],
    ['goal'],
    ['auto'],
    ['goal19'],
    ['attack', 't', 's'],
  ])
})
test('retained non-idle PC goal returns before auto-attack suppliers', () => {
  const f = fixture()
  f.state.hasGoal = true
  f.state.idle = false
  f.h.autoAttack = () => {
    throw Error('unreached auto attack')
  }
  api.notifyOriginalPcCombatImpact(f.h, 't', 's')
  assert.deepEqual(f.calls, [['pc-callback', 't'], ['combat-mode'], ['goal'], ['idle']])
})
test('existing combat does not query turn policy and existing goal19 suppresses duplicate attack', () => {
  const f = fixture()
  f.state.auto = true
  f.state.goal19 = true
  api.notifyOriginalPcCombatImpact(f.h, 't', 's')
  assert.equal(
    f.calls.some(r => r[0] === 'turn-enabled' || r[0] === 'attack'),
    false,
  )
})
test('nearby alarms preserve both query orders and duplicate witnesses', () => {
  const f = fixture()
  f.state.distance = 2
  f.state.nearby.s = ['b', 'a']
  f.state.nearby.t = ['a']
  api.alertOriginalNearbyNpcs(f.h, 't', 's', 1)
  assert.deepEqual(f.calls, [
    ['distance', 's', 't'],
    ['nearby', 's', 8],
    ['alarm', 'b', 's', 't', 1],
    ['alarm', 'a', 's', 't', 1],
    ['nearby', 't', 8],
    ['alarm', 'a', 's', 't', 1],
  ])
})
test('nearby query gates use strict30 and greater-than1 distance with native radii', () => {
  for (const [distance, centers] of [
    [0, ['s']],
    [1, ['s']],
    [2, ['s', 't']],
    [29, ['s', 't']],
    [30, ['t']],
    [31, ['t']],
  ] as const) {
    const f = fixture()
    f.state.distance = distance
    api.alertOriginalNearbyNpcs(f.h, 't', 's', 2)
    assert.deepEqual(
      f.calls.filter(r => r[0] === 'nearby'),
      centers.map(c => ['nearby', c, 15]),
    )
  }
  assert.deepEqual(api.ORIGINAL_IMPACT_ALERT_RADII, [2, 8, 15])
})
test('malformed follower arrays refuse accessors without invoking them', () => {
  const f = fixture()
  let reads = 0
  f.state.followers.s = Object.defineProperty([], 0, {
    get() {
      reads++
      throw Error('supplier')
    },
  })
  assert.throws(() => f.notify(), /dense own DATA/)
  assert.equal(reads, 0)
})
test('asynchronous mutations and replayed guards stop subsequent gameplay suppliers', () => {
  const f = fixture()
  f.h.notifyPcCallback = () => Promise.reject(Error('async native callback'))
  assert.throws(() => api.notifyOriginalPcCombatImpact(f.h, 't', 's'), /synchronous native result/)
  assert.equal(
    f.calls.some(r => r[0] === 'combat-mode'),
    false,
  )
  const twice = fixture()
  twice.h.guard = (body: () => unknown) => {
    body()
    body()
  }
  assert.throws(() => twice.notify(2), /guard replay/)
})
export type {}
