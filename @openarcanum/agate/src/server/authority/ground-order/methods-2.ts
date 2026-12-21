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
  SCENERY,
  array,
  bits,
  canonicalAppend,
  canonicalFloor,
  canonicalWeakMapConstructor,
  check,
  copy,
  data,
  handle,
  hkey,
  ordering,
  planningDeref,
  planningWeakGet,
  planningWeakSet,
  point,
  routeAddressKey,
  routeApply,
  routeForEach,
  routeFreeze,
  routeGetDescriptor,
  routeHasOwn,
  routeInteger,
  routeIsArray,
  routeIsProxy,
  routeMapGet,
  routeMapHas,
  routeObjectIs,
  routeSafeInteger,
  routeSet,
  routeSetHas,
  sameHandle,
  samePose,
  sectorAt,
  sectorContains,
  skey,
  tkey,
  type AuthoritySourceGroundRouteQuery,
  type Candidate,
  type Entry,
  type LoadedMove,
  type Point,
  type PreparedSourceGroundOrder,
  type RouteLeaseClose,
  type RouteQueryProof,
  type SourceGroundEvent,
  type SourceGroundFactsWrite,
  type SourceGroundRow,
  type SourceGroundSector,
  type SourceGroundSnapshot,
  type SourceGroundTile,
  type State,
  type WalkOffsetDelta,
} from './support'
import {
  groundDiagnosticApply,
  groundDiagnosticEach,
  groundDiagnosticGlobals,
  groundDiagnosticHash,
  groundDiagnosticJson,
  planningImageDispose,
  routeRowsQuery,
} from '../AuthoritySourceGroundOrder'

export function _m__p_routeFacts(_self: AuthoritySourceGroundOrder, entry: Entry, query: AuthoritySourceGroundRouteQuery): OriginalGroundOrderObject {
  const closed: RouteLeaseClose = { atLease: false },
    actor = _self._p_routeActor(entry, query, closed)
  if (!actor) {
    check(entry.source, 'inactive allocation has no ordering facts')
    return routeFreeze({ ...entry.source, id: entry.key })
  }
  const base = _self._p_routeData(raw => readAuthorityRawPlanningOwn(raw, actor, 'base')) as AuthorityEntity['base']
  // Actor return, the private receipt and captured Raw own-base selection are
  // callback-free. Missing leases retain the original full opening fence.
  let baseFlags = closed.atLease
    ? _self._p_routeProviderAfter(query, () => bits(base.flags, FLAGS))
    : _self._p_routeObserve(query, () => bits(base.flags, FLAGS))
  const entryType = _self._p_routeData(raw => {
    const off = readAuthorityRawPlanningField(raw, actor, 'scriptOff'),
      wading = readAuthorityRawPlanningField(raw, actor, 'terrainWading')
    if (typeof off === 'boolean') baseFlags = (off ? baseFlags | 2 : baseFlags & ~2) >>> 0
    if (typeof wading === 'boolean') baseFlags = (wading ? baseFlags | 0x20000 : baseFlags & ~0x20000) >>> 0
    return readAuthorityRawPlanningOwn(raw, entry, 'typeId')
  })
  check(
    typeof entryType === 'number' && routeInteger(entryType) && entryType >= 0 && entryType <= 17,
    'Route entry type requires native integer0..17 DATA',
  )
  if (entryType === 3)
    check(
      _self._p_routeData(raw => {
        const scenery = readAuthorityRawPlanningOwn(raw, actor, 'scenery')
        return scenery && readAuthorityRawPlanningField(raw, scenery, 'flags')
      }),
      'current Scenery ordering requires an explicit flags component',
    )
  // The flags observer above supplies the initial closing proof. Exposed
  // Entry.typeId is selected as getter-free own DATA; only fixed Raw reads,
  // disposal and scalar checks intervene. Every real provider still closes.
  const scope = _self._p_scope!,
    supplied = scope.sourceOffset ? _self._p_routeProviderAfter(query, () => scope.sourceOffset!(actor)) : undefined,
    visual = _self._p_routeData(raw => readAuthorityRawPlanningOwn(raw, actor, 'visual')),
    getCurrent =
      visual == null ? undefined : _self._p_routeData(raw => readAuthorityRawPlanningField(raw, visual, 'getCurrent')),
    current =
      visual == null
        ? undefined
        : _self._p_routeProviderAfter(query, () => routeApply(getCurrent as Function, visual, [])),
    canonicalAid = scope.sourceCurrentAid
      ? _self._p_routeProviderAfter(query, () => scope.sourceCurrentAid!(actor))
      : undefined
  check(
    canonicalAid == null || (routeSafeInteger(canonicalAid) && canonicalAid >= 0 && canonicalAid <= 0xffffffff),
    'canonical current AID must be uint32 or absent',
  )
  const screenOffset = _self._p_routeData(raw => {
      if (supplied == null) {
        const offset = readAuthorityRawPlanningField(raw, base, 'offset')
        check(offset, 'current screen offset requires an explicit field or authoritative reader')
        return readAuthorityRawPlanningPoint(raw, offset)
      }
      const values = readAuthorityRawPlanningArray(raw, supplied)
      check(values.length === 2, 'signed32 coordinate pair required')
      for (let index = 0; index < 2; index++) {
        const value = values[index]
        check(
          typeof value === 'number' && routeInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
          'signed32 coordinate pair required',
        )
      }
      return routeFreeze([values[0] as number, values[1] as number]) as Point
    }),
    currentArtId =
      canonicalAid ??
      (current == null ? undefined : _self._p_routeData(raw => readAuthorityRawPlanningField(raw, current, 'rawId'))) ??
      (entry.source && entry.typeId !== 0 && entry.typeId !== 1 ? entry.source.currentArtId : null),
    sceneryFlags =
      entry.typeId === 3 ? _self._p_routeObserve(query, () => bits(actor.scenery!.flags, SCENERY)) : undefined,
    previous = routeApply(planningWeakGet, _self._p_factDtos, [entry]) as OriginalGroundOrderObject | undefined
  if (
    previous &&
    previous.id === entry.key &&
    routeObjectIs(previous.type, entry.typeId) &&
    routeObjectIs(previous.baseFlags, baseFlags) &&
    routeObjectIs(previous.screenOffset[0], screenOffset[0]) &&
    routeObjectIs(previous.screenOffset[1], screenOffset[1]) &&
    routeObjectIs(previous.currentArtId, currentArtId) &&
    routeObjectIs(previous.sceneryFlags, sceneryFlags)
  )
    return previous
  const facts = routeFreeze({
      id: entry.key,
      type: entry.typeId,
      baseFlags,
      screenOffset,
      currentArtId: currentArtId as number | null,
      ...(sceneryFlags === undefined ? {} : { sceneryFlags }),
    }),
    order = ordering(facts)
  routeApply(planningWeakSet, _self._p_factDtos, [entry, facts])
  routeApply(planningWeakSet, _self._p_factOrders, [facts, order])
  return facts
}

