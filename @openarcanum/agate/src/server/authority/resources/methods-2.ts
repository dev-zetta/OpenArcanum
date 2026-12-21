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
  clock,
  collisionLifeRaw,
  collisionLives,
  expertiseOwners,
  fail,
  freeze,
  originalCapture,
  originalPcDamageAccess,
  pc64ResistanceReaders,
  planningActorCurrent,
  planningBounds,
  planningCharacter,
  planningData,
  planningDescriptor,
  planningGet,
  planningLives,
  planningMapManagerGetter,
  planningMapPrototype,
  planningMapSize,
  planningPrototype,
  planningRaw,
  planningReference,
  planningRegistry,
  planningWeakGet,
  retiredCollisionLives,
  retiredPlanningLives,
  reviewers,
  sint,
  sourceActorWordReaders,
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
  type AuthorityResourceActorState,
  type AuthorityResourceCollisionLifeCapture,
  type AuthorityResourceCollisionLifeProof,
  type AuthorityResourcePlanningLifeCapture,
  type AuthorityResourcePlanningLifePhase,
  type AuthorityResourcePlanningLifeProof,
  type AuthorityResourcePlanningLifeRow,
  type AuthorityResourceState,
  type Bound,
  type CollisionLifeSlice,
  type CollisionLifeWork,
  type DraftPlan,
  type NpcDeathState,
  type PcDeathState,
  type PlanningActor,
  type PlanningLife,
  type PlanningSeeds,
  type PreparedAuthorityResources,
} from './support'
import {
  capturePlanningLife,
  discardPlanningLife,
  sourceAptitudeTerms,
  sourceCombatSkillTerms,
  sourceEffectCount,
  sourceNpcConstitution,
  sourceNpcHealRate,
  sourceNpcPerception,
  sourceSpecialFold,
} from '../AuthorityResources'

export function _m_prepareNativeNpcDeathRestore(_self: AuthorityResources, 
  world: import('../AuthorityOriginalSpellWorld').default,
  raw: unknown,
  clockMs: number,
  character: ProgressionState | null,
): PreparedAuthorityResources {
  _self._p_live()
  const request = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalNpcDeathResourceRestore(world, _self, raw, clockMs, character),
    saved = request.npcDeath,
    bound = _self._p_originalNpcBound(request.actor),
    coordinator = _self._p_originalNpcFatigueOwner(bound, request.coordinator)
  if (saved.actorId !== bound.id || saved.actorId !== request.actor.sourcePath || saved.clockMs !== clockMs)
    fail('native NPC death restore identity/clock differs')
  let npcDeath: NpcDeathState = Object.freeze({
      coordinator: new WeakRef(coordinator),
      damage: saved.healthDamage,
      healthSequence: saved.healthSequence,
      damageAtDeath: saved.healthDamageAtDeath,
      maxHealthAtDeath: saved.maxHitPointsAtDeath,
      beforeRaw: '',
      afterRaw: '',
      result: saved.result,
    }),
    pcDeath: PcDeathState | null = null
  if (request.pcDeath) {
    const pc = request.pcDeath,
      pcBound = _self._p_originalPcBound(_self._p_player),
      pcOwner = _self._p_originalPcDamageOwner(pcBound, request.pcCoordinator)
    if (pc.playerId !== pcBound.id || pc.actorId !== _self._p_player.sourcePath || pc.clockMs !== clockMs)
      fail('paired PC death restore identity/clock differs')
    pcDeath = Object.freeze({
      coordinator: new WeakRef(pcOwner),
      lowFatigue: pc.lowFatigue,
      damage: pc.healthDamage,
      healthSequence: pc.healthSequence,
      damageAtDeath: pc.healthDamageAtDeath,
      maxHealthAtDeath: pc.maxHitPointsAtDeath,
      beforeRaw: '',
      afterRaw: '',
      result: pc.result,
    })
  }
  const npcDeaths = new Map([[bound.id, npcDeath]]),
    after = _self._p_check(raw, clockMs, character, pcDeath, npcDeaths, false),
    row = _self._p_row(after, bound.id),
    facts = _self._p_reading(row, character)
  if (
    row.healthDamage !== saved.healthDamage ||
    row.healthSequence !== saved.healthSequence ||
    facts.life !== 'dead' ||
    facts.fatiguePoints < 1
  )
    fail('NPC death restore Resource row differs')
  const mark = planningRaw(after, _self._p_bound.size)
  npcDeath = Object.freeze({ ...npcDeath, beforeRaw: mark, afterRaw: mark })
  npcDeaths.set(bound.id, npcDeath)
  if (pcDeath) {
    const row = _self._p_row(after, _self._p_originalPcBound(_self._p_player).id),
      facts = _self._p_reading(row, character)
    if (
      row.healthDamage !== pcDeath.damage ||
      row.healthSequence !== pcDeath.healthSequence ||
      facts.life !== 'dead' ||
      facts.fatiguePoints < 1 !== pcDeath.lowFatigue
    )
      fail('paired PC death restore Resource row differs')
    pcDeath = Object.freeze({ ...pcDeath, beforeRaw: mark, afterRaw: mark })
  }
  const changes = after.actors.map(row =>
    Object.freeze({
      actorId: row.id,
      kind: 'restore' as const,
      sequence: after.sequence,
      before: _self.readCurrent(row.id),
      after: _self._p_reading(row, character),
    }),
  )
  return _self._p_prepare(after, changes, character, true, pcDeath, npcDeaths, false)
}

export function _m__p_candidate(_self: AuthorityResources, draft: ScriptTransactionDraft): DraftPlan {
  const token = _self._p_drafts.get(draft),
    existing = token && _self._p_pending.get(token)
  if (existing) {
    if (existing.prepared) fail('resource draft is sealed')
    return existing
  }
  if (token) fail('resource draft expired')
  const key = Object.freeze({}),
    candidate: DraftPlan = { owned: _self.beginOwnedTransition(), draft: new WeakRef(draft), changes: [] }
  _self._p_drafts.set(draft, key)
  _self._p_pending.set(key, candidate)
  _self._p_planningDraftPhases.set(candidate.owned, {
    phase: 'unsealed',
    state: _self._p_state,
    epoch: _self._p_epoch,
    revision: _self._p_revision,
    blocked: false,
  })
  const owner = new WeakRef(_self)
  const step = (name: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
    const service = owner.deref()
    if (!service) {
      if (name === 'discard') return
      return fail('resource owner expired')
    }
    const row = service._p_pending.get(key)
    if (!row) {
      if (name === 'discard') return
      return fail('resource draft participant expired')
    }
    if (!row.prepared) {
      if (name === 'discard' || name === 'rollback') {
        const box = service._p_planningDraftPhases.get(row.owned)
        if (box) {
          box.phase = name === 'discard' ? 'discarded' : 'undone'
          box.state = service._p_state
          box.epoch = service._p_epoch
          box.revision = service._p_revision
        }
        service._p_pending.delete(key)
        return
      }
      return fail('resource draft was not finalized')
    }
    if (name === 'publish') {
      try {
        row.prepared.publish()
      } finally {
        service._p_pending.delete(key)
      }
    } else {
      row.prepared[name]()
      if (name === 'rollback' || name === 'discard') service._p_pending.delete(key)
    }
  }
  try {
    draft.enlist(
      Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => step('preflightApply'),
        apply: () => step('apply'),
        preflightRollback: () => step('preflightRollback'),
        rollback: () => step('rollback'),
        publish: () => step('publish'),
        discard: () => step('discard'),
      }),
    )
  } catch (error) {
    _self._p_pending.delete(key)
    _self._p_drafts.delete(draft)
    throw error
  }
  return candidate
}

