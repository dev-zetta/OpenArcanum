// SPDX-License-Identifier: GPL-3.0-or-later
// Controlled native call-order/arithmetic hosts + real Engine transactions.
// No Source actor, music assets/channel, UI, World or activation authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalCombatMode'",
          "export {changeOriginalNpcCombatMode} from './@openarcanum/agate/src/server/combat/OriginalNpcCombatMode'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'native-combat-mode-tests.ts',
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
  const events: any[] = [],
    state: any = {
      type: 16,
      da: 0,
      db: 0,
      spell: 0,
      aid: 705699872,
      local: 0,
      dead: 0,
      active: 1,
      authority: 1,
      net: 0,
      turn: 0,
      music: 0,
      channels: [
        { active: 1, position: 91 },
        { active: 0, position: 22 },
      ],
      resume: [7, 8],
      trackHandle: 0,
      loopHandle: 0,
    },
    o: any = {
      weapon: 'bow',
      shield: null,
      fragment: 0x60082200,
      shieldType: 7,
      info: { status: 0, frameCount: 5 },
      random: 4,
      turnStart: 1,
      turnActor: 1,
      fidgeting: 1,
      poisoned: false,
    },
    call = (name: string, ...args: any[]) => events.push([name, ...args]),
    family = (aid: number) => [2, 12, 13].includes(aid >>> 28),
    host: any = {
      guard(body: () => unknown) {
        try {
          return body()
        } catch (error) {
          o.poisoned = true
          throw error
        }
      },
      intField(id: string | null, key: number) {
        call('00406CA0', id, key)
        if (id === 'bow' && key === 0x5f) return o.fragment
        if (id === 'shield' && key === 0x14f) return o.shieldType
        if (id !== 'actor') throw Error('unavailable fixture object')
        if (key === 0x14f) return state.type
        if (key === 0xda) return state.da
        if (key === 0xdb) return state.db
        if (key === 0x14) return state.spell
        if (key === 1) return state.aid
        throw Error('unreached field ' + key)
      },
      setIntField(id: string, key: number, value: number) {
        call('00406D40', id, key, value)
        assert.equal(key, 0xda)
        state.da = value
      },
      isLocalPc(id: string) {
        call('0040D9F0', id)
        return state.local
      },
      isDead(id: string) {
        call('0045D8D0', id)
        return state.dead
      },
      canAct(id: string) {
        call('0045D790', id)
        return state.active
      },
      hasLegacyAuthority() {
        call('004A2BA0')
        return state.authority
      },
      legacyNetworkFlags() {
        call('62AC6C')
        return state.net
      },
      nativeObjectIdentity(id: string) {
        call('00407EF0', id)
        return [1, 2, 3, 4, 5, 6]
      },
      replicateCombatToggle(id: any, mode: number, opcode: number, bytes: number) {
        call('005295F0', [...id], mode, opcode, bytes)
        o.replicated?.()
      },
      turnBasedMode() {
        call('004B6C80')
        return state.turn
      },
      artAnimation(aid: number) {
        call('00503E20', aid)
        return family(aid) ? (aid >>> 6) & 31 : 0
      },
      setArtAnimation(aid: number, animation: number) {
        call('00503E50', aid, animation)
        return family(aid) ? ((aid & ~(31 << 6)) | (animation << 6)) >>> 0 : aid
      },
      beforeLocalTurnStart() {
        call('0040FED0')
      },
      localTurnStart() {
        call('004B71E0')
        return o.turnStart
      },
      notifyLocalTurnStart() {
        call('5FC1E4')
      },
      localTurnActorEnabled() {
        call('5FC22C')
        return o.turnActor
      },
      stageLocalTurnActor(id: string) {
        call('004B6E70', id)
      },
      unlockAiTarget(id: string) {
        call('004AFC70', id)
      },
      notifyLocalTurnEnd() {
        call('5FC1E8')
      },
      finishLocalTurnEnd() {
        call('004B7330')
      },
      stopCombatMusic(id: string) {
        call('0041C5A0', id)
        o.stoppedMusic?.()
      },
      stage43D0E0(id: string, mask: number) {
        call('0043D0E0', id, mask)
      },
      combatMusicActive() {
        call('5D55D8')
        return state.music
      },
      musicChannelActive(slot: number) {
        call('5D1A98', slot)
        return state.channels[slot].active
      },
      musicChannelPosition(slot: number) {
        call('5D1A9C', slot)
        return state.channels[slot].position
      },
      setMusicResume(slot: number, value: number) {
        call('5D1A30', slot, value)
        state.resume[slot] = value
      },
      selectMusicList(index: number) {
        call('0041BAC0', index)
      },
      setCombatMusicActive(active: number) {
        call('5D55D8=', active)
        state.music = active
      },
      random(a: number, z: number) {
        call('004CEF00', a, z)
        return o.random
      },
      startCombatTrack(track: number, zero: number) {
        call('0041C3D0', track, zero)
        o.startedTrack?.()
        return 101
      },
      setCombatTrackHandle(value: number) {
        call('5D1A4C=', value)
        state.trackHandle = value
      },
      startCombatLoop(zero: number) {
        call('0041C450', zero)
        return 102
      },
      setCombatLoopHandle(value: number) {
        call('5D1A48=', value)
        state.loopHandle = value
      },
      equippedItem(id: string, slot: number) {
        call('004649C0', id, slot)
        return slot === 1004 ? o.weapon : o.shield
      },
      itemAidWeapon(fragment: number) {
        call('005044F0', fragment)
        return fragment >>> 28 === 6 ? (fragment >>> 6) & 15 : 0
      },
      setArtWeapon(aid: number, weapon: number) {
        call('00504100', aid, weapon)
        assert.ok(weapon >= 0 && weapon <= 14)
        return family(aid) ? ((aid & ~15) | weapon) >>> 0 : aid
      },
      setArtShield(aid: number, shield: number) {
        call('00504180', aid, shield)
        return family(aid) ? ((aid & ~(1 << 19)) | (shield << 19)) >>> 0 : aid
      },
      reportInvalidItemArt() {
        call('004FEB70', 'item')
      },
      artInfo(aid: number) {
        call('005030B0', aid)
        return typeof o.info === 'function' ? o.info(aid) : o.info
      },
      artFrame(aid: number) {
        call('00502B50', aid)
        return o.frame ?? (aid >>> 14) & 31
      },
      setArtFrame(aid: number, frame: number) {
        call('00502C40', aid, frame)
        return ((aid & ~(31 << 14)) | (frame << 14)) >>> 0
      },
      installAid(id: string, aid: number) {
        call('0043EB30', id, aid)
        state.aid = aid
      },
      notifyLocalCombatMode(enabled: number) {
        call('5FC1E0', enabled)
      },
      refreshLocalCombat(id: string) {
        call('004AA580', id)
      },
      startFidget(id: string) {
        call('00435BD0', id)
        o.startedFidget?.()
      },
      isFidgeting(id: string) {
        call('004234F0', id)
        return o.fidgeting
      },
      stopFidget(id: string, p: number, a: number, z: number) {
        call('00424070', id, p, a, z)
      },
      notifyCombatEffect(id: string, kind: number) {
        call('00456E60', id, kind)
      },
      reportCombatArtFailure(aid: number) {
        call('004FEB70', 'combat', aid)
      },
    }
  return { host, state, o, events, names: () => events.map(row => row[0]) }
}
function count(f: any, name: string): number {
  return f.events.filter((row: any[]) => row[0] === name).length
}
function subsequence(events: any[], expected: string[]): void {
  let at = -1
  for (const name of expected) {
    at = events.findIndex((row, index) => index > at && row[0] === name)
    assert.ok(at >= 0, 'ordered native call ' + name)
  }
}

