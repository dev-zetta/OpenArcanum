import type AuthorityOriginalAttackNative from '../AuthorityOriginalAttackNative'
import type {
  AuthorityOriginalAttackPlanningCapture,
  AuthorityOriginalAttackNativeActorState,
} from '../AuthorityOriginalAttackNative'
import type { AuthorityOriginalCurrentAidAttackPlanningState } from '../AuthorityOriginalCurrentAid'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataJson,
} from '../AuthorityCallbackFreeMetadata'
import { isOriginalSourceHistoryMetadataCallbackFree } from '../OriginalSourceHistory'
import { isAuthorityEditorSpatialMetadataCallbackFree } from '../AuthorityEditorSpatialOrder'
import {
  captureOriginalSourceHistoryPlanningLifetime,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from '../OriginalSourceHistory'
import {
  captureAuthorityEditorSpatialOrderPlanningLifetime,
  assertAuthorityEditorSpatialOrderPlanningLifetime,
  disposeAuthorityEditorSpatialOrderPlanningLifetime,
  type AuthorityEditorSpatialOrderPlanningLifetime,
} from '../AuthorityEditorSpatialOrder'

import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'
import GameMap from '../../../shared/map/GameMap'
import Entity from '../../../shared/entity/Entity'
import { readPrototypeNativeComponentGetTarget } from '../../../shared/entity/Prototype'
import { readOwnedRegistryProperty, registryMapGet } from '../../../shared/entity/OwnedRegistryGeneration'
import Manager, {
  beginManagerPlanningAllocationCohort,
  includeManagerPlanningAllocationCohort,
  sealManagerPlanningAllocationCohort,
  assertManagerPlanningAllocationCohort,
  disposeManagerPlanningAllocationCohort,
  readManagerEntityAllocationLeaseCurrent,
  type EntityPlanningAllocationCohort,
  type EntityAllocationLease,
} from '../../../shared/entity/Manager'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceRouteCapture,
} from '../AuthorityStaticReferenceQueries'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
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
} from '../AuthorityRuntimeReferences'
import { reviewRetainedAuthorityGroundPopulation } from '../AuthorityRuntimeReferences'
import type { PreparedPartyPlacement } from '../AuthorityPartyPlacement'
import type { AuthorityRosterVersion } from '../AuthorityRosterVersion'
import { readAuthorityPartyPlacementGroundStep } from '../AuthorityPartyPlacementPhysical'
import {
  readOriginalSourceHistory,
  type OriginalSourceHistory,
  type OriginalSourceHistoryObject,
} from '../OriginalSourceHistory'
import { readAuthorityEditorSpatialOrder, type AuthorityEditorSpatialOrder } from '../AuthorityEditorSpatialOrder'
import { type OriginalRuntimeInitialRows } from '../OriginalRuntimeReferences'
import {
  insertOriginalGroundObject,
  originalGroundObjectOrderKey,
  queryOriginalLoadedGroundObjects,
  type OriginalGroundOrderObject,
} from '../OriginalGroundObjectOrder'
import { sameAuthorityWorld } from '../AuthorityWorldScope'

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
} from '../AuthorityRawPlanningData'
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
} from '../AuthorityRawPlanningData'
import AuthoritySourceGroundOrder from '../AuthoritySourceGroundOrder'
import {
  BUCKET,
  FLAGS,
  LIMIT,
  PLANNING_ROWS_PER_RECIPE,
  PORTAL,
  SCENERY,
  SPELL,
  bits,
  canonicalAdd,
  canonicalAddressKey,
  canonicalAppend,
  canonicalApply,
  canonicalDword,
  canonicalFloor,
  canonicalFreeze,
  canonicalGet,
  canonicalHandleKey,
  canonicalHas,
  canonicalInteger,
  canonicalLive,
  canonicalMapConstructor,
  canonicalSet,
  canonicalSetConstructor,
  canonicalWeakGet,
  canonicalWeakRef,
  canonicalWeakSet,
  check,
  data,
  handle,
  hkey,
  matchesRegionSignature,
  ordering,
  planningDeref,
  planningMapGet,
  planningMapManager,
  planningParse,
  planningPreparedGround,
  planningSector,
  planningSectorKey,
  planningTile,
  planningTileKey,
  planningWeakDelete,
  planningWeakGet,
  planningWeakSet,
  point,
  routeApply,
  routeForEach,
  routeFreeze,
  routeGetDescriptor,
  routeGetPrototype,
  routeHasOwn,
  routeIsProxy,
  routeLeaseGapData,
  routeMapGet,
  routeMapSet,
  routeOwnData,
  routePrefixFaults,
  routePrefixField,
  routePrefixIsInteger,
  routePrefixParser,
  routePrefixPointData,
  routePrefixProtocol,
  routePrefixReferenceAssert,
  routePrefixReferenceReview,
  routePrefixSameDescriptor,
  routePrefixWeakDelete,
  routePrefixWeakGet,
  routePrefixWeakSet,
  routePrefixWork,
  routeSafeInteger,
  routeWeakRef,
  sameHandle,
  samePose,
  sectorContains,
  signedCoordinate,
  unavailablePlanningWord,
  type AllocationRowReader,
  type AuthoritySourceGroundCanonicalSnapshot,
  type AuthoritySourceGroundPlanningImage,
  type AuthoritySourceGroundPlanningRewind,
  type AuthoritySourceGroundPlanningRow,
  type AuthoritySourceGroundPlanningWord,
  type AuthoritySourceGroundRoutePrefixMetadata,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRouteQuery,
  type Candidate,
  type CanonicalGroundSnapshot,
  type Entry,
  type GroundPlanningImage,
  type GroundPlanningRewind,
  type Point,
  type PreparedSourceGroundOrder,
  type ReadJournal,
  type RouteLeaseClose,
  type RoutePrefixWork,
  type RouteQueryProof,
  type Scope,
  type SourceGroundSector,
  type SourceGroundTile,
  type State,
} from './support'
import {
  assertGroundNativePlanning,
  assertGroundPcPlanning,
  groundNativeImages,
  groundNativeRoutes,
  groundPcImages,
  pcGroundRoutes,
  performAuthoritySourceGroundRoutePrefix,
  planningImageAssert,
  routeOriginalPairing,
  routeString,
  type GroundNativePlanning,
  type GroundPcPlanning,
} from '../AuthoritySourceGroundOrder'

export function _m__p_markPlanningRewind(_self: AuthoritySourceGroundOrder, candidate: Candidate, phase: GroundPlanningRewind['phase']): void {
  const rows = candidate.planningRewinds
  if (!rows) return
  for (const row of rows) {
    if (
      row.phase === 'rebased' ||
      row.phase === 'disposed' ||
      row.phase === 'rolled-back' ||
      row.phase === 'published'
    )
      continue
    row.phase = phase
    if (phase === 'applied') row.appliedEpoch = _self._p_epoch
    if (phase === 'rolled-back') row.rollbackEpoch = _self._p_epoch
  }
}

export function _m_preparePlanningRewind(_self: AuthoritySourceGroundOrder, 
  old: AuthoritySourceGroundPlanningImage,
  prepared: PreparedSourceGroundOrder,
  reference?: AuthorityRuntimeReferencePlanningRewind,
): AuthoritySourceGroundPlanningRewind {
  planningImageAssert.call(_self, old)
  const join =
      prepared && typeof prepared === 'object'
        ? (planningWeakGet.call(planningPreparedGround, prepared) as
            | { owner: WeakRef<AuthoritySourceGroundOrder>; token: object }
            | undefined)
        : undefined,
    candidate =
      join && planningDeref.call(join.owner) === _self
        ? (planningMapGet.call(_self._p_pending, join.token) as Candidate | undefined)
        : undefined,
    image = planningWeakGet.call(_self._p_planningImages, old) as GroundPlanningImage | undefined,
    scope = _self._p_planningLive()
  check(!planningWeakGet.call(groundPcImages, old), 'read-only PC planning cannot authorize a Ground rewind')
  check(
    candidate &&
      image &&
      candidate.status === 'sealed' &&
      candidate.before === planningDeref.call(image.state) &&
      candidate.epoch === image.epoch &&
      candidate.before === _self._p_state &&
      candidate.epoch === _self._p_epoch,
    'planning Ground rewind requires exact genuine prepared prefix',
  )
  if (candidate.allocations)
    check(reference, 'planning Ground allocation generation requires its genuine reference rewind')
  if (reference)
    assertAuthorityRuntimeReferencePlanningRewindCandidate(
      scope.references,
      reference,
      image.population,
      candidate.allocations,
    )
  const cap: AuthoritySourceGroundPlanningRewind = Object.freeze({
      profile: 'authority-source-ground-planning-rewind-v1',
      version: 1,
    }),
    binding: GroundPlanningRewind = {
      old,
      before: new WeakRef(candidate.before),
      beforeEpoch: candidate.epoch,
      allocations: candidate.allocations,
      reference,
      phase: 'prepared',
      appliedEpoch: -1,
      rollbackEpoch: -1,
    }
  candidate.planningRewinds ??= new Set()
  candidate.planningRewinds.add(binding)
  planningWeakSet.call(_self._p_planningRewinds, cap, binding)
  return cap
}

export function _m_rebasePlanningAfterRewind(_self: AuthoritySourceGroundOrder, 
  receipt: AuthoritySourceGroundPlanningRewind,
  population?: AuthorityRuntimeReferencePlanningPopulation,
): AuthoritySourceGroundPlanningImage {
  const binding =
      receipt && typeof receipt === 'object'
        ? (planningWeakGet.call(_self._p_planningRewinds, receipt) as GroundPlanningRewind | undefined)
        : undefined,
    scope = _self._p_planningLive(true),
    image = binding
      ? (planningWeakGet.call(_self._p_planningImages, binding.old) as GroundPlanningImage | undefined)
      : undefined
  check(
    binding &&
      image &&
      binding.phase === 'rolled-back' &&
      binding.rollbackEpoch === _self._p_epoch &&
      planningDeref.call(binding.before) === _self._p_state &&
      planningDeref.call(image.state) === _self._p_state &&
      planningDeref.call(image.scope) === scope &&
      planningDeref.call(image.revision) === _self._p_state.revision &&
      image.epoch === binding.beforeEpoch,
    'planning Ground rebase requires its actual completed rollback epoch',
  )
  let nextPopulation: AuthorityRuntimeReferencePlanningPopulation
  if (binding.reference) {
    check(population, 'planning Ground requires the actual renewed reference population')
    assertAuthorityRuntimeReferencePlanningRewindJoin(
      scope.references,
      binding.reference,
      image.population,
      population,
      binding.allocations,
    )
    nextPopulation = population
  } else {
    check(
      population === undefined || population === image.population,
      'planning stable-Refs rewind cannot replace population',
    )
    assertAuthorityRuntimeReferencePlanningPopulation(scope.references, image.population)
    nextPopulation = image.population
  }
  // Exact original physical/flag/word/admission DATA must have returned.
  // No fresh values or caller-supplied offsets can stand in for that proof.
  _self._p_assertPlanningImageData(image, scope)
  const next: AuthoritySourceGroundPlanningImage = Object.freeze({
    profile: 'authority-source-ground-planning-image-v1',
    version: 1,
  })
  planningWeakSet.call(_self._p_planningImages, next, { ...image, population: nextPopulation, epoch: _self._p_epoch })
  const native = planningWeakGet.call(groundNativeImages, binding.old)
  if (native) planningWeakSet.call(groundNativeImages, next, native)
  image.canonicalLive = false
  planningWeakDelete.call(_self._p_planningImages, binding.old)
  _self._p_planningOpen.delete(binding.old)
  _self._p_planningOpen.add(next)
  binding.next = next
  binding.phase = 'rebased'
  return next
}