export function _m_queryRouteRows(_self: AuthoritySourceGroundOrder, 
  query: AuthoritySourceGroundRouteQuery,
  input: SourceGroundTile,
  typeMask: number,
): readonly SourceGroundRow[] {
  check(
    typeMask === 1 ||
      typeMask === 2 ||
      typeMask === 3 ||
      typeMask === 0x3801f ||
      typeMask === 8 ||
      typeMask === 0x20000 ||
      typeMask === 0x18000 ||
      typeMask === 0x1800c ||
      typeMask === 0x7fe0 ||
      typeMask === 4 ||
      typeMask === 0x10000,
    'only finite native Route masks are admitted',
  )
  const scope = _self._p_routeObserve(query, () => _self._p_live()),
    state = _self._p_state
  check(
    _self._p_referenceRevision(
      scope,
      state,
      _self._p_routeProviderAfter(query, () => scope.references.allocationRevision()),
    ),
    'runtime allocation table changed without a link journal',
  )
  const tile = _self._p_routeProviderAfter(query, () => _self._p_tile(input))
  _self._p_covered(tile)
  const keys = (routeApply(routeMapGet, state.loaded, [tkey(tile)]) as readonly string[] | undefined) ?? [],
    rows: SourceGroundRow[] = []
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index]!,
      entry = routeApply(routeMapGet, state.entries, [key]) as Entry,
      facts = _self._p_routeCheckedFacts(entry, query)
    check(
      entry.active && entry.pose && entry.loaded && samePose(entry.loaded, tile),
      'loaded bucket membership differs',
    )
    canonicalAppend(
      rows,
      routeFreeze({
        key,
        sourceRowKey: entry.sourceRowKey,
        incarnation: entry.incarnation,
        handle: entry.handle,
        executable: entry.actor !== null,
        pose: entry.pose,
        facts,
        loaded: entry.loaded,
        find: entry.find,
      }),
    )
  }
  const facts: OriginalGroundOrderObject[] = []
  for (let index = 0; index < rows.length; index++) canonicalAppend(facts, rows[index]!.facts)
  const selected = new routeSet(queryOriginalLoadedGroundObjects(facts, typeMask, 3)),
    result: SourceGroundRow[] = []
  for (let index = 0; index < rows.length; index++)
    if (routeApply(routeSetHas, selected, [rows[index]!.key])) canonicalAppend(result, rows[index]!)
  _self._p_assertRouteQuery(query)
  check(
    _self._p_referenceRevision(
      scope,
      state,
      _self._p_routeProviderAfter(query, () => scope.references.allocationRevision()),
    ),
    'allocation table changed during Route materialization',
  )
  return routeFreeze(result)
}

export function _m_queryRouteRectangleRows(_self: AuthoritySourceGroundOrder, 
  query: AuthoritySourceGroundRouteQuery,
  firstInput: SourceGroundTile,
  lastInput: SourceGroundTile,
  typeMask: number,
): readonly SourceGroundRow[] {
  check(
    typeMask === 1 ||
      typeMask === 2 ||
      typeMask === 3 ||
      typeMask === 0x3801f ||
      typeMask === 8 ||
      typeMask === 0x20000 ||
      typeMask === 0x18000 ||
      typeMask === 0x1800c ||
      typeMask === 0x7fe0 ||
      typeMask === 4 ||
      typeMask === 0x10000,
    'only finite native Route masks are admitted',
  )
  const scope = _self._p_routeObserve(query, () => _self._p_live()),
    state = _self._p_state
  check(
    _self._p_referenceRevision(
      scope,
      state,
      _self._p_routeProviderAfter(query, () => scope.references.allocationRevision()),
    ),
    'runtime allocation table changed without a link journal',
  )
  const corner = (input: SourceGroundTile) => {
      const value = _self._p_routeProviderAfter(query, () => _self._p_tile(input))
      return _self._p_routeData(raw => {
        const mapId = readAuthorityRawPlanningOwn(raw, value, 'mapId'),
          at = readAuthorityRawPlanningArray(raw, readAuthorityRawPlanningOwn(raw, value, 'location'))
        check(typeof mapId === 'string' && at.length === 2, 'Route rectangle requires canonical map/tuple DATA')
        const high = at[0],
          low = at[1]
        check(
          typeof high === 'number' &&
            routeInteger(high) &&
            high >= -0x80000000 &&
            high <= 0x7fffffff &&
            typeof low === 'number' &&
            routeInteger(low) &&
            low >= -0x80000000 &&
            low <= 0x7fffffff,
          'Route rectangle requires signed32 tuple DATA',
        )
        return { mapId, high, low }
      })
    },
    first = corner(firstInput),
    last = corner(lastInput),
    width = last.low - first.low + 1,
    height = last.high - first.high + 1
  check(
    first.mapId === last.mapId && width >= 1 && width <= 21 && height >= 1 && height <= 21,
    'native Route rectangle must be inclusive and at most21 by21',
  )
  const result: SourceGroundRow[] = []
  for (let high = first.high; high <= last.high; high++)
    for (let low = first.low; low <= last.low; low++) {
      check(
        routeApply(routeMapHas, _self._p_coverage, [
          routeAddressKey(first.mapId, canonicalFloor(high / 64), canonicalFloor(low / 64)),
        ]),
        'query requires complete already-loaded source coverage',
      )
      const keys = routeApply(routeMapGet, state.loaded, [routeAddressKey(first.mapId, high, low)]) as
        | readonly string[]
        | undefined
      if (keys === undefined) continue
      check(!routeIsProxy(keys) && routeIsArray(keys), 'Route rectangle bucket must be an actual DATA array')
      const length = routeGetDescriptor(keys, 'length')
      check(
        length &&
          routeHasOwn(length, 'value') &&
          typeof length.value === 'number' &&
          routeSafeInteger(length.value) &&
          length.value >= 0,
        'Route rectangle bucket length requires own DATA',
      )
      if (length.value === 0) continue
      const tile = routeFreeze({ mapId: first.mapId, location: routeFreeze([high, low]) as Point }),
        rows = routeApply(routeRowsQuery, _self, [query, tile, typeMask]) as readonly SourceGroundRow[]
      for (let index = 0; index < rows.length; index++) canonicalAppend(result, rows[index]!)
    }
  check(
    _self._p_referenceRevision(
      scope,
      state,
      _self._p_routeProviderAfter(query, () => scope.references.allocationRevision()),
    ),
    'allocation table changed during Route rectangle materialization',
  )
  return routeFreeze(result)
}

export function _m__p_routeDisposeParts(_self: AuthoritySourceGroundOrder, 
  manager: Manager | undefined,
  cohort: EntityPlanningAllocationCohort | undefined,
  raw: AuthorityLookupPlanningData,
): void {
  const errors: unknown[] = []
  if (manager && cohort)
    try {
      disposeManagerPlanningAllocationCohort(manager, cohort)
    } catch (error) {
      canonicalAppend(errors, error)
    }
  try {
    disposeAuthorityLookupPlanningData(raw)
  } catch (error) {
    canonicalAppend(errors, error)
  }
  if (errors.length) throw new AggregateError(errors, 'Route pose proof cleanup failed')
}

export function _m_withRouteQueryIdentityBorrow<T>(_self: AuthoritySourceGroundOrder, query: AuthoritySourceGroundRouteQuery, body: () => T): T {
  const proof = routeApply(routeMapGet, _self._p_routeQueries, [query]) as RouteQueryProof | undefined,
    scope = _self._p_scope
  check(
    proof &&
      scope &&
      routeApply(planningDeref, proof.scope, []) === scope &&
      routeApply(planningDeref, proof.state, []) === _self._p_state &&
      proof.epoch === _self._p_epoch,
    'foreign, expired or superseded Route identity scope',
  )
  return withAuthorityLookupPlanningIdentityBorrow(proof.raw, body)
}

