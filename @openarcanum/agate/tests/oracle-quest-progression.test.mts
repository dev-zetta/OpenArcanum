// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyOracleAlignmentShift,
  buildChoiceReactiveEpilogueSlides,
  buildReactiveTarantianPages,
  lookupOracleQuestXpForLevel,
  mapOracleQuestNumericState,
  resolveOracleQuestDisplay,
  resolveOracleQuestTransition,
  rollOracleOverlandEncounter,
} from '../../../app/lib/gui-bridge/actions/oracle-quest-progression.ts'

test('Arcanum.exe FUN_004c4d20 / FUN_004c4e60 7-state quest lifecycle & ExperienceQuest.json XP awards', () => {
  assert.equal(mapOracleQuestNumericState(0), 'unknown')
  assert.equal(mapOracleQuestNumericState(1), 'mentioned')
  assert.equal(mapOracleQuestNumericState(2), 'accepted')
  assert.equal(mapOracleQuestNumericState(3), 'achieved')
  assert.equal(mapOracleQuestNumericState(4), 'completed')
  assert.equal(mapOracleQuestNumericState(5), 'botched')
  assert.equal(mapOracleQuestNumericState(6), 'botched')
  assert.equal(mapOracleQuestNumericState(0x106), 'botched')

  // Accepting quest 1013 raises cold giver reaction (32 -> 41) and awards 0 XP
  const accepted = resolveOracleQuestTransition({
    questId: 1013,
    prevState: 0,
    nextState: 2,
    giverReaction: 32,
  })
  assert.equal(accepted.applied, true)
  assert.equal(accepted.status, 'accepted')
  assert.equal(accepted.xpAwarded, 0)
  assert.equal(accepted.updatedGiverReaction, 41)

  // Completing quest 1013 (level 11 -> 3300 XP from ExperienceQuest.json, not flat 1000!)
  const completed = resolveOracleQuestTransition({
    questId: 1013,
    prevState: 2,
    nextState: 4,
    giverReaction: 55,
  })
  assert.equal(completed.applied, true)
  assert.equal(completed.status, 'completed')
  assert.equal(completed.xpAwarded, lookupOracleQuestXpForLevel(11))
  assert.equal(completed.xpAwarded, 3300)
  assert.equal(completed.alignmentDelta, 5)
  assert.equal(completed.updatedGiverReaction, 65)
  assert.equal(completed.storyStateFloor, 5)
  assert.ok(completed.newspaperHeadline?.title.includes('BATES ESTATE'))

  // Re-completing or downgrading a completed quest is rejected (terminal guard)
  const duplicate = resolveOracleQuestTransition({
    questId: 1013,
    prevState: 4,
    nextState: 4,
  })
  assert.equal(duplicate.applied, false)
  assert.equal(duplicate.rejectedReason, 'already-terminal')
  assert.equal(duplicate.xpAwarded, 0)
})

test('Botched quests (state 5 or 6) never award completion XP and block subsequent completion without redemption', () => {
  const botched = resolveOracleQuestTransition({
    questId: 1036,
    prevState: 2,
    nextState: 6,
    giverReaction: 50,
  })
  assert.equal(botched.applied, true)
  assert.equal(botched.status, 'botched')
  assert.equal(botched.sharedQuestStatus, 'botched')
  assert.equal(botched.xpAwarded, 0)
  assert.equal(botched.alignmentDelta, 0)
  assert.ok(botched.newspaperHeadline?.title.includes('BANDITS TIGHTEN GRIP'))

  const blockedAfterBotch = resolveOracleQuestTransition({
    questId: 1036,
    prevState: 6,
    nextState: 4,
  })
  assert.equal(blockedAfterBotch.applied, false)
  assert.equal(blockedAfterBotch.rejectedReason, 'already-terminal')
  assert.equal(blockedAfterBotch.xpAwarded, 0)
})