export function _m_capturePlanningImageForAttack(_self: AuthoritySourceGroundOrder, 
  population: AuthorityRuntimeReferencePlanningPopulation,
  native: AuthorityOriginalAttackNative,
  capture: AuthorityOriginalAttackPlanningCapture,
  aid: AuthorityOriginalCurrentAidAttackPlanningState,
  draft: ScriptTransactionDraft,
): AuthoritySourceGroundPlanningImage {
  const scope = _self._p_planningLive(true),
    n = groundNativeRoutes(),
    b = n.readAuthorityOriginalAttackNativeBindings(native)
  check(
    n.readAuthorityOriginalAttackNativeActivePlanning(native, draft) === capture,
    'actual active Native Ground capture required',
  )
  n.assertAuthorityOriginalAttackNativePlanningWorldServices(native, capture, draft, 'pre-motion')
  const physical = n.readAuthorityOriginalSourceAttackNativeOwners(b.world, native),
    state = n.readAuthorityOriginalAttackNativePlanningActorState(native, capture, draft)
  check(
    physical.ground === _self && physical.manager === scope.manager && physical.maps === scope.maps,
    'actual Native Ground owner pair required',
  )
  n.assertAuthorityOriginalCurrentAidAttackPlanningState(
    aid,
    physical.currentAid,
    native,
    capture,
    draft,
    'pre-motion',
  )
  const supplement: GroundNativePlanning = {
    native: new WeakRef(native),
    capture: new WeakRef(capture),
    state: new WeakRef(state),
    aid: new WeakRef(aid),
    aidOwner: new WeakRef(physical.currentAid),
    draft: new WeakRef(draft),
  }
  return _self._p_capturePlanningImage(population, !!scope.history, supplement)
}

export function _m_capturePlanningImageForPc(_self: AuthoritySourceGroundOrder, 
  population: AuthorityRuntimeReferencePlanningPopulation,
  server: import('../AuthorityServer').AuthorityServer,
  services: import('../AuthorityServer').AuthorityServerPcPlanningServices,
  world: import('../AuthorityOriginalSpellWorld').default,
  parent: AuthorityEntity,
  aid: import('../AuthorityOriginalCurrentAid').AuthorityOriginalCurrentAidPcPlanningState,
  draft: ScriptTransactionDraft,
): AuthoritySourceGroundPlanningImage {
  const scope = _self._p_planningLive(true),
    r = pcGroundRoutes(),
    w = r.readAuthorityOriginalSourcePcPlanningOwners(world, parent),
    physical = r.readAuthorityServerPcPlanningServices(server, services, world, parent, draft)
  check(
    physical.ground === _self && w.manager === scope.manager && w.maps === scope.maps,
    'actual PC Ground owner pair required',
  )
  r.assertAuthorityOriginalCurrentAidPcPlanningState(w.currentAid, aid, world, parent, draft, 'pre-motion')
  const pc: GroundPcPlanning = {
    server: new WeakRef(server),
    services,
    world: new WeakRef(world),
    player: new WeakRef(parent),
    aid: new WeakRef(aid),
    draft: new WeakRef(draft),
  }
  return _self._p_capturePlanningImage(population, !!scope.history, null, pc)
}

