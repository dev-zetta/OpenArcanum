const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const monster = require('../../dist/src/art/MonsterArtId.cjs') as typeof import('../../dist/src/art/MonsterArtId.cjs')

type Fields = Partial<Omit<import('../src/art/MonsterArtId.cjs').MonsterArtFields, 'type'>>
// Owned filename codes deliberately differ from the private retail MES table.
const sourceNames = Object.freeze(Array.from({ length: 32 }, (_, species) => `Owned${species}`))
function ownedId(values: Fields = {}): number {
  const fields = {
    species: 0,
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
    ((12 << 28) |
      (fields.species << 23) |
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
function decode(values: Fields = {}, missingArtMask?: number) {
  return monster.decodeMonsterArtId(ownedId(values), {
    sourceNames,
    ...(missingArtMask === undefined ? {} : { missingArtMask }),
  })
}
function ownedMes(names: readonly string[] = sourceNames): string {
  return names.map((name, index) => `{${index}}{${name}}`).join('\r\n')
}
function expectError(
  run: () => unknown,
  code: import('../src/art/MonsterArtId.cjs').MonsterArtIdErrorCode,
  message?: RegExp,
) {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof monster.MonsterArtIdError)
    assert.equal(error.code, code)
    if (message) assert.match(error.message, message)
    return true
  })
}

test('Monster selectors occupy independent bits, including species bit four and armor bit two', () => {
  const raw = ownedId({
    species: 31,
    armor: 7,
    shield: 1,
    weapon: 13,
    animation: 25,
    palette: 3,
    rotation: 7,
    frame: 31,
  })
  const result = monster.decodeMonsterArtId(raw, { sourceNames })
  assert.equal(result.rawId, raw)
  assert.deepEqual(result.fields, {
    type: 12,
    species: 31,
    armor: 7,
    shield: 1,
    weapon: 13,
    animation: 25,
    palette: 3,
    rotation: 7,
    frame: 31,
  })
  assert.deepEqual(result.resolvedFields, { species: 31, armor: 7, shield: 1, weapon: 13, animation: 25 })
  assert.deepEqual(result.visual, {
    type: 'Monster',
    artIdentityVersion: 1,
    name: 'Werewolf',
    armor: 'Barbarian',
    shield: 'Shield',
    weapon: 'Staff',
    animation: 'Special',
    stage: 'NorthWest',
    frame: 31,
    variant: 3,
  })
  assert.equal(result.sourceEntry, 'art/monster/Owned31/Owned31bnsnz.ART')
  assert.equal(result.resourcePath, 'Monster/Werewolf/Barbarian/Shield/Staff/Special')
  assert.equal(result.normalization.missingArtIndex, 31)
  assert.equal('race' in result.visual, false)
  assert.equal('gender' in result.visual, false)
})

test('all 32 ordinals use the legacy renderer names and caller-supplied source codes', () => {
  const names = [
    'Wolf',
    'Spider',
    'Orc',
    'EarthElemental',
    'LesserDemon',
    'LesserSkeleton',
    'LesserZombie',
    'LesserMummy',
    'GreaterDemon',
    'Bunny',
    'MechanicalSpider',
    'Automaton',
    'LizardMan',
    'PhantomKnight',
    'WereRat',
    'SnakeMan',
    'Ape',
    'Bear',
    'Chicken',
    'Cougar',
    'Sheep',
    'Tiger',
    'Pig',
    'Cow',
    'WillOWisp',
    'MutantPig',
    'FireElemental',
    'WaterElemental',
    'AirElemental',
    'DeathKnight',
    'SpiderQueen',
    'Werewolf',
  ]
  for (const [species, name] of names.entries()) {
    const result = decode({ species })
    assert.equal(result.visual.name, name)
    assert.equal(result.fields.species, species)
    assert.equal(result.normalization.missingArtIndex, species)
    assert.equal(result.sourceEntry, `art/monster/Owned${species}/Owned${species}uwxaa.ART`)
    assert.equal(result.resourcePath, `Monster/${name}/Underwear/None/Unarmed/Stand`)
  }
})