test('native4B3F20 exit wrapper skips disabled mode and preserves both actual unarmed AID installs', () => {
  const off = fixture()
  api.leaveOriginalCombatMode('actor', off.host)
  assert.deepEqual(off.events, [
    ['00406CA0', 'actor', 0x14f],
    ['00406CA0', 'actor', 0xda],
  ])
  const f = fixture()
  f.state.da = 0x40010
  f.state.aid |= 8
  f.o.fidgeting = 0
  api.leaveOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0x10)
  assert.equal(f.state.aid & 15, 0)
  assert.equal(count(f, '0043EB30'), 2)
  assert.equal(count(f, '004649C0'), 0)
  assert.equal(count(f, '004CEF00'), 0)
  subsequence(f.events, ['00406D40', '004AFC70', '005030B0', '0043EB30', '0043EB30', '004234F0'])
})
test('mode3 retains its pre-exit captured DA word after nested4B3F20 clears combat and unarms artwork', () => {
  const f = fixture()
  f.state.da = 0x40010
  f.state.aid |= 8
  f.o.fidgeting = 0
  const phases: any[] = []
  const h: any = {
    guard: (body: () => void) => body(),
    multiplayerFlags: () => 0,
    intField: (_id: any, key: number) => (key === 0xda ? f.state.da : key === 0x118 ? 2 : 0),
    setIntField: (_id: any, key: number, value: number) => {
      assert.equal(key, 0xda)
      phases.push(['mode-write', value])
      f.state.da = value
    },
    setObjectField: (_id: any, key: number, to: any) => {
      phases.push(['focus', key, to])
    },
    leader: () => null,
    speechCallbackEnabled: () => false,
    stopCombat: () => {
      api.leaveOriginalCombatMode('actor', f.host)
      phases.push(['after-stop', f.state.da, f.state.aid & 15])
    },
  }
  assert.equal(api.changeOriginalNpcCombatMode(h, 'actor', 3, 'other').mode, 3)
  assert.deepEqual(phases, [
    ['after-stop', 0x10, 0],
    ['focus', 0xe6, 'other'],
    ['mode-write', 0x44000],
  ])
  assert.equal(f.state.da, 0x44000)
  assert.equal(f.state.aid & 15, 0)
})