export function _m__p_capturePlanningImage(_self: AuthoritySourceGroundOrder, 
  population: AuthorityRuntimeReferencePlanningPopulation,
  joinedHistory: boolean,
  native: GroundNativePlanning | null = null,
  pc: GroundPcPlanning | null = null,
): AuthoritySourceGroundPlanningImage {
  const scope = _self._p_planningLive(true),
    state = _self._p_state,
    refs = readAuthorityRuntimeReferencePlanningPopulationForGroundCapture(scope.references, population),
    raw = createAuthorityRawPlanningData(),
    rowRecipes: AuthorityRawPlanningData[] = []
  // The raw planner snapshots authored words. Dynamic word owners require a
  // dedicated planning supplement before this callback-free proof can admit them.
  check(!scope.sourceCurrentAid || native || pc, 'dynamic current-AID planning supplement is unavailable')
  let minted: AuthoritySourceGroundPlanningImage | undefined, child: GroundPlanningImage['child'] | undefined
  try {
    child = scope.history
      ? joinedHistory
        ? {
            kind: 'history-joined',
            value: captureAuthorityRuntimeReferencePlanningGroundHistory(
              scope.references,
              population,
              scope.history,
              scope.initialRows,
              scope.manager,
            ),
          }
        : {
            kind: 'history',
            value: captureOriginalSourceHistoryPlanningLifetime(scope.history, scope.initialRows, scope.manager),
          }
      : (check(!joinedHistory, 'joined planning Ground requires Source history'),
        check(scope.editor, 'planning editor Source boundary unavailable'),
        {
          kind: 'editor',
          value: captureAuthorityEditorSpatialOrderPlanningLifetime(scope.editor, scope.initialRows, scope.manager),
        })
    const entries = readAuthorityRawPlanningMap(raw, state.entries),
      handles = readAuthorityRawPlanningMap(raw, state.handles),
      loaded = readAuthorityRawPlanningMap(raw, state.loaded),
      find = readAuthorityRawPlanningMap(raw, state.find),
      coverage = readAuthorityRawPlanningMap(raw, _self._p_coverage),
      maps = readAuthorityRawPlanningMap(raw, scope.maps),
      byKey = new Map<string, (typeof refs.rows)[number]>(),
      actorIndex = new Map<unknown, number>()
    readAuthorityRawPlanningRecord(raw, state)
    readAuthorityRawPlanningRecord(raw, scope)
    check(
      entries.length <= LIMIT && handles.length === entries.length && maps.length === scope.mapRows.length,
      'planning private Ground maps changed',
    )
    for (let i = 0; i < refs.rows.length; i++) byKey.set(refs.rows[i]!.row.key, refs.rows[i]!)
    for (let i = 0; i < refs.actors.length; i++) {
      const actor = planningDeref.call(refs.actors[i]!)
      check(actor, 'planning reference actor expired')
      actorIndex.set(actor, i)
    }
    for (let i = 0; i < scope.mapRows.length; i++) {
      const row = scope.mapRows[i]!,
        map = row.map,
        world = readAuthorityRawPlanningOwn(raw, map, 'world')
      check(
        planningMapGet.call(scope.maps, row.id) === map &&
          readAuthorityRawPlanningOwn(raw, map, 'id') === row.id &&
          readAuthorityRawPlanningOwn(raw, map, 'width') === row.width &&
          readAuthorityRawPlanningOwn(raw, map, 'height') === row.height &&
          readAuthorityRawPlanningOwn(raw, map, 'loadedSectorRegion') === row.region,
        'planning canonical geometry changed',
      )
      const ownManager = readAuthorityRawPlanningOwn(raw, map, 'entityManager')
      if (ownManager !== undefined) check(ownManager === scope.manager, 'planning map manager DATA changed')
      else {
        check(
          Object.getPrototypeOf(map) === GameMap.prototype,
          'planning map manager requires the exact known getter prototype',
        )
        pinAuthorityRawPlanningAccessor(raw, GameMap.prototype, 'entityManager', planningMapManager)
        check(
          readAuthorityRawPlanningOwn(raw, world, 'entityManager') === scope.manager,
          'planning world manager DATA changed',
        )
      }
      if (row.region) readAuthorityRawPlanningRecord(raw, row.region)
    }
    const rows: AuthoritySourceGroundPlanningRow[] = [],
      allActors = new Set<number>()
    // Per-entry DATA is partitioned without changing the exact root Maps,
    // full row order or the complete passive assertion boundary.
    for (let i = 0; i < entries.length; i++) {
      if (i % PLANNING_ROWS_PER_RECIPE === 0) rowRecipes.push(createAuthorityRawPlanningData())
      const entryRaw = rowRecipes[rowRecipes.length - 1]!
      const [key, unknownEntry] = entries[i]!,
        entry = unknownEntry as Entry,
        reference = byKey.get(entry.key)
      readAuthorityRawPlanningRecord(entryRaw, entry)
      readAuthorityRawPlanningRecord(entryRaw, entry.handle)
      check(
        key === entry.key &&
          reference &&
          reference.row.incarnation === entry.incarnation &&
          sameHandle(reference.row.handle, entry.handle) &&
          reference.row.typeId === entry.typeId &&
          reference.row.prototypeId === entry.prototypeId &&
          reference.row.active === entry.active &&
          reference.row.sourceRowKey === entry.sourceRowKey &&
          planningMapGet.call(state.handles, hkey(entry.handle)) === entry.key,
        'planning linked reference row changed',
      )
      if (!entry.actor && !entry.source) {
        check(
          !entry.active &&
            reference.actorIndex === null &&
            !entry.pose &&
            !entry.loaded &&
            !entry.find &&
            !entry.screenOffset &&
            entry.ordering === null,
          'planning inactive history retains execution facts',
        )
        rows.push(
          Object.freeze({
            key: entry.key,
            sourceRowKey: entry.sourceRowKey,
            incarnation: entry.incarnation,
            handle: Object.freeze({ low: entry.handle.low, high: entry.handle.high }),
            typeId: entry.typeId,
            prototypeId: entry.prototypeId,
            active: false,
            executable: false,
            actorIndex: null,
            pose: null,
            loaded: null,
            find: null,
            recordedScreenOffset: null,
            ordering: null,
            raw: null,
          }),
        )
        continue
      }
      let index: number | null = null,
        storedBaseFlags: number,
        effectiveBaseFlags: number,
        scriptOff: boolean | null = null,
        terrainWading: boolean | null = null,
        baseOffset: Point,
        visualRawAid: number | null,
        sceneryFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord,
        spellFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord,
        portalFlags: AuthoritySourceGroundPlanningWord = unavailablePlanningWord
      if (entry.actor) {
        const actor = planningDeref.call(entry.actor) as AuthorityEntity | undefined
        check(actor, 'planning linked allocation expired')
        const found = actorIndex.get(actor)
        check(
          found !== undefined && reference.actorIndex === found && !allActors.has(found),
          'planning actor join changed',
        )
        index = found
        allActors.add(found)
        const base = readAuthorityRawPlanningOwn(entryRaw, actor, 'base'),
          map = readAuthorityRawPlanningOwn(entryRaw, actor, 'map'),
          location = readAuthorityRawPlanningPoint(
            entryRaw,
            readAuthorityRawPlanningField(entryRaw, base, 'location'),
          ),
          mapRow = scope.mapRows.find(row => row.map === map)
        check(mapRow, 'planning current actor map is foreign')
        if (entry.active)
          check(
            entry.pose &&
              mapRow.id === entry.pose.mapId &&
              location[0] === entry.pose.location[0] &&
              location[1] === entry.pose.location[1],
            'planning unjournaled physical movement',
          )
        storedBaseFlags = readAuthorityRawPlanningFlags(
          entryRaw,
          readAuthorityRawPlanningField(entryRaw, base, 'flags'),
          FLAGS,
        )
        effectiveBaseFlags = storedBaseFlags
        const off = readAuthorityRawPlanningField(entryRaw, actor, 'scriptOff'),
          wading = readAuthorityRawPlanningField(entryRaw, actor, 'terrainWading')
        check(off === undefined || typeof off === 'boolean', 'planning script Off DATA must be boolean')
        check(wading === undefined || typeof wading === 'boolean', 'planning terrain Wading DATA must be boolean')
        if (typeof off === 'boolean') {
          scriptOff = off
          effectiveBaseFlags = (off ? effectiveBaseFlags | 2 : effectiveBaseFlags & ~2) >>> 0
        }
        if (typeof wading === 'boolean') {
          terrainWading = wading
          effectiveBaseFlags = (wading ? effectiveBaseFlags | 0x20000 : effectiveBaseFlags & ~0x20000) >>> 0
        }
        baseOffset = readAuthorityRawPlanningPoint(entryRaw, readAuthorityRawPlanningField(entryRaw, base, 'offset'))
        const visual = readAuthorityRawPlanningOwn(entryRaw, actor, 'visual'),
          classes = visual === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, visual, 'classes'),
          current = classes === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, classes, 'current'),
          aid = current === undefined ? undefined : readAuthorityRawPlanningField(entryRaw, current, 'rawId')
        if (visual !== undefined) readAuthorityRawPlanningField(entryRaw, visual, 'getCurrent')
        check(
          aid === undefined || (typeof aid === 'number' && Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff),
          'planning current raw AID is not uint32',
        )
        visualRawAid = aid === undefined ? null : (aid as number)
        const scenery = readAuthorityRawPlanningOwn(entryRaw, actor, 'scenery'),
          spell = readAuthorityRawPlanningOwn(entryRaw, actor, 'spell'),
          portal = readAuthorityRawPlanningOwn(entryRaw, actor, 'portal')
        if (entry.typeId === 3) {
          check(scenery, 'planning Scenery requires flags component')
          sceneryFlags = Object.freeze({
            available: true,
            value: readAuthorityRawPlanningFlags(
              entryRaw,
              readAuthorityRawPlanningField(entryRaw, scenery, 'flags'),
              SCENERY,
            ),
          })
        }
        if (spell !== undefined)
          spellFlags = Object.freeze({
            available: true,
            value: readAuthorityRawPlanningFlags(
              entryRaw,
              readAuthorityRawPlanningField(entryRaw, spell, 'flags'),
              SPELL,
            ),
          })
        if (portal !== undefined) {
          portalFlags = Object.freeze({
            available: true,
            value: readAuthorityRawPlanningFlags(
              entryRaw,
              readAuthorityRawPlanningField(entryRaw, portal, 'flags'),
              PORTAL,
            ),
          })
          readAuthorityRawPlanningField(entryRaw, portal, 'keyID')
          readAuthorityRawPlanningField(entryRaw, portal, 'keyUseSupported')
        }
      } else {
        check(reference.actorIndex === null && entry.source, 'planning metadata row lacks genuine source facts')
        const source = entry.source
        readAuthorityRawPlanningRecord(entryRaw, source)
        storedBaseFlags = source.baseFlags
        effectiveBaseFlags = storedBaseFlags
        baseOffset = point(readAuthorityRawPlanningArray(entryRaw, source.screenOffset))
        visualRawAid = source.currentArtId
        if (entry.typeId === 3) {
          check(source.sceneryFlags !== undefined, 'planning source Scenery flags missing')
          sceneryFlags = Object.freeze({ available: true, value: source.sceneryFlags })
        }
      }
      const recorded = entry.screenOffset ? point(readAuthorityRawPlanningArray(entryRaw, entry.screenOffset)) : null
      rows.push(
        Object.freeze({
          key: entry.key,
          sourceRowKey: entry.sourceRowKey,
          incarnation: entry.incarnation,
          handle: Object.freeze({ low: entry.handle.low, high: entry.handle.high }),
          typeId: entry.typeId,
          prototypeId: entry.prototypeId,
          active: entry.active,
          executable: index !== null,
          actorIndex: index,
          pose: planningTile(entryRaw, entry.pose),
          loaded: planningTile(entryRaw, entry.loaded),
          find: planningSector(entryRaw, entry.find),
          recordedScreenOffset: recorded,
          ordering: entry.ordering,
          raw: Object.freeze({
            storedBaseFlags,
            effectiveBaseFlags,
            scriptOff,
            terrainWading,
            baseOffset,
            visualRawAid,
            sceneryFlags,
            spellFlags,
            portalFlags,
          }),
        }),
      )
    }
    check(allActors.size === refs.actors.length, 'planning Ground omits an inactive or active registered allocation')
    const coverageRows: SourceGroundSector[] = [],
      loadedRows: { tile: SourceGroundTile; keys: readonly string[] }[] = [],
      findRows: { sector: SourceGroundSector; keys: readonly string[] }[] = []
    for (let i = 0; i < coverage.length; i++) {
      const [key, value] = coverage[i]!,
        sector = planningSector(raw, value as SourceGroundSector)!
      check(key === planningSectorKey(sector), 'planning coverage key changed')
      coverageRows.push(sector)
    }
    for (let i = 0; i < loaded.length; i++) {
      const [key, value] = loaded[i]!,
        keys = readAuthorityRawPlanningArray(raw, value)
      check(typeof key === 'string' && keys.length <= BUCKET, 'planning loaded bucket invalid')
      const parsed = planningParse(key) as [string, number, number],
        tile = Object.freeze({ mapId: parsed[0], location: Object.freeze([parsed[1], parsed[2]]) as Point })
      check(planningTileKey(tile) === key, 'planning loaded key is noncanonical')
      loadedRows.push(Object.freeze({ tile, keys: Object.freeze(keys as string[]) }))
    }
    for (let i = 0; i < find.length; i++) {
      const [key, value] = find[i]!,
        keys = readAuthorityRawPlanningArray(raw, value)
      check(typeof key === 'string' && keys.length <= BUCKET, 'planning Find bucket invalid')
      const parsed = planningParse(key) as [string, number, number],
        sector = Object.freeze({ mapId: parsed[0], sector: Object.freeze([parsed[1], parsed[2]]) as Point })
      check(planningSectorKey(sector) === key, 'planning Find key is noncanonical')
      findRows.push(Object.freeze({ sector, keys: Object.freeze(keys as string[]) }))
    }
    const cap: AuthoritySourceGroundPlanningImage = Object.freeze({
        profile: 'authority-source-ground-planning-image-v1',
        version: 1,
      }),
      binding: GroundPlanningImage = {
        canonicalLive: false,
        scope: new WeakRef(scope),
        state: new WeakRef(state),
        revision: new WeakRef(state.revision),
        epoch: _self._p_epoch,
        child,
        population,
        raw,
        rowRecipes: Object.freeze(rowRecipes),
        value: Object.freeze({
          rows: Object.freeze(rows),
          coverage: Object.freeze(coverageRows),
          loaded: Object.freeze(loadedRows),
          find: Object.freeze(findRows),
        }),
        actors: refs.actors,
      }
    planningWeakSet.call(_self._p_planningImages, cap, binding)
    if (native) planningWeakSet.call(groundNativeImages, cap, native)
    if (pc) planningWeakSet.call(groundPcImages, cap, pc)
    _self._p_planningOpen.add(cap)
    minted = cap
    planningImageAssert.call(_self, cap)
    binding.canonicalLive = true
    return cap
  } catch (error) {
    if (minted) {
      planningWeakDelete.call(_self._p_planningImages, minted)
      _self._p_planningOpen.delete(minted)
    }
    if (child && child.kind !== 'editor') disposeOriginalSourceHistoryPlanningLifetime(child.value)
    else if (child) disposeAuthorityEditorSpatialOrderPlanningLifetime(child.value)
    disposeAuthorityRawPlanningData(raw)
    for (let i = 0; i < rowRecipes.length; i++) disposeAuthorityRawPlanningData(rowRecipes[i]!)
    throw error
  }
}

export function _m_assertPlanningImage(_self: AuthoritySourceGroundOrder, 
  cap: AuthoritySourceGroundPlanningImage,
  expectedPopulation?: AuthorityRuntimeReferencePlanningPopulation,
): void {
  const scope = _self._p_planningLive(),
    binding =
      cap && typeof cap === 'object'
        ? (planningWeakGet.call(_self._p_planningImages, cap) as GroundPlanningImage | undefined)
        : undefined
  check(
    binding &&
      planningDeref.call(binding.scope) === scope &&
      planningDeref.call(binding.state) === _self._p_state &&
      planningDeref.call(binding.revision) === _self._p_state.revision &&
      binding.epoch === _self._p_epoch,
    'foreign, disposed or changed planning Ground image',
  )
  const native = planningWeakGet.call(groundNativeImages, cap) as GroundNativePlanning | undefined
  if (native) assertGroundNativePlanning(native)
  const pc = planningWeakGet.call(groundPcImages, cap) as GroundPcPlanning | undefined
  if (pc) assertGroundPcPlanning(_self, pc)
  if (expectedPopulation !== undefined)
    check(binding.population === expectedPopulation, 'planning Ground image belongs to another reference population')
  assertAuthorityRuntimeReferencePlanningPopulation(scope.references, binding.population)
  if (binding.child.kind === 'history-joined') {
    _self._p_assertPlanningImageRaw(binding)
    check(scope.history, 'planning Source history boundary changed')
    assertAuthorityRuntimeReferencePlanningGroundHistoryChildren(
      scope.references,
      binding.population,
      binding.child.value,
      scope.history,
      scope.initialRows,
      scope.manager,
    )
  } else _self._p_assertPlanningImageData(binding, scope)
}

export function _m__p_assertPlanningImageData(_self: AuthoritySourceGroundOrder, binding: GroundPlanningImage, scope: Scope): void {
  _self._p_assertPlanningImageRaw(binding)
  if (binding.child.kind !== 'editor') {
    check(scope.history, 'planning Source history boundary changed')
    assertOriginalSourceHistoryPlanningLifetime(binding.child.value, scope.history, scope.initialRows, scope.manager)
  } else {
    check(scope.editor, 'planning Source editor boundary changed')
    assertAuthorityEditorSpatialOrderPlanningLifetime(
      binding.child.value,
      scope.editor,
      scope.initialRows,
      scope.manager,
    )
  }
}

