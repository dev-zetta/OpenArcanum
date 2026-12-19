// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager, {
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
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
} from './InventoryOwnership'
import AuthorityItemTransactions, { assertAuthorityItemLifecycleTransactions } from './AuthorityItemTransactions'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityRuntimeReferences, {
  assertAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidate,
  readAuthorityRuntimeReferenceCandidateSelectedMember,
  type AuthorityRuntimeReferenceCandidate,
  type AuthorityRuntimeReferenceRow,
} from './AuthorityRuntimeReferences'
import type OriginalAmmoSource from './OriginalAmmoSource'
import type {
  OriginalAmmoSourceMember,
  OriginalAmmoSourceReading,
  OriginalAmmoPhysicalConstruction,
} from './OriginalAmmoSource'
import type AuthorityItemBirths from './AuthorityItemBirths'
import type AuthorityNpcBirths from './AuthorityNpcBirths'
import type AuthorityOriginalAmmunitionNative from './AuthorityOriginalAmmunitionNative'
import type {
  OriginalAmmoItemBirthMember,
  OriginalAmmoItemBirthMemberReading,
  OriginalPreparingAmmoItemBirthRecord,
  PreparedItemBirthRestore,
} from './AuthorityItemBirths'
import { position } from './AuthorityTypes'
import { authorityMapId } from './AuthorityWorldScope'
import {
  consumeOriginalAmmo,
  transferOriginalAmmo,
  originalAmmoObject,
  originalAmmoQuantity,
  ORIGINAL_AMMO_TYPES,
  type OriginalAmmoReadHost,
  type OriginalAmmunitionHost,
  type OriginalAmmoType,
} from '../trade/OriginalAmmunition'
import type { AuthorityEntity, ItemEntity, OwnWrite } from './AuthorityTypes'

