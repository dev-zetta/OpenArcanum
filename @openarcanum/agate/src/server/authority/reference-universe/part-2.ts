// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from '../OriginalRuntimeReferences'

import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  recordAuthorityRawPlanningMap,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import {
  captureOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  assertOwnedRegistryGeneration,
  copyOwnedRegistryGenerationEntries,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../../shared/entity/OwnedRegistryGeneration'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager, {
  isManagerEntityAllocationLeaseCallbackFree,
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  type EntityPlanningAllocationStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import Entity, { readEntityNativeComponentNameCache } from '../../../shared/entity/Entity'
import GameMap from '../../../shared/map/GameMap'
import { Entity as NativeTypes } from '../../../shared/entity/Enums'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  isOriginalRuntimeInitialRowCurrentMetadataCallbackFree,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
import { originalStartingInventoryAllocationMember } from '../OriginalStartingInventoryEcs'
import AuthorityNpcBirths, { readAuthorityNpcSourceMemberNative } from '../AuthorityNpcBirths'
import AuthorityItemBirths from '../AuthorityItemBirths'
import AuthorityContainerBirths from '../AuthorityContainerBirths'
import AuthorityGold from '../AuthorityGold'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
  assertAuthorityBloodRestoreBindings,
  type AuthorityBloodBirthRestore,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import {
  assertAuthorityProjectileReferenceBindings,
  readAuthorityProjectileReferenceMember,
  assertAuthorityProjectileRestoreBindings,
  type AuthorityProjectileBirthRestore,
} from '../AuthorityProjectileBirths'
import { readAuthorityItemFinalCandidate, type AuthorityItemFinalCandidate } from '../AuthorityItemTransactions'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import type { GoldOwnershipUniverse } from '../InventoryOwnership'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import {
  captureFixedAllocationStructure,
  getFixedAllocationStructure,
  assertFixedAllocationStructure,
  isFixedAllocationStructureCallbackFree,
  captureFixedAllocationRosterReview,
  assertAllCanonicalComponentNamesCurrent,
  type AuthorityFixedAllocationStructure,
  type FixedRosterReviewBatch,
} from '../AuthorityFixedAllocationStructure'
import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  allocationReviewEvery,
  allocationReviewIsPromise,
  assertRegistryImage,
  callAuthorityReferenceSupplier,
  candidateContext,
  captureAllocation,
  check,
  classify,
  classifyFencedModern,
  currentRegistry,
  digest,
  discardAllocationReviewPromise,
  fixedMemberViews,
  fixedRosterReviews,
  initial,
  initials,
  memberMints,
  nativeInitialMemberAsync,
  nativeInitialMemberInvocation,
  setNativeInitialMemberInvocation,
  nativeUniverseRead,
  reviewAllocation,
  reviewAuthorityReferenceSupplier,
  reviewCaptureMaps,
  reviewMaps,
  reviewRegistryWithSuppliers,
  scope,
  supplierApply,
  supplierArray,
  supplierArrayPrototype,
  supplierCreate,
  supplierData,
  supplierDefine,
  supplierDescriptor,
  supplierDigest,
  supplierFreeze,
  supplierIsProxy,
  supplierKeys,
  supplierOwn,
  supplierPrimitive,
  supplierPrototype,
  supplierSafeInteger,
  supplierSeen,
  supplierSeenAdd,
  supplierSeenHas,
  supplierSetPrototype,
  supplierString,
  supplierStringify,
  universes,
  withCommittedAllocation,
  withRegisteredAllocation,
  type Allocation,
  type AuthorityReferenceInitialWorld,
  type AuthorityReferenceUniverse,
  type AuthorityReferenceUniverseMember,
  type AuthorityReferenceUniverseOptions,
  type AuthorityReferenceUniverseSupplierReview,
  type FixedRosterReview,
  type InitialBinding,
  type Lineage,
  type MemberMint,
  type MemberRow,
  type NativeInitialDataAllocation,
  type NativeInitialMemberInvocation,
  type RetainedRosterPass,
  type UniverseBinding,
} from './part-1'
import {
  nativeReadInitialRow,
} from './part-3'

export function reviewRegistry(
  binding: UniverseBinding,
  review?: AuthorityReferenceUniverseSupplierReview,
): ReadonlyMap<string, AuthorityMap> {
  if (binding.nativeRegistration) check(review, 'allocating registration requires a fresh supplier scope')
  if (review) return reviewRegistryWithSuppliers(binding, review)
  const maps = reviewMaps(initial(binding.initial), binding.manager),
    context = candidateContext(binding)
  if (context) check(context.entityRegistry === binding.registry, 'common final candidate registry changed')
  else if (binding.registration && binding.manager.entities !== binding.registry) {
    if (review) callAuthorityReferenceSupplier<void>(review, binding.registration, 'preflight', [])
    else binding.registration.preflight()
  } else check(binding.manager.entities === binding.registry, 'live registry was superseded')
  if (binding.registryStamp) {
    assertRegistryImage(
      binding.registry,
      binding.registryRows,
      binding.registryStamp,
      'candidate registry membership changed',
    )
    return maps
  }
  const actual = [...binding.registry]
  check(
    actual.length === binding.registryRows.length &&
      actual.every(
        ([id, entity], index) => id === binding.registryRows[index]![0] && entity === binding.registryRows[index]![1],
      ),
    'candidate registry membership changed',
  )
  return maps
}
export function reviewMember(
  cap: AuthorityReferenceUniverse,
  key: string,
  maps?: ReadonlyMap<string, AuthorityMap>,
  review?: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
  retainedRegistry?: ReadonlyMap<string, Entity>,
  rosterPass?: RetainedRosterPass,
): MemberRow {
  const native = nativeInitialMemberInvocation
  if (native)
    check(
      native.universe === cap &&
        native.key === key &&
        native.review === review &&
        (maps === undefined || maps === native.maps),
      'native initial member call does not match its bound original invocation',
    )
  const binding = scope(cap),
    row = binding.rows.get(key)
  check(row, 'unknown reference member')
  if (native)
    check(
      native.binding === binding &&
        native.row === row &&
        native.allocation === row.allocation &&
        native.manager === binding.manager &&
        native.registry === binding.registry,
      'native initial member allocation does not match its bound original invocation',
    )
  const retained = retainedRegistry === binding.registry && !binding.registration && !!binding.registryStamp
  const { structure } = row.allocation
  let rosterReview: FixedRosterReview | undefined
  if (rosterPass && retained && maps && structure && row.sealedEntity && !row.allocation.nativeRegistration) {
    rosterReview = supplierApply(initialCaptureWeakGet, fixedRosterReviews, [row]) as FixedRosterReview | undefined
    if (
      rosterReview?.structure === structure &&
      rosterReview.manager === binding.manager &&
      rosterReview.registry === binding.registry
    ) {
      rosterPass.reusedMemberships++
    } else {
      const verify = captureFixedAllocationRosterReview(structure, binding.manager, row.sealedEntity, binding.registry)
      rosterReview = verify
        ? { structure, manager: binding.manager, registry: binding.registry, review: verify }
        : undefined
      if (rosterReview) supplierApply(initialCaptureWeakSet, fixedRosterReviews, [row, rosterReview])
    }
  }
  if (!rosterReview && (binding.published || !binding.registration))
    check(binding.manager.entities === binding.registry, 'live registry was superseded')
  if (row.allocation.nativeRegistration) {
    check(review, 'allocating registration member requires a fresh supplier scope')
    const entity = supplierApply(initialCaptureDeref, row.allocation.entity, []) as Entity | undefined
    check(entity, 'registered allocation expired')
    const selectedMaps = maps ?? reviewCaptureMaps(binding)
    return withRegisteredAllocation(
      entity,
      binding.manager,
      binding.registry,
      row.allocation.nativeRegistration,
      selectedMaps,
      review,
      (_allocation, observed, reuseCurrent) => {
        if (!reuseCurrent?.(row.allocation))
          reviewAllocation(row.allocation, binding.manager, binding.registry, selectedMaps, observed)
        const current = classify(binding, entity, observed, nativeGraph)
        check(
          current.active === row.active &&
            current.lineage.kind === row.lineage.kind &&
            current.lineage.key === row.lineage.key &&
            current.lineage.sourceRowKey === row.lineage.sourceRowKey,
          'allocation activation or lineage scope changed',
        )
        return row
      },
      nativeGraph,
    )
  }
  // Every member was admitted against this exact immutable generation.
  // Its lookup cannot disagree with the retained RuntimeReferences row.
  // Manager's live lease still checks allocation lifetime and registration
  // after component and map suppliers have run.
  let entity: Entity
  if (rosterReview) {
    const selected = row.allocation.entity.deref()
    check(selected && selected === row.sealedEntity, 'fixed allocation expired')
    rosterReview.review(selected, maps!, rosterPass)
    entity = selected
  } else {
    if (rosterPass) {
      rosterPass.namesChecked = false
      rosterPass.verifiedMaps.clear()
    }
    entity = reviewAllocation(
      row.allocation,
      binding.manager,
      binding.registry,
      maps ?? (review ? reviewCaptureMaps(binding) : reviewMaps(initial(binding.initial), binding.manager)),
      review,
      retained ? row.sealedEntity : undefined,
      retained,
    )
  }
  const current = classify(binding, entity, review, nativeGraph)
  if (
    rosterPass &&
    current.lineage.kind !== 'initial-source' &&
    current.lineage.kind !== 'controlled' &&
    current.lineage.kind !== 'initial-modern'
  ) {
    rosterPass.namesChecked = false
    rosterPass.verifiedMaps.clear()
  }
  check(
    current.active === row.active &&
      (current.lineage === row.lineage ||
        (current.lineage.kind === row.lineage.kind &&
          current.lineage.key === row.lineage.key &&
          current.lineage.sourceRowKey === row.lineage.sourceRowKey)),
    'allocation activation or lineage scope changed',
  )
  return row
}
export function member(
  cap: AuthorityReferenceUniverse,
  row: MemberRow,
  entity: Entity,
  reuseFixedView = false,
): AuthorityReferenceUniverseMember {
  // Reuse only a projection finalized by the native freeze. A custom freeze
  // still receives its usual receiver and fresh object on every call.
  const freezeOwner = reuseFixedView ? Object : undefined,
    freeze = freezeOwner?.freeze
  const cacheView = freeze === supplierFreeze,
    previous = cacheView ? fixedMemberViews.get(row) : undefined
  if (previous?.entity === entity) return previous
  const key = row.key
  const value = {
    key,
    entity,
    active: row.active,
    lineage: row.lineage,
    assertCurrent(review?: AuthorityReferenceUniverseSupplierReview, retainedRegistry?: ReadonlyMap<string, Entity>) {
      reviewMember(cap, key, undefined, review, false, retainedRegistry)
    },
  }
  // Record the actual closure association before the unchanged legacy freeze
  // can return. Weak-key metadata is not an additional world lifetime owner.
  supplierApply(initialCaptureWeakSet, memberMints, [
    value,
    {
      universe: new initialCaptureWeakRef(cap),
      row: new initialCaptureWeakRef(row),
      entity: new initialCaptureWeakRef(entity),
      key,
      active: supplierDescriptor(value, 'active')!.value,
      lineage: supplierDescriptor(value, 'lineage')!.value,
      assertCurrent: supplierDescriptor(value, 'assertCurrent')!.value,
    },
  ])
  const view =
    freezeOwner === undefined
      ? Object.freeze(value)
      : (supplierApply(freeze!, freezeOwner, [value]) as AuthorityReferenceUniverseMember)
  if (cacheView) fixedMemberViews.set(row, view)
  return view
}
/** Only actual installed/published allocations may receive genuine registered
 * leases. Prepare every lease under the same fresh per-row DATA scope before
 * retiring any transient registration role; no lease is fabricated at capture. */
