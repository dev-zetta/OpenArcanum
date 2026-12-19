const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const recovery =
  require('../../dist/src/art/CritterArtworkRecovery.cjs') as typeof import('../src/art/CritterArtworkRecovery.cjs')
function ownedPrototype(rawArtId = 0x2c002000, type = 16, prototypeId = 17132, tail = 7): Buffer {
  const bytes = Buffer.alloc(80 + tail, 0x5a)
  bytes.writeUInt32LE(119, 0)
  bytes.writeInt16LE(-1, 4)
  bytes.writeInt16LE(1, 28)
  bytes.writeInt32LE(prototypeId, 36)
  bytes.writeUInt32LE(type, 52)
  bytes.writeUInt32LE(rawArtId >>> 0, 76)
  return bytes
}
function converted(prototype = 17132, type = 'Npc') {
  return {
    Base: { prototype, type, flags: ['Off', 'NoBlock'], description: 456 },
    Critter: { race: 4, custom: { role: 'an unrelated gameplay race value' } },
    Npc: { aiData: 13, scripts: [1, 2] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          shield: 'None',
          weapon: 'Unarmed',
          animation: 'Stand',
          stage: 'South',
          u1: true,
          resource: 'critterefmefmuwxaa.Art',
          custom: { tintName: 'mod-owned' },
        },
        normal: { type: 'Scenery', name: 'unchanged alternative art' },
      },
      render: { flags: ['BlendAdd'], alpha: 128 },
    },
    modData: { nested: [false, 'persisted', { amount: 99 }] },
  }
}

test('prototype prefix preserves identity, raw art and explicit unconsumed scope for both Pc and Npc', () => {
  for (const [type, id, name] of [
    [15, 16091, 'Pc'],
    [16, 17132, 'Npc'],
  ] as const) {
    const bytes = ownedPrototype(0x2c002000, type, id),
      before = Buffer.from(bytes)
    const value = recovery.readPrototypeCurrentArtPrefix(bytes, 'owned/prototype.pro')
    assert.equal(value.prototypeId, id)
    assert.equal(value.type, name)
    assert.equal(value.rawArtId, 0x2c002000)
    assert.equal(value.scope, 'prototype-current-art-prefix')
    assert.equal(value.consumedBytes, 80)
    assert.equal(value.remainingBytes, 7)
    assert.equal(value.sourceSha256, require('node:crypto').createHash('sha256').update(bytes).digest('hex'))
    assert.deepEqual(bytes, before, 'padding and the unchecked tail remain untouched')
  }
})

test('prototype prefix handles Uint8Array offsets and accepts only the explicitly bounded prefix', () => {
  const bytes = ownedPrototype(0x2c002000, 16, 17132, 0),
    padded = Buffer.concat([Buffer.alloc(11), bytes, Buffer.alloc(13)])
  const view = new Uint8Array(padded.buffer, padded.byteOffset + 11, bytes.byteLength)
  const value = recovery.readPrototypeCurrentArtPrefix(view, 'owned/view.pro')
  assert.equal(value.rawArtId, 0x2c002000)
  assert.equal(value.remainingBytes, 0)
  assert.equal('exactEOF' in value, false, 'prefix evidence is not a full-record validation claim')
})

test('prototype prefix rejects truncation, unsupported versions/types, invalid IDs and oversized records', () => {
  for (const length of [0, 4, 55, 76, 79])
    assert.throws(
      () => recovery.readPrototypeCurrentArtPrefix(ownedPrototype().subarray(0, length), 'owned/short.pro'),
      /Truncated/,
    )
  for (const [offset, value, message] of [
    [0, 118, /version/],
    [52, 14, /only Pc and Npc/],
  ] as const) {
    const bytes = ownedPrototype()
    bytes.writeUInt32LE(value, offset)
    assert.throws(() => recovery.readPrototypeCurrentArtPrefix(bytes, 'owned/bad.pro'), message)
  }
  for (const [offset, value] of [
    [4, 0],
    [4, 1],
    [28, 2],
    [28, -1],
  ]) {
    const bytes = ownedPrototype()
    bytes.writeInt16LE(value, offset)
    assert.throws(() => recovery.readPrototypeCurrentArtPrefix(bytes, 'owned/id-kind.pro'), /ObjectID/)
  }
  for (const id of [0, -1, -2147483648])
    assert.throws(
      () => recovery.readPrototypeCurrentArtPrefix(ownedPrototype(0x2c002000, 16, id), 'owned/id.pro'),
      /identifier/,
    )
  assert.throws(
    () => recovery.readPrototypeCurrentArtPrefix(Buffer.alloc(recovery.PROTOTYPE_ART_MAX_BYTES + 1), 'owned/large.pro'),
    /limit/,
  )
})

test('male Elf correction changes only artwork race and produces an independent copy of every other field', () => {
  const source = converted(),
    before = structuredClone(source)
  const result = recovery.repairCritterArtwork(ownedPrototype(), 'owned/male.pro', source)
  assert.equal(result.status, 'corrected')
  assert.ok(result.object)
  const expected = structuredClone(source)
  expected.Visual.classes.current.race = 'Elf'
  assert.deepEqual(result.object, expected)
  assert.deepEqual(source, before)
  assert.deepEqual(result.evidence.changes, [{ path: 'Visual.classes.current.race', from: 'Human', to: 'Elf' }])
  assert.equal(result.evidence.resolvedSourceEntry, 'art/critter/efm/efmuwxaa.ART')
  assert.equal(result.evidence.resourcePath, 'Critter/Elf/Male/Underwear/None/Unarmed/Stand')
  assert.equal(result.evidence.rawArtId, 0x2c002000)
  assert.deepEqual(result.evidence.conflicts, [])
  const resultData = result.object.modData as typeof source.modData
  resultData.nested[2] = 'result-owned edit'
  assert.deepEqual(source.modData, before.modData, 'the returned copy cannot mutate the source custom data')
})

