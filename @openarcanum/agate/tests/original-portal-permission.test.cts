// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalPortalPermissionHost } from '../dist-types/server/authority/OriginalPortalPermission'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let source: typeof import('../dist-types/server/authority/OriginalPortalPermission')
let direction: (value: {
  actorType: 'pc'
  alwaysLocked: boolean
  portalRotation: number
  traversalRotation: number
  portalOutdoor: boolean
  adjacentOutdoor: boolean
}) => boolean
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalPortalPermission.ts'; export { originalNearPortalLockBypass } from './server/authority/OriginalFollowerNear.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-portal-permission-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  source = compiled.exports
  direction = compiled.exports.originalNearPortalLockBypass
})

interface State {
  flags: number
  actor: number
  unlock: boolean
  leader: boolean
  bypass: boolean
  hour: number
  key: number
  ownsKey: boolean
}
function fixture(changes: Partial<State> = {}) {
  const state: State = {
    flags: 1,
    actor: 15,
    unlock: true,
    leader: true,
    bypass: false,
    hour: 12,
    key: 0,
    ownsKey: false,
    ...changes,
  }
  const calls: string[] = []
  const host: OriginalPortalPermissionHost = {
    readFlags: () => {
      calls.push('flags')
      return state.flags
    },
    actorType: () => {
      calls.push('type')
      return state.actor
    },
    unlock: () => {
      calls.push('unlock')
      return state.unlock
    },
    hasPcLeader: () => {
      calls.push('leader')
      return state.leader
    },
    indoorToOutdoorBypass: () => {
      calls.push('bypass')
      return state.bypass
    },
    hour: () => {
      calls.push('hour')
      return state.hour
    },
    readKeyID: () => {
      calls.push('keyID')
      return state.key
    },
    hasKey: lockID => {
      calls.push(`key:${lockID}`)
      return state.ownsKey
    },
  }
  return { state, calls, host, run: () => source.originalPortalPermission(host) }
}
const unavailable = (): never => {
  throw new Error('an unreachable capability was observed')
}
const invalidNumber = (value: unknown): number => value as number
const invalidBoolean = (value: unknown): boolean => value as boolean

test('native result codes distinguish allow, lock, Jammed, Held, Unlock veto and actor type', () => {
  const cases = [
    { flags: 0, expected: 0 },
    { flags: 1, expected: 1 },
    { flags: 2, expected: 2 },
    { flags: 4, expected: 3 },
    { flags: 1, unlock: false, expected: 4 },
    { flags: 1, actor: 3, expected: 5 },
  ]
  for (const row of cases) {
    const { expected, ...state } = row
    assert.equal(fixture(state).run(), expected)
  }
})

test('Busted is first even with Jammed/Held/AlwaysLocked and an invalid actor or missing hooks', () => {
  for (const word of [0x80 | 1 | 2 | 4 | 0x10, 0x80000080, -0x7fffff80]) {
    const calls: string[] = []
    const host = {
      readFlags: () => {
        calls.push('flags')
        return word
      },
      actorType: unavailable,
      unlock: unavailable,
    } as unknown as OriginalPortalPermissionHost
    assert.equal(source.originalPortalPermission(host), 0)
    assert.deepEqual(calls, ['flags'])
  }
})

test('ordinary noncritter native actor types return5 before Unlock or later metadata', () => {
  for (const type of [-1, 0, 1, 3, 8, 17]) {
    const f = fixture({ actor: type })
    f.host.unlock = unavailable
    assert.equal(f.run(), 5)
    assert.deepEqual(f.calls, ['flags', 'type'])
  }
})

test('Unlock veto ends before fresh flags, and successful Unlock changes are reread', () => {
  const veto = fixture({ unlock: false })
  assert.equal(veto.run(), 4)
  assert.deepEqual(veto.calls, ['flags', 'type', 'unlock'])
  const changed = fixture()
  changed.host.unlock = () => {
    changed.calls.push('unlock')
    changed.state.flags = 8
    return true
  }
  changed.host.hour = unavailable
  changed.host.readKeyID = unavailable
  assert.equal(changed.run(), 0)
  assert.deepEqual(changed.calls, ['flags', 'type', 'unlock', 'flags', 'type', 'bypass', 'flags'])
})

