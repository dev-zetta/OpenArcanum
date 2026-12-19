// SPDX-License-Identifier: GPL-3.0-or-later
// Supplied native callback/provider edge oracles; controlled pure hosts only.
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
        contents: "export * from './@openarcanum/agate/src/server/combat/OriginalAttackAnimation'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'native-attack-animation-tests.ts',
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
    state = {
      source: 'actor' as string | null,
      target: 'target' as string | null,
      argument: 0x123400,
      flags: 0,
      interval: 11,
      aid: 0x123400,
    },
    o: any = {
      type: 16,
      targetType: 16,
      flags2: 0,
      critterFlags: 0,
      npcFlags: 0,
      objectFlags: 0,
      weaponFlags: 0,
      weapon: 'bow',
      range: 8,
      distance: 8n,
      obstruction: 25,
      blocker: null,
      cost: 3,
      afford: 1,
      fps: 20,
      actionFrame: 2,
      frameCount: 10,
      frame: 1,
      infoStatus: 0,
      speed: 8,
      ammoType: 0,
      quantity: 3,
      amount: 2,
      mode: 1,
      weaponStyle: 8,
      repeat: 1,
      rotation: 7,
      random: 2,
      voice: 99,
      has: 1,
      skill: 3,
      q45: 1,
      q260: 1,
      q470: 1,
    },
    calls = (address: string, ...args: any[]) => {
      events.push([address, ...args])
    },
    host: any = {
      guard(body: () => unknown) {
        try {
          return body()
        } catch (e) {
          o.poisoned = true
          throw e
        }
      },
      sourceId() {
        return state.source
      },
      animationArgument() {
        return state.argument
      },
      frameTargetId() {
        calls('frameTarget')
        return state.target
      },
      slotFlags() {
        return state.flags
      },
      setSlotFlags(v: number) {
        calls('flags', v)
        state.flags = v
      },
      frameIntervalMs() {
        return state.interval
      },
      setFrameIntervalMs(v: number) {
        calls('interval', v)
        state.interval = v
      },
      adjustTiming(id: string, mode: number) {
        calls('0042EE90', id, mode)
        o.adjust?.(mode)
      },
      intField(id: string | null, field: number) {
        calls('00406CA0', id, field)
        if (field === 0x14f) return id === 'target' ? o.targetType : o.type
        if (field === 0x13) return o.objectFlags
        if (field === 0x14) return o.flags2
        if (field === 0xda) return o.critterFlags
        if (field === 0x118) return o.npcFlags
        if (field === 0x7e) return o.amount
        if (field === 0x70) return o.weaponFlags
        if (field === 1) return state.aid
        throw Error('unreached field ' + field)
      },
      location(id: string) {
        calls('00406DA0', id, 2)
        return { low: id === 'target' ? 12 : 10, high: 20 }
      },
      selectWeapon(id: string) {
        calls('004B23B0', id)
        return o.weapon
      },
      equippedWeapon(id: string, slot: number) {
        calls('004649C0', id, slot)
        return o.weapon
      },
      weaponRange(weapon: string, id: string) {
        calls('00465E30', weapon, id)
        return o.range
      },
      distance(a: any, z: any) {
        calls('004B96F0', a, z)
        return o.distance
      },
      obstruction(id: string, to: any) {
        calls('004ADE00', id, to)
        return { value: o.obstruction, objectId: o.blocker }
      },
      attackCost(a: string, z: string) {
        calls('004B7C30', a, z)
        return o.cost
      },
      debitActionPoints(id: string, cost: number) {
        calls('004B7CD0', id, cost)
        o.afterDebit?.()
        return o.afford
      },
      resetGoalState(value: number) {
        calls('0044E2C0', value)
      },
      artInfo(aid: number) {
        calls('005030B0', aid)
        return (
          o.info?.(aid) ?? { status: o.infoStatus, fps: o.fps, actionFrame: o.actionFrame, frameCount: o.frameCount }
        )
      },
      artFrame(aid: number) {
        calls('00502B50', aid)
        return o.frame
      },
      setArtFrame(aid: number, frame: number) {
        calls('00502C40', aid, frame)
        return (aid & ~0x7c000) | ((frame & 31) << 14)
      },
      artWeapon(aid: number) {
        calls('005040D0', aid)
        return o.weaponStyle
      },
      setArtRotation(aid: number, rotation: number) {
        calls('00502930', aid, rotation)
        return ((aid & ~0x3800) | (rotation << 11)) >>> 0
      },
      installAid(id: string, aid: number) {
        calls('0043EB30', id, aid)
        state.aid = aid
      },
      advanceArtFrame(id: string) {
        calls('0043F7F0', id)
        o.advance?.()
        state.aid = (state.aid + 0x4000) >>> 0
      },
      finishArt(aid: number) {
        calls('00502700', aid)
        o.finish?.()
      },
      weaponSpeed(weapon: string, id: string) {
        calls('00465CF0', weapon, id)
        return o.speed
      },
      weaponAmmoType(id: string) {
        calls('00465CA0', id)
        return o.ammoType
      },
      ammoQuantity(id: string, type: number) {
        calls('00465820', id, type)
        return o.quantity
      },
      combatMode() {
        calls('004B6D70')
        return o.mode
      },
      repeatAdmission(a: string, z: string) {
        calls('004294F0', a, z)
        return o.repeat
      },
      rotationTo(a: string, z: string) {
        calls('00441B20', a, z)
        return o.rotation
      },
      has40D9F0(id: string) {
        calls('0040D9F0', id)
        return o.has
      },
      stage43D280(id: string, mask: number) {
        calls('0043D280', id, mask)
      },
      random(a: number, z: number) {
        calls('004CEF00', a, z)
        return o.random
      },
      voice(id: string, kind: number) {
        calls('004F0ED0', id, kind)
        return o.voice
      },
      playVoice(sound: number, enabled: number, id: string) {
        calls('0041B930', sound, enabled, id)
      },
      notify4CBD40(a: string, z: string) {
        calls('004CBD40', a, z)
        o.notify?.()
      },
      stage4377C0(a: null, b: string, c: string, d: number) {
        calls('004377C0', a, b, c, d)
      },
      reportArtFailure(phase: string, aid: number) {
        calls('004FEB70', phase, aid)
      },
      assertion(address: string, line: number, role: string) {
        calls('assertion', address, line, role)
      },
      debugBreak() {
        calls('0044EEE0')
      },
      weaponSkill(id: string) {
        calls('00465D80', id)
        return o.skill
      },
      query45F9D0(a: string, z: string) {
        calls('0045F9D0', a, z)
        return o.q45
      },
      query4AF260(a: string, z: string) {
        calls('004AF260', a, z)
        return o.q260
      },
      query4AF470(a: string, z: string, zero: number) {
        calls('004AF470', a, z, zero)
        return o.q470
      },
      process4B2690(a: string, z: string, original: string, context: any, zero: number) {
        calls('004B2690', a, z, original, context, zero)
        return o.damageReturn
      },
    }
  return { host, state, o, events, native: () => events.filter(row => /^[0-9A-F]{8}$/.test(row[0])).map(row => row[0]) }
}
function context(): any {
  return {
    flags: 123,
    attackerId: 'old',
    weaponId: 'oldWeapon',
    skill: 7,
    targetId: 'oldTarget',
    originalTargetId: 'oldOriginal',
    field30Id: 'opaque30',
    targetLocation: { low: 7, high: 8 },
    hitLocation: 4,
    damage: [1, 2, 3, 4, 5],
    damageFlags: 6,
    totalDamage: 7,
    difficulty: 9,
    uninterpreted: Object.freeze({ '04': 11, '1C': 22, '64': 33 }),
  }
}

