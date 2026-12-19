// SPDX-License-Identifier: GPL-3.0-or-later
// Controlled pure-native-port traces only: no Source/World, ownership,
// projectile registration, transaction, resource or persistence permission.
import type { OriginalCombatContext, OriginalCombatLocation } from '../src/server/combat/OriginalCombatContext'
import type { OriginalRangedAttackHost, OriginalCombatScriptRequest } from '../src/server/combat/OriginalRangedAttack'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalRangedAttack')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './server/combat/OriginalRangedAttack.ts'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-ranged-attack-test.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const point = (low: number, high = 0): OriginalCombatLocation => ({ low, high })
const context = (change: Partial<OriginalCombatContext> = {}): OriginalCombatContext => ({
  flags: 0x202,
  attackerId: 'a',
  weaponId: 'w',
  skill: 0,
  targetId: 't',
  originalTargetId: 't',
  field30Id: 'a',
  targetLocation: point(10),
  hitLocation: 3,
  damage: [0, 0, 0, 0, 0],
  damageFlags: 0,
  totalDamage: 0,
  difficulty: 1,
  uninterpreted: { '04': Symbol('04'), '1C': Symbol('1C'), '64': Symbol('64') },
  ...change,
})
function fixture() {
  const calls: string[] = [],
    objects = new Map([
      ['a', 'Pc'],
      ['t', 'Npc'],
      ['w', 'Weapon'],
      ['p', 'Projectile'],
      ['dead', 'Npc'],
      ['b1', 'Npc'],
      ['b2', 'Npc'],
      ['wall', 'Scenery'],
    ]),
    locations = new Map<string, OriginalCombatLocation>([
      ['a', point(0)],
      ['t', point(10)],
      ['p', point(1)],
      ['b1', point(1)],
      ['b2', point(1)],
      ['wall', point(1)],
    ]),
    critter = new Map<string, number>(),
    critter2 = new Map<string, number>(),
    spells = new Map<string, number>(),
    ranges = Array.from({ length: 5 }, () => ({ minimum: 1, maximum: 1 })),
    scripts: OriginalCombatScriptRequest[] = [],
    starts: unknown[] = [],
    applied: OriginalCombatContext[] = [],
    projectiles = new Map([['p', { flags: 2, damageFlags: 5, weapon: 'w' as string | null, hitLocation: 3 }]]),
    randoms: number[] = [],
    distances: bigint[] = [],
    retired: unknown[] = [],
    scales: number[] = []
  let flags = 0,
    missile = 0x90000001,
    training = 0,
    level = 5,
    locked = true,
    netFlags = 0,
    allocation = true,
    blocker: string | null = null,
    nodes: string[] = [],
    maximum = 10,
    throwMaximum = 8,
    depth = 0,
    poison: unknown,
    created = 0,
    onScript: (r: Readonly<OriginalCombatScriptRequest>) => unknown = () => false,
    onRange: ((channel: number) => void) | undefined,
    onWeaponRange: (() => void) | undefined
  const read = (id: string) => {
    const row = projectiles.get(id)
    if (!row) throw Error('missing controlled projectile')
    return row
  }
  const value: OriginalRangedAttackHost = {
    guard<T>(action: () => T): T {
      depth++
      try {
        const result = action()
        if (poison !== undefined) throw poison
        return result
      } catch (error) {
        poison = error
        throw error
      } finally {
        depth--
      }
    },
    random(min, max) {
      calls.push('random:' + min + ':' + max)
      return randoms.length ? randoms.shift()! : min
    },
    objectType(id) {
      calls.push('type:' + id)
      return id === null ? 'None' : (objects.get(id) ?? 'Scenery')
    },
    currentAid(id) {
      calls.push('aid:' + id)
      return 0x20000000
    },
    aidRotation(aid) {
      calls.push('rotation:' + aid)
      return 6
    },
    location(id) {
      calls.push('location:' + id)
      const row = id === null ? undefined : locations.get(id)
      if (!row) throw Error('missing controlled location')
      return row
    },
    weaponMissileAid(id) {
      calls.push('missile:' + id)
      return missile
    },
    weaponFlags(id) {
      calls.push('weaponFlags:' + id)
      return flags
    },
    makeSceneryAid() {
      calls.push('sceneryAid')
      return 0xffffffff
    },
    skillLevel(id, skill) {
      calls.push('skill:' + id + ':' + skill)
      return level
    },
    trainingLevel(id, skill) {
      calls.push('training:' + id + ':' + skill)
      return training
    },
    distance(from, to) {
      calls.push('distance:' + from.low + ':' + to.low)
      return distances.length
        ? distances.shift()!
        : BigInt(Math.max(Math.abs(from.low - to.low), Math.abs(from.high - to.high)))
    },
    locationInRange(from, rotation, range) {
      calls.push('scatter:' + rotation + ':' + range)
      return point(from.low + range, from.high)
    },
    processingAllowed() {
      calls.push('locked')
      return locked
    },
    multiplayerFlags() {
      calls.push('multiplayer')
      return netFlags
    },
    createProjectile(proto, at) {
      calls.push('create:' + proto + ':' + at.low)
      if (!allocation) return null
      const id = 'new' + ++created
      projectiles.set(id, { flags: 0, damageFlags: 0, weapon: null, hitLocation: 0 })
      locations.set(id, at)
      return id
    },
    projectileFlags(id) {
      calls.push('pflags:' + id)
      return read(id).flags
    },
    projectileDamageFlags(id) {
      calls.push('pdamage:' + id)
      return read(id).damageFlags
    },
    projectileWeapon(id) {
      calls.push('pweapon:' + id)
      return read(id).weapon
    },
    projectileHitLocation(id) {
      calls.push('phit:' + id)
      return read(id).hitLocation
    },
    setProjectileFlags(id, n) {
      calls.push('setFlags:' + id + ':' + n)
      read(id).flags = n
    },
    setProjectileDamageFlags(id, n) {
      calls.push('setDamage:' + id + ':' + n)
      read(id).damageFlags = n
    },
    setProjectileWeapon(id, weapon) {
      calls.push('setWeapon:' + id + ':' + weapon)
      read(id).weapon = weapon
    },
    setProjectileHitLocation(id, n) {
      calls.push('setHit:' + id + ':' + n)
      read(id).hitLocation = n
    },
    setBlitFlags(id, n) {
      calls.push('blit:' + id + ':' + n)
    },
    critterFlags(id) {
      calls.push('flags:' + id)
      return critter.get(id!) ?? 0
    },
    critterFlags2(id) {
      calls.push('flags2:' + id)
      return critter2.get(id!) ?? 0
    },
    spellFlags(id) {
      calls.push('spells:' + id)
      return spells.get(id!) ?? 0
    },
    setCritterFlags2(id, n) {
      calls.push('setFlags2:' + id + ':' + n)
      critter2.set(id!, n)
    },
    startProjectile(row) {
      calls.push('start:' + row.projectileId)
      starts.push({ ...row, targetLocation: { ...row.targetLocation } })
    },
    setProjectileScale(id, n) {
      calls.push('scale:' + n)
      scales.push(n)
    },
    traversalRotation(from, to) {
      calls.push('traversalRotation:' + from.low + ':' + to.low)
      return 6
    },
    projectileTraversal(id, at, rotation, mask) {
      calls.push('traversal:' + id + ':' + rotation + ':' + mask)
      return blocker
    },
    openCritters(at, mask) {
      calls.push('open:' + at.low + ':' + mask)
      return { ids: nodes.map(id => ({ id })) }
    },
    firstCritter(list) {
      const l = list as { ids: { id: string }[] }
      return l.ids[0] ?? null
    },
    critterObject(node) {
      return (node as { id: string }).id
    },
    nextCritter(node) {
      const index = nodes.indexOf((node as { id: string }).id) + 1
      return index < nodes.length ? { id: nodes[index]! } : null
    },
    closeCritters() {
      calls.push('close')
    },
    isDead(id) {
      calls.push('dead:' + id)
      return id === 'dead'
    },
    initializeImpact(attacker, target) {
      calls.push('initialize:' + attacker + ':' + target)
      return context({
        attackerId: attacker,
        targetId: target,
        originalTargetId: target,
        targetLocation: locations.get(target),
      })
    },
    weaponSkill(id) {
      calls.push('weaponSkill:' + id)
      return 0
    },
    retireProjectile(id, attacker, original, impact, final) {
      calls.push('retire:' + id + ':' + original + ':' + (impact !== null))
      retired.push({ id, attacker, original, impact, final })
    },
    weaponRange(id, attacker) {
      calls.push('range:' + id + ':' + attacker)
      onWeaponRange?.()
      return maximum
    },
    throwingRange(id, attacker) {
      calls.push('throwRange:' + id + ':' + attacker)
      return throwMaximum
    },
    invokeScript(row) {
      calls.push(
        'script:' + row.attachmentPoint + ':' + row.triggererId + ':' + row.attacheeId + ':' + row.extraObjectId,
      )
      scripts.push(row)
      return onScript(row)
    },
    weaponDamage(id, actor, channel, skill, scale) {
      calls.push('damageRange:' + channel + ':' + skill + ':' + scale)
      onRange?.(channel)
      return ranges[channel]!
    },
    applyDamage(row) {
      calls.push('applyDamage')
      applied.push({
        ...row,
        damage: [...row.damage],
        targetLocation: row.targetLocation ? { ...row.targetLocation } : undefined,
      })
    },
    itemSound(id, a, t, event) {
      calls.push('itemSound:' + event)
      return event
    },
    critterSound(id, event) {
      calls.push('critterSound:' + event)
      return 22
    },
    playSound(sound, volume, id) {
      calls.push('sound:' + sound + ':' + id)
    },
    processTargetAi(id) {
      calls.push('ai:' + id)
    },
    processTaunts() {
      calls.push('taunts')
    },
    notifyAttacksLocation(a, w, at) {
      calls.push('notify:' + a + ':' + w + ':' + at.low)
    },
    hitFx() {
      calls.push('hitFx')
      return 6
    },
  }
  return {
    value,
    calls,
    objects,
    locations,
    critter,
    critter2,
    spells,
    ranges,
    scripts,
    starts,
    applied,
    projectiles,
    randoms,
    distances,
    retired,
    scales,
    configure(row: {
      flags?: number
      missile?: number
      training?: number
      level?: number
      locked?: boolean
      netFlags?: number
      allocation?: boolean
      blocker?: string | null
      nodes?: string[]
      maximum?: number
      throwMaximum?: number
    }) {
      if (row.flags !== undefined) flags = row.flags
      if (row.missile !== undefined) missile = row.missile
      if (row.training !== undefined) training = row.training
      if (row.level !== undefined) level = row.level
      if (row.locked !== undefined) locked = row.locked
      if (row.netFlags !== undefined) netFlags = row.netFlags
      if (row.allocation !== undefined) allocation = row.allocation
      if (Object.hasOwn(row, 'blocker')) blocker = row.blocker!
      if (row.nodes) nodes = row.nodes
      if (row.maximum !== undefined) maximum = row.maximum
      if (row.throwMaximum !== undefined) throwMaximum = row.throwMaximum
    },
    onScript(fn: typeof onScript) {
      onScript = fn
    },
    onRange(fn: typeof onRange) {
      onRange = fn
    },
    onWeaponRange(fn: typeof onWeaponRange) {
      onWeaponRange = fn
    },
    poison: () => poison,
    depth: () => depth,
  }
}
const step = (change: Partial<Parameters<typeof api.processOriginalProjectileStep>[1]> = {}) => ({
  attackerId: 'a',
  targetId: 't',
  targetLocation: point(10),
  projectileId: 'p',
  travelled: 1,
  previousLocation: point(0),
  originalTargetId: 'original',
  ...change,
})