test('armor bits do not change species and Monster plate never applies Critter body remapping', () => {
  const armorNames = ['Underwear', 'Villager', 'Leather', 'ChainMail', 'PlateMail', 'Robe', 'PlateClassic', 'Barbarian']
  for (let species = 0; species < 32; species++) {
    for (const [armor, armorName] of armorNames.entries()) {
      const result = decode({ species, armor })
      assert.equal(result.fields.species, species)
      assert.equal(result.resolvedFields.species, species)
      assert.equal(result.resolvedFields.armor, armor)
      assert.equal(result.visual.armor, armorName)
      assert.deepEqual(result.normalization.changes, [])
    }
  }
  assert.equal(decode({ species: 4, armor: 4 }).resourcePath, 'Monster/LesserDemon/PlateMail/None/Unarmed/Stand')
  assert.equal(decode({ species: 2, armor: 6 }).resourcePath, 'Monster/Orc/PlateClassic/None/Unarmed/Stand')
})

test('source table parser accepts comments, CRLF, unordered IDs and preserves code case', () => {
  const text =
    '\ufeff// Owned table\r\n' +
    [...sourceNames.entries()]
      .reverse()
      .map(([species, code]) => ` \t{ ${species} } // ordinal\r\n { ${code} } // code\r\n`)
      .join('') +
    '// end'
  for (const input of [text, Buffer.from(text)]) {
    const parsed = monster.parseMonsterArtNames(input)
    assert.deepEqual(parsed, sourceNames)
    assert.equal(Object.isFrozen(parsed), true)
    const result = monster.decodeMonsterArtId(ownedId({ species: 17 }), { sourceNames: parsed })
    assert.equal(result.sourceEntry, 'art/monster/Owned17/Owned17uwxaa.ART')
    assert.equal(result.visual.name, 'Bear')
  }
})

test('source table parser rejects duplicate, missing or nondecimal ordinals and extra records', () => {
  const records = sourceNames.map((name, species) => `{${species}}{${name}}`)
  const duplicate = [...records]
  duplicate[31] = '{0}{DuplicateOwned}'
  expectError(
    () => monster.parseMonsterArtNames(duplicate.join('\n')),
    'MONSTER_ART_NAMES_INVALID',
    /Duplicate species ordinal/,
  )
  expectError(
    () => monster.parseMonsterArtNames(records.slice(1).join('\n')),
    'MONSTER_ART_NAMES_INVALID',
    /every species/,
  )
  expectError(
    () => monster.parseMonsterArtNames(records.join('\n') + '\n{32}{ExtraOwned}'),
    'MONSTER_ART_NAMES_INVALID',
    /more than 32/,
  )
  for (const id of ['32', '-1', '1.5', '0x01', '1e0', '']) {
    expectError(
      () => monster.parseMonsterArtNames(ownedMes().replace('{0}', `{${id}}`)),
      'MONSTER_ART_NAMES_INVALID',
      /decimal 0\.\.31/,
    )
  }
})

test('source table parser rejects unconsumed text, path tokens, malformed UTF-8 and bounded-input violations', () => {
  for (const code of ['../Owned', 'part/Owned', 'part\\Owned', '.', '..', 'with space', 'a\0b', 'Owned}junk{']) {
    expectError(
      () => monster.parseMonsterArtNames(ownedMes().replace('{Owned0}', `{${code}}`)),
      'MONSTER_ART_NAMES_INVALID',
    )
  }
  for (const input of [
    ownedMes() + '\nretail junk',
    'junk\n' + ownedMes(),
    '/* unsupported comment */\n' + ownedMes(),
    ownedMes().slice(0, -1),
  ]) {
    expectError(() => monster.parseMonsterArtNames(input), 'MONSTER_ART_NAMES_INVALID')
  }
  expectError(() => monster.parseMonsterArtNames(Buffer.from([0xff, 0xfe])), 'MONSTER_ART_NAMES_INVALID', /UTF-8/)
  expectError(() => monster.parseMonsterArtNames(Buffer.alloc(64 * 1024 + 1)), 'MONSTER_ART_NAMES_INVALID', /bounded/)
  expectError(() => monster.parseMonsterArtNames(' '.repeat(64 * 1024 + 1)), 'MONSTER_ART_NAMES_INVALID', /bounded/)
  expectError(() => monster.parseMonsterArtNames(null as never), 'MONSTER_ART_NAMES_INVALID', /bounded/)
  expectError(
    () => monster.parseMonsterArtNames(ownedMes().replace('{Owned0}', `{${'a'.repeat(33)}}`)),
    'MONSTER_ART_NAMES_INVALID',
    /oversized/i,
  )
})

