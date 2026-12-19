const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const critter = require('../../dist/src/art/CritterArtId.cjs') as typeof import('../../dist/src/art/CritterArtId.cjs')

type Fields = Partial<Omit<import('../src/art/CritterArtId.cjs').CritterArtFields, 'type'>>
function ownedId(values: Fields = {}): number {
  const fields = {
    body: 0,
    gender: 1,
    armor: 0,
    shield: 0,
    weapon: 0,
    animation: 0,
    palette: 0,
    rotation: 0,
    frame: 0,
    ...values,
  }
  return (
    ((2 << 28) |
      (fields.gender << 27) |
      (fields.body << 24) |
      (fields.armor << 20) |
      (fields.shield << 19) |
      (fields.frame << 14) |
      (fields.rotation << 11) |
      (fields.animation << 6) |
      (fields.palette << 4) |
      fields.weapon) >>>
    0
  )
}
function expectError(
  run: () => unknown,
  code: import('../src/art/CritterArtId.cjs').CritterArtIdErrorCode,
  message?: RegExp,
) {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof critter.CritterArtIdError)
    assert.equal(error.code, code)
    if (message) assert.match(error.message, message)
    return true
  })
}

test('all original Critter selector bits remain independent, including the third body bit', () => {
  const raw = ownedId({
    body: 4,
    gender: 1,
    armor: 8,
    shield: 1,
    weapon: 13,
    animation: 25,
    palette: 3,
    rotation: 7,
    frame: 31,
  })
  const result = critter.decodeCritterArtId(raw)
  assert.equal(result.rawId, raw)
  assert.deepEqual(result.fields, {
    type: 2,
    body: 4,
    gender: 1,
    armor: 8,
    shield: 1,
    weapon: 13,
    animation: 25,
    palette: 3,
    rotation: 7,
    frame: 31,
  })
  assert.deepEqual(result.visual, {
    type: 'Critter',
    artIdentityVersion: 1,
    race: 'Elf',
    gender: 'Male',
    armor: 'CityDweller',
    shield: 'Shield',
    weapon: 'Staff',
    animation: 'Special',
    stage: 'NorthWest',
    frame: 31,
    variant: 3,
  })
  assert.equal(result.sourceEntry, 'art/critter/efm/efmcdsnz.ART')
  assert.equal(result.resourcePath, 'Critter/Elf/Male/CityDweller/Shield/Staff/Special')
  assert.equal('u1' in result.visual, false)
  assert.equal('resource' in result.visual, false)
  assert.equal(result.normalization.missingArt, 'not-applied')
})

test('ordinary owned bodies use the exact original filename and renderer vocabulary tables', () => {
  const bodies = [
    ['Human', 'hm'],
    ['Dwarf', 'df'],
    ['Gnome', 'gh'],
    ['HalfOgre', 'hg'],
    ['Elf', 'ef'],
  ]
  for (const [body, [race, code]] of bodies.entries()) {
    const result = critter.decodeCritterArtId(ownedId({ body }))
    assert.equal(result.visual.race, race)
    assert.equal(result.sourceEntry, `art/critter/${code}m/${code}muwxaa.ART`)
    assert.equal(result.resourcePath, `Critter/${race}/Male/Underwear/None/Unarmed/Stand`)
  }
  const unarmed = critter.decodeCritterArtId(ownedId({ weapon: 1 }))
  assert.equal(unarmed.visual.weapon, 'Default')
  assert.equal(unarmed.sourceEntry, 'art/critter/hmm/hmmuwxba.ART')
  const rifle = critter.decodeCritterArtId(ownedId({ weapon: 10 }))
  assert.equal(rifle.visual.weapon, 'TechGun')
  assert.equal(rifle.sourceEntry, 'art/critter/hmm/hmmuwxka.ART')
})