export function publishRegisteredAllocationLeases(
  binding: UniverseBinding,
  review: AuthorityReferenceUniverseSupplierReview,
): void {
  const registration = binding.nativeRegistration!,
    state = readManagerNativeRegistration(binding.manager, registration, binding.registry)
  check(state.phase === 'published', 'allocating publication requires real Manager publication')
  const rows = initialCaptureRows(binding.rows),
    maps = reviewCaptureMaps(binding),
    leases: { allocation: Allocation; lease: EntityAllocationLease }[] = []
  for (let index = 0; index < rows.length; index++) {
    const allocation = rows[index]![1].allocation
    if (!allocation.nativeRegistration) continue
    check(allocation.nativeRegistration === registration, 'foreign transient allocation registration')
    const entity = supplierApply(initialCaptureDeref, allocation.entity, []) as Entity | undefined
    check(entity, 'published allocation expired')
    withRegisteredAllocation(
      entity,
      binding.manager,
      binding.registry,
      registration,
      maps,
      review,
      (_current, observed) => {
        reviewAllocation(allocation, binding.manager, binding.registry, maps, observed)
        const lease = callAuthorityReferenceSupplier<EntityAllocationLease>(
          observed,
          binding.manager,
          'captureEntityAllocation',
          [entity],
        )
        if (allocationReviewIsPromise(lease)) discardAllocationReviewPromise(lease)
        const stamp = captureManagerPlanningAllocationFromLease(binding.manager, entity, binding.registry, lease)
        try {
          assertManagerPlanningAllocation(binding.manager, stamp, entity, binding.registry)
        } finally {
          disposeManagerPlanningAllocation(binding.manager, stamp)
        }
        initialCaptureAppend(leases, { allocation, lease })
      },
    )
  }
  check(
    readManagerNativeRegistration(binding.manager, registration, binding.registry).phase === 'published',
    'native publication changed during lease handoff',
  )
  for (let index = 0; index < leases.length; index++) {
    const row = leases[index]!
    row.allocation.lease = row.lease
    row.allocation.nativeRegistration = undefined
  }
  binding.nativeRegistration = undefined
}
export function universeCapability(identity: string, nativePublication = false): AuthorityReferenceUniverse {
  const body: AuthorityReferenceUniverse = {
    profile: 'authority-reference-universe-v1',
    version: 1,
    identity,
    publish(review?: AuthorityReferenceUniverseSupplierReview) {
      const binding = scope(cap)
      check(
        !binding.published && binding.manager.entities === binding.registry,
        'universe cannot publish before registration or twice',
      )
      if (binding.nativeRegistration) {
        check(review, 'allocating publication requires a fresh supplier scope')
        binding.published = true
        try {
          publishRegisteredAllocationLeases(binding, review)
        } finally {
          binding.itemCandidate = undefined
          binding.draft = undefined
          binding.ownershipUniverse = undefined
          binding.goldOwnershipUniverse = undefined
          binding.npcOwnershipUniverse = undefined
          binding.projectileRestore = undefined
          binding.bloodRestore = undefined
          binding.registration = undefined
        }
      }
      // Publication is irreversible. Always release temporary draft/restore
      // graphs, including when a committed host reports a publication fault.
      binding.itemCandidate = undefined
      binding.draft = undefined
      binding.ownershipUniverse = undefined
      binding.goldOwnershipUniverse = undefined
      binding.npcOwnershipUniverse = undefined
      binding.projectileRestore = undefined
      binding.bloodRestore = undefined
      binding.registration = undefined
      binding.published = true
      if (review) readAuthorityReferenceUniverse(cap, binding.manager, binding.registry, review)
      else readAuthorityReferenceUniverse(cap, binding.manager, binding.registry)
    },
    dispose() {
      const binding = universes.get(cap)
      if (binding) {
        binding.rows.clear()
        universes.delete(cap)
      }
    },
  }
  const cap: AuthorityReferenceUniverse = nativePublication ? supplierFreeze(body) : Object.freeze(body)
  return cap
}
// Unchanged-current synchronous capture. Preserve every genuine initial row
// and authenticate already committed lifecycle allocations through their owners.
// This role cannot mint births or registration; no review is retained.
export const committedAllocationMap = Array.prototype.map,
  committedAllocationLower = String.prototype.toLowerCase,
  committedAllocationSlice = String.prototype.slice,
  committedAllocationCharCode = String.prototype.charCodeAt
export const initialCaptureMap = Map,
  initialCaptureWeakRef = WeakRef,
  initialCaptureGet = Map.prototype.get,
  initialCaptureSet = Map.prototype.set,
  initialCaptureEntries = Map.prototype.entries,
  initialCaptureNext = Object.getPrototypeOf(new Map().entries()).next,
  initialCaptureSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  initialCaptureWeakGet = WeakMap.prototype.get,
  initialCaptureWeakSet = WeakMap.prototype.set,
  initialCaptureDeref = WeakRef.prototype.deref,
  initialCaptureSort = Array.prototype.sort,
  initialCaptureCompare = String.prototype.localeCompare,
  initialCaptureMapGetter = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!,
  initialCaptureRegistrationLifetime = Manager.prototype.assertStagedRegistrationLifetime