test('direct decoder source names receive the same bounds and path checks as parsed tables', () => {
  for (const names of [undefined, [], sourceNames.slice(1), [...sourceNames, 'Extra'], new Array(32)]) {
    expectError(
      () => monster.decodeMonsterArtId(ownedId(), { sourceNames: names as never }),
      'MONSTER_ART_NAMES_INVALID',
    )
  }
  for (const invalid of ['../Bad', 'Bad/Path', 'Bad\\Path', '', 'a'.repeat(33), 'b\n']) {
    const names = [...sourceNames]
    names[31] = invalid
    expectError(() => monster.decodeMonsterArtId(ownedId(), { sourceNames: names }), 'MONSTER_ART_NAMES_INVALID')
  }
})

test('species may intentionally alias source codes while keeping distinct renderer names and missing-art masks', () => {
  const names = [...sourceNames]
  names[2] = 'OwnedAlias'
  names[3] = 'ownedalias'
  const parsed = monster.parseMonsterArtNames(ownedMes(names))
  const first = monster.decodeMonsterArtId(ownedId({ species: 2 }), { sourceNames: parsed })
  const second = monster.decodeMonsterArtId(ownedId({ species: 3 }), { sourceNames: parsed })
  assert.equal(first.sourceEntry.toLowerCase(), second.sourceEntry.toLowerCase())
  assert.equal(first.visual.name, 'Orc')
  assert.equal(second.visual.name, 'EarthElemental')
  assert.notEqual(first.resourcePath, second.resourcePath)
  assert.equal(first.normalization.missingArtIndex, 2)
  assert.equal(second.normalization.missingArtIndex, 3)
  const masks = Buffer.alloc(172)
  masks.writeUInt32LE(2, 44 + 2 * 4)
  const firstRun = monster.decodeMonsterArtId(ownedId({ species: 2, animation: 6 }), {
    sourceNames: parsed,
    missingArtMask: monster.parseMonsterMissingArtMask(masks, 2),
  })
  const secondRun = monster.decodeMonsterArtId(ownedId({ species: 3, animation: 6 }), {
    sourceNames: parsed,
    missingArtMask: monster.parseMonsterMissingArtMask(masks, 3),
  })
  assert.equal(firstRun.visual.animation, 'Walk')
  assert.equal(secondRun.visual.animation, 'Run')
  assert.equal(firstRun.visual.name, 'Orc')
  assert.equal(secondRun.visual.name, 'EarthElemental')
})

test('animation branches preserve requested identity but normalize action, walk, conceal and stunned files', () => {
  const walk = decode({ animation: 1, weapon: 3, shield: 1 })
  assert.equal(walk.fields.shield, 1)
  assert.equal(walk.resolvedFields.shield, 0)
  assert.equal(walk.resolvedFields.weapon, 3)
  assert.equal(walk.sourceEntry, 'art/monster/Owned0/Owned0uwxdb.ART')
  for (const animation of [6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 18, 19]) {
    const action = decode({ animation, weapon: 3, shield: 1 })
    assert.equal(action.resolvedFields.weapon, 0)
    assert.equal(action.resolvedFields.shield, 0)
  }
  for (const animation of [3, 5]) {
    const conceal = decode({ animation, weapon: 1, shield: 1 })
    assert.equal(conceal.resolvedFields.weapon, 0)
    assert.equal(conceal.resolvedFields.shield, 1)
  }
  const stunned = decode({ animation: 23, weapon: 13, shield: 1 })
  assert.equal(stunned.visual.weapon, 'Default')
  assert.equal(stunned.visual.shield, 'None')
  assert.equal(stunned.sourceEntry, 'art/monster/Owned0/Owned0uwxbx.ART')
})

