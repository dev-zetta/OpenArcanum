import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from './AuthorityOriginalAttackNative'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from './AuthorityOriginalCurrentAid'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataJson,
} from './AuthorityCallbackFreeMetadata'
import { isOriginalSourceHistoryMetadataCallbackFree } from './OriginalSourceHistory'
import { isAuthorityEditorSpatialMetadataCallbackFree } from './AuthorityEditorSpatialOrder'
import {
  captureOriginalSourceHistoryPlanningLifetime,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from './OriginalSourceHistory'
import {
  captureAuthorityEditorSpatialOrderPlanningLifetime,
  assertAuthorityEditorSpatialOrderPlanningLifetime,
  disposeAuthorityEditorSpatialOrderPlanningLifetime,
  type AuthorityEditorSpatialOrderPlanningLifetime,
} from './AuthorityEditorSpatialOrder'

import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import GameMap from '../../shared/map/GameMap'
import Entity from '../../shared/entity/Entity'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import Manager, {
  beginManagerPlanningAllocationCohort,
  includeManagerPlanningAllocationCohort,
  sealManagerPlanningAllocationCohort,
  assertManagerPlanningAllocationCohort,
  disposeManagerPlanningAllocationCohort,
  readManagerEntityAllocationLeaseCurrent,
  type EntityPlanningAllocationCohort,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceRouteCapture,
} from './AuthorityStaticReferenceQueries'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import AuthorityRuntimeReferences, {
  reviewAuthorityRuntimeReferenceRoutePrefix,
  assertBoundAuthorityRuntimeReferenceRoutePrefix,
  revokeBoundAuthorityRuntimeReferenceRoutePrefix,
  isAuthorityRuntimeReferenceRoutePrefixEnvironmentCurrent,
  matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision,
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferencePlanningPopulationForGroundCapture,
  assertAuthorityRuntimeReferencePlanningPopulation,
  captureAuthorityRuntimeReferencePlanningGroundHistory,
  assertAuthorityRuntimeReferencePlanningGroundHistoryChildren,
  type AuthorityRuntimeReferencePlanningPopulation,
  assertAuthorityRuntimeReferencePlanningRewindCandidate,
  assertAuthorityRuntimeReferencePlanningRewindJoin,
  type AuthorityRuntimeReferencePlanningRewind,
  assertAuthorityRuntimeReferenceSpatialView,
  readAuthorityRuntimeReferenceSpatialSnapshot,
  readAuthorityRuntimeReferenceSpatialMember,
  type AuthorityRuntimeReferenceSpatialView,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import { reviewRetainedAuthorityGroundPopulation } from './AuthorityRuntimeReferences'
import type { PreparedPartyPlacement } from './AuthorityPartyPlacement'
import type { AuthorityRosterVersion } from './AuthorityRosterVersion'
import { readAuthorityPartyPlacementGroundStep } from './AuthorityPartyPlacementPhysical'
import {
  readOriginalSourceHistory,
  type OriginalSourceHistory,
  type OriginalSourceHistoryObject,
} from './OriginalSourceHistory'
import { readAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from './AuthorityEditorSpatialOrder'
import { type OriginalRuntimeInitialRows } from './OriginalRuntimeReferences'
import {
  insertOriginalGroundObject,
  originalGroundObjectOrderKey,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from './OriginalGroundObjectOrder'
import { sameAuthorityWorld } from './AuthorityWorldScope'

import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import {
  createAuthorityLookupPlanningData,
  readAuthorityLookupPlanningOwn,
  readAuthorityLookupPlanningField,
  readAuthorityLookupPlanningPoint,
  readAuthorityLookupPlanningRecord,
  recordAuthorityLookupPlanningMap,
  pinAuthorityLookupPlanningAccessor,
  pinAuthorityLookupPlanningPrototype,
  assertAuthorityLookupPlanningData,
  disposeAuthorityLookupPlanningData,
  withAuthorityLookupPlanningIdentityBorrow,
  type AuthorityLookupPlanningData,
} from './AuthorityRawPlanningData'
import {
  BUCKET,
  LIMIT,
  array,
  canonicalApply,
  canonicalWeakDelete,
  canonicalWeakMapConstructor,
  check,
  data,
  handle,
  hkey,
  ordering,
  planningDeref,
  planningFreeze,
  planningMapSize,
  planningPreparedGround,
  planningWeakDelete,
  planningWeakGet,
  planningWeakSet,
  point,
  regionIsFrozen,
  routeApply,
  routeFreeze,
  routeMapDelete,
  routeMapGet,
  routePrefixProtocol,
  routePrefixReferenceRevoke,
  routePrefixWeakGet,
  routePrefixWork,
  routeStringify,
  sameHandle,
  samePose,
  sectorAt,
  signedCoordinate,
  skey,
  tkey,
  type AllocationRowReader,
  type AuthoritySourceGroundCanonicalSnapshot,
  type AuthoritySourceGroundPlanningImage,
  type AuthoritySourceGroundPlanningRewind,
  type AuthoritySourceGroundPlanningRow,
  type AuthoritySourceGroundPlanningRows,
  type AuthoritySourceGroundPlanningSnapshot,
  type AuthoritySourceGroundRoutePrefixMetadata,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRouteQuery,
  type Candidate,
  type CanonicalGroundSnapshot,
  type Entry,
  type GroundPlanningImage,
  type GroundPlanningRewind,
  type LoadedMove,
  type Point,
  type PreparedSourceGroundOrder,
  type ReadJournal,
  type RouteLeaseClose,
  type RoutePrefixWork,
  type RouteQueryProof,
  type Scope,
  type SourceGroundEvent,
  type SourceGroundFactsWrite,
  type SourceGroundInsertion,
  type SourceGroundRow,
  type SourceGroundSector,
  type SourceGroundTile,
  type State,
} from './ground-order/support'
import {
  _m__p_markPlanningRewind as __p_markPlanningRewindImpl,
  _m_preparePlanningRewind as _preparePlanningRewindImpl,
  _m_rebasePlanningAfterRewind as _rebasePlanningAfterRewindImpl,
  _m_capturePlanningImageForAttack as _capturePlanningImageForAttackImpl,
  _m_capturePlanningImageForPc as _capturePlanningImageForPcImpl,
  _m__p_capturePlanningImage as __p_capturePlanningImageImpl,
  _m_assertPlanningImage as _assertPlanningImageImpl,
  _m__p_assertPlanningImageData as __p_assertPlanningImageDataImpl,
  _m_disposePlanningImage as _disposePlanningImageImpl,
  _m_captureCanonicalSnapshot as _captureCanonicalSnapshotImpl,
  _m__p_canonical as __p_canonicalImpl,
  _m__p_canonicalMember as __p_canonicalMemberImpl,
  _m_readCanonicalRow as _readCanonicalRowImpl,
  _m__p_canonicalAddress as __p_canonicalAddressImpl,
  _m_queryCanonicalLoadedRows as _queryCanonicalLoadedRowsImpl,
  _m_queryCanonicalFindRows as _queryCanonicalFindRowsImpl,
  _m__p_live as __p_liveImpl,
  _m_canShareRoutePairingClose as _canShareRoutePairingCloseImpl,
  _m__p_plainPhysicalPose as __p_plainPhysicalPoseImpl,
  _m__p_entry as __p_entryImpl,
  _m__p_review as __p_reviewImpl,
  _m__p_actorFacts as __p_actorFactsImpl,
  _m__p_captureReadJournal as __p_captureReadJournalImpl,
  _m__p_referenceRevision as __p_referenceRevisionImpl,
  _m_assertPreparedRouteRead as _assertPreparedRouteReadImpl,
  _m_readPreparedRouteRollbackRevision as _readPreparedRouteRollbackRevisionImpl,
  _m__p_validate as __p_validateImpl,
  _m__p_poseGuard as __p_poseGuardImpl,
  _m__p_routePoseCapture as __p_routePoseCaptureImpl,
  _m__p_assertRouteQuery as __p_assertRouteQueryImpl,
  _m__p_routeProviderAfter as __p_routeProviderAfterImpl,
  _m__p_routeLeaseCurrent as __p_routeLeaseCurrentImpl,
  _m__p_routePrefix as __p_routePrefixImpl,
  _m_readRoutePrefixMetadata as _readRoutePrefixMetadataImpl,
  _m_performRoutePrefix as _performRoutePrefixImpl,
  _m__p_routeActorBody as __p_routeActorBodyImpl,
  _m__p_routeCheckedFacts as __p_routeCheckedFactsImpl,
} from './ground-order/methods-1'
import {
  _m__p_routeFacts as __p_routeFactsImpl,
  _m_queryRouteRows as _queryRouteRowsImpl,
  _m_queryRouteRectangleRows as _queryRouteRectangleRowsImpl,
  _m__p_routeDisposeParts as __p_routeDisposePartsImpl,
  _m_withRouteQueryIdentityBorrow as _withRouteQueryIdentityBorrowImpl,
  _m__p_known as __p_knownImpl,
  _m__p_detachedFacts as __p_detachedFactsImpl,
  _m__p_insert as __p_insertImpl,
  _m__p_candidate as __p_candidateImpl,
  _m__p_openCandidate as __p_openCandidateImpl,
  _m__p_prepareLoadedMove as __p_prepareLoadedMoveImpl,
  _m_begin as _beginImpl,
  _m_stage as _stageImpl,
  _m_read as _readImpl,
  _m_queryLoadedRows as _queryLoadedRowsImpl,
  _m_queryFind as _queryFindImpl,
  _m_diagnosticStateFingerprint as _diagnosticStateFingerprintImpl,
  _m_snapshot as _snapshotImpl,
  _m__p_matchMembers as __p_matchMembersImpl,
  _m_prepareFacts as _prepareFactsImpl,
  _m__p_sealCandidate as __p_sealCandidateImpl,
  _m_prepareRestore as _prepareRestoreImpl,
  _m__p_reviewWalkOffset as __p_reviewWalkOffsetImpl,
  _m__p_operation as __p_operationImpl,
  _m_dispose as _disposeImpl,
} from './ground-order/methods-2'
export {
  type AuthoritySourceGroundCanonicalSnapshot,
  type AuthoritySourceGroundPlanningImage,
  type AuthoritySourceGroundPlanningRaw,
  type AuthoritySourceGroundPlanningRewind,
  type AuthoritySourceGroundPlanningRow,
  type AuthoritySourceGroundPlanningRows,
  type AuthoritySourceGroundPlanningSnapshot,
  type AuthoritySourceGroundPlanningWord,
  type AuthoritySourceGroundRoutePrefixMetadata,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRouteQuery,
  type PreparedSourceGroundOrder,
  type SourceGroundEvent,
  type SourceGroundFactsWrite,
  type SourceGroundInsertion,
  type SourceGroundRow,
  type SourceGroundSector,
  type SourceGroundSnapshot,
  type SourceGroundTile,
} from './ground-order/support'

export default class AuthoritySourceGroundOrder {
  readonly identity: string
  readonly profile = 'source-loaded-links-v1' as const
  _p_scope: Scope | null
  _p_coverage = new Map<string, SourceGroundSector>()
  _p_state: State
  _p_epoch = 0
  _p_pending = new Map<object, Candidate>()
  _p_retired = new WeakSet<object>()
  _p_readJournalCandidates = new canonicalWeakMapConstructor<Candidate, ReadJournal>()
  _p_readJournalReceipts = new canonicalWeakMapConstructor<PreparedSourceGroundOrder, ReadJournal>()
  _p_planningRewinds = new WeakMap<object, GroundPlanningRewind>()
  _p_planningImages = new WeakMap<object, GroundPlanningImage>()
  _p_planningOpen = new Set<AuthoritySourceGroundPlanningImage>()
  _p_canonicalRetiring = false
  _p_canonicalSnapshots = new canonicalWeakMapConstructor<
    AuthoritySourceGroundCanonicalSnapshot,
    CanonicalGroundSnapshot
  >()
  _p_routeQueries = new Map<AuthoritySourceGroundRouteQuery, RouteQueryProof>()
  _p_factDtos = new WeakMap<Entry, OriginalGroundOrderObject>()
  _p_factOrders = new WeakMap<OriginalGroundOrderObject, string>()

  constructor(
    options: {
      manager: Manager
      maps: ReadonlyMap<string, AuthorityMap>
      references: AuthorityRuntimeReferences
      initialRows: OriginalRuntimeInitialRows
      modernInsertions: readonly SourceGroundInsertion[]
      sourceOffset?: (actor: AuthorityEntity) => Point | null
      sourceCurrentAid?: (actor: AuthorityEntity) => number | null
    } & ({ history: OriginalSourceHistory; editor?: never } | { editor: AuthorityEditorSpatialOrder; history?: never }),
  ) {
    check(
      options.manager instanceof Manager &&
        options.manager.gameEngine.options.headless === true &&
        options.manager.systems.size === 0 &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.maps instanceof Map &&
        !types.isProxy(options.maps) &&
        options.maps.size > 0 &&
        options.maps.size <= 64,
      'real authoritative world and runtime registry required',
    )
    check(
      options.sourceOffset === undefined ||
        (typeof options.sourceOffset === 'function' &&
          !types.isProxy(options.sourceOffset) &&
          !types.isAsyncFunction(options.sourceOffset)),
      'synchronous offset reader required',
    )
    check(
      options.sourceCurrentAid === undefined ||
        (typeof options.sourceCurrentAid === 'function' &&
          !types.isProxy(options.sourceCurrentAid) &&
          !types.isAsyncFunction(options.sourceCurrentAid)),
      'synchronous current-AID reader required',
    )
    const mapRows = [...options.maps].map(([id, map]) => {
      check(
        map.id === id &&
          map.entityManager === (options.manager as unknown) &&
          Number.isSafeInteger(map.width) &&
          map.width > 0 &&
          Number.isSafeInteger(map.height) &&
          map.height > 0,
        'canonical finite map geometry required',
      )
      const width = map.width,
        height = map.height,
        region = map.loadedSectorRegion
      const json = JSON,
        stringify = json.stringify,
        serializedRegion = map.loadedSectorRegion
      const immutableRegion =
        region === serializedRegion &&
        stringify === routeStringify &&
        (region === null ||
          (typeof region === 'object' &&
            callbackFreeMetadataJson(region) &&
            regionIsFrozen(region) &&
            !('toJSON' in region)))
      const regionSignature = routeApply(stringify, json, [serializedRegion]) as string
      return { id, map, width, height, region, regionSignature, immutableRegion }
    })
    check(
      mapRows.every(row => sameAuthorityWorld(mapRows[0]!.map, row.map)),
      'maps must share one canonical world',
    )
    check(!!options.history !== !!options.editor, 'exactly one genuine initial link boundary required')
    const boundary = options.history ?? options.editor!,
      historyMaps = options.history
        ? readOriginalSourceHistory(options.history, options.initialRows, options.manager)
        : readAuthorityEditorSpatialOrder(options.editor!, options.initialRows, options.manager),
      prototypeKeys = new Set(options.initialRows.rows.filter(row => row.kind === 'prototype').map(row => row.key))
    this._p_scope = {
      manager: options.manager,
      maps: options.maps,
      mapRows,
      references: options.references,
      history: options.history,
      editor: options.editor,
      initialRows: options.initialRows,
      sourceOffset: options.sourceOffset,
      sourceCurrentAid: options.sourceCurrentAid,
      prototypeKeys,
    }
    const snapshot = options.references.snapshot(),
      active = snapshot.rows.filter(row => row.active && !(row.sourceRowKey && prototypeKeys.has(row.sourceRowKey)))
    check(
      snapshot.rows.every(row => row.active || row.memberKey === null),
      'inactive retained execution allocations require lifecycle admission',
    )
    const sources = new Map<string, AuthorityRuntimeReferenceRow>()
    for (const row of active)
      if (row.sourceRowKey) {
        check(!sources.has(row.sourceRowKey), 'duplicate source allocation row')
        sources.set(row.sourceRowKey, row)
      }
    const state: State = {
      entries: new Map(),
      handles: new Map(),
      loaded: new Map(),
      find: new Map(),
      revision: options.references.allocationRevision(),
    }
    this._p_state = state
    const sourceKeys = new Map<string, string>()
    for (const source of boundary.objects) {
      const row = sources.get(source.key)
      check(
        row &&
          row.mapId === source.mapId &&
          row.typeId === source.type &&
          row.prototypeId === source.prototypeId &&
          row.rawObjectId === source.rawObjectId,
        'source history differs from genuine runtime row',
      )
      const pose = this._p_tile({ mapId: source.mapId, location: source.location }),
        execution = options.references.resolve(row.handle)
      const entry = this._p_entry(row, source, pose, execution?.entity ?? null)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
      sourceKeys.set(source.key, entry.key)
      this._p_review(entry, true)
    }
    check(sources.size === sourceKeys.size, 'history omits a source runtime row')
    for (const map of historyMaps) {
      check(options.maps.has(map.mapId), 'source map is outside this world')
      for (const sector of map.sectors) {
        const address = this._p_sector({ mapId: map.mapId, sector: sector.sector }),
          key = skey(address)
        check(!this._p_coverage.has(key), 'duplicate source sector coverage')
        this._p_coverage.set(key, address)
        for (const bucket of sector.loaded) {
          const tile = this._p_tile({ mapId: map.mapId, location: bucket.location }),
            keys = bucket.rows.map(key => {
              const current = sourceKeys.get(key)
              check(current, 'unknown source loaded row')
              return current
            })
          check(!state.loaded.has(tkey(tile)) && keys.length <= BUCKET, 'duplicate or oversized source loaded bucket')
          state.loaded.set(tkey(tile), Object.freeze(keys))
          for (const key of keys) {
            const entry = state.entries.get(key)!
            check(entry.pose && !entry.loaded && samePose(entry.pose, tile), 'source loaded membership differs')
            state.entries.set(key, { ...entry, loaded: tile })
          }
        }
      }
      for (const bucket of map.find) {
        const address = this._p_sector({ mapId: map.mapId, sector: bucket.sector })
        // The coverage roster records empty supplied sectors independently.
        if (bucket.rows.length === 0) continue
        const keys = bucket.rows.map(key => {
          const current = sourceKeys.get(key)
          check(current, 'unknown source Find row')
          return current
        })
        check(!state.find.has(skey(address)) && keys.length <= BUCKET, 'duplicate or oversized source Find bucket')
        state.find.set(skey(address), Object.freeze(keys))
        for (const key of keys) {
          const entry = state.entries.get(key)!
          check(
            entry.pose && !entry.find && skey(sectorAt(entry.pose)) === skey(address),
            'source Find membership differs',
          )
          state.entries.set(key, { ...entry, find: address })
        }
      }
    }
    check(this._p_coverage.size <= 4096, 'aggregate source loaded coverage exceeds admission bound')
    // Complete geometry is attested only for exact supplied SECs, including
    // empty SECs. An extra eager geometry sector is not an empty object proof.
    for (const row of mapRows) {
      const region = row.region
      check(
        region &&
          Number.isInteger(region.x) &&
          Number.isInteger(region.y) &&
          Number.isInteger(region.width) &&
          region.width > 0 &&
          Number.isInteger(region.height) &&
          region.height > 0 &&
          region.width * region.height <= 4096,
        'explicit complete already-loaded region required',
      )
      let count = 0
      for (let y = region.y; y < region.y + region.height; y++)
        for (let x = region.x; x < region.x + region.width; x++) {
          check(
            this._p_coverage.has(skey({ mapId: row.id, sector: [x, y] })),
            'loaded geometry lacks a source SEC supplier',
          )
          count++
        }
      check(
        [...this._p_coverage.values()].filter(sector => sector.mapId === row.id).length === count,
        'source sector lies outside loaded geometry',
      )
    }
    const modernKeys = new Set<string>(),
      modernIdentity: unknown[] = []
    for (const input of array(options.modernInsertions)) {
      const item = data(input, ['actor', 'loaded', 'find']),
        actor = item.actor as AuthorityEntity,
        currentHandle = options.references.handleFor(actor),
        row = currentHandle ? active.find(row => sameHandle(row.handle, currentHandle)) : undefined
      check(
        row && row.sourceRowKey === null && !modernKeys.has(row.key),
        'modern insertion requires a unique genuine non-source actor',
      )
      const execution = options.references.resolve(row.handle)
      check(execution && execution.entity === actor, 'modern insertion allocation differs')
      const pose = this._p_pose(actor),
        entry = this._p_entry(row, null, pose, actor)
      modernKeys.add(row.key)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
      if (item.find !== null) {
        const address = this._p_sector(item.find)
        check(skey(address) === skey(sectorAt(pose)), 'modern Find address differs from pose')
        this._p_attach(state, entry.key, address)
      }
      if (item.loaded !== null) {
        const address = this._p_tile(item.loaded)
        check(samePose(address, pose), 'modern loaded address differs from pose')
        this._p_insert(state, entry.key, address)
      }
      modernIdentity.push([row.key, item.loaded, item.find])
    }
    check(
      state.entries.size <= LIMIT &&
        active.length === state.entries.size &&
        active.every(row => state.entries.has(row.key)),
      'explicit initial acquisition omits an active runtime allocation or exceeds admission bound',
    )
    this.identity = createHash('sha256')
      .update(
        JSON.stringify([
          this.profile,
          boundary.identity,
          options.references.identity,
          [...this._p_coverage.values()],
          modernIdentity,
        ]),
      )
      .digest('hex')
    this._p_validate(state)
  }

  _p_markPlanningRewind(candidate: Candidate, phase: GroundPlanningRewind['phase']) {
    return __p_markPlanningRewindImpl(this, candidate, phase)
  }
  preparePlanningRewind(old: AuthoritySourceGroundPlanningImage, prepared: PreparedSourceGroundOrder, reference?: AuthorityRuntimeReferencePlanningRewind) {
    return _preparePlanningRewindImpl(this, old, prepared, reference)
  }
  rebasePlanningAfterRewind(receipt: AuthoritySourceGroundPlanningRewind, population?: AuthorityRuntimeReferencePlanningPopulation) {
    return _rebasePlanningAfterRewindImpl(this, receipt, population)
  }
  disposePlanningRewind(receipt: AuthoritySourceGroundPlanningRewind): void {
    const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(this._p_planningRewinds, receipt) as GroundPlanningRewind | undefined)
        : undefined
    if (!binding) return
    binding.phase = 'disposed'
    planningWeakDelete.call(this._p_planningRewinds, receipt)
  }

  assertPlanningCurrentAidProvider(provider: ((actor: AuthorityEntity) => number | null) | null): void {
    const scope = this._p_scope
    check(
      scope && scope.sourceCurrentAid === (provider ?? undefined),
      'planning current-AID provider belongs to another live owner',
    )
  }
  /** Dynamic Source words require the actual Native/World/service/AID join;
   * raw authored fields remain baseline DATA, not current-word permission. */
  capturePlanningImageForAttack(population: AuthorityRuntimeReferencePlanningPopulation, native: AuthorityOriginalAttackNative, capture: AuthorityOriginalAttackPlanningCapture, aid: AuthorityOriginalCurrentAidAttackPlanningState, draft: ScriptTransactionDraft) {
    return _capturePlanningImageForAttackImpl(this, population, native, capture, aid, draft)
  }
  /** PC-owned read-only image. Dynamic peer words come from the actual
   * CurrentAid observation, independently of Native callback capabilities. */
  capturePlanningImageForPc(population: AuthorityRuntimeReferencePlanningPopulation, server: import('./AuthorityServer').AuthorityServer, services: import('./AuthorityServer').AuthorityServerPcPlanningServices, world: import('./AuthorityOriginalSpellWorld').default, parent: AuthorityEntity, aid: import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState, draft: ScriptTransactionDraft) {
    return _capturePlanningImageForPcImpl(this, population, server, services, world, parent, aid, draft)
  }
  assertPlanningOffsetProvider(provider: ((actor: AuthorityEntity) => Point | null) | undefined): void {
    const scope = this._p_scope
    check(scope && scope.sourceOffset === provider, 'planning source offset provider belongs to another live owner')
  }
  _p_planningLive(capture = false): Scope {
    const scope = this._p_scope
    check(
      scope && (!capture || planningMapSize.call(this._p_pending) === 0),
      'planning image requires quiescent source links',
    )
    return scope
  }
  /** Raw structural capture only. Caller performs the complete callbackful
   * validateCurrent/reference/Source reviews outside, followed by pure assert. */
  capturePlanningImage(population: AuthorityRuntimeReferencePlanningPopulation): AuthoritySourceGroundPlanningImage {
    return this._p_capturePlanningImage(population, false)
  }
  /** NPC reservations use the actual retained ordering owner. Editor-order
   * worlds keep the original generic proof; no caller flag selects sharing. */
  capturePlanningImageForNpc(
    population: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningImage {
    const scope = this._p_planningLive(true)
    return this._p_capturePlanningImage(population, !!scope.history)
  }
  /** Explicit Source-only joined entry. The old generic capture contract is unchanged. */
  capturePlanningImageWithReferenceHistory(
    population: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningImage {
    return this._p_capturePlanningImage(population, true)
  }
  _p_capturePlanningImage(population: AuthorityRuntimeReferencePlanningPopulation, joinedHistory: boolean, native: GroundNativePlanning | null = null, pc: GroundPcPlanning | null = null) {
    return __p_capturePlanningImageImpl(this, population, joinedHistory, native, pc)
  }
  assertPlanningImage(cap: AuthoritySourceGroundPlanningImage, expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation) {
    return _assertPlanningImageImpl(this, cap, expectedPopulation)
  }
  _p_assertPlanningImageRaw(binding: GroundPlanningImage): void {
    assertAuthorityRawPlanningData(binding.raw)
    for (let i = 0; i < binding.rowRecipes.length; i++) assertAuthorityRawPlanningData(binding.rowRecipes[i]!)
  }
  /** Generic and rewind paths ALWAYS retain the full History Map review. */
  _p_assertPlanningImageData(binding: GroundPlanningImage, scope: Scope) {
    return __p_assertPlanningImageDataImpl(this, binding, scope)
  }
  readPlanningImage(cap: AuthoritySourceGroundPlanningImage): AuthoritySourceGroundPlanningRows {
    planningImageAssert.call(this, cap)
    return (planningWeakGet.call(this._p_planningImages, cap) as GroundPlanningImage).value
  }
  readPlanningActors(cap: AuthoritySourceGroundPlanningImage): readonly WeakRef<AuthorityEntity>[] {
    planningImageAssert.call(this, cap)
    return (planningWeakGet.call(this._p_planningImages, cap) as GroundPlanningImage).actors
  }
  readPlanningSnapshot(
    cap: AuthoritySourceGroundPlanningImage,
    expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
  ): AuthoritySourceGroundPlanningSnapshot {
    planningImageAssert.call(this, cap, expectedPopulation)
    const binding = planningWeakGet.call(this._p_planningImages, cap) as GroundPlanningImage
    return planningFreeze({ value: binding.value, actors: binding.actors })
  }
  disposePlanningImage(cap: AuthoritySourceGroundPlanningImage) {
    return _disposePlanningImageImpl(this, cap)
  }

  /** Reuse the exact already-acquired full seed. No new Source walk, offset
   * supplier or ART provider runs here, and no live writer lane is activated. */
  captureCanonicalSnapshot(image: AuthoritySourceGroundPlanningImage, population: AuthorityRuntimeReferencePlanningPopulation, referenceView: AuthorityRuntimeReferenceSpatialView) {
    return _captureCanonicalSnapshotImpl(this, image, population, referenceView)
  }
  _p_canonical(cap: AuthoritySourceGroundCanonicalSnapshot) {
    return __p_canonicalImpl(this, cap)
  }
  /** Private generation/lifetime only. This makes no mutable ECS/raw verdict. */
  assertCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): void {
    this._p_canonical(cap)
  }
  readCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): AuthoritySourceGroundPlanningRows {
    return this._p_canonical(cap).value
  }
  readCanonicalSeed(cap: AuthoritySourceGroundCanonicalSnapshot): AuthoritySourceGroundPlanningSnapshot {
    return this._p_canonical(cap).seed
  }
  _p_canonicalMember(binding: CanonicalGroundSnapshot, row: AuthoritySourceGroundPlanningRow) {
    return __p_canonicalMemberImpl(this, binding, row)
  }
  readCanonicalRow(cap: AuthoritySourceGroundCanonicalSnapshot, low: number, high: number) {
    return _readCanonicalRowImpl(this, cap, low, high)
  }
  _p_canonicalAddress(binding: CanonicalGroundSnapshot, mapId: string, x: number, y: number, sector: boolean) {
    return __p_canonicalAddressImpl(this, binding, mapId, x, y, sector)
  }
  queryCanonicalLoadedRows(cap: AuthoritySourceGroundCanonicalSnapshot, mapId: string, x: number, y: number, typeMask: number, exclusionMask = 3) {
    return _queryCanonicalLoadedRowsImpl(this, cap, mapId, x, y, typeMask, exclusionMask)
  }
  queryCanonicalFindRows(cap: AuthoritySourceGroundCanonicalSnapshot, mapId: string, x: number, y: number) {
    return _queryCanonicalFindRowsImpl(this, cap, mapId, x, y)
  }
  disposeCanonicalSnapshot(cap: AuthoritySourceGroundCanonicalSnapshot): void {
    if (cap && typeof cap === 'object') canonicalApply(canonicalWeakDelete, this._p_canonicalSnapshots, [cap])
  }

  _p_live() {
    return __p_liveImpl(this)
  }
  _p_tile(value: unknown): SourceGroundTile {
    const input = data(value, ['mapId', 'location']),
      map = typeof input.mapId === 'string' ? this._p_scope?.maps.get(input.mapId) : undefined,
      location = point(input.location)
    check(
      map && location[0] >= 0 && location[1] >= 0 && location[0] < map.width * 64 && location[1] < map.height * 64,
      'tile outside canonical world',
    )
    return Object.freeze({ mapId: input.mapId as string, location })
  }
  _p_sector(value: unknown): SourceGroundSector {
    const input = data(value, ['mapId', 'sector']),
      map = typeof input.mapId === 'string' ? this._p_scope?.maps.get(input.mapId) : undefined,
      sector = point(input.sector)
    check(
      map && sector[0] >= 0 && sector[1] >= 0 && sector[0] < map.width && sector[1] < map.height,
      'sector outside canonical world',
    )
    return Object.freeze({ mapId: input.mapId as string, sector })
  }
  _p_covered(tile: SourceGroundTile): void {
    check(this._p_coverage.has(skey(sectorAt(tile))), 'query requires complete already-loaded source coverage')
  }
  /** Exact service pairing only; this does not select a current map, enumerate
   * the world, or turn a raw handle into an execution capability. */
  assertReferences(references: AuthorityRuntimeReferences): void {
    check(this._p_live().references === references, 'source ground order belongs to different runtime references')
  }
  /** Current callback topology only. Never substitutes for #live, Raw,
   * allocation, Source or lifetime validation. Unknown shapes use old fences. */
  canShareRoutePairingClose(query: AuthoritySourceGroundRouteQuery, references: AuthorityRuntimeReferences, pairing: unknown) {
    return _canShareRoutePairingCloseImpl(this, query, references, pairing)
  }
  /** Geometry/source admission only; this does not enumerate or grant a query. */
  assertCovered(tile: SourceGroundTile): void {
    this._p_live()
    this._p_covered(this._p_tile(tile))
  }
  _p_pose(actor: AuthorityEntity): SourceGroundTile {
    return this._p_tile({ mapId: actor.map.id, location: [actor.base.location.x, actor.base.location.y] })
  }
  _p_matchesPhysicalPose(actor: AuthorityEntity, entry: Entry): boolean {
    const mapId = actor.map.id,
      x = actor.base.location.x,
      y = actor.base.location.y,
      map = typeof mapId === 'string' ? this._p_scope?.maps.get(mapId) : undefined
    check(signedCoordinate(x) && signedCoordinate(y), 'signed32 coordinate pair required')
    check(map && x >= 0 && y >= 0 && x < map.width * 64 && y < map.height * 64, 'tile outside canonical world')
    const expected = entry.pose
    check(expected, 'unjournaled physical movement')
    return mapId === expected.mapId && x === expected.location[0] && y === expected.location[1]
  }
  /** A null result keeps the original pose-provider and allocation sequence. */
  _p_plainPhysicalPose(actor: AuthorityEntity, entry: Entry, scope: Scope) {
    return __p_plainPhysicalPoseImpl(this, actor, entry, scope)
  }
  _p_entry(row: AuthorityRuntimeReferenceRow, source: OriginalSourceHistoryObject | null, pose: SourceGroundTile | null, actor: AuthorityEntity | null, candidate?: Candidate) {
    return __p_entryImpl(this, row, source, pose, actor, candidate)
  }
  _p_review(entry: Entry, physical: boolean, candidate?: Candidate, plainPose = false, readAllocation?: AllocationRowReader) {
    return __p_reviewImpl(this, entry, physical, candidate, plainPose, readAllocation)
  }
  _p_facts(entry: Entry, offset?: Point, candidate?: Candidate): OriginalGroundOrderObject {
    const actor = this._p_review(entry, false, candidate)
    if (!actor) {
      check(entry.source, 'inactive allocation has no ordering facts')
      return Object.freeze({ ...entry.source, id: entry.key })
    }
    return this._p_actorFacts(entry, actor, offset)
  }
  _p_actorFacts(entry: Entry, actor: AuthorityEntity, offset?: Point) {
    return __p_actorFactsImpl(this, entry, actor, offset)
  }
  _p_captureReadJournal(prepared: PreparedSourceGroundOrder, token: object) {
    return __p_captureReadJournalImpl(this, prepared, token)
  }
  _p_markReadJournal(candidate: Candidate, phase: ReadJournal['phase']): void {
    const proof = routeApply(planningWeakGet, this._p_readJournalCandidates, [candidate]) as ReadJournal | undefined
    if (!proof) return
    if (phase === 'discarded' && (proof.phase === 'undone' || proof.phase === 'published')) return
    proof.phase = phase
    if (phase === 'applied') proof.appliedEpoch = this._p_epoch
    if (phase === 'undone') proof.rollbackEpoch = this._p_epoch
  }
  _p_referenceRevision(scope: Scope, state: State, observed: object) {
    return __p_referenceRevisionImpl(this, scope, state, observed)
  }
  assertPreparedRouteRead(prepared: PreparedSourceGroundOrder, expectedEpoch: number) {
    return _assertPreparedRouteReadImpl(this, prepared, expectedEpoch)
  }
  readPreparedRouteRollbackRevision(prepared: PreparedSourceGroundOrder, expectedEpoch: number) {
    return _readPreparedRouteRollbackRevisionImpl(this, prepared, expectedEpoch)
  }
  _p_validate(state: State, requireRevision = true, splice?: Map<string, OriginalGroundOrderObject | null>, plainPose = false, readAllocation?: AllocationRowReader) {
    return __p_validateImpl(this, state, requireRevision, splice, plainPose, readAllocation)
  }
  _p_captureSpliceFacts(entry: Entry, splice: Map<string, OriginalGroundOrderObject | null>): void {
    // The preceding physical review refreshed the executable DTO. Metadata
    // rows supply their original ordering data directly.
    const facts = entry.actor
      ? this._p_factDtos.get(entry)
      : entry.source && Object.freeze({ ...entry.source, id: entry.key })
    check(entry.loaded && facts, 'audited splice requires a loaded row with ordering facts')
    splice.set(entry.key, facts)
  }
  _p_poseGuard(state: State) {
    return __p_poseGuardImpl(this, state)
  }
  _p_routePrefixCurrent: RoutePrefixWork | null = null
  _p_routePrefixExecuting: RoutePrefixWork | null = null
  _p_routePrefixNative = 0
  _p_routePrefixFallback = 0
  _p_routePrefixFaults = 0
  _p_routePrefixRevoke(work: RoutePrefixWork): void {
    if (!work.native) return
    work.native = false
    if (this._p_routePrefixExecuting === work) this._p_routePrefixExecuting = null
    if (work.metadata) routePrefixReferenceRevoke(work.metadata.references, work.operation)
  }
  _p_routePoseCapture() {
    return __p_routePoseCaptureImpl(this)
  }
  /** Passive defining-owner check only; every invocation rereads actual DATA
   * before the private cohort's irreversible lifetime revocation check.
   * No successful verdict survives a callback. */
  _p_assertRouteQuery(query: AuthoritySourceGroundRouteQuery) {
    return __p_assertRouteQueryImpl(this, query)
  }
  _p_routeObserve<T>(query: AuthoritySourceGroundRouteQuery, read: () => T): T {
    const work = this._p_routePrefixExecuting
    if (work && work.native && work.query === query) this._p_routePrefixRevoke(work)
    this._p_assertRouteQuery(query)
    return this._p_routeProviderAfter(query, read)
  }
  /** Only the fixed synchronous sequences below share an adjacent boundary.
   * Their defining-owner gaps use private DATA or captured Raw DATA operations;
   * every real provider still closes before any next provider can execute. */
  _p_routeProviderAfter<T>(query: AuthoritySourceGroundRouteQuery, read: () => T) {
    return __p_routeProviderAfterImpl(this, query, read)
  }
  _p_routeLeaseCurrent(entry: Entry, query: AuthoritySourceGroundRouteQuery, closed: RouteLeaseClose, adjacent: boolean) {
    return __p_routeLeaseCurrentImpl(this, entry, query, closed, adjacent)
  }
  _p_routePrefix(entry: Entry, query: AuthoritySourceGroundRouteQuery, closed: RouteLeaseClose, includeActivePose: boolean) {
    return __p_routePrefixImpl(this, entry, query, closed, includeActivePose)
  }
  readRoutePrefixMetadata(operation: AuthoritySourceGroundRoutePrefixOperation) {
    return _readRoutePrefixMetadataImpl(this, operation)
  }
  performRoutePrefix(operation: AuthoritySourceGroundRoutePrefixOperation, native: boolean) {
    return _performRoutePrefixImpl(this, operation, native)
  }
  routePrefixDiagnostics(): Readonly<{ native: number; fallback: number; faults: number }> {
    return routeFreeze({
      native: this._p_routePrefixNative,
      fallback: this._p_routePrefixFallback,
      faults: this._p_routePrefixFaults,
    })
  }
  _p_routeActor(entry: Entry, query: AuthoritySourceGroundRouteQuery, closed: RouteLeaseClose): AuthorityEntity | null {
    return this._p_routePrefix(entry, query, closed, false)
  }
  _p_routeActorBody(entry: Entry, query: AuthoritySourceGroundRouteQuery, closed: RouteLeaseClose, scope: Scope) {
    return __p_routeActorBodyImpl(this, entry, query, closed, scope)
  }
  _p_routeCheckedFacts(entry: Entry, query: AuthoritySourceGroundRouteQuery) {
    return __p_routeCheckedFactsImpl(this, entry, query)
  }
  /** Only fixed defining-owner DATA selectors are supplied here. No callback,
   * recipe or successful verdict is retained across a gameplay provider. */
  _p_routeData<T>(read: (raw: AuthorityRawPlanningData) => T): T {
    const raw = createAuthorityRawPlanningData()
    try {
      return read(raw)
    } finally {
      disposeAuthorityRawPlanningData(raw)
    }
  }
  _p_routeFacts(entry: Entry, query: AuthoritySourceGroundRouteQuery) {
    return __p_routeFactsImpl(this, entry, query)
  }
  /** Only an actual same-world Static capture may select this narrower
   * physical-completeness purpose. Public queryLoadedRows remains unchanged. */
  captureRouteQuery(queries: AuthorityStaticReferenceQueries): AuthoritySourceGroundRouteQuery {
    check(this._p_scope, 'disposed source ground order')
    assertAuthorityStaticReferenceRouteCapture(queries, this, this._p_scope.references)
    return this._p_routePoseCapture()
  }
  queryRouteRows(query: AuthoritySourceGroundRouteQuery, input: SourceGroundTile, typeMask: number) {
    return _queryRouteRowsImpl(this, query, input, typeMask)
  }
  /** One native bounded rectangle, in high/low then canonical bucket order.
   * Empty buckets require only private native-map reads; every nonempty bucket
   * keeps the unchanged single-cell providers, selector and closing proofs. */
  queryRouteRectangleRows(query: AuthoritySourceGroundRouteQuery, firstInput: SourceGroundTile, lastInput: SourceGroundTile, typeMask: number) {
    return _queryRouteRectangleRowsImpl(this, query, firstInput, lastInput, typeMask)
  }
  _p_disposeRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    const proof = routeApply(routeMapGet, this._p_routeQueries, [query]) as RouteQueryProof | undefined
    if (!proof) return
    routeApply(routeMapDelete, this._p_routeQueries, [query])
    const manager = routeApply(planningDeref, proof.manager, []) as Manager | undefined
    this._p_routeDisposeParts(manager, proof.cohort, proof.raw)
  }
  _p_routeDisposeParts(manager: Manager | undefined, cohort: EntityPlanningAllocationCohort | undefined, raw: AuthorityLookupPlanningData) {
    return __p_routeDisposePartsImpl(this, manager, cohort, raw)
  }
  /** The actual acquired query owns this synchronous identity-only scope.
   * Ordinary assertions still read every physical and private lifetime fact. */
  withRouteQueryIdentityBorrow<T>(query: AuthoritySourceGroundRouteQuery, body: () => T) {
    return _withRouteQueryIdentityBorrowImpl(this, query, body)
  }
  assertRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    this._p_assertRouteQuery(query)
  }
  disposeRouteQuery(query: AuthoritySourceGroundRouteQuery): void {
    this._p_disposeRouteQuery(query)
  }
  /** Resource bookkeeping only, including after disposal/staleness. */
  routeQueryCount(): number {
    return routeApply(planningMapSize, this._p_routeQueries, []) as number
  }
  _p_known(state: State, input: unknown, candidate?: Candidate) {
    return __p_knownImpl(this, state, input, candidate)
  }
  _p_prefixFacts(entry: Entry, candidate?: Candidate, offset?: Point): OriginalGroundOrderObject {
    const captured = candidate?.facts.get(entry.key),
      facts = captured
        ? Object.freeze({ ...captured, ...(offset ? { screenOffset: offset } : {}) })
        : this._p_facts(entry, offset, candidate)
    originalGroundObjectOrderKey(facts)
    return facts
  }
  _p_detachedFacts(entry: Entry, value: unknown) {
    return __p_detachedFactsImpl(this, entry, value)
  }
  _p_acceptFacts(state: State, entry: Entry, facts: OriginalGroundOrderObject, candidate: Candidate): void {
    candidate.facts.set(entry.key, facts)
    candidate.offsets.set(entry.key, facts.screenOffset)
    state.entries.set(entry.key, { ...entry, screenOffset: facts.screenOffset, ordering: ordering(facts) })
  }
  _p_insert(state: State, key: string, tile: SourceGroundTile, offset?: Point, candidate?: Candidate, splice?: ReadonlyMap<string, OriginalGroundOrderObject | null>) {
    return __p_insertImpl(this, state, key, tile, offset, candidate, splice)
  }
  _p_attach(state: State, key: string, address: SourceGroundSector): void {
    const entry = state.entries.get(key)!,
      previous = state.find.get(skey(address)) ?? []
    check(!entry.find && previous.length < BUCKET, 'duplicate or oversized Find link')
    state.find.set(skey(address), Object.freeze([key, ...previous]))
    state.entries.set(key, { ...entry, find: address })
  }
  _p_unlink(state: State, key: string, kind: 'loaded' | 'find'): void {
    const entry = state.entries.get(key)!,
      address = entry[kind]
    check(address, `${kind} unlink requires membership`)
    const bucketKey = kind === 'loaded' ? tkey(address as SourceGroundTile) : skey(address as SourceGroundSector),
      buckets = state[kind],
      next = buckets.get(bucketKey)!.filter(other => other !== key)
    if (next.length) buckets.set(bucketKey, Object.freeze(next))
    else buckets.delete(bucketKey)
    state.entries.set(key, { ...entry, [kind]: null })
  }
  _p_candidate(token: object, create = false) {
    return __p_candidateImpl(this, token, create)
  }

  _p_openCandidate(token: object) {
    return __p_openCandidateImpl(this, token)
  }

  /** Prepare one same-sector splice using detached ordering data from its
   * full before-state scan. The ordinary participant still validates each
   * live phase independently. */
  prepareLoadedMove(input: LoadedMove): PreparedSourceGroundOrder {
    return this._p_prepareLoadedMove(input, false)
  }

  /** Standalone player steps collect the destination order during preparation.
   * A matching reversible placement lets preflight review only the mover.
   * Apply still reviews the entire roster after the physical step. */
  prepareLoadedPlayerStep(input: LoadedMove, placement?: PreparedPartyPlacement): PreparedSourceGroundOrder {
    return this._p_prepareLoadedMove(input, true, placement)
  }

  prepareLoadedWalkOffset(input: LoadedMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    return this._p_prepareLoadedMove(input, false, undefined, roster)
  }

  /** The selected player can cross one tile inside its loaded sector. Review
   * both affected buckets before/after application; publication checks versions. */
  prepareLoadedWalkTile(input: LoadedMove, roster: AuthorityRosterVersion): PreparedSourceGroundOrder {
    return this._p_prepareLoadedMove(input, false, undefined, roster, true)
  }

  _p_prepareLoadedMove(input: LoadedMove, auditAtPreflight: boolean, placement?: PreparedPartyPlacement, roster?: AuthorityRosterVersion, walkTile = false) {
    return __p_prepareLoadedMoveImpl(this, input, auditAtPreflight, placement, roster, walkTile)
  }

  /** Bind one genuine final allocation universe before translating the ordered
   * semantic journal. Merely appearing in this universe creates no links. */
  begin(token: object, allocations: AuthorityRuntimeReferenceCandidate, registry: ReadonlyMap<string, Entity>) {
    return _beginImpl(this, token, allocations, registry)
  }

  stage(token: object, input: SourceGroundEvent) {
    return _stageImpl(this, token, input)
  }
  membership(
    input: OriginalObjectHandle,
    token?: object,
  ): Readonly<{ loaded: SourceGroundTile | null; find: SourceGroundSector | null }> {
    const state = token ? this._p_candidate(token).after : this._p_state
    if (!token) this._p_validate(state)
    const entry = this._p_known(state, input)
    return Object.freeze({ loaded: entry.loaded, find: entry.find })
  }
  /** Row-local maintained state, including active allocations with no links.
   * This is not a complete bucket query or an Entity execution capability. */
  read(input: OriginalObjectHandle) {
    return _readImpl(this, input)
  }
  queryLoadedRows(input: SourceGroundTile, typeMask: number, exclusionMask = 3) {
    return _queryLoadedRowsImpl(this, input, typeMask, exclusionMask)
  }
  queryLoaded(input: SourceGroundTile, typeMask: number, exclusionMask = 3): readonly OriginalObjectHandle[] {
    return Object.freeze(this.queryLoadedRows(input, typeMask, exclusionMask).map(row => row.handle))
  }
  /** Read-only same-world join for internal draft query consumers. This grants
   * no journal token, allocation, loaded membership or execution object. */
  assertWorld(manager: Manager, maps: ReadonlyMap<string, AuthorityMap>, references: AuthorityRuntimeReferences): void {
    const scope = this._p_live()
    check(
      scope.manager === manager && scope.maps === maps && scope.references === references,
      'foreign draft query world',
    )
  }
  queryRevision(): number {
    this._p_live()
    return this._p_epoch
  }
  queryFind(input: SourceGroundSector) {
    return _queryFindImpl(this, input)
  }
  validateCurrent(): void {
    this._p_validate(this._p_state)
  }
  /** Read-only diagnostic digest of the complete maintained link storage.
   * No Source/Entity provider is dispatched and no validation verdict is
   * cached. This is neither a save nor a planning/allocation capability;
   * live operations still run their full fresh preflight/apply/undo guards. */
  diagnosticStateFingerprint() {
    return _diagnosticStateFingerprintImpl(this)
  }
  snapshot() {
    return _snapshotImpl(this)
  }
  _p_matchMembers(state: State, members: ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow>) {
    return __p_matchMembersImpl(this, state, members)
  }
  _p_installedMembers(): ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow> {
    const scope = this._p_scope!,
      rows = scope.references.snapshot().rows,
      members = new Map<string, AuthorityRuntimeReferenceCandidateRow>()
    for (const row of rows) {
      const current = scope.references.allocationRow(row.handle)
      check(current, 'current allocation disappeared')
      members.set(row.key, current)
    }
    return members
  }
  prepare(token: object): PreparedSourceGroundOrder {
    try {
      const candidate = this._p_candidate(token, true)
      this._p_validate(candidate.before)
      return this._p_sealCandidate(token, candidate)
    } catch (error) {
      this.discard(token)
      throw error
    }
  }
  /** Facts-only callers can stage a detached batch without consulting any
   * physical providers. Review the entire before state once before sealing.
   * Preflight and the after-state review still read the live population. */
  prepareFacts(writes: readonly SourceGroundFactsWrite[]) {
    return _prepareFactsImpl(this, writes)
  }
  _p_sealCandidate(token: object, candidate: Candidate) {
    return __p_sealCandidateImpl(this, token, candidate)
  }
  /** Restore direct arrays against exact genuine final allocation lifetimes.
   * A prepared reference restore may additionally retain omitted future rows,
   * but only as inactive/unlinked history. Reference and physical restore apply
   * first; this metadata rolls back before either outer participant rewinds. */
  prepareRestore(input: unknown, options?: {
      readonly allocations: AuthorityRuntimeReferenceCandidate
      readonly registry: ReadonlyMap<string, Entity>
    }) {
    return _prepareRestoreImpl(this, input, options)
  }
  static _p_facade(owner: AuthoritySourceGroundOrder, token: object, capturePlanning = true): PreparedSourceGroundOrder {
    const weak = new WeakRef(owner),
      call = (operation: 'preflight' | 'apply' | 'undo' | 'preflightUndo' | 'publish' | 'discard') => {
        const service = weak.deref()
        if (!service && operation === 'discard') return
        check(service, 'expired source ground service')
        service._p_operation(token, operation)
      }
    const prepared = Object.freeze({
      preflight: (after = false) => call(after ? 'preflightUndo' : 'preflight'),
      preflightApply: () => call('preflight'),
      apply: () => call('apply'),
      preflightRollback: () => call('preflightUndo'),
      rollback: () => call('undo'),
      publish: () => call('publish'),
      discard: () => call('discard'),
    })
    if (capturePlanning) {
      planningWeakSet.call(planningPreparedGround, prepared, { owner: weak, token })
      owner._p_captureReadJournal(prepared, token)
    }
    return prepared
  }
  _p_reviewWalkOffset(token: object, candidate: Candidate, phase?: 'before' | 'after') {
    return __p_reviewWalkOffsetImpl(this, token, candidate, phase)
  }
  _p_operation(token: object, operation: 'preflight' | 'apply' | 'undo' | 'preflightUndo' | 'publish' | 'discard') {
    return __p_operationImpl(this, token, operation)
  }
  discard(token: object): void {
    const candidate = this._p_pending.get(token)
    if (candidate) {
      this._p_markPlanningRewind(candidate, 'discarded')
      this._p_markReadJournal(candidate, 'discarded')
    }
    if (this._p_pending.delete(token)) this._p_retired.add(token)
  }
  dispose() {
    return _disposeImpl(this)
  }
}

export const planningImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImage,
  planningImageAssert = AuthoritySourceGroundOrder.prototype.assertPlanningImage,
  planningImageRead = AuthoritySourceGroundOrder.prototype.readPlanningImage,
  planningActorsRead = AuthoritySourceGroundOrder.prototype.readPlanningActors,
  planningSnapshotRead = AuthoritySourceGroundOrder.prototype.readPlanningSnapshot,
  planningImageDispose = AuthoritySourceGroundOrder.prototype.disposePlanningImage
export function captureAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningImageCapture.call(owner, population)
}
export function assertAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): void {
  planningImageAssert.call(owner, image, expectedPopulation)
}
export function readAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): AuthoritySourceGroundPlanningRows {
  return planningImageRead.call(owner, image)
}
export function readAuthoritySourceGroundPlanningActors(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): readonly WeakRef<AuthorityEntity>[] {
  return planningActorsRead.call(owner, image)
}
export function readAuthoritySourceGroundPlanningSnapshot(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningSnapshot {
  return planningSnapshotRead.call(owner, image, expectedPopulation)
}
export function disposeAuthoritySourceGroundPlanningImage(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
): void {
  planningImageDispose.call(owner, image)
}

export const planningOffsetProviderAssert = AuthoritySourceGroundOrder.prototype.assertPlanningOffsetProvider
export function assertAuthoritySourceGroundPlanningOffsetProvider(
  owner: AuthoritySourceGroundOrder,
  provider: ((actor: AuthorityEntity) => Point | null) | undefined,
): void {
  planningOffsetProviderAssert.call(owner, provider)
}

export const groundRewindPrepare = AuthoritySourceGroundOrder.prototype.preparePlanningRewind,
  groundRewindRebase = AuthoritySourceGroundOrder.prototype.rebasePlanningAfterRewind,
  groundRewindDispose = AuthoritySourceGroundOrder.prototype.disposePlanningRewind
export function prepareAuthoritySourceGroundPlanningRewind(
  owner: AuthoritySourceGroundOrder,
  old: AuthoritySourceGroundPlanningImage,
  prepared: PreparedSourceGroundOrder,
  reference?: AuthorityRuntimeReferencePlanningRewind,
): AuthoritySourceGroundPlanningRewind {
  return groundRewindPrepare.call(owner, old, prepared, reference)
}
export function rebaseAuthoritySourceGroundPlanningAfterRewind(
  owner: AuthoritySourceGroundOrder,
  receipt: AuthoritySourceGroundPlanningRewind,
  population?: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return groundRewindRebase.call(owner, receipt, population)
}
export function disposeAuthoritySourceGroundPlanningRewind(
  owner: AuthoritySourceGroundOrder,
  receipt: AuthoritySourceGroundPlanningRewind,
): void {
  groundRewindDispose.call(owner, receipt)
}

export const planningJoinedImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageWithReferenceHistory,
  planningJoinedApply = Reflect.apply
export function captureAuthoritySourceGroundPlanningImageWithReferenceHistory(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(planningJoinedImageCapture, owner, [population])
}

export const planningNpcImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageForNpc
export function captureAuthoritySourceGroundPlanningImageForNpc(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(planningNpcImageCapture, owner, [population])
}

export const canonicalSnapshotCapture = AuthoritySourceGroundOrder.prototype.captureCanonicalSnapshot,
  canonicalSnapshotAssert = AuthoritySourceGroundOrder.prototype.assertCanonicalSnapshot,
  canonicalSnapshotRead = AuthoritySourceGroundOrder.prototype.readCanonicalSnapshot,
  canonicalSeedRead = AuthoritySourceGroundOrder.prototype.readCanonicalSeed,
  canonicalRowRead = AuthoritySourceGroundOrder.prototype.readCanonicalRow,
  canonicalLoadedQuery = AuthoritySourceGroundOrder.prototype.queryCanonicalLoadedRows,
  canonicalFindQuery = AuthoritySourceGroundOrder.prototype.queryCanonicalFindRows,
  canonicalSnapshotDispose = AuthoritySourceGroundOrder.prototype.disposeCanonicalSnapshot
export function captureAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  image: AuthoritySourceGroundPlanningImage,
  population: AuthorityRuntimeReferencePlanningPopulation,
  references: AuthorityRuntimeReferenceSpatialView,
): AuthoritySourceGroundCanonicalSnapshot {
  return canonicalApply(canonicalSnapshotCapture, owner, [image, population, references])
}
export function assertAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): void {
  canonicalApply(canonicalSnapshotAssert, owner, [cap])
}
export function readAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): AuthoritySourceGroundPlanningRows {
  return canonicalApply(canonicalSnapshotRead, owner, [cap])
}
export function readAuthoritySourceGroundCanonicalRow(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  low: number,
  high: number,
): AuthoritySourceGroundPlanningRow | null {
  return canonicalApply(canonicalRowRead, owner, [cap, low, high])
}
export function queryAuthoritySourceGroundCanonicalLoadedRows(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
  typeMask: number,
  exclusionMask = 3,
): readonly AuthoritySourceGroundPlanningRow[] {
  return canonicalApply(canonicalLoadedQuery, owner, [cap, mapId, x, y, typeMask, exclusionMask])
}
export function queryAuthoritySourceGroundCanonicalFindRows(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
): readonly AuthoritySourceGroundPlanningRow[] {
  return canonicalApply(canonicalFindQuery, owner, [cap, mapId, x, y])
}
export function disposeAuthoritySourceGroundCanonicalSnapshot(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): void {
  canonicalApply(canonicalSnapshotDispose, owner, [cap])
}