export function _m__p_resourceActor(_self: AuthorityResources, id: string | null): string | null {
  if (id === null) fail('null resource target unsupported')
  if (_self._p_bound.has(id)) return id
  const matches = authorityEntities(_self._p_map).filter(entity => entity.id === id || entity.sourcePath === id)
  if (matches.length !== 1) fail('resource target unavailable')
  const entity = matches[0]!,
    manager = _self._p_map.entityManager as unknown
  if (manager instanceof Manager) {
    const lease = originalCapture.call(manager, entity as unknown as Entity)
    if (
      !lease.isCurrent() ||
      manager.entities.get(entity.id) !== entity ||
      !sameAuthorityWorld(_self._p_map, entity.map)
    )
      fail('resource target allocation unavailable')
  }
  if (!['Pc', 'Npc'].includes(entity.base.type)) return null
  return fail('critter has no admitted canonical resource profile')
}

export function _m_healHp(_self: AuthorityResources, id: string | null, amount: number, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    if (!sint(amount)) fail('signed32 healing amount required')
    const target = _self._p_resourceActor(id)
    if (target === null) return
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, target),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (before.life === 'dead') return
    const healing = planOriginalCritterHpHealing({ damage: row.healthDamage, healing: amount })
    if (!healing.writeRequired) return
    const resting =
      before.profile !== 'owned-combat' && healing.intents.some(intent => intent.kind === 'request-resting-schedule')
    const bound = _self._p_binding(target)
    if (resting) {
      if (!_self._p_requestOriginalResting) fail('retail partial healing requires the native Resting scheduling host')
      if (before.profile !== 'original-pc64') {
        if (!_self._p_assertFinalizingDraft) fail('retail partial healing requires its native Resting scheduling host')
        _self._p_originalNpcFatigueOwner(bound)
      }
    }
    row.healthDamage = healing.damageAfter
    if (resting) {
      _self._p_requestHealingRecovery(bound.entity, draft, 'hp', () => {
        if (
          _self._p_plan(candidate.owned) !== plan ||
          _self._p_row(plan.after, target) !== row ||
          row.healthDamage !== healing.damageAfter
        )
          fail('Resting host changed its resource preparation')
        bound.validate()
        if (before.profile !== 'original-pc64') _self._p_originalNpcFatigueOwner(bound)
      })
    }
    if (before.profile === 'owned-combat' && _self._p_reading(row, character).life === 'dead')
      row.fatigueRecoveryAtMs = null
    _self._p_note(plan, target, 'hp', before, candidate.changes, character)
  })
}

export function _m_healFatigue(_self: AuthorityResources, id: string | null, amount: number, draft: ScriptTransactionDraft): void {
  _self._p_operation(draft, () => {
    if (!sint(amount)) fail('signed32 fatigue amount required')
    const target = _self._p_resourceActor(id)
    if (target === null) return
    const source = _self._p_binding(target),
      pc = _self._p_originalPcDamageCoordinator?.deref()
    if (source.profile === 'original-pc64' && pc) {
      healAuthoritySourcePcFatigue(pc, _self, source.entity, amount, draft)
      return
    }
    const candidate = _self._p_candidate(draft),
      plan = _self._p_plan(candidate.owned),
      row = _self._p_row(plan.after, target),
      character = _self._p_character(draft),
      before = _self._p_reading(row, character)
    if (before.profile !== 'owned-combat') {
      //4B58C0 flags0 returns on death and skips the setter for nonpositive
      // healing or zero damage. A no-op requires no borrowed queue owner.
      if (before.life === 'dead') return
      const healing = planOriginalCritterFatigueHealing({
        damage: row.fatigueDamage,
        healing: amount,
        maximum: before.maxFatigue,
      })
      if (!healing.writeRequired) return
      if (!_self._p_requestOriginalFatigueRecovery || !_self._p_assertFinalizingDraft)
        fail('retail fatigue writes require their native scheduler/life host')
      if (before.life !== 'conscious' || healing.currentAfter < 1 || healing.wakeRequired)
        fail('retail fatigue healing requires its original unconscious/wake transition owner')
      const bound = _self._p_binding(target),
        owner = () =>
          before.profile === 'original-pc64'
            ? _self._p_originalPcDamageOwner(bound)
            : _self._p_originalNpcFatigueOwner(bound)
      owner()
      row.fatigueDamage = healing.damageAfter
      //45D5A0 notifies before requesting type8. Reaching zero preserves an
      // existing recovery event; the native queue removes it on dispatch.
      _self._p_note(plan, target, 'fatigue', before, candidate.changes, character)
      if (healing.requestRecovery)
        _self._p_requestHealingRecovery(bound.entity, draft, 'fatigue', () => {
          if (
            _self._p_plan(candidate.owned) !== plan ||
            _self._p_row(plan.after, target) !== row ||
            row.fatigueDamage !== healing.damageAfter
          )
            fail('Fatigue host changed its resource preparation')
          bound.validate()
          owner()
        })
      bound.validate()
      owner()
      return
    }
    const damage = Math.max(0, (row.fatigueDamage - amount) | 0)
    if (damage > 100000000) fail('fatigue exceeds the owned ledger bound')
    row.fatigueDamage = damage
    row.fatigueRecoveryAtMs =
      damage === 0 || _self._p_reading(row, character).life === 'dead'
        ? null
        : (row.fatigueRecoveryAtMs ?? plan.after.clockMs + FATIGUE_RECOVERY_INTERVAL_MS)
    _self._p_note(plan, target, 'fatigue', before, candidate.changes, character)
  })
}

export function _m_finalizeDraft(_self: AuthorityResources, draft: ScriptTransactionDraft): void {
  const token = _self._p_drafts.get(draft),
    candidate = token && _self._p_pending.get(token)
  if (!candidate) return
  if (candidate.prepared) fail('resource draft already finalized')
  const plan = _self._p_plan(candidate.owned),
    character = _self._p_character(draft)
  if (_self._p_build() !== plan.build || _self._p_build(plan.before, character) !== plan.build)
    fail('resource write and changed character maximum need one explicit build coordinator')
  candidate.prepared = _self._p_prepare(
    plan.after,
    candidate.changes,
    character,
    false,
    plan.pcDying,
    plan.npcDying,
    plan.pcUnconscious,
  )
  plan.sealed = true
  _self._p_planningPrepared.set(candidate.owned, _self._p_prepared.get(candidate.prepared)!.planning)
}

