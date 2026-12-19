// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src/shared/magic')

let aptMod: typeof import('../dist-types/shared/magic/AptitudeAndInterference')
let magicMod: typeof import('../dist-types/shared/magic/MagickCollegesMatrix')
let techMod: typeof import('../dist-types/shared/magic/TechDisciplinesAndCrafting')

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export * as aptMod from './AptitudeAndInterference.ts';
        export * as magicMod from './MagickCollegesMatrix.ts';
        export * as techMod from './TechDisciplinesAndCrafting.ts';
      `,
      resolveDir: source,
      sourcefile: 'magick-tech-b4-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'magick-tech-b4-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'magick-tech-b4-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  aptMod = compiled.exports.aptMod
  magicMod = compiled.exports.magicMod
  techMod = compiled.exports.techMod
})

test('AptitudeAndInterference diverges neutral, magickal and technological builds consistently', () => {
  const neutral = aptMod.evaluateAptitudeInterference(
    aptMod.computeAptitude({
      learnedSpellsCount: 0,
      learnedTechDegreesCount: 0,
      techSkillPoints: 0,
      racialAptitudeDelta: 0,
      backgroundAptitudeDelta: 0,
    }),
  )
  const mage = aptMod.evaluateAptitudeInterference(
    aptMod.computeAptitude({
      learnedSpellsCount: 15,
      learnedTechDegreesCount: 0,
      techSkillPoints: 0,
      racialAptitudeDelta: 15,
      backgroundAptitudeDelta: 10,
    }),
  )
  const tech = aptMod.evaluateAptitudeInterference(
    aptMod.computeAptitude({
      learnedSpellsCount: 0,
      learnedTechDegreesCount: 10,
      techSkillPoints: 6,
      racialAptitudeDelta: -15,
      backgroundAptitudeDelta: -10,
    }),
  )

  assert.equal(neutral.alignment, 'neutral')
  assert.equal(mage.alignment, 'magick')
  assert.equal(mage.magickItemPowerPercent, 100)
  assert.ok(mage.techMalfunctionPercent >= 70)
  assert.ok(mage.techHealingMultiplier < 0.1)

  assert.equal(tech.alignment, 'technology')
  assert.equal(tech.magickItemPowerPercent, 0)
  assert.ok(tech.spellCriticalFailurePercent >= 70)
  assert.equal(aptMod.spellResistanceFromTargetAptitude(tech.aptitude), 95)
})

test('MagickCollegesMatrix covers all 16 colleges (80 spells), casting, maintained slots, scrolls, identification and co-op guards', () => {
  assert.equal(magicMod.MAGICK_COLLEGES.length, 16)
  assert.equal(magicMod.ALL_COLLEGE_SPELLS.length, 80)

  const engine = new magicMod.default()
  // Sequential learning & Willpower prerequisite enforced.
  assert.throws(() => engine.learnSpell('0', 1, 12), { code: 'PREREQUISITE_SPELL_REQUIRED' })
  assert.throws(() => engine.learnSpell('0', 0, 5), { code: 'INSUFFICIENT_WILLPOWER' })
  engine.learnSpell('0', 0, 12) // Disarm (Conveyance 1)
  engine.learnSpell('0', 35, 18) // Charm (Mental 1)

  // Multiplayer rule guard: Charm cannot target another human player.
  assert.throws(
    () =>
      engine.castSpell({
        casterActorId: '0',
        spellId: 35,
        casterWillpower: 18,
        casterIntelligence: 12,
        casterFatigue: 50,
        casterAptitude: 50,
        targetId: 'pc-2',
        targetIsHumanPlayer: true,
        roll0to99: 99,
      }),
    { code: 'PLAYER_TARGET_FORBIDDEN' },
  )

  // Charm succeeds on NPC and occupies 1 maintained slot; drops on exhaustion/unconsciousness.
  const cast = engine.castSpell({
    casterActorId: '0',
    spellId: 35,
    casterWillpower: 18,
    casterIntelligence: 8,
    casterFatigue: 50,
    casterAptitude: 50,
    targetId: 'npc-1',
    targetIsHumanPlayer: false,
    roll0to99: 99,
  })
  assert.equal(cast.succeeded, true)
  assert.ok(cast.maintainedInstanceId)
  assert.equal(engine.maintainedSpells('0').length, 1)

  const exhausted = engine.tickMaintainedUpkeep('0', 1)
  assert.equal(exhausted.droppedDueToExhaustion, true)
  assert.equal(engine.maintainedSpells('0').length, 0)

  // Scroll casts unknown spell without fatigue cost; failed tech-caster cast still consumes scroll.
  const scrollFail = engine.castSpell({
    casterActorId: 'pc-2',
    spellId: 30,
    casterWillpower: 8,
    casterIntelligence: 8,
    casterFatigue: 20,
    casterAptitude: -90,
    targetId: 'npc-1',
    targetIsHumanPlayer: false,
    viaScroll: true,
    roll0to99: 5,
  })
  assert.equal(scrollFail.succeeded, false)
  assert.equal(scrollFail.reason, 'TECH_INTERFERENCE_FIZZLE')
  assert.equal(scrollFail.scrollConsumed, true)

  // Identification stays isolated per actor; item mana drains & recharges.
  assert.equal(engine.isItemIdentified('0', 'sword-arcane'), false)
  engine.identifyItem('0', 'sword-arcane')
  assert.equal(engine.isItemIdentified('0', 'sword-arcane'), true)
  assert.equal(engine.isItemIdentified('pc-2', 'sword-arcane'), false)

  engine.registerItemMana('staff-1', 20, 40)
  assert.equal(engine.consumeItemMana('staff-1', 15), 5)
  assert.throws(() => engine.consumeItemMana('staff-1', 10), { code: 'INSUFFICIENT_ITEM_MANA' })
  assert.equal(engine.rechargeItemMana('staff-1', 10), 15)
})

test('TechDisciplinesAndCrafting covers all 8 disciplines (56 learned + found schematics) with atomic crafting', () => {
  assert.equal(techMod.TECH_DISCIPLINES.length, 8)
  assert.equal(techMod.LEARNED_SCHEMATICS.length, 56)

  let state = techMod.createEmptyTechState()
  state = techMod.learnTechDegree(state, 'smithy', 19)
  state = techMod.learnTechDegree(state, 'smithy', 19)
  state = techMod.learnTechDegree(state, 'smithy', 19) // degree 3 -> 42 expertise
  state = techMod.learnTechDegree(state, 'explosives', 19)
  state = techMod.learnTechDegree(state, 'explosives', 19) // degree 2 -> 28 expertise
  state = techMod.learnFoundSchematic(state, 'found:pyrotechnic-axe')

  const crafted = techMod.craftSchematicAtomically({
    techState: state,
    schematicId: 'found:pyrotechnic-axe',
    inventoryItemIds: ['crafted:feather-weight-axe', 'component:fuel', 'extra-item'],
  })
  assert.equal(crafted.outputItemId, 'crafted:pyrotechnic-axe')
  assert.deepEqual(crafted.remainingInventory, ['extra-item', 'crafted:pyrotechnic-axe'])

  // Missing ingredient rejects atomically without output.
  assert.throws(
    () =>
      techMod.craftSchematicAtomically({
        techState: state,
        schematicId: 'found:pyrotechnic-axe',
        inventoryItemIds: ['crafted:feather-weight-axe'],
      }),
    { code: 'MISSING_INGREDIENT' },
  )
})
