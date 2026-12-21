// SPDX-License-Identifier: GPL-3.0-or-later
import { readOriginalPcAttackArt } from './OriginalPcMotionContent'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalActorAnimation from './AuthorityOriginalActorAnimation'
import type { OriginalActorAnimationNativeWordProof } from './AuthorityOriginalActorAnimation'
import { types } from 'node:util'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
const aidOwnedRegistry = readOwnedRegistryGenerationMetadata,
  aidOwnedProperty = readOwnedRegistryProperty,
  aidOwnedGet = registryMapGet
import Manager from '../../shared/entity/Manager'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Flags from '../../shared/Flags'
import GameMap from '../../shared/map/GameMap'
import ScriptEngine, { type ScriptNativePlanningState } from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityOriginalAttackCallback } from './AuthorityOriginalAttackPayload'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityObjectLights from './AuthorityObjectLights'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import AuthorityOriginalNpcMotion, { assertAuthorityOriginalNpcMotionBindings } from './AuthorityOriginalNpcMotion'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import { readAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'
import AuthorityResources, { readAuthorityResourceActor, readAuthorityResourceRevision } from './AuthorityResources'
import {
  assertOriginalObjectLightContent,
  assertOriginalObjectLightOwnerSource,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from './OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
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
} from './OriginalPcMotionContent'
import AuthorityOriginalSourceRestoreGeneration, {
  readAuthorityOriginalSourceRestore,
  type AuthorityOriginalSourceRestoreOwners,
  type PreparedAuthorityOriginalSourceBinding,
} from './AuthorityOriginalSourceRestore'

import {
  createAuthorityRawPlanningData as planningRawCreate,
  readAuthorityRawPlanningOwn as planningRawOwn,
  readAuthorityRawPlanningField as planningRawField,
  assertAuthorityRawPlanningData as planningRawAssert,
  disposeAuthorityRawPlanningData as planningRawDispose,
  pinAuthorityRawPlanningAccessor as planningRawAccessor,
  type AuthorityRawPlanningData as PlanningRaw,
} from './AuthorityRawPlanningData'
import {
  NpcMotionMap,
  allocation,
  check,
  epoch,
  fail,
  mapManager,
  npcMotionGet,
  object,
  planningDescriptor,
  planningEach,
  planningGet,
  planningStates,
  releasePlanningState,
  same,
  selectedLights,
  selectors,
  targetPath,
  type AidField,
  type AidNode,
  type AidRestore,
  type AttackNativeBinding,
  type AttackPlanningSupplement,
  type AuthorityOriginalCurrentAidAttackPlanningState,
  type AuthorityOriginalCurrentAidOptions,
  type AuthorityOriginalCurrentAidPcPlanningState,
  type AuthorityOriginalCurrentAidPlanningBindings,
  type AuthorityOriginalCurrentAidPlanningState,
  type AuthorityOriginalCurrentAidPresentation,
  type Binding,
  type NpcMotionBinding,
  type OriginalPcCurrentAidSnapshot,
  type PcActionMotionBinding,
  type PcAidDraft,
  type PcAidState,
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
  type PresentationBinding,
} from './current-aid/support'
import {
  _m_captureAttackPlanningState as _captureAttackPlanningStateImpl,
  _m_capturePcPlanningState as _capturePcPlanningStateImpl,
  _m_assertPcPlanningState as _assertPcPlanningStateImpl,
  _m__p_capturePlanningState as __p_capturePlanningStateImpl,
  _m_assertAttackPlanningState as _assertAttackPlanningStateImpl,
  _m_assertAttackPlanningBeforeEngineUndo as _assertAttackPlanningBeforeEngineUndoImpl,
  _m__p_assertPlanningState as __p_assertPlanningStateImpl,
  _m__p_review as __p_reviewImpl,
  _m__p_reviewPcWord as __p_reviewPcWordImpl,
  _m_bindPcMotionContent as _bindPcMotionContentImpl,
  _m_bindNpcMotion as _bindNpcMotionImpl,
  _m_bindActorAnimation as _bindActorAnimationImpl,
  _m_bindAttackNative as _bindAttackNativeImpl,
  _m__p_attackState as __p_attackStateImpl,
  _m__p_reviewCaptured as __p_reviewCapturedImpl,
  _m__p_reviewPcMap as __p_reviewPcMapImpl,
  _m_preparePcMapPlacement as _preparePcMapPlacementImpl,
  _m_readCurrentAid as _readCurrentAidImpl,
  _m_readAppliedRegistrationPcWord as _readAppliedRegistrationPcWordImpl,
  _m__p_readCurrentAid as __p_readCurrentAidImpl,
  _m_peekCurrentAid as _peekCurrentAidImpl,
  _m__p_pcWork as __p_pcWorkImpl,
  _m__p_pcReceipt as __p_pcReceiptImpl,
  _m__p_pcReceiptStep as __p_pcReceiptStepImpl,
  _m_stageSourcePcStrike as _stageSourcePcStrikeImpl,
  _m_sourcePcStrikeFrame as _sourcePcStrikeFrameImpl,
  _m_stagePcStandDirection as _stagePcStandDirectionImpl,
  _m_stagePcMotionFrame as _stagePcMotionFrameImpl,
  _m_stagePcActionWord as _stagePcActionWordImpl,
} from './current-aid/methods-1'
import {
  _m_stageSourcePcCombatStand as _stageSourcePcCombatStandImpl,
  _m_stageSourcePcCombatExit as _stageSourcePcCombatExitImpl,
  _m_stageSourcePcCombatCommand as _stageSourcePcCombatCommandImpl,
  _m_sourcePcCombatCommandWork as _sourcePcCombatCommandWorkImpl,
  _m_sourcePcCombatExitWork as _sourcePcCombatExitWorkImpl,
  _m_nativePcCombatExitBody as _nativePcCombatExitBodyImpl,
  _m__p_sourcePcWork as __p_sourcePcWorkImpl,
  _m__p_stagePcFidget as __p_stagePcFidgetImpl,
  _m_stageSourcePcKnockdown as _stageSourcePcKnockdownImpl,
  _m_sourcePcKnockdownWork as _sourcePcKnockdownWorkImpl,
  _m_sourcePcKnockdownFrame as _sourcePcKnockdownFrameImpl,
  _m_stageSourcePcStun as _stageSourcePcStunImpl,
  _m_stageSourcePcDeathHandoff as _stageSourcePcDeathHandoffImpl,
  _m_stageSourcePcDeath as _stageSourcePcDeathImpl,
  _m_sourcePcDeathFrame as _sourcePcDeathFrameImpl,
  _m_sourcePcStunFrame as _sourcePcStunFrameImpl,
  _m_sourcePcStandFrame as _sourcePcStandFrameImpl,
  _m_sourcePcFidgetWork as _sourcePcFidgetWorkImpl,
  _m_preparePcCurrentAidFinalizedWorld as _preparePcCurrentAidFinalizedWorldImpl,
  _m__p_pcWorld as __p_pcWorldImpl,
  _m_pcCurrentAidSnapshot as _pcCurrentAidSnapshotImpl,
  _m_sourcePcStationaryState as _sourcePcStationaryStateImpl,
  _m_sourcePcFatigueAidState as _sourcePcFatigueAidStateImpl,
  _m_nativePcAidState as _nativePcAidStateImpl,
  _m_nativePcDeathAidState as _nativePcDeathAidStateImpl,
  _m_nativePcAidRestoreState as _nativePcAidRestoreStateImpl,
  _m_readPresentation as _readPresentationImpl,
  _m_prepareRestoreBinding as _prepareRestoreBindingImpl,
  _m__p_restoreStep as __p_restoreStepImpl,
  _m__p_restoreOperation as __p_restoreOperationImpl,
  _m_dispose as _disposeImpl,
} from './current-aid/methods-2'
export {
  readOriginalPcCurrentAidSnapshot,
  type AuthorityOriginalCurrentAidAttackPlanningState,
  type AuthorityOriginalCurrentAidOptions,
  type AuthorityOriginalCurrentAidPcPlanningState,
  type AuthorityOriginalCurrentAidPlanningBindings,
  type AuthorityOriginalCurrentAidPlanningState,
  type AuthorityOriginalCurrentAidPresentation,
  type OriginalPcCurrentAidSnapshot,
} from './current-aid/support'

export default class AuthorityOriginalCurrentAid {
  _p_planningCaps = new Set<object>()
  _p_planningEngine: ScriptEngine | null = null
  readonly profile: 'unchanged-source-controlled-current-aid-v1' | 'selected-source-pc16086-current-aid-v1'
  _p_options: AuthorityOriginalCurrentAidOptions | null
  _p_fields: AidField[] = []
  _p_nodes: { object: object; prototype: object | null }[] = []
  _p_bindings: Binding[] = []
  _p_presentations = new Map<AuthorityEntity, PresentationBinding>()
  _p_resourceEpoch: string
  _p_generation = Object.freeze({})
  _p_restore: AidRestore | null = null
  _p_restoreTransitioning = false
  _p_restoreReservation: object | null = null
  _p_activeReads = 0
  _p_retiredRestores = new WeakSet<object>()
  _p_pendingReads = new Set<object>()
  _p_pendingReadDrafts = new WeakMap<object, WeakRef<ScriptTransactionDraft>>()
  _p_drafts = new WeakSet<ScriptTransactionDraft>()
  _p_pcState: PcAidState | null = null
  _p_pcMap: PcMapBinding | null = null
  _p_pcPlacementTransitioning = false
  _p_pcDrafts = new WeakMap<ScriptTransactionDraft, PcAidDraft>()
  _p_pcPending: PcAidDraft | null = null
  _p_pcTransitioning = false
  _p_pcMotionContent: OriginalPcMotionContent | null = null
  _p_actorAnimations = new Map<AuthorityEntity, AuthorityOriginalActorAnimation>()
  _p_attackNatives = new NpcMotionMap<AuthorityEntity, AttackNativeBinding>()
  _p_npcMotions = new NpcMotionMap<AuthorityEntity, NpcMotionBinding>()
  constructor(options: AuthorityOriginalCurrentAidOptions) {
    this.profile = options.pcCurrentAid
      ? 'selected-source-pc16086-current-aid-v1'
      : 'unchanged-source-controlled-current-aid-v1'
    check(
      options.manager instanceof Manager &&
        !types.isProxy(options.manager) &&
        options.player instanceof Entity &&
        !types.isProxy(options.player),
      'actual Manager/player allocation required',
    )
    assertOriginalObjectLightContent(options.content)
    check(
      options.player.id === '0' && options.player.base.type === 'Pc' && options.player.base.prototype === 16086,
      'controlled source PC16086 required',
    )
    this._p_options = Object.freeze({
      ...options,
      ...(options.pcCurrentAid ? { pcCurrentAid: Object.freeze({ ...options.pcCurrentAid }) } : {}),
    })
    const o = this._p_options,
      candidates = o.content.owners.filter(row => row.kind === 'controlled-prototype' && row.prototypeId === 16086)
    check(candidates.length === 1 && candidates[0]!.mapId === o.map.id, 'one exact controlled source owner required')
    const fields = new Map<object, Set<PropertyKey>>(),
      nodes = new Set<object>(),
      nativeMap = o.map instanceof GameMap
    // Admission knows these loader-created nodes. Never follow a replacement
    // object during a later review, even when it is another same-shaped Proxy.
    const inspect = (value: object, key: PropertyKey, depth = 0): void => {
      check(
        depth <= 16 && this._p_fields.length < 4096 && this._p_nodes.length < 256,
        'bounded visual inheritance required',
      )
      if (!nodes.has(value)) {
        nodes.add(value)
        this._p_nodes.push({ object: value, prototype: Object.getPrototypeOf(value) })
      }
      let keys = fields.get(value)
      if (!keys) {
        keys = new Set()
        fields.set(value, keys)
      }
      if (keys.has(key)) return
      keys.add(key)
      const ownedRegistry = key === 'entities' && !types.isProxy(value) ? aidOwnedProperty(value, key) : null
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      check(
        ownedRegistry ||
          !descriptor ||
          Object.hasOwn(descriptor, 'value') ||
          (nativeMap && value === GameMap.prototype && key === 'entityManager' && same(descriptor, mapManager)),
        'loader selector accessors unsupported',
      )
      this._p_fields.push({ object: value, key, descriptor, ownedRegistry: ownedRegistry ?? undefined })
      const inherited = Object.getPrototypeOf(value)
      if (inherited) inspect(inherited, key, depth + 1)
      if (key !== '_prototype') inspect(value, '_prototype', depth + 1)
      const edge = Object.getOwnPropertyDescriptor(value, '_prototype')
      if (edge?.value && typeof edge.value === 'object') inspect(edge.value, key, depth + 1)
    }
    const pin = (value: object, key: PropertyKey): unknown => {
      inspect(value, key)
      return Reflect.get(value, key)
    }
    for (const key of ['entities', 'prototypes', 'gameEngine'] as const) pin(o.manager, key)
    pin(o.manager.entities, 'get')
    pin(o.manager.prototypes, 'get')
    for (const key of ['id', 'authorityWorld'] as const) pin(o.map, key)
    if (nativeMap) {
      // The one admitted accessor is the exact real GameMap getter. Its known
      // body reads only these captured data edges. This owner's tail does not
      // resolve it directly; the genuine Scripts reader can use that exact
      // getter after these checks. Unknown/instance/subclass getters fail.
      inspect(o.map, 'entityManager')
      const world = pin(o.map, 'world')
      object(world)
      check(pin(world, 'entityManager') === o.manager, 'GameMap world manager differs')
    } else check(pin(o.map, 'entityManager') === o.manager, 'map manager differs')
    if (o.map.authorityWorld) {
      pin(o.map.authorityWorld, 'maps')
      pin(o.map.authorityWorld.maps, 'values')
    }
    for (const key of ['engine', 'bindingMap', 'fixedObjects', 'disposed'] as const) pin(o.scripts, key)
    pin(o.scripts.engine, 'disposed')
    const capture = (actor: AuthorityEntity, owner: OriginalObjectLightOwner, profile: Binding['profile']): void => {
      assertOriginalObjectLightOwnerSource(owner, actor as unknown as Entity, o.manager)
      const prototype = Map.prototype.get.call(o.manager.prototypes, String(owner.prototypeId)) as Entity | undefined
      check(prototype, 'canonical source prototype required')
      const lease = allocation.call(o.manager, actor as unknown as Entity)
      for (const key of ['id', 'sourcePath', 'manager', 'map', 'base', 'visual', 'prototype'] as const) pin(actor, key)
      pin(prototype, 'manager')
      if (profile === 'original-npc82-68')
        for (const key of ['critter', 'npc', 'spell'] as const) {
          pin(actor, key)
          pin(prototype, key)
        }
      const base = pin(actor, 'base'),
        visual = pin(actor, 'visual'),
        canonicalVisual = pin(prototype, 'visual'),
        canonicalBase = pin(prototype, 'base')
      object(base)
      object(visual)
      object(canonicalVisual)
      object(canonicalBase)
      pin(base, 'type')
      pin(base, 'prototype')
      pin(visual, 'getCurrent')
      pin(canonicalVisual, 'getCurrent')
      pin(canonicalBase, 'type')
      pin(canonicalBase, 'prototype')
      const classes = pin(visual, 'classes'),
        canonicalClasses = pin(canonicalVisual, 'classes')
      object(classes)
      object(canonicalClasses)
      const current = pin(classes, 'current'),
        canonical = pin(canonicalClasses, 'current')
      object(current)
      object(canonical)
      const expected = owner.converted.currentArt
      if (profile === 'original-pc64') {
        // Preserve every controlled-PC comparison, including its canonical ART.
        check(
          expected &&
            expected.type === 'Critter' &&
            expected.artIdentityVersion === 1 &&
            expected.resourcePath === undefined &&
            Object.hasOwn(expected, 'rawId') &&
            expected.rawId === owner.currentAid &&
            owner.currentAid >>> 28 === 2,
          'retained exact source CURRENT_AID and dynamic Critter selectors required',
        )
        for (const key of selectors) {
          check(pin(current, key) === expected[key], 'current source visual selector differs: ' + key)
          check(pin(canonical, key) === expected[key], 'canonical source visual selector differs: ' + key)
        }
      } else {
        check(
          expected &&
            expected.type === 'UniqueNpc' &&
            expected.name === 'GnomeVillager' &&
            expected.artIdentityVersion === 1 &&
            expected.rawId === 0xd0302000 &&
            owner.currentAid === 0xd0302000 &&
            expected.resourcePath === undefined &&
            expected.shield === 'None' &&
            expected.weapon === 'Unarmed' &&
            expected.animation === 'Stand' &&
            expected.stage === 'South' &&
            expected.frame === 0 &&
            expected.variant === 0,
          'selected source NPC17190 CURRENT_AID/UniqueNpc selectors required',
        )
        // The actual MOB owns a UniqueNpc AID while its genuine PRO is Critter.
        // Pin both complete known selector graphs, without inventing equality or
        // requiring irrelevant inherited Critter race/armor fields to vanish.
        for (const key of [...selectors, 'name'] as const) {
          pin(current, key)
          pin(canonical, key)
        }
        for (const key of [
          'type',
          'artIdentityVersion',
          'rawId',
          'resourcePath',
          'name',
          'shield',
          'weapon',
          'animation',
          'stage',
          'frame',
          'variant',
        ] as const) {
          check(Reflect.get(current, key) === expected[key], 'current source target selector differs: ' + key)
        }
      }
      const render = pin(visual, 'render'),
        canonicalRender = pin(canonicalVisual, 'render'),
        flags = pin(base, 'flags')
      object(render)
      object(canonicalRender)
      pin(render, 'scale')
      pin(canonicalRender, 'scale')
      check(flags instanceof Flags, 'current genuine source Flags required')
      const storage = pin(flags, '_set')
      check(types.isSet(storage) && !types.isProxy(storage), 'current genuine source flag Set required')
      // Terrain refresh/restore may legitimately add an own boolean. Only its
      // inherited descriptor chain is fixed; reads inspect own DATA first.
      const actorPrototype = Object.getPrototypeOf(actor)
      if (actorPrototype) inspect(actorPrototype, 'terrainWading')
      this._p_presentations.set(actor, { render, nativeScale: owner.blitScale, storage: storage as Set<string> })
      this._p_bindings.push(Object.freeze({ actor, owner, prototype, lease, raw: owner.currentAid, profile }))
    }
    capture(o.player, candidates[0]!, 'original-pc64')
    if (o.target !== undefined) {
      check(
        !types.isProxy(o.target) &&
          o.target instanceof Entity &&
          o.target !== o.player &&
          o.target.manager === o.manager &&
          o.target.map === o.map &&
          o.target.base.type === 'Npc' &&
          o.target.base.prototype === 17190 &&
          o.target.sourcePath === targetPath,
        'exact source NPC17190 target allocation required',
      )
      const owner = o.content.owners.find(row => row.sourcePath === targetPath)
      check(
        owner &&
          owner.kind === 'source' &&
          owner.type === 'Npc' &&
          owner.typeId === 16 &&
          owner.prototypeId === 17190 &&
          owner.mapId === o.map.id &&
          owner.join === 'verified-ground-source' &&
          owner.converted.prototype !== null,
        'selected source NPC requires genuine GroundSources converted PRO witness',
      )
      capture(o.target, owner, 'original-npc82-68')
    }
    const prefix = readAuthorityResourceRevision(o.resources)
    this._p_resourceEpoch = epoch(prefix)
    this._p_review()
    for (const binding of this._p_bindings) {
      check(
        readAuthorityResourceActor(o.resources, binding.actor).profile === binding.profile,
        binding.profile === 'original-pc64'
          ? 'genuine source PC resource profile required'
          : 'genuine source NPC resource profile required',
      )
      this._p_review()
    }
    check(readAuthorityResourceRevision(o.resources) === prefix, 'resource provider changed the admitted prefix')
    if (o.pcCurrentAid) {
      check(
        o.pcCurrentAid.profile === 'selected-source-pc16086-current-aid-v1' && this._p_bindings[0]!.raw === 0x28002000,
        'selected source PC writer profile required',
      )
      this._p_pcState = Object.freeze({ word: 0x28002000, revision: 0 })
      this._p_reviewPcLights()
    }
    const planningEngine = planningDescriptor(o.scripts, 'engine')
    check(
      planningEngine &&
        Object.hasOwn(planningEngine, 'value') &&
        planningEngine.value instanceof ScriptEngine &&
        !types.isProxy(planningEngine.value),
      'genuine planning Engine DATA identity required',
    )
    check(
      readAuthorityScriptsBindingMap(o.scripts, o.player) === o.map &&
        planningDescriptor(o.scripts, 'engine')?.value === planningEngine.value,
      'planning Engine changed after genuine Script binding review',
    )
    this._p_planningEngine = planningEngine.value
  }

  /** Callback-free after the genuine full CurrentAid/source review. */
  capturePlanningState(
    expected: AuthorityOriginalCurrentAidPlanningBindings,
    draft: ScriptTransactionDraft,
  ): AuthorityOriginalCurrentAidPlanningState {
    check(
      this._p_actorAnimations.size === 0 && this._p_attackNatives.size === 0,
      'registered actor word providers require a genuine planning supplement',
    )
    return this._p_capturePlanningState(expected, draft, null) as AuthorityOriginalCurrentAidPlanningState
  }
  /** Distinct defining-owner branch. No ordinary Motion/Run policy is borrowed;
   * only the actual currently executing Native capture can select this row. */
  captureAttackPlanningState(native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return _captureAttackPlanningStateImpl(this, native, capture, draft)
  }
  /** The PC owns this image. The selected NPC contributes only its immutable
   * observed pose/word; it supplies no request, callback, input or search grant.
   * Concurrent mutations of that peer expire the reservation. */
  capturePcPlanningState(world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft) {
    return _capturePcPlanningStateImpl(this, world, parent, draft)
  }
  assertPcPlanningState(cap: AuthorityOriginalCurrentAidPcPlanningState, world: AuthorityOriginalSpellWorld, parent: AuthorityEntity, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') {
    return _assertPcPlanningStateImpl(this, cap, world, parent, draft, phase)
  }
  _p_capturePlanningState(expected: AuthorityOriginalCurrentAidPlanningBindings, draft: ScriptTransactionDraft, attack: AttackPlanningSupplement | null, pc: PcPlanningSupplement | null = null) {
    return __p_capturePlanningStateImpl(this, expected, draft, attack, pc)
  }
  assertPlanningState(
    cap: AuthorityOriginalCurrentAidPlanningState,
    draft: ScriptTransactionDraft,
    phase: 'pre-motion' | 'outer-undo',
  ): void {
    const state = planningGet.call(planningStates, cap) as PlanningState | undefined
    check(!state?.attack && !state?.pc, 'ordinary artwork planning cannot consume an actor supplement')
    this._p_assertPlanningState(cap, draft, phase)
  }
  assertAttackPlanningState(cap: AuthorityOriginalCurrentAidAttackPlanningState, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo') {
    return _assertAttackPlanningStateImpl(this, cap, native, capture, draft, phase)
  }
  /** Inner world undo precedes restoration of Engine.state. This authenticates
   * the actual rewound Native Work and retained execution, not a Script state
   * verdict. Normal planning must still use the full assertion above. */
  assertAttackPlanningBeforeEngineUndo(cap: AuthorityOriginalCurrentAidAttackPlanningState, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, draft: ScriptTransactionDraft) {
    return _assertAttackPlanningBeforeEngineUndoImpl(this, cap, native, capture, draft)
  }
  planningCaptureCount(): number {
    return this._p_planningCaps.size
  }
  _p_assertPlanningState(cap: PlanningCapture, draft: ScriptTransactionDraft, phase: 'pre-motion' | 'outer-undo', fullScript = true) {
    return __p_assertPlanningStateImpl(this, cap, draft, phase, fullScript)
  }
  _p_releasePlanningStates(): void {
    planningEach.call(this._p_planningCaps, (cap: object) => releasePlanningState(cap as PlanningCapture))
  }
  _p_scope(): AuthorityOriginalCurrentAidOptions {
    check(this._p_options, 'world owner disposed')
    return this._p_options
  }
  _p_review() {
    return __p_reviewImpl(this)
  }
  _p_reviewPcWord(word: number, fidget?: PcFidgetBinding, stun?: PcStunBinding, death?: PcDeathBinding, strike?: PcStrikeBinding, knockdown?: PcKnockdownBinding, actionMotion?: PcActionMotionBinding) {
    return __p_reviewPcWordImpl(this, word, fidget, stun, death, strike, knockdown, actionMotion)
  }
  /** Trusted host composition, once per private writer. The content's private
   * binding proves this exact source world; a clip-shaped DTO cannot bind it. */
  bindPcMotionContent(content: OriginalPcMotionContent) {
    return _bindPcMotionContentImpl(this, content)
  }
  /** Explicit same-world delegate. The NPC owner authenticates its source,
   * private word, Resource epoch and genuine reference allocation itself. */
  bindNpcMotion(motion: AuthorityOriginalNpcMotion, actor: AuthorityEntity, references: AuthorityRuntimeReferences) {
    return _bindNpcMotionImpl(this, motion, actor, references)
  }
  bindActorAnimation(owner: AuthorityOriginalActorAnimation, actor: AuthorityEntity, references: AuthorityRuntimeReferences) {
    return _bindActorAnimationImpl(this, owner, actor, references)
  }
  /** Exclusive delegate to the genuine paired Native state, not another word
   * store. No setter/value/callback is accepted by this enrollment. */
  bindAttackNative(native: AuthorityOriginalAttackNative, world: AuthorityOriginalSpellWorld, actor: AuthorityEntity, references: AuthorityRuntimeReferences) {
    return _bindAttackNativeImpl(this, native, world, actor, references)
  }
  _p_attackState(binding: AttackNativeBinding, draft: ScriptTransactionDraft | undefined, passive: boolean) {
    return __p_attackStateImpl(this, binding, draft, passive)
  }
  _p_reviewCaptured(fields: readonly AidField[], nodes: readonly AidNode[], resourceEpoch: string, pcMap = this._p_pcMap) {
    return __p_reviewCapturedImpl(this, fields, nodes, resourceEpoch, pcMap)
  }
  _p_reviewPcMap(binding: PcMapBinding) {
    return __p_reviewPcMapImpl(this, binding)
  }
  /** The geometry retained by this owner. Callers still review their live
   * actor, registry and word separately. */
  pcPlacementMap(actor: AuthorityEntity): AuthorityMap {
    const o = this._p_scope()
    check(actor === o.player, 'current AID map requires its actual controlled PC')
    return this._p_pcMap?.map ?? o.map
  }
  /** Keep the source PRO and NPC bindings while the controlled actor moves.
   * Only a genuine physical placement can replace the PC's captured map edge. */
  preparePcMapPlacement(placement: PreparedPartyPlacement) {
    return _preparePcMapPlacementImpl(this, placement)
  }
  /** Defining private tuple/liveness only. No Source/current-word/Resource
   * supplier, saved phase permission or draft/read receipt is produced. */
  assertMetadata(expectedResources?: AuthorityResources): void {
    const o = this._p_scope()
    check(expectedResources === undefined || o.resources === expectedResources, 'source resource owner differs')
  }
  assertCurrent(expectedResources?: AuthorityResources): void {
    check(
      expectedResources === undefined || this._p_scope().resources === expectedResources,
      'source resource owner differs',
    )
    this._p_review()
  }
  readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _readCurrentAidImpl(this, actor, draft)
  }
  /** Same-epoch private projection only, joined to this owner's exact applied
   * registration. Public entry reads remain quarantined until publication. */
  readAppliedRegistrationPcWord(generation: AuthorityOriginalSourceRestoreGeneration, actor: AuthorityEntity) {
    return _readAppliedRegistrationPcWordImpl(this, generation, actor)
  }
  _p_readCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return __p_readCurrentAidImpl(this, actor, draft)
  }

  /** Callback-free current-word fence AFTER an earlier full actor/input read.
   * This invokes no Resource actor, Social/Campaign or progression provider and
   * mints no draft/read receipt. Immutable source descriptors, allocation and
   * Resource epoch are still reviewed by the captured genuine owner. */
  /** Ground has its own allocation/restore-generation fence. Its canonical
   * provider needs only this immutable COMMITTED scalar, including while the
   * full AID reader is quarantined. Never exposes a pending draft word, binding,
   * Source read receipt or writer. Ordinary peekCurrentAid remains quarantined. */
  committedPcGroundWord(actor: AuthorityEntity): number | null {
    const o = this._p_options
    check(o, 'world owner disposed')
    return actor === o.player && this._p_pcState ? this._p_pcState.word : null
  }
  peekCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft) {
    return _peekCurrentAidImpl(this, actor, draft)
  }
  /** Optional read of an already registered word owner. Absence grants no
   * binding or writer and must not be turned into a fabricated current AID. */
  peekRegisteredCurrentAid(actor: AuthorityEntity, draft?: ScriptTransactionDraft): number | null {
    this._p_scope()
    if (
      !npcMotionGet.call(this._p_attackNatives, actor) &&
      !this._p_actorAnimations.has(actor) &&
      !npcMotionGet.call(this._p_npcMotions, actor) &&
      !this._p_bindings.some(row => row.actor === actor)
    )
      return null
    return Reflect.apply(currentAidPeek, this, [actor, draft])
  }
  _p_reviewPcLights(): void {
    const o = this._p_scope(),
      pc = o.pcCurrentAid
    check(pc && this._p_pcState, 'PC current AID writer is not enabled')
    selectedLights.call(pc.lights, o.content, o.manager, pc.maps, o.player, o.scripts, [o.player])
    this._p_review()
  }
  _p_destroyed(): boolean {
    const o = this._p_scope(),
      binding = this._p_presentations.get(o.player)
    check(binding, 'controlled PC source flags unavailable')
    return Set.prototype.has.call(binding.storage, 'Destroyed')
  }
  _p_reviewPcWork(work: PcAidDraft, phase: 'preparing' | 'sealed' | 'applied'): void {
    this._p_reviewPcLights()
    check(
      this._p_pcPending === work &&
        work.phase === phase &&
        this._p_generation === work.generation &&
        this._p_pcState === (phase === 'applied' ? work.after : work.before) &&
        this._p_destroyed() === work.destroyed,
      'PC current AID candidate was superseded',
    )
  }
  _p_closePcWork(work: PcAidDraft, phase: 'published' | 'undone' | 'discarded'): void {
    work.phase = phase
    if (this._p_pcPending === work) this._p_pcPending = null
  }
  _p_pcWork(draft: ScriptTransactionDraft, sourceCombat: PcCombatBinding | null = null, sourceFidget: PcFidgetBinding | null = null, sourceActionMotion: PcActionMotionBinding | null = null, sourceStun: PcStunBinding | null = null, sourceDeath: PcDeathBinding | null = null, sourceCombatExit: PcCombatExitBinding | null = null, sourceCombatCommand: PcCombatCommandBinding | null = null, sourceStrike: PcStrikeBinding | null = null, sourceKnockdown: PcKnockdownBinding | null = null) {
    return __p_pcWorkImpl(this, draft, sourceCombat, sourceFidget, sourceActionMotion, sourceStun, sourceDeath, sourceCombatExit, sourceCombatCommand, sourceStrike, sourceKnockdown)
  }
  _p_pcReceipt(work: PcAidDraft, operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_pcReceiptImpl(this, work, operation)
  }
  _p_pcReceiptStep(work: PcAidDraft, operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_pcReceiptStepImpl(this, work, operation)
  }
  /** Only a genuine PC attack callback or its separate external reverse-cleanup
   * invocation can mint this semantic word. No selected NPC event is borrowed. */
  stageSourcePcStrike(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcStrikeImpl(this, world, token, draft)
  }
  sourcePcStrikeWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this._p_pcDrafts.get(draft),
      binding = work?.sourceStrike
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this._p_scope().player, 'foreign PC strike Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC strike Work retired')
    this._p_reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  sourcePcStrikeFrame(actor: AuthorityEntity, current: number) {
    return _sourcePcStrikeFrameImpl(this, actor, current)
  }
  /** Native42E9B0/502930/502C40 +43EB30, selected PC Stand.
   * No raw-word input: standing animation0/frame0 and body/equipment come from
   * the authentic current PC word. Direct setter invalidates even an equal word.
   * 43F710's post-set tail exits for PC type15 before portal-only delegates. */
  stagePcStandDirection(direction: number, draft: ScriptTransactionDraft) {
    return _stagePcStandDirectionImpl(this, direction, draft)
  }
  /** Native ordinary critter semantic setters. Body stays source-bound and
   * weapon selection stays with the current word; animation/frame are bounded
   * by this world's actual ART, including its verified visual fallback.
   * This is a host operation, not raw-word or clip-shaped DTO authority. */
  stagePcMotionFrame(content: OriginalPcMotionContent, gait: 'walk' | 'run', direction: number, frame: number, draft: ScriptTransactionDraft) {
    return _stagePcMotionFrameImpl(this, content, gait, direction, frame, draft)
  }
  /** Actual common61 invocation only.43F7F0's raw store performs no semantic
   * invalidation; its offset/frame tails arrive as distinct scoped operations. */
  stagePcActionWord(motion: import('./AuthorityOriginalPcMotion').default, world: AuthorityOriginalSpellWorld, token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep, draft: ScriptTransactionDraft) {
    return _stagePcActionWordImpl(this, motion, world, token, draft)
  }
  /** Only the defining Source World can lend this transient semantic write
   * claim. Content, a raw word or an unrelated gait draft is not permission. */
  stageSourcePcCombatStand(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, token: AuthorityOriginalAttackCallback, draft: ScriptTransactionDraft) {
    return _stageSourcePcCombatStandImpl(this, world, native, token, draft)
  }
  /** Only the actual4B3F80 invocation may install its ordered exit words.
   * It may subsequently compose its real goal2 cleanup in this same receipt. */
  stageSourcePcCombatExit(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcCombatExitImpl(this, world, native, token, draft)
  }
  /** The World owns this actual player command. No NPC Native, raw AID or
   * caller-supplied inventory answer can authorize its two native installs. */
  stageSourcePcCombatCommand(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcCombatCommandImpl(this, world, token, draft)
  }
  sourcePcCombatCommandWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _sourcePcCombatCommandWorkImpl(this, world, draft)
  }
  sourcePcCombatExitWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _sourcePcCombatExitWorkImpl(this, world, draft)
  }
  /** Read-only committed body during this exact exit. Ordinary Native reads
   * remain quarantined while its two word installs are pending. */
  nativePcCombatExitBody(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative, token: object, draft: ScriptTransactionDraft) {
    return _nativePcCombatExitBodyImpl(this, world, native, token, draft)
  }
  _p_sourcePcWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft, native?: AuthorityOriginalAttackNative) {
    return __p_sourcePcWorkImpl(this, world, draft, native)
  }
  sourcePcCombatWork(
    world: AuthorityOriginalSpellWorld,
    native: AuthorityOriginalAttackNative,
    draft: ScriptTransactionDraft,
  ): Readonly<{ beforeWord: number; afterWord: number }> | undefined {
    const work = this._p_sourcePcWork(world, draft, native)
    return work ? Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word }) : undefined
  }
  /**43EB30 reached by actual PC goal2 begin. This semantic reset obtains its
   * word from the defining World/current callback; no raw caller word or NPC
   * mutation capability is accepted. Equal-word installation still invalidates. */
  stageSourcePcFidgetReset(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft): boolean {
    return this._p_stagePcFidget(world, token, draft, 'reset')
  }
  stageSourcePcFidgetAdvance(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this._p_stagePcFidget(world, token, draft, 'advance')
  }
  stageSourcePcFidgetCleanup(
    world: AuthorityOriginalSpellWorld,
    token: object,
    draft: ScriptTransactionDraft,
  ): boolean {
    return this._p_stagePcFidget(world, token, draft, 'cleanup')
  }
  _p_stagePcFidget(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft, operation: 'reset' | 'advance' | 'cleanup') {
    return __p_stagePcFidgetImpl(this, world, token, draft, operation)
  }
  /** Selected62/63 only. Neither death ART admission nor a copied cell grants writes. */
  stageSourcePcKnockdown(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcKnockdownImpl(this, world, token, draft)
  }
  sourcePcKnockdownWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _sourcePcKnockdownWorkImpl(this, world, draft)
  }
  sourcePcKnockdownFrame(actor: AuthorityEntity, current: number) {
    return _sourcePcKnockdownFrameImpl(this, actor, current)
  }
  /** Only the actual selected goal57 can reset, advance or clean up its AID.
   * Each write retains a distinct stun binding; ordinary movement cannot borrow
   * the captured asset or a copied cell token as permission. */
  stageSourcePcStun(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcStunImpl(this, world, token, draft)
  }
  /** The actual default-death constructor may adopt the unchanged fallen
   * body after retiring its old62 allocation. This is not an ART selection. */
  stageSourcePcDeathHandoff(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcDeathHandoffImpl(this, world, token, draft)
  }
  /** Only the genuine selected death31 callback can install its ART. The
   * retained private binding also owns the final pose after the slot is freed. */
  stageSourcePcDeath(world: AuthorityOriginalSpellWorld, token: object, draft: ScriptTransactionDraft) {
    return _stageSourcePcDeathImpl(this, world, token, draft)
  }
  sourcePcDeathFrame(actor: AuthorityEntity, current: number) {
    return _sourcePcDeathFrameImpl(this, actor, current)
  }
  sourcePcDeathWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this._p_pcDrafts.get(draft),
      binding = work?.sourceDeath
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this._p_scope().player, 'foreign PC death Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC death Work retired')
    this._p_reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  sourcePcStunFrame(actor: AuthorityEntity, current: number) {
    return _sourcePcStunFrameImpl(this, actor, current)
  }
  sourcePcStunWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    const work = this._p_pcDrafts.get(draft),
      binding = work?.sourceStun
    if (!work || !binding) return undefined
    check(binding.world.deref() === world && binding.actor.deref() === this._p_scope().player, 'foreign PC stun Work')
    check(work.phase === 'preparing' || work.phase === 'sealed' || work.phase === 'applied', 'PC stun Work retired')
    this._p_reviewPcWork(work, work.phase)
    return Object.freeze({ beforeWord: work.before.word, afterWord: work.after.word, cell: binding.cell })
  }
  /** Committed, privately authored Stand projection. Numeric frame admission
   * alone is never a write grant; nonzero words retain their fidget owner. */
  sourcePcStandFrame(actor: AuthorityEntity, current: number) {
    return _sourcePcStandFrameImpl(this, actor, current)
  }
  sourcePcFidgetWork(world: AuthorityOriginalSpellWorld, draft: ScriptTransactionDraft) {
    return _sourcePcFidgetWorkImpl(this, world, draft)
  }
  /** Consumed Source reads may follow only this exact owner-authored transition.
   * Ordinary direction/motion writes still invalidate the original read. */
  acceptsSourcePcCombatRead(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    observed: number,
    current: number,
  ): boolean {
    const exit = this.sourcePcCombatExitWork(world, draft)
    if (exit) return observed === exit.beforeWord && current === exit.afterWord
    const work = this._p_sourcePcWork(world, draft)
    return !!(work && work.phase === 'preparing' && observed === work.before.word && current === work.after.word)
  }
  /** The revoked draft is only an opaque private key; no public method runs. */
  hasPcCurrentAidOperations(draft: ScriptTransactionDraft): boolean {
    this._p_review()
    const work = this._p_pcDrafts.get(draft)
    if (!work) return false
    this._p_reviewPcWork(work, 'preparing')
    return true
  }
  preparePcCurrentAidFinalizedWorld(draft: ScriptTransactionDraft) {
    return _preparePcCurrentAidFinalizedWorldImpl(this, draft)
  }
  _p_pcWorld(work: PcAidDraft, operation: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_pcWorldImpl(this, work, operation)
  }
  pcCurrentAidSnapshot() {
    return _pcCurrentAidSnapshotImpl(this)
  }
  sourcePcStationaryState(world: AuthorityOriginalSpellWorld) {
    return _sourcePcStationaryStateImpl(this, world)
  }
  /** Read the real standalone player's fatigue body; this grants no writer. */
  sourcePcFatigueAidState(world: AuthorityOriginalSpellWorld) {
    return _sourcePcFatigueAidStateImpl(this, world)
  }
  nativePcAidState(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative) {
    return _nativePcAidStateImpl(this, world, native)
  }
  /** Observation for the separate death image, excluding fidget/stun state.
   * This does not recreate a death binding from saved DATA. */
  nativePcDeathAidState(world: AuthorityOriginalSpellWorld, native: AuthorityOriginalAttackNative | null) {
    return _nativePcDeathAidStateImpl(this, world, native)
  }
  nativePcAidRestoreState(world: AuthorityOriginalSpellWorld, generation: AuthorityOriginalSourceRestoreGeneration) {
    return _nativePcAidRestoreStateImpl(this, world, generation)
  }
  /** Native43B390 reads BLIT_SCALE field12; no sprite/pose percentage is
   * authority. Selected dry/unshrunk presentation is deliberately narrower
   * than the raw AID reader. Current terrain is its world-owned own-data bit. */
  readPresentation(actor: AuthorityEntity) {
    return _readPresentationImpl(this, actor)
  }
  /** Explicit selected same-allocation transition; no lazy epoch admission. */
  prepareRestoreBinding(generation: AuthorityOriginalSourceRestoreGeneration, pcImage?: unknown, native?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileRegistration
      readonly draft: ScriptTransactionDraft
    }, nativeCombat?: AuthorityOriginalSpellWorld, corpse?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly owner: import('./AuthorityOriginalPcCorpse').default
      readonly draft: ScriptTransactionDraft
    }, npcCorpse?: {
      readonly world: AuthorityOriginalSpellWorld
      readonly owner: import('./AuthorityOriginalNpcCorpse').default
      readonly draft: ScriptTransactionDraft
    }, stationaryWorld?: AuthorityOriginalSpellWorld) {
    return _prepareRestoreBindingImpl(this, generation, pcImage, native, nativeCombat, corpse, npcCorpse, stationaryWorld)
  }
  _p_restoreStep(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_restoreStepImpl(this, token, operation)
  }
  _p_restoreOperation(token: object, operation:
      | 'preflightApply'
      | 'apply'
      | 'preflightRollback'
      | 'rollback'
      | 'rollbackComplete'
      | 'publish'
      | 'discard') {
    return __p_restoreOperationImpl(this, token, operation)
  }
  dispose() {
    return _disposeImpl(this)
  }
}
// Consumers can retain these constructor-class methods instead of consulting
// mutable public instance properties at a later transaction phase.
export const currentAidRead = AuthorityOriginalCurrentAid.prototype.readCurrentAid
export const currentAidReview = AuthorityOriginalCurrentAid.prototype.assertCurrent
export function readAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return currentAidRead.call(owner, actor, draft)
}
export function assertAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  expectedResources?: AuthorityResources,
): void {
  currentAidReview.call(owner, expectedResources)
}

