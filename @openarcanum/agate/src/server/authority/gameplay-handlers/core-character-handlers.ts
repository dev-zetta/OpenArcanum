// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AUTHORITY_PROTOCOL_VERSION,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaFastTravelSnapshot,
  type GameplaySnapshot,
  type BetaNpcPresenceSnapshot,
  type BetaOverlandEncounterSnapshot,
  type BetaRemoteActorPresence,
  type CalledShotZoneKind,
  type CombatModeKind,
} from '../../../shared/AuthorityProtocol'
import {
  CHARACTER_BACKGROUNDS,
  CHARACTER_PRESETS,
  STARTING_SHOP_CATALOG,
  getBackgroundById,
  isBackgroundEligible,
  resolveStartingShopPurchase,
  startingGoldForBackground,
} from '../../../shared/character/CharacterBackgrounds'
import {
  AUTO_LEVEL_SCHEMES,
  applyAutoLevelScheme,
  applySkillTraining,
  createEmptyTrainingState,
  getAutoLevelScheme,
  type TrainingTierName,
} from '../../../shared/character/SkillTrainingAndSchemes'
import {
  type CharacterBasicTrainingTier,
  type CharacterSkillId,
  CHARACTER_SKILL_IDS,
} from '../../../shared/character/CharacterSkills'
import {
  advanceActorExperience,
  evaluateSkillRankPrerequisite,
} from '../../../shared/character/ExperienceLevelTable'
import { evaluateMultiplayerCombatModeSwitch } from '../../../shared/character/MultiplayerPvpRules'
import { computeRuntimeLocomotionMetrics } from '../../../shared/character/RuntimeLocomotionCalculator'
import { type AttributeId, ATTRIBUTE_IDS, type Attributes } from '../../../shared/character/NeutralStats'
import {
  CREATION_RACE_KEYS,
  creationGenderAllowed,
  creationMaximums,
  creationRaceAge,
  creationRaceIndex,
  deriveCreatedStats,
  originalCreationAppearance,
  originalStartingAttributes,
} from '../../../shared/character/CharacterCreation'
import CharacterRecordsLedger, { type FateActionKind } from '../../../shared/character/FateAndRecords'
import TurnBasedCombatScheduler, { type CombatMode } from '../../combat/TurnBasedCombatScheduler'
import {
  applyItemWear,
  evaluateRangedAttack,
  repairItemDurability,
  type RangedWeaponKind,
} from '../../combat/RangedAndDurabilityCombat'
import {
  applyMedicalHeal,
  calledShotHitPenalty,
  resolveCriticalSuccess,
  resurrectActor,
  type CalledShotZone,
} from '../../combat/CalledShotsCriticalsAndDeath'
import { distributeCombatXp } from '../../combat/PartyCombatAndAiCoordinator'
import { evaluateAptitudeInterference } from '../../../shared/magic/AptitudeAndInterference'
import MagickCastingEngine, { ALL_COLLEGE_SPELLS, getCollegeSpell } from '../../../shared/magic/MagickCollegesMatrix'
import {
  ALL_SCHEMATICS,
  TECH_DISCIPLINES,
  craftSchematicAtomically,
  createEmptyTechState,
  learnFoundSchematic,
  learnTechDegree,
  type ActorTechState,
  type TechDisciplineId,
} from '../../../shared/magic/TechDisciplinesAndCrafting'
import { payMerchantService, resolveGamblingWager, type MerchantState } from '../../trade/MerchantServicesAndGambling'
import TrapRegistry, {
  attemptLockpick,
  attemptPickpocketOrPlant,
  evaluateBackstab,
  evaluateProwlingDetection,
  type LockState,
} from '../../stealth/StealthThievingAndTraps'
import {
  ARCANUM_OVERLAND_LOCATIONS,
  OverlandWorldMapService,
  WorldClockAndRestService,
  ambientLightLevelAtHour,
  isShopOpenAtHour,
  type RestActionKind,
} from '../../world/WorldTimeAndOverlandTravel'
import CoopDialogueAndQuestCoordinator from '../../dialogue/CoopDialogueAndQuestCoordinator'
import GeneralNpcAiAndTravelCoordinator, {
  ARCANUM_FAST_TRAVEL_ROUTES,
  type GeneralNpcRecord,
} from '../../ai/GeneralNpcAiAndTravelCoordinator'
import {
  ActorSessionStateStore,
  type ActorSessionRecord,
  type ActorSessionStoreCheckpoint,
} from '../ActorSessionStateStore'
import { executeExtendedRpgCommand } from '../gameplay-handlers/extended-rpg-handlers'
import {
  exportExtendedCampaignCheckpoint,
  importExtendedCampaignCheckpoint,
  type BetaExtendedCampaignCheckpoint,
} from '../gameplay-handlers/extended-checkpoint'

import { getActiveExtendedRules } from '../../../shared/editor/ExtendedModdableRulesCatalog'
import type GameplayRuntime from '../GameplayRuntime'
import {
  type BetaCommandContext,
  type BetaCommandOutcome,
  type BetaCommandType,
  BETA_COMMAND_SET,
  BETA_COMMAND_TYPES,
  FRESH_UNSPENT_POINTS,
  HERO_NAME_PATTERN,
  HERO_PORTRAIT_PATTERN,
  clampInt,
  deterministicRoll,
  fromProtocolCombatMode,
  heroAppearanceForRecord,
  heroGenderBit,
  isBetaCommandType,
  raceNameToIndex,
  tierNumberToName,
  toCalledShotZone,
  toProtocolCombatMode,
  trainingTierToNumber,
} from '../GameplayRuntime'

const TECH_APTITUDE_SKILLS: ReadonlySet<string> = new Set(['repair', 'firearms', 'pick-locks', 'disarm-traps'])

function snapshotActorProgressionFloor(actor: ActorSessionRecord): void {
  actor.baselineAttributes = { ...actor.attributes }
  actor.baselineSkills = Object.fromEntries(
    Object.entries(actor.skills).map(([k, v]) => [k, v?.ranks ?? 0]),
  )
}

function syncActorDerivedPools(actor: ActorSessionRecord, rt: GameplayRuntime): void {
  const allocDerived =
    rt._heroDerivedStats(actor) ??
    deriveCreatedStats(
      Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, clampInt(actor.attributes[id] ?? 8, 1, 26)])) as Attributes,
      Math.max(1, actor.level),
    )
  const targetMaxHp = Math.max(
    1,
    allocDerived.maxHealth + 4 * (actor.purchasedHpPoints ?? 0) + (actor.bonusMaxHp ?? 0),
  )
  const targetMaxFt = Math.max(
    1,
    allocDerived.maxFatigue + 4 * (actor.purchasedFatiguePoints ?? 0) + (actor.bonusMaxFatigue ?? 0),
  )
  const allocHpDelta = targetMaxHp - actor.maxHitPoints
  const allocFtDelta = targetMaxFt - actor.maxFatigue
  actor.maxHitPoints = targetMaxHp
  actor.maxFatigue = targetMaxFt
  actor.hitPoints = Math.max(1, Math.min(actor.maxHitPoints, actor.hitPoints + allocHpDelta))
  actor.fatiguePoints = Math.max(0, Math.min(actor.maxFatigue, actor.fatiguePoints + allocFtDelta))
}

