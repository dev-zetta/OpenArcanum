// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueCombatExitHost } from '../src/server/dialogue/OriginalDialogueCombatExit'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let evaluate: typeof import('../src/server/dialogue/OriginalDialogueCombatExit').canOriginalDialogueExitCombat
let fighting: typeof import('../src/server/dialogue/OriginalDialogueCombatExit').isOriginalDialogueNpcFighting
before(async () => {
  const { build } = await import('esbuild'),
    file = path.resolve(__dirname, '../src/server/dialogue/OriginalDialogueCombatExit.ts'),
    built = await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(file, module) as any
  mod.filename = file
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, file)
  evaluate = mod.exports.canOriginalDialogueExitCombat
  fighting = mod.exports.isOriginalDialogueNpcFighting
})
function fixture() {
  const calls: string[] = [],
    followers = ['follower'],
    npcs = ['npc'],
    state = {
      mode: 1 as 0 | 1,
      actorCanAct: 1 as 0 | 1,
      goal: 0 as 0 | 1,
      focus: 'pc' as string | null,
      npcCanAct: 1 as 0 | 1,
      fighting: 1 as 0 | 1,
    }
  const host: OriginalDialogueCombatExitHost<string> = {
    guard: body => body(),
    combatMode: actor => {
      calls.push('mode:' + actor)
      return state.mode
    },
    canAct: actor => {
      calls.push('can:' + actor)
      return actor === 'pc' ? state.actorCanAct : state.npcCanAct
    },
    hasCompatibleGoal: (actor, goal) => {
      calls.push('goal:' + actor + ':' + goal)
      return state.goal
    },
    recursiveFollowers: actor => {
      calls.push('followers:' + actor)
      return followers
    },
    nearbyNpcs: (actor, mask) => {
      calls.push('nearby:' + actor + ':' + mask)
      return npcs
    },
    combatFocus: npc => {
      calls.push('focus:' + npc)
      return state.focus
    },
    isFighting: npc => {
      calls.push('fighting:' + npc)
      return state.fighting
    },
    sameObject: (a, b) => {
      calls.push('same:' + a + ':' + b)
      return a === b
    },
    releaseList: list => {
      assert.ok(list === followers || list === npcs)
      calls.push('release:' + (list === npcs ? 'nearby' : 'followers'))
    },
  }
  return { host, state, calls, followers, npcs, run: () => evaluate(host, 'pc') }
}
test('mode off and inactive actor allow exit without reading goals or lists', () => {
  const off = fixture()
  off.state.mode = 0
  assert.equal(off.run(), 1)
  assert.deepEqual(off.calls, ['mode:pc'])
  const inactive = fixture()
  inactive.state.actorCanAct = 0
  assert.equal(inactive.run(), 1)
  assert.deepEqual(inactive.calls, ['mode:pc', 'can:pc'])
})
test('compatible goal19 refuses before follower or vicinity acquisition', () => {
  const f = fixture()
  f.state.goal = 1
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['mode:pc', 'can:pc', 'goal:pc:19'])
})
test('a fighting NPC focused on the player refuses in native read and release order', () => {
  const f = fixture()
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, [
    'mode:pc',
    'can:pc',
    'goal:pc:19',
    'followers:pc',
    'nearby:pc:65536',
    'focus:npc',
    'same:pc:pc',
    'can:npc',
    'fighting:npc',
    'release:nearby',
    'release:followers',
  ])
})
test('a fighting NPC focused on a follower refuses while an unrelated focus permits exit', () => {
  const f = fixture()
  f.state.focus = 'follower'
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls.slice(5), [
    'focus:npc',
    'same:follower:pc',
    'same:follower:follower',
    'can:npc',
    'fighting:npc',
    'release:nearby',
    'release:followers',
  ])
  const unrelated = fixture()
  unrelated.state.focus = 'stranger'
  assert.equal(unrelated.run(), 1)
  assert.equal(unrelated.calls.includes('can:npc'), false)
})
test('focus is read before NPC liveness and an inactive match never reads Fighting', () => {
  const f = fixture()
  f.state.npcCanAct = 0
  assert.equal(f.run(), 1)
  assert.ok(f.calls.indexOf('focus:npc') < f.calls.indexOf('can:npc'))
  assert.equal(f.calls.includes('fighting:npc'), false)
})
test('combat focus alone never implies Fighting, including fleeing or surrendered providers', () => {
  for (const focus of ['pc', 'follower']) {
    const f = fixture()
    f.state.focus = focus
    f.state.fighting = 0
    assert.equal(f.run(), 1)
    assert.equal(f.calls.includes('fighting:npc'), true)
  }
})
test('4AAAA0 composes actual DA and NPC_FLAGS reads with fleeing and surrender precedence', () => {
  for (const flags of [0, 0x10, 0x4000, 0x4010])
    for (const npcFlags of [0, 1, 0x80000001]) {
      const f = fixture(),
        reads: number[] = []
      f.host.isFighting = actor =>
        fighting(
          {
            guard: body => body(),
            intField: (id, key) => {
              assert.equal(id, actor)
              reads.push(key)
              return key === 0xda ? flags : npcFlags
            },
          },
          actor,
        )
      assert.equal(f.run(), flags === 0 && (npcFlags & 1) !== 0 ? 0 : 1)
      assert.deepEqual(reads, flags & 0x10 ? [0xda] : flags & 0x4000 ? [0xda, 0xda] : [0xda, 0xda, 0x118])
    }
})
test('duplicate followers repeat liveness and fighting reads without deduplication', () => {
  const f = fixture()
  f.followers.push('follower')
  f.state.focus = 'follower'
  f.state.fighting = 0
  assert.equal(f.run(), 1)
  assert.equal(f.calls.filter(call => call === 'can:npc').length, 2)
  assert.equal(f.calls.filter(call => call === 'fighting:npc').length, 2)
})
test('vicinity ordering and duplicate NPC entries remain observable until first refusal', () => {
  const f = fixture()
  f.npcs.push('npc', 'later')
  let count = 0
  f.host.isFighting = npc => {
    f.calls.push('fighting:' + npc)
    return ++count === 2 ? 1 : 0
  }
  assert.equal(f.run(), 0)
  assert.equal(count, 2)
  assert.equal(f.calls.includes('focus:later'), false)
})
test('null focus still compares against the player and ordered followers without liveness reads', () => {
  const f = fixture()
  f.state.focus = null
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls.slice(5), [
    'focus:npc',
    'same:null:pc',
    'same:null:follower',
    'release:nearby',
    'release:followers',
  ])
})
test('empty follower and vicinity lists are valid acquired results and are released in order', () => {
  const f = fixture()
  f.followers.length = 0
  f.npcs.length = 0
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls.slice(-2), ['release:nearby', 'release:followers'])
})
test('provider faults release both acquired lists and failed vicinity acquisition releases only followers', () => {
  const f = fixture()
  f.host.combatFocus = () => {
    throw Error('owned focus failure')
  }
  assert.throws(f.run, /owned focus failure/)
  assert.deepEqual(f.calls.slice(-2), ['release:nearby', 'release:followers'])
  const query = fixture()
  query.host.nearbyNpcs = () => {
    throw Error('owned query failure')
  }
  assert.throws(query.run, /owned query failure/)
  assert.equal(query.calls.at(-1), 'release:followers')
  assert.equal(query.calls.includes('release:nearby'), false)
})
test('sparse or accessor lists fault without invoking entry getters and release acquired lists', () => {
  for (const nearby of [false, true]) {
    const f = fixture(),
      list = nearby ? f.npcs : f.followers
    let reads = 0
    Object.defineProperty(list, '0', {
      get() {
        reads++
        return 'npc'
      },
      configurable: true,
    })
    assert.throws(f.run, /own query list DATA/)
    assert.equal(reads, 0)
    assert.equal(f.calls.at(-1), 'release:followers')
    assert.equal(f.calls.includes('release:nearby'), nearby)
  }
})
test('invalid native results and rejected asynchronous providers fault synchronously without unhandled rejections', async () => {
  for (const name of [
    'combatMode',
    'canAct',
    'hasCompatibleGoal',
    'recursiveFollowers',
    'nearbyNpcs',
    'combatFocus',
    'sameObject',
    'isFighting',
    'releaseList',
  ] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => Promise.reject(Error('owned async ' + name))
    assert.throws(f.run, /synchronously/)
  }
  for (const name of ['combatMode', 'canAct', 'hasCompatibleGoal', 'isFighting'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => 2
    assert.throws(f.run, /must be0 or1/)
  }
  const identity = fixture()
  ;(identity.host as any).sameObject = () => 1
  assert.throws(identity.run, /identity/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
test('guard bypass, replay, swallowed failure and asynchronous guards never forge eligibility', async () => {
  const bypass = fixture()
  bypass.host.guard = (() => 1) as any
  assert.throws(bypass.run, /synchronous combat-exit guard/)
  assert.equal(bypass.calls.length, 0)
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(replay.run, /replay/)
  const swallowed = fixture()
  swallowed.host.combatMode = () => {
    throw Error('owned mode fault')
  }
  swallowed.host.guard = (body => {
    try {
      return body()
    } catch {
      return 1
    }
  }) as any
  assert.throws(swallowed.run, /owned mode fault/)
  const async = fixture()
  async.host.guard = (async body => body()) as any
  assert.throws(async.run, /synchronously/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