export const currentAidPresentation = AuthorityOriginalCurrentAid.prototype.readPresentation
export function readAuthorityOriginalCurrentAidPresentation(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): AuthorityOriginalCurrentAidPresentation {
  return currentAidPresentation.call(owner, actor)
}

export const currentAidPeek = AuthorityOriginalCurrentAid.prototype.peekCurrentAid
export const registeredCurrentAidPeek = AuthorityOriginalCurrentAid.prototype.peekRegisteredCurrentAid
export function peekAuthorityOriginalRegisteredCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number | null {
  return Reflect.apply(registeredCurrentAidPeek, owner, [actor, draft])
}
/** Final pure consistency fence, not a replacement for full actor admission. */
export function peekAuthorityOriginalCurrentAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
  draft?: ScriptTransactionDraft,
): number {
  return currentAidPeek.call(owner, actor, draft)
}

export const capturePlanningAid = AuthorityOriginalCurrentAid.prototype.capturePlanningState,
  assertPlanningAid = AuthorityOriginalCurrentAid.prototype.assertPlanningState
export function captureAuthorityOriginalCurrentAidPlanningState(
  owner: AuthorityOriginalCurrentAid,
  expected: AuthorityOriginalCurrentAidPlanningBindings,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidPlanningState {
  return capturePlanningAid.call(owner, expected, draft)
}
export function assertAuthorityOriginalCurrentAidPlanningState(
  cap: AuthorityOriginalCurrentAidPlanningState,
  owner: AuthorityOriginalCurrentAid,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertPlanningAid.call(owner, cap, draft, phase)
}

export const actorAnimationBind = AuthorityOriginalCurrentAid.prototype.bindActorAnimation
export function bindAuthorityOriginalCurrentAidActorAnimation(
  owner: AuthorityOriginalCurrentAid,
  registry: AuthorityOriginalActorAnimation,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  Reflect.apply(actorAnimationBind, owner, [registry, actor, references])
}

// Capture at the defining module after class initialization. Motion and the
// actor registry share this owner; consumers must not capture its prototype
// while that dependency cycle is still being initialized.
export const pcMotionContentBind = AuthorityOriginalCurrentAid.prototype.bindPcMotionContent,
  pcMotionFrameWrite = AuthorityOriginalCurrentAid.prototype.stagePcMotionFrame,
  pcStandDirectionWrite = AuthorityOriginalCurrentAid.prototype.stagePcStandDirection
export function bindAuthorityOriginalPcMotionContent(
  owner: AuthorityOriginalCurrentAid,
  content: OriginalPcMotionContent,
): void {
  pcMotionContentBind.call(owner, content)
}
export function stageAuthorityOriginalPcMotionFrame(
  owner: AuthorityOriginalCurrentAid,
  content: OriginalPcMotionContent,
  gait: 'walk' | 'run',
  direction: number,
  frame: number,
  draft: ScriptTransactionDraft,
): boolean {
  return pcMotionFrameWrite.call(owner, content, gait, direction, frame, draft)
}
export const pcItemUseWordWrite = AuthorityOriginalCurrentAid.prototype.stagePcActionWord
export function stageAuthorityOriginalPcActionWord(
  owner: AuthorityOriginalCurrentAid,
  motion: import('./AuthorityOriginalPcMotion').default,
  world: AuthorityOriginalSpellWorld,
  token: import('./AuthorityOriginalSpellWorld').AuthorityOriginalPcActionMotionStep,
  draft: ScriptTransactionDraft,
): boolean {
  return Reflect.apply(pcItemUseWordWrite, owner, [motion, world, token, draft])
}
export function stageAuthorityOriginalPcStandDirection(
  owner: AuthorityOriginalCurrentAid,
  direction: number,
  draft: ScriptTransactionDraft,
): boolean {
  return pcStandDirectionWrite.call(owner, direction, draft)
}

export const sourcePcCombatStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatStand,
  sourcePcCombatRead = AuthorityOriginalCurrentAid.prototype.sourcePcCombatWork,
  sourcePcCombatAccept = AuthorityOriginalCurrentAid.prototype.acceptsSourcePcCombatRead
export function stageAuthorityOriginalSourcePcCombatAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatStand']>
): boolean {
  return Reflect.apply(sourcePcCombatStage, owner, args)
}
export const pcFidgetAdvance = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetAdvance,
  pcStandProjection = AuthorityOriginalCurrentAid.prototype.sourcePcStandFrame