export function _m__p_capturePlanningSeeds(_self: AuthorityResources, manager: Manager, selected: readonly PlanningActor[]): PlanningSeeds {
  const recipe = createAuthorityRawPlanningData(),
    documents: { actor: WeakRef<Entity>; stamp: EntityPlanningSourceDocumentStamp }[] = [],
    allocations: { actor: WeakRef<Entity>; stamp: EntityPlanningAllocationStamp }[] = []
  try {
    const prototypes = rawOwn(recipe, manager, 'prototypes'),
      registry = rawOwn(recipe, manager, 'entities')
    rawMap(recipe, registry)
    const prototypeRows = rawMap(recipe, prototypes)
    const managerDescriptor = planningDescriptor(_self._p_map, 'entityManager')
    if (managerDescriptor) {
      if (rawOwn(recipe, _self._p_map, 'entityManager') !== manager) fail('planning map Manager DATA changed')
    } else {
      if (planningPrototype(_self._p_map) !== planningMapPrototype)
        fail('planning map Manager accessor is not the genuine GameMap getter')
      rawAccessor(recipe, planningMapPrototype, 'entityManager', planningMapManagerGetter)
      rawOwn(recipe, _self._p_map, 'entityManager')
      if (rawOwn(recipe, rawOwn(recipe, _self._p_map, 'world'), 'entityManager') !== manager)
        fail('planning world Manager DATA changed')
    }
    const world = rawOwn(recipe, _self._p_map, 'authorityWorld')
    rawOwn(recipe, _self._p_map, 'world')
    rawOwn(recipe, _self._p_map, 'id')
    if (world && typeof world === 'object') {
      rawOwn(recipe, world, 'activeMap')
      rawMap(recipe, rawOwn(recipe, world, 'maps'))
    }
    for (const bound of planningBounds(_self._p_bound)) {
      const actor = bound.entity as unknown as Entity,
        base = rawOwn(recipe, actor, 'base'),
        critter = rawOwn(recipe, actor, 'critter'),
        spell = rawOwn(recipe, actor, 'spell'),
        pc = rawOwn(recipe, actor, 'pc'),
        prototypeId = rawField(recipe, base, 'prototype')
      if (!sint(prototypeId) || prototypeId < 0) fail('planning signed32 resource prototype required')
      const prototype = prototypeRows.find(row => row[0] === String(prototypeId))?.[1] as Entity | undefined
      if (!prototype) fail('planning canonical resource prototype unavailable')
      allocations.push({
        actor: new WeakRef(actor),
        stamp: captureManagerPlanningAllocation(manager, actor, registry as Manager['entities']),
      })
      for (const key of ['manager', 'id', 'sourcePath', 'map', 'prototype']) rawOwn(recipe, actor, key)
      rawField(recipe, base, 'type')
      rawField(recipe, base, '_prototype')
      rawField(recipe, critter, '_prototype')
      const health = rawField(recipe, base, 'health'),
        fatigue = rawField(recipe, critter, 'fatigue')
      for (const part of [health, fatigue])
        for (const key of ['points', 'adjustment', 'damage'])
          if (!sint(rawField(recipe, part, key))) fail('planning signed32 resource seed required')
      if (bound.source) {
        rawField(recipe, spell, '_prototype')
        rawArray(recipe, rawOwn(recipe, actor, 'components'))
        rawArray(recipe, rawOwn(recipe, prototype, 'components'))
        for (const key of ['base', 'critter', 'spell', 'pc']) rawOwn(recipe, prototype, key)
        const stats = rawField(recipe, critter, 'stats')
        for (const key of ['strength', 'constitution', 'willpower', 'level', 'poisonLevel'])
          if (!sint(rawField(recipe, stats, key))) fail('planning signed32 Source stat required')
        const race = rawField(recipe, stats, 'race')
        if (typeof race !== 'string' || !['Human', 'Gnome', 'HalfOgre', 'Elf', 'Halfling'].includes(race))
          fail('planning primitive Source race required')
        for (const part of [critter, spell]) {
          const flags = rawField(recipe, part, 'flags')
          rawField(recipe, flags, Symbol.iterator)
          rawMutableFlags(recipe, flags, part === critter ? ORIGINAL_RESOURCE_SOURCE_CRITTER_FLAGS : [])
        }
        if (actor === (_self._p_player as unknown as Entity)) rawField(recipe, pc, 'background')
        for (const entity of [actor, prototype])
          documents.push({ actor: new WeakRef(entity), stamp: captureManagerPlanningSourceDocument(manager, entity) })
      } else {
        rawField(recipe, critter, 'combatSupported')
        const rule = bound.planningRule
        if (!rule) fail('owned resource planning rule unavailable')
        const side = rawOwn(recipe, rule, 'side')
        if (side !== 'player') {
          if (!sint(rawOwn(recipe, rule, 'level'))) fail('planning signed32 owned level required')
          const attributes = rawOwn(recipe, rule, 'attributes')
          for (const key of [
            'strength',
            'dexterity',
            'constitution',
            'beauty',
            'intelligence',
            'willpower',
            'perception',
            'charisma',
          ])
            if (!sint(rawOwn(recipe, attributes, key))) fail('planning signed32 owned attribute required')
        }
      }
    }
    const sourceRows: { index: number; reading: OriginalSourceNpcLifeReading }[] = []
    if (_self._p_sourceLifePolicy)
      for (let index = 0; index < selected.length; index++) {
        const row = selected[index]!
        if (row.binding) continue
        const actor = planningReference(row.actor)
        if (!actor) fail('planning Source actor expired')
        const reading = captureOriginalSourceNpcLife(_self._p_sourceLifePolicy, manager, actor, recipe)
        if (!reading) continue
        const base = rawOwn(recipe, actor, 'base'),
          prototypeId = rawField(recipe, base, 'prototype'),
          prototype = prototypeRows.find(row => row[0] === String(prototypeId))?.[1] as Entity | undefined
        if (!prototype) fail('planning readonly Source prototype unavailable')
        rawArray(recipe, rawOwn(recipe, prototype, 'components'))
        for (const key of ['base', 'critter', 'spell', 'pc']) rawOwn(recipe, prototype, key)
        for (const entity of [actor, prototype])
          documents.push({ actor: new WeakRef(entity), stamp: captureManagerPlanningSourceDocument(manager, entity) })
        sourceRows.push(Object.freeze({ index, reading }))
      }
    assertAuthorityRawPlanningData(recipe)
    return {
      sourceRows: Object.freeze(sourceRows),
      recipe,
      documents: Object.freeze(documents),
      allocations: Object.freeze(allocations),
    }
  } catch (error) {
    disposeAuthorityRawPlanningData(recipe)
    for (const document of documents) disposeManagerPlanningSourceDocument(manager, document.stamp)
    for (const allocation of allocations) disposeManagerPlanningAllocation(manager, allocation.stamp)
    throw error
  }
}