test('female Elf source identity normalizes to Human without changing requested body identity', () => {
  const result = critter.decodeCritterArtId(ownedId({ body: 4, gender: 0, rotation: 4 }))
  assert.equal(result.fields.body, 4)
  assert.equal(result.fields.gender, 0)
  assert.equal(result.resolvedFields.body, 0)
  assert.equal(result.resolvedFields.gender, 0)
  assert.equal(result.normalization.missingArtIndex, 0)
  assert.deepEqual(result.normalization.changes, ['elf-female-uses-human-body'])
  assert.equal(result.sourceEntry, 'art/critter/hmf/hmfuwxaa.ART')
  assert.equal(result.resourcePath, 'Critter/Human/Female/Underwear/None/Unarmed/Stand')
  assert.equal(result.visual.stage, 'South')
  // This normalization is specifically Elf, not a general female-body collapse.
  const dwarf = critter.decodeCritterArtId(ownedId({ body: 1, gender: 0 }))
  assert.equal(dwarf.fields.body, 1)
  assert.equal(dwarf.visual.race, 'Dwarf')
  assert.equal(dwarf.visual.gender, 'Female')
  assert.equal(dwarf.sourceEntry, 'art/critter/dff/dffuwxaa.ART')
})

test('plate and classic plate normalize bodies before using their Both filename gender', () => {
  for (const armor of [4, 6]) {
    const elf = critter.decodeCritterArtId(ownedId({ body: 4, armor }))
    assert.equal(elf.resolvedFields.body, 0)
    assert.equal(elf.resolvedFields.gender, 1)
    assert.equal(elf.visual.race, 'Human')
    assert.equal(elf.visual.gender, 'Both')
    assert.equal(elf.normalization.missingArtIndex, 1)
    const halfling = critter.decodeCritterArtId(ownedId({ body: 2, gender: 0, armor }))
    assert.equal(halfling.resolvedFields.body, 1)
    assert.equal(halfling.resolvedFields.gender, 1)
    assert.equal(halfling.visual.race, 'Dwarf')
    assert.equal(halfling.visual.gender, 'Both')
    assert.equal(halfling.normalization.missingArtIndex, 3)
    assert.equal(halfling.sourceEntry, `art/critter/dfx/dfx${armor === 4 ? 'pm' : 'pc'}xaa.ART`)
    assert.equal(
      halfling.resourcePath,
      `Critter/Dwarf/Both/${armor === 4 ? 'PlateMail' : 'PlateClassic'}/None/Unarmed/Stand`,
    )
  }
})

test('animation-specific weapon and shield rules preserve original branch ordering', () => {
  const walk = critter.decodeCritterArtId(ownedId({ animation: 1, weapon: 3, shield: 1 }))
  assert.equal(walk.resolvedFields.weapon, 3)
  assert.equal(walk.resolvedFields.shield, 0)
  const run = critter.decodeCritterArtId(ownedId({ animation: 6, weapon: 3, shield: 1 }))
  assert.equal(run.resolvedFields.weapon, 0)
  assert.equal(run.resolvedFields.shield, 0)
  for (const animation of [3, 5]) {
    const conceal = critter.decodeCritterArtId(ownedId({ animation, weapon: 1, shield: 1 }))
    assert.equal(conceal.resolvedFields.weapon, 0)
    assert.equal(conceal.resolvedFields.shield, 1)
  }
  const stunned = critter.decodeCritterArtId(ownedId({ animation: 23, weapon: 3, shield: 1 }))
  assert.equal(stunned.visual.weapon, 'Default')
  assert.equal(stunned.visual.shield, 'None')
  const explode = critter.decodeCritterArtId(ownedId({ body: 1, animation: 24, armor: 3, weapon: 3, shield: 1 }))
  assert.deepEqual(explode.resolvedFields, { body: 1, gender: 1, armor: 0, shield: 0, weapon: 0, animation: 24 })
  assert.equal(explode.normalization.missingArtIndex, 3, 'Lookup precedes Explode gender normalization')
  assert.equal(explode.sourceEntry, 'art/critter/dfx/dfxxxxay.ART')
  assert.equal(explode.resourcePath, 'Critter/Dwarf/Both/NoArmor/None/Unarmed/Explode')
})

test('Explode uses original executable male resolved gender while its filename uses Both', () => {
  // Original name_normalize_aid 0x41D660: bb01000000 (mov ebx,1),
  // passed as constructor gender at 0x41D6BF. The supplemental C differs.
  for (const gender of [0, 1]) {
    const result = critter.decodeCritterArtId(ownedId({ body: 1, gender, animation: 24 }))
    assert.equal(result.fields.gender, gender, 'Requested identity is retained')
    assert.equal(result.normalization.missingArtIndex, 2 + gender)
    assert.equal(result.resolvedFields.gender, 1)
    assert.equal(result.visual.gender, 'Both')
    assert.equal(result.visual.armor, 'NoArmor')
    assert.equal(result.sourceEntry, 'art/critter/dfx/dfxxxxay.ART')
  }
})