export function stageAuthorityOriginalPcFidgetAdvance(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetAdvance']>
): boolean {
  return Reflect.apply(pcFidgetAdvance, owner, args)
}
export function readAuthorityOriginalPcStandFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStandFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStandFrame']> {
  return Reflect.apply(pcStandProjection, owner, args)
}
export const pcFidgetStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetReset,
  pcFidgetWork = AuthorityOriginalCurrentAid.prototype.sourcePcFidgetWork
export function stageAuthorityOriginalPcFidgetReset(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetReset']>
): boolean {
  return Reflect.apply(pcFidgetStage, owner, args)
}
export const pcFidgetCleanup = AuthorityOriginalCurrentAid.prototype.stageSourcePcFidgetCleanup
export function stageAuthorityOriginalPcFidgetCleanup(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcFidgetCleanup']>
): boolean {
  return Reflect.apply(pcFidgetCleanup, owner, args)
}
export function readAuthorityOriginalPcFidgetAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcFidgetWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcFidgetWork']> {
  return Reflect.apply(pcFidgetWork, owner, args)
}
export function readAuthorityOriginalSourcePcCombatAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatWork']> {
  return Reflect.apply(sourcePcCombatRead, owner, args)
}
export function acceptsAuthorityOriginalSourcePcCombatAidRead(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['acceptsSourcePcCombatRead']>
): boolean {
  return Reflect.apply(sourcePcCombatAccept, owner, args)
}