export function _m_disposePlanningImage(_self: AuthoritySourceGroundOrder, cap: AuthoritySourceGroundPlanningImage): void {
  const binding =
    cap && typeof cap === 'object'
      ? (canonicalApply(canonicalWeakGet, _self._p_planningImages, [cap]) as GroundPlanningImage | undefined)
      : undefined
  if (!binding) return
  binding.canonicalLive = false
  if (binding.child.kind !== 'editor') disposeOriginalSourceHistoryPlanningLifetime(binding.child.value)
  else disposeAuthorityEditorSpatialOrderPlanningLifetime(binding.child.value)
  disposeAuthorityRawPlanningData(binding.raw)
  for (let i = 0; i < binding.rowRecipes.length; i++) disposeAuthorityRawPlanningData(binding.rowRecipes[i]!)
  planningWeakDelete.call(_self._p_planningImages, cap)
  _self._p_planningOpen.delete(cap)
}

export function _m_captureCanonicalSnapshot(_self: AuthoritySourceGroundOrder, 
  image: AuthoritySourceGroundPlanningImage,
  population: AuthorityRuntimeReferencePlanningPopulation,
  referenceView: AuthorityRuntimeReferenceSpatialView,
): AuthoritySourceGroundCanonicalSnapshot {
  const scope = _self._p_scope,
    state = _self._p_state,
    epoch = _self._p_epoch,
    binding =
      image && typeof image === 'object'
        ? (canonicalApply(canonicalWeakGet, _self._p_planningImages, [image]) as GroundPlanningImage | undefined)
        : undefined
  check(
    !_self._p_canonicalRetiring &&
      scope &&
      binding &&
      binding.canonicalLive &&
      canonicalLive(binding.scope) === scope &&
      canonicalLive(binding.state) === state &&
      binding.epoch === epoch &&
      canonicalLive(binding.revision) === state.revision &&
      binding.population === population,
    'foreign, disposed or changed canonical seed image',
  )
  assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
  const ref = readAuthorityRuntimeReferenceSpatialSnapshot(
      scope.references,
      referenceView,
      scope.manager,
      scope.maps,
    ),
    rows = new canonicalMapConstructor<string, AuthoritySourceGroundPlanningRow>(),
    handles = new canonicalMapConstructor<string, AuthoritySourceGroundPlanningRow>(),
    loaded = new canonicalMapConstructor<string, readonly string[]>(),
    find = new canonicalMapConstructor<string, readonly string[]>(),
    coverage = new canonicalSetConstructor<string>(),
    maps = new canonicalMapConstructor<string, Readonly<{ width: number; height: number }>>()
  check(
    binding && binding.population === population && ref.allocationRevision === state.revision,
    'canonical seed Reference/Ground revision differs',
  )
  const value = binding.value
  for (let index = 0; index < value.rows.length; index++) {
    const row = value.rows[index]!,
      member = readAuthorityRuntimeReferenceSpatialMember(
        scope.references,
        referenceView,
        scope.manager,
        scope.maps,
        row.handle,
      )
    check(
      member &&
        member.row.key === row.key &&
        member.row.sourceRowKey === row.sourceRowKey &&
        member.row.incarnation === row.incarnation &&
        member.row.active === row.active &&
        member.row.typeId === row.typeId &&
        member.row.prototypeId === row.prototypeId &&
        member.row.handle.low === row.handle.low &&
        member.row.handle.high === row.handle.high,
      'canonical seed allocation differs',
    )
    const actor = row.actorIndex === null ? null : canonicalLive(binding.actors[row.actorIndex]!),
      referenceActor = member.actor ? (canonicalLive(member.actor) as unknown as AuthorityEntity) : null
    check(
      actor === referenceActor &&
        !canonicalApply(canonicalGet, rows, [row.key]) &&
        !canonicalApply(canonicalGet, handles, [canonicalHandleKey(row.handle.low, row.handle.high)]),
      'canonical seed actor or key differs',
    )
    canonicalApply(canonicalSet, rows, [row.key, row])
    canonicalApply(canonicalSet, handles, [canonicalHandleKey(row.handle.low, row.handle.high), row])
  }
  for (let index = 0; index < value.coverage.length; index++) {
    const sector = value.coverage[index]!
    canonicalApply(canonicalAdd, coverage, [canonicalAddressKey(sector.mapId, sector.sector[0], sector.sector[1])])
  }
  for (let index = 0; index < scope.mapRows.length; index++) {
    const map = scope.mapRows[index]!
    canonicalApply(canonicalSet, maps, [map.id, canonicalFreeze({ width: map.width, height: map.height })])
  }
  for (let index = 0; index < value.loaded.length; index++) {
    const bucket = value.loaded[index]!,
      key = canonicalAddressKey(bucket.tile.mapId, bucket.tile.location[0], bucket.tile.location[1])
    check(!canonicalApply(canonicalGet, loaded, [key]), 'duplicate canonical loaded bucket')
    for (let at = 0; at < bucket.keys.length; at++) {
      const row = canonicalApply(canonicalGet, rows, [bucket.keys[at]!]) as
        | AuthoritySourceGroundPlanningRow
        | undefined
      check(
        row && row.active && row.raw && row.loaded && samePose(row.loaded, bucket.tile),
        'canonical loaded bucket row differs',
      )
    }
    canonicalApply(canonicalSet, loaded, [key, bucket.keys])
  }
  for (let index = 0; index < value.find.length; index++) {
    const bucket = value.find[index]!,
      key = canonicalAddressKey(bucket.sector.mapId, bucket.sector.sector[0], bucket.sector.sector[1])
    check(!canonicalApply(canonicalGet, find, [key]), 'duplicate canonical Find bucket')
    for (let at = 0; at < bucket.keys.length; at++) {
      const row = canonicalApply(canonicalGet, rows, [bucket.keys[at]!]) as
        | AuthoritySourceGroundPlanningRow
        | undefined
      check(
        row &&
          row.active &&
          row.find &&
          row.find.mapId === bucket.sector.mapId &&
          row.find.sector[0] === bucket.sector.sector[0] &&
          row.find.sector[1] === bucket.sector.sector[1],
        'canonical Find bucket row differs',
      )
    }
    canonicalApply(canonicalSet, find, [key, bucket.keys])
  }
  // All data below came from the genuine already-frozen parent. This new
  // captured-snapshot lane intentionally leaves full physical/raw closing
  // assertions to the original planning reservation, including before search.
  assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
  check(
    !_self._p_canonicalRetiring &&
      binding.canonicalLive &&
      _self._p_scope === scope &&
      _self._p_state === state &&
      _self._p_epoch === epoch &&
      canonicalApply(canonicalWeakGet, _self._p_planningImages, [image]) === binding,
    'canonical seed changed while indexing',
  )
  const cap: AuthoritySourceGroundCanonicalSnapshot = canonicalFreeze({
    profile: 'authority-source-ground-canonical-snapshot-v1',
    version: 1,
  })
  canonicalApply(canonicalWeakSet, _self._p_canonicalSnapshots, [
    cap,
    {
      scope: new canonicalWeakRef(scope),
      state: new canonicalWeakRef(state),
      epoch,
      image: new canonicalWeakRef(image),
      imageBinding: new canonicalWeakRef(binding),
      population: new canonicalWeakRef(population),
      references: new canonicalWeakRef(referenceView),
      value,
      actors: binding.actors,
      seed: canonicalFreeze({ value, actors: binding.actors }),
      rows,
      handles,
      loaded,
      find,
      coverage,
      maps,
    },
  ])
  return cap
}

export function _m__p_canonical(_self: AuthoritySourceGroundOrder, cap: AuthoritySourceGroundCanonicalSnapshot): CanonicalGroundSnapshot {
  const binding =
    cap && typeof cap === 'object'
      ? (canonicalApply(canonicalWeakGet, _self._p_canonicalSnapshots, [cap]) as CanonicalGroundSnapshot | undefined)
      : undefined
  check(binding && !_self._p_canonicalRetiring, 'foreign, disposing or disposed canonical captured snapshot')
  const scope = canonicalLive(binding.scope),
    image = canonicalLive(binding.image),
    parent = canonicalLive(binding.imageBinding),
    population = canonicalLive(binding.population),
    referenceView = canonicalLive(binding.references)
  check(
    parent.canonicalLive &&
      _self._p_scope === scope &&
      _self._p_state === canonicalLive(binding.state) &&
      _self._p_epoch === binding.epoch &&
      canonicalApply(canonicalWeakGet, _self._p_planningImages, [image]) === parent &&
      parent.population === population,
    'canonical captured snapshot parent or Ground epoch changed',
  )
  assertAuthorityRuntimeReferenceSpatialView(scope.references, referenceView, scope.manager, scope.maps, population)
  return binding
}

export function _m__p_canonicalMember(_self: AuthoritySourceGroundOrder, binding: CanonicalGroundSnapshot, row: AuthoritySourceGroundPlanningRow): void {
  const scope = canonicalLive(binding.scope),
    member = readAuthorityRuntimeReferenceSpatialMember(
      scope.references,
      canonicalLive(binding.references),
      scope.manager,
      scope.maps,
      row.handle,
    )
  check(
    member &&
      member.row.key === row.key &&
      member.row.incarnation === row.incarnation &&
      member.row.active === row.active,
    'canonical selected allocation expired',
  )
  const actor = row.actorIndex === null ? null : canonicalLive(binding.actors[row.actorIndex]!),
    referenceActor = member.actor ? (canonicalLive(member.actor) as unknown as AuthorityEntity) : null
  check(actor === referenceActor, 'canonical selected actor expired')
}

export function _m_readCanonicalRow(_self: AuthoritySourceGroundOrder, 
  cap: AuthoritySourceGroundCanonicalSnapshot,
  low: number,
  high: number,
): AuthoritySourceGroundPlanningRow | null {
  const binding = _self._p_canonical(cap)
  check(
    canonicalDword(low) && canonicalDword(high) && (low !== 0 || high !== 0),
    'canonical selected handle requires two nonzero-domain DWORDs',
  )
  const row = canonicalApply(canonicalGet, binding.handles, [canonicalHandleKey(low, high)]) as
    | AuthoritySourceGroundPlanningRow
    | undefined
  if (!row) return null
  _self._p_canonicalMember(binding, row)
  return row
}

export function _m__p_canonicalAddress(_self: AuthoritySourceGroundOrder, binding: CanonicalGroundSnapshot, mapId: string, x: number, y: number, sector: boolean): string {
  check(
    typeof mapId === 'string' &&
      typeof x === 'number' &&
      typeof y === 'number' &&
      canonicalInteger(x) &&
      canonicalInteger(y) &&
      x >= 0 &&
      y >= 0 &&
      x <= 0x7fffffff &&
      y <= 0x7fffffff,
    'canonical address requires scalar coordinates',
  )
  const map = canonicalApply(canonicalGet, binding.maps, [mapId]) as
    | Readonly<{ width: number; height: number }>
    | undefined
  check(
    map && x < map.width * (sector ? 1 : 64) && y < map.height * (sector ? 1 : 64),
    'canonical address is outside its captured map',
  )
  const sx = sector ? x : canonicalFloor(x / 64),
    sy = sector ? y : canonicalFloor(y / 64)
  check(
    canonicalApply(canonicalHas, binding.coverage, [canonicalAddressKey(mapId, sx, sy)]),
    'canonical query lacks captured loaded coverage',
  )
  return canonicalAddressKey(mapId, x, y)
}

