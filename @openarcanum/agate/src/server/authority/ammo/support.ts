// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type { RawEntityDocument } from '../../../shared/entity/EntityData'
import type Entity from '../../../shared/entity/Entity'
import ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import InventoryOwnership, {
  prepareExactWrites,
  readOwnershipTerrainFlags,
  readInventoryUnmanagedInitialAmmo,
  readInventoryUnmanagedInitialAmmoActor,
  readInventoryOwnershipRestoreItemMembership,
  type GoldOwnershipUniverse,
  type ItemRecord,
  type OwnerRecord,
  type OwnershipTerrainFlags,
  type OwnershipTransaction,
} from '../InventoryOwnership'
import AuthorityItemTransactions, { assertAuthorityItemLifecycleTransactions } from '../AuthorityItemTransactions'
import AuthorityItemLifecycle from '../AuthorityItemLifecycle'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceRow,
} from '../AuthorityRuntimeReferences'
import type OriginalAmmoSource from '../OriginalAmmoSource'
import type {
  OriginalAmmoSourceMember,
  OriginalAmmoSourceReading,
  OriginalAmmoPhysicalConstruction,
} from '../OriginalAmmoSource'
import type AuthorityItemBirths from '../AuthorityItemBirths'
import type AuthorityNpcBirths from '../AuthorityNpcBirths'
import type AuthorityOriginalAmmunitionNative from '../AuthorityOriginalAmmunitionNative'
import type {
  OriginalAmmoItemBirthMember,
  OriginalAmmoItemBirthMemberReading,
  OriginalPreparingAmmoItemBirthRecord,
  PreparedItemBirthRestore,
} from '../AuthorityItemBirths'
import { position } from '../AuthorityTypes'
import { authorityMapId } from '../AuthorityWorldScope'
import {
  consumeOriginalAmmo,
  transferOriginalAmmo,
  originalAmmoObject,
  originalAmmoQuantity,
  ORIGINAL_AMMO_TYPES,
  type OriginalAmmoReadHost,
  type OriginalAmmunitionHost,
  type OriginalAmmoType,
} from '../../trade/OriginalAmmunition'
import type { AuthorityEntity, ItemEntity, OwnWrite } from '../AuthorityTypes'
import type AuthorityAmmo from '../AuthorityAmmo'


export type Slot = (typeof ORIGINAL_AMMO_TYPES)[number]['cacheProperty']
export interface CacheValue {
  readonly present: boolean
  readonly available: boolean
  readonly value: string | null
}
export interface State {
  readonly quantities: ReadonlyMap<string, number>
  readonly caches: ReadonlyMap<string, ReadonlyMap<Slot, CacheValue>>
}
export interface ItemBinding {
  readonly entity: ItemEntity
  readonly id: string
  readonly runtimeId: string
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly ammo: NonNullable<ItemEntity['ammo']>
  readonly prototypeId: number
  readonly type: OriginalAmmoType
  readonly source: OriginalAmmoSourceMember
  lease?: EntityAllocationLease
  reference?: AuthorityRuntimeReferenceRow
  readonly active: boolean
  readonly registration?: StagedEntityRegistration
  readonly provenance?: 'normal' | 'copy'
}
export interface ActorBinding {
  readonly entity: AuthorityEntity
  readonly id: string
  readonly runtimeId: string
  readonly base: AuthorityEntity['base']
  readonly type: string
  readonly prototypeId: number
  readonly critter: NonNullable<AuthorityEntity['critter']>
  readonly active: boolean
  lease?: EntityAllocationLease
  readonly registration?: StagedEntityRegistration
}
export interface Candidate {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: State
  readonly next: State
  readonly quantities: Map<string, number>
  readonly caches: Map<string, ReadonlyMap<Slot, CacheValue>>
  readonly cacheWrites: Map<string, Set<Slot>>
  readonly births: Map<string, PreparingAmmoRecord>
  readonly added: Map<string, ItemBinding>
  readonly replaced: Map<string, ItemBinding>
  readonly metadataStates: WeakSet<State>
  phase: 'collecting' | 'prepared' | 'applied' | 'rolled-back' | 'published' | 'discarded'
  registration?: StagedEntityRegistration
  metadata?: OwnershipTransaction
}
export interface PreparingAmmoIdentity {
  readonly entity: ItemEntity
  readonly id: string
  readonly runtimeId: string
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly ammo: NonNullable<ItemEntity['ammo']>
  readonly prototypeId: number
  readonly type: OriginalAmmoType
  readonly constructionQuantity: number
  readonly physical: OriginalAmmoPhysicalConstruction
  readonly draft?: WeakRef<ScriptTransactionDraft>
  registration?: StagedEntityRegistration
}
export interface PreparingAmmoRecord extends PreparingAmmoIdentity {
  readonly births: AuthorityItemBirths
  readonly member: OriginalAmmoItemBirthMember
}
export interface AmmoSnapshot {
  readonly version: 1
  readonly quantities: readonly Readonly<{ id: string; type: OriginalAmmoType; quantity: number }>[]
  readonly caches: readonly Readonly<{ id: string; fields: readonly Readonly<CacheValue & { slot: Slot }>[] }>[]
}
/** Opaque input-image identity. It is only conservative revision dirtiness,
 * never Source, allocation, or restore approval. */