export function _m_capturePlanningLife(_self: AuthorityResources, 
  draft: ScriptTransactionDraft,
  actors: readonly AuthorityEntity[],
): AuthorityResourcePlanningLifeCapture {
  _self._p_live()
  if (_self._p_planningBusy) fail('planning resource capture is nonreentrant')
  _self._p_planningBusy = true
  try {
    sync(_self._p_assertDraft(draft))
    return draft.guard(() => {
      if (
        !Array.isArray(actors) ||
        types.isProxy(actors) ||
        planningPrototype(actors) !== Array.prototype ||
        actors.length > 100000 ||
        Reflect.ownKeys(actors).length !== actors.length + 1
      )
        fail('bounded exact planning actors required')
      const manager = _self._p_map.entityManager as unknown as Manager,
        registry = planningRegistry(manager),
        character = planningCharacter(_self._p_progression, draft),
        candidate = _self._p_candidate(draft),
        plan = _self._p_plan(candidate.owned),
        beforeRaw = planningRaw(plan.before, planningMapSize.call(_self._p_bound) as number),
        afterRaw = planningRaw(plan.after, planningMapSize.call(_self._p_bound) as number),
        build = _self._p_build(),
        stats = _self._p_character(draft),
        maxima = planningBounds(_self._p_bound).map(bound => {
          bound.validate()
          const maximum = _self._p_maximum(_self._p_row(plan.after, bound.id), stats)
          return Object.freeze({
            id: bound.id,
            bound: new WeakRef(bound),
            maxHealth: maximum.maxHealth,
            maxFatigue: maximum.maxFatigue,
          })
        }),
        seen = new Set<Entity>(),
        selected: PlanningActor[] = [],
        rows: AuthorityResourcePlanningLifeRow[] = []
      for (let index = 0; index < actors.length; index++) {
        const entity = planningData(actors, String(index)) as Entity
        if (!(entity instanceof Entity) || types.isProxy(entity) || seen.has(entity))
          fail('unique genuine planning allocations required')
        seen.add(entity)
        const id = planningData(entity, 'id'),
          sourcePath = planningData(entity, 'sourcePath'),
          map = planningData(entity, 'map') as AuthorityMap,
          allocation = captureManagerPlanningAllocation(manager, entity, registry),
          bound = planningBounds(_self._p_bound).find(row => row.entity === entity)
        if (
          typeof id !== 'string' ||
          typeof sourcePath !== 'string' ||
          !map ||
          typeof map !== 'object' ||
          types.isProxy(map)
        )
          fail('planning allocation identity DATA required')
        selected.push({
          actor: new WeakRef(entity),
          map: new WeakRef(map),
          id,
          sourcePath,
          allocation,
          binding: bound ? new WeakRef(bound) : null,
        })
        if (!bound) {
          rows.push(Object.freeze({ index, status: 'unavailable' }))
          continue
        }
        const rawActors = planningData(plan.after, 'actors') as readonly AuthorityResourceActorState[]
        let raw: AuthorityResourceActorState | undefined
        for (let i = 0; i < rawActors.length; i++) {
          const value = planningData(rawActors, String(i))
          if (planningData(value, 'id') === bound.id) {
            raw = value as AuthorityResourceActorState
            break
          }
        }
        if (!raw) fail('planning canonical resource row missing')
        const maximum = maxima.find(row => row.id === bound.id)!,
          hitPoints = originalCurrentResource(maximum.maxHealth, planningData(raw, 'healthDamage') as number),
          fatiguePoints = originalCurrentResource(maximum.maxFatigue, planningData(raw, 'fatigueDamage') as number)
        rows.push(
          Object.freeze({
            index,
            status: 'available',
            id: bound.id,
            profile: bound.profile,
            hitPoints,
            maxHitPoints: maximum.maxHealth,
            fatiguePoints,
            maxFatigue: maximum.maxFatigue,
            life: hitPoints < 1 ? 'dead' : fatiguePoints < 1 ? 'unconscious' : 'conscious',
            healthSequence: planningData(raw, 'healthSequence') as number,
            fatigueSequence: planningData(raw, 'fatigueSequence') as number,
          }),
        )
      }
      const key = planningWeakGet.call(_self._p_drafts, draft)
      if (!key || _self._p_pending.get(key) !== candidate) fail('planning resource candidate changed during admission')
      const seeds = _self._p_capturePlanningSeeds(manager, selected)
      for (const row of seeds.sourceRows) rows[row.index] = Object.freeze({ index: row.index, ...row.reading })
      const proof: AuthorityResourcePlanningLifeProof = Object.freeze({
          profile: 'authority-resource-planning-life-v1',
          version: 1,
        }),
        work: PlanningLife = {
          owner: new WeakRef(_self),
          draft: new WeakRef(draft),
          manager: new WeakRef(manager),
          registry: new WeakRef(registry),
          key,
          owned: candidate.owned,
          plan: new WeakRef(plan),
          before: plan.before,
          epoch: plan.epoch,
          revision: plan.revision,
          beforeRaw,
          afterRaw,
          seeds,
          character,
          progressionCandidates: new WeakRef(
            planningData(_self._p_progression, 'originalQuestCandidates') as WeakMap<object, unknown>,
          ),
          build,
          actors: Object.freeze(selected),
          maxima: Object.freeze(maxima),
          rows: Object.freeze(rows),
        }
      planningLives.set(proof, work)
      try {
        _self._p_assertPlanningLife(proof, draft, true)
        _self._p_reviewPlanningLife(proof, draft, true)
      } catch (error) {
        planningLives.delete(proof)
        _self._p_releasePlanningSeeds(work)
        throw error
      }
      return Object.freeze({ proof, rows: work.rows })
    })
  } finally {
    _self._p_planningBusy = false
  }
}

export function _m_readPlanningSourcePerception(_self: AuthorityResources, 
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
  actor: AuthorityEntity,
): OriginalSourceNpcPerceptionReading {
  _self._p_live()
  const phase = _self._p_assertPlanningLife(proof, draft),
    work = _self._p_planningLife(proof, draft)
  if (phase.phase !== 'unsealed' || !_self._p_sourceLifePolicy)
    fail('Source perception requires its actual unsealed Resource body')
  const index = work.actors.findIndex(row => planningReference(row.actor) === actor),
    selected = work.actors[index],
    reading = work.rows[index],
    manager = planningReference(work.manager)
  if (!selected || selected.binding || !reading || reading.status !== 'source-readonly' || !manager)
    fail('Source perception requires its exact readonly planning actor')
  const terms = captureOriginalSourceNpcPerception(
    _self._p_sourceLifePolicy,
    manager,
    actor as unknown as Entity,
    work.seeds.recipe,
  )
  if (!terms) fail('initial Source fatigue/Perception projection unavailable')
  _self._p_assertPlanningLife(proof, draft)
  return terms
}

