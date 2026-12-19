const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const recovery =
  require('../../dist/src/art/MonsterArtworkRecovery.cjs') as typeof import('../src/art/MonsterArtworkRecovery.cjs')
const decoder = require('../../dist/src/art/MonsterArtId.cjs') as typeof import('../src/art/MonsterArtId.cjs')
// Owned source codes and a single-case mask avoid embedding private tables.
const sourceNames = Object.freeze(Array.from({ length: 32 }, (_, species) => `Owned${species}`))
const options = { sourceNames, missingArtMask: 1 << 3 }
function ownedPrototype(rawArtId = 0xce002000, prototypeId = 28330, type = 16): Buffer {
  const bytes = Buffer.alloc(89, 0x5a)
  bytes.writeUInt32LE(119, 0)
  bytes.writeInt16LE(-1, 4)
  bytes.writeInt16LE(1, 28)
  bytes.writeInt32LE(prototypeId, 36)
  bytes.writeUInt32LE(type, 52)
  bytes.writeUInt32LE(rawArtId >>> 0, 76)
  return bytes
}
function converted(prototype = 28330, rawArtId = 0xce002000): Record<string, any> {
  const visual: Record<string, unknown> = { ...decoder.decodeMonsterArtId(rawArtId, { sourceNames }).visual }
  delete visual.artIdentityVersion
  if (visual.frame === 0) delete visual.frame
  if (visual.variant === 0) delete visual.variant
  return {
    Base: { type: 'Npc', prototype, flags: ['Off', 'NoBlock'], description: 123 },
    Critter: { race: 7, flags: ['NonLethalCombat'], poison: 11 },
    Npc: { aiData: 13, scripts: [1, 2], inventory: { amount: 17 } },
    Visual: {
      classes: {
        current: { ...visual, resource: 'OWNED28Owned28uwxaa.Art', custom: { tintName: 'owned' } },
        normal: { type: 'Scenery', name: 'alternative artwork' },
      },
      render: { flags: ['BlendAdd'], alpha: 128 },
    },
    modData: { nested: [false, 'persisted', { amount: 99 }] },
  }
}
const currentOf = (object: Record<string, any>): Record<string, unknown> => object.Visual.classes.current

test('Air Stand recovery covers the four palette shapes while changing only the weapon', () => {
  for (let palette = 0; palette < 4; palette++) {
    const rawId = (0xce002000 | (palette << 4)) >>> 0,
      id = 29000 + palette
    const bytes = ownedPrototype(rawId, id),
      beforeBytes = Buffer.from(bytes)
    const value = converted(id, rawId),
      before = structuredClone(value)
    const result = recovery.repairMonsterArtwork(bytes, `owned/${id}.pro`, value, options)
    assert.equal(result.status, 'corrected')
    assert.ok(result.object)
    const expected = structuredClone(value)
    expected.Visual.classes.current.weapon = 'Default'
    assert.deepEqual(result.object, expected)
    assert.deepEqual(value, before)
    assert.deepEqual(bytes, beforeBytes)
    assert.equal(result.evidence.rawArtId, rawId)
    assert.equal(result.evidence.prototypeId, id)
    assert.equal(result.evidence.scope, 'prototype-current-art-prefix')
    assert.equal(result.evidence.remainingBytes, 9)
    assert.equal(result.evidence.legacySourceEntry, 'art/monster/Owned28/Owned28uwxaa.ART')
    assert.equal(result.evidence.resolvedSourceEntry, 'art/monster/Owned28/Owned28uwxba.ART')
    assert.equal(result.evidence.resourcePath, 'Monster/AirElemental/Underwear/None/Default/Stand')
    assert.equal(result.evidence.missingArtMask, 8)
    assert.deepEqual(result.evidence.conflicts, [])
    assert.deepEqual(result.evidence.changes, [
      { path: 'Visual.classes.current.weapon', from: 'Unarmed', to: 'Default' },
    ])
    assert.equal(
      currentOf(result.object).variant,
      palette === 0 ? undefined : palette,
      'absent stored palettes are not rewritten',
    )
  }
})

test('corrected JSON is independent and preserves gameplay, custom, alternative artwork and render data', () => {
  const value = converted(),
    before = structuredClone(value)
  const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/air.pro', value, options)
  assert.ok(result.object)
  assert.notEqual(result.object, value)
  currentOf(result.object).custom = { tintName: 'result only' }
  ;(result.object.modData as typeof value.modData).nested[2] = 'result only'
  ;(result.object.Npc as typeof value.Npc).inventory.amount = 2
  assert.deepEqual(value, before)
})

test('already corrected weapon is a guarded no-op and source resource spelling stays unchanged', () => {
  const value = converted()
  currentOf(value).resource = 'oWnEd28oWnEd28uwxaa.aRt'
  const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/air.pro', value, options)
  assert.equal(result.status, 'corrected')
  assert.ok(result.object)
  assert.equal(currentOf(result.object).resource, currentOf(value).resource)
  const next = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/air.pro', result.object, options)
  assert.equal(next.status, 'unchanged')
  assert.equal(next.object, undefined)
  assert.deepEqual(next.evidence.changes, [])
  currentOf(result.object).armor = 'Barbarian'
  const edited = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/air.pro', result.object, options)
  assert.equal(edited.status, 'conflict', 'already corrected weapon does not bypass projection checks')
})

