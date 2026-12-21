import type { OriginalPcArmorSource, OriginalNpcArmorSource } from '../../combat/OriginalArmorClass'
import type { OriginalSourceCombatSkillTerms, OriginalSourceCombatSkillId } from '../../combat/OriginalSourceCombatSkill'
// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSourceAptitudeTerms } from '../../combat/OriginalSourceAptitude'
import type { OriginalSourceActorWords } from '../OriginalSourceActorWords'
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
} from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import GameMap from '../../../shared/map/GameMap'
import { deriveCreatedStats } from '../../../shared/character/CharacterCreation'
import { deriveNeutralStats } from '../../../shared/character/NeutralStats'
import { originalCurrentResource, type OriginalResourceEffect } from '../../../shared/character/OriginalCritterResources'
import {
  addOriginalEffect,
  removeOriginalEffect,
  type OriginalEffectMutationHost,
} from '../../../shared/character/OriginalEffectMutation'
import type { OriginalResistanceType } from '../../../shared/character/OriginalCritterDamage'
import { planOriginalCritterHpHealing } from '../../../shared/character/OriginalCritterHpHealing'
import { planOriginalCritterFatigueHealing } from '../../../shared/character/OriginalCritterFatigueHealing'
import { setOriginalCritterFatigueDamage } from '../../combat/OriginalFatigueDamage'
import { FATIGUE_RECOVERY_INTERVAL_MS, type CombatLife, type CombatRules } from '../../../shared/combat/Combat'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import CharacterProgression from '../CharacterProgression'
import type { ProgressionState } from '../CharacterProgression'
import { prepareOwnWrites } from '../InventoryOwnership'
import {
  ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS,
  captureOriginalResourceSources,
  type OriginalResourceSource,
  type OriginalSourceSpecialFoldReading,
  type OriginalPc64ResistanceSource,
  type OriginalSourceNpcResistanceSource,
  type OriginalSourceNpcMotionTerms,
  type OriginalSourceConstitutionQuery,
} from '../OriginalResourceSources'
import type { OriginalSocialCatalog } from '../../dialogue/OriginalSocialCatalog'
import {
  captureOriginalSourceNpcLifePolicy,
  captureOriginalSourceNpcLife,
  captureOriginalSourceNpcPerception,
  disposeOriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifePolicy,
  type OriginalSourceNpcLifeReading,
  type OriginalSourceNpcPerceptionReading,
} from '../OriginalSourceNpcLife'
import {
  assertAuthoritySourcePcScriptDamageCoordinator,
  assertAuthoritySourcePcDyingStage,
  assertAuthoritySourcePcDeathResult,
  performAuthoritySourcePcFatigueOperation,
  healAuthoritySourcePcFatigue,
  type AuthoritySourcePcDeathResult,
} from '../AuthoritySourcePcScriptDamage'
import { assertAuthoritySourceNpcScriptDamageCoordinator } from '../AuthoritySourceNpcScriptDamage'
import {
  isAuthoritySourceNpcResourceCoordinator,
  assertAuthoritySourceNpcResourceCoordinator,
} from '../AuthoritySourceNpcResources'
import {
  assertAuthorityNativeNpcDamageCoordinator,
  isAuthorityNativeNpcDamageCoordinator,
  assertAuthorityNativeNpcDyingStage,
  assertAuthorityNativeNpcDeathResult,
  type AuthorityNativeNpcDeathResult,
} from '../AuthorityNativeNpcDamage'
import {
  assertAuthorityNativeActorHealthCoordinator,
  assertAuthorityNativeRunningFatigueCoordinator,
  isAuthorityNativeRunningFatigueCoordinator,
} from '../AuthorityNativeRunningFatigue'
import { authorityEntities, sameAuthorityWorld } from '../AuthorityWorldScope'
import type { ActorEntity, AuthorityEntity, AuthorityMap, Transaction, OwnWrite } from '../AuthorityTypes'
import type AuthorityOriginalExpertiseEffects from '../AuthorityOriginalExpertiseEffects'
import { OriginalExpertiseContent } from '../OriginalExpertiseContent'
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
} from '../AuthorityRawPlanningData'
import AuthorityResources from '../AuthorityResources'
import {
  MAX_NATIVE_EFFECTS,
  clock,
  clone,
  dense,
  expertiseOwners,
  expertiseRule,
  fail,
  freeze,
  planningBounds,
  planningDescriptor,
  planningMapManagerGetter,
  planningMapPrototype,
  planningPrototype,
  planningRaw,
  planningRegistry,
  record,
  sint,
  sourceApply,
  sourceDescriptor,
  sourceIsProxy,
  sourceMapGet,
  sourceMotionHeaderKeys,
  sourceOwn,
  sourceProgressionRoles,
  sourceProgressionState,
  sourceProgressionValidate,
  sync,
  type AuthorityOriginalDeathMaxima,
  type AuthorityOriginalPcDamageState,
  type AuthorityOriginalPcDeathCheckpointReading,
  type AuthorityOwnedResourceCandidate,
  type AuthorityResourceActorState,
  type AuthorityResourceEffect,
  type AuthorityResourceReading,
  type AuthorityResourceState,
  type AuthorityVitalsChange,
  type Bound,
  type DraftPlan,
  type NpcDeathState,
  type OwnedPlan,
  type PcDeathState,
  type PlanningPrepared,
  type PreparedAuthorityResources,
} from './support'

export function _m__p_maximum(_self: AuthorityResources, 
  row: AuthorityResourceActorState,
  character: ProgressionState | null,
): { maxHealth: number; maxFatigue: number } {
  const bound = _self._p_boundRaw(row.id),
    source = bound.source
  if (!source) {
    bound.validate()
    return bound.maximum(character)
  }
  if (!row.effects) fail('current Source effects required for resource maxima')
  let special = _self._p_specialEffectsCache.get(row.effects)
  if (!special) {
    special = Object.freeze(
      row.effects.map(effect => {
        const seed = source.initialEffects.find(seed => seed.id === effect.id),
          rule = seed?.rule ?? (_self._p_expertiseContent && expertiseRule.call(_self._p_expertiseContent, effect.id))
        if (!rule) fail('current effect lacks verified immutable content')
        return Object.freeze({ cause: effect.cause, changes: rule.special })
      }),
    )
    _self._p_specialEffectsCache.set(row.effects, special)
  }
  return source.maximum(character, special)
}

export function _m__p_deathMaxima(_self: AuthorityResources, 
  row: AuthorityResourceActorState,
  death: PcDeathState | NpcDeathState,
  character = _self._p_character(),
): AuthorityOriginalDeathMaxima {
  const maxHitPoints = _self._p_maximum(row, character).maxHealth
  if (
    !sint(death.damageAtDeath) ||
    !sint(death.maxHealthAtDeath) ||
    death.maxHealthAtDeath < 1 ||
    death.damageAtDeath < death.maxHealthAtDeath ||
    (death.result.outcome === 'completed' && death.damageAtDeath !== 32000) ||
    row.healthDamage !== ((death.damageAtDeath + maxHitPoints - death.maxHealthAtDeath) | 0)
  )
    fail('death maximum adjustment lost its actual causal writer')
  return Object.freeze({
    healthDamageAtDeath: death.damageAtDeath,
    maxHitPointsAtDeath: death.maxHealthAtDeath,
    maxHitPoints,
  })
}

export function _m__p_reading(_self: AuthorityResources, row: AuthorityResourceActorState, character = _self._p_character()): AuthorityResourceReading {
  const bound = _self._p_boundRaw(row.id),
    maximum = _self._p_maximum(row, character),
    hitPoints = originalCurrentResource(maximum.maxHealth, row.healthDamage),
    fatiguePoints = originalCurrentResource(maximum.maxFatigue, row.fatigueDamage)
  return Object.freeze({
    hitPoints,
    maxHitPoints: maximum.maxHealth,
    fatiguePoints,
    maxFatigue: maximum.maxFatigue,
    life: hitPoints < 1 ? 'dead' : fatiguePoints < 1 ? 'unconscious' : 'conscious',
    profile: bound.profile,
    healthSequence: row.healthSequence,
    fatigueSequence: row.fatigueSequence,
  })
}

export function _m__p_readActor(_self: AuthorityResources, 
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  prepared?: PreparedAuthorityResources,
): AuthorityResourceReading {
  _self._p_live()
  const bound = [..._self._p_bound.values()].find(row => row.entity === entity)
  if (!bound) return fail('entity is not this resource owner allocation')
  bound.validate()
  if (draft) {
    sync(_self._p_assertDraft(draft))
    return _self.readResources(bound.id, draft)!
  }
  const candidate = prepared && _self._p_prepared.get(prepared)
  if (prepared && !candidate) return fail('foreign resource restore/transition candidate')
  candidate?.review()
  return _self._p_reading(
    _self._p_row(candidate?.state ?? _self._p_state, bound.id),
    candidate ? candidate.character : _self._p_character(),
  )
}