export function _m__p_assertPlanningLife(_self: AuthorityResources, 
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
  internal = false,
  slice?: CollisionLifeSlice,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  _self._p_live()
  if (_self._p_planningBusy && !internal) fail('planning resource proof is nonreentrant')
  const work = _self._p_planningLife(proof, draft),
    manager = planningReference(work.manager),
    registry = planningReference(work.registry),
    plan = planningReference(work.plan)
  // An earlier observation remains valid *as an observation* across this
  // exact defining-owner HP/FT/Poison/Dying-veto tape. Do not recapture or
  // forgive arbitrary candidate drift. Full reviews below still require the
  // captured life prefix, so a later numeric query cannot reuse stale life.
  const sameAfter = (state: AuthorityResourceState): boolean => {
    const raw = planningRaw(state, work.maxima.length)
    if (slice ? collisionLifeRaw(state, work.maxima.length, slice.actorId) === slice.afterRaw : raw === work.afterRaw)
      return true
    const dying = plan?.pcDying
    const coordinator = dying?.coordinator.deref()
    if (
      !slice &&
      coordinator &&
      plan?.pcLethal?.coordinator.deref() === coordinator &&
      coordinator === _self._p_originalPcDamageCoordinator?.deref() &&
      dying!.beforeRaw === work.afterRaw &&
      dying!.afterRaw === raw
    ) {
      assertAuthoritySourcePcScriptDamageCoordinator(coordinator, _self, _self._p_player)
      return true
    }
    for (const [id, death] of plan?.npcDying ?? []) {
      const owner = death.coordinator.deref(),
        bound = _self._p_bound.get(id)
      if (
        bound &&
        owner &&
        plan?.npcLethal.get(id)?.coordinator.deref() === owner &&
        owner === _self._p_originalNpcFatigueCoordinators.get(id)?.deref() &&
        death.beforeRaw === work.afterRaw &&
        death.afterRaw === raw
      ) {
        assertAuthorityNativeNpcDamageCoordinator(owner, _self, bound.entity)
        return true
      }
    }
    return false
  }
  if (
    !manager ||
    !registry ||
    !plan ||
    planningWeakGet.call(_self._p_drafts, draft) !== work.key ||
    planningWeakGet.call(_self._p_owned, work.owned) !== plan ||
    (planningMapSize.call(_self._p_bound) as number) !== work.maxima.length ||
    plan.before !== work.before ||
    plan.epoch !== work.epoch ||
    plan.revision !== work.revision ||
    planningData(_self._p_progression, 'originalQuestCandidates') !== planningReference(work.progressionCandidates) ||
    planningCharacter(_self._p_progression, draft) !== work.character ||
    planningRaw(plan.before, planningMapSize.call(_self._p_bound) as number) !== work.beforeRaw ||
    !sameAfter(plan.after)
  )
    fail('planning Resource/progression candidate prefix changed')
  assertAuthorityRawPlanningData(work.seeds.recipe)
  for (const allocation of work.seeds.allocations) {
    const actor = planningReference(allocation.actor)
    if (!actor) fail('planning Bound actor expired')
    assertManagerPlanningAllocation(manager, allocation.stamp, actor, registry)
  }
  for (const document of work.seeds.documents) {
    const actor = planningReference(document.actor)
    if (!actor) fail('planning Source document actor expired')
    assertManagerPlanningSourceDocument(manager, document.stamp, actor)
  }
  for (const row of work.actors) {
    const actor = planningActorCurrent(row, manager, registry),
      bound = row.binding ? planningReference(row.binding) : undefined
    if (
      row.binding
        ? !bound || planningGet.call(_self._p_bound, bound.id) !== bound || bound.entity !== actor
        : planningBounds(_self._p_bound).some(value => value.entity === actor)
    )
      fail('planning resource actor admission changed')
  }
  for (const row of work.maxima) {
    const bound = planningReference(row.bound)
    if (!bound || planningGet.call(_self._p_bound, row.id) !== bound) fail('planning resource maximum owner expired')
  }
  let phase: AuthorityResourcePlanningLifePhase = 'unsealed'
  if (!plan.sealed) {
    const pending = planningGet.call(_self._p_pending, work.key),
      box = planningWeakGet.call(_self._p_planningDraftPhases, work.owned)
    if (
      !box ||
      planningWeakGet.call(_self._p_drafts, draft) !== work.key ||
      _self._p_state !== work.before ||
      _self._p_epoch !== work.epoch ||
      _self._p_revision !== work.revision ||
      box.state !== work.before ||
      box.epoch !== work.epoch ||
      box.revision !== work.revision ||
      (box.phase === 'unsealed'
        ? pending?.owned !== work.owned || !!pending.prepared
        : !['undone', 'discarded'].includes(box.phase) || pending !== undefined)
    )
      fail('planning unsealed resource candidate expired')
    phase = box.phase
  } else {
    const prepared = planningWeakGet.call(_self._p_planningPrepared, work.owned),
      box = prepared?.phase
    if (
      !prepared ||
      !box ||
      box.blocked ||
      prepared.before !== work.before ||
      !sameAfter(prepared.after) ||
      _self._p_state !== box.state ||
      _self._p_epoch !== box.epoch ||
      _self._p_revision !== box.revision ||
      (box.phase === 'prepared' || box.phase === 'undone' || box.phase === 'discarded'
        ? box.state !== prepared.before
        : box.state !== prepared.after)
    )
      fail('planning prepared resource phase was superseded')
    phase = box.phase
  }
  const currentRows = planningData(_self._p_state, 'actors') as readonly AuthorityResourceActorState[],
    priorRows = planningData(work.before, 'actors') as readonly AuthorityResourceActorState[]
  for (let index = 0; index < work.maxima.length; index++) {
    const maximum = work.maxima[index]!,
      bound = planningReference(maximum.bound)!,
      current = planningData(currentRows, String(index)),
      prior = planningData(priorRows, String(index)),
      life = (row: unknown) =>
        originalCurrentResource(maximum.maxHealth, planningData(row, 'healthDamage') as number) < 1
          ? 'dead'
          : originalCurrentResource(maximum.maxFatigue, planningData(row, 'fatigueDamage') as number) < 1
            ? 'unconscious'
            : 'conscious',
      projected = planningData(bound.entity, 'combatLife')
    if (
      planningData(current, 'id') !== maximum.id ||
      planningData(prior, 'id') !== maximum.id ||
      (projected !== life(current) && (phase !== 'applying' || projected !== life(prior)))
    )
      fail('planning canonical life projection changed')
  }
  return Object.freeze({ phase })
}

export function _m__p_reviewPlanningLife(_self: AuthorityResources, 
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
  internal = false,
  slice?: CollisionLifeSlice,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  const status = _self._p_assertPlanningLife(proof, draft, internal, slice),
    work = _self._p_planningLife(proof, draft)
  const plan = planningReference(work.plan)
  if (!plan) fail('planning resource candidate expired')
  // After sealing, the revoked draft can only validate its retained input
  // receipts, including full provider reviews at commit/undo. While the
  // numeric body is still preparing, stale life cannot feed another query.
  if (!slice && (!plan || (!plan.sealed && planningRaw(plan.after, work.maxima.length) !== work.afterRaw)))
    fail('stale planning life cannot authorize a new query after Dying')
  if (status.phase === 'applying') fail('full resource review requires a settled projection phase')
  _self.validateCurrent()
  const character = _self._p_character(draft)
  if (_self._p_build() !== work.build) fail('planning resource build changed')
  for (const row of work.maxima) {
    const bound = _self._p_binding(row.id),
      maximum = _self._p_maximum(_self._p_row(plan.after, row.id), character)
    if (
      bound !== planningReference(row.bound) ||
      maximum.maxHealth !== row.maxHealth ||
      maximum.maxFatigue !== row.maxFatigue
    )
      fail('planning canonical resource maximum changed')
  }
  return _self._p_assertPlanningLife(proof, draft, internal, slice)
}

export function _m_reviewPlanningLife(_self: AuthorityResources, 
  proof: AuthorityResourcePlanningLifeProof,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  if (_self._p_planningBusy) fail('planning resource review is nonreentrant')
  _self._p_planningBusy = true
  try {
    return _self._p_reviewPlanningLife(proof, draft, true)
  } finally {
    _self._p_planningBusy = false
  }
}

export function _m_discardPlanningLife(_self: AuthorityResources, proof: AuthorityResourcePlanningLifeProof): void {
  const work = proof && typeof proof === 'object' ? planningWeakGet.call(planningLives, proof) : undefined
  if (!work) {
    const retired = planningWeakGet.call(retiredPlanningLives, proof) as WeakRef<AuthorityResources> | undefined
    if (retired && planningReference(retired) === _self) return
    fail('unminted or foreign planning resource proof')
  }
  if (planningReference(work.owner) !== _self || _self._p_planningBusy) fail('foreign or busy planning resource proof')
  _self._p_releasePlanningSeeds(work)
  planningLives.delete(proof)
  retiredPlanningLives.set(proof, new WeakRef(_self))
}

export function _m_captureCollisionLife(_self: AuthorityResources, draft: ScriptTransactionDraft, actor: AuthorityEntity): AuthorityResourceCollisionLifeCapture {
  _self._p_live()
  sync(_self._p_assertDraft(draft))
  return draft.guard(() => {
    const captured = capturePlanningLife.call(_self, draft, [actor])
    try {
      const reading = captured.rows[0],
        work = _self._p_planningLife(captured.proof, draft),
        plan = planningReference(work.plan)
      if (!reading || reading.status === 'unavailable' || !plan)
        fail('reached collision creature has no canonical or admitted Source life')
      const actorId = reading.status === 'available' ? reading.id : null,
        slice = Object.freeze({ actorId, afterRaw: collisionLifeRaw(plan.after, work.maxima.length, actorId) }),
        proof: AuthorityResourceCollisionLifeProof = Object.freeze({
          profile: 'authority-resource-collision-life-v1',
          version: 1,
        })
      collisionLives.set(proof, { owner: new WeakRef(_self), draft: new WeakRef(draft), captured, slice })
      return Object.freeze({ proof, dead: reading.life === 'dead' })
    } catch (error) {
      discardPlanningLife.call(_self, captured.proof)
      throw error
    }
  })
}

