// SPDX-License-Identifier: GPL-3.0-or-later
// Original C/ASM evidence: private corpse-inventory attempt1 and
// 2026-11-09-critter-destruction attempt1. These tests grant no live actor.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & {
  _nodeModulePaths(root: string): string[]
}
type Api = typeof import('../src/server/combat/OriginalCritterRemoval')
type RemovalHost = import('../src/server/combat/OriginalCritterRemoval').OriginalCritterRemovalHost
type WaitingHost = import('../src/server/combat/OriginalCritterRemoval').OriginalWaitingFollowerHost
type FollowerHost = import('../src/server/combat/OriginalCritterRemoval').OriginalFollowerRemovalHost
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/combat/OriginalCritterRemoval'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'critter-removal-test.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

function removal(type = 16) {
  const trace: string[] = []
  const state = { type, networkResult: 0 }
  const host: RemovalHost = {
    guard: body => body(),
    objectType: actor => {
      assert.equal(actor, 'actor')
      trace.push('type')
      return state.type
    },
    removeNetworkPlayer: () => {
      trace.push('network')
      return state.networkResult
    },
    resumeWaitingFollower: (actor, mode) => {
      assert.equal(actor, 'actor')
      assert.equal(mode, 1)
      trace.push('resume')
    },
    removeFollower: actor => {
      assert.equal(actor, 'actor')
      trace.push('remove')
    },
  }
  return { host, state, trace }
}

function waiting() {
  const trace: string[] = []
  const state = { type: 16, network: 0, leader: 'leader' as string | null, flags: 0x2408, reason: 0, recruitResult: 1 }
  const host: WaitingHost = {
    guard: body => body(),
    objectType: () => {
      trace.push('type')
      return state.type
    },
    multiplayerFlags: () => {
      trace.push('network')
      return state.network
    },
    leader: () => {
      trace.push('leader')
      return state.leader
    },
    npcFlags: () => {
      trace.push('flags')
      return state.flags
    },
    recruitmentReason: (actor, leader, mode) => {
      assert.equal(actor, 'actor')
      assert.equal(leader, 'leader')
      assert.equal(mode, 0)
      trace.push('eligibility')
      return state.reason
    },
    setNpcFlags: (actor, flags) => {
      assert.equal(actor, 'actor')
      trace.push('write-flags')
      state.flags = flags
    },
    setLeader: (actor, leader) => {
      assert.equal(actor, 'actor')
      trace.push('clear-leader')
      state.leader = leader
    },
    cancelWaitingEvents: (actor, type) => {
      assert.equal(actor, 'actor')
      assert.equal(type, 17)
      trace.push('cancel17')
    },
    recruitFollower: (actor, leader, mode) => {
      assert.equal(actor, 'actor')
      assert.equal(state.leader, null)
      assert.equal(state.flags & 8, 0)
      trace.push('recruit:' + leader + ':' + mode)
      state.leader = leader
      return state.recruitResult
    },
  }
  return { host, state, trace }
}

