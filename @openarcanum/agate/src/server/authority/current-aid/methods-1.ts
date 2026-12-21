// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalPcAttackArt } from '../OriginalPcMotionContent'
import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from '../AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from '../AuthorityOriginalActorAnimation'
import type { OriginalActorAnimationNativeWordProof } from '../AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
const aidOwnedRegistry = readOwnedRegistryGenerationMetadata,
  aidOwnedProperty = readOwnedRegistryProperty,
  aidOwnedGet = registryMapGet
import Manager from '../../../shared/entity/Manager'
import Entity from '../../../shared/entity/Entity'
import Prototype from '../../../shared/entity/Prototype'
import Flags from '../../../shared/Flags'
import GameMap from '../../../shared/map/GameMap'
import ScriptEngine, { type ScriptNativePlanningState } from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type { AuthorityOriginalAttackCallback } from '../AuthorityOriginalAttackPayload'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from '../AuthorityScripts'
import AuthorityObjectLights from '../AuthorityObjectLights'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import AuthorityOriginalNpcMotion, { assertAuthorityOriginalNpcMotionBindings } from '../AuthorityOriginalNpcMotion'
import type { PreparedAuthoritySpatialMoves } from '../AuthoritySpatialOperations'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from '../AuthorityPartyPlacementPhysical'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from '../AuthorityResources'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from '../OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import {
  assertOriginalPcMotionContentBindings,
  readOriginalPcMotionClip,
  readOriginalPcCombatStandArt,
  readOriginalPcUnarmedStandArt,
  readOriginalPcStunArt,
  readOriginalPcDeathArt,
  readOriginalPcGetUpArt,
  readOriginalPcKnockdownArt,
  readOriginalPcVaultArt,
  type OriginalPcMotionContent,
} from '../OriginalPcMotionContent'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from '../AuthorityOriginalSourceRestore'

import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  pinAuthorityRawPlanningAccessor as planningRawAccessor,
  type AuthorityRawPlanningData as PlanningRaw,
} from '../AuthorityRawPlanningData'
import AuthorityOriginalCurrentAid from '../AuthorityOriginalCurrentAid'
import {
  NpcMotionMap,
  actorNativeWords,
  addNpcMotionBinding,
  allocation,
  assertAuthorityOriginalActorAnimationBindings,
  assertDraft,
  attackBinding,
  attackNative,
  attackPlanningCap,
  check,
  epoch,
  invalidatePosition,
  invalidateWord,
  mapManager,
  npcInitialWord,
  npcMotionEach,
  npcMotionGet,
  npcMotionHas,
  npcMotionSet,
  npcWordPeek,
  npcWordRead,
  object,
  planningAdd,
  planningAssertEngine,
  planningCap,
  planningCaptureEngine,
  planningDescriptor,
  planningGet,
  planningLive,
  planningMetadataEngine,
  planningPrototype,
  planningReleaseEngine,
  planningSame,
  planningSet,
  planningStates,
  planningTarget,
  planningTuple,
  planningWeak,
  readAuthorityOriginalActorAnimationWord,
  releasePlanningState,
  same,
  synchronizedPositionLights,
  type AidField,
  type AidNode,
  type AttackNativeBinding,
  type AttackPlanningSupplement,
  type AuthorityOriginalCurrentAidAttackPlanningState,
  type AuthorityOriginalCurrentAidPcPlanningState,
  type AuthorityOriginalCurrentAidPlanningBindings,
  type AuthorityOriginalCurrentAidPlanningState,
  type IndependentPcPlanningSupplement,
  type NativePcPlanningSupplement,
  type NpcMotionBinding,
  type PcActionMotionBinding,
  type PcAidDraft,
  type PcCombatBinding,
  type PcCombatCommandBinding,
  type PcCombatExitBinding,
  type PcDeathBinding,
  type PcFidgetBinding,
  type PcKnockdownBinding,
  type PcMapBinding,
  type PcPlanningSupplement,
  type PcStrikeBinding,
  type PcStunBinding,
  type PlanningCapture,
  type PlanningState,
} from './support'
import {
  currentAidRead,
} from '../AuthorityOriginalCurrentAid'

export function _m_captureAttackPlanningState(_self: AuthorityOriginalCurrentAid, 
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidAttackPlanningState {
  const o = _self._p_scope(),
    roster = _self._p_attackNatives,
    routes = attackNative(),
    b = routes.readAuthorityOriginalAttackNativeBindings(native)
  check(
    _self._p_actorAnimations.size <= 1 && roster.size === 1,
    'exactly one selected Native and at most its declared defender word provider required',
  )
  const binding = npcMotionGet.call(roster, b.actor) as AttackNativeBinding | undefined
  check(
    binding && binding.owner === native && binding.world === b.world && binding.references === b.references,
    'actual enrolled Native artwork role required',
  )
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
    check(b[key] === o[key], 'Native artwork supplier tuple differs: ' + key)
  attackBinding(binding.world, native, _self, b.actor, b.references)
  check(
    routes.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual active Native capture required for artwork planning',
  )
  const state = routes.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft),
    selected = Object.freeze({
      actor: new WeakRef(b.actor),
      offset: state.screenOffset,
      currentAid: state.currentAid,
      spellFlags: state.spellFlags,
    }),
    rotations: AttackPlanningSupplement['rotations'][number][] = []
  try {
    npcMotionEach.call(_self._p_actorAnimations, (owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity) => {
      const words = actorNativeWords().captureAuthorityOriginalActorAnimationNativeWords(
        owner,
        binding.world,
        native,
        _self,
        draft,
      )
      // Retain the proof before inspecting its projection, so every error path
      // releases it. The defining owner has authenticated the exact World role.
      const word = words.rows[0]!
      rotations.push(
        Object.freeze({
          owner: new WeakRef(owner),
          proof: words.proof,
          actor: word.actor,
          currentAid: word.currentAid,
        }),
      )
      check(
        words.rows.length === 1 && planningLive(word.actor) === actor && actor !== b.actor,
        'Native defender artwork roster differs',
      )
    })
    const attack: AttackPlanningSupplement = {
      owner: new WeakRef(native),
      capture: new WeakRef(capture),
      binding: new WeakRef(binding),
      state: new WeakRef(state),
      selected,
      rotations: Object.freeze(rotations),
    }
    check(
      _self._p_options === o && _self._p_attackNatives === roster && npcMotionGet.call(roster, b.actor) === binding,
      'Native artwork roster changed during capture',
    )
    return _self._p_capturePlanningState(o, draft, attack) as AuthorityOriginalCurrentAidAttackPlanningState
  } catch (error) {
    for (const row of rotations) {
      const owner = planningLive(row.owner)
      if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
    }
    throw error
  }
}