export function _m_queryCanonicalLoadedRows(_self: AuthoritySourceGroundOrder, 
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
  typeMask: number,
  exclusionMask = 3,
): readonly AuthoritySourceGroundPlanningRow[] {
  const binding = _self._p_canonical(cap)
  check(
    canonicalDword(typeMask) && typeMask <= 0x3ffff && canonicalDword(exclusionMask),
    'canonical query masks are outside native domains',
  )
  const key = _self._p_canonicalAddress(binding, mapId, x, y, false),
    keys = canonicalApply(canonicalGet, binding.loaded, [key]) as readonly string[] | undefined,
    result: AuthoritySourceGroundPlanningRow[] = []
  if (keys)
    for (let index = 0; index < keys.length; index++) {
      const row = canonicalApply(canonicalGet, binding.rows, [keys[index]!]) as AuthoritySourceGroundPlanningRow
      _self._p_canonicalMember(binding, row)
      if ((typeMask & (1 << row.typeId)) !== 0 && (row.raw!.effectiveBaseFlags & exclusionMask) === 0)
        canonicalAppend(result, row)
    }
  return canonicalFreeze(result)
}

export function _m_queryCanonicalFindRows(_self: AuthoritySourceGroundOrder, 
  cap: AuthoritySourceGroundCanonicalSnapshot,
  mapId: string,
  x: number,
  y: number,
): readonly AuthoritySourceGroundPlanningRow[] {
  const binding = _self._p_canonical(cap),
    key = _self._p_canonicalAddress(binding, mapId, x, y, true),
    keys = canonicalApply(canonicalGet, binding.find, [key]) as readonly string[] | undefined,
    result: AuthoritySourceGroundPlanningRow[] = []
  if (keys)
    for (let index = 0; index < keys.length; index++) {
      const row = canonicalApply(canonicalGet, binding.rows, [keys[index]!]) as AuthoritySourceGroundPlanningRow
      _self._p_canonicalMember(binding, row)
      canonicalAppend(result, row)
    }
  return canonicalFreeze(result)
}

export function _m__p_live(_self: AuthoritySourceGroundOrder): Scope {
  const scope = _self._p_scope
  check(scope, 'disposed source ground order')
  check(
    scope.maps.size === scope.mapRows.length &&
      scope.manager.gameEngine.options.headless === true &&
      scope.manager.systems.size === 0 &&
      scope.mapRows.every(
        row =>
          scope.maps.get(row.id) === row.map &&
          row.map.id === row.id &&
          row.map.entityManager === (scope.manager as unknown) &&
          row.map.width === row.width &&
          row.map.height === row.height &&
          row.map.loadedSectorRegion === row.region &&
          matchesRegionSignature(row),
      ),
    'world geometry or allocation changed',
  )
  if (scope.history) readOriginalSourceHistory(scope.history, scope.initialRows, scope.manager)
  else {
    check(scope.editor, 'editor initial link boundary unavailable')
    readAuthorityEditorSpatialOrder(scope.editor, scope.initialRows, scope.manager)
  }
  return scope
}

export function _m_canShareRoutePairingClose(_self: AuthoritySourceGroundOrder, 
  query: AuthoritySourceGroundRouteQuery,
  references: AuthorityRuntimeReferences,
  pairing: unknown,
): boolean {
  const proof = routeApply(routeMapGet, _self._p_routeQueries, [query]) as RouteQueryProof | undefined,
    scope = _self._p_scope
  if (
    !proof ||
    !scope ||
    pairing !== routeOriginalPairing ||
    routeApply(planningDeref, proof.scope, []) !== scope ||
    routeApply(planningDeref, proof.state, []) !== _self._p_state ||
    proof.epoch !== _self._p_epoch ||
    !callbackFreeMetadataGlobals()
  )
    return false
  const actualReferences = callbackFreeMetadataOwn(scope, 'references'),
    maps = callbackFreeMetadataOwn(scope, 'maps'),
    manager = callbackFreeMetadataOwn(scope, 'manager'),
    rows = callbackFreeMetadataOwn(scope, 'mapRows'),
    history = callbackFreeMetadataOwn(scope, 'history'),
    editor = callbackFreeMetadataOwn(scope, 'editor'),
    initial = callbackFreeMetadataOwn(scope, 'initialRows')
  if (
    !actualReferences ||
    actualReferences.value !== references ||
    !maps ||
    !manager ||
    !rows ||
    !history ||
    !editor ||
    !initial ||
    !callbackFreeMetadataMap(maps.value, true)
  )
    return false
  const engine = callbackFreeMetadataOwn(manager.value, 'gameEngine'),
    systems = callbackFreeMetadataOwn(manager.value, 'systems'),
    options = engine && callbackFreeMetadataOwn(engine.value, 'options')
  if (
    !engine ||
    !systems ||
    !options ||
    !callbackFreeMetadataOwn(options.value, 'headless') ||
    !callbackFreeMetadataMap(systems.value, false)
  )
    return false
  const count = callbackFreeMetadataArray(rows.value)
  if (count === null) return false
  for (let i = 0; i < count; i++) {
    const entry = callbackFreeMetadataOwn(rows.value, routeString(i)),
      row = entry?.value
    const id = callbackFreeMetadataOwn(row, 'id'),
      map = callbackFreeMetadataOwn(row, 'map'),
      width = callbackFreeMetadataOwn(row, 'width'),
      height = callbackFreeMetadataOwn(row, 'height'),
      region = callbackFreeMetadataOwn(row, 'region'),
      signature = callbackFreeMetadataOwn(row, 'regionSignature')
    if (
      !id ||
      !map ||
      !width ||
      !height ||
      !region ||
      !signature ||
      !callbackFreeMetadataOwn(map.value, 'id') ||
      !callbackFreeMetadataOwn(map.value, 'width') ||
      !callbackFreeMetadataOwn(map.value, 'height') ||
      !callbackFreeMetadataOwn(map.value, 'loadedSectorRegion') ||
      !callbackFreeMetadataJson(region.value)
    )
      return false
    const direct = callbackFreeMetadataOwn(map.value, 'entityManager')
    if (!direct) {
      if (!callbackFreeMetadataAccessor(map.value, 'entityManager', planningMapManager)) return false
      const world = callbackFreeMetadataOwn(map.value, 'world')
      if (!world || !callbackFreeMetadataOwn(world.value, 'entityManager')) return false
    }
  }
  return history.value
    ? isOriginalSourceHistoryMetadataCallbackFree(
        history.value,
        initial.value as OriginalRuntimeInitialRows,
        manager.value as Manager,
      )
    : !!editor.value &&
        isAuthorityEditorSpatialMetadataCallbackFree(
          editor.value,
          initial.value as OriginalRuntimeInitialRows,
          manager.value as Manager,
        )
}

export function _m__p_plainPhysicalPose(_self: AuthoritySourceGroundOrder, actor: AuthorityEntity, entry: Entry, scope: Scope): boolean | null {
  const map = routePrefixField(actor, 'map'),
    base = routePrefixField(actor, 'base'),
    location = routePrefixField(base, 'location'),
    mapId = routePrefixField(map, 'id'),
    x = routePrefixField(location, 'x'),
    y = routePrefixField(location, 'y'),
    width = routePrefixField(map, 'width'),
    height = routePrefixField(map, 'height'),
    pose = routePrefixField(entry, 'pose'),
    expected = routePrefixField(pose, 'location'),
    expectedMap = routePrefixField(pose, 'mapId'),
    expectedX = routePrefixField(expected, '0'),
    expectedY = routePrefixField(expected, '1')
  if (
    typeof mapId !== 'string' ||
    typeof expectedMap !== 'string' ||
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !routePrefixIsInteger(x) ||
    !routePrefixIsInteger(y) ||
    x < 0 ||
    y < 0 ||
    x > 0x7fffffff ||
    y > 0x7fffffff ||
    typeof expectedX !== 'number' ||
    typeof expectedY !== 'number' ||
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    routePrefixField(scope.maps, 'get') !== routeMapGet ||
    routeApply(routeMapGet, scope.maps, [mapId]) !== map
  )
    return null
  check(x >= 0 && y >= 0 && x < width * 64 && y < height * 64, 'tile outside canonical world')
  return mapId === expectedMap && x === expectedX && y === expectedY
}

export function _m__p_entry(_self: AuthoritySourceGroundOrder, 
  row: AuthorityRuntimeReferenceRow,
  source: OriginalSourceHistoryObject | null,
  pose: SourceGroundTile | null,
  actor: AuthorityEntity | null,
  candidate?: Candidate,
): Entry {
  check(actor === null || actor instanceof Entity, 'real execution allocation required')
  const allocated = actor as unknown as Entity | null,
    lease =
      allocated && _self._p_scope!.manager.entities.get(allocated.id) === allocated
        ? _self._p_scope!.manager.captureEntityAllocation(allocated)
        : null
  if (!row.active)
    return {
      key: row.key,
      sourceRowKey: row.sourceRowKey,
      incarnation: row.incarnation,
      handle: row.handle,
      typeId: row.typeId,
      prototypeId: row.prototypeId,
      source,
      actor: actor ? new WeakRef(actor as unknown as Entity) : null,
      lease,
      active: false,
      pose: null,
      loaded: null,
      find: null,
      screenOffset: null,
      ordering: null,
    }
  check(pose, 'active allocation requires an explicit pose')
  const entry: Entry = {
      key: row.key,
      sourceRowKey: row.sourceRowKey,
      incarnation: row.incarnation,
      handle: row.handle,
      typeId: row.typeId,
      prototypeId: row.prototypeId,
      source,
      actor: actor ? new WeakRef(actor as unknown as Entity) : null,
      pose,
      loaded: null,
      find: null,
      lease,
      active: true,
      screenOffset: Object.freeze([0, 0]) as Point,
      ordering: '',
    },
    facts = _self._p_facts(entry, undefined, candidate)
  if (source)
    check(
      ordering(facts) === ordering(source) &&
        facts.screenOffset[0] === source.screenOffset[0] &&
        facts.screenOffset[1] === source.screenOffset[1],
      'initial current ordering fields differ from source history',
    )
  return { ...entry, screenOffset: facts.screenOffset, ordering: ordering(facts) }
}

