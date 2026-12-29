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
  getArcanumLevelXpThreshold,
  MAX_ARCANUM_CHARACTER_LEVEL,
} from '../../../shared/character/ExperienceLevelTable'
import {
  computeVicinityPartyXpSplit,
  evaluateFriendlyFireSplash,
  evaluateMultiplayerSpellTarget,
  evaluatePvpDirectAttack,
  sanitizeMultiplayerHostRules,
} from '../../../shared/character/MultiplayerPvpRules'
import { computeEnhancedCraftedBatchQuantity } from '../../../shared/combat/EnhancedGameplayRules'
import {
  computeActorCarriedWeight,
  resolveActorMaxCarryWeight,
} from '../../../shared/character/PlayerTradeSession'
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

export function executeCombatWorldCommand(
  type: BetaCommandType,
  raw: Record<string, unknown>,
  ctx: BetaCommandContext,
  actor: ActorSessionRecord,
  rt: GameplayRuntime,
): BetaCommandOutcome | null {
  switch (type) {
    case 'called-shot': {
      if (actor.unconscious) {
        return { ok: false, code: 'UNCONSCIOUS', message: 'Cannot attack while unconscious.' }
      }
      const zone =
        raw.zone === 'head' || raw.zone === 'arms' || raw.zone === 'legs' || raw.zone === 'none' ? raw.zone : 'none'
      const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : 'target'
      const meleeMaster = actor.skills.melee?.training === 'master'
      const internalZone = toCalledShotZone(zone)
      const penalty = calledShotHitPenalty(internalZone, meleeMaster)
      const fateCrit =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-hit') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
      const fateMaxDmg = rt._records.consumeQueuedFateAction(ctx.actorId, 'max-damage')
      const fateBackstab = rt._records.consumeQueuedFateAction(ctx.actorId, 'backstab')
      const rawWeaponClass = typeof raw.weaponClass === 'string' ? raw.weaponClass.trim().toLowerCase() : 'dagger'
      const bsWeaponClass: 'dagger' | 'sword' | 'axe' | 'blunt' | 'ranged' =
        rawWeaponClass === 'sword'
          ? 'sword'
          : rawWeaponClass === 'axe' || rawWeaponClass === 'heavy-melee'
            ? 'axe'
            : rawWeaponClass === 'mace' || rawWeaponClass === 'blunt' || rawWeaponClass === 'unarmed'
              ? 'blunt'
              : rawWeaponClass === 'ranged' || rawWeaponClass === 'bow' || rawWeaponClass === 'pistol' || rawWeaponClass === 'rifle'
                ? 'ranged'
                : 'dagger'
      const backstab = evaluateBackstab({
        attackerHiddenOrFlanking: actor.prowling || fateBackstab,
        weaponClass: bsWeaponClass,
        backstabSkillRank: Math.max(fateBackstab ? 3 : 0, actor.skills.backstab?.ranks ?? 0),
        backstabTrainingTier: trainingTierToNumber(actor.skills.backstab?.training ?? 'none'),
      })
      const keepProwlOnAttack =
        actor.skills.prowling?.training === 'master' || actor.skills.backstab?.training === 'master'
      const clientResolved = raw.clientResolved === true
      const clientHit = raw.hit !== false
      const forceCritical = typeof raw.forceCritical === 'string' ? raw.forceCritical.trim().toLowerCase() : ''
      const rollVal = fateCrit
        ? 99
        : forceCritical === 'miss' ||
            forceCritical === 'self-hit' ||
            forceCritical === 'weapon-break' ||
            forceCritical === 'fumble-knockdown'
          ? 2
          : forceCritical === 'hit' ||
              forceCritical === 'knockdown' ||
              forceCritical === 'stun' ||
              forceCritical === 'cripple'
            ? 99
            : rt._nextRoll(raw.roll)
      const baseWeaponDmg =
        typeof raw.baseDamage === 'number' && Number.isFinite(raw.baseDamage)
          ? clientResolved && !clientHit
            ? 0
            : Math.max(1, Math.trunc(raw.baseDamage))
          : 8

      // Ordinary non-fumble miss resolved by client Oracle to-hit table: spend AP, deal 0 damage, award 0 XP
      if (
        clientResolved &&
        !clientHit &&
        !fateCrit &&
        !forceCritical &&
        (raw.roll === undefined || rollVal > 5)
      ) {
        if (rt._combatScheduler.snapshot().active) {
          const requestedAp =
            typeof raw.apCost === 'number' && Number.isFinite(raw.apCost)
              ? Math.max(1, Math.min(16, Math.round(raw.apCost)))
              : 4
          const spent = rt._combatScheduler.spendAction(ctx.actorId, requestedAp, raw.allowOverreach === true)
          actor.fatiguePoints = spent.remainingFatigue
        }
        if (!keepProwlOnAttack) actor.prowling = false
        rt._syncActorFromRecords(actor)
        rt._touched = true
        const nextSnap = rt.snapshotFor(ctx.actorId, ctx.mapId)
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'called-shot',
            targetId,
            zone,
            penalty,
            hit: false,
            damage: 0,
            apRemaining: nextSnap.combat.remainingAp,
            criticalTier: 'normal',
            effect: 'miss',
            selfDamage: 0,
            selfFatigueDamage: 0,
            weaponDamagePenalty: 0,
            targetKnockedDown: false,
            targetStunned: false,
            xpAwarded: 0,
            backstab: false,
            fateUsed: false,
            snapshot: nextSnap,
          },
          audioCues: [
            {
              version: AUTHORITY_PROTOCOL_VERSION,
              category: 'sfx',
              soundId: 'sfx:swing-medium',
              sourceTile: ctx.location,
            },
          ],
        }
      }

      // Critical Miss (Fumble) Table (Arcanum.exe 4B6410): self-hit, fumble knockdown, weapon break, zero XP
      if (
        !fateCrit &&
        (rollVal <= 5 ||
          forceCritical === 'miss' ||
          forceCritical === 'self-hit' ||
          forceCritical === 'weapon-break' ||
          forceCritical === 'fumble-knockdown')
      ) {
        const fumbleKind =
          forceCritical === 'weapon-break'
            ? 'weapon-break'
            : forceCritical === 'fumble-knockdown'
              ? 'fumble-knockdown'
              : forceCritical === 'self-hit' || rollVal <= 2
                ? 'self-hit'
                : rollVal <= 4
                  ? 'fumble-knockdown'
                  : 'weapon-break'
        let selfDamage = 0
        let selfFatigueDamage = 0
        let weaponDamagePenalty = 0
        if (fumbleKind === 'self-hit' || fumbleKind === 'fumble-knockdown') {
          selfDamage = Math.max(2, Math.round(baseWeaponDmg * 0.4))
          selfFatigueDamage = fumbleKind === 'fumble-knockdown' ? 4 : 2
          actor.hitPoints = Math.max(1, actor.hitPoints - selfDamage)
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - selfFatigueDamage)
          if (actor.fatiguePoints <= 0) actor.unconscious = true
        } else if (fumbleKind === 'weapon-break') {
          weaponDamagePenalty = 25
        }
        if (rt._combatScheduler.snapshot().active) {
          rt._combatScheduler.endTurn(ctx.actorId)
          if (ctx.activePlayerIds.length <= 1) {
            let guard = 0
            while (guard++ < 16) {
              const cur = rt._combatScheduler.activeActor()
              if (!cur || cur.isPlayer) break
              rt._combatScheduler.endTurn(cur.actorId, ctx.nowMs)
            }
          }
        }
        actor.prowling = false
        rt._touched = true
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'called-shot',
            targetId,
            zone,
            penalty,
            damage: 0,
            criticalTier: 'critical-miss',
            effect: fumbleKind,
            selfDamage,
            selfFatigueDamage,
            weaponDamagePenalty,
            targetKnockedDown: false,
            targetStunned: false,
            xpAwarded: 0,
            backstab: false,
            fateUsed: false,
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [
            {
              version: AUTHORITY_PROTOCOL_VERSION,
              category: 'sfx',
              soundId: 'sfx:crit-miss',
              sourceTile: ctx.location,
            },
          ],
        }
      }

      const isCritHit =
        fateCrit ||
        rollVal >= 95 ||
        forceCritical === 'hit' ||
        forceCritical === 'knockdown' ||
        forceCritical === 'stun' ||
        forceCritical === 'cripple'
      const evaluateZoneCrit = !clientResolved ? isCritHit || zone !== 'none' : isCritHit || (zone !== 'none' && rollVal >= 85)
      const crit = evaluateZoneCrit
        ? resolveCriticalSuccess(internalZone, rollVal)
        : { kind: 'critical-success' as const, damageMultiplier: 1, effect: 'none' as const, wearPenalty: 0 }
      const critEffect =
        forceCritical === 'knockdown'
          ? 'knockdown'
          : forceCritical === 'stun'
            ? 'stunned'
            : forceCritical === 'cripple'
              ? 'crippled-limb'
              : isCritHit && crit.effect === 'none'
                ? 'double-damage'
                : crit.effect
      const critMult = clientResolved
        ? fateCrit || Boolean(forceCritical)
          ? Math.max(2, crit.damageMultiplier)
          : 1
        : isCritHit
          ? Math.max(2, crit.damageMultiplier)
          : crit.damageMultiplier
      const bsMult = clientResolved
        ? fateBackstab && backstab.eligible
          ? backstab.damageMultiplier
          : 1
        : backstab.eligible
          ? backstab.damageMultiplier
          : 1
      const dealt = Math.max(1, Math.round(baseWeaponDmg * (fateMaxDmg ? 2 : 1) * critMult * bsMult))
      if (rt._combatScheduler.snapshot().active) {
        const requestedAp =
          typeof raw.apCost === 'number' && Number.isFinite(raw.apCost)
            ? Math.max(1, Math.min(16, Math.round(raw.apCost)))
            : 4
        const spent = rt._combatScheduler.spendAction(
          ctx.actorId,
          requestedAp,
          clientResolved ? raw.allowOverreach === true : raw.allowOverreach !== false,
        )
        actor.fatiguePoints = spent.remainingFatigue
      }
      let xpAwards: Record<string, number> = {}
      if (!clientResolved) {
        const partyEntries = ctx.activePlayerIds.map(pid => ({
          actorId: pid,
          mapId: ctx.activePlayerPositions.get(pid)?.mapId ?? ctx.mapId,
          location: ctx.activePlayerPositions.get(pid)?.location ?? ctx.location,
          alive: rt.actorStates.ensureActor(pid).alive,
        }))
        xpAwards = distributeCombatXp(40, ctx.mapId, ctx.location, partyEntries)
        for (const [pid, xp] of Object.entries(xpAwards)) {
          const pRec = rt.actorStates.ensureActor(pid)
          advanceActorExperience(pRec, xp)
        }
      }
      if (!keepProwlOnAttack) actor.prowling = false
      if (!clientResolved || raw.killed === true) {
        rt._records.recordKill(ctx.actorId, targetId)
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'called-shot',
          targetId,
          zone,
          penalty,
          damage: dealt,
          criticalTier: isCritHit ? 'critical-hit' : 'normal',
          effect: critEffect,
          selfDamage: 0,
          selfFatigueDamage: 0,
          weaponDamagePenalty: 0,
          targetKnockedDown: critEffect === 'knockdown',
          targetStunned: critEffect === 'stun' || critEffect === 'stunned' || critEffect === 'head-trauma',
          xpAwarded: xpAwards[ctx.actorId] ?? 0,
          backstab: backstab.eligible,
          fateUsed: fateCrit || fateMaxDmg || fateBackstab,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: 'sfx:crit-hit',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'ranged-attack': {
      const weaponKind: RangedWeaponKind =
        raw.weaponKind === 'firearm' || raw.weaponKind === 'thrown' ? raw.weaponKind : 'bow'
      const distance =
        typeof raw.distanceTiles === 'number' && Number.isFinite(raw.distanceTiles) ? raw.distanceTiles : 6
      const skillId = weaponKind === 'firearm' ? 'firearms' : weaponKind === 'thrown' ? 'throwing' : 'bow'
      const trainingTier = trainingTierToNumber(actor.skills[skillId]?.training ?? 'none')
      const skillRanks = actor.skills[skillId]?.ranks ?? 0
      const cal = rt._worldClock.now()
      const evalRes = evaluateRangedAttack(
        {
          itemId: typeof raw.weaponId === 'string' ? raw.weaponId : `ranged-${weaponKind}`,
          kind: weaponKind,
          maxRangeTiles: 16,
          ammoPerShot: weaponKind === 'thrown' ? 0 : 1,
          ammoType: weaponKind === 'bow' ? 'arrows' : weaponKind === 'firearm' ? 'bullets' : 'none',
          minDamage: 4,
          maxDamage: 14,
          apCost: 4,
        },
        {
          baseHitChance: Math.min(95, 55 + skillRanks * 8 + ((actor.attributes.perception ?? 8) - 8) * 3),
          distanceTiles: distance,
          lightLevel: ambientLightLevelAtHour(cal.hour, false),
          targetInCover: raw.inCover === true,
          trainingTier,
          ammoAvailable: typeof raw.ammoAvailable === 'number' ? raw.ammoAvailable : 10,
          weaponBroken: raw.weaponBroken === true,
        },
      )
      if (!evalRes.allowed) {
        return {
          ok: false,
          code: evalRes.code ?? 'RANGED_REFUSED',
          message: `Ranged attack refused: ${evalRes.code}`,
        }
      }
      if (rt._combatScheduler.snapshot().active) {
        const requestedAp =
          typeof raw.apCost === 'number' && Number.isFinite(raw.apCost)
            ? Math.max(1, Math.min(16, Math.round(raw.apCost)))
            : 4
        const spent = rt._combatScheduler.spendAction(ctx.actorId, requestedAp, raw.allowOverreach !== false)
        actor.fatiguePoints = spent.remainingFatigue
      }
      const fateCrit =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-hit') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
      const fateMaxDmg = rt._records.consumeQueuedFateAction(ctx.actorId, 'max-damage')
      const shotsFired = weaponKind === 'bow' && trainingTier >= 2 ? 2 : 1
      const baseShotDmg =
        weaponKind === 'firearm'
          ? 11 + skillRanks * 2
          : weaponKind === 'bow'
            ? 8 + skillRanks * 2
            : 7 + skillRanks * 2
      const damage = Math.round(baseShotDmg * shotsFired * (fateCrit ? 2 : 1) * (fateMaxDmg ? 1.5 : 1))
      const weaponItem = actor.inventory.find(i => i.category === 'weapon')
      if (weaponItem) {
        const worn = applyItemWear(
          {
            itemId: weaponItem.id,
            condition: weaponItem.condition,
            maxCondition: weaponItem.maxCondition,
            broken: weaponItem.condition <= 0,
          },
          2,
        )
        weaponItem.condition = worn.condition
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'ranged-attack',
          evaluation: evalRes,
          shotsFired,
          damage,
          fateUsed: fateCrit || fateMaxDmg,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: weaponKind === 'firearm' ? 'sfx:gunshot' : 'sfx:bow',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'repair-item': {
      const itemId = typeof raw.itemId === 'string' ? raw.itemId : ''
      const item = actor.inventory.find(i => i.id === itemId)
      if (!item && !(typeof raw.condition === 'number' && typeof raw.maxCondition === 'number')) {
        return { ok: false, code: 'UNKNOWN_ITEM', message: 'Item not found in inventory' }
      }
      const curCond = item ? item.condition : Math.max(0, Math.trunc(Number(raw.condition)))
      const curMax = item ? item.maxCondition : Math.max(1, Math.trunc(Number(raw.maxCondition)))
      const fateRepair =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success') ||
        actor.queuedFateAction === 'critical-success'
      if (actor.queuedFateAction === 'critical-success') actor.queuedFateAction = null
      rt._syncActorFromRecords(actor)
      const repaired = fateRepair
        ? { itemId: item?.id ?? (itemId || 'retail-item'), condition: curMax, maxCondition: curMax, broken: false }
        : repairItemDurability(
            {
              itemId: item?.id ?? (itemId || 'retail-item'),
              condition: curCond,
              maxCondition: curMax,
              broken: curCond <= 0,
            },
            actor.skills.repair?.ranks ?? 0,
            trainingTierToNumber(actor.skills.repair?.training ?? 'none'),
          )
      if (item) {
        item.condition = repaired.condition
        item.maxCondition = repaired.maxCondition
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'repair-item',
          itemId: repaired.itemId,
          condition: repaired.condition,
          maxCondition: repaired.maxCondition,
          fateUsed: fateRepair,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:repair', sourceTile: ctx.location },
        ],
      }
    }

    case 'heal-target': {
      const targetId = typeof raw.targetId === 'string' ? raw.targetId : ctx.actorId
      const target = rt.actorStates.ensureActor(targetId)
      const apt = evaluateAptitudeInterference(actor.aptitude)
      const healed = applyMedicalHeal(
        {
          actorId: target.actorId,
          hp: target.hitPoints,
          maxHp: target.maxHitPoints,
          fatigue: target.fatiguePoints,
          maxFatigue: target.maxFatigue,
          poisonLevel: 0,
          alive: target.alive,
          conscious: !target.unconscious,
        },
        actor.skills.heal?.ranks ?? 0,
        trainingTierToNumber(actor.skills.heal?.training ?? 'none'),
        apt.techHealingMultiplier,
      )
      target.hitPoints = healed.vitals.hp
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'heal-target',
          targetId,
          healedHp: healed.healedHp,
          curesScars: healed.curesScars,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:heal', sourceTile: ctx.location },
        ],
      }
    }

    case 'resurrect': {
      const targetId = typeof raw.targetId === 'string' ? raw.targetId : ''
      const target = rt.actorStates.get(targetId)
      if (!target) return { ok: false, code: 'UNKNOWN_TARGET', message: 'Target actor not found' }
      const source =
        raw.source === 'scroll:resurrect' || raw.source === 'tech:reanimator' || raw.source === 'host:respawn'
          ? raw.source
          : 'spell:resurrect'
      const revived = resurrectActor(
        {
          actorId: target.actorId,
          hp: target.hitPoints,
          maxHp: target.maxHitPoints,
          fatigue: target.fatiguePoints,
          maxFatigue: target.maxFatigue,
          poisonLevel: 0,
          alive: target.alive,
          conscious: !target.unconscious,
        },
        source,
      )
      target.alive = revived.alive
      target.unconscious = !revived.conscious
      target.hitPoints = revived.hp
      target.fatiguePoints = revived.fatigue
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'resurrect',
          targetId,
          hp: target.hitPoints,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: 'sfx:resurrect',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'learn-spell': {
      const spellId = typeof raw.spellId === 'number' && Number.isSafeInteger(raw.spellId) ? raw.spellId : -1
      if (spellId < 0) return { ok: false, code: 'INVALID_SPELL', message: 'Expected integer spellId' }
      if (actor.unspentPoints < 1)
        return {
          ok: false,
          code: 'INSUFFICIENT_POINTS',
          message: 'Need at least 1 Character Point to learn a spell',
        }
      rt._magick.learnSpell(
        ctx.actorId,
        spellId,
        actor.attributes.willpower ?? 8,
        actor.attributes.intelligence ?? 8,
        raw.enforceLevelGate === true ? actor.level : undefined,
      )
      actor.unspentPoints -= 1
      actor.aptitude = Math.min(100, actor.aptitude + 5)
      rt._syncActorFromMagick(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'learn-spell',
          spellId,
          spellName: getCollegeSpell(spellId).name,
          aptitude: actor.aptitude,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:spell-learn' }],
      }
    }

    case 'cast-spell': {
      const spellId = typeof raw.spellId === 'number' && Number.isSafeInteger(raw.spellId) ? raw.spellId : -1
      if (spellId < 0) return { ok: false, code: 'INVALID_SPELL', message: 'Expected integer spellId' }
      const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : ctx.actorId
      const targetIsHumanPlayer = rt.actorStates.has(targetId) && targetId !== ctx.actorId
      const defPre = getCollegeSpell(spellId)
      if (targetIsHumanPlayer) {
        const mpSpellCheck = evaluateMultiplayerSpellTarget({
          spellName: defPre.name,
          effectCategory: defPre.effectCategory,
          multiplayerPlayerTargetAllowed: defPre.multiplayerPlayerTargetAllowed,
          casterId: ctx.actorId,
          targetId,
          sameParty: rt._partyLedger.areInSameParty(ctx.actorId, targetId),
          hostRules: rt._hostRules,
        })
        if (!mpSpellCheck.allowed) {
          return {
            ok: false,
            code: mpSpellCheck.code ?? 'PVP_SPELL_FORBIDDEN',
            message: mpSpellCheck.reason ?? `${defPre.name} cannot target player ${targetId}`,
          }
        }
      }
      const outcome = rt._magick.castSpell({
        casterActorId: ctx.actorId,
        spellId,
        casterWillpower: actor.attributes.willpower ?? 8,
        casterIntelligence: actor.attributes.intelligence ?? 8,
        casterAptitude: actor.aptitude,
        casterFatigue: actor.fatiguePoints,
        viaScroll: raw.viaScroll === true,
        targetId,
        targetIsHumanPlayer,
        targetAptitude: rt.actorStates.get(targetId)?.aptitude ?? 0,
        roll0to99: rt._nextRoll(raw.roll),
      })
      if (!outcome.succeeded) {
        return {
          ok: false,
          code: outcome.reason ?? 'CAST_FAILED',
          message: `Spell cast failed: ${outcome.reason ?? 'unknown'}`,
        }
      }
      actor.fatiguePoints = outcome.remainingFatigue
      const fateSpellBoost =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'max-damage') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-hit')
      if (fateSpellBoost) rt._syncActorFromRecords(actor)
      const def = getCollegeSpell(spellId)
      let spellDamage = 0
      let healedHp = 0
      const magickScale =
        (1 + Math.max(0, actor.aptitude) / 100 + Math.max(0, (actor.attributes.willpower ?? 8) - 8) * 0.05) *
        (fateSpellBoost ? 1.75 : 1)
      if (def.effectCategory === 'damage') {
        const baseBySpell: Record<string, number> = {
          Harm: 16,
          'Plague of Insects': 18,
          'Poison Vapours': 20,
          'Stone Throw': 22,
          'Wall of Fire': 20,
          Jolt: 22,
          'Unseen Force': 26,
          'Squall of Ice': 30,
          Fireflash: 34,
          'Bolt of Lightning': 48,
          'Quench Life': 110,
          Disintegrate: 150,
        }
        const base = baseBySpell[def.name] ?? def.tier * 14
        spellDamage = Math.max(4, Math.round(base * magickScale))
        if (targetIsHumanPlayer) {
          const targetPlayer = rt.actorStates.get(targetId)
          if (targetPlayer && targetPlayer.alive) {
            const techMr = targetPlayer.aptitude < 0 ? Math.min(95, Math.abs(targetPlayer.aptitude)) : 0
            const pvpSpellDmg = Math.max(1, spellDamage - Math.trunc((spellDamage * techMr) / 100))
            spellDamage = pvpSpellDmg
            targetPlayer.hitPoints = Math.max(0, targetPlayer.hitPoints - pvpSpellDmg)
            if (targetPlayer.hitPoints <= 0) {
              targetPlayer.alive = false
              rt._magick.dropAllMaintained(targetPlayer.actorId)
              rt._syncActorFromMagick(targetPlayer)
            }
          }
        }
      } else if (def.effectCategory === 'heal') {
        const recipient = rt.actorStates.get(targetId) ?? actor
        const baseHeal =
          def.name === 'Major Healing' ? 60 : def.name === 'Regenerate' ? 45 : def.name === 'Halt Poison' ? 12 : 22
        const prevHp = recipient.hitPoints
        recipient.hitPoints = Math.min(
          recipient.maxHitPoints,
          recipient.hitPoints + Math.round(baseHeal * magickScale),
        )
        healedHp = recipient.hitPoints - prevHp
      } else if (def.effectCategory === 'resurrect') {
        const recipient = rt.actorStates.get(targetId) ?? actor
        recipient.alive = true
        recipient.unconscious = false
        recipient.hitPoints = recipient.maxHitPoints
        recipient.fatiguePoints = Math.max(recipient.fatiguePoints, Math.ceil(recipient.maxFatigue / 2))
        healedHp = recipient.hitPoints
      } else if (def.name === 'Unlocking Cantrip' && rt._locks.has(targetId)) {
        attemptLockpick({
          lock: rt._locks.get(targetId)!,
          hasLockpicks: false,
          pickLocksSkillRank: 0,
          pickLocksTrainingTier: 0,
          viaUnlockingCantrip: true,
          roll0to99: 0,
        })
      } else if (def.name === 'Disperse Magick') {
        try {
          rt._traps.attemptDisarmTrap({
            actorId: ctx.actorId,
            trapId: targetId,
            disarmSkillRank: 0,
            disarmTrainingTier: 0,
            viaDispelMagick: true,
            roll0to99: 0,
          })
        } catch {
          /* ignore if not a trap */
        }
      }
      rt._syncActorFromMagick(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'cast-spell',
          spellId,
          spellName: def.name,
          effectCategory: def.effectCategory,
          spellDamage,
          healedHp,
          fateUsed: fateSpellBoost,
          outcome,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: `sfx:spell-${def.college}`,
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'cancel-maintained-spell': {
      const instanceId = typeof raw.instanceId === 'string' ? raw.instanceId : ''
      const cancelled = rt._magick.cancelMaintained(ctx.actorId, instanceId)
      if (!cancelled)
        return { ok: false, code: 'UNKNOWN_MAINTAINED_SPELL', message: 'Maintained spell instance not found' }
      rt._syncActorFromMagick(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'cancel-maintained-spell', instanceId, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }

    case 'identify-item': {
      const itemId = typeof raw.itemId === 'string' ? raw.itemId : ''
      const item = actor.inventory.find(i => i.id === itemId)
      if (!item) return { ok: false, code: 'UNKNOWN_ITEM', message: 'Item not found in inventory' }
      rt._magick.identifyItem(ctx.actorId, itemId)
      item.identified = true
      if (!actor.identifiedItems.includes(itemId)) actor.identifiedItems.push(itemId)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'identify-item', itemId, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }

    case 'learn-tech-degree': {
      const discipline = raw.discipline as TechDisciplineId
      if (!TECH_DISCIPLINES.includes(discipline))
        return { ok: false, code: 'INVALID_DISCIPLINE', message: 'Unknown tech discipline' }
      if (actor.unspentPoints < 1)
        return { ok: false, code: 'INSUFFICIENT_POINTS', message: 'Need 1 Character Point' }
      const nextState = learnTechDegree(
        rt._getTechState(ctx.actorId),
        discipline,
        actor.attributes.intelligence ?? 8,
      )
      rt._techStates.set(ctx.actorId, nextState)
      actor.disciplines[discipline] = nextState.degrees[discipline]
      actor.unspentPoints -= 1
      actor.aptitude = Math.max(-100, actor.aptitude - 5)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'learn-tech-degree',
          discipline,
          degree: actor.disciplines[discipline],
          aptitude: actor.aptitude,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:tech-learn' }],
      }
    }

    case 'learn-found-schematic': {
      const schematicId = typeof raw.schematicId === 'string' ? raw.schematicId.trim() : ''
      if (!schematicId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected schematicId' }
      const nextState = learnFoundSchematic(rt._getTechState(ctx.actorId), schematicId)
      rt._techStates.set(ctx.actorId, nextState)
      if (!actor.knownSchematics.includes(schematicId)) actor.knownSchematics.push(schematicId)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'learn-found-schematic',
          schematicId,
          knownSchematics: [...actor.knownSchematics],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:tech-learn' }],
      }
    }

    case 'grant-blessing': {
      const blessingId =
        typeof raw.blessingId === 'string' && raw.blessingId.trim()
          ? raw.blessingId.trim()
          : typeof raw.id === 'string' && raw.id.trim()
            ? raw.id.trim()
            : ''
      const blessingName = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : blessingId
      if (!blessingId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected blessingId' }
      const kind: 'blessing' | 'curse' = raw.kind === 'curse' ? 'curse' : 'blessing'
      const existingSnap = rt._records.snapshotActor(ctx.actorId)
      const revertRecord = (recId: string) => {
        const found = existingSnap.blessingsAndCurses.find(b => b.id === recId)
        if (!found) return
        for (const [attr, delta] of Object.entries(found.attributeDeltas)) {
          if (typeof delta === 'number' && delta !== 0) {
            actor.attributes[attr] = Math.max(1, (actor.attributes[attr] ?? 8) - delta)
          }
        }
        for (const [sk, delta] of Object.entries(found.skillDeltas)) {
          if (typeof delta === 'number' && delta !== 0) {
            const cur = actor.skills[sk] ?? { ranks: 0, training: 'none' }
            actor.skills[sk] = { ranks: clampInt(cur.ranks - delta, 0, 5), training: cur.training }
          }
        }
        rt._records.removeBlessingOrCurse(ctx.actorId, recId)
      }
      if (Array.isArray(raw.removeIds)) {
        for (const remId of raw.removeIds) {
          if (typeof remId === 'string' && remId) revertRecord(remId)
        }
      }
      const alreadyHad = existingSnap.blessingsAndCurses.some(b => b.id === blessingId)
      revertRecord(blessingId)

      const attributeDeltas: Partial<Record<AttributeId, number>> = {}
      if (raw.attributeDeltas && typeof raw.attributeDeltas === 'object') {
        for (const [k, v] of Object.entries(raw.attributeDeltas as Record<string, unknown>)) {
          if (
            (ATTRIBUTE_IDS as readonly string[]).includes(k) &&
            typeof v === 'number' &&
            Number.isFinite(v) &&
            v !== 0
          ) {
            const d = Math.trunc(v)
            attributeDeltas[k as AttributeId] = d
            actor.attributes[k] = Math.max(1, (actor.attributes[k] ?? 8) + d)
          }
        }
      }
      const skillDeltas: Partial<Record<CharacterSkillId, number>> = {}
      if (raw.skillDeltas && typeof raw.skillDeltas === 'object') {
        for (const [k, v] of Object.entries(raw.skillDeltas as Record<string, unknown>)) {
          if (
            (CHARACTER_SKILL_IDS as readonly string[]).includes(k) &&
            typeof v === 'number' &&
            Number.isFinite(v) &&
            v !== 0
          ) {
            const d = Math.trunc(v)
            skillDeltas[k as CharacterSkillId] = d
            const cur = actor.skills[k] ?? { ranks: 0, training: 'none' }
            actor.skills[k] = { ranks: clampInt(cur.ranks + d, 0, 5), training: cur.training }
          }
        }
      }
      if (!alreadyHad) {
        const hpDelta =
          typeof raw.maxHpDelta === 'number' && Number.isFinite(raw.maxHpDelta) ? Math.trunc(raw.maxHpDelta) : 0
        const ftDelta =
          typeof raw.maxFatigueDelta === 'number' && Number.isFinite(raw.maxFatigueDelta)
            ? Math.trunc(raw.maxFatigueDelta)
            : 0
        if (hpDelta !== 0) {
          actor.bonusMaxHp = (actor.bonusMaxHp ?? 0) + hpDelta
          actor.maxHitPoints = Math.max(1, actor.maxHitPoints + hpDelta)
          actor.hitPoints = Math.max(1, Math.min(actor.maxHitPoints, actor.hitPoints + Math.max(0, hpDelta)))
        }
        if (ftDelta !== 0) {
          actor.bonusMaxFatigue = (actor.bonusMaxFatigue ?? 0) + ftDelta
          actor.maxFatigue = Math.max(1, actor.maxFatigue + ftDelta)
          actor.fatiguePoints = Math.max(0, Math.min(actor.maxFatigue, actor.fatiguePoints + Math.max(0, ftDelta)))
        }
      }
      rt._records.grantBlessingOrCurse(ctx.actorId, {
        id: blessingId,
        name: blessingName,
        kind,
        bypassesResistance: true,
        attributeDeltas,
        skillDeltas,
      })
      if (blessingId === 'god:velorien') {
        rt._records.awardFatePoint(ctx.actorId, 'deed:velorien-blessing')
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'grant-blessing',
          id: blessingId,
          name: blessingName,
          blessings: [...actor.blessings],
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:fate' }],
      }
    }

    case 'craft-beta-schematic': {
      const schematicId = typeof raw.schematicId === 'string' ? raw.schematicId : ''
      if (!schematicId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected schematicId' }
      let techState = rt._getTechState(ctx.actorId)
      if (raw.learnFoundFirst === true) {
        techState = learnFoundSchematic(techState, schematicId)
        rt._techStates.set(ctx.actorId, techState)
        if (!actor.knownSchematics.includes(schematicId)) actor.knownSchematics.push(schematicId)
      }
      const inventoryIds = actor.inventory.map(i => i.name)
      if (Array.isArray(raw.grantComponents)) {
        for (const c of raw.grantComponents) {
          if (typeof c === 'string') inventoryIds.push(c)
        }
      }
      const manualBonuses: Partial<Record<TechDisciplineId, number>> = {}
      if (raw.manualBonus && typeof raw.manualBonus === 'number') {
        for (const d of TECH_DISCIPLINES) manualBonuses[d] = raw.manualBonus
      }
      const crafted = craftSchematicAtomically({
        schematicId,
        techState,
        inventoryItemIds: inventoryIds,
        manualBonuses,
      })
      const scaledQuantity = computeEnhancedCraftedBatchQuantity(
        crafted.outputQuantity,
        `${schematicId} ${crafted.outputItemId}`,
        actor.aptitude,
        rt._hostRules.ruleset,
      )
      actor.inventory.push({
        id: `crafted-${crafted.outputItemId}-${rt._rollCounter++}`,
        name: crafted.outputItemId,
        category: 'tech',
        quantity: scaledQuantity,
        condition: 100,
        maxCondition: 100,
        weight: 10,
        baseValue: 80,
        identified: true,
      })
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'craft-beta-schematic',
          schematicId,
          outputItemId: crafted.outputItemId,
          quantity: scaledQuantity,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:craft', sourceTile: ctx.location },
        ],
      }
    }

    case 'merchant-service': {
      if (raw.service === 'newspaper') {
        const fee = 2
        if (actor.gold < fee) {
          return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${fee} gold to buy The Tarantian` }
        }
        actor.gold -= fee
        rt._touched = true
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'merchant-service',
            service: 'newspaper',
            feePaid: fee,
            remainingGold: actor.gold,
            snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
          },
          audioCues: [
            { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
          ],
        }
      }
      const service =
        raw.service === 'repair' || raw.service === 'identify' || raw.service === 'heal' ? raw.service : null
      if (!service)
        return { ok: false, code: 'INVALID_COMMAND', message: 'Expected service: repair, identify, heal, or newspaper' }
      const fee = service === 'repair' ? 40 : service === 'identify' ? 100 : 50
      const paid = payMerchantService({ service, baseFeeGold: fee, playerGold: actor.gold })
      actor.gold = paid.remainingGold
      if (service === 'heal') actor.hitPoints = actor.maxHitPoints
      if (service === 'repair' && typeof raw.itemId === 'string') {
        const item = actor.inventory.find(i => i.id === raw.itemId)
        if (item) item.condition = item.maxCondition
      }
      if (service === 'identify' && typeof raw.itemId === 'string') {
        const item = actor.inventory.find(i => i.id === raw.itemId)
        if (item) item.identified = true
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'merchant-service',
          service,
          feePaid: paid.feePaid,
          remainingGold: actor.gold,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
        ],
      }
    }

    case 'gamble': {
      const merchantId =
        typeof raw.merchantId === 'string' && rt._merchants.has(raw.merchantId)
          ? raw.merchantId
          : 'default-merchant'
      let merchant = rt._merchants.get(merchantId) ?? rt._merchants.values().next().value
      if (!merchant) {
        merchant = {
          merchantId: 'default-merchant',
          name: 'Tavern Gambler',
          acceptedCategories: ['weapon', 'armor', 'clothing', 'supply', 'magick', 'tech', 'junk'],
          openHour: 0,
          closeHour: 24,
          gold: 1000,
          lastRestockDay: 1,
          stock: new Map(),
        }
        rt._merchants.set('default-merchant', merchant)
      }
      const wagerGold = typeof raw.wagerGold === 'number' ? raw.wagerGold : 0
      const targetItemId = typeof raw.targetItemId === 'string' ? raw.targetItemId : undefined
      const outcome = resolveGamblingWager({
        merchant,
        wagerGold,
        playerGold: actor.gold,
        gamblingSkillRank: actor.skills.gambling?.ranks ?? 0,
        gamblingTrainingTier: trainingTierToNumber(actor.skills.gambling?.training ?? 'none'),
        targetItemId,
        roll0to99: rt._nextRoll(raw.roll),
      })
      actor.gold = Math.max(0, actor.gold + outcome.goldDelta)
      if (outcome.wonItemId) {
        actor.inventory.push({
          id: `won-${outcome.wonItemId}-${rt._rollCounter++}`,
          name: outcome.wonItemId,
          category: 'magick',
          quantity: 1,
          condition: 100,
          maxCondition: 100,
          weight: 2,
          baseValue: 250,
          identified: false,
        })
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'gamble',
          outcome,
          remainingGold: actor.gold,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: outcome.won ? 'sfx:gold' : 'sfx:fail',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'lockpick': {
      const targetId = typeof raw.targetId === 'string' && raw.targetId ? raw.targetId : 'workshop-chest'
      let lock = rt._locks.get(targetId)
      if (!lock) {
        const diff =
          typeof raw.difficulty === 'number' && Number.isFinite(raw.difficulty)
            ? Math.max(0, Math.trunc(raw.difficulty))
            : 20
        lock = {
          targetId,
          difficulty: diff,
          keyId: typeof raw.keyId === 'number' ? raw.keyId : null,
          locked: true,
          jammed: false,
        }
        rt._locks.set(targetId, lock)
      }
      const fateLock =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'lockpick') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
      const outcome = attemptLockpick({
        lock,
        hasLockpicks: fateLock ? true : raw.hasLockpicks !== false,
        pickLocksSkillRank: actor.skills['pick-locks']?.ranks ?? actor.skills.pick_locks?.ranks ?? 0,
        pickLocksTrainingTier: trainingTierToNumber(
          actor.skills['pick-locks']?.training ?? actor.skills.pick_locks?.training ?? 'none',
        ),
        keyringKeyIds: Array.isArray(raw.keyringKeyIds) ? (raw.keyringKeyIds as number[]) : undefined,
        viaUnlockingCantrip: raw.viaUnlockingCantrip === true || fateLock,
        roll0to99: fateLock ? 1 : rt._nextRoll(raw.roll),
      })
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'lockpick',
          targetId,
          outcome,
          fateUsed: fateLock,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: outcome.unlocked ? 'sfx:unlock' : 'sfx:lock-fail',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'toggle-prowl': {
      const desired = typeof raw.enabled === 'boolean' ? raw.enabled : !actor.prowling
      const fateProwl =
        desired &&
        (rt._records.consumeQueuedFateAction(ctx.actorId, 'prowl') ||
          rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success'))
      if (!desired) {
        actor.prowling = false
      } else if (
        fateProwl ||
        raw.hostileNearby === false ||
        (typeof raw.observerPerception === 'number' && raw.observerPerception <= 0)
      ) {
        actor.prowling = true
      } else {
        const cal = rt._worldClock.now()
        const check = evaluateProwlingDetection({
          prowlingSkillRank: actor.skills.prowling?.ranks ?? 0,
          prowlingTrainingTier: trainingTierToNumber(actor.skills.prowling?.training ?? 'none'),
          lightLevel: ambientLightLevelAtHour(cal.hour, false),
          armorNoisePenalty: 0,
          moving: false,
          observerPerception: typeof raw.observerPerception === 'number' ? raw.observerPerception : 8,
          unstealthedFollowerNearby: raw.unstealthedFollowerNearby === true,
          roll0to99: rt._nextRoll(raw.roll),
        })
        actor.prowling = check.hidden
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'toggle-prowl',
          prowling: actor.prowling,
          fateUsed: fateProwl,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'pickpocket': {
      const action = raw.action === 'plant' ? 'plant' : 'steal'
      const fatePick =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'pickpocket') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
      const outcome = fatePick
        ? { succeeded: true, caught: false, criticalFailure: false, effectiveChance: 100 }
        : attemptPickpocketOrPlant({
            action,
            itemWeightStone: typeof raw.itemWeightStone === 'number' ? raw.itemWeightStone : 5,
            itemEquipped: raw.itemEquipped === true,
            itemIsArmor: raw.itemIsArmor === true,
            pickPocketSkillRank: actor.skills['pick-pocket']?.ranks ?? actor.skills.pickpocket?.ranks ?? 0,
            pickPocketTrainingTier: trainingTierToNumber(
              actor.skills['pick-pocket']?.training ?? actor.skills.pickpocket?.training ?? 'none',
            ),
            targetPerception: typeof raw.targetPerception === 'number' ? raw.targetPerception : 8,
            roll0to99: rt._nextRoll(raw.roll),
          })
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'pickpocket',
          action,
          outcome,
          fateUsed: fatePick,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'spot-traps': {
      const trapIds = typeof raw.trapId === 'string' && raw.trapId ? [raw.trapId] : ['trap-mech-1', 'trap-magic-1']
      if (typeof raw.trapId === 'string' && raw.trapId && typeof raw.difficulty === 'number') {
        rt._traps.registerTrap({
          trapId: raw.trapId,
          mapId: ctx.mapId,
          location: ctx.location,
          kind: raw.trapKind === 'magickal' ? 'magickal' : 'mechanical',
          difficulty: Math.max(1, Math.trunc(raw.difficulty)),
          damage: typeof raw.damage === 'number' ? Math.max(1, Math.trunc(raw.damage)) : 12,
        })
      }
      const spottedNow: string[] = []
      for (const trapId of trapIds) {
        const spotted = rt._traps.attemptSpotTrap(
          ctx.actorId,
          trapId,
          actor.skills['spot-trap']?.ranks ?? actor.skills.spot_trap?.ranks ?? 0,
          trainingTierToNumber(actor.skills['spot-trap']?.training ?? actor.skills.spot_trap?.training ?? 'none'),
          rt._nextRoll(raw.roll),
        )
        if (spotted) spottedNow.push(trapId)
      }
      rt._touched = true
      return {
        ok: true,
        mutated: spottedNow.length > 0,
        result: { kind: 'spot-traps', spottedNow, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }

    case 'disarm-trap': {
      const trapId = typeof raw.trapId === 'string' ? raw.trapId : ''
      if (trapId && typeof raw.difficulty === 'number') {
        rt._traps.registerTrap({
          trapId,
          mapId: ctx.mapId,
          location: ctx.location,
          kind: raw.trapKind === 'magickal' ? 'magickal' : 'mechanical',
          difficulty: Math.max(1, Math.trunc(raw.difficulty)),
          damage: typeof raw.damage === 'number' ? Math.max(1, Math.trunc(raw.damage)) : 12,
        })
      }
      const fateDisarm =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'disarm-trap') ||
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success')
      const outcome = rt._traps.attemptDisarmTrap({
        actorId: ctx.actorId,
        trapId,
        disarmSkillRank: actor.skills['disarm-traps']?.ranks ?? actor.skills.disarm_traps?.ranks ?? 0,
        disarmTrainingTier: trainingTierToNumber(
          actor.skills['disarm-traps']?.training ?? actor.skills.disarm_traps?.training ?? 'none',
        ),
        viaDispelMagick: raw.viaDispelMagick === true || fateDisarm,
        roll0to99: fateDisarm ? 1 : rt._nextRoll(raw.roll),
      })
      if (outcome.triggered) {
        actor.hitPoints = Math.max(0, actor.hitPoints - outcome.damageDealt)
        if (actor.hitPoints <= 0) actor.alive = false
      }
      rt._syncActorFromRecords(actor)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'disarm-trap',
          trapId,
          outcome,
          fateUsed: fateDisarm,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: outcome.triggered ? 'sfx:trap-boom' : 'sfx:unlock',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'rest': {
      const kind =
        raw.kind === '1-hour' ||
        raw.kind === '2-hours' ||
        raw.kind === '4-hours' ||
        raw.kind === '8-hours' ||
        raw.kind === 'until-healed' ||
        raw.kind === 'until-morning' ||
        raw.kind === 'until-evening' ||
        raw.kind === 'inn-bed'
          ? (raw.kind as RestActionKind)
          : '1-hour'
      const healRate = Math.max(1, Math.min(6, Math.trunc(((actor.attributes.constitution ?? 8) + 1) / 3)))
      const hpNeedHours = actor.maxHitPoints > actor.hitPoints ? Math.ceil((actor.maxHitPoints - actor.hitPoints) / healRate) : 0
      const ftNeedHours = actor.maxFatigue > actor.fatiguePoints ? Math.ceil((actor.maxFatigue - actor.fatiguePoints) / (healRate * 3)) : 0
      const derivedHealHours = Math.max(1, hpNeedHours, ftNeedHours)
      const hoursOverride =
        typeof raw.hoursOverride === 'number' && Number.isFinite(raw.hoursOverride) && raw.hoursOverride >= 1
          ? Math.round(raw.hoursOverride)
          : kind === 'until-healed'
            ? derivedHealHours
            : undefined
      const missingRatio =
        actor.maxHitPoints > 0 ? Math.max(0, (actor.maxHitPoints - actor.hitPoints) / actor.maxHitPoints) : 0
      const res = rt._worldClock.requestRest({
        actorId: ctx.actorId,
        kind,
        affectedPlayerActorIds: ctx.activePlayerIds,
        hostilesNearby: raw.hostileWithinRange === true,
        missingHpRatio: missingRatio,
        ...(hoursOverride !== undefined ? { hoursOverride } : {}),
      })
      if (res.executed) {
        rt._pendingRestProposalId = null
        rt._pendingRestReadyActors.clear()
        const explicitHp = typeof raw.hpHealed === 'number' && Number.isFinite(raw.hpHealed) ? Math.max(0, Math.round(raw.hpHealed)) : null
        const explicitFt = typeof raw.fatigueHealed === 'number' && Number.isFinite(raw.fatigueHealed) ? Math.max(0, Math.round(raw.fatigueHealed)) : null
        const innMult = kind === 'inn-bed' ? 2 : 1
        for (const pid of ctx.activePlayerIds) {
          const member = rt.actorStates.ensureActor(pid)
          if (member.alive) {
            const mRate = Math.max(1, Math.min(6, Math.trunc(((member.attributes.constitution ?? 8) + 1) / 3)))
            const defaultHp = kind === 'until-healed' ? member.maxHitPoints : mRate * res.hoursAdvanced * innMult
            const defaultFt = kind === 'until-healed' ? member.maxFatigue : mRate * 3 * res.hoursAdvanced * innMult
            member.hitPoints = Math.min(member.maxHitPoints, member.hitPoints + (explicitHp ?? defaultHp))
            member.fatiguePoints = Math.min(member.maxFatigue, member.fatiguePoints + (explicitFt ?? defaultFt))
            if (member.fatiguePoints >= 5) member.unconscious = false
          }
        }
      } else if (res.proposalId) {
        rt._pendingRestProposalId = res.proposalId
        rt._pendingRestReadyActors = new Set([ctx.actorId])
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'rest',
          executed: res.executed,
          hoursAdvanced: res.hoursAdvanced,
          proposalId: res.proposalId,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'rest-ready': {
      const proposalId = typeof raw.proposalId === 'string' ? raw.proposalId : (rt._pendingRestProposalId ?? '')
      if (!proposalId)
        return { ok: false, code: 'NO_PENDING_REST', message: 'No co-op rest proposal is currently active' }
      const res = rt._worldClock.confirmCoopRest(proposalId, ctx.actorId)
      rt._pendingRestReadyActors.add(ctx.actorId)
      if (res.executed) {
        rt._pendingRestProposalId = null
        rt._pendingRestReadyActors.clear()
        for (const pid of ctx.activePlayerIds) {
          const member = rt.actorStates.ensureActor(pid)
          if (member.alive) {
            member.hitPoints = member.maxHitPoints
            member.fatiguePoints = member.maxFatigue
          }
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'rest-ready',
          executed: res.executed,
          hoursAdvanced: res.hoursAdvanced,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'overland-travel': {
      if (raw.submapTransition === true) {
        const targetMapId =
          typeof raw.targetMapId === 'string' && raw.targetMapId.trim() ? raw.targetMapId.trim() : ctx.mapId
        const hasTile =
          typeof raw.tileX === 'number' &&
          Number.isFinite(raw.tileX) &&
          typeof raw.tileY === 'number' &&
          Number.isFinite(raw.tileY)
        const tx = hasTile ? Math.trunc(raw.tileX as number) : ctx.location[0]
        const ty = hasTile ? Math.trunc(raw.tileY as number) : ctx.location[1]
        rt._touched = true
        return {
          ok: true,
          mutated: true,
          result: {
            kind: 'overland-travel',
            submapTransition: true,
            destinationId: rt._currentOverlandId,
            snapshot: rt.snapshotFor(ctx.actorId, targetMapId),
          },
          audioCues: [],
          requestedTransition: {
            destinationLocationId: rt._currentOverlandId,
            targetMapId,
            sectorX: Math.floor(tx / 64),
            sectorY: Math.floor(ty / 64),
            tileX: tx,
            tileY: ty,
          },
        }
      }
      const destinationId = typeof raw.destinationId === 'string' ? raw.destinationId : ''
      if (!destinationId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected destinationId' }
      if (raw.discoverFirst === true) {
        for (const pid of ctx.activePlayerIds) rt._overland.discoverLocation(pid, destinationId)
      }
      const journey = rt._overland.planOverlandJourney({
        actorId: ctx.actorId,
        fromLocationId: rt._currentOverlandId,
        toLocationId: destinationId,
        encounterRoll0to99: rt._nextRoll(raw.roll),
      })
      rt._currentOverlandId = destinationId
      const effectiveHours =
        typeof raw.travelHoursOverride === 'number' && Number.isFinite(raw.travelHoursOverride)
          ? Math.max(0, Math.round(raw.travelHoursOverride))
          : journey.travelHours
      // In singleplayer (1 active player), overland travel advances the world clock.
      // In multiplayer (>1 connected players), keep the shared server clock continuous
      // so one player's travel does not warp day/night lighting or shop locks for others.
      if (ctx.activePlayerIds.length <= 1) {
        rt._worldClock.advanceMinutes(Math.round(effectiveHours * 60))
      }
      const hpRecovered =
        typeof raw.hpRecovered === 'number' && Number.isFinite(raw.hpRecovered) ? Math.max(0, Math.round(raw.hpRecovered)) : 0
      const fatigueDelta =
        typeof raw.fatigueDelta === 'number' && Number.isFinite(raw.fatigueDelta) ? Math.round(raw.fatigueDelta) : 0
      if (hpRecovered !== 0 || fatigueDelta !== 0) {
        for (const pid of ctx.activePlayerIds) {
          const member = rt.actorStates.ensureActor(pid)
          if (member.alive) {
            if (hpRecovered > 0) member.hitPoints = Math.min(member.maxHitPoints, member.hitPoints + hpRecovered)
            if (fatigueDelta !== 0) {
              member.fatiguePoints = Math.max(1, Math.min(member.maxFatigue, member.fatiguePoints + fatigueDelta))
            }
          }
        }
      }
      for (const pid of ctx.activePlayerIds) {
        rt._overland.discoverLocation(pid, destinationId)
      }
      if (raw.triggerEncounter === true) {
        const loc = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === destinationId)
        const terrain = (
          loc?.terrain === 'road' || loc?.terrain === 'forest' || loc?.terrain === 'mountains'
            ? loc.terrain
            : 'plains'
        ) as 'road' | 'plains' | 'forest' | 'mountains'
        const tpl = rt._npcAi.selectRandomEncounter(terrain)
        rt._activeEncounter = Object.freeze({
          id: tpl.id,
          terrain: tpl.terrain,
          title: tpl.name,
          enemies: Object.freeze(
            tpl.enemies.map((e, i) =>
              Object.freeze({
                id: `${tpl.id}:enemy:${i + 1}`,
                name: e.name,
                hp: e.maxHp,
                maxHp: e.maxHp,
              }),
            ),
          ),
        })
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'overland-travel',
          destinationId,
          journey,
          activeEncounter: rt._activeEncounter,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: `music:${destinationId}` }],
        ...(raw.pauseForEncounter === true
          ? {}
          : {
              requestedTransition: {
                destinationLocationId: destinationId,
                targetMapId:
                  typeof raw.targetMapId === 'string' && raw.targetMapId
                    ? raw.targetMapId
                    : journey.destination.mapId,
                sectorX:
                  typeof raw.tileX === 'number' && Number.isFinite(raw.tileX)
                    ? Math.floor(raw.tileX / 64)
                    : journey.destination.x,
                sectorY:
                  typeof raw.tileY === 'number' && Number.isFinite(raw.tileY)
                    ? Math.floor(raw.tileY / 64)
                    : journey.destination.y,
                ...(typeof raw.tileX === 'number' &&
                Number.isFinite(raw.tileX) &&
                typeof raw.tileY === 'number' &&
                Number.isFinite(raw.tileY)
                  ? { tileX: Math.trunc(raw.tileX), tileY: Math.trunc(raw.tileY) }
                  : {}),
              },
            }),
      }
    }

    case 'coop-dialogue-open': {
      const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
      if (!npcId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected npcId' }
      const observers = ctx.activePlayerIds.filter(pid => pid !== ctx.actorId)
      const convo = rt._coopDialogue.openConversation({
        npcId,
        speakerActorId: ctx.actorId,
        speakerIntelligence: actor.attributes.intelligence ?? 8,
        nearbyObserverActorIds: observers,
        nowMs: ctx.nowMs,
      })
      const obsList = [...convo.observers]
      const prompt = typeof raw.prompt === 'string' && raw.prompt.trim() ? raw.prompt.trim() : null
      const options = Array.isArray(raw.options)
        ? raw.options.filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
        : []
      let pendingVote: {
        branchId: string
        prompt: string
        options: string[]
        votes: Record<string, string>
      } | null = null
      if (prompt && options.length > 0) {
        const branchId = typeof raw.branchId === 'string' && raw.branchId ? raw.branchId : 'dialogue-branch-1'
        rt._coopDialogue.startMajorBranchVote({
          npcId,
          speakerActorId: convo.speakerActorId,
          branchId,
          choices: options,
          timeoutMs: 30000,
          nowMs: ctx.nowMs,
        })
        pendingVote = { branchId, prompt, options, votes: {} }
      }
      rt._dialogueSessions.set(npcId, {
        npcId,
        speakerActorId: convo.speakerActorId,
        observerActorIds: obsList,
        lowIntelligence: rt._coopDialogue.isLowIntelligenceSpeaker(npcId),
        pendingVote,
      })
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'coop-dialogue-open',
          npcId,
          lowIntelligence: rt._coopDialogue.isLowIntelligenceSpeaker(npcId),
          observerActorIds: obsList,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'voice',
            soundId: `voice:${npcId}:greet`,
            sourceTile: ctx.location,
            interruptVoice: true,
          },
        ],
      }
    }

    case 'coop-dialogue-vote': {
      const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
      const choiceId = typeof raw.choiceId === 'string' && raw.choiceId ? raw.choiceId : ''
      if (!npcId || !choiceId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected npcId and choiceId' }
      const session = rt._dialogueSessions.get(npcId)
      if (!session) return { ok: false, code: 'NO_CONVERSATION', message: 'No active conversation with that NPC' }
      if (!session.pendingVote) {
        const branchId = typeof raw.branchId === 'string' && raw.branchId ? raw.branchId : 'major-branch'
        const options =
          Array.isArray(raw.options) && raw.options.every(o => typeof o === 'string')
            ? (raw.options as string[])
            : [choiceId, 'decline']
        rt._coopDialogue.startMajorBranchVote({
          npcId,
          speakerActorId: session.speakerActorId,
          branchId,
          choices: options,
          timeoutMs: 30000,
          nowMs: ctx.nowMs,
        })
        session.pendingVote = {
          branchId,
          prompt: typeof raw.prompt === 'string' ? raw.prompt : 'Party decision',
          options,
          votes: {},
        }
      }
      const voteResult = rt._coopDialogue.castBranchVote(npcId, ctx.actorId, choiceId, ctx.nowMs)
      session.pendingVote.votes[ctx.actorId] = choiceId
      if (voteResult.resolved) session.pendingVote = null
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'coop-dialogue-vote',
          npcId,
          resolved: voteResult.resolved,
          winningChoice: voteResult.winningChoice,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'coop-dialogue-close': {
      const npcId = typeof raw.npcId === 'string' && raw.npcId ? raw.npcId : ''
      const closed = rt._coopDialogue.closeConversation(npcId, ctx.actorId)
      if (closed) rt._dialogueSessions.delete(npcId)
      rt._touched = true
      return {
        ok: true,
        mutated: closed,
        result: { kind: 'coop-dialogue-close', npcId, closed, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }

    case 'update-shared-quest': {
      const questId = typeof raw.questId === 'string' && raw.questId ? raw.questId : ''
      const title = typeof raw.title === 'string' && raw.title ? raw.title : questId
      const status = raw.status === 'completed' || raw.status === 'failed' ? raw.status : 'accepted'
      if (!questId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected questId' }
      const rewardXp = typeof raw.rewardXp === 'number' && raw.rewardXp > 0 ? raw.rewardXp : 0
      const cal = rt._worldClock.now()
      const updated = rt._coopDialogue.setQuestStatus({
        questId,
        title,
        status,
        actorId: ctx.actorId,
        day: cal.day,
        hour: cal.hour,
      })
      const awardedXpNow = updated.grantRewardNow ? rewardXp : 0
      let callerLevelsGained = 0
      let callerPointsAwarded = 0
      let callerNewLevel = rt.actorStates.ensureActor(ctx.actorId).level
      if (awardedXpNow > 0) {
        const recipients = ctx.activePlayerIds.length > 0 ? ctx.activePlayerIds : [ctx.actorId]
        for (const pid of recipients) {
          const targetActor = rt.actorStates.ensureActor(pid)
          const lvRes = advanceActorExperience(targetActor, awardedXpNow)
          if (pid === ctx.actorId) {
            callerLevelsGained = lvRes.levelsGained
            callerPointsAwarded = lvRes.pointsAwarded
            callerNewLevel = lvRes.newLevel
          }
          const followers = rt._partyFollowers.get(pid) ?? []
          for (const f of followers) {
            const fKey = `${pid}:${f.name.toLowerCase()}`
            const prog = rt._followerProgression.get(fKey) ?? {
              name: f.name,
              scheme: 'Companion',
              level: 1,
              xp: 0,
              maxHp: 32,
              upgrades: [],
            }
            const prevLv = prog.level
            prog.xp += awardedXpNow
            while (
              prog.level < MAX_ARCANUM_CHARACTER_LEVEL &&
              prog.xp >= getArcanumLevelXpThreshold(prog.level + 1)
            ) {
              prog.level += 1
              prog.maxHp += 5
              prog.upgrades.push(`Lv ${prog.level}: Quest Progression`)
            }
            if (prog.level > prevLv || rt._followerProgression.has(fKey)) {
              rt._followerProgression.set(fKey, prog)
            }
          }
        }
      }
      rt._sharedQuests.set(questId, {
        id: questId,
        title,
        status: status === 'accepted' ? 'active' : status,
        rewardClaimed: updated.record.rewardClaimed,
      })
      rt._touched = true
      const questAudioCues: { version: typeof AUTHORITY_PROTOCOL_VERSION; category: 'ui' | 'sfx'; soundId: string }[] = [
        { version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:quest' },
      ]
      if (callerLevelsGained > 0) {
        questAudioCues.push({ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:levelup' })
      }
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'update-shared-quest',
          questId,
          status,
          awardedXpNow,
          levelsGained: callerLevelsGained,
          pointsAwarded: callerPointsAwarded,
          newLevel: callerNewLevel,
          rewardClaimed: updated.record.rewardClaimed,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: questAudioCues,
      }
    }

    case 'trigger-ending': {
      const endingId = typeof raw.endingId === 'string' && raw.endingId ? raw.endingId : 'ending-living-one'
      const title = typeof raw.title === 'string' && raw.title ? raw.title : 'The Age of Legends'
      const rawSlides =
        Array.isArray(raw.slides) && raw.slides.length > 0
          ? raw.slides.filter((s): s is string => typeof s === 'string')
          : [
              'Shrouded Hills prospered after the bridge was secured.',
              'Tarant entered a new era of industry and debate.',
              'Kerghan fell in the Void, and Arcanum endured.',
            ]
      rt._coopDialogue.triggerCampaignEnding(endingId, 'victory', rawSlides)
      rt._epilogue = Object.freeze({
        endingId,
        title,
        slides: Object.freeze(
          rawSlides.map((text, idx) =>
            Object.freeze({
              id: `slide-${idx + 1}`,
              heading: `Epilogue ${idx + 1}`,
              text,
            }),
          ),
        ),
      })
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'trigger-ending',
          epilogue: rt._epilogue,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        epilogue: rt._epilogue,
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'music', soundId: 'music:epilogue' }],
      }
    }

    case 'npc-attack': {
      const targetNpcId = typeof raw.targetNpcId === 'string' && raw.targetNpcId ? raw.targetNpcId : ''
      if (!targetNpcId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected targetNpcId' }
      if (!rt._npcAi.getNpc(targetNpcId) && typeof raw.registerName === 'string' && raw.registerName) {
        rt._npcAi.registerNpc({
          npcId: targetNpcId,
          name: raw.registerName,
          mapId: ctx.mapId,
          location: [ctx.location[0] + 1, ctx.location[1]],
          dayStandpoint: [ctx.location[0] + 1, ctx.location[1]],
          nightStandpoint: [ctx.location[0] + 1, ctx.location[1]],
          isShopkeeper: false,
          openHour: 0,
          closeHour: 24,
          sightRangeTiles: 10,
          hasRangedWeapon: false,
          fleeHpRatio: 0.15,
          xpReward: typeof raw.xpReward === 'number' && raw.xpReward > 0 ? Math.trunc(raw.xpReward) : 80,
          hostile: true,
          maxHp: typeof raw.maxHp === 'number' && raw.maxHp > 0 ? Math.trunc(raw.maxHp) : 30,
          loot: [{ itemId: `${targetNpcId}:trophy`, name: `${raw.registerName} Pouch` }],
        })
      }
      const baseDmg =
        typeof raw.damage === 'number' && Number.isFinite(raw.damage) && raw.damage > 0
          ? Math.trunc(raw.damage)
          : Math.max(4, Math.trunc((actor.attributes.strength ?? 8) + (actor.skills.melee?.ranks ?? 0) * 3))
      const partyPoses = ctx.activePlayerIds.map(pid => {
        const pos = ctx.activePlayerPositions.get(pid) ?? { mapId: ctx.mapId, location: ctx.location }
        const rec = rt.actorStates.ensureActor(pid)
        return { actorId: pid, mapId: pos.mapId, location: pos.location, alive: rec.alive }
      })
      const hit = rt._npcAi.damageNpc(targetNpcId, baseDmg, partyPoses)
      if (hit.killedNow) {
        for (const [pid, xp] of Object.entries(hit.xpAwards)) {
          advanceActorExperience(rt.actorStates.ensureActor(pid), xp)
        }
        rt._records.recordKill(ctx.actorId, targetNpcId)
      }
      const cal = rt._worldClock.now()
      const aiActions = rt._npcAi.tickAgenda(
        cal.hour,
        partyPoses.map(p => ({ ...p, prowling: rt.actorStates.ensureActor(p.actorId).prowling })),
      )
      for (const act of aiActions) rt._npcActivities.set(act.npcId, act.kind)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'npc-attack',
          targetNpcId,
          damage: baseDmg,
          npcHp: hit.npcHp,
          killedNow: hit.killedNow,
          xpAwards: hit.xpAwards,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: hit.killedNow ? 'sfx:npc-death' : 'sfx:melee-hit',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'loot-corpse': {
      const corpseId = typeof raw.corpseId === 'string' && raw.corpseId ? raw.corpseId : ''
      if (!corpseId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected corpseId' }
      const npc = rt._npcAi.getNpc(corpseId)
      const itemId = typeof raw.itemId === 'string' && raw.itemId ? raw.itemId : (npc?.loot[0]?.itemId ?? '')
      if (!itemId) return { ok: false, code: 'ITEM_UNAVAILABLE', message: 'No lootable items remain on corpse' }
      const looted = rt._npcAi.lootCorpse(corpseId, itemId)
      actor.inventory.push({
        id: looted.itemId,
        name: looted.name,
        category: 'supply',
        quantity: 1,
        condition: 100,
        maxCondition: 100,
        weight: 2,
        baseValue: 35,
        identified: true,
      })
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: { kind: 'loot-corpse', corpseId, looted, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:loot' }],
      }
    }

    case 'fast-travel': {
      const routeId = typeof raw.routeId === 'string' && raw.routeId ? raw.routeId : ''
      if (!routeId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected routeId' }
      const routeCandidate = ARCANUM_FAST_TRAVEL_ROUTES.find(r => r.routeId === routeId)
      if (routeCandidate?.kind === 'train' && actor.aptitude >= 45 && raw.bypassMagickBan !== true) {
        return {
          ok: false,
          code: 'MAGICK_TRAIN_BANNED',
          message: `Train Conductor refuses boarding: your high Magickal Aptitude (+${actor.aptitude}) threatens the steam locomotive boiler! Travel by passenger ship or overland instead.`,
        }
      }
      const ticket = rt._npcAi.bookFastTravel(routeId, actor.gold)
      actor.gold = ticket.remainingGold
      rt._currentOverlandId = ticket.route.toLocationId
      if (ctx.activePlayerIds.length <= 1) {
        rt._worldClock.advanceMinutes(ticket.route.travelHours * 60)
        // Natural HP & Fatigue transit regeneration during Steam Rail / Passenger Ship voyage
        const cn = actor.attributes.constitution ?? 8
        const healRanks = actor.skills.heal?.ranks ?? 0
        const baseRate = cn <= 1 ? 0 : cn <= 3 ? 1 : cn <= 6 ? 2 : cn <= 9 ? 3 : cn <= 12 ? 4 : cn <= 15 ? 5 : cn <= 18 ? 6 : 10
        const hpPerHr = baseRate > 0 ? baseRate + healRanks * 2 : 0
        const ftPerHr = Math.max(6, Math.max(1, baseRate) * 3 + 4)
        if (actor.alive) {
          actor.hitPoints = Math.min(actor.maxHitPoints, actor.hitPoints + hpPerHr * ticket.route.travelHours)
          actor.fatiguePoints = Math.min(actor.maxFatigue, actor.fatiguePoints + ftPerHr * ticket.route.travelHours)
          if (actor.fatiguePoints >= 5) actor.unconscious = false
        }
      }
      for (const pid of ctx.activePlayerIds) {
        rt._overland.discoverLocation(pid, ticket.route.toLocationId)
      }
      const destLoc = ARCANUM_OVERLAND_LOCATIONS.find(l => l.id === ticket.route.toLocationId)
      const hasExplicitTile =
        typeof raw.tileX === 'number' &&
        Number.isFinite(raw.tileX) &&
        typeof raw.tileY === 'number' &&
        Number.isFinite(raw.tileY)
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'fast-travel',
          route: ticket.route,
          remainingGold: ticket.remainingGold,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'ambient',
            soundId: ticket.route.kind === 'train' ? 'ambient:train' : 'ambient:ship',
          },
        ],
        ...(destLoc || hasExplicitTile
          ? {
              requestedTransition: {
                destinationLocationId: destLoc?.id ?? ticket.route.toLocationId,
                targetMapId:
                  typeof raw.targetMapId === 'string' && raw.targetMapId
                    ? raw.targetMapId
                    : (destLoc?.mapId ?? ctx.mapId),
                sectorX: hasExplicitTile ? Math.floor((raw.tileX as number) / 64) : (destLoc?.x ?? 0),
                sectorY: hasExplicitTile ? Math.floor((raw.tileY as number) / 64) : (destLoc?.y ?? 0),
                ...(hasExplicitTile
                  ? { tileX: Math.trunc(raw.tileX as number), tileY: Math.trunc(raw.tileY as number) }
                  : {}),
              },
            }
          : {}),
      }
    }

    case 'resolve-encounter': {
      if (!rt._activeEncounter)
        return { ok: false, code: 'NO_ENCOUNTER', message: 'No Overland random encounter is currently active' }
      const action =
        raw.action === 'flee' || raw.action === 'evade' || raw.action === 'bribe' ? raw.action : 'fight'
      const enc = rt._activeEncounter
      let awardedXp = 0
      let goldDelta = 0
      let fateUsed =
        rt._records.consumeQueuedFateAction(ctx.actorId, 'critical-success') ||
        (action === 'evade' && rt._records.consumeQueuedFateAction(ctx.actorId, 'prowl'))
      if (fateUsed) rt._syncActorFromRecords(actor)
      if (action === 'fight') {
        awardedXp = enc.enemies.length * 60
        goldDelta = enc.enemies.length * 25
        actor.gold += goldDelta
        for (const pid of ctx.activePlayerIds) {
          const p = rt.actorStates.ensureActor(pid)
          advanceActorExperience(p, awardedXp)
        }
      } else if (action === 'evade') {
        if (actor.queuedFateAction === 'prowl' || actor.queuedFateAction === 'critical-success') {
          actor.queuedFateAction = null
          fateUsed = true
        }
        const prowlRanks = actor.skills.prowling?.ranks ?? 0
        awardedXp = fateUsed || prowlRanks >= 1 ? 35 : 15
        if (!fateUsed && prowlRanks < 1) {
          actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 4)
        }
        advanceActorExperience(actor, awardedXp)
      } else if (action === 'bribe') {
        const persRanks = actor.skills.persuasion?.ranks ?? 0
        if (persRanks >= 2 || actor.queuedFateAction === 'critical-success') {
          if (actor.queuedFateAction === 'critical-success') {
            actor.queuedFateAction = null
            fateUsed = true
          }
          awardedXp = 45
          advanceActorExperience(actor, awardedXp)
        } else {
          const toll = Math.min(actor.gold, 50)
          actor.gold = Math.max(0, actor.gold - toll)
          goldDelta = -toll
        }
      } else {
        actor.fatiguePoints = Math.max(0, actor.fatiguePoints - 8)
      }
      rt._activeEncounter = null
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'resolve-encounter',
          action,
          encounterId: enc.id,
          awardedXp,
          goldDelta,
          fateUsed,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: action === 'fight' ? 'sfx:victory' : 'sfx:flee',
          },
        ],
      }
    }

    case 'toggle-portal': {
      const portalId = typeof raw.portalId === 'string' && raw.portalId.trim() ? raw.portalId.trim() : ''
      if (!portalId) return { ok: false, code: 'INVALID_COMMAND', message: 'Expected portalId string' }
      const requestedOpen = typeof raw.open === 'boolean' ? raw.open : undefined
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'toggle-portal',
          portalId,
          ...(requestedOpen !== undefined ? { open: requestedOpen } : {}),
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:door', sourceTile: ctx.location },
        ],
      }
    }

    case 'adjust-gold': {
      const delta = typeof raw.delta === 'number' && Number.isFinite(raw.delta) ? Math.trunc(raw.delta) : 0
      if (delta < 0 && actor.gold + delta < 0) {
        return { ok: false, code: 'INSUFFICIENT_GOLD', message: 'Not enough gold coins' }
      }
      actor.gold = Math.max(0, actor.gold + delta)
      if (typeof raw.xpDelta === 'number' && Number.isFinite(raw.xpDelta) && raw.xpDelta > 0) {
        const xpGain = Math.trunc(raw.xpDelta)
        const partyMembers = rt._partyLedger.partyMembersFor(ctx.actorId)
        if (partyMembers.length > 1) {
          const poses = rt.actorStates.list().map(a => ({
            actorId: a.actorId,
            mapId: ctx.activePlayerPositions.get(a.actorId)?.mapId ?? ctx.mapId,
            location: ctx.activePlayerPositions.get(a.actorId)?.location ?? ctx.location,
            alive: a.alive && a.hitPoints > 0,
          }))
          const split = computeVicinityPartyXpSplit({
            totalXp: xpGain,
            earnerActorId: ctx.actorId,
            earnerMapId: ctx.mapId,
            earnerLocation: ctx.location,
            partyMemberIds: partyMembers,
            actorPoses: poses,
          })
          for (const [memberId, share] of Object.entries(split)) {
            advanceActorExperience(rt.actorStates.ensureActor(memberId), share)
          }
        } else {
          advanceActorExperience(actor, xpGain)
        }
      }
      if (typeof raw.fateDelta === 'number' && Number.isFinite(raw.fateDelta) && raw.fateDelta > 0) {
        const count = Math.min(10, Math.trunc(raw.fateDelta))
        for (let i = 0; i < count; i++) {
          rt._records.awardFatePoint(ctx.actorId, `adjust-gold-fate:${rt._rollCounter++}:${Date.now()}:${i}`)
        }
        rt._syncActorFromRecords(actor)
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'adjust-gold',
          gold: actor.gold,
          delta,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          { version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location },
        ],
      }
    }

    case 'trade-propose': {
      const partnerId = typeof raw.partnerActorId === 'string' ? raw.partnerActorId.trim() : ''
      if (!partnerId) {
        return { ok: false, code: 'INVALID_COMMAND', message: 'Expected partnerActorId for player trade' }
      }
      const partner = rt.actorStates.ensureActor(partnerId)
      const res = rt._playerTrades.proposeTrade(actor, partner)
      if (!res.ok) {
        return { ok: false, code: 'TRADE_REFUSED', message: res.error ?? 'Could not open player trade' }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'trade-propose',
          trade: res.session,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'trade-offer': {
      const gold = typeof raw.gold === 'number' && Number.isFinite(raw.gold) ? Math.max(0, Math.trunc(raw.gold)) : undefined
      const itemIds = Array.isArray(raw.itemIds)
        ? raw.itemIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : undefined
      const toggleItemId = typeof raw.toggleItemId === 'string' && raw.toggleItemId.trim() ? raw.toggleItemId.trim() : undefined
      const tradeId = typeof raw.tradeId === 'string' && raw.tradeId.trim() ? raw.tradeId.trim() : undefined
      const itemQuantities =
        raw.itemQuantities && typeof raw.itemQuantities === 'object' && !Array.isArray(raw.itemQuantities)
          ? Object.fromEntries(
              Object.entries(raw.itemQuantities as Record<string, unknown>)
                .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
                .map(([k, v]) => [k, Math.trunc(v as number)]),
            )
          : undefined
      const setItemQuantity =
        raw.setItemQuantity &&
        typeof raw.setItemQuantity === 'object' &&
        typeof (raw.setItemQuantity as { itemId?: unknown }).itemId === 'string' &&
        typeof (raw.setItemQuantity as { quantity?: unknown }).quantity === 'number'
          ? {
              itemId: (raw.setItemQuantity as { itemId: string }).itemId,
              quantity: Math.trunc((raw.setItemQuantity as { quantity: number }).quantity),
            }
          : undefined
      const res = rt._playerTrades.updateOffer(actor, {
        tradeId,
        gold,
        itemIds,
        toggleItemId,
        itemQuantities,
        setItemQuantity,
      })
      if (!res.ok) {
        return { ok: false, code: 'TRADE_OFFER_INVALID', message: res.error ?? 'Invalid trade offer' }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'trade-offer',
          trade: res.session,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
      }
    }

    case 'trade-ready': {
      const ready = raw.ready !== false
      const tradeId = typeof raw.tradeId === 'string' && raw.tradeId.trim() ? raw.tradeId.trim() : undefined
      const cur = rt._playerTrades.activeTradeForActor(ctx.actorId)
      if (!cur) {
        return { ok: false, code: 'NO_ACTIVE_TRADE', message: 'No active player trade session' }
      }
      const initiator = rt.actorStates.ensureActor(cur.initiator.actorId)
      const partner = rt.actorStates.ensureActor(cur.partner.actorId)
      const res = rt._playerTrades.setReady(ctx.actorId, ready, initiator, partner, tradeId)
      if (!res.ok) {
        return { ok: false, code: 'TRADE_SETTLE_FAILED', message: res.error ?? 'Could not settle trade' }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'trade-ready',
          settled: res.settled,
          trade: res.session,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: res.settled ? 'sfx:gold' : 'ui:button',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'trade-cancel': {
      const tradeId = typeof raw.tradeId === 'string' && raw.tradeId.trim() ? raw.tradeId.trim() : undefined
      const res = rt._playerTrades.cancelTrade(ctx.actorId, tradeId)
      rt._touched = true
      return {
        ok: true,
        mutated: res.ok,
        result: {
          kind: 'trade-cancel',
          cancelled: res.ok,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
      }
    }

    case 'trade-gift': {
      const partnerId = typeof raw.partnerActorId === 'string' ? raw.partnerActorId.trim() : ''
      const gold = typeof raw.gold === 'number' && Number.isFinite(raw.gold) ? Math.max(0, Math.trunc(raw.gold)) : 0
      const itemId = typeof raw.itemId === 'string' && raw.itemId.trim() ? raw.itemId.trim() : ''
      if (!partnerId || partnerId === ctx.actorId) {
        return { ok: false, code: 'INVALID_PARTNER', message: 'Expected valid co-op partnerActorId' }
      }
      if (gold <= 0 && !itemId) {
        return { ok: false, code: 'EMPTY_GIFT', message: 'Specify gold or itemId to transfer' }
      }
      if (actor.gold < gold) {
        return { ok: false, code: 'INSUFFICIENT_GOLD', message: `Need ${gold} gold (have ${actor.gold})` }
      }
      const partner = rt.actorStates.ensureActor(partnerId)
      let transferredItem: string | null = null
      if (itemId) {
        const idx = actor.inventory.findIndex(it => it.id === itemId)
        if (idx < 0) {
          return { ok: false, code: 'ITEM_NOT_FOUND', message: `Item "${itemId}" not found in inventory` }
        }
        const row = actor.inventory[idx]!
        const giftQty =
          typeof raw.quantity === 'number' && Number.isFinite(raw.quantity)
            ? clampInt(raw.quantity, 1, Math.max(1, row.quantity))
            : 1
        const nextPartnerWeight = computeActorCarriedWeight(partner.inventory) + Math.max(0, row.weight) * giftQty
        const maxPartnerCap = resolveActorMaxCarryWeight(partner)
        if (nextPartnerWeight > maxPartnerCap) {
          return {
            ok: false,
            code: 'RECIPIENT_OVERLOADED',
            message: `${partner.name} cannot carry ${nextPartnerWeight} stone (max capacity ${maxPartnerCap} stone)`,
          }
        }
        transferredItem = giftQty > 1 ? `${row.name} x${giftQty}` : row.name
        if (row.quantity > giftQty) {
          actor.inventory[idx] = { ...row, quantity: row.quantity - giftQty }
          partner.inventory.push({ ...row, id: `${row.id}:gift:${Date.now()}`, quantity: giftQty })
        } else {
          actor.inventory.splice(idx, 1)
          partner.inventory.push({ ...row, quantity: giftQty })
        }
      }
      if (gold > 0) {
        actor.gold -= gold
        partner.gold += gold
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'trade-gift',
          partnerActorId: partnerId,
          goldTransferred: gold,
          itemTransferred: transferredItem,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'sfx', soundId: 'sfx:gold', sourceTile: ctx.location }],
      }
    }

    case 'mp-set-host-rules': {
      if (ctx.isMultiplayer && ctx.actorId !== '0') {
        return {
          ok: false,
          code: 'FORBIDDEN_NOT_HOST',
          message: 'Only the multiplayer host can change server host rules.',
        }
      }
      const rawRuleset =
        raw.ruleset && typeof raw.ruleset === 'object' ? (raw.ruleset as Record<string, unknown>) : undefined
      rt._hostRules = sanitizeMultiplayerHostRules(rt._hostRules, {
        gameType:
          raw.gameType === 'cooperative' || raw.gameType === 'free-for-all' || raw.gameType === 'roleplay'
            ? raw.gameType
            : undefined,
        allowPlayerKilling: typeof raw.allowPlayerKilling === 'boolean' ? raw.allowPlayerKilling : undefined,
        friendlyFireDamage: typeof raw.friendlyFireDamage === 'boolean' ? raw.friendlyFireDamage : undefined,
        realtimeOnly: typeof raw.realtimeOnly === 'boolean' ? raw.realtimeOnly : undefined,
        minLevel: typeof raw.minLevel === 'number' ? raw.minLevel : undefined,
        maxLevel: typeof raw.maxLevel === 'number' ? raw.maxLevel : undefined,
        maxPlayers: typeof raw.maxPlayers === 'number' ? raw.maxPlayers : undefined,
        rulesPreset:
          raw.rulesPreset === 'enhanced' ||
          raw.rulesPreset === 'vanilla-1074' ||
          raw.rulesPreset === 'persistent-world'
            ? raw.rulesPreset
            : undefined,
        ...(rawRuleset ? { ruleset: rawRuleset as Partial<NonNullable<typeof rt._hostRules.ruleset>> } : {}),
      })
      if (rt._hostRules.realtimeOnly && ctx.activePlayerIds.length > 1) {
        rt._combatScheduler.setMode('real-time')
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'mp-set-host-rules',
          hostRules: rt._hostRules,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:toggle' }],
      }
    }

    case 'mp-party-join': {
      const targetActorId = typeof raw.targetActorId === 'string' ? raw.targetActorId.trim() : ''
      if (!targetActorId) {
        return { ok: false, code: 'INVALID_TARGET', message: 'Expected targetActorId to join party' }
      }
      rt.actorStates.ensureActor(targetActorId)
      const joined = rt._partyLedger.joinParty(ctx.actorId, targetActorId)
      if (!joined.ok) {
        return { ok: false, code: 'PARTY_JOIN_FAILED', message: joined.error ?? 'Could not join party' }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'mp-party-join',
          partyId: joined.partyId,
          members: joined.members,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'mp-party-disband': {
      const targetActorId =
        typeof raw.targetActorId === 'string' && raw.targetActorId.trim() ? raw.targetActorId.trim() : undefined
      const disbanded = rt._partyLedger.disbandMember(ctx.actorId, targetActorId)
      rt._touched = true
      return {
        ok: true,
        mutated: disbanded.ok,
        result: {
          kind: 'mp-party-disband',
          removedActorId: disbanded.removedActorId,
          members: rt._partyLedger.partyMembersFor(ctx.actorId),
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [{ version: AUTHORITY_PROTOCOL_VERSION, category: 'ui', soundId: 'ui:button' }],
      }
    }

    case 'pvp-attack': {
      const targetActorId = typeof raw.targetActorId === 'string' ? raw.targetActorId.trim() : ''
      if (!targetActorId) {
        return { ok: false, code: 'INVALID_TARGET', message: 'Expected targetActorId for PvP attack' }
      }
      const target = rt.actorStates.get(targetActorId)
      if (!target) {
        return { ok: false, code: 'TARGET_NOT_FOUND', message: `Player "${targetActorId}" is not connected` }
      }
      const rawDamage =
        typeof raw.baseDamage === 'number' && Number.isFinite(raw.baseDamage)
          ? Math.max(1, Math.trunc(raw.baseDamage))
          : 12 + Math.max(0, (actor.attributes.strength ?? 8) - 8)
      const sameParty = rt._partyLedger.areInSameParty(ctx.actorId, targetActorId)
      const pvp = evaluatePvpDirectAttack({
        attackerId: ctx.actorId,
        targetId: targetActorId,
        attackerAlive: actor.alive && actor.hitPoints > 0 && !actor.unconscious,
        targetAlive: target.alive && target.hitPoints > 0,
        sameParty,
        hostRules: rt._hostRules,
        rawDamage,
        fatigueDamage: typeof raw.fatigueDamage === 'number' ? raw.fatigueDamage : 3,
        targetArmorClass: typeof raw.targetArmorClass === 'number' ? raw.targetArmorClass : 10,
        targetResistancePct: typeof raw.targetResistancePct === 'number' ? raw.targetResistancePct : 0,
        targetDodgeRanks: target.skills.dodge?.ranks ?? 0,
        attackerSkillRanks: actor.skills.melee?.ranks ?? 0,
        roll0to99: typeof raw.roll === 'number' ? raw.roll : rt._nextRoll(),
      })
      if (!pvp.allowed) {
        return {
          ok: false,
          code: pvp.code ?? 'PVP_FORBIDDEN',
          message: pvp.reason ?? 'PvP attack is not permitted',
        }
      }
      let targetKilled = false
      if (pvp.hit) {
        target.hitPoints = Math.max(0, target.hitPoints - pvp.finalHpDamage)
        target.fatiguePoints = Math.max(0, target.fatiguePoints - pvp.finalFatigueDamage)
        if (target.fatiguePoints <= 0 && target.hitPoints > 0) {
          target.unconscious = true
          rt._magick.dropAllMaintained(target.actorId)
          rt._syncActorFromMagick(target)
        }
        if (target.hitPoints <= 0) {
          target.alive = false
          targetKilled = true
          rt._magick.dropAllMaintained(target.actorId)
          rt._syncActorFromMagick(target)
          rt._records.recordKill(ctx.actorId, targetActorId)
          rt._syncActorFromRecords(actor)
          if (pvp.alignmentPenalty !== 0) {
            const prevAlign = rt._actorAlignments.get(ctx.actorId) ?? 0
            rt._actorAlignments.set(ctx.actorId, clampInt(prevAlign + pvp.alignmentPenalty, -100, 100))
          }
        }
      }
      const splashResults: Array<{ actorId: string; damage: number; killed: boolean }> = []
      if (Array.isArray(raw.aoeSplashTargetIds)) {
        const rawSplash = Math.max(1, Math.round(rawDamage * 0.6))
        for (const sid of raw.aoeSplashTargetIds) {
          if (typeof sid !== 'string' || !sid || sid === targetActorId || sid === ctx.actorId) continue
          const sTarget = rt.actorStates.get(sid)
          if (!sTarget || !sTarget.alive || sTarget.hitPoints <= 0) continue
          const ff = evaluateFriendlyFireSplash({
            attackerId: ctx.actorId,
            targetId: sid,
            sameParty: rt._partyLedger.areInSameParty(ctx.actorId, sid),
            hostRules: rt._hostRules,
            rawSplashDamage: rawSplash,
          })
          if (!ff.affectsTarget) continue
          sTarget.hitPoints = Math.max(0, sTarget.hitPoints - ff.finalDamage)
          const sKilled = sTarget.hitPoints <= 0
          if (sKilled) {
            sTarget.alive = false
            rt._magick.dropAllMaintained(sTarget.actorId)
            rt._syncActorFromMagick(sTarget)
          }
          splashResults.push({ actorId: sid, damage: ff.finalDamage, killed: sKilled })
        }
      }
      rt._touched = true
      return {
        ok: true,
        mutated: true,
        result: {
          kind: 'pvp-attack',
          targetActorId,
          targetName: target.name,
          hit: pvp.hit,
          criticalHit: pvp.criticalHit,
          damage: pvp.finalHpDamage,
          fatigueDamage: pvp.finalFatigueDamage,
          targetHp: target.hitPoints,
          targetMaxHp: target.maxHitPoints,
          targetKilled,
          splashResults,
          snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId),
        },
        audioCues: [
          {
            version: AUTHORITY_PROTOCOL_VERSION,
            category: 'sfx',
            soundId: pvp.criticalHit ? 'sfx:crit-hit' : pvp.hit ? 'sfx:melee-hit' : 'sfx:swing-medium',
            sourceTile: ctx.location,
          },
        ],
      }
    }

    case 'stream-sector': {
      const x = typeof raw.x === 'number' && Number.isFinite(raw.x) ? Math.trunc(raw.x) : 0
      const y = typeof raw.y === 'number' && Number.isFinite(raw.y) ? Math.trunc(raw.y) : 0
      return {
        ok: true,
        mutated: false,
        result: { kind: 'stream-sector', x, y, snapshot: rt.snapshotFor(ctx.actorId, ctx.mapId) },
      }
    }
    default:
      return null
  }
}