export function _m_capturePcPlanningState(_self: AuthorityOriginalCurrentAid, 
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidPcPlanningState {
  const o = _self._p_scope(),
    w = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalSourcePcPlanningOwners(world, parent)
  if (w.peerNative === null) {
    check(
      w.currentAid === _self &&
        parent === o.player &&
        w.currentAidContent === o.content &&
        _self._p_attackNatives.size === 0 &&
        _self._p_npcMotions.size === 0,
      'actual independent PC artwork tuple required',
    )
    for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
      check(w[key] === o[key], 'PC artwork supplier tuple differs: ' + key)
    const rotations: AttackPlanningSupplement['rotations'][number][] = [],
      owners = new Set<AuthorityOriginalActorAnimation>()
    try {
      npcMotionEach.call(_self._p_actorAnimations, (owner: AuthorityOriginalActorAnimation) => owners.add(owner))
      for (const owner of owners) {
        const words = actorNativeWords().captureAuthorityOriginalActorAnimationPcWords(owner, world, _self, draft)
        for (const word of words.rows)
          rotations.push(
            Object.freeze({
              owner: new WeakRef(owner),
              proof: words.proof,
              actor: word.actor,
              currentAid: word.currentAid,
            }),
          )
      }
      check(
        rotations.length === _self._p_actorAnimations.size &&
          rotations.every(
            row => npcMotionGet.call(_self._p_actorAnimations, planningLive(row.actor)!) === planningLive(row.owner),
          ),
        'independent PC observed word roster differs',
      )
      const pc: IndependentPcPlanningSupplement = {
        kind: 'independent',
        world: new WeakRef(world),
        player: new WeakRef(parent),
        selected: null,
        rotations: Object.freeze(rotations),
      }
      return _self._p_capturePlanningState(o, draft, null, pc) as AuthorityOriginalCurrentAidPcPlanningState
    } catch (error) {
      for (const row of rotations) {
        const owner = planningLive(row.owner)
        if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
      }
      throw error
    }
  }
  const native = w.peerNative,
    routes = attackNative(),
    b = routes.readAuthorityOriginalAttackNativeBindings(native),
    roster = _self._p_attackNatives,
    binding = npcMotionGet.call(roster, b.actor) as AttackNativeBinding | undefined
  check(
    w.currentAid === _self &&
      parent === o.player &&
      w.currentAidContent === o.content &&
      binding &&
      binding.owner === native &&
      binding.world === world &&
      binding.references === b.references &&
      roster.size === 1 &&
      _self._p_actorAnimations.size <= 1,
    'actual PC artwork and sole observed Native peer required',
  )
  for (const key of ['manager', 'map', 'player', 'scripts', 'resources'] as const)
    check(w[key] === o[key] && b[key] === o[key], 'PC artwork supplier tuple differs: ' + key)
  attackBinding(world, native, _self, b.actor, b.references)
  const state = routes.peekAuthorityOriginalAttackNativeActorState(native, world, b.actor, draft)
  routes.assertAuthorityOriginalPcPlanningPeer(native, world, parent, state)
  const selected = Object.freeze({
      actor: new WeakRef(b.actor),
      offset: state.screenOffset,
      currentAid: state.currentAid,
      spellFlags: state.spellFlags,
    }),
    rotations: PcPlanningSupplement['rotations'][number][] = []
  try {
    npcMotionEach.call(_self._p_actorAnimations, (owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity) => {
      const words = actorNativeWords().captureAuthorityOriginalActorAnimationNativeWords(
          owner,
          world,
          native,
          _self,
          draft,
        ),
        word = words.rows[0]!
      rotations.push(
        Object.freeze({
          owner: new WeakRef(owner),
          proof: words.proof,
          actor: word.actor,
          currentAid: word.currentAid,
        }),
      )
      check(
        words.rows.length === 1 && planningLive(word.actor) === actor && actor !== b.actor,
        'PC observed defender artwork roster differs',
      )
    })
    const peer: NativePcPlanningSupplement = {
      kind: 'native',
      world: new WeakRef(world),
      player: new WeakRef(parent),
      owner: new WeakRef(native),
      binding: new WeakRef(binding),
      state: new WeakRef(state),
      selected,
      rotations: Object.freeze(rotations),
    }
    return _self._p_capturePlanningState(o, draft, null, peer) as AuthorityOriginalCurrentAidPcPlanningState
  } catch (error) {
    for (const row of rotations) {
      const owner = planningLive(row.owner)
      if (owner) actorNativeWords().releaseAuthorityOriginalActorAnimationNativeWords(owner, row.proof)
    }
    throw error
  }
}

export function _m_assertPcPlanningState(_self: AuthorityOriginalCurrentAid, 
  cap: AuthorityOriginalCurrentAidPcPlanningState,
  world: AuthorityOriginalSpellWorld,
  parent: AuthorityEntity,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
    peer = state?.pc
  check(
    peer && planningLive(peer.world) === world && planningLive(peer.player) === parent,
    'foreign PC artwork observation',
  )
  _self._p_assertPlanningState(cap, draft, phase)
}

export function _m__p_capturePlanningState(_self: AuthorityOriginalCurrentAid, 
  expected: AuthorityOriginalCurrentAidPlanningBindings,
  draft: ScriptTransactionDraft,
  attack: AttackPlanningSupplement | null,
  pc: PcPlanningSupplement | null = null,
): PlanningCapture {
  const o = _self._p_scope(),
    engine = _self._p_planningEngine,
    observed = attack ?? pc
  check(
    engine &&
      !_self._p_pcPending &&
      !_self._p_pcTransitioning &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      _self._p_activeReads === 0,
    'quiescent planning AID owner required',
  )
  planningTuple(expected, o)
  const raw = planningRawCreate()
  let proof: ScriptNativePlanningState | undefined
  try {
    check(planningRawOwn(raw, o.scripts, 'engine') === engine, 'planning Engine identity changed')
    for (let i = 0; i < _self._p_nodes.length; i++) {
      const node = _self._p_nodes[i]!
      check(
        planningPrototype(planningTarget(node.object)) === node.prototype,
        'admitted AID source prototype changed',
      )
    }
    for (let i = 0; i < _self._p_fields.length; i++) {
      const edge = _self._p_fields[i]!
      check(
        planningSame(edge.descriptor, planningDescriptor(planningTarget(edge.object), edge.key)),
        'admitted AID source descriptor changed',
      )
      if (edge.ownedRegistry) {
        check(aidOwnedProperty(edge.object, edge.key) === edge.ownedRegistry, 'admitted AID owned registry changed')
        planningRawOwn(raw, edge.object, edge.key)
      } else if (edge.descriptor && !Object.hasOwn(edge.descriptor, 'value')) {
        check(
          edge.object === GameMap.prototype && edge.key === 'entityManager' && same(edge.descriptor, mapManager),
          'unavailable raw AID accessor',
        )
        planningRawAccessor(raw, edge.object, edge.key, edge.descriptor.get, edge.descriptor.set)
      } else planningRawOwn(raw, edge.object, edge.key)
    }
    const rows: AuthorityOriginalCurrentAidPlanningState['rows'][number][] = []
    for (let i = 0; i < _self._p_bindings.length; i++) {
      const binding = _self._p_bindings[i]!,
        rotation = observed?.rotations.find(row => planningLive(row.actor) === binding.actor),
        currentAid = rotation
          ? rotation.currentAid
          : binding.actor === o.player && _self._p_pcState
            ? _self._p_pcState.word
            : binding.raw
      check(
        Number.isInteger(currentAid) && currentAid >= 0 && currentAid <= 0xffffffff,
        'private planning current word required',
      )
      rows.push(Object.freeze({ actor: new WeakRef(binding.actor), offset: null, currentAid }))
    }
    if (observed)
      for (const rotation of observed.rotations)
        check(
          rows.some(
            row => planningLive(row.actor) === planningLive(rotation.actor) && row.currentAid === rotation.currentAid,
          ),
          'observed defender is absent from the admitted AID rows',
        )
    if (observed?.selected) {
      check(
        !rows.some(row => planningLive(row.actor) === planningLive(observed.selected!.actor)),
        'observed Native row already has another artwork provider',
      )
      rows.push(
        Object.freeze({ actor: observed.selected.actor, offset: null, currentAid: observed.selected.currentAid }),
      )
    }
    proof = planningCaptureEngine.call(engine, draft).proof
    const cap: PlanningCapture = pc
        ? Object.freeze({
            profile: 'original-current-aid-pc-planning-state-v1' as const,
            rows: Object.freeze(rows),
            selected: pc.selected,
            dispose() {
              releasePlanningState(cap)
            },
          })
        : attack
          ? attackPlanningCap(Object.freeze(rows), attack.selected)
          : planningCap(Object.freeze(rows)),
      values = [
        _self._p_options,
        _self._p_fields,
        _self._p_nodes,
        _self._p_bindings,
        _self._p_generation,
        _self._p_pcState,
        _self._p_pcMotionContent,
        _self._p_npcMotions,
        _self._p_attackNatives,
        _self._p_actorAnimations,
      ],
      roots: (WeakRef<object> | null)[] = []
    for (let i = 0; i < values.length; i++) roots[i] = planningWeak(values[i]!)
    planningSet.call(planningStates, cap, {
      owner: new WeakRef(_self),
      draft: new WeakRef(draft),
      engine: new WeakRef(engine),
      engineProof: proof,
      raw,
      caps: new WeakRef(_self._p_planningCaps),
      roots,
      epoch: _self._p_resourceEpoch,
      attack,
      pc,
    })
    planningAdd.call(_self._p_planningCaps, cap)
    return cap
  } catch (error) {
    if (proof) planningReleaseEngine.call(engine, proof)
    planningRawDispose(raw)
    throw error
  }
}

export function _m_assertAttackPlanningState(_self: AuthorityOriginalCurrentAid, 
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
    attack = state?.attack
  check(
    attack && planningLive(attack.owner) === native && planningLive(attack.capture) === capture,
    'foreign or expired Native artwork planning supplement',
  )
  _self._p_assertPlanningState(cap, draft, phase)
}

export function _m_assertAttackPlanningBeforeEngineUndo(_self: AuthorityOriginalCurrentAid, 
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined,
    attack = state?.attack
  check(
    attack && planningLive(attack.owner) === native && planningLive(attack.capture) === capture,
    'foreign Native artwork undo supplement',
  )
  _self._p_assertPlanningState(cap, draft, 'outer-undo', false)
}

export function _m__p_assertPlanningState(_self: AuthorityOriginalCurrentAid, 
  cap: PlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
  fullScript = true,
): void {
  const state = planningGet.call(planningStates, cap) as PlanningState | undefined
  check(
    state &&
      planningLive(state.owner) === _self &&
      planningLive(state.draft) === draft &&
      (phase === 'pre-motion' || phase === 'outer-undo'),
    'foreign or expired planning AID state',
  )
  const pcWork = planningGet.call(_self._p_pcDrafts, draft) as PcAidDraft | undefined,
    pcSource = pcWork?.sourceCombat ?? pcWork?.sourceCombatExit,
    capturedPc = state.roots[5] === null ? null : planningLive(state.roots[5]!),
    sourcePc = !!(
      state.attack &&
      pcWork &&
      pcSource &&
      pcWork.before === capturedPc &&
      pcSource.native.deref() === planningLive(state.attack.owner) &&
      pcSource.world.deref() === planningLive(state.attack.binding)?.world
    )
  if (sourcePc && pcWork?.sourceCombatExit) {
    const binding = pcWork.sourceCombatExit,
      world = binding.world.deref(),
      native = binding.native.deref()
    check(world && native, 'actual exit planning owners required')
    const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    if (phase === 'outer-undo')
      api.assertAuthorityOriginalPcCombatExitRewoundBinding(world, _self, native, binding.token, draft)
    else api.assertAuthorityOriginalPcCombatExitBinding(world, _self, native, binding.token, draft)
  }
  const roots = [
    _self._p_options,
    _self._p_fields,
    _self._p_nodes,
    _self._p_bindings,
    _self._p_generation,
    _self._p_pcState,
    _self._p_pcMotionContent,
    _self._p_npcMotions,
    _self._p_attackNatives,
    _self._p_actorAnimations,
  ]
  for (let i = 0; i < roots.length; i++)
    check(
      i === 5 && sourcePc && pcWork?.phase === 'applied'
        ? _self._p_pcState === pcWork.after
        : roots[i] === (state.roots[i] === null ? null : planningLive(state.roots[i]!)),
      'planning AID private prefix changed',
    )
  const restore = _self._p_restore,
    nativeJoin = restore?.native
  if (nativeJoin) {
    const attack = state.attack,
      binding = attack && planningLive(attack.binding)
    check(
      nativeJoin.draft === draft &&
        binding &&
        binding.world === nativeJoin.world &&
        (restore.phase === 'prepared' || (phase === 'outer-undo' && restore.phase === 'undone')),
      'AID planning reservation belongs to another registration',
    )
    const api = require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    api.assertAuthorityOriginalProjectileAidRegistration(
      nativeJoin.world,
      nativeJoin.grant,
      _self,
      restore.generation,
      draft,
      restore.phase === 'undone' ? 'rollback-complete' : 'before',
    )
  }
  check(
    _self._p_planningEngine === planningLive(state.engine) &&
      _self._p_resourceEpoch === state.epoch &&
      !_self._p_pcTransitioning &&
      (!_self._p_restore || nativeJoin) &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      _self._p_activeReads === 0,
    'planning AID generation is quarantined',
  )
  const work = planningGet.call(_self._p_pcDrafts, draft) as PcAidDraft | undefined
  if (phase === 'pre-motion')
    check(
      work
        ? _self._p_pcPending === work &&
            (work.before === _self._p_pcState ||
              (sourcePc && work.phase === 'applied' && work.after === _self._p_pcState)) &&
            work.generation === _self._p_generation &&
            (work.phase === 'preparing' || work.phase === 'sealed' || (sourcePc && work.phase === 'applied'))
        : _self._p_pcPending === null,
      'planning AID belongs to another pending work',
    )
  else
    check(
      _self._p_pcPending === null &&
        (!work ||
          (work.before === _self._p_pcState &&
            work.generation === _self._p_generation &&
            (work.phase === 'undone' || work.phase === 'discarded'))),
      'planning AID is not fully rewound',
    )
  const attack = state.attack
  if (attack) {
    const native = planningLive(attack.owner),
      capture = planningLive(attack.capture),
      binding = planningLive(attack.binding),
      selected = planningLive(attack.state)
    check(
      native &&
        capture &&
        binding &&
        selected &&
        _self._p_attackNatives.size === 1 &&
        npcMotionGet.call(_self._p_attackNatives, binding.actor) === binding &&
        binding.owner === native,
      'Native artwork private roster retired',
    )
    attackBinding(binding.world, native, _self, binding.actor, binding.references)
    attackNative().assertAuthorityOriginalAttackNativePlanningActorState(native, capture, selected, draft, phase)
    check(_self._p_actorAnimations.size === attack.rotations.length, 'Native defender artwork roster changed')
    for (const row of attack.rotations) {
      const owner = planningLive(row.owner),
        actor = planningLive(row.actor)
      check(
        owner && actor && npcMotionGet.call(_self._p_actorAnimations, actor) === owner,
        'Native defender artwork provider retired',
      )
      actorNativeWords().assertAuthorityOriginalActorAnimationNativeWords(
        owner,
        row.proof,
        binding.world,
        native,
        _self,
        draft,
      )
    }
  } else if (state.pc?.kind === 'independent') {
    const pc = state.pc,
      world = planningLive(pc.world),
      player = planningLive(pc.player)
    check(
      world &&
        player &&
        _self._p_attackNatives.size === 0 &&
        _self._p_npcMotions.size === 0 &&
        _self._p_actorAnimations.size === pc.rotations.length,
      'independent PC artwork roster retired',
    )
    const w = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalSourcePcPlanningOwners(world, player)
    check(w.currentAid === _self && w.peerNative === null, 'independent PC artwork owner changed')
    for (const row of pc.rotations) {
      const owner = planningLive(row.owner),
        actor = planningLive(row.actor)
      check(
        owner && actor && npcMotionGet.call(_self._p_actorAnimations, actor) === owner,
        'PC observed word provider retired',
      )
      actorNativeWords().assertAuthorityOriginalActorAnimationPcWords(owner, row.proof, world, _self, draft)
    }
  } else if (state.pc) {
    const peer = state.pc,
      native = planningLive(peer.owner),
      binding = planningLive(peer.binding),
      selected = planningLive(peer.state),
      world = planningLive(peer.world),
      player = planningLive(peer.player)
    check(
      native &&
        binding &&
        selected &&
        world &&
        player &&
        _self._p_attackNatives.size === 1 &&
        npcMotionGet.call(_self._p_attackNatives, binding.actor) === binding &&
        binding.owner === native &&
        binding.world === world,
      'PC observed Native peer roster retired',
    )
    const w = (
      require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld')
    ).readAuthorityOriginalSourcePcPlanningOwners(world, player)
    check(w.currentAid === _self && w.peerNative === native, 'PC artwork owner changed')
    attackBinding(world, native, _self, binding.actor, binding.references)
    attackNative().assertAuthorityOriginalPcPlanningPeer(native, world, player, selected)
    check(_self._p_actorAnimations.size === peer.rotations.length, 'PC observed defender roster changed')
    for (const row of peer.rotations) {
      const owner = planningLive(row.owner),
        actor = planningLive(row.actor)
      check(
        owner && actor && npcMotionGet.call(_self._p_actorAnimations, actor) === owner,
        'PC observed defender provider retired',
      )
      actorNativeWords().assertAuthorityOriginalActorAnimationNativeWords(
        owner,
        row.proof,
        world,
        native,
        _self,
        draft,
      )
    }
  } else
    check(
      _self._p_attackNatives.size === 0 && _self._p_actorAnimations.size === 0,
      'ordinary artwork planning has an unrepresented actor provider',
    )
  planningRawAssert(state.raw)
  if (fullScript) planningAssertEngine.call(_self._p_planningEngine!, state.engineProof, draft, phase === 'outer-undo')
  else planningMetadataEngine.call(_self._p_planningEngine!, state.engineProof, draft)
}

export function _m__p_review(_self: AuthorityOriginalCurrentAid): void {
  check(_self._p_restore?.phase !== 'undone', 'source restore requires outer rollback completion')
  _self._p_reviewCaptured(_self._p_fields, _self._p_nodes, _self._p_resourceEpoch)
  if (_self._p_pcState) {
    _self._p_reviewPcWord(
      _self._p_pcState.word,
      _self._p_pcState.fidget,
      _self._p_pcState.stun,
      _self._p_pcState.death,
      _self._p_pcState.strike,
      _self._p_pcState.knockdown,
      _self._p_pcState.actionMotion,
    )
    check(
      Number.isSafeInteger(_self._p_pcState.revision) && _self._p_pcState.revision >= 0,
      'private PC current AID revision changed',
    )
  }
}

export function _m__p_reviewPcWord(_self: AuthorityOriginalCurrentAid, 
  word: number,
  fidget?: PcFidgetBinding,
  stun?: PcStunBinding,
  death?: PcDeathBinding,
  strike?: PcStrikeBinding,
  knockdown?: PcKnockdownBinding,
  actionMotion?: PcActionMotionBinding,
): void {
  const dagger = !!strike && (word & 15) === 2
  check(
    Number.isInteger(word) &&
      word >= 0 &&
      word <= 0xffffffff &&
      (word & ~(dagger ? 0x7ffc2 : 0x7ffc1)) >>> 0 === 0x28000000,
    'private PC current AID body/equipment changed',
  )
  const animation = (word >>> 6) & 31,
    frame = (word >>> 14) & 31
  if (animation === 13 || actionMotion) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content &&
        animation === 13 &&
        actionMotion?.world.deref() &&
        actionMotion.motion.deref() &&
        !fidget &&
        !stun &&
        !death &&
        !strike &&
        !knockdown,
      'PC Vault requires its actual World/common motion provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    readOriginalPcVaultArt(content, word)
    return
  }
  if (knockdown) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content &&
        knockdown.world.deref() &&
        knockdown.actor.deref() === o.player &&
        !fidget &&
        !stun &&
        !death &&
        !strike &&
        (animation === 7 || animation === 8),
      'PC knockdown requires its private goal62/63 provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    readOriginalPcKnockdownArt(content, word)
    if (knockdown.prone) {
      const clip = readOriginalPcKnockdownArt(content, word)
      check(
        animation === 7 &&
          ((word >>> 14) & 31) === clip.framesPerRotation - 1 &&
          knockdown.prone.lane === 'knockdown' &&
          knockdown.prone.subject === o.player.sourcePath,
        'prone body requires its completed FallDown and retired origin',
      )
    }
    return
  }
  if (strike) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content &&
        strike.world.deref() &&
        strike.actor.deref() === o.player &&
        !fidget &&
        !stun &&
        !death &&
        (((word & 15) === 1 && (animation === 0 || animation === 20 || animation === 21)) ||
          (dagger && (animation === 20 || animation === 21))),
      'PC strike requires its actual goal18/19 provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    if (animation === 0) readOriginalPcCombatStandArt(content, word)
    else readOriginalPcAttackArt(content, word)
    return
  }
  if (animation === 7 || animation === 17 || animation === 18 || animation === 19) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content && death && death.world.deref() && death.actor.deref() === o.player && !fidget && !stun,
      'PC death ART requires its private goal31 provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    readOriginalPcDeathArt(content, word)
    return
  }
  check(!death, 'PC death provenance cannot label another animation')
  if (animation === 23) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content && stun && stun.world.deref() && stun.actor.deref() === o.player && !fidget,
      'PC Stunned requires its private goal57 provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    readOriginalPcStunArt(content, word)
    return
  }
  check(!stun, 'PC stun provenance cannot label an unrelated animation')
  if (word & 1 && animation === 0) {
    const o = _self._p_scope(),
      content = _self._p_pcMotionContent
    check(
      content &&
        animation === 0 &&
        (frame === 0 || (fidget && fidget.world.deref() && fidget.actor.deref() === o.player)),
      'combat PC frames require their private fidget provenance',
    )
    assertOriginalPcMotionContentBindings(content, {
      manager: o.manager,
      map: o.map,
      player: o.player,
      currentAid: _self,
    })
    readOriginalPcCombatStandArt(content, word)
    return
  }
  if (animation === 0) {
    check(frame === 0, 'standing PC frame must be zero')
    return
  }
  const o = _self._p_scope(),
    content = _self._p_pcMotionContent
  check(content && (animation === 1 || animation === 6), 'moving PC AID requires bound genuine motion content')
  assertOriginalPcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    currentAid: _self,
  })
  check(
    frame <
      readOriginalPcMotionClip(content, animation === 1 ? 'walk' : 'run', (word & 1) as 0 | 1).motions[
        (word >>> 11) & 7
      ]!.length,
    'PC frame exceeds genuine source clip',
  )
}