export function _m__p_readPhysicalActorWords(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): OriginalSourceActorWords {
  const read = () => {
    _self._p_live()
    // Compare allocation identity before observing any supplied actor field.
    const bound = [..._self._p_bound.values()].find(row => row.entity === entity),
      source = bound?.source,
      epoch = _self._p_epoch
    if (!bound || !source || bound.profile === 'owned-combat')
      fail('physical actor words require an admitted Source resource allocation')
    const getter = source.sourceActorWords,
      header = createAuthorityRawPlanningData(),
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceActorWords !== getter
        )
          fail('Source actor word binding changed')
      }
    try {
      for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
      const critter = rawOwn(header, entity, 'critter'),
        spell = rawOwn(header, entity, 'spell')
      rawField(header, rawField(header, critter, 'flags'), '_set')
      rawField(header, rawField(header, spell, 'flags'), '_set')
      bound.validate()
      assertAuthorityRawPlanningData(header)
      const words = sourceApply(getter, source, [
        () => {
          bound.validate()
          if (draft !== undefined) sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as OriginalSourceActorWords
      close()
      assertAuthorityRawPlanningData(header)
      close()
      return words
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  }
  return draft === undefined ? read() : _self._p_operation(draft, read)
}

export function _m_readOriginalEffects(_self: AuthorityResources, 
  entity: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  prepared?: PreparedAuthorityResources,
): readonly AuthorityResourceEffect[] {
  if (draft && prepared) fail('select one resource candidate')
  _self._p_readActor(entity, draft, prepared)
  const bound = [..._self._p_bound.values()].find(row => row.entity === entity)!
  if (!bound.source) fail('native effects require actual Source resources')
  const candidate = draft
      ? _self._p_plan(_self._p_candidate(draft).owned).after
      : prepared
        ? _self._p_prepared.get(prepared)!.state
        : _self._p_state,
    effects = _self._p_row(candidate, bound.id).effects
  if (effects === null) fail('native Source effect list unavailable')
  return Object.freeze(effects.map(effect => Object.freeze({ ...effect })))
}

export function _m__p_requestHealingRecovery(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
  kind: 'hp' | 'fatigue',
  review: () => void,
): void {
  if (_self._p_healingRecovery) fail('native healing recovery is nonreentrant')
  const request = kind === 'hp' ? _self._p_requestOriginalResting : _self._p_requestOriginalFatigueRecovery
  if (!request) fail('native healing requires its actual recovery queue host')
  _self._p_healingRecovery = { actor, draft, kind }
  try {
    sync(request(actor, draft))
    review()
  } finally {
    _self._p_healingRecovery = null
  }
}

export function _m_stageOriginalCritterEffect(_self: AuthorityResources, 
  owner: AuthorityOriginalExpertiseEffects,
  actor: AuthorityEntity,
  effect: number,
  cause: number | null,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const grant = expertiseOwners.get(_self),
      bound = [..._self._p_bound.values()].find(row => row.entity === actor),
      content = _self._p_expertiseContent
    if (
      !grant ||
      grant.owner !== owner ||
      !bound?.source ||
      !content ||
      !sint(effect) ||
      (cause !== null && !sint(cause))
    )
      fail('actual matching Source effect coordinator and signed operands required')
    bound.validate()
    expertiseRule.call(content, effect)
    const pc = actor === _self._p_player
    if (!pc && effect !== 318) fail('NPC mutations require the declared resource-effect profile')
    if (pc && _self._p_character(draft)?.creation) fail('created PC effects require their original writer')
    if (_self._p_effectRecovery) fail('native effect mutation is nonreentrant')
    if (effect === 318) {
      if (!_self._p_requestOriginalResting || !_self._p_requestOriginalFatigueRecovery || !_self._p_assertFinalizingDraft)
        fail('resource effects require their actual recovery queue hosts')
      if (pc) _self._p_originalPcDamageOwner(bound)
      else _self._p_originalNpcFatigueOwner(bound)
    }
    const world = grant.services(owner, _self, actor, draft),
      candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character),
      oldHealthDamage = row.healthDamage,
      oldFatigueDamage = row.fatigueDamage,
      seed = bound.source.initialEffects.length,
      death = pc ? plan.pcDying : plan.npcDying.get(bound.id),
      active = { actor, draft, kind: null as 'hp' | 'fatigue' | null }
    if (
      !row.effects ||
      before.fatiguePoints < 1 ||
      (before.life === 'dead' &&
        (!death || death.damage !== row.healthDamage || death.healthSequence !== row.healthSequence))
    )
      fail('effect mutation requires supported current resources and genuine death provenance')
    const current = () => {
      if (
        _self._p_effectRecovery !== active ||
        _self._p_plan(candidate.owned) !== plan ||
        _self._p_row(plan.after, bound.id) !== row
      )
        fail('native effect resource candidate changed')
      bound.validate()
    }
    const recovery = (kind: 'hp' | 'fatigue') => {
      active.kind = kind
      try {
        sync((kind === 'hp' ? _self._p_requestOriginalResting : _self._p_requestOriginalFatigueRecovery)!(actor, draft))
        current()
      } finally {
        active.kind = null
      }
    }
    const hp = (value: number) => {
      current()
      const expected = Math.max(
        0,
        (oldHealthDamage + _self._p_reading(row, character).maxHitPoints - before.maxHitPoints) | 0,
      )
      if (!sint(value) || value !== expected || row.healthDamage !== oldHealthDamage)
        fail('effect HP setter must apply its exact signed maximum delta')
      row.healthDamage = value
      // This is a max adjustment, not another Dying invocation. Preserve a
      // completed/vetoed death's causal health sequence and immutable tape.
      _self._p_note(plan, bound.id, 'hp', before, candidate.changes, character, before.life === 'dead')
      if (death) {
        const updated = Object.freeze({ ...death, damage: value })
        if (pc) plan.pcDying = updated as PcDeathState
        else plan.npcDying = new Map(plan.npcDying).set(bound.id, updated as NpcDeathState)
      }
      if (value > 0) recovery('hp')
    }
    const fatigue = (value: number) => {
      current()
      const prior = _self._p_reading(row, character),
        expected = Math.max(0, (oldFatigueDamage + prior.maxFatigue - before.maxFatigue) | 0)
      if (
        !sint(value) ||
        value !== expected ||
        row.fatigueDamage !== oldFatigueDamage ||
        originalCurrentResource(prior.maxFatigue, value) < 1
      )
        fail('effect Fatigue setter needs exact maximum delta and its closed conscious transition')
      row.fatigueDamage = value
      _self._p_note(plan, bound.id, 'fatigue', prior, candidate.changes, character)
      if (value > 0) recovery('fatigue')
    }
    const ports: OriginalEffectMutationHost = {
      objectType: () => (actor.base.type === 'Pc' ? 15 : 16),
      strength: world.strength,
      carryState: world.carryState,
      maximumHitPoints: () => _self._p_reading(row, character).maxHitPoints,
      maximumFatigue: () => _self._p_reading(row, character).maxFatigue,
      effectCount: () => row.effects!.length,
      effectId: i => row.effects![i]!.id,
      appendEffect: (id, value) => {
        current()
        if (id !== effect || value !== cause || row.effects!.length >= MAX_NATIVE_EFFECTS)
          fail('bounded matching effect append required')
        row.effects!.push(Object.freeze({ id, cause: value }))
      },
      removeEffectAt: i => {
        current()
        if (!Number.isInteger(i) || i < seed || row.effects![i]?.id !== effect)
          fail('matching mutable effect slot required')
        row.effects!.splice(i, 1)
      },
      refreshCarry: () => fail('admitted manual/resource effects cannot change Strength'),
      hitPointDamage: () => row.healthDamage,
      setHitPointDamage: value => hp(Math.max(0, value)),
      fatigueDamage: () => row.fatigueDamage,
      setFatigueDamage: value => fatigue(Math.max(0, value)),
      notifyInventorySpeed: world.notifyInventorySpeed,
    }
    _self._p_effectRecovery = active
    try {
      if (cause === null) removeOriginalEffect(ports, effect)
      else addOriginalEffect(ports, effect, cause)
      current()
      _self._p_checkEffects(row.effects, bound)
    } finally {
      _self._p_effectRecovery = null
    }
  })
}

export function _m_readCollisionHitPoints(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  _self._p_live()
  sync(_self._p_assertDraft(draft))
  return draft.guard(() => {
    if (planningBounds(_self._p_bound).some(row => row.entity === entity))
      return _self._p_readActor(entity, draft).hitPoints
    const policy = _self._p_sourceLifePolicy
    if (!policy) fail('collision HP requires canonical or verified original Source resources')
    const map = _self._p_map,
      manager = map.entityManager as unknown as Manager,
      registry = planningRegistry(manager),
      allocation = captureManagerPlanningAllocation(manager, entity as unknown as Entity, registry),
      recipe = createAuthorityRawPlanningData()
    let open = true
    const close = () => {
      if (open) {
        open = false
        disposeAuthorityRawPlanningData(recipe)
        disposeManagerPlanningAllocation(manager, allocation)
      }
    }
    try {
      if (rawOwn(recipe, entity, 'map') !== map || rawOwn(recipe, manager, 'entities') !== registry)
        fail('collision Source map or Manager differs')
      if (planningDescriptor(map, 'entityManager')) {
        if (rawOwn(recipe, map, 'entityManager') !== manager) fail('collision Source map Manager differs')
      } else {
        if (planningPrototype(map) !== planningMapPrototype) fail('collision Source map getter differs')
        rawAccessor(recipe, planningMapPrototype, 'entityManager', planningMapManagerGetter)
        rawOwn(recipe, map, 'entityManager')
        if (rawOwn(recipe, rawOwn(recipe, map, 'world'), 'entityManager') !== manager)
          fail('collision Source world Manager differs')
      }
      const reading = captureOriginalSourceNpcLife(policy, manager, entity as unknown as Entity, recipe)
      if (!reading) fail('collision NPC has no verified readonly Source HP')
      const current = () => {
        _self._p_live()
        if (
          !open ||
          _self._p_map !== map ||
          _self._p_sourceLifePolicy !== policy ||
          planningBounds(_self._p_bound).some(row => row.entity === entity)
        )
          fail('collision Source resource admission changed')
        assertManagerPlanningAllocation(manager, allocation, entity as unknown as Entity, registry)
        assertAuthorityRawPlanningData(recipe)
      }
      current()
      draft.enlist({ preflightApply: current, apply() {}, rollback: close, publish: close, discard: close })
      return reading.hitPoints
    } catch (error) {
      close()
      throw error
    }
  })
}