export function _m_reviewCollisionLife(_self: AuthorityResources, 
  proof: AuthorityResourceCollisionLifeProof,
  draft: ScriptTransactionDraft,
): Readonly<{ phase: AuthorityResourcePlanningLifePhase }> {
  const work = _self._p_collisionLife(proof, draft)
  if (_self._p_planningBusy) fail('collision life review is nonreentrant')
  _self._p_planningBusy = true
  try {
    return _self._p_reviewPlanningLife(work.captured.proof, draft, true, work.slice)
  } finally {
    _self._p_planningBusy = false
  }
}

export function _m_discardCollisionLife(_self: AuthorityResources, proof: AuthorityResourceCollisionLifeProof): void {
  if (_self._p_planningBusy) fail('collision life discard is nonreentrant')
  const work =
    proof && typeof proof === 'object'
      ? (planningWeakGet.call(collisionLives, proof) as CollisionLifeWork | undefined)
      : undefined
  if (!work) {
    const retired = planningWeakGet.call(retiredCollisionLives, proof) as WeakRef<AuthorityResources> | undefined
    if (retired && planningReference(retired) === _self) return
    fail('unminted or foreign collision life proof')
  }
  if (planningReference(work.owner) !== _self) fail('foreign collision life owner')
  discardPlanningLife.call(_self, work.captured.proof)
  collisionLives.delete(proof)
  retiredCollisionLives.set(proof, new WeakRef(_self))
}

export function _m_readSourceNpcStrength(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  const read = () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      bound.profile === 'original-pc64' ||
      typeof source.sourceNpcStrength !== 'function'
    )
      fail('effective Strength requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcStrength
    bound.validate()
    const value = sourceApply(getter, source, []) as number
    bound.validate()
    if (draft !== undefined) sync(_self._p_assertDraft(draft))
    _self._p_live()
    if (
      sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
      bound.entity !== entity ||
      bound.source !== source ||
      source.sourceNpcStrength !== getter ||
      !sint(value) ||
      value < 1 ||
      value > 26
    )
      fail('effective Source NPC Strength binding changed')
    return value
  }
  return draft === undefined ? read() : _self._p_operation(draft, read)
}

export function _m_readSourceNpcCarryCapacity(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  const read = () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      bound.profile === 'original-pc64' ||
      typeof source.sourceNpcCarryCapacity !== 'function'
    )
      fail('carrying capacity requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcCarryCapacity
    bound.validate()
    const value = sourceApply(getter, source, []) as number
    bound.validate()
    if (draft !== undefined) sync(_self._p_assertDraft(draft))
    _self._p_live()
    if (
      sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
      bound.entity !== entity ||
      bound.source !== source ||
      source.sourceNpcCarryCapacity !== getter ||
      !sint(value) ||
      value < 300 ||
      value > 10000
    )
      fail('effective Source NPC carrying binding changed')
    return value
  }
  return draft === undefined ? read() : _self._p_operation(draft, read)
}

export function _m_readSourceNpcDamageBonus(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source melee actor required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source melee path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      getter = source?.sourceNpcDamageBonus
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      (bound.profile !== 'original-npc80-69' &&
        bound.profile !== 'original-npc77-64' &&
        bound.profile !== 'original-npc82-68') ||
      typeof getter !== 'function'
    )
      fail('reviewed Source melee damage recipe required')
    bound.validate()
    const value = sourceApply(getter, source, []) as number
    bound.validate()
    sync(_self._p_assertDraft(draft))
    _self._p_live()
    if (
      sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
      bound.source !== source ||
      source.sourceNpcDamageBonus !== getter ||
      !sint(value) ||
      value < -50 ||
      value > 50
    )
      fail('Source melee bonus binding changed')
    return value
  })
}

export function _m_readSourceNpcPerception(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcPerception !== 'function'
    )
      fail('Perception requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcPerception,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcPerception !== getter
        )
          fail('Source Perception binding changed')
      },
      header = createAuthorityRawPlanningData()
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          bound.validate()
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 1 || value > 20) fail('Source Perception result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceNpcConstitution(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcConstitution !== 'function'
    )
      fail('Constitution requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcConstitution,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcConstitution !== getter
        )
          fail('Source Constitution binding changed')
      },
      header = createAuthorityRawPlanningData()
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      // The defining Source getter first checks its passive CN recipe,
      // then performs this same Source validate before any numeric read.
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          bound.validate()
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 1 || value > 22) fail('Source Constitution result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceNpcLevel(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcLevel !== 'function'
    )
      fail('Level requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcLevel,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcLevel !== getter
        )
          fail('Source Level binding changed')
      },
      header = createAuthorityRawPlanningData()
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      // The defining Source getter first checks its passive level recipe,
      // then performs this same Source validate before any numeric read.
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          bound.validate()
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 0 || value > 51) fail('Source Level result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceNpcHealRate(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
      fail('actual Source NPC HealRate allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source NPC HealRate path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcHealRate !== 'function'
    )
      fail('HealRate requires its admitted initial Source NPC')
    const getter = source.sourceNpcHealRate,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcHealRate !== getter
        )
          fail('Source NPC HealRate binding changed')
      },
      header = createAuthorityRawPlanningData()
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          bound.validate()
          sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < 1 || value > 6) fail('Source NPC HealRate result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceNpcResistanceSource(_self: AuthorityResources, 
  entity: AuthorityEntity,
  type: OriginalResistanceType,
  draft?: ScriptTransactionDraft,
): OriginalSourceNpcResistanceSource {
  const read = () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
      fail('actual NPC resistance allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual NPC resistance path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcResistanceSource !== 'function'
    )
      fail('resistance requires its exact admitted initial Source NPC')
    const getter = source.sourceNpcResistanceSource,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcResistanceSource !== getter
        )
          fail('NPC resistance Source binding changed')
      },
      header = createAuthorityRawPlanningData()
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        type,
        () => {
          bound.validate()
          if (draft !== undefined) sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as OriginalSourceNpcResistanceSource
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        !value ||
        value.profile !== 'original-source-npc-resistance-source-v1' ||
        value.resistanceType !== type ||
        !sint(value.base)
      )
        fail('NPC resistance Source result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  }
  return draft === undefined ? read() : _self._p_operation(draft, read)
}