test('native429960 null assertions precede false and target flags short circuit every spatial provider', () => {
  const f = fixture()
  assert.equal(api.admitOriginalAttackRange(null, null, f.host), 0)
  assert.deepEqual(f.events, [
    ['assertion', '00429960', 0x1b25, 'source'],
    ['0044EEE0'],
    ['assertion', '00429960', 0x1b26, 'target'],
    ['0044EEE0'],
  ])
  f.events.length = 0
  f.o.objectFlags = 2
  assert.equal(api.admitOriginalAttackRange('actor', 'target', f.host), 0)
  assert.deepEqual(f.events, [['00406CA0', 'target', 0x13]])
})
test('native429960 clamps nonpositive range to1 then compares signed64 distance and exact blocker at threshold26', () => {
  const f = fixture()
  f.o.range = -7
  f.o.distance = 1n
  f.o.blocker = 'target'
  assert.equal(api.admitOriginalAttackRange('actor', 'target', f.host), 1)
  assert.deepEqual(f.native(), ['00406CA0', '00406DA0', '00406DA0', '004B23B0', '00465E30', '004B96F0', '004ADE00'])
  for (const [distance, cover, blocker, result] of [
    [2n, 25, null, 0],
    [1n, 26, null, 0],
    [1n, 25, 'foreign', 0],
    [-1n, -4, null, 1],
  ] as const) {
    f.events.length = 0
    f.o.distance = distance
    f.o.obstruction = cover
    f.o.blocker = blocker
    assert.equal(api.admitOriginalAttackRange('actor', 'target', f.host), result)
    if (distance === 2n) assert.equal(f.native().includes('004ADE00'), false)
  }
})
test('native432700 rejects status lazily and resets only goal6 after the real action-point refusal', () => {
  const f = fixture()
  f.o.flags2 = 0x10000
  assert.equal(api.beginOriginalAttackAnimation(f.host), 0)
  assert.deepEqual(f.native(), ['00406CA0'])
  f.events.length = 0
  f.o.flags2 = 0
  f.o.critterFlags = 0x40
  assert.equal(api.beginOriginalAttackAnimation(f.host), 0)
  assert.deepEqual(f.native(), ['00406CA0', '00406CA0', '00406CA0'])
  f.events.length = 0
  f.o.critterFlags = 0
  f.o.afford = 0
  assert.equal(api.beginOriginalAttackAnimation(f.host), 0)
  assert.deepEqual(f.native(), ['00406CA0', '00406CA0', '00406CA0', '004B7C30', '004B7CD0', '0044E2C0'])
  assert.equal(f.state.flags, 0)
  assert.equal(f.state.interval, 11)
})
test('native432700 retains exact animation timing weapon sound and notification order', () => {
  const f = fixture()
  f.o.flags2 = 1
  f.o.has = 0
  f.o.random = 1
  f.o.adjust = () => {
    f.state.interval = 100
  }
  assert.equal(api.beginOriginalAttackAnimation(f.host), 1)
  assert.equal(f.state.interval, 120)
  assert.equal(f.state.flags, 0x10)
  assert.deepEqual(f.native(), [
    '00406CA0',
    '00406CA0',
    '00406CA0',
    '004B7C30',
    '004B7CD0',
    '0043EB30',
    '005030B0',
    '0042EE90',
    '004649C0',
    '00465CF0',
    '00406CA0',
    '0040D9F0',
    '0043D280',
    '004CEF00',
    '004F0ED0',
    '0041B930',
    '004CBD40',
    '004377C0',
  ])
  assert.deepEqual(
    f.events.find(row => row[0] === '004377C0'),
    ['004377C0', null, 'actor', 'actor', 0],
  )
})
test('native432700 sentinel keeps its original ART operand and signed wrap while failure does not invent action frame', () => {
  const f = fixture()
  f.state.argument = -1
  f.o.infoStatus = 1
  f.o.actionFrame = 0
  f.o.speed = 0x7fffffff
  assert.equal(api.beginOriginalAttackAnimation(f.host), 1)
  assert.equal(f.state.interval, 210, 'signed x86 speed multiply wraps before clamp')
  assert.equal(f.state.flags, 0x14)
  assert.deepEqual(
    f.events.find(row => row[0] === '005030B0'),
    ['005030B0', 0xffffffff],
  )
  assert.deepEqual(
    f.events.find(row => row[0] === '00502C40'),
    ['00502C40', 0x123400, 0],
  )
  const absent = fixture()
  absent.o.info = () => ({ status: 1 })
  assert.throws(() => api.beginOriginalAttackAnimation(absent.host), /ART field unavailable: actionFrame/)
  assert.equal(absent.o.poisoned, true)
  assert.equal(absent.state.flags & 4, 0)
})
test('native432990 ART failure and actual final frame clear10 without consuming pending80 or unused fields', () => {
  const failed = fixture()
  failed.state.flags = 0x94
  failed.o.info = () => ({ status: 1 })
  assert.equal(api.updateOriginalAttackAnimation(failed.host), 0)
  assert.equal(failed.state.flags, 0x84)
  assert.equal(failed.native().includes('00502B50'), false)
  const last = fixture()
  last.state.flags = 0x90
  last.o.frame = 2
  last.o.info = () => ({ status: 0, frameCount: 3 })
  last.o.finish = () => {
    last.state.flags |= 0x20
  }
  assert.equal(api.updateOriginalAttackAnimation(last.host), 0)
  assert.equal(last.state.flags, 0xa0)
  assert.deepEqual(last.native().slice(-2), ['00502B50', '00502700'])
  assert.equal(last.native().includes('004B6D70'), false)
})
test('native432990 action frame arms4 then ordinary increment consumes80 using the captured pre-increment ART operand', () => {
  const f = fixture()
  f.state.flags = 0x90
  const aid = f.state.aid
  assert.equal(api.updateOriginalAttackAnimation(f.host), 1)
  assert.equal(f.state.flags, 0x14)
  assert.equal(f.state.interval, 70)
  assert.deepEqual(
    f.events.filter(row => row[0] === '005030B0'),
    [
      ['005030B0', aid],
      ['005030B0', aid],
    ],
  )
  assert.deepEqual(f.native().slice(-5), ['0043F7F0', '005030B0', '0042EE90', '004649C0', '00465CF0'])
  assert.deepEqual(
    f.events.find(row => row[0] === '0042EE90'),
    ['0042EE90', 'actor', 1],
  )
  assert.equal(f.native().includes('005040D0'), false)
})
test('native Bow8 repeat uses action frame and cached ammo then rewind3 rotation install without ordinary increment', () => {
  const f = fixture()
  f.o.mode = 0
  f.o.frame = 2
  f.state.flags = 0x9c
  assert.equal(api.updateOriginalAttackAnimation(f.host), 1)
  assert.equal(f.state.flags, 0x10)
  const native = f.native()
  assert.equal(native.includes('0043F7F0'), false)
  assert.deepEqual(native, [
    '00406CA0',
    '00406CA0',
    '00406CA0',
    '00406CA0',
    '005030B0',
    '00502B50',
    '004B6D70',
    '005040D0',
    '004649C0',
    '00465CA0',
    '00465820',
    '00406CA0',
    '00406CA0',
    '004294F0',
    '00502C40',
    '00441B20',
    '00502930',
    '0043EB30',
    '005030B0',
    '0042EE90',
    '004649C0',
    '00465CF0',
  ])
  assert.deepEqual(
    f.events.find(row => row[0] === '00502C40'),
    ['00502C40', 0x123400, -1],
  )
  assert.equal(f.events.filter(row => row[0] === '005030B0').at(-1)[1], f.state.aid)
})
test('native weapon selectors6 and10 repeat only at action+2 while PC skips NPC flag and insufficient ammo retains ordinary increment', () => {
  for (const weaponStyle of [6, 10]) {
    const f = fixture()
    f.o.mode = 0
    f.o.type = 15
    f.o.frame = 4
    f.o.weaponStyle = weaponStyle
    assert.equal(api.updateOriginalAttackAnimation(f.host), 1)
    assert.equal(f.native().includes('004294F0'), true)
    assert.equal(
      f.events.some(row => row[0] === '00406CA0' && row[2] === 0x118),
      false,
    )
  }
  const f = fixture()
  f.o.mode = 0
  f.o.frame = 2
  f.o.quantity = 1
  assert.equal(api.updateOriginalAttackAnimation(f.host), 1)
  assert.equal(f.native().includes('0043F7F0'), true)
  assert.equal(f.native().includes('004294F0'), false)
})
test('native repeat NPC optout remains after ammo reads and before target admission; callbacks can set reached80', () => {
  const f = fixture()
  f.o.mode = 0
  f.o.frame = 2
  f.o.npcFlags = 0x10000000
  f.o.advance = () => {
    f.state.flags |= 0x80
  }
  assert.equal(api.updateOriginalAttackAnimation(f.host), 1)
  assert.equal(f.native().includes('00465820'), true)
  assert.equal(f.native().includes('004294F0'), false)
  assert.equal(f.events.filter(row => row[0] === '005030B0').length, 2)
  assert.equal(f.state.flags & 0x80, 0)
})
test('native432CF0 no weapon and no-ammo sentinel stay lazy and quantity precedes signed consumption comparison', () => {
  const f = fixture()
  f.o.weapon = null
  assert.equal(api.canRepeatOriginalAttack(null, f.host), 1)
  assert.deepEqual(f.native(), ['004649C0'])
  f.events.length = 0
  f.o.weapon = 'bow'
  f.o.ammoType = 10000
  assert.equal(api.canRepeatOriginalAttack('actor', f.host), 1)
  assert.deepEqual(f.native(), ['004649C0', '00465CA0'])
  for (const [quantity, result] of [
    [-1, 1],
    [-3, 0],
  ]) {
    f.events.length = 0
    f.o.ammoType = 0
    f.o.quantity = quantity
    f.o.amount = -2
    assert.equal(api.canRepeatOriginalAttack('actor', f.host), result)
    assert.deepEqual(f.native(), ['004649C0', '00465CA0', '00465820', '00406CA0'])
  }
})
test('native2210 known constructor writes preserve opaque30 role location and difficulty without fabricated defaults', () => {
  const f = fixture(),
    before = context(),
    raw = JSON.stringify(before)
  f.o.skill = 2
  f.o.range = 8
  const after = api.initializeOriginalCombatContext(before, 'actor', 'target', f.host)
  assert.equal(after.flags, 0xc200)
  assert.equal(after.field30Id, 'actor')
  assert.equal(after.targetId, 'target')
  assert.equal(after.originalTargetId, 'target')
  assert.equal(after.skill, 2)
  assert.deepEqual(after.targetLocation, { low: 12, high: 20 })
  assert.deepEqual(after.damage, [0, 0, 0, 0, 0])
  assert.equal(after.hitLocation, 0)
  assert.equal(after.damageFlags, 0)
  assert.equal(after.totalDamage, 0)
  assert.equal(after.difficulty, 9)
  assert.equal(after.uninterpreted === before.uninterpreted, true)
  assert.equal(JSON.stringify(before), raw)
  assert.deepEqual(f.native(), [
    '00406CA0',
    '004B23B0',
    '00465D80',
    '00406CA0',
    '00406CA0',
    '0045F9D0',
    '004AF260',
    '004AF470',
    '00406DA0',
    '00465E30',
  ])
  const nulls = fixture(),
    unwritten = { ...before, targetLocation: undefined, difficulty: undefined }
  nulls.o.skill = 3
  const value = api.initializeOriginalCombatContext(unwritten, null, null, nulls.host)
  assert.equal(value.targetLocation, undefined)
  assert.equal(value.difficulty, undefined)
  assert.equal(value.flags, 0x200)
  assert.deepEqual(nulls.events, [['00465D80', null]])
})
test('native2810 actual weapon flags1 wins over2 and2650 forwards literal context original target and zero', () => {
  for (const [type, bits, expected] of [
    [5, 0, 1],
    [5, 1, 2],
    [5, 2, 0],
    [5, 3, 2],
    [16, 3, 1],
  ]) {
    const f = fixture()
    f.o.type = type
    f.o.weaponFlags = bits
    assert.equal(api.originalWeaponLoudness('weapon', f.host), expected)
    assert.equal(f.native().includes('00406CA0'), true)
    assert.equal(
      f.events.some(row => row[2] === 0x70),
      type === 5,
    )
  }
  const f = fixture(),
    c = context()
  f.o.damageReturn = 17
  api.cleanupOriginalCombatProjectile('projectile', 'actor', c, f.host)
  const row = f.events.at(-1)
  assert.deepEqual(row.slice(0, 4), ['004B2690', 'projectile', 'actor', 'oldOriginal'])
  assert.equal(row[4] === c, true)
  assert.equal(row[5], 0)
  api.cleanupOriginalCombatProjectile(null, null, null, f.host)
  assert.deepEqual(f.events.at(-1), ['004B2690', null, null, null, null, 0])
})
test('native host faults poison the enclosing controlled guard and asynchronous or getter ART results are never promoted', () => {
  const f = fixture(),
    marker = new Error('exact reached native provider fault')
  f.host.notify4CBD40 = () => {
    throw marker
  }
  assert.throws(
    () => api.beginOriginalAttackAnimation(f.host),
    e => e === marker,
  )
  assert.equal(f.o.poisoned, true)
  assert.equal(f.state.flags & 0x10, 0x10, 'earlier native writes remain under caller rollback ownership')
  let gets = 0
  const art = fixture()
  art.o.info = () => ({
    get status() {
      gets++
      return 0
    },
  })
  assert.throws(() => api.updateOriginalAttackAnimation(art.host), /ART field unavailable/)
  assert.equal(gets, 0)
  const async = fixture()
  async.host.setFrameIntervalMs = () => ({
    get then() {
      gets++
      return () => {}
    },
  })
  assert.throws(() => api.beginOriginalAttackAnimation(async.host), /ignored result must be scalar/)
  assert.equal(gets, 0)
  assert.equal(async.o.poisoned, true)
})