test('native4B3D50 and4B3F50 use fresh type DA and skip an already enabled toggle', () => {
  const f = fixture()
  f.state.type = 5
  assert.equal(api.readOriginalCombatMode('actor', f.host), 0)
  assert.deepEqual(f.events, [['00406CA0', 'actor', 0x14f]])
  f.events.length = 0
  f.state.type = 16
  f.state.da = 0x40000
  api.enterOriginalCombatMode('actor', f.host)
  assert.deepEqual(f.events, [
    ['00406CA0', 'actor', 0x14f],
    ['00406CA0', 'actor', 0xda],
  ])
  const fresh = fixture()
  let queries = 0,
    original = fresh.host.intField
  fresh.host.intField = (id: string, key: number) => {
    const v = original(id, key)
    if (key === 0xda && ++queries === 1) {
      fresh.state.da = 0x40000
      return 0
    }
    return v
  }
  fresh.state.dead = 1
  api.enterOriginalCombatMode('actor', fresh.host)
  assert.equal(fresh.state.da, 0, 'the wrapper does not force the OLD read into its fresh inner toggle')
})
test('native4B3F80 entering NPC preserves full ordered music and two AID installations with fresh worn fragment', () => {
  const f = fixture(),
    before = f.state.aid
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0x40000)
  assert.equal(f.state.aid & 15, 8)
  assert.deepEqual(f.state.resume, [91, 0])
  assert.equal(f.state.music, 1)
  assert.deepEqual(f.names(), [
    '0040D9F0',
    '00406CA0',
    '00406CA0',
    '00406CA0',
    '0045D8D0',
    '00406CA0',
    '00406CA0',
    '0045D790',
    '004A2BA0',
    '004B6C80',
    '00406CA0',
    '00503E20',
    '00406CA0',
    '00406CA0',
    '00406D40',
    '00504100',
    '5D55D8',
    '00406CA0',
    '5D1A98',
    '5D1A9C',
    '5D1A30',
    '5D1A98',
    '5D1A30',
    '0041BAC0',
    '5D55D8=',
    '004CEF00',
    '0041C3D0',
    '5D1A4C=',
    '0041C450',
    '5D1A48=',
    '005030B0',
    '00502B50',
    '0043EB30',
    '00406CA0',
    '00406CA0',
    '004649C0',
    '00406CA0',
    '005044F0',
    '004649C0',
    '00406CA0',
    '00504100',
    '00504180',
    '0043EB30',
    '00435BD0',
  ])
  assert.deepEqual(
    f.events.filter(row => row[0] === '0043EB30'),
    [
      ['0043EB30', 'actor', (before & ~15) | 1],
      ['0043EB30', 'actor', (before & ~15) | 8],
    ],
  )
  assert.deepEqual(
    f.events.find(row => row[0] === '005044F0'),
    ['005044F0', 0x60082200],
  )
  assert.equal(count(f, '5D1A9C'), 1, 'inactive channel does not expose a position read')
})
test('native4B3F80 dead Critters bypass outer spell DA40 and active checks rather than returning early', () => {
  const f = fixture()
  f.state.dead = 1
  f.state.spell = 0x10000
  f.state.da = 0x40
  f.state.active = 0
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0x40040)
  assert.equal(count(f, '0045D790'), 0)
  assert.equal(f.events.filter(row => row[0] === '00406CA0' && row[2] === 0x14).length, 0)
  assert.equal(count(f, '005030B0'), 1)
})
test('native4B3F80 alive spell DA40 entering-active and leaving-DA20 guards remain lazy', () => {
  for (const setup of [
    (f: any) => {
      f.state.spell = 0x10000
    },
    (f: any) => {
      f.state.da = 0x40
    },
    (f: any) => {
      f.state.active = 0
    },
    (f: any) => {
      f.state.da = 0x40020
    },
  ]) {
    const f = fixture()
    setup(f)
    const da = f.state.da
    api.toggleOriginalCombatMode('actor', f.host)
    assert.equal(f.state.da, da)
    assert.equal(count(f, '004A2BA0'), 0)
    assert.equal(count(f, '005030B0'), 0)
  }
  const item = fixture()
  item.state.type = 5
  item.state.spell = 0x10000
  api.toggleOriginalCombatMode('actor', item.host)
  assert.equal(count(item, '0045D8D0'), 0)
})
test('native4B3F80 conceal5 captures a branch flag and refuses only the nonlocal living path', () => {
  const f = fixture()
  f.state.aid = (f.state.aid & ~(31 << 6)) | (5 << 6)
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0)
  assert.equal(count(f, '0045D8D0'), 2)
  assert.equal(count(f, '5D55D8'), 0)
  assert.equal(count(f, '00406D40'), 0)
  const dead = fixture()
  dead.state.aid = (dead.state.aid & ~(31 << 6)) | (5 << 6)
  dead.state.dead = 1
  api.toggleOriginalCombatMode('actor', dead.host)
  assert.equal(dead.state.da, 0x40000)
  assert.equal(count(dead, '00435BD0'), 0)
})
test('native4B3F80 legacy packet carries old mode and rereads network flags after actual replication', () => {
  const f = fixture()
  f.state.authority = 0
  f.state.net = 2
  f.o.replicated = () => {
    f.state.net = 0
  }
  api.toggleOriginalCombatMode('actor', f.host)
  assert.deepEqual(f.events.slice(-4), [
    ['62AC6C'],
    ['00407EF0', 'actor'],
    ['005295F0', [1, 2, 3, 4, 5, 6], 0, 0x13, 0x28],
    ['62AC6C'],
  ])
  assert.equal(f.state.da, 0)
  assert.equal(count(f, '004B6C80'), 0)
  const local = fixture()
  local.state.authority = 0
  local.state.local = 1
  local.o.replicated = () => {
    local.state.net = 2
  }
  api.toggleOriginalCombatMode('actor', local.host)
  assert.equal(count(local, '005295F0'), 1)
  assert.equal(local.state.da, 0x40000)
})
test('native4B3F80 local turn-start refusal preserves the already-written DA without music ART or UI-success', () => {
  const f = fixture()
  f.state.type = 15
  f.state.local = 1
  f.state.turn = 1
  f.o.turnStart = 0
  const aid = f.state.aid
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0x40000)
  assert.equal(f.state.aid, aid)
  assert.deepEqual(
    f.events.slice(-4).map(row => row[0]),
    ['00406D40', '00504100', '0040FED0', '004B71E0'],
  )
  assert.equal(count(f, '5D55D8'), 0)
  assert.equal(count(f, '005030B0'), 0)
  assert.equal(count(f, '5FC1E4'), 0)
})
test('native41C4D0 has exact lazy active null type and two-channel start ordering', () => {
  const f = fixture()
  f.state.music = 2
  api.startOriginalCombatMusic('actor', f.host)
  assert.deepEqual(f.names(), ['5D55D8'])
  f.events.length = 0
  f.state.music = 0
  api.startOriginalCombatMusic(null, f.host)
  assert.deepEqual(f.names(), ['5D55D8'])
  f.events.length = 0
  f.state.type = 15
  api.startOriginalCombatMusic('actor', f.host)
  assert.deepEqual(f.names(), ['5D55D8', '00406CA0'])
  f.events.length = 0
  f.state.type = 16
  api.startOriginalCombatMusic('actor', f.host)
  assert.deepEqual(f.events, [
    ['5D55D8'],
    ['00406CA0', 'actor', 0x14f],
    ['5D1A98', 0],
    ['5D1A9C', 0],
    ['5D1A30', 0, 91],
    ['5D1A98', 1],
    ['5D1A30', 1, 0],
    ['0041BAC0', 25],
    ['5D55D8=', 1],
    ['004CEF00', 1, 6],
    ['0041C3D0', 4, 0],
    ['5D1A4C=', 101],
    ['0041C450', 0],
    ['5D1A48=', 102],
  ])
})
test('native4B3F80 ART failure restores full captured DA normally while keeping earlier music and RNG effects', () => {
  const f = fixture()
  f.state.da = 0x80000200
  f.state.db = 0x20
  let unused = 0
  f.o.info = {
    status: 16,
    get frameCount() {
      unused++
      throw Error('unwritten ART field')
    },
  }
  f.o.startedTrack = () => {
    f.state.da |= 0x800
  }
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0x80000200)
  assert.equal(f.state.music, 1)
  assert.deepEqual(f.state.resume, [91, 0])
  assert.equal(f.state.trackHandle, 101)
  assert.equal(f.state.loopHandle, 102)
  assert.equal(count(f, '004CEF00'), 1)
  assert.equal(count(f, '0043EB30'), 0)
  assert.equal(count(f, '00456E60'), 0)
  assert.equal(unused, 0)
  assert.equal(f.o.poisoned, false)
  assert.deepEqual(f.events.slice(-2), [
    ['004FEB70', 'combat', (705699872 & ~15) | 1],
    ['00406D40', 'actor', 0xda, 0x80000200],
  ])
})
test('native4B3F80 uses signed current-frame bound before install and captured old DB20 after callbacks', () => {
  const f = fixture()
  f.state.db = 0x20
  f.o.frame = 5
  f.o.startedFidget = () => {
    f.state.db = 0
  }
  api.toggleOriginalCombatMode('actor', f.host)
  subsequence(f.events, [
    '005030B0',
    '00502B50',
    '00502C40',
    '0043EB30',
    '004649C0',
    '0043EB30',
    '00435BD0',
    '00456E60',
  ])
  assert.deepEqual(
    f.events.find(row => row[0] === '00456E60'),
    ['00456E60', 'actor', 0xdf],
  )
  assert.equal(f.state.db, 0)
  const negative = fixture()
  negative.o.frame = -1
  negative.o.info = { status: 0, frameCount: 0 }
  api.toggleOriginalCombatMode('actor', negative.host)
  assert.equal(count(negative, '00502C40'), 0, 'native signed -1 <0 must not reset')
})
test('native4B3F80 leaving attack20 clears animation weapon shield and preserves fresh invisibility and local UI ordering', () => {
  const f = fixture()
  f.state.type = 15
  f.state.local = 1
  f.state.turn = 1
  f.state.da = 0x40000
  f.state.db = 0x20
  f.state.spell = 1
  f.state.aid = (0x28000000 | (20 << 6) | (2 << 14) | (4 << 11) | 8 | (1 << 19)) >>> 0
  f.o.stoppedMusic = () => {
    f.state.local = 0
  }
  api.toggleOriginalCombatMode('actor', f.host)
  assert.equal(f.state.da, 0)
  assert.equal(f.state.aid & 15, 0)
  assert.equal((f.state.aid >>> 19) & 1, 0)
  assert.equal((f.state.aid >>> 6) & 31, 0)
  subsequence(f.events, [
    '00406D40',
    '004AFC70',
    '00503E20',
    '00503E50',
    '00504100',
    '00504180',
    '5FC1E8',
    '004B7330',
    '0041C5A0',
    '00406CA0',
    '0040D9F0',
    '0043D0E0',
    '005030B0',
    '0043EB30',
    '0043EB30',
    '5FC1E0',
    '004234F0',
    '00424070',
    '00456E60',
  ])
  assert.deepEqual(
    f.events.find(row => row[0] === '00424070'),
    ['00424070', 'actor', 3, 0, 0],
  )
  assert.equal(count(f, '004649C0'), 0, 'fresh off mode performs no worn-slot query')
  assert.equal(count(f, '5D55D8'), 0, 'leave calls actual41C5A0 rather than start helper')
})
test('native465020 obtains effective worn fragment and actual Armor7 without prototype heuristics', () => {
  const f = fixture()
  f.state.da = 0x40000
  f.o.shield = 'shield'
  const result = api.refreshOriginalCombatModeAid('actor', f.host)
  assert.equal(result & 15, 8)
  assert.equal((result >>> 19) & 1, 1)
  assert.deepEqual(f.names(), [
    '00406CA0',
    '00406CA0',
    '004649C0',
    '00406CA0',
    '005044F0',
    '004649C0',
    '00406CA0',
    '00406CA0',
    '00504100',
    '00504180',
  ])
  const missing = fixture()
  missing.state.da = 0x40000
  missing.o.weapon = null
  assert.equal(api.refreshOriginalCombatModeAid('actor', missing.host) & 15, 1)
  assert.equal(count(missing, '005044F0'), 0)
  const invalid = fixture()
  invalid.state.da = 0x40000
  invalid.o.fragment = 0x20082200
  invalid.o.shield = 'shield'
  invalid.o.shieldType = 5
  assert.equal(api.refreshOriginalCombatModeAid('actor', invalid.host) & 15, 1)
  assert.equal(count(invalid, '004FEB70'), 1)
  assert.equal(invalid.events.find((row: any[]) => row[0] === '00504180')[2], 0)
  const off = fixture()
  assert.equal(api.refreshOriginalCombatModeAid('actor', off.host) & 15, 0)
  assert.equal(count(off, '004649C0'), 0)
})
test('native combat-mode reached ports refuse Promises and forged ART/native identity fields without getters', () => {
  const asyncPort = fixture()
  asyncPort.host.startCombatTrack = () => Promise.reject(Error('async track'))
  assert.throws(() => api.toggleOriginalCombatMode('actor', asyncPort.host), /synchronously/)
  assert.equal(asyncPort.o.poisoned, true)
  let constructorReads = 0,
    speciesReads = 0
  const constructorPromise = Promise.resolve(1)
  Object.defineProperty(constructorPromise, 'constructor', {
    get() {
      constructorReads++
      throw Error('constructor getter must not run')
    },
  })
  const badConstructor = fixture()
  badConstructor.host.startCombatTrack = () => constructorPromise
  assert.throws(() => api.toggleOriginalCombatMode('actor', badConstructor.host), /synchronously/)
  assert.equal(constructorReads, 0)
  const originalSpecies = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!
  try {
    Object.defineProperty(Promise, Symbol.species, {
      configurable: true,
      get() {
        speciesReads++
        throw Error('species getter must not run')
      },
    })
    const badSpecies = fixture()
    badSpecies.host.startCombatTrack = () => Promise.resolve(1)
    assert.throws(() => api.toggleOriginalCombatMode('actor', badSpecies.host), /synchronously/)
    assert.equal(speciesReads, 0)
  } finally {
    Object.defineProperty(Promise, Symbol.species, originalSpecies)
  }
  const badArt = fixture()
  let getters = 0
  badArt.o.info = {
    get status() {
      getters++
      return 0
    },
  }
  assert.throws(() => api.toggleOriginalCombatMode('actor', badArt.host), /ART status/)
  assert.equal(getters, 0)
  const badId = fixture()
  badId.state.authority = 0
  badId.state.net = 2
  const words: any = [1, 2, 3, 4, 5, 6]
  Object.defineProperty(words, '2', {
    get() {
      getters++
      return 3
    },
  })
  badId.host.nativeObjectIdentity = () => words
  assert.throws(() => api.toggleOriginalCombatMode('actor', badId.host), /DWORD DATA/)
  assert.equal(getters, 0)
  assert.equal(count(badId, '005295F0'), 0)
})
interface ModeParticipant {
  preflightApply?(): void
  apply(): void
  preflightRollback?(): void
  rollback(): void
  publish?(): void
  discard?(): void
}
interface ModeDraft {
  guard<T>(body: () => T): T
  random(min: number, max: number): number
  invoke(value: unknown): unknown
  enlist(value: ModeParticipant): void
}
interface ModeTransaction {
  commit(): void
  preflightRollback(): void
  rollback(): void
  flushEffects(): void
  readonly publicationErrors: readonly unknown[]
}
interface ModeEngine {
  readonly phase: string
  snapshot(): any
  prepareDraft(body: (draft: ModeDraft) => void): ModeTransaction
  dispose(): void
}
function transactional() {
  const seed = fixture(),
    script = api.defineScript({
      id: 'owned:mode-credit',
      name: 'mode credit',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 41
          return api.flow.runDefault()
        },
      },
    }),
    engine: ModeEngine = new api.Engine({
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
        contentIdentity: 'owned-native-mode-control',
        resolve(id: string) {
          return id === 'owned:mode-credit' ? script : undefined
        },
      },
    })
  let committed = structuredClone(seed.state),
    published = 0,
    discards = 0
  const work = (draft: ModeDraft) => {
    const f = fixture(),
      before = committed
    Object.assign(f.state, structuredClone(before))
    f.host.guard = <T,>(body: () => T) => draft.guard(body)
    f.host.random = (a: number, z: number) => {
      f.events.push(['004CEF00', a, z])
      return draft.random(a, z)
    }
    draft.enlist({
      apply() {
        committed = structuredClone(f.state)
      },
      rollback() {
        committed = before
      },
      publish() {
        published++
      },
      discard() {
        discards++
      },
    })
    return f
  }
  return { engine, work, state: () => structuredClone(committed), published: () => published, discards: () => discards }
}
function markerIn(value: any, marker: Error, seen = new Set<any>()): boolean {
  if (value === marker) return true
  if (!value || typeof value !== 'object' || seen.has(value)) return false
  seen.add(value)
  return (
    markerIn(value.cause, marker, seen) ||
    (Array.isArray(value.errors) && value.errors.some((row: any) => markerIn(row, marker, seen)))
  )
}
test('real Engine normal failed-ART combat toggle commits prior41 RNG and music then fully undoes', () => {
  const f = transactional(),
    before = f.engine.snapshot(),
    state = f.state()
  try {
    const tx = f.engine.prepareDraft(draft => {
      draft.invoke({ scriptId: 'owned:mode-credit', entryLine: 0 })
      const work = f.work(draft)
      work.o.info = { status: 16 }
      api.toggleOriginalCombatMode('actor', work.host)
    })
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.state(), state)
    tx.commit()
    assert.notDeepEqual(f.engine.snapshot(), before)
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], 41)
    assert.equal(f.state().da, state.da)
    assert.equal(f.state().music, 1)
    assert.equal(f.state().trackHandle, 101)
    assert.equal(f.published(), 0)
    tx.preflightRollback()
    tx.rollback()
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.state(), state)
    assert.equal(f.published(), 0)
    assert.equal(f.discards(), 1)
  } finally {
    f.engine.dispose()
  }
})
test('real Engine caught late combat-mode port fault poisons earlier41 RNG and music then permits exact retry', () => {
  const f = transactional(),
    before = f.engine.snapshot(),
    state = f.state(),
    marker = Error('late actual ART owner fault')
  let caught = false,
    outer: any,
    reached: any
  try {
    try {
      f.engine.prepareDraft(draft => {
        draft.invoke({ scriptId: 'owned:mode-credit', entryLine: 0 })
        const work = f.work(draft)
        work.host.artInfo = (aid: number) => {
          work.events.push(['005030B0', aid])
          reached = {
            music: work.state.music,
            da: work.state.da,
            track: work.state.trackHandle,
            loop: work.state.loopHandle,
            randomCalls: count(work, '004CEF00'),
          }
          throw marker
        }
        try {
          api.toggleOriginalCombatMode('actor', work.host)
        } catch (error) {
          caught = markerIn(error, marker)
        }
      })
    } catch (error) {
      outer = error
    }
    assert.equal(caught, true)
    assert.deepEqual(reached, { music: 1, da: 0x40000, track: 101, loop: 102, randomCalls: 1 })
    assert.equal(markerIn(outer, marker), true)
    assert.equal(f.engine.phase, 'idle')
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.state(), state)
    assert.equal(f.published(), 0)
    assert.equal(f.discards(), 1)
    const retry = f.engine.prepareDraft(draft => {
      draft.invoke({ scriptId: 'owned:mode-credit', entryLine: 0 })
      const work = f.work(draft)
      api.toggleOriginalCombatMode('actor', work.host)
    })
    retry.commit()
    assert.equal(f.state().da, 0x40000)
    assert.equal(f.state().aid & 15, 8)
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], 41)
    retry.flushEffects()
    assert.deepEqual(retry.publicationErrors, [])
    assert.equal(f.published(), 1)
  } finally {
    f.engine.dispose()
  }
})

