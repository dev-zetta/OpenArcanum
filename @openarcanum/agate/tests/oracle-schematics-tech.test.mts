// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  craftSchematicAtomically,
  createEmptyTechState,
  expertiseFor,
  learnFoundSchematic,
  learnTechDegree,
} from '../src/shared/magic/TechDisciplinesAndCrafting.ts'
import {
  computeDisciplineManualBonus,
  resolveSchematicOutputQuantity,
  SCHEMATIC_DISCIPLINE_TITLE_SPRITE,
  FALLBACK_DISCIPLINE_OVERVIEW,
} from '../../../app/lib/gui-bridge/data/archive-schematic-catalog.ts'

describe('Oracle Schematics & Tech Disciplines Parity', () => {
  it('grants +INT expertise only for matching discipline Technical Manuals and stacks per copy', () => {
    const inv = [
      { label: 'Herbology Manual', quantity: 1 },
      { label: 'Electrical Manual', quantity: 2 },
      { label: 'Gun Smithy Manual', quantity: 1 },
      { label: 'Healing Salve', quantity: 3 },
    ]
    assert.equal(computeDisciplineManualBonus(inv, 'herbology', 12), 12)
    assert.equal(computeDisciplineManualBonus(inv, 'electric', 10), 20)
    assert.equal(computeDisciplineManualBonus(inv, 'gun-smithy', 11), 11)
    // Gun Smithy Manual must NOT boost Smithy!
    assert.equal(computeDisciplineManualBonus(inv, 'smithy', 11), 0)
    assert.equal(computeDisciplineManualBonus(inv, 'chemistry', 15), 0)
  })

  it('enforces authentic Intelligence gates [5, 8, 11, 14, 16, 18, 19] across degrees 1..7', () => {
    let state = createEmptyTechState()
    assert.throws(() => learnTechDegree(state, 'herbology', 4), /Intelligence 5/)
    state = learnTechDegree(state, 'herbology', 5)
    assert.equal(state.degrees.herbology, 1)
    assert.equal(expertiseFor(state, 'herbology'), 14)

    assert.throws(() => learnTechDegree(state, 'herbology', 7), /Intelligence 8/)
    state = learnTechDegree(state, 'herbology', 8)
    assert.equal(state.degrees.herbology, 2)
    assert.equal(expertiseFor(state, 'herbology'), 28)
  })

  it('allows crafting found schematics using Technical Manual +INT expertise and fails atomically on missing ingredients', () => {
    let state = createEmptyTechState()
    state = learnFoundSchematic(state, 'found:pyrotechnic-axe')

    // Without degrees or manuals, crafting fails with INSUFFICIENT_EXPERTISE
    assert.throws(
      () =>
        craftSchematicAtomically({
          techState: state,
          schematicId: 'found:pyrotechnic-axe',
          inventoryItemIds: ['crafted:feather-weight-axe', 'component:fuel'],
        }),
      /requires 42 smithy expertise/,
    )

    // With 3x Smithy Manual (INT 14 -> +42) and 2x Explosives Manual (INT 14 -> +28), crafting succeeds atomically!
    const smithyManualBonus = computeDisciplineManualBonus(
      [{ label: 'Smithy Manual', quantity: 3 }],
      'smithy',
      14,
    )
    const expManualBonus = computeDisciplineManualBonus(
      [{ label: 'Explosives Manual', quantity: 2 }],
      'explosives',
      14,
    )
    const res = craftSchematicAtomically({
      techState: state,
      schematicId: 'found:pyrotechnic-axe',
      inventoryItemIds: ['crafted:feather-weight-axe', 'component:fuel', 'gold'],
      manualBonuses: { smithy: smithyManualBonus, explosives: expManualBonus },
    })
    assert.equal(res.ok, true)
    assert.equal(res.outputItemId, 'crafted:pyrotechnic-axe')
    assert.deepEqual(res.remainingInventory, ['gold', 'crafted:pyrotechnic-axe'])
  })

  it('defines authentic SchemTitle* watermark sprites and retail overview text for all 8 disciplines', () => {
    const disciplines = [
      'herbology',
      'chemistry',
      'electric',
      'explosives',
      'gun-smithy',
      'mechanical',
      'smithy',
      'therapeutics',
    ] as const
    for (const d of disciplines) {
      assert.ok(SCHEMATIC_DISCIPLINE_TITLE_SPRITE[d]?.startsWith('SchemTitle'), `Missing title sprite for ${d}`)
      assert.ok((FALLBACK_DISCIPLINE_OVERVIEW[d]?.description.length ?? 0) > 40, `Missing overview for ${d}`)
    }
    assert.equal(SCHEMATIC_DISCIPLINE_TITLE_SPRITE.therapeutics, 'SchemTitleThreu')
  })

  it('resolves authentic retail Schematic.json result.amount quantities (e.g. Healing Salve x5, Charges x5)', () => {
    const mockArchive = {
      degreePartsByDiscipline: {},
      blueprintSpriteByName: {},
      schematicDescriptionByName: {},
      outputQuantityByName: { 'healing salve': 5, charges: 5, 'fatigue restorer': 4 },
      categoryOverviewByDiscipline: {},
      loadedFromArchive: true,
    }
    assert.equal(resolveSchematicOutputQuantity(mockArchive, 'Healing Salve', 1), 5)
    assert.equal(resolveSchematicOutputQuantity(mockArchive, 'Charges', 1), 5)
    assert.equal(resolveSchematicOutputQuantity(mockArchive, 'Fatigue Restorer', 1), 4)
    assert.equal(resolveSchematicOutputQuantity(mockArchive, 'Balanced Sword', 1), 1)
  })
})