type Slot = (typeof ORIGINAL_AMMO_TYPES)[number]['cacheProperty']
interface CacheValue {
  readonly present: boolean
  readonly available: boolean
  readonly value: string | null
}
interface State {
  readonly quantities: ReadonlyMap<string, number>
  readonly caches: ReadonlyMap<string, ReadonlyMap<Slot, CacheValue>>
}
interface ItemBinding {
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
interface ActorBinding {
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
interface Candidate {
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
interface PreparingAmmoIdentity {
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
interface PreparingAmmoRecord extends PreparingAmmoIdentity {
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
interface ProjectionProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly entity: WeakRef<AuthorityEntity>
  readonly generation: number
}
interface ConstructionProof extends ProjectionProof {
  readonly inventory: object
  readonly value: AuthorityAmmoCopyReading
}
const projections = new WeakMap<AuthorityAmmoSourceProjection, ProjectionProof>(),
  constructions = new WeakMap<AuthorityAmmoCopyConstruction, ConstructionProof>()
const assertDraft = ScriptEngine.prototype.assertDraft,
  captureLease = Manager.prototype.captureEntityAllocation,
  allocationFor = AuthorityRuntimeReferences.prototype.allocationFor,
  destroyItem = AuthorityItemLifecycle.prototype.destroy,
  contribute = AuthorityItemTransactions.prototype.contribute,
  apply = Reflect.apply,
  privateMapSet = Map.prototype.set,
  privateMapDelete = Map.prototype.delete,
  privateWeakSet = WeakMap.prototype.set,
  privateWeakDelete = WeakMap.prototype.delete
function unavailable(message: string): never {
  throw Object.assign(new Error(`Authority Ammo: ${message}`), { code: 'UNSUPPORTED_OPERATION' })
}
type NativeBindingReader = (
  value: unknown,
  owner: AuthorityAmmo,
  ownership: InventoryOwnership,
  manager: Manager,
  engine: ScriptEngine,
  references: AuthorityRuntimeReferences,
) => Readonly<AuthorityAmmoNativeBindings>
interface NativeBindingMethods {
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
let nativeBindingMethods: NativeBindingMethods | undefined
function definingNativeBindingMethods(): NativeBindingMethods {
  if (nativeBindingMethods) return nativeBindingMethods
  const defining = require('./AuthorityOriginalAmmunitionNative') as {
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
interface SourceMethods {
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
let sourceMethods: SourceMethods | undefined
interface BirthReaders {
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
let birthReaders: BirthReaders | undefined
function definingBirthReaders(): BirthReaders {
  if (!birthReaders) {
    const module = require('./AuthorityItemBirths') as {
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
function sourceDefiningMethods(): SourceMethods {
  if (!sourceMethods) {
    // Literal lazy module lookup avoids Host -> Ammo -> AmmoSource -> Host TDZ.
    // The actual private-brand implementation remains shared by every caller.
    const module = require('./OriginalAmmoSource') as { default: { prototype: OriginalAmmoSource } },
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
function ammoQuantityValue(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 0x7fffffff)
    unavailable('quantity is outside the admitted nonnegative int32 profile')
}
function cacheValue(component: NonNullable<AuthorityEntity['critter']>, slot: Slot): CacheValue {
  const value = component[slot]
  if (value !== undefined && value !== null && (typeof value !== 'string' || !value || value.length > 2048))
    unavailable('invalid literal cache reference')
  return Object.freeze({
    present: Object.hasOwn(component, slot),
    available: value !== undefined,
    value: value ?? null,
  })
}
function sameCache(a: CacheValue, b: CacheValue): boolean {
  return a.present === b.present && a.available === b.available && a.value === b.value
}

// Snapshot hint parsing uses only captured own-DATA reads. Its private image
// never passes through a caller iterator, JSON/toJSON, or a semantic provider.
const savedOwn = Object.getOwnPropertyDescriptor,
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
interface SavedImage {
  readonly quantities: Map<string, Readonly<{ type: OriginalAmmoType; quantity: number }>>
  readonly caches: Map<string, readonly CacheValue[]>
}
interface SavedChangeProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly state: WeakRef<State>
  readonly generation: number
  readonly engineRevision: number
  readonly image: SavedImage
  readonly changed: true
}
interface RestoreWeightScope {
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
interface SavedUniverseHeaders {
  readonly universe: GoldOwnershipUniverse
  readonly records: GoldOwnershipUniverse['records']
  readonly retained: GoldOwnershipUniverse['retained']
  readonly owners: GoldOwnershipUniverse['owners']
}
function savedUniverseHeaders(universe: GoldOwnershipUniverse): SavedUniverseHeaders {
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
function savedUniverseHeadersCurrent(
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
function restoreAmmoOwners(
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
interface RestoreMetadataScope {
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
interface RestoreWeightProof {
  readonly owner: WeakRef<AuthorityAmmo>
  readonly scope: WeakRef<RestoreWeightScope>
}
const savedChanges = new WeakMap<AuthorityAmmoSavedChange, SavedChangeProof>(),
  restoreWeights = new WeakMap<AuthorityAmmoRestoreWeight, RestoreWeightProof>()
function savedGet<K, V>(map: ReadonlyMap<K, V>, key: K): V | undefined {
  return apply(savedMapGet, map, [key]) as V | undefined
}
function savedSize<K, V>(map: ReadonlyMap<K, V>): number {
  return apply(savedMapSize, map, []) as number
}
function savedEach<K, V>(map: ReadonlyMap<K, V>, body: (value: V, key: K) => void): void {
  apply(savedMapEach, map, [body])
}
function savedRef<T extends object>(ref: WeakRef<T>): T | undefined {
  return apply(savedDeref, ref, []) as T | undefined
}
function savedFields(value: unknown, names: readonly string[]): object {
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
function savedField(value: object, key: string): unknown {
  const descriptor = savedOwn(value, key)
  if (!descriptor || !savedHas(descriptor, 'value')) unavailable('saved Ammo field changed')
  return descriptor.value
}
function savedRows(value: unknown): unknown[] {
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
function savedAt(rows: unknown[], index: number): unknown {
  return savedField(rows, savedString(index))
}
function savedId(value: unknown): string {
  if (typeof value !== 'string' || !value || value.length > 2048) unavailable('invalid saved Ammo stable ID')
  return value
}
function savedAppend<T>(rows: T[], value: T): void {
  savedDefine(rows, rows.length, { value, writable: true, enumerable: true, configurable: true })
}
function savedImage(value: unknown): SavedImage {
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
function sameSavedImage(a: SavedImage, b: SavedImage): boolean {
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
function savedSnapshot(image: SavedImage): AmmoSnapshot {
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
export default class AuthorityAmmo {
  #closed = false
  #generation = 0
  #restoreWeightSerial = 0
  #items = new Map<string, ItemBinding>()
  #actors = new Map<string, ActorBinding>()
  #itemEntities = new WeakMap<ItemEntity, ItemBinding>()
  #actorEntities = new WeakMap<AuthorityEntity, ActorBinding>()
  readonly #preparingRecords = new WeakMap<ItemEntity, PreparingAmmoIdentity>()
  readonly #restoreRecords = new Map<StagedEntityRegistration, Map<string, PreparingAmmoIdentity>>()
  readonly #drafts = new WeakMap<ScriptTransactionDraft, Candidate>()
  readonly #pending = new Set<Candidate>()
  readonly #restoreMetadata = new Set<WeakRef<RestoreMetadataScope>>()
  #state: State = { quantities: new Map(), caches: new Map() }
  readonly #options: AuthorityAmmoOptions
  #native: Readonly<AuthorityAmmoNativeBindings> | undefined
  #nativeService: AuthorityOriginalAmmunitionNative | null = null
  #bindingNative = false
  constructor(options: AuthorityAmmoOptions) {
    assertAuthorityItemLifecycleTransactions(options.transactions, options.ownership)
    if (
      types.isProxy(options.manager) ||
      !(options.manager instanceof Manager) ||
      types.isProxy(options.engine) ||
      !(options.engine instanceof ScriptEngine) ||
      options.ownership.bindingMap.entityManager !== options.manager ||
      options.transactions.ownership !== options.ownership ||
      options.transactions.factory !== options.manager
    )
      unavailable('same genuine item coordinator/Manager/Script engine required')
    apply(sourceDefiningMethods().bindings, options.source, [options.ownership, options.manager])
    const native = options.native
    this.#options = Object.freeze({
      ...options,
      existingIds: Object.freeze([...options.existingIds]),
      cacheActorIds: Object.freeze([...options.cacheActorIds]),
      native: native
        ? Object.freeze({
            objectType: native.objectType.bind(native),
            pcLeader: native.pcLeader.bind(native),
            weaponAmmoType: native.weaponAmmoType.bind(native),
            weaponAmmoConsumption: native.weaponAmmoConsumption.bind(native),
            containerAmmo: native.containerAmmo.bind(native),
            multiplayerClient: native.multiplayerClient.bind(native),
            invokeInsert: native.invokeInsert.bind(native),
            inventoryChanged: native.inventoryChanged.bind(native),
            ...(native.transferCreated ? { transferCreated: native.transferCreated.bind(native) } : {}),
          })
        : undefined,
    })
    this.#native = this.#options.native
    if (
      new Set(options.existingIds).size !== options.existingIds.length ||
      new Set(options.cacheActorIds).size !== options.cacheActorIds.length
    )
      unavailable('duplicate declared partition')
    const quantities = new Map<string, number>(),
      caches = new Map<string, ReadonlyMap<Slot, CacheValue>>()
    for (const id of options.existingIds) {
      const entity = options.ownership.items.get(id)?.entity
      if (!entity || !entity.ammo) unavailable('declared Ammo is absent from actual Ownership')
      const source = apply(sourceDefiningMethods().capture, options.source, [entity]) as OriginalAmmoSourceMember,
        facts = apply(sourceDefiningMethods().read, options.source, [source, entity]) as OriginalAmmoSourceReading
      ammoQuantityValue(entity.ammo.quantity)
      const reference = apply(allocationFor, options.references, [entity]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      if (!reference || reference.actor !== entity || !reference.row.active || reference.row.type !== 'Ammo')
        unavailable('actual current Reference allocation is unavailable')
      const binding: ItemBinding = {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        item: entity.item,
        ammo: entity.ammo,
        prototypeId: entity.base.prototype,
        type: facts.type,
        source,
        lease: apply(captureLease, options.manager, [entity as unknown as Entity]),
        reference: reference.row,
        active: true,
      }
      this.#items.set(id, binding)
      this.#itemEntities.set(entity, binding)
      quantities.set(id, entity.ammo.quantity)
    }
    for (const id of options.cacheActorIds) {
      const record = options.ownership.owners.get(id),
        entity = record?.entity
      if (
        !entity ||
        !entity.critter ||
        !['Pc', 'Npc'].includes(entity.base.type) ||
        record!.component !== entity.critter
      )
        unavailable('cache actor is not an actual inventory actor')
      const actor = {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        type: entity.base.type,
        prototypeId: entity.base.prototype,
        critter: entity.critter,
        active: true,
        lease: apply(captureLease, options.manager, [entity as unknown as Entity]),
      }
      this.#actors.set(id, actor)
      this.#actorEntities.set(entity, actor)
      caches.set(
        id,
        new Map(ORIGINAL_AMMO_TYPES.map(row => [row.cacheProperty, cacheValue(entity.critter!, row.cacheProperty)])),
      )
    }
    this.#state = { quantities, caches }
    options.ownership.bindAmmoProfile(
      entity => this.reviewAmmo(entity),
      (id, draft) => this.quantity(id, draft),
      (id, holder, draft) => this.#removePhysicalCache(id, holder, draft),
      (entity, draft, universe, savedWeight) => {
        const binding = this.#itemEntities.get(entity)
        if (!binding) {
          const row = this.#preparingRecords.get(entity) ?? unavailable('unbound Ammo weight allocation')
          this.#preparingIdentity(row)
          if (draft && row.draft?.deref() !== draft) unavailable('preparing Ammo has no weight role in this draft')
          const weight = apply(
            sourceDefiningMethods().pendingWeight,
            this.#options.source,
            savedWeight === undefined ? [entity, universe, draft] : [entity, universe, draft, savedWeight],
          ) as number
          this.#preparingIdentity(row)
          return weight
        }
        this.#itemMetadata(binding)
        const weight = apply(
          sourceDefiningMethods().weight,
          this.#options.source,
          savedWeight === undefined
            ? [binding.source, entity, universe, draft]
            : [binding.source, entity, universe, draft, savedWeight],
        ) as number
        this.#itemMetadata(binding)
        return weight
      },
      this,
    )
    this.validateCurrent()
  }
  /** Private lifetime/tuple only; no Source supplier or execution grant. */
  static assertNativeMetadata(owner: unknown, ownership: InventoryOwnership, source: OriginalAmmoSource): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#open()
    if (owner.#options.ownership !== ownership || owner.#options.source !== source)
      unavailable('native Ammo metadata belongs to another Source/world')
  }
  /** One-time genuine Server service activation, after Source/common-world
   * construction. No raw callback object/setter is accepted by this seam. */
  static bindNativeOperations(owner: AuthorityAmmo, operations: AuthorityOriginalAmmunitionNative): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#open()
    if (
      owner.#native ||
      owner.#bindingNative ||
      apply(savedSetSize, owner.#pending, []) ||
      savedSize(owner.#restoreRecords)
    )
      unavailable('native activation requires its fresh quiescent unbound owner')
    const revision = owner.#savedIdle(),
      state = owner.#state,
      generation = owner.#generation,
      options = owner.#options,
      methods = definingNativeBindingMethods()
    // A raw/clone/Proxy service cannot reach Source suppliers. This private
    // tuple proof grants no operation and performs no public Server lookup.
    methods.metadata(operations, owner, options.ownership, options.manager, options.engine, options.references)
    owner.#bindingNative = true
    const close = () => {
      owner.#open()
      if (
        owner.#native ||
        !owner.#bindingNative ||
        owner.#state !== state ||
        owner.#generation !== generation ||
        owner.#savedIdle() !== revision ||
        apply(savedSetSize, owner.#pending, []) ||
        savedSize(owner.#restoreRecords)
      )
        unavailable('native activation state changed during Source review')
    }
    try {
      apply(ownerIdentity, undefined, [owner, options.ownership])
      const bindings = methods.read(
        operations,
        owner,
        options.ownership,
        options.manager,
        options.engine,
        options.references,
      )
      apply(nativeActivationValidate, owner, [])
      close()
      const current = methods.read(
        operations,
        owner,
        options.ownership,
        options.manager,
        options.engine,
        options.references,
      )
      if (current !== bindings) unavailable('native defining service binding changed')
      methods.metadata(operations, owner, options.ownership, options.manager, options.engine, options.references)
      close()
      owner.#native = bindings
      owner.#nativeService = operations
    } finally {
      owner.#bindingNative = false
    }
  }
  #open(): void {
    if (this.#closed) unavailable('disposed owner')
  }
  #item(id: string): ItemBinding {
    this.#open()
    return this.#items.get(id) ?? unavailable('Ammo allocation is outside the enrolled partition')
  }
  #actorId(id: string): string {
    if (id === this.#options.ownership.actor.id) return this.#options.ownership.actor.sourcePath
    let sourceId = id
    apply(savedMapEach, this.#actors, [
      (binding: ActorBinding) => {
        if (binding.runtimeId === id) sourceId = binding.id
      },
    ])
    return sourceId
  }
  #restoreItemMetadata(binding: ItemBinding): boolean {
    let allowed = false
    apply(savedSetEach, this.#restoreMetadata, [
      (reference: WeakRef<RestoreMetadataScope>) => {
        const scope = savedRef(reference)
        if (!scope) {
          apply(savedSetDelete, this.#restoreMetadata, [reference])
          return
        }
        if (
          allowed ||
          !scope.active ||
          (scope.phase !== 'prepared' && scope.phase !== 'rolled-back') ||
          scope.serial !== this.#restoreWeightSerial ||
          scope.before !== this.#state ||
          scope.generation !== this.#generation ||
          savedGet(scope.beforeItems, binding.id) !== binding
        )
          return
        const next = savedGet(scope.nextItems, binding.id)
        if (!binding.active || !next || next.entity !== binding.entity || next.active) return
        if (this.#savedIdle() !== scope.engineRevision) return
        const registration = readManagerNativeRegistration(this.#options.manager, scope.registration, scope.registry)
        if (
          registration.completion !== 'open' ||
          (registration.phase !== 'applied' && registration.phase !== 'published') ||
          (this.#options.manager.entities as unknown) !== scope.registry
        )
          return
        assertManagerNativeRegistrationEntity(
          this.#options.manager,
          scope.registration,
          scope.registry,
          binding.entity as unknown as Entity,
        )
        const membership = readInventoryOwnershipRestoreItemMembership(
          scope.ownership,
          this.#options.ownership,
          this.#options.manager,
          scope.registry,
          binding.entity,
        )
        if (membership.phase !== 'after' || !membership.before || membership.after) return
        if (
          !scope.active ||
          scope.before !== this.#state ||
          scope.generation !== this.#generation ||
          scope.serial !== this.#restoreWeightSerial ||
          this.#savedIdle() !== scope.engineRevision
        )
          unavailable('Ammo restore metadata scope changed')
        allowed = true
      },
    ])
    return allowed
  }
  #itemIdentity(binding: ItemBinding, restoreMetadata = false): void {
    this.#open()
    const entity = binding.entity
    let mixed = false
    if (
      (binding.lease ? !binding.lease.isCurrent() : !binding.registration) ||
      entity.id !== binding.runtimeId ||
      entity.sourcePath !== binding.id ||
      entity.base !== binding.base ||
      entity.item !== binding.item ||
      !entity.ammo ||
      entity.ammo !== binding.ammo ||
      entity.base.type !== 'Ammo' ||
      entity.base.prototype !== binding.prototypeId ||
      entity.ammo.type !== binding.type ||
      (binding.active &&
        this.#options.ownership.items.get(binding.id)?.entity !== entity &&
        !(mixed = restoreMetadata && this.#restoreItemMetadata(binding)))
    )
      unavailable('Ammo incarnation/component/subtype changed')
    if (!binding.lease && binding.registration)
      assertManagerNativeRegistrationEntity(
        this.#options.manager,
        binding.registration,
        binding.registration.entityRegistry,
        entity as unknown as Entity,
      )
    // Identity-only owner read. Calling the Source member here would recurse
    // when ItemBirths/Source itself asks for this quantity projection.
    apply(sourceDefiningMethods().alive, this.#options.source, [])
    if (mixed && !this.#restoreItemMetadata(binding))
      unavailable('Ammo restore metadata membership expired during Source identity read')
  }
  #actorIdentity(binding: ActorBinding): void {
    this.#open()
    const entity = binding.entity
    apply(sourceDefiningMethods().alive, this.#options.source, [])
    if (
      (binding.lease ? !binding.lease.isCurrent() : !binding.registration) ||
      entity.id !== binding.runtimeId ||
      entity.sourcePath !== binding.id ||
      entity.base !== binding.base ||
      entity.base.type !== binding.type ||
      entity.base.prototype !== binding.prototypeId ||
      entity.critter !== binding.critter ||
      (binding.active && this.#options.ownership.owners.get(binding.id)?.component !== binding.critter)
    )
      unavailable('cache actor incarnation changed')
    if (!binding.lease && binding.registration)
      assertManagerNativeRegistrationEntity(
        this.#options.manager,
        binding.registration,
        binding.registration.entityRegistry,
        entity as unknown as Entity,
      )
  }
  #reference(binding: ItemBinding): void {
    const before = binding.reference
    if (!binding.active || !before) unavailable('Ammo is not joined to the current active Reference world')
    const current = apply(allocationFor, this.#options.references, [binding.entity]) as ReturnType<
      AuthorityRuntimeReferences['allocationFor']
    >
    if (
      !current ||
      !current.row.active ||
      current.actor !== binding.entity ||
      current.row.key !== before.key ||
      current.row.incarnation !== before.incarnation ||
      current.row.handle.low !== before.handle.low ||
      current.row.handle.high !== before.handle.high
    )
      unavailable('inactive future, freed or reused cached Ammo allocation')
    // Destroyed is intentionally not checked: the native quantity field reader
    // can still read a destroyed allocation while that incarnation exists.
  }
  reviewAmmo(entity: ItemEntity): boolean {
    const binding = this.#itemEntities.get(entity)
    if (!binding) {
      const pending = this.#preparingRecords.get(entity)
      if (!pending) return false
      this.#preparingIdentity(pending)
      return entity.ammo!.quantity === pending.constructionQuantity
    }
    // Ownership's source census can run while a saved-world undo has restored
    // Ammo metadata but has not restored the item table yet. This remains the
    // exact idle, owner-minted retirement scope used by read-only projections.
    // Native quantity/cache operations retain their strict identity + Reference
    // checks and cannot execute through this metadata review.
    this.#itemIdentity(binding, true)
    return entity.ammo!.quantity === this.#state.quantities.get(binding.id)
  }
  #itemMetadata(binding: ItemBinding, restoreMetadata = false): void {
    this.#itemIdentity(binding, restoreMetadata)
    if (binding.ammo.quantity !== this.#state.quantities.get(binding.id))
      unavailable('quantity changed without an Ammo participant')
  }
  #actorMetadata(binding: ActorBinding): void {
    this.#actorIdentity(binding)
    const fields = this.#state.caches.get(binding.id) ?? unavailable('cache state omitted')
    for (const row of ORIGINAL_AMMO_TYPES)
      if (!sameCache(fields.get(row.cacheProperty)!, cacheValue(binding.critter, row.cacheProperty)))
        unavailable('cache changed without an Ammo participant')
  }
  #metadata(): void {
    this.#open()
    for (const binding of this.#items.values()) this.#itemMetadata(binding)
    for (const binding of this.#actors.values()) this.#actorMetadata(binding)
  }
  validateCurrent(): void {
    this.#metadata()
    for (const binding of this.#items.values()) {
      if (!binding.active) continue
      apply(sourceDefiningMethods().review, this.#options.source, [binding.source, binding.entity])
      this.#itemIdentity(binding)
      this.#reference(binding)
    }
    this.#options.ownership.validateCurrent()
    this.#metadata()
  }
  #draft(draft: ScriptTransactionDraft): void {
    this.#open()
    apply(assertDraft, this.#options.engine, [draft])
  }
  #metadataDraft(draft: ScriptTransactionDraft): Candidate | undefined {
    this.#open()
    const candidate = this.#drafts.get(draft)
    if (!candidate) {
      this.#draft(draft)
      return undefined
    }
    if (
      !this.#pending.has(candidate) ||
      !candidate.metadataStates.has(this.#state) ||
      !['collecting', 'prepared', 'applied', 'rolled-back'].includes(candidate.phase)
    )
      unavailable('draft quantity metadata was superseded')
    // An actual prepared quantity view is read-only after ScriptEngine revokes
    // execution. Every native operation still calls #draft / #readPending.
    return candidate
  }
  #preparingIdentity(row: PreparingAmmoIdentity): void {
    this.#open()
    apply(sourceDefiningMethods().alive, this.#options.source, [])
    const entity = row.entity
    if (
      entity.id !== row.runtimeId ||
      entity.sourcePath !== row.id ||
      entity.base !== row.base ||
      entity.item !== row.item ||
      entity.ammo !== row.ammo ||
      !entity.ammo ||
      entity.base.type !== 'Ammo' ||
      entity.base.prototype !== row.prototypeId ||
      entity.ammo.type !== row.type
    )
      unavailable('preparing Ammo component/incarnation changed')
    if (row.registration) {
      const registration = readManagerNativeRegistration(
        this.#options.manager,
        row.registration,
        row.registration.entityRegistry,
      )
      if (registration.completion !== 'open') unavailable('preparing registration is closed')
      assertManagerNativeRegistrationEntity(
        this.#options.manager,
        row.registration,
        row.registration.entityRegistry,
        entity as unknown as Entity,
      )
    } else {
      const draft = row.draft?.deref(),
        candidate = draft && this.#drafts.get(draft),
        pending = row as PreparingAmmoRecord
      if (
        !draft ||
        !candidate ||
        !this.#pending.has(candidate) ||
        candidate.births.get(row.id) !== row ||
        !['collecting', 'prepared', 'applied', 'rolled-back'].includes(candidate.phase)
      )
        unavailable('preparing draft metadata expired')
      // Finalization revokes Script execution before contributor preflight/seal.
      // This is only the actual producer Scope/Witness metadata role. Native
      // methods still enter #readPending, which requires the engine's active draft.
      definingBirthReaders().metadata(pending.member, pending.births, this.#options.ownership, row.entity, draft)
    }
  }
  #readPending(row: PreparingAmmoRecord, draft: ScriptTransactionDraft): void {
    this.#draft(draft)
    if (row.draft?.deref() !== draft || row.registration)
      unavailable('actual unsealed Ammo birth in this draft required')
    this.#preparingIdentity(row)
    definingBirthReaders().pending(row.member, row.births, this.#options.ownership, row.entity, draft)
    this.#preparingIdentity(row)
  }
  #prepareBirthRecord(
    births: AuthorityItemBirths,
    entity: ItemEntity,
    member: OriginalAmmoItemBirthMember | OriginalPreparingAmmoItemBirthRecord,
    context: ScriptTransactionDraft | StagedEntityRegistration,
    restore: boolean,
  ): void {
    this.#open()
    if (this.#options.itemBirths !== births) unavailable('normal Ammo construction belongs to another birth producer')
    const facts = restore
      ? definingBirthReaders().preparing(
          member as OriginalPreparingAmmoItemBirthRecord,
          births,
          this.#options.ownership,
          entity,
          context as StagedEntityRegistration,
        )
      : definingBirthReaders().pending(
          member as OriginalAmmoItemBirthMember,
          births,
          this.#options.ownership,
          entity,
          context as ScriptTransactionDraft,
        )
    const raw = facts.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
      type = raw?.type
    if (
      !entity.ammo ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      facts.declaration.type !== 'Ammo' ||
      facts.declaration.id !== entity.id ||
      facts.declaration.id !== entity.sourcePath ||
      facts.template.prototypeId !== entity.base.prototype ||
      raw.quantity !== facts.constructionQuantity ||
      entity.ammo.type !== type
    )
      unavailable('actual Ammo construction facts required before record mint')
    ammoQuantityValue(facts.constructionQuantity)
    const existing = this.#itemEntities.get(entity)
    if (existing) {
      this.#itemMetadata(existing)
      if (restore) return // final restore adoption authenticates the new sealed universe later
      if (existing.active) unavailable('a live Ammo allocation cannot be re-created')
      const before = apply(sourceDefiningMethods().read, this.#options.source, [
          existing.source,
          entity,
        ]) as OriginalAmmoSourceReading,
        physical = apply(sourceDefiningMethods().physical, this.#options.source, [
          existing.source,
          entity,
        ]) as OriginalAmmoPhysicalConstruction
      if (
        before.sourceId !== facts.declaration.id ||
        before.prototypeId !== facts.template.prototypeId ||
        before.type !== type ||
        before.initialQuantity !== facts.constructionQuantity ||
        before.raw !== facts.sourceRaw ||
        physical.map !== facts.constructionMap ||
        physical.raw !== facts.sourceRaw
      )
        unavailable('retained Ammo replay changed genuine construction')
    }
    if (entity.ammo.quantity !== facts.constructionQuantity)
      unavailable('staged quantity differs from genuine construction')
    const row: PreparingAmmoIdentity = {
      entity,
      id: entity.sourcePath,
      runtimeId: entity.id,
      base: entity.base,
      item: entity.item,
      ammo: entity.ammo,
      prototypeId: entity.base.prototype,
      type: type as OriginalAmmoType,
      constructionQuantity: facts.constructionQuantity,
      physical: Object.freeze({ map: facts.constructionMap, raw: facts.sourceRaw }),
      ...(restore
        ? { registration: context as StagedEntityRegistration }
        : { draft: new WeakRef(context as ScriptTransactionDraft) }),
    }
    let enrolled: PreparingAmmoIdentity = row
    if (restore) {
      const registration = context as StagedEntityRegistration
      assertManagerNativeRegistrationEntity(
        this.#options.manager,
        registration,
        registration.entityRegistry,
        entity as unknown as Entity,
      )
      let rows = this.#restoreRecords.get(registration)
      if (!rows) this.#restoreRecords.set(registration, (rows = new Map()))
      rows.set(row.id, row)
    } else {
      const draft = context as ScriptTransactionDraft
      this.#draft(draft)
      const candidate = this.#candidate(draft)
      if (existing) candidate.replaced.set(row.id, existing)
      const pending: PreparingAmmoRecord = { ...row, births, member: member as OriginalAmmoItemBirthMember }
      enrolled = pending
      candidate.births.set(row.id, pending)
      candidate.quantities.set(row.id, row.constructionQuantity)
    }
    this.#preparingRecords.set(entity, enrolled)
    this.#preparingIdentity(enrolled)
  }
  #candidate(draft: ScriptTransactionDraft): Candidate {
    this.#draft(draft)
    let candidate = this.#drafts.get(draft)
    if (candidate) {
      if (candidate.phase !== 'collecting') unavailable('draft is already sealed')
      return candidate
    }
    this.validateCurrent()
    const quantities = new Map(this.#state.quantities),
      caches = new Map(this.#state.caches),
      next = { quantities, caches }
    candidate = {
      draft: new WeakRef(draft),
      before: this.#state,
      next,
      quantities,
      caches,
      cacheWrites: new Map(),
      births: new Map(),
      added: new Map(),
      replaced: new Map(),
      metadataStates: new WeakSet([this.#state, next]),
      phase: 'collecting',
    }
    this.#drafts.set(draft, candidate)
    this.#pending.add(candidate)
    const pending = candidate
    apply(contribute, this.#options.transactions, [
      draft,
      {
        allocations: () => [],
        preflight: () => {
          this.validateCurrent()
          if (this.#state !== pending.before) unavailable('draft before state changed')
        },
        seal: (registration: StagedEntityRegistration) => {
          const proof = readManagerNativeRegistration(this.#options.manager, registration, registration.entityRegistry)
          if (proof.phase !== 'prepared' || proof.completion !== 'open')
            unavailable('actual prepared native registration required')
          for (const binding of this.#items.values())
            assertManagerNativeRegistrationEntity(
              this.#options.manager,
              registration,
              registration.entityRegistry,
              binding.entity as unknown as Entity,
            )
          for (const pendingBirth of pending.births.values()) {
            assertManagerNativeRegistrationEntity(
              this.#options.manager,
              registration,
              registration.entityRegistry,
              pendingBirth.entity as unknown as Entity,
            )
            definingBirthReaders().sealed(
              pendingBirth.member,
              pendingBirth.births,
              this.#options.ownership,
              pendingBirth.entity,
              registration,
            )
            pendingBirth.registration = registration
            const source = apply(sourceDefiningMethods().captureBirth, this.#options.source, [
              pendingBirth.entity,
              pendingBirth.births,
              pendingBirth.member,
              registration,
            ]) as OriginalAmmoSourceMember
            pending.added.set(pendingBirth.id, {
              entity: pendingBirth.entity,
              id: pendingBirth.id,
              runtimeId: pendingBirth.runtimeId,
              base: pendingBirth.base,
              item: pendingBirth.item,
              ammo: pendingBirth.ammo,
              prototypeId: pendingBirth.prototypeId,
              type: pendingBirth.type,
              source,
              registration,
              active: true,
              provenance: 'normal',
            })
          }
          if (
            [...pending.quantities].some(([id, value]) => pending.before.quantities.get(id) !== value) ||
            [...pending.caches].some(([id, fields]) =>
              ORIGINAL_AMMO_TYPES.some(
                row =>
                  !sameCache(fields.get(row.cacheProperty)!, pending.before.caches.get(id)!.get(row.cacheProperty)!),
              ),
            )
          )
            this.#options.ownership.markAmmoInventoryChanged(draft)
          pending.registration = registration
          pending.phase = 'prepared'
          pending.metadata = this.#prepareMetadata(pending)
          return pending.metadata
        },
        // The coordinator has installed physical state and all metadata here,
        // but the outer Source/Reference world may still be mixed. Full Source
        // validation is required again after that real world participant joins.
        validateCurrent: () => this.#metadata(),
        publish: () => {
          try {
            for (const binding of pending.added.values())
              apply(sourceDefiningMethods().publishBirth, this.#options.source, [binding.source, binding.entity])
          } finally {
            pending.phase = 'published'
            this.#pending.delete(pending)
            for (const row of pending.births.values())
              if (this.#preparingRecords.get(row.entity) === row) this.#preparingRecords.delete(row.entity)
          }
        },
        discard: () => {
          if (pending.phase === 'applied') unavailable('applied metadata cannot be discarded')
          pending.phase = 'discarded'
          this.#pending.delete(pending)
          for (const row of pending.births.values())
            if (this.#preparingRecords.get(row.entity) === row) this.#preparingRecords.delete(row.entity)
        },
      },
    ])
    return candidate
  }
  #prepareMetadata(candidate: Candidate): OwnershipTransaction {
    const writes: OwnWrite[] = []
    for (const [id, value] of candidate.quantities) {
      ammoQuantityValue(value)
      const binding = this.#items.get(id) ?? candidate.added.get(id) ?? unavailable('unbound metadata quantity')
      writes.push([binding.ammo, 'quantity', value])
    }
    for (const [id, fields] of candidate.caches) {
      const actor = this.#actors.get(id) ?? unavailable('unknown cache actor')
      for (const row of ORIGINAL_AMMO_TYPES) {
        const before = candidate.before.caches.get(id)!.get(row.cacheProperty)!,
          next = fields.get(row.cacheProperty)!
        if (candidate.cacheWrites.get(id)?.has(row.cacheProperty) || !sameCache(before, next)) {
          if (!before.present || !before.available || !next.present || !next.available)
            unavailable('cache descriptor creation/removal is outside the current write facet')
          writes.push([actor.critter, row.cacheProperty, next.value])
        }
      }
    }
    const checkIdentities = () => {
      for (const binding of this.#items.values()) this.#itemIdentity(binding)
      for (const binding of this.#actors.values()) this.#actorIdentity(binding)
      for (const row of candidate.births.values()) this.#preparingIdentity(row)
    }
    const exact = prepareExactWrites(writes, checkIdentities, checkIdentities)
    return {
      preflight: after => {
        if (this.#state !== (after ? candidate.next : candidate.before)) unavailable('metadata phase was superseded')
        exact.preflight(after)
      },
      apply: () => {
        if (!['prepared', 'rolled-back'].includes(candidate.phase) || this.#state !== candidate.before)
          unavailable('metadata apply phase changed')
        // Acquire genuine leases before any quantity writes. After exact.apply
        // returns, promotion contains no provider calls or replaceable dispatch.
        for (const binding of candidate.added.values())
          binding.lease = apply(captureLease, this.#options.manager, [binding.entity as unknown as Entity])
        exact.apply()
        this.#state = candidate.next
        for (const binding of candidate.added.values()) {
          apply(privateMapSet, this.#items, [binding.id, binding])
          apply(privateWeakSet, this.#itemEntities, [binding.entity, binding])
        }
        candidate.phase = 'applied'
        this.#generation++
      },
      rollback: () => {
        if (candidate.phase !== 'applied') return
        if (this.#state !== candidate.next) unavailable('metadata rollback phase changed')
        exact.rollback()
        this.#state = candidate.before
        for (const binding of candidate.added.values()) {
          const before = candidate.replaced.get(binding.id)
          if (this.#items.get(binding.id) === binding) {
            if (before) apply(privateMapSet, this.#items, [binding.id, before])
            else apply(privateMapDelete, this.#items, [binding.id])
          }
          if (this.#itemEntities.get(binding.entity) === binding) {
            if (before) apply(privateWeakSet, this.#itemEntities, [binding.entity, before])
            else apply(privateWeakDelete, this.#itemEntities, [binding.entity])
          }
          binding.lease = undefined
          binding.reference = undefined
        }
        candidate.phase = 'rolled-back'
        this.#generation++
      },
    }
  }
  quantity(id: string, draft?: ScriptTransactionDraft): number {
    const pending = draft ? this.#drafts.get(draft)?.births.get(id) : undefined
    if (pending) {
      this.#draft(draft!)
      this.#readPending(pending, draft!)
      const value = this.#drafts.get(draft!)!.quantities.get(id)
      ammoQuantityValue(value)
      return value
    }
    const binding = this.#item(id)
    this.#itemMetadata(binding)
    if (draft) this.#draft(draft)
    this.#observe(
      () => this.#reference(binding),
      () => {
        this.#itemMetadata(binding)
        if (draft) this.#draft(draft)
      },
    )
    const value = (draft ? this.#drafts.get(draft)?.quantities : undefined)?.get(id) ?? this.#state.quantities.get(id)
    ammoQuantityValue(value)
    return value
  }
  #setQuantity(id: string, value: number, draft: ScriptTransactionDraft): void {
    ammoQuantityValue(value)
    const pending = this.#drafts.get(draft)?.births.get(id)
    if (pending) this.#readPending(pending, draft)
    else {
      const binding = this.#item(id)
      if (!binding.active) unavailable('inactive future Ammo cannot be mutated')
      this.#itemIdentity(binding)
    }
    this.#candidate(draft).quantities.set(id, value)
  }
  cachedAmmo(id: string, type: OriginalAmmoType, draft?: ScriptTransactionDraft): string | null {
    id = this.#actorId(id)
    const actor = this.#actors.get(id) ?? unavailable('unknown cached actor')
    this.#actorMetadata(actor)
    if (!actor.active) unavailable('inactive future actor has no native cache-read role')
    if (draft) this.#draft(draft)
    const slot = ORIGINAL_AMMO_TYPES[type]?.cacheProperty ?? unavailable('unsupported cache selector'),
      candidate = draft ? this.#drafts.get(draft) : undefined,
      value = (candidate?.caches ?? this.#state.caches).get(id)?.get(slot) ?? unavailable('missing cache selector')
    if (!value.available) unavailable('original cache field was unavailable')
    if (value.value !== null) {
      const pending = draft ? this.#drafts.get(draft)?.births.get(value.value) : undefined
      if (pending) {
        this.#readPending(pending, draft!)
        this.#actorMetadata(actor)
        return value.value
      }
      const item = this.#item(value.value)
      this.#itemMetadata(item)
      this.#observe(
        () => this.#reference(item),
        () => {
          this.#itemMetadata(item)
          this.#actorMetadata(actor)
          if (draft) this.#draft(draft)
        },
      )
    }
    return value.value
  }
  #removePhysicalCache(itemId: string, holderId: string | null, draft: ScriptTransactionDraft): void {
    if (holderId === null) return
    const id = this.#actorId(holderId),
      actor = this.#actors.get(id)
    if (!actor) {
      const holder = this.#options.ownership.inventoryOwnerRecord(holderId, draft)
      if (holder && ['Pc', 'Npc'].includes(holder.entity.base.type))
        unavailable('physical cache holder is outside the admitted actor partition')
      return
    }
    const pending = this.#drafts.get(draft)?.births.get(itemId),
      item = pending ? (this.#readPending(pending, draft), pending) : this.#item(itemId),
      view = this.#options.ownership.itemView(itemId, draft)
    if (!view || view.entity !== item.entity || view.parent !== holderId)
      unavailable('cache removal is not for the actual physical holder')
    if (pending) this.#readPending(pending, draft)
    else this.#itemIdentity(item as ItemBinding)
    this.#actorIdentity(actor)
    const slot = ORIGINAL_AMMO_TYPES[item.type].cacheProperty,
      candidate = this.#candidate(draft),
      before = candidate.caches.get(id)!,
      next = new Map(before),
      value = before.get(slot)!
    if (!value.present || !value.available) unavailable('native null-write field basis is unavailable for this holder')
    // Native selects the removed Ammo subtype's field, not whichever field
    // happens to point at this pile. It clears even a null or different pile.
    next.set(slot, Object.freeze({ present: true, available: true, value: null }))
    let writes = candidate.cacheWrites.get(id)
    if (!writes) candidate.cacheWrites.set(id, (writes = new Set()))
    writes.add(slot)
    candidate.caches.set(id, next)
  }
  #observe<T>(body: () => T, close: () => void): T {
    let result: T | undefined,
      failed = false,
      fault: unknown
    try {
      result = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      close()
    } catch (close) {
      if (failed) throw new AggregateError([fault, close], 'Ammo provider and current-world close failed')
      throw close
    }
    if (failed) throw fault
    return result as T
  }
  #provider<T>(draft: ScriptTransactionDraft, body: () => T, close: () => void): T {
    this.#draft(draft)
    return this.#observe(body, () => {
      this.#draft(draft)
      close()
    })
  }
  #host(draft: ScriptTransactionDraft, invocation?: Readonly<ScriptInvocation>): OriginalAmmunitionHost {
    this.#draft(draft)
    const native =
      this.#native ?? unavailable('original Ammo native execution capability is not bound for this profile')
    const actualInvocation = () => invocation ?? unavailable('native mutation requires the actual Script invocation')
    const state = this.#state,
      generation = this.#generation,
      items = new Set<ItemBinding>(),
      pendingItems = new Set<PreparingAmmoRecord>(),
      actors = new Set<ActorBinding>()
    const close = () => {
      this.#open()
      if (this.#state !== state || this.#generation !== generation)
        unavailable('native operation world/state was replaced')
      for (const item of items) this.#itemMetadata(item)
      for (const item of pendingItems) this.#readPending(item, draft)
      for (const actor of actors) this.#actorMetadata(actor)
    }
    const selectedItem = (id: string) => {
      const pending = this.#drafts.get(draft)?.births.get(id)
      if (pending) {
        this.#readPending(pending, draft)
        pendingItems.add(pending)
        return null
      }
      const item = this.#item(id)
      items.add(item)
      return item
    }
    return {
      guard: body =>
        draft.guard(() => {
          this.#draft(draft)
          return this.#observe(body, () => {
            this.#draft(draft)
            close()
          })
        }),
      objectType: id =>
        this.#items.has(id)
          ? (this.#itemIdentity(this.#item(id)), items.add(this.#item(id)), 'Ammo')
          : this.#drafts.get(draft)?.births.has(id)
            ? (selectedItem(id), 'Ammo')
            : this.#provider(draft, () => native.objectType(id, draft), close),
      pcLeader: id => this.#provider(draft, () => native.pcLeader(id, draft), close),
      weaponAmmoType: id => this.#provider(draft, () => native.weaponAmmoType(id, draft), close),
      weaponAmmoConsumption: id => this.#provider(draft, () => native.weaponAmmoConsumption(id, draft), close),
      cachedAmmo: (id, type) => {
        const actor = this.#actors.get(this.#actorId(id)) ?? unavailable('unknown cached actor')
        actors.add(actor)
        const value = this.cachedAmmo(id, type, draft)
        if (value !== null) selectedItem(value)
        return value
      },
      containerAmmo: (id, type) => this.#provider(draft, () => native.containerAmmo(id, type, draft), close),
      quantity: id => {
        selectedItem(id)
        return this.quantity(id, draft)
      },
      setQuantity: (id, value) => {
        selectedItem(id)
        this.#setQuantity(id, value, draft)
      },
      multiplayerClient: () => this.#provider(draft, () => native.multiplayerClient(draft), close),
      invokeInsert: request =>
        this.#provider(draft, () => native.invokeInsert(request, draft, actualInvocation()), close),
      destroy: id => {
        selectedItem(id)
        return this.#provider(
          draft,
          () => apply(destroyItem, this.#options.lifecycle, [id, draft, actualInvocation()]),
          close,
        )
      },
      createAmmo: (quantity, type, recipientId) => {
        const births = this.#options.itemBirths,
          recipient = this.#options.ownership.inventoryOwnerRecord(recipientId, draft)
        if (!births || !recipient) unavailable('actual Ammo birth owner and current recipient required')
        const actor = recipient.entity,
          scriptId = actor === this.#options.ownership.actor ? actor.id : actor.sourcePath,
          pose = draft.stationaryObjectPose(scriptId),
          mapId = authorityMapId(actor.map),
          at = position(actor)
        if (!mapId || pose.mapId !== mapId || pose.location[0] !== at[0] || pose.location[1] !== at[1])
          unavailable('Ammo creation requires the current stationary recipient pose')
        if (actor === this.#options.ownership.actor && actor.sourcePath !== scriptId) {
          const alias = draft.stationaryObjectPose(actor.sourcePath)
          if (
            alias.mapId !== pose.mapId ||
            alias.location[0] !== pose.location[0] ||
            alias.location[1] !== pose.location[1]
          )
            unavailable('Ammo creation recipient aliases have different draft poses')
        }
        const id = births.createAmmo(
            ORIGINAL_AMMO_TYPES[type].prototype,
            quantity,
            mapId,
            [pose.location[0], pose.location[1]],
            draft,
          ),
          pending = births.pendingAmmoBirth(id, draft),
          row = this.#drafts.get(draft)?.births.get(id)
        if (
          !row ||
          row.entity !== pending.entity ||
          row.births !== births ||
          row.type !== type ||
          row.constructionQuantity !== quantity
        )
          unavailable('actual pre-record Ammo enrollment did not run')
        this.#readPending(row, draft)
        return id
      },
      transferCreated: (id, recipientId) => {
        if (!native.transferCreated) unavailable('native Ammo whole-transfer adapter is unavailable')
        return this.#provider(draft, () => native.transferCreated!(id, recipientId, draft, actualInvocation()), close)
      },
      inventoryChanged: id => this.#provider(draft, () => native.inventoryChanged(id, draft), close),
    }
  }
  /** Only the genuine late-bound runtime owns this activity bracket. It
   * begins before #host/Source reads and lasts through the entire kernel and
   * its independent Owner closes; constructor-native fixtures stay unchanged. */
  #nativeOperation<T>(draft: ScriptTransactionDraft, body: () => T): T {
    const service = this.#nativeService
    return service ? definingNativeBindingMethods().operation(service, this, draft, body) : body()
  }
  /** Read-only native refusal/exemption paths need no Script invocation. Reached
   * mutation hooks still demand their actual invocation in #host. */
  consume(
    weaponId: string | null,
    actorId: string,
    count: number,
    destroyAll: boolean,
    draft: ScriptTransactionDraft,
    invocation?: Readonly<ScriptInvocation>,
  ): boolean {
    return this.#nativeOperation(draft, () =>
      consumeOriginalAmmo(this.#host(draft, invocation), weaponId, actorId, count, destroyAll),
    )
  }
  transfer(
    fromId: string | null,
    toId: string | null,
    count: number,
    type: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    explicitId: string | null = null,
  ): ReturnType<typeof transferOriginalAmmo> {
    return this.#nativeOperation(draft, () =>
      transferOriginalAmmo(this.#host(draft, invocation), fromId, toId, count, type, explicitId),
    )
  }
  amount(id: string, type: number, draft: ScriptTransactionDraft): number {
    return this.#nativeOperation(draft, () => draft.guard(() => originalAmmoQuantity(this.#host(draft), id, type)))
  }
  readObject(
    id: string,
    type: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): string | null {
    return this.#nativeOperation(draft, () =>
      draft.guard(() => originalAmmoObject(this.#host(draft, invocation), id, type)),
    )
  }
  readQuantity(
    id: string,
    type: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): number {
    return this.#nativeOperation(draft, () =>
      draft.guard(() => originalAmmoQuantity(this.#host(draft, invocation), id, type)),
    )
  }
  sourceProjection(entity: AuthorityEntity): AuthorityAmmoSourceProjection | null {
    this.#open()
    const item = this.#itemEntities.get(entity as ItemEntity),
      actor = this.#actorEntities.get(entity)
    if (!item && !actor) return null
    if (item) this.#itemMetadata(item, true)
    if (actor) this.#actorMetadata(actor)
    const token: AuthorityAmmoSourceProjection = Object.freeze({
      profile: 'authority-ammo-source-projection-v1',
      version: 1,
    })
    projections.set(token, { owner: new WeakRef(this), entity: new WeakRef(entity), generation: this.#generation })
    return token
  }
  readSourceProjection(token: AuthorityAmmoSourceProjection, entity: AuthorityEntity): AuthorityAmmoSourceReading {
    const proof = token && typeof token === 'object' ? projections.get(token) : undefined
    if (
      !proof ||
      proof.owner.deref() !== this ||
      proof.entity.deref() !== entity ||
      proof.generation !== this.#generation
    )
      unavailable('expired or foreign source projection')
    const item = this.#itemEntities.get(entity as ItemEntity)
    if (item) {
      this.#itemMetadata(item, true)
      return Object.freeze({
        source: apply(sourceDefiningMethods().read, this.#options.source, [
          item.source,
          item.entity,
        ]) as OriginalAmmoSourceReading,
        quantity: this.#state.quantities.get(item.id)!,
      })
    }
    const actor = this.#actorEntities.get(entity)
    if (!actor) unavailable('source projection allocation changed')
    this.#actorMetadata(actor)
    return Object.freeze({
      caches: Object.freeze(
        ORIGINAL_AMMO_TYPES.map(row =>
          Object.freeze({ slot: row.cacheProperty, ...this.#state.caches.get(actor.id)!.get(row.cacheProperty)! }),
        ),
      ),
    })
  }
  static readOwnerIdentity(owner: unknown, ownership: InventoryOwnership): void {
    if (
      !owner ||
      typeof owner !== 'object' ||
      types.isProxy(owner) ||
      !(#state in owner) ||
      owner.#options.ownership !== ownership
    )
      unavailable('actual same-world Ammo owner required')
    owner.#open()
    apply(sourceDefiningMethods().alive, owner.#options.source, [])
  }
  static readItemProjection(
    owner: AuthorityAmmo,
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ quantity: number; type: OriginalAmmoType }> | null {
    if (!owner || typeof owner !== 'object' || types.isProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#open()
    if (draft) owner.#metadataDraft(draft)
    const binding = owner.#itemEntities.get(entity)
    if (!binding) {
      const row = owner.#preparingRecords.get(entity)
      if (!row) return null
      if (draft && row.draft?.deref() !== draft) unavailable('preparing metadata has no role in this Script draft')
      owner.#preparingIdentity(row)
      if (entity.ammo!.quantity !== row.constructionQuantity) unavailable('pre-record construction quantity changed')
      const quantity =
        draft && row.draft?.deref() === draft
          ? (owner.#drafts.get(draft)?.quantities.get(row.id) ?? row.constructionQuantity)
          : row.constructionQuantity
      ammoQuantityValue(quantity)
      return Object.freeze({ quantity, type: row.type })
    }
    owner.#itemMetadata(binding, draft === undefined)
    const quantity =
      (draft ? owner.#drafts.get(draft)?.quantities : undefined)?.get(binding.id) ??
      owner.#state.quantities.get(binding.id)
    ammoQuantityValue(quantity)
    return Object.freeze({ quantity, type: binding.type })
  }
  static readPhysicalEnrollment(
    owner: AuthorityAmmo,
    ownership: InventoryOwnership,
    entity: ItemEntity,
  ): OriginalAmmoPhysicalConstruction {
    apply(ownerIdentity, undefined, [owner, ownership])
    const binding = owner.#itemEntities.get(entity)
    if (binding) {
      owner.#itemMetadata(binding, true)
      return apply(sourceDefiningMethods().physical, owner.#options.source, [
        binding.source,
        entity,
      ]) as OriginalAmmoPhysicalConstruction
    }
    const row = owner.#preparingRecords.get(entity) ?? unavailable('actual preparing Ammo construction required')
    owner.#preparingIdentity(row)
    return row.physical
  }
  static readActorProjection(
    owner: AuthorityAmmo,
    entity: AuthorityEntity,
  ): readonly Readonly<CacheValue & { slot: Slot }>[] | null {
    if (!owner || typeof owner !== 'object' || types.isProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#open()
    const binding = owner.#actorEntities.get(entity)
    if (!binding) return null
    owner.#actorMetadata(binding)
    return Object.freeze(
      ORIGINAL_AMMO_TYPES.map(row =>
        Object.freeze({ slot: row.cacheProperty, ...owner.#state.caches.get(binding.id)!.get(row.cacheProperty)! }),
      ),
    )
  }
  static prepareBirthRecord(
    owner: AuthorityAmmo,
    births: AuthorityItemBirths,
    entity: ItemEntity,
    member: OriginalAmmoItemBirthMember,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.#prepareBirthRecord(births, entity, member, draft, false)
  }
  static prepareRestoreRecord(
    owner: AuthorityAmmo,
    births: AuthorityItemBirths,
    entity: ItemEntity,
    member: OriginalPreparingAmmoItemBirthRecord,
    registration: StagedEntityRegistration,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.#prepareBirthRecord(births, entity, member, registration, true)
  }
  prepareCopiedAmmoRecord(
    births: AuthorityNpcBirths,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): void {
    this.#open()
    apply(sourceDefiningMethods().copyOwner, this.#options.source, [births])
    const module = require('./AuthorityNpcBirths') as {
      readPreparingAuthorityNpcCopyConstruction(
        owner: AuthorityNpcBirths,
        ownership: InventoryOwnership,
        entity: AuthorityEntity,
        registration: StagedEntityRegistration,
      ): Readonly<{
        sourceId: string
        sourceSha256: string
        sourceRaw: Record<string, unknown>
        constructionRaw: RawEntityDocument
        constructionMap: AuthorityEntity['map']
        constructionQuantity?: number
        active: boolean
        phase: 'preparing'
      }> | null
    }
    const facts = module.readPreparingAuthorityNpcCopyConstruction(
      births,
      this.#options.ownership,
      entity,
      registration,
    )
    const raw = facts?.sourceRaw.Ammo as { type?: unknown; quantity?: unknown } | undefined,
      type = raw?.type
    if (
      !facts ||
      !entity.ammo ||
      !raw ||
      typeof type !== 'number' ||
      !Number.isInteger(type) ||
      type < 0 ||
      type > 3 ||
      entity.ammo.type !== type ||
      facts.constructionQuantity !== raw.quantity
    )
      unavailable('actual preparing copied Ammo construction required')
    ammoQuantityValue(facts.constructionQuantity)
    const proof = readManagerNativeRegistration(this.#options.manager, registration, registration.entityRegistry)
    if (proof.phase !== 'prepared' || proof.completion !== 'open')
      unavailable('copied metadata requires its actual prepared registration')
    assertManagerNativeRegistrationEntity(
      this.#options.manager,
      registration,
      registration.entityRegistry,
      entity as unknown as Entity,
    )
    if (this.#itemEntities.has(entity)) {
      this.#itemMetadata(this.#itemEntities.get(entity)!)
      return
    }
    if (entity.ammo.quantity !== facts.constructionQuantity) unavailable('copied quantity differs before record mint')
    const row: PreparingAmmoIdentity = {
      entity,
      id: entity.sourcePath,
      runtimeId: entity.id,
      base: entity.base,
      item: entity.item,
      ammo: entity.ammo,
      prototypeId: entity.base.prototype,
      type: type as OriginalAmmoType,
      constructionQuantity: facts.constructionQuantity,
      physical: Object.freeze({ map: facts.constructionMap, raw: facts.constructionRaw }),
      registration,
    }
    let rows = this.#restoreRecords.get(registration)
    if (!rows) this.#restoreRecords.set(registration, (rows = new Map()))
    rows.set(row.id, row)
    this.#preparingRecords.set(entity, row)
    this.#preparingIdentity(row)
  }
  static readTransferItem(
    owner: AuthorityAmmo,
    id: string,
    draft: ScriptTransactionDraft,
  ): Readonly<{ entity: ItemEntity; quantity: number; type: OriginalAmmoType }> {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.#draft(draft)
    const pending = owner.#drafts.get(draft)?.births.get(id)
    if (pending) {
      owner.#readPending(pending, draft)
      return Object.freeze({ entity: pending.entity, quantity: owner.quantity(id, draft), type: pending.type })
    }
    const binding = owner.#item(id)
    owner.#itemMetadata(binding)
    return Object.freeze({ entity: binding.entity, quantity: owner.quantity(id, draft), type: binding.type })
  }
  static stageQuantity(owner: AuthorityAmmo, id: string, value: number, draft: ScriptTransactionDraft): void {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.#draft(draft)
    owner.#setQuantity(id, value, draft)
  }
  static stageInsertionCache(
    owner: AuthorityAmmo,
    recipientId: string,
    itemId: string,
    draft: ScriptTransactionDraft,
  ): void {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.#draft(draft)
    const incoming = apply(transferItem, undefined, [owner, itemId, draft]) as Readonly<{
        entity: ItemEntity
        quantity: number
        type: OriginalAmmoType
      }>,
      id = owner.#actorId(recipientId),
      holder = owner.#options.ownership.inventoryOwnerRecord(recipientId, draft)
    if (!holder) unavailable('native insertion recipient has no actual inventory')
    if (holder.entity.base.type === 'Container') return
    const actor = owner.#actors.get(id)
    if (!actor || !actor.active || actor.entity !== holder.entity)
      unavailable('native insertion actor is outside the enrolled cache partition')
    owner.#actorMetadata(actor)
    const candidate = owner.#candidate(draft),
      slot = ORIGINAL_AMMO_TYPES[incoming.type].cacheProperty,
      before = candidate.caches.get(id)!.get(slot)!
    if (!before.present || !before.available) unavailable('native insertion field basis is unavailable')
    const fields = new Map(candidate.caches.get(id)!)
    fields.set(slot, Object.freeze({ present: true, available: true, value: itemId }))
    candidate.caches.set(id, fields)
    let writes = candidate.cacheWrites.get(id)
    if (!writes) candidate.cacheWrites.set(id, (writes = new Set()))
    writes.add(slot)
  }
  static activateReferences(owner: AuthorityAmmo): void {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    for (const binding of owner.#items.values()) {
      owner.#itemMetadata(binding)
      const row = apply(allocationFor, owner.#options.references, [binding.entity]) as ReturnType<
        AuthorityRuntimeReferences['allocationFor']
      >
      if (!row || row.actor !== binding.entity || row.row.active !== binding.active || row.row.type !== 'Ammo')
        unavailable('actual Ammo Reference join is unavailable')
      if (binding.reference) {
        const before = binding.reference
        if (
          row.row.key !== before.key ||
          row.row.incarnation !== before.incarnation ||
          row.row.handle.low !== before.handle.low ||
          row.row.handle.high !== before.handle.high
        )
          unavailable('Ammo Reference join changed its incarnation')
      } else binding.reference = row.row
      owner.#itemMetadata(binding)
    }
  }
  copyConstruction(actor: AuthorityEntity): AuthorityAmmoCopyConstruction {
    this.#open()
    const binding = this.#actorEntities.get(actor),
      generation = this.#generation
    if (!binding) unavailable('copy actor is not enrolled')
    this.#actorMetadata(binding)
    const projection = this.#options.ownership.nativeOwnerSourceProjection(actor)
    if (!projection) unavailable('copy requires the actual committed Ownership list projection')
    const ammo: AuthorityAmmoCopyReading['ammo'][number][] = []
    for (const row of projection.inventory) {
      const item = this.#items.get(row.id)
      if (item) {
        this.#itemMetadata(item)
        const source = apply(sourceDefiningMethods().read, this.#options.source, [
          item.source,
          item.entity,
        ]) as OriginalAmmoSourceReading
        this.#itemMetadata(item)
        ammo.push(
          Object.freeze({
            id: item.id,
            sourceId: source.sourceId,
            type: item.type,
            quantity: this.#state.quantities.get(item.id)!,
          }),
        )
      } else if (this.#options.ownership.items.get(row.id)?.type === 'Ammo')
        unavailable('copy contains unenrolled Ammo')
    }
    this.#actorMetadata(binding)
    if (generation !== this.#generation || this.#options.ownership.nativeOwnerSourceProjection(actor) !== projection)
      unavailable('copy source list changed during capture')
    const token: AuthorityAmmoCopyConstruction = Object.freeze({
        profile: 'authority-ammo-copy-construction-v1',
        version: 1,
      }),
      value = Object.freeze({
        inventory: Object.freeze(projection.inventory.map(row => Object.freeze({ ...row }))),
        inventoryIndex: projection.inventoryIndex,
        ammo: Object.freeze(ammo),
        caches: Object.freeze(
          ORIGINAL_AMMO_TYPES.map(row =>
            Object.freeze({ slot: row.cacheProperty, ...this.#state.caches.get(binding.id)!.get(row.cacheProperty)! }),
          ),
        ),
      })
    constructions.set(token, {
      owner: new WeakRef(this),
      entity: new WeakRef(actor),
      generation: this.#generation,
      inventory: projection,
      value,
    })
    return token
  }
  readCopyConstruction(token: AuthorityAmmoCopyConstruction, actor: AuthorityEntity): AuthorityAmmoCopyReading {
    const proof = token && typeof token === 'object' ? constructions.get(token) : undefined
    if (
      !proof ||
      proof.owner.deref() !== this ||
      proof.entity.deref() !== actor ||
      proof.generation !== this.#generation ||
      this.#options.ownership.nativeOwnerSourceProjection(actor) !== proof.inventory
    )
      unavailable('copy construction state was superseded')
    const binding = this.#actorEntities.get(actor) ?? unavailable('copy actor was retired')
    this.#actorMetadata(binding)
    for (const row of proof.value.ammo) this.#itemMetadata(this.#item(row.id))
    return proof.value
  }
  #savedImage(
    items: ReadonlyMap<string, ItemBinding>,
    actors: ReadonlyMap<string, ActorBinding>,
    state: State,
  ): SavedImage {
    const quantities = new savedMap<string, Readonly<{ type: OriginalAmmoType; quantity: number }>>(),
      caches = new savedMap<string, readonly CacheValue[]>()
    savedEach(items, (binding, id) => {
      if (binding.active)
        apply(privateMapSet, quantities, [id, { type: binding.type, quantity: savedGet(state.quantities, id)! }])
    })
    savedEach(actors, (binding, id) => {
      if (!binding.active) return
      const fields = savedGet(state.caches, id) ?? unavailable('active Ammo actor has no cache state'),
        rows: CacheValue[] = []
      for (let i = 0; i < 4; i++) {
        const row =
          savedGet(fields, ORIGINAL_AMMO_TYPES[i]!.cacheProperty) ?? unavailable('active Ammo cache slot absent')
        savedAppend(rows, { present: row.present, available: row.available, value: row.value })
      }
      apply(privateMapSet, caches, [id, rows])
    })
    return { quantities, caches }
  }
  #savedIdle(): number {
    const engine = this.#options.engine,
      phase = savedOwn(engine, 'phase'),
      disposed = savedOwn(engine, 'disposed'),
      revision = savedOwn(engine, 'revision')
    if (
      !phase ||
      !savedHas(phase, 'value') ||
      phase.value !== 'idle' ||
      !disposed ||
      !savedHas(disposed, 'value') ||
      disposed.value !== false ||
      !revision ||
      !savedHas(revision, 'value') ||
      !savedInteger(revision.value) ||
      revision.value < 0
    )
      unavailable('saved Ammo metadata requires the actual idle engine')
    return revision.value as number
  }
  #savedHint(value: AuthorityAmmoSavedChange): SavedChangeProof {
    const proof =
      value && typeof value === 'object'
        ? (apply(savedWeakGet, savedChanges, [value]) as SavedChangeProof | undefined)
        : undefined
    if (
      !proof ||
      savedRef(proof.owner) !== this ||
      savedRef(proof.state) !== this.#state ||
      proof.generation !== this.#generation ||
      apply(savedSetSize, this.#pending, [])
    )
      unavailable('saved Ammo change hint is foreign or stale')
    if (this.#savedIdle() !== proof.engineRevision) unavailable('saved Ammo engine state was superseded')
    this.#metadata()
    if (this.#savedIdle() !== proof.engineRevision) unavailable('saved Ammo engine changed during hint review')
    if (
      savedRef(proof.state) !== this.#state ||
      proof.generation !== this.#generation ||
      apply(savedSetSize, this.#pending, [])
    )
      unavailable('Ammo changed while reading its saved hint')
    return proof
  }
  /** Active snapshot rows omit retained future allocations. V1 therefore
   * dirties inventory on every declared Ammo checkpoint load, even a no-op;
   * only the later complete world restore can decide what is actually valid. */
  static prepareSavedChange(owner: AuthorityAmmo, saved: unknown): AuthorityAmmoSavedChange {
    apply(ownerIdentity, undefined, [owner, owner.#options.ownership])
    owner.validateCurrent()
    if (apply(savedSetSize, owner.#pending, [])) unavailable('saved Ammo change hint cannot overlap an operation')
    const engineRevision = owner.#savedIdle(),
      state = owner.#state,
      generation = owner.#generation,
      image = savedImage(saved)
    owner.#metadata()
    if (
      owner.#state !== state ||
      owner.#generation !== generation ||
      owner.#savedIdle() !== engineRevision ||
      apply(savedSetSize, owner.#pending, [])
    )
      unavailable('Ammo changed during saved hint preparation')
    const token: AuthorityAmmoSavedChange = savedFreeze({ profile: 'authority-ammo-saved-change-v1', version: 1 })
    apply(savedWeakSet, savedChanges, [
      token,
      {
        owner: new savedWeakRef(owner),
        state: new savedWeakRef(state),
        generation,
        engineRevision,
        image,
        changed: true,
      } satisfies SavedChangeProof,
    ])
    return token
  }
  static readSavedChange(owner: AuthorityAmmo, hint: AuthorityAmmoSavedChange): boolean {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    return owner.#savedHint(hint).changed
  }
  #weightScope(view: AuthorityAmmoRestoreWeight, universe: GoldOwnershipUniverse): RestoreWeightScope {
    const proof =
        view && typeof view === 'object'
          ? (apply(savedWeakGet, restoreWeights, [view]) as RestoreWeightProof | undefined)
          : undefined,
      scope = proof ? savedRef(proof.scope) : undefined
    if (
      !proof ||
      savedRef(proof.owner) !== this ||
      !scope ||
      !scope.active ||
      scope.universe !== universe ||
      scope.generation !== this.#generation ||
      scope.serial !== this.#restoreWeightSerial ||
      scope.before !== this.#state ||
      apply(savedSetSize, this.#pending, []) ||
      this.#savedIdle() !== scope.engineRevision
    )
      unavailable('saved Ammo weight view is foreign, closed or superseded')
    const header = () => {
      this.#metadata()
      if (
        !scope.active ||
        scope.generation !== this.#generation ||
        scope.serial !== this.#restoreWeightSerial ||
        scope.before !== this.#state ||
        apply(savedSetSize, this.#pending, []) ||
        this.#savedIdle() !== scope.engineRevision ||
        !savedUniverseHeadersCurrent(scope.universe, scope)
      )
        unavailable('saved Ammo weight candidate changed')
      const registration = readManagerNativeRegistration(this.#options.manager, scope.registration, scope.registry)
      if (
        registration.phase !== 'prepared' ||
        registration.completion !== 'open' ||
        scope.registration.entityRegistry !== scope.registry
      )
        unavailable('saved Ammo registration is no longer prepared')
    }
    const physical = () => {
      scope.identity()
      savedEach(scope.bindings, (binding, id) => {
        if (binding.ammo.quantity !== savedGet(scope.physicalBefore.quantities, id))
          unavailable('unapplied Ammo quantity changed during saved weight review')
      })
      savedEach(scope.actors, (binding, id) => {
        const fields = savedGet(scope.physicalBefore.caches, id) ?? unavailable('unapplied Ammo cache actor absent')
        for (let i = 0; i < 4; i++) {
          const slot = ORIGINAL_AMMO_TYPES[i]!.cacheProperty,
            field = savedGet(fields, slot)
          if (!field || !sameCache(field, cacheValue(binding.critter, slot)))
            unavailable('unapplied Ammo cache changed during saved weight review')
        }
      })
    }
    header()
    physical()
    const flags = readOwnershipTerrainFlags(
      scope.ownership,
      this.#options.manager,
      scope.registry,
      this.#options.ownership,
    )
    if (flags.phase !== 'before') unavailable('saved Ammo weight requires unapplied Ownership')
    assertAuthorityRuntimeReferenceCandidate(
      scope.references,
      this.#options.references,
      this.#options.manager,
      scope.registry,
      'before',
    )
    physical()
    header()
    return scope
  }
  static assertRestoreWeight(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    universe: GoldOwnershipUniverse,
  ): void {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#weightScope(view, universe)
  }
  static readRestoreWeight(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    entity: ItemEntity,
    universe: GoldOwnershipUniverse,
  ): Readonly<{ quantity: number; type: OriginalAmmoType }> {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    const scope = owner.#weightScope(view, universe),
      binding = apply(savedWeakGet, scope.items, [entity]) as ItemBinding | undefined
    if (
      !binding ||
      !binding.active ||
      savedGet(scope.records, binding.id)?.entity !== entity ||
      savedGet(scope.retained, binding.id)?.entity !== entity
    )
      unavailable('saved weight item is outside the exact active universe')
    assertManagerNativeRegistrationEntity(
      owner.#options.manager,
      scope.registration,
      scope.registry,
      entity as unknown as Entity,
    )
    const selected = readAuthorityRuntimeReferenceCandidateSelectedMember(
      scope.references,
      owner.#options.references,
      owner.#options.manager,
      scope.registry,
      entity,
      'before',
      scope.registration,
    )
    if (!selected?.row.active || selected.row.type !== 'Ammo' || selected.actor !== entity)
      unavailable('saved weight item has no actual selected Reference')
    const quantity = savedGet(scope.next.quantities, binding.id)
    ammoQuantityValue(quantity)
    owner.#weightScope(view, universe)
    return savedFreeze({ quantity, type: binding.type })
  }
  /** Only this private prepared weight scope chooses its physical participant. */
  static readRestoreWeightOwnership(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeight,
    universe: GoldOwnershipUniverse,
  ): OwnershipTerrainFlags {
    if (!owner || typeof owner !== 'object' || savedProxy(owner) || !(#state in owner))
      unavailable('actual Ammo owner required')
    owner.#open()
    const proof =
        view && typeof view === 'object'
          ? (apply(savedWeakGet, restoreWeights, [view]) as RestoreWeightProof | undefined)
          : undefined,
      scope = proof ? savedRef(proof.scope) : undefined
    if (
      !proof ||
      savedRef(proof.owner) !== owner ||
      !scope?.active ||
      scope.universe !== universe ||
      scope.generation !== owner.#generation ||
      scope.serial !== owner.#restoreWeightSerial ||
      scope.before !== owner.#state ||
      apply(savedSetSize, owner.#pending, []) ||
      owner.#savedIdle() !== scope.engineRevision
    )
      unavailable('saved Ammo weight view is foreign, closed or superseded')
    return scope.ownership
  }
  /** Adopt actual final copied/native allocations or restore a saved Ammo image.
   * The caller applies this after the SAME registration and physical Ownership,
   * activates References after their actual world join, then closes full Source.
   * No preparation receipt survives publication as a live Source capability. */
  prepareCurrentWorld(context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
    return this.#prepareWorld(undefined, context)
  }
  prepareRestore(value: unknown, context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
    if (value === undefined) unavailable('Ammo checkpoint is required')
    return this.#prepareWorld(value, context)
  }
  #prepareWorld(value: unknown, context: AuthorityAmmoRestoreContext): PreparedAuthorityAmmoRestore {
    this.#metadata()
    const weightSerial = ++this.#restoreWeightSerial
    const hint =
        value === undefined
          ? undefined
          : this.#savedHint(context.savedChange ?? unavailable('saved Ammo restore requires its change hint')),
      input = value
    if (hint) {
      if (!sameSavedImage(savedImage(value), hint.image)) unavailable('saved Ammo image differs from its change hint')
      value = savedSnapshot(hint.image)
    }
    const weightHeaders = hint ? savedUniverseHeaders(context.universe) : undefined,
      ownerPlan = restoreAmmoOwners(context.universe, this.#options.ownership),
      owners = ownerPlan.owners
    const registration = context.registration,
      registry = context.registry,
      manager = this.#options.manager,
      source = this.#options.source,
      methods = sourceDefiningMethods(),
      registrationView = readManagerNativeRegistration(manager, registration, registry)
    if (
      registration.entityRegistry !== registry ||
      registrationView.phase !== 'prepared' ||
      registrationView.completion !== 'open'
    )
      unavailable('actual final prepared world registration required')
    readOwnershipTerrainFlags(context.ownership, manager, registry, this.#options.ownership)
    readAuthorityRuntimeReferenceCandidate(context.references, this.#options.references, manager, registry, 'before')
    const itemRows = context.itemBirths?.ammoBirthMembers?.() ?? [],
      normal = new Map(itemRows.map(row => [row.entity, row.member])),
      baseCandidate = [...this.#pending].find(row => row.registration === registration && row.phase === 'prepared')
    if (value !== undefined && baseCandidate) unavailable('saved restore cannot overlap an uncommitted Ammo mutation')
    const before = value === undefined && baseCandidate ? baseCandidate.next : this.#state,
      beforeItems = new Map(this.#items),
      beforeActors = new Map(this.#actors)
    if (baseCandidate) for (const [id, binding] of baseCandidate.added) beforeItems.set(id, binding)
    const npcOwnershipUniverse = context.npcOwnershipUniverse,
      copiedUniverse = npcOwnershipUniverse ?? context.universe,
      copiedChecks: (() => void)[] = []
    const checkCopiedUniverse = () => {
      if (
        context.npcOwnershipUniverse !== npcOwnershipUniverse ||
        (npcOwnershipUniverse !== undefined &&
          (!copiedUniverse.generated || copiedUniverse.generated !== context.universe.generated))
      )
        unavailable('copied Source universe differs from the final physical generated partition')
    }
    checkCopiedUniverse()
    const copiedItemUniverse = (id: string, record: ItemRecord, active: boolean) => {
      const check = () => {
        checkCopiedUniverse()
        if (copiedUniverse.retained.get(id) !== record || (copiedUniverse.records.get(id) === record) !== active)
          unavailable('copied Source item differs from its final physical record/activation')
      }
      check()
      copiedChecks.push(check)
      return copiedUniverse
    }
    const copiedActorUniverse = (id: string, record: OwnerRecord | undefined, active: boolean) => {
      const check = () => {
        checkCopiedUniverse()
        if (active ? copiedUniverse.owners?.get(id) !== record : copiedUniverse.owners?.has(id))
          unavailable('copied Source actor differs from its final physical owner/activation')
      }
      check()
      copiedChecks.push(check)
      return copiedUniverse
    }
    const nextItems = new Map<string, ItemBinding>(),
      nextActors = new Map<string, ActorBinding>(),
      quantities = new Map(before.quantities),
      caches = new Map(before.caches),
      fresh: ItemBinding[] = [],
      unmanaged: (() => void)[] = []
    const selected = (entity: AuthorityEntity) => {
      assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
      const row = readAuthorityRuntimeReferenceCandidateSelectedMember(
        context.references,
        this.#options.references,
        manager,
        registry,
        entity,
        'before',
        registration,
      )
      if (!row || row.actor !== entity) unavailable('retained Ammo world member has no actual Reference candidate')
      return row.row
    }
    for (const [id, record] of context.universe.retained) {
      if (record.type !== 'Ammo') continue
      const entity = record.entity,
        reference = selected(entity),
        active = context.universe.records.get(id) === record
      if (reference.active !== active || reference.type !== 'Ammo' || entity.sourcePath !== id || !entity.ammo)
        unavailable('active/retained Ammo partition differs from genuine owners')
      let binding = beforeItems.get(id)
      if (!binding && readInventoryUnmanagedInitialAmmo(this.#options.ownership, record)) {
        if (
          !active ||
          !reference.active ||
          (reference.originKind !== 'initial-source' &&
            reference.originKind !== 'initial-modern' &&
            reference.originKind !== 'controlled')
        )
          unavailable('unmanaged Ammo lacks genuine active initial Reference origin')
        const lease = apply(captureLease, manager, [entity as unknown as Entity]) as EntityAllocationLease
        savedAppend(unmanaged, () => {
          if (!lease.isCurrent() || !readInventoryUnmanagedInitialAmmo(this.#options.ownership, record))
            unavailable('immutable initial Ammo lifetime changed')
          assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
        })
        continue
      }
      if (binding && binding.entity !== entity) unavailable('saved Ammo stable ID replaced its allocation')
      if (!binding) {
        const normalMember = normal.get(entity),
          token = normalMember
            ? (apply(methods.captureBirth, source, [
                entity,
                this.#options.itemBirths ?? unavailable('normal Ammo owner missing'),
                normalMember,
                registration,
              ]) as OriginalAmmoSourceMember)
            : (apply(methods.captureCopy, source, [
                entity,
                registration,
                copiedItemUniverse(id, record, active),
              ]) as OriginalAmmoSourceMember),
          facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading
        binding = {
          entity,
          id,
          runtimeId: entity.id,
          base: entity.base,
          item: entity.item,
          ammo: entity.ammo,
          prototypeId: entity.base.prototype,
          type: facts.type,
          source: token,
          active,
          registration,
          provenance: normalMember ? 'normal' : 'copy',
        }
        quantities.set(id, facts.initialQuantity)
        fresh.push(binding)
      } else {
        const normalMember = normal.get(entity)
        if (normalMember) {
          const token = apply(methods.captureBirth, source, [
              entity,
              this.#options.itemBirths ?? unavailable('normal Ammo owner missing'),
              normalMember,
              registration,
            ]) as OriginalAmmoSourceMember,
            facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading,
            beforeFacts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading
          if (
            facts.sourceId !== beforeFacts.sourceId ||
            facts.prototypeId !== beforeFacts.prototypeId ||
            facts.type !== beforeFacts.type ||
            facts.initialQuantity !== beforeFacts.initialQuantity ||
            facts.raw !== beforeFacts.raw
          )
            unavailable('retained normal Ammo construction changed')
          binding = { ...binding, source: token, active, registration, reference: undefined, provenance: 'normal' }
          fresh.push(binding)
        } else if (binding.provenance === 'copy') {
          const token = apply(methods.captureCopy, source, [
              entity,
              registration,
              copiedItemUniverse(id, record, active),
            ]) as OriginalAmmoSourceMember,
            facts = apply(methods.read, source, [token, entity]) as OriginalAmmoSourceReading,
            beforeFacts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading,
            physical = apply(methods.physical, source, [token, entity]) as OriginalAmmoPhysicalConstruction,
            beforePhysical = apply(methods.physical, source, [
              binding.source,
              entity,
            ]) as OriginalAmmoPhysicalConstruction
          if (
            facts.sourceId !== beforeFacts.sourceId ||
            facts.contentIdentity !== beforeFacts.contentIdentity ||
            facts.prototypeId !== beforeFacts.prototypeId ||
            facts.type !== beforeFacts.type ||
            facts.initialQuantity !== beforeFacts.initialQuantity ||
            facts.raw !== beforeFacts.raw ||
            physical.raw !== beforePhysical.raw ||
            physical.map !== beforePhysical.map
          )
            unavailable('retained copied Ammo construction changed')
          binding = { ...binding, source: token, active, registration, reference: undefined }
          fresh.push(binding)
        } else binding = { ...binding, active, registration, reference: undefined }
      }
      nextItems.set(id, binding)
      // Omitted retained future allocations keep authentic construction values,
      // never a zero or a permission to execute through a stale cached handle.
      if (!active) {
        const facts = apply(methods.read, source, [binding.source, entity]) as OriginalAmmoSourceReading
        quantities.set(id, facts.initialQuantity)
      }
    }
    for (const [id, binding] of beforeItems)
      if (!nextItems.has(id)) unavailable('actual retained Ammo allocation was omitted from the final universe')
    for (const [id, binding] of beforeActors) {
      const row = selected(binding.entity),
        active = owners.get(id)?.entity === binding.entity
      if (row.active !== active) unavailable('actor activation differs from actual Reference/Ownership candidates')
      nextActors.set(id, { ...binding, active, registration })
      if (!active) {
        const facts = apply(methods.copiedActor, source, [
            binding.entity,
            copiedActorUniverse(id, owners.get(id), false),
          ]) as ReturnType<OriginalAmmoSource['copiedActor']>,
          raw = facts.raw.Critter as Record<string, unknown> | undefined
        if (facts.active || !raw) unavailable('inactive cache actor lacks actual historical construction')
        const fields = new Map<Slot, CacheValue>()
        for (const row of ORIGINAL_AMMO_TYPES) {
          const value = raw[row.cacheProperty]
          if (value !== undefined && value !== null && typeof value !== 'string')
            unavailable('inactive copied literal cache is invalid')
          fields.set(
            row.cacheProperty,
            Object.freeze({
              present: Object.hasOwn(raw, row.cacheProperty),
              available: value !== undefined,
              value: typeof value === 'string' ? value : null,
            }),
          )
        }
        caches.set(id, fields)
      }
    }
    // New copied actors are discovered only from the genuine final owner set;
    // the defining Source reader authenticates exact private graph ancestry.
    for (const [id, record] of owners) {
      const entity = record.entity
      if (!['Pc', 'Npc'].includes(entity.base.type) || nextActors.has(id)) continue
      if (readInventoryUnmanagedInitialAmmoActor(this.#options.ownership, record)) {
        const reference = selected(entity)
        if (
          !reference.active ||
          (reference.originKind !== 'initial-source' &&
            reference.originKind !== 'initial-modern' &&
            reference.originKind !== 'controlled')
        )
          unavailable('unmanaged cache actor lacks genuine active initial Reference origin')
        const lease = apply(captureLease, manager, [entity as unknown as Entity]) as EntityAllocationLease
        savedAppend(unmanaged, () => {
          if (!lease.isCurrent() || !readInventoryUnmanagedInitialAmmoActor(this.#options.ownership, record))
            unavailable('immutable initial cache lifetime changed')
          assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
        })
        continue
      }
      const facts = apply(methods.copiedActor, source, [entity, copiedActorUniverse(id, record, true)]) as ReturnType<
          OriginalAmmoSource['copiedActor']
        >,
        reference = selected(entity),
        component = entity.critter,
        raw = facts.raw.Critter as Record<string, unknown> | undefined
      if (!facts.active || !reference.active || !component || record.component !== component || !raw)
        unavailable('actual new copied cache actor required')
      const fields = new Map<Slot, CacheValue>()
      for (const row of ORIGINAL_AMMO_TYPES) {
        const present = Object.hasOwn(raw, row.cacheProperty),
          value = raw[row.cacheProperty]
        if (value !== undefined && value !== null && typeof value !== 'string')
          unavailable('copied literal cache construction is invalid')
        const field = Object.freeze({
          present,
          available: value !== undefined,
          value: typeof value === 'string' ? value : null,
        })
        if (!sameCache(field, cacheValue(component, row.cacheProperty)))
          unavailable('unowned copied cache differs from actual construction')
        fields.set(row.cacheProperty, field)
      }
      caches.set(id, fields)
      nextActors.set(id, {
        entity,
        id,
        runtimeId: entity.id,
        base: entity.base,
        type: entity.base.type,
        prototypeId: entity.base.prototype,
        critter: component,
        active: true,
        registration,
      })
    }
    // Keep the authentic unapplied image distinct from the saved next image.
    // Newly prepared bindings use their already-reviewed construction state;
    // existing bindings keep this owner's committed state, including inactive
    // retained allocations. No live value is adopted as a saved permission.
    const physicalQuantities = new savedMap<string, number>(),
      physicalCaches = new savedMap<string, ReadonlyMap<Slot, CacheValue>>()
    if (hint) {
      savedEach(nextItems, (binding, id) =>
        apply(privateMapSet, physicalQuantities, [
          id,
          savedGet(beforeItems, id) ? savedGet(before.quantities, id) : savedGet(quantities, id),
        ]),
      )
      savedEach(nextActors, (binding, id) =>
        apply(privateMapSet, physicalCaches, [
          id,
          savedGet(beforeActors, id) ? savedGet(before.caches, id) : savedGet(caches, id),
        ]),
      )
    }
    if (value !== undefined) {
      if (
        !value ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        Object.keys(value).sort().join(',') !== 'caches,quantities,version' ||
        Reflect.get(value, 'version') !== 1 ||
        !Array.isArray(Reflect.get(value, 'quantities')) ||
        !Array.isArray(Reflect.get(value, 'caches'))
      )
        unavailable('invalid Ammo checkpoint')
      const saved = value as AmmoSnapshot,
        seen = new Set<string>(),
        seenActors = new Set<string>()
      if (saved.quantities.length > nextItems.size || saved.caches.length > nextActors.size)
        unavailable('saved Ammo partitions exceed actual retained members')
      for (const row of saved.quantities) {
        const binding = nextItems.get(row?.id)
        if (
          !binding?.active ||
          seen.has(row.id) ||
          Object.keys(row).sort().join(',') !== 'id,quantity,type' ||
          row.type !== binding.type
        )
          unavailable('saved Ammo item partition changed')
        ammoQuantityValue(row.quantity)
        seen.add(row.id)
        quantities.set(row.id, row.quantity)
      }
      if (seen.size !== [...nextItems.values()].filter(row => row.active).length)
        unavailable('saved Ammo quantity omitted an active allocation')
      for (const row of saved.caches) {
        const actor = nextActors.get(row?.id)
        if (
          !actor?.active ||
          seenActors.has(row.id) ||
          Object.keys(row).sort().join(',') !== 'fields,id' ||
          !Array.isArray(row.fields) ||
          row.fields.length !== 4
        )
          unavailable('saved Ammo cache partition changed')
        const fields = new Map<Slot, CacheValue>(),
          baseline = caches.get(row.id) ?? unavailable('actor construction cache absent')
        for (const [index, field] of row.fields.entries()) {
          const slot = ORIGINAL_AMMO_TYPES[index]!.cacheProperty,
            original = baseline.get(slot)!
          if (
            !field ||
            Object.keys(field).sort().join(',') !== 'available,present,slot,value' ||
            field.slot !== slot ||
            typeof field.present !== 'boolean' ||
            typeof field.available !== 'boolean' ||
            field.present !== original.present ||
            field.available !== original.available ||
            (field.value !== null && (typeof field.value !== 'string' || !field.value || field.value.length > 2048)) ||
            (!field.available && field.value !== null)
          )
            unavailable('saved literal Ammo cache field is invalid')
          fields.set(slot, Object.freeze({ present: field.present, available: field.available, value: field.value }))
        }
        caches.set(row.id, fields)
        seenActors.add(row.id)
      }
      if (seenActors.size !== [...nextActors.values()].filter(row => row.active).length)
        unavailable('saved Ammo cache omitted an active actor')
    }
    const next: State = { quantities, caches },
      writes: OwnWrite[] = [],
      beforeItemEntities = this.#itemEntities,
      beforeActorEntities = this.#actorEntities,
      nextItemEntities = new WeakMap<ItemEntity, ItemBinding>(),
      nextActorEntities = new WeakMap<AuthorityEntity, ActorBinding>()
    if (baseCandidate) baseCandidate.metadataStates.add(next)
    for (const binding of nextItems.values()) {
      nextItemEntities.set(binding.entity, binding)
      const quantity = quantities.get(binding.id)
      ammoQuantityValue(quantity)
      if (value !== undefined || !beforeItems.has(binding.id)) writes.push([binding.ammo, 'quantity', quantity])
    }
    for (const binding of nextActors.values()) {
      nextActorEntities.set(binding.entity, binding)
      for (const row of ORIGINAL_AMMO_TYPES) {
        const field = caches.get(binding.id)!.get(row.cacheProperty)!,
          current = cacheValue(binding.critter, row.cacheProperty)
        if (!sameCache(field, current)) {
          if (!field.present || !field.available || !current.present || !current.available)
            unavailable('restore cannot invent missing cache fields')
          writes.push([binding.critter, row.cacheProperty, field.value])
        }
      }
    }
    const identity = () => {
      this.#open()
      apply(methods.alive, source, [])
      ownerPlan.assertCurrent()
      checkCopiedUniverse()
      for (let i = 0; i < copiedChecks.length; i++) copiedChecks[i]!()
      for (let i = 0; i < unmanaged.length; i++) unmanaged[i]!()
      if (readManagerNativeRegistration(manager, registration, registry).completion !== 'open')
        unavailable('prepared Ammo registration was closed')
      for (const binding of nextItems.values()) {
        const entity = binding.entity
        if (
          entity.id !== binding.runtimeId ||
          entity.sourcePath !== binding.id ||
          entity.base !== binding.base ||
          entity.item !== binding.item ||
          !entity.ammo ||
          entity.ammo !== binding.ammo ||
          entity.base.prototype !== binding.prototypeId ||
          entity.ammo.type !== binding.type
        )
          unavailable('prepared Ammo identity changed')
        assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
      }
      for (const binding of nextActors.values()) {
        const entity = binding.entity
        if (
          entity.id !== binding.runtimeId ||
          entity.sourcePath !== binding.id ||
          entity.base !== binding.base ||
          entity.base.type !== binding.type ||
          entity.base.prototype !== binding.prototypeId ||
          entity.critter !== binding.critter
        )
          unavailable('prepared Ammo actor changed')
        assertManagerNativeRegistrationEntity(manager, registration, registry, entity as unknown as Entity)
      }
    }
    if (hint) {
      if (
        !sameSavedImage(savedImage(input), hint.image) ||
        !sameSavedImage(savedImage(value), hint.image) ||
        context.universe !== weightHeaders!.universe ||
        !savedUniverseHeadersCurrent(context.universe, weightHeaders!)
      )
        unavailable('saved Ammo input or universe changed during full validation')
      const actual = this.#savedImage(nextItems, nextActors, next)
      if (!sameSavedImage(actual, hint.image))
        unavailable('saved Ammo image differs from the fully validated next state')
      this.#savedHint(context.savedChange!)
    }
    ownerPlan.assertCurrent()
    let phase: 'prepared' | 'applied' | 'rolled-back' | 'published' | 'discarded' = 'prepared'
    const metadataScope: RestoreMetadataScope | undefined = hint
        ? {
            active: true,
            phase: 'prepared',
            generation: this.#generation,
            engineRevision: this.#savedIdle(),
            serial: weightSerial,
            before,
            next,
            beforeItems,
            nextItems,
            registration,
            registry,
            ownership: context.ownership,
          }
        : undefined,
      metadataRef = metadataScope ? new savedWeakRef(metadataScope) : undefined,
      retireMetadata = () => {
        if (metadataScope && metadataRef) {
          metadataScope.active = false
          apply(savedSetDelete, this.#restoreMetadata, [metadataRef])
        }
      }
    if (metadataRef) apply(savedSetAdd, this.#restoreMetadata, [metadataRef])
    const weightScope: RestoreWeightScope | undefined = hint
        ? {
            active: true,
            generation: this.#generation,
            serial: weightSerial,
            engineRevision: this.#savedIdle(),
            before,
            next,
            registration,
            registry,
            universe: context.universe,
            ownership: context.ownership,
            references: context.references,
            records: weightHeaders!.records,
            retained: weightHeaders!.retained,
            owners: weightHeaders!.owners,
            items: nextItemEntities,
            bindings: nextItems,
            actors: nextActors,
            physicalBefore: { quantities: physicalQuantities, caches: physicalCaches },
            identity,
          }
        : undefined,
      weightView: AuthorityAmmoRestoreWeight | undefined = weightScope
        ? savedFreeze({ profile: 'authority-ammo-restore-weight-v1', version: 1 })
        : undefined,
      revokeWeight = () => {
        if (weightScope) weightScope.active = false
      }
    if (weightView && weightScope)
      apply(savedWeakSet, restoreWeights, [
        weightView,
        { owner: new savedWeakRef(this), scope: new savedWeakRef(weightScope) } satisfies RestoreWeightProof,
      ])
    const exact = prepareExactWrites(writes, identity, identity),
      beforeItemMap = this.#items,
      beforeActorMap = this.#actors,
      cleanup = () => {
        const rows = this.#restoreRecords.get(registration)
        if (rows) {
          for (const row of rows.values())
            if (this.#preparingRecords.get(row.entity) === row) this.#preparingRecords.delete(row.entity)
          this.#restoreRecords.delete(registration)
        }
      }
    return {
      ...(weightView ? { weightView } : {}),
      preflight: after => {
        if (
          this.#state !== (after ? next : before) &&
          !(baseCandidate && !after && this.#state === baseCandidate.before)
        )
          unavailable('Ammo world phase was superseded')
        identity()
        exact.preflight(after)
      },
      apply: () => {
        revokeWeight()
        if (!['prepared', 'rolled-back'].includes(phase) || this.#state !== before)
          unavailable('Ammo world must apply after its actual item metadata baseline')
        const flags = readOwnershipTerrainFlags(context.ownership, manager, registry, this.#options.ownership)
        if (flags.phase !== 'after' || (manager.entities as unknown) !== registry)
          unavailable('Ammo restore requires installed physical Ownership/registration')
        for (const binding of nextItems.values())
          binding.lease = apply(captureLease, manager, [binding.entity as unknown as Entity])
        for (const binding of nextActors.values())
          binding.lease = apply(captureLease, manager, [binding.entity as unknown as Entity])
        exact.apply()
        this.#items = nextItems
        this.#actors = nextActors
        this.#itemEntities = nextItemEntities
        this.#actorEntities = nextActorEntities
        this.#state = next
        this.#generation++
        phase = 'applied'
        if (metadataScope) metadataScope.phase = phase
      },
      rollback: () => {
        revokeWeight()
        if (phase !== 'applied') return
        if (this.#state !== next) unavailable('Ammo world rollback was superseded')
        exact.rollback()
        this.#items = beforeItemMap
        this.#actors = beforeActorMap
        this.#itemEntities = beforeItemEntities
        this.#actorEntities = beforeActorEntities
        this.#state = before
        this.#generation++
        phase = 'rolled-back'
        if (metadataScope) {
          metadataScope.generation = this.#generation
          metadataScope.engineRevision = this.#savedIdle()
          metadataScope.phase = phase
        }
      },
      publish: () => {
        revokeWeight()
        if (phase !== 'applied') unavailable('only installed Ammo world may publish')
        try {
          for (const binding of fresh) {
            apply(binding.provenance === 'normal' ? methods.publishBirth : methods.publishCopy, source, [
              binding.source,
              binding.entity,
            ])
          }
        } finally {
          phase = 'published'
          if (metadataScope) metadataScope.phase = phase
          retireMetadata()
          cleanup()
        }
      },
      discard: () => {
        revokeWeight()
        if (phase === 'applied' || phase === 'published') unavailable('installed Ammo world cannot be discarded')
        phase = 'discarded'
        if (metadataScope) metadataScope.phase = phase
        retireMetadata()
        cleanup()
      },
    }
  }
  discardPreparingWorld(registration: StagedEntityRegistration): void {
    this.#open()
    const proof = readManagerNativeRegistration(this.#options.manager, registration, registration.entityRegistry)
    if (proof.phase === 'applied') unavailable('installed preparing records must roll back first')
    const rows = this.#restoreRecords.get(registration)
    if (rows) {
      for (const row of rows.values())
        if (this.#preparingRecords.get(row.entity) === row) this.#preparingRecords.delete(row.entity)
      this.#restoreRecords.delete(registration)
    }
  }
  snapshot(): AmmoSnapshot {
    this.validateCurrent()
    return {
      version: 1,
      quantities: [...this.#items.values()]
        .filter(row => row.active)
        .map(row => ({ id: row.id, type: row.type, quantity: this.#state.quantities.get(row.id)! }))
        .sort((a, b) => a.id.localeCompare(b.id)),
      caches: [...this.#state.caches]
        .filter(([id]) => this.#actors.get(id)?.active)
        .map(([id, fields]) => ({
          id,
          fields: ORIGINAL_AMMO_TYPES.map(row => ({ slot: row.cacheProperty, ...fields.get(row.cacheProperty)! })),
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    }
  }
  dispose(): void {
    if ([...this.#pending].some(row => row.phase === 'applied'))
      unavailable('cannot dispose an applied unretired candidate')
    this.#closed = true
    this.#generation++
    this.#restoreMetadata.clear()
    this.#pending.clear()
    this.#restoreRecords.clear()
    this.#items.clear()
    this.#actors.clear()
    this.#state = { quantities: new Map(), caches: new Map() }
  }
}

const ownerIdentity = AuthorityAmmo.readOwnerIdentity,
  itemProjection = AuthorityAmmo.readItemProjection,
  actorProjection = AuthorityAmmo.readActorProjection
const prepareBirth = AuthorityAmmo.prepareBirthRecord,
  prepareRestoreBirth = AuthorityAmmo.prepareRestoreRecord,
  transferItem = AuthorityAmmo.readTransferItem,
  stageQuantity = AuthorityAmmo.stageQuantity,
  stageInsertion = AuthorityAmmo.stageInsertionCache
const activateReferences = AuthorityAmmo.activateReferences,
  physicalEnrollment = AuthorityAmmo.readPhysicalEnrollment
export function readAuthorityAmmoOwnerIdentity(owner: unknown, ownership: InventoryOwnership): void {
  apply(ownerIdentity, undefined, [owner, ownership])
}
export function readAuthorityAmmoItemProjection(
  owner: AuthorityAmmo,
  entity: ItemEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ quantity: number; type: OriginalAmmoType }> | null {
  return apply(itemProjection, undefined, [owner, entity, draft])
}
export function readAuthorityAmmoActorProjection(
  owner: AuthorityAmmo,
  entity: AuthorityEntity,
): readonly Readonly<CacheValue & { slot: Slot }>[] | null {
  return apply(actorProjection, undefined, [owner, entity])
}
export function prepareAuthorityAmmoBirthRecord(
  owner: AuthorityAmmo,
  births: AuthorityItemBirths,
  entity: ItemEntity,
  member: OriginalAmmoItemBirthMember,
  draft: ScriptTransactionDraft,
): void {
  apply(prepareBirth, undefined, [owner, births, entity, member, draft])
}
export function prepareAuthorityAmmoRestoreRecord(
  owner: AuthorityAmmo,
  births: AuthorityItemBirths,
  entity: ItemEntity,
  member: OriginalPreparingAmmoItemBirthRecord,
  registration: StagedEntityRegistration,
): void {
  apply(prepareRestoreBirth, undefined, [owner, births, entity, member, registration])
}
export function readAuthorityAmmoTransferItem(
  owner: AuthorityAmmo,
  id: string,
  draft: ScriptTransactionDraft,
): Readonly<{ entity: ItemEntity; quantity: number; type: OriginalAmmoType }> {
  return apply(transferItem, undefined, [owner, id, draft])
}
export function stageAuthorityAmmoQuantity(
  owner: AuthorityAmmo,
  id: string,
  value: number,
  draft: ScriptTransactionDraft,
): void {
  apply(stageQuantity, undefined, [owner, id, value, draft])
}
export function stageAuthorityAmmoInsertionCache(
  owner: AuthorityAmmo,
  recipientId: string,
  itemId: string,
  draft: ScriptTransactionDraft,
): void {
  apply(stageInsertion, undefined, [owner, recipientId, itemId, draft])
}
export function activateAuthorityAmmoReferences(owner: AuthorityAmmo): void {
  apply(activateReferences, undefined, [owner])
}

export function readAuthorityAmmoPhysicalEnrollment(
  owner: AuthorityAmmo,
  ownership: InventoryOwnership,
  entity: ItemEntity,
): OriginalAmmoPhysicalConstruction {
  return apply(physicalEnrollment, undefined, [owner, ownership, entity])
}

const prepareSavedChange = AuthorityAmmo.prepareSavedChange,
  readSavedChange = AuthorityAmmo.readSavedChange,
  assertRestoreWeight = AuthorityAmmo.assertRestoreWeight,
  readRestoreWeight = AuthorityAmmo.readRestoreWeight,
  readRestoreWeightOwnership = AuthorityAmmo.readRestoreWeightOwnership
export function prepareAuthorityAmmoSavedChange(owner: AuthorityAmmo, saved: unknown): AuthorityAmmoSavedChange {
  return apply(prepareSavedChange, undefined, [owner, saved])
}
export function readAuthorityAmmoSavedChange(owner: AuthorityAmmo, hint: AuthorityAmmoSavedChange): boolean {
  return apply(readSavedChange, undefined, [owner, hint])
}
export function assertAuthorityAmmoRestoreWeight(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  universe: GoldOwnershipUniverse,
): void {
  apply(assertRestoreWeight, undefined, [owner, view, universe])
}
export function readAuthorityAmmoRestoreWeightQuantity(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  entity: ItemEntity,
  universe: GoldOwnershipUniverse,
): Readonly<{ quantity: number; type: OriginalAmmoType }> {
  return apply(readRestoreWeight, undefined, [owner, view, entity, universe])
}

const bindNativeOperations = AuthorityAmmo.bindNativeOperations,
  nativeActivationValidate = AuthorityAmmo.prototype.validateCurrent
export function bindAuthorityAmmoNativeOperations(
  owner: AuthorityAmmo,
  operations: AuthorityOriginalAmmunitionNative,
): void {
  apply(bindNativeOperations, undefined, [owner, operations])
}

const nativeOwnerMetadata = AuthorityAmmo.assertNativeMetadata
export function assertAuthorityAmmoNativeMetadata(
  owner: unknown,
  ownership: InventoryOwnership,
  source: OriginalAmmoSource,
): void {
  apply(nativeOwnerMetadata, undefined, [owner, ownership, source])
}
export function readAuthorityAmmoRestoreWeightOwnership(
  owner: AuthorityAmmo,
  view: AuthorityAmmoRestoreWeight,
  universe: GoldOwnershipUniverse,
): OwnershipTerrainFlags {
  return apply(readRestoreWeightOwnership, undefined, [owner, view, universe])
}