test('Explode clears armor in normalized identity and uses NoArmor only in the filename projection', () => {
  const result = decode({ species: 26, animation: 24, armor: 7, weapon: 13, shield: 1 })
  assert.equal(result.fields.armor, 7)
  assert.equal(result.fields.weapon, 13)
  assert.equal(result.fields.shield, 1)
  assert.deepEqual(result.resolvedFields, { species: 26, armor: 0, shield: 0, weapon: 0, animation: 24 })
  assert.equal(result.visual.armor, 'NoArmor')
  assert.equal(result.sourceEntry, 'art/monster/Owned26/Owned26xxxay.ART')
  assert.equal(result.resourcePath, 'Monster/FireElemental/NoArmor/None/Unarmed/Explode')
})

test('shielded Longsword uses Sword in filenames without rewriting the resolved weapon', () => {
  const result = decode({ weapon: 7, shield: 1 })
  assert.equal(result.fields.weapon, 7)
  assert.equal(result.resolvedFields.weapon, 7)
  assert.equal(result.visual.weapon, 'Sword')
  assert.equal(result.sourceEntry, 'art/monster/Owned0/Owned0uwsda.ART')
  const walk = decode({ weapon: 7, shield: 1, animation: 1 })
  assert.equal(walk.visual.weapon, 'Longsword')
  assert.equal(walk.sourceEntry, 'art/monster/Owned0/Owned0uwxhb.ART')
})

test('palette, frame and all eight rotations retain presentation without changing source identity', () => {
  const baseline = decode({ species: 16 })
  for (let rotation = 0; rotation < 8; rotation++) {
    const result = decode({ species: 16, rotation, frame: 31, palette: 3 })
    assert.equal(result.sourceEntry, baseline.sourceEntry)
    assert.equal(result.resourcePath, baseline.resourcePath)
    assert.equal(result.visual.stage, monster.MONSTER_ART_DIRECTIONS[rotation])
    assert.equal(result.visual.frame, 31)
    assert.equal(result.visual.variant, 3)
  }
})

test('missing-art cases apply in order, match AttackLow weapons and precede action overrides', () => {
  const run = decode({ animation: 6, weapon: 3, shield: 1 }, 3)
  assert.deepEqual(run.resolvedFields, { species: 0, armor: 0, shield: 0, weapon: 0, animation: 1 })
  const attack = decode({ animation: 21, weapon: 2 }, 1 << 5)
  assert.equal(attack.resolvedFields.animation, 20)
  assert.equal(attack.resolvedFields.weapon, 2)
  assert.equal(decode({ animation: 21, weapon: 3 }, 1 << 5).resolvedFields.animation, 21)
  const chained = decode({ animation: 23 }, 4 | 8)
  assert.equal(chained.resolvedFields.animation, 0)
  assert.equal(chained.resolvedFields.weapon, 1)
  const stealth = decode({ animation: 3, weapon: 1, shield: 1 }, (1 << 18) | 1)
  assert.equal(stealth.resolvedFields.animation, 1)
  assert.equal(stealth.resolvedFields.weapon, 0)
  assert.equal(stealth.resolvedFields.shield, 0)
  const replacedExplosion = decode({ animation: 24, armor: 7, weapon: 3, shield: 1 }, 1 << 17)
  assert.equal(replacedExplosion.resolvedFields.animation, 7)
  assert.equal(replacedExplosion.visual.armor, 'Barbarian')
  assert.equal(replacedExplosion.resolvedFields.weapon, 0)
  assert.equal(replacedExplosion.resolvedFields.shield, 0)
})

test('omitted missing-art data is explicit and zero-mask context changes only provenance', () => {
  const candidate = decode({ species: 31 }),
    checked = decode({ species: 31 }, 0)
  assert.equal(candidate.normalization.missingArt, 'not-applied')
  assert.equal(checked.normalization.missingArt, 'provided-mask')
  assert.equal(candidate.normalization.missingArtIndex, 31)
  assert.equal(checked.normalization.missingArtIndex, 31)
  assert.equal(candidate.sourceEntry, checked.sourceEntry)
  assert.deepEqual(candidate.visual, checked.visual)
})

