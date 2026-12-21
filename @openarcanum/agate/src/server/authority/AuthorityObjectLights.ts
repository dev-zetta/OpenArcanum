import { authorityProfile } from '../../shared/profiler/runtime'
import type AuthorityProjectileBirths from './AuthorityProjectileBirths'
import { readOwnedRegistryProperty } from '../../shared/entity/OwnedRegistryGeneration'
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { callbackFreeMetadataGlobals } from './AuthorityCallbackFreeMetadata'
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager, { type EntityAllocationLease, type StagedEntityRegistration } from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  ORIGINAL_OBJECT_LIGHT_SLOTS,
  createOriginalObjectLightState,
  restoreOriginalObjectLightState,
  synchronizeOriginalObjectLights,
  writeOriginalObjectLightPositions,
  setOriginalObjectLightFlags,
  clearOriginalObjectLightFlags,
  removeOriginalObjectLight,
  refreshOriginalObjectLightColors,
  advanceOriginalObjectLightFrame,
  originalObjectLightAnimationInterval,
  writeOriginalObjectLightRenderFlags,
  type OriginalObjectLightState,
  type OriginalObjectLightNode,
  type OriginalObjectLightSlot,
  type OriginalObjectLightAmbient,
} from '../../shared/render/OriginalObjectLightState'
import {
  readAuthorityPendingProjectileAllocation,
  prepareAuthorityProjectileCurrentArt,
} from './AuthorityProjectileBirths'
import {
  assertOriginalObjectLightContent,
  captureOriginalObjectLightEnvelope,
  resolveOriginalObjectLightSlots,
  type OriginalObjectLightContent,
  type OriginalObjectLightOwner,
} from './OriginalObjectLightContent'
import { originalPointLightQuery, originalPointLightContribution } from './OriginalPointLighting'
import type { OriginalSpellGeometryContext } from './OriginalSpellGeometry'
import { originalSpellLocationXY } from './OriginalSpellGeometry'
import type { OriginalSpellLocation } from './OriginalSpellAdmission'
import {
  createLightProjectionResource,
  type LightProjection,
  type LightProjectionEmitter,
  type LightProjectionResource,
} from '../../shared/render/LightProjection'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import AuthorityRenderState, {
  reserveAuthorityPendingProjectileRender,
  readAuthorityPendingProjectileRender,
  writeAuthorityPendingProjectileRender,
  type AuthorityPendingProjectileRender,
  type PreparedAuthorityRenderState,
  type AuthorityRenderWrite,
} from './AuthorityRenderState'
import AuthorityRuntimeReferences, {
  readAuthorityRuntimeReferenceCandidate,
  assertAuthorityRuntimeReferenceCandidate,
  readOriginalLightSeedReferenceMethods,
  reviewAuthorityRuntimeReferenceLightSeedPopulation,
  reviewBoundLightSeedPopulationRow,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferencePopulationReview,
} from './AuthorityRuntimeReferences'
import {
  readAuthorityObjectLightSeed,
  type AuthorityObjectLightSeed,
  type AuthorityObjectLightSeedReadContext,
} from './AuthorityObjectLightSeeds'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import AuthorityResources, { readAuthorityResourceActor } from './AuthorityResources'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  type AuthorityFixedAllocationStructure,
} from './AuthorityFixedAllocationStructure'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'
import {
  EMPTY_SLOTS,
  MAX_TIMERS,
  ambient,
  array,
  check,
  data,
  draft,
  lightPopulationApply,
  lightPopulationBinding,
  listKey,
  name,
  originalAssertDraft,
  originalSourceDocument,
  point,
  safe,
  sector,
  uint,
  type AuthorityObjectLightCheckpoint,
  type AuthorityObjectLightOptions,
  type AuthorityObjectLightPrefixCursor,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
  type AuthorityObjectLightSnapshot,
  type AuthorityPendingProjectilePresentation,
  type LightCandidate,
  type LightSeedPopulationWork,
  type MutableWorld,
  type NativeProjectilePrefix,
  type ObjectColorOperation,
  type ObjectLightFlagWrite,
  type ObjectLightMove,
  type ObjectLightOverlayIndex,
  type ObjectLightPopulationOptions,
  type ObjectLightSourceFrameOptions,
  type OriginalObjectLightOwnerState,
  type OriginalObjectLightStaticState,
  type OriginalObjectLightTimer,
  type OverlayDraft,
  type OwnerBinding,
  type Point,
  type PopulationCandidate,
  type PreparedObjectLights,
  type ProjectileFrameJoin,
  type SourceFrame,
  type SourcePrefixPosition,
  type WalkOffsetFrame,
  type WorldScope,
} from './object-lights/support'
import {
  _m_assertSourceBinding as _assertSourceBindingImpl,
  _m_assertSelectedSourceBindings as _assertSelectedSourceBindingsImpl,
  _m__p_view as __p_viewImpl,
  _m__p_worldLive as __p_worldLiveImpl,
  _m__p_live as __p_liveImpl,
  _m__p_guard as __p_guardImpl,
  _m__p_capture as __p_captureImpl,
  _m__p_loaded as __p_loadedImpl,
  _m__p_initial as __p_initialImpl,
  _m__p_start as __p_startImpl,
  _m__p_alias as __p_aliasImpl,
  _m__p_finish as __p_finishImpl,
  _m__p_findOwnerIndex as __p_findOwnerIndexImpl,
  _m__p_illuminationChanged as __p_illuminationChangedImpl,
  _m__p_invalidateColors as __p_invalidateColorsImpl,
  _m__p_prepare as __p_prepareImpl,
  _m__p_expire as __p_expireImpl,
  _m__p_operation as __p_operationImpl,
  _m__p_operationStep as __p_operationStepImpl,
  _m_preparePopulation as _preparePopulationImpl,
  _m__p_flagState as __p_flagStateImpl,
  _m__p_moveOwner as __p_moveOwnerImpl,
  _m__p_offsetOwner as __p_offsetOwnerImpl,
  _m__p_retirePopulation as __p_retirePopulationImpl,
  _m__p_populationSeedWork as __p_populationSeedWorkImpl,
  _m__p_populationSeedMetadata as __p_populationSeedMetadataImpl,
  _m__p_createPopulationSeedOperation as __p_createPopulationSeedOperationImpl,
  _m__p_releasePopulationSeedOperation as __p_releasePopulationSeedOperationImpl,
  _m_readSeedPopulationOperationMetadata as _readSeedPopulationOperationMetadataImpl,
  _m_isSeedPopulationOperationNative as _isSeedPopulationOperationNativeImpl,
  _m_performSeedPopulationCurrentOriginalRow as _performSeedPopulationCurrentOriginalRowImpl,
  _m_performSeedPopulationLoop as _performSeedPopulationLoopImpl,
  _m__p_populationOperation as __p_populationOperationImpl,
  _m_readPointLight as _readPointLightImpl,
  _m_diagnosticStateFingerprint as _diagnosticStateFingerprintImpl,
  _m_snapshot as _snapshotImpl,
  _m__p_decodeCheckpoint as __p_decodeCheckpointImpl,
  _m__p_checkpointColors as __p_checkpointColorsImpl,
} from './object-lights/methods-1'
import {
  _m__p_buildProjectionPayload as __p_buildProjectionPayloadImpl,
  _m_projection as _projectionImpl,
  _m_tryProjectionForVersionedWalk as _tryProjectionForVersionedWalkImpl,
  _m_prepareRefresh as _prepareRefreshImpl,
  _m__p_removeOverlayLight as __p_removeOverlayLightImpl,
  _m__p_overlayScriptBinding as __p_overlayScriptBindingImpl,
  _m__p_nativeMaskPrefix as __p_nativeMaskPrefixImpl,
  _m__p_assertNativeMaskPrefix as __p_assertNativeMaskPrefixImpl,
  _m_captureSourceFramePrefix as _captureSourceFramePrefixImpl,
  _m__p_orderedSourcePrefix as __p_orderedSourcePrefixImpl,
  _m__p_assertOrderedSourcePrefix as __p_assertOrderedSourcePrefixImpl,
  _m__p_readProjectileFrame as __p_readProjectileFrameImpl,
  _m__p_assertProjectilePrefix as __p_assertProjectilePrefixImpl,
  _m__p_overlaySourceFrame as __p_overlaySourceFrameImpl,
  _m__p_overlayStep as __p_overlayStepImpl,
  _m__p_overlayWork as __p_overlayWorkImpl,
  _m_reserveProjectilePresentation as _reserveProjectilePresentationImpl,
  _m_stageProjectileArt as _stageProjectileArtImpl,
  _m_stageOverlayLightRemoval as _stageOverlayLightRemovalImpl,
  _m__p_stageOverlayMask as __p_stageOverlayMaskImpl,
  _m_stageProjectileDestruction as _stageProjectileDestructionImpl,
  _m_stagePcCorpseDestruction as _stagePcCorpseDestructionImpl,
  _m_stageNpcCorpseDestruction as _stageNpcCorpseDestructionImpl,
  _m_stageNpcDestruction as _stageNpcDestructionImpl,
  _m_stageBloodDestruction as _stageBloodDestructionImpl,
  _m__p_removeOwnerLights as __p_removeOwnerLightsImpl,
  _m_readObjectColor as _readObjectColorImpl,
  _m_stageObjectColor as _stageObjectColorImpl,
  _m_hasOverlayLightOperations as _hasOverlayLightOperationsImpl,
  _m_hasOnlyObjectColorOperations as _hasOnlyObjectColorOperationsImpl,
  _m__p_applyColorPrefix as __p_applyColorPrefixImpl,
  _m_finalizeDraft as _finalizeDraftImpl,
  _m__p_sourceFrameReview as __p_sourceFrameReviewImpl,
  _m__p_sourceFramePopulation as __p_sourceFramePopulationImpl,
  _m__p_reviewOwnerBindings as __p_reviewOwnerBindingsImpl,
  _m__p_reviewSourceFrame as __p_reviewSourceFrameImpl,
  _m_tryPrepareWalkOffsetFrame as _tryPrepareWalkOffsetFrameImpl,
  _m_tryPrepareWalkTileFrame as _tryPrepareWalkTileFrameImpl,
  _m_tryPrepareWalkWordFrame as _tryPrepareWalkWordFrameImpl,
  _m_prepareProjectileFrame as _prepareProjectileFrameImpl,
  _m_prepareBloodFrame as _prepareBloodFrameImpl,
  _m__p_prepareSourceFrame as __p_prepareSourceFrameImpl,
  _m__p_move as __p_moveImpl,
  _m__p_flags as __p_flagsImpl,
  _m_prepareSourceMoves as _prepareSourceMovesImpl,
  _m_prepareChanges as _prepareChangesImpl,
  _m_prepareAmbient as _prepareAmbientImpl,
  _m_prepareRelease as _prepareReleaseImpl,
  _m_prepareBind as _prepareBindImpl,
  _m_prepareBirth as _prepareBirthImpl,
  _m_prepareUnbind as _prepareUnbindImpl,
  _m_prepareRestore as _prepareRestoreImpl,
} from './object-lights/methods-2'
import {
  _m__p_readSnapshot as __p_readSnapshotImpl,
  _m__p_stepDueTimers as __p_stepDueTimersImpl,
  _m_advanceServerClock as _advanceServerClockImpl,
  _m_advance as _advanceImpl,
  _m__p_nextFrame as __p_nextFrameImpl,
  _m_dispose as _disposeImpl,
} from './object-lights/methods-3'
export {
  type AuthorityObjectLightCheckpoint,
  type AuthorityObjectLightCommonOptions,
  type AuthorityObjectLightOptions,
  type AuthorityObjectLightPrefixCursor,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
  type AuthorityObjectLightSnapshot,
  type AuthorityPendingProjectilePresentation,
  type ObjectLightFlagWrite,
  type ObjectLightMove,
  type ObjectLightOverlayIndex,
  type ObjectLightOverlayRemoval,
  type ObjectLightPopulationBinding,
  type ObjectLightPopulationOperation,
  type ObjectLightPopulationOptions,
  type ObjectLightSourceFrameOperation,
  type ObjectLightSourceFrameOptions,
  type OriginalObjectLightList,
  type OriginalObjectLightOwnerState,
  type OriginalObjectLightStaticState,
  type OriginalObjectLightTimer,
  type PreparedObjectLights,
} from './object-lights/support'