test('Pc repair uses the same verified prefix without claiming to parse the remainder', () => {
  const result = recovery.repairCritterArtwork(
    ownedPrototype(0x2c002000, 15, 16091, 123),
    'owned/pc.pro',
    converted(16091, 'Pc'),
  )
  assert.equal(result.status, 'corrected')
  assert.equal(result.evidence.type, 'Pc')
  assert.equal(result.evidence.remainingBytes, 123)
})

test('already corrected artwork is a no-op and preserves source resource spelling', () => {
  const value = converted()
  value.Visual.classes.current.resource = 'CRITTEREFMEFMUWXAA.aRt'
  const first = recovery.repairCritterArtwork(ownedPrototype(), 'owned/once.pro', value)
  assert.equal(first.status, 'corrected')
  const current = ((first.object!.Visual as Record<string, unknown>).classes as Record<string, Record<string, unknown>>)
    .current
  assert.equal(current.resource, 'CRITTEREFMEFMUWXAA.aRt')
  assert.equal(current.u1, true)
  const second = recovery.repairCritterArtwork(ownedPrototype(), 'owned/once.pro', first.object)
  assert.equal(second.status, 'unchanged')
  assert.equal(second.object, undefined)
  assert.deepEqual(second.evidence.changes, [])
})

test('explicit canonical or modder artwork markers are preserved even when the render race is Human', () => {
  for (const [race, marker] of [
    ['Human', 1],
    ['Elf', 1],
    ['Human', 'modder-owned'],
  ] as const) {
    const value = converted(),
      current: Record<string, unknown> = value.Visual.classes.current
    current.race = race
    current.artIdentityVersion = marker
    const before = structuredClone(value),
      result = recovery.repairCritterArtwork(ownedPrototype(), 'owned/explicit.pro', value)
    assert.equal(result.status, 'not-applicable')
    assert.match(result.evidence.reason, /Explicit normalized or modder/)
    assert.equal(result.object, undefined)
    assert.deepEqual(result.evidence.changes, [])
    assert.deepEqual(value, before)
  }
})

test('frame, rotation and palette identities survive correction instead of being reset from the ART filename', () => {
  const raw = (0x2c000000 | (7 << 14) | (6 << 11) | (3 << 4)) >>> 0
  const value = converted(),
    current: Record<string, unknown> = value.Visual.classes.current
  current.stage = 'West'
  current.frame = 7
  current.variant = 3
  current.palette = 3
  const result = recovery.repairCritterArtwork(ownedPrototype(raw), 'owned/pose.pro', value)
  assert.equal(result.status, 'corrected')
  const output = ((result.object!.Visual as Record<string, unknown>).classes as Record<string, Record<string, unknown>>)
    .current
  assert.equal(output.stage, 'West')
  assert.equal(output.frame, 7)
  assert.equal(output.variant, 3)
  assert.equal(output.palette, 3)
})

test('female Elf and plate normalization are not changed into male Elf artwork', () => {
  for (const raw of [0x24002000, 0x2c402000, 0x2c602000, 0x28002000, 0x00000000, 0xffffffff]) {
    const value = converted(),
      before = structuredClone(value)
    const result = recovery.repairCritterArtwork(ownedPrototype(raw), 'owned/other.pro', value)
    assert.equal(result.status, 'not-applicable', raw.toString(16))
    assert.equal(result.object, undefined)
    assert.deepEqual(value, before)
  }
})

test('identity disagreement, missing descriptors and edited known artwork fields become review conflicts', () => {
  for (const value of [
    null,
    {},
    { Base: {} },
    converted(17133),
    converted(17132, 'Pc'),
    { Base: { type: 'Npc', prototype: 17132 } },
  ]) {
    const result = recovery.repairCritterArtwork(ownedPrototype(), 'owned/conflict.pro', value)
    assert.equal(result.status, 'conflict')
    assert.equal(result.object, undefined)
  }
  for (const [field, value] of [
    ['type', 'Scenery'],
    ['race', 'Dwarf'],
    ['gender', 'Female'],
    ['armor', 'Barbarian'],
    ['shield', 'Shield'],
    ['weapon', 'Axe'],
    ['animation', 'Walk'],
    ['stage', 'North'],
    ['frame', 3],
    ['variant', 2],
    ['palette', 3],
    ['u1', false],
    ['resource', 'critterhmmhmmuwxaa.Art'],
  ] as const) {
    const object = converted(),
      current: Record<string, unknown> = object.Visual.classes.current
    current[field] = value
    const before = structuredClone(object),
      result = recovery.repairCritterArtwork(ownedPrototype(), 'owned/edited.pro', object)
    assert.equal(result.status, 'conflict', field)
    assert.equal(result.object, undefined)
    assert.ok(
      result.evidence.conflicts.some(row => row.path === `Visual.classes.current.${field}`),
      field,
    )
    assert.deepEqual(object, before)
  }
})