export function _m_readFinalizingActor(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityResourceReading {
  _self._p_live()
  if (!_self._p_assertFinalizingDraft) fail('actual finalizing Engine owner required')
  sync(_self._p_assertFinalizingDraft(draft))
  const bound = [..._self._p_bound.values()].find(row => row.entity === entity)
  if (!bound) fail('finalizing entity belongs to another Resource owner')
  bound.validate()
  const token = _self._p_drafts.get(draft),
    candidate = token && _self._p_pending.get(token)
  if (candidate?.prepared) return _self._p_readActor(entity, undefined, candidate.prepared)
  return _self._p_reading(
    _self._p_row(candidate ? _self._p_plan(candidate.owned).after : _self._p_state, bound.id),
    _self._p_character(draft),
  )
}

export function _m__p_originalPcBound(_self: AuthorityResources, actor: AuthorityEntity): Bound {
  _self._p_live()
  const bound = sourceApply(sourceMapGet, _self._p_bound, [_self._p_player.id]) as Bound | undefined
  if (
    !bound ||
    bound.entity !== actor ||
    actor !== _self._p_player ||
    bound.profile !== 'original-pc64' ||
    actor.id !== '0' ||
    actor.sourcePath !== '16086.json'
  )
    return fail('actual admitted Source PC64 allocation required')
  bound.validate()
  return bound
}

export function _m__p_bindOriginalPcDamage(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity): void {
  const bound = _self._p_originalPcBound(actor)
  if (
    !coordinator ||
    typeof coordinator !== 'object' ||
    _self._p_pending.size ||
    !_self._p_requestOriginalResting ||
    bound.source!.initialFatigueDamage !== 0
  )
    return fail('Source PC damage requires its idle Resource/Resting host and zero-fatigue source')
  assertAuthoritySourcePcScriptDamageCoordinator(coordinator, _self, actor)
  const previous = _self._p_originalPcDamageCoordinator?.deref()
  if (_self._p_originalPcDamageCoordinator && previous !== coordinator)
    return fail('original PC damage coordinator cannot be replaced')
  const previousBinding = _self._p_originalPcDamageCoordinator
  try {
    _self._p_originalPcDamageCoordinator ??= new WeakRef(coordinator)
    _self.validateCurrent()
  } catch (error) {
    _self._p_originalPcDamageCoordinator = previousBinding
    throw error
  }
}

export function _m__p_readOriginalPcDamage(_self: AuthorityResources, actor: AuthorityEntity, draft: ScriptTransactionDraft): AuthorityOriginalPcDamageState {
  return _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor),
      token = _self._p_drafts.get(draft),
      candidate = token && _self._p_pending.get(token),
      state = candidate ? _self._p_plan(candidate.owned).after : _self._p_state,
      row = _self._p_row(state, bound.id)
    return Object.freeze({
      ..._self._p_reading(row, _self._p_character(draft)),
      profile: 'original-pc64',
      healthDamage: row.healthDamage,
      fatigueDamage: row.fatigueDamage,
      fatigueRecoveryAtMs: row.fatigueRecoveryAtMs,
    })
  })
}

export function _m__p_originalNpcBound(_self: AuthorityResources, actor: AuthorityEntity): Bound {
  _self._p_live()
  if (!actor || typeof actor !== 'object' || sourceIsProxy(actor)) fail('actual admitted Source NPC required')
  const path = sourceDescriptor(actor, 'sourcePath'),
    bound =
      path && sourceOwn(path, 'value')
        ? (sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined)
        : undefined
  if (
    !bound ||
    bound.entity !== actor ||
    !bound.source ||
    bound.profile === 'owned-combat' ||
    bound.profile === 'original-pc64'
  )
    fail('actual admitted Source NPC required')
  bound.validate()
  return bound
}

export function _m__p_originalNpcFatigueOwner(_self: AuthorityResources, bound: Bound, supplied?: unknown, draft?: ScriptTransactionDraft): object {
  const owner = _self._p_originalNpcFatigueCoordinators.get(bound.id)?.deref()
  if (!owner || (supplied !== undefined && owner !== supplied)) fail('live original NPC fatigue coordinator required')
  if (isAuthorityNativeRunningFatigueCoordinator(owner))
    assertAuthorityNativeRunningFatigueCoordinator(owner, _self, bound.entity, draft)
  else if (isAuthorityNativeNpcDamageCoordinator(owner))
    assertAuthorityNativeNpcDamageCoordinator(owner, _self, bound.entity, draft)
  else if (isAuthoritySourceNpcResourceCoordinator(owner))
    assertAuthoritySourceNpcResourceCoordinator(owner, _self, bound.entity, draft)
  else assertAuthoritySourceNpcScriptDamageCoordinator(owner, _self, bound.entity, draft)
  return owner
}

export function _m_bindOriginalNpcFatigueCoordinator(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity): void {
  const bound = _self._p_originalNpcBound(actor)
  if (
    !coordinator ||
    typeof coordinator !== 'object' ||
    _self._p_pending.size ||
    !_self._p_requestOriginalFatigueRecovery ||
    !_self._p_requestOriginalResting ||
    !_self._p_assertFinalizingDraft ||
    bound.source!.initialHealthDamage < 0 ||
    originalCurrentResource(bound.maximum(_self._p_character()).maxHealth, bound.source!.initialHealthDamage) < 1 ||
    originalCurrentResource(bound.maximum(_self._p_character()).maxFatigue, bound.source!.initialFatigueDamage) < 1
  )
    fail('NPC Fatigue requires its idle native queue hosts and conscious Source seed')
  if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
    assertAuthorityNativeRunningFatigueCoordinator(coordinator, _self, actor)
  else if (isAuthorityNativeNpcDamageCoordinator(coordinator))
    assertAuthorityNativeNpcDamageCoordinator(coordinator, _self, actor)
  else if (isAuthoritySourceNpcResourceCoordinator(coordinator))
    assertAuthoritySourceNpcResourceCoordinator(coordinator, _self, actor)
  else assertAuthoritySourceNpcScriptDamageCoordinator(coordinator, _self, actor)
  const previous = _self._p_originalNpcFatigueCoordinators.get(bound.id)
  if (previous && previous.deref() !== coordinator) fail('original NPC Fatigue coordinator cannot be replaced')
  try {
    if (!previous) _self._p_originalNpcFatigueCoordinators.set(bound.id, new WeakRef(coordinator))
    _self.validateCurrent()
  } catch (error) {
    if (!previous) _self._p_originalNpcFatigueCoordinators.delete(bound.id)
    throw error
  }
}

export function _m_readOriginalNpcFatigueState(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityResourceReading &
  Readonly<{ healthDamage: number; fatigueDamage: number; fatigueRecoveryAtMs: number | null }> {
  return _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor),
      token = _self._p_drafts.get(draft),
      candidate = token && _self._p_pending.get(token),
      row = _self._p_row(candidate ? _self._p_plan(candidate.owned).after : _self._p_state, bound.id)
    return Object.freeze({
      ..._self._p_reading(row, _self._p_character(draft)),
      healthDamage: row.healthDamage,
      fatigueDamage: row.fatigueDamage,
      fatigueRecoveryAtMs: row.fatigueRecoveryAtMs,
    })
  })
}

export function _m_stageOriginalNpcZeroHp(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor)
    if (isAuthorityNativeRunningFatigueCoordinator(_self._p_originalNpcFatigueOwner(bound, coordinator, draft)))
      fail('Native running-fatigue owner cannot write HP or Poison')
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (row.healthDamage !== 0 || before.life !== 'conscious')
      fail('NPC zero HP setter requires its current healthy conscious branch')
    row.healthDamage = 0
    _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
    _self._p_note(plan, bound.id, 'hp', before, candidate.changes, character)
  })
}

export function _m_stageOriginalNpcHpAbsolute(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor)
    if (isAuthorityNativeRunningFatigueCoordinator(_self._p_originalNpcFatigueOwner(bound, coordinator, draft)))
      assertAuthorityNativeActorHealthCoordinator(coordinator, _self, actor, draft)
    if (!_self._p_requestOriginalResting || !sint(damage) || damage < 0 || !sint(expectedBefore) || expectedBefore < 0)
      fail('NPC native absolute HP requires its Resting host and nonnegative signed32 damage')
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (before.life !== 'conscious' && before.life !== 'dead')
      fail('NPC unconscious HP needs its original status owner')
    if (before.life === 'dead' || originalCurrentResource(before.maxHitPoints, damage) < 1) {
      assertAuthorityNativeNpcDyingStage(coordinator, _self, actor, draft, 'hp', damage, expectedBefore)
      if (!plan.npcLethal.has(bound.id))
        plan.npcLethal.set(
          bound.id,
          Object.freeze({
            coordinator: new WeakRef(_self._p_originalNpcFatigueOwner(bound, coordinator, draft)),
            beforeRaw: planningRaw(plan.after, _self._p_bound.size),
          }),
        )
    }
    if (row.healthDamage !== expectedBefore) fail('native NPC HP changed before its absolute write')
    row.healthDamage = damage
    if (damage > 0) {
      sync(_self._p_requestOriginalResting(actor, draft))
      if (
        _self._p_plan(candidate.owned) !== plan ||
        _self._p_row(plan.after, bound.id) !== row ||
        row.healthDamage !== damage
      )
        fail('NPC Resting host changed Resource preparation')
    }
    _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
    if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
      assertAuthorityNativeActorHealthCoordinator(coordinator, _self, actor, draft)
    _self._p_note(plan, bound.id, 'hp', before, candidate.changes, character)
  })
}

export function _m_stageOriginalNpcFatigueAbsolute(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor)
    _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
    if (
      !_self._p_requestOriginalFatigueRecovery ||
      !sint(damage) ||
      damage < 0 ||
      !sint(expectedBefore) ||
      expectedBefore < 0
    )
      fail('NPC native absolute Fatigue requires its queue and nonnegative signed32 damage')
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (before.life === 'dead')
      assertAuthorityNativeNpcDyingStage(coordinator, _self, actor, draft, 'fatigue', damage, expectedBefore)
    if (
      (before.life !== 'conscious' && before.life !== 'dead') ||
      row.fatigueRecoveryAtMs !== null ||
      originalCurrentResource(before.maxFatigue, damage) < 1
    )
      fail('NPC unconscious Fatigue requires its original status and animation transitions')
    if (row.fatigueDamage !== expectedBefore) fail('native NPC Fatigue changed before its absolute write')
    _self._p_writeOriginalFatigue(bound, 16, damage, draft)
    _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
  })
}

export function _m_stageOriginalNpcZeroPoison(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor)
    if (isAuthorityNativeRunningFatigueCoordinator(_self._p_originalNpcFatigueOwner(bound, coordinator, draft)))
      assertAuthorityNativeActorHealthCoordinator(coordinator, _self, actor, draft)
    _self.readSourceNpcConstitution(actor, draft)
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
    if (isAuthorityNativeRunningFatigueCoordinator(coordinator))
      assertAuthorityNativeActorHealthCoordinator(coordinator, _self, actor, draft)
    _self._p_note(plan, bound.id, 'poison', before, candidate.changes, character)
  })
}