test('65A0 preserves the exact predebit hit-location RNG thresholds', () => {
  for (const [roll, expected] of [
    [1, 0],
    [70, 0],
    [71, 3],
    [85, 3],
    [86, 2],
    [95, 2],
    [96, 1],
    [100, 1],
  ]) {
    const f = fixture()
    f.randoms.push(roll!)
    assert.equal(api.randomOriginalHitLocation(f.value), expected)
    assert.deepEqual(f.calls, ['random:1:100'])
  }
})
test('39B0 Bow expert fans out twice with native integer offsets and no second debit', () => {
  const f = fixture(),
    c = context()
  f.configure({ training: 2 })
  api.processOriginalRangedRelease(f.value, c)
  assert.deepEqual(f.calls.slice(0, 8), [
    'type:w',
    'missile:w',
    'weaponFlags:w',
    'location:a',
    'locked',
    'aid:a',
    'rotation:536870912',
    'training:a:0',
  ])
  assert.equal(f.starts.length, 2)
  assert.deepEqual(
    f.starts.map((r: any) => [r.missileAid, r.argument4, r.argument5]),
    [
      [0x90000001, 0, 0],
      [0x90000001, 10, 10],
    ],
  )
  assert.deepEqual(f.calls.slice(8), [
    'create:5028:0',
    'setDamage:new1:0',
    'setHit:new1:3',
    'setWeapon:new1:w',
    'type:w',
    'weaponFlags:w',
    'setFlags:new1:514',
    'start:new1',
    'create:5028:0',
    'setDamage:new2:0',
    'setHit:new2:3',
    'setWeapon:new2:w',
    'type:w',
    'weaponFlags:w',
    'setFlags:new2:514',
    'start:new2',
  ])
  assert.deepEqual(c.damage, [0, 0, 0, 0, 0])
  assert.equal(
    f.calls.some(v => /ammo|consume|random/.test(v)),
    false,
  )
})
test('39B0 actual lock guard is lazy and refuses allocation before unused AID or training', () => {
  for (const [locked, net, created] of [
    [false, 0, 0],
    [false, 2, 1],
    [true, 0, 1],
  ] as const) {
    const f = fixture()
    f.configure({ locked, netFlags: net })
    api.processOriginalRangedRelease(f.value, context())
    assert.equal(f.starts.length, created)
    assert.equal(f.calls.includes('multiplayer'), !locked)
    if (!created) {
      assert.equal(
        f.calls.some(x => x.startsWith('aid:') || x.startsWith('training:') || x.startsWith('create:')),
        false,
      )
    }
  }
})
test('24F0 preserves native allocation refusal and boomerang mutation before projectile flags', () => {
  const f = fixture(),
    c = context()
  f.configure({ allocation: false })
  api.createOriginalCombatProjectile(f.value, c, point(0), 0, 0, -1)
  assert.deepEqual(f.calls, ['create:5028:0'])
  assert.equal(c.flags, 0x202)
  const g = fixture(),
    d = context()
  g.configure({ flags: 0x60 })
  g.critter2.set('a', 8)
  api.createOriginalCombatProjectile(g.value, d, point(0), 10, 10, 0x90000001)
  assert.deepEqual(g.calls, [
    'create:5028:0',
    'setDamage:new1:0',
    'setHit:new1:3',
    'setWeapon:new1:w',
    'type:w',
    'weaponFlags:w',
    'blit:new1:16',
    'flags2:a',
    'setFlags2:a:12',
    'setFlags:new1:4610',
    'start:new1',
  ])
  assert.equal(d.flags, 0x1202)
  assert.equal(g.critter2.get('a'), 12)
})
test('39B0 throwing miss scatters once but a Bow miss and boomerang do not', () => {
  const f = fixture(),
    c = context({ flags: 0x200, skill: 3 })
  f.configure({ level: 5 })
  f.randoms.push(7)
  api.processOriginalRangedRelease(f.value, c)
  assert.equal(c.targetId, null)
  assert.deepEqual(c.targetLocation, point(14))
  assert.equal(c.flags & 0x20, 0x20)
  assert.ok(f.calls.indexOf('random:0:7') < f.calls.indexOf('scatter:7:4'))
  assert.equal(f.starts.length, 1)
  const g = fixture()
  api.processOriginalRangedRelease(g.value, context({ flags: 0x200 }))
  assert.equal(
    g.calls.some(x => x.startsWith('scatter:') || x.startsWith('random:')),
    false,
  )
  const h = fixture()
  h.configure({ flags: 0x40 })
  api.processOriginalRangedRelease(h.value, context({ flags: 0x200, skill: 3 }))
  assert.equal(
    h.calls.some(x => x.startsWith('scatter:')),
    false,
  )
})
test('2F60 critical hit hooks precede fresh five-channel damage and ignore primitive returns', () => {
  const f = fixture(),
    c = context({ flags: 6 })
  f.onScript(r => {
    if (r.attachmentPoint === 26) f.ranges[0] = { minimum: 9, maximum: 9 }
    return false
  })
  api.processOriginalRangedImpact(f.value, c)
  assert.deepEqual(
    f.scripts.map(r => [r.attachmentPoint, r.triggererId, r.attacheeId, r.extraObjectId]),
    [
      [7, 'a', 'w', 't'],
      [34, 'a', 'w', 't'],
      [26, 't', 'a', null],
    ],
  )
  assert.deepEqual(c.damage, [9, 1, 1, 1, 1])
  assert.equal(f.applied.length, 1)
  const markers = f.calls.filter(
    x => x.startsWith('script:') || x.startsWith('damageRange:') || x === 'applyDamage' || x.startsWith('sound:'),
  )
  assert.deepEqual(markers, [
    'script:7:a:w:t',
    'script:34:a:w:t',
    'script:26:t:a:null',
    'damageRange:0:0:0',
    'damageRange:1:0:0',
    'damageRange:2:0:0',
    'damageRange:3:0:0',
    'damageRange:4:0:0',
    'applyDamage',
    'sound:22:t',
    'sound:6:a',
  ])
})
test('39B0 invalid missile takes immediate2F60 and miss sound AI hooks retain native order', () => {
  const f = fixture(),
    c = context({ flags: 4 })
  f.configure({ missile: -1 })
  api.processOriginalRangedRelease(f.value, c)
  assert.deepEqual(f.calls, [
    'type:w',
    'missile:w',
    'weaponFlags:w',
    'itemSound:5',
    'sound:5:a',
    'type:t',
    'ai:t',
    'script:8:a:w:t',
    'type:w',
    'script:35:a:w:t',
  ])
  assert.equal(f.starts.length, 0)
  assert.equal(f.applied.length, 0)
})
test('6680 still queries immune poison range, rolls zero channels, and wraps original arithmetic', () => {
  const f = fixture(),
    c = context({ flags: 0xc000 })
  f.critter.set('t', 0x80000004)
  f.critter2.set('t', 8)
  f.configure({ level: 1 })
  f.ranges[0] = { minimum: 0x7fffffff, maximum: 0x7fffffff }
  f.ranges[2] = { minimum: 0, maximum: 0 }
  f.ranges[4] = { minimum: 0x40000000, maximum: 0x40000000 }
  api.rollOriginalWeaponDamage(f.value, c)
  assert.deepEqual(c.damage, [-2147483644, 0, 0, 1, 0])
  assert.equal(f.calls.filter(x => x.startsWith('damageRange:')).length, 5)
  assert.equal(f.calls.filter(x => x.startsWith('random:')).length, 4)
  assert.ok(f.calls.includes('random:0:0'))
  const g = fixture(),
    d = context({ weaponId: null })
  g.spells.set('a', 0x80000038)
  api.rollOriginalWeaponDamage(g.value, d)
  assert.deepEqual(d.damage, [6, 1, 1, 1, 1], 'first nullweapon spell branch wins')
  const h = fixture(),
    e = context({ flags: 0x100 })
  api.rollOriginalWeaponDamage(h.value, e)
  assert.deepEqual(h.calls, [])
})
test('2870 intended collision retires before impact without another hit roll or ammunition debit', () => {
  const f = fixture()
  f.locations.set('p', point(10))
  assert.equal(api.processOriginalProjectileStep(f.value, step()), 6)
  assert.ok(f.calls.indexOf('setFlags:p:2080') < f.calls.indexOf('location:t'))
  assert.ok(f.calls.indexOf('retire:p:t:true') < f.calls.indexOf('script:7:a:w:t'))
  assert.equal(f.calls.filter(x => x.startsWith('random:')).length, 5)
  assert.equal(
    f.calls.some(x => x.startsWith('open:')),
    false,
  )
  assert.deepEqual(f.applied[0]!.damage, [1, 1, 1, 1, 1])
  assert.equal(f.applied[0]!.flags & 0x40202, 0x40202)
  assert.deepEqual(f.calls.slice(-4), ['taunts', 'location:t', 'notify:a:w:10', 'hitFx'])
})
test('2870 target-tile flags persist but this invocation uses old captured hit flags', () => {
  const f = fixture()
  f.locations.set('p', point(10))
  f.locations.set('t', point(12))
  f.configure({ nodes: ['b1'] })
  assert.equal(api.processOriginalProjectileStep(f.value, step()), 0)
  assert.equal(f.projectiles.get('p')!.flags, 0x820)
  assert.equal(
    f.calls.some(x => x.startsWith('open:') || x.startsWith('random:') || x.startsWith('retire:')),
    false,
  )
  assert.ok(f.calls.includes('location:t'))
  assert.ok(f.calls.includes('range:w:a'))
})
test('2870 miss list consumes only eligible ordered interception rolls and clears critical damage flags', () => {
  const f = fixture()
  f.projectiles.get('p')!.flags = 4
  f.configure({ nodes: ['a', 't', 'dead', 'b1', 'b2'] })
  f.randoms.push(2, 1)
  assert.equal(api.processOriginalProjectileStep(f.value, step()), 6)
  assert.deepEqual(
    f.calls.filter(x => x.startsWith('dead:') || x === 'random:1:3'),
    ['dead:a', 'dead:t', 'dead:dead', 'dead:b1', 'random:1:3', 'dead:b2', 'random:1:3'],
  )
  assert.ok(f.calls.indexOf('close') < f.calls.indexOf('initialize:a:b2'))
  assert.equal(f.applied[0]!.targetId, 'b2')
  assert.equal(f.applied[0]!.originalTargetId, 't')
  assert.equal(f.applied[0]!.flags & 4, 0)
  assert.equal(f.applied[0]!.flags & 0x802, 0x802)
  assert.equal(f.applied[0]!.damageFlags, 0)
  assert.equal(f.applied[0]!.hitLocation, 0)
})
test('2870 scatter traversal uses native13 and special precomputed normal damage without rerolls', () => {
  const f = fixture()
  f.projectiles.get('p')!.flags = 0x124
  f.projectiles.get('p')!.hitLocation = 99
  f.configure({ blocker: 'wall' })
  assert.equal(api.processOriginalProjectileStep(f.value, step()), 6)
  assert.ok(f.calls.includes('traversal:p:6:13'))
  assert.equal(
    f.calls.some(x => x.startsWith('open:') || x.startsWith('damageRange:') || x.startsWith('random:')),
    false,
  )
  assert.equal(f.applied[0]!.damage[0], 99)
  assert.equal(f.applied[0]!.hitLocation, 0)
  assert.equal(f.applied[0]!.damageFlags, 0)
})
test('2870 scaling preserves signed64 total-minus-twice-remaining and skips unused distance provider', () => {
  for (const [total, remaining, expected, count] of [
    [10n, 8n, 110, 2],
    [10n, 2n, 110, 2],
    [10n, 0n, 50, 2],
    [10n, 10n, 50, 2],
    [0n, 8n, 50, 1],
    [0x7fffffffffffffffn, 0x7ffffffffffffffen, 200, 2],
  ] as const) {
    const f = fixture()
    f.projectiles.get('p')!.weapon = null
    f.distances.push(total, remaining)
    api.processOriginalProjectileStep(f.value, step())
    assert.deepEqual(f.scales, [expected])
    assert.equal(f.calls.filter(x => x.startsWith('distance:')).length, count)
  }
})
test('2870 range equality continues, exceeded range rereads projectile pose and uses miss hooks', () => {
  const f = fixture()
  f.projectiles.get('p')!.flags = 4
  api.processOriginalProjectileStep(f.value, step({ travelled: 10 }))
  assert.equal(f.retired.length, 0)
  f.calls.length = 0
  f.onWeaponRange(() => {
    f.locations.set('p', point(4))
  })
  api.processOriginalProjectileStep(f.value, step({ travelled: 11 }))
  assert.equal(f.retired.length, 1)
  assert.deepEqual(f.calls.slice(-6), [
    'range:w:a',
    'location:p',
    'retire:p:t:false',
    'script:8:a:w:t',
    'script:35:a:w:t',
    'notify:a:w:4',
  ])
})
test('2870 targetless arrival retires before Hit and critical hook without damage or rolls', () => {
  const f = fixture()
  f.projectiles.get('p')!.flags = 6
  f.locations.set('p', point(10))
  api.processOriginalProjectileStep(f.value, step({ targetId: null, originalTargetId: 'b1' }))
  assert.deepEqual(f.calls.slice(-4), ['retire:p:b1:false', 'script:7:a:w:null', 'script:34:a:w:null', 'notify:a:w:10'])
  assert.equal(f.applied.length, 0)
  assert.equal(
    f.calls.some(x => x.startsWith('random:')),
    false,
  )
})
test('unknown thenables and Proxy script outcomes dispatch nothing and poison the shared guard', () => {
  for (const make of [
    (touch: () => void) =>
      Object.defineProperty({}, 'then', {
        get() {
          touch()
          return () => {
            touch()
          }
        },
      }),
    (touch: () => void) =>
      new Proxy(
        {},
        {
          get() {
            touch()
            throw Error('proxy dispatched')
          },
        },
      ),
  ]) {
    const f = fixture()
    let touches = 0
    f.onScript(() =>
      make(() => {
        touches++
      }),
    )
    assert.throws(
      () =>
        f.value.guard(() => {
          try {
            api.processOriginalRangedImpact(f.value, context())
          } catch {}
          return true
        }),
      /synchronously/,
    )
    assert.equal(touches, 0)
    assert.ok(f.poison())
    assert.equal(f.applied.length, 0)
    assert.equal(f.depth(), 0)
  }
})
test('39B0 explicit impact dispatcher receives the actual context only when no missile is selected', () => {
  const f = fixture(),
    c = context()
  f.configure({ missile: 0xffffffff })
  let seen: OriginalCombatContext | undefined
  api.processOriginalRangedReleaseWithImpact(f.value, c, value => {
    seen = value
  })
  assert.equal(seen === c, true)
  assert.equal(
    f.calls.some(s => s.startsWith('create:') || s === 'locked'),
    false,
  )
  const g = fixture()
  api.processOriginalRangedReleaseWithImpact(g.value, context(), () => {
    throw Error('unused impact callback')
  })
  assert.equal(g.starts.length, 1)
})
