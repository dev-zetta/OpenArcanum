import type { OriginalPcArmorSource, OriginalNpcArmorSource } from '../combat/OriginalArmorClass'
import type { OriginalSourceCombatSkillTerms, OriginalSourceCombatSkillId } from '../combat/OriginalSourceCombatSkill'
// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSourceAptitudeTerms } from '../combat/OriginalSourceAptitude'
import type { OriginalSourceActorWords } from './OriginalSourceActorWords'
import { types } from 'node:util'
import Manager, {
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  captureManagerPlanningAllocation,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningSourceDocumentStamp,
  type EntityPlanningAllocationStamp,
} from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
import GameMap from '../../shared/map/GameMap'
import { deriveCreatedStats } from '../../shared/character/CharacterCreation'
import { deriveNeutralStats } from '../../shared/character/NeutralStats'
import { originalCurrentResource, type OriginalResourceEffect } from '../../shared/character/OriginalCritterResources'
import {
  addOriginalEffect,
  removeOriginalEffect,
  type OriginalEffectMutationHost,
} from '../../shared/character/OriginalEffectMutation'
import type { OriginalResistanceType } from '../../shared/character/OriginalCritterDamage'
import { planOriginalCritterHpHealing } from '../../shared/character/OriginalCritterHpHealing'
import { planOriginalCritterFatigueHealing } from '../../shared/character/OriginalCritterFatigueHealing'
import { setOriginalCritterFatigueDamage } from '../combat/OriginalFatigueDamage'
import { FATIGUE_RECOVERY_INTERVAL_MS, type CombatLife, type CombatRules } from '../../shared/combat/Combat'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import CharacterProgression from './CharacterProgression'
import type { ProgressionState } from './CharacterProgression'
import { prepareOwnWrites } from './InventoryOwnership'
import {
  ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS,
  captureOriginalResourceSources,
  type OriginalResourceSource,
  type OriginalSourceSpecialFoldReading,
  type OriginalPc64ResistanceSource,
  type OriginalSourceNpcResistanceSource,
  type OriginalSourceNpcMotionTerms,
  type OriginalSourceConstitutionQuery,
} from './OriginalResourceSources'
import type { OriginalSocialCatalog } from '../dialogue/OriginalSocialCatalog'
import {
  captureOriginalSourceNpcLifePolicy,
  captureOriginalSourceNpcLife,
  captureOriginalSourceNpcPerception,
  disposeOriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifeReading,
  type OriginalSourceNpcPerceptionReading,
} from './OriginalSourceNpcLife'
import {
  assertAuthoritySourcePcScriptDamageCoordinator,
  assertAuthoritySourcePcDyingStage,
  assertAuthoritySourcePcDeathResult,
  performAuthoritySourcePcFatigueOperation,
  healAuthoritySourcePcFatigue,
  type AuthoritySourcePcDeathResult,
} from './AuthoritySourcePcScriptDamage'
import { assertAuthoritySourceNpcScriptDamageCoordinator } from './AuthoritySourceNpcScriptDamage'
import {
  isAuthoritySourceNpcResourceCoordinator,
  assertAuthoritySourceNpcResourceCoordinator,
} from './AuthoritySourceNpcResources'
import {
  assertAuthorityNativeNpcDamageCoordinator,
  isAuthorityNativeNpcDamageCoordinator,
  assertAuthorityNativeNpcDyingStage,
  assertAuthorityNativeNpcDeathResult,
  type AuthorityNativeNpcDeathResult,
} from './AuthorityNativeNpcDamage'
import {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  isAuthorityNativeRunningFatigueCoordinator,
} from './AuthorityNativeRunningFatigue'
import { authorityEntities, sameAuthorityWorld } from './AuthorityWorldScope'
import type { ActorEntity, AuthorityEntity, AuthorityMap, Transaction, OwnWrite } from './AuthorityTypes'
import type AuthorityOriginalExpertiseEffects from './AuthorityOriginalExpertiseEffects'
import { OriginalExpertiseContent } from './OriginalExpertiseContent'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn as rawOwn,
  readAuthorityRawPlanningField as rawField,
  readAuthorityRawPlanningArray as rawArray,
  readAuthorityRawPlanningMap as rawMap,
  readAuthorityRawPlanningMutableFlags as rawMutableFlags,
  pinAuthorityRawPlanningAccessor as rawAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  clone,
  collisionLives,
  expertiseOwners,
  fail,
  freeze,
  originalCapture,
  originalPcDamageAccess,
  pc64ResistanceReaders,
  planningGet,
  planningLives,
  planningReference,
  planningWeakGet,
  reviewers,
  revisionReaders,
  sourceActorWordReaders,
  sourceApply,
  sync,
  type AuthorityOwnedResourceCandidate,
  type AuthorityResourceActorState,
  type AuthorityResourceCollisionLifeCapture,
  type AuthorityResourceCollisionLifeProof,
  type AuthorityResourceOptions,
  type AuthorityResourcePlanningLifeCapture,
  type AuthorityResourcePlanningLifePhase,
  type AuthorityResourcePlanningLifeProof,
  type AuthorityResourceProfile,
  type AuthorityResourceReading,
  type AuthorityResourceState,
  type AuthorityVitalsChange,
  type Bound,
  type CollisionLifeSlice,
  type CollisionLifeWork,
  type DraftPlan,
  type NpcDeathState,
  type OriginalPcDamageAccess,
  type OwnedPlan,
  type PcDeathState,
  type PlanningActor,
  type PlanningLife,
  type PlanningPhase,
  type PlanningPrepared,
  type PreparedAuthorityResources,
} from './resources/support'
import {
  _m__p_maximum as __p_maximumImpl,
  _m__p_deathMaxima as __p_deathMaximaImpl,
  _m__p_reading as __p_readingImpl,
  _m__p_readActor as __p_readActorImpl,
  _m__p_readPhysicalActorWords as __p_readPhysicalActorWordsImpl,
  _m_readOriginalEffects as _readOriginalEffectsImpl,
  _m__p_requestHealingRecovery as __p_requestHealingRecoveryImpl,
  _m_stageOriginalCritterEffect as _stageOriginalCritterEffectImpl,
  _m_readCollisionHitPoints as _readCollisionHitPointsImpl,
  _m_readFinalizingActor as _readFinalizingActorImpl,
  _m__p_originalPcBound as __p_originalPcBoundImpl,
  _m__p_bindOriginalPcDamage as __p_bindOriginalPcDamageImpl,
  _m__p_readOriginalPcDamage as __p_readOriginalPcDamageImpl,
  _m__p_originalNpcBound as __p_originalNpcBoundImpl,
  _m__p_originalNpcFatigueOwner as __p_originalNpcFatigueOwnerImpl,
  _m_bindOriginalNpcFatigueCoordinator as _bindOriginalNpcFatigueCoordinatorImpl,
  _m_readOriginalNpcFatigueState as _readOriginalNpcFatigueStateImpl,
  _m_stageOriginalNpcZeroHp as _stageOriginalNpcZeroHpImpl,
  _m_stageOriginalNpcHpAbsolute as _stageOriginalNpcHpAbsoluteImpl,
  _m_stageOriginalNpcFatigueAbsolute as _stageOriginalNpcFatigueAbsoluteImpl,
  _m_stageOriginalNpcZeroPoison as _stageOriginalNpcZeroPoisonImpl,
  _m_stageOriginalNpcDeath as _stageOriginalNpcDeathImpl,
  _m_readOriginalNpcDeath as _readOriginalNpcDeathImpl,
  _m_readPreparedOriginalNpcDeath as _readPreparedOriginalNpcDeathImpl,
  _m__p_originalNpcDeathReading as __p_originalNpcDeathReadingImpl,
  _m__p_stageOriginalPcHpDamage as __p_stageOriginalPcHpDamageImpl,
  _m__p_stageOriginalPcDyingVeto as __p_stageOriginalPcDyingVetoImpl,
  _m__p_stageOriginalPcDeath as __p_stageOriginalPcDeathImpl,
  _m__p_originalPcDeathReading as __p_originalPcDeathReadingImpl,
  _m__p_originalPcDeathCheckpoint as __p_originalPcDeathCheckpointImpl,
  _m__p_preparedPcDeath as __p_preparedPcDeathImpl,
  _m__p_finalizingOriginalPcDeath as __p_finalizingOriginalPcDeathImpl,
  _m__p_deathReadingPlan as __p_deathReadingPlanImpl,
  _m__p_stageOriginalPcZeroFatigue as __p_stageOriginalPcZeroFatigueImpl,
  _m__p_stageOriginalPcFatigue as __p_stageOriginalPcFatigueImpl,
  _m__p_originalPcUnconscious as __p_originalPcUnconsciousImpl,
  _m__p_writeOriginalFatigue as __p_writeOriginalFatigueImpl,
  _m__p_stageOriginalPcZeroPoison as __p_stageOriginalPcZeroPoisonImpl,
  _m_readSourcePcConstitution as _readSourcePcConstitutionImpl,
  _m_readSourcePcPerception as _readSourcePcPerceptionImpl,
  _m_readSourcePcCriticalHitChart as _readSourcePcCriticalHitChartImpl,
  _m_readSourcePcHealRate as _readSourcePcHealRateImpl,
  _m__p_readPc64ResistanceSource as __p_readPc64ResistanceSourceImpl,
  _m_publicView as _publicViewImpl,
  _m_assertNpcCheckpointable as _assertNpcCheckpointableImpl,
  _m__p_plan as __p_planImpl,
  _m_beginOwnedTransition as _beginOwnedTransitionImpl,
  _m__p_note as __p_noteImpl,
  _m__p_checkEffects as __p_checkEffectsImpl,
  _m__p_check as __p_checkImpl,
  _m__p_prepare as __p_prepareImpl,
  _m_prepareOwnedTransition as _prepareOwnedTransitionImpl,
  _m_prepareRestore as _prepareRestoreImpl,
  _m__p_prepareNativePcUnconsciousRestore as __p_prepareNativePcUnconsciousRestoreImpl,
  _m__p_prepareNativePcDeathRestore as __p_prepareNativePcDeathRestoreImpl,
} from './resources/methods-1'
import {
  _m_prepareNativeNpcDeathRestore as _prepareNativeNpcDeathRestoreImpl,
  _m__p_candidate as __p_candidateImpl,
  _m__p_resourceActor as __p_resourceActorImpl,
  _m_healHp as _healHpImpl,
  _m_healFatigue as _healFatigueImpl,
  _m_finalizeDraft as _finalizeDraftImpl,
  _m__p_capturePlanningSeeds as __p_capturePlanningSeedsImpl,
  _m_capturePlanningLife as _capturePlanningLifeImpl,
  _m_readPlanningSourcePerception as _readPlanningSourcePerceptionImpl,
  _m__p_assertPlanningLife as __p_assertPlanningLifeImpl,
  _m__p_reviewPlanningLife as __p_reviewPlanningLifeImpl,
  _m_reviewPlanningLife as _reviewPlanningLifeImpl,
  _m_discardPlanningLife as _discardPlanningLifeImpl,
  _m_captureCollisionLife as _captureCollisionLifeImpl,
  _m_reviewCollisionLife as _reviewCollisionLifeImpl,
  _m_discardCollisionLife as _discardCollisionLifeImpl,
  _m_readSourceNpcStrength as _readSourceNpcStrengthImpl,
  _m_readSourceNpcCarryCapacity as _readSourceNpcCarryCapacityImpl,
  _m_readSourceNpcDamageBonus as _readSourceNpcDamageBonusImpl,
  _m_readSourceNpcPerception as _readSourceNpcPerceptionImpl,
  _m_readSourceNpcConstitution as _readSourceNpcConstitutionImpl,
  _m_readSourceNpcLevel as _readSourceNpcLevelImpl,
  _m_readSourceNpcHealRate as _readSourceNpcHealRateImpl,
  _m_readSourceNpcResistanceSource as _readSourceNpcResistanceSourceImpl,
  _m_readSourceNpcMotionTerms as _readSourceNpcMotionTermsImpl,
  _m_readSourceAptitudeTerms as _readSourceAptitudeTermsImpl,
  _m_readSourceCombatSkillTerms as _readSourceCombatSkillTermsImpl,
  _m_readSourceSpecialFold as _readSourceSpecialFoldImpl,
  _m_readSourceEffectCount as _readSourceEffectCountImpl,
  _m_bindExpertiseEffects as _bindExpertiseEffectsImpl,
  _m_readSourceNpcArmorClass as _readSourceNpcArmorClassImpl,
  _m_readSourcePcArmorClass as _readSourcePcArmorClassImpl,
  _m_readSourcePcDamageBonus as _readSourcePcDamageBonusImpl,
  _m_clear as _clearImpl,
} from './resources/methods-2'
export {
  assertAuthorityResourceOriginalPcDyingVetoReading,
  bindAuthorityResourceOriginalPcDamageCoordinator,
  hasAuthorityResourceOriginalPcUnconscious,
  prepareAuthorityResourceNativePcDeathRestore,
  prepareAuthorityResourceNativePcUnconsciousRestore,
  readAuthorityResourceActor,
  readAuthorityResourceFinalizingOriginalPcDeath,
  readAuthorityResourceOriginalPcDamageState,
  readAuthorityResourceOriginalPcDeath,
  readAuthorityResourceOriginalPcDeathCheckpoint,
  readAuthorityResourcePc64ResistanceSource,
  readAuthorityResourcePhysicalActorWords,
  readAuthorityResourcePreparedPcDeath,
  readAuthorityResourceRevision,
  stageAuthorityResourceOriginalPcDeath,
  stageAuthorityResourceOriginalPcDyingVeto,
  stageAuthorityResourceOriginalPcFatigueAbsolute,
  stageAuthorityResourceOriginalPcHpDamageAbsolute,
  stageAuthorityResourceOriginalPcZeroFatigue,
  stageAuthorityResourceOriginalPcZeroPoison,
  type AuthorityOriginalDeathMaxima,
  type AuthorityOriginalPcDamageState,
  type AuthorityOriginalPcDeathCheckpointReading,
  type AuthorityOwnedResourceCandidate,
  type AuthorityResourceActorState,
  type AuthorityResourceCollisionLifeCapture,
  type AuthorityResourceCollisionLifeProof,
  type AuthorityResourceEffect,
  type AuthorityResourceOptions,
  type AuthorityResourcePlanningLifeCapture,
  type AuthorityResourcePlanningLifePhase,
  type AuthorityResourcePlanningLifeProof,
  type AuthorityResourcePlanningLifeRow,
  type AuthorityResourceProfile,
  type AuthorityResourceReading,
  type AuthorityResourceState,
  type AuthorityVitalsChange,
  type PreparedAuthorityResources,
} from './resources/support'

