import { authorityProfile } from '../../../shared/profiler/runtime'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
import type AuthorityAmmo from '../AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from '../AuthorityAmmo'
import type { OriginalAmmoPhysicalConstruction } from '../OriginalAmmoSource'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapForEach,
  registryMapGet,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  failure as error,
  exactKeys,
  integer,
  validPosition,
  position,
  samePosition as same,
  type AuthorityEntity,
  type ActorEntity,
  type ItemEntity,
  type AuthorityMap,
  type AuthorityTile,
  type InventoryComponent,
  type InventoryEntry,
  type Position,
  type Outcome,
  type OwnWrite,
  type Transaction,
  type ItemComponent,
  type VisualComponent,
} from '../AuthorityTypes'
import { types } from 'node:util'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  pinAuthorityRawPlanningAccessor,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { ContainerPolicy } from '../ContainerInteractions'
import Location from '../../../shared/Location'
import Vec2 from '../../../shared/misc/Vec2'
import GameMap from '../../../shared/map/GameMap'
import Sector from '../../../shared/map/Sector'
import { SectorGrid } from '../../../shared/map/SectorGrid'
import SectorCache, { hasSectorCacheNativeMissMetadata } from '../../../shared/map/SectorCache'
import { channel, Channel } from 'node:diagnostics_channel'
import { readPrototypeNativeComponentGetTarget } from '../../../shared/entity/Prototype'
import {
  authorityEntities,
  authorityMaps,
  activeAuthorityMap,
  sameAuthorityWorld,
  authorityMapId,
} from '../AuthorityWorldScope'
import { carryingState, type CarryingState } from '../../../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../../../shared/equipment/Equipment'
import Flags from '../../../shared/Flags'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type Entity from '../../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityAllocationLease,
} from '../../../shared/entity/Manager'
import AuthoritySectorPlacement, { type SectorPlacementTransaction } from '../AuthoritySectorPlacement'
import type { OriginalStartingClothing } from '../OriginalStartingInventory'
import {
  captureOriginalItemIdentification,
  originalItemIdentificationFlags,
  validateOriginalItemIdentification,
  type OriginalItemIdentificationProfile,
} from '../OriginalItemIdentification'
import {
  originalInventorySpecialLocation,
  originalInventoryItemWeight,
  OriginalInventoryLayoutReview,
  withOriginalInventoryLayoutReview,
} from '../../trade/OriginalInventoryGrid'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from '../AuthorityContainerBirths'
import {
  assertAuthorityItemLifecycleTransactions,
  coordinateAuthorityItemLifecycleDraft,
} from '../AuthorityItemTransactions'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import type AuthorityOriginalNpcEquipment from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentOwnershipRestore } from '../AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcScriptMovementRoot } from '../AuthorityOriginalNpcScriptMovement'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContentBindings,
} from '../OriginalNpcEquipmentContent'
import type { ContainerEntity } from '../AuthorityTypes'
import type { AuthoritySpatialPose } from '../AuthoritySpatialOperations'
import OwnedGroundOrder from '../OwnedGroundOrder'
import AuthorityItemSpatialOperations, {
  captureAuthorityItemSpatialState,
  captureAuthorityItemSpatialPlan,
  type AuthorityItemSpatialKind,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
  type AuthorityItemSpatialState,
} from '../AuthorityItemSpatialOperations'
import type InventoryOwnership from '../InventoryOwnership'
import {
  componentOf,
  damageWearRawAssert,
  damageWearRawCreate,
  damageWearRawDispose,
  damageWearRawField,
  equipmentApply,
  equipmentFreeze,
  equipmentMapEach,
  equipmentMapGet,
  equipmentMapSize,
  equipmentWeakGet,
  equipmentWeakMap,
  equipmentWeakSet,
  generatedSourceWeakDelete,
  npcPickupDefine,
  npcPickupDeref,
  npcPickupDescriptor,
  npcPickupHasOwn,
  npcPickupIsProxy,
  npcPickupWeakRef,
  selectionArrayPrototype,
  selectionComponentTarget,
  selectionPrototype,
  selectionRawMap,
  selectionRecordPrototype,
  selectionSetEach,
  weightIdentity,
  type InventoryOriginalNpcEquipmentRestoreContext,
} from './support-1'

export function copyFlags(values: readonly string[]): Flags {
  const flags = new Flags()
  flags.add([...values])
  return flags
}

/** This proof authorizes only the exact Base.flags replacements in one
 * ownership transaction. It grants no registry, terrain or item permission. */
export interface OwnershipTerrainFlags {
  readonly profile: 'ownership-terrain-flags-v1'
  readonly version: 1
}
export interface OwnershipTerrainFlagTransition {
  readonly entity: AuthorityEntity
  readonly base: AuthorityEntity['base']
  readonly before: Flags
  readonly after: Flags
}
export interface OwnershipTerrainFlagView {
  readonly phase: 'before' | 'after'
  readonly epoch: number
  readonly rows: readonly OwnershipTerrainFlagTransition[]
}
export interface OwnershipTerrainFlagProof {
  readonly owner: WeakRef<InventoryOwnership>
  readonly manager: WeakRef<Manager>
  readonly transaction: WeakRef<OwnershipTransaction>
  readonly rows: readonly {
    readonly entity: WeakRef<AuthorityEntity>
    readonly id: string
    readonly sourcePath: string
    readonly base: WeakRef<AuthorityEntity['base']>
    readonly before: WeakRef<Flags>
    readonly after: WeakRef<Flags>
    readonly beforeSet: WeakRef<Set<string>>
    readonly afterSet: WeakRef<Set<string>>
    readonly beforeValues: readonly string[]
    readonly afterValues: readonly string[]
    lease?: EntityAllocationLease
  }[]
  phase: 'before' | 'after'
  epoch: number
}
export interface OwnershipRestoreItemsProof {
  readonly before: WeakRef<Map<string, ItemRecord>>
  readonly after: WeakRef<Map<string, ItemRecord>>
  readonly attributes: Readonly<{
    writable: boolean | undefined
    enumerable: boolean | undefined
    configurable: boolean | undefined
  }>
  readonly members: WeakMap<
    ItemEntity,
    Readonly<{ id: string; before: WeakRef<ItemRecord> | null; after: WeakRef<ItemRecord> | null }>
  >
}
export const ownershipRestoreItems = new equipmentWeakMap<OwnershipTerrainFlags, OwnershipRestoreItemsProof>()
export interface OwnershipRestoreWeightScope {
  active: boolean
  equipment?: InventoryOriginalNpcEquipmentRestoreContext
  readonly owner: WeakRef<InventoryOwnership>
  readonly input: WeakRef<object>
  readonly universe: WeakRef<GoldOwnershipUniverse>
  readonly actor: WeakRef<ActorEntity>
  readonly actorId: string
  readonly component: WeakRef<InventoryComponent>
  readonly recipe: AuthorityRawPlanningData
  readonly entries: readonly Readonly<InventoryEntry>[]
  readonly sourceClose: () => void
}
export const ownershipRestoreWeightSelections = new equipmentWeakMap<
  OwnershipTerrainFlags,
  WeakRef<OwnershipRestoreWeightScope>