test('two-handed sword with a shield uses Sword only in the filename projection', () => {
  const result = critter.decodeCritterArtId(ownedId({ weapon: 7, shield: 1 }))
  assert.equal(result.fields.weapon, 7)
  assert.equal(result.resolvedFields.weapon, 7)
  assert.equal(result.visual.weapon, 'Sword')
  assert.equal(result.visual.shield, 'Shield')
  assert.equal(result.sourceEntry, 'art/critter/hmm/hmmuwsda.ART')
  const walk = critter.decodeCritterArtId(ownedId({ weapon: 7, shield: 1, animation: 1 }))
  assert.equal(walk.visual.weapon, 'Longsword')
  assert.equal(walk.visual.shield, 'None')
  assert.equal(walk.sourceEntry, 'art/critter/hmm/hmmuwxhb.ART')
})

test('rotation, frame and palette select presentation without changing source file identity', () => {
  const baseline = critter.decodeCritterArtId(ownedId({ body: 4 }))
  for (let rotation = 0; rotation < 8; rotation++) {
    const result = critter.decodeCritterArtId(ownedId({ body: 4, rotation, frame: 31, palette: 3 }))
    assert.equal(result.sourceEntry, baseline.sourceEntry)
    assert.equal(result.resourcePath, baseline.resourcePath)
    assert.equal(result.visual.stage, critter.CRITTER_ART_DIRECTIONS[rotation])
    assert.equal(result.visual.frame, 31)
    assert.equal(result.visual.variant, 3)
  }
})

test('provided missing-art masks apply ordered animation/weapon fallback before normalizing actions', () => {
  const run = critter.decodeCritterArtId(ownedId({ animation: 6, weapon: 3, shield: 1 }), { missingArtMask: 3 })
  assert.equal(run.resolvedFields.animation, 1)
  assert.equal(run.resolvedFields.weapon, 0)
  assert.equal(run.resolvedFields.shield, 0)
  assert.equal(run.visual.animation, 'Walk')
  assert.equal(run.normalization.missingArt, 'provided-mask')
  assert.ok(run.normalization.changes.includes('missing-art-animation-fallback'))
  const attack = critter.decodeCritterArtId(ownedId({ animation: 21, weapon: 2 }), { missingArtMask: 1 << 5 })
  assert.equal(attack.resolvedFields.animation, 20)
  const otherWeapon = critter.decodeCritterArtId(ownedId({ animation: 21, weapon: 3 }), { missingArtMask: 1 << 5 })
  assert.equal(otherWeapon.resolvedFields.animation, 21, 'AttackLow fallback requires the matching weapon')
  const stand = critter.decodeCritterArtId(ownedId(), { missingArtMask: 8 })
  assert.equal(stand.resolvedFields.weapon, 1)
  assert.equal(stand.visual.weapon, 'Default')
  const chained = critter.decodeCritterArtId(ownedId({ animation: 23 }), { missingArtMask: 4 | 8 })
  assert.equal(chained.resolvedFields.animation, 0)
  assert.equal(chained.resolvedFields.weapon, 1)
  const stealth = critter.decodeCritterArtId(ownedId({ animation: 3, weapon: 1 }), { missingArtMask: (1 << 18) | 1 })
  assert.equal(stealth.visual.animation, 'Walk')
  assert.equal(stealth.resolvedFields.weapon, 0)
})

test('omitted missing-art context is explicit and differs from a supplied zero mask only in provenance', () => {
  const id = ownedId({ body: 4 }),
    candidate = critter.decodeCritterArtId(id),
    checked = critter.decodeCritterArtId(id, { missingArtMask: 0 })
  assert.equal(candidate.normalization.missingArt, 'not-applied')
  assert.equal(checked.normalization.missingArt, 'provided-mask')
  assert.equal(candidate.sourceEntry, checked.sourceEntry)
  assert.deepEqual(candidate.visual, checked.visual)
  assert.equal(candidate.normalization.missingArtIndex, 9)
})