export default class AuthorityObjectLights {
  readonly _p_content: OriginalObjectLightContent | null
  readonly _p_ownedEmptyResources: WeakRef<AuthorityResources> | null
  readonly _p_scripts: WeakRef<AuthorityScripts> | null
  readonly _p_scriptEngine: WeakRef<ScriptEngine> | null
  readonly _p_overlayDrafts = new WeakMap<ScriptTransactionDraft, OverlayDraft>()
  readonly _p_sourcePrefixPositions = new WeakMap<AuthorityObjectLightPrefixCursor, SourcePrefixPosition>()
  readonly _p_pendingOverlayDrafts = new Set<OverlayDraft>()
  _p_scope: WorldScope | null
  readonly _p_identity: string
  readonly _p_render: WeakRef<AuthorityRenderState>
  _p_ownedRender: AuthorityRenderState | null
  _p_renderKey?: (actor: AuthorityEntity) => string
  _p_sourceOffset?: (actor: AuthorityEntity) => Point | null
  _p_bindings = new Map<string, OwnerBinding>()
  _p_checkpointMemo = new WeakMap<AuthorityObjectLightSnapshot, AuthorityObjectLightCheckpoint>()
  _p_renderImage = new WeakMap<AuthorityObjectLightSnapshot, number>()
  _p_ownerIndex = new Map<string, number>()
  _p_ownerIndexLength = -1
  _p_world: AuthorityObjectLightSnapshot
  _p_lastTimestamp: number | null = null
  _p_disposed = false
  _p_epoch = 0
  _p_pending = new Map<object, LightCandidate>()
  _p_retired = new WeakSet<object>()
  _p_populations = new Map<object, PopulationCandidate>()
  _p_populationSeedOperation: LightSeedPopulationWork | null = null
  readonly _p_referenceMethods: ReturnType<typeof readOriginalLightSeedReferenceMethods>
  _p_populationReferences: WeakRef<AuthorityRuntimeReferences> | null = null
  _p_populationRevision: object | null = null
  readonly _p_completePopulationReviews: boolean
  // Reusable expected roster only. Every phase still invokes a fresh complete
  // Reference/Light review; no successful validation result is retained.
  _p_sourcePopulationReview: {
    readonly references: WeakRef<AuthorityRuntimeReferences>
    readonly bindings: WeakRef<Map<string, OwnerBinding>>
    readonly revision: object
    readonly review: AuthorityRuntimeReferencePopulationReview
    readonly fixedChecks: WeakMap<OwnerBinding, () => boolean>
  } | null = null
  _p_verifiedFullProjection: {
    readonly references: WeakRef<AuthorityRuntimeReferences>
    readonly allocationEpoch: number
    readonly populationRevision: object
    readonly registry: WeakRef<ReadonlyMap<string, Entity>>
    readonly managerRevision: number
    mapId: string
    resources: readonly LightProjectionResource[] | null
    emitters: readonly LightProjectionEmitter[] | null
  } | null = null
  _p_walkOnlyProjectionEpoch = -1
  constructor(options: AuthorityObjectLightOptions) {
    check(
      options && !types.isProxy(options) && (options.content === undefined) !== (options.ownedEmpty === undefined),
      'one explicit source or owned-empty light profile required',
    )
    this._p_referenceMethods = readOriginalLightSeedReferenceMethods()
    const content = options.content ?? null,
      owned = options.ownedEmpty
    if (options.content !== undefined) assertOriginalObjectLightContent(options.content)
    if (owned)
      check(
        owned.profile === 'owned-five-empty-light-slots-v1' &&
          options.controlledSourcePath === undefined &&
          options.initializeOwners === undefined &&
          options.renderState === undefined,
        'owned-empty profile owns its explicit subset and render storage',
      )
    check(
      options.manager instanceof Manager &&
        options.player instanceof Entity &&
        options.player.base.type === 'Pc' &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0,
      'headless real Manager and controlled PC required',
    )
    check(
      options.sourceOffset === undefined ||
        (typeof options.sourceOffset === 'function' &&
          !types.isProxy(options.sourceOffset) &&
          !types.isAsyncFunction(options.sourceOffset)),
      'synchronous offset reader required',
    )
    check(
      options.completePopulationReviews === undefined || typeof options.completePopulationReviews === 'boolean',
      'explicit complete-population review policy required',
    )
    this._p_completePopulationReviews = options.completePopulationReviews === true
    check(
      !this._p_completePopulationReviews ||
        (content && !owned && getFixedAllocationStructure(options.manager, options.player)),
      'complete population reviews require protected initial Source structure',
    )
    this._p_sourceOffset = options.sourceOffset
    this._p_content = content
    this._p_ownedEmptyResources = owned ? new WeakRef(owned.resources) : null
    this._p_scripts = options.scripts ? new WeakRef(options.scripts) : null
    this._p_scriptEngine = options.scripts ? new WeakRef(options.scripts.engine) : null
    this._p_scope = {
      manager: options.manager,
      maps: options.maps,
      player: options.player,
      playerLease: options.manager.captureEntityAllocation(options.player as unknown as Entity),
      bindingMap: options.player.map,
      mapEntries: Object.freeze([...options.maps].map(row => Object.freeze(row))),
    }
    check(
      this._p_mapEntries.length > 0 &&
        this._p_mapEntries.length <= 64 &&
        new Set(this._p_mapEntries.map(row => row[1])).size === this._p_mapEntries.length,
      'bounded unique map registry required',
    )
    const ownedBindings = owned
      ? array(owned.bindings, 128).map(value => {
          const row = data(value, ['actor', 'initialRenderWord']),
            actor = row.actor as AuthorityEntity
          check(
            actor instanceof Entity &&
              uint(row.initialRenderWord) &&
              readAuthorityResourceActor(owned.resources, actor).profile === 'owned-combat',
            'genuine owned-combat light declaration required',
          )
          const prototype = options.manager.prototypes.get(String(actor.base.prototype))
          check(prototype instanceof Prototype, 'owned light declaration requires its canonical prototype')
          const document = originalSourceDocument.call(options.manager, actor),
            prototypeDocument = originalSourceDocument.call(options.manager, prototype)
          check(document && prototypeDocument, 'owned light declaration requires exact loader input identities')
          return { actor, initialRenderWord: row.initialRenderWord, document, prototypeDocument }
        })
      : []
    if (owned)
      check(
        ownedBindings.length > 0 &&
          ownedBindings.some(row => row.actor === options.player) &&
          new Set(ownedBindings.map(row => row.actor)).size === ownedBindings.length,
        'unique explicit owned light subset must contain the controlled player',
      )
    this._p_identity = createHash('sha256')
      .update(
        content
          ? content.identity
          : JSON.stringify([
              owned!.profile,
              ownedBindings.map(({ actor, initialRenderWord, document, prototypeDocument }) => [
                actor.id,
                actor.sourcePath,
                actor.base.type,
                actor.base.prototype,
                document,
                prototypeDocument,
                initialRenderWord,
              ]),
            ]),
      )
      .update('authority-object-lights-v1:clock2-modern-pause:source-order')
      .digest('hex')
    check(
      options.renderKey === undefined ||
        (typeof options.renderKey === 'function' &&
          !types.isProxy(options.renderKey) &&
          !types.isAsyncFunction(options.renderKey)),
      'synchronous render-key capability required',
    )
    const render =
      options.renderState ??
      new AuthorityRenderState({ manager: options.manager, maps: options.maps, identity: this._p_identity })
    this._p_render = new WeakRef(render)
    this._p_ownedRender = options.renderState === undefined ? render : null
    this._p_renderKey = options.renderKey
    render.assertBindings(options.manager, options.maps)
    const value: MutableWorld = {
      version: 1,
      clockMs: 0,
      nextSequence: 1,
      nextAlias: 1,
      nextIncarnation: 1,
      aliases: new Map(),
      ambient: ambient(options.ambient ?? { indoor: 0xffffff, outdoor: 0xffffff }),
      owners: [],
      statics: [],
      lists: [],
      timers: [],
    }
    const byPath = new Map<string, AuthorityEntity>()
    for (const entity of options.manager.entities.values()) {
      check(!byPath.has(entity.sourcePath), 'ambiguous entity source path')
      byPath.set(entity.sourcePath, entity as unknown as AuthorityEntity)
    }
    check(
      options.initializeOwners === undefined || typeof options.initializeOwners === 'boolean',
      'explicit owner initialization policy required',
    )
    if (options.initializeOwners !== false)
      for (const seed of content?.owners ?? []) {
        check(options.maps.has(seed.mapId), 'source owner map is outside the authority world')
        if (seed.kind !== 'source') continue
        const actor = byPath.get(seed.sourcePath)
        check(actor, `source owner is not registered: ${seed.sourcePath}`)
        const binding = this._p_capture(actor, seed)
        this._p_initializeRender(binding)
        this._p_bindings.set(binding.sourcePath, binding)
        value.owners.push(this._p_initial(binding, value))
      }
    if (options.initializeOwners !== false && options.controlledSourcePath !== undefined) {
      const seed = content!.owner(options.controlledSourcePath)
      check(seed?.kind === 'controlled-prototype', 'explicit controlled-prototype seed required')
      const binding = this._p_capture(options.player, seed)
      this._p_initializeRender(binding)
      check(!this._p_bindings.has(binding.sourcePath), 'controlled PC is already bound as a source owner')
      this._p_bindings.set(binding.sourcePath, binding)
      value.owners.push(this._p_initial(binding, value))
    }
    for (const { actor, initialRenderWord } of ownedBindings) {
      const seed = {
        kind: 'controlled-prototype',
        type: actor.base.type,
        prototypeId: actor.base.prototype,
        mapId: actor.map.id,
        sourcePath: `owned-empty:${this._p_identity}:${actor.sourcePath}`,
        slots: EMPTY_SLOTS,
        converted: {},
      } as unknown as OriginalObjectLightOwner
      const binding = this._p_capture(actor, seed)
      check(!this._p_bindings.has(binding.sourcePath), 'duplicate owned light source path')
      this._p_bindings.set(binding.sourcePath, binding)
      this._p_renderState.bind(actor, this._p_renderIdentity(actor), initialRenderWord)
      value.owners.push(this._p_initial(binding, value, initialRenderWord))
    }
    for (const source of content?.sectors ?? []) {
      check(options.maps.has(source.mapId), 'static-light sector map is outside the authority world')
      for (const light of source.lights) {
        check(
          light.objectHandle.low === 0 && light.objectHandle.high === 0,
          'serialized owner handle cannot become an authority allocation',
        )
        if (light.artId === 0xffffffff) continue
        const location = point([light.location.y, light.location.x]),
          offset = point([light.offset.x, light.offset.y], true)
        this._p_pose(source.mapId, location)
        const flags = light.flags >>> 0,
          chosen =
            flags & 8
              ? value.ambient.indoor
              : flags & 0x10
                ? value.ambient.outdoor
                : (light.color.red << 16) | (light.color.green << 8) | light.color.blue
        let row: OriginalObjectLightStaticState = Object.freeze({
          id: `sector-light:${source.mapId}:${source.sourceEntry}:${light.ordinal}`,
          mapId: source.mapId,
          sourceEntry: source.sourceEntry,
          ordinal: light.ordinal,
          generation: 1,
          aid: light.artId,
          flags,
          color: chosen,
          location,
          offset,
        })
        this._p_alias(value, row.id)
        this._p_insert(value, row.id, row.mapId, sector(row.location))
        if (this._p_start(value, row.id, row)) row = Object.freeze({ ...row, flags: (row.flags | 4 | 0x80) >>> 0 })
        value.statics.push(row)
      }
    }
    this._p_world = this._p_finish(value)
    this._p_live()
    for (const owner of this._p_world.owners)
      this._p_renderState.write(this._p_bindings.get(owner.sourcePath)!.actor, owner.state.renderFlags)
  }
  /** Authenticate existing source population only. This neither creates a
   * light owner nor admits the authored five-empty-slot policy. */
  assertSourceBinding(content: OriginalObjectLightContent, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, player: AuthorityEntity, scripts: AuthorityScripts, actors: readonly AuthorityEntity[]) {
    return _assertSourceBindingImpl(this, content, manager, maps, player, scripts, actors)
  }
  /** Exact selected-actor composition only. Full mutation/projection callers
   * retain assertSourceBinding/#live; this does not certify unrelated owners.
   * No roster view or stored mutable-graph approval is reused across calls. */
  assertSelectedSourceBindings(content: OriginalObjectLightContent, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, player: AuthorityEntity, scripts: AuthorityScripts, actors: readonly AuthorityEntity[]) {
    return _assertSelectedSourceBindingsImpl(this, content, manager, maps, player, scripts, actors)
  }
  get identity(): string {
    return this._p_identity
  }
  /** The same current147 owner is consumed by full position refresh. */
  get renderState(): AuthorityRenderState {
    this._p_live()
    return this._p_renderState
  }
  get _p_renderState(): AuthorityRenderState {
    const render = this._p_render.deref()
    check(render, 'canonical render owner expired')
    return render
  }
  _p_renderIdentity(actor: AuthorityEntity): string {
    return this._p_renderState.has(actor)
      ? this._p_renderState.key(actor)
      : name(this._p_renderKey ? this._p_renderKey(actor) : `object-light:${actor.sourcePath}`)
  }
  _p_initializeRender(binding: OwnerBinding): void {
    if (this._p_renderState.has(binding.actor)) return
    check(this._p_ownedRender, 'shared render owner requires an explicit admitted initial word')
    // Preserves the existing modern light-world initializer. This explicit
    // creation seed0 is not an assertion about original bootstrap render147.
    this._p_renderState.bind(binding.actor, this._p_renderIdentity(binding.actor), 0)
  }
  _p_view(world = this._p_world) {
    return __p_viewImpl(this, world)
  }
  get _p_manager(): Manager {
    check(this._p_scope, 'disposed')
    return this._p_scope.manager
  }
  get _p_maps(): ReadonlyMap<string, AuthorityMap> {
    check(this._p_scope, 'disposed')
    return this._p_scope.maps
  }
  get _p_mapEntries(): readonly (readonly [string, AuthorityMap])[] {
    check(this._p_scope, 'disposed')
    return this._p_scope.mapEntries
  }
  get _p_player(): AuthorityEntity {
    check(this._p_scope, 'disposed')
    return this._p_scope.player
  }
  get _p_playerLease(): EntityAllocationLease {
    check(this._p_scope, 'disposed')
    return this._p_scope.playerLease
  }
  get _p_bindingMap(): AuthorityMap {
    check(this._p_scope, 'disposed')
    return this._p_scope.bindingMap
  }
  _p_sourceContent(): OriginalObjectLightContent {
    check(this._p_content, 'owned-empty light storage grants no ART or retail source catalog')
    return this._p_content
  }
  _p_worldLive() {
    return __p_worldLiveImpl(this)
  }
  _p_live() {
    return __p_liveImpl(this)
  }
  _p_guard(binding: OwnerBinding, fixedCheck?: () => boolean) {
    return __p_guardImpl(this, binding, fixedCheck)
  }
  _p_capture(actor: AuthorityEntity, seed: OriginalObjectLightOwner) {
    return __p_captureImpl(this, actor, seed)
  }
  _p_actorPose(actor: AuthorityEntity): Point {
    return point([actor.base.location.x, actor.base.location.y])
  }
  _p_actorOffset(actor: AuthorityEntity): Point {
    const captured = actor.map ? this._p_sourceOffset?.(actor) : null
    return captured == null
      ? point([actor.base.offset?.x ?? 0, actor.base.offset?.y ?? 0], true)
      : point(captured, true)
  }
  _p_pose(mapId: string, location: Point): AuthorityMap {
    const map = this._p_maps.get(mapId)
    check(
      map && safe(map.width) && safe(map.height) && location[0] < map.width * 64 && location[1] < map.height * 64,
      'light position lies outside its map',
    )
    return map
  }
  _p_loaded(mapId: string, location: Point) {
    return __p_loadedImpl(this, mapId, location)
  }
  _p_initial(binding: OwnerBinding, world: MutableWorld, renderWord = this._p_renderState.read(binding.actor)) {
    return __p_initialImpl(this, binding, world, renderWord)
  }
  _p_material(node: OriginalObjectLightNode) {
    // A literal zero is preserved. Only a currently zero-RGB contribution may
    // omit an unresolved material; following nonzero ambient cannot use this.
    if (node.aid === 0 && node.color === 0) return null
    return this._p_sourceContent().art(node.aid)
  }
  _p_start(world: MutableWorld, id: string, node: OriginalObjectLightNode) {
    return __p_startImpl(this, world, id, node)
  }
  _p_enqueue(world: MutableWorld, timer: OriginalObjectLightTimer): void {
    check(
      world.timers.length < MAX_TIMERS &&
        safe(timer.dueMs) &&
        safe(timer.sequence) &&
        timer.sequence < Number.MAX_SAFE_INTEGER,
      'bounded animation timer exhausted',
    )
    const index = world.timers.findIndex(row => row.dueMs >= timer.dueMs)
    world.timers.splice(index < 0 ? world.timers.length : index, 0, Object.freeze(timer))
  }
  _p_alias(world: MutableWorld, id: string) {
    return __p_aliasImpl(this, world, id)
  }
  _p_insert(world: MutableWorld, id: string, mapId: string, cell: Point): void {
    const key = listKey(mapId, cell),
      index = world.lists.findIndex(row => listKey(row.mapId, row.sector) === key)
    const before = index < 0 ? [] : world.lists[index]!.nodes
    check(!world.lists.some(row => row.nodes.includes(id)), 'node already has a sector registration')
    const row = Object.freeze({ mapId, sector: cell, nodes: Object.freeze([id, ...before]) })
    if (index < 0) world.lists.push(row)
    else world.lists[index] = row
  }
  _p_unlink(world: MutableWorld, id: string): boolean {
    const index = world.lists.findIndex(row => row.nodes.includes(id))
    if (index < 0) return false
    const row = world.lists[index]!,
      nodes = row.nodes.filter(value => value !== id)
    if (nodes.length) world.lists[index] = Object.freeze({ ...row, nodes: Object.freeze(nodes) })
    else world.lists.splice(index, 1)
    return true
  }
  _p_finish(value: MutableWorld, changedOwner?: number) {
    return __p_finishImpl(this, value, changedOwner)
  }
  _p_findOwnerIndex(owners: readonly OriginalObjectLightOwnerState[], sourcePath: string) {
    return __p_findOwnerIndexImpl(this, owners, sourcePath)
  }
  _p_owner(
    actor: AuthorityEntity,
    world: Pick<AuthorityObjectLightSnapshot, 'owners'> = this._p_view(),
  ): { binding: OwnerBinding; index: number; row: OriginalObjectLightOwnerState } {
    const binding = this._p_bindings.get(actor.sourcePath)
    check(binding?.actor === actor, 'actor has no admitted light-owner binding')
    this._p_guard(binding)
    const index = this._p_findOwnerIndex(world.owners, binding.sourcePath)
    check(index >= 0, 'bound owner state is unavailable')
    return { binding, index, row: world.owners[index]! }
  }
  _p_illuminationChanged(after: AuthorityObjectLightSnapshot) {
    return __p_illuminationChangedImpl(this, after)
  }
  _p_invalidateColors(value: MutableWorld, colors: ReadonlyMap<AuthorityEntity, number | null>) {
    return __p_invalidateColorsImpl(this, value, colors)
  }
  _p_prepare(after: AuthorityObjectLightSnapshot, finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[] = [], bindings = this._p_bindings, registration?: StagedEntityRegistration, outerRender?: PreparedAuthorityRenderState, additionalWords: readonly AuthorityRenderWrite[] = [], resetTimestamp = false, sourceFrame?: SourceFrame, colors: ReadonlyMap<AuthorityEntity, number | null> = new Map()) {
    return __p_prepareImpl(this, after, finalPoses, bindings, registration, outerRender, additionalWords, resetTimestamp, sourceFrame, colors)
  }
  static _p_prepared(
    owner: WeakRef<AuthorityObjectLights>,
    token: object,
    changed: boolean,
    barrier = false,
  ): PreparedObjectLights {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      check(service, 'expired prepared light owner')
      service._p_operation(token, operation)
    }
    return Object.freeze({
      changed,
      ...(barrier ? { rollbackBarrier: true } : {}),
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  _p_retire(token: object): void {
    const candidate = this._p_pending.get(token)
    this._p_pending.delete(token)
    this._p_retired.add(token)
    if (candidate && !candidate.outerRender) candidate.render.discard()
  }
  _p_expire(keep?: object) {
    return __p_expireImpl(this, keep)
  }
  _p_operation(token: object, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_operationImpl(this, token, operation)
  }
  _p_operationStep(token: object, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_operationStepImpl(this, token, operation)
  }
  /** One complete, genuine final allocation universe and one explicit operation
   * stream. A final roster never implies synchronization, removal or retirement.
   * admit is modern allocation admission; it does not stand in for native init. */
  preparePopulation(options: ObjectLightPopulationOptions) {
    return _preparePopulationImpl(this, options)
  }
  _p_flagState(state: OriginalObjectLightState, flags: number, set: boolean, colors: OriginalObjectLightAmbient) {
    return __p_flagStateImpl(this, state, flags, set, colors)
  }
  _p_moveOwner(value: MutableWorld, index: number, mapId: string, pose: Point, displacement: Point, stagedColors = false) {
    return __p_moveOwnerImpl(this, value, index, mapId, pose, displacement, stagedColors)
  }
  _p_offsetOwner(value: MutableWorld, index: number, displacement: Point, stagedColors = false) {
    return __p_offsetOwnerImpl(this, value, index, displacement, stagedColors)
  }
  static _p_preparedPopulation(
    owner: WeakRef<AuthorityObjectLights>,
    token: object,
    changed: boolean,
  ): PreparedObjectLights {
    const call = (operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') => {
      const service = owner.deref()
      check(service, 'expired prepared population')
      service._p_populationOperation(token, operation)
    }
    return Object.freeze({
      changed,
      rollbackBarrier: true,
      preflight: () => call('preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightRollback'),
      rollback: () => call('rollback'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
  }
  _p_retirePopulation(token: object, terminal = false) {
    return __p_retirePopulationImpl(this, token, terminal)
  }
  _p_populationSeedWork(operation: AuthorityObjectLightSeedPopulationOperation, allowFailed = false) {
    return __p_populationSeedWorkImpl(this, operation, allowFailed)
  }
  _p_populationSeedMetadata(w: LightSeedPopulationWork) {
    return __p_populationSeedMetadataImpl(this, w)
  }
  _p_createPopulationSeedOperation(token: object, c: PopulationCandidate, phase: 'before' | 'installed') {
    return __p_createPopulationSeedOperationImpl(this, token, c, phase)
  }
  _p_releasePopulationSeedOperation(operation: AuthorityObjectLightSeedPopulationOperation) {
    return __p_releasePopulationSeedOperationImpl(this, operation)
  }
  readSeedPopulationOperationMetadata(operation: AuthorityObjectLightSeedPopulationOperation) {
    return _readSeedPopulationOperationMetadataImpl(this, operation)
  }
  isSeedPopulationOperationNative(operation: AuthorityObjectLightSeedPopulationOperation) {
    return _isSeedPopulationOperationNativeImpl(this, operation)
  }
  performSeedPopulationCurrentOriginalRow(operation: AuthorityObjectLightSeedPopulationOperation) {
    return _performSeedPopulationCurrentOriginalRowImpl(this, operation)
  }
  performSeedPopulationLoop(operation: AuthorityObjectLightSeedPopulationOperation, native: boolean) {
    return _performSeedPopulationLoopImpl(this, operation, native)
  }
  _p_populationOperation(token: object, operation: 'preflight' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_populationOperationImpl(this, token, operation)
  }
  /** Metadata lifetime only; this grants no actor/light/render coverage. */
  _p_metadataLive(): void {
    this._p_worldLive()
    const references = this._p_populationReferences?.deref()
    if (this._p_populationReferences)
      check(
        references && this._p_referenceMethods.allocationRevision.call(references) === this._p_populationRevision,
        'reference population changed without a light batch',
      )
  }
  /** Current already-frozen pair, without a render-word roster view. Legacy
   * initialized hosts retain their existing absence-of-population policy. */
  readAmbient(): OriginalObjectLightAmbient {
    this._p_metadataLive()
    return this._p_world.ambient
  }
  /** Read-only4D89E0 using genuine private lists and source-palette pixels.
   * The caller owns actor/LOCATION/terrain admission. This does not publish
   * native object color145 or mark its render147 cache valid. */
  readPointLight(mapId: string, at: OriginalSpellLocation, offset: readonly [number, number], geometry: OriginalSpellGeometryContext, exterior: 0 | 1, draft?: ScriptTransactionDraft) {
    return _readPointLightImpl(this, mapId, at, offset, geometry, exterior, draft)
  }
  /** Every installed world/rewind/advance changes this epoch. Reading it grants
   * no cached actor validation; full projection retains its own live review. */
  readProjectionRevision(): number {
    this._p_metadataLive()
    return this._p_epoch
  }
  /** Complete private light/node/timer storage only. Canonical147 remains
   * separately owned by RenderState. Diagnostics grant no Source, actor or
   * transaction permission and never replace the live-operation reviews. */
  diagnosticStateFingerprint() {
    return _diagnosticStateFingerprintImpl(this)
  }
  snapshot() {
    return _snapshotImpl(this)
  }
  _p_decodeCheckpoint(input: unknown) {
    return __p_decodeCheckpointImpl(this, input)
  }
  _p_checkpointColors(saved: Map<string, number | null>, after: AuthorityObjectLightSnapshot, bindings: Map<string, OwnerBinding>) {
    return __p_checkpointColorsImpl(this, saved, after, bindings)
  }
  _p_buildProjectionPayload(mapId: string) {
    return __p_buildProjectionPayloadImpl(this, mapId)
  }
  projection(mapId: string, context: { epoch: number; revision: number }) {
    return _projectionImpl(this, mapId, context)
  }
  /** Versioned Walk publication fast path: reuses a complete population-reviewed
   * projection when every intervening light transition was a versioned Walk frame
   * or clock-only advance and the allocation universe, roster version, and world
   * invariants remain unchanged. Direct callers still use projection(). */
  tryProjectionForVersionedWalk(mapId: string, context: { epoch: number; revision: number }, roster: AuthorityRosterVersion, references: AuthorityRuntimeReferences) {
    return _tryProjectionForVersionedWalkImpl(this, mapId, context, roster, references)
  }
  prepareRefresh(actor: AuthorityEntity) {
    return _prepareRefreshImpl(this, actor)
  }
  /**43EE10(actor,index,0,-1,0), including14A timer stop BEFORE raw field
   * replacement, render147 clear and native synchronize(mode1). The remaining
   * four slots are synchronized too; this is never a single-node deletion. */
  _p_removeOverlayLight(value: MutableWorld, ownerIndex: number, index: ObjectLightOverlayIndex, mapId: string, location: Point, offset: Point) {
    return __p_removeOverlayLightImpl(this, value, ownerIndex, index, mapId, location, offset)
  }
  /** Direct host participant for a single already-admitted owner. Script
   * callers use stageOverlayLightRemoval to join their common draft instead. */
  prepareOverlayLightRemoval(actor: AuthorityEntity, index: ObjectLightOverlayIndex): PreparedObjectLights {
    this._p_live()
    check(uint(index) && index <= 3, 'overlay light index0..3 required')
    const value = draft(this._p_view()),
      owner = this._p_owner(actor, value)
    this._p_removeOverlayLight(value, owner.index, index, actor.map.id!, this._p_actorPose(actor), this._p_actorOffset(actor))
    return this._p_prepare(this._p_finish(value))
  }
  _p_overlayScriptBinding() {
    return __p_overlayScriptBindingImpl(this)
  }
  _p_overlayScriptWorld(): ScriptEngine {
    this._p_live()
    return this._p_overlayScriptBinding()
  }
  _p_nativeMaskPrefix(work: OverlayDraft, actor: AuthorityEntity) {
    return __p_nativeMaskPrefixImpl(this, work, actor)
  }
  _p_assertNativeMaskPrefix(frame: SourceFrame, published = false) {
    return __p_assertNativeMaskPrefixImpl(this, frame, published)
  }
  /** Capture at the actual pose setter, after its earlier light effects have
   * staged. Weak keys retain neither the actor nor an expired transaction. */
  captureSourceFramePrefix(actor: AuthorityEntity, transaction: ScriptTransactionDraft) {
    return _captureSourceFramePrefixImpl(this, actor, transaction)
  }
  _p_orderedSourcePrefix(work: OverlayDraft, transaction: ScriptTransactionDraft, operations: readonly unknown[]) {
    return __p_orderedSourcePrefixImpl(this, work, transaction, operations)
  }
  _p_assertOrderedSourcePrefix(frame: Pick<SourceFrame, 'overlay' | 'ordered'>, published = false) {
    return __p_assertOrderedSourcePrefixImpl(this, frame, published)
  }
  _p_readProjectileFrame(join: ProjectileFrameJoin) {
    return __p_readProjectileFrameImpl(this, join)
  }
  _p_projectilePrefix(work: OverlayDraft, join: ProjectileFrameJoin): NativeProjectilePrefix {
    this._p_readProjectileFrame(join)
    const rows = Object.freeze([...work.operations]),
      proof: NativeProjectilePrefix = { ...join, operations: work.operations, rows, published: false }
    this._p_assertProjectilePrefix({ overlay: work, projectile: proof })
    return proof
  }
  _p_assertProjectilePrefix(source: Pick<SourceFrame, 'overlay' | 'projectile'>, published = false) {
    return __p_assertProjectilePrefixImpl(this, source, published)
  }
  _p_overlaySourceFrame(work: OverlayDraft) {
    return __p_overlaySourceFrameImpl(this, work)
  }
  _p_overlayScope(draft: ScriptTransactionDraft, active: boolean): void {
    const engine = this._p_overlayScriptWorld()
    if (active) originalAssertDraft.call(engine, draft)
  }
  _p_overlayStep(work: OverlayDraft, action: 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard') {
    return __p_overlayStepImpl(this, work, action)
  }
  _p_overlayWork(draft: ScriptTransactionDraft) {
    return __p_overlayWorkImpl(this, draft)
  }
  /** Fresh Projectile constructor prefix, on this world's real shared147.
   * Inactive raw slots need no ART nodes/timers. Literal zero is not inactive
   * and is rejected until its genuine resource/sector constructor is joined. */
  reserveProjectilePresentation(owner: AuthorityProjectileBirths, id: string, draft: ScriptTransactionDraft) {
    return _reserveProjectilePresentationImpl(this, owner, id, draft)
  }
  stageProjectileArt(token: AuthorityPendingProjectilePresentation, owner: AuthorityProjectileBirths, id: string, aid: number, draft: ScriptTransactionDraft) {
    return _stageProjectileArtImpl(this, token, owner, id, aid, draft)
  }
  stageOverlayLightRemoval(actor: AuthorityEntity, index: ObjectLightOverlayIndex, draft: ScriptTransactionDraft) {
    return _stageOverlayLightRemovalImpl(this, actor, index, draft)
  }
  /** A reached native overlay-word write clears only render147 bit27. Join the
   * existing ordered light prefix, never a separate canonical render candidate. */
  stageOverlayWordInvalidation(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this._p_stageOverlayMask(actor, draft, 0xf7ffffff)
  }
  /**444270's captured147 mask, joined to the same canonical light/render
   * participant as the frame's earlier raw CURRENT_AID and offset writes. */
  stageOverlayPositionInvalidation(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this._p_stageOverlayMask(actor, draft, 0xf9ffffff)
  }
  /** 444270(mode2) -> 4D9590(mode1). Bit31 is tested BEFORE any
   * slot/ART/node operation. Read the genuine same-draft render prefix rather
   * than infer synchronization from empty Source slots or the final pose.
   * An unset bit needs an ordered synchronization writer, not a neutral result. */
  requireSynchronizedPositionLights(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this._p_worldLive()
    originalAssertDraft.call(this._p_overlayScriptBinding(), draft)
    draft.guard(() => {
      const current = this.readObjectColor(actor, draft)
      check(
        (current.word & 0x80000000) !== 0,
        'Native position light synchronization requires its ordered slot/node producer',
      )
    })
  }
  /**43D0E0(404h) still writes147 when its clear-mask is zero. Keep that
   * equal native write in the real common Source prefix and receipt. */
  stageCorpseRenderFlags(actor: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this._p_stageOverlayMask(actor, draft, 0xffffffff)
  }
  _p_stageOverlayMask(actor: AuthorityEntity, draft: ScriptTransactionDraft, mask: 0xf7ffffff | 0xf9ffffff | 0x89ffffff | 0xffffffff) {
    return __p_stageOverlayMaskImpl(this, actor, draft, mask)
  }
  /**43CCA0 ->443770. Preserve9A90's bit31 gate, all five actual node
   * removals and final147 mask. Do not capture9990 fields or retire the owner. */
  stageProjectileDestruction(world: import('./AuthorityOriginalSpellWorld').default, grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion, births: AuthorityProjectileBirths, actor: AuthorityEntity, transaction: ScriptTransactionDraft) {
    return _stageProjectileDestructionImpl(this, world, grant, births, actor, transaction)
  }
  stagePcCorpseDestruction(owner: import('./AuthorityOriginalPcCorpse').default, transaction: ScriptTransactionDraft) {
    return _stagePcCorpseDestructionImpl(this, owner, transaction)
  }
  stageNpcCorpseDestruction(owner: import('./AuthorityOriginalNpcCorpse').default, transaction: ScriptTransactionDraft) {
    return _stageNpcCorpseDestructionImpl(this, owner, transaction)
  }
  stageNpcDestruction(owner: import('./AuthorityOriginalNpcDestruction').default, world: import('./AuthorityOriginalSpellWorld').default, transaction: ScriptTransactionDraft) {
    return _stageNpcDestructionImpl(this, owner, world, transaction)
  }
  stageBloodDestruction(world: import('./AuthorityOriginalSpellWorld').default, grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation, births: import('./AuthorityBloodBirths').default, actor: AuthorityEntity, transaction: ScriptTransactionDraft) {
    return _stageBloodDestructionImpl(this, world, grant, births, actor, transaction)
  }
  _p_removeOwnerLights(value: MutableWorld, actor: AuthorityEntity) {
    return __p_removeOwnerLightsImpl(this, value, actor)
  }
  readObjectColor(actor: AuthorityEntity, transaction: ScriptTransactionDraft) {
    return _readObjectColorImpl(this, actor, transaction)
  }
  stageObjectColor(actor: AuthorityEntity, transaction: ScriptTransactionDraft, before: Readonly<{ word: number; color: number | null }>, after: Readonly<{ word: number; color: number | null }>) {
    return _stageObjectColorImpl(this, actor, transaction, before, after)
  }
  /** Prefix metadata only: retain world/reference-population lifetime without
   * reviewing every owner. Mutations and their prepared population still do
   * full owner validation. A revoked draft is only a privately captured key;
   * copied DTOs grant no prefix and no public draft method is consulted. */
  hasOverlayLightOperations(draft: ScriptTransactionDraft) {
    return _hasOverlayLightOperationsImpl(this, draft)
  }
  /** Color145/render147 cache pairs do not allocate, move or relink a light.
   * The actual private prefix can use the published fixed-roster finalizer. */
  hasOnlyObjectColorOperations(draft: ScriptTransactionDraft) {
    return _hasOnlyObjectColorOperationsImpl(this, draft)
  }
  _p_applyColorPrefix(value: MutableWorld, operation: ObjectColorOperation, colors: Map<AuthorityEntity, number | null>) {
    return __p_applyColorPrefixImpl(this, value, operation, colors)
  }
  /** Standalone owned subset only. Genuine source lights consume the same
   * private prefix through preparePopulation({...draft}), avoiding two
   * independently prepared candidates for one canonical light epoch. */
  finalizeDraft(transaction: ScriptTransactionDraft) {
    return _finalizeDraftImpl(this, transaction)
  }
  _p_sourceFrameReview(references: AuthorityRuntimeReferences, revision: object) {
    return __p_sourceFrameReviewImpl(this, references, revision)
  }
  /** v4 phase-local scan order: fresh Light allocation guards, one complete
   * genuine Reference population/cache/structural review, then private prefix
   * fences. The reusable weak recipe is only the expected roster. */
  _p_sourceFramePopulation(frame: Pick<SourceFrame, 'references' | 'registry' | 'bindings' | 'revision' | 'review' | 'walkOffset'>) {
    return __p_sourceFramePopulationImpl(this, frame)
  }
  _p_reviewOwnerBindings(bindings: ReadonlyMap<string, OwnerBinding>, review?: AuthorityRuntimeReferencePopulationReview) {
    return __p_reviewOwnerBindingsImpl(this, bindings, review)
  }
  _p_reviewSourceFrame(candidate: LightCandidate, token: object, phase: 'review' | 'installation' | 'publication') {
    return __p_reviewSourceFrameImpl(this, candidate, token, phase)
  }
  /** Published fixed-roster source frame. Physical motion/offset must install
   * BEFORE this ONE light candidate, followed by Aid/Pool. The ordinary Script
   * overlay receipt only proves the join and NEVER applies it early. No new
   * Reference universe, source seed, allocation or binding is minted here. */
  prepareSourceFrame(options: ObjectLightSourceFrameOptions): PreparedObjectLights {
    return this._p_prepareSourceFrame(options)
  }
  /** The selected Walk frame carries one offset and its real AID mask. Color
   * caches have world-wide dependencies, so those frames use the full path. */
  tryPrepareWalkOffsetFrame(options: ObjectLightSourceFrameOptions, roster: AuthorityRosterVersion) {
    return _tryPrepareWalkOffsetFrameImpl(this, options, roster)
  }
  /** A tile crossing inside one sector affects only this owner and the two
   * Ground tile buckets. Cross-sector and color-bearing frames remain full. */
  tryPrepareWalkTileFrame(options: ObjectLightSourceFrameOptions, roster: AuthorityRosterVersion) {
    return _tryPrepareWalkTileFrameImpl(this, options, roster)
  }
  /** A completed center can change only the controlled render word (for
   * example Walk to Stand). It retains the same versioned owner/roster proof
   * as an offset frame, without manufacturing a physical movement. */
  tryPrepareWalkWordFrame(options: ObjectLightSourceFrameOptions, roster: AuthorityRosterVersion) {
    return _tryPrepareWalkWordFrameImpl(this, options, roster)
  }
  /** Only the actual World/Birth motion tape can join poses with removal.
   * Generic callers retain the mask-only commuting contract. */
  prepareProjectileFrame(world: import('./AuthorityOriginalSpellWorld').default, grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalProjectileMotion, births: AuthorityProjectileBirths, transaction: ScriptTransactionDraft) {
    return _prepareProjectileFrameImpl(this, world, grant, births, transaction)
  }
  /** Blood3 retains its own actual World/owner grant and ordered removal tape. */
  prepareBloodFrame(world: import('./AuthorityOriginalSpellWorld').default, grant: import('./AuthorityOriginalSpellWorld').AuthorityOriginalBloodAnimation, births: import('./AuthorityBloodBirths').default, transaction: ScriptTransactionDraft) {
    return _prepareBloodFrameImpl(this, world, grant, births, transaction)
  }
  _p_prepareSourceFrame(options: ObjectLightSourceFrameOptions, projectileJoin?: ProjectileFrameJoin, walkOffset?: WalkOffsetFrame) {
    return __p_prepareSourceFrameImpl(this, options, projectileJoin, walkOffset)
  }
  /** DD020/DD320/DE4F0. An all-loaded placement follows native detach/prepend.
   * The reached cross-sector old/new loaded gates deliberately remain swapped. */
  prepareMove(actor: AuthorityEntity, mapId: string, location: Point, offset?: Point): PreparedObjectLights {
    return this.prepareMoves([{ actor, mapId, location, ...(offset ? { offset } : {}) }])
  }
  _p_move(value: MutableWorld, actor: AuthorityEntity, mapId: string, location: Point, offset: Point, offsetOnly?: boolean) {
    return __p_moveImpl(this, value, actor, mapId, location, offset, offsetOnly)
  }
  /** Actual CEA0/CF60 wrappers also change inactive source field slots. */
  prepareOwnerFlags(actor: AuthorityEntity, flags: number, set: boolean): PreparedObjectLights {
    return this.prepareOwnerFlagWrites([{ actor, flags, set }])
  }
  _p_flags(value: MutableWorld, actor: AuthorityEntity, flags: number, set: boolean) {
    return __p_flagsImpl(this, value, actor, flags, set)
  }
  /** Ordered poses from an independently authenticated native owner. This
   * light primitive grants no actor/movement authority; unlike ordinary party
   * placement it retains repeated/equal writes of one actual light owner. */
  prepareSourceMoves(rows: readonly ObjectLightMove[]) {
    return _prepareSourceMovesImpl(this, rows)
  }
  prepareMoves(rows: readonly ObjectLightMove[]): PreparedObjectLights {
    return this.prepareChanges({ moves: rows })
  }
  prepareOwnerFlagWrites(rows: readonly ObjectLightFlagWrite[]): PreparedObjectLights {
    return this.prepareChanges({ flags: rows })
  }
  /** One participant per outer transaction. Party placements and script Off
   * writes must share this baseline, rather than enlist sequential snapshots. */
  prepareChanges(changes: {
    readonly moves?: readonly ObjectLightMove[]
    readonly flags?: readonly ObjectLightFlagWrite[]
  }) {
    return _prepareChangesImpl(this, changes)
  }
  prepareAmbient(colors: OriginalObjectLightAmbient) {
    return _prepareAmbientImpl(this, colors)
  }
  /** Capture physical-slot fields (9990), then retire nodes (9A90). The Entity
   * remains allocated; stable modern ECS lifetime is independent of a light. */
  prepareRelease(actor: AuthorityEntity) {
    return _prepareReleaseImpl(this, actor)
  }
  /** Bind only an explicitly selected catalog seed to an already published
   * allocation. Pending NPC/item resources must register first in the enclosing
   * transaction; a matching ID alone never authorizes a new light owner. */
  prepareBind(actor: AuthorityEntity, seedPath: string) {
    return _prepareBindImpl(this, actor, seedPath)
  }
  /** A real Manager registration is the allocation capability. The candidate
   * registry must be installed before apply; a template's path or stable ID
   * never substitutes for captureEntityAllocation on the published Entity. */
  prepareBirth(actor: AuthorityEntity, seedPath: string, registration: StagedEntityRegistration, placement: { mapId: string; location: Point; offset?: Point }) {
    return _prepareBirthImpl(this, actor, seedPath, registration, placement)
  }
  /** Remove the host binding while keeping the modern Entity allocation.
   * Call before a retained birth becomes inactive or its allocation retires. */
  prepareUnbind(actor: AuthorityEntity) {
    return _prepareUnbindImpl(this, actor)
  }
  prepareRestore(input: unknown, options: {
      readonly placements?: readonly ObjectLightMove[]
      readonly registration?: StagedEntityRegistration
      readonly renderState?: PreparedAuthorityRenderState
    } = {}) {
    return _prepareRestoreImpl(this, input, options)
  }
  _p_readSnapshot(input: unknown, bindings: Map<string, OwnerBinding>, finalPoses: readonly { actor: AuthorityEntity; mapId: string; location: Point; offset: Point }[], version: 1 | 2) {
    return __p_readSnapshotImpl(this, input, bindings, finalPoses, version)
  }
  _p_stepDueTimers(world: AuthorityObjectLightSnapshot, clockMs: number) {
    return __p_stepDueTimersImpl(this, world, clockMs)
  }
  /** Server clock pump. A tick with no due event only changes clock2: it does
   * not run the complete owner population review or resample Light poses.
   * The next event and every public projection still take that review. */
  advanceServerClock(timestamp: number, options: { paused?: boolean } = {}) {
    return _advanceServerClockImpl(this, timestamp, options)
  }
  /** A distinct clock2 pump. Equal-due insertion prepends; requeues wait for
   * the end of this dispatch pass, including zero-interval animations. */
  advance(timestamp: number, options: { paused?: boolean } = {}) {
    return _advanceImpl(this, timestamp, options)
  }
  _p_nextFrame(node: OriginalObjectLightNode) {
    return __p_nextFrameImpl(this, node)
  }
  _p_frame(
    state: OriginalObjectLightState,
    slot: OriginalObjectLightSlot,
    node: OriginalObjectLightNode,
  ): OriginalObjectLightState {
    const next = this._p_nextFrame(node)
    return advanceOriginalObjectLightFrame(state, slot, next.aid, next.offset)
  }
  /** Scalar-only diagnostics; no pending allocations or world maps escape. */
  diagnostics(): Readonly<{ disposed: boolean; pendingParticipants: number }> {
    return Object.freeze({
      disposed: this._p_disposed,
      pendingParticipants: this._p_pending.size + this._p_populations.size + this._p_pendingOverlayDrafts.size,
    })
  }
  dispose() {
    return _disposeImpl(this)
  }
}

// Hoisted defining-owner entrypoints are safe for Ref to capture during the
// module cycle; actual class methods are captured only after this class exists.
export const lightPopulationReadMetadata = AuthorityObjectLights.prototype.readSeedPopulationOperationMetadata,
  lightPopulationNativeMetadata = AuthorityObjectLights.prototype.isSeedPopulationOperationNative,
  lightPopulationPerformLoop = AuthorityObjectLights.prototype.performSeedPopulationLoop,
  lightPopulationPerformOriginalRow = AuthorityObjectLights.prototype.performSeedPopulationCurrentOriginalRow
export function readAuthorityObjectLightSeedPopulationOperationMetadata(
  operation: AuthorityObjectLightSeedPopulationOperation,
): AuthorityObjectLightSeedPopulationOperationMetadata {
  const { owner } = lightPopulationBinding(operation)
  return lightPopulationApply(lightPopulationReadMetadata, owner, [operation])
}
export function isAuthorityObjectLightSeedPopulationOperationNative(
  operation: AuthorityObjectLightSeedPopulationOperation,
): boolean {
  try {
    const { owner } = lightPopulationBinding(operation)
    return lightPopulationApply(lightPopulationNativeMetadata, owner, [operation]) as boolean
  } catch {
    return false
  }
}
export function performAuthorityObjectLightSeedPopulationLoop(
  operation: AuthorityObjectLightSeedPopulationOperation,
  native: boolean,
): void {
  const { owner } = lightPopulationBinding(operation)
  lightPopulationApply(lightPopulationPerformLoop, owner, [operation, native])
}
export function performAuthorityObjectLightSeedPopulationCurrentOriginalRow(
  operation: AuthorityObjectLightSeedPopulationOperation,
): void {
  const { owner } = lightPopulationBinding(operation)
  lightPopulationApply(lightPopulationPerformOriginalRow, owner, [operation])
}

export const lightDiagnosticHash = createHash,
  lightDiagnosticJson = JSON.stringify
export const lightDiagnosticObject = Object.prototype,
  lightDiagnosticArray = Array.prototype,
  lightDiagnosticDescriptor = Object.getOwnPropertyDescriptor,
  lightDiagnosticPrototype = Object.getPrototypeOf,
  lightDiagnosticOwn = Object.hasOwn
export function lightDiagnosticGlobals(): boolean {
  if (!callbackFreeMetadataGlobals() || lightDiagnosticPrototype(lightDiagnosticArray) !== lightDiagnosticObject)
    return false
  const a = lightDiagnosticDescriptor(lightDiagnosticObject, 'toJSON'),
    b = lightDiagnosticDescriptor(lightDiagnosticArray, 'toJSON')
  return (
    (!a || (lightDiagnosticOwn(a, 'value') && a.value === undefined)) &&
    (!b || (lightDiagnosticOwn(b, 'value') && b.value === undefined))
  )
}

export const reserveProjectilePresentation = AuthorityObjectLights.prototype.reserveProjectilePresentation,
  stageProjectileArt = AuthorityObjectLights.prototype.stageProjectileArt
export function reserveAuthorityProjectilePresentation(
  owner: AuthorityObjectLights,
  ...args: Parameters<AuthorityObjectLights['reserveProjectilePresentation']>
): AuthorityPendingProjectilePresentation {
  return Reflect.apply(reserveProjectilePresentation, owner, args)
}
export function stageAuthorityProjectileArt(
  owner: AuthorityObjectLights,
  ...args: Parameters<AuthorityObjectLights['stageProjectileArt']>
): ReturnType<AuthorityObjectLights['stageProjectileArt']> {
  return Reflect.apply(stageProjectileArt, owner, args)
}