>()
export const ownershipWeightInputChecks = new equipmentWeakMap<AuthorityRawPlanningData, readonly (() => void)[]>(),
  ownershipWeightSetIterator = Set.prototype[Symbol.iterator]
export function assertOwnershipWeightInput(recipe: AuthorityRawPlanningData): void {
  damageWearRawAssert(recipe)
  const checks = equipmentApply(equipmentWeakGet, ownershipWeightInputChecks, [recipe]) as
    | readonly (() => void)[]
    | undefined
  if (!checks) throw new Error('Checkpoint weight DATA fence is closed')
  for (let i = 0; i < checks.length; i++) checks[i]!()
  damageWearRawAssert(recipe)
}
export function disposeOwnershipWeightInput(recipe: AuthorityRawPlanningData): void {
  damageWearRawDispose(recipe)
  equipmentApply(generatedSourceWeakDelete, ownershipWeightInputChecks, [recipe])
}
/** Fence only the finite JSON ownership image and consumed universe headers.
 * The physical validator, not this DATA observation, grants the selected rows. */
export function captureOwnershipWeightInput(input: unknown, universe: GoldOwnershipUniverse): AuthorityRawPlanningData {
  const recipe = damageWearRawCreate(),
    seen = new equipmentWeakMap<object, true>(),
    checks: (() => void)[] = []
  let count = 0
  const visit = (value: unknown, depth: number): void => {
    if (value === null || typeof value !== 'object') {
      if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint')
        throw new Error('Checkpoint weight image must contain DATA values')
      return
    }
    if (npcPickupIsProxy(value) || depth > 16 || ++count > 32768)
      throw new Error('Checkpoint weight image exceeds its plain DATA profile')
    if (equipmentApply(equipmentWeakGet, seen, [value])) return
    equipmentApply(equipmentWeakSet, seen, [value, true])
    const prototype = selectionPrototype(value)
    if (prototype !== selectionRecordPrototype && prototype !== selectionArrayPrototype && prototype !== null)
      throw new Error('Checkpoint weight image has an unknown prototype')
    const fields = readAuthorityRawPlanningRecord(recipe, value)
    for (let i = 0; i < fields.length; i++) {
      const pair = fields[i]!,
        key = pair[0],
        row = pair[1]
      if (typeof key !== 'string') throw new Error('Checkpoint weight image has a non-JSON key')
      visit(row, depth + 1)
    }
  }
  try {
    visit(input, 0)
    const headers = ['records', 'retained', 'owners', 'generated', 'nativeItems', 'nativeOwners'] as const
    for (let i = 0; i < headers.length; i++) {
      const key = headers[i]!
      const value = damageWearRawField(recipe, universe, key)
      if ((key === 'records' || key === 'retained' || key === 'owners') && value !== undefined)
        selectionRawMap(recipe, value)
    }
    const recipients = damageWearRawField(recipe, universe, 'originalGoldRecipients')
    if (recipients !== undefined) {
      if (
        npcPickupIsProxy(recipients) ||
        damageWearRawField(recipe, recipients, Symbol.iterator) !== ownershipWeightSetIterator
      )
        throw new Error('Checkpoint weight Gold recipients require the native Set iterator')
      const roster: string[] = []
      equipmentApply(selectionSetEach, recipients, [
        (id: unknown) => {
          if (typeof id !== 'string' || roster.length >= 4096)
            throw new Error('Checkpoint weight Gold recipients are invalid')
          npcPickupDefine(roster, roster.length, { value: id, writable: true, configurable: true, enumerable: true })
        },
      ])
      npcPickupDefine(checks, checks.length, {
        value: () => {
          let index = 0
          equipmentApply(selectionSetEach, recipients, [
            (id: unknown) => {
              if (index >= roster.length || roster[index++] !== id)
                throw new Error('Checkpoint weight Gold recipient roster changed')
            },
          ])
          if (index !== roster.length) throw new Error('Checkpoint weight Gold recipient roster changed')
        },
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }
    equipmentApply(equipmentWeakSet, ownershipWeightInputChecks, [recipe, equipmentFreeze(checks)])
    assertOwnershipWeightInput(recipe)
    return recipe
  } catch (error) {
    disposeOwnershipWeightInput(recipe)
    throw error
  }
}
export interface OwnershipRestoreWeightSelection {
  readonly entries: readonly Readonly<InventoryEntry>[]
  close(): void
}
/** Read-only PC selection from this exact already validated physical receipt.
 * Its private before-phase proof never authorizes placement or native work. */
export function readInventoryOwnershipRestoreWeightSelection(
  value: OwnershipTerrainFlags,
  owner: InventoryOwnership,
  input: unknown,
  universe: GoldOwnershipUniverse,
  equipment?: InventoryOriginalNpcEquipmentRestoreContext,
): OwnershipRestoreWeightSelection {
  const reference =
    value && typeof value === 'object'
      ? (equipmentApply(equipmentWeakGet, ownershipRestoreWeightSelections, [value]) as
          | WeakRef<OwnershipRestoreWeightScope>
          | undefined)
      : undefined
  const expectedOwner = owner && typeof owner === 'object' ? new npcPickupWeakRef(owner) : undefined,
    expectedInput = input && typeof input === 'object' ? new npcPickupWeakRef(input) : undefined,
    expectedUniverse = new npcPickupWeakRef(universe),
    expectedEquipment = equipment ? new npcPickupWeakRef(equipment) : undefined
  const close = () => {
    const scope =
        reference && (equipmentApply(npcPickupDeref, reference, []) as OwnershipRestoreWeightScope | undefined),
      physical = equipmentApply(equipmentWeakGet, ownershipTerrainFlags, [value]) as
        | OwnershipTerrainFlagProof
        | undefined,
      actualOwner = scope && (equipmentApply(npcPickupDeref, scope.owner, []) as InventoryOwnership | undefined)
    const header = () => {
      const actor = scope && (equipmentApply(npcPickupDeref, scope.actor, []) as ActorEntity | undefined),
        component = scope && (equipmentApply(npcPickupDeref, scope.component, []) as InventoryComponent | undefined),
        binding =
          actualOwner &&
          (equipmentApply(equipmentWeakGet, ownershipBindings, [actualOwner]) as
            | { map: AuthorityMap; actor: ActorEntity }
            | undefined)
      if (
        !scope?.active ||
        !physical ||
        !actualOwner ||
        !expectedOwner ||
        actualOwner !== equipmentApply(npcPickupDeref, expectedOwner, []) ||
        !binding ||
        !equipmentApply(npcPickupDeref, physical.transaction, []) ||
        equipmentApply(npcPickupDeref, physical.owner, []) !== actualOwner ||
        physical.phase !== 'before' ||
        physical.epoch !== 0 ||
        !expectedInput ||
        equipmentApply(npcPickupDeref, scope.input, []) !== equipmentApply(npcPickupDeref, expectedInput, []) ||
        equipmentApply(npcPickupDeref, scope.universe, []) !== equipmentApply(npcPickupDeref, expectedUniverse, []) ||
        !actor ||
        !component ||
        binding?.actor !== actor ||
        binding.map.entityManager !== equipmentApply(npcPickupDeref, physical.manager, []) ||
        actualOwner.actor !== actor ||
        actor.sourcePath !== scope.actorId ||
        componentOf(actor) !== component
      )
        throw new Error('Checkpoint weight selection is foreign, closed, stale or paired with another input/universe')
      if (scope.equipment || expectedEquipment) {
        const selectedEquipment =
          expectedEquipment &&
          (equipmentApply(npcPickupDeref, expectedEquipment, []) as
            | InventoryOriginalNpcEquipmentRestoreContext
            | undefined)
        if (!selectedEquipment || npcPickupIsProxy(selectedEquipment))
          throw new Error('Checkpoint weight Source equipment context changed')
        const selectedOwner = npcPickupDescriptor(selectedEquipment, 'owner'),
          selectedToken = npcPickupDescriptor(selectedEquipment, 'token')
        if (
          !scope.equipment ||
          !selectedOwner ||
          !npcPickupHasOwn(selectedOwner, 'value') ||
          !selectedToken ||
          !npcPickupHasOwn(selectedToken, 'value') ||
          selectedOwner.value !== scope.equipment.owner ||
          selectedToken.value !== scope.equipment.token
        )
          throw new Error('Checkpoint weight Source equipment context changed')
      }
    }
    header()
    assertOwnershipWeightInput(scope!.recipe)
    let failed = false,
      fault: unknown
    try {
      scope!.sourceClose()
    } catch (error) {
      failed = true
      fault = error
    }
    let closeFailed = false,
      closeFault: unknown
    try {
      assertOwnershipWeightInput(scope!.recipe)
      header()
    } catch (error) {
      closeFailed = true
      closeFault = error
    }
    if (failed) {
      if (closeFailed)
        throw new AggregateError(
          [fault, closeFault],
          'Checkpoint weight Source close and independent DATA close failed',
          { cause: fault },
        )
      throw fault
    }
    if (closeFailed) throw closeFault
  }
  close()
  const scope = equipmentApply(npcPickupDeref, reference!, []) as OwnershipRestoreWeightScope
  return equipmentFreeze({ entries: scope.entries, close })
}
export const ownershipTerrainFlags = new WeakMap<OwnershipTerrainFlags, OwnershipTerrainFlagProof>()
export interface OwnershipTransaction extends Transaction {
  /** Copied poses from this participant's actual validated physical writes.
   * Presentation/derived-state metadata only; it grants no allocation rights. */
  readonly objectPoses?: readonly Readonly<{ actor: AuthorityEntity; pose: AuthoritySpatialPose }>[]
  preflight(after: boolean): void
  readonly terrainFlags?: OwnershipTerrainFlags
}
export function readOwnershipTerrainFlags(
  value: OwnershipTerrainFlags,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  expectedOwner?: InventoryOwnership,
): OwnershipTerrainFlagView {
  const proof = value && typeof value === 'object' ? ownershipTerrainFlags.get(value) : undefined,
    transaction = proof?.transaction.deref()
  if (
    !proof ||
    proof.manager.deref() !== manager ||
    !(manager instanceof Manager) ||
    !transaction ||
    (expectedOwner !== undefined && (proof.owner.deref() !== expectedOwner || !ownershipBindings.has(expectedOwner))) ||
    Object.getOwnPropertyDescriptor(transaction, 'terrainFlags')?.value !== value ||
    types.isProxy(registry) ||
    (!(registry instanceof Map) && readOwnedRegistryGenerationMetadata(registry) === null)
  )
    throw new Error('Unreviewed ownership terrain flag proof')
  const rows = proof.rows.map(row => {
    const entity = row.entity.deref(),
      base = row.base.deref(),
      before = row.before.deref(),
      after = row.after.deref(),
      beforeSet = row.beforeSet.deref(),
      afterSet = row.afterSet.deref()
    if (
      !entity ||
      !base ||
      !before ||
      !after ||
      !beforeSet ||
      !afterSet ||
      entity.id !== row.id ||
      entity.sourcePath !== row.sourcePath ||
      (entity as unknown as Entity).manager !== manager ||
      entity.base !== base ||
      (readOwnedRegistryGenerationMetadata(registry)
        ? registryMapGet(registry, row.id)
        : Map.prototype.get.call(registry, row.id)) !== (entity as unknown) ||
      before._set !== beforeSet ||
      after._set !== afterSet ||
      JSON.stringify([...before]) !== JSON.stringify(row.beforeValues) ||
      JSON.stringify([...after]) !== JSON.stringify(row.afterValues) ||
      base.flags !== (proof.phase === 'before' ? before : after) ||
      (row.lease && !row.lease.isCurrent())
    )
      throw new Error('Ownership terrain flag transition was superseded')
    if (proof.phase === 'after') {
      if (manager.entities.get(row.id) !== (entity as unknown))
        throw new Error('Ownership flag registration is not installed')
      row.lease ??= manager.captureEntityAllocation(entity as unknown as Entity)
    }
    return Object.freeze({ entity, base, before, after })
  })
  return Object.freeze({ phase: proof.phase, epoch: proof.epoch, rows: Object.freeze(rows) })
}
export const captureTerrainAllocation = Manager.prototype.captureEntityAllocation
/** Read the actual proof's intersection with exact current requested actors.
 * Unrequested rows (including a newborn later unregistered by outer rollback)
 * neither gain a lease nor block this selected source-binding review. The full
 * reader above remains the contract for callers requiring every physical row. */
export function readSelectedOwnershipTerrainFlags(
  value: OwnershipTerrainFlags,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  selected: readonly AuthorityEntity[],
): OwnershipTerrainFlagView {
  const proof = value && typeof value === 'object' ? ownershipTerrainFlags.get(value) : undefined,
    transaction = proof?.transaction.deref()
  if (
    !proof ||
    proof.manager.deref() !== manager ||
    !(manager instanceof Manager) ||
    !transaction ||
    Object.getOwnPropertyDescriptor(transaction, 'terrainFlags')?.value !== value ||
    types.isProxy(registry) ||
    (!(registry instanceof Map) && readOwnedRegistryGenerationMetadata(registry) === null) ||
    (manager.entities as unknown) !== registry
  )
    throw new Error('Unreviewed ownership terrain flag proof')
  if (
    !Array.isArray(selected) ||
    types.isProxy(selected) ||
    Object.getPrototypeOf(selected) !== Array.prototype ||
    selected.length > 4096
  )
    throw new Error('Selected ownership Flags require a bounded exact actor list')
  const wanted = new Set<AuthorityEntity>(),
    leases: EntityAllocationLease[] = [],
    phase = proof.phase,
    epoch = proof.epoch
  for (let index = 0; index < selected.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(selected, String(index)),
      entity = descriptor && Object.hasOwn(descriptor, 'value') ? (descriptor.value as AuthorityEntity) : undefined
    if (
      !entity ||
      typeof entity !== 'object' ||
      types.isProxy(entity) ||
      wanted.has(entity) ||
      (entity as unknown as Entity).manager !== manager ||
      (readOwnedRegistryGenerationMetadata(registry)
        ? registryMapGet(registry, entity.id)
        : Map.prototype.get.call(registry, entity.id)) !== (entity as unknown)
    )
      throw new Error('Selected ownership Flags actor is duplicate, foreign or not current')
    const lease = captureTerrainAllocation.call(manager, entity as unknown as Entity)
    if (!lease.isCurrent()) throw new Error('Selected ownership Flags allocation expired')
    wanted.add(entity)
    leases.push(lease)
  }
  const rows = proof.rows.flatMap(row => {
    const entity = row.entity.deref()
    if (!entity || !wanted.has(entity)) return []
    const base = row.base.deref(),
      before = row.before.deref(),
      after = row.after.deref(),
      beforeSet = row.beforeSet.deref(),
      afterSet = row.afterSet.deref()
    if (
      !base ||
      !before ||
      !after ||
      !beforeSet ||
      !afterSet ||
      entity.id !== row.id ||
      entity.sourcePath !== row.sourcePath ||
      (entity as unknown as Entity).manager !== manager ||
      entity.base !== base ||
      (readOwnedRegistryGenerationMetadata(registry)
        ? registryMapGet(registry, row.id)
        : Map.prototype.get.call(registry, row.id)) !== (entity as unknown) ||
      before._set !== beforeSet ||
      after._set !== afterSet ||
      JSON.stringify([...before]) !== JSON.stringify(row.beforeValues) ||
      JSON.stringify([...after]) !== JSON.stringify(row.afterValues) ||
      base.flags !== (phase === 'before' ? before : after) ||
      (row.lease && !row.lease.isCurrent())
    )
      throw new Error('Selected ownership terrain flag transition was superseded')
    if (phase === 'after') row.lease ??= captureTerrainAllocation.call(manager, entity as unknown as Entity)
    return [Object.freeze({ entity, base, before, after })]
  })
  if (
    proof.phase !== phase ||
    proof.epoch !== epoch ||
    (manager.entities as unknown) !== registry ||
    leases.some(lease => !lease.isCurrent())
  )
    throw new Error('Selected ownership Flags phase or allocation changed during review')
  return Object.freeze({ phase, epoch, rows: Object.freeze(rows) })
}
/** Selected read-only restore metadata, never an inventory/action grant.
 * Only the genuine physical participant can mint these exact map images. */
export function readInventoryOwnershipRestoreItemMembership(
  value: OwnershipTerrainFlags,
  owner: InventoryOwnership,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
  entity: ItemEntity,
): Readonly<{ phase: 'before' | 'after'; before: boolean; after: boolean }> {
  const proof =
      value && typeof value === 'object'
        ? (equipmentApply(equipmentWeakGet, ownershipTerrainFlags, [value]) as OwnershipTerrainFlagProof | undefined)
        : undefined,
    images =
      value && typeof value === 'object'
        ? (equipmentApply(equipmentWeakGet, ownershipRestoreItems, [value]) as OwnershipRestoreItemsProof | undefined)
        : undefined
  if (
    !proof ||
    !images ||
    equipmentApply(npcPickupDeref, proof.owner, []) !== owner ||
    equipmentApply(npcPickupDeref, proof.manager, []) !== manager
  )
    throw new Error('Genuine selected Ownership restore metadata required')
  if (!entity || typeof entity !== 'object' || npcPickupIsProxy(entity))
    throw new Error('Actual selected Ownership allocation required')
  const before = equipmentApply(npcPickupDeref, images.before, []) as Map<string, ItemRecord> | undefined,
    after = equipmentApply(npcPickupDeref, images.after, []) as Map<string, ItemRecord> | undefined
  if (!before || !after) throw new Error('Ownership restore item images expired')
  const flags = readSelectedOwnershipTerrainFlags(value, manager, registry, [entity])
  const slot = npcPickupDescriptor(owner, 'items'),
    expected = flags.phase === 'after' ? after : before
  if (
    !slot ||
    !npcPickupHasOwn(slot, 'value') ||
    slot.value !== expected ||
    slot.writable !== images.attributes.writable ||
    slot.enumerable !== images.attributes.enumerable ||
    slot.configurable !== images.attributes.configurable
  )
    throw new Error('Ownership restore item table was replaced')
  const selected = equipmentApply(equipmentWeakGet, images.members, [entity]) as
    | { id: string; before: WeakRef<ItemRecord> | null; after: WeakRef<ItemRecord> | null }
    | undefined
  if (!selected || selected.id !== entity.sourcePath)
    throw new Error('Selected Ownership restore membership was not captured')
  const contains = (items: Map<string, ItemRecord>, expected: WeakRef<ItemRecord> | null): boolean => {
    const record = equipmentApply(equipmentMapGet, items, [selected.id]) as ItemRecord | undefined,
      captured = expected ? (equipmentApply(npcPickupDeref, expected, []) as ItemRecord | undefined) : undefined
    if ((expected && !captured) || record !== captured)
      throw new Error('Selected Ownership restore item record was replaced')
    if (!record) return false
    const member = npcPickupDescriptor(record, 'entity')
    if (!member || !npcPickupHasOwn(member, 'value') || member.value !== entity)
      throw new Error('Selected Ownership restore allocation was replaced')
    return true
  }
  const result = equipmentFreeze({
    phase: flags.phase,
    before: contains(before, selected.before),
    after: contains(after, selected.after),
  })
  // NPC Births owns placement/flags of omitted future copied inventory. This
  // read-only membership proof must still recognize its exact retirement even
  // when Ownership has no Base flag write. It grants no physical flag writer,
  // quantity operation, inventory action or reactivation permission.
  if (flags.rows.length !== 1 || flags.rows[0]!.entity !== entity) {
    if (flags.rows.length !== 0 || entity.base.type !== 'Ammo' || !result.before || result.after)
      throw new Error('Selected Ammo has no physical Ownership flag transition or exact retirement')
  }
  if (proof.phase !== flags.phase || proof.epoch !== flags.epoch)
    throw new Error('Selected Ownership restore phase changed')
  return result
}
export function withOwnershipTerrainFlags(
  transaction: OwnershipTransaction,
  manager: Manager,
  entities: readonly AuthorityEntity[],
  values: readonly OwnWrite[],
  owner: InventoryOwnership,
  weightScope?: OwnershipRestoreWeightScope,
): OwnershipTransaction {
  const byBase = new Map<object, AuthorityEntity>()
  for (const entity of new Set(entities)) {
    const prior = byBase.get(entity.base)
    if (prior && prior !== entity) throw new Error('Ownership terrain Base identity is ambiguous')
    byBase.set(entity.base, entity)
  }
  const rows: OwnershipTerrainFlagProof['rows'][number][] = []
  for (const [object, key, next] of values) {
    if (key !== 'flags' || !byBase.has(object)) continue
    const entity = byBase.get(object)!,
      before = entity.base.flags
    if (!(before instanceof Flags) || !(next instanceof Flags))
      throw new Error('Ownership terrain flags require exact Flag objects')
    const beforeValues = Object.freeze([...before]),
      afterValues = Object.freeze([...next])
    if (beforeValues.length > 256 || afterValues.length > 256)
      throw new Error('Ownership terrain flag count is unbounded')
    rows.push({
      entity: new WeakRef(entity),
      id: entity.id,
      sourcePath: entity.sourcePath,
      base: new WeakRef(entity.base),
      before: new WeakRef(before),
      after: new WeakRef(next),
      beforeSet: new WeakRef(before._set),
      afterSet: new WeakRef(next._set),
      beforeValues,
      afterValues,
      ...(manager.entities.get(entity.id) === (entity as unknown)
        ? { lease: manager.captureEntityAllocation(entity as unknown as Entity) }
        : {}),
    })
  }
  const token: OwnershipTerrainFlags = Object.freeze({ profile: 'ownership-terrain-flags-v1', version: 1 })
  let proof: OwnershipTerrainFlagProof
  const retireWeight = () => {
    if (weightScope?.active) {
      weightScope.active = false
      disposeOwnershipWeightInput(weightScope.recipe)
    }
  }
  const result: OwnershipTransaction = {
    preflight: after => transaction.preflight(after),
    apply() {
      try {
        if (weightScope?.active) assertOwnershipWeightInput(weightScope.recipe)
      } finally {
        retireWeight()
      }
      transaction.apply()
      proof.phase = 'after'
      proof.epoch++
    },
    rollback() {
      try {
        transaction.rollback()
        if (proof.phase === 'after') {
          proof.phase = 'before'
          proof.epoch++
        }
      } finally {
        retireWeight()
      }
    },
  }
  const byObject = new Map<object, Map<PropertyKey, unknown>>()
  for (const [object, key, next] of values) {
    let fields = byObject.get(object)
    if (!fields) byObject.set(object, (fields = new Map()))
    fields.set(key, next)
  }
  const objectPoses = entities.flatMap(actor => {
    const base = byObject.get(actor.base),
      object = byObject.get(actor)
    if (!base?.has('location') && !base?.has('offset') && !object?.has('map')) return []
    const map = (object?.get('map') ?? actor.map) as AuthorityMap,
      location = (base?.get('location') ?? actor.base.location) as Location,
      offset = (base?.has('offset') ? base.get('offset') : actor.base.offset) as { x: number; y: number } | undefined
    return [
      Object.freeze({
        actor,
        pose: Object.freeze({
          map,
          location: Object.freeze([location.x, location.y]) as readonly [number, number],
          offset: Object.freeze([offset?.x ?? 0, offset?.y ?? 0]) as readonly [number, number],
        }),
      }),
    ]
  })
  Object.defineProperty(result, 'objectPoses', { value: Object.freeze(objectPoses), enumerable: true })
  Object.defineProperty(result, 'terrainFlags', { value: token, enumerable: true })
  proof = {
    owner: new WeakRef(owner),
    manager: new WeakRef(manager),
    transaction: new WeakRef(result),
    rows: Object.freeze(rows),
    phase: 'before',
    epoch: 0,
  }
  ownershipTerrainFlags.set(token, proof)
  if (weightScope)
    equipmentApply(equipmentWeakSet, ownershipRestoreWeightSelections, [token, new npcPickupWeakRef(weightScope)])
  for (const [object, key, next] of values)
    if (object === owner && key === 'items') {
      const slot = npcPickupDescriptor(owner, 'items')
      if (
        !slot ||
        !npcPickupHasOwn(slot, 'value') ||
        npcPickupIsProxy(slot.value) ||
        !next ||
        typeof next !== 'object' ||
        npcPickupIsProxy(next)
      )
        throw new Error('Ownership restore item images require native DATA Maps')
      equipmentApply(equipmentMapSize, slot.value, [])
      equipmentApply(equipmentMapSize, next, [])
      const members = new equipmentWeakMap<
        ItemEntity,
        { id: string; before: WeakRef<ItemRecord> | null; after: WeakRef<ItemRecord> | null }
      >()
      const capture = (items: Map<string, ItemRecord>, phase: 'before' | 'after') =>
        equipmentApply(equipmentMapEach, items, [
          (record: ItemRecord, id: string) => {
            const member = npcPickupDescriptor(record, 'entity')
            if (
              !member ||
              !npcPickupHasOwn(member, 'value') ||
              !member.value ||
              typeof member.value !== 'object' ||
              npcPickupIsProxy(member.value)
            )
              throw new Error('Ownership restore item membership requires exact entity DATA')
            const entity = member.value as ItemEntity,
              prior = equipmentApply(equipmentWeakGet, members, [entity]) as
                | { id: string; before: WeakRef<ItemRecord> | null; after: WeakRef<ItemRecord> | null }
                | undefined
            if ((prior && prior.id !== id) || entity.sourcePath !== id)
              throw new Error('Ownership restore item membership is ambiguous')
            const row = prior ?? { id, before: null, after: null }
            row[phase] = new npcPickupWeakRef(record)
            equipmentApply(equipmentWeakSet, members, [entity, row])
          },
        ])
      capture(slot.value as Map<string, ItemRecord>, 'before')
      capture(next as Map<string, ItemRecord>, 'after')
      equipmentApply(equipmentWeakSet, ownershipRestoreItems, [
        token,
        {
          before: new npcPickupWeakRef(slot.value),
          after: new npcPickupWeakRef(next),
          members,
          attributes: equipmentFreeze({
            writable: slot.writable,
            enumerable: slot.enumerable,
            configurable: slot.configurable,
          }),
        },
      ])
    }
  return result
}

export function withItemSectors(own: OwnershipTransaction, sector: SectorPlacementTransaction): OwnershipTransaction {
  let ownApplied = false,
    sectorApplied = false
  return {
    preflight(after) {
      own.preflight(after)
      sector.preflight(after)
    },
    apply() {
      own.preflight(false)
      sector.preflight(false)
      try {
        own.apply()
        ownApplied = true
        sector.apply()
        sectorApplied = true
      } catch (error) {
        if (sectorApplied) sector.rollback()
        if (ownApplied) own.rollback()
        ownApplied = sectorApplied = false
        throw error
      }
    },
    rollback() {
      if (!ownApplied) return
      own.preflight(true)
      if (sectorApplied) sector.preflight(true)
      if (sectorApplied) sector.rollback()
      own.rollback()
      ownApplied = sectorApplied = false
    },
  }
}

export interface InventoryItem {
  id: string
  slot: number
  label: string
  type: string
  prototypeId: number
  quantity?: number
  weight?: number
  weightProfile?: 'original-starting-armor-v1'
  equipSlots?: EquipmentSlot[]
  equippedSlot?: EquipmentSlot
}
export interface OwnerRecord {
  initialMap: AuthorityMap
  entity: AuthorityEntity
  component: InventoryComponent
  entries: InventoryEntry[]
  usableContainer: boolean
  inventorySource: number
  lockedKeyId?: number
}
declare const nativeContainerRecordBrand: unique symbol
/** Runtime admission comes from the private allocation map, not these fields. */
export interface NativeContainerRecord extends OwnerRecord {
  readonly [nativeContainerRecordBrand]: true
  readonly dynamicOwner: true
  readonly initialBaseFlags: readonly string[]
  readonly initialLocation: Position
  readonly initialOffset: Position
}
export interface NativeContainerOwnerState {
  readonly id: string
  readonly destroyed: boolean
}
export interface ItemRecord {
  initialMap: AuthorityMap
  entity: ItemEntity
  initialOwner: string | null
  initialSlot: number | null
  type: string
  prototypeId: number
  invLocation: number
  initialLocation: Position | null
  identity: string
  weightIdentity?: string
  keyComponent?: AuthorityEntity['key']
  quantity?: number
  movable?: boolean
  groundCapable?: boolean
  visualComponent?: VisualComponent
  itemComponent?: ItemComponent
  baseComponent?: AuthorityEntity['base']
  initialBaseFlags?: string[]
  initialOffset?: { x: number; y: number }
  mutableGold?: boolean
  mutableAmmo?: boolean
  ammoComponent?: AuthorityEntity['ammo']
  dynamicGold?: boolean
  nativeItem?: boolean
  dynamicItem?: boolean
  goldComponent?: AuthorityEntity['gold']
  generatedOwner?: string
  identification?: OriginalItemIdentificationProfile
  originalItemGrid?: number
}
/** Prepared currency universe. Fixed authored records remain present; only
 * reviewed dynamically born Gold may enter or leave the active partition. */
export interface GoldOwnershipUniverse {
  readonly records: ReadonlyMap<string, ItemRecord>
  readonly retained: ReadonlyMap<string, ItemRecord>
  /** Preserve these exact candidate properties when adding currency records. */
  readonly owners?: ReadonlyMap<string, OwnerRecord>
  readonly generated?: object
  /** Private ownership proof for an exact retained non-Gold item partition. */
  readonly nativeItems?: object
  /** Distinct proof for retained Container owners; never a copied-NPC group. */
  readonly nativeOwners?: object
  /** Currency has source-reviewed this exact active native recipient set. */
  readonly originalGoldRecipients?: ReadonlySet<string>
}
/** Complete retained source-copy catalogue, including inactive future births.
 * The review proves source lineage; this service does not grant gameplay APIs. */
export interface GeneratedOwnershipGroup {
  readonly owner: AuthorityEntity
  readonly items: readonly ItemEntity[]
  readonly active: boolean
  review(): boolean
}
export interface GeneratedOwnershipUniverse extends GoldOwnershipUniverse {
  readonly owners: ReadonlyMap<string, OwnerRecord>
  readonly generated: object
  readonly initialSnapshot: OwnershipSnapshot
}
export interface GeneratedItemSourceAllocation {
  readonly manager: Manager
  readonly stamp: EntitySpatialAllocationStamp
  readonly id: string
  readonly sourcePath: string
  readonly map: AuthorityMap
  readonly base: ItemEntity['base']
  readonly item: ItemComponent
  readonly prototype: number
  readonly flags: ItemComponent['flags']
}
export interface GeneratedOwnerRecord {
  readonly owner: OwnerRecord
  readonly items: ReadonlyMap<string, ItemRecord>
  readonly identity: () => void
  readonly review: () => boolean
}
export interface GeneratedUniverseProof {
  readonly records: ReadonlyMap<string, ItemRecord>
  readonly owners: ReadonlyMap<string, OwnerRecord>
  readonly newAmmoInputs: ReadonlyMap<ItemRecord, GeneratedOwnershipGroup>
  readonly groups: Map<string, GeneratedOwnerRecord>
  readonly active: Set<string>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  readonly check: () => void
}
export interface DestroyedItemState {
  id: string
  location: Position
  mapId?: string
}
export interface NativeItemPose {
  readonly mapId: string | null
  readonly location: Position
  readonly offset: Position
}
export function copyNativeItemPose({ mapId, location, offset }: NativeItemPose): NativeItemPose {
  return { mapId, location: [...location], offset: [...offset] }
}
export interface OwnershipSnapshot {
  owners: { id: string; inventoryIndex: number; items: InventoryEntry[] }[]
  items: {
    id: string
    parent: string | null
    groundLocation: Position | null
    groundMapId?: string | null
    inventoryLocation?: number
    identified?: boolean
    nativePose?: NativeItemPose
  }[]
  destroyed: DestroyedItemState[]
  nativeOwners?: NativeContainerOwnerState[]
}
export interface OwnershipItemView {
  readonly entity: ItemEntity
  readonly parent: string | null
  readonly invLocation: number
  readonly location: Position
  readonly map: AuthorityMap
  readonly destroyed: boolean
  readonly projectedInventory: boolean
}
export interface OwnershipOwnerView {
  readonly entity: AuthorityEntity
  readonly inventoryIndex: number
  readonly entries: readonly InventoryEntry[]
}
export interface DestructionDrop {
  readonly holder: AuthorityEntity | null
  readonly holderId: string | null
  readonly location: Position
  readonly map: AuthorityMap
  /** Native467860 skips maintenance/Remove28 when an earlier removal in this
   * same draft already removed the child from its owner's list. */
  readonly notifyRemoval: boolean
}
export interface ForcedRemovalToken {
  readonly itemId: string
  readonly holder: AuthorityEntity
  readonly holderId: string
}
export interface NativeOwnerSourceProjection {
  readonly inventory: readonly InventoryEntry[]
  readonly inventoryIndex: number
}
export function ownerSourceProjection(entries: readonly InventoryEntry[]): NativeOwnerSourceProjection {
  return Object.freeze({
    inventory: Object.freeze(entries.map(entry => Object.freeze({ ...entry }))),
    inventoryIndex: entries.length,
  })
}
export interface NativeDropTarget {
  readonly mapId: string
  readonly location: Position
}
export interface NativeItemUniverseProof {
  readonly active: ReadonlyMap<string, ItemRecord>
  readonly retained: ReadonlyMap<string, ItemRecord>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  checkPrepared(): void
  check(): void
}
export interface NativeOwnerUniverseProof {
  readonly active: ReadonlyMap<string, NativeContainerRecord>
  readonly retained: ReadonlyMap<string, NativeContainerRecord>
  readonly owners: ReadonlyMap<string, OwnerRecord>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  checkPrepared(): void
  check(): void
}
export interface OwnershipCandidate {
  snapshot: OwnershipSnapshot
  records: Map<string, ItemRecord>
  owners: Map<string, OwnerRecord>
  originalGoldRecipients: Set<string>
  removed: Map<string, DestructionDrop>
  forced: Map<string, ForcedRemovalToken>
  picked: Map<string, string>
  nativeItems?: object
  nativeOwners?: object
  destructionHolders: Set<string>
  checkBaseline(): void
  sealed: boolean
  coordinated?: boolean
  inventoryChanged?: boolean
  transaction?: OwnershipTransaction
}
export interface GroundItem {
  id: string
  kind: string
  label: string
  type: string
  prototypeId: number
  location: Position
  mapId?: string
  profile?: 'original-item-transfer-v1'
}
export interface ActorInventory {
  ownerId: string
  items: InventoryItem[]
  carrying?: CarryingState
  equipment?: EquipmentView
  nativeCombatMode?: import('../../../shared/equipment/Equipment').NativeCombatMode
}
export interface ItemResult {
  kind: string
  itemId?: string | null
  itemIds?: string[]
  targetId?: string
  items?: InventoryItem[]
  inventory?: ActorInventory
  ground?: GroundItem
  gold?: import('../../../shared/network/GoldGroundTransfer').GoldGroundTransferOutcome
}
/** An exact source template and instance proof authorize weight only. They do
 * not authorize equipping, appearance, destruction or ownership transfers. */
export interface ReviewedCarriedArmor {
  readonly id: string
  readonly source: OriginalStartingClothing
  review(entity: ItemEntity): boolean
}
/** Loaded source Inventory/parent state without any immediate-list membership.
 * Admission preserves the object, and grants no owned-item capability. */
export interface ReviewedUnlistedInventoryItem {
  readonly entity: ItemEntity
  readonly owner: AuthorityEntity
  review(): boolean
}
export interface OwnershipOptions {
  canTakeFrom?: (entity: AuthorityEntity) => boolean
  containerPolicy?: (entity: AuthorityEntity) => ContainerPolicy
  canAccessContainer?: (entity: AuthorityEntity, actor: AuthorityEntity) => ContainerPolicy
  getCarryCapacity?: () => number | null
  equipmentItems?: ReadonlySet<string>
  isEquipped?: (id: string) => boolean
  /** Reviewed source recipes are retained verbatim. Admission of the existing
   * reciprocal inventory does not grant container access or implement restock. */
  inventorySources?: ReadonlyMap<string, number>
  readonly reviewedCarriedArmor?: readonly ReviewedCarriedArmor[]
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedInventoryItem[]
  readonly reviewedGroundEquipment?: readonly ItemEntity[]
  /** Exact final-world registration for a direct ground transfer. Preparation
   * observes the source world; application follows every physical write. */
  readonly prepareGroundReferences?: (plan: AuthorityItemSpatialPlan) => PreparedScriptParticipant
}
export type Placement = [ItemRecord, Position, boolean, AuthorityMap?, boolean?]
/** Immutable content universe plus whole Generic and standalone Key transfers. */
export type InventoryNpcPickupSupplierReview = <T>(supplier: () => T) => T
export interface NpcPickupNativeBinding {
  readonly map: AuthorityMap
  readonly actor: ActorEntity
  items: Map<string, ItemRecord>
  readonly nativeRecords: WeakMap<ItemEntity, ItemRecord>
  // These exact initial record identities never escape through a public table.
  // The pickup role excludes retained births and arbitrary replacement records.
  readonly initialRecords: WeakMap<ItemEntity, ItemRecord>
  nativeProfile?: Readonly<{
    review: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean
    weight:
      | ((
          entity: ItemEntity,
          universe?: GoldOwnershipUniverse,
          metadataReview?: InventoryNpcPickupSupplierReview,
        ) => number)
      | undefined
    records: WeakMap<ItemEntity, ItemRecord>
  }>
}
export const ownershipBindings = new WeakMap<object, { readonly map: AuthorityMap; readonly actor: ActorEntity }>()
export interface CoordinatedOwnershipDraft {
  readonly owner: WeakRef<InventoryOwnership>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly candidate: WeakRef<OwnershipCandidate>
}
export const coordinatedOwnershipDrafts = new WeakMap<OwnershipTransaction, CoordinatedOwnershipDraft>()
/** Return only this exact coordinated draft's ACTUAL sealed participant proof.
 * The item coordinator authenticates its engine/draft and phase separately;
 * consumers still review the token against their exact physical phase/registry.
 * No-op/legacy participants have no Flags proof and are never upgraded here. */
export function readInventoryOwnershipFinalizedDraftTerrainFlags(
  owner: InventoryOwnership,
  draft: ScriptTransactionDraft,
  coordination: OwnershipTransaction,
): OwnershipTerrainFlags | undefined {
  const binding = ownershipBindings.get(owner),
    proof = coordinatedOwnershipDrafts.get(coordination),
    candidate = proof?.candidate.deref()
  if (
    !binding ||
    owner.bindingMap !== binding.map ||
    proof?.owner.deref() !== owner ||
    proof.draft.deref() !== draft ||
    !candidate?.coordinated ||
    !candidate.sealed ||
    !candidate.transaction
  )
    throw new Error('Unreviewed finalized Ownership draft')
  const descriptor = Object.getOwnPropertyDescriptor(candidate.transaction, 'terrainFlags')
  if (!descriptor) return undefined
  const value = Object.hasOwn(descriptor, 'value') ? (descriptor.value as OwnershipTerrainFlags) : undefined,
    flags = value && typeof value === 'object' ? ownershipTerrainFlags.get(value) : undefined
  if (
    !value ||
    !flags ||
    flags.transaction.deref() !== candidate.transaction ||
    flags.manager.deref() !== binding.map.entityManager
  )
    throw new Error('Finalized Ownership Flags proof was superseded')
  return value
}
/** Genuine constructor/world identity only; no inventory result or write grant. */
export function assertInventoryOwnershipBindings(owner: unknown, map: AuthorityMap, actor: ActorEntity): void {
  const binding = owner && typeof owner === 'object' ? ownershipBindings.get(owner) : undefined
  if (!binding || binding.map !== map || binding.actor !== actor)
    throw new Error('Genuine same-world inventory ownership required')
}

export interface InitialAmmoField {
  readonly present: boolean
  readonly available: boolean
  readonly value: unknown
}
export interface InitialAmmoItem {
  readonly record: ItemRecord
  readonly id: string
  readonly prototypeId: number
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly ammo: NonNullable<ItemEntity['ammo']>
  readonly quantity: number | undefined
  readonly subtype: InitialAmmoField
}
export interface InitialAmmoOwner {
  readonly record: OwnerRecord
  readonly id: string
  readonly base: AuthorityEntity['base']
  readonly component: InventoryComponent
  readonly type: string
  readonly prototypeId: number
  readonly caches: readonly InitialAmmoField[]
}
export const initialAmmoSlots = equipmentFreeze(['arrowsId', 'bulletsId', 'powerCellsId', 'fuelId'] as const)
/** Four immutable initial cache fields only. Unknown getters/Proxy traps never
 * run or acquire an initial role. The genuine component proxy's DATA fallback
 * is read through its defining private metadata rather than invoking its get. */
export function initialAmmoField(input: unknown, key: PropertyKey, depth = 0): InitialAmmoField | null {
  if (!input || typeof input !== 'object' || depth > 4) return null
  const proxy = npcPickupIsProxy(input),
    native = proxy ? selectionComponentTarget(input) : null
  if (proxy && !native) return null
  const target = native ?? input,
    own = npcPickupDescriptor(target, key),
    present = own !== undefined
  let current: object | null = target,
    value: unknown,
    found = false
  for (let at = 0; current && at < 32; at++) {
    if (npcPickupIsProxy(current)) return null
    const descriptor = npcPickupDescriptor(current, key)
    if (descriptor) {
      if (!npcPickupHasOwn(descriptor, 'value')) return null
      value = descriptor.value
      found = true
      break
    }
    current = selectionPrototype(current)
  }
  if (current && !found) return null
  if (native && value === undefined) {
    const inherited = initialAmmoField(target, '_prototype', depth + 1)
    if (!inherited) return null
    if (inherited.value && typeof inherited.value === 'object') {
      const fallback = initialAmmoField(inherited.value, key, depth + 1)
      if (!fallback) return null
      value = fallback.value
    }
  }
  return { present, available: value !== undefined, value }
}
export function initialAmmoCaches(component: InventoryComponent): readonly InitialAmmoField[] | null {
  const rows: InitialAmmoField[] = []
  for (let i = 0; i < 4; i++) {
    const field = initialAmmoField(component, initialAmmoSlots[i]!)
    if (!field || (field.value !== undefined && field.value !== null && typeof field.value !== 'string')) return null
    npcPickupDefine(rows, i, { value: field, writable: true, enumerable: true, configurable: true })
  }
  return rows
}