export default class AuthorityResources {
  readonly _p_map: AuthorityMap
  readonly _p_player: ActorEntity
  readonly _p_progression: CharacterProgression
  readonly _p_assertDraft: AuthorityResourceOptions['assertDraft']
  readonly _p_publish: AuthorityResourceOptions['publishVitals']
  readonly _p_requestOriginalResting: AuthorityResourceOptions['requestOriginalResting']
  readonly _p_requestOriginalFatigueRecovery: AuthorityResourceOptions['requestOriginalFatigueRecovery']
  readonly _p_assertFinalizingDraft: AuthorityResourceOptions['assertFinalizingDraft']
  readonly _p_bound = new Map<string, Bound>()
  _p_state: AuthorityResourceState
  _p_epoch = 1
  _p_revision = 0
  _p_disposed = false
  readonly _p_owned = new WeakMap<object, OwnedPlan>()
  readonly _p_drafts = new WeakMap<ScriptTransactionDraft, object>()
  readonly _p_pending = new Map<object, DraftPlan>()
  readonly _p_prepared = new WeakMap<
    object,
    {
      readonly state: AuthorityResourceState
      readonly character: ProgressionState | null
      readonly unconscious: boolean
      readonly death: PcDeathState | null
      readonly npcDeaths: ReadonlyMap<string, NpcDeathState>
      readonly planning: PlanningPrepared
      review(): void
    }
  >()
  readonly _p_planningPrepared = new WeakMap<AuthorityOwnedResourceCandidate, PlanningPrepared>()
  readonly _p_planningDraftPhases = new WeakMap<AuthorityOwnedResourceCandidate, PlanningPhase>()
  _p_planningBusy = false
  _p_sourceLifePolicy: OriginalSourceNpcLifePolicy | undefined
  _p_originalPcDamageCoordinator: WeakRef<object> | undefined
  // Defining-owner evidence, deliberately absent from snapshot DATA. It moves
  // with the Resource receipt and cannot be supplied by a checkpoint/caller.
  _p_pcDying: PcDeathState | null = null
  _p_pcUnconscious = false
  _p_npcDying: ReadonlyMap<string, NpcDeathState> = new Map()
  readonly _p_originalNpcFatigueCoordinators = new Map<string, WeakRef<object>>()
  // Immutable verified rules outlive a mutation grant so committed rows remain
  // readable during coordinator teardown. No rule is supplied by a save.
  _p_expertiseContent: OriginalExpertiseContent | null = null
  _p_effectRecovery: { actor: AuthorityEntity; draft: ScriptTransactionDraft; kind: 'hp' | 'fatigue' | null } | null =
    null
  _p_healingRecovery: { actor: AuthorityEntity; draft: ScriptTransactionDraft; kind: 'hp' | 'fatigue' } | null = null
  constructor(options: AuthorityResourceOptions) {
    if (
      !options ||
      typeof options.assertDraft !== 'function' ||
      typeof options.publishVitals !== 'function' ||
      types.isProxy(options.assertDraft) ||
      types.isProxy(options.publishVitals) ||
      types.isAsyncFunction(options.assertDraft) ||
      types.isAsyncFunction(options.publishVitals)
    )
      fail('explicit synchronous draft and vitals publication services required')
    if (
      options.requestOriginalResting !== undefined &&
      (typeof options.requestOriginalResting !== 'function' ||
        types.isProxy(options.requestOriginalResting) ||
        types.isAsyncFunction(options.requestOriginalResting))
    )
      fail('explicit synchronous Resting host required')
    this._p_map = options.map
    this._p_player = options.player
    this._p_progression = options.progression
    this._p_assertDraft = options.assertDraft
    this._p_publish = options.publishVitals
    this._p_requestOriginalResting = options.requestOriginalResting
    this._p_requestOriginalFatigueRecovery = options.requestOriginalFatigueRecovery
    this._p_assertFinalizingDraft = options.assertFinalizingDraft
    const map = this._p_map,
      player = this._p_player,
      rules = options.ownedRules,
      retail = options.retail
    const rows: AuthorityResourceActorState[] = []
    const bind = (
      id: string,
      entity: AuthorityEntity,
      profile: AuthorityResourceProfile,
      maximum: Bound['maximum'],
      validate: () => void,
      hp = 0,
      ft = 0,
      source?: OriginalResourceSource,
      planningRule?: CombatRules['actors'][number],
    ) => {
      if (this._p_bound.has(id) || Object.getOwnPropertyDescriptor(entity, 'combatLife') || !Object.isExtensible(entity))
        fail('resource actor or life projection already owned')
      this._p_bound.set(id, { id, entity, profile, maximum, validate, previousLife: undefined, source, planningRule })
      rows.push({
        id,
        healthDamage: hp,
        fatigueDamage: ft,
        fatigueRecoveryAtMs: null,
        healthSequence: 0,
        fatigueSequence: 0,
        effects: source ? source.initialEffects.map(({ id, cause }) => ({ id, cause })) : null,
      })
    }
    for (const rule of rules?.actors ?? []) {
      const matches =
        rule.side === 'player' ? [player] : authorityEntities(map).filter(entity => entity.sourcePath === rule.id)
      if (matches.length !== 1) fail('owned resource actor absent or duplicated')
      const entity = matches[0]!,
        base = entity.base,
        critter = entity.critter,
        manager = map.entityManager as unknown,
        prototype = base.prototype,
        baseProto = Reflect.get(base, '_prototype'),
        critterProto = critter && Reflect.get(critter, '_prototype'),
        alias = Reflect.get(entity, 'prototype'),
        canonical = manager instanceof Manager ? manager.prototypes.get(String(prototype)) : undefined,
        lease = manager instanceof Manager ? originalCapture.call(manager, entity as unknown as Entity) : undefined,
        health = Reflect.get(base, 'health'),
        fatigue = critter && Reflect.get(critter, 'fatigue'),
        sourceHealth = JSON.stringify(health && [health.points, health.adjustment, health.damage]),
        sourceFatigue = JSON.stringify(fatigue && [fatigue.points, fatigue.adjustment, fatigue.damage])
      if (
        !critter ||
        critter.combatSupported !== true ||
        base.type !== (rule.side === 'player' ? 'Pc' : 'Npc') ||
        !sameAuthorityWorld(map, entity.map)
      )
        fail('owned actor requires its explicit combat declaration')
      const validate = () => {
        if (
          this._p_disposed ||
          (lease && !lease.isCurrent()) ||
          !sameAuthorityWorld(map, entity.map) ||
          map.entityManager.entities.get(entity.id) !== entity ||
          entity.base !== base ||
          entity.critter !== critter ||
          base.prototype !== prototype ||
          Reflect.get(base, '_prototype') !== baseProto ||
          Reflect.get(critter, '_prototype') !== critterProto ||
          Reflect.get(entity, 'prototype') !== alias ||
          critter.combatSupported !== true ||
          (manager instanceof Manager && manager.prototypes.get(String(prototype)) !== canonical) ||
          Reflect.get(base, 'health') !== health ||
          Reflect.get(critter, 'fatigue') !== fatigue ||
          JSON.stringify(health && [health.points, health.adjustment, health.damage]) !== sourceHealth ||
          JSON.stringify(fatigue && [fatigue.points, fatigue.adjustment, fatigue.damage]) !== sourceFatigue
        )
          fail('owned resource allocation or immutable seed changed')
      }
      bind(
        rule.id,
        entity,
        'owned-combat',
        character => {
          const attributes = rule.side === 'player' ? character?.attributes : rule.attributes,
            level = rule.side === 'player' ? character?.level : rule.level
          if (!attributes || level === undefined) fail('canonical owned character build unavailable')
          return character?.creation && rule.side === 'player'
            ? deriveCreatedStats(attributes, level)
            : deriveNeutralStats(attributes, level)
        },
        validate,
        0,
        0,
        undefined,
        rule,
      )
    }
    if (retail) {
      if (retail.realtime !== true) fail('explicit reviewed realtime source mode required')
      this._p_sourceLifePolicy = captureOriginalSourceNpcLifePolicy(map, retail.catalog)
      for (const source of captureOriginalResourceSources({
        map,
        player,
        catalog: retail.catalog,
        actorIds: retail.actorIds,
      })) {
        bind(
          source.id,
          source.entity,
          source.profile,
          source.maximum,
          source.validate,
          source.initialHealthDamage,
          source.initialFatigueDamage,
          source,
        )
      }
    }
    this._p_state = freeze({ version: 2, clockMs: 0, sequence: 0, actors: rows })
    for (const row of rows)
      Object.defineProperty(this._p_binding(row.id).entity, 'combatLife', {
        value: this._p_reading(row).life,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    const owner = new WeakRef(this)
    reviewers.set(this, (entity, draft, prepared) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current._p_readActor(entity, draft, prepared)
    })
    sourceActorWordReaders.set(this, (entity, draft) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current._p_readPhysicalActorWords(entity, draft)
    })
    pc64ResistanceReaders.set(this, (entity, type, draft) => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      return current._p_readPc64ResistanceSource(entity, type, draft)
    })
    const current = () => {
      const value = owner.deref()
      if (!value) return fail('resource owner expired')
      return value
    }
    originalPcDamageAccess.set(
      this,
      Object.freeze<OriginalPcDamageAccess>({
        bind: (coordinator, actor) => current()._p_bindOriginalPcDamage(coordinator, actor),
        assertDyingVeto: (actor, draft) => current()._p_assertOriginalPcDyingVetoReading(actor, draft),
        deathReading: (actor, draft, finalizing) => current()._p_originalPcDeathReading(actor, draft, finalizing),
        finalizingDeath: (actor, draft) => current()._p_finalizingOriginalPcDeath(actor, draft),
        deathCheckpoint: actor => current()._p_originalPcDeathCheckpoint(actor),
        preparedDeath: (actor, prepared) => current()._p_preparedPcDeath(actor, prepared),
        prepareDeathRestore: (world, raw, clockMs, character) =>
          current()._p_prepareNativePcDeathRestore(world, raw, clockMs, character),
        read: (actor, draft) => current()._p_readOriginalPcDamage(actor, draft),
        hp: (coordinator, actor, damage, expected, draft) =>
          current()._p_stageOriginalPcHpDamage(coordinator, actor, damage, expected, draft),
        dyingVeto: (coordinator, actor, damage, healthSequence, draft) =>
          current()._p_stageOriginalPcDyingVeto(coordinator, actor, damage, healthSequence, draft),
        death: (coordinator, actor, result, damage, healthSequence, draft) =>
          current()._p_stageOriginalPcDeath(coordinator, actor, result, damage, healthSequence, draft),
        fatigue: (coordinator, actor, draft) => current()._p_stageOriginalPcZeroFatigue(coordinator, actor, draft),
        fatigueAbsolute: (coordinator, actor, damage, expectedBefore, draft) =>
          current()._p_stageOriginalPcFatigue(coordinator, actor, damage, expectedBefore, draft),
        unconscious: (actor, draft, prepared) => current()._p_originalPcUnconscious(actor, draft, prepared),
        prepareUnconsciousRestore: (world, raw, clockMs, character) =>
          current()._p_prepareNativePcUnconsciousRestore(world, raw, clockMs, character),
        poison: (coordinator, actor, draft) => current()._p_stageOriginalPcZeroPoison(coordinator, actor, draft),
      }),
    )
    revisionReaders.set(this, () => {
      const current = owner.deref()
      if (!current) return fail('resource owner expired')
      current._p_live()
      return `${current._p_epoch}/${current._p_revision}/${current._p_state.clockMs}/${current._p_state.sequence}`
    })
    this.validateCurrent()
  }
  //4EAB00/60 pass literal param6=0: include innate causes.603AD8 is
  // the original Special table pointer, not a process-global filter setting.
  readonly _p_sourceSpecialPolicy = Object.freeze({ profile: 'original-critical-param6-zero-v1', ignoreInnate: false })
  readonly _p_specialEffectsCache = new WeakMap<
    NonNullable<AuthorityResourceActorState['effects']>,
    readonly OriginalResourceEffect[]
  >()
  _p_live(): void {
    if (this._p_disposed) fail('resource owner ended')
  }
  _p_boundRaw(id: string): Bound {
    const row = this._p_bound.get(id)
    if (!row) return fail('actor has no admitted canonical resources')
    return row
  }
  _p_binding(id: string): Bound {
    const row = this._p_boundRaw(id)
    row.validate()
    return row
  }
  _p_character(draft?: ScriptTransactionDraft): ProgressionState | null {
    return typeof this._p_progression.stateForDraft === 'function'
      ? this._p_progression.stateForDraft(draft)
      : typeof this._p_progression.combatStats === 'function'
        ? this._p_progression.combatStats()
        : null
  }
  _p_maximum(row: AuthorityResourceActorState, character: ProgressionState | null) {
    return __p_maximumImpl(this, row, character)
  }
  _p_build(state = this._p_state, character = this._p_character()): string {
    return JSON.stringify(
      [...this._p_bound.values()].map(row => [row.id, this._p_maximum(this._p_row(state, row.id), character)]),
    )
  }
  _p_row(state: AuthorityResourceState, id: string): AuthorityResourceActorState {
    const row = state.actors.find(row => row.id === id)
    if (!row) return fail('canonical resource row missing')
    return row
  }
  _p_deathMaxima(row: AuthorityResourceActorState, death: PcDeathState | NpcDeathState, character = this._p_character()) {
    return __p_deathMaximaImpl(this, row, death, character)
  }
  _p_reading(row: AuthorityResourceActorState, character = this._p_character()) {
    return __p_readingImpl(this, row, character)
  }
  _p_readActor(entity: AuthorityEntity, draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources) {
    return __p_readActorImpl(this, entity, draft, prepared)
  }
  assertActor(entity: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    this._p_readActor(entity, draft)
  }
  _p_readPhysicalActorWords(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return __p_readPhysicalActorWordsImpl(this, entity, draft)
  }
  /** Detached current native list from this defining owner. Draft and restore
   * reads use the very same private candidate as health/fatigue, never a caller
   * supplied list or a second coordinator's journal. */
  readOriginalEffects(entity: AuthorityEntity, draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources) {
    return _readOriginalEffectsImpl(this, entity, draft, prepared)
  }
  /** True only while this private native effect setter is requesting the real
   * queue host. The actual Server uses it instead of borrowing a damage frame. */
  isOriginalEffectRecoveryRequest(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    kind: 'hp' | 'fatigue',
  ): boolean {
    this._p_live()
    sync(this._p_assertDraft(draft))
    const active = this._p_effectRecovery
    return !!active && active.actor === actor && active.draft === draft && active.kind === kind
  }
  isOriginalHealingRecoveryRequest(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    kind: 'hp' | 'fatigue',
  ): boolean {
    this._p_live()
    sync(this._p_assertDraft(draft))
    const active = this._p_healingRecovery
    return !!active && active.actor === actor && active.draft === draft && active.kind === kind
  }
  _p_requestHealingRecovery(actor: AuthorityEntity, draft: ScriptTransactionDraft, kind: 'hp' | 'fatigue', review: () => void) {
    return __p_requestHealingRecoveryImpl(this, actor, draft, kind, review)
  }
  stageOriginalCritterEffect(owner: AuthorityOriginalExpertiseEffects, actor: AuthorityEntity, effect: number, cause: number | null, draft: ScriptTransactionDraft) {
    return _stageOriginalCritterEffectImpl(this, owner, actor, effect, cause, draft)
  }
  /** Collision queries may reach initial Source NPCs without mutable Resource
   * ownership. Their current, verified HP is observation only. Retain just that
   * allocation and its Source operands, so later damage to another canonical
   * actor in this same transaction does not invalidate the observation. */
  readCollisionHitPoints(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readCollisionHitPointsImpl(this, entity, draft)
  }
  /** Observation only: no new Resource plan or draft mutator can be obtained
   * while the actual Engine finalizes its joint Resource/time-event state. */
  readFinalizingActor(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readFinalizingActorImpl(this, entity, draft)
  }
  _p_originalPcBound(actor: AuthorityEntity) {
    return __p_originalPcBoundImpl(this, actor)
  }
  _p_originalPcDamageOwner(bound: Bound, supplied?: unknown, draft?: ScriptTransactionDraft): object {
    const owner = this._p_originalPcDamageCoordinator?.deref()
    if (!owner || (supplied !== undefined && owner !== supplied))
      return fail('live original PC damage coordinator required')
    assertAuthoritySourcePcScriptDamageCoordinator(owner, this, bound.entity, draft)
    return owner
  }
  _p_bindOriginalPcDamage(coordinator: unknown, actor: AuthorityEntity) {
    return __p_bindOriginalPcDamageImpl(this, coordinator, actor)
  }
  _p_readOriginalPcDamage(actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_readOriginalPcDamageImpl(this, actor, draft)
  }
  _p_originalNpcBound(actor: AuthorityEntity) {
    return __p_originalNpcBoundImpl(this, actor)
  }
  _p_originalNpcFatigueOwner(bound: Bound, supplied?: unknown, draft?: ScriptTransactionDraft) {
    return __p_originalNpcFatigueOwnerImpl(this, bound, supplied, draft)
  }
  bindOriginalNpcFatigueCoordinator(coordinator: unknown, actor: AuthorityEntity) {
    return _bindOriginalNpcFatigueCoordinatorImpl(this, coordinator, actor)
  }
  readOriginalNpcFatigueState(actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readOriginalNpcFatigueStateImpl(this, actor, draft)
  }
  stageOriginalNpcZeroHp(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcZeroHpImpl(this, coordinator, actor, draft)
  }
  stageOriginalNpcHpAbsolute(coordinator: unknown, actor: AuthorityEntity, damage: number, expectedBefore: number, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcHpAbsoluteImpl(this, coordinator, actor, damage, expectedBefore, draft)
  }
  stageOriginalNpcFatigueAbsolute(coordinator: unknown, actor: AuthorityEntity, damage: number, expectedBefore: number, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcFatigueAbsoluteImpl(this, coordinator, actor, damage, expectedBefore, draft)
  }
  stageOriginalNpcZeroPoison(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcZeroPoisonImpl(this, coordinator, actor, draft)
  }
  stageOriginalNpcDeath(coordinator: unknown, actor: AuthorityEntity, result: AuthorityNativeNpcDeathResult, damage: number, healthSequence: number, draft: ScriptTransactionDraft) {
    return _stageOriginalNpcDeathImpl(this, coordinator, actor, result, damage, healthSequence, draft)
  }
  readOriginalNpcDeath(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readOriginalNpcDeathImpl(this, actor, draft)
  }
  readFinalizingOriginalNpcDeath(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
    this._p_live()
    if (!this._p_assertFinalizingDraft) fail('actual finalizing NPC death owner required')
    sync(this._p_assertFinalizingDraft(draft))
    return this._p_originalNpcDeathReading(actor, draft, true)
  }
  readPreparedOriginalNpcDeath(actor: AuthorityEntity, prepared: PreparedAuthorityResources) {
    return _readPreparedOriginalNpcDeathImpl(this, actor, prepared)
  }
  _p_originalNpcDeathReading(actor: AuthorityEntity, draft: ScriptTransactionDraft | undefined, finalizing: boolean) {
    return __p_originalNpcDeathReadingImpl(this, actor, draft, finalizing)
  }
  _p_stageOriginalPcHpDamage(coordinator: unknown, actor: AuthorityEntity, damage: number, expectedBeforeHealthDamage: number, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcHpDamageImpl(this, coordinator, actor, damage, expectedBeforeHealthDamage, draft)
  }
  _p_stageOriginalPcDyingVeto(coordinator: unknown, actor: AuthorityEntity, damage: number, healthSequence: number, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcDyingVetoImpl(this, coordinator, actor, damage, healthSequence, draft)
  }
  _p_stageOriginalPcDeath(coordinator: unknown, actor: AuthorityEntity, result: AuthoritySourcePcDeathResult, damage: number, healthSequence: number, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcDeathImpl(this, coordinator, actor, result, damage, healthSequence, draft)
  }
  _p_originalPcDeathReading(actor: AuthorityEntity, draft?: ScriptTransactionDraft, finalizing = false) {
    return __p_originalPcDeathReadingImpl(this, actor, draft, finalizing)
  }
  _p_assertOriginalPcDyingVetoReading(actor: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    if (this._p_originalPcDeathReading(actor, draft).outcome !== 'vetoed')
      fail('actual completed stationary PC Dying-veto reading required')
  }
  _p_originalPcDeathCheckpoint(actor: AuthorityEntity) {
    return __p_originalPcDeathCheckpointImpl(this, actor)
  }
  _p_preparedPcDeath(actor: AuthorityEntity, prepared: PreparedAuthorityResources) {
    return __p_preparedPcDeathImpl(this, actor, prepared)
  }
  _p_finalizingOriginalPcDeath(actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_finalizingOriginalPcDeathImpl(this, actor, draft)
  }
  _p_deathReadingPlan(candidate: DraftPlan, finalizing: boolean) {
    return __p_deathReadingPlanImpl(this, candidate, finalizing)
  }
  _p_stageOriginalPcZeroFatigue(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcZeroFatigueImpl(this, coordinator, actor, draft)
  }
  _p_stageOriginalPcFatigue(coordinator: unknown, actor: AuthorityEntity, damage: number, expectedBefore: number, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcFatigueImpl(this, coordinator, actor, damage, expectedBefore, draft)
  }
  /** Only reached after the defining PC/NPC coordinator and supported-life
   * gates above. Admitted Source entities are runtime instances, not native
   * prototypes. Positive FT makes the supported unconscious queries false;
   * zero FT remains gated until all four transition owners are connected. */
  _p_originalPcUnconscious(actor: AuthorityEntity, draft?: ScriptTransactionDraft, prepared?: PreparedAuthorityResources) {
    return __p_originalPcUnconsciousImpl(this, actor, draft, prepared)
  }
  _p_writeOriginalFatigue(bound: Bound, type: 15 | 16, damage: number, draft: ScriptTransactionDraft, transition?: (operation: import('./AuthoritySourcePcScriptDamage').AuthorityPcFatigueOperation) => void) {
    return __p_writeOriginalFatigueImpl(this, bound, type, damage, draft, transition)
  }
  _p_stageOriginalPcZeroPoison(coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft) {
    return __p_stageOriginalPcZeroPoisonImpl(this, coordinator, actor, draft)
  }
  readSourcePcConstitution(entity: AuthorityEntity, query: OriginalSourceConstitutionQuery, draft: ScriptTransactionDraft) {
    return _readSourcePcConstitutionImpl(this, entity, query, draft)
  }
  readSourcePcPerception(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourcePcPerceptionImpl(this, entity, draft)
  }
  readSourcePcCriticalHitChart(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readSourcePcCriticalHitChartImpl(this, entity, draft)
  }
  readSourcePcHealRate(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readSourcePcHealRateImpl(this, entity, draft)
  }
  _p_readPc64ResistanceSource(entity: AuthorityEntity, type: OriginalResistanceType, draft?: ScriptTransactionDraft) {
    return __p_readPc64ResistanceSourceImpl(this, entity, type, draft)
  }
  has(id: string): boolean {
    this._p_live()
    return this._p_bound.has(id)
  }
  maximum(id: string, character = this._p_character()): { maxHealth: number; maxFatigue: number } {
    this._p_live()
    return this._p_maximum(this._p_row(this._p_state, id), character)
  }
  readCurrent(
    id: string,
    character = this._p_character(),
    candidate?: AuthorityOwnedResourceCandidate,
  ): AuthorityResourceReading {
    this._p_live()
    return this._p_reading(this._p_row(candidate ? this._p_plan(candidate).after : this._p_state, id), character)
  }
  /** Host finalizers may read their already-owned candidate after invocation
   * methods are revoked. This performs no draft calls and grants no mutation. */
  readingForDraft(id: string, draft: ScriptTransactionDraft): AuthorityResourceReading {
    this._p_live()
    const token = this._p_drafts.get(draft),
      candidate = token && this._p_pending.get(token)
    const plan = candidate && this._p_owned.get(candidate.owned)
    if (token && !plan) fail('resource draft facts expired')
    return this._p_reading(this._p_row(plan?.after ?? this._p_state, id), this._p_character(draft))
  }
  readingForPrepared(id: string, prepared: PreparedAuthorityResources): AuthorityResourceReading {
    const bound = this._p_binding(id)
    return this._p_readActor(bound.entity, undefined, prepared)
  }
  publicView() {
    return _publicViewImpl(this)
  }
  validateCurrent(): void {
    this._p_live()
    this._p_check(this._p_state, this._p_state.clockMs)
    for (const row of this._p_state.actors)
      if (this._p_binding(row.id).entity.combatLife !== this._p_reading(row).life)
        fail('life projection changed outside canonical resources')
  }
  snapshot(): AuthorityResourceState {
    this.validateCurrent()
    return clone(this._p_state)
  }
  assertCheckpointable(): void {
    this.validateCurrent()
    if (this._p_pcDying || this._p_npcDying.size)
      fail('native Dying-veto/default-death state requires its explicit checkpoint schema')
  }
  /** A saved PC-death join cannot serialize another actor's private, currently
   * unsaved NPC-death provenance. Keep this check independent of the PC gate. */
  assertNpcCheckpointable(actor?: AuthorityEntity, result?: AuthorityNativeNpcDeathResult) {
    return _assertNpcCheckpointableImpl(this, actor, result)
  }
  _p_plan(candidate: AuthorityOwnedResourceCandidate) {
    return __p_planImpl(this, candidate)
  }
  beginOwnedTransition(clockMs = this._p_state.clockMs) {
    return _beginOwnedTransitionImpl(this, clockMs)
  }
  ownedActor(candidate: AuthorityOwnedResourceCandidate, id: string): AuthorityResourceActorState {
    const plan = this._p_plan(candidate)
    if (this._p_binding(id).profile !== 'owned-combat') return fail('owned combat cannot write retail resources')
    return this._p_row(plan.after, id)
  }
  _p_note(plan: OwnedPlan, id: string, kind: 'hp' | 'fatigue' | 'poison', before: AuthorityResourceReading, changes: AuthorityVitalsChange[], character = this._p_character(), preserveDeathSequence = false) {
    return __p_noteImpl(this, plan, id, kind, before, changes, character, preserveDeathSequence)
  }
  _p_checkEffects(value: unknown, bound: Bound) {
    return __p_checkEffectsImpl(this, value, bound)
  }
  _p_check(input: unknown, clockMs: number, character = this._p_character(), pcDying = this._p_pcDying, npcDying = this._p_npcDying, pcUnconscious = this._p_pcUnconscious) {
    return __p_checkImpl(this, input, clockMs, character, pcDying, npcDying, pcUnconscious)
  }
  _p_prepare(afterInput: AuthorityResourceState, changes: readonly AuthorityVitalsChange[], character = this._p_character(), restore = false, pcDying = this._p_pcDying, npcDying = this._p_npcDying, pcUnconscious = this._p_pcUnconscious) {
    return __p_prepareImpl(this, afterInput, changes, character, restore, pcDying, npcDying, pcUnconscious)
  }
  prepareOwnedTransition(candidate: AuthorityOwnedResourceCandidate, character = this._p_character()) {
    return _prepareOwnedTransitionImpl(this, candidate, character)
  }
  prepareRestore(raw: unknown, clockMs: number, character = this._p_character()) {
    return _prepareRestoreImpl(this, raw, clockMs, character)
  }
  _p_prepareNativePcUnconsciousRestore(world: import('./AuthorityOriginalSpellWorld').default, raw: unknown, clockMs: number, character: ProgressionState | null) {
    return __p_prepareNativePcUnconsciousRestoreImpl(this, world, raw, clockMs, character)
  }
  _p_prepareNativePcDeathRestore(world: import('./AuthorityOriginalSpellWorld').default, raw: unknown, clockMs: number, character: ProgressionState | null) {
    return __p_prepareNativePcDeathRestoreImpl(this, world, raw, clockMs, character)
  }
  prepareNativeNpcDeathRestore(world: import('./AuthorityOriginalSpellWorld').default, raw: unknown, clockMs: number, character: ProgressionState | null) {
    return _prepareNativeNpcDeathRestoreImpl(this, world, raw, clockMs, character)
  }
  _p_operation<T>(draft: ScriptTransactionDraft, action: () => T): T {
    this._p_live()
    sync(this._p_assertDraft(draft))
    return draft.guard(action)
  }
  _p_candidate(draft: ScriptTransactionDraft) {
    return __p_candidateImpl(this, draft)
  }
  readResources(id: string | null, draft: ScriptTransactionDraft): AuthorityResourceReading | null {
    return this._p_operation(draft, () => {
      if (id === null || !this._p_bound.has(id)) return null
      const candidate = this._p_candidate(draft)
      return this._p_reading(this._p_row(this._p_plan(candidate.owned).after, id), this._p_character(draft))
    })
  }
  _p_resourceActor(id: string | null) {
    return __p_resourceActorImpl(this, id)
  }
  healHp(id: string | null, amount: number, draft: ScriptTransactionDraft) {
    return _healHpImpl(this, id, amount, draft)
  }
  healFatigue(id: string | null, amount: number, draft: ScriptTransactionDraft) {
    return _healFatigueImpl(this, id, amount, draft)
  }
  finalizeDraft(draft: ScriptTransactionDraft) {
    return _finalizeDraftImpl(this, draft)
  }
  /** Exact finite Bound.validate dependencies, captured as weak raw DATA.
   * No callback is delegated to the recipe. Mutable native Set backing is
   * semantic because Social legitimately replaces an equal empty _set. */
  _p_capturePlanningSeeds(manager: Manager, selected: readonly PlanningActor[]) {
    return __p_capturePlanningSeedsImpl(this, manager, selected)
  }
  _p_releasePlanningSeeds(work: PlanningLife): void {
    disposeAuthorityRawPlanningData(work.seeds.recipe)
    const manager = planningReference(work.manager)
    if (manager) {
      for (const document of work.seeds.documents) disposeManagerPlanningSourceDocument(manager, document.stamp)
      for (const allocation of work.seeds.allocations) disposeManagerPlanningAllocation(manager, allocation.stamp)
      for (const actor of work.actors) disposeManagerPlanningAllocation(manager, actor.allocation)
    }
  }
  /** Trusted batch admission OUTSIDE the numeric solver. The scalar rows
   * contain no actor references and no callback is accepted from the caller. */
  capturePlanningLife(draft: ScriptTransactionDraft, actors: readonly AuthorityEntity[]) {
    return _capturePlanningLifeImpl(this, draft, actors)
  }
  /** Read-only fatigue/PE on the already captured, genuinely unbound Source
   * actor. Added DATA observations join the same preparation/apply/undo fence. */
  readPlanningSourcePerception(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft, actor: AuthorityEntity) {
    return _readPlanningSourcePerceptionImpl(this, proof, draft, actor)
  }
  _p_planningLife(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft): PlanningLife {
    const work = proof && typeof proof === 'object' ? planningWeakGet.call(planningLives, proof) : undefined
    if (!work || planningReference(work.owner) !== this || planningReference(work.draft) !== draft)
      fail('unminted foreign or expired planning resource proof')
    return work
  }
  _p_assertPlanningLife(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft, internal = false, slice?: CollisionLifeSlice) {
    return __p_assertPlanningLifeImpl(this, proof, draft, internal, slice)
  }
  /** Callback-free: no draft method, Source validator or maxima supplier runs. */
  assertPlanningLife(
    proof: AuthorityResourcePlanningLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    return this._p_assertPlanningLife(proof, draft)
  }
  _p_reviewPlanningLife(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft, internal = false, slice?: CollisionLifeSlice) {
    return __p_reviewPlanningLifeImpl(this, proof, draft, internal, slice)
  }
  /** Full genuine owner/maxima review, deliberately OUTSIDE the pure solver. */
  reviewPlanningLife(proof: AuthorityResourcePlanningLifeProof, draft: ScriptTransactionDraft) {
    return _reviewPlanningLifeImpl(this, proof, draft)
  }
  discardPlanningLife(proof: AuthorityResourcePlanningLifeProof) {
    return _discardPlanningLifeImpl(this, proof)
  }

  captureCollisionLife(draft: ScriptTransactionDraft, actor: AuthorityEntity) {
    return _captureCollisionLifeImpl(this, draft, actor)
  }
  _p_collisionLife(proof: AuthorityResourceCollisionLifeProof, draft: ScriptTransactionDraft): CollisionLifeWork {
    this._p_live()
    const work =
      proof && typeof proof === 'object'
        ? (planningWeakGet.call(collisionLives, proof) as CollisionLifeWork | undefined)
        : undefined
    if (!work || planningReference(work.owner) !== this || planningReference(work.draft) !== draft)
      fail('unminted foreign or expired collision life proof')
    return work
  }
  assertCollisionLife(
    proof: AuthorityResourceCollisionLifeProof,
    draft: ScriptTransactionDraft,
  ): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
    const work = this._p_collisionLife(proof, draft)
    return this._p_assertPlanningLife(work.captured.proof, draft, false, work.slice)
  }
  reviewCollisionLife(proof: AuthorityResourceCollisionLifeProof, draft: ScriptTransactionDraft) {
    return _reviewCollisionLifeImpl(this, proof, draft)
  }
  discardCollisionLife(proof: AuthorityResourceCollisionLifeProof) {
    return _discardCollisionLifeImpl(this, proof)
  }

  /** Read-only effective ST of the explicitly admitted initial Source
   * NPC profiles. The immutable Source owns its raw stat/effect recipe; the
   * current Resource owner and actual draft remain independent requirements. */
  readSourceNpcStrength(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readSourceNpcStrengthImpl(this, entity, draft)
  }
  /** Effective stat8 uses this same retained initial Source recipe and its
   * private actor binding, including carry effects and the original clamp. */
  readSourceNpcCarryCapacity(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readSourceNpcCarryCapacityImpl(this, entity, draft)
  }
  readSourceNpcDamageBonus(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcDamageBonusImpl(this, entity, draft)
  }

  /** Genuine initial Source NPC PE. The private binding, Source allocation,
   * current transaction and canonical header close independently of suppliers. */
  readSourceNpcPerception(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcPerceptionImpl(this, entity, draft)
  }

  /** CN uses the existing maximum-resource Source dependency and keeps the
   * same independent DATA, allocation, transaction and supplier closes. */
  readSourceNpcConstitution(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcConstitutionImpl(this, entity, draft)
  }

  /** Effective stat17 shares the authenticated resource-maximum recipe. */
  readSourceNpcLevel(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcLevelImpl(this, entity, draft)
  }

  readSourceNpcHealRate(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcHealRateImpl(this, entity, draft)
  }
  /** Initial NPC resistance terms only. This joins the genuine allocation,
   * Source and transaction; it grants neither damage nor equipment writes. */
  readSourceNpcResistanceSource(entity: AuthorityEntity, type: OriginalResistanceType, draft?: ScriptTransactionDraft) {
    return _readSourceNpcResistanceSourceImpl(this, entity, type, draft)
  }

  /** Authenticated read-only Source17208/17092 DX/effect/bounds terms. Current
   * actor/controlled-PC word decisions remain in the native Speed kernel;
   * these facts never authorize a stat, equipment, AID or movement write. */
  readSourceNpcMotionTerms(entity: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readSourceNpcMotionTermsImpl(this, entity, draft)
  }

  /** Same immutable Source/effect recipe as native Resource reads; no owned
   * MagicTech profile or detached actor DTO supplies these terms. */
  readSourceAptitudeTerms(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceAptitudeTermsImpl(this, entity, draft)
  }

  /** Read-only current NPC Source recipe. PC ranks/training require the
   * genuine campaign and progression owners and are not inferred from a PRO. */
  readSourceCombatSkillTerms(entity: AuthorityEntity, skill: OriginalSourceCombatSkillId, draft: ScriptTransactionDraft) {
    return _readSourceCombatSkillTermsImpl(this, entity, skill, draft)
  }

  /** Current admitted Source effect/cause order; no manufactured identity fold. */
  readSourceSpecialFold(entity: AuthorityEntity, special: 3 | 4 | 5 | 6 | 9, input: number, draft: ScriptTransactionDraft) {
    return _readSourceSpecialFoldImpl(this, entity, special, input, draft)
  }

  /**4EA4A0 over the actual admitted Source effect IDs. An empty effect rule
   * still counts; a stat fold or caller-supplied list cannot stand in for it. */
  readSourceEffectCount(entity: AuthorityEntity, effect: number, draft: ScriptTransactionDraft) {
    return _readSourceEffectCountImpl(this, entity, effect, draft)
  }

  bindExpertiseEffects(owner: AuthorityOriginalExpertiseEffects) {
    return _bindExpertiseEffectsImpl(this, owner)
  }
  unbindExpertiseEffects(owner: AuthorityOriginalExpertiseEffects): void {
    const current = expertiseOwners.get(this)
    if (!current) return
    if (current.owner !== owner) fail('runtime expertise belongs to another owner')
    expertiseOwners.delete(this)
  }

  readSourceNpcArmorClass(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourceNpcArmorClassImpl(this, entity, draft)
  }
  readSourcePcArmorClass(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourcePcArmorClassImpl(this, entity, draft)
  }

  readSourcePcDamageBonus(entity: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _readSourcePcDamageBonusImpl(this, entity, draft)
  }

  /** Private tuple/liveness only. Full Source/resource validation must run
   * independently before this callback-free tail fence. No resource verdict,
   * state epoch, write permission or actor enrollment is minted here. */
  assertSourceMetadata(
    map: AuthorityMap,
    id: string,
    entity: AuthorityEntity,
    profile: AuthorityResourceProfile,
  ): void {
    this._p_live()
    const bound = sourceApply(planningGet, this._p_bound, [id]) as Bound | undefined
    if (this._p_map !== map || !bound || bound.entity !== entity || bound.profile !== profile || !bound.source)
      fail('Source resource metadata tuple changed')
  }

  clear() {
    return _clearImpl(this)
  }
}