export function _m_stageOriginalNpcDeath(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  result: AuthorityNativeNpcDeathResult,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalNpcBound(actor),
      owner = _self._p_originalNpcFatigueOwner(bound, coordinator, draft)
    assertAuthorityNativeNpcDeathResult(coordinator, _self, actor, draft, result, damage, healthSequence)
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      lethal = plan.npcLethal.get(bound.id)
    if (
      plan.npcDying.has(bound.id) ||
      lethal?.coordinator.deref() !== owner ||
      row.healthDamage !== damage ||
      row.healthSequence !== healthSequence ||
      _self._p_reading(row, _self._p_character(draft)).life !== 'dead' ||
      (result.outcome === 'completed' && damage !== 32000)
    )
      fail('completed NPC death must retain its exact original lethal HP writer')
    plan.npcDying = new Map([
      ...plan.npcDying,
      [
        bound.id,
        Object.freeze({
          coordinator: new WeakRef(owner),
          damage,
          healthSequence,
          damageAtDeath: damage,
          maxHealthAtDeath: _self._p_reading(row, _self._p_character(draft)).maxHitPoints,
          beforeRaw: lethal.beforeRaw,
          afterRaw: planningRaw(plan.after, _self._p_bound.size),
          result,
        }),
      ],
    ])
  })
}

export function _m_readOriginalNpcDeath(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{
  clockMs: number
  healthDamage: number
  healthSequence: number
  healthDamageAtDeath: number
  maxHitPointsAtDeath: number
  maxHitPoints: number
  result: AuthorityNativeNpcDeathResult
}> | null {
  return _self._p_originalNpcDeathReading(actor, draft, false)
}

export function _m_readPreparedOriginalNpcDeath(_self: AuthorityResources, 
  actor: AuthorityEntity,
  prepared: PreparedAuthorityResources,
): ReturnType<AuthorityResources['readOriginalNpcDeath']> {
  const bound = _self._p_originalNpcBound(actor),
    owner = _self._p_originalNpcFatigueOwner(bound),
    candidate = _self._p_prepared.get(prepared)
  if (!candidate) fail('actual prepared NPC Resource owner required')
  candidate.review()
  const row = _self._p_row(candidate.state, bound.id),
    facts = _self._p_reading(row, candidate.character),
    death = candidate.npcDeaths.get(bound.id)
  if (!death) {
    if (facts.life === 'dead') fail('prepared dead NPC lost its death metadata')
    return null
  }
  if (
    death.coordinator.deref() !== owner ||
    death.damage !== row.healthDamage ||
    death.healthSequence !== row.healthSequence ||
    facts.life !== 'dead' ||
    facts.fatiguePoints < 1
  )
    fail('prepared NPC death provenance differs')
  return Object.freeze({
    clockMs: candidate.state.clockMs,
    healthDamage: row.healthDamage,
    healthSequence: row.healthSequence,
    ..._self._p_deathMaxima(row, death, candidate.character),
    result: death.result,
  })
}

export function _m__p_originalNpcDeathReading(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft | undefined,
  finalizing: boolean,
): Readonly<{
  clockMs: number
  healthDamage: number
  healthSequence: number
  healthDamageAtDeath: number
  maxHitPointsAtDeath: number
  maxHitPoints: number
  result: AuthorityNativeNpcDeathResult
}> | null {
  const bound = _self._p_originalNpcBound(actor),
    owner = _self._p_originalNpcFatigueOwner(bound)
  if (draft) {
    if (finalizing) {
      if (!_self._p_assertFinalizingDraft) fail('actual finalizing NPC death owner required')
      sync(_self._p_assertFinalizingDraft(draft))
    } else sync(_self._p_assertDraft(draft))
  }
  const key = draft && _self._p_drafts.get(draft),
    candidate = key && _self._p_pending.get(key),
    plan = candidate && _self._p_deathReadingPlan(candidate, finalizing),
    row = _self._p_row(plan ? plan.after : _self._p_state, bound.id),
    death = (plan ? plan.npcDying : _self._p_npcDying).get(bound.id),
    reading = _self._p_reading(row, _self._p_character(draft))
  if (!death) {
    if (reading.life === 'dead') fail('dead NPC lacks its actual completed death kernel')
    return null
  }
  if (
    death.coordinator.deref() !== owner ||
    death.damage !== row.healthDamage ||
    death.healthSequence !== row.healthSequence ||
    reading.life !== 'dead' ||
    reading.fatiguePoints < 1
  )
    fail('NPC death Resource provenance differs')
  return Object.freeze({
    clockMs: (plan ? plan.after : _self._p_state).clockMs,
    healthDamage: row.healthDamage,
    healthSequence: row.healthSequence,
    ..._self._p_deathMaxima(row, death, _self._p_character(draft)),
    result: death.result,
  })
}

export function _m__p_stageOriginalPcHpDamage(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBeforeHealthDamage: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor)
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    if (!sint(damage) || damage < 0 || !sint(expectedBeforeHealthDamage) || expectedBeforeHealthDamage < 0)
      return fail('native absolute HP damage must be a nonnegative signed32 word')
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (
      (before.life !== 'conscious' &&
        before.life !== 'dead' &&
        !(before.life === 'unconscious' && plan.pcUnconscious)) ||
      row.fatigueRecoveryAtMs !== null
    )
      return fail('Source PC damage requires the supported conscious branch')
    if (before.life === 'dead') {
      assertAuthoritySourcePcDyingStage(
        coordinator,
        _self,
        actor,
        draft,
        'death-hp',
        damage,
        expectedBeforeHealthDamage,
      )
      if (plan.pcLethal?.coordinator.deref() !== coordinator)
        fail('death HP tail requires its original lethal setter')
    }
    if (originalCurrentResource(before.maxHitPoints, damage) < 1) {
      assertAuthoritySourcePcDyingStage(coordinator, _self, actor, draft, 'hp', damage, expectedBeforeHealthDamage)
      if (!plan.pcLethal)
        plan.pcLethal = Object.freeze({
          coordinator: new WeakRef(_self._p_originalPcDamageOwner(bound, coordinator, draft)),
          beforeRaw: planningRaw(plan.after, _self._p_bound.size),
          unconscious: before.life === 'unconscious' && plan.pcUnconscious,
        })
    }
    if (row.healthDamage !== expectedBeforeHealthDamage)
      return fail('native PC HP damage changed before its absolute write')
    row.healthDamage = damage
    if (_self._p_reading(row, character).life === 'dead') plan.pcUnconscious = false
    if (damage > 0) {
      sync(_self._p_requestOriginalResting!(actor, draft))
      if (
        _self._p_plan(candidate.owned) !== plan ||
        _self._p_row(plan.after, bound.id) !== row ||
        row.healthDamage !== damage
      )
        return fail('Resting host changed native PC damage preparation')
    }
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    _self._p_note(plan, bound.id, 'hp', before, candidate.changes, character)
  })
}

export function _m__p_stageOriginalPcDyingVeto(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor),
      owner = _self._p_originalPcDamageOwner(bound, coordinator, draft)
    assertAuthoritySourcePcDyingStage(coordinator, _self, actor, draft, 'veto', damage, healthSequence)
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id)
    if (
      row.healthDamage !== damage ||
      row.healthSequence !== healthSequence ||
      _self._p_reading(row, _self._p_character(draft)).life !== 'dead'
    )
      fail('Dying veto must retain its actual current dead HP')
    if (plan.pcLethal?.coordinator.deref() !== owner) fail('Dying veto lost its actual provisional HP setter')
    plan.pcDying = Object.freeze({
      coordinator: new WeakRef(owner),
      damage,
      healthSequence,
      lowFatigue: plan.pcLethal.unconscious && _self._p_reading(row, _self._p_character(draft)).fatiguePoints < 1,
      damageAtDeath: damage,
      maxHealthAtDeath: _self._p_reading(row, _self._p_character(draft)).maxHitPoints,
      beforeRaw: plan.pcLethal.beforeRaw,
      afterRaw: planningRaw(plan.after, _self._p_bound.size),
      result: Object.freeze({ outcome: 'vetoed', second: null, decay: null }),
    })
  })
}

export function _m__p_stageOriginalPcDeath(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  result: AuthoritySourcePcDeathResult,
  damage: number,
  healthSequence: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor),
      owner = _self._p_originalPcDamageOwner(bound, coordinator, draft)
    assertAuthoritySourcePcDeathResult(coordinator, _self, actor, draft, result, damage, healthSequence)
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id)
    if (
      plan.pcDying ||
      plan.pcLethal?.coordinator.deref() !== owner ||
      row.healthDamage !== damage ||
      row.healthSequence !== healthSequence ||
      _self._p_reading(row, _self._p_character(draft)).life !== 'dead'
    )
      fail('completed death must retain its exact original HP writer')
    if (result.outcome === 'completed' && damage !== 32000)
      fail('default death must complete its absolute32000 HP tail')
    plan.pcDying = Object.freeze({
      coordinator: new WeakRef(owner),
      damage,
      healthSequence,
      lowFatigue: plan.pcLethal.unconscious && _self._p_reading(row, _self._p_character(draft)).fatiguePoints < 1,
      damageAtDeath: damage,
      maxHealthAtDeath: _self._p_reading(row, _self._p_character(draft)).maxHitPoints,
      beforeRaw: plan.pcLethal.beforeRaw,
      afterRaw: planningRaw(plan.after, _self._p_bound.size),
      result,
    })
  })
}

export function _m__p_originalPcDeathReading(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  finalizing = false,
): AuthoritySourcePcDeathResult {
  const bound = _self._p_originalPcBound(actor),
    owner = _self._p_originalPcDamageOwner(bound)
  if (draft) {
    if (finalizing) {
      if (!_self._p_assertFinalizingDraft) fail('actual finalizing owner required')
      sync(_self._p_assertFinalizingDraft(draft))
    } else sync(_self._p_assertDraft(draft))
  }
  const key = draft && _self._p_drafts.get(draft),
    candidate = key && _self._p_pending.get(key),
    plan = candidate && _self._p_deathReadingPlan(candidate, finalizing),
    dying = plan ? plan.pcDying : _self._p_pcDying,
    row = _self._p_row(plan ? plan.after : _self._p_state, bound.id),
    reading = _self._p_reading(row, _self._p_character(draft))
  if (
    !dying ||
    dying.coordinator.deref() !== owner ||
    dying.damage !== row.healthDamage ||
    dying.healthSequence !== row.healthSequence ||
    reading.life !== 'dead' ||
    reading.fatiguePoints < 1 !== dying.lowFatigue
  )
    fail('actual completed stationary PC death or Dying-veto reading required')
  return dying.result
}

