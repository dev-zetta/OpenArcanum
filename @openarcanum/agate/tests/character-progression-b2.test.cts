// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src/shared/character')

let bgMod: typeof import('../dist-types/shared/character/CharacterBackgrounds')
let trainMod: typeof import('../dist-types/shared/character/SkillTrainingAndSchemes')
let FateLedger: typeof import('../dist-types/shared/character/FateAndRecords').default

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export * as bgMod from './CharacterBackgrounds.ts';
        export * as trainMod from './SkillTrainingAndSchemes.ts';
        export { default as FateLedger } from './FateAndRecords.ts';
      `,
      resolveDir: source,
      sourcefile: 'character-progression-b2-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'character-progression-b2-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'character-progression-b2-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  bgMod = compiled.exports.bgMod
  trainMod = compiled.exports.trainMod
  FateLedger = compiled.exports.FateLedger
})

test('CharacterBackgrounds, presets, and starting shop enforce eligibility, budgets, and carry limits', () => {
  const debutante = bgMod.getBackgroundById('debutante')
  assert.equal(bgMod.isBackgroundEligible(debutante, 0, 0), true) // Human female
  assert.equal(bgMod.isBackgroundEligible(debutante, 0, 1), false) // Human male ineligible
  assert.equal(bgMod.isBackgroundEligible(debutante, 6, 0), false) // Half-Orc ineligible

  const merchant = bgMod.getBackgroundById('wealthy-merchant')
  assert.equal(bgMod.startingGoldForBackground(merchant), 800)

  const purchase = bgMod.resolveStartingShopPurchase(800, 4000, [
    { itemId: 'start:rusty-revolver', quantity: 1 },
    { itemId: 'start:bullets-20', quantity: 2 },
    { itemId: 'start:healing-salve', quantity: 3 },
  ])
  assert.equal(purchase.remainingGold, 800 - 165 - 50 - 90)
  assert.equal(purchase.totalWeightStone, 45 + 40 + 30)

  // Overspending, non-stackable > 1, and overweight rejected atomically.
  assert.throws(() => bgMod.resolveStartingShopPurchase(100, 4000, [{ itemId: 'start:rusty-revolver', quantity: 1 }]), {
    code: 'INSUFFICIENT_GOLD',
  })
  assert.throws(() => bgMod.resolveStartingShopPurchase(800, 4000, [{ itemId: 'start:rusty-dagger', quantity: 2 }]), {
    code: 'NON_STACKABLE_ITEM',
  })
  assert.throws(() => bgMod.resolveStartingShopPurchase(800, 100, [{ itemId: 'start:leather-armor', quantity: 1 }]), {
    code: 'OVERWEIGHT',
  })

  assert.ok(bgMod.CHARACTER_PRESETS.length >= 4)
})

test('SkillTraining enforces Apprentice->Expert->Master progression and AutoLevelScheme respects caps/stats', () => {
  let training = trainMod.createEmptyTrainingState()

  // Cannot skip directly to Expert.
  assert.throws(
    () =>
      trainMod.applySkillTraining({
        state: training,
        skillId: 'melee',
        targetTier: 2,
        investedSkillPoints: 3,
        availableGold: 1000,
        masteryQuestCompleted: false,
      }),
    { code: 'TRAINING_ORDER_VIOLATION' },
  )

  // Apprentice requires >=1 point and 100 Gold.
  const app = trainMod.applySkillTraining({
    state: training,
    skillId: 'melee',
    targetTier: 1,
    investedSkillPoints: 1,
    availableGold: 200,
    masteryQuestCompleted: false,
  })
  assert.equal(app.goldSpent, 100)
  assert.match(app.perk, /speed/i)
  training = app.state

  // Expert requires >=3 points and 500 Gold.
  assert.throws(
    () =>
      trainMod.applySkillTraining({
        state: training,
        skillId: 'melee',
        targetTier: 2,
        investedSkillPoints: 2,
        availableGold: 600,
        masteryQuestCompleted: false,
      }),
    { code: 'INSUFFICIENT_SKILL_RANK' },
  )
  const exp = trainMod.applySkillTraining({
    state: training,
    skillId: 'melee',
    targetTier: 2,
    investedSkillPoints: 3,
    availableGold: 600,
    masteryQuestCompleted: false,
  })
  assert.equal(exp.goldSpent, 500)
  training = exp.state

  // Master requires 5 points and mastery quest.
  assert.throws(
    () =>
      trainMod.applySkillTraining({
        state: training,
        skillId: 'melee',
        targetTier: 3,
        investedSkillPoints: 5,
        availableGold: 0,
        masteryQuestCompleted: false,
      }),
    { code: 'MASTERY_QUEST_REQUIRED' },
  )
  const master = trainMod.applySkillTraining({
    state: training,
    skillId: 'melee',
    targetTier: 3,
    investedSkillPoints: 5,
    availableGold: 0,
    masteryQuestCompleted: true,
  })
  assert.equal(master.state.tiers.melee, 3)

  // Auto-level scheme spends points across attributes & skills respecting governing stat thresholds.
  const scheme = trainMod.getAutoLevelScheme('melee-dodge')
  const baseSkills = Object.fromEntries(
    [
      'bow',
      'dodge',
      'melee',
      'throwing',
      'backstab',
      'pick-pocket',
      'prowling',
      'spot-trap',
      'gambling',
      'haggle',
      'heal',
      'persuasion',
      'repair',
      'firearms',
      'pick-locks',
      'disarm-traps',
    ].map(k => [k, 0]),
  ) as Record<import('../dist-types/shared/character/CharacterSkills').CharacterSkillId, number>
  const plan = trainMod.applyAutoLevelScheme({
    scheme,
    startIndex: 0,
    unspentPoints: 4,
    attributes: {
      strength: 8,
      constitution: 8,
      dexterity: 8,
      beauty: 8,
      intelligence: 8,
      willpower: 8,
      perception: 8,
      charisma: 8,
    },
    skillPoints: baseSkills,
  })
  assert.equal(plan.applied.length, 4)
  assert.equal(plan.unspentRemaining, 0)
  assert.equal(plan.skillPoints.melee, 1)
  assert.equal(plan.skillPoints.dodge, 1)
  assert.equal(plan.attributes.dexterity, 9)
  assert.equal(plan.attributes.strength, 9)
})

test('FateAndRecords isolates per-actor Fate Points, blessings, reputations, kills and healed injury history', () => {
  const ledger = new FateLedger()
  assert.equal(ledger.awardFatePoint('0', 'shrouded-hills:saved-bank'), true)
  assert.equal(ledger.awardFatePoint('0', 'shrouded-hills:saved-bank'), false) // idempotent
  assert.equal(ledger.awardFatePoint('pc-2', 'shrouded-hills:saved-bank'), true) // distinct player actor

  ledger.queueFateAction('0', 'critical-hit')
  assert.equal(ledger.snapshotActor('0').fateAvailable, 0)
  assert.equal(ledger.cancelQueuedFateAction('0'), 'critical-hit')
  assert.equal(ledger.snapshotActor('0').fateAvailable, 1)
  ledger.queueFateAction('0', 'lockpick')
  assert.equal(ledger.consumeQueuedFateAction('0', 'lockpick'), true)
  assert.equal(ledger.snapshotActor('0').queuedFateAction, null)

  ledger.grantBlessingOrCurse('0', {
    id: 'blessing:terel',
    name: "Ter'el's Blessing",
    kind: 'blessing',
    bypassesResistance: true,
    attributeDeltas: { perception: 1 },
    skillDeltas: { bow: 1 },
  })
  ledger.inflictInjury('0', 'inj-1', 'scar', { beauty: -2 })
  assert.deepEqual(ledger.effectiveAttributeModifiers('0'), { perception: 1, beauty: -2 })

  // Healing removes the active penalty while preserving permanent injury history.
  assert.equal(ledger.healInjury('0', 'inj-1'), true)
  assert.deepEqual(ledger.effectiveAttributeModifiers('0'), { perception: 1 })
  assert.equal(ledger.snapshotActor('0').injuries.length, 1)
  assert.equal(ledger.snapshotActor('0').injuries[0]!.active, false)

  ledger.addReputation('0', {
    id: 'rep:hero-of-shrouded-hills',
    title: 'Hero of Shrouded Hills',
    reactionDelta: 15,
    alignmentDelta: 10,
  })
  ledger.recordKill('0', 'proto:wolf')
  ledger.recordKill('0', 'proto:wolf')

  const snap = ledger.snapshotAll()
  const restored = new FateLedger()
  restored.restoreAll(snap)
  assert.deepEqual(restored.snapshotAll(), snap)
})