export const capturePlanningLife = AuthorityResources.prototype.capturePlanningLife,
  assertPlanningLife = AuthorityResources.prototype.assertPlanningLife,
  reviewPlanningLife = AuthorityResources.prototype.reviewPlanningLife,
  discardPlanningLife = AuthorityResources.prototype.discardPlanningLife
export const collisionHitPoints = AuthorityResources.prototype.readCollisionHitPoints
export function readAuthorityResourceCollisionHitPoints(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(collisionHitPoints, owner, [entity, draft])
}
export function captureAuthorityResourcePlanningLife(
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
  actors: readonly AuthorityEntity[],
): AuthorityResourcePlanningLifeCapture {
  return capturePlanningLife.call(resources, draft, actors)
}
export function assertAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return assertPlanningLife.call(resources, proof, draft)
}
export function reviewAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return reviewPlanningLife.call(resources, proof, draft)
}
export function discardAuthorityResourcePlanningLife(
  proof: AuthorityResourcePlanningLifeProof,
  resources: AuthorityResources,
): void {
  discardPlanningLife.call(resources, proof)
}
export const collisionLifeCapture = AuthorityResources.prototype.captureCollisionLife,
  collisionLifeAssert = AuthorityResources.prototype.assertCollisionLife,
  collisionLifeReview = AuthorityResources.prototype.reviewCollisionLife,
  collisionLifeDiscard = AuthorityResources.prototype.discardCollisionLife