export const sourceNpcMotionBind = AuthorityOriginalCurrentAid.prototype.bindNpcMotion,
  sourcePcAidMap = AuthorityOriginalCurrentAid.prototype.pcPlacementMap,
  sourcePcAidPlacement = AuthorityOriginalCurrentAid.prototype.preparePcMapPlacement,
  sourcePcAidPrepare = AuthorityOriginalCurrentAid.prototype.preparePcCurrentAidFinalizedWorld,
  sourcePcAidSnapshot = AuthorityOriginalCurrentAid.prototype.pcCurrentAidSnapshot,
  sourceAidRestorePrepare = AuthorityOriginalCurrentAid.prototype.prepareRestoreBinding
export function bindAuthorityOriginalNpcMotionAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['bindNpcMotion']>
): void {
  Reflect.apply(sourceNpcMotionBind, owner, args)
}
export function prepareAuthorityOriginalPcAidPlacement(
  owner: AuthorityOriginalCurrentAid,
  placement: PreparedPartyPlacement,
): PreparedPartyPlacement {
  return Reflect.apply(sourcePcAidPlacement, owner, [placement])
}
export function readAuthorityOriginalPcAidMap(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): AuthorityMap {
  return Reflect.apply(sourcePcAidMap, owner, [actor])
}
export function prepareAuthorityOriginalPcAidWorld(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['preparePcCurrentAidFinalizedWorld']>
): ReturnType<AuthorityOriginalCurrentAid['preparePcCurrentAidFinalizedWorld']> {
  return Reflect.apply(sourcePcAidPrepare, owner, args)
}
export function snapshotAuthorityOriginalPcAid(owner: AuthorityOriginalCurrentAid): OriginalPcCurrentAidSnapshot {
  return sourcePcAidSnapshot.call(owner)
}
export function prepareAuthorityOriginalAidRestore(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['prepareRestoreBinding']>
): PreparedAuthorityOriginalSourceBinding {
  return Reflect.apply(sourceAidRestorePrepare, owner, args)
}
export const nativePcAidState = AuthorityOriginalCurrentAid.prototype.nativePcAidState
export function peekAuthorityOriginalNativePcAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative,
): ReturnType<AuthorityOriginalCurrentAid['nativePcAidState']> {
  return Reflect.apply(nativePcAidState, owner, [world, native])
}
export const sourcePcFatigueAidState = AuthorityOriginalCurrentAid.prototype.sourcePcFatigueAidState
export function peekAuthorityOriginalSourcePcFatigueAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalCurrentAid['sourcePcFatigueAidState']> {
  return Reflect.apply(sourcePcFatigueAidState, owner, [world])
}
export const nativePcDeathAidState = AuthorityOriginalCurrentAid.prototype.nativePcDeathAidState
export function peekAuthorityOriginalNativePcDeathAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  native: AuthorityOriginalAttackNative | null,
): ReturnType<AuthorityOriginalCurrentAid['nativePcDeathAidState']> {
  return Reflect.apply(nativePcDeathAidState, owner, [world, native])
}
export function prepareAuthorityOriginalNativePcAidRestore(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
): PreparedAuthorityOriginalSourceBinding {
  return Reflect.apply(sourceAidRestorePrepare, owner, [generation, undefined, undefined, world])
}
export const nativePcAidRestoreState = AuthorityOriginalCurrentAid.prototype.nativePcAidRestoreState
export function readAuthorityOriginalNativePcAidRestoreState(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
  generation: AuthorityOriginalSourceRestoreGeneration,
): ReturnType<AuthorityOriginalCurrentAid['nativePcAidRestoreState']> {
  return Reflect.apply(nativePcAidRestoreState, owner, [world, generation])
}