test('post-Unlock Jammed precedes Held, Busted and NeverLocked; Held precedes bypass', () => {
  for (const [nextFlags, expected] of [
    [2 | 4 | 8 | 0x80, 2],
    [4 | 8 | 0x80, 3],
  ]) {
    const f = fixture({ flags: 0, actor: 16, leader: false })
    f.host.unlock = () => {
      f.calls.push('unlock')
      f.state.flags = nextFlags!
      return true
    }
    f.host.hasPcLeader = unavailable
    f.host.indoorToOutdoorBypass = unavailable
    f.host.hour = unavailable
    assert.equal(f.run(), expected)
    assert.deepEqual(f.calls, ['flags', 'type', 'unlock', 'flags'])
  }
})

test('independent NPC bypass uses ultimate PC leadership and ends before geometry or keys', () => {
  const independent = fixture({ actor: 16, leader: false })
  independent.host.indoorToOutdoorBypass = unavailable
  independent.host.hour = unavailable
  assert.equal(independent.run(), 0)
  assert.deepEqual(independent.calls, ['flags', 'type', 'unlock', 'flags', 'type', 'leader'])
  const follower = fixture({ actor: 16, leader: true })
  assert.equal(follower.run(), 1)
  assert.deepEqual(follower.calls, [
    'flags',
    'type',
    'unlock',
    'flags',
    'type',
    'leader',
    'bypass',
    'flags',
    'hour',
    'keyID',
    'key:0',
  ])
})

test('PC directional bypass does not read party membership, while AlwaysLocked blocks both bypasses', () => {
  const pc = fixture({ bypass: true })
  pc.host.hasPcLeader = unavailable
  pc.host.hour = unavailable
  assert.equal(pc.run(), 0)
  assert.deepEqual(pc.calls, ['flags', 'type', 'unlock', 'flags', 'type', 'bypass'])
  const always = fixture({ flags: 0x10 | 1, actor: 16, leader: false, bypass: true })
  always.host.hasPcLeader = unavailable
  always.host.indoorToOutdoorBypass = unavailable
  assert.equal(always.run(), 1)
  assert.deepEqual(always.calls, ['flags', 'type', 'unlock', 'flags', 'flags', 'hour', 'keyID', 'key:0'])
})

test('AlwaysLocked alone does not supply the Locked bit and the native clock read still occurs', () => {
  const f = fixture({ flags: 0x10 })
  f.host.readKeyID = unavailable
  f.host.hasKey = unavailable
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, ['flags', 'type', 'unlock', 'flags', 'flags', 'hour'])
})

test('timed locks preserve inclusive7..21 boundaries and both day/night flags always unlock', () => {
  const cases = [
    { timed: 0x20, locked: [false, true, true, false] },
    { timed: 0x40, locked: [true, false, false, true] },
    { timed: 0x60, locked: [false, false, false, false] },
  ]
  for (const row of cases)
    for (const [index, currentHour] of [6, 7, 21, 22].entries()) {
      const f = fixture({ flags: 1 | row.timed, hour: currentHour })
      assert.equal(f.run(), row.locked[index] ? 1 : 0, `flags${row.timed}/hour${currentHour}`)
      assert.equal(f.calls.includes('keyID'), row.locked[index])
      assert.equal(f.calls.filter(value => value === 'hour').length, 1)
    }
})

test('the lock-state flags are reread after geometry; Busted/NeverLocked skip only the later clock/key reads', () => {
  for (const finalFlags of [0x80, 8]) {
    const f = fixture()
    let reads = 0
    f.host.readFlags = () => {
      f.calls.push('flags')
      return ++reads === 3 ? finalFlags : 1
    }
    f.host.hour = unavailable
    f.host.readKeyID = unavailable
    assert.equal(f.run(), 0)
    assert.equal(reads, 3)
  }
  const ordinary = fixture({ flags: 0 })
  assert.equal(ordinary.run(), 0)
  assert.equal(ordinary.calls.at(-1), 'hour', 'native clock is queried even without Locked or timed flags')
})