export function readAuthoritySourceGroundCanonicalSeed(
  owner: AuthoritySourceGroundOrder,
  cap: AuthoritySourceGroundCanonicalSnapshot,
): AuthoritySourceGroundPlanningSnapshot {
  return canonicalApply(canonicalSeedRead, owner, [cap])
}

export const routeQueryCapture = AuthoritySourceGroundOrder.prototype.captureRouteQuery,
  routeRowsQuery = AuthoritySourceGroundOrder.prototype.queryRouteRows,
  routeQueryAssert = AuthoritySourceGroundOrder.prototype.assertRouteQuery,
  routeQueryDispose = AuthoritySourceGroundOrder.prototype.disposeRouteQuery,
  routeQueryCount = AuthoritySourceGroundOrder.prototype.routeQueryCount
export const routeRectangleRowsQuery = AuthoritySourceGroundOrder.prototype.queryRouteRectangleRows,
  routeIdentityBorrow = AuthoritySourceGroundOrder.prototype.withRouteQueryIdentityBorrow
export function withAuthoritySourceGroundRouteIdentityBorrow<T>(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  body: () => T,
): T {
  return routeApply(routeIdentityBorrow, owner, [query, body]) as T
}
export function captureAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  queries: AuthorityStaticReferenceQueries,
): AuthoritySourceGroundRouteQuery {
  return routeApply(routeQueryCapture, owner, [queries])
}
export function queryAuthoritySourceGroundRouteRows(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  tile: SourceGroundTile,
  mask: number,
): readonly SourceGroundRow[] {
  return routeApply(routeRowsQuery, owner, [query, tile, mask])
}
export function queryAuthoritySourceGroundRouteRectangleRows(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  first: SourceGroundTile,
  last: SourceGroundTile,
  mask: number,
): readonly SourceGroundRow[] {
  return routeApply(routeRectangleRowsQuery, owner, [query, first, last, mask])
}
export function assertAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
): void {
  routeApply(routeQueryAssert, owner, [query])
}
export function disposeAuthoritySourceGroundRouteQuery(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
): void {
  routeApply(routeQueryDispose, owner, [query])
}
export function readAuthoritySourceGroundRouteQueryCount(owner: AuthoritySourceGroundOrder): number {
  return routeApply(routeQueryCount, owner, [])
}