export interface AuthorityAmmoSavedChange {
  readonly profile: 'authority-ammo-saved-change-v1'
  readonly version: 1
}
/** Only the successful, still-prepared saved restore owns this view. */
export interface AuthorityAmmoRestoreWeight {
  readonly profile: 'authority-ammo-restore-weight-v1'
  readonly version: 1
}
export interface AuthorityAmmoRestoreWeightContext {
  readonly owner: AuthorityAmmo
  readonly view: AuthorityAmmoRestoreWeight
}
export interface AuthorityAmmoSourceProjection {
  readonly profile: 'authority-ammo-source-projection-v1'
  readonly version: 1
}
export interface AuthorityAmmoSourceReading {
  readonly source?: OriginalAmmoSourceReading
  readonly quantity?: number
  readonly caches?: readonly Readonly<CacheValue & { slot: Slot }>[]
}
export interface AuthorityAmmoCopyConstruction {
  readonly profile: 'authority-ammo-copy-construction-v1'
  readonly version: 1
}
export interface AuthorityAmmoCopyReading {
  readonly inventory: readonly Readonly<{ id: string; slot: number }>[]
  readonly inventoryIndex: number
  readonly ammo: readonly Readonly<{ id: string; sourceId: string; type: OriginalAmmoType; quantity: number }>[]
  readonly caches: readonly Readonly<CacheValue & { slot: Slot }>[]
}
/** The real final world participants, not caller-supplied quantity or lineage maps. */
export interface AuthorityAmmoRestoreContext {
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly ownership: OwnershipTerrainFlags
  readonly references: AuthorityRuntimeReferenceCandidate
  readonly universe: GoldOwnershipUniverse
  readonly itemBirths?: PreparedItemBirthRestore
  /** The actual NPC producer owns Source lineage; composed physical owners
   * may include independent Container/Item/Gold partitions. */
  readonly npcOwnershipUniverse?: GoldOwnershipUniverse
  readonly savedChange?: AuthorityAmmoSavedChange
}
export interface PreparedAuthorityAmmoRestore extends OwnershipTransaction {
  readonly weightView?: AuthorityAmmoRestoreWeight
  publish(): void
  discard(): void
}
export interface AuthorityAmmoNativeBindings {
  objectType(id: string, draft: ScriptTransactionDraft): string
  pcLeader(id: string, draft: ScriptTransactionDraft): string | null
  weaponAmmoType(id: string | null, draft: ScriptTransactionDraft): number
  weaponAmmoConsumption(id: string | null, draft: ScriptTransactionDraft): number
  containerAmmo(id: string, type: OriginalAmmoType, draft: ScriptTransactionDraft): string | null
  multiplayerClient(draft: ScriptTransactionDraft): boolean
  invokeInsert(
    request: Parameters<OriginalAmmunitionHost['invokeInsert']>[0],
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): unknown
  inventoryChanged(id: string | null, draft: ScriptTransactionDraft): void
  transferCreated?(
    id: string | null,
    recipientId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): unknown
  /** Reached creation is deliberately unavailable until the real ItemBirths
   * Ammo producer/final-registration enrollment is implemented. */
}
export interface AuthorityAmmoOptions {
  readonly ownership: InventoryOwnership
  readonly manager: Manager
  readonly engine: ScriptEngine
  readonly transactions: AuthorityItemTransactions
  readonly references: AuthorityRuntimeReferences
  readonly source: OriginalAmmoSource
  readonly lifecycle: AuthorityItemLifecycle
  readonly itemBirths?: AuthorityItemBirths
  readonly existingIds: readonly string[]
  readonly cacheActorIds: readonly string[]
  readonly native?: AuthorityAmmoNativeBindings
}
export interface ProjectionProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly entity: WeakRef<AuthorityEntity>
  readonly generation: number
}
export interface ConstructionProof extends ProjectionProof {
  readonly inventory: object
  readonly value: AuthorityAmmoCopyReading
}
export const projections = new WeakMap<AuthorityAmmoSourceProjection, ProjectionProof>(),
  constructions = new WeakMap<AuthorityAmmoCopyConstruction, ConstructionProof>()