export function _m__p_known(_self: AuthoritySourceGroundOrder, state: State, input: unknown, candidate?: Candidate): Entry {
  const value = handle(input),
    key = state.handles.get(hkey(value)),
    entry = key ? state.entries.get(key) : undefined
  if (entry && sameHandle(entry.handle, value)) return entry
  // Actor logs seal against the FINAL inactive incarnation. Authenticate its
  // exact actor/key as an alias for still-linked before-world operations;
  // this does not make the inactive handle executable or skip retirement.
  const final = candidate?.memberHandles?.get(hkey(value)),
    before = final ? state.entries.get(final.row.key) : undefined
  check(
    final && !final.row.active && before?.active && before.actor?.deref() === final.actor,
    'unadmitted or stale link handle',
  )
  return before
}

export function _m__p_detachedFacts(_self: AuthoritySourceGroundOrder, entry: Entry, value: unknown): OriginalGroundOrderObject {
  check(value && typeof value === 'object' && !types.isProxy(value), 'detached own ordering facts required')
  const fields = data(value, [
      'id',
      'type',
      'baseFlags',
      'screenOffset',
      'currentArtId',
      ...(Object.hasOwn(value, 'sceneryFlags') ? ['sceneryFlags'] : []),
    ]),
    facts = Object.freeze({
      id: entry.key,
      type: fields.type as number,
      baseFlags: fields.baseFlags as number,
      screenOffset: point(fields.screenOffset),
      currentArtId: fields.currentArtId as number | null,
      ...(Object.hasOwn(fields, 'sceneryFlags') ? { sceneryFlags: fields.sceneryFlags as number } : {}),
    })
  check(facts.type === entry.typeId, 'operation facts cannot change the genuine allocation type')
  originalGroundObjectOrderKey(facts)
  check(
    entry.typeId !== 3 || Object.hasOwn(fields, 'sceneryFlags'),
    'operation Scenery facts require the complete flags word',
  )
  return facts
}

export function _m__p_insert(_self: AuthoritySourceGroundOrder, 
  state: State,
  key: string,
  tile: SourceGroundTile,
  offset?: Point,
  candidate?: Candidate,
  splice?: ReadonlyMap<string, OriginalGroundOrderObject | null>,
): void {
  _self._p_covered(tile)
  const entry = state.entries.get(key)!
  check(!entry.loaded, 'duplicate loaded link')
  const bucket = (state.loaded.get(tkey(tile)) ?? []).map(key => {
      if (!splice) return _self._p_prefixFacts(state.entries.get(key)!, candidate, candidate?.offsets.get(key))
      const facts = splice.get(key)
      check(facts, 'destination link is absent from the live splice audit')
      return facts
    }),
    facts = _self._p_prefixFacts(entry, candidate, offset),
    inserted = insertOriginalGroundObject(bucket, facts).map(row => row.id)
  state.loaded.set(tkey(tile), Object.freeze(inserted))
  state.entries.set(key, {
    ...entry,
    pose: tile,
    loaded: tile,
    screenOffset: facts.screenOffset,
    ordering: ordering(facts),
  })
}

export function _m__p_candidate(_self: AuthoritySourceGroundOrder, token: object, create = false): Candidate {
  check(
    token && typeof token === 'object' && !types.isProxy(token) && !_self._p_retired.has(token),
    'fresh journal token required',
  )
  let candidate = _self._p_pending.get(token)
  if (!candidate && create) {
    _self._p_validate(_self._p_state)
    candidate = _self._p_openCandidate(token)
  }
  check(
    candidate && candidate.status === 'open' && candidate.epoch === _self._p_epoch && candidate.before === _self._p_state,
    'stale or sealed link journal',
  )
  return candidate
}

export function _m__p_openCandidate(_self: AuthoritySourceGroundOrder, token: object): Candidate {
  check(_self._p_pending.size < 64, 'too many link journals')
  const candidate: Candidate = {
    before: _self._p_state,
    after: copy(_self._p_state),
    epoch: _self._p_epoch,
    offsets: new Map(),
    facts: new Map(),
    events: 0,
    kind: 'journal',
    status: 'open',
    appliedEpoch: -1,
  }
  _self._p_pending.set(token, candidate)
  return candidate
}

export function _m__p_prepareLoadedMove(_self: AuthoritySourceGroundOrder, 
  input: LoadedMove,
  auditAtPreflight: boolean,
  placement?: PreparedPartyPlacement,
  roster?: AuthorityRosterVersion,
  walkTile = false,
): PreparedSourceGroundOrder {
  const scope = _self._p_live(),
    before = _self._p_state,
    epoch = _self._p_epoch,
    referenceEpoch = scope.references.allocationEpoch,
    fields = data(input, ['handle', 'tile', 'facts']),
    entry = _self._p_known(before, fields.handle),
    tile = _self._p_tile(fields.tile),
    facts = _self._p_detachedFacts(entry, fields.facts)
  check(
    entry.active && entry.actor && entry.loaded && sectorContains(sectorAt(entry.loaded), tile),
    'single loaded move requires the same covered sector',
  )
  _self._p_covered(tile)
  if (roster) {
    roster.assertCurrent(scope.manager)
    check(
      entry.actor.deref() === roster.registry.get('0') &&
        entry.pose &&
        samePose(entry.pose, entry.loaded) &&
        (walkTile
          ? !samePose(entry.loaded, tile) &&
            Math.abs(entry.loaded.location[0] - tile.location[0]) <= 1 &&
            Math.abs(entry.loaded.location[1] - tile.location[1]) <= 1
          : samePose(entry.loaded, tile)),
      'Walk local move requires the controlled owner on its admitted source tile',
    )
    _self._p_review(entry, true, undefined, true)
  }
  const splice = new Map<string, OriginalGroundOrderObject | null>()
  for (const key of before.loaded.get(tkey(tile)) ?? []) if (key !== entry.key) splice.set(key, null)
  if (auditAtPreflight || roster) {
    for (const key of splice.keys()) {
      const occupant = before.entries.get(key)
      check(occupant, 'destination link lost its allocation')
      _self._p_review(occupant, true, undefined, true)
      _self._p_captureSpliceFacts(occupant, splice)
    }
  } else _self._p_validate(before, true, splice, true)
  const revision = scope.references.allocationRevision()
  if (roster) {
    roster.assertCurrent(scope.manager)
    check(
      revision === before.revision && scope.references.allocationEpoch === referenceEpoch,
      'Walk offset allocation table changed',
    )
  }
  check(
    scope === _self._p_live() &&
      before === _self._p_state &&
      epoch === _self._p_epoch &&
      _self._p_referenceRevision(scope, before, revision),
    'loaded move audit was superseded',
  )
  const token = {}
  if (roster) {
    check(_self._p_pending.size < 64, 'too many link journals')
    const fromKey = tkey(entry.loaded!),
      toKey = tkey(tile)
    const beforeFromBucket = before.loaded.get(fromKey),
      beforeToBucket = toKey === fromKey ? beforeFromBucket : before.loaded.get(toKey)
    check(beforeFromBucket, 'loaded unlink requires membership')
    const remainingFrom = beforeFromBucket.filter(other => other !== entry.key)
    const destKeys = toKey === fromKey ? remainingFrom : (beforeToBucket ?? [])
    const bucket = destKeys.map(key => {
      const other = splice.get(key)
      check(other, 'destination link is absent from the live splice audit')
      return other
    })
    const inserted = Object.freeze(insertOriginalGroundObject(bucket, facts).map(row => row.id))
    const afterEntry: Entry = {
      ...entry,
      pose: tile,
      loaded: tile,
      screenOffset: facts.screenOffset,
      ordering: ordering(facts),
    }
    const loadedChanges =
      fromKey === toKey
        ? [{ tileKey: toKey, before: beforeToBucket, after: inserted }]
        : [
            {
              tileKey: fromKey,
              before: beforeFromBucket,
              after: remainingFrom.length ? Object.freeze(remainingFrom) : undefined,
            },
            { tileKey: toKey, before: beforeToBucket, after: inserted },
          ]
    const delta: WalkOffsetDelta = { entryKey: entry.key, beforeEntry: entry, afterEntry, loadedChanges }
    const after: State = {
      entries: before.entries,
      handles: before.handles,
      loaded: before.loaded,
      find: before.find,
      revision: before.revision,
    }
    const candidate: Candidate = {
      before,
      after,
      epoch,
      offsets: new Map([[entry.key, facts.screenOffset]]),
      facts: new Map([[entry.key, facts]]),
      events: 1,
      kind: 'journal',
      status: 'open',
      appliedEpoch: -1,
      singleMove: true,
      walkOffset: {
        roster,
        referenceEpoch,
        tileKeys: walkTile ? [fromKey, toKey] : [toKey],
        delta,
        preflighted: false,
      },
    }
    _self._p_pending.set(token, candidate)
    try {
      return _self._p_sealCandidate(token, candidate)
    } catch (error) {
      _self.discard(token)
      throw error
    }
  }
  const candidate = _self._p_openCandidate(token)
  try {
    candidate.singleMove = true
    if (auditAtPreflight) candidate.playerStepPreflight = false
    if (placement && readOwnedRegistryProperty(scope.manager, 'entities')) {
      const physical = readAuthorityPartyPlacementGroundStep(placement),
        row = physical?.rows[0]
      if (
        physical?.phase === 'prepared' &&
        row &&
        row.entity === (entry.actor.deref() as unknown) &&
        scope.maps.get(tile.mapId) === row.source &&
        row.source === row.destination &&
        samePose(entry.loaded, { mapId: tile.mapId, location: row.origin }) &&
        samePose(tile, { mapId: tile.mapId, location: row.position })
      ) {
        candidate.playerPlacement = { placement, mover: entry }
      }
    }
    candidate.events = 1
    _self._p_acceptFacts(candidate.after, entry, facts, candidate)
    _self._p_unlink(candidate.after, entry.key, 'loaded')
    _self._p_insert(candidate.after, entry.key, tile, undefined, candidate, splice)
    return _self._p_sealCandidate(token, candidate)
  } catch (error) {
    _self.discard(token)
    throw error
  }
}