export const currentAidMetadataApply = Reflect.apply,
  currentAidMetadata = AuthorityOriginalCurrentAid.prototype.assertMetadata
export function assertAuthorityOriginalCurrentAidMetadata(
  owner: AuthorityOriginalCurrentAid,
  expectedResources?: AuthorityResources,
): void {
  currentAidMetadataApply(currentAidMetadata, owner, [expectedResources])
}

export const attackNativeBindApply = Reflect.apply,
  attackNativeBind = AuthorityOriginalCurrentAid.prototype.bindAttackNative
export function bindAuthorityOriginalCurrentAidAttackNative(
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  world: AuthorityOriginalSpellWorld,
  actor: AuthorityEntity,
  references: AuthorityRuntimeReferences,
): void {
  attackNativeBindApply(attackNativeBind, owner, [native, world, actor, references])
}

export const captureAttackPlanningAid = AuthorityOriginalCurrentAid.prototype.captureAttackPlanningState,
  assertAttackPlanningAid = AuthorityOriginalCurrentAid.prototype.assertAttackPlanningState
export function captureAuthorityOriginalCurrentAidAttackPlanningState(
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): AuthorityOriginalCurrentAidAttackPlanningState {
  return captureAttackPlanningAid.call(owner, native, capture, draft)
}
export function assertAuthorityOriginalCurrentAidAttackPlanningState(
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
  phase: 'pre-motion' | 'outer-undo',
): void {
  assertAttackPlanningAid.call(owner, cap, native, capture, draft, phase)
}