test('missing-art parser indexes Monster masks after all ten Critter masks and leaves unique tail uninterpreted', () => {
  const bytes = Buffer.alloc(180)
  bytes.writeInt32LE(9123, 0)
  bytes.writeUInt32LE(17, 4)
  bytes.writeUInt32LE(29, 40)
  for (let species = 0; species < 32; species++) bytes.writeUInt32LE(species + 100, 44 + species * 4)
  bytes.writeUInt32LE(0xffffffff, 172)
  bytes.writeUInt32LE(0xffffffff, 176)
  for (let species = 0; species < 32; species++)
    assert.equal(monster.parseMonsterMissingArtMask(bytes, species), species + 100)
  const wrapped = Buffer.concat([Buffer.alloc(7), bytes, Buffer.alloc(3)])
  assert.equal(monster.parseMonsterMissingArtMask(wrapped.subarray(7, -3), 31), 131)
})

test('missing-art parser bounds, fingerprint and every known mask are checked before lookup', () => {
  for (const input of [Buffer.alloc(171), Buffer.alloc(173), Buffer.alloc(1024 * 1024 + 4), null]) {
    expectError(() => monster.parseMonsterMissingArtMask(input as never, 0), 'MONSTER_MISSING_ART_INVALID', /bounded/)
  }
  const valid = Buffer.alloc(172)
  for (const species of [-1, 32, 1.25, Infinity, NaN]) {
    expectError(() => monster.parseMonsterMissingArtMask(valid, species), 'MONSTER_MISSING_ART_INVALID', /species/)
  }
  const negative = Buffer.from(valid)
  negative.writeInt32LE(-1, 0)
  expectError(() => monster.parseMonsterMissingArtMask(negative, 0), 'MONSTER_MISSING_ART_INVALID', /Negative/)
  for (const index of [0, 9, 10, 41]) {
    const unknown = Buffer.from(valid)
    unknown.writeUInt32LE(0x80000, 4 + index * 4)
    expectError(() => monster.parseMonsterMissingArtMask(unknown, 1), 'MONSTER_MISSING_ART_UNSUPPORTED', /Unknown/)
  }
})

test('invalid IDs, decoder options, reserved selectors and unknown masks report bounded failures with identity context', () => {
  for (const raw of [-1, 2 ** 32, 1.25, Infinity, NaN, '3221225472', null]) {
    expectError(
      () => monster.decodeMonsterArtId(raw as number, { sourceNames }),
      'MONSTER_ART_ID_INVALID',
      /unsigned 32-bit/,
    )
  }
  for (const type of [0, 1, 2, 11, 13, 15])
    expectError(() => monster.decodeMonsterArtId(type * 2 ** 28, { sourceNames }), 'MONSTER_ART_ID_UNSUPPORTED', /type/)
  for (const weapon of [9, 11, 12, 14, 15])
    expectError(() => decode({ weapon }), 'MONSTER_ART_ID_UNSUPPORTED', /weapon/)
  for (const animation of [2, 4, 15, 16, 22, 26, 31])
    expectError(() => decode({ animation }), 'MONSTER_ART_ID_UNSUPPORTED', /animation/)
  for (const options of [undefined, null, []])
    expectError(() => monster.decodeMonsterArtId(ownedId(), options as never), 'MONSTER_ART_ID_INVALID', /options/)
  for (const missingArtMask of [-1, 1.25, NaN, 2 ** 32])
    expectError(() => decode({}, missingArtMask), 'MONSTER_ART_ID_INVALID')
  expectError(() => decode({}, 0x80000), 'MONSTER_ART_ID_UNSUPPORTED', /Unknown/)
  const rawId = ownedId({ species: 17, weapon: 15 })
  assert.throws(
    () => monster.decodeMonsterArtId(rawId, { sourceNames }),
    (error: unknown) => {
      assert.ok(error instanceof monster.MonsterArtIdError)
      assert.deepEqual(error.context, { rawId, selector: 'weapon', value: 15 })
      assert.match(error.message, /0xc880000f/)
      return true
    },
  )
})