export function initialCaptureAppend<T>(rows: T[], value: T): void {
  supplierDefine(rows, rows.length, {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
export function initialCaptureRows<K, V>(input: ReadonlyMap<K, V>): readonly (readonly [K, V])[] {
  const owned = readOwnedRegistryGenerationMetadata(input)
  if (owned) {
    check(owned.size <= 200000, 'reference allocation limit')
    return copyOwnedRegistryGenerationEntries(input)
  }
  check(input && typeof input === 'object' && !supplierIsProxy(input), 'initial capture requires native Map DATA')
  const size = supplierApply(initialCaptureSize, input, []) as number
  check(size <= 200000, 'reference allocation limit')
  const iterator = supplierApply(initialCaptureEntries, input, []),
    rows: (readonly [K, V])[] = []
  for (let index = 0; index <= size; index++) {
    const result = supplierApply(initialCaptureNext, iterator, []),
      done = supplierData(result, 'done')
    check(typeof done === 'boolean', 'native Map iterator DATA result required')
    if (done) {
      check(index === size, 'initial capture Map size changed')
      break
    }
    check(index < size, 'initial capture Map size changed')
    const pair = supplierData(result, 'value')
    check(
      supplierArray(pair) && !supplierIsProxy(pair) && supplierData(pair, 'length') === 2,
      'native Map entry DATA tuple required',
    )
    initialCaptureAppend(
      rows,
      supplierFreeze([supplierData(pair, '0') as K, supplierData(pair, '1') as V]) as readonly [K, V],
    )
  }
  return supplierFreeze(rows)
}
export function initialCaptureSeed(
  value: AuthorityReferenceInitialWorld,
): Readonly<{ binding: InitialBinding; manager: Manager; maps: ReadonlyMap<string, AuthorityMap> }> {
  check(value && typeof value === 'object' && !supplierIsProxy(value), 'unminted or disposed initial world')
  const binding = supplierApply(initialCaptureWeakGet, initials, [value]) as InitialBinding | undefined
  check(binding, 'unminted or disposed initial world')
  const manager = supplierApply(initialCaptureDeref, binding.manager, []) as Manager | undefined,
    maps = supplierApply(initialCaptureDeref, binding.maps, []) as ReadonlyMap<string, AuthorityMap> | undefined
  check(manager && maps, 'unminted or disposed initial world')
  return { binding, manager, maps }
}
export function initialCaptureMapManager(map: AuthorityMap): unknown {
  const own = supplierDescriptor(map, 'entityManager')
  if (own) {
    check(supplierOwn(own, 'value'), 'initial capture map manager accessor is unsupported')
    return own.value
  }
  check(supplierPrototype(map) === GameMap.prototype, 'initial capture map manager requires known getter')
  const getter = supplierDescriptor(GameMap.prototype, 'entityManager')
  check(
    getter && !supplierOwn(getter, 'value') && getter.get === initialCaptureMapGetter && getter.set === undefined,
    'initial capture map manager getter changed',
  )
  return supplierData(supplierData(map, 'world'), 'entityManager')
}
export function initialCaptureMaps(seed: InitialBinding, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): void {
  check(supplierApply(initialCaptureSize, maps, []) === seed.mapRows.length, 'initial world binding expired')
  for (let index = 0; index < seed.mapRows.length; index++) {
    const saved = seed.mapRows[index]!,
      map = supplierApply(initialCaptureDeref, saved[1], []) as AuthorityMap | undefined
    check(
      map &&
        !supplierIsProxy(map) &&
        supplierApply(initialCaptureGet, maps, [saved[0]]) === map &&
        supplierData(map, 'id') === saved[0] &&
        initialCaptureMapManager(map) === manager,
      'canonical map binding changed',
    )
  }
}
/** Lifecycle modules may themselves import References and this factory. Read
 * their immutable class-prototype DATA only when a real capture runs after
 * module initialization, never while this module is being evaluated. This is
 * constructor metadata, not a retained host/world approval. */
export function initialCaptureLifecyclePrototype(constructor: unknown): object {
  check(
    typeof constructor === 'function' && !supplierIsProxy(constructor),
    'lifecycle constructor must be initialized ordinary DATA',
  )
  const descriptor = supplierDescriptor(constructor, 'prototype')
  check(
    descriptor &&
      supplierOwn(descriptor, 'value') &&
      descriptor.writable === false &&
      descriptor.configurable === false &&
      descriptor.value &&
      typeof descriptor.value === 'object' &&
      !supplierIsProxy(descriptor.value),
    'lifecycle class prototype must be immutable DATA',
  )
  return descriptor.value as object
}
export function initialCaptureInstance(value: unknown, prototype: object): boolean {
  if (!value || typeof value !== 'object') return false
  let current: object | null = value
  for (let depth = 0; current && depth < 32; depth++) {
    check(!supplierIsProxy(current), 'initial capture lifecycle host proxy is unsupported')
    if (current === prototype) return true
    current = supplierPrototype(current)
  }
  check(current === null, 'initial capture lifecycle prototype bound')
  return false
}
export function initialCaptureIdentity(initial: AuthorityReferenceInitialWorld, rows: Map<string, MemberRow>): string {
  // Null-prototype JSON containers preserve original field/index order while
  // preventing inherited toJSON dispatch between separately fenced suppliers.
  const values = initialCaptureRows(rows),
    ordered: unknown[] = supplierSetPrototype([], null)
  for (let index = 0; index < values.length; index++) {
    const row = values[index]![1],
      lineage: Record<string, unknown> = supplierCreate(null),
      keys = supplierKeys(row.lineage)
    check(keys.length === 2 || keys.length === 3, 'initial lineage DATA shape changed')
    for (let at = 0; at < keys.length; at++) {
      const key = keys[at]!
      check(key === 'kind' || key === 'key' || key === 'sourceRowKey', 'initial lineage key must be DATA')
      const value = supplierData(row.lineage, key)
      check(typeof value === 'string', 'initial lineage scalar changed')
      supplierDefine(lineage, key, {
        __proto__: null,
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      } as PropertyDescriptor)
    }
    const tuple: unknown[] = supplierSetPrototype([], null)
    initialCaptureAppend(tuple, row.key)
    initialCaptureAppend(tuple, row.active)
    initialCaptureAppend(tuple, lineage)
    initialCaptureAppend(ordered, tuple)
  }
  supplierApply(initialCaptureSort, ordered, [
    (left: unknown[], right: unknown[]) => supplierApply(initialCaptureCompare, left[0], [right[0]]),
  ])
  const identity: unknown[] = supplierSetPrototype([], null)
  initialCaptureAppend(identity, 'authority-reference-universe-v1')
  initialCaptureAppend(identity, supplierData(initial, 'identity'))
  initialCaptureAppend(identity, ordered)
  return createHash('sha256').update(supplierStringify(identity)).digest('hex')
}
export function captureInitialReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  check(typeof review === 'function', 'synchronous reference supplier review required')
  check(options && typeof options === 'object' && !supplierIsProxy(options), 'initial capture options DATA required')
  const initialCaptureNpc = initialCaptureLifecyclePrototype(AuthorityNpcBirths),
    initialCaptureItem = initialCaptureLifecyclePrototype(AuthorityItemBirths),
    initialCaptureContainer = initialCaptureLifecyclePrototype(AuthorityContainerBirths),
    initialCaptureGold = initialCaptureLifecyclePrototype(AuthorityGold)
  const optional = (key: PropertyKey): unknown => {
      const descriptor = supplierDescriptor(options, key)
      check(!descriptor || supplierOwn(descriptor, 'value'), 'initial capture option must be own DATA')
      return descriptor?.value
    },
    initialWorld = supplierData(options, 'initial') as AuthorityReferenceInitialWorld,
    { binding: seed, manager, maps } = initialCaptureSeed(initialWorld),
    candidateInput = optional('itemCandidate'),
    itemCandidate = candidateInput
      ? {
          value: supplierData(candidateInput, 'value') as AuthorityItemFinalCandidate,
          transactions: supplierData(candidateInput, 'transactions') as AuthorityItemTransactions,
        }
      : undefined,
    context = itemCandidate
      ? reviewAuthorityReferenceSupplier(review, () =>
          readAuthorityItemFinalCandidate(itemCandidate.value, itemCandidate.transactions),
        )
      : undefined,
    registration = (optional('registration') ?? (context ? supplierData(context, 'registration') : undefined)) as
      | StagedEntityRegistration
      | undefined,
    registry = currentRegistry(manager) as ReadonlyMap<string, Entity>,
    registryRows = initialCaptureRows(registry)
  check(
    registry === currentRegistry(manager) && (!context || supplierData(context, 'entityRegistry') === registry),
    'initial capture requires the unchanged genuine current registry',
  )
  if (registration) {
    reviewAuthorityReferenceSupplier(review, () =>
      supplierApply(initialCaptureRegistrationLifetime, manager, [registration, registry, 'before']),
    )
    const entities = supplierData(registration, 'entities')
    check(
      supplierArray(entities) && !supplierIsProxy(entities) && supplierData(entities, 'length') === 0,
      'initial capture cannot admit new registration',
    )
  }
  check(
    registryRows.length >= supplierApply(initialCaptureSize, seed.rows, []),
    'initial capture omitted an original allocation',
  )
  const npc = optional('npcBirths'),
    hosts: AuthorityNpcBirths[] = [],
    seen = new supplierSeen<object>()
  if (npc) {
    if (initialCaptureInstance(npc, initialCaptureNpc)) initialCaptureAppend(hosts, npc as AuthorityNpcBirths)
    else {
      check(supplierArray(npc) && !supplierIsProxy(npc), 'unminted lifecycle host')
      const length = supplierData(npc, 'length')
      check(
        typeof length === 'number' &&
          supplierSafeInteger(length) &&
          length >= 0 &&
          length <= 4096 &&
          supplierKeys(npc).length === length + 1,
        'initial capture lifecycle host list must be bounded dense DATA',
      )
      for (let index = 0; index < length; index++)
        initialCaptureAppend(hosts, supplierData(npc, '' + index) as AuthorityNpcBirths)
    }
  }
  for (let index = 0; index < hosts.length; index++) {
    const host = hosts[index]!
    check(
      initialCaptureInstance(host, initialCaptureNpc) && !supplierApply(supplierSeenHas, seen, [host]),
      'unminted lifecycle host',
    )
    supplierApply(supplierSeenAdd, seen, [host])
  }
  const bloodBirths = optional('bloodBirths') as AuthorityBloodBirths | undefined,
    bloodRestore = optional('bloodRestore') as AuthorityBloodBirthRestore | undefined
  if (bloodBirths)
    reviewAuthorityReferenceSupplier(review, () => assertAuthorityBloodReferenceBindings(bloodBirths, manager, maps))
  const itemBirths = optional('itemBirths'),
    containerBirths = optional('containerBirths'),
    gold = optional('gold'),
    projectileBirths = optional('projectileBirths') as AuthorityProjectileBirths | undefined,
    projectileRestore = optional('projectileRestore') as AuthorityProjectileBirthRestore | undefined
  if (projectileBirths)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileReferenceBindings(projectileBirths, manager, maps),
    )
  check(
    !projectileRestore || (projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (projectileRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileRestoreBindings(projectileBirths!, projectileRestore, manager, registry),
    )
  check(!bloodRestore || (bloodBirths && registration), 'blood restore requires its actual owner and registration')
  if (bloodRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityBloodRestoreBindings(bloodBirths!, bloodRestore, manager, registry),
    )
  check(
    (!itemBirths || initialCaptureInstance(itemBirths, initialCaptureItem)) &&
      (!containerBirths || initialCaptureInstance(containerBirths, initialCaptureContainer)) &&
      (!gold || initialCaptureInstance(gold, initialCaptureGold)),
    'unminted lifecycle host',
  )
  const binding: UniverseBinding = {
    initial: initialWorld,
    manager,
    registry,
    registryRows,
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new initialCaptureMap(),
    npcBirths: supplierFreeze(hosts),
    itemBirths: itemBirths as AuthorityItemBirths | undefined,
    containerBirths: containerBirths as AuthorityContainerBirths | undefined,
    gold: gold as AuthorityGold | undefined,
    bloodBirths,
    bloodRestore,
    projectileBirths,
    projectileRestore,
    registration,
    itemCandidate,
    draft: context ? (supplierData(context, 'draft') as ScriptTransactionDraft) : undefined,
    ownershipUniverse: optional('ownershipUniverse') as GoldOwnershipUniverse | undefined,
    goldOwnershipUniverse: optional('goldOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    npcOwnershipUniverse: optional('npcOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    published: false,
  }
  initialCaptureMaps(seed, manager, maps)
  for (let index = 0; index < registryRows.length; index++) {
    const pair = registryRows[index]!,
      id = pair[0],
      entity = pair[1],
      first = supplierApply(initialCaptureGet, seed.rows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined
    check(
      supplierData(entity, 'id') === id && registryMapGet(registry, id) === entity,
      'initial capture allocation is outside the genuine current registry',
    )
    if (!first) {
      withCommittedAllocation(entity, manager, registry, maps, review, (allocation, observed) => {
        const classified = classifyFencedModern(binding, entity, observed),
          key = supplierDigest([classified.lineage.kind, classified.lineage.key])
        check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
        reviewAllocation(allocation, manager, registry, maps, observed)
        supplierApply(initialCaptureSet, binding.rows, [key, { allocation, key, ...classified }])
      })
      continue
    }
    const sourceField = supplierDescriptor(first.lineage, 'sourceRowKey')
    check(!sourceField || supplierOwn(sourceField, 'value'), 'initial lineage source must be DATA')
    const source = sourceField?.value as string | undefined
    check(source === undefined || typeof source === 'string', 'initial lineage source must be DATA')
    if (source)
      reviewAuthorityReferenceSupplier(review, () =>
        reviewOriginalRuntimeInitialRow(seed.sourceRows!, source, entity as unknown as AuthorityEntity),
      )
    const key = supplierDigest([
      supplierPrimitive(first.lineage, 'kind', 'string'),
      supplierPrimitive(first.lineage, 'key', 'string'),
    ])
    check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
    reviewAllocation(first.allocation, manager, registry, maps, review)
    supplierApply(initialCaptureSet, binding.rows, [
      key,
      { allocation: first.allocation, key, active: true, lineage: first.lineage },
    ])
  }
  // Genuine initial allocations remain mandatory, even when already committed
  // startup/lifecycle rows legitimately extend that earlier bootstrap census.
  const originals = initialCaptureRows(seed.rows)
  for (let index = 0; index < originals.length; index++) {
    const entity = originals[index]![0]
    check(
      registryMapGet(registry, supplierData(entity, 'id') as string) === entity,
      'initial allocation omitted or replaced',
    )
  }
  initialCaptureMaps(seed, manager, maps)
  assertRegistryImage(registry, registryRows, binding.registryStamp, 'candidate registry membership changed')
  const cap = universeCapability(initialCaptureIdentity(initialWorld, binding.rows), true)
  supplierApply(initialCaptureWeakSet, universes, [cap, binding])
  return cap
}
/** Explicit allocating Source-generation role. This does not relax the legacy
 * factory or unchanged-CAP role and never manufactures registered leases. */
export function captureAuthorityRegisteredReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  return captureRegisteredReferenceUniverseBody(options, review)
}
/** Explicit native graph validation opt-in. The actual completed Source
 * registration caller retains its full World pre/post supplier scope. */
export function captureAuthorityRegisteredReferenceUniverseNative(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  check(
    typeof review === 'function' && !supplierIsProxy(review) && !nativeInitialMemberAsync(review),
    'native registered factory requires a synchronous original reviewer',
  )
  return captureRegisteredReferenceUniverseBody(options, review, true)
}
export function captureRegisteredReferenceUniverseBody(
  options: AuthorityReferenceUniverseOptions,
  review: AuthorityReferenceUniverseSupplierReview,
  nativeGraph = false,
): AuthorityReferenceUniverse {
  check(typeof review === 'function', 'synchronous reference supplier review required')
  check(options && typeof options === 'object' && !supplierIsProxy(options), 'initial capture options DATA required')
  const initialCaptureNpc = initialCaptureLifecyclePrototype(AuthorityNpcBirths),
    initialCaptureItem = initialCaptureLifecyclePrototype(AuthorityItemBirths),
    initialCaptureContainer = initialCaptureLifecyclePrototype(AuthorityContainerBirths),
    initialCaptureGold = initialCaptureLifecyclePrototype(AuthorityGold)
  const optional = (key: PropertyKey): unknown => {
      const descriptor = supplierDescriptor(options, key)
      check(!descriptor || supplierOwn(descriptor, 'value'), 'initial capture option must be own DATA')
      return descriptor?.value
    },
    initialWorld = supplierData(options, 'initial') as AuthorityReferenceInitialWorld,
    { binding: seed, manager, maps } = initialCaptureSeed(initialWorld),
    candidateInput = optional('itemCandidate'),
    itemCandidate = candidateInput
      ? {
          value: supplierData(candidateInput, 'value') as AuthorityItemFinalCandidate,
          transactions: supplierData(candidateInput, 'transactions') as AuthorityItemTransactions,
        }
      : undefined,
    context = itemCandidate
      ? reviewAuthorityReferenceSupplier(review, () =>
          readAuthorityItemFinalCandidate(itemCandidate.value, itemCandidate.transactions),
        )
      : undefined,
    registration = (optional('registration') ?? (context ? supplierData(context, 'registration') : undefined)) as
      | StagedEntityRegistration
      | undefined,
    registry = registration ? (supplierData(registration, 'entityRegistry') as ReadonlyMap<string, Entity>) : undefined
  check(registration && registry, 'allocating capture requires a genuine registration')
  const nativeState = readManagerNativeRegistration(manager, registration, registry),
    registryRows = initialCaptureRows(registry),
    beforeRows = initialCaptureRows(nativeState.beforeRegistry),
    beforeStamp = captureOwnedRegistryGeneration(nativeState.beforeRegistry) ?? undefined
  check(
    nativeState.phase === 'prepared' &&
      nativeState.beforeRegistry !== registry &&
      nativeState.beforeRegistry === currentRegistry(manager),
    'allocating capture requires a prepared changed native registration',
  )
  check(!context || supplierData(context, 'entityRegistry') === registry, 'allocating capture common candidate changed')
  check(registryRows.length === beforeRows.length + nativeState.stagedCount, 'allocating registration census changed')
  for (let index = 0; index < beforeRows.length; index++) {
    const row = beforeRows[index]!
    check(
      registryRows[index]?.[0] === row[0] && registryRows[index]?.[1] === row[1],
      'allocating registration changed its current ordered prefix',
    )
  }
  check(
    registryRows.length >= supplierApply(initialCaptureSize, seed.rows, []),
    'initial capture omitted an original allocation',
  )
  const npc = optional('npcBirths'),
    hosts: AuthorityNpcBirths[] = [],
    seen = new supplierSeen<object>()
  if (npc) {
    if (initialCaptureInstance(npc, initialCaptureNpc)) initialCaptureAppend(hosts, npc as AuthorityNpcBirths)
    else {
      check(supplierArray(npc) && !supplierIsProxy(npc), 'unminted lifecycle host')
      const length = supplierData(npc, 'length')
      check(
        typeof length === 'number' &&
          supplierSafeInteger(length) &&
          length >= 0 &&
          length <= 4096 &&
          supplierKeys(npc).length === length + 1,
        'initial capture lifecycle host list must be bounded dense DATA',
      )
      for (let index = 0; index < length; index++)
        initialCaptureAppend(hosts, supplierData(npc, '' + index) as AuthorityNpcBirths)
    }
  }
  for (let index = 0; index < hosts.length; index++) {
    const host = hosts[index]!
    check(
      initialCaptureInstance(host, initialCaptureNpc) && !supplierApply(supplierSeenHas, seen, [host]),
      'unminted lifecycle host',
    )
    supplierApply(supplierSeenAdd, seen, [host])
  }
  const bloodBirths = optional('bloodBirths') as AuthorityBloodBirths | undefined,
    bloodRestore = optional('bloodRestore') as AuthorityBloodBirthRestore | undefined
  if (bloodBirths)
    reviewAuthorityReferenceSupplier(review, () => assertAuthorityBloodReferenceBindings(bloodBirths, manager, maps))
  const itemBirths = optional('itemBirths'),
    containerBirths = optional('containerBirths'),
    gold = optional('gold'),
    projectileBirths = optional('projectileBirths') as AuthorityProjectileBirths | undefined,
    projectileRestore = optional('projectileRestore') as AuthorityProjectileBirthRestore | undefined
  if (projectileBirths)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileReferenceBindings(projectileBirths, manager, maps),
    )
  check(
    !projectileRestore || (projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (projectileRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityProjectileRestoreBindings(projectileBirths!, projectileRestore, manager, registry),
    )
  check(!bloodRestore || (bloodBirths && registration), 'blood restore requires its actual owner and registration')
  if (bloodRestore)
    reviewAuthorityReferenceSupplier(review, () =>
      assertAuthorityBloodRestoreBindings(bloodBirths!, bloodRestore, manager, registry),
    )
  check(
    (!itemBirths || initialCaptureInstance(itemBirths, initialCaptureItem)) &&
      (!containerBirths || initialCaptureInstance(containerBirths, initialCaptureContainer)) &&
      (!gold || initialCaptureInstance(gold, initialCaptureGold)),
    'unminted lifecycle host',
  )
  const binding: UniverseBinding = {
    initial: initialWorld,
    manager,
    registry,
    registryRows,
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new initialCaptureMap(),
    npcBirths: supplierFreeze(hosts),
    itemBirths: itemBirths as AuthorityItemBirths | undefined,
    containerBirths: containerBirths as AuthorityContainerBirths | undefined,
    gold: gold as AuthorityGold | undefined,
    bloodBirths,
    bloodRestore,
    projectileBirths,
    projectileRestore,
    registration,
    nativeRegistration: registration,
    itemCandidate,
    draft: context ? (supplierData(context, 'draft') as ScriptTransactionDraft) : undefined,
    ownershipUniverse: optional('ownershipUniverse') as GoldOwnershipUniverse | undefined,
    goldOwnershipUniverse: optional('goldOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    npcOwnershipUniverse: optional('npcOwnershipUniverse') as GoldOwnershipUniverse | undefined,
    published: false,
  }
  initialCaptureMaps(seed, manager, maps)
  for (let index = 0; index < registryRows.length; index++) {
    const pair = registryRows[index]!,
      id = pair[0],
      entity = pair[1],
      first = supplierApply(initialCaptureGet, seed.rows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined
    assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
    check(
      supplierData(entity, 'id') === id && registryMapGet(registry, id) === entity,
      'allocation is outside exact native registration',
    )
    if (!first) {
      withRegisteredAllocation(entity, manager, registry, registration, maps, review, (allocation, observed) => {
        const classified = classifyFencedModern(binding, entity, observed, nativeGraph),
          key = supplierDigest([classified.lineage.kind, classified.lineage.key])
        check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
        reviewAllocation(allocation, manager, registry, maps, observed)
        supplierApply(initialCaptureSet, binding.rows, [key, { allocation, key, ...classified }])
      })
      continue
    }
    const sourceField = supplierDescriptor(first.lineage, 'sourceRowKey')
    check(!sourceField || supplierOwn(sourceField, 'value'), 'initial lineage source must be DATA')
    const source = sourceField?.value as string | undefined
    check(source === undefined || typeof source === 'string', 'initial lineage source must be DATA')
    if (source)
      reviewAuthorityReferenceSupplier(review, () =>
        reviewOriginalRuntimeInitialRow(seed.sourceRows!, source, entity as unknown as AuthorityEntity),
      )
    const key = supplierDigest([
      supplierPrimitive(first.lineage, 'kind', 'string'),
      supplierPrimitive(first.lineage, 'key', 'string'),
    ])
    check(!supplierApply(initialCaptureGet, binding.rows, [key]), 'duplicate allocation lineage')
    reviewAllocation(first.allocation, manager, registry, maps, review)
    supplierApply(initialCaptureSet, binding.rows, [
      key,
      { allocation: first.allocation, key, active: true, lineage: first.lineage },
    ])
  }
  // Genuine initial allocations remain mandatory, even when already committed
  // startup/lifecycle rows legitimately extend that earlier bootstrap census.
  const originals = initialCaptureRows(seed.rows)
  for (let index = 0; index < originals.length; index++) {
    const entity = originals[index]![0]
    check(
      registryMapGet(registry, supplierData(entity, 'id') as string) === entity,
      'initial allocation omitted or replaced',
    )
  }
  initialCaptureMaps(seed, manager, maps)
  const finished = readManagerNativeRegistration(manager, registration, registry)
  check(
    finished.phase === 'prepared' && finished.beforeRegistry === nativeState.beforeRegistry,
    'allocating registration changed during capture',
  )
  assertRegistryImage(
    nativeState.beforeRegistry,
    beforeRows,
    beforeStamp,
    'allocating registration current census changed',
  )
  assertRegistryImage(registry, registryRows, binding.registryStamp, 'candidate registry membership changed')
  const cap = universeCapability(initialCaptureIdentity(initialWorld, binding.rows), true)
  supplierApply(initialCaptureWeakSet, universes, [cap, binding])
  return cap
}
export function captureAuthorityReferenceUniverse(
  options: AuthorityReferenceUniverseOptions,
  initialReview?: AuthorityReferenceUniverseSupplierReview,
): AuthorityReferenceUniverse {
  if (initialReview) return captureInitialReferenceUniverse(options, initialReview)
  const seed = initial(options.initial),
    manager = seed.manager.deref()!,
    context =
      options.itemCandidate &&
      readAuthorityItemFinalCandidate(options.itemCandidate.value, options.itemCandidate.transactions),
    registration = options.registration ?? context?.registration,
    registry = registration?.entityRegistry ?? manager.entities
  check(!context || context.entityRegistry === registry, 'registration is not the sealed common candidate')
  const hosts: AuthorityNpcBirths[] =
    options.npcBirths instanceof AuthorityNpcBirths
      ? [options.npcBirths]
      : options.npcBirths
        ? [...options.npcBirths]
        : []
  check(
    hosts.every(host => host instanceof AuthorityNpcBirths) &&
      new Set(hosts).size === hosts.length &&
      (!options.itemBirths || options.itemBirths instanceof AuthorityItemBirths) &&
      (!options.containerBirths || options.containerBirths instanceof AuthorityContainerBirths) &&
      (!options.gold || options.gold instanceof AuthorityGold),
    'unminted lifecycle host',
  )
  if (options.bloodBirths) assertAuthorityBloodReferenceBindings(options.bloodBirths, manager, seed.maps.deref()!)
  if (options.projectileBirths)
    assertAuthorityProjectileReferenceBindings(options.projectileBirths, manager, seed.maps.deref()!)
  check(
    !options.projectileRestore || (options.projectileBirths && registration),
    'projectile restore requires its actual owner and registration',
  )
  if (options.projectileRestore)
    assertAuthorityProjectileRestoreBindings(options.projectileBirths!, options.projectileRestore, manager, registry)
  check(
    !options.bloodRestore || (options.bloodBirths && registration),
    'blood restore requires its actual owner and registration',
  )
  if (options.bloodRestore)
    assertAuthorityBloodRestoreBindings(options.bloodBirths!, options.bloodRestore, manager, registry)
  const binding: UniverseBinding = {
    initial: options.initial,
    manager,
    registry,
    registryRows: Object.freeze([...registry].map(row => Object.freeze(row))),
    registryStamp: captureOwnedRegistryGeneration(registry) ?? undefined,
    rows: new Map(),
    npcBirths: Object.freeze(hosts),
    itemBirths: options.itemBirths,
    containerBirths: options.containerBirths,
    gold: options.gold,
    bloodBirths: options.bloodBirths,
    bloodRestore: options.bloodRestore,
    projectileBirths: options.projectileBirths,
    projectileRestore: options.projectileRestore,
    registration,
    itemCandidate: options.itemCandidate,
    draft: context?.draft,
    ownershipUniverse: options.ownershipUniverse,
    goldOwnershipUniverse: options.goldOwnershipUniverse,
    npcOwnershipUniverse: options.npcOwnershipUniverse,
    published: false,
  }
  const maps = reviewRegistry(binding),
    staged = new Set(registration?.entities ?? [])
  check(registry.size <= 200000, 'reference allocation limit')
  for (const [id, entity] of registry) {
    check(
      id === entity.id && (manager.entities.get(id) === entity || staged.has(entity)),
      'allocation is outside exact registration',
    )
    const allocation =
        seed.rows.get(entity)?.allocation ?? captureAllocation(entity, manager, manager.entities.get(id) === entity),
      classified = classify(binding, entity),
      key = digest([classified.lineage.kind, classified.lineage.key])
    check(!binding.rows.has(key), 'duplicate allocation lineage')
    reviewAllocation(allocation, manager, registry, maps)
    const sealedEntity =
      binding.registryStamp && registryMapGet(registry, allocation.id) === entity ? entity : undefined
    binding.rows.set(key, { allocation, key, lineage: classified.lineage, active: classified.active, sealedEntity })
  }
  // Every pinned initial allocation must remain represented. A new object with
  // its old string ID cannot silently replace an original or modern seed.
  for (const [entity] of seed.rows) check(registry.get(entity.id) === entity, 'initial allocation omitted or replaced')
  const identity = digest([
    'authority-reference-universe-v1',
    options.initial.identity,
    [...binding.rows.values()]
      .map(row => [row.key, row.active, row.lineage])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ])
  const cap = universeCapability(identity)
  universes.set(cap, binding)
  return cap
}
/** One complete registry review per read; member checks then review only that
 * allocation and its genuine source/birth lineage, never the whole world. */
export function readAuthorityReferenceUniverse(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review?: AuthorityReferenceUniverseSupplierReview,
): readonly AuthorityReferenceUniverseMember[] {
  const binding = scope(value)
  check(binding.manager === manager && binding.registry === registry, 'foreign reference universe')
  const native =
    nativeUniverseRead &&
    !nativeUniverseRead.entered &&
    nativeUniverseRead.universe === value &&
    nativeUniverseRead.manager === manager &&
    nativeUniverseRead.registry === registry &&
    nativeUniverseRead.review === review
      ? nativeUniverseRead
      : null
  if (native) native.entered = true
  const maps = reviewRegistry(binding, review),
    result: AuthorityReferenceUniverseMember[] = []
  if (native && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
  for (const [key] of binding.rows) {
    if (native && !native.disabled && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
    const invocation = native && !native.disabled ? nativeReadInitialRow(native, key, maps) : null
    let row: MemberRow
    if (invocation) {
      check(!nativeInitialMemberInvocation, 'native Universe row invocation is nonreentrant')
      if (invocation.mode === 'initial-data') {
        let originalRow: MemberRow | undefined
        reviewAuthorityReferenceSupplier(invocation.review, () => {
          check(!nativeInitialMemberInvocation, 'native initial-data row invocation is nonreentrant')
          // The observer/World preclose lies before this fresh complete admission.
          // The earlier classification never authorizes a later inspected call.
          check(
            native && nativeReadLoopPlumbing(binding, result),
            'native initial-data owner dispatch changed before invocation',
          )
          const current = nativeReadInitialRow(native, key, maps)
          check(
            current &&
              current.mode === 'initial-data' &&
              current.universe === invocation.universe &&
              current.binding === invocation.binding &&
              current.row === invocation.row &&
              current.allocation === invocation.allocation &&
              current.entity === invocation.entity &&
              current.manager === invocation.manager &&
              current.registry === invocation.registry &&
              current.maps === invocation.maps &&
              current.review === invocation.review,
            'native initial-data row metadata changed before invocation',
          )
          setNativeInitialMemberInvocation(current)
          try {
            originalRow = reviewMember(value, key, maps, review, !!native)
          } finally {
            setNativeInitialMemberInvocation(null)
          }
        })
        check(originalRow, 'native initial-data review did not complete its original row')
        row = originalRow
      } else {
        setNativeInitialMemberInvocation(invocation)
        try {
          row = reviewMember(value, key, maps, review, !!native)
        } finally {
          setNativeInitialMemberInvocation(null)
        }
      }
    } else row = reviewMember(value, key, maps, review, !!native)
    // Unknown output plumbing ends the native arm BEFORE it is dispatched.
    // No later row in this read may borrow an approval across that callback.
    if (native && !native.disabled && !nativeReadOutputPlumbing(row, result)) native.disabled = true
    const entity = row.allocation.entity.deref()!
    result.push(
      member(
        value,
        row,
        entity,
        !review && !binding.registration && row.sealedEntity === entity && !!row.allocation.structure,
      ),
    )
    if (native && !native.disabled && !nativeReadLoopPlumbing(binding, result)) native.disabled = true
  }
  return Object.freeze(result)
}

/** Terminal lifetime and ordered-registry fence for a fresh population review.
 * This does not review members, grant an allocation, or retain an approval.
 * Intrinsics deliberately avoid another caller-owned Map iterator/get hook. */
export function assertAuthorityReferenceUniversePopulationTail(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  const binding = scope(value),
    seed = initial(binding.initial)
  check(
    binding.manager === manager && binding.registry === registry && manager.entities === registry,
    'foreign or superseded population universe',
  )
  const maps = seed.maps.deref()
  check(
    seed.manager.deref() === manager && maps && populationMapSize.call(maps) === seed.mapRows.length,
    'initial world binding expired',
  )
  for (const [id, reference] of seed.mapRows) {
    const map = reference.deref()
    check(
      map && populationMapGet.call(maps, id) === map && map.id === id && map.entityManager === (manager as unknown),
      'canonical map binding changed',
    )
  }
  if (seed.sourceRows) readOriginalRuntimeInitialRows(seed.sourceRows, manager)
  if (binding.registryStamp) {
    assertRegistryImage(registry, binding.registryRows, binding.registryStamp, 'population registry membership changed')
    check(
      scope(value) === binding && initial(binding.initial) === seed && manager.entities === registry,
      'population registry or lifetime changed during review',
    )
    return
  }
  const iterator = populationMapEntries.call(registry),
    rows = binding.registryRows
  for (let index = 0; index < rows.length; index++) {
    const next = populationMapNext.call(iterator)
    check(
      !next.done && next.value[0] === rows[index]![0] && next.value[1] === rows[index]![1],
      'population registry membership changed',
    )
  }
  check(
    populationMapNext.call(iterator).done &&
      scope(value) === binding &&
      initial(binding.initial) === seed &&
      manager.entities === registry,
    'population registry or lifetime changed during review',
  )
}
/** Draft and registration owners still require the full population reader. */
export function hasCommittedAuthorityReferenceRoster(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  sourceRows: OriginalRuntimeInitialRows | undefined,
): boolean {
  const binding = supplierApply(initialCaptureWeakGet, universes, [value]) as UniverseBinding | undefined
  const seed =
    binding && (supplierApply(initialCaptureWeakGet, initials, [binding.initial]) as InitialBinding | undefined)
  return (
    !!binding &&
    !!seed &&
    supplierApply(initialCaptureDeref, seed.maps, []) === maps &&
    seed.sourceRows === sourceRows &&
    binding.manager === manager &&
    binding.registry === registry &&
    !!binding.registryStamp &&
    !binding.registration &&
    !binding.nativeRegistration &&
    !binding.draft &&
    !binding.itemCandidate &&
    !binding.ownershipUniverse &&
    !binding.goldOwnershipUniverse &&
    !binding.npcOwnershipUniverse &&
    !binding.projectileRestore &&
    !binding.bloodRestore &&
    supplierApply(initialCaptureSize, binding.rows, []) === registry.size
  )
}

export interface RetainedAuthorityReferenceMember {
  readonly entity: WeakRef<Entity>
  readonly key: string
  readonly active: boolean
  readonly kind: Lineage['kind']
  readonly lineageKey: string
  readonly sourceRowKey: string | undefined
}

/** Reuse an admitted roster's ordering and scalar joins for this phase. The
 * original live allocation and lineage check still runs for every row. */
export function reviewRetainedAuthorityReferenceRoster(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
  sourceRows: OriginalRuntimeInitialRows | undefined,
  expected: readonly RetainedAuthorityReferenceMember[],
): boolean {
  if (
    nativeUniverseRead ||
    nativeInitialMemberInvocation ||
    !nativeReadFreezePlumbing() ||
    !nativeReadIteratorPlumbing() ||
    memberMetadataLookup(supplierArrayPrototype, 'push') !== nativeReadPush ||
    !hasCommittedAuthorityReferenceRoster(value, manager, registry, maps, sourceRows)
  )
    return false
  const binding = scope(value),
    currentMaps = reviewRegistry(binding)
  check(expected.length === registry.size, 'retained roster coverage changed')
  const rosterPass: RetainedRosterPass = { reusedMemberships: 0, namesChecked: false, verifiedMaps: new Set() }
  let index = 0
  for (const [key] of binding.rows) {
    const row = reviewMember(value, key, currentMaps, undefined, false, registry, rosterPass),
      saved = expected[index++],
      entity = row.allocation.entity.deref(),
      lineage = row.lineage
    check(
      saved &&
        entity &&
        entity === saved.entity.deref() &&
        key === saved.key &&
        row.key === saved.key &&
        row.active === saved.active &&
        lineage.kind === saved.kind &&
        lineage.key === saved.lineageKey &&
        lineage.sourceRowKey === saved.sourceRowKey,
      'retained roster member changed',
    )
  }
  if (rosterPass.namesChecked) assertAllCanonicalComponentNamesCurrent()
  check(index === expected.length, 'retained roster coverage changed')
  authorityProfile.counter('references', 'Reused fixed Universe memberships', rosterPass.reusedMemberships, 'count')
  return true
}
export const populationMapEntries = Map.prototype.entries,
  populationMapGet = Map.prototype.get,
  populationMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  populationMapNext = Object.getPrototypeOf(new Map().entries()).next as (
    this: MapIterator<[string, Entity]>,
  ) => IteratorResult<[string, Entity]>

/** Raw lifetime of this Universe and its retained initial seed only. Source,
 * birth and allocation admission owners retain their independent raw seams. */
export interface AuthorityReferenceUniversePlanningStamp {
  readonly profile: 'authority-reference-universe-planning-stamp-v1'
  readonly version: 1
}
export interface UniversePlanningStamp {
  readonly universe: WeakRef<AuthorityReferenceUniverse>
  readonly binding: WeakRef<UniverseBinding>
  readonly seed: WeakRef<InitialBinding>
  readonly manager: WeakRef<Manager>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  readonly initialRows?: OriginalRuntimeInitialRowsPlanningLifetime
  readonly raw: AuthorityRawPlanningData
  registryReobserved: boolean
}
export const universePlanningStamps = new WeakMap<object, UniversePlanningStamp>(),
  universePlanningGet = WeakMap.prototype.get,
  universePlanningSet = WeakMap.prototype.set,
  universePlanningDelete = WeakMap.prototype.delete,
  universePlanningDeref = WeakRef.prototype.deref
export const universePlanningApply = Reflect.apply
export function captureAuthorityReferenceUniversePlanningStamp(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): AuthorityReferenceUniversePlanningStamp {
  const binding =
      value && typeof value === 'object'
        ? (universePlanningGet.call(universes, value) as UniverseBinding | undefined)
        : undefined,
    seed = binding ? (universePlanningGet.call(initials, binding.initial) as InitialBinding | undefined) : undefined
  check(
    binding &&
      seed &&
      binding.manager === manager &&
      binding.registry === registry &&
      universePlanningDeref.call(seed.manager) === manager,
    'planning Universe binding is foreign or revoked',
  )
  check(
    !binding.registration &&
      !binding.itemCandidate &&
      !binding.draft &&
      !binding.ownershipUniverse &&
      !binding.goldOwnershipUniverse &&
      !binding.npcOwnershipUniverse,
    'planning Universe requires committed lineage owners',
  )
  const initialRows = seed.sourceRows
      ? captureOriginalRuntimeInitialRowsPlanningLifetime(seed.sourceRows, manager)
      : undefined,
    raw = createAuthorityRawPlanningData()
  try {
    check(readAuthorityRawPlanningOwn(raw, manager, 'entities') === registry, 'planning Universe registry changed')
    recordAuthorityRawPlanningMap(raw, registry)
    readAuthorityRawPlanningRecord(raw, binding)
    readAuthorityRawPlanningRecord(raw, seed)
    const rows = readAuthorityRawPlanningMap(raw, binding.rows),
      initialRowEntries = readAuthorityRawPlanningMap(raw, seed.rows)
    readAuthorityRawPlanningArray(raw, binding.registryRows)
    readAuthorityRawPlanningArray(raw, binding.npcBirths)
    readAuthorityRawPlanningArray(raw, seed.mapRows)
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]![1] as MemberRow
      readAuthorityRawPlanningRecord(raw, row)
      readAuthorityRawPlanningRecord(raw, row.lineage)
      readAuthorityRawPlanningRecord(raw, row.allocation)
      readAuthorityRawPlanningArray(raw, row.allocation.tokens)
      readAuthorityRawPlanningArray(raw, row.allocation.objects)
      readAuthorityRawPlanningArray(raw, row.allocation.aliases)
    }
    for (let i = 0; i < initialRowEntries.length; i++) {
      const row = initialRowEntries[i]![1] as { allocation: Allocation; lineage: Lineage }
      readAuthorityRawPlanningRecord(raw, row)
      readAuthorityRawPlanningRecord(raw, row.lineage)
      readAuthorityRawPlanningRecord(raw, row.allocation)
    }
    const cap: AuthorityReferenceUniversePlanningStamp = Object.freeze({
      profile: 'authority-reference-universe-planning-stamp-v1',
      version: 1,
    })
    universePlanningSet.call(universePlanningStamps, cap, {
      universe: new WeakRef(value),
      binding: new WeakRef(binding),
      seed: new WeakRef(seed),
      manager: new WeakRef(manager),
      registry: new WeakRef(registry),
      initialRows,
      raw,
      registryReobserved: false,
    })
    return cap
  } catch (error) {
    if (initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(initialRows)
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}
export function assertAuthorityReferenceUniversePlanningStamp(
  stamp: AuthorityReferenceUniversePlanningStamp,
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): void {
  const saved =
      stamp && typeof stamp === 'object'
        ? (universePlanningApply(universePlanningGet, universePlanningStamps, [stamp]) as
            | UniversePlanningStamp
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (universePlanningApply(universePlanningGet, universes, [value]) as UniverseBinding | undefined)
        : undefined,
    seed = binding
      ? (universePlanningApply(universePlanningGet, initials, [binding.initial]) as InitialBinding | undefined)
      : undefined
  check(
    saved &&
      binding &&
      seed &&
      universePlanningApply(universePlanningDeref, saved.universe, []) === value &&
      universePlanningApply(universePlanningDeref, saved.binding, []) === binding &&
      universePlanningApply(universePlanningDeref, saved.seed, []) === seed &&
      universePlanningApply(universePlanningDeref, saved.manager, []) === manager &&
      universePlanningApply(universePlanningDeref, saved.registry, []) === registry,
    'planning Universe or initial seed revoked or superseded',
  )
  assertAuthorityRawPlanningData(saved.raw)
  if (seed.sourceRows) {
    check(saved.initialRows, 'planning Universe initial Source lifetime is missing')
    assertOriginalRuntimeInitialRowsPlanningLifetime(saved.initialRows, seed.sourceRows, manager)
  } else check(!saved.initialRows, 'planning Universe Source lifetime changed')
}
/** Same-reservation T2 observation only. The stamp owns all observed Map
 * versions; no approval, new registry or caller-supplied recipe is accepted. */
export function reobserveAuthorityReferenceUniversePlanningRegistry(
  stamp: AuthorityReferenceUniversePlanningStamp,
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): number {
  const saved =
      stamp && typeof stamp === 'object'
        ? (universePlanningApply(universePlanningGet, universePlanningStamps, [stamp]) as
            | UniversePlanningStamp
            | undefined)
        : undefined,
    binding =
      value && typeof value === 'object'
        ? (universePlanningApply(universePlanningGet, universes, [value]) as UniverseBinding | undefined)
        : undefined,
    seed = binding
      ? (universePlanningApply(universePlanningGet, initials, [binding.initial]) as InitialBinding | undefined)
      : undefined
  check(
    saved &&
      binding &&
      seed &&
      universePlanningApply(universePlanningDeref, saved.universe, []) === value &&
      universePlanningApply(universePlanningDeref, saved.binding, []) === binding &&
      universePlanningApply(universePlanningDeref, saved.seed, []) === seed &&
      universePlanningApply(universePlanningDeref, saved.manager, []) === manager &&
      universePlanningApply(universePlanningDeref, saved.registry, []) === registry &&
      !saved.registryReobserved,
    'planning registry reobservation requires its exact unused Universe stamp',
  )
  const count = recordAuthorityRawPlanningMap(saved.raw, registry)
  saved.registryReobserved = true
  return count
}
export function disposeAuthorityReferenceUniversePlanningStamp(stamp: AuthorityReferenceUniversePlanningStamp): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (universePlanningGet.call(universePlanningStamps, stamp) as UniversePlanningStamp | undefined)
      : undefined
  if (!saved) return
  if (saved.initialRows) disposeOriginalRuntimeInitialRowsPlanningLifetime(saved.initialRows)
  disposeAuthorityRawPlanningData(saved.raw)
  universePlanningDelete.call(universePlanningStamps, stamp)
}

// Inspection of an initial fixed Source member's original internal providers.
// The supplied review callback is deliberately NOT proved callback-free here;
// callers keep it and every existing boundary until a genuine owner protocol
// separately authorizes an exact operation. No original validator is skipped.
export const memberMetadataAsync = types.isAsyncFunction,
  memberMetadataMapBrand = types.isMap,
  memberMetadataMapGet = Map.prototype.get,
  memberMetadataDeref = WeakRef.prototype.deref,
  memberMetadataWeakGet = WeakMap.prototype.get,
  memberMetadataArray = Array.isArray,
  memberMetadataInteger = Number.isInteger
export function memberMetadataData(input: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!input || (typeof input !== 'object' && typeof input !== 'function') || supplierIsProxy(input)) throw null
  const d = supplierDescriptor(input, key)
  if (d && !supplierOwn(d, 'value')) throw null
  return d
}
export function memberMetadataLookup(input: unknown, key: PropertyKey): unknown {
  let current = input
  for (let depth = 0; current !== null && depth < 64; depth++) {
    const d = memberMetadataData(current, key)
    if (d) return d.value
    current = supplierPrototype(current as object)
  }
  if (current !== null) throw null
  return undefined
}
export function memberMetadataMap(input: unknown, usesGet: boolean): boolean {
  if (!input || typeof input !== 'object' || supplierIsProxy(input) || !memberMetadataMapBrand(input)) return false
  return !usesGet || memberMetadataLookup(input, 'get') === memberMetadataMapGet
}
export function memberMetadataRegistry(input: unknown, usesGet: boolean): boolean {
  return !!readOwnedRegistryGenerationMetadata(input) || memberMetadataMap(input, usesGet)
}
export function memberMetadataRef(input: unknown, dynamic: boolean): unknown {
  if (
    !input ||
    typeof input !== 'object' ||
    supplierIsProxy(input) ||
    (dynamic && memberMetadataLookup(input, 'deref') !== memberMetadataDeref)
  )
    throw null
  return supplierApply(memberMetadataDeref, input, [])
}
export function memberMetadataOwnFrozen(input: unknown, key: PropertyKey, value: unknown): boolean {
  const d = memberMetadataData(input, key)
  return !!d && d.value === value && d.writable === false && d.configurable === false
}
export function memberMetadataMaps(seed: InitialBinding, manager: Manager, maps: ReadonlyMap<string, AuthorityMap>): boolean {
  if (!memberMetadataMap(maps, false)) return false
  const rows = memberMetadataData(seed, 'mapRows')?.value,
    length = memberMetadataData(rows, 'length')?.value
  if (
    !memberMetadataArray(rows) ||
    supplierIsProxy(rows) ||
    typeof length !== 'number' ||
    !memberMetadataInteger(length) ||
    length < 0 ||
    length > 64 ||
    supplierApply(initialCaptureSize, maps, []) !== length
  )
    return false
  for (let index = 0; index < length; index++) {
    const pair = memberMetadataData(rows, '' + index)?.value,
      id = memberMetadataData(pair, '0')?.value,
      ref = memberMetadataData(pair, '1')?.value,
      map = memberMetadataRef(ref, false) as AuthorityMap | undefined
    if (
      !memberMetadataArray(pair) ||
      supplierIsProxy(pair) ||
      memberMetadataData(pair, 'length')?.value !== 2 ||
      typeof id !== 'string' ||
      !map ||
      typeof map !== 'object' ||
      supplierIsProxy(map) ||
      supplierApply(initialCaptureGet, maps, [id]) !== map ||
      memberMetadataData(map, 'id')?.value !== id
    )
      return false
    const direct = memberMetadataData(map, 'entityManager')
    if (direct) {
      if (direct.value !== manager) return false
    } else {
      // This is exactly the existing reviewCaptureMaps known-getter domain.
      if (supplierPrototype(map) !== GameMap.prototype) return false
      const getter = supplierDescriptor(GameMap.prototype, 'entityManager')
      if (!getter || supplierOwn(getter, 'value') || getter.get !== initialCaptureMapGetter || getter.set !== undefined)
        return false
      const world = memberMetadataData(map, 'world')?.value
      if (memberMetadataData(world, 'entityManager')?.value !== manager) return false
    }
  }
  return true
}
/** No function name/text establishes this association: only this module's
 * actual member mint records its original closure, Universe, key and row.
 * Supplied-review branch ONLY: originalReview must be passed unchanged to the
 * original assertCurrent method. This does not prove the legacy no-review
 * reviewMaps/iterator path or approve the review callback itself.
 * Initial Source/fixed rows only; dynamic births/registration rows fall back.
 * A true result grants no activation, Source, phase or callback approval. */
export function isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
  member: AuthorityReferenceUniverseMember,
  universe: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  originalReview: AuthorityReferenceUniverseSupplierReview,
): boolean {
  try {
    if (typeof originalReview !== 'function' || supplierIsProxy(originalReview) || memberMetadataAsync(originalReview))
      return false
    if (
      !member ||
      typeof member !== 'object' ||
      supplierIsProxy(member) ||
      memberMetadataLookup(universes, 'get') !== memberMetadataWeakGet ||
      memberMetadataLookup(initials, 'get') !== memberMetadataWeakGet
    )
      return false
    const mint = supplierApply(memberMetadataWeakGet, memberMints, [member]) as MemberMint | undefined
    if (!mint || memberMetadataRef(mint.universe, false) !== universe) return false
    const binding = supplierApply(memberMetadataWeakGet, universes, [universe]) as UniverseBinding | undefined,
      row = memberMetadataRef(mint.row, false) as MemberRow | undefined,
      entity = memberMetadataRef(mint.entity, false) as Entity | undefined
    if (
      !binding ||
      !row ||
      !entity ||
      memberMetadataData(binding, 'manager')?.value !== manager ||
      memberMetadataData(binding, 'registry')?.value !== registry
    )
      return false
    if (
      !memberMetadataOwnFrozen(member, 'key', mint.key) ||
      !memberMetadataOwnFrozen(member, 'entity', entity) ||
      !memberMetadataOwnFrozen(member, 'active', mint.active) ||
      !memberMetadataOwnFrozen(member, 'lineage', mint.lineage) ||
      !memberMetadataOwnFrozen(member, 'assertCurrent', mint.assertCurrent)
    )
      return false
    const rows = memberMetadataData(binding, 'rows')?.value
    if (
      !memberMetadataMap(rows, true) ||
      supplierApply(memberMetadataMapGet, rows, [mint.key]) !== row ||
      memberMetadataData(row, 'key')?.value !== mint.key ||
      memberMetadataData(row, 'active')?.value !== true ||
      memberMetadataData(row, 'lineage')?.value !== mint.lineage
    )
      return false
    const allocation = memberMetadataData(row, 'allocation')?.value,
      structure = memberMetadataData(allocation, 'structure')?.value as AuthorityFixedAllocationStructure | undefined
    if (
      !structure ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, false) !== entity
    )
      return false
    const published = memberMetadataData(binding, 'published')?.value,
      registration = memberMetadataLookup(binding, 'registration')
    if (typeof published !== 'boolean' || ((published || !registration) && currentRegistry(manager) !== registry))
      return false
    const initialWorld = memberMetadataData(binding, 'initial')?.value,
      seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding | undefined
    if (!seed || memberMetadataRef(memberMetadataData(seed, 'manager')?.value, true) !== manager) return false
    const maps = memberMetadataRef(memberMetadataData(seed, 'maps')?.value, true) as
        | ReadonlyMap<string, AuthorityMap>
        | undefined,
      seedRows = memberMetadataData(seed, 'rows')?.value
    if (!maps || !memberMetadataMaps(seed, manager, maps) || !memberMetadataMap(seedRows, true)) return false
    const first = supplierApply(memberMetadataMapGet, seedRows, [entity]) as
        | { allocation: Allocation; lineage: Lineage }
        | undefined,
      lineage = first && memberMetadataData(first, 'lineage')?.value,
      key = memberMetadataData(lineage, 'sourceRowKey')?.value
    if (
      !first ||
      memberMetadataData(first, 'allocation')?.value !== allocation ||
      lineage !== mint.lineage ||
      memberMetadataData(lineage, 'kind')?.value !== 'initial-source' ||
      typeof key !== 'string' ||
      memberMetadataData(lineage, 'key')?.value !== key
    )
      return false
    const sourceRows = memberMetadataData(seed, 'sourceRows')?.value
    return (
      isFixedAllocationStructureCallbackFree(structure, manager, entity, registry, maps) &&
      isOriginalRuntimeInitialRowMetadataCallbackFree(sourceRows, key, entity as unknown as AuthorityEntity, manager)
    )
  } catch {
    return false
  }
}

/** A fixed, synchronous validator invocation only. This is not a supplied-body
 * runner and does not attest that the review callback itself is pure. A caller
 * still owns its actual World/Reference phase and independent outer fences.
 * Every original internal validator executes; only the two freshly proved
 * known provider wrappers consume this exact private invocation association. */
export function reviewAuthorityReferenceUniverseInitialMemberNative(
  member: AuthorityReferenceUniverseMember,
  expectedUniverse: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  originalReview: AuthorityReferenceUniverseSupplierReview,
): void {
  check(!nativeInitialMemberInvocation, 'native initial member invocation is nonreentrant')
  check(
    typeof originalReview === 'function' &&
      !supplierIsProxy(originalReview) &&
      !nativeInitialMemberAsync(originalReview),
    'native initial member requires the original synchronous review',
  )
  check(
    isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
      member,
      expectedUniverse,
      manager,
      registry,
      originalReview,
    ),
    'native initial member provider metadata changed',
  )
  const mint = supplierApply(memberMetadataWeakGet, memberMints, [member]) as MemberMint,
    binding = supplierApply(memberMetadataWeakGet, universes, [expectedUniverse]) as UniverseBinding,
    row = memberMetadataRef(mint.row, false) as MemberRow,
    entity = memberMetadataRef(mint.entity, false) as Entity,
    allocation = memberMetadataData(row, 'allocation')!.value as Allocation,
    structure = memberMetadataData(allocation, 'structure')!.value as AuthorityFixedAllocationStructure,
    initialWorld = memberMetadataData(binding, 'initial')!.value,
    seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding,
    maps = memberMetadataRef(memberMetadataData(seed, 'maps')!.value, false) as ReadonlyMap<string, AuthorityMap>,
    sourceRows = memberMetadataData(seed, 'sourceRows')!.value as OriginalRuntimeInitialRows,
    sourceKey = memberMetadataData(mint.lineage, 'sourceRowKey')!.value as string
  const invocation: NativeInitialMemberInvocation = {
    mode: 'fixed',
    member,
    universe: expectedUniverse,
    binding,
    row,
    allocation,
    structure,
    entity,
    manager,
    registry,
    maps,
    key: mint.key,
    sourceRows,
    sourceKey,
    review: originalReview,
  }
  setNativeInitialMemberInvocation(invocation)
  try {
    // The ORIGINAL minted method retains its cap/key closure and receives the
    // unchanged original review identity. No receiver shadow or shim executes.
    supplierApply(mint.assertCurrent, member, [originalReview])
  } finally {
    setNativeInitialMemberInvocation(null)
  }
}

// Named full-read plumbing only. Unknown semantic suppliers still use their
// unchanged reviews; no claim is made that the whole operation is callback-free.
export const nativeReadGlobal = globalThis,
  nativeReadObject = Object,
  nativeReadFreeze = Object.freeze,
  nativeReadPush = Array.prototype.push,
  nativeReadArrayIterator = Array.prototype[Symbol.iterator],
  nativeReadMapIterator = Map.prototype[Symbol.iterator],
  nativeReadIterator = Symbol.iterator,
  nativeReadArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  nativeReadMapIteratorPrototype = Object.getPrototypeOf(new Map()[Symbol.iterator]()),
  nativeReadArrayNext = Object.getPrototypeOf([][Symbol.iterator]()).next,
  nativeReadMapNext = Object.getPrototypeOf(new Map()[Symbol.iterator]()).next,
  nativeReadIteratorIdentity = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()))[Symbol.iterator]
export function nativeReadFreezePlumbing(): boolean {
  return (
    memberMetadataData(nativeReadGlobal, 'Object')?.value === nativeReadObject &&
    memberMetadataData(nativeReadObject, 'freeze')?.value === nativeReadFreeze &&
    Object === nativeReadObject
  )
}
export function nativeReadIteratorPlumbing(): boolean {
  return (
    memberMetadataLookup(supplierArrayPrototype, nativeReadIterator) === nativeReadArrayIterator &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, 'next') === nativeReadArrayNext &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, 'next') === nativeReadMapNext &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, nativeReadIterator) === nativeReadIteratorIdentity &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, nativeReadIterator) === nativeReadIteratorIdentity &&
    memberMetadataLookup(nativeReadArrayIteratorPrototype, 'return') === undefined &&
    memberMetadataLookup(nativeReadMapIteratorPrototype, 'return') === undefined
  )
}
export function nativeReadArrayWrite(result: unknown): boolean {
  if (!supplierArray(result) || supplierIsProxy(result) || memberMetadataLookup(result, 'push') !== nativeReadPush)
    return false
  const length = memberMetadataData(result, 'length')?.value
  if (typeof length !== 'number' || !supplierSafeInteger(length) || length < 0 || length > 200000) return false
  // Native push performs a normal indexed Set. Refuse inherited setters and
  // shadows before that original push can dispatch them or throw through them.
  let current: object | null = result
  for (let depth = 0; current && depth < 64; depth++) {
    if (supplierIsProxy(current) || supplierDescriptor(current, '' + length)) return false
    current = supplierPrototype(current)
  }
  return current === null
}
export function nativeReadLoopPlumbing(binding: UniverseBinding, result: unknown): boolean {
  try {
    const rows = memberMetadataData(binding, 'rows')?.value
    return (
      memberMetadataLookup(universes, 'get') === memberMetadataWeakGet &&
      memberMetadataLookup(initials, 'get') === memberMetadataWeakGet &&
      memberMetadataMap(rows, true) &&
      memberMetadataLookup(rows, nativeReadIterator) === nativeReadMapIterator &&
      nativeReadIteratorPlumbing() &&
      nativeReadFreezePlumbing() &&
      nativeReadArrayWrite(result)
    )
  } catch {
    return false
  }
}
export function nativeReadOutputPlumbing(row: MemberRow, result: unknown): boolean {
  try {
    if (!nativeReadFreezePlumbing() || !nativeReadIteratorPlumbing() || !nativeReadArrayWrite(result)) return false
    for (const key of ['key', 'active', 'lineage']) if (!memberMetadataData(row, key)) return false
    const allocation = memberMetadataData(row, 'allocation')?.value,
      entity = memberMetadataData(allocation, 'entity')?.value
    return !!memberMetadataRef(entity, true)
  } catch {
    return false
  }
}
// Fresh consumed-path inspection for an UNFIXED initial Source allocation.
// No fields are protected, names warmed, lease minted or review substituted.
export const nativeInitialDataNameFunction = Entity.componentToName
export function nativeReadInitialDataAllocation(
  allocation: Allocation,
  entity: Entity,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  maps: ReadonlyMap<string, AuthorityMap>,
): NativeInitialDataAllocation | null {
  const raw = createAuthorityRawPlanningData()
  try {
    if (
      memberMetadataLookup(allocation, 'structure') !== undefined ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, false) !== entity
    )
      return null
    const base = memberMetadataRef(memberMetadataData(allocation, 'base')?.value, false) as Entity['base'] | undefined,
      prototype = memberMetadataRef(memberMetadataData(allocation, 'prototype')?.value, false) as Entity | undefined,
      components = memberMetadataRef(memberMetadataData(allocation, 'components')?.value, false) as
        | Entity['components']
        | undefined,
      id = memberMetadataData(allocation, 'id')?.value,
      sourcePath = memberMetadataData(allocation, 'sourcePath')?.value,
      type = memberMetadataData(allocation, 'type')?.value,
      prototypeId = memberMetadataData(allocation, 'prototypeId')?.value,
      savedTokens = memberMetadataData(allocation, 'tokens')?.value,
      objects = memberMetadataData(allocation, 'objects')?.value,
      aliases = memberMetadataData(allocation, 'aliases')?.value,
      lease = memberMetadataData(allocation, 'lease')?.value as EntityAllocationLease | undefined
    if (
      !base ||
      !prototype ||
      !components ||
      typeof id !== 'string' ||
      !id ||
      typeof sourcePath !== 'string' ||
      !sourcePath ||
      typeof type !== 'string' ||
      typeof prototypeId !== 'number' ||
      !supplierSafeInteger(prototypeId) ||
      !lease ||
      !isManagerEntityAllocationLeaseCallbackFree(manager, entity, lease)
    )
      return null
    const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      own = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    if (
      own(entity, 'manager') !== manager ||
      own(entity, 'id') !== id ||
      own(entity, 'sourcePath') !== sourcePath ||
      own(entity, 'base') !== base ||
      own(entity, 'components') !== components ||
      field(base, 'type') !== type ||
      field(base, 'prototype') !== prototypeId
    )
      return null
    const canonical = own(manager, 'prototypes'),
      registered = own(manager, 'entities'),
      map = own(entity, 'map') as AuthorityMap,
      mapId = own(map, 'id'),
      tokens = readAuthorityRawPlanningArray(raw, components),
      length = tokens.length
    if (
      typeof mapId !== 'string' ||
      initialCaptureMapManager(map) !== manager ||
      length > 256 ||
      field(components, 'every') !== allocationReviewEvery ||
      !memberMetadataMap(canonical, false) ||
      !memberMetadataRegistry(registered, false) ||
      !memberMetadataRegistry(registry, false) ||
      !memberMetadataMap(maps, false) ||
      registryMapGet(registered as ReadonlyMap<string, Entity>, id) !== entity ||
      registryMapGet(registry, id) !== entity ||
      supplierApply(initialCaptureGet, canonical, [supplierString(prototypeId)]) !== prototype ||
      supplierApply(initialCaptureGet, maps, [mapId]) !== map
    )
      return null
    const arrays = [savedTokens, objects, aliases]
    for (let kind = 0; kind < arrays.length; kind++) {
      const input = arrays[kind]
      if (
        !memberMetadataArray(input) ||
        supplierIsProxy(input) ||
        memberMetadataData(input, 'length')?.value !== length
      )
        return null
    }
    const nameFunction = own(Entity, 'componentToName')
    if (nameFunction !== nativeInitialDataNameFunction) return null
    const selectors: string[] = [],
      names: string[] = [],
      admittedTokens: (string | Function)[] = []
    for (let index = 0; index < length; index++) {
      const token = tokens[index]
      if (
        memberMetadataData(savedTokens, '' + index)?.value !== token ||
        (typeof token !== 'string' && (typeof token !== 'function' || supplierIsProxy(token)))
      )
        return null
      let selector: unknown = token
      if (typeof token === 'function') {
        const componentName = field(token, 'componentName'),
          name = field(token, 'name')
        selector = componentName || name
      }
      if (typeof selector !== 'string') return null
      const name = readEntityNativeComponentNameCache(selector),
        part = own(entity, name),
        expectedRef = memberMetadataData(objects, '' + index),
        aliasRef = memberMetadataData(aliases, '' + index)
      if (!expectedRef || !aliasRef) return null
      const expected = memberMetadataRef(expectedRef.value, false),
        alias = aliasRef.value === undefined ? undefined : memberMetadataRef(aliasRef.value, false)
      if (part !== expected || field(part, '_prototype') !== alias) return null
      initialCaptureAppend(admittedTokens, token as string | Function)
      initialCaptureAppend(selectors, selector)
      initialCaptureAppend(names, name)
    }
    const leaseMethod = memberMetadataData(lease, 'isCurrent')?.value
    if (typeof leaseMethod !== 'function') return null
    assertAuthorityRawPlanningData(raw)
    return {
      allocation,
      entity,
      manager,
      registry,
      maps,
      tokens: admittedTokens,
      selectors,
      names,
      nameFunction: nativeInitialDataNameFunction,
      lease,
      leaseMethod,
    }
  } catch {
    return null
  } finally {
    disposeAuthorityRawPlanningData(raw)
  }
}