export function _m_bindPcMotionContent(_self: AuthorityOriginalCurrentAid, content: OriginalPcMotionContent): void {
  check(
    !_self._p_pcPending &&
      !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_pcTransitioning &&
      !_self._p_restoreTransitioning &&
      _self._p_activeReads === 0,
    'quiescent PC writer required for motion binding',
  )
  _self._p_reviewPcLights()
  const o = _self._p_scope()
  assertOriginalPcMotionContentBindings(content, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    currentAid: _self,
  })
  check(!_self._p_pcMotionContent || _self._p_pcMotionContent === content, 'PC motion content is already bound')
  _self._p_pcMotionContent = content
}

export function _m_bindNpcMotion(_self: AuthorityOriginalCurrentAid, 
  motion: AuthorityOriginalNpcMotion,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  check(
    !_self._p_actorAnimations.has(actor) && !npcMotionHas.call(_self._p_attackNatives, actor),
    'actor already has an animation word provider',
  )
  const o = _self._p_scope()
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_pcPending &&
      !_self._p_pcTransitioning &&
      _self._p_activeReads === 0 &&
      _self._p_pendingReads.size === 0,
    'quiescent current AID owner required for NPC binding',
  )
  _self._p_review()
  assertAuthorityOriginalNpcMotionBindings(motion, {
    manager: o.manager,
    map: o.map,
    player: o.player,
    actor,
    scripts: o.scripts,
    resources: o.resources,
    references,
  })
  check(!npcMotionHas.call(_self._p_npcMotions, actor), 'NPC motion delegate is already bound for this actor')
  check(
    npcWordPeek.call(motion, actor) === npcInitialWord.call(motion, actor),
    'initial genuine Source NPC current word required',
  )
  _self._p_npcMotions = addNpcMotionBinding(_self._p_npcMotions, Object.freeze({ owner: motion, actor, references }))
}

