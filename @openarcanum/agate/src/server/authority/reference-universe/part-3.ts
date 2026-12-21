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
  allocationReviewFaults,
  assertRegistryImage,
  candidateContext,
  check,
  currentRegistry,
  initial,
  initials,
  memberMints,
  nativeInitialMemberInvocation,
  nativeUniverseRead,
  setNativeUniverseRead,
  reviewMaps,
  supplierApply,
  supplierDescriptor,
  supplierIsProxy,
  supplierOwn,
  supplierPrototype,
  universes,
  type Allocation,
  type AuthorityReferenceUniverse,
  type AuthorityReferenceUniverseMember,
  type AuthorityReferenceUniverseSupplierReview,
  type InitialBinding,
  type Lineage,
  type MemberMint,
  type MemberRow,
  type NativeInitialMemberInvocation,
  type NativeUniverseRead,
  type UniverseBinding,
} from './part-1'
import {
  initialCaptureRows,
  member,
  memberMetadataAsync,
  memberMetadataData,
  memberMetadataLookup,
  memberMetadataMap,
  memberMetadataMapGet,
  memberMetadataMaps,
  memberMetadataOwnFrozen,
  memberMetadataRef,
  memberMetadataWeakGet,
  nativeReadInitialDataAllocation,
  nativeReadLoopPlumbing,
  readAuthorityReferenceUniverse,
  reviewMember,
} from './part-2'

/** Exact owner-row qualification without prematurely minting a returned
 * member. The read keeps reviewMember BEFORE output entity.deref/freeze/push. */
export function nativeReadInitialRow(
  read: NativeUniverseRead,
  key: string,
  maps: ReadonlyMap<string, AuthorityMap>,
): NativeInitialMemberInvocation | null {
  try {
    const binding = read.binding
    if (
      read.disabled ||
      !binding ||
      nativeInitialMemberInvocation ||
      supplierApply(memberMetadataWeakGet, universes, [read.universe]) !== binding ||
      memberMetadataData(binding, 'manager')?.value !== read.manager ||
      memberMetadataData(binding, 'registry')?.value !== read.registry ||
      memberMetadataData(binding, 'rows')?.value !== read.rows
    )
      return null
    const row = supplierApply(memberMetadataMapGet, read.rows, [key]) as MemberRow | undefined
    if (!row || memberMetadataData(row, 'key')?.value !== key || memberMetadataData(row, 'active')?.value !== true)
      return null
    const allocation = memberMetadataData(row, 'allocation')?.value as Allocation,
      lineage = memberMetadataData(row, 'lineage')?.value as Lineage,
      structure = memberMetadataData(allocation, 'structure')?.value as AuthorityFixedAllocationStructure | undefined,
      entity = memberMetadataRef(memberMetadataData(allocation, 'entity')?.value, true) as Entity | undefined
    if (
      !entity ||
      memberMetadataLookup(allocation, 'nativeRegistration') !== undefined ||
      memberMetadataData(lineage, 'kind')?.value !== 'initial-source'
    )
      return null
    const sourceKey = memberMetadataData(lineage, 'sourceRowKey')?.value
    if (typeof sourceKey !== 'string' || !sourceKey || memberMetadataData(lineage, 'key')?.value !== sourceKey)
      return null
    const initialWorld = memberMetadataData(binding, 'initial')?.value,
      seed = supplierApply(memberMetadataWeakGet, initials, [initialWorld]) as InitialBinding | undefined
    if (
      !seed ||
      memberMetadataRef(memberMetadataData(seed, 'manager')?.value, true) !== read.manager ||
      memberMetadataRef(memberMetadataData(seed, 'maps')?.value, true) !== maps
    )
      return null
    const seedRows = memberMetadataData(seed, 'rows')?.value
    if (!memberMetadataMap(seedRows, true)) return null
    const first = supplierApply(memberMetadataMapGet, seedRows, [entity]) as
      | { allocation: Allocation; lineage: Lineage }
      | undefined
    if (
      !first ||
      memberMetadataData(first, 'allocation')?.value !== allocation ||
      memberMetadataData(first, 'lineage')?.value !== lineage
    )
      return null
    const published = memberMetadataData(binding, 'published')?.value,
      registration = memberMetadataLookup(binding, 'registration')
    if (
      typeof published !== 'boolean' ||
      ((published || !registration) && currentRegistry(read.manager) !== read.registry)
    )
      return null
    const sourceRows = memberMetadataData(seed, 'sourceRows')?.value as OriginalRuntimeInitialRows
    if (structure) {
      if (
        !isFixedAllocationStructureCallbackFree(structure, read.manager, entity, read.registry, maps) ||
        !isOriginalRuntimeInitialRowMetadataCallbackFree(
          sourceRows,
          sourceKey,
          entity as unknown as AuthorityEntity,
          read.manager,
        )
      )
        return null
      return {
        mode: 'fixed',
        member: null,
        universe: read.universe,
        binding,
        row,
        allocation,
        structure,
        entity,
        manager: read.manager,
        registry: read.registry,
        maps,
        key,
        sourceRows,
        sourceKey,
        review: read.review,
      }
    }
    if (
      !isOriginalRuntimeInitialRowMetadataCallbackFree(
        sourceRows,
        sourceKey,
        entity as unknown as AuthorityEntity,
        read.manager,
      )
    )
      return null
    const data = nativeReadInitialDataAllocation(allocation, entity, read.manager, read.registry, maps)
    if (!data) return null
    return {
      mode: 'initial-data',
      data,
      member: null,
      universe: read.universe,
      binding,
      row,
      allocation,
      structure: undefined,
      entity,
      manager: read.manager,
      registry: read.registry,
      maps,
      key,
      sourceRows,
      sourceKey,
      review: read.review,
    }
  } catch {
    return null
  }
}
/** Tuple/plumbing eligibility only, not whole-read purity or a World verdict.
 * Unknown rows and providers remain on their exact original reviewed path. */