export const attackPlanningUndo = AuthorityOriginalCurrentAid.prototype.assertAttackPlanningBeforeEngineUndo,
  planningCount = AuthorityOriginalCurrentAid.prototype.planningCaptureCount
export function assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
  cap: AuthorityOriginalCurrentAidAttackPlanningState,
  owner: AuthorityOriginalCurrentAid,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  draft: ScriptTransactionDraft,
): void {
  attackPlanningUndo.call(owner, cap, native, capture, draft)
}
export function readAuthorityOriginalCurrentAidPlanningCaptureCount(owner: AuthorityOriginalCurrentAid): number {
  return planningCount.call(owner)
}

export const committedGroundPcWord = AuthorityOriginalCurrentAid.prototype.committedPcGroundWord
export function peekAuthorityOriginalCommittedPcGroundAid(
  owner: AuthorityOriginalCurrentAid,
  actor: AuthorityEntity,
): number | null {
  return Reflect.apply(committedGroundPcWord, owner, [actor])
}

export const pcPlanningAidCapture = AuthorityOriginalCurrentAid.prototype.capturePcPlanningState,
  pcPlanningAidAssert = AuthorityOriginalCurrentAid.prototype.assertPcPlanningState
export function captureAuthorityOriginalCurrentAidPcPlanningState(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['capturePcPlanningState']>
): AuthorityOriginalCurrentAidPcPlanningState {
  return Reflect.apply(pcPlanningAidCapture, owner, args)
}
export function assertAuthorityOriginalCurrentAidPcPlanningState(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['assertPcPlanningState']>
): void {
  Reflect.apply(pcPlanningAidAssert, owner, args)
}