export function _m__p_review(_self: AuthoritySourceGroundOrder, 
  entry: Entry,
  physical: boolean,
  candidate?: Candidate,
  plainPose = false,
  readAllocation?: AllocationRowReader,
): AuthorityEntity | null {
  const scope = _self._p_live(),
    share =
      physical &&
      plainPose &&
      routeOwnData(entry, 'actor')?.value &&
      AuthorityRuntimeReferences.isOrdinaryGroundAllocationReader(
        scope.references,
        routePrefixField(scope.references, 'allocationRow'),
      ) &&
      routeOwnData(entry, 'active') &&
      routeOwnData(entry, 'pose') &&
      routeOwnData(entry, 'lease'),
    pending = candidate?.members?.get(entry.key),
    provisional =
      pending && sameHandle(pending.row.handle, entry.handle) && pending.row.incarnation === entry.incarnation,
    allocation = provisional
      ? pending
      : readAllocation
        ? readAllocation(entry.handle)
        : scope.references.allocationRow(entry.handle),
    actor = entry.actor?.deref() as AuthorityEntity | undefined
  check(
    allocation &&
      allocation.row.key === entry.key &&
      sameHandle(allocation.row.handle, entry.handle) &&
      allocation.row.sourceRowKey === entry.sourceRowKey &&
      allocation.row.incarnation === entry.incarnation &&
      allocation.row.typeId === entry.typeId &&
      allocation.row.prototypeId === entry.prototypeId &&
      (provisional || allocation.row.active === entry.active),
    'linked allocation or active epoch changed',
  )
  if (entry.actor) {
    const currentLease =
      share && actor && entry.lease
        ? readManagerEntityAllocationLeaseCurrent(scope.manager, actor as unknown as Entity, entry.lease)
        : null
    check(
      actor && allocation.actor === actor && (!entry.lease || (currentLease ?? entry.lease.isCurrent())),
      'linked allocation expired',
    )
    if (physical && entry.active) {
      const passivePose = currentLease === true ? _self._p_plainPhysicalPose(actor, entry, scope) : null
      check(passivePose ?? (entry.pose && _self._p_matchesPhysicalPose(actor, entry)), 'unjournaled physical movement')
      const current = passivePose === null ? _self._p_facts(entry) : _self._p_actorFacts(entry, actor)
      check(
        entry.screenOffset &&
          current.screenOffset[0] === entry.screenOffset[0] &&
          current.screenOffset[1] === entry.screenOffset[1],
        'unjournaled screen offset mutation',
      )
      check(
        (_self._p_factOrders.get(current) ?? ordering(current)) === entry.ordering,
        'unjournaled ordering input mutation',
      )
    }
    return actor
  }
  check((entry.source || !entry.active) && allocation.actor === null, 'metadata-only row became executable')
  return null
}

export function _m__p_actorFacts(_self: AuthoritySourceGroundOrder, entry: Entry, actor: AuthorityEntity, offset?: Point): OriginalGroundOrderObject {
  let baseFlags = bits(actor.base.flags, FLAGS)
  if (typeof actor.scriptOff === 'boolean') baseFlags = (actor.scriptOff ? baseFlags | 2 : baseFlags & ~2) >>> 0
  if (typeof actor.terrainWading === 'boolean')
    baseFlags = (actor.terrainWading ? baseFlags | 0x20000 : baseFlags & ~0x20000) >>> 0
  if (entry.typeId === 3) check(actor.scenery?.flags, 'current Scenery ordering requires an explicit flags component')
  const supplied = offset ?? _self._p_scope!.sourceOffset?.(actor),
    current = actor.visual?.getCurrent(),
    canonicalAid = _self._p_scope!.sourceCurrentAid?.(actor)
  check(
    canonicalAid == null || (Number.isSafeInteger(canonicalAid) && canonicalAid >= 0 && canonicalAid <= 0xffffffff),
    'canonical current AID must be uint32 or absent',
  )
  check(
    supplied != null || actor.base.offset,
    'current screen offset requires an explicit field or authoritative reader',
  )
  const suppliedPoint = supplied == null ? null : point(supplied),
    x = suppliedPoint ? suppliedPoint[0] : actor.base.offset!.x,
    y = suppliedPoint ? suppliedPoint[1] : actor.base.offset!.y
  if (!suppliedPoint) check(signedCoordinate(x) && signedCoordinate(y), 'signed32 coordinate pair required')
  const currentArtId =
      canonicalAid ??
      current?.rawId ??
      (entry.source && entry.typeId !== 0 && entry.typeId !== 1 ? entry.source.currentArtId : null),
    sceneryFlags = entry.typeId === 3 ? bits(actor.scenery!.flags, SCENERY) : undefined,
    previous = _self._p_factDtos.get(entry)
  // Reuse only an immutable DTO after ALL current allocation, flags, offset
  // supplier, visual and point reads above have completed. No live verdict
  // or callback-spanning world/pose validation result is retained.
  if (
    previous &&
    previous.id === entry.key &&
    Object.is(previous.type, entry.typeId) &&
    Object.is(previous.baseFlags, baseFlags) &&
    Object.is(previous.screenOffset[0], x) &&
    Object.is(previous.screenOffset[1], y) &&
    Object.is(previous.currentArtId, currentArtId) &&
    Object.is(previous.sceneryFlags, sceneryFlags)
  )
    return previous
  const screenOffset = suppliedPoint ?? Object.freeze([x, y] as const)
  const facts = Object.freeze({
      id: entry.key,
      type: entry.typeId,
      baseFlags,
      screenOffset,
      currentArtId,
      ...(sceneryFlags === undefined ? {} : { sceneryFlags }),
    }),
    order = ordering(facts)
  _self._p_factDtos.set(entry, facts)
  _self._p_factOrders.set(facts, order)
  return facts
}

export function _m__p_captureReadJournal(_self: AuthoritySourceGroundOrder, prepared: PreparedSourceGroundOrder, token: object): void {
  const candidate = routeApply(routeMapGet, _self._p_pending, [token]) as Candidate | undefined,
    scope = _self._p_scope
  if (!candidate || routeIsProxy(candidate) || !scope) return
  const before = routeOwnData(candidate, 'before'),
    epoch = routeOwnData(candidate, 'epoch'),
    kind = routeOwnData(candidate, 'kind'),
    status = routeOwnData(candidate, 'status'),
    allocations = routeOwnData(candidate, 'allocations'),
    registry = routeOwnData(candidate, 'registry'),
    revision = routeOwnData(_self._p_state, 'revision')
  if (
    before?.value !== _self._p_state ||
    epoch?.value !== _self._p_epoch ||
    kind?.value !== 'journal' ||
    status?.value !== 'sealed' ||
    !revision ||
    !revision.value ||
    typeof revision.value !== 'object'
  )
    return
  const proof: ReadJournal = {
    token,
    scope: new routeWeakRef(scope),
    candidate: new routeWeakRef(candidate),
    before: new routeWeakRef(_self._p_state),
    revision: new routeWeakRef(revision.value),
    beforeEpoch: _self._p_epoch,
    allocations:
      allocations?.value && typeof allocations.value === 'object' ? new routeWeakRef(allocations.value) : null,
    registry: registry?.value && typeof registry.value === 'object' ? new routeWeakRef(registry.value) : null,
    phase: 'sealed',
    appliedEpoch: -1,
    rollbackEpoch: -1,
  }
  routeApply(planningWeakSet, _self._p_readJournalCandidates, [candidate, proof])
  routeApply(planningWeakSet, _self._p_readJournalReceipts, [prepared, proof])
}

export function _m__p_referenceRevision(_self: AuthoritySourceGroundOrder, scope: Scope, state: State, observed: object): boolean {
  if (observed === state.revision) return true
  if (state !== _self._p_state) return false
  let matched = false
  routeApply(routeForEach, _self._p_pending, [
    (candidate: Candidate) => {
      const proof = routeApply(planningWeakGet, _self._p_readJournalCandidates, [candidate]) as ReadJournal | undefined
      if (
        matched ||
        !proof ||
        proof.phase !== 'sealed' ||
        routeApply(planningDeref, proof.scope, []) !== scope ||
        routeApply(planningDeref, proof.before, []) !== state ||
        proof.beforeEpoch !== _self._p_epoch ||
        routeApply(planningDeref, proof.revision, []) !== state.revision ||
        routeApply(planningDeref, proof.candidate, []) !== candidate ||
        routeApply(routeMapGet, _self._p_pending, [proof.token]) !== candidate ||
        routeIsProxy(candidate)
      )
        return
      const before = routeOwnData(candidate, 'before'),
        epoch = routeOwnData(candidate, 'epoch'),
        kind = routeOwnData(candidate, 'kind'),
        status = routeOwnData(candidate, 'status'),
        allocations = routeOwnData(candidate, 'allocations'),
        registry = routeOwnData(candidate, 'registry'),
        current = !routeIsProxy(scope.manager)
          ? (readOwnedRegistryProperty(scope.manager, 'entities') ??
            callbackFreeMetadataOwn(scope.manager, 'entities')?.value)
          : undefined,
        a = proof.allocations
          ? (routeApply(planningDeref, proof.allocations, []) as AuthorityRuntimeReferenceCandidate | undefined)
          : undefined,
        r = proof.registry
          ? (routeApply(planningDeref, proof.registry, []) as ReadonlyMap<string, Entity> | undefined)
          : undefined
      if (
        before?.value !== state ||
        epoch?.value !== _self._p_epoch ||
        kind?.value !== 'journal' ||
        status?.value !== 'sealed' ||
        !a ||
        !r ||
        allocations?.value !== a ||
        registry?.value !== r ||
        current !== r
      )
        return
      matched = matchesAuthorityRuntimeReferenceCapturedGroundBeforeRevision(
        scope.references,
        a,
        scope.manager,
        r,
        state.revision,
        observed,
      )
    },
  ])
  return matched
}

export function _m_assertPreparedRouteRead(_self: AuthoritySourceGroundOrder, prepared: PreparedSourceGroundOrder, expectedEpoch: number): void {
  const proof = routeApply(planningWeakGet, _self._p_readJournalReceipts, [prepared]) as ReadJournal | undefined,
    candidate = proof && (routeApply(planningDeref, proof.candidate, []) as Candidate | undefined)
  check(
    proof &&
      candidate &&
      proof.phase === 'sealed' &&
      routeApply(routeMapGet, _self._p_pending, [proof.token]) === candidate &&
      routeApply(planningDeref, proof.scope, []) === _self._p_scope &&
      routeApply(planningDeref, proof.before, []) === _self._p_state &&
      proof.beforeEpoch === expectedEpoch &&
      _self._p_epoch === expectedEpoch &&
      routeApply(planningDeref, proof.revision, []) === _self._p_state.revision,
    'Route requires its genuine prepared Ground before-State/epoch',
  )
}

export function _m_readPreparedRouteRollbackRevision(_self: AuthoritySourceGroundOrder, prepared: PreparedSourceGroundOrder, expectedEpoch: number): number {
  const proof = routeApply(planningWeakGet, _self._p_readJournalReceipts, [prepared]) as ReadJournal | undefined
  check(
    proof &&
      routeApply(planningDeref, proof.scope, []) === _self._p_scope &&
      routeApply(planningDeref, proof.before, []) === _self._p_state &&
      routeApply(planningDeref, proof.revision, []) === _self._p_state.revision &&
      proof.beforeEpoch === expectedEpoch &&
      ((proof.phase === 'undone' && proof.rollbackEpoch === _self._p_epoch) ||
        (proof.phase === 'discarded' && proof.appliedEpoch === -1 && _self._p_epoch === proof.beforeEpoch)),
    'Route Ground rebase requires its actual completed undo or uninstalled discard',
  )
  return _self._p_epoch
}