export function isAuthorityReferenceUniverseNativeReadMetadataCurrent(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review: AuthorityReferenceUniverseSupplierReview,
): boolean {
  try {
    if (
      typeof review !== 'function' ||
      supplierIsProxy(review) ||
      memberMetadataAsync(review) ||
      memberMetadataLookup(universes, 'get') !== memberMetadataWeakGet ||
      memberMetadataLookup(initials, 'get') !== memberMetadataWeakGet
    )
      return false
    const binding = supplierApply(memberMetadataWeakGet, universes, [value]) as UniverseBinding | undefined
    return (
      !!binding &&
      memberMetadataData(binding, 'manager')?.value === manager &&
      memberMetadataData(binding, 'registry')?.value === registry &&
      nativeReadLoopPlumbing(binding, [])
    )
  } catch {
    return false
  }
}
export function nativeReadRegistryTail(read: NativeUniverseRead): void {
  if (!read.binding || (!read.registryImage && !read.registryStamp)) return
  check(
    supplierApply(memberMetadataWeakGet, universes, [read.universe]) === read.binding &&
      memberMetadataData(read.binding, 'manager')?.value === read.manager &&
      memberMetadataData(read.binding, 'registry')?.value === read.registry &&
      memberMetadataData(read.binding, 'rows')?.value === read.rows,
    'native Universe read lifetime or tuple changed',
  )
  if (read.registryStamp) {
    assertRegistryImage(
      read.registry,
      read.binding.registryRows,
      read.registryStamp,
      'native Universe read registry membership changed',
    )
    return
  }
  check(read.registryImage, 'native Universe registry image missing')
  const rows = initialCaptureRows(read.registry)
  check(rows.length === read.registryImage.length, 'native Universe read registry membership changed')
  for (let index = 0; index < rows.length; index++)
    check(
      rows[index]![0] === read.registryImage[index]![0] && rows[index]![1] === read.registryImage[index]![1],
      'native Universe read registry order changed',
    )
}
/** One named owner read, never a supplied-body runner. The caller must own
 * actual World/Reference pre/post. All original validators and unknown supplier
 * calls run; only freshly proved fixed initial Source wrappers are direct. */