export const routeString = String,
  routeOriginalPairing = AuthoritySourceGroundOrder.prototype.assertReferences,
  routePairingInspect = AuthoritySourceGroundOrder.prototype.canShareRoutePairingClose
export function canShareAuthoritySourceGroundRoutePairingClose(
  owner: AuthoritySourceGroundOrder,
  query: AuthoritySourceGroundRouteQuery,
  references: AuthorityRuntimeReferences,
  pairing: unknown,
): boolean {
  try {
    return routeApply(routePairingInspect, owner, [query, references, pairing]) as boolean
  } catch {
    return false
  }
}

export const routeJournalAssert = AuthoritySourceGroundOrder.prototype.assertPreparedRouteRead,
  routeJournalRollback = AuthoritySourceGroundOrder.prototype.readPreparedRouteRollbackRevision
export function assertAuthoritySourceGroundPreparedRouteRead(
  owner: AuthoritySourceGroundOrder,
  prepared: PreparedSourceGroundOrder,
  expectedEpoch: number,
): void {
  routeApply(routeJournalAssert, owner, [prepared, expectedEpoch])
}
export function readAuthoritySourceGroundPreparedRouteRollbackRevision(
  owner: AuthoritySourceGroundOrder,
  prepared: PreparedSourceGroundOrder,
  expectedEpoch: number,
): number {
  return routeApply(routeJournalRollback, owner, [prepared, expectedEpoch])
}