export function _m_bindActorAnimation(_self: AuthorityOriginalCurrentAid, 
  owner: AuthorityOriginalActorAnimation,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  const o = _self._p_scope()
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_pcPending &&
      !_self._p_pcTransitioning &&
      _self._p_activeReads === 0 &&
      _self._p_pendingReads.size === 0,
    'quiescent AID owner required for actor binding',
  )
  check(
    actor !== o.player &&
      !npcMotionHas.call(_self._p_npcMotions, actor) &&
      !_self._p_actorAnimations.has(actor) &&
      !npcMotionHas.call(_self._p_attackNatives, actor),
    'actor already has a canonical word writer',
  )
  assertAuthorityOriginalActorAnimationBindings(
    owner,
    {
      manager: o.manager,
      map: o.map,
      player: o.player,
      scripts: o.scripts,
      resources: o.resources,
      references,
      currentAid: _self,
    },
    actor,
  )
  check(readAuthorityOriginalActorAnimationWord(owner, actor) !== null, 'genuine actor word is unavailable')
  _self._p_actorAnimations.set(actor, owner)
}

export function _m_bindAttackNative(_self: AuthorityOriginalCurrentAid, 
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  const o = _self._p_scope(),
    roster = _self._p_attackNatives
  check(
    !_self._p_restore &&
      !_self._p_restoreReservation &&
      !_self._p_restoreTransitioning &&
      !_self._p_pcPending &&
      !_self._p_pcTransitioning &&
      _self._p_activeReads === 0 &&
      _self._p_pendingReads.size === 0,
    'quiescent AID owner required for Attack binding',
  )
  check(
    actor !== o.player &&
      !npcMotionHas.call(_self._p_npcMotions, actor) &&
      !_self._p_actorAnimations.has(actor) &&
      !npcMotionHas.call(roster, actor),
    'actor already has a canonical word writer',
  )
  const b = attackNative().readAuthorityOriginalAttackNativeBindings(native)
  check(
    b.world === world &&
      b.actor === actor &&
      b.manager === o.manager &&
      b.map === o.map &&
      b.player === o.player &&
      b.scripts === o.scripts &&
      b.resources === o.resources &&
      b.references === references,
    'foreign Native CurrentAid binding',
  )
  attackBinding(world, native, _self, actor, references)
  const initial = attackNative().peekAuthorityOriginalAttackNativeActorState(native, world, actor)
  check(
    initial.revision === 0 &&
      Number.isInteger(initial.currentAid) &&
      initial.currentAid >= 0 &&
      initial.currentAid <= 0xffffffff &&
      _self._p_options === o &&
      _self._p_attackNatives === roster,
    'initial Native word or CurrentAid lifetime changed',
  )
  const after = new NpcMotionMap<AuthorityEntity, AttackNativeBinding>()
  npcMotionEach.call(roster, (value: AttackNativeBinding, key: AuthorityEntity) =>
    npcMotionSet.call(after, key, value),
  )
  const source = o.content.owner(actor.sourcePath)
  check(
    source && source.kind === 'source' && source.type === 'Npc',
    'Native presentation requires its own source light record',
  )
  assertOriginalObjectLightOwnerSource(source, actor as unknown as Entity, o.manager)
  const raw = planningRawCreate()
  try {
    const visual = planningRawField(raw, actor, 'visual') as object,
      render = planningRawField(raw, visual, 'render') as object,
      base = planningRawField(raw, actor, 'base') as object,
      flags = planningRawField(raw, base, 'flags'),
      storage = planningRawField(raw, flags as object, '_set')
    check(
      flags instanceof Flags &&
        types.isSet(storage) &&
        !types.isProxy(storage) &&
        source.blitScale === 100 &&
        planningRawField(raw, render, 'scale') === 100,
      'genuine Native presentation scale/flags required',
    )
    planningRawAssert(raw)
    _self._p_presentations.set(actor, {
      render,
      nativeScale: source.blitScale,
      storage: storage as Set<string>,
      native: Object.freeze({
        owner: source,
        lease: allocation.call(o.manager, actor as unknown as Entity),
        visual,
        base,
        flags,
      }),
    })
  } finally {
    planningRawDispose(raw)
  }
  npcMotionSet.call(after, actor, Object.freeze({ owner: native, world, actor, references }))
  _self._p_attackNatives = after
}