export function readAuthorityReferenceUniverseNative(
  value: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  review: AuthorityReferenceUniverseSupplierReview,
): readonly AuthorityReferenceUniverseMember[] {
  check(!nativeUniverseRead && !nativeInitialMemberInvocation, 'native Universe read is nonreentrant')
  check(
    typeof review === 'function' && !supplierIsProxy(review) && !memberMetadataAsync(review),
    'native Universe read requires its original synchronous review',
  )
  const allowed = isAuthorityReferenceUniverseNativeReadMetadataCurrent(value, manager, registry, review)
  if (!allowed) return readAuthorityReferenceUniverse(value, manager, registry, review)
  let binding: UniverseBinding | null = null,
    rows: Map<string, MemberRow> | null = null,
    registryImage: readonly (readonly [string, Entity])[] | null = null,
    registryStamp: OwnedRegistryGenerationToken | undefined = undefined
  try {
    binding = (supplierApply(memberMetadataWeakGet, universes, [value]) as UniverseBinding | undefined) ?? null
    if (binding) rows = memberMetadataData(binding, 'rows')?.value as Map<string, MemberRow>
    registryStamp = captureOwnedRegistryGeneration(registry) ?? undefined
    if (!registryStamp) registryImage = initialCaptureRows(registry)
  } catch {}
  const read: NativeUniverseRead = {
    universe: value,
    manager,
    registry,
    review,
    binding,
    rows,
    registryImage,
    registryStamp,
    entered: false,
    disabled: !allowed,
  }
  setNativeUniverseRead(read)
  try {
    let result: readonly AuthorityReferenceUniverseMember[] | undefined,
      failed = false,
      fault: unknown
    try {
      result = readAuthorityReferenceUniverse(value, manager, registry, review)
    } catch (error) {
      failed = true
      fault = error
    }
    // No second candidateContext/preflight callback is added at the tail.
    // Actual Root/World postchecks retain independent phase and full Raw proof.
    try {
      nativeReadRegistryTail(read)
    } catch (error) {
      if (failed) throw allocationReviewFaults(fault, error)
      throw error
    }
    if (failed) throw fault
    return result!
  } finally {
    setNativeUniverseRead(null)
  }
}

// Legacy assertCurrent() has no supplied review. Its actual reviewMaps uses
// dynamic native Map/WeakRef/Array dispatch, distinct from supplied-review mode.
export const memberCurrentIterator: typeof Symbol.iterator = Symbol.iterator,
  memberCurrentArrayValues = Array.prototype[Symbol.iterator],
  memberCurrentArrayIteratorPrototype = Object.getPrototypeOf([][Symbol.iterator]()),
  memberCurrentArrayNext = memberCurrentArrayIteratorPrototype.next,
  memberCurrentMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
export function memberCurrentSize(input: unknown): boolean {
  let current = input
  for (let depth = 0; current !== null && depth < 64; depth++) {
    if (!current || (typeof current !== 'object' && typeof current !== 'function') || supplierIsProxy(current))
      return false
    const d = supplierDescriptor(current, 'size')
    if (d) return !supplierOwn(d, 'value') && d.get === memberCurrentMapSize && d.set === undefined
    current = supplierPrototype(current as object)
  }
  return false
}
export function memberMetadataCurrentMaps(
  seed: InitialBinding,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
): boolean {
  if (
    !memberMetadataMaps(seed, manager, maps) ||
    !memberMetadataMap(maps, true) ||
    !memberCurrentSize(maps) ||
    memberMetadataLookup(memberCurrentArrayIteratorPrototype, 'next') !== memberCurrentArrayNext ||
    memberMetadataLookup(memberCurrentArrayIteratorPrototype, 'return') !== undefined
  )
    return false
  const rows = memberMetadataData(seed, 'mapRows')!.value,
    length = memberMetadataData(rows, 'length')!.value as number
  if (memberMetadataLookup(rows, memberCurrentIterator) !== memberCurrentArrayValues) return false
  for (let index = 0; index < length; index++) {
    const pair = memberMetadataData(rows, '' + index)!.value,
      ref = memberMetadataData(pair, '1')!.value
    if (memberMetadataLookup(pair, memberCurrentIterator) !== memberCurrentArrayValues || !memberMetadataRef(ref, true))
      return false
  }
  return true
}
/** Inspection of the ORIGINAL zero-argument initial Source/fixed member call.
 * No synthetic review is supplied and no validator/lifetime result is reused. */
export function isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree(
  member: AuthorityReferenceUniverseMember,
  universe: AuthorityReferenceUniverse,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): boolean {
  try {
    if (nativeInitialMemberInvocation !== null) return false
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
    if (!maps || !memberMetadataCurrentMaps(seed, manager, maps) || !memberMetadataMap(seedRows, true)) return false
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
      isOriginalRuntimeInitialRowCurrentMetadataCallbackFree(
        sourceRows,
        key,
        manager,
        entity as unknown as AuthorityEntity,
      )
    )
  } catch {
    return false
  }
}