export function captureAuthorityResourceCollisionLife(
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
): AuthorityResourceCollisionLifeCapture {
  return collisionLifeCapture.call(resources, draft, actor)
}
export function assertAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return collisionLifeAssert.call(resources, proof, draft)
}
export function reviewAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  return collisionLifeReview.call(resources, proof, draft)
}
export function discardAuthorityResourceCollisionLife(
  proof: AuthorityResourceCollisionLifeProof,
  resources: AuthorityResources,
): void {
  collisionLifeDiscard.call(resources, proof)
}

export const resourceSourceMetadata = AuthorityResources.prototype.assertSourceMetadata
/** Genuine private Source resource binding only; no Source/effect provider call. */
export function assertAuthorityResourceSourceMetadata(
  owner: AuthorityResources,
  map: AuthorityMap,
  id: string,
  entity: AuthorityEntity,
  profile: AuthorityResourceProfile,
): void {
  sourceApply(resourceSourceMetadata, owner, [map, id, entity, profile])
}

export const resourceSourceNpcStrength = AuthorityResources.prototype.readSourceNpcStrength
/** Actual Source owner/current effects only; no attack, equipment or stat write grant. */
export function readAuthorityResourceSourceNpcStrength(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcStrength, owner, [entity, draft]) as number
}
export const resourceSourceNpcCarryCapacity = AuthorityResources.prototype.readSourceNpcCarryCapacity
export function readAuthorityResourceSourceNpcCarryCapacity(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcCarryCapacity, owner, [entity, draft]) as number
}
export const resourceSourceNpcDamageBonus = AuthorityResources.prototype.readSourceNpcDamageBonus
export function readAuthorityResourceSourceNpcDamageBonus(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcDamageBonus, owner, [entity, draft]) as number
}