function notificationFixture(type = 16) {
  const events: any[] = [],
    worn = new Map<number, string>(),
    state: { source: string | null } = { source: 'previous' },
    host = {
      guard<T>(body: () => T): T {
        const before = state.source
        try {
          return body()
        } catch (error) {
          state.source = before
          throw error
        }
      },
      objectType(id: string) {
        events.push(['type', id])
        return type
      },
      setTriggerSource(id: string | null) {
        events.push(['source', id])
        state.source = id
      },
      equippedItem(id: string, slot: number) {
        events.push(['slot', id, slot])
        return worn.get(slot) ?? null
      },
      notifyItem(item: string, id: string, target: string, mask: number) {
        events.push(['item', item, id, target, mask, state.source])
        state.source = null
      },
    }
  return { host, state, events, worn }
}
test('native4CBD40 ignores noncritters and visits every1000 through1008 worn slot for critters', () => {
  const ignored = notificationFixture(5)
  api.notifyOriginalAttackEquipment('source', 'target', ignored.host)
  assert.deepEqual(ignored.events, [['type', 'source']])
  assert.equal(ignored.state.source, 'previous')
  for (const type of [15, 16]) {
    const f = notificationFixture(type)
    api.notifyOriginalAttackEquipment('source', 'target', f.host)
    assert.deepEqual(f.events, [
      ['type', 'source'],
      ['source', 'source'],
      ...Array.from({ length: 9 }, (_, i) => ['slot', 'source', 1000 + i]),
    ])
    assert.equal(f.state.source, 'source', 'no item callee clears the original global pair')
  }
})
test('native4CBD40 keeps equipped item ordering mask and original once-only shared source assignment', () => {
  const f = notificationFixture()
  for (const [slot, id] of [
    [1000, 'shield'],
    [1004, 'bow'],
    [1008, 'ring'],
  ] as const)
    f.worn.set(slot, id)
  api.notifyOriginalAttackEquipment('source', 'target', f.host)
  assert.deepEqual(
    f.events.filter(row => row[0] === 'item'),
    [
      ['item', 'shield', 'source', 'target', 0x400000, 'source'],
      ['item', 'bow', 'source', 'target', 0x400000, null],
      ['item', 'ring', 'source', 'target', 0x400000, null],
    ],
  )
  assert.deepEqual(
    f.events.filter(row => row[0] === 'source'),
    [['source', 'source']],
  )
  assert.equal(f.state.source, null)
})
test('native4CBD40 item failure rolls back its enclosing source pair and prevents later worn queries', () => {
  const f = notificationFixture()
  f.worn.set(1004, 'bow')
  const error = Error('actual item spell backend failure')
  f.host.notifyItem = () => {
    throw error
  }
  assert.throws(
    () => api.notifyOriginalAttackEquipment('source', 'target', f.host),
    value => value === error,
  )
  assert.equal(f.state.source, 'previous')
  assert.equal(
    f.events.some(row => row[0] === 'slot' && row[2] > 1004),
    false,
  )
})
test('native4CBD40 refuses asynchronous guards and equipped item results without promoting them', () => {
  const f = notificationFixture()
  assert.throws(
    () =>
      api.notifyOriginalAttackEquipment('source', 'target', {
        ...f.host,
        guard: async (body: () => unknown) => body(),
      }),
    /synchronously/,
  )
  assert.throws(
    () =>
      api.notifyOriginalAttackEquipment('source', 'target', { ...f.host, equippedItem: () => Promise.resolve('bow') }),
    /object identity/,
  )
})