export function _m_readSourceNpcMotionTerms(_self: AuthorityResources, entity: AuthorityEntity, draft?: ScriptTransactionDraft): OriginalSourceNpcMotionTerms {
  const read = () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity))
      fail('actual Source17208/17092 NPC allocation required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('actual Source17208/17092 NPC path DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      (bound.profile !== 'original-npc80-69' && bound.profile !== 'original-npc77-64') ||
      !source ||
      typeof source.sourceNpcMotionTerms !== 'function'
    )
      fail('motion stat terms require the exact admitted initial Source17208/17092 NPC')
    const humanMage = bound.profile === 'original-npc77-64',
      expectedProfile = humanMage
        ? 'original-source17092-motion-stat-terms-v1'
        : 'original-source17208-motion-stat-terms-v1'
    const getter = source.sourceNpcMotionTerms,
      close = () => {
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.entity !== entity ||
          bound.source !== source ||
          source.sourceNpcMotionTerms !== getter
        )
          fail('Source17208/17092 motion stat binding changed')
      }
    const header = createAuthorityRawPlanningData()
    try {
      // Pin canonical entity/component DATA before the first Source
      // supplier, independently of the Source helper's selected stat proof.
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [
        () => {
          bound.validate()
          if (draft !== undefined) sync(_self._p_assertDraft(draft))
          close()
        },
      ]) as OriginalSourceNpcMotionTerms
      // No Source provider after its independent DATA/allocation close.
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        value.profile !== expectedProfile ||
        !sint(value.dexterity) ||
        value.dexterity < 1 ||
        value.dexterity > (humanMage ? 20 : 22) ||
        value.minimumSpeed !== 1 ||
        value.maximumSpeed !== 100
      )
        fail('Source17208/17092 motion stat result differs')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  }
  return draft === undefined ? read() : _self._p_operation(draft, read)
}