export const resourceSourceNpcLevel = AuthorityResources.prototype.readSourceNpcLevel
export function readAuthorityResourceSourceNpcLevel(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(resourceSourceNpcLevel, owner, [entity, draft]) as number
}

export const resourceSourceNpcMotionTerms = AuthorityResources.prototype.readSourceNpcMotionTerms
/** Genuine Source17208 recipe only. Feed fresh DX/effects/bounds to the pure
 * Speed kernel inside an independently authenticated current-word scope. */
export function readAuthorityResourceSourceNpcMotionTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): OriginalSourceNpcMotionTerms {
  return sourceApply(resourceSourceNpcMotionTerms, owner, [entity, draft]) as OriginalSourceNpcMotionTerms
}
export const sourceAptitudeTerms = AuthorityResources.prototype.readSourceAptitudeTerms
export function readAuthorityResourceSourceAptitudeTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalSourceAptitudeTerms {
  return sourceApply(sourceAptitudeTerms, owner, [entity, draft]) as OriginalSourceAptitudeTerms
}
export type { OriginalSourceNpcMotionTerms } from './OriginalResourceSources'

export const sourceSpecialFold = AuthorityResources.prototype.readSourceSpecialFold
export const sourceEffectCount = AuthorityResources.prototype.readSourceEffectCount
export function readAuthorityResourceSourceEffectCount(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  effect: number,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceEffectCount, owner, [entity, effect, draft])
}
export const sourcePcHealRate = AuthorityResources.prototype.readSourcePcHealRate
export const sourcePcCriticalHitChart = AuthorityResources.prototype.readSourcePcCriticalHitChart
export const sourcePcConstitution = AuthorityResources.prototype.readSourcePcConstitution
export function readAuthorityResourceSourcePcConstitution(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  query: OriginalSourceConstitutionQuery,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcConstitution, owner, [entity, query, draft])
}
export function readAuthorityResourceSourcePcCriticalHitChart(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcCriticalHitChart, owner, [entity, draft])
}
export function readAuthorityResourceSourcePcHealRate(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcHealRate, owner, [entity, draft])
}
export const finalizingActorRead = AuthorityResources.prototype.readFinalizingActor
export function readAuthorityResourceFinalizingActor(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityResourceReading {
  return sourceApply(finalizingActorRead, owner, [entity, draft])
}
export function readAuthorityResourceSourceSpecialFold(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  special: 3 | 4 | 5 | 6 | 9,
  input: number,
  draft: ScriptTransactionDraft,
): OriginalSourceSpecialFoldReading {
  return sourceApply(sourceSpecialFold, owner, [entity, special, input, draft]) as OriginalSourceSpecialFoldReading
}
export const sourceCombatSkillTerms = AuthorityResources.prototype.readSourceCombatSkillTerms
export function readAuthorityResourceSourceCombatSkillTerms(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  skill: OriginalSourceCombatSkillId,
  draft: ScriptTransactionDraft,
): OriginalSourceCombatSkillTerms {
  return sourceApply(sourceCombatSkillTerms, owner, [entity, skill, draft]) as OriginalSourceCombatSkillTerms
}

export const sourcePcArmorRead = AuthorityResources.prototype.readSourcePcArmorClass
export function readAuthorityResourceSourcePcArmorClass(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalPcArmorSource {
  return sourceApply(sourcePcArmorRead, owner, [actor, draft]) as OriginalPcArmorSource
}
export const sourceNpcArmorRead = AuthorityResources.prototype.readSourceNpcArmorClass
export function readAuthorityResourceSourceNpcArmorClass(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): OriginalNpcArmorSource {
  return sourceApply(sourceNpcArmorRead, owner, [actor, draft]) as OriginalNpcArmorSource
}

export const sourceNpcPerception = AuthorityResources.prototype.readSourceNpcPerception
export const sourceNpcConstitution = AuthorityResources.prototype.readSourceNpcConstitution
export const sourceNpcHealRate = AuthorityResources.prototype.readSourceNpcHealRate
export function readAuthorityResourceSourceNpcHealRate(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcHealRate, owner, [actor, draft]) as number
}
export const sourceNpcResistance = AuthorityResources.prototype.readSourceNpcResistanceSource
export function readAuthorityResourceSourceNpcResistanceSource(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  type: OriginalResistanceType,
  draft?: ScriptTransactionDraft,
): OriginalSourceNpcResistanceSource {
  return sourceApply(sourceNpcResistance, owner, [actor, type, draft]) as OriginalSourceNpcResistanceSource
}
export function readAuthorityResourceSourceNpcConstitution(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcConstitution, owner, [actor, draft]) as number
}
export const npcFatigueBind = AuthorityResources.prototype.bindOriginalNpcFatigueCoordinator,
  npcFatigueState = AuthorityResources.prototype.readOriginalNpcFatigueState,
  npcZeroHp = AuthorityResources.prototype.stageOriginalNpcZeroHp,
  npcFatigueAbsolute = AuthorityResources.prototype.stageOriginalNpcFatigueAbsolute,
  npcZeroPoison = AuthorityResources.prototype.stageOriginalNpcZeroPoison