export function _m__p_validate(_self: AuthoritySourceGroundOrder, 
  state: State,
  requireRevision = true,
  splice?: Map<string, OriginalGroundOrderObject | null>,
  plainPose = false,
  readAllocation?: AllocationRowReader,
): void {
  const scope = _self._p_live()
  if (requireRevision)
    check(
      _self._p_referenceRevision(scope, state, scope.references.allocationRevision()),
      'runtime allocation table changed without a link journal',
    )
  const registrySize = scope.manager.entities.size
  let actors = 0
  for (const entry of state.entries.values()) if (entry.actor !== null) actors++
  check(registrySize === actors, 'execution registry membership changed without acquisition admission')
  for (const entry of state.entries.values()) {
    _self._p_review(entry, true, undefined, plainPose, readAllocation)
    if (entry.loaded) {
      _self._p_covered(entry.loaded)
      check(
        entry.active && entry.pose && samePose(entry.loaded, entry.pose),
        'loaded membership differs from physical pose',
      )
    }
    if (entry.find)
      check(
        entry.active && entry.pose && sectorContains(entry.find, entry.pose),
        'Find membership differs from physical sector',
      )
    if (!entry.active)
      check(
        entry.pose === null && entry.screenOffset === null && entry.ordering === null && !entry.loaded && !entry.find,
        'inactive history cannot retain links or physical execution state',
      )
    if (splice?.has(entry.key)) _self._p_captureSpliceFacts(entry, splice)
  }
}

export function _m__p_poseGuard(_self: AuthoritySourceGroundOrder, state: State): void {
  // A query into the NEW tile must detect an omitted old link too. Reviewing
  // only that tile's bucket would silently return an incomplete empty list.
  // This scans selected execution poses, not the full source metadata graph
  // or registry snapshots; allocation-table identity handles additions/ABA.
  const scope = _self._p_scope!
  let actors = 0
  for (const entry of state.entries.values())
    if (entry.actor) {
      actors++
      _self._p_review(entry, true)
    }
  check(scope.manager.entities.size === actors, 'execution registry membership changed without acquisition admission')
}

export function _m__p_routePoseCapture(_self: AuthoritySourceGroundOrder): AuthoritySourceGroundRouteQuery {
  const scope = _self._p_scope,
    state = _self._p_state,
    epoch = _self._p_epoch
  check(scope, 'disposed source ground order')
  let minted: AuthoritySourceGroundRouteQuery | undefined
  const raw = createAuthorityLookupPlanningData()
  let cohort: EntityPlanningAllocationCohort | undefined,
    allocationCount = 0
  try {
    const registry = readAuthorityLookupPlanningOwn(raw, scope.manager, 'entities') as ReadonlyMap<string, Entity>,
      memberCount = recordAuthorityLookupPlanningMap(raw, registry)
    cohort = beginManagerPlanningAllocationCohort(scope.manager, registry)
    recordAuthorityLookupPlanningMap(raw, scope.maps)
    for (let i = 0; i < scope.mapRows.length; i++) {
      const row = scope.mapRows[i]!,
        map = row.map,
        world = readAuthorityLookupPlanningOwn(raw, map, 'world')
      check(
        routeApply(planningMapGet, scope.maps, [row.id]) === map &&
          readAuthorityLookupPlanningOwn(raw, map, 'id') === row.id &&
          readAuthorityLookupPlanningOwn(raw, map, 'width') === row.width &&
          readAuthorityLookupPlanningOwn(raw, map, 'height') === row.height &&
          readAuthorityLookupPlanningOwn(raw, map, 'loadedSectorRegion') === row.region,
        'route physical map geometry changed',
      )
      const ownManager = readAuthorityLookupPlanningOwn(raw, map, 'entityManager')
      if (ownManager !== undefined) check(ownManager === scope.manager, 'route physical map manager changed')
      else {
        check(routeGetPrototype(map) === GameMap.prototype, 'route physical map manager requires known getter')
        pinAuthorityLookupPlanningPrototype(raw, map, GameMap.prototype)
        pinAuthorityLookupPlanningAccessor(raw, GameMap.prototype, 'entityManager', planningMapManager)
        check(
          readAuthorityLookupPlanningOwn(raw, world, 'entityManager') === scope.manager,
          'route physical world manager changed',
        )
      }
      if (row.region) readAuthorityLookupPlanningRecord(raw, row.region)
    }
    // Private Ground entries supply the execution roster; the complete native
    // registry recipe and the exact original-lease cohort independently close it.
    routeApply(routeForEach, state.entries, [
      (entry: Entry) => {
        if (!entry.actor) return
        const actor = routeApply(planningDeref, entry.actor, []) as Entity | undefined
        check(actor, 'route physical allocation expired')
        const id = readAuthorityLookupPlanningOwn(raw, actor, 'id'),
          owner = readAuthorityLookupPlanningOwn(raw, actor, 'manager')
        check(
          typeof id === 'string' && owner === scope.manager && registryMapGet(registry, id) === actor,
          'route physical identity or registry membership changed',
        )
        check(entry.lease, 'route requires an installed original allocation lease')
        includeManagerPlanningAllocationCohort(scope.manager, cohort!, actor, entry.lease)
        allocationCount++
        const base = readAuthorityLookupPlanningOwn(raw, actor, 'base'),
          map = readAuthorityLookupPlanningOwn(raw, actor, 'map'),
          at = readAuthorityLookupPlanningPoint(raw, readAuthorityLookupPlanningField(raw, base, 'location'))
        let mapId: string | undefined
        for (let i = 0; i < scope.mapRows.length; i++) if (scope.mapRows[i]!.map === map) mapId = scope.mapRows[i]!.id
        check(mapId !== undefined, 'route physical actor map is foreign')
        if (entry.active)
          check(
            entry.pose &&
              mapId === entry.pose.mapId &&
              at[0] === entry.pose.location[0] &&
              at[1] === entry.pose.location[1],
            'route unjournaled physical movement',
          )
      },
    ])
    check(memberCount === allocationCount, 'route execution registry membership changed without admission')
    sealManagerPlanningAllocationCohort(scope.manager, cohort)
    const cap: AuthoritySourceGroundRouteQuery = routeFreeze({
      profile: 'authority-source-ground-route-query-v1',
      version: 1,
    })
    routeApply(routeMapSet, _self._p_routeQueries, [
      cap,
      {
        scope: new routeWeakRef(scope),
        state: new routeWeakRef(state),
        epoch,
        raw,
        registry: new routeWeakRef(registry),
        manager: new routeWeakRef(scope.manager),
        cohort,
      },
    ])
    minted = cap
    _self._p_assertRouteQuery(cap)
    return cap
  } catch (error) {
    try {
      if (minted) _self._p_disposeRouteQuery(minted)
      else _self._p_routeDisposeParts(scope.manager, cohort, raw)
    } catch (cleanup) {
      throw new AggregateError([error, cleanup], 'Route pose capture and cleanup failed')
    }
    throw error
  }
}

export function _m__p_assertRouteQuery(_self: AuthoritySourceGroundOrder, query: AuthoritySourceGroundRouteQuery): void {
  const proof = routeApply(routeMapGet, _self._p_routeQueries, [query]) as RouteQueryProof | undefined,
    scope = _self._p_scope
  check(
    proof &&
      scope &&
      routeApply(planningDeref, proof.scope, []) === scope &&
      routeApply(planningDeref, proof.state, []) === _self._p_state &&
      proof.epoch === _self._p_epoch,
    'foreign, expired or superseded Route query',
  )
  assertAuthorityLookupPlanningData(proof.raw)
  const registry = routeApply(planningDeref, proof.registry, []) as ReadonlyMap<string, Entity> | undefined
  check(registry, 'route physical registry expired')
  assertManagerPlanningAllocationCohort(scope.manager, proof.cohort, registry)
}

export function _m__p_routeProviderAfter<T>(_self: AuthoritySourceGroundOrder, query: AuthoritySourceGroundRouteQuery, read: () => T): T {
  let value: T | undefined,
    primary: unknown,
    failed = false
  try {
    value = read()
  } catch (error) {
    primary = error
    failed = true
  }
  const work = _self._p_routePrefixExecuting
  if (work && work.native && work.active && work.query === query) {
    if (!failed)
      try {
        routePrefixReferenceAssert(work.metadata!.references, work.operation)
      } catch (error) {
        primary = error
        failed = true
      }
    if (!failed) return value!
    work.providerFailureClosed = true
    _self._p_routePrefixRevoke(work)
  }
  try {
    _self._p_assertRouteQuery(query)
  } catch (error) {
    if (failed) throw new AggregateError([primary, error], 'Route provider and passive pose review failed')
    throw error
  }
  if (failed) throw primary
  return value!
}

export function _m__p_routeLeaseCurrent(_self: AuthoritySourceGroundOrder, 
  entry: Entry,
  query: AuthoritySourceGroundRouteQuery,
  closed: RouteLeaseClose,
  adjacent: boolean,
): boolean {
  // The actual allocation provider has already closed. Only proven getter-free
  // own DATA plus native deref/strict comparisons can share that boundary.
  const current = adjacent
    ? _self._p_routeProviderAfter(query, () => entry.lease!.isCurrent())
    : _self._p_routeObserve(query, () => entry.lease!.isCurrent())
  // The caller owns this record. Only a completed real lease callback AND its
  // fresh closing proof can share the immediately adjacent next boundary.
  closed.atLease = true
  return current
}

export function _m__p_routePrefix(_self: AuthoritySourceGroundOrder, 
  entry: Entry,
  query: AuthoritySourceGroundRouteQuery,
  closed: RouteLeaseClose,
  includeActivePose: boolean,
): AuthorityEntity | null {
  const scope = _self._p_routeObserve(query, () => _self._p_live()),
    parent = _self._p_routePrefixCurrent,
    operation = routeFreeze({}) as AuthoritySourceGroundRoutePrefixOperation,
    work: RoutePrefixWork = {
      owner: new routeWeakRef(_self),
      parent,
      operation,
      scope,
      state: _self._p_state,
      query,
      entry,
      epoch: _self._p_epoch,
      closed,
      includeActivePose,
      metadata: null,
      fields: [],
      active: true,
      called: false,
      native: false,
      failed: false,
      fault: undefined,
      providerFailureClosed: false,
      value: null,
    }
  routeApply(routePrefixWeakSet, routePrefixWork, [operation, work])
  _self._p_routePrefixCurrent = work
  try {
    const references = routeOwnData(scope, 'references')
    if (references) routePrefixReferenceReview(references.value as AuthorityRuntimeReferences, operation)
    else performAuthoritySourceGroundRoutePrefix(operation, false)
    if (work.failed) throw work.fault
    if (!work.called) throw routePrefixProtocol('ordinary Route prefix must execute exactly once')
    return work.value
  } catch (error) {
    if (_self._p_routePrefixFaults < 0x1fffffffffffff) _self._p_routePrefixFaults++
    throw error
  } finally {
    _self._p_routePrefixRevoke(work)
    work.active = false
    if (_self._p_routePrefixCurrent === work) _self._p_routePrefixCurrent = parent
    routeApply(routePrefixWeakDelete, routePrefixWork, [operation])
    work.scope = null
    work.state = null
    work.query = null
    work.entry = null
    work.closed = null
    work.metadata = null
    work.fields = []
    work.value = null
    work.fault = undefined
  }
}