export function _m_begin(_self: AuthoritySourceGroundOrder, token: object, allocations: AuthorityRuntimeReferenceCandidate, registry: ReadonlyMap<string, Entity>): void {
  const scope = _self._p_live(),
    rows = readAuthorityRuntimeReferenceCandidate(allocations, scope.references, scope.manager, registry),
    candidate = _self._p_candidate(token, true)
  check(!candidate.allocations && candidate.events === 0, 'allocation candidate must be bound before journal events')
  const members = new Map(rows.map(member => [member.row.key, member]))
  check(members.size === rows.length && rows.length <= LIMIT, 'ambiguous candidate allocation universe')
  candidate.allocations = allocations
  candidate.registry = registry
  candidate.members = members
  candidate.memberHandles = new Map(rows.map(member => [hkey(member.row.handle), member]))
}

export function _m_stage(_self: AuthoritySourceGroundOrder, token: object, input: SourceGroundEvent): void {
  _self._p_live()
  const candidate = _self._p_candidate(token, true)
  try {
    check(input && typeof input === 'object' && !types.isProxy(input), 'own link event required')
    const kindField = Object.getOwnPropertyDescriptor(input, 'kind')
    check(kindField && Object.hasOwn(kindField, 'value'), 'own event kind required')
    const kind = kindField.value
    check(
      [
        'loaded-insert',
        'loaded-move',
        'loaded-unlink',
        'find-attach',
        'find-relocate',
        'find-detach',
        'pose',
        'facts',
        'admit',
        'retire',
      ].includes(kind),
      'unknown link event',
    )
    const withTile = kind === 'loaded-insert' || kind === 'loaded-move',
      withPose = ['find-attach', 'find-relocate', 'pose', 'admit'].includes(kind),
      withFacts = kind === 'facts' || ((withTile || kind === 'admit') && Object.hasOwn(input, 'facts')),
      fields = [
        'kind',
        'handle',
        ...(withTile ? ['tile'] : []),
        ...(withPose ? ['pose'] : []),
        ...(withFacts ? ['facts'] : []),
        ...(withTile && Object.hasOwn(input, 'screenOffset') ? ['screenOffset'] : []),
      ],
      event = data(input, fields),
      state = candidate.after
    check(candidate.events++ < 400000, 'link journal admission bound exceeded')
    if (kind === 'admit') {
      check(candidate.members, 'new allocation admission requires a genuine prepared universe')
      const h = handle(event.handle),
        member = candidate.memberHandles!.get(hkey(h)),
        before = member ? state.entries.get(member.row.key) : undefined
      check(
        member &&
          member.actor &&
          member.row.sourceRowKey === null &&
          (!before || (!before.active && !before.loaded && !before.find)),
        'admission requires a genuine new or renewed execution allocation',
      )
      if (before) state.handles.delete(hkey(before.handle))
      const entry = _self._p_entry(
        { ...member.row, active: true },
        null,
        _self._p_tile(event.pose),
        member.actor,
        candidate,
      )
      check(!state.handles.has(hkey(entry.handle)), 'duplicate candidate handle')
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
      if (withFacts) _self._p_acceptFacts(state, entry, _self._p_detachedFacts(entry, event.facts), candidate)
      return
    }
    const entry = _self._p_known(state, event.handle, candidate)
    check(entry.actor && entry.active, 'metadata-only or inactive links cannot receive execution writes')
    _self._p_review(entry, false, candidate)
    if (kind === 'retire') {
      const member = candidate.members?.get(entry.key)
      check(
        member &&
          entry.sourceRowKey === null &&
          !entry.loaded &&
          !entry.find &&
          (!member.row.active ||
            member.row.incarnation !== entry.incarnation ||
            !sameHandle(member.row.handle, entry.handle)),
        'retirement requires detached links and a genuine ended allocation lifetime',
      )
      state.handles.delete(hkey(entry.handle))
      candidate.facts.delete(entry.key)
      candidate.offsets.delete(entry.key)
      if (member.row.active) state.entries.delete(entry.key)
      else {
        const inactive = _self._p_entry(member.row, null, null, member.actor, candidate)
        state.entries.set(entry.key, inactive)
        state.handles.set(hkey(inactive.handle), inactive.key)
      }
      return
    }
    if (kind === 'facts') {
      _self._p_acceptFacts(state, entry, _self._p_detachedFacts(entry, event.facts), candidate)
      candidate.factEvents = (candidate.factEvents ?? 0) + 1
      return
    }
    if (withFacts) _self._p_acceptFacts(state, entry, _self._p_detachedFacts(entry, event.facts), candidate)
    if (withTile) {
      const tile = _self._p_tile(event.tile),
        offset = event.screenOffset === undefined ? undefined : point(event.screenOffset)
      check(kind === 'loaded-move' ? !!entry.loaded : !entry.loaded, 'loaded insertion/move membership mismatch')
      if (entry.loaded) _self._p_unlink(state, entry.key, 'loaded')
      if (offset) candidate.offsets.set(entry.key, offset)
      _self._p_insert(state, entry.key, tile, offset ?? candidate.offsets.get(entry.key), candidate)
    } else if (kind === 'loaded-unlink' || kind === 'find-detach')
      _self._p_unlink(state, entry.key, kind === 'loaded-unlink' ? 'loaded' : 'find')
    else {
      const pose = _self._p_tile(event.pose),
        address = sectorAt(pose)
      if (kind !== 'pose') {
        check(kind === 'find-relocate' ? !!entry.find : !entry.find, 'Find insertion/relocation membership mismatch')
        if (!entry.find || skey(entry.find) !== skey(address)) {
          if (entry.find) _self._p_unlink(state, entry.key, 'find')
          _self._p_attach(state, entry.key, address)
        }
      }
      state.entries.set(entry.key, { ...state.entries.get(entry.key)!, pose })
    }
  } catch (error) {
    _self.discard(token)
    throw error
  }
}

