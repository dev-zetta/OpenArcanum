// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { originalObjectFieldDefinition: lookup, ORIGINAL_OBJECT_SCHEMAS: schemas } =
  require('../../dist/src/maps/OriginalObject.cjs') as typeof import('../src/maps/OriginalObject.cjs')

test('numeric field lookup preserves every serialized field and rejects every schema gap for all 18 types', () => {
  assert.equal(schemas.length, 18)
  for (const schema of schemas) {
    const expected = new Map(
      schema.sections.flatMap(section => section.fields.map(field => [field.id, field] as const)),
    )
    assert.equal(
      expected.size,
      schema.sections.reduce((count, section) => count + section.fields.length, 0),
    )
    for (let id = 0; id <= 0x151; id++) {
      assert.equal(lookup(schema.typeId, id) === (expected.get(id) ?? null), true, `${schema.name} field ${id}`)
    }
  }
})

test('independent original combat field identities retain their storage and type inheritance', () => {
  // Numeric identities from Obj.h; widths from the shared record codec.
  const expected = [
    [16, 1, 'CURRENT_AID', 'i'],
    [16, 2, 'LOCATION', 'q'],
    [16, 0x13, 'FLAGS', 'i'],
    [16, 0xda, 'CRITTER_FLAGS', 'i'],
    [16, 0xdc, 'CRITTER_STAT_BASE_IDX', 'a4'],
    [16, 0x11a, 'NPC_AI_DATA', 'i'],
    [16, 0x119, 'NPC_LEADER', 'h'],
    [15, 0xfd, 'PC_FLAGS', 'i'],
    [15, 0x103, 'PC_QUEST_IDX', 'a16'],
    [5, 0x58, 'ITEM_PARENT', 'h'],
    [5, 0x74, 'WEAPON_DAMAGE_LOWER_IDX', 'a4'],
    [7, 0x9a, 'ARMOR_RESISTANCE_ADJ_IDX', 'a4'],
  ] as const
  for (const [type, id, name, storage] of expected) {
    const result = lookup(type, id)
    assert.equal(result?.name, name)
    assert.equal(result?.storage, storage)
  }
  assert.equal(lookup(15, 0x11a), null) // A PC is not an NPC.
  assert.equal(lookup(16, 0xfd), null)
  assert.equal(lookup(7, 0x74), null) // Armor is not a Weapon.
  assert.equal(lookup(5, 0x9a), null)
  for (let type = 0; type < 18; type++) assert.equal(lookup(type, 0x14f), null) // Computed TYPE.
})

test('numeric lookup returns immutable schema facts without exposing its private index', () => {
  const before = lookup(16, 0x11a)!
  assert.equal(Object.isFrozen(before), true)
  assert.equal(Reflect.set(before, 'name', 'PC_FLAGS'), false)
  assert.equal(lookup(16, 0x11a)?.name, 'NPC_AI_DATA')
  assert.equal(lookup(16, 0x11a) === before, true)
  assert.equal(lookup(16, 1) === lookup(5, 1), true) // Same inherited definition.
})

test('invalid numeric identities never coerce into a valid type or field', () => {
  for (const invalid of [-1, 0.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER, '16', null, undefined, {}, []]) {
    assert.equal(lookup(invalid as number, 1), null)
  }
  for (const invalid of [-1, 0, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER, '1', null, undefined, {}, []]) {
    assert.equal(lookup(16, invalid as number), null)
  }
  assert.equal(lookup(18, 1), null)
})