export const assertDraft = ScriptEngine.prototype.assertDraft,
  captureLease = Manager.prototype.captureEntityAllocation,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  destroyItem = AuthorityItemLifecycle.prototype.destroy,
  contribute = AuthorityItemTransactions.prototype.contribute,
  apply = Reflect.apply,
  privateMapSet = Map.prototype.set,
  privateMapDelete = Map.prototype.delete,
  privateWeakSet = WeakMap.prototype.set,
  privateWeakDelete = WeakMap.prototype.delete
export function unavailable(message: string): never {
  throw Object.assign(new Error(`Authority Ammo: ${message}`), { code: 'UNSUPPORTED_OPERATION' })
}
export type NativeBindingReader = (
  value: unknown,
  owner: AuthorityAmmo,
  ownership: InventoryOwnership,
  manager: Manager,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
) => Readonly<AuthorityAmmoNativeBindings>
export interface NativeBindingMethods {
  readonly operation: <T>(value: unknown, owner: AuthorityAmmo, draft: ScriptTransactionDraft, body: () => T) => T
  readonly read: NativeBindingReader
  readonly metadata: (
    value: unknown,
    owner: AuthorityAmmo,
    ownership: InventoryOwnership,
    manager: Manager,
    engine: ScriptEngine,
    references: AuthorityRuntimeReferences,
  ) => void
}
export let nativeBindingMethods: NativeBindingMethods | undefined
export function definingNativeBindingMethods(): NativeBindingMethods {
  if (nativeBindingMethods) return nativeBindingMethods
  const defining = require('../AuthorityOriginalAmmunitionNative') as {
    withAuthorityOriginalAmmunitionNativeOperation: NativeBindingMethods['operation']
    readAuthorityOriginalAmmunitionNativeBindings: NativeBindingReader
    assertAuthorityOriginalAmmunitionNativeMetadata: NativeBindingMethods['metadata']
  }
  return (nativeBindingMethods = {
    operation: defining.withAuthorityOriginalAmmunitionNativeOperation,
    read: defining.readAuthorityOriginalAmmunitionNativeBindings,
    metadata: defining.assertAuthorityOriginalAmmunitionNativeMetadata,
  })
}
export interface SourceMethods {
  readonly capture: OriginalAmmoSource['capture']
  readonly read: OriginalAmmoSource['read']
  readonly review: OriginalAmmoSource['review']
  readonly alive: OriginalAmmoSource['assertMetadataAlive']
  readonly bindings: OriginalAmmoSource['assertBindings']
  readonly weight: OriginalAmmoSource['weight']
  readonly captureBirth: OriginalAmmoSource['captureBirth']
  readonly publishBirth: OriginalAmmoSource['publishBirth']
  readonly copyOwner: OriginalAmmoSource['assertCopyOwner']
  readonly physical: OriginalAmmoSource['physical']
  readonly captureCopy: OriginalAmmoSource['capturePreparedCopy']
  readonly publishCopy: OriginalAmmoSource['publishCopy']
  readonly copiedActor: OriginalAmmoSource['copiedActor']
  readonly pendingWeight: OriginalAmmoSource['pendingWeight']
}
export let sourceMethods: SourceMethods | undefined
export interface BirthReaders {
  metadata(
    value: OriginalAmmoItemBirthMember,
    births: AuthorityItemBirths,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    draft: ScriptTransactionDraft,
  ): void
  pending(
    value: OriginalAmmoItemBirthMember,
    births: AuthorityItemBirths,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    draft: ScriptTransactionDraft,
  ): Omit<OriginalAmmoItemBirthMemberReading, 'phase'> & { phase: 'pending' }
  preparing(
    value: OriginalPreparingAmmoItemBirthRecord,
    births: AuthorityItemBirths,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): Omit<OriginalAmmoItemBirthMemberReading, 'phase'> & { phase: 'preparing' }
  sealed(
    value: OriginalAmmoItemBirthMember,
    births: AuthorityItemBirths,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): OriginalAmmoItemBirthMemberReading
}
export let birthReaders: BirthReaders | undefined
export function definingBirthReaders(): BirthReaders {
  if (!birthReaders) {
    const module = require('../AuthorityItemBirths') as {
      readOriginalAmmoPendingMetadata: BirthReaders['metadata']
      readPendingOriginalAmmoItemBirthMember: BirthReaders['pending']
      readPreparingOriginalAmmoItemBirthRecord: BirthReaders['preparing']
      readOriginalAmmoItemBirthMember: BirthReaders['sealed']
    }
    birthReaders = Object.freeze({
      metadata: module.readOriginalAmmoPendingMetadata,
      pending: module.readPendingOriginalAmmoItemBirthMember,
      preparing: module.readPreparingOriginalAmmoItemBirthRecord,
      sealed: module.readOriginalAmmoItemBirthMember,
    })
  }
  return birthReaders
}
export function sourceDefiningMethods(): SourceMethods {
  if (!sourceMethods) {
    // Literal lazy module lookup avoids Host -> Ammo -> AmmoSource -> Host TDZ.
    // The actual private-brand implementation remains shared by every caller.
    const module = require('../OriginalAmmoSource') as { default: { prototype: OriginalAmmoSource } },
      prototype = module.default.prototype
    sourceMethods = Object.freeze({
      capture: prototype.capture,
      read: prototype.read,
      review: prototype.review,
      alive: prototype.assertMetadataAlive,
      bindings: prototype.assertBindings,
      weight: prototype.weight,
      captureBirth: prototype.captureBirth,
      publishBirth: prototype.publishBirth,
      copyOwner: prototype.assertCopyOwner,
      physical: prototype.physical,
      captureCopy: prototype.capturePreparedCopy,
      publishCopy: prototype.publishCopy,
      copiedActor: prototype.copiedActor,
      pendingWeight: prototype.pendingWeight,
    })
  }
  return sourceMethods
}
export function ammoQuantityValue(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 0x7fffffff)
    unavailable('quantity is outside the admitted nonnegative int32 profile')
}
export function cacheValue(component: NonNullable<AuthorityEntity['critter']>, slot: Slot): CacheValue {
  const value = component[slot]
  if (value !== undefined && value !== null && (typeof value !== 'string' || !value || value.length > 2048))
    unavailable('invalid literal cache reference')
  return Object.freeze({
    present: Object.hasOwn(component, slot),
    available: value !== undefined,
    value: value ?? null,
  })
}
export function sameCache(a: CacheValue, b: CacheValue): boolean {
  return a.present === b.present && a.available === b.available && a.value === b.value
}