export function _m_read(_self: AuthoritySourceGroundOrder, input: OriginalObjectHandle): SourceGroundRow {
  const scope = _self._p_live(),
    state = _self._p_state
  check(
    _self._p_referenceRevision(scope, state, scope.references.allocationRevision()),
    'runtime allocation table changed without a link journal',
  )
  const entry = _self._p_known(state, input)
  check(entry.active && entry.pose, 'inactive history has no physical ground row')
  _self._p_review(entry, true)
  return Object.freeze({
    key: entry.key,
    sourceRowKey: entry.sourceRowKey,
    incarnation: entry.incarnation,
    handle: entry.handle,
    executable: entry.actor !== null,
    pose: entry.pose,
    facts: _self._p_facts(entry),
    loaded: entry.loaded,
    find: entry.find,
  })
}

export function _m_queryLoadedRows(_self: AuthoritySourceGroundOrder, input: SourceGroundTile, typeMask: number, exclusionMask = 3): readonly SourceGroundRow[] {
  _self._p_live()
  const state = _self._p_state
  check(
    _self._p_referenceRevision(_self._p_scope!, state, _self._p_scope!.references.allocationRevision()),
    'runtime allocation table changed without a link journal',
  )
  _self._p_poseGuard(state)
  const tile = _self._p_tile(input)
  _self._p_covered(tile)
  const rows = (state.loaded.get(tkey(tile)) ?? []).map(key => {
      const entry = state.entries.get(key)!
      _self._p_review(entry, true)
      check(
        entry.active && entry.pose && entry.loaded && samePose(entry.loaded, tile),
        'loaded bucket membership differs',
      )
      return Object.freeze({
        key,
        sourceRowKey: entry.sourceRowKey,
        incarnation: entry.incarnation,
        handle: entry.handle,
        executable: entry.actor !== null,
        pose: entry.pose,
        facts: _self._p_facts(entry),
        loaded: entry.loaded,
        find: entry.find,
      })
    }),
    selected = new Set(
      queryOriginalLoadedGroundObjects(
        rows.map(row => row.facts),
        typeMask,
        exclusionMask,
      ),
    )
  return Object.freeze(rows.filter(row => selected.has(row.key)))
}

export function _m_queryFind(_self: AuthoritySourceGroundOrder, input: SourceGroundSector): readonly OriginalObjectHandle[] {
  const state = _self._p_state
  _self._p_live()
  check(
    _self._p_referenceRevision(_self._p_scope!, state, _self._p_scope!.references.allocationRevision()),
    'runtime allocation table changed without a link journal',
  )
  _self._p_poseGuard(state)
  const address = _self._p_sector(input)
  // An unloaded Find partition is metadata, not proof that its SEC was read.
  check(_self._p_coverage.has(skey(address)), 'Find query requires complete already-loaded source coverage')
  return Object.freeze(
    (state.find.get(skey(address)) ?? []).map(key => {
      const entry = state.entries.get(key)!
      _self._p_review(entry, true)
      return entry.handle
    }),
  )
}

export function _m_diagnosticStateFingerprint(_self: AuthoritySourceGroundOrder): string {
  check(_self._p_scope && groundDiagnosticGlobals(), 'live callback-free Ground diagnostics required')
  const state = _self._p_state,
    hash = groundDiagnosticHash('sha256'),
    put = (value: unknown) => {
      hash.update(groundDiagnosticJson(value))
      hash.update('\n')
    }
  put(['source-ground-storage-v1'])
  groundDiagnosticApply(groundDiagnosticEach, state.entries, [
    (entry: Entry) =>
      put([
        entry.key,
        entry.sourceRowKey,
        entry.incarnation,
        entry.handle.low,
        entry.handle.high,
        entry.typeId,
        entry.prototypeId,
        entry.active,
        entry.pose,
        entry.screenOffset,
        entry.ordering,
        entry.loaded,
        entry.find,
      ]),
  ])
  groundDiagnosticApply(groundDiagnosticEach, state.handles, [
    (value: string, key: string) => put(['handle', key, value]),
  ])
  groundDiagnosticApply(groundDiagnosticEach, state.loaded, [
    (keys: readonly string[], key: string) => put(['loaded', key, keys]),
  ])
  groundDiagnosticApply(groundDiagnosticEach, state.find, [
    (keys: readonly string[], key: string) => put(['find', key, keys]),
  ])
  check(_self._p_state === state && _self._p_scope, 'Ground changed during diagnostics')
  return hash.digest('hex')
}

export function _m_snapshot(_self: AuthoritySourceGroundOrder): SourceGroundSnapshot {
  _self._p_validate(_self._p_state)
  const state = _self._p_state
  return Object.freeze({
    format: 'openarcanum-authority-source-ground-order',
    version: 2,
    profile: _self.profile,
    identity: _self.identity,
    coverage: Object.freeze([..._self._p_coverage.values()]),
    rows: Object.freeze(
      [...state.entries.values()].map(entry =>
        Object.freeze({
          key: entry.key,
          sourceRowKey: entry.sourceRowKey,
          incarnation: entry.incarnation,
          handle: entry.handle,
          active: entry.active,
          pose: entry.pose,
          screenOffset: entry.screenOffset,
          ordering: entry.ordering,
        }),
      ),
    ),
    loaded: Object.freeze(
      [...state.loaded.values()].map(keys => Object.freeze({ tile: state.entries.get(keys[0]!)!.loaded!, keys })),
    ),
    find: Object.freeze(
      [...state.find.values()].map(keys => Object.freeze({ sector: state.entries.get(keys[0]!)!.find!, keys })),
    ),
  })
}