export function _m__p_originalPcDeathCheckpoint(_self: AuthorityResources, actor: AuthorityEntity): AuthorityOriginalPcDeathCheckpointReading {
  const state = _self._p_state,
    result = _self._p_originalPcDeathReading(actor),
    bound = _self._p_originalPcBound(actor),
    row = _self._p_row(state, bound.id)
  _self._p_check(state, state.clockMs)
  if (_self._p_state !== state || _self._p_originalPcDeathReading(actor) !== result)
    fail('PC death changed during committed Resource capture')
  return Object.freeze({
    clockMs: state.clockMs,
    healthDamage: row.healthDamage,
    healthSequence: row.healthSequence,
    lowFatigue: _self._p_pcDying!.lowFatigue,
    ..._self._p_deathMaxima(row, _self._p_pcDying!),
    result,
  })
}

export function _m__p_preparedPcDeath(_self: AuthorityResources, 
  actor: AuthorityEntity,
  prepared: PreparedAuthorityResources,
): AuthorityOriginalPcDeathCheckpointReading | null {
  const bound = _self._p_originalPcBound(actor),
    owner = _self._p_originalPcDamageOwner(bound),
    candidate = _self._p_prepared.get(prepared)
  if (!candidate) fail('actual prepared Resource owner required')
  candidate.review()
  const row = _self._p_row(candidate.state, bound.id),
    facts = _self._p_reading(row, candidate.character),
    death = candidate.death
  if (!death) {
    if (facts.life === 'dead') fail('prepared dead PC lost its death metadata')
    return null
  }
  if (
    death.coordinator.deref() !== owner ||
    death.damage !== row.healthDamage ||
    death.healthSequence !== row.healthSequence ||
    facts.life !== 'dead' ||
    facts.fatiguePoints < 1 !== death.lowFatigue
  )
    fail('prepared PC death provenance differs')
  return Object.freeze({
    clockMs: candidate.state.clockMs,
    healthDamage: row.healthDamage,
    healthSequence: row.healthSequence,
    lowFatigue: death.lowFatigue,
    ..._self._p_deathMaxima(row, death, candidate.character),
    result: death.result,
  })
}

export function _m__p_finalizingOriginalPcDeath(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthoritySourcePcDeathResult | null {
  _self._p_live()
  if (!_self._p_assertFinalizingDraft) fail('actual finalizing owner required')
  sync(_self._p_assertFinalizingDraft(draft))
  if (!_self._p_originalPcDamageCoordinator) return null
  const bound = _self._p_originalPcBound(actor),
    key = _self._p_drafts.get(draft),
    candidate = key && _self._p_pending.get(key),
    plan = candidate && _self._p_deathReadingPlan(candidate, true),
    row = _self._p_row(plan ? plan.after : _self._p_state, bound.id)
  if (_self._p_reading(row, _self._p_character(draft)).life !== 'dead') return null
  return _self._p_originalPcDeathReading(actor, draft, true)
}

export function _m__p_deathReadingPlan(_self: AuthorityResources, candidate: DraftPlan, finalizing: boolean): OwnedPlan {
  if (!finalizing) return _self._p_plan(candidate.owned)
  // The actual Engine may already have sealed Resources before World seals
  // its Ground receipt. This is a read-only private candidate, never a route
  // back to an HP setter or an unsealed Resource plan.
  const plan = _self._p_owned.get(candidate.owned)
  if (
    !plan ||
    plan.before !== _self._p_state ||
    plan.epoch !== _self._p_epoch ||
    plan.revision !== _self._p_revision ||
    plan.sealed !== !!candidate.prepared
  )
    fail('finalizing death Resource candidate is stale')
  return plan
}

export function _m__p_stageOriginalPcZeroFatigue(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor)
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (row.fatigueDamage !== 0 || row.fatigueRecoveryAtMs !== null)
      return fail('native zero FT setter requires the current zero-fatigue branch')
    row.fatigueDamage = 0
    // 45D5A0 still sends its fatigue notification for the same value. Zero
    // does not enter the positive-fatigue timer/unconsciousness branches.
    _self._p_note(plan, bound.id, 'fatigue', before, candidate.changes, character)
  })
}

export function _m__p_stageOriginalPcFatigue(_self: AuthorityResources, 
  coordinator: unknown,
  actor: AuthorityEntity,
  damage: number,
  expectedBefore: number,
  draft: ScriptTransactionDraft,
): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor)
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    if (!_self._p_requestOriginalFatigueRecovery || !_self._p_assertFinalizingDraft)
      fail('native Fatigue requires its scheduling and finalizing queue owner')
    if (!sint(damage) || damage < 0 || !sint(expectedBefore) || expectedBefore < 0)
      fail('native absolute Fatigue requires nonnegative signed32 damage')
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (before.life === 'dead')
      assertAuthoritySourcePcDyingStage(coordinator, _self, actor, draft, 'fatigue', damage, expectedBefore)
    if (
      (before.life !== 'conscious' &&
        before.life !== 'dead' &&
        !(before.life === 'unconscious' && plan.pcUnconscious)) ||
      (before.fatiguePoints < 1 &&
        !plan.pcUnconscious &&
        !(
          before.life === 'dead' &&
          plan.pcLethal?.unconscious &&
          plan.pcLethal.coordinator.deref() === coordinator
        )) ||
      row.fatigueRecoveryAtMs !== null
    )
      fail('unconscious/dead Fatigue needs its native spell, item, animation and AI transitions')
    if (row.fatigueDamage !== expectedBefore) fail('native PC Fatigue changed before its absolute write')
    _self._p_writeOriginalFatigue(bound, 15, damage, draft, operation =>
      performAuthoritySourcePcFatigueOperation(coordinator, _self, actor, damage, expectedBefore, operation, draft),
    )
    plan.pcUnconscious = _self._p_reading(row, character).life === 'unconscious'
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
  })
}

export function _m__p_originalPcUnconscious(_self: AuthorityResources, 
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
  prepared?: PreparedAuthorityResources,
): boolean {
  const bound = _self._p_originalPcBound(actor)
  _self._p_originalPcDamageOwner(bound)
  if (prepared) {
    const candidate = _self._p_prepared.get(prepared)
    if (!candidate || draft) fail('actual prepared Resource unconsciousness required')
    candidate.review()
    if (
      candidate.unconscious &&
      _self._p_reading(_self._p_row(candidate.state, bound.id), candidate.character).life !== 'unconscious'
    )
      fail('prepared unconsciousness differs from Resources')
    return candidate.unconscious
  }
  if (draft) sync(_self._p_assertDraft(draft))
  const token = draft && _self._p_drafts.get(draft),
    candidate = token && _self._p_pending.get(token),
    plan = candidate && _self._p_plan(candidate.owned),
    active = plan ? plan.pcUnconscious : _self._p_pcUnconscious,
    row = _self._p_row(plan ? plan.after : _self._p_state, bound.id)
  if (active && _self._p_reading(row, _self._p_character(draft)).life !== 'unconscious')
    fail('private unconsciousness provenance differs from Resources')
  return active
}

export function _m__p_writeOriginalFatigue(_self: AuthorityResources, 
  bound: Bound,
  type: 15 | 16,
  damage: number,
  draft: ScriptTransactionDraft,
  transition?: (operation: import('../AuthoritySourcePcScriptDamage').AuthorityPcFatigueOperation) => void,
): void {
  const candidate = _self._p_candidate(draft),
    plan = _self._p_plan(candidate.owned),
    row = _self._p_row(plan.after, bound.id),
    character = _self._p_character(draft),
    before = _self._p_reading(row, character)
  let currentDamage = row.fatigueDamage
  const same = (id: string | null) => {
      if (
        id !== bound.id ||
        _self._p_plan(candidate.owned) !== plan ||
        _self._p_row(plan.after, bound.id) !== row ||
        row.fatigueDamage !== currentDamage
      )
        fail('native Fatigue host changed its Resource preparation')
    },
    operation = (kind: import('../AuthoritySourcePcScriptDamage').AuthorityPcFatigueOperation) => {
      same(bound.id)
      if (!transition) fail(kind + ' requires its original unconsciousness owner')
      transition(kind)
      same(bound.id)
    }
  setOriginalCritterFatigueDamage(
    {
      guard: body => draft.guard(body),
      objectType: id => {
        same(id)
        return type
      },
      unconscious: id => {
        same(id)
        return Number(_self._p_reading(row, character).fatiguePoints < 1)
      },
      setDamage: (id, value) => {
        same(id)
        row.fatigueDamage = value
        currentDamage = value
        if (type === 15) plan.pcUnconscious = _self._p_reading(row, character).life === 'unconscious'
      },
      notify: id => {
        same(id)
        _self._p_note(plan, bound.id, 'fatigue', before, candidate.changes, character)
      },
      isPrototype: id => {
        same(id)
        return 0
      },
      scheduleRecovery: (id, subtype, delay) => {
        same(id)
        if (subtype !== 0 || delay !== 80000 || !_self._p_requestOriginalFatigueRecovery)
          fail('actual native Fatigue scheduling owner required')
        sync(_self._p_requestOriginalFatigueRecovery(bound.entity, draft))
        same(id)
        return 1
      },
      stopUnconsciousSpells: () => operation('spells'),
      triggerWornUnconsciousEffects: () => operation('worn'),
      requestKnockdown: () => {
        operation('knockdown')
        return 1
      },
      endTurn: () => operation('end-turn'),
    },
    bound.id,
    damage,
  )
}