// Snapshot hint parsing uses only captured own-DATA reads. Its private image
// never passes through a caller iterator, JSON/toJSON, or a semantic provider.
export const savedOwn = Object.getOwnPropertyDescriptor,
  savedKeys = Reflect.ownKeys,
  savedProto = Object.getPrototypeOf,
  savedHas = Object.hasOwn,
  savedDefine = Object.defineProperty,
  savedFreeze = Object.freeze,
  savedProxy = types.isProxy,
  savedArray = Array.isArray,
  savedInteger = Number.isInteger,
  savedString = String,
  savedObjectPrototype = Object.prototype,
  savedArrayPrototype = Array.prototype,
  savedMap = Map,
  savedWeakRef = WeakRef,
  savedSetEach = Set.prototype.forEach,
  savedSetAdd = Set.prototype.add,
  savedSetDelete = Set.prototype.delete,
  savedSetSize = Object.getOwnPropertyDescriptor(Set.prototype, 'size')!.get!,
  savedMapGet = Map.prototype.get,
  savedMapHas = Map.prototype.has,
  savedMapEach = Map.prototype.forEach,
  savedMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  savedWeakGet = WeakMap.prototype.get,
  savedWeakSet = WeakMap.prototype.set,
  savedDeref = WeakRef.prototype.deref