export const routePrefixRead = AuthoritySourceGroundOrder.prototype.readRoutePrefixMetadata,
  routePrefixPerform = AuthoritySourceGroundOrder.prototype.performRoutePrefix
export function readAuthoritySourceGroundRoutePrefixMetadata(
  operation: AuthoritySourceGroundRoutePrefixOperation,
): AuthoritySourceGroundRoutePrefixMetadata | null {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined,
    owner = work ? (routeApply(planningDeref, work.owner, []) as AuthoritySourceGroundOrder | undefined) : undefined
  return owner
    ? (routeApply(routePrefixRead, owner, [operation]) as AuthoritySourceGroundRoutePrefixMetadata | null)
    : null
}
export function performAuthoritySourceGroundRoutePrefix(
  operation: AuthoritySourceGroundRoutePrefixOperation,
  native: boolean,
): void {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined,
    owner = work ? (routeApply(planningDeref, work.owner, []) as AuthoritySourceGroundOrder | undefined) : undefined
  if (!owner) throw routePrefixProtocol('foreign or expired ordinary Route prefix')
  routeApply(routePrefixPerform, owner, [operation, native])
}

export interface GroundNativePlanning {
  readonly native: WeakRef<AuthorityOriginalAttackNative>
  readonly capture: WeakRef<AuthorityOriginalAttackPlanningCapture>
  readonly state: WeakRef<AuthorityOriginalAttackNativeActorState>
  readonly aid: WeakRef<AuthorityOriginalCurrentAidAttackPlanningState>
  readonly aidOwner: WeakRef<import('./AuthorityOriginalCurrentAid').default>
  readonly draft: WeakRef<ScriptTransactionDraft>
}
export const groundNativeImages = new WeakMap<AuthoritySourceGroundPlanningImage, GroundNativePlanning>()
export let nativeGroundRoutes:
  | Readonly<
      Pick<
        typeof import('./AuthorityOriginalAttackNative'),
        | 'readAuthorityOriginalAttackNativeBindings'
        | 'readAuthorityOriginalAttackNativeActivePlanning'
        | 'readAuthorityOriginalAttackNativePlanningActorState'
        | 'assertAuthorityOriginalAttackNativePlanningWorldServices'
        | 'readAuthorityOriginalAttackNativePlanningGroundPhase'
      > &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalSourceAttackNativeOwners'> &
        Pick<
          typeof import('./AuthorityOriginalCurrentAid'),
          | 'assertAuthorityOriginalCurrentAidAttackPlanningState'
          | 'assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo'
        >
    >
  | undefined