export function _m__p_matchMembers(_self: AuthoritySourceGroundOrder, state: State, members: ReadonlyMap<string, AuthorityRuntimeReferenceCandidateRow>): void {
  const prototypeKeys = _self._p_scope!.prototypeKeys,
    expected = [...members.values()].filter(
      member => !member.row.sourceRowKey || !prototypeKeys.has(member.row.sourceRowKey),
    )
  check(
    state.entries.size <= LIMIT && expected.length === state.entries.size,
    'candidate allocation universe requires explicit admission/retirement',
  )
  for (const { row, actor } of expected) {
    const entry = state.entries.get(row.key)
    check(
      entry &&
        entry.incarnation === row.incarnation &&
        sameHandle(entry.handle, row.handle) &&
        entry.active === row.active &&
        entry.sourceRowKey === row.sourceRowKey &&
        entry.typeId === row.typeId &&
        entry.prototypeId === row.prototypeId &&
        (entry.actor?.deref() ?? null) === actor,
      'candidate allocation lifetime or activation requires explicit admission/retirement',
    )
  }
}

export function _m_prepareFacts(_self: AuthoritySourceGroundOrder, writes: readonly SourceGroundFactsWrite[]): PreparedSourceGroundOrder {
  _self._p_live()
  check(
    Array.isArray(writes) &&
      !types.isProxy(writes) &&
      writes.length > 0 &&
      writes.length <= LIMIT &&
      Reflect.ownKeys(writes).length === writes.length + 1,
    'bounded dense facts batch required',
  )
  const token = {},
    candidate = _self._p_openCandidate(token)
  try {
    const state = candidate.after
    for (let index = 0; index < writes.length; index++) {
      const property = Object.getOwnPropertyDescriptor(writes, String(index))
      check(property && Object.hasOwn(property, 'value'), 'own facts write required')
      const write = data(property.value, ['handle', 'facts']),
        entry = _self._p_known(state, write.handle)
      check(entry.actor && entry.active, 'metadata-only or inactive links cannot receive execution writes')
      _self._p_acceptFacts(state, entry, _self._p_detachedFacts(entry, write.facts), candidate)
    }
    candidate.factEvents = candidate.events = writes.length
    _self._p_validate(candidate.before)
    return _self._p_sealCandidate(token, candidate)
  } catch (error) {
    _self.discard(token)
    throw error
  }
}

export function _m__p_sealCandidate(_self: AuthoritySourceGroundOrder, token: object, candidate: Candidate): PreparedSourceGroundOrder {
  if (candidate.allocations) {
    const scope = _self._p_scope!
    assertAuthorityRuntimeReferenceCandidate(
      candidate.allocations,
      scope.references,
      scope.manager,
      candidate.registry!,
      'before',
    )
    _self._p_matchMembers(candidate.after, candidate.members!)
  }
  const entriesToReview = candidate.walkOffset
    ? [candidate.walkOffset.delta.afterEntry]
    : candidate.after.entries.values()
  for (const entry of entriesToReview) {
    // Unchanged links belong to the complete before-state audit. A player
    // step requires that audit at preflight before its candidate can apply.
    if (!candidate.allocations && !candidate.walkOffset && candidate.before.entries.get(entry.key) === entry) continue
    if (entry.loaded) {
      _self._p_covered(entry.loaded)
      check(
        entry.active && entry.pose && samePose(entry.loaded, entry.pose),
        'candidate loaded link differs from final pose',
      )
    }
    if (entry.find)
      check(
        entry.active && entry.pose && sectorContains(entry.find, entry.pose),
        'candidate Find link differs from final pose',
      )
    if (!entry.active)
      check(
        !entry.loaded && !entry.find && entry.pose === null && entry.screenOffset === null && entry.ordering === null,
        'inactive history cannot retain executable state or links',
      )
  }
  check(
    _self._p_pending.get(token) === candidate && candidate.before === _self._p_state && candidate.epoch === _self._p_epoch,
    'prepared link journal was superseded',
  )
  candidate.status = 'sealed'
  return AuthoritySourceGroundOrder._p_facade(_self, token, candidate.playerStepPreflight === undefined)
}

