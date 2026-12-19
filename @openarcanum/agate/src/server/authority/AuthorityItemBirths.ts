// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import type AuthorityAmmo from './AuthorityAmmo'
import type Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import type {
  EntityAllocationLease,
  StagedEntityAllocation,
  StagedEntityRegistration,
} from '../../shared/entity/Manager'
import {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  readManagerNativeRegistration,
  assertManagerNativeRegistrationEntity,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { ScriptAttachmentSlot, ScriptObject, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthoritySectorPlacement from './AuthoritySectorPlacement'
import InventoryOwnership, {
  prepareExactWrites,
  type GoldOwnershipUniverse,
  type ItemRecord,
  type NativePublicationCensus,
  type OwnershipSnapshot,
  type OwnershipTransaction,
} from './InventoryOwnership'
import {
  assertOriginalInventoryRecipeContent,
  assertOriginalInventoryRecipeTemplate,
  originalInventoryRecipeTemplate,
  type OriginalInventoryRecipeContent,
  type OriginalInventoryRecipeTemplate,
} from './OriginalInventoryRecipeContent'
import {
  assertOriginalAmmoBirthContent,
  assertOriginalAmmoBirthTemplate,
  originalAmmoBirthTemplate,
  type OriginalAmmoBirthContent,
  type OriginalAmmoBirthTemplate,
} from './OriginalAmmoBirthContent'
import { authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import {
  assertOriginalItemBirthTerrain,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrain,
} from './OriginalItemBirthTerrain'
import {
  exactKeys,
  integer,
  position,
  validPosition,
  type AuthorityEntity,
  type AuthorityMap,
  type ItemEntity,
  type Position,
} from './AuthorityTypes'

export interface ItemBirth {
  readonly id: string
  readonly sequence: number
  readonly contentIdentity: string
  readonly basicPrototypeId: number
  readonly prototypeId: number
  readonly type: string
  readonly mapId: string
  readonly location: Position
  readonly terrainIdentity: string
  /** Literal465A40 quantity override, fixed before allocation/ItemRecord capture. */
  readonly ammoQuantity?: number
  /**4BF210 writes field203 before this construction is enrolled in Ownership. */
  readonly newspaperArticleId?: number
}
export interface ItemBirthSnapshot {
  readonly version: 3
  readonly contentIdentity: string
  readonly allocator: number
  readonly births: readonly ItemBirth[]
}
export interface AuthorityItemBirthOptions {
  readonly ownership: InventoryOwnership
  readonly factory: Pick<Manager, 'stageEntity' | 'prepareStagedEntities'>
  readonly catalog: OriginalInventoryRecipeContent | null
  readonly ammoCatalog?: OriginalAmmoBirthContent
  readonly transactions: AuthorityItemTransactions
  terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
}
/** Source facts only. Callers must separately validate the active ownership,
 * insertion, lifecycle, hooks and geometry capabilities they intend to use. */
export interface OriginalItemBirthSourceMember {
  readonly declaration: ItemBirth
  readonly template: OriginalInventoryRecipeTemplate
  readonly constructionRaw?: RawEntityDocument
  readonly constructionMap?: AuthorityMap
  readonly active: boolean
  /** Recheck this exact allocation and activation scope; rejected pooled
   * objects cannot keep a saved source witness after disposal/reuse. */
  assertCurrent(): void
}
export interface OriginalItemBirthSourceMemberReading extends OriginalItemBirthHistoryReading {
  readonly contentIdentity: string
}
interface BirthSourceMemberProof {
  readonly owner: WeakRef<AuthorityItemBirths>
  readonly ownership: WeakRef<InventoryOwnership>
  readonly entity: WeakRef<ItemEntity>
  readonly witness: WeakRef<Witness>
  readonly retained: WeakRef<Map<string, Witness>>
  readonly births: WeakRef<Map<string, Witness>>
  readonly active: boolean
  readonly scope?: WeakRef<Scope>
  readonly universe?: WeakRef<GoldOwnershipUniverse>
}
const birthSourceMembers = new WeakMap<object, BirthSourceMemberProof>(),
  sourceMemberApply = Reflect.apply,
  sourceMemberWeakGet = WeakMap.prototype.get,
  sourceMemberWeakSet = WeakMap.prototype.set
/** Defining Source identity only. An equal declaration hash, copied member or
 * caller callback cannot authenticate the real birth owner or pending Scope.
 * Interaction, current draft, quantity, lifecycle and registration remain owned
 * by their separate capabilities, and the full Source matcher still executes. */
export function readOriginalItemBirthSourceMember(
  value: unknown,
  ownership: InventoryOwnership,
  entity: ItemEntity,
): OriginalItemBirthSourceMemberReading {
  return sourceMemberApply(itemSourceMemberReader, undefined, [value, ownership, entity])
}
/** Historical provenance only. This does not supply an actor or reactivate a
 * destroyed/inactive allocation. Only this birth owner can mint the token. */
export interface OriginalItemBirthHistory {
  readonly profile: 'original-item-birth-history-v1'
  readonly version: 1
}
export interface OriginalItemBirthHistoryReading {
  readonly contentIdentity: string
  readonly declaration: ItemBirth
  readonly template: OriginalInventoryRecipeTemplate
  readonly active: boolean
  readonly constructionRaw?: RawEntityDocument
  readonly constructionMap?: AuthorityMap
}
const birthHistories = new WeakMap<
  object,
  { readonly ownership: WeakRef<InventoryOwnership>; read(): OriginalItemBirthHistoryReading }
>()
export function readOriginalItemBirthHistory(
  value: unknown,
  ownership?: InventoryOwnership,
): OriginalItemBirthHistoryReading {
  const proof = value && typeof value === 'object' ? birthHistories.get(value) : undefined
  if (!proof || (ownership !== undefined && proof.ownership.deref() !== ownership))
    fail('genuine retained item history for this ownership world required')
  return proof.read()
}
export interface PreparedItemBirthRestore {
  readonly universe: GoldOwnershipUniverse
  readonly metadata: OwnershipTransaction
  readonly omittedFutureTerrain: OmittedFutureItemTerrain
  /** Genuine sealed retained members, including inactive futures, for Ammo restore enrollment. */
  ammoBirthMembers?(): readonly Readonly<{ entity: ItemEntity; member: OriginalAmmoItemBirthMember }>[]
  getObject(id: string): ScriptObject | null | undefined
  discard(): void
}
export interface OmittedFutureItemTerrain {
  readonly profile: 'omitted-future-item-terrain-v1'
  readonly version: 1
}
interface ItemTerrainProof {
  readonly manager: WeakRef<object>
  readonly registry: WeakRef<ReadonlyMap<string, Entity>>
  read(): readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[]
}
type ItemTerrainRows = readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[]
type ItemTerrainMembers = ReadonlyMap<
  string,
  { readonly entity: WeakRef<Entity>; readonly lease: EntityAllocationLease }
>
type ItemTerrainReview = (
  this: AuthorityItemBirths,
  scope: Scope | undefined,
  registry: ReadonlyMap<string, Entity>,
  retained: Map<string, Witness>,
  births: Map<string, Witness>,
  members: ItemTerrainMembers,
) => ItemTerrainRows
/** The escaping function must not share the minting method's lexical context:
 * that method also creates temporary callbacks capturing this and its scope. */
function itemTerrainReader(
  serviceRef: WeakRef<AuthorityItemBirths>,
  scopeRef: WeakRef<Scope> | undefined,
  registryRef: WeakRef<ReadonlyMap<string, Entity>>,
  retainedRef: WeakRef<Map<string, Witness>>,
  birthsRef: WeakRef<Map<string, Witness>>,
  members: ItemTerrainMembers,
  review: ItemTerrainReview,
): () => ItemTerrainRows {
  return () => {
    const service = serviceRef.deref(),
      scope = scopeRef?.deref(),
      registry = registryRef.deref(),
      retained = retainedRef.deref(),
      births = birthsRef.deref()
    if (!service || !registry || !retained || !births || (scopeRef && !scope)) fail('expired item terrain proof')
    return review.call(service, scope, registry, retained, births, members)
  }
}
const itemTerrainProofs = new WeakMap<OmittedFutureItemTerrain, ItemTerrainProof>()
/** Only a birth host's exact live partition or sealed restore candidate can
 * authorize omission. A saved ID, copied token or equal Map is insufficient. */
export function readOmittedFutureItemTerrain(
  value: OmittedFutureItemTerrain,
  manager: Manager,
  registry: ReadonlyMap<string, Entity>,
): readonly { readonly id: string; readonly entity: Entity; readonly wading: boolean }[] {
  const proof = value && typeof value === 'object' ? itemTerrainProofs.get(value) : undefined
  if (!proof || proof.manager.deref() !== manager || proof.registry.deref() !== registry)
    fail('unreviewed omitted future item terrain')
  return proof.read()
}
export interface PreparedItemBirthRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(
    registration: StagedEntityRegistration,
    sectors: AuthoritySectorPlacement,
    baseUniverse?: GoldOwnershipUniverse,
  ): PreparedItemBirthRestore
  discard(): void
}
interface Witness {
  readonly declaration: ItemBirth
  readonly template: OriginalInventoryRecipeTemplate
  readonly constructionRaw: RawEntityDocument
  /** Actual map resolved before allocation. Current entity.map never mints creation provenance. */
  readonly initialMap: AuthorityMap
  readonly entity: ItemEntity
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly unknown[]
  readonly prototype: Entity
  readonly prototypeAlias: unknown
  readonly allocation: StagedEntityAllocation
  readonly terrain: OriginalItemBirthTerrain
  record?: ItemRecord
}
interface Scope {
  readonly births: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  allocator: number
  registry?: ReadonlyMap<string, Entity>
  registration?: StagedEntityRegistration
  draft?: WeakRef<ScriptTransactionDraft>
  registryRows?: readonly (readonly [string, Entity])[]
  universe?: GoldOwnershipUniverse
  state: 'pending' | 'applied' | 'revoked'
  sealed: boolean
}
export interface OriginalAmmoItemBirthMember {
  readonly profile: 'original-ammo-item-birth-member-v1'
  readonly version: 1
}
export interface OriginalAmmoItemBirthMemberReading {
  readonly declaration: ItemBirth
  readonly template: OriginalAmmoBirthTemplate
  readonly constructionQuantity: number
  /** Complete immutable template. The construction quantity is a distinct native override. */
  readonly sourceRaw: RawEntityDocument
  readonly constructionMap: AuthorityMap
  readonly active: boolean
  readonly phase: 'prepared' | 'applied'
}
interface AmmoPendingMetadata {
  readonly options: WeakRef<AuthorityItemBirthOptions>
  readonly candidates: WeakRef<object>
  readonly proofs: WeakRef<object>
  readonly pending: WeakRef<object>
  readonly births: WeakRef<Map<string, Witness>>
  readonly retained: WeakRef<Map<string, Witness>>
  readonly allocations: WeakRef<StagedEntityAllocation[]>
  readonly scopeDraft: WeakRef<ScriptTransactionDraft>
  readonly declaration: WeakRef<ItemBirth>
  readonly template: WeakRef<OriginalInventoryRecipeTemplate>
  readonly sourceRaw: WeakRef<RawEntityDocument>
  readonly initialMap: WeakRef<AuthorityMap>
  readonly allocation: WeakRef<StagedEntityAllocation>
  readonly base: WeakRef<ItemEntity['base']>
  readonly item: WeakRef<ItemEntity['item']>
  readonly components: WeakRef<Entity['components']>
  readonly manager: WeakRef<Manager>
  readonly stamp: EntitySpatialAllocationStamp
  readonly header: Readonly<{
    id: string
    sequence: number
    contentIdentity: string
    basicPrototypeId: number
    prototypeId: number
    type: string
    mapId: string
    terrainIdentity: string
    ammoQuantity: number | undefined
  }>
  readonly location: WeakRef<Position>
  readonly coordinates: readonly [number, number]
}
const pendingMetadataApply = Reflect.apply,
  pendingMetadataDescriptor = Object.getOwnPropertyDescriptor,
  pendingMetadataOwn = Object.hasOwn,
  pendingMetadataWeakGet = WeakMap.prototype.get,
  pendingMetadataWeakSet = WeakMap.prototype.set,
  pendingMetadataWeakHas = WeakSet.prototype.has,
  pendingMetadataSetHas = Set.prototype.has,
  pendingMetadataMapGet = Map.prototype.get,
  pendingMetadataDeref = WeakRef.prototype.deref,
  pendingMetadataInteger = Number.isSafeInteger,
  pendingMetadataIndex = String
function pendingMetadataOptional(value: object, key: PropertyKey): unknown {
  const descriptor = pendingMetadataDescriptor(value, key)
  if (descriptor && !pendingMetadataOwn(descriptor, 'value'))
    fail('pending Ammo metadata optional header is an accessor')
  return descriptor?.value
}
function pendingMetadataData(value: object, key: PropertyKey): unknown {
  const descriptor = pendingMetadataDescriptor(value, key)
  if (!descriptor || !pendingMetadataOwn(descriptor, 'value'))
    fail('pending Ammo metadata requires actual own DATA headers')
  return descriptor.value
}
function pendingMetadataRef<T extends object>(value: WeakRef<T>): T | undefined {
  return pendingMetadataApply(pendingMetadataDeref, value, []) as T | undefined
}
const ammoBirthMembers = new WeakMap<
  object,
  {
    readonly owner: WeakRef<AuthorityItemBirths>
    readonly ownership: WeakRef<InventoryOwnership>
    readonly entity: WeakRef<ItemEntity>
    readonly draft?: WeakRef<ScriptTransactionDraft>
    readonly universe?: WeakRef<GoldOwnershipUniverse>
    readonly scope: WeakRef<Scope>
    readonly witness: WeakRef<Witness>
    readonly metadata?: AmmoPendingMetadata
  }
>()
/** A real contributor seal must present its exact Manager registration. A caller
 * registry/record map, copied token or equal source DTO supplies no permission. */
export function readOriginalAmmoItemBirthMember(
  value: OriginalAmmoItemBirthMember,
  owner: AuthorityItemBirths,
  ownership: InventoryOwnership,
  entity: ItemEntity,
  registration: StagedEntityRegistration,
): OriginalAmmoItemBirthMemberReading {
  return itemAmmoMemberReader.call(owner, value, ownership, entity, registration)
}
export interface OriginalPendingAmmoItemBirthMemberReading extends Omit<OriginalAmmoItemBirthMemberReading, 'phase'> {
  readonly phase: 'pending'
}
/** Same-draft construction facts before registration exists. This is not a
 * prepared/common registry grant; the sealed reader is independently required. */
export function readPendingOriginalAmmoItemBirthMember(
  value: OriginalAmmoItemBirthMember,
  owner: AuthorityItemBirths,
  ownership: InventoryOwnership,
  entity: ItemEntity,
  draft: ScriptTransactionDraft,
): OriginalPendingAmmoItemBirthMemberReading {
  return itemAmmoPendingReader.call(owner, value, ownership, entity, draft)
}
/** Lifetime/header check only for an already semantically acquired member.
 * The real draft may have been revoked before contributor finalization. This
 * never calls Source, assertWitness/assertScope or grants a native operation. */
export function readOriginalAmmoPendingMetadata(
  value: OriginalAmmoItemBirthMember,
  owner: AuthorityItemBirths,
  ownership: InventoryOwnership,
  entity: ItemEntity,
  draft: ScriptTransactionDraft,
): void {
  pendingMetadataApply(itemAmmoPendingMetadataReader, owner, [value, ownership, entity, draft])
}
export interface OriginalPreparingAmmoItemBirthRecord {
  readonly profile: 'original-ammo-preparing-item-record-v1'
  readonly version: 1
}
export interface OriginalPreparingAmmoItemBirthRecordReading extends Omit<OriginalAmmoItemBirthMemberReading, 'phase'> {
  readonly phase: 'preparing'
}
const preparingAmmoRecords = new WeakMap<
  object,
  {
    readonly owner: WeakRef<AuthorityItemBirths>
    readonly ownership: WeakRef<InventoryOwnership>
    readonly entity: WeakRef<ItemEntity>
    readonly registration: WeakRef<StagedEntityRegistration>
    readonly scope: WeakRef<Scope>
    readonly witness: WeakRef<Witness>
  }
>()
/** Fresh restore record eligibility before the native-item universe can exist.
 * This exact Scope/registration proof is not a saved quantity or final grant. */
export function readPreparingOriginalAmmoItemBirthRecord(
  value: OriginalPreparingAmmoItemBirthRecord,
  owner: AuthorityItemBirths,
  ownership: InventoryOwnership,
  entity: ItemEntity,
  registration: StagedEntityRegistration,
): OriginalPreparingAmmoItemBirthRecordReading {
  return itemAmmoPreparingReader.call(owner, value, ownership, entity, registration)
}
type AmmoReaders = Pick<
  typeof import('./AuthorityAmmo'),
  | 'readAuthorityAmmoOwnerIdentity'
  | 'readAuthorityAmmoItemProjection'
  | 'prepareAuthorityAmmoBirthRecord'
  | 'prepareAuthorityAmmoRestoreRecord'
>
let ammoReaders: AmmoReaders | undefined
function actualAmmoReaders(): AmmoReaders {
  if (!ammoReaders) {
    const module = require('./AuthorityAmmo') as typeof import('./AuthorityAmmo')
    ammoReaders = Object.freeze({
      readAuthorityAmmoOwnerIdentity: module.readAuthorityAmmoOwnerIdentity,
      readAuthorityAmmoItemProjection: module.readAuthorityAmmoItemProjection,
      prepareAuthorityAmmoBirthRecord: module.prepareAuthorityAmmoBirthRecord,
      prepareAuthorityAmmoRestoreRecord: module.prepareAuthorityAmmoRestoreRecord,
    })
  }
  return ammoReaders
}
const MAX_BIRTHS = 65536
const services = new WeakSet<object>()
const componentKey = (token: Entity['components'][number]): string => {
  const name = token.componentName || token.name
  return name[0]!.toLowerCase() + name.slice(1)
}
const freezeBirthRaw = <T>(v: T): T => {
  if (v && typeof v === 'object') {
    for (const child of Object.values(v)) freezeBirthRaw(child)
    Object.freeze(v)
  }
  return v
}
const copyBirth = (birth: ItemBirth): ItemBirth =>
  Object.freeze({ ...birth, location: Object.freeze([...birth.location]) as unknown as Position })
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item births: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')

/** Compare complete source-facing fields and reject extra inherited serialized
 * data. Engine bookkeeping is excluded explicitly, never captured as source. */
const sourceShapeKeys = new WeakMap<object, Readonly<{ keys: readonly string[]; names: ReadonlySet<string> }>>()
function sourceKeys(shape: object): Readonly<{ keys: readonly string[]; names: ReadonlySet<string> }> {
  // Only immutable expected keys are cached. Actual component/prototype
  // properties and every current value are still inspected on every read.
  const previous = sourceShapeKeys.get(shape)
  if (previous) return previous
  const keys = Object.keys(shape),
    value = { keys, names: new Set(keys) }
  if (Object.isFrozen(shape)) sourceShapeKeys.set(shape, value)
  return value
}
function exactSource(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (actual && typeof actual === 'object' && Reflect.get(actual, '_set') instanceof Set) {
      return isDeepStrictEqual([...(Reflect.get(actual, '_set') as Set<unknown>)], expected)
    }
    if (
      expected.length === 2 &&
      expected.every(value => typeof value === 'number') &&
      actual &&
      typeof actual === 'object' &&
      'x' in actual &&
      'y' in actual
    ) {
      return (
        Reflect.get(actual, 'x') === expected[0] &&
        Reflect.get(actual, 'y') === expected[1] &&
        Object.keys(actual)
          .filter(sourceKey)
          .every(key => ['x', 'y'].includes(key) || (key === 'observers' && Reflect.get(actual, key) === undefined))
      )
    }
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, index) => exactSource(actual[index], value))
    )
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false
    const { keys: expectedKeys, names } = sourceKeys(expected)
    // Every Component has an empty Flags object even if that component's
    // original projection does not serialize flags (for example Visual).
    const extra = Object.keys(actual)
      .filter(sourceKey)
      .filter(key => !names.has(key) && Reflect.get(actual, key) !== undefined)
    if (
      extra.some(
        key =>
          key !== 'flags' ||
          !(Reflect.get(Reflect.get(actual, key), '_set') instanceof Set) ||
          Reflect.get(Reflect.get(actual, key), '_set').size !== 0,
      )
    )
      return false
    return expectedKeys.every(key => exactSource(Reflect.get(actual, key), Reflect.get(expected, key)))
  }
  return actual === expected
}