export function _m__p_attackState(_self: AuthorityOriginalCurrentAid, 
  binding: AttackNativeBinding,
  draft: ScriptTransactionDraft | undefined,
  passive: boolean,
): AuthorityOriginalAttackNativeActorState {
  const o = _self._p_scope(),
    roster = _self._p_attackNatives
  attackBinding(binding.world, binding.owner, _self, binding.actor, binding.references)
  const value = passive
    ? attackNative().peekAuthorityOriginalAttackNativeActorState(binding.owner, binding.world, binding.actor, draft)
    : attackNative().readAuthorityOriginalAttackNativeActorState(binding.owner, binding.actor, draft)
  check(
    _self._p_options === o &&
      _self._p_attackNatives === roster &&
      npcMotionGet.call(roster, binding.actor) === binding &&
      !_self._p_restore &&
      !_self._p_restoreReservation,
    'Native current-word provider or AID lifetime changed',
  )
  attackBinding(binding.world, binding.owner, _self, binding.actor, binding.references)
  check(
    Number.isInteger(value.currentAid) && value.currentAid >= 0 && value.currentAid <= 0xffffffff,
    'genuine Native DWORD required',
  )
  return value
}

export function _m__p_reviewCaptured(_self: AuthorityOriginalCurrentAid, 
  fields: readonly AidField[],
  nodes: readonly AidNode[],
  resourceEpoch: string,
  pcMap = _self._p_pcMap,
): void {
  const o = _self._p_scope()
  // Compare the old node's reference-valued edge first; never inspect a new
  // value returned by an altered edge, foreign Proxy or injected accessor.
  for (const row of fields)
    check(
      same(row.descriptor, Object.getOwnPropertyDescriptor(row.object, row.key)) &&
        (!row.ownedRegistry || aidOwnedProperty(row.object, row.key) === row.ownedRegistry),
      'captured source visual descriptor changed: ' + String(row.key),
    )
  for (const row of nodes)
    check(Object.getPrototypeOf(row.object) === row.prototype, 'captured source visual prototype changed')
  check(readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map, 'source Script world binding expired')
  if (pcMap && pcMap.map !== o.map) _self._p_reviewPcMap(pcMap)
  for (const binding of _self._p_bindings) {
    check(
      binding.lease.isCurrent() &&
        (aidOwnedRegistry(o.manager.entities)
          ? aidOwnedGet(o.manager.entities, binding.actor.id)
          : Map.prototype.get.call(o.manager.entities, binding.actor.id)) === binding.actor &&
        Map.prototype.get.call(o.manager.prototypes, String(binding.owner.prototypeId)) === binding.prototype &&
        binding.actor.map === (binding.actor === o.player && pcMap ? pcMap.map : o.map),
      'source world/allocation binding expired',
    )
    assertOriginalObjectLightOwnerSource(binding.owner, binding.actor as unknown as Entity, o.manager)
  }
  check(epoch(readAuthorityResourceRevision(o.resources)) === resourceEpoch, 'source resource restore epoch changed')
}

export function _m__p_reviewPcMap(_self: AuthorityOriginalCurrentAid, binding: PcMapBinding): void {
  const o = _self._p_scope(),
    world = o.map.authorityWorld,
    { map, id } = binding
  check(
    o.pcCurrentAid &&
      world &&
      typeof id === 'string' &&
      id === map.id &&
      map.authorityWorld === world &&
      map.entityManager === o.manager &&
      Map.prototype.get.call(o.pcCurrentAid.maps, id) === map &&
      Map.prototype.get.call(world.maps, id) === map,
    'PC placement requires a canonical map in its source world',
  )
}

export function _m_preparePcMapPlacement(_self: AuthorityOriginalCurrentAid, placement: PreparedPartyPlacement): PreparedPartyPlacement {
  const o = _self._p_scope(),
    physical = readAuthorityPartyPlacementPhysical(placement)
  const row = physical.rows.find(value => value.entity === o.player)
  check(
    o.pcCurrentAid && row?.source === (_self._p_pcMap?.map ?? o.map) && physical.phase === 'prepared',
    'current AID placement requires its actual controlled PC',
  )
  if (row.destination === row.source) return placement

  const before = _self._p_pcMap,
    after = Object.freeze({ map: row.destination, id: row.destination.id })
  const fields = _self._p_fields,
    pcState = _self._p_pcState,
    generation = _self._p_generation,
    nextGeneration = Object.freeze({})
  const index = fields.findIndex(field => field.object === o.player && field.key === 'map')
  const mapField = fields[index]
  check(
    mapField?.descriptor &&
      Object.hasOwn(mapField.descriptor, 'value') &&
      mapField.descriptor.writable &&
      mapField.descriptor.value === row.source,
    'controlled PC requires its captured writable map field',
  )
  const relocatedFields = fields.slice()
  relocatedFields[index] = { ...mapField, descriptor: { ...mapField.descriptor, value: after.map } }

  let installed = false
  const review = () => {
    check(
      _self._p_options === o &&
        _self._p_pcState === pcState &&
        pcState &&
        (pcState.word & 0x7c7c0) === 0 &&
        !_self._p_pcPending &&
        !_self._p_pcTransitioning &&
        !_self._p_activeReads &&
        !_self._p_restore &&
        !_self._p_restoreReservation &&
        !_self._p_restoreTransitioning &&
        _self._p_pcMap === (installed ? after : before) &&
        _self._p_fields === (installed ? relocatedFields : fields) &&
        _self._p_generation === (installed ? nextGeneration : generation),
      'quiescent PC standing AID placement required',
    )
    _self._p_review()
    _self._p_reviewPcMap(after)
    const live = readAuthorityPartyPlacementPhysical(placement)
    check(
      live.phase === (installed ? 'applied' : 'prepared') && live.rows === physical.rows,
      'current AID placement was superseded',
    )
  }
  const transition = (body: () => void) => {
    check(!_self._p_pcPlacementTransitioning, 'current AID placement is nonreentrant')
    _self._p_pcPlacementTransitioning = true
    try {
      body()
    } finally {
      _self._p_pcPlacementTransitioning = false
    }
  }
  review()
  return Object.freeze({
    movementOperations: placement.movementOperations,
    preflightApply: () =>
      transition(() => {
        review()
        placement.preflightApply()
      }),
    apply: () =>
      transition(() => {
        review()
        placement.apply()
        _self._p_pcMap = after
        _self._p_fields = relocatedFields
        _self._p_generation = nextGeneration
        installed = true
      }),
    preflightRollback: () =>
      transition(() => {
        if (installed) review()
        placement.preflightRollback()
      }),
    rollback: () =>
      transition(() => {
        if (installed) review()
        placement.rollback()
        if (installed) {
          _self._p_pcMap = before
          _self._p_fields = fields
          _self._p_generation = generation
          installed = false
        }
      }),
  })
}

export function _m_readCurrentAid(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  const o = _self._p_scope()
  check(!_self._p_restore && !_self._p_restoreReservation, 'source restore reserves AID entry reads')
  _self._p_activeReads++
  try {
    const attack = npcMotionGet.call(_self._p_attackNatives, actor) as AttackNativeBinding | undefined
    if (attack) return _self._p_attackState(attack, draft, false).currentAid
    const registered = _self._p_actorAnimations.get(actor)
    if (registered) {
      const value = readAuthorityOriginalActorAnimationWord(registered, actor, draft)
      check(value !== null, 'registered actor word unavailable')
      return value
    }
    const motions = _self._p_npcMotions,
      npc = npcMotionGet.call(motions, actor) as NpcMotionBinding | undefined
    if (npc) {
      const result = npcWordRead.call(npc.owner, actor, draft)
      check(
        result !== null &&
          _self._p_options === o &&
          _self._p_npcMotions === motions &&
          !_self._p_restore &&
          !_self._p_restoreReservation,
        'bound NPC current word or owner unavailable',
      )
      return result
    }
    return _self._p_readCurrentAid(actor, draft)
  } finally {
    _self._p_activeReads--
  }
}

export function _m_readAppliedRegistrationPcWord(_self: AuthorityOriginalCurrentAid, generation: AuthorityOriginalSourceRestoreGeneration, actor: AuthorityEntity): number {
  const o = _self._p_scope(),
    work = _self._p_restore,
    state = _self._p_pcState,
    binding = _self._p_bindings.find(row => row.actor === actor)
  check(
    actor === o.player &&
      binding &&
      work &&
      work.generation === generation &&
      work.phase === 'applied' &&
      state === work.afterPc &&
      state === work.beforePc &&
      !_self._p_restoreTransitioning &&
      !_self._p_pcTransitioning,
    'actual applied PC registration word required',
  )
  const current = () => {
    check(
      _self._p_restore === work &&
        work.phase === 'applied' &&
        _self._p_pcState === state &&
        !_self._p_restoreTransitioning &&
        !_self._p_pcTransitioning,
      'PC registration changed during private projection',
    )
    check(
      readAuthorityOriginalSourceRestore(generation, work.expected, 'installed').mode === 'registration',
      'private PC projection cannot borrow a checkpoint restore',
    )
    _self._p_reviewCaptured(work.afterFields, work.afterNodes, work.afterEpoch)
    if (state)
      _self._p_reviewPcWord(
        state.word,
        state.fidget,
        state.stun,
        state.death,
        state.strike,
        state.knockdown,
        state.actionMotion,
      )
  }
  _self._p_activeReads++
  try {
    current()
    const word = state?.word ?? binding.raw
    current()
    return word
  } finally {
    _self._p_activeReads--
  }
}