export function _m_prepareRestore(_self: AuthoritySourceGroundOrder, 
  input: unknown,
  options?: {
    readonly allocations: AuthorityRuntimeReferenceCandidate
    readonly registry: ReadonlyMap<string, Entity>
  },
): PreparedSourceGroundOrder {
  _self._p_validate(_self._p_state)
  const scope = _self._p_scope!,
    candidate: Candidate = {
      before: _self._p_state,
      after: copy(_self._p_state),
      epoch: _self._p_epoch,
      offsets: new Map(),
      facts: new Map(),
      events: 0,
      kind: 'restore',
      status: 'sealed',
      appliedEpoch: -1,
    }
  if (options) {
    const fields = data(options, ['allocations', 'registry']),
      registry = fields.registry as ReadonlyMap<string, Entity>,
      allocations = fields.allocations as AuthorityRuntimeReferenceCandidate,
      rows = readAuthorityRuntimeReferenceCandidate(allocations, scope.references, scope.manager, registry)
    candidate.allocations = allocations
    candidate.registry = registry
    candidate.members = new Map(rows.map(row => [row.row.key, row]))
    candidate.memberHandles = new Map(rows.map(row => [hkey(row.row.handle), row]))
  }
  const members = candidate.members ?? _self._p_installedMembers()
  const saved = data(input, ['format', 'version', 'profile', 'identity', 'coverage', 'rows', 'loaded', 'find'])
  check(
    saved.format === 'openarcanum-authority-source-ground-order' &&
      saved.version === 2 &&
      saved.profile === _self.profile &&
      saved.identity === _self.identity,
    'saved source ground profile or identity differs',
  )
  const coverage = array(saved.coverage, 4096).map(value => _self._p_sector(value))
  check(
    coverage.length === _self._p_coverage.size &&
      new Set(coverage.map(skey)).size === coverage.length &&
      coverage.every(value => _self._p_coverage.has(skey(value))),
    'saved loaded coverage differs',
  )
  const state: State = {
      entries: new Map(),
      handles: new Map(),
      loaded: new Map(),
      find: new Map(),
      revision: _self._p_state.revision,
    },
    sourceRows = new Map((scope.history ?? scope.editor!).objects.map(row => [row.key, row]))
  const seen = new Set<string>()
  for (const value of array(saved.rows)) {
    const row = data(value, [
        'key',
        'sourceRowKey',
        'incarnation',
        'handle',
        'active',
        'pose',
        'screenOffset',
        'ordering',
      ]),
      member = typeof row.key === 'string' ? members.get(row.key) : undefined,
      current = handle(row.handle),
      source = member?.row.sourceRowKey ? (sourceRows.get(member.row.sourceRowKey) ?? null) : null
    check(
      member &&
        (!member.row.sourceRowKey || !scope.prototypeKeys.has(member.row.sourceRowKey)) &&
        !seen.has(member.row.key) &&
        row.sourceRowKey === member.row.sourceRowKey &&
        row.incarnation === member.row.incarnation &&
        sameHandle(member.row.handle, current) &&
        row.active === member.row.active,
      'saved allocation key, incarnation or handle differs',
    )
    const active = member.row.active,
      pose = active ? _self._p_tile(row.pose) : null,
      screenOffset = active ? point(row.screenOffset) : null
    check(
      active
        ? typeof row.ordering === 'string' && row.ordering.length <= 256
        : row.pose === null && row.screenOffset === null && row.ordering === null,
      'saved inactive history or ordering signature differs',
    )
    if (source && member.actor === null)
      check(
        pose &&
          screenOffset &&
          samePose({ mapId: source.mapId, location: source.location }, pose) &&
          ordering(source) === row.ordering &&
          source.screenOffset[0] === screenOffset[0] &&
          source.screenOffset[1] === screenOffset[1],
        'saved metadata-only source pose or ordering differs',
      )
    const actor = member.actor as unknown as Entity | null,
      lease =
        actor && scope.manager.entities.get(actor.id) === actor ? scope.manager.captureEntityAllocation(actor) : null,
      entry: Entry = {
        key: member.row.key,
        sourceRowKey: member.row.sourceRowKey,
        incarnation: member.row.incarnation,
        handle: member.row.handle,
        active,
        typeId: member.row.typeId,
        prototypeId: member.row.prototypeId,
        source,
        actor: actor ? new WeakRef(actor) : null,
        lease,
        pose,
        screenOffset,
        ordering: active ? (row.ordering as string) : null,
        loaded: null,
        find: null,
      }
    seen.add(entry.key)
    state.entries.set(entry.key, entry)
    state.handles.set(hkey(entry.handle), entry.key)
  }
  for (const member of members.values())
    if (
      (!member.row.sourceRowKey || !scope.prototypeKeys.has(member.row.sourceRowKey)) &&
      !seen.has(member.row.key)
    ) {
      check(!member.row.active && member.row.sourceRowKey === null, 'saved allocation universe is incomplete')
      const entry = _self._p_entry(member.row, null, null, member.actor, candidate)
      state.entries.set(entry.key, entry)
      state.handles.set(hkey(entry.handle), entry.key)
    }
  _self._p_matchMembers(state, members)
  for (const value of array(saved.loaded)) {
    const row = data(value, ['tile', 'keys']),
      tile = _self._p_tile(row.tile)
    _self._p_covered(tile)
    const keys = array(row.keys, BUCKET).map(key => {
      check(typeof key === 'string' && state.entries.has(key), 'unknown saved loaded row')
      return key
    })
    check(keys.length > 0 && !state.loaded.has(tkey(tile)), 'duplicate or empty saved loaded bucket')
    for (const key of keys) {
      const entry = state.entries.get(key)!
      check(
        entry.active && entry.pose && !entry.loaded && samePose(entry.pose, tile),
        'duplicate or misplaced saved loaded row',
      )
      state.entries.set(key, { ...entry, loaded: tile })
    }
    state.loaded.set(tkey(tile), Object.freeze(keys))
  }
  for (const value of array(saved.find)) {
    const row = data(value, ['sector', 'keys']),
      address = _self._p_sector(row.sector),
      keys = array(row.keys, BUCKET).map(key => {
        check(typeof key === 'string' && state.entries.has(key), 'unknown saved Find row')
        return key
      })
    check(keys.length > 0 && !state.find.has(skey(address)), 'duplicate or empty saved Find bucket')
    for (const key of keys) {
      const entry = state.entries.get(key)!
      check(
        entry.active && entry.pose && !entry.find && skey(sectorAt(entry.pose)) === skey(address),
        'duplicate or misplaced saved Find row',
      )
      state.entries.set(key, { ...entry, find: address })
    }
    state.find.set(skey(address), Object.freeze(keys))
  }
  for (const entry of state.entries.values())
    if (entry.source && !entry.actor) {
      const before = _self._p_state.entries.get(entry.key)!
      check(
        (entry.loaded === null) === (before.loaded === null) &&
          (entry.find === null) === (before.find === null) &&
          (!entry.loaded || samePose(entry.loaded, before.loaded!)) &&
          (!entry.find || skey(entry.find) === skey(before.find!)),
        'saved metadata-only source links differ',
      )
    }
  for (const kind of ['loaded', 'find'] as const)
    for (const [address, keys] of state[kind]) {
      const metadata = keys.filter(key => !state.entries.get(key)!.actor),
        before = (_self._p_state[kind].get(address) ?? []).filter(key => !_self._p_state.entries.get(key)!.actor)
      check(JSON.stringify(metadata) === JSON.stringify(before), 'saved metadata-only source order differs')
    }
  const token = Object.freeze({})
  check(_self._p_pending.size < 64, 'too many link journals')
  candidate.after = state
  _self._p_pending.set(token, candidate)
  return AuthoritySourceGroundOrder._p_facade(_self, token)
}

export function _m__p_reviewWalkOffset(_self: AuthoritySourceGroundOrder, token: object, candidate: Candidate, phase?: 'before' | 'after'): void {
  const scope = _self._p_live(),
    { roster, referenceEpoch, tileKeys, delta } = candidate.walkOffset!
  const applied = candidate.status === 'applied'
  const assertVersion = () => {
    check(
      scope.references.allocationRevision() === candidate.before.revision &&
        scope.references.allocationEpoch === referenceEpoch,
      'Walk offset allocation table changed',
    )
    roster.assertCurrent(scope.manager)
    check(
      _self._p_scope === scope &&
        _self._p_pending.get(token) === candidate &&
        _self._p_state === (applied ? candidate.after : candidate.before) &&
        _self._p_epoch === (applied ? candidate.appliedEpoch : candidate.epoch),
      'Walk offset Ground state changed',
    )
  }
  assertVersion()
  if (!phase) return
  const virtualAfter = phase === 'after' && !applied
  for (const tileKey of tileKeys) {
    const bucket = virtualAfter
      ? delta.loadedChanges.find(change => change.tileKey === tileKey)?.after
      : _self._p_state.loaded.get(tileKey)
    for (const key of bucket ?? []) {
      const entry = virtualAfter && key === delta.entryKey ? delta.afterEntry : _self._p_state.entries.get(key)!
      _self._p_review(entry, true, undefined, true)
    }
  }
  assertVersion()
}