/** Retained normal basic-prototype allocations. Catalog provenance is required
 * before allocation; a caller-provided flag or prototype number grants no
 * admission. Gold stays in AuthorityGold and shares the same coordinator. */
export default class AuthorityItemBirths {
  private readonly proofs = new Map<ItemEntity, Witness>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Scope>()
  private readonly pending = new Set<Scope>()
  private readonly universes = new WeakMap<object, Scope>()
  private births = new Map<string, Witness>()
  private retained = new Map<string, Witness>()
  private allocator = 1
  private closed = false
  readonly #historyOptions: AuthorityItemBirthOptions
  readonly #contentIdentity: string
  readonly #restoreSourceScopes = new WeakSet<Scope>()
  #ammoOwner?: WeakRef<AuthorityAmmo>
  constructor(private readonly options: AuthorityItemBirthOptions) {
    if (options.catalog !== null) assertOriginalInventoryRecipeContent(options.catalog)
    if (options.ammoCatalog !== undefined) assertOriginalAmmoBirthContent(options.ammoCatalog)
    if (options.catalog === null && !options.ammoCatalog) fail('a separately branded item or Ammo catalog is required')
    if (
      !options.ownership ||
      !options.transactions ||
      typeof options.factory?.stageEntity !== 'function' ||
      typeof options.factory.prepareStagedEntities !== 'function' ||
      options.transactions.ownership !== options.ownership ||
      options.transactions.factory !== options.factory ||
      typeof options.terrainAt !== 'function'
    )
      fail('missing or mismatched authoritative services or terrain source')
    this.options = Object.freeze({ ...options })
    this.#historyOptions = this.options
    this.#contentIdentity = options.ammoCatalog
      ? createHash('sha256')
          .update(
            JSON.stringify([
              'original-normal-item-and-ammo-birth-v1',
              options.catalog?.identity ?? null,
              options.ammoCatalog.identity,
            ]),
          )
          .digest('hex')
      : options.catalog!.identity
    services.add(this)
  }

  /** Prove the private service binding before an adapter can allocate into a
   * shared draft. A prototype alias or copied public fields grant no proof. */
  assertBindings(
    ownership: InventoryOwnership,
    transactions: AuthorityItemTransactions,
    catalog: OriginalInventoryRecipeContent,
  ): void {
    if (
      !services.has(this) ||
      Object.getPrototypeOf(this) !== AuthorityItemBirths.prototype ||
      this.closed ||
      this.assertBindings !== AuthorityItemBirths.prototype.assertBindings ||
      this.options.ownership !== ownership ||
      this.options.transactions !== transactions ||
      this.options.catalog !== catalog
    )
      fail('item birth service bindings differ')
    assertOriginalInventoryRecipeContent(catalog)
  }