export function executeCoreCharacterCommand(
  type: BetaCommandType,
  raw: Record<string, unknown>,
  ctx: BetaCommandContext,
  actor: ActorSessionRecord,
  rt: GameplayRuntime,
): BetaCommandOutcome | null {
  switch (type) {
    case 'beta-state': {
      const snapshot = rt.snapshotFor(ctx.actorId, ctx.mapId)
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'beta-state',
          actor: snapshot.actor,
          snapshot,
          catalogs: {
            backgrounds: CHARACTER_BACKGROUNDS.map(b => ({ id: b.id, name: b.name, summary: b.description })),
            presets: CHARACTER_PRESETS.map(p => ({ id: p.id, name: p.name, backgroundId: p.backgroundId })),
            startingShop: STARTING_SHOP_CATALOG,
            autoLevelSchemes: AUTO_LEVEL_SCHEMES.map(s => ({ id: s.id, name: s.name })),
            spellsCount: ALL_COLLEGE_SPELLS.length,
            schematicsCount: ALL_SCHEMATICS.length,
          },
        },
      }
    }

    case 'select-hero': {
      if (actor.heroSelected) {
        return {
          ok: false,
          code: 'HERO_ALREADY_SELECTED',
          message: 'A hero has already been chosen for this character',
        }
      }
      if (
        rt._touched ||
        actor.level !== 1 ||
        actor.experiencePoints !== 0 ||
        actor.unspentPoints !== FRESH_UNSPENT_POINTS ||
        actor.backgroundId !== null ||
        actor.startingShopCompleted
      ) {
        return {
          ok: false,
          code: 'HERO_NOT_FRESH',
          message: 'A hero can only be chosen before the adventure progresses',
        }
      }
      const name = typeof raw.name === 'string' ? raw.name.trim() : ''
      const race = creationRaceIndex(raw.race)
      const gender = heroGenderBit(raw.gender)
      const portraitId = typeof raw.portraitId === 'string' ? raw.portraitId : ''
      const backgroundId = raw.backgroundId === undefined || raw.backgroundId === null ? 'none' : raw.backgroundId
      if (
        !HERO_NAME_PATTERN.test(name) ||
        race === null ||
        gender === null ||
        !HERO_PORTRAIT_PATTERN.test(portraitId) ||
        typeof backgroundId !== 'string' ||
        (raw.age !== undefined &&
          (typeof raw.age !== 'number' || !Number.isSafeInteger(raw.age) || raw.age < 1 || raw.age > 1000))
      ) {
        return {
          ok: false,
          code: 'INVALID_HERO',
          message: 'Choose a name, an original race, gender, portrait and age',
        }
      }
      if (!creationGenderAllowed(race, gender)) {
        return {
          ok: false,
          code: 'INVALID_HERO',
          message: 'That race has no female characters in the original game',
        }
      }
      const bg = backgroundId === 'none' ? null : getBackgroundById(backgroundId)
      if (bg && !isBackgroundEligible(bg, race, gender)) {
        return {
          ok: false,
          code: 'INELIGIBLE_BACKGROUND',
          message: `Background ${bg.name} is not eligible for this hero`,
        }
      }
      // The client's displayed numbers are never trusted: effective
      // attributes come from the original racial and gender rules.
      const worldAttributes = { ...actor.attributes }
      const starting = originalStartingAttributes(race, gender)
      for (const id of ATTRIBUTE_IDS) actor.attributes[id] = starting[id]
      actor.name = name
      actor.race = CREATION_RACE_KEYS[race]!
      actor.gender = gender === 1 ? 'male' : 'female'
      actor.portraitId = portraitId
      const raceDefaultAge = creationRaceAge(race)
      actor.age =
        typeof raw.age === 'number' && !(raw.age === 20 && raceDefaultAge !== 20) ? raw.age : raceDefaultAge
      actor.presetId =
        typeof raw.presetId === 'string' && HERO_PORTRAIT_PATTERN.test(raw.presetId) ? raw.presetId : null
      const applyFullCreation = raw.applyBackgroundGold === true
      if (applyFullCreation) {
        actor.aptitude = race === 1 ? -16 : race === 2 ? 15 : race === 3 ? 5 : 0
      }
      if (bg) rt._applyBackgroundEffects(actor, bg, { gold: applyFullCreation, fullCreation: applyFullCreation })
      else {
        actor.backgroundId = 'none'
        if (applyFullCreation) actor.gold = 400
      }
      // Retail Arcanum 1.0.7.4 racial starting skill bonuses (Manual pp. 18-26; +2/+1 out of 20 -> +1 rank in 5-rank scale where +2/20 = +0.5 -> +1 starting rank on key racial skills when full creation is active)
      if (applyFullCreation) {
        const addRacialRank = (sk: CharacterSkillId, deltaRanks: number) => {
          const cur = actor.skills[sk] ?? { ranks: 0, training: 'none' as const }
          actor.skills[sk] = { ranks: Math.min(5, cur.ranks + deltaRanks), training: cur.training }
        }
        // race indices: 0=Human, 1=Dwarf, 2=Elf, 3=Half-Elf, 4=Gnome, 5=Halfling, 6=Half-Orc, 7=Half-Ogre
        if (race === 1) {
          addRacialRank('firearms', 1)
          addRacialRank('repair', 1)
          addRacialRank('pick-locks', 1)
          addRacialRank('disarm-traps', 1)
        } else if (race === 4) {
          addRacialRank('haggle', 1)
        } else if (race === 5) {
          addRacialRank('prowling', 1)
          addRacialRank('dodge', 1)
        } else if (race === 6) {
          addRacialRank('melee', 1)
          addRacialRank('dodge', 1)
        }
      }
      actor.heroAttributeModifiers = Object.fromEntries(
        ATTRIBUTE_IDS.map(id => [id, (actor.attributes[id] ?? 8) - (worldAttributes[id] ?? 8)]),
      )
      actor.heroSelected = true
      snapshotActorProgressionFloor(actor)
      const derived = rt._heroDerivedStats(actor)
      if (derived) {
        actor.maxHitPoints = derived.maxHealth + 4 * (actor.purchasedHpPoints ?? 0) + (actor.bonusMaxHp ?? 0)
        actor.hitPoints = actor.maxHitPoints
        actor.maxFatigue = derived.maxFatigue + 4 * (actor.purchasedFatiguePoints ?? 0) + (actor.bonusMaxFatigue ?? 0)
        actor.fatiguePoints = actor.maxFatigue
      }
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'select-hero',
          actor: rt.actorStates.snapshotFor(ctx.actorId),
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'apply-background': {
      const backgroundId = typeof raw.backgroundId === 'string' ? raw.backgroundId : ''
      const presetId = typeof raw.presetId === 'string' ? raw.presetId : null
      const race = typeof raw.race === 'string' ? raw.race : actor.race
      const gender = typeof raw.gender === 'string' ? raw.gender : actor.gender
      const bg = getBackgroundById(backgroundId)
      const raceIndex = raceNameToIndex(race)
      const genderBit: 0 | 1 = gender.toLowerCase() === 'female' ? 0 : 1
      if (!isBackgroundEligible(bg, raceIndex, genderBit)) {
        return {
          ok: false,
          code: 'INELIGIBLE_BACKGROUND',
          message: `Background ${bg.name} is not eligible for ${race}/${gender}`,
        }
      }
      actor.race = race
      actor.gender = gender
      actor.presetId = presetId
      rt._applyBackgroundEffects(actor, bg, { gold: true })
      snapshotActorProgressionFloor(actor)
      syncActorDerivedPools(actor, rt)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'apply-background',
          backgroundId: bg.id,
          gold: actor.gold,
          aptitude: actor.aptitude,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:click' }],
      }
    }

    case 'starting-shop': {
      if (actor.startingShopCompleted) {
        return {
          ok: false,
          code: 'SHOP_ALREADY_COMPLETED',
          message: 'Starting shop purchases have already been finalized',
        }
      }
      const itemIds =
        Array.isArray(raw.itemIds) && raw.itemIds.every(v => typeof v === 'string')
          ? (raw.itemIds as string[])
          : null
      if (!itemIds) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected itemIds string array' }
      const carryCap = Math.max(300, (actor.attributes.strength ?? 8) * 500)
      const counts = new Map<string, number>()
      for (const itemId of itemIds) {
        counts.set(itemId, (counts.get(itemId) ?? 0) + 1)
      }
      const catalogById = new Map(STARTING_SHOP_CATALOG.map(i => [i.itemId, i]))
      const cart: { readonly itemId: string; readonly quantity: number }[] = []
      for (const [itemId, qty] of counts.entries()) {
        const spec = catalogById.get(itemId)
        if (spec && !spec.stackable && qty > 1) {
          for (let q = 0; q < qty; q++) cart.push({ itemId, quantity: 1 })
        } else {
          cart.push({ itemId, quantity: qty })
        }
      }
      const purchase = resolveStartingShopPurchase(actor.gold, carryCap, cart)
      actor.gold = purchase.remainingGold
      actor.startingShopCompleted = true
      if (raw.fromCustomChargen === true) {
        const boughtTorsoArmor = purchase.items.some(b => {
          const sp = catalogById.get(b.itemId)
          return sp?.category === 'armor' && !/boots|gloves|gauntlets|helmet|helm|cap|shield/i.test(sp.name)
        })
        const boughtBoots = purchase.items.some(b => {
          const sp = catalogById.get(b.itemId)
          return sp?.category === 'armor' && /\bboots?\b/i.test(sp.name)
        })
        actor.inventory = actor.inventory.filter(it => {
          if (it.id.startsWith('starter-dagger-') || it.id.startsWith('starter-salve-')) return false
          if (boughtTorsoArmor && it.id.startsWith('starter-suit-')) return false
          if (boughtBoots && it.id.startsWith('starter-boots-')) return false
          return true
        })
      }
      for (const bought of purchase.items) {
        const spec = catalogById.get(bought.itemId)
        actor.inventory.push({
          id: `shop-${bought.itemId}-${rt._rollCounter++}`,
          name: spec?.name ?? bought.itemId,
          category: spec?.category ?? 'supply',
          quantity: bought.quantity,
          condition: 100,
          maxCondition: 100,
          weight: spec?.weightStone ?? 10,
          baseValue: bought.unitPrice,
          identified: true,
        })
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'starting-shop',
          remainingGold: actor.gold,
          purchasedCount: purchase.items.length,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
        ],
      }
    }

    case 'train-skill': {
      const skillId = raw.skillId as CharacterSkillId
      if (!CHARACTER_SKILL_IDS.includes(skillId)) {
        return { ok: false, code: 'INVALID_SKILL', message: 'Unknown Arcanum skill id' }
      }
      const targetTierName = raw.targetTier as Exclude<TrainingTierName, 'none'>
      if (targetTierName !== 'apprentice' && targetTierName !== 'expert' && targetTierName !== 'master') {
        return { ok: false, code: 'INVALID_TIER', message: 'targetTier must be apprentice, expert, or master' }
      }
      const targetTierNum: 1 | 2 | 3 = targetTierName === 'master' ? 3 : targetTierName === 'expert' ? 2 : 1
      const skillState = actor.skills[skillId] ?? { ranks: 0, training: 'none' }
      const baseTraining = createEmptyTrainingState()
      const currentState = Object.freeze({
        tiers: Object.freeze({ ...baseTraining.tiers, [skillId]: trainingTierToNumber(skillState.training) }),
      })
      const freeFromDialogue = raw.freeFromDialogue === true
      const trained = applySkillTraining({
        state: currentState,
        skillId,
        targetTier: targetTierNum,
        investedSkillPoints: Math.max(skillState.ranks, raw.grantMinRanks === true ? 5 : 0),
        availableGold: freeFromDialogue ? Math.max(actor.gold, 1000) : actor.gold,
        masteryQuestCompleted: raw.masteryQuestCompleted === true || (freeFromDialogue && targetTierNum === 3),
      })
      if (!freeFromDialogue) {
        actor.gold = Math.max(0, actor.gold - trained.goldSpent)
      }
      actor.skills[skillId] = {
        ranks: Math.max(skillState.ranks, targetTierNum === 3 ? 5 : targetTierNum === 2 ? 3 : 1),
        training: tierNumberToName(trained.state.tiers[skillId]),
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'train-skill',
          skillId,
          tier: targetTierName,
          remainingGold: actor.gold,
          perk: trained.perk,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:levelup' }],
      }
    }

    case 'allocate-skill': {
      const skillId = raw.skillId as CharacterSkillId
      if (!CHARACTER_SKILL_IDS.includes(skillId)) {
        return { ok: false, code: 'INVALID_SKILL', message: 'Unknown Arcanum skill id' }
      }
      const delta = typeof raw.delta === 'number' && raw.delta < 0 ? -1 : 1
      const current = actor.skills[skillId] ?? { ranks: 0, training: 'none' }
      if (delta > 0) {
        if (actor.unspentPoints <= 0) {
          return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
        }
        if (current.ranks >= 5) {
          return { ok: false, code: 'MAX_SKILL', message: 'Skill already at rank 5' }
        }
        const prereq = evaluateSkillRankPrerequisite(skillId, current.ranks + 1, actor.attributes)
        if (!prereq.allowed) {
          return {
            ok: false,
            code: 'INSUFFICIENT_ATTRIBUTE',
            message: prereq.reason ?? 'Governing attribute is too low for another skill rank',
          }
        }
        actor.unspentPoints -= 1
        actor.skills[skillId] = { ranks: current.ranks + 1, training: current.training }
        if (TECH_APTITUDE_SKILLS.has(skillId)) {
          actor.aptitude = clampInt(actor.aptitude - 2, -100, 100)
        }
      } else {
        const minRanks = actor.baselineSkills?.[skillId] ?? 0
        if (current.ranks <= minRanks) {
          return {
            ok: false,
            code: 'MIN_SKILL',
            message: minRanks > 0 ? 'Cannot refund committed skill ranks' : 'Skill already at rank 0',
          }
        }
        actor.unspentPoints += 1
        actor.skills[skillId] = { ranks: current.ranks - 1, training: current.training }
        if (TECH_APTITUDE_SKILLS.has(skillId)) {
          actor.aptitude = clampInt(actor.aptitude + 2, -100, 100)
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'allocate-skill',
          skillId,
          ranks: actor.skills[skillId]!.ranks,
          remainingPoints: actor.unspentPoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'allocate-attribute': {
      const statId =
        typeof raw.statId === 'string' ? raw.statId : typeof raw.attribute === 'string' ? raw.attribute : ''
      const delta = typeof raw.delta === 'number' && raw.delta < 0 ? -1 : 1
      if (statId === 'hitPoints' || statId === 'fatigue') {
        if (delta > 0) {
          if (actor.unspentPoints <= 0)
            return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
          actor.unspentPoints -= 1
          if (statId === 'hitPoints') {
            actor.purchasedHpPoints = (actor.purchasedHpPoints ?? 0) + 1
          } else {
            actor.purchasedFatiguePoints = (actor.purchasedFatiguePoints ?? 0) + 1
          }
        } else {
          if (statId === 'hitPoints') {
            if ((actor.purchasedHpPoints ?? 0) <= 0) {
              return { ok: false, code: 'MIN_STAT', message: 'Cannot refund baseline Hit Points' }
            }
            actor.purchasedHpPoints = (actor.purchasedHpPoints ?? 0) - 1
          } else {
            if ((actor.purchasedFatiguePoints ?? 0) <= 0) {
              return { ok: false, code: 'MIN_STAT', message: 'Cannot refund baseline Fatigue' }
            }
            actor.purchasedFatiguePoints = (actor.purchasedFatiguePoints ?? 0) - 1
          }
          actor.unspentPoints += 1
        }
      } else if ((ATTRIBUTE_IDS as readonly string[]).includes(statId)) {
        const attrKey = statId as AttributeId
        const cur = actor.attributes[attrKey] ?? 8
        const maxAttr = rt._heroAttributeCaps(actor)?.[attrKey] ?? 20
        if (delta > 0) {
          if (actor.unspentPoints <= 0)
            return { ok: false, code: 'NO_POINTS', message: 'No unspent Character Points available' }
          if (cur >= maxAttr) return { ok: false, code: 'MAX_STAT', message: 'Attribute already at maximum' }
          actor.unspentPoints -= 1
          actor.attributes[attrKey] = cur + 1
        } else {
          const minAttr = actor.baselineAttributes?.[attrKey] ?? 8
          if (cur <= minAttr) {
            return { ok: false, code: 'MIN_STAT', message: 'Cannot refund baseline attributes' }
          }
          actor.unspentPoints += 1
          actor.attributes[attrKey] = cur - 1
        }
      } else {
        return { ok: false, code: 'INVALID_STAT', message: 'Unknown attribute id' }
      }
      syncActorDerivedPools(actor, rt)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'allocate-attribute',
          statId,
          remainingPoints: actor.unspentPoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'auto-level': {
      const schemeId = typeof raw.schemeId === 'string' ? raw.schemeId : ''
      const scheme = getAutoLevelScheme(schemeId)
      const attrs = {} as Record<AttributeId, number>
      for (const id of ATTRIBUTE_IDS) attrs[id] = actor.attributes[id] ?? 8
      const skillPts = {} as Record<CharacterSkillId, number>
      for (const id of CHARACTER_SKILL_IDS) skillPts[id] = actor.skills[id]?.ranks ?? 0

      const knownSpellIds = new Set<number>(rt._magick.knownSpells(ctx.actorId))
      for (const nameOrId of actor.knownSpells) {
        const asNum = Number(nameOrId)
        if (Number.isInteger(asNum) && asNum >= 0) {
          knownSpellIds.add(asNum)
        } else {
          const hit = ALL_COLLEGE_SPELLS.find(s => s.name.toLowerCase() === String(nameOrId).toLowerCase())
          if (hit) knownSpellIds.add(hit.spellId)
        }
      }
      const currentDisciplines: Record<string, number> = { ...actor.disciplines }
      const minSpellLevels = [1, 1, 5, 10, 15] as const
      const intGates = getActiveExtendedRules().degreeIntGates
      const plan = applyAutoLevelScheme({
        scheme,
        startIndex: 0,
        unspentPoints: actor.unspentPoints,
        attributes: attrs as Attributes,
        skillPoints: skillPts,
        knownSpellIds,
        disciplines: currentDisciplines,
        canLearnSpell: (spellId, curAttrs, known) => {
          try {
            const def = getCollegeSpell(spellId)
            if ((curAttrs.intelligence ?? 8) < 5) return false
            if (actor.level < (minSpellLevels[def.tier - 1] ?? 15)) return false
            if ((curAttrs.willpower ?? 8) < def.willpowerRequired) return false
            if (def.tier > 1) {
              const prevTierSpells = ALL_COLLEGE_SPELLS.filter(
                s => s.college === def.college && s.tier === def.tier - 1,
              )
              const hasPrev =
                prevTierSpells.length > 0 ? prevTierSpells.some(s => known.has(s.spellId)) : known.has(spellId - 1)
              if (!hasPrev) return false
            }
            return true
          } catch {
            return false
          }
        },
        canLearnDiscipline: (disc, curAttrs, degs) => {
          if (!TECH_DISCIPLINES.includes(disc as TechDisciplineId)) return false
          const curDeg = degs[disc] ?? 0
          if (curDeg >= 7) return false
          const requiredInt = intGates[curDeg] ?? 19
          return (curAttrs.intelligence ?? 8) >= requiredInt
        },
      })
      actor.autoLevelSchemeId = scheme.id
      actor.unspentPoints = plan.unspentRemaining
      for (const id of ATTRIBUTE_IDS) actor.attributes[id] = plan.attributes[id]
      for (const id of CHARACTER_SKILL_IDS) {
        const prevRanks = actor.skills[id]?.ranks ?? 0
        const nextRanks = plan.skillPoints[id]
        actor.skills[id] = { ranks: nextRanks, training: actor.skills[id]?.training ?? 'none' }
        if (nextRanks > prevRanks && TECH_APTITUDE_SKILLS.has(id)) {
          actor.aptitude = clampInt(actor.aptitude - 2 * (nextRanks - prevRanks), -100, 100)
        }
      }
      for (const spellId of plan.learnedSpellIds) {
        try {
          rt._magick.learnSpell(
            ctx.actorId,
            spellId,
            actor.attributes.willpower ?? 8,
            actor.attributes.intelligence ?? 8,
            actor.level,
          )
          actor.aptitude = Math.min(100, actor.aptitude + 5)
        } catch {
          // Refund CP if runtime magick engine rejected a spell prerequisite
          actor.unspentPoints += 1
        }
      }
      if (plan.learnedSpellIds.length > 0) {
        rt._syncActorFromMagick(actor)
      }
      for (const disc of plan.learnedDisciplines) {
        try {
          const nextState = learnTechDegree(
            rt._getTechState(ctx.actorId),
            disc as TechDisciplineId,
            actor.attributes.intelligence ?? 8,
          )
          rt._techStates.set(ctx.actorId, nextState)
          actor.disciplines[disc as TechDisciplineId] = nextState.degrees[disc as TechDisciplineId]
          actor.aptitude = Math.max(-100, actor.aptitude - 5)
        } catch {
          actor.unspentPoints += 1
        }
      }
      syncActorDerivedPools(actor, rt)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'auto-level',
          schemeId: scheme.id,
          spent: plan.applied.length,
          remainingPoints: plan.unspentRemaining,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:levelup' }],
      }
    }

    case 'award-fate': {
      const deedId = typeof raw.deedId === 'string' && raw.deedId.trim() ? raw.deedId.trim() : ''
      if (!deedId) return { ok: false, code: 'INVALID_DEED', message: 'Expected non-empty deedId' }
      const awarded = rt._records.awardFatePoint(ctx.actorId, deedId)
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: awarded,
        result: {
          kind: 'award-fate',
          deedId,
          awarded,
          fatePoints: actor.fatePoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        ...(awarded
          ? { audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui' as const, soundId: 'ui:fate' }] }
          : {}),
      }
    }

    case 'fate-queue': {
      if (typeof raw.grantDeedId === 'string' && raw.grantDeedId.trim()) {
        rt._records.awardFatePoint(ctx.actorId, raw.grantDeedId.trim())
      }
      const action = raw.action as FateActionKind
      if (typeof action !== 'string' || !action) {
        return { ok: false, code: 'INVALID_COMMAND', message: 'Expected Fate action kind' }
      }
      if (rt._records.snapshotActor(ctx.actorId).queuedFateAction !== null) {
        rt._records.cancelQueuedFateAction(ctx.actorId)
      }
      rt._records.queueFateAction(ctx.actorId, action)
      let healedImmediate = false
      if (action === 'heal-full' && raw.deferConsume !== true) {
        rt._records.consumeQueuedFateAction(ctx.actorId, 'heal-full')
        actor.hitPoints = actor.maxHitPoints
        actor.fatiguePoints = actor.maxFatigue
        actor.alive = true
        actor.unconscious = false
        healedImmediate = true
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'fate-queue',
          action,
          healedImmediate,
          fatePoints: actor.fatePoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:fate' }],
      }
    }

    case 'fate-cancel': {
      rt._records.cancelQueuedFateAction(ctx.actorId)
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'fate-cancel',
          fatePoints: actor.fatePoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'fate-consume': {
      const expected = typeof raw.action === 'string' && raw.action.trim() ? (raw.action.trim() as FateActionKind) : null
      const curQueued = rt._records.snapshotActor(ctx.actorId).queuedFateAction
      const targetAction = expected ?? curQueued
      const consumed = targetAction ? rt._records.consumeQueuedFateAction(ctx.actorId, targetAction) : false
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: consumed,
        result: {
          kind: 'fate-consume',
          consumed,
          action: targetAction,
          fatePoints: actor.fatePoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'set-combat-mode': {
      const mode = raw.mode as CombatModeKind
      if (mode !== 'realtime' && mode !== 'turn-based' && mode !== 'fast-turn-based') {
        return {
          ok: false,
          code: 'INVALID_COMMAND',
          message: 'Combat mode must be realtime, turn-based, or fast-turn-based',
        }
      }
      const mpModeCheck = evaluateMultiplayerCombatModeSwitch(mode, ctx.activePlayerIds.length, rt._hostRules)
      if (!mpModeCheck.allowed) {
        return {
          ok: false,
          code: mpModeCheck.code ?? 'MULTIPLAYER_REALTIME_ONLY',
          message: mpModeCheck.reason ?? 'Turn-Based Combat is unavailable in Real-Time Multiplayer mode',
        }
      }
      rt._combatScheduler.setMode(fromProtocolCombatMode(mode))
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'set-combat-mode', mode, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:toggle' }],
      }
    }

    case 'set-run-mode': {
      const requested = raw.running === true
      const str = Math.max(1, actor.attributes.strength ?? 8)
      const maxCarry = Math.max(100, str * 250)
      const carriedWeight = (actor.inventory ?? []).reduce(
        (sum, item) => sum + Math.max(0, Number((item as { weight?: number }).weight ?? 10)) * Math.max(1, item.quantity ?? 1),
        0,
      )
      const prowlTraining = actor.skills?.prowling?.training ?? 'none'
      const metrics = computeRuntimeLocomotionMetrics({
        dexterity: actor.attributes.dexterity ?? 8,
        strength: str,
        carriedWeight,
        maxCarryCapacity: maxCarry,
        raceOrSpecies: actor.race ?? 'Human',
        runRequested: requested,
        fatiguePoints: actor.fatiguePoints,
        unconscious: actor.unconscious,
        prowling: actor.prowling,
        prowlTraining,
        maintainedSpellIds: (actor.maintainedSpells ?? []).map(s => s.spellId),
        equippedItemNames: (actor.inventory ?? []).map(i => i.name),
      })
      const overencumbered = metrics.encumbranceTier >= 4
      const exhausted = actor.fatiguePoints <= 0 || actor.unconscious
      const prowlBlocked = actor.prowling && prowlTraining !== 'master'
      const admitted = requested && metrics.canRun
      const reason = !requested
        ? undefined
        : overencumbered
          ? 'Too heavily encumbered to run.'
          : exhausted
            ? 'Too fatigued to run.'
            : prowlBlocked
              ? 'Only a Prowling Master can run while sneaking.'
              : undefined
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'set-run-mode',
          running: admitted,
          effectiveSpeed: metrics.effectiveSpeed,
          tilesPerSecond: metrics.tilesPerSecond,
          ...(reason ? { reason } : {}),
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:toggle' }],
      }
    }

    case 'invoke-script': {
      const scriptId = typeof raw.scriptId === 'string' || typeof raw.scriptId === 'number' ? raw.scriptId : ''
      if (scriptId === '') {
        return {
          ok: false,
          code: 'INVALID_COMMAND',
          message: 'invoke-script requires scriptId',
        }
      }
      const entryLine = typeof raw.entryLine === 'number' && Number.isFinite(raw.entryLine) ? Math.trunc(raw.entryLine) : 0
      const attacheeName = typeof raw.attacheeName === 'string' && raw.attacheeName.trim() ? raw.attacheeName.trim() : 'Object'
      const entityId = typeof raw.entityId === 'string' && raw.entityId.trim() ? raw.entityId.trim() : undefined
      const counters = Array.isArray(raw.counters)
        ? raw.counters.slice(0, 4).map(v => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0))
        : undefined
      const execution = rt.invokeModuleScript(ctx.actorId, ctx.mapId, scriptId, entryLine, attacheeName, {
        ...(entityId ? { entityId } : {}),
        ...(counters ? { counters } : {}),
        ...(raw.syncFlags && typeof raw.syncFlags === 'object'
          ? { syncFlags: raw.syncFlags as Readonly<Record<string, number | boolean>> }
          : {}),
        ...(raw.syncVars && typeof raw.syncVars === 'object'
          ? { syncVars: raw.syncVars as Readonly<Record<string, number>> }
          : {}),
        ...(raw.syncQuests && typeof raw.syncQuests === 'object'
          ? { syncQuests: raw.syncQuests as Readonly<Record<string, number>> }
          : {}),
        ...(typeof raw.storyState === 'number' ? { storyState: raw.storyState } : {}),
      })
      if (!execution.ok) {
        return {
          ok: false,
          code: 'SCRIPT_ERROR',
          message: execution.error ?? 'Script execution failed',
        }
      }
      return {
        ok: true,
        mutated: execution.effects.length > 0,
        result: {
          kind: 'invoke-script',
          ...execution,
          queuedEndSlides: [...rt._queuedEndSlides],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [],
      }
    }

    case 'script-host-status': {
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'script-host-status',
          ...rt.getScriptHost().listAvailableSummary(),
          queuedEndSlides: [...rt._queuedEndSlides],
        },
        audioCues: [],
      }
    }

    case 'start-encounter': {
      const mode =
        raw.mode === 'turn-based' || raw.mode === 'fast-turn-based' || raw.mode === 'realtime'
          ? raw.mode
          : toProtocolCombatMode(rt._combatScheduler.snapshot().mode)
      rt._combatScheduler.setMode(fromProtocolCombatMode(mode))
      const enemyIds =
        Array.isArray(raw.enemyIds) && raw.enemyIds.every(e => typeof e === 'string')
          ? (raw.enemyIds as string[])
          : ['sparring-opponent']
      const enemySpeedMap =
        raw.enemySpeeds && typeof raw.enemySpeeds === 'object'
          ? (raw.enemySpeeds as Readonly<Record<string, unknown>>)
          : null
      const combatants = [
        ...ctx.activePlayerIds.map(pid => {
          const p = rt.actorStates.ensureActor(pid)
          const carriedWeight = (p.inventory ?? []).reduce(
            (sum, it) => sum + Math.max(0, it.weight ?? 0) * Math.max(1, it.quantity ?? 1),
            0,
          )
          const loco = computeRuntimeLocomotionMetrics({
            dexterity: p.attributes.dexterity ?? 8,
            strength: p.attributes.strength ?? 8,
            carriedWeight,
            raceOrSpecies: p.race,
            fatiguePoints: p.fatiguePoints,
            unconscious: p.unconscious,
            prowling: p.prowling,
            prowlTraining: p.skills?.prowling?.training ?? 'none',
            maintainedSpellIds: (p.maintainedSpells ?? []).map(ms => String(ms.spellId)),
            equippedItemNames: (p.inventory ?? []).map(it => it.name),
          })
          return {
            actorId: pid,
            speed: Math.max(1, loco.effectiveSpeed),
            dexterity: p.attributes.dexterity ?? 8,
            fatigue: p.fatiguePoints,
            maxFatigue: p.maxFatigue,
            isPlayer: true,
          }
        }),
        ...enemyIds.map(eid => {
          const rawEnemySpd = enemySpeedMap?.[eid]
          const enemySpd =
            typeof rawEnemySpd === 'number' && Number.isFinite(rawEnemySpd)
              ? Math.max(1, Math.min(60, Math.round(rawEnemySpd)))
              : 8
          return {
            actorId: eid,
            speed: enemySpd,
            dexterity: enemySpd,
            fatigue: 35,
            maxFatigue: 35,
            isPlayer: false,
          }
        }),
      ]
      rt._combatScheduler.startEncounter(combatants, ctx.nowMs)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'start-encounter', snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: 'sfx:combat-start',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'end-encounter': {
      rt._combatScheduler.endEncounter()
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'end-encounter', snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }

    case 'end-turn': {
      const curBefore = rt._combatScheduler.activeActor()
      let next =
        raw.resolveAiTurns === true && curBefore && !curBefore.isPlayer
          ? curBefore.actorId
          : rt._combatScheduler.endTurn(ctx.actorId, ctx.nowMs)
      if (raw.resolveAiTurns === true) {
        let guard = 0
        while (guard++ < 16) {
          const cur = rt._combatScheduler.activeActor()
          if (!cur || cur.isPlayer) break
          next = rt._combatScheduler.endTurn(cur.actorId, ctx.nowMs)
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'end-turn', nextActorId: next, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:turn-end' }],
      }
    }

    case 'drain-fatigue': {
      const recover = raw.recover === true
      const amount =
        typeof raw.amount === 'number' && Number.isFinite(raw.amount)
          ? Math.max(0, Math.min(500, Math.trunc(raw.amount)))
          : 1
      const reason = typeof raw.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : 'run'
      const wasUnconscious = actor.unconscious
      let cancelledSpells = 0
      const hpDamage =
        typeof raw.hpDamage === 'number' && Number.isFinite(raw.hpDamage)
          ? Math.max(0, Math.min(500, Math.trunc(raw.hpDamage)))
          : 0
      if (hpDamage > 0) {
        const wasAlive = actor.alive && actor.hitPoints > 0
        actor.hitPoints = Math.max(0, actor.hitPoints - hpDamage)
        if (actor.hitPoints <= 0) {
          actor.alive = false
          if (wasAlive) {
            const dropped = rt._magick.dropAllMaintained(ctx.actorId)
            if (dropped > 0) {
              cancelledSpells += dropped
              rt._syncActorFromMagick(actor)
            }
            if (rt._combatScheduler.snapshot().active) {
              rt._combatScheduler.endTurn(ctx.actorId)
            }
          }
        }
      }
      if (recover) {
        const gain = amount > 0 ? amount : Math.max(6, Math.ceil(actor.maxFatigue * 0.35))
        actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + gain)
        const wakeThreshold = Math.min(5, Math.max(1, actor.maxFatigue))
        if (actor.fatiguePoints >= wakeThreshold) actor.unconscious = false
      } else {
        actor.fatiguePoints = Math.max(0, actor.fatiguePoints - amount)
        if (actor.fatiguePoints <= 0 && !wasUnconscious) {
          actor.unconscious = true
          const activeMaintained = [...rt._magick.maintainedSpells(ctx.actorId)]
          for (const m of activeMaintained) {
            if (rt._magick.cancelMaintained(ctx.actorId, m.instanceId)) cancelledSpells++
          }
          if (cancelledSpells > 0) rt._syncActorFromMagick(actor)
          if (rt._combatScheduler.snapshot().active) {
            rt._combatScheduler.endTurn(ctx.actorId)
          }
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'drain-fatigue',
          reason,
          recover,
          fatiguePoints: actor.fatiguePoints,
          maxFatigue: actor.maxFatigue,
          unconscious: actor.unconscious,
          newlyUnconscious: !wasUnconscious && actor.unconscious,
          wokeUp: wasUnconscious && !actor.unconscious,
          cancelledSpells,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues:
          !wasUnconscious && actor.unconscious
            ? [
                {
                  version: AUTHORITY_PROTOCOL_VERSION,
                  category: 'sfx',
                  soundId: 'sfx:knockdown',
                  sourceTile: ctx.location,
                },
              ]
            : [],
      }
    }

    case 'use-consumable': {
      const rawName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Healing Salve'
      const lower = rawName.toLowerCase()
      let hpDelta = 0
      let fatigueDelta = 0
      let curedPoison = false
      let wokeUp = false
      let buff: {
        readonly id: string
        readonly label: string
        readonly speedBonus: number
        readonly fatigueReductionPct: number
        readonly durationMinutes: number
      } | null = null

      const explicitHp =
        typeof raw.hpRestore === 'number' && Number.isFinite(raw.hpRestore) ? Math.max(0, Math.trunc(raw.hpRestore)) : null
      const explicitFt =
        typeof raw.fatigueRestore === 'number' && Number.isFinite(raw.fatigueRestore)
          ? Math.max(0, Math.trunc(raw.fatigueRestore))
          : null
      const explicitCure = typeof raw.curePoison === 'boolean' ? raw.curePoison : null

      if (/fatigue\s*limiter|energizer/i.test(lower)) {
        fatigueDelta = 24
        buff = {
          id: 'fatigue-limiter',
          label: 'Fatigue Limiter (-50% FT drain)',
          speedBonus: 0,
          fatigueReductionPct: 50,
          durationMinutes: 30,
        }
      } else if (/fatigue\s*restor|stamina|fatigue\s*slower/i.test(lower)) {
        fatigueDelta = /greater/i.test(lower) ? 45 : 20
      } else if (/poison\s*cure|cure\s*poison|antidote|cure\s*all/i.test(lower)) {
        curedPoison = true
        hpDelta = /cure\s*all/i.test(lower) ? 100 : 6
        if (/cure\s*all/i.test(lower)) fatigueDelta = 100
      } else if (/haste|vivifier|awareness|elixir|tonic|wine|brandy|ale/i.test(lower)) {
        hpDelta = /vivifier|elixir/i.test(lower) ? 18 : 0
        fatigueDelta = /vivifier/i.test(lower) ? 15 : 8
        buff = {
          id: /haste/i.test(lower) ? 'haste' : /vivifier/i.test(lower) ? 'vivifier' : 'tonic',
          label: /haste/i.test(lower)
            ? 'Potion of Haste (+4 Speed)'
            : /vivifier/i.test(lower)
              ? 'Vivifier (+1 All Stats)'
              : `${rawName} (+2 Speed)`,
          speedBonus: /haste/i.test(lower) ? 4 : 2,
          fatigueReductionPct: 0,
          durationMinutes: 20,
        }
      } else if (explicitHp === null && explicitFt === null && explicitCure === null) {
        hpDelta = /greater|wonder\s*drug|heal\s*lesser|major/i.test(lower) ? 35 : 18
      }

      if (explicitHp !== null) hpDelta = explicitHp
      if (explicitFt !== null) fatigueDelta = explicitFt
      if (explicitCure !== null) curedPoison = explicitCure

      const beforeHp = actor.hitPoints
      const beforeFt = actor.fatiguePoints
      const wasUnc = actor.unconscious
      if (hpDelta > 0) actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpDelta)
      if (curedPoison) rt._actorPoison.set(ctx.actorId, 0)
      if (fatigueDelta > 0) {
        actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + fatigueDelta)
        if (wasUnc && actor.fatiguePoints > 0) {
          actor.unconscious = false
          wokeUp = true
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'use-consumable',
          itemName: rawName,
          hpRestored: actor.hitPoints - beforeHp,
          fatigueRestored: actor.fatiguePoints - beforeFt,
          curedPoison,
          wokeUp,
          buff,
          hitPoints: actor.hitPoints,
          maxHitPoints: actor.maxHitPoints,
          fatiguePoints: actor.fatiguePoints,
          maxFatigue: actor.maxFatigue,
          unconscious: actor.unconscious,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:potion', sourceTile: ctx.location }],
      }
    }

    case 'adjust-social': {
      const prevAlign = rt._actorAlignments.get(ctx.actorId) ?? 0
      const alignDelta = typeof raw.alignmentDelta === 'number' && Number.isFinite(raw.alignmentDelta) ? Math.trunc(raw.alignmentDelta) : 0
      const alignment = clampInt(prevAlign + alignDelta, -100, 100)
      rt._actorAlignments.set(ctx.actorId, alignment)

      const npcId = typeof raw.npcId === 'string' && raw.npcId.trim() ? raw.npcId.trim() : 'npc:virgil'
      const reactionDelta = typeof raw.reactionDelta === 'number' && Number.isFinite(raw.reactionDelta) ? Math.trunc(raw.reactionDelta) : 0
      const beauty = actor.attributes.beauty ?? 8
      const derived = rt._heroDerivedStats(actor)
      const beautyMod = derived?.reactionModifier ?? Math.round((beauty - 10) * 3.5)
      const raceMod = /half-?orc|half-?ogre/i.test(actor.race) ? -10 : 0
      const attireMod = raw.wearingFineAttire === true ? 20 : 0
      const baseDefault = clampInt(50 + beautyMod + raceMod + attireMod, 0, 100)
      const prevReaction = rt._npcReactions.get(npcId) ?? baseDefault
      const reaction = clampInt(prevReaction + reactionDelta, 0, 100)
      rt._npcReactions.set(npcId, reaction)

      const reactionBand =
        reaction <= 15
          ? 'Hate'
          : reaction <= 30
            ? 'Hostile'
            : reaction <= 44
              ? 'Suspicious'
              : reaction <= 55
                ? 'Neutral'
                : reaction <= 74
                  ? 'Courteous'
                  : reaction <= 89
                    ? 'Warm'
                    : 'Love'

      const haggleRanks = actor.skills.haggle?.ranks ?? 0
      const buyMultiplier = Number(Math.max(0.65, Math.min(1.4, 1 - haggleRanks * 0.06 + (50 - reaction) * 0.004)).toFixed(3))
      const sellMultiplier = Number(Math.max(0.3, Math.min(0.85, 0.5 + haggleRanks * 0.06 + (reaction - 50) * 0.004)).toFixed(3))

      // Authentic Arcanum 004ADB50 follower loyalty check (Persuasion Master bypasses)
      const persuasionMaster = actor.skills.persuasion?.training === 'master'
      const followerAlignment = typeof raw.followerAlignment === 'number' && Number.isFinite(raw.followerAlignment) ? Math.trunc(raw.followerAlignment) : 20
      let loyaltyStatus: 'allowed' | 'too-good' | 'too-bad' | 'reaction-warning' = 'allowed'
      if (!persuasionMaster) {
        if (reaction <= 20) loyaltyStatus = 'reaction-warning'
        else if (followerAlignment >= 15 && alignment <= -30) loyaltyStatus = 'too-bad'
        else if (followerAlignment <= -15 && alignment >= 30) loyaltyStatus = 'too-good'
      }

      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'adjust-social',
          alignment,
          npcId,
          reaction,
          reactionBand,
          beautyMod,
          raceMod,
          attireMod,
          buyMultiplier,
          sellMultiplier,
          loyaltyStatus,
          persuasionMasterBypass: persuasionMaster,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'drop-ground-item': {
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Heavy Iron Ballast'
      const weight = typeof raw.weight === 'number' && Number.isFinite(raw.weight) ? Math.max(0, Math.trunc(raw.weight)) : 100
      const id = `ground:${Date.now().toString(36)}:${rt._groundItems.size + 1}`
      const entry = { id, name: itemName, weight, mapId: ctx.mapId, tile: ctx.location }
      rt._groundItems.set(id, entry)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'drop-ground-item',
          dropped: entry,
          groundItemCount: rt._groundItems.size,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:drop-item', sourceTile: ctx.location }],
      }
    }

    case 'pickup-ground-item': {
      const query = typeof raw.itemId === 'string' && raw.itemId.trim() ? raw.itemId.trim() : typeof raw.itemName === 'string' ? raw.itemName.trim() : ''
      const qLow = query.toLowerCase()
      let hit: { id: string; name: string; weight: number; mapId: string; tile: readonly [number, number] } | null = null
      for (const g of rt._groundItems.values()) {
        if (!qLow || g.id === query || g.name.toLowerCase().includes(qLow)) {
          hit = g
          break
        }
      }
      if (!hit) {
        return { ok: false, code: 'NOT_FOUND', message: `Ground item "${query}" not found.` }
      }
      const st = Math.max(1, actor.attributes.strength ?? 8)
      const capacity = Math.max(300, Math.min(10000, st * 500))
      const carriedWeight = typeof raw.carriedWeight === 'number' && Number.isFinite(raw.carriedWeight) ? Math.max(0, Math.trunc(raw.carriedWeight)) : 0
      if (carriedWeight + hit.weight > capacity) {
        return {
          ok: false,
          code: 'TOO_HEAVY',
          message: `Cannot pick up ${hit.name} (${hit.weight} st): exceeds carrying capacity (${carriedWeight + hit.weight} / ${capacity} st).`,
        }
      }
      rt._groundItems.delete(hit.id)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'pickup-ground-item',
          pickedUp: hit,
          carriedWeightAfter: carriedWeight + hit.weight,
          capacity,
          groundItemCount: rt._groundItems.size,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:pickup-item', sourceTile: ctx.location }],
      }
    }

    case 'bash-object': {
      if (actor.unconscious) {
        return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot bash objects while unconscious.' }
      }
      const objectId = typeof raw.objectId === 'string' && raw.objectId.trim() ? raw.objectId.trim() : 'door:locked'
      const maxHp = typeof raw.maxHp === 'number' && Number.isFinite(raw.maxHp) ? Math.max(10, Math.trunc(raw.maxHp)) : 30
      const st = Math.max(1, actor.attributes.strength ?? 8)
      const rawDmg = typeof raw.damage === 'number' && Number.isFinite(raw.damage) ? Math.max(1, Math.trunc(raw.damage)) : Math.max(6, Math.round(st * 1.5))
      const material = typeof raw.material === 'string' ? raw.material.trim().toLowerCase() : 'wood'
      const unarmed = raw.unarmed === true
      const cur = rt._objectDurability.get(objectId) ?? { hp: maxHp, maxHp, broken: false }
      const nextHp = Math.max(0, cur.hp - rawDmg)
      const broken = nextHp <= 0
      rt._objectDurability.set(objectId, { hp: nextHp, maxHp: cur.maxHp, broken })
      const weaponWear = unarmed ? 0 : material === 'iron' || material === 'stone' ? 6 : 2
      const selfHandDamage = unarmed ? (material === 'iron' || material === 'stone' ? 3 : 1) : 0
      if (selfHandDamage > 0) {
        actor.hitPoints = Math.max(1, actor.hitPoints - selfHandDamage)
      }
      actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 2)
      if (broken) {
        const lock = rt._locks.get(objectId)
        if (lock) lock.locked = false
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'bash-object',
          objectId,
          damageDealt: rawDmg,
          remainingHp: nextHp,
          maxHp: cur.maxHp,
          broken,
          unlocked: broken,
          weaponWear,
          selfHandDamage,
          noiseAlertedNearby: true,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: broken ? 'sfx:bash-break' : 'sfx:bash-hit',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'poison-tick': {
      const cure = raw.cure === true
      const applyPoison = typeof raw.applyPoison === 'number' && Number.isFinite(raw.applyPoison) ? Math.max(0, Math.trunc(raw.applyPoison)) : 0
      const ticks = typeof raw.ticks === 'number' && Number.isFinite(raw.ticks) ? Math.max(0, Math.min(20, Math.trunc(raw.ticks))) : 1
      let poison = rt._actorPoison.get(ctx.actorId) ?? 0
      if (cure) {
        poison = 0
        rt._actorPoison.set(ctx.actorId, 0)
        rt._touched = true
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'poison-tick',
            cured: true,
            poisonLevel: 0,
            damageTaken: 0,
            hitPoints: actor.hitPoints,
            maxHitPoints: actor.maxHitPoints,
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:potion', sourceTile: ctx.location }],
        }
      }
      if (applyPoison > 0) poison = Math.min(100, poison + applyPoison)
      const cn = Math.max(1, actor.attributes.constitution ?? 8)
      const decayPerTick = Math.max(2, Math.floor(cn / 2))
      let totalDamage = 0
      for (let i = 0; i < ticks && poison > 0 && actor.hitPoints > 0; i++) {
        const dmg = Math.max(1, Math.ceil(poison / 12))
        totalDamage += dmg
        actor.hitPoints = Math.max(0, actor.hitPoints - dmg)
        poison = Math.max(0, poison - decayPerTick)
      }
      if (actor.hitPoints <= 0) {
        actor.alive = false
        actor.unconscious = false
        rt._magick.dropAllMaintained(ctx.actorId)
        rt._syncActorFromMagick(actor)
      }
      rt._actorPoison.set(ctx.actorId, poison)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'poison-tick',
          cured: false,
          poisonLevel: poison,
          damageTaken: totalDamage,
          hitPoints: actor.hitPoints,
          maxHitPoints: actor.maxHitPoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues:
          totalDamage > 0
            ? [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:poison-tick', sourceTile: ctx.location }]
            : [],
      }
    }

    case 'reload-weapon': {
      const weaponId = typeof raw.weaponId === 'string' && raw.weaponId.trim() ? raw.weaponId.trim() : 'fine-revolver'
      const ammoKind: 'bullets' | 'arrows' | 'fuel' | 'charges' =
        raw.ammoKind === 'arrows' || raw.ammoKind === 'fuel' || raw.ammoKind === 'charges' ? raw.ammoKind : 'bullets'
      const capacity = typeof raw.capacity === 'number' && Number.isFinite(raw.capacity) ? Math.max(1, Math.min(60, Math.trunc(raw.capacity))) : 6
      const existing = rt._weaponMagazines.get(ctx.actorId) ?? {
        weaponId,
        ammoKind,
        loaded: 0,
        capacity,
        reserve: typeof raw.reserve === 'number' && Number.isFinite(raw.reserve) ? Math.max(0, Math.trunc(raw.reserve)) : 24,
      }
      const reserve = typeof raw.reserve === 'number' && Number.isFinite(raw.reserve) ? Math.max(0, Math.trunc(raw.reserve)) : existing.reserve
      const currentLoaded = typeof raw.loaded === 'number' && Number.isFinite(raw.loaded) ? Math.max(0, Math.min(capacity, Math.trunc(raw.loaded))) : existing.loaded
      const needed = Math.max(0, capacity - currentLoaded)
      if (reserve <= 0 && needed > 0) {
        return { ok: false, code: 'OUT_OF_AMMO', message: `Out of ${ammoKind} — cannot reload ${weaponId}.` }
      }
      const transfer = Math.min(needed, reserve)
      const next = { weaponId, ammoKind, loaded: currentLoaded + transfer, capacity, reserve: reserve - transfer }
      rt._weaponMagazines.set(ctx.actorId, next)
      if (rt._combatScheduler.snapshot().active) {
        const spent = rt._combatScheduler.spendAction(ctx.actorId, 2, true)
        actor.fatiguePoints = spent.remainingFatigue
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'reload-weapon',
          weaponId: next.weaponId,
          ammoKind: next.ammoKind,
          reloadedCount: transfer,
          loaded: next.loaded,
          capacity: next.capacity,
          reserve: next.reserve,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:reload', sourceTile: ctx.location }],
      }
    }

    case 'publish-headline': {
      const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'HERO OF SHROUDED HILLS FREES THE BRIDGE!'
      const body =
        typeof raw.body === 'string' && raw.body.trim()
          ? raw.body.trim()
          : 'Constable Owens credits a resourceful traveler with breaking Lukan the Witless and reopening commerce toward Tarant.'
      const reputation = typeof raw.reputation === 'string' && raw.reputation.trim() ? raw.reputation.trim() : undefined
      const cal = rt._worldClock.now()
      const entry = {
        id: `issue-${rt._tarantianHeadlines.length + 1}`,
        issue: rt._tarantianHeadlines.length + 1,
        title,
        body,
        ...(reputation ? { reputation } : {}),
        publishedDay: cal.day,
      }
      rt._tarantianHeadlines.push(entry)
      if (reputation && !actor.reputations.includes(reputation)) {
        actor.reputations = [...actor.reputations, reputation]
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'publish-headline',
          published: entry,
          totalIssues: rt._tarantianHeadlines.length,
          headlines: [...rt._tarantianHeadlines],
          reputations: [...actor.reputations],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:paper' }],
      }
    }

    case 'throw-explosive': {
      if (actor.unconscious) {
        return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot throw explosives while unconscious.' }
      }
      const grenadeName = typeof raw.grenadeName === 'string' && raw.grenadeName.trim() ? raw.grenadeName.trim() : 'Molotov Cocktail'
      const lower = grenadeName.toLowerCase()
      const throwingRanks = actor.skills.throwing?.ranks ?? 0
      const spec = /stun/i.test(lower)
        ? { damage: 4, fatigueDamage: 30, radius: 4, status: 'stunned' }
        : /flash/i.test(lower)
          ? { damage: 2, fatigueDamage: 12, radius: 4, status: 'blinded' }
          : /smoke/i.test(lower)
            ? { damage: 0, fatigueDamage: 0, radius: 4, status: 'obscured' }
            : /paralys/i.test(lower)
              ? { damage: 6, fatigueDamage: 20, radius: 3, status: 'paralyzed' }
              : /explosive|dynamite/i.test(lower)
                ? { damage: 38 + throwingRanks * 3, fatigueDamage: 14, radius: 4, status: 'knockdown' }
                : { damage: 24 + throwingRanks * 2, fatigueDamage: 8, radius: 3, status: 'burning' }

      const targets = Array.isArray(raw.targets)
        ? raw.targets.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : typeof raw.targetId === 'string' && raw.targetId.trim()
          ? [raw.targetId.trim()]
          : ['target']
      if (rt._combatScheduler.snapshot().active) {
        const spent = rt._combatScheduler.spendAction(ctx.actorId, 4, true)
        actor.fatiguePoints = spent.remainingFatigue
      }
      actor.prowling = false
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'throw-explosive',
          grenadeName,
          radiusTiles: spec.radius,
          damagePerTarget: spec.damage,
          fatigueDamagePerTarget: spec.fatigueDamage,
          statusEffect: spec.status,
          affectedTargets: targets,
          affectedCount: targets.length,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:explosion', sourceTile: ctx.location }],
      }
    }

    case 'refresh-merchant-stock': {
      const merchantId = typeof raw.merchantId === 'string' && raw.merchantId.trim() ? raw.merchantId.trim() : 'merchant:ristezze'
      const advanceHours = typeof raw.advanceHours === 'number' && Number.isFinite(raw.advanceHours) ? Math.max(0, Math.min(168, Math.trunc(raw.advanceHours))) : 0
      if (advanceHours > 0) {
        rt._worldClock.advanceMinutes(advanceHours * 60)
      }
      const cal = rt._worldClock.now()
      const lastDay = rt._merchantRestockDays.get(merchantId) ?? 0
      const force = raw.force === true
      if (!force && lastDay === cal.day && cal.day > 0) {
        return {
          ok: true,
          mutated: advanceHours > 0,
          result: {
            kind: 'refresh-merchant-stock',
            merchantId,
            refreshed: false,
            day: cal.day,
            reason: 'ALREADY_RESTOCKED_TODAY',
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [],
        }
      }
      rt._merchantRestockDays.set(merchantId, cal.day)
      const merchantGold = 1200 + (cal.day % 5) * 250
      const stock = [
        { name: 'Healing Salve', qty: 3 + (cal.day % 3), price: 45 },
        { name: 'Fatigue Restorer', qty: 2 + (cal.day % 2), price: 55 },
        { name: 'Bullets', qty: 30, price: 2 },
        { name: 'Ginka Root', qty: 4, price: 12 },
        { name: 'Kadura Stem', qty: 4, price: 14 },
        { name: cal.day % 2 === 0 ? 'Molotov Cocktail' : 'Stun Grenade', qty: 2, price: 95 },
      ]
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'refresh-merchant-stock',
          merchantId,
          refreshed: true,
          day: cal.day,
          merchantGold,
          stock,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:coins' }],
      }
    }

    case 'recruit-follower': {
      const followerName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Virgil'
      const followerId = typeof raw.followerId === 'string' && raw.followerId.trim()
        ? raw.followerId.trim()
        : `follower:${followerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
      const exemptFromCap = raw.exemptFromCap === true || /dog|mutt|automaton|arachnid/i.test(followerName)
      const followerAlignment = typeof raw.alignment === 'number' && Number.isFinite(raw.alignment) ? clampInt(raw.alignment, -100, 100) : 15
      const list = rt._partyFollowers.get(ctx.actorId) ?? []
      if (list.some(f => f.id === followerId || f.name.toLowerCase() === followerName.toLowerCase())) {
        return {
          ok: true,
          mutated: false,
          result: {
            kind: 'recruit-follower',
            alreadyRecruited: true,
            followerName,
            followers: [...list],
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [],
        }
      }
      const ch = Math.max(1, actor.attributes.charisma ?? 8)
      const persuasionBonus = actor.skills.persuasion?.training === 'expert' || actor.skills.persuasion?.training === 'master' ? 1 : 0
      const maxFollowers = Math.max(1, Math.floor(ch / 4)) + persuasionBonus
      const counted = list.filter(f => !f.exemptFromCap).length
      if (!exemptFromCap && counted >= maxFollowers) {
        return {
          ok: false,
          code: 'PARTY_FULL',
          message: `Cannot recruit ${followerName}: party full (${counted}/${maxFollowers} followers at CH ${ch}).`,
        }
      }
      const entry = { id: followerId, name: followerName, alignment: followerAlignment, order: 'follow' as const, exemptFromCap }
      const next = [...list, entry]
      rt._partyFollowers.set(ctx.actorId, next)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'recruit-follower',
          recruited: entry,
          countedFollowers: next.filter(f => !f.exemptFromCap).length,
          maxFollowers,
          followers: next,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:quest' }],
      }
    }

    case 'dismiss-follower': {
      const query = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().toLowerCase() : typeof raw.followerId === 'string' ? raw.followerId.trim().toLowerCase() : ''
      const list = rt._partyFollowers.get(ctx.actorId) ?? []
      const idx = list.findIndex(f => f.id.toLowerCase() === query || f.name.toLowerCase().includes(query))
      if (idx < 0) {
        return { ok: false, code: 'NOT_FOUND', message: `Follower "${query}" is not in your party.` }
      }
      const [removed] = list.splice(idx, 1)
      rt._partyFollowers.set(ctx.actorId, [...list])
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'dismiss-follower',
          dismissed: removed,
          followers: [...list],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'set-follower-order': {
      const query = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().toLowerCase() : ''
      const order: 'follow' | 'wait' | 'backoff' | 'attack' =
        raw.order === 'wait' || raw.order === 'backoff' || raw.order === 'attack' ? raw.order : 'follow'
      const list = rt._partyFollowers.get(ctx.actorId) ?? []
      const hit = list.find(f => !query || f.id.toLowerCase() === query || f.name.toLowerCase().includes(query))
      if (!hit) {
        return { ok: false, code: 'NOT_FOUND', message: `Follower "${query}" is not in your party.` }
      }
      hit.order = order
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'set-follower-order',
          follower: { ...hit },
          order,
          followers: [...list],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'evaluate-item-aptitude': {
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Arcane Sword'
      const itemAffinity: 'magick' | 'tech' | 'neutral' =
        raw.affinity === 'tech' || raw.affinity === 'neutral'
          ? raw.affinity
          : /revolver|rifle|pistol|gun|capacitor|pyrotechnic|tesla|mechanized/i.test(itemName)
            ? 'tech'
            : /arcane|magick|mystic|enchanted|staff|robe/i.test(itemName)
              ? 'magick'
              : 'neutral'
      const aptitude = typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
        ? clampInt(raw.aptitudeOverride, -100, 100)
        : actor.aptitude
      let magickPowerAvailablePct = 0
      let critFailPenaltyPct = 0
      let effectiveBonusPct = 100
      let status: 'optimal' | 'attuned' | 'neutral' | 'interference-risk' | 'critical-mismatch' = 'neutral'

      if (itemAffinity === 'magick') {
        magickPowerAvailablePct = Math.max(0, Math.min(100, Math.round(50 + aptitude * 0.5)))
        effectiveBonusPct = magickPowerAvailablePct
        if (aptitude <= -40) {
          critFailPenaltyPct = Math.min(60, Math.round(Math.abs(aptitude) * 0.5))
          status = 'critical-mismatch'
        } else if (aptitude < -15) {
          critFailPenaltyPct = 15
          status = 'interference-risk'
        } else if (aptitude >= 50) {
          status = 'optimal'
        } else {
          status = 'attuned'
        }
      } else if (itemAffinity === 'tech') {
        effectiveBonusPct = Math.max(25, Math.min(100, Math.round(50 - aptitude * 0.5)))
        if (aptitude >= 40) {
          critFailPenaltyPct = Math.min(65, Math.round(aptitude * 0.55))
          status = 'critical-mismatch'
        } else if (aptitude > 15) {
          critFailPenaltyPct = 18
          status = 'interference-risk'
        } else if (aptitude <= -50) {
          status = 'optimal'
        } else {
          status = 'attuned'
        }
      }
      return {
        ok: true,
        mutated: false,
        result: {
          kind: 'evaluate-item-aptitude',
          itemName,
          itemAffinity,
          actorAptitude: aptitude,
          magickPowerAvailablePct,
          effectiveBonusPct,
          critFailPenaltyPct,
          status,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [],
      }
    }

    case 'evaluate-dialogue-check': {
      const checkKind: 'persuasion' | 'intimidate' | 'bribe' | 'intelligence' =
        raw.checkKind === 'intimidate' || raw.checkKind === 'bribe' || raw.checkKind === 'intelligence' ? raw.checkKind : 'persuasion'
      const difficulty = typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty) ? Math.max(1, Math.min(20, Math.trunc(raw.difficulty))) : 8
      const bribeCost = typeof raw.bribeCost === 'number' && Number.isFinite(raw.bribeCost) ? Math.max(10, Math.trunc(raw.bribeCost)) : 100
      const intel = typeof raw.intelligenceOverride === 'number' && Number.isFinite(raw.intelligenceOverride)
        ? clampInt(raw.intelligenceOverride, 1, 20)
        : (actor.attributes.intelligence ?? 8)
      const dumbDialogue = intel <= 4
      const persuasionRanks = actor.skills.persuasion?.ranks ?? 0
      const persuasionTierBonus = trainingTierToNumber(actor.skills.persuasion?.training ?? 'none') * 2
      const ch = actor.attributes.charisma ?? 8
      const st = actor.attributes.strength ?? 8

      let passed = false
      let score = 0
      let reason = ''
      let xpAwarded = 0

      if (checkKind === 'bribe') {
        score = actor.gold
        if (actor.gold >= bribeCost) {
          actor.gold -= bribeCost
          passed = true
          reason = `Bribe accepted (-${bribeCost}g)`
        } else {
          passed = false
          reason = `Insufficient gold (${actor.gold}g / ${bribeCost}g needed)`
        }
      } else if (checkKind === 'intimidate') {
        score = st + Math.floor(ch / 3)
        passed = score >= difficulty
        reason = passed ? `Intimidation succeeded (${score} >= ${difficulty})` : `Intimidation failed (${score} < ${difficulty})`
      } else if (checkKind === 'intelligence') {
        score = intel
        passed = !dumbDialogue && score >= difficulty
        reason = dumbDialogue ? 'Low-Intelligence dumb speech triggered (IN <= 4)' : passed ? `Intellect check passed (${score} >= ${difficulty})` : `Intellect check failed (${score} < ${difficulty})`
      } else {
        score = Math.floor(ch / 2) + persuasionRanks * 2 + persuasionTierBonus
        passed = !dumbDialogue && score >= difficulty
        if (passed) {
          xpAwarded = 150
          advanceActorExperience(actor, xpAwarded)
        }
        reason = dumbDialogue
          ? 'Dumb dialogue path (IN <= 4) overrides persuasion'
          : passed
            ? `Persuasion succeeded (${score} >= ${difficulty}, +${xpAwarded} XP)`
            : `Persuasion failed (${score} < ${difficulty})`
      }
      rt._touched = true
      return {
        ok: true,
        mutated: passed || checkKind === 'bribe',
        result: {
          kind: 'evaluate-dialogue-check',
          checkKind,
          difficulty,
          score,
          passed,
          dumbDialogue,
          xpAwarded,
          goldRemaining: actor.gold,
          reason,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: passed ? 'ui:quest' : 'ui:button' }],
      }
    }

    case 'identify-gear': {
      const itemId = typeof raw.itemId === 'string' && raw.itemId.trim() ? raw.itemId.trim() : 'item:unidentified-ring'
      const itemName = typeof raw.itemName === 'string' && raw.itemName.trim() ? raw.itemName.trim() : 'Mystic Ring of Protection'
      const method: 'wise-woman' | 'divine-magic' | 'scroll' =
        raw.method === 'divine-magic' || raw.method === 'scroll' ? raw.method : 'wise-woman'
      const key = `${ctx.actorId}:${itemId}`
      const alreadyIdentified = rt._identifiedGear.has(key)
      const fee = method === 'wise-woman' ? 100 : 0
      if (!alreadyIdentified && fee > 0 && actor.gold < fee) {
        return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Wise Woman identification requires ${fee}g (have ${actor.gold}g).` }
      }
      if (!alreadyIdentified && fee > 0) actor.gold -= fee
      rt._identifiedGear.add(key)
      rt._touched = true
      return {
        ok: true,
        mutated: !alreadyIdentified,
        result: {
          kind: 'identify-gear',
          itemId,
          identifiedName: itemName,
          method,
          feePaid: alreadyIdentified ? 0 : fee,
          alreadyIdentified,
          revealedBonus: '+10% Damage Resistance & +2 AC',
          valueMultiplier: 3,
          goldRemaining: actor.gold,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:identify', sourceTile: ctx.location }],
      }
    }

    case 'consume-tech-charge': {
      const deviceName = typeof raw.deviceName === 'string' && raw.deviceName.trim() ? raw.deviceName.trim() : 'Tesla Rod'
      const chargeKind: 'battery' | 'fuel' = raw.chargeKind === 'fuel' ? 'fuel' : 'battery'
      const key = `${ctx.actorId}:${chargeKind}`
      const recharge = typeof raw.recharge === 'number' && Number.isFinite(raw.recharge) ? Math.max(0, Math.trunc(raw.recharge)) : 0
      const cost = typeof raw.cost === 'number' && Number.isFinite(raw.cost) ? Math.max(0, Math.trunc(raw.cost)) : 1
      let current = rt._techCharges.get(key) ?? 10
      if (recharge > 0) {
        current = Math.min(200, current + recharge)
        rt._techCharges.set(key, current)
        rt._touched = true
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'consume-tech-charge',
            deviceName,
            chargeKind,
            recharged: recharge,
            chargesRemaining: current,
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:reload', sourceTile: ctx.location }],
        }
      }
      if (current < cost) {
        return { ok: false, code: 'OUT_OF_CHARGES', message: `${deviceName} out of ${chargeKind} charges (${current}/${cost} needed).` }
      }
      current -= cost
      rt._techCharges.set(key, current)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'consume-tech-charge',
          deviceName,
          chargeKind,
          consumed: cost,
          chargesRemaining: current,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:electric', sourceTile: ctx.location }],
      }
    }

    case 'evaluate-ending-epilogue': {
      const kerghanOutcome: 'persuaded' | 'defeated' | 'joined' =
        raw.kerghanOutcome === 'persuaded' || raw.kerghanOutcome === 'joined' ? raw.kerghanOutcome : 'defeated'
      const alignment = typeof raw.alignmentOverride === 'number' && Number.isFinite(raw.alignmentOverride)
        ? clampInt(raw.alignmentOverride, -100, 100)
        : (rt._actorAlignments.get(ctx.actorId) ?? 0)
      const aptitude = typeof raw.aptitudeOverride === 'number' && Number.isFinite(raw.aptitudeOverride)
        ? clampInt(raw.aptitudeOverride, -100, 100)
        : actor.aptitude
      const reps = new Set([
        ...actor.reputations.map(r => r.toLowerCase()),
        ...rt._tarantianHeadlines.flatMap(h => (h.reputation ? [h.reputation.toLowerCase()] : [])),
      ])
      const slides: Array<{ readonly region: string; readonly headline: string; readonly narration: string }> = [
        {
          region: 'The Void & Kerghan',
          headline:
            kerghanOutcome === 'persuaded'
              ? 'Kerghan Laid to Rest by Reason'
              : kerghanOutcome === 'joined'
                ? 'The Age of Endless Stillness'
                : 'Kerghan Vanquished in the Void',
          narration:
            kerghanOutcome === 'persuaded'
              ? 'Through unwavering persuasion, the Living One convinced Kerghan that life — for all its sorrow — is worth living. The first necromancer surrendered his dark crusade and passed into quiet peace.'
              : kerghanOutcome === 'joined'
                ? 'Uniting with Kerghan inside the Void, the Living One swept across Arcanum and brought an eternal, silent stillness to every mortal realm.'
                : 'With Vendigrothian craft and arcane resolve, the Living One struck down Kerghan inside his obsidian citadel, sealing the Void against his return forever.',
        },
        {
          region: 'Shrouded Hills',
          headline: reps.has('hero of shrouded hills') ? 'Shrouded Hills Prospers' : 'A Quiet Mining Town Endures',
          narration: reps.has('hero of shrouded hills')
            ? 'Freed from Lukan the Witless and the bandits at the bridge, Shrouded Hills flourished as a bustling gateway along the road to Tarant.'
            : 'Shrouded Hills slowly rebuilt its silver trade, remembering the lone survivor who walked down from the burning wreckage of the IFS Zephyr.',
        },
        {
          region: 'Tarant & The Industrial Age',
          headline: aptitude <= -30 ? 'Golden Age of Steam & Invention' : aptitude >= 30 ? 'Resurgence of the Arcane Colleges' : 'Balance of Magick and Steam',
          narration:
            aptitude <= -30
              ? 'Inspired by a legendary Technologist, Tarant’s factories and steam railways expanded across the continent, ushering in an unmatched era of precision engineering.'
              : aptitude >= 30
                ? 'Guided by a master of the Sixteen Colleges, the mages of Tulla and Tarant restored the ancient ley lines and tempered the smoke of the industrial mills.'
                : 'Neither steam nor sorcery claimed total dominion; instead, Arcanum entered a hard-won equilibrium between the Industrial Council and the Arcane Colleges.',
        },
        {
          region: 'The Living One',
          headline: alignment >= 30 ? 'Legend of the Benevolent Savior' : alignment <= -30 ? 'Shadow of the Dark Sovereign' : 'The Pragmatic Wanderer',
          narration:
            alignment >= 30
              ? 'Statues of the Living One were raised from Caladon to Ashbury, celebrated for generations as the selfless champion who delivered Arcanum from ruin.'
              : alignment <= -30
                ? 'Whispered of in taverns across Cumbria and Tarant, the Living One’s ruthless deeds cast a long, formidable shadow over the new century.'
                : 'Having reshaped the fate of kingdoms without bowing to dogma, the Living One vanished into legend — remembered wherever travelers gather by lamplight.',
        },
      ]
      rt._epilogue = {
        endingId: `ending:${kerghanOutcome}`,
        title: slides[0]!.headline,
        slides: slides.map((s, idx) => ({ id: `slide-${idx + 1}`, heading: `${s.region} — ${s.headline}`, text: s.narration })),
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'evaluate-ending-epilogue',
          kerghanOutcome,
          alignment,
          aptitude,
          slideCount: slides.length,
          slides,
          epilogue: rt._epilogue,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: 'music:epilogue' }],
      }
    }

    default:
      return null
  }
}