export function groundNativeRoutes() {
  if (!nativeGroundRoutes) {
    const n = require('./AuthorityOriginalAttackNative') as typeof import('./AuthorityOriginalAttackNative'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      a = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    nativeGroundRoutes = Object.freeze({
      readAuthorityOriginalAttackNativeBindings: n.readAuthorityOriginalAttackNativeBindings,
      readAuthorityOriginalAttackNativeActivePlanning: n.readAuthorityOriginalAttackNativeActivePlanning,
      readAuthorityOriginalAttackNativePlanningActorState: n.readAuthorityOriginalAttackNativePlanningActorState,
      assertAuthorityOriginalAttackNativePlanningWorldServices:
        n.assertAuthorityOriginalAttackNativePlanningWorldServices,
      readAuthorityOriginalAttackNativePlanningGroundPhase: n.readAuthorityOriginalAttackNativePlanningGroundPhase,
      readAuthorityOriginalSourceAttackNativeOwners: w.readAuthorityOriginalSourceAttackNativeOwners,
      assertAuthorityOriginalCurrentAidAttackPlanningState: a.assertAuthorityOriginalCurrentAidAttackPlanningState,
      assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo:
        a.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,
    })
  }
  return nativeGroundRoutes
}
export function assertGroundNativePlanning(row: GroundNativePlanning): void {
  const native = planningDeref.call(row.native) as AuthorityOriginalAttackNative | undefined,
    capture = planningDeref.call(row.capture) as AuthorityOriginalAttackPlanningCapture | undefined,
    state = planningDeref.call(row.state) as AuthorityOriginalAttackNativeActorState | undefined,
    aid = planningDeref.call(row.aid) as AuthorityOriginalCurrentAidAttackPlanningState | undefined,
    owner = planningDeref.call(row.aidOwner) as import('./AuthorityOriginalCurrentAid').default | undefined,
    draft = planningDeref.call(row.draft) as ScriptTransactionDraft | undefined
  check(native && capture && state && aid && owner && draft, 'Native Ground supplement lifetime expired')
  const n = groundNativeRoutes(),
    phase = n.readAuthorityOriginalAttackNativePlanningGroundPhase(native, capture, draft, state)
  n.assertAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft, phase)
  if (phase === 'outer-undo')
    n.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(aid, owner, native, capture, draft)
  else n.assertAuthorityOriginalCurrentAidAttackPlanningState(aid, owner, native, capture, draft, phase)
}
export interface GroundPcPlanning {
  readonly server: WeakRef<import('./AuthorityServer').AuthorityServer>
  readonly services: import('./AuthorityServer').AuthorityServerPcPlanningServices
  readonly world: WeakRef<import('./AuthorityOriginalSpellWorld').default>
  readonly player: WeakRef<AuthorityEntity>
  readonly aid: WeakRef<import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState>
  readonly draft: WeakRef<ScriptTransactionDraft>
}
export const groundPcImages = new WeakMap<AuthoritySourceGroundPlanningImage, GroundPcPlanning>()
export let pcGroundApi:
  | Readonly<
      Pick<typeof import('./AuthorityServer'), 'readAuthorityServerPcPlanningServices'> &
        Pick<typeof import('./AuthorityOriginalSpellWorld'), 'readAuthorityOriginalSourcePcPlanningOwners'> &
        Pick<typeof import('./AuthorityOriginalCurrentAid'), 'assertAuthorityOriginalCurrentAidPcPlanningState'>
    >
  | undefined