export interface SavedImage {
  readonly quantities: Map<string, Readonly<{ type: OriginalAmmoType; quantity: number }>>
  readonly caches: Map<string, readonly CacheValue[]>
}
export interface SavedChangeProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly state: WeakRef<State>
  readonly generation: number
  readonly engineRevision: number
  readonly image: SavedImage
  readonly changed: true
}
export interface RestoreWeightScope {
  active: boolean
  readonly generation: number
  readonly serial: number
  readonly engineRevision: number
  readonly before: State
  readonly next: State
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly universe: GoldOwnershipUniverse
  readonly ownership: OwnershipTerrainFlags
  readonly references: AuthorityRuntimeReferenceCandidate
  readonly records: GoldOwnershipUniverse['records']
  readonly retained: GoldOwnershipUniverse['retained']
  readonly owners: GoldOwnershipUniverse['owners']
  readonly items: WeakMap<ItemEntity, ItemBinding>
  readonly bindings: ReadonlyMap<string, ItemBinding>
  readonly actors: ReadonlyMap<string, ActorBinding>
  readonly physicalBefore: State
  readonly identity: () => void
}
export interface SavedUniverseHeaders {
  readonly universe: GoldOwnershipUniverse
  readonly records: GoldOwnershipUniverse['records']
  readonly retained: GoldOwnershipUniverse['retained']
  readonly owners: GoldOwnershipUniverse['owners']
}
export function savedUniverseHeaders(universe: GoldOwnershipUniverse): SavedUniverseHeaders {
  if (!universe || typeof universe !== 'object' || savedProxy(universe))
    unavailable('saved Ammo requires its actual universe')
  const records = savedOwn(universe, 'records'),
    retained = savedOwn(universe, 'retained'),
    owners = savedOwn(universe, 'owners')
  if (
    !records ||
    !savedHas(records, 'value') ||
    !retained ||
    !savedHas(retained, 'value') ||
    (owners && !savedHas(owners, 'value'))
  )
    unavailable('saved Ammo universe requires own DATA headers')
  return { universe, records: records.value, retained: retained.value, owners: owners?.value }
}
export function savedUniverseHeadersCurrent(
  universe: GoldOwnershipUniverse,
  headers: Pick<SavedUniverseHeaders, 'records' | 'retained' | 'owners'>,
): boolean {
  const records = savedOwn(universe, 'records'),
    retained = savedOwn(universe, 'retained'),
    owners = savedOwn(universe, 'owners')
  return (
    !!records &&
    savedHas(records, 'value') &&
    records.value === headers.records &&
    !!retained &&
    savedHas(retained, 'value') &&
    retained.value === headers.retained &&
    (owners ? savedHas(owners, 'value') && owners.value === headers.owners : headers.owners === undefined)
  )
}
/** Match Ownership's optional owner-set contract. The fallback is only the
 * actual bound owner's table; an explicit empty/supplied map is never replaced.
 * Keep both the chosen identity and exact roster fixed through preparation. */