export function bindAuthorityResourceOriginalNpcFatigueCoordinator(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
): void {
  sourceApply(npcFatigueBind, owner, [coordinator, actor])
}
export function readAuthorityResourceOriginalNpcFatigueState(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): ReturnType<AuthorityResources['readOriginalNpcFatigueState']> {
  return sourceApply(npcFatigueState, owner, [actor, draft])
}
export function stageAuthorityResourceOriginalNpcZeroHp(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcZeroHp, owner, [coordinator, actor, draft])
}
export const npcHpAbsolute = AuthorityResources.prototype.stageOriginalNpcHpAbsolute
export const effectRecoveryRequest = AuthorityResources.prototype.isOriginalEffectRecoveryRequest
export function isAuthorityResourceEffectRecoveryRequest(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'hp' | 'fatigue',
): boolean {
  return sourceApply(effectRecoveryRequest, owner, [actor, draft, kind]) as boolean
}
export const healingRecoveryRequest = AuthorityResources.prototype.isOriginalHealingRecoveryRequest
export function isAuthorityResourceHealingRecoveryRequest(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'hp' | 'fatigue',
): boolean {
  return sourceApply(healingRecoveryRequest, owner, [actor, draft, kind]) as boolean
}
export const npcDeathStage = AuthorityResources.prototype.stageOriginalNpcDeath,
  npcDeathRead = AuthorityResources.prototype.readOriginalNpcDeath