test('key access receives the exact signed native key ID, including zero', () => {
  for (const key of [-0x80000000, -1, 0, 97, 0x7fffffff]) {
    const f = fixture({ key, ownsKey: true })
    assert.equal(f.run(), 0)
    assert.deepEqual(f.calls.slice(-2), ['keyID', `key:${key}`])
    f.state.ownsKey = false
    assert.equal(f.run(), 1)
  }
})

test('ordinary locked metadata reads retain source ordering and signed DWORD flags', () => {
  const f = fixture({ flags: -0x7fffffff, key: 31 })
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls, ['flags', 'type', 'unlock', 'flags', 'type', 'bypass', 'flags', 'hour', 'keyID', 'key:31'])
  const actor = fixture()
  let reads = 0
  actor.host.actorType = () => {
    actor.calls.push('type')
    return ++reads === 1 ? 15 : 16
  }
  actor.state.leader = false
  assert.equal(actor.run(), 0, 'the native post-Unlock actor-type read selects the NPC branch')
  assert.equal(actor.calls.at(-1), 'leader')
})

test('directional capability can use the existing raw-rotation/floor bypass helper', () => {
  const f = fixture()
  f.host.indoorToOutdoorBypass = () =>
    direction({
      actorType: 'pc',
      alwaysLocked: false,
      portalRotation: 0,
      traversalRotation: 0,
      portalOutdoor: false,
      adjacentOutdoor: true,
    })
  assert.equal(f.run(), 0)
  f.host.indoorToOutdoorBypass = () =>
    direction({
      actorType: 'pc',
      alwaysLocked: false,
      portalRotation: 4,
      traversalRotation: 0,
      portalOutdoor: false,
      adjacentOutdoor: true,
    })
  assert.equal(f.run(), 1)
})

test('invalid flag words, object types, hours and key IDs fail explicitly when observed', () => {
  for (const value of [undefined, NaN, Infinity, 0.5, -0x80000001, 0x100000000]) {
    assert.throws(() => fixture({ flags: invalidNumber(value) }).run(), source.OriginalPortalPermissionUnsupportedError)
  }
  for (const value of [undefined, NaN, 15.5, -2, 18]) {
    assert.throws(() => fixture({ actor: invalidNumber(value) }).run(), /native object type/)
  }
  for (const value of [undefined, -1, 24, 7.5, NaN]) {
    assert.throws(() => fixture({ hour: invalidNumber(value) }).run(), /hour/)
  }
  for (const value of [undefined, 1.5, -0x80000001, 0x80000000]) {
    assert.throws(() => fixture({ key: invalidNumber(value) }).run(), /key ID/)
  }
  const postHook = fixture()
  postHook.host.unlock = () => {
    postHook.state.flags = NaN
    return true
  }
  assert.throws(() => postHook.run(), /native DWORD/)
  const lockState = fixture()
  let reads = 0
  lockState.host.readFlags = () => (++reads === 3 ? NaN : 1)
  assert.throws(() => lockState.run(), /native DWORD/)
})

test('truthy or asynchronous decisions and reached missing capabilities cannot grant permission', () => {
  const unlock = fixture({ unlock: invalidBoolean(1) })
  assert.throws(() => unlock.run(), /Unlock must return a boolean/)
  assert.deepEqual(unlock.calls, ['flags', 'type', 'unlock'])
  const asyncUnlock = fixture()
  asyncUnlock.host.unlock = () => invalidBoolean(Promise.resolve(true))
  assert.throws(() => asyncUnlock.run(), /synchronously/)
  for (const field of ['leader', 'bypass', 'ownsKey'] as const) {
    const f = fixture({ actor: 16, [field]: invalidBoolean(1) })
    assert.throws(() => f.run(), /must return a boolean/)
  }
  const missing = fixture()
  delete (missing.host as Partial<OriginalPortalPermissionHost>).hour
  assert.throws(() => missing.run(), /missing hour capability/)
})