test('missing-art prefix uses body-gender indexing and does not confuse source file count with mask count', () => {
  const bytes = Buffer.alloc(52)
  bytes.writeInt32LE(9123, 0)
  for (let index = 0; index < 10; index++) bytes.writeUInt32LE(1 << index, 4 + index * 4)
  bytes.writeUInt32LE(0xffffffff, 44)
  bytes.writeUInt32LE(0xffffffff, 48) // Uninterpreted other-family tail.
  assert.equal(critter.parseCritterMissingArtMask(bytes, 0, 0), 1)
  assert.equal(critter.parseCritterMissingArtMask(bytes, 4, 1), 512)
  const wrapped = Buffer.concat([Buffer.alloc(7), bytes, Buffer.alloc(3)])
  assert.equal(critter.parseCritterMissingArtMask(wrapped.subarray(7, -3), 2, 1), 32)
  const decoded = critter.decodeCritterArtId(ownedId({ body: 4, gender: 0, armor: 4 }))
  const index = decoded.normalization.missingArtIndex
  assert.equal(index, 1)
  assert.equal(critter.parseCritterMissingArtMask(bytes, Math.floor(index / 2), index % 2), 2)
})

test('invalid numbers, non-Critter IDs and reserved selectors fail explicitly instead of wrapping/clamping', () => {
  for (const raw of [-1, 2 ** 32, 1.25, Infinity, NaN, '738205696', null]) {
    expectError(() => critter.decodeCritterArtId(raw as number), 'CRITTER_ART_ID_INVALID', /unsigned 32-bit/)
  }
  for (const type of [0, 1, 3, 12, 13, 15])
    expectError(() => critter.decodeCritterArtId(type * 2 ** 28), 'CRITTER_ART_ID_UNSUPPORTED', /type/)
  for (const body of [5, 6, 7])
    expectError(() => critter.decodeCritterArtId(ownedId({ body })), 'CRITTER_ART_ID_UNSUPPORTED', /body/)
  for (const armor of [9, 10, 15])
    expectError(() => critter.decodeCritterArtId(ownedId({ armor })), 'CRITTER_ART_ID_UNSUPPORTED', /armor/)
  for (const weapon of [9, 11, 12, 14, 15])
    expectError(() => critter.decodeCritterArtId(ownedId({ weapon })), 'CRITTER_ART_ID_UNSUPPORTED', /weapon/)
  for (const animation of [2, 4, 15, 16, 22, 26, 31])
    expectError(() => critter.decodeCritterArtId(ownedId({ animation })), 'CRITTER_ART_ID_UNSUPPORTED', /animation/)
  for (const missingArtMask of [-1, 1.25, NaN, 2 ** 32])
    expectError(() => critter.decodeCritterArtId(ownedId(), { missingArtMask }), 'CRITTER_ART_ID_INVALID')
  expectError(
    () => critter.decodeCritterArtId(ownedId(), { missingArtMask: 0x80000 }),
    'CRITTER_ART_ID_UNSUPPORTED',
    /Unknown/,
  )
  expectError(() => critter.decodeCritterArtId(ownedId(), null as never), 'CRITTER_ART_ID_INVALID', /options/)
})

test('malformed, oversized and unknown missing-art prefixes are rejected before lookup', () => {
  for (const input of [Buffer.alloc(43), Buffer.alloc(45), Buffer.alloc(1024 * 1024 + 4)]) {
    expectError(() => critter.parseCritterMissingArtMask(input, 0, 0), 'CRITTER_MISSING_ART_INVALID', /bounded/)
  }
  const valid = Buffer.alloc(44)
  for (const [body, gender] of [
    [-1, 0],
    [5, 0],
    [0, -1],
    [0, 2],
    [0.5, 0],
  ]) {
    expectError(() => critter.parseCritterMissingArtMask(valid, body, gender), 'CRITTER_MISSING_ART_INVALID', /lookup/)
  }
  const negative = Buffer.from(valid)
  negative.writeInt32LE(-1)
  expectError(() => critter.parseCritterMissingArtMask(negative, 0, 0), 'CRITTER_MISSING_ART_INVALID', /Negative/)
  const unknown = Buffer.from(valid)
  unknown.writeUInt32LE(0x80000, 4 + 9 * 4)
  expectError(() => critter.parseCritterMissingArtMask(unknown, 0, 0), 'CRITTER_MISSING_ART_UNSUPPORTED', /Unknown/)
})