export function stageAuthorityResourceOriginalNpcDeath(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  result: AuthorityNativeNpcDeathResult,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcDeathStage, owner, [coordinator, actor, result, damage, healthSequence, draft])
}
export function readAuthorityResourceOriginalNpcDeath(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
  return sourceApply(npcDeathRead, owner, [actor, draft])
}
export function stageAuthorityResourceOriginalNpcHpAbsolute(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcHpAbsolute, owner, [coordinator, actor, damage, expectedBefore, draft])
}
export function stageAuthorityResourceOriginalNpcFatigueAbsolute(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcFatigueAbsolute, owner, [coordinator, actor, damage, expectedBefore, draft])
}
export function stageAuthorityResourceOriginalNpcZeroPoison(
  owner: AuthorityResources,
  coordinator: unknown,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): void {
  sourceApply(npcZeroPoison, owner, [coordinator, actor, draft])
}
/** Read-only genuine Source NPC PE; no owner, Source or draft substitution. */
export function readAuthorityResourceSourceNpcPerception(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourceNpcPerception, owner, [actor, draft]) as number
}

export const resourcePlanningSourcePerception = AuthorityResources.prototype.readPlanningSourcePerception
export function readAuthorityResourcePlanningSourcePerception(
  owner: AuthorityResources,
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
): OriginalSourceNpcPerceptionReading {
  return sourceApply(resourcePlanningSourcePerception, owner, [proof, draft, actor])
}