export function restoreAmmoOwners(
  universe: GoldOwnershipUniverse,
  ownership: InventoryOwnership,
): Readonly<{ owners: ReadonlyMap<string, OwnerRecord>; assertCurrent(): void }> {
  if (!universe || typeof universe !== 'object' || savedProxy(universe))
    unavailable('actual Ammo restore universe required')
  const supplied = savedOwn(universe, 'owners')
  if (supplied && !savedHas(supplied, 'value')) unavailable('Ammo owner universe must be own DATA')
  const inheritedAbsent = () => {
    if (supplied) return
    let current = savedProto(universe)
    for (let at = 0; current && at < 32; at++) {
      if (savedProxy(current) || savedOwn(current, 'owners')) unavailable('inherited Ammo owner universe is unreviewed')
      current = savedProto(current)
    }
    if (current) unavailable('Ammo owner universe prototype exceeds its bounded profile')
  }
  inheritedAbsent()
  const fallback = !supplied || supplied.value === undefined,
    baseline = fallback ? savedOwn(ownership, 'owners') : undefined
  if (fallback && (!baseline || !savedHas(baseline, 'value')))
    unavailable('actual Ownership owner table must be own DATA')
  const owners = (fallback ? baseline!.value : supplied!.value) as ReadonlyMap<string, OwnerRecord>,
    rows: (readonly [string, OwnerRecord])[] = []
  if (!owners || typeof owners !== 'object' || savedProxy(owners)) unavailable('actual Ammo owner map required')
  savedSize(owners)
  savedEach(owners, (record, id) => savedAppend(rows, [id, record]))
  const same = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
    !a
      ? !b
      : !!b &&
        savedHas(b, 'value') &&
        a.value === b.value &&
        a.writable === b.writable &&
        a.enumerable === b.enumerable &&
        a.configurable === b.configurable
  return {
    owners,
    assertCurrent() {
      inheritedAbsent()
      if (
        !same(supplied, savedOwn(universe, 'owners')) ||
        (fallback && !same(baseline, savedOwn(ownership, 'owners'))) ||
        savedSize(owners) !== rows.length
      )
        unavailable('effective Ammo owner table changed')
      let at = 0
      savedEach(owners, (record, id) => {
        const expected = rows[at++]
        if (!expected || expected[0] !== id || expected[1] !== record)
          unavailable('effective Ammo owner roster changed')
      })
    },
  }
}
export interface RestoreMetadataScope {
  active: boolean
  phase: 'prepared' | 'applied' | 'rolled-back' | 'published' | 'discarded'
  generation: number
  engineRevision: number
  readonly serial: number
  readonly before: State
  readonly next: State
  readonly beforeItems: ReadonlyMap<string, ItemBinding>
  readonly nextItems: ReadonlyMap<string, ItemBinding>
  readonly registration: StagedEntityRegistration
  readonly registry: ReadonlyMap<string, Entity>
  readonly ownership: OwnershipTerrainFlags
}
export interface RestoreWeightProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly scope: WeakRef<RestoreWeightScope>
}
export const savedChanges = new WeakMap<AuthorityAmmoSavedChange, SavedChangeProof>(),
  restoreWeights = new WeakMap<AuthorityAmmoRestoreWeight, RestoreWeightProof>()