  /** Bind the genuine quantity owner once, without Source/ItemBirths reentry. */
  bindAmmoOwner(owner: AuthorityAmmo): void {
    if (!services.has(this) || this.closed || this.#ammoOwner) fail('Ammo owner binding is closed or already installed')
    actualAmmoReaders().readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
    this.#ammoOwner = new WeakRef(owner)
  }
  private assertTemplate(template: OriginalInventoryRecipeTemplate): void {
    if (template.type === 'Ammo') {
      if (!this.options.ammoCatalog) fail('Ammo has no separately branded normal-create catalog')
      assertOriginalAmmoBirthTemplate(template, this.options.ammoCatalog)
    } else {
      if (!this.options.catalog) fail('item has no original recipe catalog')
      assertOriginalInventoryRecipeTemplate(template, this.options.catalog)
    }
  }
  private ammoQuantity(witness: Witness, draft?: ScriptTransactionDraft): number | undefined {
    if (witness.template.type !== 'Ammo') return undefined
    const initial = witness.declaration.ammoQuantity
    if (!integer(initial) || initial < 1 || initial > 0x7fffffff)
      fail('Ammo birth lacks a positive signed construction quantity')
    if (!this.#ammoOwner) return initial
    const owner = this.#ammoOwner.deref()
    if (!owner) fail('bound Ammo owner expired')
    const readers = actualAmmoReaders()
    readers.readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
    const current = readers.readAuthorityAmmoItemProjection(owner, witness.entity, draft)
    if (current && current.type !== (witness.template as OriginalAmmoBirthTemplate).ammoType)
      fail('Ammo owner subtype differs from normal template')
    return current?.quantity ?? initial
  }
  private map(mapId: string, location: Position): AuthorityMap {
    const map = authorityMaps(this.options.ownership.bindingMap).find(map => authorityMapId(map) === mapId)
    if (
      !map ||
      !validPosition(location) ||
      location.some(value => value < 0 || value > 0x7fffffff) ||
      location[0] >= map.width * 64 ||
      location[1] >= map.height * 64 ||
      !map.getTile(...location)?.type
    )
      fail('birth map or native location unavailable')
    return map
  }
  private template(basicPrototypeId: number): OriginalInventoryRecipeTemplate {
    const template: OriginalInventoryRecipeTemplate = this.options.ammoCatalog?.templates.some(
      row => row.basicPrototypeId === basicPrototypeId,
    )
      ? originalAmmoBirthTemplate(this.options.ammoCatalog, basicPrototypeId)
      : this.options.catalog
        ? originalInventoryRecipeTemplate(this.options.catalog, basicPrototypeId)
        : fail('basic prototype outside normal-create catalog')
    this.assertTemplate(template)
    if (template.type === 'Gold') fail('Gold requires its defining currency birth service')
    return template
  }
  private terrain(mapId: string, location: Position, identity?: string): OriginalItemBirthTerrain {
    const value: unknown = this.options.terrainAt(mapId, location)
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    ) {
      void Promise.resolve(value).catch(() => {})
      fail('terrain source must finish synchronously')
    }
    assertOriginalItemBirthTerrain(value)
    if (
      value.mapId !== mapId ||
      !isDeepStrictEqual(value.location, location) ||
      (identity !== undefined && value.identity !== identity)
    )
      fail('birth terrain source identity changed')
    return value
  }
  private birthFlags(witness: Witness): readonly string[] {
    return originalItemBirthBaseFlags(witness.template.sourceRaw.Base!.flags as readonly string[], witness.terrain)
  }
  private assertPrototype(witness: Witness): void {
    const prototype = witness.prototype,
      raw = witness.template.sourceRaw
    if (
      !prototype ||
      Reflect.get(witness.entity, 'prototype') !== witness.prototypeAlias ||
      (witness.entity as unknown as Entity).manager.prototypes.get(String(witness.declaration.prototypeId)) !==
        prototype ||
      !Array.isArray(prototype.components) ||
      prototype.components.length !== Object.keys(raw).length ||
      !prototype.components.every(token => Object.hasOwn(raw, token.componentName || token.name))
    )
      fail('loaded prototype identity or component closure changed')
    for (const [name, shape] of Object.entries(raw)) {
      const component = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1))
      if (!component || !exactSource(Reflect.get(component, '_originalData'), shape) || !exactSource(component, shape))
        fail('loaded prototype serialized fields differ from captured native source')
    }
  }
  private assertWitness(witness: Witness): void {
    if (this.closed || this.proofs.get(witness.entity) !== witness) fail('revoked item allocation witness')
    this.assertTemplate(witness.template)
    const entity = witness.entity as unknown as Entity,
      declaration = witness.declaration
    if (witness.template.type === 'Ammo') {
      const maps = authorityMaps(this.options.ownership.bindingMap).filter(
        map => authorityMapId(map) === declaration.mapId,
      )
      if (
        maps.length !== 1 ||
        maps[0] !== witness.initialMap ||
        witness.initialMap.entityManager !== this.options.ownership.bindingMap.entityManager
      )
        fail('Ammo construction map authority changed')
    }
    this.terrain(declaration.mapId, declaration.location, declaration.terrainIdentity)
    if (
      witness.template.type === 'Ammo' &&
      this.options.ammoCatalog!.terrain.terrainAt(declaration.mapId, declaration.location).identity !==
        declaration.terrainIdentity
    )
      fail('Ammo construction terrain differs from captured catalog')
    if (
      entity.id !== declaration.id ||
      entity.sourcePath !== declaration.id ||
      entity.base !== witness.base ||
      entity.item !== witness.item ||
      entity.base.prototype !== declaration.prototypeId ||
      entity.base.type !== declaration.type ||
      !sameAuthorityWorld(this.options.ownership.bindingMap, witness.entity.map) ||
      entity.components !== witness.components ||
      entity.components.length !== witness.tokens.length ||
      entity.components.some(
        (token, index) =>
          token !== witness.tokens[index] ||
          Reflect.get(entity, componentKey(token)) !== witness.componentObjects[index],
      )
    )
      fail('item allocation/component identity changed')
    this.assertPrototype(witness)
    // Only these top-level fields receive lifecycle overlays. Preserve the
    // immutable nested source shapes rather than deep-cloning every component
    // each time a Source member is checked inside a complete universe scan.
    const source = witness.template.sourceRaw
    const raw: RawEntityDocument = { ...source, Base: { ...source.Base! }, Item: { ...source.Item! } }
    const base = raw.Base!,
      item = raw.Item! as Record<string, unknown>
    if (witness.template.type === 'Ammo') {
      if (!raw.Ammo) fail('complete Ammo projection required')
      raw.Ammo = { ...(raw.Ammo as Record<string, unknown>), quantity: this.ammoQuantity(witness) }
    }
    if (declaration.newspaperArticleId !== undefined) {
      if (
        declaration.basicPrototypeId !== 14064 ||
        declaration.prototypeId !== 14084 ||
        witness.template.type !== 'Written' ||
        !integer(declaration.newspaperArticleId) ||
        declaration.newspaperArticleId < -0x80000000 ||
        declaration.newspaperArticleId > 0x7fffffff ||
        !raw.Written ||
        (raw.Written as Record<string, unknown>).subtype !== 2
      )
        fail('invalid original newspaper construction')
      raw.Written = { ...(raw.Written as Record<string, unknown>), textStartLine: declaration.newspaperArticleId }
    }
    // Ownership alone projects native lifecycle fields. Before the private
    // record mint, this exact allocation must expose its source birth state.
    const lifecycle = witness.record ? this.options.ownership.nativeItemSourceProjection(witness.entity) : null
    if (witness.record && !lifecycle) fail('native item lifecycle projection was revoked')
    base.location = lifecycle ? [...lifecycle.location] : [...declaration.location]
    base.offset = lifecycle ? [...lifecycle.offset] : base.offset
    base.flags = lifecycle ? [...lifecycle.flags] : [...this.birthFlags(witness)]
    item.parent = lifecycle?.parent ?? null
    item.invLocation = lifecycle ? lifecycle.inventoryLocation : item.invLocation
    // The explicit record mint enrolls identification after this initial
    // source review. A rejected pooled Entity may still have an old, revoked
    // identification capture; never consult that previous allocation here.
    const sourceFlags = witness.record
      ? this.options.ownership.itemFlagsForIdentity(witness.entity)
      : [...witness.entity.item.flags]
    if (!isDeepStrictEqual(sourceFlags, witness.template.sourceFlags))
      fail('item identification source differs from captured prototype')
    // itemFlagsForIdentity has checked the physical Identified bit against the
    // private ledger. Preserve that validated projection in the full comparison.
    item.flags = [...witness.entity.item.flags]
    if (
      !Object.entries(raw).every(([name, shape]) =>
        exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape),
      )
    )
      fail('item fields differ from captured prototype and ownership projections')
  }
  private assertScope(scope: Scope): void {
    if (scope.state === 'revoked') fail('item birth scope was revoked')
    if (scope.registry) {
      const rows = [...scope.registry]
      if (
        !scope.registryRows ||
        rows.length !== scope.registryRows.length ||
        rows.some(
          ([id, entity], index) => id !== scope.registryRows![index]![0] || entity !== scope.registryRows![index]![1],
        )
      )
        fail('candidate item registry was superseded')
    }
    for (const [id, witness] of scope.retained) {
      if (witness.declaration.id !== id || (scope.registry && scope.registry.get(id) !== (witness.entity as unknown)))
        fail('candidate item membership changed')
      this.assertWitness(witness)
    }
    // Host effects use the ownership draft. Before the common registry is
    // applied, a new allocation must still expose its exact source birth pose
    // and parent/grid baseline; direct edits cannot masquerade as staged writes.
    if (
      scope.state === 'pending' &&
      (!scope.registry ||
        (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
          scope.registry)
    ) {
      for (const allocation of scope.allocations) {
        const witness = this.proofs.get(allocation.entity as unknown as ItemEntity)
        if (
          !witness ||
          !isDeepStrictEqual(position(witness.entity), witness.declaration.location) ||
          authorityMapId(witness.entity.map) !== witness.declaration.mapId ||
          (witness.template.type === 'Ammo' && witness.entity.map !== witness.initialMap) ||
          witness.entity.item.parent !== null ||
          witness.entity.item.invLocation !==
            (witness.template.sourceRaw.Item! as Record<string, unknown>).invLocation ||
          !exactSource(witness.entity.base.offset, witness.template.sourceRaw.Base!.offset) ||
          !isDeepStrictEqual([...witness.entity.base.flags], this.birthFlags(witness))
        )
          fail('uncommitted item birth baseline changed')
      }
    }
  }
  reviewItem(entity: ItemEntity): boolean {
    const witness = this.proofs.get(entity)
    if (!witness || this.closed) return false
    const known =
      this.retained.get(entity.sourcePath) === witness ||
      [...this.pending].some(scope => scope.state !== 'revoked' && scope.retained.get(entity.sourcePath) === witness)
    if (!known) return false
    if (this.retained.get(entity.sourcePath) === witness && entity.map.entityManager.entities.get(entity.id) !== entity)
      return false
    try {
      this.assertWitness(witness)
      return true
    } catch {
      return false
    }
  }
  private member(
    witness: Witness,
    active: boolean,
    universe?: GoldOwnershipUniverse,
    scope?: Scope,
  ): OriginalItemBirthSourceMember {
    const member = Object.freeze({
      declaration: witness.declaration,
      template: witness.template,
      active,
      ...(witness.template.type === 'Ammo'
        ? { constructionRaw: witness.constructionRaw, constructionMap: witness.initialMap }
        : {}),
      assertCurrent: () => {
        const current = this.sourceMember(witness.entity, universe)
        if (
          !current ||
          current.declaration !== witness.declaration ||
          current.template !== witness.template ||
          current.active !== active
        )
          fail('saved source member witness was superseded')
      },
    })
    sourceMemberApply(sourceMemberWeakSet, birthSourceMembers, [
      member,
      {
        owner: new WeakRef(this),
        ownership: new WeakRef(this.options.ownership),
        entity: new WeakRef(witness.entity),
        witness: new WeakRef(witness),
        retained: new WeakRef(scope?.retained ?? this.retained),
        births: new WeakRef(scope?.births ?? this.births),
        active,
        ...(scope ? { scope: new WeakRef(scope) } : {}),
        ...(universe ? { universe: new WeakRef(universe) } : {}),
      },
    ])
    return member
  }
  static readSourceMember(
    value: unknown,
    ownership: InventoryOwnership,
    entity: ItemEntity,
  ): OriginalItemBirthSourceMemberReading {
    const proof =
        value && typeof value === 'object'
          ? (sourceMemberApply(sourceMemberWeakGet, birthSourceMembers, [value]) as BirthSourceMemberProof | undefined)
          : undefined,
      owner = proof?.owner.deref()
    if (!proof || !owner || proof.ownership.deref() !== ownership || proof.entity.deref() !== entity)
      fail('genuine birth Source member for this Ownership/entity required')
    return owner.#readSourceMember(proof, ownership, entity)
  }
  #readSourceMember(
    proof: BirthSourceMemberProof,
    ownership: InventoryOwnership,
    entity: ItemEntity,
  ): OriginalItemBirthSourceMemberReading {
    const witness = proof.witness.deref(),
      retained = proof.retained.deref(),
      births = proof.births.deref(),
      scope = proof.scope?.deref(),
      universe = proof.universe?.deref()
    if (
      !services.has(this) ||
      this.closed ||
      this.options !== this.#historyOptions ||
      this.options.ownership !== ownership ||
      !witness ||
      !retained ||
      !births ||
      this.assertWitness !== itemHistoryAssertWitness ||
      this.assertScope !== itemHistoryAssertScope ||
      this.terrain !== itemHistoryTerrain ||
      this.assertPrototype !== itemHistoryAssertPrototype ||
      this.birthFlags !== itemHistoryBirthFlags ||
      this.assertTemplate !== itemHistoryAssertTemplate ||
      this.ammoQuantity !== itemHistoryAmmoQuantity ||
      this.proofs.get(entity) !== witness ||
      witness.entity !== entity ||
      witness.declaration.id !== entity.sourcePath ||
      witness.declaration.contentIdentity !== this.#contentIdentity ||
      retained.get(entity.sourcePath) !== witness ||
      births.has(entity.sourcePath) !== proof.active
    )
      fail('birth Source member allocation or reviewer changed')
    if (proof.scope) {
      if (!scope || scope.state === 'revoked' || scope.retained !== retained || scope.births !== births)
        fail('birth Source member scope expired')
      if (proof.universe) {
        if (!universe || itemHistorySourceScope.call(this, universe) !== scope)
          fail('birth Source member universe changed')
      } else if (scope.state === 'pending') {
        if (!this.pending.has(scope)) fail('birth Source pending scope was discarded')
        const draft = scope.draft?.deref()
        if (scope.draft ? !draft || this.candidates.get(draft) !== scope : !this.#restoreSourceScopes.has(scope))
          fail('birth Source member has no genuine draft/restore scope')
        if (scope.registration) {
          if (
            !scope.sealed ||
            scope.registry !== scope.registration.entityRegistry ||
            scope.registry.get(entity.sourcePath) !== (entity as unknown)
          )
            fail('birth Source preparing registry changed')
        } else if (
          scope.sealed ||
          !scope.allocations.includes(witness.allocation) ||
          witness.allocation.entity !== (entity as unknown)
        )
          fail('birth Source unregistered allocation changed')
      } else if (
        this.retained !== retained ||
        this.births !== births ||
        (this.options.ownership.bindingMap.entityManager.entities as unknown) !== scope.registry
      )
        fail('birth Source applied partition changed')
      itemHistoryAssertScope.call(this, scope)
    } else if (
      this.retained !== retained ||
      this.births !== births ||
      entity.map.entityManager.entities.get(entity.id) !== entity
    )
      fail('birth Source current partition changed')
    itemHistoryAssertWitness.call(this, witness)
    return Object.freeze({
      contentIdentity: this.#contentIdentity,
      declaration: witness.declaration,
      template: witness.template,
      active: proof.active,
      ...(witness.template.type === 'Ammo'
        ? { constructionRaw: witness.constructionRaw, constructionMap: witness.initialMap }
        : {}),
    })
  }
  private sourceScope(universe: GoldOwnershipUniverse): Scope {
    const scope = universe.nativeItems && this.universes.get(universe.nativeItems)
    if (
      !scope ||
      scope.universe?.nativeItems !== universe.nativeItems ||
      scope.state === 'revoked' ||
      (scope.state === 'pending' && !this.pending.has(scope)) ||
      (scope.state === 'applied' &&
        (this.births !== scope.births ||
          this.retained !== scope.retained ||
          (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
            scope.registry))
    )
      fail('unreviewed or expired item source universe')
    this.assertScope(scope)
    return scope
  }
  /** Attest the exact common registry; an equal-content Map alias cannot
   * substitute for the private native ownership/restore registration. */
  assertSourceRegistry(universe: GoldOwnershipUniverse, registry: ReadonlyMap<string, Entity>): void {
    if (this.closed || this.sourceScope(universe).registry !== registry) fail('unreviewed item source registry')
  }
  sourceMember(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalItemBirthSourceMember | null {
    const witness = this.proofs.get(entity as ItemEntity)
    if (!witness || this.closed) return null
    this.assertWitness(witness)
    if (universe !== undefined) {
      const scope = this.sourceScope(universe)
      if (scope.retained.get(entity.sourcePath) !== witness) fail('unreviewed item source member')
      if (
        universe.retained.get(entity.sourcePath) !== witness.record ||
        (scope.births.has(entity.sourcePath)
          ? universe.records.get(entity.sourcePath) !== witness.record
          : universe.records.has(entity.sourcePath))
      )
        fail('item source universe membership changed')
      return this.member(witness, scope.births.has(entity.sourcePath), universe, scope)
    }
    if (this.retained.get(entity.sourcePath) === witness) {
      if (entity.map.entityManager.entities.get(entity.id) !== entity) fail('retained item registration changed')
      return this.member(witness, this.births.has(entity.sourcePath))
    }
    const scope = [...this.pending].find(
      scope => scope.state === 'pending' && scope.retained.get(entity.sourcePath) === witness,
    )
    if (!scope) return null
    this.assertScope(scope)
    return this.member(witness, scope.births.has(entity.sourcePath), undefined, scope)
  }
  /** Read by declaration ID rather than a caller's actor. A sealed restore
   * universe can attest retained provenance even when a reference is inert. */
  sourceHistory(id: string, universe?: GoldOwnershipUniverse): OriginalItemBirthHistory | null {
    if (!services.has(this) || this.closed || this.options !== this.#historyOptions) fail('expired item history owner')
    const scope = universe === undefined ? undefined : itemHistorySourceScope.call(this, universe)
    const witness = (scope?.retained ?? this.retained).get(id)
    if (!witness) return null
    const owner = new WeakRef(this),
      candidate = universe ? new WeakRef(universe) : undefined,
      retained = new WeakRef(scope?.retained ?? this.retained),
      births = new WeakRef(scope?.births ?? this.births),
      expected = new WeakRef(witness)
    const token: OriginalItemBirthHistory = Object.freeze({ profile: 'original-item-birth-history-v1', version: 1 })
    birthHistories.set(token, {
      ownership: new WeakRef(this.options.ownership),
      read: () => {
        const service = owner.deref(),
          saved = expected.deref(),
          u = candidate?.deref()
        if (!service || !saved || (candidate && !u)) fail('expired retained item history')
        return service.#readHistory(id, saved, retained.deref(), births.deref(), u)
      },
    })
    readOriginalItemBirthHistory(token)
    return token
  }
  #readHistory(
    id: string,
    witness: Witness,
    retained: Map<string, Witness> | undefined,
    births: Map<string, Witness> | undefined,
    universe?: GoldOwnershipUniverse,
  ): OriginalItemBirthHistoryReading {
    if (
      !services.has(this) ||
      this.closed ||
      this.options !== this.#historyOptions ||
      !retained ||
      !births ||
      this.assertWitness !== itemHistoryAssertWitness ||
      this.assertScope !== itemHistoryAssertScope ||
      this.terrain !== itemHistoryTerrain ||
      this.assertPrototype !== itemHistoryAssertPrototype ||
      this.birthFlags !== itemHistoryBirthFlags ||
      this.assertTemplate !== itemHistoryAssertTemplate ||
      this.ammoQuantity !== itemHistoryAmmoQuantity
    )
      fail('expired or replaced item history reviewer')
    const scope = universe === undefined ? undefined : itemHistorySourceScope.call(this, universe)
    if (
      (scope?.retained ?? this.retained) !== retained ||
      (scope?.births ?? this.births) !== births ||
      retained.get(id) !== witness ||
      witness.declaration.id !== id ||
      witness.declaration.contentIdentity !== this.#contentIdentity
    )
      fail('retained item history partition changed')
    itemHistoryAssertWitness.call(this, witness)
    if (
      universe &&
      (universe.retained.get(id) !== witness.record ||
        (births.has(id) ? universe.records.get(id) !== witness.record : universe.records.has(id)))
    )
      fail('retained item history universe changed')
    return Object.freeze({
      contentIdentity: this.#contentIdentity,
      declaration: witness.declaration,
      template: witness.template,
      active: births.has(id),
      ...(witness.template.type === 'Ammo'
        ? { constructionRaw: witness.constructionRaw, constructionMap: witness.initialMap }
        : {}),
    })
  }
  isActive(id: string, draft?: ScriptTransactionDraft): boolean | undefined {
    const scope = draft ? this.candidates.get(draft) : undefined
    if ((scope?.retained ?? this.retained).has(id)) return (scope?.births ?? this.births).has(id)
    return undefined
  }
  /** A factory-created item's initial script header comes from its actual PRO
   * span, including empty slots, flags and counters; never a caller's type/ID.
   * Keep the allocation/scope proof valid through the common apply/undo lane. */
  attachmentSlot(
    object: ScriptObject,
    point: number,
    draft?: ScriptTransactionDraft,
    universe?: GoldOwnershipUniverse,
  ): ScriptAttachmentSlot | null {
    if (this.closed || !integer(point) || point < 0 || point > 35) return null
    const scope = universe ? this.sourceScope(universe) : draft ? this.candidates.get(draft) : undefined
    const retained = scope?.retained ?? this.retained,
      births = scope?.births ?? this.births,
      witness = births.get(object.id)
    if (
      !witness ||
      retained.get(object.id) !== witness ||
      object.type !== witness.template.type ||
      object.prototype !== witness.template.prototypeId
    )
      return null
    const template = witness.template,
      span = template.attachmentProof.sourceSpan
    const validate = () => {
      if (
        this.closed ||
        retained.get(object.id) !== witness ||
        births.get(object.id) !== witness ||
        witness.declaration.id !== object.id ||
        witness.entity.sourcePath !== object.id ||
        object.type !== template.type ||
        object.prototype !== template.prototypeId
      )
        fail('script slot birth allocation changed')
      if (scope) this.assertScope(scope)
      else if (
        this.retained !== retained ||
        this.births !== births ||
        witness.entity.map.entityManager.entities.get(object.id) !== witness.entity
      )
        fail('script slot birth registry changed')
      this.assertWitness(witness)
      this.assertTemplate(template)
      if (
        template.attachmentProof.sourceSpan !== span ||
        template.sourceRecord.fieldSpans.SCRIPTS_IDX !== span ||
        template.attachmentProof.kind !== (template.fields.SCRIPTS_IDX === null ? 'native-null' : 'native-array')
      )
        fail('script slot native source span changed')
    }
    validate()
    const initial = template.slots[String(point)]
    return {
      id: `${object.id}#${point}`,
      initial: initial
        ? { scriptId: initial.scriptId, flags: initial.flags, counters: [...initial.counters] }
        : { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
      validate,
    }
  }
  private newScope(): Scope {
    return {
      births: new Map(this.births),
      retained: new Map(this.retained),
      allocator: this.allocator,
      allocations: [],
      state: 'pending',
      sealed: false,
    }
  }
  private candidate(draft: ScriptTransactionDraft): Scope {
    let scope = this.candidates.get(draft)
    if (scope) {
      if (scope.sealed || scope.state !== 'pending') fail('item birth draft sealed')
      return scope
    }
    this.validateCurrent()
    scope = this.newScope()
    scope.draft = new WeakRef(draft)
    this.pending.add(scope)
    this.candidates.set(draft, scope)
    const candidate = scope
    this.options.transactions.contribute(draft, {
      allocations: () => candidate.allocations,
      seal: registration => {
        candidate.registration = registration
        candidate.registry = registration.entityRegistry
        candidate.registryRows = [...registration.entityRegistry]
        candidate.sealed = true
        this.assertScope(candidate)
        return this.metadata(candidate)
      },
      preflight: () => this.assertScope(candidate),
      discard: () => this.discard(candidate),
      validateCurrent: () => this.validateCurrent(),
    })
    return candidate
  }
  private allocate(
    declaration: ItemBirth,
    template: OriginalInventoryRecipeTemplate,
    scope: Scope,
    draft?: ScriptTransactionDraft,
  ): Witness {
    const map = this.map(declaration.mapId, declaration.location),
      terrain = this.terrain(declaration.mapId, declaration.location, declaration.terrainIdentity),
      raw: RawEntityDocument = structuredClone(template.sourceRaw)
    raw.Base = {
      ...raw.Base!,
      prototype: declaration.prototypeId,
      location: [...declaration.location],
      flags: [...originalItemBirthBaseFlags(raw.Base!.flags as readonly string[], terrain)],
    }
    raw.Item = { ...raw.Item!, parent: null }
    if (template.type === 'Ammo') {
      if (!raw.Ammo || !integer(declaration.ammoQuantity) || declaration.ammoQuantity < 1)
        fail('complete Ammo construction quantity required')
      raw.Ammo = { ...(raw.Ammo as Record<string, unknown>), quantity: declaration.ammoQuantity }
    }
    if (declaration.newspaperArticleId !== undefined) {
      if (
        template.basicPrototypeId !== 14064 ||
        template.prototypeId !== 14084 ||
        template.type !== 'Written' ||
        !raw.Written ||
        (raw.Written as Record<string, unknown>).subtype !== 2 ||
        !integer(declaration.newspaperArticleId) ||
        declaration.newspaperArticleId < -0x80000000 ||
        declaration.newspaperArticleId > 0x7fffffff
      )
        fail('complete original newspaper construction required')
      ;(raw.Written as Record<string, unknown>).textStartLine = declaration.newspaperArticleId
    }
    const constructionRaw = freezeBirthRaw(structuredClone(raw))
    const allocation = this.options.factory.stageEntity(declaration.id, raw),
      entity = allocation.entity as unknown as ItemEntity
    Object.defineProperty(entity, 'sourcePath', {
      value: declaration.id,
      writable: true,
      configurable: true,
      enumerable: true,
    })
    Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
    const actual = allocation.entity,
      prototype = actual.manager.prototypes.get(String(declaration.prototypeId))!
    const witness: Witness = {
      declaration: copyBirth(declaration),
      template,
      constructionRaw,
      initialMap: map,
      terrain,
      entity,
      allocation,
      prototype,
      prototypeAlias: Reflect.get(actual, 'prototype'),
      base: entity.base,
      item: entity.item,
      components: actual.components,
      tokens: [...actual.components],
      componentObjects: actual.components.map(token => Reflect.get(actual, componentKey(token))),
    }
    this.proofs.set(entity, witness)
    scope.births.set(declaration.id, witness)
    scope.retained.set(declaration.id, witness)
    scope.allocations.push(allocation)
    try {
      this.assertWitness(witness)
      if (template.type === 'Ammo' && this.#ammoOwner) {
        if (!draft) return witness // actual restore registration is acquired later
        const owner = this.#ammoOwner.deref()
        if (!owner) fail('bound Ammo owner expired before record mint')
        const readers = actualAmmoReaders()
        readers.readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
        // The actual Scope and construction document exist, but ItemRecord has
        // not yet captured its immutable quantity/identity. No physical write.
        readers.prepareAuthorityAmmoBirthRecord(
          owner,
          this,
          entity,
          this.mintAmmoBirthMember(witness, scope, draft),
          draft,
        )
      }
      witness.record = this.options.ownership.nativeItemRecord(entity)
      return witness
    } catch (error) {
      scope.births.delete(declaration.id)
      scope.retained.delete(declaration.id)
      scope.allocations.pop()
      this.proofs.delete(entity)
      if (witness.record) this.options.ownership.releaseNativeItemRecord(witness.record)
      allocation.dispose()
      throw error
    }
  }
  /** Replaying a retained allocation is not permission to treat its mutable
   * current pose as a fresh native creation. Restore must first reinstate the
   * exact creation baseline, just as a new staged allocation already has. */
  private stageSpatialBirth(witness: Witness, draft: ScriptTransactionDraft): void {
    this.assertWitness(witness)
    const entity = witness.entity,
      birth = witness.declaration,
      expected = this.birthFlags(witness)
    if (
      authorityMapId(entity.map) !== birth.mapId ||
      !isDeepStrictEqual(position(entity), birth.location) ||
      !exactSource(entity.base.offset, witness.template.sourceRaw.Base!.offset) ||
      entity.item.parent !== null ||
      entity.item.invLocation !== (witness.template.sourceRaw.Item! as Record<string, unknown>).invLocation ||
      !isDeepStrictEqual([...entity.base.flags], expected) ||
      (typeof entity.terrainWading === 'boolean' && entity.terrainWading !== expected.includes('Wading'))
    )
      fail('item creation spatial baseline was not restored')
    this.options.ownership.stageItemBirth(
      witness.record!,
      draft,
      witness.template.sourceRaw.Base!.flags as readonly string[],
    )
    for (const point of Object.keys(witness.template.slots)) draft.initializeSourceAttachment(`${birth.id}#${point}`)
  }
  static assertCraftingBindings(
    owner: AuthorityItemBirths,
    ownership: InventoryOwnership,
    manager: Manager,
    catalog: OriginalInventoryRecipeContent,
  ): void {
    if (
      !owner ||
      typeof owner !== 'object' ||
      !services.has(owner) ||
      !(#historyOptions in owner) ||
      owner.closed ||
      owner.options !== owner.#historyOptions ||
      owner.#historyOptions.ownership !== ownership ||
      owner.#historyOptions.factory !== manager ||
      owner.#historyOptions.catalog !== catalog
    )
      fail('actual matching birth/ownership/Manager/content tuple required')
  }

  create(basicPrototypeId: number, mapId: string, location: Position, draft: ScriptTransactionDraft): string {
    return draft.guard(() => {
      const template = this.template(basicPrototypeId)
      if (template.type === 'Ammo') fail('Ammo creation requires its explicit native construction quantity')
      return this.createSelected(template, mapId, location, draft)
    })
  }
  createAmmo(
    basicPrototypeId: number,
    quantity: number,
    mapId: string,
    location: Position,
    draft: ScriptTransactionDraft,
  ): string {
    return draft.guard(() => {
      const template = this.template(basicPrototypeId)
      if (template.type !== 'Ammo' || !integer(quantity) || quantity < 1 || quantity > 0x7fffffff)
        fail('four-type Ammo template and positive signed construction quantity required')
      return this.createSelected(template, mapId, location, draft, quantity)
    })
  }
  /** Native4BF210 selects basic14064, creates it, then sets start-line203. */
  createNewspaper(articleId: number, mapId: string, location: Position, draft: ScriptTransactionDraft): string {
    return draft.guard(() => {
      if (!integer(articleId) || articleId < -0x80000000 || articleId > 0x7fffffff)
        fail('signed newspaper article identity required')
      const template = this.template(14064)
      return this.createSelected(template, mapId, location, draft, undefined, articleId)
    })
  }
  private createSelected(
    template: OriginalInventoryRecipeTemplate,
    mapId: string,
    location: Position,
    draft: ScriptTransactionDraft,
    ammoQuantity?: number,
    newspaperArticleId?: number,
  ): string {
    this.map(mapId, location)
    const terrain = this.terrain(mapId, location),
      basicPrototypeId = template.basicPrototypeId
    if (
      template.type === 'Ammo' &&
      this.options.ammoCatalog!.terrain.terrainAt(mapId, location).identity !== terrain.identity
    )
      fail('Ammo construction terrain differs from captured catalog')
    const scope = this.candidate(draft)
    while (scope.retained.has(`authority:item:${scope.allocator}`)) {
      const id = `authority:item:${scope.allocator}`,
        witness = scope.retained.get(id)!,
        birth = witness.declaration
      if (
        !scope.births.has(id) &&
        birth.basicPrototypeId === basicPrototypeId &&
        birth.contentIdentity === this.#contentIdentity &&
        birth.mapId === mapId &&
        isDeepStrictEqual(birth.location, location) &&
        birth.terrainIdentity === terrain.identity &&
        birth.ammoQuantity === ammoQuantity &&
        birth.newspaperArticleId === newspaperArticleId
      ) {
        scope.allocator++
        scope.births.set(id, witness)
        if (template.type === 'Ammo' && this.#ammoOwner) {
          const owner = this.#ammoOwner.deref()
          if (!owner) fail('bound Ammo owner expired before retained birth replay')
          const readers = actualAmmoReaders()
          readers.readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
          readers.prepareAuthorityAmmoBirthRecord(
            owner,
            this,
            witness.entity,
            this.mintAmmoBirthMember(witness, scope, draft),
            draft,
          )
        }
        this.stageSpatialBirth(witness, draft)
        return id
      }
      scope.allocator++
    }
    if (scope.allocator > MAX_BIRTHS || scope.births.size >= MAX_BIRTHS) fail('retained identity limit reached')
    const sequence = scope.allocator++,
      id = `authority:item:${sequence}`
    const witness = this.allocate(
      {
        id,
        sequence,
        contentIdentity: this.#contentIdentity,
        basicPrototypeId,
        prototypeId: template.prototypeId,
        type: template.type,
        mapId,
        location,
        terrainIdentity: terrain.identity,
        ...(ammoQuantity === undefined ? {} : { ammoQuantity }),
        ...(newspaperArticleId === undefined ? {} : { newspaperArticleId }),
      },
      template,
      scope,
      draft,
    )
    this.stageSpatialBirth(witness, draft)
    return id
  }
  pendingAmmoBirth(
    id: string,
    draft: ScriptTransactionDraft,
  ): Readonly<{ entity: ItemEntity; member: OriginalAmmoItemBirthMember }> {
    const scope = this.candidates.get(draft),
      witness = scope?.births.get(id)
    if (!witness || witness.template.type !== 'Ammo') fail('pending Ammo identity from this draft required')
    return Object.freeze({ entity: witness.entity, member: this.captureAmmoBirth(witness.entity, draft) })
  }
  captureAmmoBirth(entity: ItemEntity, draft: ScriptTransactionDraft): OriginalAmmoItemBirthMember {
    if (!services.has(this) || this.closed || this.options !== this.#historyOptions) fail('expired Ammo birth owner')
    const scope = this.candidates.get(draft),
      witness = this.proofs.get(entity)
    if (
      !scope ||
      scope.state !== 'pending' ||
      !witness ||
      scope.births.get(entity.sourcePath) !== witness ||
      scope.retained.get(entity.sourcePath) !== witness ||
      witness.template.type !== 'Ammo'
    )
      fail('actual pending Ammo allocation in this draft required')
    itemHistoryAssertWitness.call(this, witness)
    return this.mintAmmoBirthMember(witness, scope, draft)
  }
  private mintAmmoBirthMember(
    witness: Witness,
    scope: Scope,
    draft?: ScriptTransactionDraft,
    universe?: GoldOwnershipUniverse,
  ): OriginalAmmoItemBirthMember {
    const entity = witness.entity,
      token: OriginalAmmoItemBirthMember = Object.freeze({ profile: 'original-ammo-item-birth-member-v1', version: 1 })
    const metadata: AmmoPendingMetadata | undefined = draft
      ? (() => {
          const declaration = witness.declaration,
            manager = pendingMetadataData(entity as unknown as Entity, 'manager') as Manager,
            scopeDraft = scope.draft
          if (!scopeDraft || pendingMetadataRef(scopeDraft) !== draft)
            fail('pending Ammo metadata requires its actual birth Scope draft')
          return {
            options: new WeakRef(this.#historyOptions),
            candidates: new WeakRef(this.candidates),
            proofs: new WeakRef(this.proofs),
            pending: new WeakRef(this.pending),
            births: new WeakRef(scope.births),
            retained: new WeakRef(scope.retained),
            allocations: new WeakRef(scope.allocations),
            scopeDraft,
            declaration: new WeakRef(declaration),
            template: new WeakRef(witness.template),
            sourceRaw: new WeakRef(witness.constructionRaw),
            initialMap: new WeakRef(witness.initialMap),
            allocation: new WeakRef(witness.allocation),
            base: new WeakRef(witness.base),
            item: new WeakRef(witness.item),
            components: new WeakRef(witness.components),
            manager: new WeakRef(manager),
            stamp: captureManagerSpatialAllocation(manager, entity as unknown as Entity),
            header: Object.freeze({
              id: declaration.id,
              sequence: declaration.sequence,
              contentIdentity: declaration.contentIdentity,
              basicPrototypeId: declaration.basicPrototypeId,
              prototypeId: declaration.prototypeId,
              type: declaration.type,
              mapId: declaration.mapId,
              terrainIdentity: declaration.terrainIdentity,
              ammoQuantity: declaration.ammoQuantity,
            }),
            location: new WeakRef(declaration.location),
            coordinates: Object.freeze([...declaration.location]) as readonly [number, number],
          }
        })()
      : undefined
    pendingMetadataApply(pendingMetadataWeakSet, ammoBirthMembers, [
      token,
      {
        owner: new WeakRef(this),
        ownership: new WeakRef(this.options.ownership),
        entity: new WeakRef(entity),
        ...(draft ? { draft: new WeakRef(draft) } : {}),
        ...(universe ? { universe: new WeakRef(universe) } : {}),
        scope: new WeakRef(scope),
        witness: new WeakRef(witness),
        ...(metadata ? { metadata } : {}),
      },
    ])
    return token
  }
  private readAmmoPendingMetadata(
    token: OriginalAmmoItemBirthMember,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    draft: ScriptTransactionDraft,
  ): void {
    if (!pendingMetadataApply(pendingMetadataWeakHas, services, [this])) fail('foreign Ammo birth metadata owner')
    const proof = pendingMetadataApply(pendingMetadataWeakGet, ammoBirthMembers, [token]) as ReturnType<
        typeof ammoBirthMembers.get
      >,
      metadata = proof?.metadata,
      scope = proof && pendingMetadataRef(proof.scope),
      witness = proof && pendingMetadataRef(proof.witness)
    if (
      !proof ||
      !metadata ||
      pendingMetadataRef(proof.owner) !== this ||
      pendingMetadataRef(proof.ownership) !== ownership ||
      pendingMetadataRef(proof.entity) !== entity ||
      !proof.draft ||
      pendingMetadataRef(proof.draft) !== draft ||
      proof.universe ||
      !scope ||
      !witness ||
      pendingMetadataData(this, 'closed') !== false ||
      pendingMetadataData(this, 'options') !== this.#historyOptions ||
      pendingMetadataRef(metadata.options) !== this.#historyOptions ||
      this.#historyOptions.ownership !== ownership
    )
      fail('expired or foreign pending Ammo metadata')
    const candidates = pendingMetadataRef(metadata.candidates),
      proofs = pendingMetadataRef(metadata.proofs),
      pending = pendingMetadataRef(metadata.pending),
      births = pendingMetadataRef(metadata.births),
      retained = pendingMetadataRef(metadata.retained),
      allocations = pendingMetadataRef(metadata.allocations),
      declaration = pendingMetadataRef(metadata.declaration),
      template = pendingMetadataRef(metadata.template),
      sourceRaw = pendingMetadataRef(metadata.sourceRaw),
      initialMap = pendingMetadataRef(metadata.initialMap),
      allocation = pendingMetadataRef(metadata.allocation),
      base = pendingMetadataRef(metadata.base),
      item = pendingMetadataRef(metadata.item),
      components = pendingMetadataRef(metadata.components),
      manager = pendingMetadataRef(metadata.manager),
      header = metadata.header
    if (
      !candidates ||
      !proofs ||
      !pending ||
      !births ||
      !retained ||
      !allocations ||
      !declaration ||
      !template ||
      !sourceRaw ||
      !initialMap ||
      !allocation ||
      !base ||
      !item ||
      !components ||
      !manager ||
      pendingMetadataData(this, 'candidates') !== candidates ||
      pendingMetadataData(this, 'proofs') !== proofs ||
      pendingMetadataData(this, 'pending') !== pending ||
      pendingMetadataApply(pendingMetadataWeakGet, candidates, [draft]) !== scope ||
      pendingMetadataOptional(scope, 'draft') !== metadata.scopeDraft ||
      pendingMetadataRef(metadata.scopeDraft) !== draft ||
      pendingMetadataApply(pendingMetadataMapGet, proofs, [entity]) !== witness ||
      pendingMetadataData(scope, 'births') !== births ||
      pendingMetadataData(scope, 'retained') !== retained ||
      pendingMetadataData(scope, 'allocations') !== allocations ||
      pendingMetadataApply(pendingMetadataMapGet, births, [header.id]) !== witness ||
      pendingMetadataApply(pendingMetadataMapGet, retained, [header.id]) !== witness ||
      pendingMetadataData(witness, 'entity') !== entity ||
      pendingMetadataData(witness, 'allocation') !== allocation ||
      pendingMetadataData(witness, 'declaration') !== declaration ||
      pendingMetadataData(witness, 'template') !== template ||
      pendingMetadataData(witness, 'constructionRaw') !== sourceRaw ||
      pendingMetadataData(witness, 'initialMap') !== initialMap ||
      pendingMetadataData(witness, 'base') !== base ||
      pendingMetadataData(witness, 'item') !== item ||
      pendingMetadataData(witness, 'components') !== components ||
      pendingMetadataData(allocation, 'entity') !== (entity as unknown) ||
      pendingMetadataData(entity as unknown as Entity, 'manager') !== manager ||
      pendingMetadataData(entity as unknown as Entity, 'id') !== header.id ||
      pendingMetadataData(entity, 'sourcePath') !== header.id ||
      pendingMetadataData(entity, 'base') !== base ||
      pendingMetadataData(entity, 'item') !== item ||
      pendingMetadataData(entity as unknown as Entity, 'components') !== components
    )
      fail('pending Ammo metadata allocation or private scope changed')
    const keys = [
      'id',
      'sequence',
      'contentIdentity',
      'basicPrototypeId',
      'prototypeId',
      'type',
      'mapId',
      'terrainIdentity',
      'ammoQuantity',
    ] as const
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index]!
      if (pendingMetadataData(declaration, key) !== header[key])
        fail('pending Ammo immutable constructor header changed')
    }
    const location = pendingMetadataRef(metadata.location)
    if (
      !location ||
      pendingMetadataData(declaration, 'location') !== location ||
      pendingMetadataData(location, 'length') !== 2 ||
      pendingMetadataData(location, '0') !== metadata.coordinates[0] ||
      pendingMetadataData(location, '1') !== metadata.coordinates[1] ||
      header.type !== 'Ammo'
    )
      fail('pending Ammo constructor position changed')
    assertManagerSpatialAllocation(manager, metadata.stamp, entity as unknown as Entity)
    const state = pendingMetadataData(scope, 'state'),
      sealed = pendingMetadataData(scope, 'sealed'),
      registration = pendingMetadataOptional(scope, 'registration'),
      registry = pendingMetadataOptional(scope, 'registry')
    if (sealed !== true && sealed !== false) fail('pending Ammo metadata seal header changed')
    if (
      (state !== 'pending' && state !== 'applied') ||
      (state === 'pending' && !pendingMetadataApply(pendingMetadataSetHas, pending, [scope]))
    )
      fail('pending Ammo metadata scope was discarded')
    if (sealed) {
      if (!registration || !registry) fail('pending Ammo metadata common registration missing')
      const current = readManagerNativeRegistration(
        manager,
        registration as StagedEntityRegistration,
        registry as ReadonlyMap<string, Entity>,
      )
      if (current.completion !== 'open') fail('pending Ammo metadata common registration is closed')
      assertManagerNativeRegistrationEntity(
        manager,
        registration as StagedEntityRegistration,
        registry as ReadonlyMap<string, Entity>,
        entity as unknown as Entity,
      )
      if (
        state === 'applied' &&
        (pendingMetadataData(this, 'births') !== births || pendingMetadataData(this, 'retained') !== retained)
      )
        fail('pending Ammo applied partition changed')
    } else {
      if (state !== 'pending' || registration !== undefined || registry !== undefined)
        fail('pending Ammo metadata collecting phase changed')
      const length = pendingMetadataData(allocations, 'length')
      let included = false
      if (typeof length !== 'number' || !pendingMetadataInteger(length) || length < 0 || length > MAX_BIRTHS)
        fail('pending Ammo metadata allocation bound changed')
      for (let index = 0; index < length; index++)
        if (pendingMetadataData(allocations, pendingMetadataIndex(index)) === allocation) included = true
      if (
        !included &&
        pendingMetadataApply(pendingMetadataMapGet, pendingMetadataData(this, 'retained'), [header.id]) !== witness
      )
        fail('pending Ammo metadata has no collecting allocation or retained replay')
    }
  }
  private readPendingAmmoBirthMember(
    token: OriginalAmmoItemBirthMember,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    draft: ScriptTransactionDraft,
  ): OriginalPendingAmmoItemBirthMemberReading {
    const proof =
        token && typeof token === 'object'
          ? (pendingMetadataApply(pendingMetadataWeakGet, ammoBirthMembers, [token]) as ReturnType<
              typeof ammoBirthMembers.get
            >)
          : undefined,
      scope = proof?.scope.deref(),
      witness = proof?.witness.deref()
    if (
      !services.has(this) ||
      this.closed ||
      this.options !== this.#historyOptions ||
      this.assertWitness !== itemHistoryAssertWitness ||
      this.assertScope !== itemHistoryAssertScope ||
      this.terrain !== itemHistoryTerrain ||
      this.assertPrototype !== itemHistoryAssertPrototype ||
      this.birthFlags !== itemHistoryBirthFlags ||
      this.assertTemplate !== itemHistoryAssertTemplate ||
      this.ammoQuantity !== itemHistoryAmmoQuantity ||
      !proof ||
      proof.owner.deref() !== this ||
      proof.ownership.deref() !== ownership ||
      ownership !== this.options.ownership ||
      proof.entity.deref() !== entity ||
      proof.draft?.deref() !== draft ||
      proof.universe ||
      !scope ||
      !witness ||
      this.candidates.get(draft) !== scope ||
      !this.pending.has(scope) ||
      scope.state !== 'pending' ||
      scope.sealed ||
      scope.registration ||
      scope.registry ||
      scope.births.get(entity.sourcePath) !== witness ||
      scope.retained.get(entity.sourcePath) !== witness ||
      this.proofs.get(entity) !== witness ||
      witness.entity !== entity ||
      witness.allocation.entity !== (entity as unknown) ||
      witness.template.type !== 'Ammo' ||
      (!scope.allocations.includes(witness.allocation) &&
        (this.retained.get(entity.sourcePath) !== witness ||
          entity.map.entityManager.entities.get(entity.id) !== entity))
    )
      fail('unreviewed or superseded pending Ammo construction')
    // The coordinator authenticated this exact draft while creating its private
    // candidate. No new callback/draft can manufacture a staged allocation here.
    itemHistoryAssertScope.call(this, scope)
    assertOriginalAmmoBirthTemplate(witness.template, this.options.ammoCatalog)
    return Object.freeze({
      declaration: witness.declaration,
      template: witness.template,
      constructionQuantity: witness.declaration.ammoQuantity!,
      sourceRaw: witness.constructionRaw,
      constructionMap: witness.initialMap,
      active: true,
      phase: 'pending',
    })
  }
  private mintPreparingAmmoRecord(
    witness: Witness,
    scope: Scope,
    registration: StagedEntityRegistration,
  ): OriginalPreparingAmmoItemBirthRecord {
    const token: OriginalPreparingAmmoItemBirthRecord = Object.freeze({
      profile: 'original-ammo-preparing-item-record-v1',
      version: 1,
    })
    preparingAmmoRecords.set(token, {
      owner: new WeakRef(this),
      ownership: new WeakRef(this.options.ownership),
      entity: new WeakRef(witness.entity),
      registration: new WeakRef(registration),
      scope: new WeakRef(scope),
      witness: new WeakRef(witness),
    })
    return token
  }
  private readPreparingAmmoRecord(
    token: OriginalPreparingAmmoItemBirthRecord,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): OriginalPreparingAmmoItemBirthRecordReading {
    const proof = token && typeof token === 'object' ? preparingAmmoRecords.get(token) : undefined,
      scope = proof?.scope.deref(),
      witness = proof?.witness.deref()
    if (
      !services.has(this) ||
      this.closed ||
      this.options !== this.#historyOptions ||
      this.assertWitness !== itemHistoryAssertWitness ||
      this.assertScope !== itemHistoryAssertScope ||
      this.terrain !== itemHistoryTerrain ||
      this.assertPrototype !== itemHistoryAssertPrototype ||
      this.birthFlags !== itemHistoryBirthFlags ||
      this.assertTemplate !== itemHistoryAssertTemplate ||
      this.ammoQuantity !== itemHistoryAmmoQuantity ||
      !proof ||
      proof.owner.deref() !== this ||
      proof.ownership.deref() !== ownership ||
      ownership !== this.options.ownership ||
      proof.entity.deref() !== entity ||
      proof.registration.deref() !== registration ||
      !scope ||
      !witness ||
      !this.pending.has(scope) ||
      scope.state !== 'pending' ||
      !scope.sealed ||
      scope.registration !== registration ||
      scope.registry !== registration.entityRegistry ||
      scope.registry.get(entity.sourcePath) !== (entity as unknown) ||
      scope.retained.get(entity.sourcePath) !== witness ||
      scope.births.get(entity.sourcePath) !== witness ||
      this.proofs.get(entity) !== witness ||
      witness.entity !== entity ||
      witness.record ||
      scope.universe ||
      witness.allocation.entity !== (entity as unknown) ||
      !scope.allocations.includes(witness.allocation) ||
      witness.template.type !== 'Ammo'
    )
      fail('unreviewed or superseded preparing Ammo record')
    itemHistoryAssertScope.call(this, scope)
    assertOriginalAmmoBirthTemplate(witness.template, this.options.ammoCatalog)
    return Object.freeze({
      declaration: witness.declaration,
      template: witness.template,
      constructionQuantity: witness.declaration.ammoQuantity!,
      sourceRaw: witness.constructionRaw,
      constructionMap: witness.initialMap,
      active: true,
      phase: 'preparing',
    })
  }
  private readAmmoBirthMember(
    token: OriginalAmmoItemBirthMember,
    ownership: InventoryOwnership,
    entity: ItemEntity,
    registration: StagedEntityRegistration,
  ): OriginalAmmoItemBirthMemberReading {
    const proof =
        token && typeof token === 'object'
          ? (pendingMetadataApply(pendingMetadataWeakGet, ammoBirthMembers, [token]) as ReturnType<
              typeof ammoBirthMembers.get
            >)
          : undefined,
      scope = proof?.scope.deref(),
      witness = proof?.witness.deref(),
      draft = proof?.draft?.deref(),
      universe = proof?.universe?.deref()
    if (
      !services.has(this) ||
      this.closed ||
      this.options !== this.#historyOptions ||
      this.assertWitness !== itemHistoryAssertWitness ||
      this.assertScope !== itemHistoryAssertScope ||
      this.terrain !== itemHistoryTerrain ||
      this.assertPrototype !== itemHistoryAssertPrototype ||
      this.birthFlags !== itemHistoryBirthFlags ||
      this.assertTemplate !== itemHistoryAssertTemplate ||
      this.ammoQuantity !== itemHistoryAmmoQuantity ||
      !proof ||
      proof.owner.deref() !== this ||
      proof.ownership.deref() !== ownership ||
      ownership !== this.options.ownership ||
      proof.entity.deref() !== entity ||
      !scope ||
      !witness ||
      (proof.draft
        ? !draft || this.candidates.get(draft) !== scope
        : !universe ||
          scope.universe !== universe ||
          !universe.nativeItems ||
          this.universes.get(universe.nativeItems) !== scope) ||
      !scope.sealed ||
      scope.state === 'revoked' ||
      scope.registration !== registration ||
      scope.registry !== registration.entityRegistry ||
      scope.registry.get(entity.sourcePath) !== (entity as unknown) ||
      scope.retained.get(entity.sourcePath) !== witness ||
      (scope.births.has(entity.sourcePath) && scope.births.get(entity.sourcePath) !== witness) ||
      witness.entity !== entity ||
      witness.template.type !== 'Ammo'
    )
      fail('unreviewed or superseded Ammo birth registration')
    itemHistoryAssertScope.call(this, scope)
    assertOriginalAmmoBirthTemplate(witness.template, this.options.ammoCatalog)
    return Object.freeze({
      declaration: witness.declaration,
      template: witness.template,
      constructionQuantity: witness.declaration.ammoQuantity!,
      sourceRaw: witness.constructionRaw,
      constructionMap: witness.initialMap,
      active: scope.births.has(entity.sourcePath),
      phase: scope.state === 'pending' ? 'prepared' : 'applied',
    })
  }
  private metadata(scope: Scope): OwnershipTransaction {
    let applied = false
    const transaction = prepareExactWrites(
      [
        [this, 'births', scope.births],
        [this, 'retained', scope.retained],
        [this, 'allocator', scope.allocator],
      ],
      () => {
        this.assertScope(scope)
        if (
          (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>) !==
          scope.registry
        )
          fail('common item registry is not committed')
      },
      () => this.assertScope(scope),
    )
    return {
      preflight: after => transaction.preflight(after),
      apply: () => {
        transaction.apply()
        applied = true
        scope.state = 'applied'
        this.pending.delete(scope)
      },
      rollback: () => {
        transaction.rollback()
        if (applied) {
          applied = false
          scope.state = 'pending'
          this.pending.add(scope)
        }
      },
    }
  }
  private discard(scope: Scope): void {
    if (scope.state === 'revoked') return
    if (scope.state === 'applied') fail('roll back item births before discarding resources')
    scope.state = 'revoked'
    this.pending.delete(scope)
    for (const allocation of [...scope.allocations].reverse())
      if (
        this.options.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !==
        (allocation.entity as unknown)
      ) {
        const witness = this.proofs.get(allocation.entity as unknown as ItemEntity)
        this.proofs.delete(allocation.entity as unknown as ItemEntity)
        if (witness?.record) this.options.ownership.releaseNativeItemRecord(witness.record)
        allocation.dispose()
      }
  }
  validateCurrent(publicationCensus?: NativePublicationCensus): void {
    if (this.closed) fail('service is closed')
    this.options.ownership.validateCurrent(publicationCensus)
    for (const [id, witness] of this.retained) {
      this.assertWitness(witness)
      if (witness.entity.map.entityManager.entities.get(id) !== witness.entity)
        fail('retained item registration changed')
      const active = this.births.has(id)
      if (
        active
          ? this.options.ownership.items.get(id) !== witness.record
          : this.options.ownership.items.has(id) ||
            Reflect.get(witness.entity, 'authorityItemActive') !== false ||
            witness.entity.item.parent !== null
      )
        fail('retained item activation partition changed')
    }
    if ([...this.births].some(([id, witness]) => this.retained.get(id) !== witness))
      fail('active item birth lacks its retained allocation')
  }
  checkpoint(): ItemBirthSnapshot {
    this.validateCurrent()
    return {
      version: 3,
      contentIdentity: this.#contentIdentity,
      allocator: this.allocator,
      births: [...this.births.values()]
        .map(witness => copyBirth(witness.declaration))
        .sort((a, b) => a.sequence - b.sequence),
    }
  }
  /** Exact retained allocations, including inactive futures. This private
   * iterable is for an audience-aware presentation publisher, never wire data. */
  retainedBirthObjects(publicationCensus?: NativePublicationCensus): readonly ItemEntity[] {
    this.validateCurrent(publicationCensus)
    return Object.freeze([...this.retained.values()].map(witness => witness.entity))
  }
  /** Inactive futures have no saved birth declaration. Exclude only this exact
   * partition at save, and reset it to creation bits when an older save rewinds
   * the retained allocation. The capability holds no strong world references. */
  omittedFutureTerrain(): OmittedFutureItemTerrain {
    this.validateCurrent()
    return this.terrainProof()
  }
  private terrainProof(scope?: Scope): OmittedFutureItemTerrain {
    const registry =
      scope?.registry ??
      (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>)
    if (!registry) fail('terrain proof requires the sealed registry')
    const serviceRef = new WeakRef(this),
      scopeRef = scope ? new WeakRef(scope) : undefined,
      registryRef = new WeakRef(registry),
      retainedRef = new WeakRef(scope?.retained ?? this.retained),
      birthsRef = new WeakRef(scope?.births ?? this.births)
    const members = new Map(
      [...(scope?.retained ?? this.retained)]
        .filter(([id]) => !(scope?.births ?? this.births).has(id))
        .map(
          ([id, witness]) =>
            [
              id,
              {
                entity: new WeakRef(witness.entity as unknown as Entity),
                lease: (this.options.ownership.bindingMap.entityManager as unknown as Manager).captureEntityAllocation(
                  witness.entity as unknown as Entity,
                ),
              },
            ] as const,
        ),
    )
    const token: OmittedFutureItemTerrain = Object.freeze({ profile: 'omitted-future-item-terrain-v1', version: 1 })
    itemTerrainProofs.set(token, {
      manager: new WeakRef(this.options.ownership.bindingMap.entityManager),
      registry: registryRef,
      read: itemTerrainReader(
        serviceRef,
        scopeRef,
        registryRef,
        retainedRef,
        birthsRef,
        members,
        AuthorityItemBirths.prototype.readTerrainProof,
      ),
    })
    return token
  }
  private readTerrainProof(
    candidate: Scope | undefined,
    currentRegistry: ReadonlyMap<string, Entity>,
    retained: Map<string, Witness>,
    births: Map<string, Witness>,
    members: ItemTerrainMembers,
  ): ItemTerrainRows {
    if (this.closed) fail('expired item terrain proof')
    if (candidate) {
      if (
        !candidate.universe ||
        this.sourceScope(candidate.universe) !== candidate ||
        candidate.registry !== currentRegistry ||
        candidate.retained !== retained ||
        candidate.births !== births
      )
        fail('superseded item terrain candidate')
    } else if (
      this.retained !== retained ||
      this.births !== births ||
      (this.options.ownership.bindingMap.entityManager.entities as unknown) !== currentRegistry
    )
      fail('superseded live item terrain partition')
    const rows = [...retained]
      .filter(([id]) => !births.has(id))
      .map(([id, witness]) => {
        this.assertWitness(witness)
        const member = members.get(id)
        if (
          !member ||
          member.entity.deref() !== (witness.entity as unknown) ||
          !member.lease.isCurrent() ||
          currentRegistry.get(id) !== (witness.entity as unknown) ||
          witness.declaration.id !== id
        )
          fail('omitted item terrain allocation differs')
        return Object.freeze({
          id,
          entity: witness.entity as unknown as Entity,
          wading: this.birthFlags(witness).includes('Wading'),
        })
      })
    if (rows.length !== members.size) fail('omitted item terrain partition differs')
    return Object.freeze(rows)
  }
  /** Source headers are mandatory saved identities even after script removal.
   * Omitting one must not suppress a native Use/Insert/Destroy hook on restore. */
  validateSourceAttachments(attachments: unknown): void {
    this.validateCurrent()
    this.requireSourceAttachments(this.births.values(), attachments)
  }
  private requireSourceAttachments(births: Iterable<Witness>, attachments: unknown): void {
    for (const witness of births)
      for (const point of Object.keys(witness.template.slots)) {
        const id = `${witness.declaration.id}#${point}`,
          descriptor =
            attachments && typeof attachments === 'object'
              ? Object.getOwnPropertyDescriptor(attachments, id)
              : undefined
        if (!descriptor || !Object.hasOwn(descriptor, 'value'))
          fail('born item source attachment omitted from script checkpoint')
      }
  }
  stageRestore(
    value: unknown,
    ownershipValue: unknown,
    scriptAttachments?: unknown,
  ): PreparedItemBirthRestoreResources {
    this.validateCurrent()
    if (
      !exactKeys(value, ['version', 'contentIdentity', 'allocator', 'births']) ||
      value.version !== 3 ||
      value.contentIdentity !== this.#contentIdentity ||
      !integer(value.allocator) ||
      value.allocator < 1 ||
      value.allocator > MAX_BIRTHS + 1 ||
      !Array.isArray(value.births) ||
      value.births.length > MAX_BIRTHS ||
      !exactKeys(ownershipValue, [
        'owners',
        'items',
        'destroyed',
        ...(this.options.ownership.nativeContainerProfileBound() ? (['nativeOwners'] as const) : []),
      ]) ||
      !Array.isArray(ownershipValue.owners) ||
      !Array.isArray(ownershipValue.items) ||
      !Array.isArray(ownershipValue.destroyed)
    )
      fail('invalid item birth checkpoint')
    const savedOwnership = ownershipValue as unknown as OwnershipSnapshot,
      scope = this.newScope()
    scope.births.clear()
    scope.allocator = value.allocator
    this.pending.add(scope)
    this.#restoreSourceScopes.add(scope)
    try {
      for (const row of value.births) {
        if (
          !exactKeys(row, [
            'id',
            'sequence',
            'contentIdentity',
            'basicPrototypeId',
            'prototypeId',
            'type',
            'mapId',
            'location',
            'terrainIdentity',
            ...(row && typeof row === 'object' && Reflect.get(row, 'type') === 'Ammo' ? ['ammoQuantity'] : []),
            ...(row && typeof row === 'object' && Object.hasOwn(row, 'newspaperArticleId')
              ? ['newspaperArticleId']
              : []),
          ]) ||
          !integer(row.sequence) ||
          row.sequence < 1 ||
          row.sequence >= scope.allocator ||
          row.id !== `authority:item:${row.sequence}` ||
          row.contentIdentity !== this.#contentIdentity ||
          !integer(row.basicPrototypeId) ||
          !validPosition(row.location) ||
          typeof row.mapId !== 'string' ||
          typeof row.terrainIdentity !== 'string' ||
          !/^[a-f0-9]{64}$/.test(row.terrainIdentity) ||
          scope.births.has(row.id)
        )
          fail('invalid item birth declaration')
        const template = this.template(row.basicPrototypeId)
        if (
          template.type === 'Ammo' &&
          (!integer(row.ammoQuantity) || row.ammoQuantity < 1 || row.ammoQuantity > 0x7fffffff)
        )
          fail('saved Ammo construction quantity is invalid')
        if (
          Object.hasOwn(row, 'newspaperArticleId') &&
          (row.basicPrototypeId !== 14064 ||
            template.type !== 'Written' ||
            (template.sourceRaw.Written as Record<string, unknown> | undefined)?.subtype !== 2 ||
            !integer(row.newspaperArticleId) ||
            row.newspaperArticleId < -0x80000000 ||
            row.newspaperArticleId > 0x7fffffff)
        )
          fail('saved newspaper construction article is invalid')
        if (row.prototypeId !== template.prototypeId || row.type !== template.type)
          fail('saved basic/serialized prototype identity changed')
        this.map(row.mapId, row.location)
        this.terrain(row.mapId, row.location, row.terrainIdentity)
        const declaration = copyBirth(row as unknown as ItemBirth),
          previous = scope.retained.get(row.id)
        if (previous) {
          if (!isDeepStrictEqual(previous.declaration, declaration)) fail('retained item birth identity changed')
          scope.births.set(row.id, previous)
        } else this.allocate(declaration, template, scope)
        if (savedOwnership.items.filter(item => item?.id === row.id).length !== 1)
          fail('born item omitted from ownership')
      }
      this.requireSourceAttachments(scope.births.values(), scriptAttachments)
      let consumed = false
      return {
        allocations: Object.freeze([...scope.allocations]),
        discard: () => {
          consumed = true
          this.discard(scope)
        },
        prepare: (registration, _sectors, baseUniverse) => {
          if (consumed || scope.state !== 'pending') fail('restore resources already consumed')
          consumed = true
          try {
            scope.registration = registration
            scope.registry = registration.entityRegistry
            scope.registryRows = [...registration.entityRegistry]
            scope.sealed = true
            this.assertScope(scope)
            for (const allocation of scope.allocations) {
              const witness = this.proofs.get(allocation.entity as unknown as ItemEntity)
              if (!witness || witness.record) continue
              if (witness.template.type !== 'Ammo' || !this.#ammoOwner) fail('unprepared restored item record')
              const owner = this.#ammoOwner.deref()
              if (!owner) fail('bound Ammo owner expired during restore record preparation')
              const readers = actualAmmoReaders()
              readers.readAuthorityAmmoOwnerIdentity(owner, this.options.ownership)
              readers.prepareAuthorityAmmoRestoreRecord(
                owner,
                this,
                witness.entity,
                this.mintPreparingAmmoRecord(witness, scope, registration),
                registration,
              )
              witness.record = this.options.ownership.nativeItemRecord(witness.entity)
            }
            scope.universe = this.options.ownership.prepareNativeItemUniverse(
              [...scope.births.values()].map(witness => witness.record!),
              [...scope.retained.values()].map(witness => witness.record!),
              baseUniverse,
              registration.entityRegistry,
            )
            if (!scope.universe.nativeItems) fail('missing private native item universe proof')
            this.universes.set(scope.universe.nativeItems, scope)
            const metadata = this.metadata(scope)
            return {
              universe: scope.universe,
              metadata,
              omittedFutureTerrain: this.terrainProof(scope),
              ...(this.options.ammoCatalog
                ? {
                    ammoBirthMembers: () => {
                      itemHistoryAssertScope.call(this, scope)
                      return Object.freeze(
                        [...scope.retained.values()]
                          .filter(witness => witness.template.type === 'Ammo')
                          .map(witness =>
                            Object.freeze({
                              entity: witness.entity,
                              member: this.mintAmmoBirthMember(witness, scope, undefined, scope.universe),
                            }),
                          ),
                      )
                    },
                  }
                : {}),
              discard: () => this.discard(scope),
              getObject: id => {
                const witness = scope.births.get(id)
                if (!witness) return scope.retained.has(id) ? null : undefined
                const item = savedOwnership.items.find(item => item.id === id)!,
                  destroyed = savedOwnership.destroyed.find(item => item.id === id)
                return Object.freeze({
                  id,
                  type: witness.declaration.type,
                  prototype: witness.declaration.prototypeId,
                  location: [
                    ...(destroyed?.location ??
                      item.nativePose?.location ??
                      item.groundLocation ??
                      witness.declaration.location),
                  ] as Position,
                  mapId: destroyed?.mapId ?? item.nativePose?.mapId ?? item.groundMapId ?? witness.declaration.mapId,
                })
              },
            }
          } catch (error) {
            this.discard(scope)
            throw error
          }
        },
      }
    } catch (error) {
      this.discard(scope)
      throw error
    }
  }
  clear(): void {
    for (const scope of [...this.pending]) this.discard(scope)
    this.closed = true
    this.proofs.clear()
    this.births.clear()
    this.retained.clear()
  }
}
// Capture reviewers before callers can shadow a genuine service instance.
const itemSourceMemberReader = AuthorityItemBirths.readSourceMember
const itemAmmoPreparingReader = AuthorityItemBirths.prototype['readPreparingAmmoRecord']
const itemAmmoPendingReader = AuthorityItemBirths.prototype['readPendingAmmoBirthMember']
const itemAmmoPendingMetadataReader = AuthorityItemBirths.prototype['readAmmoPendingMetadata']
const itemAmmoMemberReader = AuthorityItemBirths.prototype['readAmmoBirthMember']
const itemHistorySourceScope = AuthorityItemBirths.prototype['sourceScope']
const itemHistoryAssertWitness = AuthorityItemBirths.prototype['assertWitness']
const itemHistoryAssertScope = AuthorityItemBirths.prototype['assertScope']
const itemHistoryTerrain = AuthorityItemBirths.prototype['terrain']
const itemHistoryAssertPrototype = AuthorityItemBirths.prototype['assertPrototype']
const itemHistoryBirthFlags = AuthorityItemBirths.prototype['birthFlags']
const itemHistoryAssertTemplate = AuthorityItemBirths.prototype['assertTemplate']
const itemHistoryAmmoQuantity = AuthorityItemBirths.prototype['ammoQuantity']