export const finalizingNpcDeathRead = AuthorityResources.prototype.readFinalizingOriginalNpcDeath
export function readAuthorityResourceFinalizingOriginalNpcDeath(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['readFinalizingOriginalNpcDeath']>
): ReturnType<AuthorityResources['readFinalizingOriginalNpcDeath']> {
  return Reflect.apply(finalizingNpcDeathRead, owner, args)
}

export const preparedNpcDeathRead = AuthorityResources.prototype.readPreparedOriginalNpcDeath,
  npcDeathRestore = AuthorityResources.prototype.prepareNativeNpcDeathRestore,
  npcDeathCheckpointAssert = AuthorityResources.prototype.assertNpcCheckpointable
export function readAuthorityResourcePreparedNpcDeath(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['readPreparedOriginalNpcDeath']>
): ReturnType<AuthorityResources['readPreparedOriginalNpcDeath']> {
  return sourceApply(preparedNpcDeathRead, owner, args)
}
export function prepareAuthorityResourceNativeNpcDeathRestore(
  owner: AuthorityResources,
  ...args: Parameters<AuthorityResources['prepareNativeNpcDeathRestore']>
): PreparedAuthorityResources {
  return sourceApply(npcDeathRestore, owner, args)
}
export function assertAuthorityResourceNpcDeathCheckpoint(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  result: AuthorityNativeNpcDeathResult,
): void {
  sourceApply(npcDeathCheckpointAssert, owner, [actor, result])
}

export const sourcePcDamageBonus = AuthorityResources.prototype.readSourcePcDamageBonus
export function readAuthorityResourceSourcePcDamageBonus(
  owner: AuthorityResources,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcDamageBonus, owner, [entity, draft])
}

export const sourcePcPerceptionRead = AuthorityResources.prototype.readSourcePcPerception
export function readAuthorityResourceSourcePcPerception(
  owner: AuthorityResources,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceApply(sourcePcPerceptionRead, owner, [actor, draft]) as number
}

export const bindExpertise = AuthorityResources.prototype.bindExpertiseEffects,
  unbindExpertise = AuthorityResources.prototype.unbindExpertiseEffects
export function bindAuthorityResourceExpertiseEffects(
  resources: AuthorityResources,
  owner: AuthorityOriginalExpertiseEffects,
): void {
  sourceApply(bindExpertise, resources, [owner])
}
export function unbindAuthorityResourceExpertiseEffects(
  resources: AuthorityResources,
  owner: AuthorityOriginalExpertiseEffects,
): void {
  sourceApply(unbindExpertise, resources, [owner])
}