export function _m__p_stageOriginalPcZeroPoison(_self: AuthorityResources, coordinator: unknown, actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    const bound = _self._p_originalPcBound(actor)
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    const source = _self._p_readPc64ResistanceSource(actor, 3, draft)
    if (source.constitution === undefined)
      return fail('native zero Poison setter requires current effective Constitution')
    // 4B0980/4B0EE0 reads effective CN even for requested0. Either CN gate
    // writes the same0 in this fixed Source profile; positive poison is not
    // admitted. 460240 still sends a health notification after that setter.
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, bound.id),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    _self._p_originalPcDamageOwner(bound, coordinator, draft)
    _self._p_note(plan, bound.id, 'poison', before, candidate.changes, character)
  })
}

export function _m_readSourcePcConstitution(_self: AuthorityResources, 
  entity: AuthorityEntity,
  query: OriginalSourceConstitutionQuery,
  draft: ScriptTransactionDraft,
): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    const bound = sourceApply(sourceMapGet, _self._p_bound, ['0']) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      entity !== _self._p_player ||
      bound.profile !== 'original-pc64' ||
      !source?.pcConstitution ||
      (query !== 'current' && query !== 'maximum' && query !== 'minimum')
    )
      fail('actual Source PC Constitution query required')
    const getter = source.pcConstitution,
      header = createAuthorityRawPlanningData()
    let consumed: Readonly<{ constitution: number | null; created: boolean }> | undefined
    const close = () => {
      _self._p_live()
      if (
        _self._p_epoch !== epoch ||
        sourceApply(sourceMapGet, _self._p_bound, ['0']) !== bound ||
        bound.source !== source ||
        source.pcConstitution !== getter
      )
        fail('Source PC Constitution allocation/recipe changed')
      if (!sourceProgressionRoles(_self._p_progression, entity))
        fail('actual Source PC Constitution progression owner required')
    }
    try {
      for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
      rawField(header, rawOwn(header, entity, 'critter'), 'stats')
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        query,
        () => {
          close()
          sourceProgressionValidate.call(_self._p_progression)
          const character = sourceProgressionState.call(_self._p_progression, draft)
          consumed = Object.freeze({
            constitution: character === null ? null : character.attributes.constitution,
            created: !!character?.creation,
          })
          close()
          return consumed
        },
        () => {
          close()
          sourceProgressionValidate.call(_self._p_progression)
          const after = sourceProgressionState.call(_self._p_progression, draft)
          if (
            !consumed ||
            (after === null ? null : after.attributes.constitution) !== consumed.constitution ||
            !!after?.creation !== consumed.created
          )
            fail('Source PC Constitution progression changed during read')
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 1 || value > 20) fail('Source Human Constitution result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourcePcPerception(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    const bound = sourceApply(sourceMapGet, _self._p_bound, ['0']) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      entity !== _self._p_player ||
      bound.profile !== 'original-pc64' ||
      !source?.pcPerception
    )
      fail('actual Source PC Perception query required')
    const getter = source.pcPerception,
      header = createAuthorityRawPlanningData()
    let consumed: Readonly<{ perception: number | null; created: boolean }> | undefined
    const close = () => {
      _self._p_live()
      if (
        _self._p_epoch !== epoch ||
        sourceApply(sourceMapGet, _self._p_bound, ['0']) !== bound ||
        bound.source !== source ||
        source.pcPerception !== getter
      )
        fail('Source PC Perception allocation/recipe changed')
      if (!sourceProgressionRoles(_self._p_progression, entity))
        fail('actual Source PC Perception progression owner required')
    }
    try {
      for (const key of sourceMotionHeaderKeys) rawOwn(header, entity, key)
      rawField(header, rawOwn(header, entity, 'critter'), 'stats')
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          close()
          sourceProgressionValidate.call(_self._p_progression)
          const character = sourceProgressionState.call(_self._p_progression, draft)
          consumed = Object.freeze({
            perception: character === null ? null : character.attributes.perception,
            created: !!character?.creation,
          })
          close()
          return consumed
        },
        () => {
          close()
          sourceProgressionValidate.call(_self._p_progression)
          const after = sourceProgressionState.call(_self._p_progression, draft)
          if (
            !consumed ||
            (after === null ? null : after.attributes.perception) !== consumed.perception ||
            !!after?.creation !== consumed.created
          )
            fail('Source PC Perception progression changed during read')
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 1 || value > 20) fail('Source Human Perception result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourcePcCriticalHitChart(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  _self._p_live()
  const run = () => {
    const bound = _self._p_originalPcBound(entity),
      source = bound.source!,
      getter = source.pcCriticalHitChart
    if (!getter) fail('actual Source PC critical-hit chart recipe required')
    const value = getter(() => {
      _self._p_live()
      if (
        sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
        bound.source !== source ||
        source.pcCriticalHitChart !== getter
      )
        fail('Source PC critical-hit chart allocation/recipe changed')
      bound.validate()
    })
    if (!sint(value)) fail('original critical-hit chart must be signed32')
    return value
  }
  return draft ? _self._p_operation(draft, run) : run()
}

export function _m_readSourcePcHealRate(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  _self._p_live()
  const run = () => {
    const bound = _self._p_originalPcBound(entity),
      source = bound.source!,
      getter = source.pcHealRate
    if (!getter || !sourceProgressionRoles(_self._p_progression, entity))
      fail('actual Source PC healing-rate/progression owner required')
    sourceProgressionValidate.call(_self._p_progression)
    const character = sourceProgressionState.call(_self._p_progression, draft),
      cn = character === null ? null : character.attributes.constitution,
      created = !!character?.creation
    const value = getter(cn, created, () => {
      sourceProgressionValidate.call(_self._p_progression)
      const after = sourceProgressionState.call(_self._p_progression, draft)
      if (
        (after === null ? null : after.attributes.constitution) !== cn ||
        !!after?.creation !== created ||
        !sourceProgressionRoles(_self._p_progression, entity)
      )
        fail('Source healing-rate Constitution changed during read')
      _self._p_live()
      if (
        sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
        bound.source !== source ||
        source.pcHealRate !== getter
      )
        fail('Source healing-rate allocation/recipe changed')
    })
    if (!sint(value) || value < 1 || value > 6) fail('original HealRate must retain native1..6 bounds')
    return value
  }
  return draft ? _self._p_operation(draft, run) : run()
}

export function _m__p_readPc64ResistanceSource(_self: AuthorityResources, 
  entity: AuthorityEntity,
  type: OriginalResistanceType,
  draft?: ScriptTransactionDraft,
): OriginalPc64ResistanceSource {
  _self._p_live()
  const run = () => {
    const bound = [..._self._p_bound.values()].find(row => row.entity === entity)
    if (!bound || entity !== _self._p_player || bound.profile !== 'original-pc64' || !bound.source?.pc64ResistanceSource)
      return fail('actual admitted Source PC64 allocation required')
    if (!Number.isInteger(type) || type < 0 || type > 4) return fail('native resistance type0..4 required')
    bound.validate()
    let character: ProgressionState | null = null
    if (type === 3) {
      if (!sourceProgressionRoles(_self._p_progression, entity))
        return fail('actual Source PC64 progression owner required')
      sourceProgressionValidate.call(_self._p_progression)
      character = sourceProgressionState.call(_self._p_progression, draft)
    }
    const consumedConstitution = character === null ? null : character.attributes.constitution,
      consumedCreation = !!character?.creation
    return bound.source.pc64ResistanceSource(type, consumedConstitution, consumedCreation, () => {
      if (type === 3) {
        sourceProgressionValidate.call(_self._p_progression)
        const after = sourceProgressionState.call(_self._p_progression, draft)
        if (
          (after === null ? null : after.attributes.constitution) !== consumedConstitution ||
          !!after?.creation !== consumedCreation
        )
          return fail('PC64 resistance source constitution changed during read')
        if (!sourceProgressionRoles(_self._p_progression, entity))
          return fail('actual Source PC64 progression owner changed during read')
      }
      _self._p_live()
      if (sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound || entity !== _self._p_player)
        return fail('Source PC64 allocation changed during read')
    })
  }
  return draft ? _self._p_operation(draft, run) : run()
}

export function _m_publicView(_self: AuthorityResources): {
  readonly epoch: number
  readonly clockMs: number
  readonly sequence: number
  readonly actors: readonly ({ readonly id: string } & AuthorityResourceReading)[]
} {
  _self.validateCurrent()
  return Object.freeze({
    epoch: _self._p_epoch,
    clockMs: _self._p_state.clockMs,
    sequence: _self._p_state.sequence,
    actors: Object.freeze(_self._p_state.actors.map(row => Object.freeze({ id: row.id, ..._self._p_reading(row) }))),
  })
}

export function _m_assertNpcCheckpointable(_self: AuthorityResources, actor?: AuthorityEntity, result?: AuthorityNativeNpcDeathResult): void {
  _self.validateCurrent()
  if (_self._p_npcDying.size) {
    if (
      !actor ||
      !result ||
      _self._p_npcDying.size !== 1 ||
      _self._p_originalNpcDeathReading(actor, undefined, false)?.result !== result
    )
      fail('native NPC death requires its explicit checkpoint schema')
  }
}

export function _m__p_plan(_self: AuthorityResources, candidate: AuthorityOwnedResourceCandidate): OwnedPlan {
  _self._p_live()
  const plan = candidate && typeof candidate === 'object' ? _self._p_owned.get(candidate) : undefined
  if (
    !plan ||
    plan.sealed ||
    plan.epoch !== _self._p_epoch ||
    plan.revision !== _self._p_revision ||
    plan.before !== _self._p_state
  )
    return fail('owned resource candidate is foreign, sealed or stale')
  return plan
}

export function _m_beginOwnedTransition(_self: AuthorityResources, clockMs = _self._p_state.clockMs): AuthorityOwnedResourceCandidate {
  _self.validateCurrent()
  if (!clock(clockMs) || clockMs < _self._p_state.clockMs) fail('resource clock must advance monotonically')
  const candidate = Object.freeze({ profile: 'authority-owned-resource-candidate-v1' as const }),
    after = clone(_self._p_state)
  after.clockMs = clockMs
  _self._p_owned.set(candidate, {
    before: _self._p_state,
    epoch: _self._p_epoch,
    revision: _self._p_revision,
    build: _self._p_build(),
    after,
    pcUnconscious: _self._p_pcUnconscious,
    pcLethal: null,
    pcDying: _self._p_pcDying,
    npcLethal: new Map(),
    npcDying: _self._p_npcDying,
    sealed: false,
  })
  return candidate
}

export function _m__p_note(_self: AuthorityResources, 
  plan: OwnedPlan,
  id: string,
  kind: 'hp' | 'fatigue' | 'poison',
  before: AuthorityResourceReading,
  changes: AuthorityVitalsChange[],
  character = _self._p_character(),
  preserveDeathSequence = false,
): void {
  if (plan.after.sequence >= Number.MAX_SAFE_INTEGER) fail('vitals sequence exhausted')
  const row = _self._p_row(plan.after, id)
  if (kind === 'fatigue') row.fatigueSequence++
  else if (!preserveDeathSequence) row.healthSequence++
  changes.push(
    Object.freeze({
      sequence: ++plan.after.sequence,
      actorId: id,
      kind,
      before,
      after: _self._p_reading(row, character),
    }),
  )
}

export function _m__p_checkEffects(_self: AuthorityResources, value: unknown, bound: Bound): AuthorityResourceEffect[] | null {
  if (!bound.source) {
    if (value !== null) fail('owned combat cannot invent native effects')
    return null
  }
  const seed = bound.source.initialEffects
  if (!Array.isArray(value) || types.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype)
    fail('dense native effects required')
  const count = Object.getOwnPropertyDescriptor(value, 'length')!.value
  if (!Number.isInteger(count) || count < seed.length || count > MAX_NATIVE_EFFECTS || !dense(value, count))
    fail('bounded complete native effect list required')
  const effects: AuthorityResourceEffect[] = []
  for (let i = 0; i < count; i++) {
    const row = Object.getOwnPropertyDescriptor(value, String(i))!.value
    if (!record(row, ['id', 'cause']) || !sint(row.id) || !sint(row.cause))
      fail('native effect requires signed own DATA words')
    if (i < seed.length) {
      if (row.id !== seed[i]!.id || row.cause !== seed[i]!.cause) fail('immutable Source effect prefix differs')
    } else {
      if (
        !_self._p_expertiseContent ||
        ((bound.entity !== _self._p_player || bound.profile !== 'original-pc64') && row.id !== 318)
      )
        fail('runtime effects require their enrolled Source profile')
      expertiseRule.call(_self._p_expertiseContent, row.id)
      if (row.id === 318) {
        if (bound.entity === _self._p_player) _self._p_originalPcDamageOwner(bound)
        else _self._p_originalNpcFatigueOwner(bound)
      }
    }
    effects.push({ id: row.id, cause: row.cause })
  }
  return effects
}

export function _m__p_check(_self: AuthorityResources, 
  input: unknown,
  clockMs: number,
  character = _self._p_character(),
  pcDying = _self._p_pcDying,
  npcDying = _self._p_npcDying,
  pcUnconscious = _self._p_pcUnconscious,
): AuthorityResourceState {
  if (
    !record(input, ['version', 'clockMs', 'sequence', 'actors']) ||
    input.version !== 2 ||
    input.clockMs !== clockMs ||
    !clock(clockMs) ||
    !clock(input.sequence) ||
    !dense(input.actors, _self._p_bound.size)
  )
    fail('invalid canonical resource snapshot')
  const seen = new Set<string>(),
    actors: AuthorityResourceActorState[] = []
  for (let index = 0; index < _self._p_bound.size; index++) {
    const value: unknown = Object.getOwnPropertyDescriptor(input.actors, String(index))!.value
    if (
      !record(value, [
        'id',
        'healthDamage',
        'fatigueDamage',
        'fatigueRecoveryAtMs',
        'healthSequence',
        'fatigueSequence',
        'effects',
      ]) ||
      typeof value.id !== 'string' ||
      seen.has(value.id) ||
      !_self._p_bound.has(value.id) ||
      !sint(value.healthDamage) ||
      !sint(value.fatigueDamage) ||
      !clock(value.healthSequence) ||
      !clock(value.fatigueSequence) ||
      value.healthSequence > input.sequence ||
      value.fatigueSequence > input.sequence
    )
      fail('invalid canonical resource actor')
    const bound = _self._p_binding(value.id),
      row = { ...value, effects: _self._p_checkEffects(value.effects, bound) } as unknown as AuthorityResourceActorState
    if (row.effects && character?.creation && row.effects.length > bound.source!.initialEffects.length)
      fail('created PC cannot restore manual effects')
    if (bound.profile === 'owned-combat') {
      if (
        row.healthDamage < 0 ||
        row.healthDamage > 100000000 ||
        row.fatigueDamage < 0 ||
        row.fatigueDamage > 100000000 ||
        (row.fatigueRecoveryAtMs !== null &&
          (!clock(row.fatigueRecoveryAtMs) ||
            row.fatigueRecoveryAtMs <= clockMs ||
            row.fatigueRecoveryAtMs > clockMs + FATIGUE_RECOVERY_INTERVAL_MS))
      )
        fail('owned resource bound or recovery clock differs')
      const dead = _self._p_reading(row, character).life === 'dead'
      if (dead ? row.fatigueRecoveryAtMs !== null : row.fatigueDamage > 0 !== (row.fatigueRecoveryAtMs !== null))
        fail('owned fatigue deadline differs from canonical life')
    } else {
      const nativePcDamage = bound.profile === 'original-pc64' && _self._p_originalPcDamageCoordinator !== undefined,
        nativeNpcFatigue = _self._p_originalNpcFatigueCoordinators.has(bound.id)
      if (nativePcDamage) _self._p_originalPcDamageOwner(bound)
      const npcDeath = npcDying.get(bound.id),
        dyingVeto =
          (nativePcDamage &&
            pcDying !== null &&
            pcDying.coordinator.deref() === _self._p_originalPcDamageCoordinator?.deref() &&
            pcDying.damage === row.healthDamage &&
            pcDying.healthSequence === row.healthSequence) ||
          (nativeNpcFatigue &&
            npcDeath !== undefined &&
            npcDeath.coordinator.deref() === _self._p_originalNpcFatigueCoordinators.get(bound.id)?.deref() &&
            npcDeath.damage === row.healthDamage &&
            npcDeath.healthSequence === row.healthSequence)
      const healthAllowed =
        nativeNpcFatigue || nativePcDamage
          ? row.healthDamage >= 0 &&
            (originalCurrentResource(_self._p_maximum(row, character).maxHealth, row.healthDamage) > 0 || dyingVeto)
          : bound.profile === 'original-pc64' && _self._p_requestOriginalResting
            ? row.healthDamage >= 0 && row.healthDamage <= bound.source!.initialHealthDamage
            : row.healthDamage === 0 || row.healthDamage === bound.source!.initialHealthDamage
      const fatigueAllowed =
        (nativePcDamage || nativeNpcFatigue) && _self._p_requestOriginalFatigueRecovery && _self._p_assertFinalizingDraft
          ? row.fatigueDamage >= 0 &&
            (originalCurrentResource(_self._p_maximum(row, character).maxFatigue, row.fatigueDamage) > 0 ||
              (nativePcDamage && (pcUnconscious || (dyingVeto && pcDying?.lowFatigue)) && row.fatigueSequence > 0))
          : row.fatigueDamage === (nativePcDamage ? 0 : bound.source!.initialFatigueDamage)
      if (dyingVeto) _self._p_deathMaxima(row, npcDeath ?? pcDying!, character)
      if (
        !healthAllowed ||
        !fatigueAllowed ||
        (nativeNpcFatigue &&
          ((row.healthSequence === 0 && row.healthDamage !== bound.source!.initialHealthDamage) ||
            (row.fatigueSequence === 0 && row.fatigueDamage !== bound.source!.initialFatigueDamage))) ||
        row.fatigueRecoveryAtMs !== null
      )
        fail(
          nativePcDamage
            ? 'source PC damage snapshot is outside its live damage/Dying writer scope'
            : 'source healing-only snapshot invents damage or an unclosed fatigue/resting writer',
        )
      if (nativePcDamage) {
        _self._p_live()
        _self._p_originalPcDamageOwner(bound)
      }
      if (nativeNpcFatigue) {
        _self._p_live()
        _self._p_originalNpcFatigueOwner(bound)
      }
    }
    seen.add(value.id)
    actors.push(row)
  }
  return {
    version: 2,
    clockMs,
    sequence: input.sequence,
    actors: [..._self._p_bound.keys()].map(id => actors.find(row => row.id === id)!),
  }
}

export function _m__p_prepare(_self: AuthorityResources, 
  afterInput: AuthorityResourceState,
  changes: readonly AuthorityVitalsChange[],
  character = _self._p_character(),
  restore = false,
  pcDying = _self._p_pcDying,
  npcDying = _self._p_npcDying,
  pcUnconscious = _self._p_pcUnconscious,
): PreparedAuthorityResources {
  _self.validateCurrent()
  const before = _self._p_state,
    beforeDying = _self._p_pcDying,
    beforeNpcDying = _self._p_npcDying,
    beforeUnconscious = _self._p_pcUnconscious,
    epoch = _self._p_epoch,
    revision = _self._p_revision,
    build = _self._p_build(),
    after = freeze(_self._p_check(afterInput, afterInput.clockMs, character, pcDying, npcDying, pcUnconscious)),
    lifeById = Object.freeze(
      Object.fromEntries(after.actors.map(row => [row.id, _self._p_reading(row, character).life])),
    ),
    priorLife = before.actors.map(row => [_self._p_binding(row.id).entity, _self._p_reading(row).life] as const),
    afterBuild = _self._p_build(after, character)
  // Private state is installed directly; entity projections retain exact
  // descriptors through prepareOwnWrites. No Base.health mutation exists.
  const lifeWrite = prepareOwnWrites(
    after.actors.map((row): OwnWrite => [_self._p_binding(row.id).entity, 'combatLife', lifeById[row.id]]),
  )
  let phase: 'prepared' | 'applying' | 'applied' | 'undone' | 'published' | 'discarded' = 'prepared',
    blocked: Error | null = null,
    appliedRevision = -1
  const planning: PlanningPrepared = {
      before,
      after,
      phase: { phase: 'prepared', state: before, epoch, revision, blocked: false },
    },
    markPlanning = () => {
      planning.phase.phase = phase
      planning.phase.state = _self._p_state
      planning.phase.epoch = _self._p_epoch
      planning.phase.revision = _self._p_revision
      planning.phase.blocked = blocked !== null
    }
  const live = () => {
    _self._p_live()
    if (blocked) throw blocked
  }
  const reviewUndo = () => {
    live()
    if (phase !== 'prepared' && phase !== 'applying' && phase !== 'applied')
      fail('resource transition is no longer reversible')
    if (
      phase !== 'prepared' &&
      (_self._p_state !== after ||
        _self._p_pcDying !== pcDying ||
        _self._p_npcDying !== npcDying ||
        _self._p_pcUnconscious !== pcUnconscious ||
        _self._p_revision !== appliedRevision ||
        _self._p_epoch !== epoch + (restore ? 1 : 0) ||
        after.actors.some(row => _self._p_binding(row.id).entity.combatLife !== lifeById[row.id]))
    )
      fail('cannot undo superseded canonical resources')
  }
  const prepared: PreparedAuthorityResources = Object.freeze({
    rollbackBarrier: true as const,
    lifeById,
    preflightApply: () => {
      live()
      if (
        phase !== 'prepared' ||
        _self._p_state !== before ||
        _self._p_pcDying !== beforeDying ||
        _self._p_npcDying !== beforeNpcDying ||
        _self._p_pcUnconscious !== beforeUnconscious ||
        _self._p_revision !== revision ||
        _self._p_epoch !== epoch ||
        _self._p_build() !== build
      )
        fail('canonical resource inputs became stale')
    },
    apply: () => {
      live()
      const currentBuild = _self._p_build()
      if (
        phase !== 'prepared' ||
        _self._p_state !== before ||
        _self._p_pcDying !== beforeDying ||
        _self._p_npcDying !== beforeNpcDying ||
        _self._p_pcUnconscious !== beforeUnconscious ||
        _self._p_revision !== revision ||
        _self._p_epoch !== epoch ||
        (currentBuild !== build && currentBuild !== afterBuild)
      )
        fail('canonical resource inputs became stale')
      phase = 'applying'
      _self._p_state = after
      _self._p_pcDying = pcDying
      _self._p_npcDying = npcDying
      _self._p_pcUnconscious = pcUnconscious
      appliedRevision = ++_self._p_revision
      _self._p_epoch = epoch + (restore ? 1 : 0)
      markPlanning()
      try {
        lifeWrite.apply()
        phase = 'applied'
        markPlanning()
      } catch (error) {
        blocked = Object.assign(new Error('Canonical resource projection apply failed'), {
          cause: error,
          code: 'RESOURCE_ROLLBACK_FAILED',
        })
        markPlanning()
        throw blocked
      }
    },
    preflightRollback: reviewUndo,
    rollback: () => {
      reviewUndo()
      if (phase !== 'prepared') {
        lifeWrite.rollback()
        _self._p_state = before
        _self._p_pcDying = beforeDying
        _self._p_npcDying = beforeNpcDying
        _self._p_pcUnconscious = beforeUnconscious
        _self._p_epoch = epoch
        _self._p_revision++
        for (const [entity, life] of priorLife) if (entity.combatLife !== life) fail('resource life undo failed')
      }
      phase = 'undone'
      markPlanning()
    },
    publish: () => {
      live()
      if (phase !== 'applied') fail('only applied canonical resources may publish')
      reviewUndo()
      phase = 'published'
      markPlanning()
      if (changes.length) sync(_self._p_publish(Object.freeze(changes.slice())))
    },
    discard: () => {
      live()
      if (phase === 'applying' || phase === 'applied') fail('undo or publish canonical resources before discard')
      if (phase !== 'published') phase = 'discarded'
      markPlanning()
    },
  })
  _self._p_prepared.set(prepared, {
    state: after,
    character,
    unconscious: pcUnconscious,
    death: pcDying,
    npcDeaths: npcDying,
    planning,
    review: () => {
      live()
      if (
        phase === 'prepared'
          ? _self._p_state !== before || _self._p_epoch !== epoch || _self._p_revision !== revision
          : phase !== 'applied' || _self._p_state !== after || _self._p_revision !== appliedRevision
      )
        fail('resource candidate facts expired')
    },
  })
  return prepared
}

export function _m_prepareOwnedTransition(_self: AuthorityResources, 
  candidate: AuthorityOwnedResourceCandidate,
  character = _self._p_character(),
): PreparedAuthorityResources {
  const plan = _self._p_plan(candidate)
  if (_self._p_build() !== plan.build) fail('owned resource build changed')
  const changes: AuthorityVitalsChange[] = []
  for (const row of plan.after.actors) {
    if (_self._p_binding(row.id).profile !== 'owned-combat') continue
    const prior = _self._p_row(plan.before, row.id)
    if (row.healthDamage !== prior.healthDamage)
      _self._p_note(plan, row.id, 'hp', _self._p_reading(prior), changes, character)
    if (row.fatigueDamage !== prior.fatigueDamage)
      _self._p_note(plan, row.id, 'fatigue', _self._p_reading(prior), changes, character)
  }
  const prepared = _self._p_prepare(
    plan.after,
    changes,
    character,
    false,
    plan.pcDying,
    plan.npcDying,
    plan.pcUnconscious,
  )
  plan.sealed = true
  return prepared
}

export function _m_prepareRestore(_self: AuthorityResources, raw: unknown, clockMs: number, character = _self._p_character()): PreparedAuthorityResources {
  const empty = new Map<string, NpcDeathState>(),
    after = _self._p_check(raw, clockMs, character, null, empty, false),
    changes = after.actors.map(row =>
      Object.freeze({
        actorId: row.id,
        kind: 'restore' as const,
        sequence: after.sequence,
        before: _self.readCurrent(row.id),
        after: _self._p_reading(row, character),
      }),
    )
  return _self._p_prepare(after, changes, character, true, null, empty, false)
}

export function _m__p_prepareNativePcUnconsciousRestore(_self: AuthorityResources, 
  world: import('../AuthorityOriginalSpellWorld').default,
  raw: unknown,
  clockMs: number,
  character: ProgressionState | null,
): PreparedAuthorityResources {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcUnconsciousResourceRestore,
    request = read(world, _self, _self._p_player, raw, clockMs, character),
    bound = _self._p_originalPcBound(_self._p_player)
  _self._p_originalPcDamageOwner(bound, request.coordinator)
  const npcDeaths = new Map<string, NpcDeathState>(),
    after = _self._p_check(raw, clockMs, character, null, npcDeaths, true),
    facts = _self._p_reading(_self._p_row(after, bound.id), character),
    unconscious = facts.life === 'unconscious'
  if (facts.life === 'dead' || request.image.pcDeath || request.image.npcDeath)
    fail('unconsciousness restore cannot borrow death provenance')
  if (
    unconscious &&
    (request.image.pcMotion.profile !== 'selected-source-pc16086-idle-checkpoint-v2' ||
      request.image.pcAttacks.some(row => row.cell.lane !== 'knockdown'))
  )
    fail('unconscious restore requires completed physical interruption')
  if (
    unconscious &&
    !request.image.pcAid.prone &&
    !request.image.pcAttacks.some(
      row => row.cell.lane === 'knockdown' && row.state.frames.some(frame => frame.goal === 62),
    ) &&
    (((request.image.pcAid.currentAid >>> 6) & 31) !== 0 || request.image.pcAid.knockdown !== null)
  )
    fail('unconscious restore requires a real62, completed prone origin or the native failed-request standing branch')
  if (read(world, _self, _self._p_player, raw, clockMs, character).image !== request.image)
    fail('unconscious Resource restore request changed')
  const changes = after.actors.map(row =>
    Object.freeze({
      actorId: row.id,
      kind: 'restore' as const,
      sequence: after.sequence,
      before: _self.readCurrent(row.id),
      after: _self._p_reading(row, character),
    }),
  )
  return _self._p_prepare(after, changes, character, true, null, npcDeaths, unconscious)
}

export function _m__p_prepareNativePcDeathRestore(_self: AuthorityResources, 
  world: import('../AuthorityOriginalSpellWorld').default,
  raw: unknown,
  clockMs: number,
  character: ProgressionState | null,
): PreparedAuthorityResources {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcDeathResourceRestore,
    request = read(world, _self, _self._p_player, raw, clockMs, character),
    saved = request.death,
    bound = _self._p_originalPcBound(_self._p_player),
    coordinator = _self._p_originalPcDamageOwner(bound, request.coordinator)
  if (saved.playerId !== bound.id || saved.actorId !== _self._p_player.sourcePath || saved.clockMs !== clockMs)
    fail('native death restore identity/clock differs')
  // These fingerprints only bridge a single live lethal transaction. A load
  // creates a new Resource epoch; no old pending damage writer survives it.
  let death: PcDeathState = Object.freeze({
    coordinator: new WeakRef(coordinator),
    lowFatigue: saved.lowFatigue,
    damage: saved.healthDamage,
    healthSequence: saved.healthSequence,
    damageAtDeath: saved.healthDamageAtDeath,
    maxHealthAtDeath: saved.maxHitPointsAtDeath,
    beforeRaw: '',
    afterRaw: '',
    result: saved.result,
  })
  const npcDeaths = new Map<string, NpcDeathState>(),
    after = _self._p_check(raw, clockMs, character, death, npcDeaths, false),
    row = _self._p_row(after, bound.id),
    facts = _self._p_reading(row, character)
  if (
    row.healthDamage !== saved.healthDamage ||
    row.healthSequence !== saved.healthSequence ||
    facts.life !== 'dead' ||
    facts.fatiguePoints < 1 !== death.lowFatigue
  )
    fail('native death Resource row differs')
  const stamp = planningRaw(after, _self._p_bound.size)
  death = Object.freeze({ ...death, beforeRaw: stamp, afterRaw: stamp })
  const closed = read(world, _self, _self._p_player, raw, clockMs, character)
  if (closed.death !== saved || closed.coordinator !== coordinator) fail('native death restore request changed')
  const changes = after.actors.map(row =>
    Object.freeze({
      actorId: row.id,
      kind: 'restore' as const,
      sequence: after.sequence,
      before: _self.readCurrent(row.id),
      after: _self._p_reading(row, character),
    }),
  )
  return _self._p_prepare(after, changes, character, true, death, npcDeaths, false)
}