export function _m_readSourceAptitudeTerms(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalSourceAptitudeTerms {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity)) fail('actual Source aptitude actor required')
    const pc = entity === _self._p_player,
      path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('Source aptitude identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      typeof source.sourceAptitudeTerms !== 'function' ||
      (pc && bound.profile !== 'original-pc64')
    )
      fail('actual Source aptitude Resource binding required')
    const getter = source.sourceAptitudeTerms,
      header = createAuthorityRawPlanningData()
    let creation = false,
      technologyLedger: number | null = null,
      technologyOverride: number | null = null
    const progression = () => {
        if (!pc) return
        if (!sourceProgressionRoles(_self._p_progression, entity)) fail('actual Source aptitude progression required')
        sourceProgressionValidate.call(_self._p_progression)
        const state = sourceProgressionState.call(_self._p_progression, draft)
        const nextCreation = !!state?.creation,
          nextTechnology = state?.skills?.technologyPoints ?? 0
        const runtime = expertiseOwners.get(_self),
          owned = runtime ? runtime.technology.call(runtime.owner, entity, draft) : null
        if (nextCreation || (nextTechnology !== 0 && owned !== nextTechnology))
          fail('created/technology-ledger Source aptitude requires its native stat writer')
        if (technologyLedger !== null && technologyLedger !== nextTechnology)
          fail('Source technology points changed during aptitude read')
        technologyOverride = owned
        creation = nextCreation
        technologyLedger = nextTechnology
      },
      close = () => {
        bound.validate()
        if (pc) {
          progression()
          if (creation) fail('Source aptitude progression changed')
        }
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.sourceAptitudeTerms !== getter
        )
          fail('Source aptitude Resource generation changed')
      }
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      progression()
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [close]) as OriginalSourceAptitudeTerms
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        value.profile !== 'original-source-aptitude-terms-v1' ||
        value.background !== 0 ||
        !sint(value.magicPoints) ||
        !sint(value.technologyPoints)
      )
        fail('Source aptitude terms changed')
      return technologyOverride === null ? value : Object.freeze({ ...value, technologyPoints: technologyOverride })
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceCombatSkillTerms(_self: AuthorityResources, 
  entity: AuthorityEntity,
  skill: OriginalSourceCombatSkillId,
  draft: ScriptTransactionDraft,
): OriginalSourceCombatSkillTerms {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (
      !entity ||
      typeof entity !== 'object' ||
      sourceIsProxy(entity) ||
      entity === _self._p_player ||
      ![0, 1, 2, 3, 4].includes(skill)
    )
      fail('actual NPC combat skill actor required')
    const path = sourceDescriptor(entity, 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('Source combat skill identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (!bound || bound.entity !== entity || !source || typeof source.sourceCombatSkillTerms !== 'function')
      fail('actual Source combat skill Resource binding required')
    const getter = source.sourceCombatSkillTerms,
      header = createAuthorityRawPlanningData(),
      close = () => {
        bound.validate()
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.sourceCombatSkillTerms !== getter
        )
          fail('Source combat skill Resource generation changed')
      }
    try {
      for (let index = 0; index < sourceMotionHeaderKeys.length; index++)
        rawOwn(header, entity, sourceMotionHeaderKeys[index]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [skill, close]) as OriginalSourceCombatSkillTerms
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        value.profile !== 'original-source-npc-combat-skill-v1' ||
        value.skill !== skill ||
        !sint(value.packed) ||
        !sint(value.rawDexterity) ||
        !sint(value.rawIntelligence)
      )
        fail('Source combat skill terms changed')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceSpecialFold(_self: AuthorityResources, 
  entity: AuthorityEntity,
  special: 3 | 4 | 5 | 6 | 9,
  input: number,
  draft: ScriptTransactionDraft,
): OriginalSourceSpecialFoldReading {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (
      !entity ||
      typeof entity !== 'object' ||
      sourceIsProxy(entity) ||
      (special !== 3 && special !== 4 && special !== 5 && special !== 6 && special !== 9) ||
      !sint(input)
    )
      fail('actual Source critical-effect operands required')
    const pc = entity === _self._p_player,
      path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('Source critical-effect identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch,
      policy = _self._p_sourceSpecialPolicy
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      typeof source.sourceSpecialFold !== 'function' ||
      (pc && bound.profile !== 'original-pc64')
    )
      fail('actual Source critical-effect Resource binding required')
    const getter = source.sourceSpecialFold,
      header = createAuthorityRawPlanningData(),
      progression = () => {
        if (pc) {
          if (!sourceProgressionRoles(_self._p_progression, entity))
            fail('actual PC critical-effect progression required')
          sourceProgressionValidate.call(_self._p_progression)
          if (sourceProgressionState.call(_self._p_progression, draft)?.creation)
            fail('created PC critical effects require original background/effect writer')
        }
      },
      close = () => {
        bound.validate()
        progression()
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.sourceSpecialFold !== getter ||
          _self._p_sourceSpecialPolicy !== policy
        )
          fail('Source critical-effect Resource generation changed')
      }
    try {
      for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      progression()
      assertAuthorityRawPlanningData(header)
      const reading = sourceApply(getter, source, [
        special,
        input,
        policy.ignoreInnate,
        close,
      ]) as OriginalSourceSpecialFoldReading
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        reading.profile !== 'original-source-special-fold-v1' ||
        reading.special !== special ||
        reading.input !== input ||
        reading.ignoreInnate !== policy.ignoreInnate ||
        !sint(reading.value)
      )
        fail('Source critical-effect result differs')
      return reading
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourceEffectCount(_self: AuthorityResources, entity: AuthorityEntity, effect: number, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity) || !sint(effect))
      fail('actual Source effect-count operands required')
    const pc = entity === _self._p_player,
      path = sourceDescriptor(entity, pc ? 'id' : 'sourcePath')
    if (!path || !sourceOwn(path, 'value') || typeof path.value !== 'string')
      fail('Source effect-count identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [path.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      !source ||
      typeof source.sourceEffectCount !== 'function' ||
      (pc && bound.profile !== 'original-pc64')
    )
      fail('actual Source effect-count Resource binding required')
    const getter = source.sourceEffectCount,
      header = createAuthorityRawPlanningData(),
      progression = () => {
        if (pc) {
          if (!sourceProgressionRoles(_self._p_progression, entity)) fail('actual PC effect-count progression required')
          sourceProgressionValidate.call(_self._p_progression)
          if (sourceProgressionState.call(_self._p_progression, draft)?.creation)
            fail('created PC effect list requires its original effect writer')
        }
      },
      close = () => {
        bound.validate()
        progression()
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.sourceEffectCount !== getter
        )
          fail('Source effect-count Resource generation changed')
      }
    try {
      for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      progression()
      assertAuthorityRawPlanningData(header)
      const count = sourceApply(getter, source, [effect, close]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(count) || count < 0) fail('Source effect count must be nonnegative signed32')
      const current = _self.readOriginalEffects(entity, draft).filter(row => row.id === effect).length
      close()
      assertAuthorityRawPlanningData(header)
      if (!sint(current) || current < 0) fail('current native effect count must be signed32')
      return current
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_bindExpertiseEffects(_self: AuthorityResources, owner: AuthorityOriginalExpertiseEffects): void {
  _self._p_live()
  if (expertiseOwners.has(_self)) fail('runtime expertise owner already bound')
  const actual: typeof import('../AuthorityOriginalExpertiseEffects') = require('../AuthorityOriginalExpertiseEffects')
  actual.default.assertResources(owner, _self, _self._p_player)
  const content = actual.default.resourceContent(owner, _self, _self._p_player)
  if (_self._p_expertiseContent && _self._p_expertiseContent !== content)
    fail('runtime effect rules cannot change within a resource session')
  _self._p_expertiseContent = content
  expertiseOwners.set(_self, {
    owner,
    technology: actual.default.prototype.technologyPoints,
    services: actual.default.resourceMutationServices,
  })
}

export function _m_readSourceNpcArmorClass(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalNpcArmorSource {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (!entity || typeof entity !== 'object' || sourceIsProxy(entity) || entity === _self._p_player)
      fail('actual Source NPC armor wearer required')
    const identity = sourceDescriptor(entity, 'sourcePath')
    if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
      fail('NPC armor identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [identity.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile === 'original-pc64' ||
      !source ||
      typeof source.sourceNpcArmorSource !== 'function'
    )
      fail('actual NPC armor Resource binding required')
    const getter = source.sourceNpcArmorSource,
      header = createAuthorityRawPlanningData(),
      close = () => {
        bound.validate()
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.sourceNpcArmorSource !== getter
        )
          fail('NPC armor Resource incarnation changed')
      }
    try {
      for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      assertAuthorityRawPlanningData(header)
      const value = sourceApply(getter, source, [close]) as OriginalNpcArmorSource
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        value.profile !== 'original-source-npc-armor-class-v1' ||
        !sint(value.base) ||
        !sint(value.rawDexterity) ||
        !sint(value.race) ||
        value.race < 0 ||
        value.race > 10
      )
        fail('NPC armor Source terms changed')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourcePcArmorClass(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): OriginalPcArmorSource {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (entity !== _self._p_player) fail('actual controlled Source PC armor wearer required')
    const identity = sourceDescriptor(entity, 'id')
    if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
      fail('PC armor identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [identity.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile !== 'original-pc64' ||
      !source ||
      typeof source.pcArmorSource !== 'function'
    )
      fail('actual PC armor Resource binding required')
    const getter = source.pcArmorSource,
      header = createAuthorityRawPlanningData()
    const progression = () => {
      if (!sourceProgressionRoles(_self._p_progression, entity)) fail('actual PC armor progression owner required')
      sourceProgressionValidate.call(_self._p_progression)
      const state = sourceProgressionState.call(_self._p_progression, draft)
      if (state?.creation) fail('created PC armor requires its native Source stat writer')
      return state?.attributes.dexterity ?? null
    }
    try {
      for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      const dexterity = progression()
      assertAuthorityRawPlanningData(header)
      const close = () => {
        bound.validate()
        if (progression() !== dexterity) fail('PC armor progression changed during read')
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.pcArmorSource !== getter
        )
          fail('PC armor Resource incarnation changed')
      }
      const value = sourceApply(getter, source, [dexterity, false, close]) as OriginalPcArmorSource
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (
        value.profile !== 'original-source-pc64-armor-class-v1' ||
        !sint(value.base) ||
        !sint(value.dexterity) ||
        value.dexterity < 1 ||
        value.dexterity > 20
      )
        fail('PC armor Source terms changed')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_readSourcePcDamageBonus(_self: AuthorityResources, entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
  return _self._p_operation(draft, () => {
    _self._p_live()
    if (entity !== _self._p_player) fail('actual controlled Source PC damage bonus wearer required')
    const identity = sourceDescriptor(entity, 'id')
    if (!identity || !sourceOwn(identity, 'value') || typeof identity.value !== 'string')
      fail('PC damage bonus identity DATA required')
    const bound = sourceApply(sourceMapGet, _self._p_bound, [identity.value]) as Bound | undefined,
      source = bound?.source,
      epoch = _self._p_epoch
    if (
      !bound ||
      bound.entity !== entity ||
      bound.profile !== 'original-pc64' ||
      !source ||
      typeof source.pcDamageBonus !== 'function'
    )
      fail('actual PC damage bonus Resource binding required')
    const getter = source.pcDamageBonus,
      header = createAuthorityRawPlanningData()
    const progression = () => {
      if (!sourceProgressionRoles(_self._p_progression, entity))
        fail('actual PC damage bonus progression owner required')
      sourceProgressionValidate.call(_self._p_progression)
      const state = sourceProgressionState.call(_self._p_progression, draft)
      if (state?.creation) fail('created PC damage bonus requires its native Source stat writer')
      return state?.attributes.strength ?? null
    }
    try {
      for (let i = 0; i < sourceMotionHeaderKeys.length; i++) rawOwn(header, entity, sourceMotionHeaderKeys[i]!)
      const critter = rawOwn(header, entity, 'critter')
      rawField(header, critter, 'stats')
      bound.validate()
      const strength = progression()
      assertAuthorityRawPlanningData(header)
      const close = () => {
        bound.validate()
        if (progression() !== strength) fail('PC damage bonus progression changed during read')
        sync(_self._p_assertDraft(draft))
        _self._p_live()
        if (
          _self._p_epoch !== epoch ||
          sourceApply(sourceMapGet, _self._p_bound, [bound.id]) !== bound ||
          bound.source !== source ||
          source.pcDamageBonus !== getter
        )
          fail('PC damage bonus Resource incarnation changed')
      }
      const value = sourceApply(getter, source, [strength, false, close]) as number
      close()
      assertAuthorityRawPlanningData(header)
      close()
      if (!sint(value) || value < -50 || value > 50) fail('PC damage bonus Source result changed')
      return value
    } finally {
      disposeAuthorityRawPlanningData(header)
    }
  })
}

export function _m_clear(_self: AuthorityResources): void {
  if (_self._p_disposed) return
  for (const bound of _self._p_bound.values()) {
    try {
      bound.validate()
    } catch {
      continue
    }
    if (bound.previousLife) Object.defineProperty(bound.entity, 'combatLife', bound.previousLife)
    else delete bound.entity.combatLife
  }
  if (_self._p_sourceLifePolicy) {
    disposeOriginalSourceNpcLifePolicy(_self._p_sourceLifePolicy)
    _self._p_sourceLifePolicy = undefined
  }
  expertiseOwners.delete(_self)
  _self._p_disposed = true
  _self._p_pending.clear()
  _self._p_bound.clear()
  _self._p_originalPcDamageCoordinator = undefined
  _self._p_pcDying = null
  _self._p_npcDying = new Map()
  _self._p_originalNpcFatigueCoordinators.clear()
  reviewers.delete(_self)
  sourceActorWordReaders.delete(_self)
  pc64ResistanceReaders.delete(_self)
  originalPcDamageAccess.delete(_self)
}