export function _m_readRoutePrefixMetadata(_self: AuthoritySourceGroundOrder, 
  operation: AuthoritySourceGroundRoutePrefixOperation,
): AuthoritySourceGroundRoutePrefixMetadata | null {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined
  try {
    if (
      !work ||
      !work.active ||
      !work.scope ||
      !work.state ||
      _self._p_routePrefixCurrent !== work ||
      !routePrefixParser() ||
      work.scope !== _self._p_scope ||
      work.state !== _self._p_state ||
      work.epoch !== _self._p_epoch ||
      !work.query ||
      !work.entry
    )
      return null
    const proof = routeApply(routeMapGet, _self._p_routeQueries, [work.query]) as RouteQueryProof | undefined,
      scope = work.scope,
      entry = work.entry
    if (
      !proof ||
      routeApply(planningDeref, proof.scope, []) !== scope ||
      routeApply(planningDeref, proof.state, []) !== work.state ||
      proof.epoch !== work.epoch ||
      routeIsProxy(entry)
    )
      return null
    const fields: Readonly<{ key: string; descriptor: PropertyDescriptor }>[] = [],
      names = ['key', 'incarnation', 'typeId', 'prototypeId', 'active', 'actor', 'lease', 'handle', 'pose']
    for (let index = 0; index < names.length; index++) {
      const key = names[index]!,
        descriptor = routeOwnData(entry, key)
      if (!descriptor) return null
      canonicalAppend(fields, { key, descriptor })
    }
    const value = (name: string) => {
        for (let i = 0; i < fields.length; i++) if (fields[i]!.key === name) return fields[i]!.descriptor.value
        return undefined
      },
      references = routeOwnData(scope, 'references')?.value,
      manager = routeOwnData(scope, 'manager')?.value,
      entries = routeOwnData(work.state!, 'entries')?.value,
      key = value('key'),
      actorRef = value('actor'),
      lease = value('lease'),
      handle = value('handle'),
      active = value('active')
    if (
      !references ||
      !manager ||
      typeof key !== 'string' ||
      routeApply(routeMapGet, entries, [key]) !== entry ||
      typeof active !== 'boolean' ||
      !actorRef ||
      typeof actorRef !== 'object' ||
      !lease ||
      typeof lease !== 'object' ||
      !handle ||
      typeof handle !== 'object'
    )
      return null
    const actor = routeApply(planningDeref, actorRef, []) as AuthorityEntity | undefined
    if (!actor || routeIsProxy(actor)) return null
    if (work.includeActivePose && active) {
      const pose = value('pose')
      if (
        !pose ||
        typeof pose !== 'object' ||
        routeIsProxy(pose) ||
        typeof routeOwnData(pose, 'mapId')?.value !== 'string' ||
        !routePrefixPointData(routeOwnData(pose, 'location')?.value)
      )
        return null
      const map = routePrefixField(actor, 'map'),
        base = routePrefixField(actor, 'base'),
        location = routePrefixField(base, 'location'),
        mapId = routePrefixField(map, 'id'),
        x = routePrefixField(location, 'x'),
        y = routePrefixField(location, 'y')
      if (
        typeof mapId !== 'string' ||
        mapId.length === 0 ||
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !routePrefixIsInteger(x) ||
        !routePrefixIsInteger(y) ||
        x < 0 ||
        x > 0x7fffffff ||
        y < 0 ||
        y > 0x7fffffff
      )
        return null
      const maps = routeOwnData(scope, 'maps')?.value
      if (!callbackFreeMetadataMap(maps, true) || routeApply(routeMapGet, maps, [mapId]) !== map) return null
      const width = routeOwnData(map as object, 'width')?.value,
        height = routeOwnData(map as object, 'height')?.value
      if (
        typeof width !== 'number' ||
        typeof height !== 'number' ||
        !routeSafeInteger(width) ||
        !routeSafeInteger(height) ||
        width < 1 ||
        height < 1 ||
        !routeSafeInteger(width * 64) ||
        !routeSafeInteger(height * 64)
      )
        return null
    }
    if (work.metadata) {
      const metadata = work.metadata
      if (
        metadata.references !== references ||
        metadata.manager !== manager ||
        metadata.actor !== actor ||
        metadata.handle !== handle ||
        metadata.lease !== lease ||
        work.fields.length !== fields.length
      )
        return null
      for (let i = 0; i < fields.length; i++)
        if (
          work.fields[i]!.key !== fields[i]!.key ||
          !routePrefixSameDescriptor(fields[i]!.descriptor, work.fields[i]!.descriptor)
        )
          return null
      return metadata
    }
    work.fields = fields
    return (work.metadata = routeFreeze({
      references,
      manager,
      actor,
      handle,
      lease,
      includeActivePose: work.includeActivePose,
    }) as AuthoritySourceGroundRoutePrefixMetadata)
  } catch {
    return null
  }
}

export function _m_performRoutePrefix(_self: AuthoritySourceGroundOrder, operation: AuthoritySourceGroundRoutePrefixOperation, native: boolean): void {
  const work = routeApply(routePrefixWeakGet, routePrefixWork, [operation]) as RoutePrefixWork | undefined
  if (
    !work ||
    !work.active ||
    _self._p_routePrefixCurrent !== work ||
    !work.scope ||
    !work.query ||
    !work.entry ||
    !work.closed ||
    typeof native !== 'boolean'
  )
    throw routePrefixProtocol('foreign or expired ordinary Route prefix')
  if (work.called) {
    if (!work.failed) {
      work.failed = true
      work.fault = routePrefixProtocol('ordinary Route prefix must execute exactly once')
    }
    throw work.fault
  }
  work.called = true
  let failed = false,
    fault: unknown
  try {
    if (native) {
      if (!work.metadata) throw routePrefixProtocol('ordinary Route prefix has no native metadata')
      work.native = true
      routePrefixReferenceAssert(work.metadata.references, operation)
      _self._p_routePrefixExecuting = work
      if (_self._p_routePrefixNative < 0x1fffffffffffff) _self._p_routePrefixNative++
    } else if (_self._p_routePrefixFallback < 0x1fffffffffffff) _self._p_routePrefixFallback++
    const entry = work.entry,
      query = work.query,
      closed = work.closed,
      actor = _self._p_routeActorBody(entry, query, closed, work.scope)
    if (work.includeActivePose) {
      let ownEligibility = false
      if (actor && closed.atLease && !routeIsProxy(entry)) {
        const active = routeGetDescriptor(entry, 'active'),
          pose = routeGetDescriptor(entry, 'pose')
        if (
          active &&
          routeHasOwn(active, 'value') &&
          typeof active.value === 'boolean' &&
          pose &&
          routeHasOwn(pose, 'value')
        ) {
          ownEligibility = true
          // Only eligibility uses copied DATA. The original fresh entry.pose read
          // AFTER the provider is retained: that callback may replace Entry data.
          if (active.value)
            check(
              pose.value &&
                samePose(
                  _self._p_routeProviderAfter(query, () => _self._p_pose(actor)),
                  entry.pose!,
                ),
              'unjournaled physical movement',
            )
        }
      }
      // Accessors, Proxies and absent/nonboolean eligibility keep the full fence.
      if (!ownEligibility && actor && entry.active)
        check(
          entry.pose &&
            samePose(
              _self._p_routeObserve(query, () => _self._p_pose(actor)),
              entry.pose,
            ),
          'unjournaled physical movement',
        )
    }
    if (work.failed) throw work.fault
    work.value = actor
  } catch (error) {
    failed = true
    fault = error
    if (!work.failed) {
      work.failed = true
      work.fault = error
    }
  } finally {
    _self._p_routePrefixRevoke(work)
  }
  // Unknown callbacks cannot borrow either permission during this close.
  // Provider faults already attempted the exact original close. Semantic
  // failures outside a provider still need the native run's full close.
  if (native && (!failed || !work.providerFailureClosed)) {
    try {
      _self._p_assertRouteQuery(work.query)
    } catch (error) {
      if (failed) fault = routePrefixFaults(fault, error)
      else {
        failed = true
        fault = error
      }
      if (!work.failed) {
        work.failed = true
        work.fault = error
      }
    }
  }
  if (failed) throw fault
}

export function _m__p_routeActorBody(_self: AuthoritySourceGroundOrder, 
  entry: Entry,
  query: AuthoritySourceGroundRouteQuery,
  closed: RouteLeaseClose,
  scope: Scope,
): AuthorityEntity | null {
  const allocation = _self._p_routeProviderAfter(query, () => scope.references.allocationRow(entry.handle)),
    adjacent = routeLeaseGapData(entry, allocation),
    actor = entry.actor ? (routeApply(planningDeref, entry.actor, []) as AuthorityEntity | undefined) : undefined
  check(
    allocation &&
      allocation.row.key === entry.key &&
      allocation.row.incarnation === entry.incarnation &&
      allocation.row.typeId === entry.typeId &&
      allocation.row.prototypeId === entry.prototypeId &&
      allocation.row.active === entry.active,
    'linked allocation or active epoch changed',
  )
  if (entry.actor) {
    check(
      actor &&
        allocation.actor === actor &&
        (!entry.lease || _self._p_routeLeaseCurrent(entry, query, closed, adjacent)),
      'linked allocation expired',
    )
    return actor
  }
  check((entry.source || !entry.active) && allocation.actor === null, 'metadata-only row became executable')
  return null
}

export function _m__p_routeCheckedFacts(_self: AuthoritySourceGroundOrder, entry: Entry, query: AuthoritySourceGroundRouteQuery): OriginalGroundOrderObject {
  const closed: RouteLeaseClose = { atLease: false },
    actor = _self._p_routePrefix(entry, query, closed, true)
  const facts = _self._p_routeFacts(entry, query)
  if (actor && entry.active) {
    check(
      entry.screenOffset &&
        facts.screenOffset[0] === entry.screenOffset[0] &&
        facts.screenOffset[1] === entry.screenOffset[1],
      'unjournaled screen offset mutation',
    )
    check(
      (routeApply(planningWeakGet, _self._p_factOrders, [facts]) ?? ordering(facts)) === entry.ordering,
      'unjournaled ordering input mutation',
    )
  }
  // This immutable value is materialized immediately; no later provider is
  // invoked and no successful verdict is stored or reused across callbacks.
  return facts
}