test('original Item ART equipment selector is type6 only and extracts exactly bits6 through9', () => {
  for (let type = 0; type < 16; type++)
    for (let weapon = 0; weapon < 16; weapon++) {
      const aid = ((type << 28) | 0x07efc03f | (weapon << 6)) >>> 0
      assert.equal(api.originalItemCombatWeapon(aid), type === 6 ? weapon : 0)
      assert.equal(api.originalItemCombatWeapon(aid | 0), type === 6 ? weapon : 0)
    }
  for (const value of [NaN, 1.5, 0x100000000, -0x80000001])
    assert.throws(() => api.originalItemCombatWeapon(value), /native32 bit pattern/)
})
test('original combat shield updates only bit19 for Critter Monster and UniqueNpc ART and preserves all other words', () => {
  for (let type = 0; type < 16; type++)
    for (const shield of [0, 1]) {
      const aid = ((type << 28) | 0x076fabc5) >>> 0,
        actual = api.withOriginalCombatShield(aid, shield),
        expected = [2, 12, 13].includes(type) ? ((aid & 0xfff7ffff) | (shield << 19)) >>> 0 : aid
      assert.equal(actual, expected)
      assert.equal(api.withOriginalCombatShield(aid | 0, shield), expected)
      assert.equal((actual ^ aid) & ~(1 << 19), 0)
    }
  assert.equal(
    api.withOriginalCombatShield(0x6fffffff, 2),
    0x6fffffff,
    'non-critter return precedes selector validation',
  )
  assert.throws(() => api.withOriginalCombatShield(0x2fffffff, 2), /native0\/1 combat domain/)
})