export function _m__p_readCurrentAid(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  const o = _self._p_scope(),
    binding = _self._p_bindings.find(row => row.actor === actor)
  check(binding, 'only the captured controlled source parent or selected source target is admitted')
  _self._p_review()
  if (draft) assertDraft.call(o.scripts.engine, draft)
  const before = readAuthorityResourceRevision(o.resources)
  check(
    readAuthorityResourceActor(o.resources, actor, draft).profile === binding.profile,
    'source actor profile changed',
  )
  _self._p_review()
  check(readAuthorityResourceRevision(o.resources) === before, 'resource provider changed the committed prefix')
  if (draft && !_self._p_drafts.has(draft)) {
    _self._p_drafts.add(draft)
    const token = Object.freeze({}),
      generation = _self._p_generation
    _self._p_pendingReads.add(token)
    _self._p_pendingReadDrafts.set(token, new WeakRef(draft))
    const close = () => {
      _self._p_pendingReads.delete(token)
      _self._p_pendingReadDrafts.delete(token)
      phase = 'closed'
    }
    let phase: 'prepared' | 'applied' | 'closed' = 'prepared'
    const review = () => {
      check(phase !== 'closed' && _self._p_generation === generation, 'source AID read receipt expired')
      const restore = _self._p_restore
      if (restore?.phase === 'undone' && restore.corpseDraft?.deref() === draft) {
        // The common binding undoes before the outer Manager registration.
        // This exact read receipt runs after that physical rewind; retain
        // quarantine for every other caller until the final Source tail.
        readAuthorityOriginalSourceRestore(restore.generation, restore.expected, 'rollback-complete')
        _self._p_reviewCaptured(restore.beforeFields, restore.beforeNodes, restore.beforeEpoch)
      } else _self._p_review()
    }
    try {
      draft.enlist({
        rollbackBarrier: true,
        preflightApply: review,
        apply: () => {
          review()
          phase = 'applied'
        },
        preflightRollback: () => {
          if (phase === 'applied') review()
        },
        rollback: () => {
          if (phase === 'applied') review()
          close()
        },
        publish: () => {
          check(phase === 'applied', 'source AID receipt not installed')
          try {
            review()
          } finally {
            close()
          }
        },
        discard: () => {
          check(phase !== 'applied', 'source AID receipt must roll back first')
          close()
        },
      })
    } catch (error) {
      close()
      throw error
    }
  }
  return actor === o.player && _self._p_pcState
    ? ((draft ? _self._p_pcDrafts.get(draft)?.after.word : undefined) ?? _self._p_pcState.word)
    : binding.raw
}

export function _m_peekCurrentAid(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, draft?: ScriptTransactionDraft): number {
  const o = _self._p_scope(),
    motions = _self._p_npcMotions,
    npc = npcMotionGet.call(motions, actor) as NpcMotionBinding | undefined,
    restored = _self._p_restore
  const attack = npcMotionGet.call(_self._p_attackNatives, actor) as AttackNativeBinding | undefined
  if (attack) return _self._p_attackState(attack, draft, true).currentAid
  const registered = _self._p_actorAnimations.get(actor)
  if (registered) {
    const value = readAuthorityOriginalActorAnimationWord(registered, actor, draft, restored?.generation)
    check(value !== null, 'registered actor word unavailable')
    return value
  }
  if (npc) {
    check(!_self._p_restoreReservation, 'source restore reserves AID entry reads')
    const result = npcWordPeek.call(npc.owner, actor, draft, restored?.generation)
    check(
      result !== null &&
        _self._p_options === o &&
        _self._p_npcMotions === motions &&
        _self._p_restore === restored &&
        !_self._p_restoreReservation,
      'bound NPC current word or owner unavailable',
    )
    return result
  }
  check(!_self._p_restore && !_self._p_restoreReservation, 'source restore reserves AID entry reads')
  const binding = _self._p_bindings.find(row => row.actor === actor)
  check(binding, 'only the captured controlled source parent or selected source target is admitted')
  _self._p_review()
  if (draft) assertDraft.call(o.scripts.engine, draft)
  const work = draft ? _self._p_pcDrafts.get(draft) : undefined
  if (work)
    check(
      _self._p_pcPending === work &&
        work.phase === 'preparing' &&
        _self._p_generation === work.generation &&
        _self._p_pcState === work.before,
      'PC current AID candidate was superseded',
    )
  return actor === o.player && _self._p_pcState ? (work?.after.word ?? _self._p_pcState.word) : binding.raw
}