export function _m__p_operation(_self: AuthoritySourceGroundOrder, token: object, operation: 'preflight' | 'apply' | 'undo' | 'preflightUndo' | 'publish' | 'discard'): void {
  if (operation === 'discard') {
    _self.discard(token)
    return
  }
  const scope = _self._p_live(),
    candidate = _self._p_pending.get(token)
  check(candidate, 'retired source ground participant')
  if (candidate.walkOffset) {
    if (operation === 'preflight') {
      check(candidate.status === 'sealed', 'Walk offset is not prepared')
      candidate.walkOffset.preflighted = false
      _self._p_reviewWalkOffset(token, candidate, 'before')
      candidate.walkOffset.preflighted = true
    } else if (operation === 'apply') {
      check(
        candidate.status === 'sealed' && candidate.walkOffset.preflighted,
        'Walk offset requires Ground preflight',
      )
      _self._p_reviewWalkOffset(token, candidate, 'after')
      const { delta } = candidate.walkOffset
      _self._p_state.entries.set(delta.entryKey, delta.afterEntry)
      for (const change of delta.loadedChanges) {
        if (change.after !== undefined) _self._p_state.loaded.set(change.tileKey, change.after)
        else _self._p_state.loaded.delete(change.tileKey)
      }
      _self._p_state = candidate.after
      candidate.status = 'applied'
      candidate.appliedEpoch = ++_self._p_epoch
      _self._p_markReadJournal(candidate, 'applied')
      for (const other of _self._p_pending.keys()) if (other !== token) _self.discard(other)
    } else if (operation === 'publish') {
      check(candidate.status === 'applied', 'Walk offset is not installed')
      _self._p_reviewWalkOffset(token, candidate)
      _self._p_markReadJournal(candidate, 'published')
      _self.discard(token)
    } else if (candidate.status === 'applied') {
      _self._p_reviewWalkOffset(token, candidate, 'after')
      if (operation === 'undo') {
        const { delta } = candidate.walkOffset
        _self._p_state.entries.set(delta.entryKey, delta.beforeEntry)
        for (const change of delta.loadedChanges) {
          if (change.before !== undefined) _self._p_state.loaded.set(change.tileKey, change.before)
          else _self._p_state.loaded.delete(change.tileKey)
        }
        _self._p_state = candidate.before
        _self._p_epoch++
        _self._p_markReadJournal(candidate, 'undone')
        _self.discard(token)
      }
    } else if (operation === 'undo') _self.discard(token)
    return
  }
  if (operation === 'publish') {
    check(
      candidate.status === 'applied' && candidate.appliedEpoch === _self._p_epoch,
      'unapplied or superseded publication',
    )
    _self._p_markPlanningRewind(candidate, 'published')
    _self._p_markReadJournal(candidate, 'published')
    _self.discard(token)
    return
  }
  if (operation === 'preflightUndo' || operation === 'undo') {
    // A rejected after-state audit has not installed Ground links. The
    // enclosing world commit can discard this candidate and undo placement.
    if (
      operation === 'preflightUndo' &&
      candidate.playerPlacement &&
      candidate.status === 'sealed' &&
      _self._p_state === candidate.before &&
      _self._p_epoch === candidate.epoch
    )
      return
    check(
      candidate.status === 'applied'
        ? _self._p_state === candidate.after && _self._p_epoch === candidate.appliedEpoch
        : operation === 'undo' &&
            candidate.status === 'sealed' &&
            _self._p_state === candidate.before &&
            _self._p_epoch === candidate.epoch,
      'source ground rollback was superseded',
    )
    if (operation === 'preflightUndo') {
      _self._p_validate(candidate.after)
      return
    }
    if (candidate.status === 'applied') {
      _self._p_validate(candidate.after)
      _self._p_state = candidate.before
      _self._p_epoch++
    }
    _self._p_markPlanningRewind(candidate, 'rolled-back')
    _self._p_markReadJournal(candidate, 'undone')
    _self.discard(token)
    return
  }
  check(
    candidate.status === 'sealed' && candidate.before === _self._p_state && candidate.epoch === _self._p_epoch,
    'source ground candidate was superseded',
  )
  if (operation === 'preflight') {
    const playerStep = candidate.playerStepPreflight !== undefined
    if (playerStep) candidate.playerStepPreflight = false
    if (candidate.playerPlacement) {
      const { placement, mover } = candidate.playerPlacement
      check(
        readAuthorityPartyPlacementGroundStep(placement)?.phase === 'prepared' &&
          scope.references.allocationRevision() === candidate.before.revision,
        'player step lost its prepared placement or allocation table',
      )
      _self._p_review(mover, true, undefined, true)
    } else _self._p_validate(candidate.before, true, undefined, candidate.singleMove)
    if (candidate.allocations)
      assertAuthorityRuntimeReferenceCandidate(
        candidate.allocations,
        scope.references,
        scope.manager,
        candidate.registry!,
        'before',
      )
    if (playerStep) {
      check(
        _self._p_pending.get(token) === candidate && candidate.before === _self._p_state && candidate.epoch === _self._p_epoch,
        'player step preflight was superseded',
      )
      candidate.playerStepPreflight = true
    }
    return
  }
  check(candidate.playerStepPreflight !== false, 'player step requires Ground preflight')
  const retained =
    candidate.kind === 'journal' &&
    !candidate.allocations &&
    scope.references.allocationRevision() === candidate.before.revision
  if (candidate.playerPlacement)
    check(
      retained && readAuthorityPartyPlacementGroundStep(candidate.playerPlacement.placement)?.phase === 'applied',
      'player step lost its installed placement or allocation table',
    )
  // A facts-only journal keeps the same actor and link roster. As with a
  // retained player step, Ground's after-state scan can review the live
  // allocations while References checks membership and cache coverage.
  const factsOnly = candidate.factEvents === candidate.events
  const combined =
    retained &&
    (candidate.playerStepPreflight === true || factsOnly) &&
    reviewRetainedAuthorityGroundPopulation(scope.references, read =>
      _self._p_validate(candidate.after, false, undefined, candidate.singleMove, read),
    )
  if (retained) {
    // A journal without a bound allocation candidate can only change links
    // and facts. With the same table, validate the installed population in
    // place and check every existing lease against the physical after-state.
    if (!combined) scope.references.assertCurrentAllocationPopulation()
  } else {
    const members = candidate.allocations
      ? new Map(
          readAuthorityRuntimeReferenceCandidate(
            candidate.allocations,
            scope.references,
            scope.manager,
            candidate.registry!,
            'installed',
          ).map(member => [member.row.key, member]),
        )
      : _self._p_installedMembers()
    _self._p_matchMembers(candidate.after, members)
    // Leases for staged allocations can only be captured after the actual
    // common registration and reference participant are installed.
    const entries = new Map<string, Entry>()
    for (const entry of candidate.after.entries.values()) {
      const actor = members.get(entry.key)!.actor as unknown as Entity | null
      entries.set(entry.key, { ...entry, lease: actor ? scope.manager.captureEntityAllocation(actor) : null })
    }
    candidate.after = { ...candidate.after, entries }
  }
  if (!combined) _self._p_validate(candidate.after, false, undefined, retained && candidate.singleMove)
  for (const [key, offset] of candidate.offsets) {
    const facts = _self._p_facts(candidate.after.entries.get(key)!)
    check(
      facts.screenOffset[0] === offset[0] && facts.screenOffset[1] === offset[1],
      'candidate screen offset was not installed',
    )
  }
  const revision = scope.references.allocationRevision()
  if (retained) check(revision === candidate.before.revision, 'runtime allocation table changed during link apply')
  candidate.after.revision = revision
  _self._p_state = candidate.after
  candidate.status = 'applied'
  candidate.appliedEpoch = ++_self._p_epoch
  _self._p_markPlanningRewind(candidate, 'applied')
  _self._p_markReadJournal(candidate, 'applied')
  for (const other of _self._p_pending.keys()) if (other !== token) _self.discard(other)
}

export function _m_dispose(_self: AuthoritySourceGroundOrder): void {
  if (_self._p_scope) {
    const routeErrors: unknown[] = []
    routeApply(routeForEach, _self._p_routeQueries, [
      (_proof: RouteQueryProof, query: AuthoritySourceGroundRouteQuery) => {
        try {
          _self._p_disposeRouteQuery(query)
        } catch (error) {
          canonicalAppend(routeErrors, error)
        }
      },
    ])
    _self._p_canonicalRetiring = true
    _self._p_canonicalSnapshots = new canonicalWeakMapConstructor()
    for (const cap of _self._p_planningOpen) planningImageDispose.call(_self, cap)
    for (const token of _self._p_pending.keys()) _self._p_retired.add(token)
    _self._p_pending.clear()
    _self._p_coverage.clear()
    _self._p_state.entries.clear()
    _self._p_state.handles.clear()
    _self._p_state.loaded.clear()
    _self._p_state.find.clear()
    _self._p_factDtos = new WeakMap()
    _self._p_factOrders = new WeakMap()
    _self._p_scope = null
    if (routeErrors.length) throw new AggregateError(routeErrors, 'Ground Route query disposal failed')
  }
}