test('original frame, rotation and palette remain exact presentation selectors', () => {
  const rawId = (0xce000000 | (12 << 14) | (6 << 11) | (3 << 4)) >>> 0
  const value = converted(28330, rawId)
  currentOf(value).palette = 3
  const result = recovery.repairMonsterArtwork(ownedPrototype(rawId), 'owned/pose.pro', value, options)
  assert.equal(result.status, 'corrected')
  assert.ok(result.object)
  const output = currentOf(result.object)
  assert.equal(output.frame, 12)
  assert.equal(output.stage, 'West')
  assert.equal(output.variant, 3)
  assert.equal(output.palette, 3)
})

test('explicit normalized or modder identity markers preserve intentional projections', () => {
  for (const marker of [1, 2, undefined, 'modder-owned']) {
    const value = converted(),
      current = currentOf(value)
    current.artIdentityVersion = marker
    current.name = 'Wolf'
    current.weapon = 'Sword'
    const before = structuredClone(value)
    const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/explicit.pro', value, options)
    assert.equal(result.status, 'not-applicable')
    assert.match(result.evidence.reason, /Explicit normalized or modder/)
    assert.equal(result.object, undefined)
    assert.deepEqual(value, before)
  }
})

test('identity mismatch and missing legacy descriptors are conflicts before any correction', () => {
  for (const value of [
    null,
    {},
    { Base: {} },
    converted(28331),
    { Base: { type: 'Pc', prototype: 28330 } },
    { Base: { type: 'Npc', prototype: 28330 } },
  ]) {
    const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/identity.pro', value, options)
    assert.equal(result.status, 'conflict')
    assert.equal(result.object, undefined)
  }
  const edited = converted(28331)
  currentOf(edited).artIdentityVersion = 1
  const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/identity.pro', edited, options)
  assert.equal(result.status, 'conflict', 'explicit markers do not hide original identity mismatches')
  assert.ok(result.evidence.conflicts.some(row => row.path === 'Base.prototype'))
})

test('modder changes to every known renderer field are review conflicts and preserve the source object', () => {
  for (const [field, value] of [
    ['type', 'Critter'],
    ['name', 'Wolf'],
    ['armor', 'Leather'],
    ['shield', 'Shield'],
    ['animation', 'Walk'],
    ['stage', 'North'],
    ['frame', 1],
    ['variant', 1],
    ['palette', 2],
    ['weapon', 'Sword'],
    ['resource', 'Owned28Owned28uwxba.ART'],
  ] as const) {
    const object = converted()
    currentOf(object)[field] = value
    const before = structuredClone(object)
    const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/edited.pro', object, options)
    assert.equal(result.status, 'conflict', field)
    assert.equal(result.object, undefined)
    assert.ok(
      result.evidence.conflicts.some(row => row.path === `Visual.classes.current.${field}`),
      field,
    )
    assert.deepEqual(object, before)
  }
})

test('missing-art context is required and only a Stand Default weapon fallback is applicable', () => {
  for (const missingArtMask of [undefined, 0, 1, 2, 4, 1 << 17]) {
    const value = converted(),
      before = structuredClone(value)
    const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/mask.pro', value, {
      sourceNames,
      missingArtMask,
    })
    assert.equal(result.status, 'not-applicable')
    assert.equal(result.object, undefined)
    assert.deepEqual(value, before)
  }
  const result = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/mask.pro', converted(), {
    sourceNames,
    missingArtMask: 8 | 4 | 2,
  })
  assert.equal(result.status, 'corrected', 'unrelated known bits may coexist with the verified Stand bit')
})

test('other families, species, animations, requested weapons and Pc records stay outside this repair', () => {
  for (const rawId of [
    0x2c002000, 0xffffffff, 0xcd002000, 0xcd802000, 0xce802000, 0xce002040, 0xce002080, 0xce0025c0, 0xce002001,
    0xce00200f,
  ]) {
    const value = converted(),
      before = structuredClone(value)
    const result = recovery.repairMonsterArtwork(ownedPrototype(rawId), 'owned/other.pro', value, options)
    assert.equal(result.status, 'not-applicable', rawId.toString(16))
    assert.equal(result.object, undefined)
    assert.deepEqual(value, before)
  }
  const pc = converted()
  pc.Base.type = 'Pc'
  assert.equal(
    recovery.repairMonsterArtwork(ownedPrototype(0xce002000, 28330, 15), 'owned/pc.pro', pc, options).status,
    'not-applicable',
  )
})

test('original source code identity and invalid missing-art data cannot silently repair a descriptor', () => {
  const names = [...sourceNames]
  names[28] = 'OtherOwnedAir'
  const conflict = recovery.repairMonsterArtwork(ownedPrototype(), 'owned/source.pro', converted(), {
    sourceNames: names,
    missingArtMask: 8,
  })
  assert.equal(conflict.status, 'conflict')
  assert.ok(conflict.evidence.conflicts.some(row => row.path.endsWith('.resource')))
  for (const missingArtMask of [-1, 0x80000, NaN]) {
    assert.throws(
      () =>
        recovery.repairMonsterArtwork(ownedPrototype(), 'owned/invalid.pro', converted(), {
          sourceNames,
          missingArtMask,
        }),
      /mask/i,
    )
  }
  assert.throws(
    () =>
      recovery.repairMonsterArtwork(ownedPrototype(), 'owned/invalid.pro', converted(), {
        sourceNames: [],
        missingArtMask: 8,
      }),
    /32 species/,
  )
  assert.throws(
    () => recovery.repairMonsterArtwork(ownedPrototype().subarray(0, 79), 'owned/short.pro', converted(), options),
    /Truncated/,
  )
  const badVersion = ownedPrototype()
  badVersion.writeUInt32LE(118, 0)
  assert.throws(() => recovery.repairMonsterArtwork(badVersion, 'owned/version.pro', converted(), options), /version/)
})