export function _m__p_pcWork(_self: AuthorityOriginalCurrentAid, 
  draft: ScriptTransactionDraft,
  sourceCombat: PcCombatBinding | null = null,
  sourceFidget: PcFidgetBinding | null = null,
  sourceActionMotion: PcActionMotionBinding | null = null,
  sourceStun: PcStunBinding | null = null,
  sourceDeath: PcDeathBinding | null = null,
  sourceCombatExit: PcCombatExitBinding | null = null,
  sourceCombatCommand: PcCombatCommandBinding | null = null,
  sourceStrike: PcStrikeBinding | null = null,
  sourceKnockdown: PcKnockdownBinding | null = null,
): PcAidDraft {
  const o = _self._p_scope()
  assertDraft.call(o.scripts.engine, draft)
  _self._p_reviewPcLights()
  if (_self._p_pcState?.actionMotion) {
    const active = _self._p_pcState.actionMotion
    check(
      sourceActionMotion &&
        active.world.deref() === sourceActionMotion.world.deref() &&
        active.motion.deref() === sourceActionMotion.motion.deref() &&
        active.cell === sourceActionMotion.cell,
      'active PC Vault requires its defining motion writer',
    )
  }
  if (_self._p_pcState?.knockdown) {
    const active = _self._p_pcState.knockdown,
      incoming = sourceKnockdown ?? sourceDeath,
      exit =
        sourceCombatExit &&
        !sourceCombat &&
        !sourceFidget &&
        !sourceActionMotion &&
        !sourceStun &&
        !sourceCombatCommand &&
        !sourceStrike &&
        !sourceKnockdown &&
        active.world.deref() === sourceCombatExit.world.deref() &&
        active.actor.deref() === sourceCombatExit.actor.deref()
    const entry =
      sourceCombat?.knockdownCell === active.cell &&
      active.world.deref() === sourceCombat?.world.deref() &&
      !sourceFidget &&
      !sourceActionMotion &&
      !sourceStun &&
      !sourceDeath &&
      !sourceCombatExit &&
      !sourceCombatCommand &&
      !sourceStrike &&
      !sourceKnockdown
    check(
      (incoming &&
        active.world.deref() === incoming.world.deref() &&
        active.actor.deref() === incoming.actor.deref() &&
        (active.cell === incoming.cell || incoming.previousCell === active.cell)) ||
        exit ||
        entry,
      'active PC knockdown requires its defining writer',
    )
  }
  if (_self._p_pcState?.strike) {
    const active = _self._p_pcState.strike
    check(
      sourceStrike &&
        active.world.deref() === sourceStrike.world.deref() &&
        active.actor.deref() === sourceStrike.actor.deref() &&
        active.cell === sourceStrike.cell,
      'active PC strike requires its defining action writer',
    )
  }
  const prior = _self._p_pcDrafts.get(draft)
  if (prior) {
    _self._p_reviewPcWork(prior, 'preparing')
    if (sourceKnockdown && sourceCombatExit && prior.sourceCombatExit && !prior.sourceKnockdown) {
      const old = prior.sourceCombatExit,
        body = prior.before.knockdown
      check(
        body &&
          prior.after.knockdown === body &&
          sourceKnockdown.cell === body.cell &&
          sourceKnockdown.world.deref() === old.world.deref() &&
          sourceKnockdown.actor.deref() === old.actor.deref() &&
          sourceCombatExit.world.deref() === old.world.deref() &&
          sourceCombatExit.native.deref() === old.native.deref() &&
          sourceCombatExit.token === old.token &&
          !sourceCombat &&
          !sourceFidget &&
          !sourceActionMotion &&
          !sourceStun &&
          !sourceDeath &&
          !sourceCombatCommand &&
          !sourceStrike &&
          !prior.sourceCombat &&
          !prior.sourceFidget &&
          !prior.sourceActionMotion &&
          !prior.sourceStun &&
          !prior.sourceDeath &&
          !prior.sourceCombatCommand &&
          !prior.sourceStrike,
        'combat exit may compose only its genuine retained GetUp cleanup',
      )
      prior.sourceKnockdown = sourceKnockdown
      return prior
    }
    if (sourceKnockdown || prior.sourceKnockdown) {
      const old = prior.sourceKnockdown
      check(
        old &&
          sourceKnockdown &&
          old.world.deref() === sourceKnockdown.world.deref() &&
          old.actor.deref() === sourceKnockdown.actor.deref() &&
          old.cell === sourceKnockdown.cell,
        'PC knockdown requires its exact World/common cell',
      )
      check(
        !sourceCombat &&
          !sourceFidget &&
          !sourceActionMotion &&
          !sourceStun &&
          !sourceDeath &&
          !sourceCombatExit &&
          !sourceCombatCommand &&
          !sourceStrike &&
          !prior.sourceCombat &&
          !prior.sourceFidget &&
          !prior.sourceActionMotion &&
          !prior.sourceStun &&
          !prior.sourceDeath &&
          !prior.sourceCombatExit &&
          !prior.sourceCombatCommand &&
          !prior.sourceStrike,
        'PC knockdown cannot borrow another word family',
      )
      return prior
    }
    if (sourceStrike || prior.sourceStrike) {
      const old = prior.sourceStrike
      check(
        old &&
          sourceStrike &&
          old.world.deref() === sourceStrike.world.deref() &&
          old.actor.deref() === sourceStrike.actor.deref() &&
          old.cell === sourceStrike.cell,
        'PC strike requires its exact World/common cell',
      )
      check(
        !sourceCombat &&
          !sourceFidget &&
          !sourceActionMotion &&
          !sourceStun &&
          !sourceDeath &&
          !sourceCombatExit &&
          !sourceCombatCommand &&
          !prior.sourceCombat &&
          !prior.sourceFidget &&
          !prior.sourceActionMotion &&
          !prior.sourceStun &&
          !prior.sourceDeath &&
          !prior.sourceCombatExit &&
          !prior.sourceCombatCommand,
        'PC strike cannot borrow another word family',
      )
      return prior
    }
    if (sourceCombatCommand || prior.sourceCombatCommand) {
      const old = prior.sourceCombatCommand
      check(
        old &&
          sourceCombatCommand &&
          old.world.deref() === sourceCombatCommand.world.deref() &&
          old.actor.deref() === sourceCombatCommand.actor.deref() &&
          old.token === sourceCombatCommand.token,
        'PC combat command requires its exact World transaction',
      )
      check(
        !sourceCombat &&
          !sourceCombatExit &&
          !sourceActionMotion &&
          !sourceStun &&
          !sourceDeath &&
          !prior.sourceCombat &&
          !prior.sourceCombatExit &&
          !prior.sourceActionMotion &&
          !prior.sourceStun &&
          !prior.sourceDeath,
        'combat command cannot borrow another PC word family',
      )
      if (sourceFidget) {
        check(
          !prior.sourceFidget ||
            (prior.sourceFidget.cell === sourceFidget.cell &&
              prior.sourceFidget.world.deref() === sourceFidget.world.deref()),
          'one actual PC command idle cleanup required',
        )
        prior.sourceFidget = sourceFidget
      } else check(!prior.sourceFidget, 'PC command installs must precede idle cleanup')
      return prior
    }
    if (sourceCombatExit || prior.sourceCombatExit) {
      const old = prior.sourceCombatExit
      check(
        old &&
          sourceCombatExit &&
          old.world.deref() === sourceCombatExit.world.deref() &&
          old.native.deref() === sourceCombatExit.native.deref() &&
          old.actor.deref() === sourceCombatExit.actor.deref() &&
          old.token === sourceCombatExit.token,
        'PC combat exit composition requires its exact World transaction',
      )
      if (sourceDeath) {
        const body = prior.before.knockdown
        check(
          body &&
            prior.after.knockdown === body &&
            sourceDeath.previousCell === body.cell &&
            sourceDeath.world.deref() === old.world.deref() &&
            sourceDeath.actor.deref() === old.actor.deref() &&
            !sourceCombat &&
            !sourceFidget &&
            !sourceActionMotion &&
            !sourceStun &&
            !sourceCombatCommand &&
            !sourceStrike &&
            !sourceKnockdown &&
            !prior.sourceCombat &&
            !prior.sourceFidget &&
            !prior.sourceActionMotion &&
            !prior.sourceStun &&
            !prior.sourceDeath &&
            !prior.sourceCombatCommand &&
            !prior.sourceStrike &&
            !prior.sourceKnockdown,
          'combat exit may compose only its genuine fallen death handoff',
        )
        prior.sourceDeath = sourceDeath
        return prior
      }
      check(
        !sourceCombat &&
          !sourceActionMotion &&
          !sourceStun &&
          !prior.sourceCombat &&
          !prior.sourceActionMotion &&
          !prior.sourceStun &&
          !prior.sourceDeath,
        'combat exit cannot borrow another PC word family',
      )
      if (sourceFidget) {
        check(
          !prior.sourceFidget ||
            (prior.sourceFidget.world.deref() === sourceFidget.world.deref() &&
              prior.sourceFidget.actor.deref() === sourceFidget.actor.deref() &&
              prior.sourceFidget.cell === sourceFidget.cell),
          'one genuine exit cleanup cell required',
        )
        prior.sourceFidget = sourceFidget
      } else check(!prior.sourceFidget, 'combat-exit AID writes must precede idle cleanup')
      return prior
    }
    check(
      sourceCombat
        ? prior.sourceCombat &&
            prior.sourceCombat.world.deref() === sourceCombat.world.deref() &&
            prior.sourceCombat.native.deref() === sourceCombat.native.deref() &&
            prior.sourceCombat.actor.deref() === sourceCombat.actor.deref()
        : prior.sourceCombat === null,
      'PC combat and ordinary motion setters require separate genuine drafts',
    )
    check(
      sourceFidget
        ? prior.sourceFidget &&
            prior.sourceFidget.world.deref() === sourceFidget.world.deref() &&
            prior.sourceFidget.actor.deref() === sourceFidget.actor.deref() &&
            prior.sourceFidget.cell === sourceFidget.cell
        : prior.sourceFidget === null,
      'PC fidget and other word setters require separate genuine drafts',
    )
    check(
      sourceActionMotion
        ? prior.sourceActionMotion &&
            prior.sourceActionMotion.world.deref() === sourceActionMotion.world.deref() &&
            prior.sourceActionMotion.motion.deref() === sourceActionMotion.motion.deref() &&
            prior.sourceActionMotion.cell === sourceActionMotion.cell
        : prior.sourceActionMotion === null,
      'PC item-use and other word setters require separate genuine drafts',
    )
    check(
      sourceStun
        ? prior.sourceStun &&
            prior.sourceStun.world.deref() === sourceStun.world.deref() &&
            prior.sourceStun.actor.deref() === sourceStun.actor.deref() &&
            prior.sourceStun.cell === sourceStun.cell
        : prior.sourceStun === null,
      'PC stun and other word setters require separate genuine drafts',
    )
    check(
      sourceDeath
        ? prior.sourceDeath &&
            prior.sourceDeath.world.deref() === sourceDeath.world.deref() &&
            prior.sourceDeath.actor.deref() === sourceDeath.actor.deref() &&
            prior.sourceDeath.cell === sourceDeath.cell
        : prior.sourceDeath === null,
      'PC death and other word setters require separate genuine drafts',
    )
    return prior
  }
  check(
    !_self._p_pcPending && !_self._p_restore && !_self._p_restoreReservation,
    'another source AID transaction is outstanding',
  )
  const before = _self._p_pcState!
  check(before.revision < Number.MAX_SAFE_INTEGER, 'PC current AID revision exhausted')
  const work: PcAidDraft = {
    sourceKnockdown,
    sourceStrike,
    sourceCombatCommand,
    sourceCombatExit,
    sourceCombat,
    sourceFidget,
    sourceActionMotion,
    sourceStun,
    sourceDeath,
    token: Object.freeze({}),
    generation: _self._p_generation,
    before,
    after: before,
    destroyed: _self._p_destroyed(),
    phase: 'preparing',
    receiptApplied: false,
  }
  // Reserve BEFORE callback-bearing Resources reads. Reentry cannot steal a
  // newer prefix; only the exact active Script draft can append this one.
  _self._p_pcPending = work
  _self._p_pcDrafts.set(draft, work)
  const owner = new WeakRef(_self),
    call = (operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const current = owner.deref()
      check(current, 'PC current AID owner expired')
      current._p_pcReceipt(work, operation)
    }
  try {
    currentAidRead.call(_self, o.player, draft)
    _self._p_reviewPcWork(work, 'preparing')
    draft.enlist({
      rollbackBarrier: true,
      preflightApply: () => call('preflightApply'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  } catch (error) {
    _self._p_closePcWork(work, 'discarded')
    throw error
  }
  return work
}

export function _m__p_pcReceipt(_self: AuthorityOriginalCurrentAid, 
  work: PcAidDraft,
  operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC current AID operation is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    _self._p_pcReceiptStep(work, operation)
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m__p_pcReceiptStep(_self: AuthorityOriginalCurrentAid, 
  work: PcAidDraft,
  operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard',
): void {
  if (operation === 'preflightApply' || operation === 'apply') {
    _self._p_reviewPcWork(work, 'sealed')
    if (operation === 'apply') work.receiptApplied = true
    return
  }
  if (operation === 'preflightRollback') {
    if (work.phase === 'applied') _self._p_reviewPcWork(work, 'applied')
    return
  }
  if (operation === 'rollback') {
    check(work.phase !== 'applied', 'undo PC current AID through the common world participant first')
    if (work.phase !== 'published') _self._p_closePcWork(work, 'undone')
    return
  }
  if (operation === 'publish') {
    check(work.receiptApplied, 'PC current AID draft receipt was not applied')
    _self._p_reviewPcWork(work, 'applied')
    return
  }
  check(work.phase !== 'applied', 'undo PC current AID before discard')
  if (!['published', 'undone', 'discarded'].includes(work.phase)) _self._p_closePcWork(work, 'discarded')
}

export function _m_stageSourcePcStrike(_self: AuthorityOriginalCurrentAid, world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
  const read = (require('../AuthorityOriginalSpellWorld') as typeof import('../AuthorityOriginalSpellWorld'))
      .readAuthorityOriginalPcStrikeAidClaim,
    claim = read(world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC strike word writer is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        claim.actor === o.player && claim.content === _self._p_pcMotionContent,
        'actual PC strike actor/content required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      check(claim.afterWord === claim.expectedWord, 'actual PC strike transformation required')
      if (_self._p_destroyed()) return false
      const binding = Object.freeze({ world: new WeakRef(world), actor: new WeakRef(o.player), cell: claim.cell }),
        work = _self._p_pcWork(draft, null, null, null, null, null, null, null, binding)
      check(work.after.word === claim.beforeWord, 'PC strike word prefix changed')
      _self._p_reviewPcWord(
        claim.afterWord,
        undefined,
        undefined,
        undefined,
        claim.operation === 'cleanup' ? undefined : binding,
      )
      work.after = Object.freeze({
        word: claim.afterWord,
        revision: work.before.revision + 1,
        ...(claim.operation === 'cleanup' ? {} : { strike: binding }),
      })
      if (claim.operation !== 'advance') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      const closed = read(world, _self, token, draft)
      check(
        closed.cell === claim.cell &&
          closed.beforeWord === claim.beforeWord &&
          closed.afterWord === claim.afterWord &&
          closed.operation === claim.operation,
        'PC strike claim changed',
      )
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_sourcePcStrikeFrame(_self: AuthorityOriginalCurrentAid, actor: AuthorityEntity, current: number) {
  _self._p_reviewPcLights()
  const o = _self._p_scope(),
    state = _self._p_pcState!
  check(
    actor === o.player &&
      (!_self._p_pcPending || (_self._p_pcPending.phase === 'applied' && _self._p_pcPending.after === state)) &&
      current === state.word,
    'actual committed or applied PC strike projection required',
  )
  if (!state.strike) return undefined
  _self._p_reviewPcWord(current, undefined, undefined, undefined, state.strike)
  const animation = (current >>> 6) & 31
  check(animation === 0 || animation === 20 || animation === 21, 'actual PC strike animation required')
  const dagger = (current & 15) === 2
  // AttackLow has the same original asset as Attack for the dagger.
  return Object.freeze({
    frame: (current >>> 14) & 31,
    weapon: dagger ? (2 as const) : (1 as const),
    animation:
      animation === 0
        ? ('Stand' as const)
        : dagger || animation === 20
          ? ('Attack' as const)
          : ('AttackLow' as const),
  })
}

export function _m_stagePcStandDirection(_self: AuthorityOriginalCurrentAid, direction: number, draft: ScriptTransactionDraft): boolean {
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC current AID operation is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        _self._p_pcState && !_self._p_pcState.fidget && !_self._p_pcState.stun && !_self._p_pcState.death,
        'retire active PC fidget through its Source owner before direction changes',
      )
      check(Number.isSafeInteger(direction) && direction >= 0 && direction <= 7, 'native PC direction0..7 required')
      if (_self._p_destroyed()) return false
      const work = _self._p_pcWork(draft)
      // Family2 rotation is bits11..13; native standing frame0/animation0.
      const word = (0x28000000 | (work.before.word & 1) | (direction << 11)) >>> 0
      _self._p_reviewPcWord(word)
      work.after = Object.freeze({ word, revision: work.before.revision + 1 })
      invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stagePcMotionFrame(_self: AuthorityOriginalCurrentAid, 
  content: OriginalPcMotionContent,
  gait: 'walk' | 'run',
  direction: number,
  frame: number,
  draft: ScriptTransactionDraft,
): boolean {
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC current AID operation is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      _self._p_reviewPcLights()
      check(
        _self._p_pcState && !_self._p_pcState.fidget && !_self._p_pcState.stun && !_self._p_pcState.death,
        'retire active PC fidget through its Source owner before motion',
      )
      check(content === _self._p_pcMotionContent, 'PC motion content is not bound')
      assertOriginalPcMotionContentBindings(content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      check(
        (gait === 'walk' || gait === 'run') && Number.isSafeInteger(direction) && direction >= 0 && direction <= 7,
        'native PC gait/direction required',
      )
      const clip = readOriginalPcMotionClip(content, gait, (_self._p_pcState.word & 1) as 0 | 1)
      check(
        Number.isSafeInteger(frame) && frame >= 0 && frame < clip.motions[direction]!.length,
        'PC frame exceeds genuine source clip',
      )
      if (_self._p_destroyed()) return false
      const work = _self._p_pcWork(draft),
        word =
          (0x28000000 |
            (work.before.word & 1) |
            ((gait === 'walk' ? 1 : 6) << 6) |
            (direction << 11) |
            (frame << 14)) >>>
          0
      _self._p_reviewPcWord(word)
      work.after = Object.freeze({ word, revision: work.before.revision + 1 })
      invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      _self._p_reviewPcWork(work, 'preparing')
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}

export function _m_stagePcActionWord(_self: AuthorityOriginalCurrentAid, 
  motion: import('../AuthorityOriginalPcMotion').default,
  world: AuthorityOriginalSpellWorld,
  token: import('../AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): boolean {
  const claim = (
    require('../AuthorityOriginalPcMotion') as typeof import('../AuthorityOriginalPcMotion')
  ).readAuthorityOriginalPcActionWordClaim(motion, world, _self, token, draft)
  check(!_self._p_pcTransitioning && !_self._p_restoreTransitioning, 'PC item-use word write is nonreentrant')
  _self._p_pcTransitioning = true
  try {
    const o = _self._p_scope()
    assertDraft.call(o.scripts.engine, draft)
    return draft.guard(() => {
      claim.review()
      _self._p_reviewPcLights()
      check(
        _self._p_pcState &&
          !_self._p_pcState.fidget &&
          !_self._p_pcState.stun &&
          !_self._p_pcState.death &&
          claim.content === _self._p_pcMotionContent,
        'actual PC item-use clip owner required',
      )
      assertOriginalPcMotionContentBindings(claim.content, {
        manager: o.manager,
        map: o.map,
        player: o.player,
        currentAid: _self,
      })
      if (_self._p_destroyed()) return false
      const work = _self._p_pcWork(
          draft,
          null,
          null,
          Object.freeze({ world: new WeakRef(world), motion: new WeakRef(motion), cell: claim.cell.key }),
        ),
        word = claim.word
      check(work.after.word === claim.previousWord, 'PC item-use word prefix changed')
      if (claim.operation === 'raw-frame' || claim.operation === 'semantic') {
        const actionMotion = ((word >>> 6) & 31) === 13 ? work.sourceActionMotion! : undefined
        check(!actionMotion || claim.vault, 'only the actual Vault callback can install Vault artwork')
        _self._p_reviewPcWord(word, undefined, undefined, undefined, undefined, undefined, actionMotion)
        if (claim.operation === 'raw-frame') {
          const prior = claim.previousWord,
            kind = (prior >>> 6) & 31
          check(kind === 1 || kind === 6 || (kind === 13 && claim.vault), 'actual PC raw movement gait required')
          const count =
              kind === 13
                ? readOriginalPcVaultArt(claim.content, prior).framesPerRotation
                : readOriginalPcMotionClip(claim.content, kind === 1 ? 'walk' : 'run', (prior & 1) as 0 | 1).motions[
                    (prior >>> 11) & 7
                  ]!.length,
            next = (((prior >>> 14) & 31) + 1) % count
          check(word === ((prior & ~0x7c000) | (next << 14)) >>> 0, 'PC raw frame must follow its genuine clip')
        }
        work.after = Object.freeze({
          word,
          revision: work.before.revision + 1,
          ...(actionMotion ? { actionMotion } : {}),
        })
        if (claim.operation === 'semantic') invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
      } else {
        check(word === work.after.word, 'PC frame invalidation must follow its actual word')
        if (claim.operation === 'position-sync')
          synchronizedPositionLights.call(o.pcCurrentAid!.lights, o.player, draft)
        else if (claim.operation === 'offset-invalidate' || claim.operation === 'position-invalidate')
          invalidatePosition.call(o.pcCurrentAid!.lights, o.player, draft)
        else {
          check(claim.operation === 'frame-invalidate', 'actual PC native invalidation required')
          invalidateWord.call(o.pcCurrentAid!.lights, o.player, draft)
        }
      }
      claim.review()
      _self._p_reviewPcWork(work, 'preparing')
      return true
    })
  } finally {
    _self._p_pcTransitioning = false
  }
}