export function savedGet<K, V>(map: ReadonlyMap<K, V>, key: K): V | undefined {
  return apply(savedMapGet, map, [key]) as V | undefined
}
export function savedSize<K, V>(map: ReadonlyMap<K, V>): number {
  return apply(savedMapSize, map, []) as number
}
export function savedEach<K, V>(map: ReadonlyMap<K, V>, body: (value: V, key: K) => void): void {
  apply(savedMapEach, map, [body])
}
export function savedRef<T extends object>(ref: WeakRef<T>): T | undefined {
  return apply(savedDeref, ref, []) as T | undefined
}
export function savedFields(value: unknown, names: readonly string[]): object {
  if (
    !value ||
    typeof value !== 'object' ||
    savedProxy(value) ||
    savedArray(value) ||
    (savedProto(value) !== savedObjectPrototype && savedProto(value) !== null) ||
    savedKeys(value).length !== names.length
  )
    unavailable('saved Ammo requires plain own-DATA records')
  for (let i = 0; i < names.length; i++) {
    const descriptor = savedOwn(value, names[i]!)
    if (!descriptor || !savedHas(descriptor, 'value')) unavailable('saved Ammo accessor or missing field')
  }
  return value
}
export function savedField(value: object, key: string): unknown {
  const descriptor = savedOwn(value, key)
  if (!descriptor || !savedHas(descriptor, 'value')) unavailable('saved Ammo field changed')
  return descriptor.value
}
export function savedRows(value: unknown): unknown[] {
  if (
    !value ||
    typeof value !== 'object' ||
    savedProxy(value) ||
    !savedArray(value) ||
    savedProto(value) !== savedArrayPrototype
  )
    unavailable('saved Ammo requires dense native arrays')
  const length = savedOwn(value, 'length')?.value
  if (!savedInteger(length) || length < 0 || length > 200000 || savedKeys(value).length !== length + 1)
    unavailable('invalid saved Ammo array')
  for (let i = 0; i < length; i++)
    if (!savedHas(savedOwn(value, savedString(i)) ?? {}, 'value')) unavailable('sparse or accessor saved Ammo array')
  return value as unknown[]
}
export function savedAt(rows: unknown[], index: number): unknown {
  return savedField(rows, savedString(index))
}
export function savedId(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 2048) unavailable('invalid saved Ammo stable ID')
  return value
}
export function savedAppend<T>(rows: T[], value: T): void {
  savedDefine(rows, rows.length, { value, writable: true, enumerable: true, configurable: true })
}
export function savedImage(value: unknown): SavedImage {
  const root = savedFields(value, ['version', 'quantities', 'caches'])
  if (savedField(root, 'version') !== 1) unavailable('invalid Ammo checkpoint version')
  const quantities = new savedMap<string, Readonly<{ type: OriginalAmmoType; quantity: number }>>(),
    caches = new savedMap<string, readonly CacheValue[]>(),
    qrows = savedRows(savedField(root, 'quantities')),
    crows = savedRows(savedField(root, 'caches'))
  for (let i = 0; i < qrows.length; i++) {
    const row = savedFields(savedAt(qrows, i), ['id', 'type', 'quantity']),
      id = savedId(savedField(row, 'id')),
      type = savedField(row, 'type'),
      quantity = savedField(row, 'quantity')
    if (
      !savedInteger(type) ||
      (type as number) < 0 ||
      (type as number) > 3 ||
      !savedInteger(quantity) ||
      (quantity as number) < 0 ||
      (quantity as number) > 0x7fffffff ||
      apply(savedMapHas, quantities, [id])
    )
      unavailable('invalid or duplicate saved Ammo quantity')
    apply(privateMapSet, quantities, [id, { type: type as OriginalAmmoType, quantity: quantity as number }])
  }
  for (let i = 0; i < crows.length; i++) {
    const row = savedFields(savedAt(crows, i), ['id', 'fields']),
      id = savedId(savedField(row, 'id')),
      fields = savedRows(savedField(row, 'fields')),
      image: CacheValue[] = []
    if (fields.length !== 4 || apply(savedMapHas, caches, [id]))
      unavailable('invalid or duplicate saved Ammo cache actor')
    for (let j = 0; j < 4; j++) {
      const field = savedFields(savedAt(fields, j), ['slot', 'present', 'available', 'value']),
        present = savedField(field, 'present'),
        available = savedField(field, 'available'),
        entry = savedField(field, 'value')
      if (
        savedField(field, 'slot') !== ORIGINAL_AMMO_TYPES[j]!.cacheProperty ||
        typeof present !== 'boolean' ||
        typeof available !== 'boolean' ||
        (entry !== null && (typeof entry !== 'string' || !entry || entry.length > 2048)) ||
        (!available && entry !== null)
      )
        unavailable('invalid saved Ammo literal cache')
      savedAppend(image, { present, available, value: entry as string | null })
    }
    apply(privateMapSet, caches, [id, image])
  }
  return { quantities, caches }
}
export function sameSavedImage(a: SavedImage, b: SavedImage): boolean {
  if (savedSize(a.quantities) !== savedSize(b.quantities) || savedSize(a.caches) !== savedSize(b.caches)) return false
  let same = true
  savedEach(a.quantities, (row, id) => {
    const other = savedGet(b.quantities, id)
    if (!other || other.type !== row.type || other.quantity !== row.quantity) same = false
  })
  savedEach(a.caches, (fields, id) => {
    const other = savedGet(b.caches, id)
    if (!other) {
      same = false
      return
    }
    for (let i = 0; i < 4; i++) if (!sameCache(fields[i]!, other[i]!)) same = false
  })
  return same
}
export function savedSnapshot(image: SavedImage): AmmoSnapshot {
  const quantities: AmmoSnapshot['quantities'][number][] = [],
    caches: AmmoSnapshot['caches'][number][] = []
  savedEach(image.quantities, (row, id) => savedAppend(quantities, { id, type: row.type, quantity: row.quantity }))
  savedEach(image.caches, (rows, id) => {
    const fields: AmmoSnapshot['caches'][number]['fields'][number][] = []
    for (let i = 0; i < 4; i++) {
      const row = rows[i]!
      savedAppend(fields, {
        slot: ORIGINAL_AMMO_TYPES[i]!.cacheProperty,
        present: row.present,
        available: row.available,
        value: row.value,
      })
    }
    savedAppend(caches, { id, fields })
  })
  return { version: 1, quantities, caches }
}

/** Quantity/cache metadata for an explicitly Source-enrolled partition. No
 * constructor call, Source projection or snapshot grants a ranged action. */