function follower(members: (string | null)[] = ['before', 'actor', 'after', null]) {
  const trace: string[] = []
  const state = { leader: 'leader' as string | null, members: [...members], flags: 0x8408, concealed: 1 }
  const host: FollowerHost = {
    guard: body => body(),
    leader: () => {
      trace.push('leader')
      return state.leader
    },
    beforeFollowerRemoval: () => {
      trace.push('prepare')
    },
    followerCount: leader => {
      assert.equal(leader, 'leader')
      trace.push('count')
      return state.members.length
    },
    followerAt: (leader, index) => {
      assert.equal(leader, 'leader')
      trace.push('read:' + index)
      return state.members[index]!
    },
    setFollower: (leader, index, value) => {
      assert.equal(leader, 'leader')
      trace.push('write:' + index)
      state.members[index] = value
    },
    removeFollowerEntry: (leader, index) => {
      assert.equal(leader, 'leader')
      trace.push('erase:' + index)
      state.members.splice(index, 1)
    },
    setLeader: (actor, leader) => {
      assert.equal(actor, 'actor')
      trace.push('clear-leader')
      state.leader = leader
    },
    interruptAnimation: (actor, priority, argument, mode) => {
      assert.equal(actor, 'actor')
      assert.equal(priority, 5)
      assert.equal(argument, 0)
      assert.equal(mode, 1)
      trace.push('interrupt')
      return 0
    },
    refreshAnimation: () => {
      trace.push('animation')
    },
    npcFlags: () => {
      trace.push('flags')
      return state.flags
    },
    setNpcFlags: (actor, flags) => {
      assert.equal(actor, 'actor')
      trace.push('write-flags')
      state.flags = flags
    },
    finishPartyChange: () => {
      trace.push('party')
    },
    isConcealed: () => {
      trace.push('concealment')
      return state.concealed
    },
    setConcealed: (actor, value) => {
      assert.equal(actor, 'actor')
      assert.equal(value, 0)
      trace.push('unconceal')
      state.concealed = value
    },
  }
  return { host, state, trace }
}
const waitingPrefix = ['type', 'network', 'leader', 'flags']
const waitingWrites = ['flags', 'write-flags', 'clear-leader', 'cancel17']
const followerTail = [
  'clear-leader',
  'interrupt',
  'animation',
  'flags',
  'write-flags',
  'party',
  'concealment',
  'unconceal',
]

