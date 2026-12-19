// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalConcealmentHost } from '../src/server/combat/OriginalConcealment'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../src'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/combat/OriginalConcealment';export {originalCurrentAidAnimationChange} from './shared/entity/OriginalCurrentAid'",
        resolveDir: root,
        sourcefile: 'concealment-tests.ts',
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function fixture() {
  const state = {
      authority: 1 as 0 | 1,
      network: 0,
      interrupt: 1 as 0 | 1,
      aid: 0x20000000,
      flags: 3,
      type: 16,
      canAct: 1 as 0 | 1,
      combat: 1 as 0 | 1,
      idle: 1 as 0 | 1,
      artStatus: 0,
      infoStatus: 0,
      frames: 4,
    },
    calls: string[] = [],
    followers: (string | null)[] = ['child', 'child']
  const host: OriginalConcealmentHost = {
    guard: body => body(),
    intField: (id, key) => {
      calls.push('read:' + id + ':' + key)
      return key === 1 ? state.aid : key === 0xda ? state.flags : state.type
    },
    legacyAuthority: () => {
      calls.push('authority')
      return state.authority
    },
    networkFlags: () => {
      calls.push('network')
      return state.network
    },
    sendModeChange: (id, mode, opcode) => {
      assert.equal(opcode, 0x21)
      calls.push('send:' + id + ':' + mode)
    },
    interrupt: (id, p, s, f) => {
      assert.deepEqual([p, s, f], [5, 0, 0])
      calls.push('interrupt:' + id)
      return state.interrupt
    },
    changeAnimation: (aid, n) => {
      calls.push('animation:' + n)
      return api.originalCurrentAidAnimationChange(aid, n).aid
    },
    changeFrame: (aid, n) => {
      calls.push('frame:' + n)
      return ((aid & 0xfff83fff) | (n << 14)) >>> 0
    },
    artStatus: () => {
      calls.push('art-status')
      return state.artStatus
    },
    artInfo: () => {
      calls.push('art-info')
      return { status: state.infoStatus, frameCount: state.frames }
    },
    setCritterFlags: (id, flags) => {
      calls.push('flags:' + id + ':' + flags)
      state.flags = flags
    },
    canAct: id => {
      calls.push('can:' + id)
      return state.canAct
    },
    installArt: (id, aid) => {
      calls.push('install:' + id)
      state.aid = aid
    },
    refreshArt: id => {
      calls.push('refresh:' + id)
    },
    combatMode: id => {
      calls.push('combat:' + id)
      return state.combat
    },
    requestCombatIdle: id => {
      calls.push('idle:' + id)
      return state.idle
    },
    recursiveFollowers: id => {
      calls.push('followers:' + id)
      return followers
    },
    releaseFollowers: list => {
      assert.equal(list === followers, true)
      calls.push('release')
    },
  }
  return {
    state,
    calls,
    followers,
    host,
    change: (mode = 0) => api.changeOriginalConcealment(host, 'self', mode),
    group: (mode = 0) => api.changeOriginalGroupConcealment(host, 'self', mode),
  }
}
test('45EDE0 skips null and noncritters, then reads only DA bit0', () => {
  const f = fixture()
  assert.equal(api.readOriginalConcealment(f.host, null), 0)
  assert.deepEqual(f.calls, [])
  for (let type = 0; type < 18; type++) {
    f.state.type = type
    f.calls.length = 0
    assert.equal(api.readOriginalConcealment(f.host, 'self'), type === 15 || type === 16 ? 1 : 0)
    assert.equal(f.calls.length, type === 15 || type === 16 ? 2 : 1)
  }
  f.state.type = 15
  f.state.flags = 2
  assert.equal(api.readOriginalConcealment(f.host, 'self'), 0)
})
test('mode0 interrupts, resets Stand/frame0, clears both bits, installs and refreshes before combat idle', () => {
  const f = fixture()
  f.state.flags = 0x80004013
  f.change()
  assert.equal(f.state.flags, 0x80004010)
  assert.deepEqual(f.calls, [
    'authority',
    'interrupt:self',
    'read:self:1',
    'animation:0',
    'frame:0',
    'read:self:218',
    'flags:self:2147500048',
    'can:self',
    'install:self',
    'refresh:self',
    'combat:self',
    'idle:self',
  ])
})
test('interruption refusal is ignored and inactive actors still clear flags and reach the combat idle request', () => {
  const f = fixture()
  f.state.interrupt = 0
  f.state.canAct = 0
  f.state.idle = 0
  f.change()
  assert.equal(f.state.flags, 0)
  assert.equal(f.calls.includes('install:self'), false)
  assert.equal(f.calls.includes('refresh:self'), false)
  assert.equal(f.calls.at(-1), 'idle:self')
})
test('only exact mode1 selects animation5 and its verified last frame', () => {
  const f = fixture()
  f.state.flags = 0
  f.change(1)
  assert.equal(f.state.flags, 3)
  assert.equal(f.state.aid, 0x2000c140)
  assert.deepEqual(f.calls.slice(0, 9), [
    'authority',
    'interrupt:self',
    'read:self:1',
    'animation:5',
    'art-status',
    'art-info',
    'frame:3',
    'read:self:218',
    'flags:self:3',
  ])
  assert.equal(f.calls.includes('combat:self'), false)
})
test('failed ART checks retain the original AID and return after interruption without changing flags', () => {
  for (const failure of ['artStatus', 'infoStatus'] as const) {
    const f = fixture()
    f.state[failure] = -1
    f.state.flags = 0
    f.change(1)
    assert.equal(f.state.flags, 0)
    assert.equal(f.calls.includes('frame:3'), false)
    assert.equal(f.calls.includes('can:self'), false)
    assert.equal(f.calls.includes('art-info'), failure === 'infoStatus')
  }
})
test('an already matching enable-AID returns after the ART probes and never rewrites DA', () => {
  const f = fixture()
  f.state.aid = 0x2000c140
  f.state.flags = 0
  f.change(1)
  assert.equal(f.state.flags, 0)
  assert.equal(f.calls.includes('interrupt:self'), true)
  assert.equal(f.calls.includes('read:self:218'), false)
})
test('other signed nonzero modes select Stand but set both concealment bits and skip idle', () => {
  for (const mode of [2, -1, -0x80000000, 0x7fffffff]) {
    const f = fixture()
    f.state.flags = 0
    f.change(mode)
    assert.equal(f.state.flags, 3)
    assert.equal(f.calls.includes('animation:0'), true)
    assert.equal(f.calls.includes('art-status'), false)
    assert.equal(f.calls.includes('combat:self'), false)
  }
})
test('legacy nonauthority skips all local effects unless server bit2 first sends the intent', () => {
  const refused = fixture()
  refused.state.authority = 0
  refused.change()
  assert.deepEqual(refused.calls, ['authority', 'network'])
  const sent = fixture()
  sent.state.authority = 0
  sent.state.network = 2
  sent.change(1)
  assert.deepEqual(sent.calls.slice(0, 4), ['authority', 'network', 'send:self:1', 'interrupt:self'])
  const authority = fixture()
  authority.state.network = 3
  authority.change()
  assert.equal(authority.calls.includes('network'), false)
})
test('group changes self before acquiring the current follower list and preserves duplicate entries', () => {
  const f = fixture()
  f.group()
  assert.equal(f.calls.filter(call => call === 'interrupt:child').length, 2)
  assert.ok(f.calls.indexOf('idle:self') < f.calls.indexOf('followers:self'))
  assert.equal(f.calls.at(-1), 'release')
  const changed = fixture()
  changed.host.setCritterFlags = (id, flags) => {
    changed.state.flags = flags
    if (id === 'self') changed.followers.splice(0, 2, 'new-child')
  }
  changed.group()
  assert.equal(changed.calls.includes('interrupt:new-child'), true)
  assert.equal(changed.calls.includes('interrupt:child'), false)
})
test('group still enumerates after a noauthority self return and releases on a follower fault', () => {
  const f = fixture()
  f.state.authority = 0
  f.group()
  assert.equal(f.calls.filter(c => c === 'authority').length, 3)
  assert.equal(f.calls.includes('followers:self'), true)
  assert.equal(f.calls.at(-1), 'release')
  const fault = fixture()
  fault.host.interrupt = id => {
    if (id === 'child') throw Error('owned child failure')
    return 1
  }
  assert.throws(fault.group, /owned child failure/)
  assert.equal(fault.calls.at(-1), 'release')
})
test('malformed follower DATA and ART metadata getters fail without invoking them', () => {
  const f = fixture()
  let calls = 0
  Object.defineProperty(f.followers, '0', {
    get() {
      calls++
      return 'child'
    },
    configurable: true,
  })
  assert.throws(f.group, /dense follower DATA/)
  assert.equal(calls, 0)
  assert.equal(f.calls.at(-1), 'release')
  const art = fixture()
  art.host.artInfo = () =>
    Object.defineProperty({ status: 0 }, 'frameCount', {
      get() {
        calls++
        return 4
      },
    })
  assert.throws(() => art.change(1), /own ART result DATA/)
  assert.equal(calls, 0)
})
test('invalid numeric effects, rejected asynchronous providers and replayed or swallowed guards fault', async () => {
  for (const name of [
    'legacyAuthority',
    'interrupt',
    'changeAnimation',
    'artStatus',
    'artInfo',
    'changeFrame',
    'intField',
    'setCritterFlags',
    'canAct',
    'installArt',
    'refreshArt',
  ] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => Promise.reject(Error('owned async'))
    assert.throws(() => f.change(1), /synchronously/)
  }
  const bad = fixture()
  ;(bad.host as any).canAct = () => 2
  assert.throws(bad.change, /native result/)
  const write = fixture()
  ;(write.host as any).setCritterFlags = () => 1
  assert.throws(write.change, /void effect/)
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(replay.change, /replay/)
  const swallowed = fixture()
  swallowed.host.canAct = () => {
    throw Error('owned actor failure')
  }
  swallowed.host.guard = (body => {
    try {
      return body()
    } catch {
      return undefined
    }
  }) as any
  assert.throws(swallowed.change, /owned actor failure/)
  assert.throws(() => fixture().change(0x80000000), /signed32/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