export function pcGroundRoutes() {
  if (!pcGroundApi) {
    const s = require('./AuthorityServer') as typeof import('./AuthorityServer'),
      w = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
      a = require('./AuthorityOriginalCurrentAid') as typeof import('./AuthorityOriginalCurrentAid')
    pcGroundApi = Object.freeze({
      readAuthorityServerPcPlanningServices: s.readAuthorityServerPcPlanningServices,
      readAuthorityOriginalSourcePcPlanningOwners: w.readAuthorityOriginalSourcePcPlanningOwners,
      assertAuthorityOriginalCurrentAidPcPlanningState: a.assertAuthorityOriginalCurrentAidPcPlanningState,
    })
  }
  return pcGroundApi
}
export function assertGroundPcPlanning(owner: AuthoritySourceGroundOrder, row: GroundPcPlanning): void {
  const server = planningDeref.call(row.server) as import('./AuthorityServer').AuthorityServer | undefined,
    world = planningDeref.call(row.world) as import('./AuthorityOriginalSpellWorld').default | undefined,
    player = planningDeref.call(row.player) as AuthorityEntity | undefined,
    aid = planningDeref.call(row.aid) as
      | import('./AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState
      | undefined,
    draft = planningDeref.call(row.draft) as ScriptTransactionDraft | undefined
  check(server && world && player && aid && draft, 'PC Ground observation expired')
  const r = pcGroundRoutes(),
    physical = r.readAuthorityServerPcPlanningServices(server, row.services, world, player, draft),
    w = r.readAuthorityOriginalSourcePcPlanningOwners(world, player)
  check(physical.ground === owner, 'PC Ground physical owner changed')
  r.assertAuthorityOriginalCurrentAidPcPlanningState(w.currentAid, aid, world, player, draft, 'pre-motion')
}
export const groundPcImageCapture = AuthoritySourceGroundOrder.prototype.capturePlanningImageForPc
export function captureAuthoritySourceGroundPlanningImageForPc(
  owner: AuthoritySourceGroundOrder,
  ...args: Parameters<AuthoritySourceGroundOrder['capturePlanningImageForPc']>
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(groundPcImageCapture, owner, args)
}
export const groundAttackImage = AuthoritySourceGroundOrder.prototype.capturePlanningImageForAttack,
  groundAidProvider = AuthoritySourceGroundOrder.prototype.assertPlanningCurrentAidProvider
export function captureAuthoritySourceGroundPlanningImageForAttack(
  owner: AuthoritySourceGroundOrder,
  population: AuthorityRuntimeReferencePlanningPopulation,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  aid: AuthorityOriginalCurrentAidAttackPlanningState,
  draft: ScriptTransactionDraft,
): AuthoritySourceGroundPlanningImage {
  return planningJoinedApply(groundAttackImage, owner, [population, native, capture, aid, draft])
}
export function assertAuthoritySourceGroundPlanningCurrentAidProvider(
  owner: AuthoritySourceGroundOrder,
  provider: ((actor: AuthorityEntity) => number | null) | null,
): void {
  planningJoinedApply(groundAidProvider, owner, [provider])
}

export const groundDiagnosticHash = createHash,
  groundDiagnosticJson = JSON.stringify,
  groundDiagnosticEach = Map.prototype.forEach,
  groundDiagnosticApply = Reflect.apply
export const groundDiagnosticObject = Object.prototype,
  groundDiagnosticArray = Array.prototype,
  groundDiagnosticDescriptor = Object.getOwnPropertyDescriptor,
  groundDiagnosticPrototype = Object.getPrototypeOf,
  groundDiagnosticOwn = Object.hasOwn
export function groundDiagnosticGlobals(): boolean {
  if (!callbackFreeMetadataGlobals() || groundDiagnosticPrototype(groundDiagnosticArray) !== groundDiagnosticObject)
    return false
  const a = groundDiagnosticDescriptor(groundDiagnosticObject, 'toJSON'),
    b = groundDiagnosticDescriptor(groundDiagnosticArray, 'toJSON')
  return (
    (!a || (groundDiagnosticOwn(a, 'value') && a.value === undefined)) &&
    (!b || (groundDiagnosticOwn(b, 'value') && b.value === undefined))
  )
}