export const pcStunWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcStun,
  pcStunProjection = AuthorityOriginalCurrentAid.prototype.sourcePcStunFrame,
  pcStunWork = AuthorityOriginalCurrentAid.prototype.sourcePcStunWork
export function stageAuthorityOriginalPcStun(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcStun']>
): boolean {
  return Reflect.apply(pcStunWrite, owner, args)
}
export function readAuthorityOriginalPcStunFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStunFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStunFrame']> {
  return Reflect.apply(pcStunProjection, owner, args)
}
export function readAuthorityOriginalPcStunAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStunWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStunWork']> {
  return Reflect.apply(pcStunWork, owner, args)
}

export const pcDeathWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcDeath,
  pcDeathProjection = AuthorityOriginalCurrentAid.prototype.sourcePcDeathFrame,
  pcDeathWork = AuthorityOriginalCurrentAid.prototype.sourcePcDeathWork
export const pcDeathHandoff = AuthorityOriginalCurrentAid.prototype.stageSourcePcDeathHandoff
export function stageAuthorityOriginalPcDeathHandoff(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcDeathHandoff']>
): boolean {
  return Reflect.apply(pcDeathHandoff, owner, args)
}
export function stageAuthorityOriginalPcDeath(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcDeath']>
): boolean {
  return Reflect.apply(pcDeathWrite, owner, args)
}
export function readAuthorityOriginalPcDeathFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcDeathFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcDeathFrame']> {
  return Reflect.apply(pcDeathProjection, owner, args)
}
export function readAuthorityOriginalPcDeathAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcDeathWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcDeathWork']> {
  return Reflect.apply(pcDeathWork, owner, args)
}