test('45E180 resumes an NPC before removal and keeps its captured TYPE across callbacks', () => {
  const f = removal()
  f.host.resumeWaitingFollower = () => {
    f.trace.push('resume')
    f.state.type = 3
  }
  assert.equal(api.removeOriginalCritter(f.host, 'actor'), 1)
  assert.deepEqual(f.trace, ['type', 'resume', 'remove'])
})
test('PC helper zero does not change the successful Critter-removal return or read NPC ports', () => {
  const f = removal(15)
  assert.equal(api.removeOriginalCritter(f.host, 'actor'), 1)
  assert.deepEqual(f.trace, ['type', 'network'])
  const n = removal(3)
  assert.equal(api.removeOriginalCritter(n.host, 'actor'), 0)
  assert.deepEqual(n.trace, ['type'])
})
test('waiting resume clears bit8 and leader before cancelling17 and recruiting with the captured leader', () => {
  const f = waiting()
  api.resumeOriginalWaitingFollower(f.host, 'actor', 1)
  assert.deepEqual(f.trace, [...waitingPrefix, ...waitingWrites, 'recruit:leader:1'])
  assert.equal(f.state.flags, 0x2400)
  assert.equal(f.state.leader, 'leader')
})
test('mode0 checks eligibility; any nonzero native reason preserves the entire waiting state', () => {
  for (const reason of [-1, 1, 7]) {
    const f = waiting()
    f.state.reason = reason
    api.resumeOriginalWaitingFollower(f.host, 'actor', 0)
    assert.deepEqual(f.trace, [...waitingPrefix, 'eligibility'])
    assert.equal(f.state.flags, 0x2408)
    assert.equal(f.state.leader, 'leader')
  }
  const f = waiting()
  api.resumeOriginalWaitingFollower(f.host, 'actor', 0)
  assert.deepEqual(f.trace, [...waitingPrefix, 'eligibility', ...waitingWrites, 'recruit:leader:0'])
})
test('the second flags read preserves callback changes; a nonzero mode skips eligibility and forwards verbatim', () => {
  const f = waiting()
  let reads = 0
  f.host.npcFlags = () => {
    f.trace.push('flags')
    return ++reads === 1 ? f.state.flags : 0x80002008
  }
  api.resumeOriginalWaitingFollower(f.host, 'actor', -3)
  assert.equal(f.state.flags, 0x80002000)
  assert.deepEqual(f.trace, [...waitingPrefix, ...waitingWrites, 'recruit:leader:-3'])
})
test('waiting resume honors non-NPC, client-network, absent leader and absent bit8 early returns', () => {
  const pc = waiting()
  pc.state.type = 15
  api.resumeOriginalWaitingFollower(pc.host, 'actor', 1)
  assert.deepEqual(pc.trace, ['type'])
  const client = waiting()
  client.state.network = 1
  api.resumeOriginalWaitingFollower(client.host, 'actor', 1)
  assert.deepEqual(client.trace, ['type', 'network'])
  const unled = waiting()
  unled.state.leader = null
  api.resumeOriginalWaitingFollower(unled.host, 'actor', 1)
  assert.deepEqual(unled.trace, ['type', 'network', 'leader'])
  const active = waiting()
  active.state.flags &= ~8
  api.resumeOriginalWaitingFollower(active.host, 'actor', 1)
  assert.deepEqual(active.trace, waitingPrefix)
  const server = waiting()
  server.state.network = 3
  api.resumeOriginalWaitingFollower(server.host, 'actor', 1)
  assert.equal(server.trace.includes('cancel17'), true)
})
test('an ignored failed recruit still allows 45E180 to remove the fresh current relationship', () => {
  const w = waiting(),
    f = follower(),
    outer = removal()
  w.state.recruitResult = 0
  w.host.recruitFollower = () => {
    w.trace.push('failed-recruit')
    w.state.leader = null
    return 0
  }
  outer.host.resumeWaitingFollower = (actor, mode) => api.resumeOriginalWaitingFollower(w.host, actor, mode)
  f.host.leader = () => {
    f.trace.push('fresh-leader')
    return w.state.leader
  }
  outer.host.removeFollower = actor => api.removeOriginalFollower(f.host, actor)
  assert.equal(api.removeOriginalCritter(outer.host, 'actor'), 1)
  assert.deepEqual(f.trace, ['fresh-leader'])
  assert.equal(w.trace.at(-1), 'failed-recruit')
})
test('successful waiting resume and follower removal compose through the same mutable relationship', () => {
  const w = waiting(),
    f = follower(['before']),
    outer = removal()
  w.host.recruitFollower = (actor, leader, mode) => {
    assert.equal(w.state.leader, null)
    assert.equal(mode, 1)
    f.state.members.push(actor)
    w.state.leader = leader
    w.state.flags |= 0x400
    return 1
  }
  f.host.leader = () => w.state.leader
  f.host.setLeader = (_actor, leader) => {
    w.state.leader = leader
  }
  f.host.npcFlags = () => w.state.flags
  f.host.setNpcFlags = (_actor, flags) => {
    w.state.flags = flags
  }
  outer.host.resumeWaitingFollower = (actor, mode) => api.resumeOriginalWaitingFollower(w.host, actor, mode)
  outer.host.removeFollower = actor => api.removeOriginalFollower(f.host, actor)
  assert.equal(api.removeOriginalCritter(outer.host, 'actor'), 1)
  assert.deepEqual(f.state.members, ['before'])
  assert.equal(w.state.leader, null)
  assert.equal(w.state.flags, 0x2000)
  assert.equal(f.state.concealed, 0)
})
test('45E040 shifts the tail in order, removes only its last array entry and runs the complete cleanup', () => {
  const f = follower()
  api.removeOriginalFollower(f.host, 'actor')
  assert.deepEqual(f.state.members, ['before', 'after', null])
  assert.deepEqual(f.trace, [
    'leader',
    'prepare',
    'count',
    'read:0',
    'read:1',
    'read:2',
    'write:1',
    'read:3',
    'write:2',
    'erase:3',
    ...followerTail,
  ])
  assert.equal(f.state.leader, null)
  assert.equal(f.state.flags, 0x8008)
  assert.equal(f.state.concealed, 0)
})
test('duplicate membership removes only the first match; the final match needs no shift', () => {
  const f = follower(['actor', 'x', 'actor'])
  api.removeOriginalFollower(f.host, 'actor')
  assert.deepEqual(f.state.members, ['x', 'actor'])
  const last = follower(['x', 'actor'])
  api.removeOriginalFollower(last.host, 'actor')
  assert.deepEqual(last.state.members, ['x'])
  assert.deepEqual(last.trace.slice(0, 6), ['leader', 'prepare', 'count', 'read:0', 'read:1', 'erase:1'])
})
test('missing membership and empty lists still clear the leader and run cleanup, without deleting an entry', () => {
  for (const members of [[], ['x', null]]) {
    const f = follower(members)
    api.removeOriginalFollower(f.host, 'actor')
    assert.deepEqual(f.state.members, members)
    assert.equal(f.state.leader, null)
    assert.equal(
      f.trace.some(name => name.startsWith('erase:')),
      false,
    )
    assert.deepEqual(f.trace.slice(-followerTail.length), followerTail)
  }
})
test('no leader returns before any removal side effects; a nonpositive native count skips only the scan', () => {
  const f = follower()
  f.state.leader = null
  api.removeOriginalFollower(f.host, 'actor')
  assert.deepEqual(f.trace, ['leader'])
  const negative = follower()
  negative.host.followerCount = () => -1
  api.removeOriginalFollower(negative.host, 'actor')
  assert.deepEqual(negative.trace, ['leader', 'prepare', ...followerTail])
})
test('post-animation flags and concealment are read fresh, preserving unrelated bits and skipped writes', () => {
  const f = follower()
  f.host.refreshAnimation = () => {
    f.trace.push('animation')
    f.state.flags = 0x80000420
  }
  f.host.finishPartyChange = () => {
    f.trace.push('party')
    f.state.concealed = 0
  }
  api.removeOriginalFollower(f.host, 'actor')
  assert.equal(f.state.flags, 0x80000020)
  assert.equal(f.trace.includes('unconceal'), false)
  const g = follower()
  g.state.flags &= ~0x400
  api.removeOriginalFollower(g.host, 'actor')
  assert.equal(g.trace.includes('write-flags'), false)
})
test('captured leader and list length stay fixed through array writes and relationship callbacks', () => {
  const f = follower(['actor', 'a', 'b'])
  let counts = 0
  f.host.followerCount = leader => {
    assert.equal(leader, 'leader')
    counts++
    return 3
  }
  f.host.beforeFollowerRemoval = () => {
    f.trace.push('prepare')
    f.state.leader = 'changed'
  }
  api.removeOriginalFollower(f.host, 'actor')
  assert.equal(counts, 1)
  assert.deepEqual(f.state.members, ['a', 'b'])
  assert.equal(f.state.leader, null)
})
test('excessive or invalid list counts fault before any scan, array write or later cleanup', () => {
  for (const count of [4097, 0x80000000, NaN, 1.5]) {
    const f = follower()
    f.host.followerCount = () => count
    assert.throws(() => api.removeOriginalFollower(f.host, 'actor'), /bound|signed32/)
    assert.deepEqual(f.trace, ['leader', 'prepare'])
    assert.equal(f.state.leader, 'leader')
  }
})
test('reached native faults preserve the prefix and never claim later work completed', () => {
  const w = waiting()
  w.host.cancelWaitingEvents = () => {
    throw Error('owned event17 failure')
  }
  assert.throws(() => api.resumeOriginalWaitingFollower(w.host, 'actor', 1), /owned event17 failure/)
  assert.equal(
    w.trace.some(name => name.startsWith('recruit:')),
    false,
  )
  const f = follower()
  f.host.interruptAnimation = () => {
    throw Error('owned animation failure')
  }
  assert.throws(() => api.removeOriginalFollower(f.host, 'actor'), /owned animation failure/)
  assert.equal(f.trace.includes('flags'), false)
  assert.equal(f.trace.includes('party'), false)
})
test('ports reject accessor, proxy and async suppliers without invoking their traps or bodies', () => {
  let touched = 0
  for (const descriptor of [
    {
      get() {
        touched++
        throw Error('getter')
      },
    },
    {
      value: async () => {
        touched++
        return 16
      },
    },
    {
      value: new Proxy(() => 16, {
        apply() {
          touched++
          return 16
        },
      }),
    },
  ]) {
    const f = removal()
    Object.defineProperty(f.host, 'objectType', descriptor)
    assert.throws(() => api.removeOriginalCritter(f.host, 'actor'), /port/)
  }
  const foreign = new Proxy(
    {},
    {
      getOwnPropertyDescriptor() {
        touched++
        throw Error('proxy')
      },
    },
  )
  assert.throws(() => api.removeOriginalCritter(foreign as RemovalHost, 'actor'), /ports/)
  const f = follower()
  Object.defineProperty(f.host, 'leader', { value: () => foreign })
  assert.throws(() => api.removeOriginalFollower(f.host, 'actor'), /identity/)
  assert.equal(touched, 0)
})
test('guard omission, replay, swallowed faults and replacement results cannot manufacture success', () => {
  const omit = removal()
  Object.defineProperty(omit.host, 'guard', { value: () => undefined })
  assert.throws(() => api.removeOriginalCritter(omit.host, 'actor'), /guard/)
  assert.deepEqual(omit.trace, [])
  const replay = removal()
  Object.defineProperty(replay.host, 'guard', {
    value: (body: () => unknown) => {
      body()
      return body()
    },
  })
  assert.throws(() => api.removeOriginalCritter(replay.host, 'actor'), /replay/)
  const replace = removal()
  Object.defineProperty(replace.host, 'guard', {
    value: (body: () => unknown) => {
      body()
      return 0
    },
  })
  assert.throws(() => api.removeOriginalCritter(replace.host, 'actor'), /guard/)
  const swallow = removal()
  swallow.host.objectType = () => {
    throw Error('real fault')
  }
  Object.defineProperty(swallow.host, 'guard', {
    value: (body: () => unknown) => {
      try {
        body()
      } catch {}
      return 1
    },
  })
  assert.throws(() => api.removeOriginalCritter(swallow.host, 'actor'), /guard/)
  const hideReplay = removal()
  Object.defineProperty(hideReplay.host, 'guard', {
    value: (body: () => unknown) => {
      const result = body()
      try {
        body()
      } catch {}
      return result
    },
  })
  assert.throws(() => api.removeOriginalCritter(hideReplay.host, 'actor'), /guard/)
})
test('native scalar/void contracts and bounded identities reject malformed results at the reached boundary', () => {
  for (const value of [undefined, true, 1.5, 0x80000000]) {
    const f = removal()
    Object.defineProperty(f.host, 'removeNetworkPlayer', { value: () => value })
    f.state.type = 15
    assert.throws(() => api.removeOriginalCritter(f.host, 'actor'), /signed32/)
  }
  const w = waiting()
  Object.defineProperty(w.host, 'setLeader', { value: () => 0 })
  assert.throws(() => api.resumeOriginalWaitingFollower(w.host, 'actor', 1), /void/)
  assert.equal(w.trace.includes('cancel17'), false)
  for (const actor of ['', 'a\n', 'a'.repeat(2049)]) {
    const f = removal()
    assert.throws(() => api.removeOriginalCritter(f.host, actor), /identity/)
    assert.deepEqual(f.trace, [])
  }
})
test('an ordinary rejected Promise is observed while asynchronous removal is refused', async () => {
  const f = removal(15)
  Object.defineProperty(f.host, 'removeNetworkPlayer', { value: () => Promise.reject(Error('native rejection')) })
  assert.throws(() => api.removeOriginalCritter(f.host, 'actor'), /synchronous/)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(f.trace, ['type'])
})