test('Low-Intelligence (IN <= 4) dumb quest log resolution & human-readable quest titles', () => {
  const smart = resolveOracleQuestDisplay({
    questId: 'quest-1010',
    rawNumericState: 2,
    heroIntelligence: 9,
    normalProse: 'Discover the origins of the strange ring.',
    dumbProse: 'Me find boy with shiny ring.',
  })
  assert.equal(smart.title, 'Discover the Origins of the Strange Ring')
  assert.equal(smart.text, 'Discover the origins of the strange ring.')
  assert.equal(smart.isDumbLog, false)

  const dumb = resolveOracleQuestDisplay({
    questId: 'quest-1010',
    rawNumericState: 2,
    heroIntelligence: 3,
    normalProse: 'Discover the origins of the strange ring.',
    dumbProse: 'Me find boy with shiny ring.',
  })
  assert.equal(dumb.title, 'Find Boy From Pretty Ring')
  assert.equal(dumb.text, 'Me find boy with shiny ring.')
  assert.equal(dumb.isDumbLog, true)
})

test('Alignment shifts clamp [-100, +100] and trigger follower moral departures unless Persuasion Master', () => {
  const warnStep = applyOracleAlignmentShift({
    currentAlignment: -5,
    rawDelta: -150, // -15 on UI scale -> -20
    recruitedFollowers: ['Virgil', 'Magnus', 'Raven'],
  })
  assert.equal(warnStep.alignment, -20)
  assert.equal(warnStep.departedFollowers.length, 0)
  assert.ok(warnStep.warnings.some(w => w.includes('Magnus')))

  const departStep = applyOracleAlignmentShift({
    currentAlignment: -20,
    rawDelta: -250, // -25 -> -45 (both Magnus <= -35 and Raven <= -40 depart!)
    recruitedFollowers: ['Virgil', 'Magnus', 'Raven'],
  })
  assert.equal(departStep.alignment, -45)
  assert.deepEqual(departStep.departedFollowers, ['Magnus', 'Raven'])

  // Persuasion Master keeps even morally opposed followers in party!
  const masterKept = applyOracleAlignmentShift({
    currentAlignment: -20,
    rawDelta: -300,
    recruitedFollowers: ['Magnus', 'Raven'],
    persuasionMaster: true,
  })
  assert.equal(masterKept.alignment, -50)
  assert.equal(masterKept.departedFollowers.length, 0)
})

test('Overland random encounters respect Molochean Hand disguise, Prowling mitigation, and reactive Tarantian/Epilogue', () => {
  const hunted = rollOracleOverlandEncounter({
    totalDistanceWorld: 320,
    totalHours: 24,
    storyState: 4,
    prowlingRanks: 0,
    perception: 8,
    wearingMolocheanAmulet: false,
    rngValue: 0.12,
  })
  assert.equal(hunted.triggered, true)
  assert.equal(hunted.encounterKind, 'molochean')
  assert.ok((hunted.triggerFraction ?? 0) >= 0.32 && (hunted.triggerFraction ?? 0) <= 0.74)

  const disguisedAndStealthy = rollOracleOverlandEncounter({
    totalDistanceWorld: 320,
    totalHours: 24,
    storyState: 4,
    prowlingRanks: 5,
    perception: 15,
    wearingMolocheanAmulet: true,
    rngValue: 0.25,
  })
  assert.equal(disguisedAndStealthy.encounterKind, 'orcs')
  assert.equal(disguisedAndStealthy.triggered, false)
  assert.equal(disguisedAndStealthy.evadedByStealth, true)

  const quests = new Map<number, number>([
    [1036, 4],
    [1037, 4],
    [1000, 4],
    [1026, 4],
    [1058, 4],
    [1030, 4],
  ])
  const newspaper = buildReactiveTarantianPages(quests, 24, 'Evelyn')
  assert.ok(newspaper.length >= 4)
  assert.ok(newspaper.some(p => p.includes('KING LOGHAIRE RETURNS')))
  assert.ok(newspaper.some(p => p.includes('BOWEN GANG FOILED')))

  const slides = buildChoiceReactiveEpilogueSlides({
    endingKind: 'vendigroth-device',
    heroName: 'Evelyn',
    pcAlignment: 62,
    questStates: quests,
    recruitedFollowers: new Set(['Virgil', 'Raven', 'Magnus', 'Arronax']),
  })
  assert.equal(slides.length, 4)
  assert.ok(slides[1]!.text.includes('Shrouded Hills prospered'))
  assert.ok(slides[2]!.text.includes('King Loghaire Thunder Stone returned'))
  assert.ok(slides[3]!.text.includes('paragon of compassion'))
})