export const pcCombatExitBody = AuthorityOriginalCurrentAid.prototype.nativePcCombatExitBody
export function readAuthorityOriginalPcCombatExitBody(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['nativePcCombatExitBody']>
): ReturnType<AuthorityOriginalCurrentAid['nativePcCombatExitBody']> {
  return Reflect.apply(pcCombatExitBody, owner, args)
}
export const pcCombatExitStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatExit,
  pcCombatExitWork = AuthorityOriginalCurrentAid.prototype.sourcePcCombatExitWork
export function stageAuthorityOriginalPcCombatExitAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatExit']>
): boolean {
  return Reflect.apply(pcCombatExitStage, owner, args)
}
export function readAuthorityOriginalPcCombatExitAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatExitWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatExitWork']> {
  return Reflect.apply(pcCombatExitWork, owner, args)
}

export const sourcePcStationaryState = AuthorityOriginalCurrentAid.prototype.sourcePcStationaryState
export function readAuthorityOriginalSourcePcStationaryAid(
  owner: AuthorityOriginalCurrentAid,
  world: AuthorityOriginalSpellWorld,
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStationaryState']> {
  return Reflect.apply(sourcePcStationaryState, owner, [world])
}
export const pcCombatCommandStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcCombatCommand,
  pcCombatCommandWork = AuthorityOriginalCurrentAid.prototype.sourcePcCombatCommandWork
export function stageAuthorityOriginalPcCombatCommandAid(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcCombatCommand']>
): boolean {
  return Reflect.apply(pcCombatCommandStage, owner, args)
}
export function readAuthorityOriginalPcCombatCommandAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcCombatCommandWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcCombatCommandWork']> {
  return Reflect.apply(pcCombatCommandWork, owner, args)
}

export const pcStrikeApply = Reflect.apply,
  pcStrikeStage = AuthorityOriginalCurrentAid.prototype.stageSourcePcStrike,
  pcStrikeWork = AuthorityOriginalCurrentAid.prototype.sourcePcStrikeWork,
  pcStrikeFrame = AuthorityOriginalCurrentAid.prototype.sourcePcStrikeFrame
export function stageAuthorityOriginalPcStrike(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcStrike']>
): boolean {
  return pcStrikeApply(pcStrikeStage, owner, args)
}
export function readAuthorityOriginalPcStrikeAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStrikeWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStrikeWork']> {
  return pcStrikeApply(pcStrikeWork, owner, args)
}
export function readAuthorityOriginalPcStrikeFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcStrikeFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcStrikeFrame']> {
  return pcStrikeApply(pcStrikeFrame, owner, args)
}

export const pcKnockdownWrite = AuthorityOriginalCurrentAid.prototype.stageSourcePcKnockdown,
  pcKnockdownFrame = AuthorityOriginalCurrentAid.prototype.sourcePcKnockdownFrame,
  pcKnockdownWork = AuthorityOriginalCurrentAid.prototype.sourcePcKnockdownWork
export function stageAuthorityOriginalPcKnockdown(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['stageSourcePcKnockdown']>
): boolean {
  return Reflect.apply(pcKnockdownWrite, owner, args)
}
export function readAuthorityOriginalPcKnockdownFrame(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcKnockdownFrame']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcKnockdownFrame']> {
  return Reflect.apply(pcKnockdownFrame, owner, args)
}
export function readAuthorityOriginalPcKnockdownAidWork(
  owner: AuthorityOriginalCurrentAid,
  ...args: Parameters<AuthorityOriginalCurrentAid['sourcePcKnockdownWork']>
): ReturnType<AuthorityOriginalCurrentAid['sourcePcKnockdownWork']> {
  return Reflect.apply(pcKnockdownWork, owner, args)
}

export const registeredPcWord = AuthorityOriginalCurrentAid.prototype.readAppliedRegistrationPcWord
export function readAuthorityOriginalRegisteredPcWord(
  owner: AuthorityOriginalCurrentAid,
  generation: AuthorityOriginalSourceRestoreGeneration,
  actor: AuthorityEntity,
): number {
  return Reflect.apply(registeredPcWord, owner, [generation, actor])
}
