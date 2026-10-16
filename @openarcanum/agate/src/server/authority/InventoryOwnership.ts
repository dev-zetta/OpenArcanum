import { failure as error, exactKeys, integer, validPosition, position, samePosition as same, type AuthorityEntity, type ActorEntity, type ItemEntity, type AuthorityMap, type AuthorityTile, type InventoryComponent, type InventoryEntry, type Position, type Outcome, type OwnWrite, type Transaction, type ItemComponent, type VisualComponent } from './AuthorityTypes'
import type { ContainerPolicy } from './ContainerInteractions'
import Location from '../../shared/Location'
import { authorityEntities, authorityMaps, activeAuthorityMap, sameAuthorityWorld, authorityMapId } from './AuthorityWorldScope'
import { carryingState, type CarryingState } from '../../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../../shared/equipment/Equipment'
import Flags from '../../shared/Flags'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type Entity from '../../shared/entity/Entity'
import AuthoritySectorPlacement, { type SectorPlacementTransaction } from './AuthoritySectorPlacement'
import type { OriginalStartingClothing } from './OriginalStartingInventory'
import { captureOriginalItemIdentification, originalItemIdentificationFlags, validateOriginalItemIdentification, type OriginalItemIdentificationProfile } from './OriginalItemIdentification'
import { originalInventorySpecialLocation } from '../trade/OriginalInventoryGrid'

const ITEM_TYPES = new Set(['Weapon', 'Ammo', 'Armor', 'Gold', 'Food', 'Scroll', 'Key', 'KeyRing', 'Keyring', 'Written', 'Generic'])
const ITEM_LABELS: Record<string, string> = { Generic: 'Item', Written: 'Written item', KeyRing: 'Key ring', Keyring: 'Key ring' }
const MAX_ITEMS = 1024
const componentOf = (entity: AuthorityEntity): InventoryComponent | null | undefined => entity.base?.type === 'Container' ? entity.container :
  ['Pc', 'Npc'].includes(entity.base?.type) ? entity.critter : null
const entitiesOf = authorityEntities
const copyEntries = (entries: InventoryEntry[]) => entries.map(entry => ({ id: entry.id, slot: entry.slot }))
const hasKeyRing = (items: InventoryItem[]) => items.some(item => item.type === 'KeyRing' || item.type === 'Keyring')
const validKeyId = (value: unknown): value is number => integer(value) && value > 0 && value <= 2147483647
const effectiveInventory = (entity: AuthorityEntity) => !entity.base.flags.has('Destroyed') && (entity.item?.groundTransferSupported === true && entity.base.type === 'Generic' &&
  typeof entity.ground === 'boolean' ? !entity.ground : entity.base.flags.has('Inventory'))
const groundVisualIdentity = (entity: AuthorityEntity) => {
  const visual = entity.visual?.getCurrent()
  return visual && Object.fromEntries((['type', 'category', 'subcat', 'number', 'display', 'stage', 'frame'] as const).map(key => [key, visual[key]]))
}
const fixedItemIdentity = (entity: ItemEntity, original?: { invLocation: number; baseFlags: readonly string[] }, mutableGold = false, itemFlags: readonly string[] = [...entity.item.flags], inventoryLocation = entity.item.invLocation) => JSON.stringify({ type: entity.base.type, prototypeId: entity.base.prototype,
  invLocation: original ? original.invLocation : inventoryLocation, flags: itemFlags, baseFlags: original ? original.baseFlags : [...entity.base.flags],
  groundTransferSupported: entity.item.groundTransferSupported,
  ...(entity.item.groundTransferSupported === true ? { groundVisual: groundVisualIdentity(entity) } : {}),
  ...(entity.base.type === 'Key' ? { keyId: entity.key?.keyId } : {}),
  quantity: entity.base.type === 'Gold' ? mutableGold ? undefined : entity.gold?.quantity : entity.base.type === 'Ammo' ? entity.ammo?.quantity : undefined })
const weightIdentity = (entity: ItemEntity) => JSON.stringify({ weight: entity.item.weight,
  magicWeightAdj: entity.item.magicWeightAdj })
/** Source-facing fields only: exclude component backreferences and transient
 * renderer state, while reading inherited converted fields through proxies. */
function retainedSourceValue(value: unknown, shape: unknown): unknown {
  if (value && typeof value === 'object' && typeof Reflect.get(value, 'toPlainObject') === 'function') return Reflect.apply(Reflect.get(value, 'toPlainObject'), value, [])
  if (Array.isArray(shape)) return Array.isArray(value) ? value.map((row, index) => retainedSourceValue(row, shape[index])) : value
  if (shape && typeof shape === 'object') return value && typeof value === 'object' ? Object.fromEntries(Object.entries(shape).filter(([key]) => key !== 'entity' && !key.startsWith('_')).map(([key, child]) => [key, retainedSourceValue(Reflect.get(value, key), child)])) : value
  return value
}

// arcanum-ce item.c sub_463340 (0x463340): zero never matches, and one on
// either side is a master key/lock. This slice uses positive signed int IDs.
export const keyMatchesLock = (keyId: unknown, lockId: unknown) => validKeyId(keyId) && validKeyId(lockId) &&
  (keyId === 1 || lockId === 1 || keyId === lockId)

/** Shared reciprocal validation for container inspection and owned inventories. */
export function validateOwnership(map: AuthorityMap, owner: AuthorityEntity, code = 'UNSUPPORTED_CONTAINER', inventorySource = 0, reviewedUnlistedItems: readonly ReviewedUnlistedInventoryItem[] = []): Outcome<{ items: InventoryItem[]; signature: string }> {
  const invalid = () => error(code, 'Recovered inventory ownership is missing or inconsistent')
  const component = componentOf(owner)
  const inventory = component?.inventory
  if (!owner.sourcePath || !component || !Object.hasOwn(component, 'inventory') ||
      !Array.isArray(inventory) || inventory.length > MAX_ITEMS || component.inventorySource !== inventorySource ||
      !Number.isSafeInteger(component.inventoryIndex) || component.inventoryIndex !== inventory.length) return invalid()
  const entities = entitiesOf(map), bySource = new Map<string, AuthorityEntity>()
  for (const entity of entities) {
    if (!entity.sourcePath) continue
    if (bySource.has(entity.sourcePath)) return invalid()
    bySource.set(entity.sourcePath, entity)
  }
  const unlisted = new Set<AuthorityEntity>()
  if (!Array.isArray(reviewedUnlistedItems)) return invalid()
  for (const profile of reviewedUnlistedItems) {
    const item = profile?.entity, holder = profile?.owner
    if (!item?.item || !holder || unlisted.has(item) || !ITEM_TYPES.has(item.base.type) || bySource.get(item.sourcePath) !== item ||
      bySource.get(holder.sourcePath) !== holder || !componentOf(holder) || !item.base.flags.has('Inventory') || item.base.flags.hasAny(['Off', 'Destroyed']) ||
      !Object.hasOwn(item.item, 'parent') || item.item.parent !== holder.sourcePath || typeof profile.review !== 'function' ||
      entities.some(entity => componentOf(entity)?.inventory?.some(row => row.id === item.sourcePath))) return invalid()
    try { if (profile.review() !== true) return invalid() } catch { return invalid() }
    unlisted.add(item)
  }
  if (bySource.get(owner.sourcePath) !== owner) return invalid()
  const ids = new Set<string>(), slots = new Set<number>(), items: InventoryItem[] = []
  for (const entry of inventory) {
    if (!exactKeys(entry, ['id', 'slot']) || typeof entry.id !== 'string' || !entry.id ||
        !integer(entry.slot) || entry.slot < 0 || ids.has(entry.id) || slots.has(entry.slot)) return invalid()
    const entity = bySource.get(entry.id)
    if (!entity?.item || !ITEM_TYPES.has(entity.base?.type) || !effectiveInventory(entity) ||
        entity.base.flags.hasAny(['Off', 'Destroyed']) || !Object.hasOwn(entity.item, 'parent') ||
        entity.item.parent !== owner.sourcePath || !Number.isSafeInteger(entity.base.prototype) || entity.base.prototype < 1) return invalid()
    const item: InventoryItem = { id: entry.id, slot: entry.slot, label: ITEM_LABELS[entity.base.type] || entity.base.type,
      type: entity.base.type, prototypeId: entity.base.prototype }
    const quantity = entity.base.type === 'Gold' ? entity.gold?.quantity : entity.base.type === 'Ammo' ? entity.ammo?.quantity : undefined
    if (entity.base.type === 'Gold' || entity.base.type === 'Ammo') {
      if (!integer(quantity) || quantity < 1 || quantity > 0x7fffffff) return invalid()
      item.quantity = quantity
    }
    ids.add(entry.id); slots.add(entry.slot); items.push(item)
  }
  for (const entity of entities) {
    if (entity.item?.parent === owner.sourcePath && (!entity.sourcePath || !ids.has(entity.sourcePath)) && !unlisted.has(entity)) return invalid()
    if (entity === owner) continue
    const other = componentOf(entity)
    if (Array.isArray(other?.inventory) && other.inventory.some(entry => ids.has(entry?.id))) return invalid()
  }
  items.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
  return { items, signature: JSON.stringify(items) }
}

// Legacy components are proxies, and assigning an inherited array through
// their setter can modify the prototype. Define own instance fields instead;
// retain exact descriptors so a failed synchronous transaction can roll back.
export function prepareOwnWrites(values: OwnWrite[]): Transaction {
  const writes = values.map(([object, key, value]) => {
    const previous = Object.getOwnPropertyDescriptor(object, key)
    if ((previous && (!Object.hasOwn(previous, 'value') || !previous.writable || !previous.configurable)) ||
        (!previous && !Object.isExtensible(object))) throw new Error('Inventory state is not writable')
    return { object, key, value, previous }
  })
  let applied = 0
  return {
    apply() {
      try {
        for (const write of writes) {
          Object.defineProperty(write.object, write.key, { value: write.value, writable: true, configurable: true,
            enumerable: write.previous?.enumerable ?? true })
          applied++
        }
      } catch (failure) { this.rollback(); throw failure }
    },
    rollback() {
      for (let index = applied - 1; index >= 0; index--) {
        const write = writes[index]
        if (write.previous) Object.defineProperty(write.object, write.key, write.previous)
        else delete (write.object as Record<PropertyKey, unknown>)[write.key]
      }
      applied = 0
    }
  }
}

const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) => a === undefined || b === undefined ? a === b :
  a.value === b.value && a.get === b.get && a.set === b.set && a.writable === b.writable && a.configurable === b.configurable && a.enumerable === b.enumerable
/** Both directions preflight the whole write set. A superseded rollback must
 * fail before restoring even one stale reference. Original and replacement
 * arrays/buckets remain immutable for the lifetime of the transaction. */
export function prepareExactWrites(values: OwnWrite[], baseline: () => void, invariant: () => void): Transaction & { preflight(after: boolean): void } {
  const objects = new Map<object, Map<PropertyKey, unknown>>()
  const writes = values.map(([object, key, value]) => {
    let keys = objects.get(object)
    if (!keys) objects.set(object, keys = new Map())
    if (keys.has(key)) throw new Error('Duplicate ownership write')
    keys.set(key, value)
    const previous = Object.getOwnPropertyDescriptor(object, key), previousValue = (object as Record<PropertyKey, unknown>)[key]
    if (previous && (!Object.hasOwn(previous, 'value') || !previous.writable || !previous.configurable) || !previous && !Object.isExtensible(object)) throw new Error('Ownership state is not writable')
    const next = { value, writable: true, configurable: true, enumerable: previous?.enumerable ?? true }
    return { object, key, previous, previousValue, next }
  })
  const contents: (() => void)[] = []
  const captured = new Set<object>()
  const capture = (value: unknown) => {
    if (!value || typeof value !== 'object' || captured.has(value)) return
    captured.add(value)
    if (value instanceof Location) {
      const x = value.x, y = value.y
      contents.push(() => { if (value.x !== x || value.y !== y) throw new Error('Ownership coordinates changed') })
      return
    }
    if (value instanceof Map) {
      const entries = [...value]
      contents.push(() => { const current = [...value]; if (current.length !== entries.length || current.some(([key, row], index) => key !== entries[index][0] || row !== entries[index][1])) throw new Error('Ownership lifecycle contents changed') })
      for (const [, row] of entries) { capture(row); if (row && typeof row === 'object' && 'location' in row) capture(row.location) }
      return
    }
    if (value instanceof Set) {
      const entries = [...value]
      contents.push(() => { const current = [...value]; if (current.length !== entries.length || current.some((entry, index) => !Object.is(entry, entries[index]))) throw new Error('Ownership set contents changed') })
      for (const entry of entries) capture(entry)
      return
    }
    if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) {
      const descriptors = new Map(Reflect.ownKeys(value).map(key => [key, Object.getOwnPropertyDescriptor(value, key)!]))
      const prototype = Object.getPrototypeOf(value)
      contents.push(() => { if (Object.getPrototypeOf(value) !== prototype || Reflect.ownKeys(value).length !== descriptors.size ||
        [...descriptors].some(([key, descriptor]) => !sameDescriptor(Object.getOwnPropertyDescriptor(value, key), descriptor))) throw new Error('Ownership contents changed') })
      if (Array.isArray(value)) for (const row of value) capture(row)
    }
    if (value instanceof Flags) {
      const set = value._set, flags = [...value]
      contents.push(() => { if (value._set !== set || JSON.stringify([...value]) !== JSON.stringify(flags)) throw new Error('Ownership flags changed') })
    }
  }
  for (const write of writes) { capture(write.previousValue); capture(write.next.value) }
  let applied = false
  const check = (after: boolean) => {
    for (const write of writes) if (!sameDescriptor(Object.getOwnPropertyDescriptor(write.object, write.key), after ? write.next : write.previous) ||
      (write.object as Record<PropertyKey, unknown>)[write.key] !== (after ? write.next.value : write.previousValue)) throw new Error('Ownership transaction was superseded')
    for (const content of contents) content()
  }
  return {
    preflight(after) { if (after) invariant(); else baseline(); check(after) },
    apply() {
      if (applied) throw new Error('Ownership transaction already applied')
      baseline(); check(false)
      let count = 0
      try { for (const write of writes) { Object.defineProperty(write.object, write.key, write.next); count++ }; applied = true }
      catch (error) { for (let index = count - 1; index >= 0; index--) { const write = writes[index]; if (write.previous) Object.defineProperty(write.object, write.key, write.previous); else delete (write.object as Record<PropertyKey, unknown>)[write.key] }; throw error }
    },
    rollback() {
      if (!applied) return
      invariant()
      check(true)
      for (const write of [...writes].reverse()) if (write.previous) Object.defineProperty(write.object, write.key, write.previous); else delete (write.object as Record<PropertyKey, unknown>)[write.key]
      applied = false
    }
  }
}

function copyFlags(values: readonly string[]): Flags { const flags = new Flags(); flags.add([...values]); return flags }

export interface OwnershipTransaction extends Transaction { preflight(after: boolean): void }

function withItemSectors(own: OwnershipTransaction, sector: SectorPlacementTransaction): OwnershipTransaction {
  let ownApplied = false, sectorApplied = false
  return {
    preflight(after) { own.preflight(after); sector.preflight(after) },
    apply() {
      own.preflight(false); sector.preflight(false)
      try { own.apply(); ownApplied = true; sector.apply(); sectorApplied = true }
      catch (error) { if (sectorApplied) sector.rollback(); if (ownApplied) own.rollback(); ownApplied = sectorApplied = false; throw error }
    },
    rollback() {
      if (!ownApplied) return
      own.preflight(true); if (sectorApplied) sector.preflight(true)
      if (sectorApplied) sector.rollback()
      own.rollback(); ownApplied = sectorApplied = false
    }
  }
}

export interface InventoryItem { id: string; slot: number; label: string; type: string; prototypeId: number; quantity?: number; weight?: number; weightProfile?: 'original-starting-armor-v1'; equipSlots?: EquipmentSlot[]; equippedSlot?: EquipmentSlot }
export interface OwnerRecord { initialMap: AuthorityMap; entity: AuthorityEntity; component: InventoryComponent; entries: InventoryEntry[]; usableContainer: boolean; inventorySource: number; lockedKeyId?: number }
export interface ItemRecord { initialMap: AuthorityMap; entity: ItemEntity; initialOwner: string | null; initialSlot: number | null; type: string; prototypeId: number; invLocation: number; initialLocation: Position | null; identity: string; weightIdentity?: string; keyComponent?: AuthorityEntity['key']; quantity?: number; movable?: boolean; groundCapable?: boolean; visualComponent?: VisualComponent; itemComponent?: ItemComponent; baseComponent?: AuthorityEntity['base']; initialBaseFlags?: string[]; initialOffset?: { x: number; y: number }; mutableGold?: boolean; dynamicGold?: boolean; nativeItem?: boolean; dynamicItem?: boolean; goldComponent?: AuthorityEntity['gold']; generatedOwner?: string; identification?: OriginalItemIdentificationProfile; originalItemGrid?: number }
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
interface GeneratedOwnerRecord {
  readonly owner: OwnerRecord
  readonly items: ReadonlyMap<string, ItemRecord>
  readonly identity: () => void
  readonly review: () => boolean
}
interface GeneratedUniverseProof {
  readonly groups: Map<string, GeneratedOwnerRecord>
  readonly active: Set<string>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  readonly check: () => void
}
export interface DestroyedItemState { id: string; location: Position; mapId?: string }
export interface NativeItemPose { readonly mapId: string | null; readonly location: Position; readonly offset: Position }
export interface OwnershipSnapshot { owners: { id: string; inventoryIndex: number; items: InventoryEntry[] }[]; items: { id: string; parent: string | null; groundLocation: Position | null; groundMapId?: string | null; inventoryLocation?: number; identified?: boolean; nativePose?: NativeItemPose }[]; destroyed: DestroyedItemState[] }
export interface OwnershipItemView { readonly entity: ItemEntity; readonly parent: string | null; readonly invLocation: number; readonly location: Position; readonly map: AuthorityMap; readonly destroyed: boolean }
export interface DestructionDrop { readonly holder: AuthorityEntity | null; readonly holderId: string | null; readonly location: Position; readonly map: AuthorityMap }
export interface ForcedRemovalToken { readonly itemId: string; readonly holder: AuthorityEntity; readonly holderId: string }
export interface NativeOwnerSourceProjection { readonly inventory: readonly InventoryEntry[]; readonly inventoryIndex: number }
function ownerSourceProjection(entries: readonly InventoryEntry[]): NativeOwnerSourceProjection {
  return Object.freeze({ inventory: Object.freeze(entries.map(entry => Object.freeze({ ...entry }))), inventoryIndex: entries.length })
}
export interface NativeDropTarget { readonly mapId: string; readonly location: Position }
interface NativeItemUniverseProof { readonly active: ReadonlyMap<string, ItemRecord>; readonly retained: ReadonlyMap<string, ItemRecord>; readonly registry: ReadonlyMap<string, AuthorityEntity>; check(): void }
interface OwnershipCandidate { snapshot: OwnershipSnapshot; records: Map<string, ItemRecord>; originalGoldRecipients: Set<string>; removed: Map<string, DestructionDrop>; forced: Map<string, ForcedRemovalToken>; nativeItems?: object; destructionHolders: Set<string>; checkBaseline(): void; sealed: boolean; coordinated?: boolean; inventoryChanged?: boolean; transaction?: OwnershipTransaction }
export interface GroundItem { id: string; kind: string; label: string; type: string; prototypeId: number; location: Position; mapId?: string }
export interface ActorInventory { ownerId: string; items: InventoryItem[]; carrying?: CarryingState; equipment?: EquipmentView }
export interface ItemResult { kind: string; itemId?: string | null; itemIds?: string[]; targetId?: string; items?: InventoryItem[]; inventory?: ActorInventory; ground?: GroundItem }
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
export interface OwnershipOptions { canTakeFrom?: (entity: AuthorityEntity) => boolean; containerPolicy?: (entity: AuthorityEntity) => ContainerPolicy; canAccessContainer?: (entity: AuthorityEntity, actor: AuthorityEntity) => ContainerPolicy; getCarryCapacity?: () => number | null; equipmentItems?: ReadonlySet<string>; isEquipped?: (id: string) => boolean
  /** Reviewed source recipes are retained verbatim. Admission of the existing
   * reciprocal inventory does not grant container access or implement restock. */
  inventorySources?: ReadonlyMap<string, number>
  readonly reviewedCarriedArmor?: readonly ReviewedCarriedArmor[]
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedInventoryItem[]
}
type Placement = [ItemRecord, Position, boolean, AuthorityMap?, boolean?]
/** Immutable content universe plus whole Generic and standalone Key transfers. */
export default class InventoryOwnership {
  readonly bindingMap: AuthorityMap
  get map(): AuthorityMap { return activeAuthorityMap(this.bindingMap) }
  private get multipleMaps(): boolean { return authorityMaps(this.bindingMap).length > 1 }
  declare actor: ActorEntity
  declare containerPolicy: (entity: AuthorityEntity) => ContainerPolicy
  declare canTakeFrom: (entity: AuthorityEntity) => boolean
  declare canAccessContainer: (entity: AuthorityEntity, actor: AuthorityEntity) => ContainerPolicy
  declare owners: Map<string, OwnerRecord>
  declare items: Map<string, ItemRecord>
  declare invalidBaseline: boolean
  declare standaloneKeys: boolean
  declare movableCount: number
  declare getCarryCapacity: (() => number | null) | undefined
  readonly equipmentItems: ReadonlySet<string>
  readonly isEquipped: (id: string) => boolean
  private destroyed = new Map<string, DestroyedItemState>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, OwnershipCandidate>()
  private readonly destroyable = new Set<string>()
  private destructionReview?: (entity: ItemEntity) => boolean
  private destructionProfileBound = false
  private goldReview?: (entity: ItemEntity) => boolean
  private goldRemoved?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void
  private nativeItemReview?: (entity: ItemEntity) => boolean
  private readonly nativeItemRecords = new WeakMap<ItemEntity, ItemRecord>()
  private readonly nativeItemUniverses = new WeakMap<object, NativeItemUniverseProof>()
  private readonly removalTokens = new WeakMap<ForcedRemovalToken, { draft: ScriptTransactionDraft; record: ItemRecord; used: boolean }>()
  private nativeItemPoses = new Map<string, NativeItemPose>()
  private nativeItemParents = new Map<string, string | null>()
  private ownerInventoryProjections = new Map<string, { readonly inventory: readonly InventoryEntry[]; readonly projection: NativeOwnerSourceProjection }>()
  private readonly fixedItems = new Map<string, ItemRecord>()
  private readonly fixedOwners = new Map<string, OwnerRecord>()
  private generatedGroups = new Map<string, GeneratedOwnerRecord>()
  private activeGenerated = new Set<string>()
  private readonly generatedUniverses = new WeakMap<object, GeneratedUniverseProof>()
  private originalGoldGrid = false
  private nativeGoldLocations = new Map<string, number>()
  private nativeGoldOwners = new Set<string>()
  private fixedNativeGoldOwners = new Set<string>()
  private validateOriginalGrid?: (snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) => void
  private readonly carriedArmor = new Map<string, () => number>()
  private identificationReview?: (entity: ItemEntity) => readonly string[] | null
  private readonly identificationProfiles = new WeakMap<ItemEntity, OriginalItemIdentificationProfile>()
  private readonly identificationFlagObjects = new WeakMap<ItemEntity, ItemComponent['flags']>()
  private readonly identificationIdentities = new WeakMap<ItemEntity, { id: string; sourcePath: string; base: ItemEntity['base']; item: ItemEntity['item']; prototype: number; map: AuthorityMap }>()
  private identifiedItems = new Map<string, boolean>()
  private originalItemGridReview?: (entity: ItemEntity) => number | null
  private validateOriginalItemGrid?: (snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) => void
  private readonly originalItemGridProfiles = new WeakMap<ItemEntity, { readonly location: number; readonly id: string; readonly sourcePath: string; readonly base: ItemEntity['base']; readonly item: ItemComponent; readonly prototype: number; readonly map: AuthorityMap }>()
  private originalItemLocations = new Map<string, number>()
  private readonly quarantinedItems: readonly ReviewedUnlistedInventoryItem[]
  lifecycleRevision = 0

  /** Immutable source admission only. This callback must prove the supplied
   * baseline against original content, not copy whichever flags happen to be
   * present. Later item births use the same captured source profile. */
  bindIdentificationProfile(review: (entity: ItemEntity) => readonly string[] | null): void {
    if (this.identificationReview || this.generatedGroups.size || [...this.items.values()].some(item => item.dynamicGold) || typeof review !== 'function') throw new Error('Identification source profile must bind once before dynamic births')
    this.validateCurrent()
    const profiles = new Map<ItemRecord, OriginalItemIdentificationProfile>()
    for (const record of this.items.values()) {
      const source = this.readIdentificationSource(review, record.entity)
      if (source === null) continue
      if (this.carriedArmor.has(record.entity.sourcePath)) throw new Error('Reviewed carried Armor does not support mutable identification')
      const profile = captureOriginalItemIdentification(source)
      if (!(record.entity.item.flags instanceof Flags)) throw new Error('Identification requires the engine Flags component')
      validateOriginalItemIdentification(profile, record.entity.item.flags, profile.initiallyIdentified)
      profiles.set(record, profile)
    }
    this.identificationReview = review
    for (const [record, profile] of profiles) { record.identification = profile; this.captureIdentification(record.entity, profile) }
  }
  private readIdentificationSource(review: (entity: ItemEntity) => readonly string[] | null, entity: ItemEntity): readonly string[] | null {
    const value = review(entity)
    if (value && ['object', 'function'].includes(typeof value) && typeof Reflect.get(value, 'then') === 'function') {
      void Promise.resolve(value).catch(() => {}); throw new Error('Identification source review must finish synchronously')
    }
    return value
  }
  private identificationIdentityMatches(entity: ItemEntity): boolean {
    const source = this.identificationIdentities.get(entity)
    return !!source && entity.id === source.id && entity.sourcePath === source.sourcePath && entity.base === source.base && entity.item === source.item && entity.base.prototype === source.prototype && entity.item.flags === this.identificationFlagObjects.get(entity)
  }
  private captureIdentification(entity: ItemEntity, profile: OriginalItemIdentificationProfile): void {
    if (!(entity.item.flags instanceof Flags)) throw new Error('Identification requires the engine Flags component')
    this.identificationProfiles.set(entity, profile); this.identificationFlagObjects.set(entity, entity.item.flags)
    this.identificationIdentities.set(entity, { id: entity.id, sourcePath: entity.sourcePath, base: entity.base, item: entity.item, prototype: entity.base.prototype, map: entity.map })
  }
  private enrollIdentification(entity: ItemEntity): OriginalItemIdentificationProfile | undefined {
    const existing = this.identificationProfiles.get(entity)
    if (existing) {
      if (this.identificationIdentityMatches(entity)) return existing
      const before = this.identificationIdentities.get(entity)!
      if (before.map.entityManager.entities.get(before.id) === entity || entity.map.entityManager.entities.get(entity.id) === entity ||
        [...this.items.values()].some(record => record.entity === entity) || [...this.generatedGroups.values()].some(group => [...group.items.values()].some(record => record.entity === entity))) throw new Error('Live identified allocation identity changed')
      // Manager may reuse a disposed, never-published pooled Entity. Only
      // this explicit birth path may seek a new source approval for it.
      this.identificationProfiles.delete(entity); this.identificationFlagObjects.delete(entity); this.identificationIdentities.delete(entity)
    }
    if (!this.identificationReview) return undefined
    const source = this.readIdentificationSource(this.identificationReview, entity)
    if (source === null) return undefined
    const profile = captureOriginalItemIdentification(source)
    validateOriginalItemIdentification(profile, entity.item.flags, profile.initiallyIdentified)
    // Metadata belongs to this exact allocated instance; no live world state
    // or physical flag changes are made while a birth is being prepared.
    this.captureIdentification(entity, profile)
    return profile
  }
  itemFlagsForIdentity(entity: ItemEntity): readonly string[] {
    const profile = this.identificationProfiles.get(entity)
    if (!profile) return [...entity.item.flags]
    if (!this.identificationIdentityMatches(entity)) throw new Error('Identified item allocation or Flags instance changed')
    validateOriginalItemIdentification(profile, entity.item.flags, this.identifiedItems.get(entity.sourcePath) ?? profile.initiallyIdentified)
    return profile.sourceFlags
  }
  private itemIdentity(entity: ItemEntity, original?: { invLocation: number; baseFlags: readonly string[] }, mutableGold = false): string {
    return fixedItemIdentity(entity, original, mutableGold, this.itemFlagsForIdentity(entity), this.itemInventoryLocationForIdentity(entity))
  }

  /** Approve independently proved native non-Gold locations, never whichever
   * cells happen to be live. Footprints and complete owner layouts remain the
   * required source-backed host validator's responsibility. */
  bindOriginalItemGrid(review: (entity: ItemEntity) => number | null,
    validate: (snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) => void): void {
    if (this.originalItemGridReview || this.generatedGroups.size || [...this.items.values()].some(row => row.dynamicGold) || typeof review !== 'function' || typeof validate !== 'function') throw new Error('Original item grid must bind once before dynamic births')
    this.validateCurrent()
    const approved = new Map<ItemRecord, number>(), snapshot = this.rawSnapshot(), candidateRecords = new Map(this.items)
    for (const [id, record] of this.items) {
      const location = this.readOriginalItemGridSource(review, record.entity)
      if (location === null) continue
      if (record.type === 'Gold' || this.carriedArmor.has(id) || record.entity.item.invLocation !== location) throw new Error('Unreviewed original item grid baseline')
      this.checkOriginalItemLocation(location, location, record.initialOwner ? this.owners.get(record.initialOwner)?.entity.base.type : undefined, false)
      approved.set(record, location); snapshot.items.find(row => row.id === id)!.inventoryLocation = location
      candidateRecords.set(id, { ...record, originalItemGrid: location })
    }
    this.checkOriginalItemGrid(validate, snapshot, candidateRecords)
    this.validateCurrent()
    for (const [record, location] of approved) if (record.entity.item.invLocation !== location) throw new Error('Original item grid source changed during binding')
    this.originalItemGridReview = review; this.validateOriginalItemGrid = validate
    for (const [record, location] of approved) { record.originalItemGrid = location; this.captureOriginalItemGrid(record.entity, location); this.originalItemLocations.set(record.entity.sourcePath, location) }
  }
  private readOriginalItemGridSource(review: (entity: ItemEntity) => number | null, entity: ItemEntity): number | null {
    const location: unknown = review(entity)
    if (location && ['object', 'function'].includes(typeof location) && typeof Reflect.get(location as object, 'then') === 'function') {
      void Promise.resolve(location).catch(() => {}); throw new Error('Original item grid source review must finish synchronously')
    }
    if (location !== null && (!integer(location) || location < 0 || entity.base.type === 'Gold')) throw new Error('Invalid independently reviewed original item grid location')
    return location
  }
  private originalItemGridIdentityMatches(entity: ItemEntity): boolean {
    const profile = this.originalItemGridProfiles.get(entity)
    return !!profile && entity.id === profile.id && entity.sourcePath === profile.sourcePath && entity.base === profile.base && entity.item === profile.item && entity.base.prototype === profile.prototype
  }
  private captureOriginalItemGrid(entity: ItemEntity, location: number): void {
    this.originalItemGridProfiles.set(entity, Object.freeze({ location, id: entity.id, sourcePath: entity.sourcePath, base: entity.base, item: entity.item, prototype: entity.base.prototype, map: entity.map }))
  }
  private enrollOriginalItemGrid(entity: ItemEntity): number | undefined {
    const before = this.originalItemGridProfiles.get(entity)
    if (before) {
      if (this.originalItemGridIdentityMatches(entity)) return before.location
      if (before.map.entityManager.entities.get(before.id) === entity || entity.map.entityManager.entities.get(entity.id) === entity ||
        [...this.items.values()].some(row => row.entity === entity) || [...this.generatedGroups.values()].some(group => [...group.items.values()].some(row => row.entity === entity))) throw new Error('Live original grid allocation identity changed')
      this.originalItemGridProfiles.delete(entity)
    }
    if (!this.originalItemGridReview) return undefined
    const location = this.readOriginalItemGridSource(this.originalItemGridReview, entity)
    if (location === null) return undefined
    if (entity.item.invLocation !== location) throw new Error('Original grid birth differs from independently reviewed location')
    this.captureOriginalItemGrid(entity, location); return location
  }
  /** Return source identity only after the central live projection is valid. */
  itemInventoryLocationForIdentity(entity: ItemEntity): number {
    const profile = this.originalItemGridProfiles.get(entity)
    if (!profile) return entity.item.invLocation
    if (!this.originalItemGridIdentityMatches(entity) || entity.base.type === 'Gold') throw new Error('Original grid item allocation changed')
    const expected = this.destroyed.has(entity.sourcePath) ? -1 : this.originalItemLocations.get(entity.sourcePath) ?? profile.location
    if (entity.item.invLocation !== expected) throw new Error('Original item grid projection changed')
    return profile.location
  }
  private checkOriginalItemLocation(value: unknown, source: number, ownerType: string | undefined, destroyed: boolean): asserts value is number {
    if (!integer(value) || (destroyed ? value !== -1 : value < 0)) throw new Error('Invalid original item grid location')
    if (destroyed) return
    const sourceSpecial = originalInventorySpecialLocation(source), special = originalInventorySpecialLocation(value)
    if (sourceSpecial || special) { if (value !== source) throw new Error('Original item grid cannot change worn or hotkey locations'); return }
    if (value >= (ownerType === 'Container' ? 960 : 120)) throw new Error('Original item grid is outside its owner bounds')
  }
  private checkOriginalItemGrid(validate: (snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) => void,
    snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>): void {
    const before = JSON.stringify(snapshot), entries = [...records], result: unknown = validate(snapshot, records)
    if (result && ['object', 'function'].includes(typeof result) && typeof Reflect.get(result as object, 'then') === 'function') void Promise.resolve(result).catch(() => {})
    if (result !== undefined || JSON.stringify(snapshot) !== before || records.size !== entries.length || [...records].some(([id, row], index) => id !== entries[index]![0] || row !== entries[index]![1])) throw new Error('Original item grid validation must be synchronous and read only')
  }
  /** Arrangement changes icons only. The saved owner list/order, parents,
   * source capabilities, equipment and Gold locations are not changed here. */
  stageInventoryLocations(ownerId: string, rows: readonly { readonly id: string; readonly inventoryLocation: number }[], draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      ownerId = ownerId === this.actor.id ? this.actor.sourcePath : ownerId
      if (!this.originalItemGridReview || typeof ownerId !== 'string' || !Array.isArray(rows) || rows.length > MAX_ITEMS) throw new Error('Original item grid staging is unavailable')
      const candidate = this.candidate(draft), owner = candidate.snapshot.owners.find(row => row.id === ownerId), holder = this.owners.get(ownerId), ids = new Set<string>()
      if (!owner || !holder) throw new Error('Unknown original item grid owner')
      for (const row of rows) {
        if (!exactKeys(row, ['id', 'inventoryLocation']) || typeof row.id !== 'string' || ids.has(row.id)) throw new Error('Invalid original item grid batch')
        ids.add(row.id)
        const record = candidate.records.get(row.id), item = candidate.snapshot.items.find(item => item.id === row.id)
        if (record?.originalItemGrid === undefined || record.type === 'Gold' || !item || item.parent !== ownerId || owner.items.filter(entry => entry.id === row.id).length !== 1 || candidate.removed.has(row.id) || candidate.snapshot.destroyed.some(item => item.id === row.id)) throw new Error('Unreviewed or unowned original grid item')
        this.itemInventoryLocationForIdentity(record.entity)
        this.checkOriginalItemLocation(row.inventoryLocation, record.originalItemGrid, holder.entity.base.type, false)
        item.inventoryLocation = row.inventoryLocation
      }
    })
  }
  isIdentified(id: string, draft?: ScriptTransactionDraft): boolean {
    const candidate = draft ? this.candidates.get(draft) : undefined, record = (candidate?.records ?? this.items).get(id)
    if (!record?.identification) throw new Error('Unreviewed item identification')
    this.itemFlagsForIdentity(record.entity)
    const row = candidate?.snapshot.items.find(item => item.id === id)
    return row?.identified ?? this.identifiedItems.get(id) ?? record.identification.initiallyIdentified
  }
  identifyItems(ids: readonly string[], draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      if (!Array.isArray(ids) || ids.length > MAX_ITEMS || new Set(ids).size !== ids.length) throw new Error('Invalid identify-all selection')
      const candidate = this.candidate(draft)
      for (const id of ids) {
        const record = candidate.records.get(id), row = candidate.snapshot.items.find(item => item.id === id)
        if (!record?.identification || !row || candidate.snapshot.destroyed.some(item => item.id === id)) throw new Error('Unreviewed or destroyed identify-all item')
        this.itemFlagsForIdentity(record.entity)
        row.identified = true
      }
    })
  }
  constructor(map: AuthorityMap, actor: ActorEntity, { canTakeFrom = () => false, containerPolicy, canAccessContainer, getCarryCapacity, equipmentItems, isEquipped, inventorySources = new Map(), reviewedCarriedArmor = [], reviewedUnlistedItems = [] }: OwnershipOptions = {}) {
    this.bindingMap = map; this.actor = actor
    this.getCarryCapacity = getCarryCapacity
    this.equipmentItems = new Set(equipmentItems)
    this.isEquipped = isEquipped || (() => false)
    // Structural content eligibility never depends on current possession.
    // Actual commands separately recheck access, including a currently held key.
    this.containerPolicy = containerPolicy || (entity => canTakeFrom(entity) ? { locked: false } :
      error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers'))
    this.canTakeFrom = entity => !this.containerPolicy(entity).code
    this.canAccessContainer = canAccessContainer || (entity => this.containerPolicy(entity))
    this.owners = new Map(); this.items = new Map(); this.invalidBaseline = false
    this.quarantinedItems = this.captureUnlistedItems(reviewedUnlistedItems)
    const sources = new Map(inventorySources)
    for (const [id, source] of sources) if (typeof id !== 'string' || !id || !integer(source) || source < 1 || source > 0x7fffffff) throw new Error('Invalid reviewed inventory source')
    for (const entity of entitiesOf(map)) {
      const component = componentOf(entity)
      // Absent recovered metadata remains unknown, particularly the original
      // controlled actor. Never turn an omitted field into an empty inventory.
      if (!component || !Object.hasOwn(component, 'inventory')) continue
      const inventorySource = sources.get(entity.sourcePath) ?? 0
      const validated = validateOwnership(map, entity, 'UNSUPPORTED_CONTAINER', inventorySource, this.quarantinedItems)
      if (validated.code !== undefined || this.owners.has(entity.sourcePath)) { this.invalidBaseline = true; continue }
      const policy = entity.base.type === 'Container' ? this.containerPolicy(entity) : null
      const usableContainer = !!policy && !policy.code && !policy.locked
      sources.delete(entity.sourcePath)
      this.owners.set(entity.sourcePath, { initialMap: entity.map, entity, component, entries: copyEntries(component.inventory), usableContainer, inventorySource,
        ...(policy && !policy.code && policy.locked ? { lockedKeyId: policy.keyId } : {}) })
      for (const row of validated.items) {
        const item = entitiesOf(map).find(candidate => candidate.sourcePath === row.id) as ItemEntity
        if (this.items.has(row.id)) { this.invalidBaseline = true; continue }
        this.items.set(row.id, { initialMap: item.map, entity: item, initialOwner: entity.sourcePath, initialSlot: row.slot,
          type: row.type, prototypeId: row.prototypeId, invLocation: item.item.invLocation,
          initialLocation: item.base.location ? position(item) : null,
          identity: this.itemIdentity(item), ...(row.type === 'Key' ? { keyComponent: item.key } : {}),
          ...(Object.hasOwn(row, 'quantity') ? { quantity: row.quantity } : {}) })
      }
    }
    if (sources.size) throw new Error('Reviewed inventory source owner is absent or inconsistent')
    // Only explicitly authored, supported parentless Generic objects join the
    // ground universe. Omitted original ownership never means an empty owner.
    for (const entity of entitiesOf(map)) {
      if (!entity.item || !Object.hasOwn(entity.item, 'parent') || entity.item.parent !== null ||
          entity.base.flags.has('Inventory') || !this.groundSupported(entity)) continue
      if (!entity.sourcePath || this.items.has(entity.sourcePath) ||
          !Number.isSafeInteger(entity.base.prototype) || entity.base.prototype < 1 ||
          !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false)) { this.invalidBaseline = true; continue }
      this.items.set(entity.sourcePath, { initialMap: entity.map, entity: entity as ItemEntity, initialOwner: null, initialSlot: null, type: entity.base.type,
        prototypeId: entity.base.prototype, invLocation: entity.item.invLocation,
        initialLocation: position(entity), identity: this.itemIdentity(entity as ItemEntity) })
    }
    const actorKnown = actor.sourcePath === '16086.json' && this.owners.has(actor.sourcePath)
    const initialActor = actorKnown ? validateOwnership(map, actor, 'UNSUPPORTED_CONTAINER', 0, this.quarantinedItems) : null
    this.standaloneKeys = !!initialActor && initialActor.code === undefined && !hasKeyRing(initialActor.items)
    // Fixed point over INITIAL reciprocal ownership only. Initially held keys
    // and keys from unlocked supported containers can admit reviewed locked
    // containers, whose keys may admit later ones. A key behind its own lock or
    // a disconnected cycle never bootstraps itself into the movable universe.
    if (this.standaloneKeys) {
      const attainable = new Set<number>()
      const collect = (ownerId: string) => {
        for (const record of this.items.values()) {
          if (record.initialOwner === ownerId && this.keySupported(record.entity)) attainable.add(record.entity.key!.keyId)
        }
      }
      collect(actor.sourcePath)
      for (const [id, owner] of this.owners) if (owner.usableContainer) collect(id)
      let changed
      do {
        changed = false
        for (const [id, owner] of this.owners) {
          if (!owner.usableContainer && validKeyId(owner.lockedKeyId) &&
              [...attainable].some(keyId => keyMatchesLock(keyId, owner.lockedKeyId))) {
            owner.usableContainer = true; collect(id); changed = true
          }
        }
      } while (changed)
    }
    this.movableCount = 0
    for (const record of this.items.values()) {
      record.baseComponent = record.entity.base
      record.itemComponent = record.entity.item
      record.initialBaseFlags = [...record.entity.base.flags]
      record.initialOffset = record.entity.base.offset ? { x: record.entity.base.offset.x, y: record.entity.base.offset.y } : undefined
      // Capture before the progression service is bound; enforce this separate
      // identity only when a supported live/saved capacity is supplied.
      record.weightIdentity = weightIdentity(record.entity)
      record.movable = actorKnown && (this.genericSupported(record.entity) || this.equipmentSupported(record.entity) ||
        (this.standaloneKeys && this.keySupported(record.entity))) &&
        (record.initialOwner === actor.sourcePath || this.owners.get(record.initialOwner!)?.usableContainer === true || record.initialOwner === null)
      record.groundCapable = this.groundSupported(record.entity)
      if (record.groundCapable) {
        record.visualComponent = record.entity.visual
        record.itemComponent = record.entity.item
        record.entity.ground = record.initialOwner === null
      }
      if (record.movable) this.movableCount++
      this.fixedItems.set(record.entity.sourcePath, record)
    }
    if (!Array.isArray(reviewedCarriedArmor)) throw new Error('Invalid reviewed carried Armor profiles')
    for (const profile of reviewedCarriedArmor) this.bindCarriedArmor(profile)
    for (const [id, owner] of this.owners) {
      this.fixedOwners.set(id, owner)
      this.ownerInventoryProjections.set(id, { inventory: owner.component.inventory, projection: ownerSourceProjection(owner.entries) })
    }
  }

  private captureUnlistedItems(input: readonly ReviewedUnlistedInventoryItem[]): readonly ReviewedUnlistedInventoryItem[] {
    if (!Array.isArray(input) || input.length > 4096) throw new Error('Invalid reviewed unlisted inventory profiles')
    const profiles = input.map(profile => ({ entity: profile?.entity, owner: profile?.owner, review: profile?.review?.bind(profile) }))
    const ids = new Set<string>(), result: ReviewedUnlistedInventoryItem[] = []
    for (const profile of profiles) {
      const { entity, owner, review } = profile, component = owner && componentOf(owner)
      if (!entity?.item || !owner || !component || typeof review !== 'function' || ids.has(entity.sourcePath) ||
        validateOwnership(this.bindingMap, owner, 'UNSUPPORTED_CONTAINER', component.inventorySource, profiles).code) throw new Error('Unlisted inventory source review failed')
      ids.add(entity.sourcePath)
      const id = entity.id, sourcePath = entity.sourcePath, map = entity.map, manager = map.entityManager, base = entity.base, item = entity.item,
        visual = entity.visual, prototype = Reflect.get(entity, 'prototype'), ownerBase = owner.base, ownerId = owner.sourcePath, ownerRuntimeId = owner.id,
        location = base.location, at = position(entity), offset = base.offset, offsets = offset ? [offset.x, offset.y] : null,
        baseFlags = base.flags, itemFlags = item.flags, flagContents = JSON.stringify([[...baseFlags], [...itemFlags]]), identity = this.itemIdentity(entity), weight = weightIdentity(entity),
        parent = Object.getOwnPropertyDescriptor(item, 'parent'), invLocation = Object.getOwnPropertyDescriptor(item, 'invLocation'),
        tileLookup = map.getTile, tile = tileLookup.call(map, ...at), initialBucket = tile?.[base.type],
        tileEntry = initialBucket && typeof initialBucket === 'object' ? Object.getOwnPropertyDescriptor(initialBucket, id) : undefined
      const sectorLookup: unknown = Reflect.get(map, 'getSectorFromLocation')
      const initialSector = typeof sectorLookup === 'function' ? Reflect.apply(sectorLookup, map, [location]) as { entities?: Map<string, AuthorityEntity> } | undefined : undefined
      const sectorMember = initialSector?.entities?.get(id)
      const names = ['base', 'item', 'visual', 'weapon', 'armor', 'ammo', 'gold', 'food', 'scroll', 'spell', 'key', 'generic', 'written', 'keyRing']
      const components = names.filter(name => Reflect.get(entity, name) !== undefined).map(name => {
        const value = Reflect.get(entity, name), inherited = Reflect.get(value, '_prototype')
        const shape = { ...(inherited && Reflect.get(inherited, '_originalData') || {}), ...(Reflect.get(value, '_originalData') || value) }
        return { name, value, shape, source: JSON.stringify(retainedSourceValue(value, shape)) }
      })
      const check = () => {
        if (entity.id !== id || entity.sourcePath !== sourcePath || entity.map !== map || map.entityManager !== manager || manager.entities.get(id) !== entity ||
          entity.base !== base || entity.item !== item || entity.visual !== visual || Reflect.get(entity, 'prototype') !== prototype ||
          owner.id !== ownerRuntimeId || owner.sourcePath !== ownerId || owner.base !== ownerBase || componentOf(owner) !== component ||
          owner.map.entityManager.entities.get(owner.id) !== owner || !sameAuthorityWorld(this.bindingMap, owner.map) || !sameAuthorityWorld(this.bindingMap, map) ||
          base.location !== location || !same(position(entity), at) || base.offset !== offset || offset && (offset.x !== offsets![0] || offset.y !== offsets![1]) ||
          base.flags !== baseFlags || item.flags !== itemFlags || JSON.stringify([[...baseFlags], [...itemFlags]]) !== flagContents ||
          this.itemIdentity(entity) !== identity || weightIdentity(entity) !== weight || !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'parent'), parent) ||
          components.some(row => Reflect.get(entity, row.name) !== row.value || JSON.stringify(retainedSourceValue(row.value, row.shape)) !== row.source) ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'invLocation'), invLocation) || item.parent !== ownerId ||
          entitiesOf(this.bindingMap).some(candidate => componentOf(candidate)?.inventory?.some(row => row.id === sourcePath)) ||
          map.getTile !== tileLookup || tileLookup.call(map, ...at) !== tile || Reflect.get(map, 'getSectorFromLocation') !== sectorLookup) throw new Error('Quarantined source inventory changed')
        const bucket = tile?.[base.type], currentEntry = bucket && typeof bucket === 'object' ? Object.getOwnPropertyDescriptor(bucket, id) : undefined
        if (!sameDescriptor(currentEntry, tileEntry) || initialSector && (typeof sectorLookup !== 'function' || Reflect.apply(sectorLookup, map, [location]) !== initialSector ||
          initialSector.entities?.get(id) !== sectorMember) || review() !== true) throw new Error('Quarantined source inventory registration/review changed')
      }
      check()
      result.push(Object.freeze({ entity, owner, review: () => { check(); return true } }))
    }
    return Object.freeze(result)
  }

  /** Construct an ownership candidate without registering objects or changing
   * the live ledger. The enclosing copy participant owns ECS/spatial admission.
   * Existing retained records keep their first baseline across rewinds. */
  prepareGeneratedUniverse(groups: readonly GeneratedOwnershipGroup[], entityRegistry: ReadonlyMap<string, AuthorityEntity> = this.bindingMap.entityManager.entities): GeneratedOwnershipUniverse {
    this.validateCurrent()
    if (!Array.isArray(groups) || groups.length > 4096 || !(entityRegistry instanceof Map)) throw new Error('Invalid generated ownership catalogue')
    for (const [id, entity] of this.bindingMap.entityManager.entities) if (entityRegistry.get(id) !== entity) throw new Error('Generated candidate replaced an existing canonical entity')
    const retained = new Map<string, GeneratedOwnerRecord>(), active = new Set<string>()
    const owners = new Map(this.fixedOwners), records = new Map([...this.items].filter(([, row]) => !row.generatedOwner))
    const occupied = new Set([...this.fixedOwners.keys(), ...this.fixedItems.keys()])
    for (const input of [...groups]) {
      if (!input || typeof input.active !== 'boolean' || typeof input.review !== 'function' || !Array.isArray(input.items) || input.items.length !== 7) throw new Error('Invalid generated ownership group')
      const entity = input.owner, id = entity?.sourcePath
      if (typeof id !== 'string' || !id || entity.id !== id || retained.has(id) || occupied.has(id)) throw new Error('Generated owner identity collision')
      const previous = this.generatedGroups.get(id)
      let group: GeneratedOwnerRecord
      if (previous) {
        if (previous.owner.entity !== entity || input.items.some((item: ItemEntity, index: number) => item !== [...previous.items.values()][index]?.entity)) throw new Error('Retained generated ownership identity changed')
        group = previous
      } else group = this.captureGeneratedGroup(input)
      group.identity()
      if (input.review() !== true || group.review() !== true) throw new Error('Generated ownership source review failed')
      retained.set(id, group); occupied.add(id)
      for (const [itemId, record] of group.items) {
        if (occupied.has(itemId)) throw new Error('Generated item identity collision')
        occupied.add(itemId)
        if (entityRegistry.get(record.entity.id) !== record.entity) throw new Error('Generated item is absent from the candidate registry')
      }
      if (entityRegistry.get(entity.id) !== entity) throw new Error('Generated owner is absent from the candidate registry')
      if (input.active) {
        active.add(id); owners.set(id, group.owner)
        for (const [itemId, record] of group.items) records.set(itemId, record)
      }
    }
    if ([...this.generatedGroups.keys()].some(id => !retained.has(id))) throw new Error('Retained generated ownership group was omitted')
    const registryRows = [...entityRegistry], ownerRows = [...owners], itemRows = [...records], groupRows = [...retained], activeRows = [...active]
    const sameMap = <K, V>(value: ReadonlyMap<K, V>, rows: readonly (readonly [K, V])[]) => value.size === rows.length && [...value].every(([key, row], index) => key === rows[index]![0] && row === rows[index]![1])
    const check = () => {
      if (!sameMap(entityRegistry, registryRows) || !sameMap(owners, ownerRows) || !sameMap(records, itemRows) || !sameMap(retained, groupRows) ||
        active.size !== activeRows.length || [...active].some((id, index) => id !== activeRows[index])) throw new Error('Generated ownership candidate was superseded')
      for (const group of retained.values()) { group.identity(); if (group.review() !== true) throw new Error('Generated ownership source review failed') }
    }
    const generated = Object.freeze({})
    this.generatedUniverses.set(generated, { groups: retained, active, registry: entityRegistry, check })
    const initialSnapshot = this.rawSnapshot()
    initialSnapshot.owners = initialSnapshot.owners.filter(row => owners.has(row.id))
    initialSnapshot.items = initialSnapshot.items.filter(row => records.has(row.id))
    initialSnapshot.destroyed = initialSnapshot.destroyed.filter(row => records.has(row.id))
    for (const id of active) {
      const group = retained.get(id)!
      if (!this.activeGenerated.has(id)) {
        initialSnapshot.owners.push({ id, inventoryIndex: group.owner.entries.length, items: copyEntries(group.owner.entries) })
        for (const [itemId, record] of group.items) initialSnapshot.items.push({ id: itemId, parent: id, groundLocation: null, ...(this.multipleMaps ? { groundMapId: null } : {}),
          ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}), ...(record.originalItemGrid !== undefined ? { inventoryLocation: record.originalItemGrid } : {}) })
      }
    }
    initialSnapshot.owners.sort((a, b) => a.id.localeCompare(b.id)); initialSnapshot.items.sort((a, b) => a.id.localeCompare(b.id))
    const allRetained = new Map(records)
    for (const group of retained.values()) for (const [id, record] of group.items) allRetained.set(id, record)
    return { records, retained: allRetained, owners, generated, initialSnapshot }
  }

  private captureGeneratedGroup(input: GeneratedOwnershipGroup): GeneratedOwnerRecord {
    const entity = input.owner, component = entity.critter, base = entity.base, npc = entity.npc, id = entity.sourcePath
    const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'], prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
    if (base.type !== 'Npc' || base.prototype !== 17139 || !component || !npc || entity.item || !Object.hasOwn(component, 'inventory') ||
      component.inventorySource !== 0 || component.inventoryIndex !== 7 || !Array.isArray(component.inventory) || component.inventory.length !== 7 ||
      !base.flags.has('Dynamic') || base.flags.hasAny(['Inventory', 'Off', 'Destroyed', 'Invulnerable']) || !npc.flags?.has('Generated') ||
      component.progressionSupported !== undefined || component.equipmentSupported !== undefined || component.combatSupported !== undefined) throw new Error('Unsupported generated ownership source')
    const items = new Map<string, ItemRecord>(), itemChecks: (() => void)[] = []
    for (const [slot, item] of input.items.entries()) {
      const itemId = item?.sourcePath, entry = component.inventory[slot]
      if (!item || typeof itemId !== 'string' || !itemId || item.id !== itemId || items.has(itemId) || !exactKeys(entry, ['id', 'slot']) || entry.id !== itemId || entry.slot !== slot ||
        item.base.type !== kinds[slot] || item.base.prototype !== prototypes[slot] || !item.item || item.gold || componentOf(item) ||
        !Object.hasOwn(item.item, 'parent') || item.item.parent !== id || !integer(item.item.invLocation) || item.item.invLocation < 0 ||
        !item.base.flags.has('Inventory') || !item.base.flags.has('Dynamic') || item.base.flags.hasAny(['Off', 'Destroyed']) || item.item.groundTransferSupported !== undefined ||
        !sameAuthorityWorld(this.bindingMap, item.map) || !validPosition(position(item)) || !item.map.getTile(...position(item)) ||
        item.base.location.x < 0 || item.base.location.y < 0 || item.base.location.x >= item.map.width * 64 || item.base.location.y >= item.map.height * 64 ||
        item.base.offset && (!integer(item.base.offset.x) || !integer(item.base.offset.y)) || item.base.type === 'Ammo' && (!integer(item.ammo?.quantity) || item.ammo.quantity < 1)) throw new Error('Invalid generated source child')
      const identification = this.enrollIdentification(item), originalItemGrid = this.enrollOriginalItemGrid(item)
      const record: ItemRecord = { initialMap: item.map, entity: item, initialOwner: id, initialSlot: slot, type: item.base.type, prototypeId: item.base.prototype,
        invLocation: item.item.invLocation, initialLocation: position(item), identity: this.itemIdentity(item), weightIdentity: weightIdentity(item),
        ...(item.base.type === 'Ammo' ? { quantity: item.ammo!.quantity } : {}), movable: false, groundCapable: false,
        baseComponent: item.base, itemComponent: item.item, initialBaseFlags: [...item.base.flags],
        initialOffset: item.base.offset ? { x: item.base.offset.x, y: item.base.offset.y } : undefined, generatedOwner: id, ...(identification ? { identification } : {}), ...(originalItemGrid !== undefined ? { originalItemGrid } : {}) }
      const location = item.base.location, offset = item.base.offset
      itemChecks.push(() => { if (item.id !== itemId || item.sourcePath !== itemId || item.base !== record.baseComponent || item.item !== record.itemComponent ||
        item.base.location !== location || item.base.offset !== offset || item.map !== record.initialMap || !same(position(item), record.initialLocation!) ||
        offset && (offset.x !== record.initialOffset!.x || offset.y !== record.initialOffset!.y) || this.itemIdentity(item) !== record.identity || weightIdentity(item) !== record.weightIdentity ||
        item.gold || componentOf(item)) throw new Error('Generated source child identity changed') })
      Object.freeze(record.initialLocation); Object.freeze(record.initialBaseFlags); Object.freeze(record.initialOffset)
      items.set(itemId, Object.freeze(record))
    }
    const owner: OwnerRecord = { initialMap: entity.map, entity, component, entries: copyEntries(component.inventory), usableContainer: false, inventorySource: 0 }
    const review = input.review.bind(input)
    const identity = () => {
      if (entity.id !== id || entity.sourcePath !== id || entity.base !== base || base.type !== 'Npc' || base.prototype !== 17139 || entity.critter !== component || entity.npc !== npc ||
        entity.item || component.inventorySource !== 0 || !sameAuthorityWorld(this.bindingMap, entity.map) || component.progressionSupported !== undefined ||
        component.equipmentSupported !== undefined || component.combatSupported !== undefined) throw new Error('Generated owner identity changed')
      for (const check of itemChecks) check()
    }
    for (const entry of owner.entries) Object.freeze(entry)
    Object.freeze(owner.entries); Object.freeze(owner)
    return Object.freeze({ owner, items, identity, review })
  }

  private bindCarriedArmor(profile: ReviewedCarriedArmor): void {
    const invalid: () => never = () => { throw new Error('Unsupported or changed reviewed carried Armor') }
    if (!profile || typeof profile.id !== 'string' || !profile.id || this.carriedArmor.has(profile.id) || typeof profile.review !== 'function') invalid()
    const id = profile.id, source = profile.source, fields = source?.fields, record = this.items.get(id), entity = record?.entity
    if (!source || !Object.isFrozen(source) || !fields || !Object.isFrozen(fields) || source.format !== 'openarcanum-original-starting-clothing' || source.version !== 1 ||
      ![8069, 8130].includes(source.prototypeId) || source.basicPrototypeId !== source.prototypeId - 20 || !/^[a-f0-9]{64}$/.test(source.sourceSha256) ||
      fields.DESCRIPTION !== source.basicPrototypeId || fields.ARMOR_FLAGS !== (source.prototypeId === 8069 ? 10 : 2) || fields.SCRIPTS_IDX !== null || fields.ITEM_PARENT !== null || fields.ITEM_INV_LOCATION !== 0 ||
      !integer(fields.ITEM_WEIGHT) || fields.ITEM_WEIGHT < 0 || fields.ITEM_WEIGHT > 0x7fffffff || !record || !entity || record.initialOwner !== this.actor.sourcePath || this.actor.sourcePath !== '16086.json' ||
      entity.base.type !== 'Armor' || entity.base.prototype !== source.prototypeId || record.movable || this.equipmentItems.has(id) ||
      !integer(record.invLocation) || record.invLocation < 0 || record.invLocation >= 120) invalid()
    for (const key of ['SPELL_FLAGS', 'ITEM_FLAGS', 'ITEM_MAGIC_WEIGHT_ADJ', 'ITEM_MAGIC_TECH_COMPLEXITY', 'ITEM_MANA_STORE', 'ITEM_SPELL_MANA_STORE', 'ITEM_AI_ACTION',
      'ARMOR_MAGIC_AC_ADJ', 'ARMOR_MAGIC_SILENT_MOVE_ADJ', 'ARMOR_UNARMED_BONUS_DAMAGE']) if (!Object.hasOwn(fields, key) || fields[key] !== 0) invalid()
    for (const key of ['ITEM_SPELL_1', 'ITEM_SPELL_2', 'ITEM_SPELL_3', 'ITEM_SPELL_4', 'ITEM_SPELL_5']) if (fields[key] !== 10000) invalid()
    const armor = (entity as ItemEntity & { armor?: { flags: import('./AuthorityTypes').Flags } & Record<string, unknown> }).armor
    const base = entity.base, item = entity.item, spell = entity.spell, baseFlags = base.flags, itemFlags = item.flags, armorFlags = armor?.flags, spellFlags = spell?.flags
    const resistance = armor?.resistanceAdjustment, magicResistance = armor?.magicResistanceAdjustment
    const review = profile.review.bind(profile), weight = fields.ITEM_WEIGHT as number
    const flagSets = [baseFlags, itemFlags, armorFlags, spellFlags].map(flag => (flag as { _set?: unknown } | undefined)?._set)
    const scalarState = () => JSON.stringify([
      ...['weight', 'magicWeightAdj', 'magicTechComplexity', 'manaStore', 'spellManaStore', 'aiAction', 'discipline'].map(key => (item as unknown as Record<string, unknown>)[key]),
      ...['armorClassAdjustment', 'magicArmorClassAdjustment', 'silentMoveAdjustment', 'magicSilentMoveAdjustment', 'unarmedBonusDamage'].map(key => armor?.[key]),
      ...[resistance, magicResistance].map(value => value && typeof value === 'object' ? ['damage', 'fire', 'electrical', 'poison', 'magic'].map(key => (value as Record<string, unknown>)[key]) : value),
      ...[baseFlags, itemFlags, armorFlags, spellFlags].map(flag => flag ? [...flag] : null),
    ])
    if (!armor || !armorFlags || !spell || !spellFlags || item.weight !== weight || item.magicWeightAdj !== 0 || item.magicTechComplexity !== 0 ||
      [...itemFlags].length || [...spellFlags].length || ['manaStore', 'spellManaStore', 'aiAction'].some(key => (item as unknown as Record<string, unknown>)[key] !== 0) ||
      ['magicArmorClassAdjustment', 'magicSilentMoveAdjustment', 'unarmedBonusDamage'].some(key => armor[key] !== 0)) invalid()
    const fingerprint = scalarState(), sourceFingerprint = JSON.stringify(source)
    const stable = () => {
      if (JSON.stringify(source) !== sourceFingerprint || this.items.get(id) !== record || record.entity !== entity || entity.sourcePath !== id || entity.base !== base || entity.item !== item || entity.spell !== spell ||
        (entity as unknown as { armor: unknown }).armor !== armor || entity.base.type !== 'Armor' || entity.base.prototype !== source.prototypeId ||
        armor.resistanceAdjustment !== resistance || armor.magicResistanceAdjustment !== magicResistance ||
        base.flags !== baseFlags || item.flags !== itemFlags || armor.flags !== armorFlags || spell.flags !== spellFlags ||
        [baseFlags, itemFlags, armorFlags, spellFlags].some((flag, index) => (flag as { _set?: unknown })._set !== flagSets[index]) ||
        entity.item.parent !== this.actor.sourcePath || this.isEquipped(id) || entity.item.invLocation !== record.invLocation || scalarState() !== fingerprint) invalid()
    }
    const check = () => {
      stable()
      const accepted: unknown = review(entity)
      if (accepted !== true) {
        if (accepted && (typeof accepted === 'object' || typeof accepted === 'function') && typeof (accepted as { then?: unknown }).then === 'function') void Promise.resolve(accepted).catch(() => {})
        invalid()
      }
      stable()
      return weight
    }
    check(); this.carriedArmor.set(id, check)
  }

  /** Native ground/drop and retained birth admission is separate from owned
   * Generic transfer permissions. A source service must attest each exact
   * allocation; public record flags cannot mint this private capability. */
  bindNativeItemProfile(review: (entity: ItemEntity) => boolean): void {
    if (this.nativeItemReview || typeof review !== 'function' || this.destroyed.size || [...this.items.values()].some(record => record.dynamicItem)) throw new Error('Native item profile must bind once before births')
    this.validateCurrent()
    this.nativeItemReview = review
    for (const record of this.items.values()) if (record.type !== 'Gold' && this.reviewNativeEntity(record.entity)) {
      record.nativeItem = true; record.groundCapable = true; record.visualComponent = record.entity.visual
      record.initialLocation ??= position(record.entity)
      if (record.originalItemGrid === undefined) {
        if (!integer(record.invLocation) || record.invLocation < 0) throw new Error('Native initial item grid is unavailable')
        this.captureOriginalItemGrid(record.entity, record.invLocation)
        record.originalItemGrid = record.invLocation
        this.originalItemLocations.set(record.entity.sourcePath, record.invLocation)
      }
      this.nativeItemRecords.set(record.entity, record)
      this.nativeItemPoses.set(record.entity.sourcePath, this.captureNativePose(record.entity))
      this.nativeItemParents.set(record.entity.sourcePath, record.entity.item.parent)
      record.entity.ground = record.initialOwner === null
    }
    this.validateCurrent()
  }
  private reviewNativeEntity(entity: ItemEntity): boolean {
    const accepted: unknown = this.nativeItemReview?.(entity)
    if (accepted && (typeof accepted === 'object' || typeof accepted === 'function')) void Promise.resolve(accepted).catch(() => {})
    if (accepted !== undefined && typeof accepted !== 'boolean') throw new Error('Native item review must return a synchronous boolean')
    return accepted === true
  }
  private nativeRecord(record: ItemRecord): boolean {
    return record.nativeItem === true && record.type !== 'Gold' && this.nativeItemRecords.get(record.entity) === record && this.reviewNativeEntity(record.entity)
  }
  private nativeGroundRecord(record: ItemRecord): boolean {
    return this.nativeRecord(record) || this.originalGoldGrid && record.mutableGold === true && this.goldReview?.(record.entity) === true
  }
  private captureNativePose(entity: ItemEntity): NativeItemPose {
    const mapId = authorityMapId(entity.map), offset: Position = [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]
    if (this.multipleMaps && !mapId || !this.nativeGroundPositionValid(position(entity), entity.map) || !offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)) throw new Error('Native item pose is unavailable')
    return { mapId, location: position(entity), offset }
  }
  private birthNativePose(record: ItemRecord): NativeItemPose {
    return { mapId: authorityMapId(record.initialMap), location: [...record.initialLocation!], offset: [record.initialOffset?.x ?? 0, record.initialOffset?.y ?? 0] }
  }
  /** Source reviewers use the private lifecycle ledger rather than blessing
   * arbitrary current flags or coordinates. Do not call the source reviewer
   * here: fixed source enrollment itself invokes that reviewer. */
  nativeItemSourceProjection(entity: ItemEntity): { readonly parent: string | null; readonly inventoryLocation: number; readonly location: Position; readonly offset: Position; readonly flags: readonly string[] } | null {
    const record = this.items.get(entity.sourcePath) ?? this.nativeItemRecords.get(entity)
    if (!record || record.entity !== entity || !(record.nativeItem && this.nativeItemRecords.get(entity) === record || record.mutableGold && this.originalGoldGrid && this.goldReview)) return null
    const destroyed = this.destroyed.get(entity.sourcePath), parent = destroyed ? null : this.nativeItemParents.has(entity.sourcePath) ? this.nativeItemParents.get(entity.sourcePath)! : record.initialOwner
    const pose = this.nativeItemPoses.get(entity.sourcePath) ?? this.birthNativePose(record)
    const flags = record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'))
    if (destroyed) flags.push('Destroyed')
    else if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
    return Object.freeze({ parent, inventoryLocation: destroyed ? -1 : record.mutableGold ? this.nativeGoldLocations.get(entity.sourcePath) ?? record.invLocation : this.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid ?? record.invLocation,
      location: Object.freeze([...pose.location]) as unknown as Position, offset: Object.freeze([...pose.offset]) as unknown as Position, flags: Object.freeze(flags) })
  }
  /** Independent of the live inventory component: only successful ownership
   * participants replace this immutable projection. Source hosts use it to
   * permit authentic list changes without blessing external array edits. */
  nativeOwnerSourceProjection(entity: AuthorityEntity): NativeOwnerSourceProjection | null {
    const owner = this.owners.get(entity.sourcePath)
    if (!owner || owner.entity !== entity || owner.component !== componentOf(entity) ||
      entity.map.entityManager.entities.get(entity.id) !== entity) return null
    const source = this.ownerInventoryProjections.get(entity.sourcePath)
    if (!source) return null
    if (owner.component.inventory !== source.inventory || owner.component.inventoryIndex !== source.projection.inventoryIndex ||
      JSON.stringify(owner.component.inventory) !== JSON.stringify(source.projection.inventory)) throw new Error('Native owner inventory projection changed')
    return source.projection
  }
  private ownerProjectionWrite(rows: readonly (readonly [string, readonly InventoryEntry[]])[]): OwnWrite {
    const next = new Map(this.ownerInventoryProjections)
    for (const [id, entries] of rows) next.set(id, { inventory: entries, projection: ownerSourceProjection(entries) })
    return [this, 'ownerInventoryProjections', next]
  }
  isNativeItem(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = (draft ? this.candidates.get(draft)?.records.get(id) : undefined) ?? this.items.get(id)
    return !!record && !this.isDestroyed(id, draft) && this.nativeRecord(record)
  }
  nativeItemRecord(entity: ItemEntity): ItemRecord {
    if (this.nativeItemRecords.has(entity) || !this.reviewNativeEntity(entity) || !ITEM_TYPES.has(entity.base.type) || entity.base.type === 'Gold' || !entity.sourcePath ||
      entity.item.parent !== null || !sameAuthorityWorld(this.bindingMap, entity.map) || !this.nativeGroundPositionValid(position(entity), entity.map)) throw new Error('Unreviewed dynamic native item')
    const identification = this.enrollIdentification(entity), sourceLocation = this.enrollOriginalItemGrid(entity) ?? entity.item.invLocation
    if (!integer(sourceLocation) || sourceLocation < 0 || sourceLocation >= 120) throw new Error('Invalid native item prototype grid')
    if (!this.originalItemGridProfiles.has(entity)) this.captureOriginalItemGrid(entity, sourceLocation)
    const baseFlags = [...entity.base.flags], offset = entity.base.offset ? { x: entity.base.offset.x, y: entity.base.offset.y } : undefined
    const record: ItemRecord = Object.freeze({ initialMap: entity.map, entity, initialOwner: null, initialSlot: null, type: entity.base.type, prototypeId: entity.base.prototype,
      invLocation: sourceLocation, initialLocation: Object.freeze(position(entity)) as unknown as Position,
      identity: this.itemIdentity(entity, { invLocation: sourceLocation, baseFlags }), weightIdentity: weightIdentity(entity),
      baseComponent: entity.base, itemComponent: entity.item, visualComponent: entity.visual, keyComponent: entity.key,
      quantity: entity.base.type === 'Ammo' ? entity.ammo?.quantity : undefined,
      initialBaseFlags: Object.freeze(baseFlags) as unknown as string[], initialOffset: offset ? Object.freeze(offset) : undefined,
      nativeItem: true, dynamicItem: true, movable: false, groundCapable: true, originalItemGrid: sourceLocation, ...(identification ? { identification } : {}) })
    this.nativeItemRecords.set(entity, record)
    return record
  }
  releaseNativeItemRecord(record: ItemRecord): void {
    if (!record.dynamicItem || this.nativeItemRecords.get(record.entity) !== record || this.items.get(record.entity.sourcePath) === record ||
      record.entity.map.entityManager.entities.get(record.entity.id) === record.entity) throw new Error('Cannot release a live or foreign native item proof')
    this.nativeItemRecords.delete(record.entity)
  }
  activeItemRecords(): ReadonlyMap<string, ItemRecord> { return new Map([...this.items].filter(([, record]) => record.dynamicItem && this.nativeRecord(record))) }
  stageItemBirth(record: ItemRecord, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidate(draft), id = record.entity.sourcePath
      if (!record.dynamicItem || !this.nativeRecord(record) || candidate.records.has(id)) throw new Error('Duplicate or unreviewed native item birth')
      candidate.records.set(id, record)
      candidate.snapshot.items.push({ id, parent: null, groundLocation: [...record.initialLocation!],
        ...(this.multipleMaps ? { groundMapId: authorityMapId(record.initialMap) } : {}), inventoryLocation: record.invLocation,
        nativePose: this.birthNativePose(record),
        ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}) })
      candidate.inventoryChanged = true
    })
  }
  prepareNativeItemUniverse(active: readonly ItemRecord[], retained: readonly ItemRecord[], baseUniverse?: GoldOwnershipUniverse,
    registry: ReadonlyMap<string, Entity> = this.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity>): GoldOwnershipUniverse {
    const capture = (rows: readonly ItemRecord[]) => {
      if (!Array.isArray(rows)) throw new Error('Invalid retained native item partition')
      const result = new Map<string, ItemRecord>()
      for (const record of rows) {
        const id = record?.entity.sourcePath
        if (!record?.dynamicItem || !this.nativeRecord(record) || !id || result.has(id)) throw new Error('Unminted retained native item record')
        result.set(id, record)
      }
      return result
    }
    const activeItems = capture(active), retainedItems = capture(retained)
    if ([...activeItems].some(([id, record]) => retainedItems.get(id) !== record)) throw new Error('Active native item has no retained identity')
    const sourceRecords = baseUniverse?.records ?? this.items, sourceRetained = baseUniverse?.retained ?? this.items
    const records = new Map([...sourceRecords].filter(([, record]) => !record.dynamicItem)), kept = new Map([...sourceRetained].filter(([, record]) => !record.dynamicItem))
    for (const [id, record] of activeItems) { if (records.has(id)) throw new Error('Native item conflicts with fixed content'); records.set(id, record) }
    for (const [id, record] of retainedItems) { if (kept.has(id)) throw new Error('Retained native item conflicts with fixed content'); kept.set(id, record) }
    const token = Object.freeze({}), manager = this.bindingMap.entityManager, candidateRegistry = registry as unknown as ReadonlyMap<string, AuthorityEntity>
    const proof: NativeItemUniverseProof = { active: activeItems, retained: retainedItems, registry: candidateRegistry, check: () => {
      for (const [id, record] of retainedItems) if (!this.nativeRecord(record) || record.entity.sourcePath !== id || candidateRegistry.get(record.entity.id) !== record.entity || !sameAuthorityWorld(this.bindingMap, record.entity.map)) throw new Error('Retained native item identity changed')
      if (manager.entities !== candidateRegistry) throw new Error('Native item registry is not installed')
    } }
    this.nativeItemUniverses.set(token, proof)
    return { ...baseUniverse, records, retained: kept, nativeItems: token }
  }
  /** Finalizers use the revoked draft only as a lookup identity. */
  prepareNativeItemDraft(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || ![...candidate.records.values()].some(record => record.dynamicItem)) return
    const records = [...candidate.records.values()].filter(record => record.dynamicItem)
    const universe = this.prepareNativeItemUniverse(records, records, { records: candidate.records, retained: candidate.records }, registry)
    candidate.nativeItems = universe.nativeItems
  }

  /** Opt in only reviewed Gold. Its component identity stays fixed while the
   * currency participant alone owns quantity/cache validation and writes. */
  bindGoldProfile(review: (entity: ItemEntity) => boolean, removed?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void): void {
    if (this.goldReview) throw new Error('Gold ownership profile already bound')
    this.validateCurrent(); this.goldReview = review; this.goldRemoved = removed
    for (const record of this.items.values()) if (record.type === 'Gold' && review(record.entity)) {
      record.mutableGold = true; record.goldComponent = record.entity.gold
      record.identity = this.itemIdentity(record.entity, undefined, true)
    }
  }

  /** Native grid cells and ordered list indices are separate state. This opt-in
   * applies only to reviewed currency; the host must validate actual footprints
   * for the complete candidate, including when restoring a fresh process. */
  bindOriginalGoldGrid(recipientIds: readonly string[], validate: (snapshot: Readonly<OwnershipSnapshot>, records: ReadonlyMap<string, ItemRecord>) => void): void {
    if (!this.goldReview || this.originalGoldGrid || typeof validate !== 'function' || !Array.isArray(recipientIds) || new Set(recipientIds).size !== recipientIds.length) throw new Error('Invalid original Gold grid binding')
    this.validateCurrent()
    const owners = new Set(recipientIds.map(id => id === this.actor.id ? this.actor.sourcePath : id)), locations = new Map<string, number>()
    for (const [id, record] of this.items) if (record.mutableGold) {
      if (!integer(record.entity.item.invLocation) || record.entity.item.invLocation < 0) throw new Error('Invalid initial Gold grid location')
      locations.set(id, record.entity.item.invLocation)
      record.groundCapable = true; record.visualComponent = record.entity.visual; record.entity.ground = record.initialOwner === null
      this.nativeItemPoses.set(id, this.captureNativePose(record.entity))
      this.nativeItemParents.set(id, record.entity.item.parent)
      if (record.initialOwner) owners.add(record.initialOwner)
    }
    for (const id of owners) if (!this.owners.has(id) || this.owners.get(id)!.component.inventory.some((entry, index) => entry.slot !== index)) throw new Error('Original inventory list is not dense')
    // The validator sees source positions, never a synthesized one-cell layout.
    const snapshot = this.rawSnapshot()
    for (const item of snapshot.items) if (this.items.get(item.id)!.mutableGold) item.inventoryLocation = locations.get(item.id)!
    validate(snapshot, this.items)
    this.nativeGoldLocations = locations; this.nativeGoldOwners = owners; this.fixedNativeGoldOwners = new Set(owners); this.validateOriginalGrid = validate; this.originalGoldGrid = true
  }

  /** Currency must attest the source recipient first. This capability owns
   * the native dense-list/grid partition and grants no container access. */
  stageOriginalGoldRecipient(id: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      id = id === this.actor.id ? this.actor.sourcePath : id
      const owner = this.owners.get(id)
      if (!this.originalGoldGrid || !owner || owner.entity.base.type !== 'Npc' || owner.entity.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
        owner.component.inventory.some((entry, index) => entry.slot !== index)) throw new Error('Unreviewed original Gold recipient')
      const candidate = this.candidate(draft)
      if (!candidate.originalGoldRecipients.has(id)) { candidate.originalGoldRecipients.add(id); candidate.inventoryChanged = true }
    })
  }

  goldRecord(entity: ItemEntity): ItemRecord {
    const identification = this.enrollIdentification(entity)
    if (!this.goldReview?.(entity) || !entity.gold || entity.base.type !== 'Gold' || !entity.sourcePath ||
      !sameAuthorityWorld(this.bindingMap, entity.map) || !validPosition(position(entity))) throw new Error('Unreviewed dynamic Gold')
    const flags = [...entity.base.flags]
    if (!flags.includes('Inventory')) flags.push('Inventory')
    return { initialMap: entity.map, entity, initialOwner: null, initialSlot: null, type: 'Gold', prototypeId: entity.base.prototype,
      invLocation: entity.item.invLocation, initialLocation: position(entity), identity: this.itemIdentity(entity, { invLocation: entity.item.invLocation, baseFlags: flags }, true),
      weightIdentity: weightIdentity(entity), baseComponent: entity.base, itemComponent: entity.item, goldComponent: entity.gold,
      initialBaseFlags: flags, initialOffset: entity.base.offset ? { ...entity.base.offset } : undefined,
      mutableGold: true, dynamicGold: true, ...(this.originalGoldGrid ? { groundCapable: true, visualComponent: entity.visual } : {}), ...(identification ? { identification } : {}) }
  }

  activeGoldRecords(): ReadonlyMap<string, ItemRecord> { return new Map([...this.items].filter(([, record]) => record.dynamicGold)) }

  stageGoldBirth(record: ItemRecord, draft: ScriptTransactionDraft): void {
    const candidate = this.candidate(draft), id = record.entity.sourcePath
    if (!record.dynamicGold || !this.goldReview?.(record.entity) || candidate.records.has(id)) throw new Error('Duplicate or unreviewed Gold birth')
    candidate.records.set(id, record)
    candidate.snapshot.items.push({ id, parent: null, groundLocation: this.originalGoldGrid ? [...record.initialLocation!] : null,
      ...(this.multipleMaps ? { groundMapId: this.originalGoldGrid ? authorityMapId(record.initialMap) : null } : {}),
      ...(this.originalGoldGrid ? { nativePose: this.birthNativePose(record) } : {}),
      ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
      ...(this.originalGoldGrid ? { inventoryLocation: record.invLocation } : {}) })
  }

  ownedEntries(id: string, draft?: ScriptTransactionDraft): readonly InventoryEntry[] {
    if (id === this.actor.id) id = this.actor.sourcePath
    const owner = this.owners.get(id)
    if (!owner) throw new Error('Unknown inventory owner')
    const value = draft ? this.candidates.get(draft)?.snapshot.owners.find(row => row.id === id)?.items : undefined
    return copyEntries(value ?? owner.component.inventory)
  }

  /** Normal source transfer hooks/permission checks belong to the caller. This
   * capability stages only the sole reciprocal ownership/list mutation. */
  stageGoldTransfer(id: string, ownerId: string, slot: number, draft: ScriptTransactionDraft, inventoryLocation?: number): void {
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    const candidate = this.candidate(draft), record = candidate.records.get(id), view = this.itemView(id, draft)
    const destination = candidate.snapshot.owners.find(owner => owner.id === ownerId)
    if (!record?.mutableGold || !this.goldReview?.(record.entity) || !view || view.destroyed || !destination || !integer(slot) || slot < 0 || slot >= (this.originalGoldGrid ? MAX_ITEMS : 960)) throw new Error('Unreviewed Gold insertion')
    if (this.originalGoldGrid ? !candidate.originalGoldRecipients.has(ownerId) || !integer(inventoryLocation) || inventoryLocation < 0 || inventoryLocation >= (this.owners.get(ownerId)!.entity.base.type === 'Container' ? 960 : 120) : inventoryLocation !== undefined) throw new Error('Unreviewed Gold grid location')
    if (view.parent !== null) {
      const source = candidate.snapshot.owners.find(owner => owner.id === view.parent)
      if (!source || source.items.filter(row => row.id === id).length !== 1) throw new Error('Gold removal is not reciprocal')
      source.items = source.items.filter(row => row.id !== id); source.inventoryIndex = source.items.length
      if (this.originalGoldGrid) source.items = source.items.map((entry, index) => ({ ...entry, slot: index }))
    }
    if (this.originalGoldGrid && slot !== destination.items.length) throw new Error('Original insertion must append to the ordered list')
    if (destination.items.some(row => row.id === id || row.slot === slot)) throw new Error('Gold inventory slot is occupied')
    destination.items.push({ id, slot }); destination.inventoryIndex = destination.items.length
    const row = candidate.snapshot.items.find(row => row.id === id)!
    row.parent = ownerId; row.groundLocation = null
    if (this.originalGoldGrid) row.inventoryLocation = inventoryLocation
    if (this.multipleMaps) row.groundMapId = null
  }

  private rawSnapshot(): OwnershipSnapshot {
    return { owners: [...this.owners].sort(([a], [b]) => a.localeCompare(b)).map(([id, state]) => ({ id,
      inventoryIndex: state.component.inventoryIndex, items: copyEntries(state.component.inventory) })),
    items: [...this.items].sort(([a], [b]) => a.localeCompare(b)).map(([id, state]) => ({ id, parent: state.entity.item.parent,
      ...(state.identification ? { identified: this.identifiedItems.get(id) ?? state.identification.initiallyIdentified } : {}),
      ...(this.originalGoldGrid && state.mutableGold || state.originalItemGrid !== undefined ? { inventoryLocation: state.entity.item.invLocation } : {}),
      ...(this.nativeGroundRecord(state) ? { nativePose: structuredClone(this.nativeItemPoses.get(id) ?? this.birthNativePose(state)) } : {}),
      groundLocation: !this.destroyed.has(id) && state.groundCapable && state.entity.ground ? position(state.entity) : null,
      ...(this.multipleMaps ? { groundMapId: !this.destroyed.has(id) && state.groundCapable && state.entity.ground ? authorityMapId(state.entity.map) : null } : {}) })),
    destroyed: [...this.destroyed.values()].sort((a, b) => a.id.localeCompare(b.id)).map(row => ({ ...row, location: [...row.location] })) }
  }

  /** Capture the exact live selection before hooks run, including array identity
   * and surviving list order. Preparing a later candidate cannot bless a stale
   * earlier selection merely because the new arrays contain the same IDs. */
  private baselineCheck(): () => void {
    this.validateCurrent()
    const fields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined; value: unknown }[] = []
    const checks: (() => void)[] = []
    const field = (object: object, key: PropertyKey) => fields.push({ object, key, descriptor: Object.getOwnPropertyDescriptor(object, key), value: (object as Record<PropertyKey, unknown>)[key] })
    for (const owner of this.owners.values()) {
      field(owner.entity, 'critter'); field(owner.entity, 'container')
      field(owner.component, 'inventory'); field(owner.component, 'inventoryIndex'); field(owner.component, 'inventorySource')
      const entries = owner.component.inventory, content = JSON.stringify(entries)
      checks.push(() => { if (JSON.stringify(entries) !== content) throw new Error('Selected owner contents changed') })
    }
    for (const record of this.items.values()) {
      const entity = record.entity
      for (const key of ['id', 'sourcePath', 'map', 'base', 'item', 'visual', 'key', 'ground'] as const) field(entity, key)
      for (const key of ['type', 'prototype', 'nameIndex', 'flags', 'location', 'offset'] as const) field(entity.base, key)
      for (const key of ['parent', 'invLocation', 'flags'] as const) field(entity.item, key)
      if (record.identification) field(entity.item.flags, '_set')
      const location = entity.base.location, point = location ? position(entity) : null, offset = entity.base.offset, flags = JSON.stringify([...entity.base.flags])
      const item = this.itemIdentity(entity, undefined, record.mutableGold), weight = weightIdentity(entity), offsets = offset ? [offset.x, offset.y] : null
      checks.push(() => { if (this.itemIdentity(entity, undefined, record.mutableGold) !== item || weightIdentity(entity) !== weight || JSON.stringify([...entity.base.flags]) !== flags ||
        point && (!same(position(entity), point)) || offset && (offset.x !== offsets![0] || offset.y !== offsets![1]) ||
        entity.map.entityManager.entities.get(entity.id) !== entity || this.destroyable.has(entity.sourcePath) && !this.canDestroy(entity.sourcePath)) throw new Error('Selected item metadata changed') })
      if (point) {
        const tile = entity.map.getTile(...point), bucket = tile?.[record.type]
        if (tile) field(tile, record.type)
        const object = bucket && typeof bucket === 'object' ? bucket : null
        const content = object ? Object.getOwnPropertyDescriptors(object) : null
        checks.push(() => { if (entity.map.getTile(...point) !== tile || content && (!object || Reflect.ownKeys(object).length !== Reflect.ownKeys(content).length ||
          Reflect.ownKeys(content).some(key => !sameDescriptor(Object.getOwnPropertyDescriptor(object, key), content[key as keyof typeof content])))) throw new Error('Selected item registration changed') })
      }
    }
    const destroyed = this.destroyed, content = JSON.stringify([...destroyed]), goldLocations = this.nativeGoldLocations, gridContent = JSON.stringify([...goldLocations]), identified = this.identifiedItems, identifiedContent = JSON.stringify([...identified])
    const originalLocations = this.originalItemLocations, originalLocationContents = JSON.stringify([...originalLocations])
    const goldOwners = this.nativeGoldOwners, goldOwnerContent = JSON.stringify([...goldOwners]), fixedGoldOwners = this.fixedNativeGoldOwners, fixedGoldOwnerContent = JSON.stringify([...fixedGoldOwners])
    const owners = this.owners, items = this.items, groups = this.generatedGroups, active = this.activeGenerated
    const nativePoses = this.nativeItemPoses, nativePoseContents = JSON.stringify([...nativePoses])
    const nativeParents = this.nativeItemParents, nativeParentContents = JSON.stringify([...nativeParents])
    const ownerProjections = this.ownerInventoryProjections, ownerProjectionContents = JSON.stringify([...ownerProjections])
    const ownerRows = [...owners], itemRows = [...items], groupRows = [...groups], activeRows = [...active]
    return () => {
      for (const profile of this.quarantinedItems) profile.review()
      for (const check of this.carriedArmor.values()) check()
      for (const row of fields) if (!sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor) ||
        (row.object as Record<PropertyKey, unknown>)[row.key] !== row.value) throw new Error('Selected ownership reference changed')
      for (const check of checks) check()
      if (this.destroyed !== destroyed || JSON.stringify([...destroyed]) !== content) throw new Error('Selected lifecycle changed')
      if (this.nativeGoldLocations !== goldLocations || JSON.stringify([...goldLocations]) !== gridContent) throw new Error('Selected Gold grid changed')
      if (this.nativeGoldOwners !== goldOwners || JSON.stringify([...goldOwners]) !== goldOwnerContent ||
        this.fixedNativeGoldOwners !== fixedGoldOwners || JSON.stringify([...fixedGoldOwners]) !== fixedGoldOwnerContent) throw new Error('Selected Gold recipient partition changed')
      if (this.identifiedItems !== identified || JSON.stringify([...identified]) !== identifiedContent) throw new Error('Selected item identification changed')
      if (this.originalItemLocations !== originalLocations || JSON.stringify([...originalLocations]) !== originalLocationContents) throw new Error('Selected original item grid changed')
      if (this.nativeItemPoses !== nativePoses || JSON.stringify([...nativePoses]) !== nativePoseContents) throw new Error('Selected native item poses changed')
      if (this.nativeItemParents !== nativeParents || JSON.stringify([...nativeParents]) !== nativeParentContents) throw new Error('Selected native item parents changed')
      if (this.ownerInventoryProjections !== ownerProjections || JSON.stringify([...ownerProjections]) !== ownerProjectionContents) throw new Error('Selected owner inventory projections changed')
      if (this.owners !== owners || this.items !== items || this.generatedGroups !== groups || this.activeGenerated !== active ||
        owners.size !== ownerRows.length || [...owners].some(([id, row], index) => id !== ownerRows[index]![0] || row !== ownerRows[index]![1]) ||
        items.size !== itemRows.length || [...items].some(([id, row], index) => id !== itemRows[index]![0] || row !== itemRows[index]![1]) ||
        groups.size !== groupRows.length || [...groups].some(([id, row], index) => id !== groupRows[index]![0] || row !== groupRows[index]![1]) ||
        active.size !== activeRows.length || [...active].some((id, index) => id !== activeRows[index])) throw new Error('Selected ownership universe changed')
      // Source-backed hosts review fields beyond the generic ownership
      // identity (for example ITEM_DISCIPLINE and Written text ranges).
      // Recheck them before any prepared write; a preparation-time layout
      // check cannot approve a later external source-field edit. Use only the
      // current ledger, since the common registry may already contain staged
      // newborn owners which have not joined ownership yet.
      this.validateOriginalGrid?.(this.rawSnapshot(), this.items)
      if (this.validateOriginalItemGrid) this.checkOriginalItemGrid(this.validateOriginalItemGrid, this.rawSnapshot(), this.items)
    }
  }

  private candidate(draft: ScriptTransactionDraft): OwnershipCandidate {
    let candidate = this.candidates.get(draft)
    if (candidate) {
      if (candidate.sealed) throw new Error('Item lifecycle draft is sealed')
      return candidate
    }
    candidate = { snapshot: this.rawSnapshot(), records: new Map(this.items), originalGoldRecipients: new Set(this.nativeGoldOwners), removed: new Map(), forced: new Map(), destructionHolders: new Set(), checkBaseline: this.baselineCheck(), sealed: false }
    this.candidates.set(draft, candidate)
    const pending = candidate
    let applied = false
    draft.enlist({ apply: () => { if (pending.coordinated) return; if (!pending.sealed || !pending.transaction || applied) throw new Error('Item lifecycle draft was not finalized or was replayed'); pending.checkBaseline(); pending.transaction.apply(); applied = true },
      preflightRollback: () => { if (!pending.coordinated && applied) pending.transaction!.preflight(true) },
      rollback: () => { if (!pending.coordinated && applied) { pending.transaction!.rollback(); applied = false } } })
    return candidate
  }

  beginItemLifecycle(draft: ScriptTransactionDraft): void { this.candidate(draft) }

  coordinateItemDraft(draft: ScriptTransactionDraft): OwnershipTransaction {
    const candidate = this.candidate(draft)
    if (candidate.coordinated) throw new Error('Ownership draft already coordinated')
    candidate.coordinated = true
    return { preflight: after => { if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized'); candidate.transaction.preflight(after) },
      apply: () => { if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized'); candidate.transaction.apply() },
      rollback: () => candidate.transaction?.rollback() }
  }
  coordinateGoldDraft(draft: ScriptTransactionDraft): OwnershipTransaction { return this.coordinateItemDraft(draft) }

  markGoldInventoryChanged(draft: ScriptTransactionDraft): void { this.candidate(draft).inventoryChanged = true }

  goldInsertionCode(ownerId: string, draft: ScriptTransactionDraft): number {
    ownerId = ownerId === this.actor.id ? this.actor.sourcePath : ownerId
    if (ownerId !== this.actor.sourcePath || !this.getCarryCapacity) return 0
    const capacity = this.carryCapacity()
    if (capacity === null) throw new Error('Owned Gold insertion requires a supported carrying profile')
    const candidate = this.candidate(draft), universe = { records: candidate.records, retained: candidate.records }
    const weight = this.totalWeight(this.ownedEntries(ownerId, draft).map(row => ({ weight: this.weightOf(row.id, universe) })))
    return weight > capacity ? 1 : 0
  }

  finalizeDraft(draft: ScriptTransactionDraft): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || candidate.sealed) return
    if (candidate.removed.size || candidate.forced.size) throw new Error('Incomplete item removal or destruction')
    candidate.checkBaseline()
    candidate.transaction = !candidate.inventoryChanged && JSON.stringify(candidate.snapshot) === JSON.stringify(this.rawSnapshot()) ?
      { preflight: () => candidate.checkBaseline(), apply: () => candidate.checkBaseline(), rollback() {} } : this.validateCheckpoint(candidate.snapshot, undefined, { records: candidate.records, retained: candidate.records,
        ...(candidate.nativeItems ? { nativeItems: candidate.nativeItems } : {}),
        ...(this.originalGoldGrid ? { originalGoldRecipients: candidate.originalGoldRecipients } : {}) }, candidate.inventoryChanged)
    candidate.sealed = true
  }

  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean {
    return draft && this.candidates.has(draft) ? this.candidates.get(draft)!.snapshot.destroyed.some(row => row.id === id) : this.destroyed.has(id)
  }

  /** Bind one reviewed profile before serving commands or restoring saves.
   * An unsupported first NAME match must fault rather than fall through. */
  bindDestructionProfile(review: (entity: ItemEntity) => boolean): void {
    if (this.destroyed.size || this.destructionProfileBound) throw new Error('Item destruction profile is already bound')
    this.destructionProfileBound = true
    this.destructionReview = review
    // Missing or inconsistent recovered ownership must disable this optional
    // capability, not prevent unrelated movement/rendering from loading.
    // Inventory commands, saves and actual lifecycle mutations still validate
    // the ledger and fail closed at their own boundary.
    if (this.invalidBaseline) return
    this.validateCurrent()
    for (const [id, record] of this.items) if (review(record.entity)) this.destroyable.add(id)
  }

  canDestroy(id: string, draft?: ScriptTransactionDraft): boolean { const record = draft ? this.candidates.get(draft)?.records.get(id) ?? this.items.get(id) : this.items.get(id)
    return !!record && this.destructionReview?.(record.entity) === true && (record.mutableGold && this.goldReview?.(record.entity) === true || this.nativeRecord(record) || this.destroyable.has(id)) }

  private liveTransferSupported(record: ItemRecord): boolean {
    const entity = this.liveItem(record)
    return this.genericSupported(entity) || this.equipmentSupported(entity) || this.standaloneKeys && this.keySupported(entity)
  }

  private liveItem(record: ItemRecord): ItemEntity {
    if (!this.destroyed.has(record.entity.sourcePath)) return record.entity
    // Legacy component proxies resolve inherited prototype fields through
    // property reads. Spreading them would erase type/weight/visual metadata.
    const entity = Object.create(record.entity) as ItemEntity
    const base = Object.create(record.entity.base) as ItemEntity['base'], item = Object.create(record.entity.item) as ItemEntity['item']
    Object.defineProperty(base, 'flags', { value: copyFlags(record.initialBaseFlags!), configurable: true })
    Object.defineProperty(item, 'invLocation', { value: record.invLocation, configurable: true })
    Object.defineProperty(entity, 'base', { value: base, configurable: true })
    Object.defineProperty(entity, 'item', { value: item, configurable: true })
    return entity
  }

  pendingDestructionHolders(draft: ScriptTransactionDraft): readonly string[] {
    const candidate = this.candidates.get(draft)
    if (!candidate) return []
    return [...candidate.destructionHolders]
  }

  hasPendingItemLifecycle(draft: ScriptTransactionDraft): boolean {
    const candidate = this.candidates.get(draft)
    return !!candidate && (candidate.removed.size > 0 || candidate.forced.size > 0 || candidate.inventoryChanged === true || JSON.stringify(candidate.snapshot.destroyed) !== JSON.stringify(this.rawSnapshot().destroyed))
  }

  itemView(id: string, draft?: ScriptTransactionDraft): OwnershipItemView | null {
    const record = (draft ? this.candidates.get(draft)?.records.get(id) : undefined) ?? this.items.get(id)
    if (!record) return null
    const candidate = draft ? this.candidates.get(draft) : undefined, row = candidate?.snapshot.items.find(item => item.id === id)
    const destroyed = candidate ? candidate.snapshot.destroyed.find(item => item.id === id) : this.destroyed.get(id)
    const mapId = destroyed?.mapId ?? row?.groundMapId
    const map = mapId ? this.bindingMap.authorityWorld?.maps.get(mapId) ?? record.entity.map : destroyed ? record.initialMap : row?.groundLocation ? record.entity.map : record.entity.map
    const nativePose = row?.nativePose ?? this.nativeItemPoses.get(id)
    const location = destroyed?.location ?? row?.groundLocation ?? nativePose?.location ?? position(record.entity)
    const nativeMap = nativePose ? authorityMaps(this.bindingMap).find(map => authorityMapId(map) === nativePose.mapId) : undefined
    return { entity: record.entity, parent: row ? row.parent : record.entity.item.parent,
      invLocation: destroyed || candidate?.removed.has(id) || candidate?.forced.has(id) ? -1 : row?.inventoryLocation ?? record.entity.item.invLocation,
      location: [...location], map: nativeMap ?? map, destroyed: !!destroyed }
  }

  inventoryNames(ownerId: string | null, draft?: ScriptTransactionDraft): readonly number[] {
    if (!ownerId) return []
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    const owner = this.owners.get(ownerId)
    if (!owner) return []
    const candidate = draft ? this.candidates.get(draft) : undefined
    const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
    return entries.map(entry => {
      const name = ((candidate?.records.get(entry.id) ?? this.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & { nameIndex?: number }).nameIndex
      if (!integer(name) || name < 0) throw new Error('Inventory NAME is unavailable')
      return name
    })
  }

  findNamedOwnedItem(ownerId: string | null, nameId: number, draft?: ScriptTransactionDraft): string | null {
    if (!integer(nameId) || nameId < -2147483648 || nameId > 2147483647) throw new Error('Invalid item NAME')
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    if (!ownerId || !this.owners.has(ownerId)) return null
    const owner = this.owners.get(ownerId)!, candidate = draft ? this.candidates.get(draft) : undefined
    const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
    for (const entry of entries) {
      const name = ((candidate?.records.get(entry.id) ?? this.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & { nameIndex?: number }).nameIndex
      if (!integer(name) || name < -2147483648 || name > 2147483647) throw new Error('Inventory NAME is unavailable')
      if (name === nameId) return entry.id
    }
    return null
  }

  removeForDestruction(id: string, draft: ScriptTransactionDraft): DestructionDrop {
    const candidate = this.candidate(draft), view = this.itemView(id, draft)
    if (!view || view.destroyed || !this.canDestroy(id, draft) || candidate.removed.has(id)) throw new Error('Item destruction is unavailable or reentrant')
    const owner = view.parent === null ? undefined : this.owners.get(view.parent)
    if (view.parent !== null && !owner) throw new Error('Unknown item holder')
    const drop: DestructionDrop = Object.freeze({ holder: owner?.entity ?? null, holderId: owner ? owner.entity === this.actor ? this.actor.id : owner.entity.sourcePath : null,
      location: Object.freeze(owner ? position(owner.entity) : view.location) as unknown as Position, map: owner?.entity.map ?? view.map })
    if (!drop.map.getTile(...drop.location)?.type) throw new Error('Item destruction drop geometry is unavailable')
    if (owner) {
      const row = candidate.snapshot.owners.find(row => row.id === view.parent)!
      if (row.items.filter(entry => entry.id === id).length !== 1) throw new Error('Item removal is not reciprocal')
      row.items = row.items.filter(entry => entry.id !== id); row.inventoryIndex = row.items.length
      if (candidate.originalGoldRecipients.has(view.parent!) || this.nativeGroundRecord(candidate.records.get(id)!)) row.items = row.items.map((entry, index) => ({ ...entry, slot: index }))
    }
    const row = candidate.snapshot.items.find(row => row.id === id)!
    row.parent = null; row.groundLocation = null
    if (this.originalGoldGrid && candidate.records.get(id)?.mutableGold || candidate.records.get(id)?.originalItemGrid !== undefined) row.inventoryLocation = -1
    if (this.multipleMaps) row.groundMapId = null
    if (candidate.records.get(id)?.mutableGold) this.goldRemoved?.(id, view.parent, draft)
    candidate.removed.set(id, drop)
    if (drop.holderId !== null) candidate.destructionHolders.add(drop.holderId)
    return drop
  }

  stageForcedRemoval(id: string, expectedHolderId: string, draft: ScriptTransactionDraft): ForcedRemovalToken {
    return draft.guard(() => {
      const candidate = this.candidate(draft), record = candidate.records.get(id), view = this.itemView(id, draft)
      const ownerId = expectedHolderId === this.actor.id ? this.actor.sourcePath : expectedHolderId, owner = this.owners.get(ownerId)
      if (!record || !view || view.destroyed || !owner || view.parent !== ownerId || candidate.forced.has(id) || candidate.removed.has(id) ||
        !(this.nativeRecord(record) || record.mutableGold && this.goldReview?.(record.entity) === true)) throw new Error('Native forced removal is unavailable')
      const inventory = candidate.snapshot.owners.find(row => row.id === ownerId)!, item = candidate.snapshot.items.find(row => row.id === id)!
      if (!inventory || !item || inventory.items.filter(entry => entry.id === id).length !== 1) throw new Error('Native forced removal is not reciprocal')
      inventory.items = inventory.items.filter(entry => entry.id !== id).map((entry, slot) => ({ id: entry.id, slot }))
      inventory.inventoryIndex = inventory.items.length
      item.parent = null; item.groundLocation = null
      if (this.multipleMaps) item.groundMapId = null
      if (record.originalItemGrid !== undefined || this.originalGoldGrid && record.mutableGold) item.inventoryLocation = -1
      if (record.mutableGold) this.goldRemoved?.(id, ownerId, draft)
      const token: ForcedRemovalToken = Object.freeze({ itemId: id, holder: owner.entity, holderId: owner.entity === this.actor ? this.actor.id : ownerId })
      this.removalTokens.set(token, { draft, record, used: false }); candidate.forced.set(id, token)
      candidate.destructionHolders.add(token.holderId); candidate.inventoryChanged = true
      return token
    })
  }
  finishDrop(id: string, token: ForcedRemovalToken, target: Readonly<NativeDropTarget>, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidate(draft), proof = this.removalTokens.get(token)
      if (!proof || proof.used || proof.draft !== draft || token.itemId !== id || candidate.forced.get(id) !== token || candidate.records.get(id) !== proof.record) throw new Error('Native removal continuation changed')
      proof.used = true; candidate.forced.delete(id)
      // Native004415C0 observes nested destruction before reading/writing pose.
      if (this.isDestroyed(id, draft)) return
      const map = target && authorityMaps(this.bindingMap).find(map => authorityMapId(map) === target.mapId)
      if (!map || !this.nativeGroundPositionValid(target.location, map)) throw new Error('Native drop geometry is unavailable')
      const row = candidate.snapshot.items.find(row => row.id === id)!
      if (row.parent !== null || candidate.removed.has(id)) throw new Error('Native removal hook reparented an unfinished drop')
      row.groundLocation = [...target.location]
      row.nativePose = { mapId: target.mapId, location: [...target.location], offset: [0, 0] }
      if (this.multipleMaps) row.groundMapId = target.mapId
      if (proof.record.originalItemGrid !== undefined || this.originalGoldGrid && proof.record.mutableGold) row.inventoryLocation = -1
      candidate.inventoryChanged = true
    })
  }

  /** Normal permission/Get4/Transfer32 checks belong to the reviewed host.
   * The sole ledger writer accepts only a privately minted detached item. */
  stageItemInsertion(id: string, ownerId: string, inventoryLocation: number, draft: ScriptTransactionDraft, removal?: ForcedRemovalToken): void {
    draft.guard(() => {
      if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
      const candidate = this.candidate(draft), record = candidate.records.get(id), owner = this.owners.get(ownerId)
      const row = candidate.snapshot.items.find(row => row.id === id), inventory = candidate.snapshot.owners.find(row => row.id === ownerId)
      const proof = removal ? this.removalTokens.get(removal) : undefined
      if (removal && (!proof || proof.used || proof.draft !== draft || removal.itemId !== id || candidate.forced.get(id) !== removal || proof.record !== record)) throw new Error('Native removal continuation changed')
      if (!record || !this.nativeRecord(record) || !owner || !inventory || !row || row.parent !== null || this.isDestroyed(id, draft) || candidate.removed.has(id) ||
        (candidate.forced.has(id) && !removal) || inventory.items.length >= MAX_ITEMS) throw new Error('Native item insertion requires a detached reviewed item')
      this.checkOriginalItemLocation(inventoryLocation, record.originalItemGrid!, owner.entity.base.type, false)
      // Held transfer never calls object_drop or object_pickup. Consume only
      // the exact removal continuation and retain LOCATION, offsets and map.
      if (proof) { proof.used = true; candidate.forced.delete(id) }
      inventory.items.push({ id, slot: inventory.items.length }); inventory.inventoryIndex = inventory.items.length
      row.parent = ownerId; row.groundLocation = null; row.inventoryLocation = inventoryLocation
      if (this.multipleMaps) row.groundMapId = null
      candidate.inventoryChanged = true
    })
  }

  finishDestruction(id: string, drop: DestructionDrop, draft: ScriptTransactionDraft): void {
    const candidate = this.candidate(draft)
    if (candidate.removed.get(id) !== drop) throw new Error('Item destruction continuation changed')
    candidate.snapshot.destroyed.push({ id, location: [...drop.location], ...(this.multipleMaps ? { mapId: authorityMapId(drop.map)! } : {}) })
    const row = candidate.snapshot.items.find(row => row.id === id)!
    if (this.nativeGroundRecord(candidate.records.get(id)!)) row.nativePose = { mapId: authorityMapId(drop.map)!, location: [...drop.location], offset: [0, 0] }
    candidate.removed.delete(id)
  }

  publicObjects(draft?: ScriptTransactionDraft): { id: string; mapId: string; location: Position; destroyed: boolean }[] {
    return [...this.items].filter(([, record]) => record.groundCapable && record.initialOwner === null).sort(([a], [b]) => a.localeCompare(b)).map(([id]) => {
      const view = this.itemView(id, draft)!
      return { id, mapId: authorityMapId(view.map)!, location: view.location, destroyed: view.destroyed }
    })
  }

  actorInventory(): Outcome<ActorInventory> {
    if (this.actor.sourcePath !== '16086.json' || !this.owners.has(this.actor.sourcePath)) {
      return error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
    }
    const validated = validateOwnership(this.map, this.actor, 'INVENTORY_UNAVAILABLE', 0, this.quarantinedItems)
    if (validated.code !== undefined) return validated
    try {
      const capacity = this.carryCapacity()
      if (capacity === null) return { ownerId: this.actor.sourcePath, items: validated.items,
        ...(this.getCarryCapacity ? { carrying: { supported: false as const } } : {}) }
      const items = this.weightedItems(validated.items)
      return { ownerId: this.actor.sourcePath, items, carrying: carryingState(this.totalWeight(items), capacity) }
    } catch { return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified') }
  }

  private carryCapacity(): number | null {
    const capacity = this.getCarryCapacity ? this.getCarryCapacity() : null
    if (capacity !== null && (!integer(capacity) || capacity < 1)) throw new Error('Invalid carrying capacity')
    return capacity
  }

  private weightOf(id: string, universe?: GoldOwnershipUniverse): number {
    const record = universe?.records.get(id) ?? this.items.get(id), entity = record ? this.liveItem(record) : undefined
    if (record?.mutableGold && entity && entity.gold === record.goldComponent && this.goldReview?.(record.entity) &&
      this.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }, true) === record.identity && weightIdentity(entity) === record.weightIdentity) return 0
    const carriedArmor = this.carriedArmor.get(id)
    if (carriedArmor) return carriedArmor()
    if (!record || !entity || (!['Generic', 'Key'].includes(entity.base.type) && !this.equipmentSupported(entity)) ||
        record.weightIdentity !== weightIdentity(entity) || this.itemIdentity(entity) !== record.identity ||
        !integer(entity.item.weight) || entity.item.weight < 0 ||
        (entity.item.magicWeightAdj !== undefined && entity.item.magicWeightAdj !== 0)) {
      throw new Error('Unsupported or changed whole-item weight metadata')
    }
    return entity.item.weight
  }

  private weightedItems(rows: readonly InventoryItem[]): InventoryItem[] {
    return rows.map(({ weightProfile: _profile, ...row }) => ({ ...row, ...this.weightProjection(row.id) }))
  }

  private weightProjection(id: string): Pick<InventoryItem, 'weight' | 'weightProfile'> {
    const weight = this.weightOf(id)
    return { weight, ...(this.carriedArmor.has(id) ? { weightProfile: 'original-starting-armor-v1' as const } : {}) }
  }

  private totalWeight(rows: readonly { weight?: number }[]): number {
    let total = 0
    for (const row of rows) {
      if (!integer(row.weight) || row.weight < 0 || !Number.isSafeInteger(total + row.weight)) throw new Error('Invalid total carrying weight')
      total += row.weight
    }
    return total
  }

  /** Enrich only private, authorized rows; public ground descriptors stay lean. */
  privateItems(rows: readonly InventoryItem[]): InventoryItem[] {
    let supported = false
    try { supported = this.carryCapacity() !== null } catch { /* An unavailable profile cannot establish a container item's effective weight. */ }
    return rows.map(({ weight: _weight, weightProfile: _profile, ...row }) => {
      if (supported) {
        try { return { ...row, ...this.weightProjection(row.id) } } catch { /* Container-only unknown weight stays unknown. */ }
      }
      return row
    })
  }

  private checkIncomingWeight(ids: readonly string[]): Outcome<{}> {
    try {
      const capacity = this.carryCapacity()
      if (capacity === null) return {}
      const entries = this.actor.critter.inventory
      const total = this.totalWeight([...entries.map(entry => ({ weight: this.weightOf(entry.id) })),
        ...ids.map(id => ({ weight: this.weightOf(id) }))])
      return total > capacity ? error('TOO_HEAVY', 'The complete transfer exceeds your carrying capacity.') : {}
    } catch { return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified') }
  }

  genericSupported(item: AuthorityEntity | undefined): item is ItemEntity {
    return !!(item?.base?.type === 'Generic' && item.item &&
      Number.isSafeInteger(item.item.invLocation) && item.item.invLocation >= 0 &&
      item.item.flags && [...item.item.flags].length === 0)
  }

  /** Only explicitly bound mundane equipment joins the transfer universe.
   * Omitted original coverage/damage metadata is never interpreted as zero. */
  equipmentSupported(item: AuthorityEntity | undefined): item is ItemEntity {
    return !!(item?.sourcePath && this.equipmentItems.has(item.sourcePath) &&
      ['Weapon', 'Armor'].includes(item.base.type) && item.item &&
      integer(item.item.invLocation) && item.item.invLocation >= 0 && item.item.invLocation < 1000 &&
      item.item.flags && [...item.item.flags].length === 0 &&
      integer(item.item.weight) && item.item.weight >= 0 &&
      (item.item.magicWeightAdj === undefined || item.item.magicWeightAdj === 0) &&
      item.item.magicTechComplexity === 0)
  }

  groundSupported(entity: AuthorityEntity): entity is ItemEntity {
    const visual = entity.visual?.getCurrent()
    return !!(this.genericSupported(entity) && entity.item.groundTransferSupported === true &&
      entity.base.flags.has('NoBlock') && !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) &&
      visual?.type === 'Item' && typeof visual.category === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(visual.category) &&
      visual.subcat === 'Base' && integer(visual.number) && visual.number >= 0 &&
      visual.display === 'Ground' && visual.stage === 'North' && visual.frame === 0 &&
      entity.base.location && validPosition(position(entity)))
  }

  groundPositionValid(location: unknown, ignoreGroundId: string | null = null, map = this.map, avoidActors = true): location is Position {
    if (!validPosition(location)) return false
    const [x, y] = location, tile = map.getTile?.(x, y)
    if (x < 0 || y < 0 || !tile?.type || tile.blocked) return false
    // Items never block movement. Allow sharing the controlled actor's tile,
    // but do not place through walls, closed doors or other solid world props.
    return !entitiesOf(this.bindingMap).some(entity => entity.map === map && entity !== this.actor && entity.base?.location &&
      (avoidActors || !['Pc', 'Npc'].includes(entity.base.type)) &&
      ['Wall', 'Portal', 'Pc', 'Npc', 'Scenery', 'Container'].includes(entity.base.type) &&
      same(position(entity), location) && !entity.base.flags.hasAny(['Inventory', 'Off', 'Destroyed']) &&
      (entity.base.type === 'Portal' || !entity.base.flags.has('NoBlock'))) &&
      !entitiesOf(this.bindingMap).some(entity => entity.map === map && entity.item && entity.sourcePath !== ignoreGroundId &&
        !this.items.has(entity.sourcePath) && !effectiveInventory(entity) &&
        !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) && same(position(entity), location))
  }
  private nativeGroundPositionValid(location: unknown, map: AuthorityMap): location is Position {
    return validPosition(location) && location[0] >= 0 && location[1] >= 0 && sameAuthorityWorld(this.bindingMap, map) && !!map.getTile(...location)?.type
  }

  canDrop(itemId: string) {
    const record = this.items.get(itemId)
    return !!record?.movable && record.groundCapable && this.groundSupported(record.entity) &&
      record.entity.visual === record.visualComponent && record.entity.item === record.itemComponent &&
      this.itemIdentity(record.entity) === record.identity
  }

  groundItems(): GroundItem[] {
    return [...this.items.values()].filter(record => record.groundCapable && record.entity.ground === true && record.entity.map === this.map)
      .sort((a, b) => a.entity.sourcePath.localeCompare(b.entity.sourcePath)).map(record => ({
        id: record.entity.sourcePath, kind: 'ground', label: 'Item', type: record.type,
        prototypeId: record.prototypeId, location: position(record.entity), ...(this.multipleMaps ? { mapId: authorityMapId(record.entity.map)! } : {}),
      }))
  }

  groundTarget(targetId: string): Outcome<{ record: ItemRecord }> {
    const record = this.items.get(targetId)
    if (!record?.groundCapable || record.entity.map !== this.map || record.entity.ground !== true || record.entity.item.parent !== null) {
      return error('UNKNOWN_TARGET', 'No supported ground item has that authored entry id')
    }
    try { this.validateCurrent() } catch { return error('UNSUPPORTED_ITEM', 'Ground item metadata changed') }
    return { record }
  }

  preparePlacements(placements: Placement[], values: OwnWrite[]) {
    const tiles = new Map<AuthorityTile, Map<string, Record<string, AuthorityEntity>>>()
    const list = (tile: AuthorityTile | undefined, type: string): Record<string, AuthorityEntity> => {
      if (!tile || (tile[type] !== undefined && (!tile[type] || typeof tile[type] !== 'object' || Array.isArray(tile[type])))) {
        throw new Error('Invalid item tile registration')
      }
      if (!tiles.has(tile)) tiles.set(tile, new Map())
      const types = tiles.get(tile)!
      if (!types.has(type)) types.set(type, { ...((tile[type] as Record<string, AuthorityEntity>) || {}) })
      return types.get(type)!
    }
    for (const [record, location, ground, destinationMap, present = true] of placements) {
      const entity = record.entity, origin = position(entity), targetMap = destinationMap ?? entity.map
      if (!sameAuthorityWorld(this.bindingMap, targetMap) || !sameAuthorityWorld(this.bindingMap, entity.map)) throw new Error('Ground item map is outside this world')
      const source = list(entity.map.getTile(...origin), record.type)
      const newGold = (record.dynamicGold || record.dynamicItem) && !this.items.has(entity.sourcePath)
      if (source[entity.id] !== entity && !(newGold && !Object.hasOwn(source, entity.id))) throw new Error('Item source tile registration changed')
      delete source[entity.id]
      if (present) {
        const target = list(targetMap.getTile(...location), record.type)
        if (target[entity.id] && target[entity.id] !== entity) throw new Error('Item destination tile registration changed')
        target[entity.id] = entity
      }
      values.push([entity.base, 'location', new Location(location)], [entity, 'ground', ground], [entity, 'map', targetMap])
      if (record.dynamicGold) values.push([entity, 'authorityGoldActive', present])
      if (record.dynamicItem) values.push([entity, 'authorityItemActive', present])
      if (!present) values.push([entity.item, 'parent', null])
    }
    for (const [tile, types] of tiles) for (const [type, entries] of types) values.push([tile, type, entries])
  }

  private stagePlacementSectors(placements: Placement[], sectors: AuthoritySectorPlacement): void {
    for (const [record, target, , targetMap, present = true] of placements) {
      const source = record.entity.map, destination = targetMap ?? source
      const sourceLookup = (source as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
      const targetLookup = (destination as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
      // Minimal owned unit maps predate loaded sector registries. Real maps
      // always supply both; mixed availability cannot bypass membership.
      if (sourceLookup !== undefined || targetLookup !== undefined) {
        if ((record.dynamicGold || record.dynamicItem) && !this.items.has(record.entity.sourcePath)) {
          const to = sectors.at(destination, target)
          if (to.previous.has(record.entity.id) || to.next.has(record.entity.id)) throw new Error('Born Gold sector identity is occupied')
          if (present) to.next.set(record.entity.id, record.entity)
        } else if (!present) {
          const from = sectors.at(source, position(record.entity))
          if (from.previous.get(record.entity.id) !== record.entity) throw new Error('Retired Gold sector membership changed')
          from.next.delete(record.entity.id)
        } else sectors.stage(record.entity, source, position(record.entity), destination, target)
      }
    }
  }

  drop(itemId: string): Outcome<{ result: ItemResult }> {
    if (this.actor.map !== this.map) return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    if (!actor.items.some(item => item.id === itemId)) return error('UNKNOWN_ITEM', 'The item is not owned by the controlled actor')
    if (!this.canDrop(itemId)) return error('UNSUPPORTED_ITEM', 'Only authored whole Generic ground items can be dropped')
    const location = position(this.actor)
    if (!this.groundPositionValid(location)) return error('BLOCKED', 'The actor tile cannot hold a ground item')
    if (entitiesOf(this.map).some(entity => entity.map === this.map && entity.item && !effectiveInventory(entity) &&
        !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) && same(position(entity), location))) {
      return error('GROUND_OCCUPIED', 'Only one ground item per tile is supported')
    }
    return this.transferGround(this.items.get(itemId)!, location, true)
  }

  pickup(targetId: string): Outcome<{ result: ItemResult }> {
    if (this.actor.map !== this.map) return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    const target = this.groundTarget(targetId)
    if (target.code !== undefined) return target
    if (!target.record.movable) return error('UNSUPPORTED_ITEM', 'Ground item ownership is not verified for this actor')
    if (Math.abs(position(this.actor)[0] - position(target.record.entity)[0]) +
        Math.abs(position(this.actor)[1] - position(target.record.entity)[1]) > 1) {
      return error('OUT_OF_RANGE', 'Actor must reach a cardinal neighbor of the ground item')
    }
    if (actor.items.length >= MAX_ITEMS) return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold this item')
    return this.transferGround(target.record, target.record.initialLocation!, false)
  }

  transferGround(record: ItemRecord, location: Position, dropping: boolean): Outcome<{ result: ItemResult }> {
    let transaction: Transaction | undefined
    try {
      this.validateCurrent()
      const component = this.actor.critter, entries = copyEntries(component.inventory)
      const id = record.entity.sourcePath
      if (dropping) entries.splice(entries.findIndex(entry => entry.id === id), 1)
      else {
        const slots = new Set(entries.map(entry => entry.slot))
        let slot = 0
        while (slots.has(slot)) slot++
        entries.push({ id, slot }); entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
      }
      if (!dropping) {
        const weight = this.checkIncomingWeight([id])
        if (weight.code !== undefined) return weight
      }
      const values: OwnWrite[] = [[component, 'inventory', entries], [component, 'inventoryIndex', entries.length],
        [record.entity.item, 'parent', dropping ? null : this.actor.sourcePath], this.ownerProjectionWrite([[this.actor.sourcePath, entries]])]
      const placements: Placement[] = [[record, location, dropping, dropping ? this.map : record.initialMap]]
      const baseline = this.baselineCheck(), sectors = new AuthoritySectorPlacement()
      this.preparePlacements(placements, values); this.stagePlacementSectors(placements, sectors)
      transaction = withItemSectors(prepareExactWrites(values, baseline, () => this.validateCurrent()), sectors.prepare())
      transaction.apply()
      this.validateCurrent()
      const inventory = this.actorInventory()
      if (inventory.code !== undefined) throw new Error('Invalid final inventory')
      return { result: dropping ? { kind: 'drop', itemId: id, ground: this.groundItems().find(item => item.id === id), inventory } :
        { kind: 'pickup', targetId: id, inventory } }
    } catch {
      transaction?.rollback()
      return error('INVENTORY_UNAVAILABLE', 'Verified ground ownership could not be changed safely')
    }
  }

  keySupported(item: AuthorityEntity | undefined): item is ItemEntity & { key: { keyId: number } } {
    return !!(item?.base?.type === 'Key' && item.item && item.key && validKeyId(item.key.keyId) &&
      Number.isSafeInteger(item.item.invLocation) && item.item.invLocation >= 0 &&
      item.item.flags && [...item.item.flags].length === 0)
  }

  transferSupported(item: AuthorityEntity, actorItems: InventoryItem[]) {
    return this.genericSupported(item) || this.equipmentSupported(item) || (this.standaloneKeys && !hasKeyRing(actorItems) && this.keySupported(item))
  }

  hasKey(actor: AuthorityEntity, lockId: unknown) {
    if (actor !== this.actor || !validKeyId(lockId) || !this.standaloneKeys) return false
    try {
      this.validateCurrent()
      const inventory = this.actorInventory()
      if (inventory.code !== undefined || hasKeyRing(inventory.items)) return false
      return inventory.items.some(row => {
        const record = this.items.get(row.id)
        return record?.movable && this.keySupported(record.entity) && keyMatchesLock(record.entity.key!.keyId, lockId)
      })
    } catch { return false }
  }

  canEverUseKey(lockId: unknown) {
    if (!validKeyId(lockId) || !this.standaloneKeys) return false
    try {
      this.validateCurrent()
      // Keys remain in the fixed verified universe. An open door may be saved
      // after putting its key away, even though opening it again requires the
      // key to be held. Only reviewed locked sources reached by the initial
      // key closure grant keys; unreviewed or unreachable sources never do.
      return [...this.items.values()].some(record => record.movable && this.keySupported(record.entity) &&
        keyMatchesLock(record.entity.key!.keyId, lockId))
    } catch { return false }
  }

  take(container: AuthorityEntity, itemId: string) {
    return this.transfer(container, itemId, 'take')
  }

  put(container: AuthorityEntity, itemId: string) {
    return this.transfer(container, itemId, 'put')
  }

  takeAll(container: AuthorityEntity) {
    return this.transfer(container, null, 'take-all')
  }

  transfer(container: AuthorityEntity, itemId: string | null, kind: 'take' | 'put' | 'take-all'): Outcome<{ result: ItemResult }> {
    if (container.map !== this.map || this.actor.map !== container.map) return error('UNKNOWN_TARGET', 'The container is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    const owned = validateOwnership(this.map, container, 'UNSUPPORTED_CONTAINER', this.owners.get(container.sourcePath)?.inventorySource ?? 0, this.quarantinedItems)
    if (owned.code !== undefined) return owned
    if (!this.owners.get(container.sourcePath)?.usableContainer || !this.canTakeFrom(container)) {
      return error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers')
    }
    const access = this.canAccessContainer(container, this.actor)
    if (access.code) return error(access.code, access.message!)
    const all = kind === 'take-all'
    const taking = kind !== 'put'
    const source = taking ? container : this.actor, destination = taking ? this.actor : container
    const sourceComponent = componentOf(source)!, destinationComponent = componentOf(destination)!
    const sourceItems = taking ? owned.items : actor.items
    if (all && !sourceItems.length) return error('EMPTY_CONTAINER', 'The container is empty')
    if (!all && !sourceItems.some(item => item.id === itemId)) {
      return error('UNKNOWN_ITEM', taking ? 'The item is no longer owned by this container' : 'The item is no longer owned by the controlled actor')
    }
    // The host selects the complete batch from validated, sorted ownership.
    // No client can omit an unsupported item or choose a partial batch.
    const itemIds = all ? sourceItems.map(item => item.id) : [itemId!]
    for (const id of itemIds) {
      const baseline = this.items.get(id)
      if (!baseline?.movable || !this.transferSupported(baseline.entity, actor.items)) {
        return error('UNSUPPORTED_ITEM', 'This whole item has no verified transfer rules')
      }
    }
    const entries = copyEntries(destinationComponent.inventory)
    if (entries.length + itemIds.length > MAX_ITEMS) return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold the complete transfer')
    const occupied = new Set(entries.map(entry => entry.slot))
    let slot = 0
    for (const id of itemIds) {
      while (occupied.has(slot)) slot++
      entries.push({ id, slot }); occupied.add(slot)
    }
    entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
    const selected = new Set(itemIds)
    const remaining = copyEntries(sourceComponent.inventory).filter(entry => !selected.has(entry.id))
    let transaction: Transaction | undefined
    try {
      this.validateCurrent()
      if (!taking && itemIds.some(id => this.isEquipped(id))) return error('ITEM_EQUIPPED', 'Unequip the item before putting it in a container')
      const currentActor = this.actorInventory()
      if (currentActor.code !== undefined || itemIds.some(id => !this.transferSupported(this.items.get(id)!.entity, currentActor.items))) {
        throw new Error('Item transfer support changed')
      }
      const currentAccess = this.canAccessContainer(container, this.actor)
      if (currentAccess.code) return error(currentAccess.code, currentAccess.message!)
      if (taking) {
        const weight = this.checkIncomingWeight(itemIds)
        if (weight.code !== undefined) return weight
      }
      transaction = prepareOwnWrites([
        [sourceComponent, 'inventory', remaining], [sourceComponent, 'inventoryIndex', remaining.length],
        [destinationComponent, 'inventory', entries], [destinationComponent, 'inventoryIndex', entries.length],
        this.ownerProjectionWrite([[source.sourcePath, remaining], [destination.sourcePath, entries]]),
        ...itemIds.map((id): OwnWrite => [this.items.get(id)!.entity.item, 'parent', destination.sourcePath]),
      ])
      transaction.apply()
      const contents = validateOwnership(this.map, container, 'UNSUPPORTED_CONTAINER', this.owners.get(container.sourcePath)?.inventorySource ?? 0, this.quarantinedItems)
      const inventory = this.actorInventory()
      if (contents.code !== undefined || inventory.code !== undefined) throw new Error('Transfer did not preserve reciprocal ownership')
      return { result: { kind, targetId: container.sourcePath, ...(all ? { itemIds } : { itemId }), items: contents.items, inventory } }
    } catch (_) {
      transaction?.rollback()
      return error('INVENTORY_UNAVAILABLE', 'Verified inventory state could not be changed safely')
    }
  }

  validateCurrent() {
    if (this.invalidBaseline) throw new Error('Ownership content is inconsistent')
    for (const profile of this.quarantinedItems) profile.review()
    for (const check of this.carriedArmor.values()) check()
    for (const [id, group] of this.generatedGroups) {
      group.identity()
      if (group.review() !== true || this.map.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
        [...group.items.values()].some(record => this.map.entityManager.entities.get(record.entity.id) !== record.entity)) throw new Error('Retained generated ownership identity changed')
      if (this.activeGenerated.has(id) ? this.owners.get(id) !== group.owner || [...group.items].some(([key, record]) => this.items.get(key) !== record) :
        this.owners.has(id) || [...group.items.keys()].some(key => this.items.has(key))) throw new Error('Generated ownership partition changed')
    }
    if ([...this.activeGenerated].some(id => !this.generatedGroups.has(id))) throw new Error('Unknown active generated owner')
    for (const [id, identified] of this.identifiedItems) {
      const record = this.items.get(id)
      if (!record?.identification || typeof identified !== 'boolean') throw new Error('Unknown saved identification owner')
      originalItemIdentificationFlags(record.identification, identified)
    }
    for (const [id, location] of this.originalItemLocations) {
      const record = this.items.get(id)
      if (record?.originalItemGrid === undefined || !integer(location)) throw new Error('Unknown saved original item grid owner')
    }
    const checkWeight = this.carryCapacity() !== null
    const assigned = new Set<string>()
    for (const entity of entitiesOf(this.map)) {
      const component = componentOf(entity)
      if (component && Object.hasOwn(component, 'inventory') && !this.owners.has(entity.sourcePath)) {
        if (this.generatedGroups.get(entity.sourcePath)?.owner.entity === entity && !this.activeGenerated.has(entity.sourcePath)) continue
        throw new Error('Owner content changed')
      }
    }
    for (const [id, owner] of this.owners) {
      if (owner.entity.sourcePath !== id || !sameAuthorityWorld(this.bindingMap, owner.entity.map) || (owner.entity.base.type === 'Container' && owner.entity.map !== owner.initialMap) || this.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
          componentOf(owner.entity) !== owner.component || validateOwnership(this.map, owner.entity, 'UNSUPPORTED_CONTAINER', owner.inventorySource, this.quarantinedItems).code ||
          this.nativeGoldOwners.has(id) && owner.component.inventory.some((entry, index) => entry.slot !== index)) {
        throw new Error('Ownership content changed')
      }
      for (const entry of owner.component.inventory) {
        if (typeof entry.id !== 'string' || !this.items.has(entry.id) || assigned.has(entry.id)) throw new Error('Item universe changed')
        assigned.add(entry.id)
      }
    }
    const groundTiles = new Set()
    for (const [id, record] of this.items) {
      const entity = record.entity, tombstone = this.destroyed.get(id)
      if (record.identification !== this.identificationProfiles.get(entity)) throw new Error('Item identification source binding changed')
      if (record.originalItemGrid !== this.originalItemGridProfiles.get(entity)?.location || record.originalItemGrid !== undefined && !this.originalItemLocations.has(id)) throw new Error('Original item grid source binding changed')
      const quantity = record.type === 'Gold' ? entity.gold?.quantity : record.type === 'Ammo' ? entity.ammo?.quantity : undefined
      const nativeGold = this.originalGoldGrid && record.mutableGold, native = this.nativeGroundRecord(record)
      if (native && (!this.nativeItemParents.has(id) || entity.item.parent !== this.nativeItemParents.get(id))) throw new Error('Native item parent projection changed')
      const identity = tombstone || native ? this.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }, record.mutableGold) :
        this.itemIdentity(entity, nativeGold ? { invLocation: record.invLocation, baseFlags: [...entity.base.flags] } : undefined, record.mutableGold)
      if (entity.sourcePath !== id || !sameAuthorityWorld(this.bindingMap, entity.map) || (!tombstone && !record.groundCapable && entity.map !== record.initialMap) || this.map.entityManager.entities.get(entity.id) !== entity ||
          entity.base !== record.baseComponent || entity.item !== record.itemComponent ||
          entity.base.type !== record.type || entity.base.prototype !== record.prototypeId ||
          (record.type === 'Key' && entity.key !== record.keyComponent) ||
          (record.groundCapable && (entity.visual !== record.visualComponent || entity.item !== record.itemComponent ||
            (!tombstone && !native && !this.groundSupported(entity)) || typeof entity.ground !== 'boolean')) ||
          entity.item.invLocation !== (tombstone ? -1 : record.originalItemGrid !== undefined ? this.originalItemLocations.get(id) : nativeGold ? this.nativeGoldLocations.get(id) : record.invLocation) || (record.mutableGold ? entity.gold !== record.goldComponent || !this.goldReview?.(entity) || !integer(quantity) || quantity < 0 || quantity > 0x7fffffff : quantity !== record.quantity) || identity !== record.identity ||
          (checkWeight && weightIdentity(entity) !== record.weightIdentity)) {
        throw new Error('Item content changed')
      }
      if (tombstone) {
        if (!this.canDestroy(id)) throw new Error('Destroyed item profile changed')
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Inventory')
        if (!flags.includes('Destroyed')) flags.push('Destroyed')
        if (assigned.has(id) || entity.item.parent !== null || effectiveInventory(entity) || entity.ground === true ||
          !same(position(entity), tombstone.location) || (this.multipleMaps && authorityMapId(entity.map) !== tombstone.mapId) ||
          JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) || entity.base.offset?.x !== 0 || entity.base.offset?.y !== 0 ||
          (entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity) throw new Error('Destroyed item state changed')
        assigned.add(id)
        continue
      }
      if (record.groundCapable) {
        if (entity.ground) {
          const tileKey = `${authorityMapId(entity.map) ?? ''}:${position(entity).join(',')}`
          if (assigned.has(id) || entity.item.parent !== null || (native ? !this.nativeGroundPositionValid(position(entity), entity.map) :
            !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false) || groundTiles.has(tileKey))) {
            throw new Error('Ground ownership changed')
          }
          assigned.add(id); if (!native) groundTiles.add(tileKey)
        } else if (entity.item.parent === null || !native && (entity.map !== record.initialMap || !same(position(entity), record.initialLocation!))) {
          throw new Error('Held ground item placement changed')
        }
        if ((entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[entity.id] !== entity) {
          throw new Error('Ground item tile registration changed')
        }
      }
      if (native) {
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (entity.item.parent !== null || flag !== 'Inventory'))
        if (entity.item.parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
        const pose = this.nativeItemPoses.get(id)
        if (!pose || JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) || !same(position(entity), pose.location) || authorityMapId(entity.map) !== pose.mapId ||
          (entity.base.offset?.x ?? 0) !== pose.offset[0] || (entity.base.offset?.y ?? 0) !== pose.offset[1]) throw new Error('Native item lifecycle projection changed')
      }
    }
    if (assigned.size !== this.items.size || [...this.destroyed.keys()].some(id => !this.items.has(id))) throw new Error('Item universe changed')
    this.validateOriginalGrid?.(this.rawSnapshot(), this.items)
    if (this.validateOriginalItemGrid) this.checkOriginalItemGrid(this.validateOriginalItemGrid, this.rawSnapshot(), this.items)
  }

  checkpointStates() {
    this.validateCurrent()
    const ownership = this.rawSnapshot()
    // A save must never bless a reciprocal but unsupported live transition.
    // Reuse the restore validator without applying its prepared transaction.
    this.validateCheckpoint(ownership)
    this.validateCheckpointWeight(ownership, this.carryCapacity())
    return ownership
  }

  /** Validate a fully checked ownership candidate against its saved build,
   * never the live build. Preparing the ownership transaction does not apply it. */
  validateCheckpointWeight(ownership: unknown, capacity: number | null, goldUniverse?: GoldOwnershipUniverse): void {
    if (capacity === null) return
    if (!integer(capacity) || capacity < 1) throw new Error('Invalid saved carrying capacity')
    this.validateCheckpoint(ownership, undefined, goldUniverse)
    // validateCheckpoint establishes this exact structure and complete owner set.
    const candidate = ownership as { owners: { id: string; items: InventoryEntry[] }[] }
    const actor = candidate.owners.find(owner => owner.id === this.actor.sourcePath)
    if (!actor) throw new Error('Saved actor inventory is unknown')
    const weight = this.totalWeight(actor.items.map(entry => ({ weight: this.weightOf(entry.id, goldUniverse) })))
    if (weight > capacity) throw new Error('Saved actor inventory exceeds saved carrying capacity')
  }

  validateCheckpoint(ownership: unknown, sharedSectors?: AuthoritySectorPlacement, goldUniverse?: GoldOwnershipUniverse, inventoryChanged = false): OwnershipTransaction {
    this.validateCurrent()
    const originalBaseline = this.baselineCheck()
    const proof = goldUniverse?.generated === undefined ? undefined : this.generatedUniverses.get(goldUniverse.generated)
    if (goldUniverse?.generated !== undefined && !proof) throw new Error('Unreviewed generated ownership universe')
    const nativeProof = goldUniverse?.nativeItems === undefined ? undefined : this.nativeItemUniverses.get(goldUniverse.nativeItems)
    if (goldUniverse?.nativeItems !== undefined && !nativeProof) throw new Error('Unreviewed native item universe')
    proof?.check()
    const generatedGroups = proof?.groups ?? this.generatedGroups, activeGenerated = proof?.active ?? this.activeGenerated
    const ownerRecords = goldUniverse?.owners ? new Map(goldUniverse.owners) : this.owners
    const expectedOwners = new Map(this.fixedOwners)
    const generatedItems = new Map<string, ItemRecord>()
    for (const id of activeGenerated) {
      const group = generatedGroups.get(id)
      if (!group) throw new Error('Unknown generated ownership owner')
      expectedOwners.set(id, group.owner)
      for (const [itemId, record] of group.items) generatedItems.set(itemId, record)
    }
    if (ownerRecords.size !== expectedOwners.size || [...expectedOwners].some(([id, owner]) => ownerRecords.get(id) !== owner)) throw new Error('Invalid ownership owner universe')
    // Currency attests additional recipients. Ownership independently preserves
    // the initially reviewed partition and validates each candidate owner.
    const nativeGoldOwners = new Set(this.fixedNativeGoldOwners)
    const suppliedRecipients = goldUniverse?.originalGoldRecipients ?? this.nativeGoldOwners
    if (!this.originalGoldGrid && goldUniverse?.originalGoldRecipients !== undefined) throw new Error('Original Gold recipient partition is unavailable')
    for (const id of suppliedRecipients) {
      if (typeof id !== 'string' || !ownerRecords.has(id) ||
        !this.fixedNativeGoldOwners.has(id) && ownerRecords.get(id)!.entity.base.type !== 'Npc') throw new Error('Invalid original Gold recipient')
      nativeGoldOwners.add(id)
      if (nativeGoldOwners.size > ownerRecords.size) throw new Error('Invalid original Gold recipient partition')
    }
    if ([...nativeGoldOwners].some(id => !ownerRecords.has(id))) throw new Error('Fixed original Gold owner disappeared')
    const records = goldUniverse ? new Map(goldUniverse.records) : this.items
    for (const [id, record] of generatedItems) if (records.get(id) !== record) throw new Error('Generated ownership item was omitted or replaced')
    // Retired owners receive no writes. A newer edit to their retained list
    // must nevertheless prevent a rollback from reactivating a stale ledger.
    const inactiveChecks: (() => void)[] = []
    for (const [id, group] of generatedGroups) if (!activeGenerated.has(id)) {
      const component = group.owner.component, entries = component.inventory, contents = JSON.stringify(entries)
      const fields = (['inventory', 'inventoryIndex', 'inventorySource'] as const).map(key => [key, Object.getOwnPropertyDescriptor(component, key), component[key]] as const)
      inactiveChecks.push(() => {
        if (JSON.stringify(entries) !== contents || fields.some(([key, descriptor, value]) =>
          !sameDescriptor(Object.getOwnPropertyDescriptor(component, key), descriptor) || component[key] !== value)) throw new Error('Inactive generated ownership contents changed')
      })
    }
    const candidateReady = () => {
      proof?.check()
      nativeProof?.check()
      for (const check of inactiveChecks) check()
      if (proof && this.bindingMap.entityManager.entities !== proof.registry) throw new Error('Generated ownership registry is not installed')
      for (const group of generatedGroups.values()) {
        group.identity()
        if (group.review() !== true || this.bindingMap.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
          [...group.items.values()].some(record => this.bindingMap.entityManager.entities.get(record.entity.id) !== record.entity)) throw new Error('Generated ownership candidate identity changed')
      }
    }
    const baseline = () => { originalBaseline(); candidateReady() }
    for (const [id, record] of this.fixedItems) if (records.get(id) !== record) throw new Error('Fixed ownership content was replaced')
    for (const [id, record] of records) if (!this.fixedItems.has(id) && generatedItems.get(id) !== record) {
      const native = record.dynamicItem && this.nativeRecord(record) && (nativeProof ? nativeProof.active.get(id) === record : this.items.get(id) === record)
      if (!native && (!record.dynamicGold || record.entity.sourcePath !== id || !this.goldReview?.(record.entity))) throw new Error('Invalid retained item universe')
    }
    if (nativeProof && [...nativeProof.active].some(([id, record]) => records.get(id) !== record)) throw new Error('Native item partition was omitted or replaced')
    if (!exactKeys(ownership, ['owners', 'items', 'destroyed']) || !Array.isArray(ownership.owners) || !Array.isArray(ownership.items) || !Array.isArray(ownership.destroyed) ||
        ownership.owners.length !== ownerRecords.size || ownership.items.length !== records.size) throw new Error('Invalid ownership set')
    const destroyed = new Map<string, DestroyedItemState>()
    for (const row of ownership.destroyed) {
      if (!exactKeys(row, ['id', 'location', ...(this.multipleMaps ? ['mapId'] as const : [])]) || typeof row.id !== 'string' ||
        !records.has(row.id) || !(records.get(row.id)!.mutableGold ? this.goldReview?.(records.get(row.id)!.entity) && this.destructionReview?.(records.get(row.id)!.entity) :
          this.nativeRecord(records.get(row.id)!) ? this.destructionReview?.(records.get(row.id)!.entity) : this.canDestroy(row.id)) || destroyed.has(row.id) || !validPosition(row.location)) throw new Error('Invalid destroyed item')
      const map = this.multipleMaps && typeof row.mapId === 'string' ? this.bindingMap.authorityWorld?.maps.get(row.mapId) : records.get(row.id)!.initialMap
      if (!map || this.multipleMaps && typeof row.mapId !== 'string' || !map.getTile(...row.location)?.type) throw new Error('Invalid destroyed item placement')
      destroyed.set(row.id, { id: row.id, location: [...row.location], ...(this.multipleMaps ? { mapId: row.mapId as string } : {}) })
    }
    const owners = new Map<string, InventoryEntry[]>(), items = new Map<string, string | null>(), assigned = new Map<string, string | null>()
    for (const owner of ownership.owners) {
      if (!exactKeys(owner, ['id', 'inventoryIndex', 'items']) || typeof owner.id !== 'string' || !ownerRecords.has(owner.id) || owners.has(owner.id) ||
          !Array.isArray(owner.items) || owner.items.length > MAX_ITEMS || !Number.isSafeInteger(owner.inventoryIndex) ||
          owner.inventoryIndex !== owner.items.length) throw new Error('Invalid owner inventory')
      const slots = new Set<number>()
      for (const [index, entry] of owner.items.entries()) {
        if (!exactKeys(entry, ['id', 'slot']) || typeof entry.id !== 'string' || !records.has(entry.id) || destroyed.has(entry.id) || assigned.has(entry.id) ||
            !integer(entry.slot) || entry.slot < 0 || slots.has(entry.slot) || nativeGoldOwners.has(owner.id) && entry.slot !== index) throw new Error('Invalid inventory entry')
        const original = records.get(entry.id)!
        if (original.mutableGold) {
          if (!this.goldReview?.(original.entity)) throw new Error('Gold profile changed')
          if (!original.dynamicGold && (owner.id !== original.initialOwner || !nativeGoldOwners.has(owner.id) && entry.slot !== original.initialSlot)) throw new Error('Initial Gold ownership changed')
        } else if (this.nativeRecord(original)) {
          if (entry.slot !== index) throw new Error('Native item inventory list is not dense')
        } else if (!original.movable) {
          if (owner.id !== original.initialOwner || !nativeGoldOwners.has(owner.id) && entry.slot !== original.initialSlot) throw new Error('Immovable item changed')
        } else {
          const source = ownerRecords.get(original.initialOwner!)?.entity
          const destination = ownerRecords.get(owner.id)!
          if ((original.initialOwner !== null && source !== this.actor && !this.canTakeFrom(source!)) ||
              (owner.id !== this.actor.sourcePath && (!destination.usableContainer || !this.canTakeFrom(destination.entity))) ||
              !this.liveTransferSupported(original)) {
            throw new Error('Unsupported ownership transfer')
          }
        }
        assigned.set(entry.id, owner.id); slots.add(entry.slot)
      }
      // First NAME selection uses the ordered immediate inventory, not the
      // presentation's slot sort. Removal may compact that list but cannot
      // reverse surviving immovable source entries (notably NPC inventories).
      const expectedOrder = ownerRecords.get(owner.id)!.entries.filter(entry => !records.get(entry.id)!.movable && !records.get(entry.id)!.mutableGold && !this.nativeRecord(records.get(entry.id)!) && !destroyed.has(entry.id)).map(entry => entry.id)
      const candidateOrder = (owner.items as InventoryEntry[]).filter(entry => !records.get(entry.id)!.movable && !records.get(entry.id)!.mutableGold && !this.nativeRecord(records.get(entry.id)!)).map(entry => entry.id)
      if (expectedOrder.length !== candidateOrder.length || expectedOrder.some((id, index) => id !== candidateOrder[index])) throw new Error('Immovable inventory order changed')
      owners.set(owner.id, copyEntries(owner.items as InventoryEntry[]))
    }
    {
      // Put can leave holes in any inventory. A moved item may occupy any of
      // the first N free slots around immutable entries: earlier slots could
      // have held the other N-1 movable items before they were put elsewhere.
      // An untouched converted entry may retain its original sparse slot.
      for (const [id, entries] of owners) {
        const fixed = new Set(ownerRecords.get(id)!.entries.filter(entry => !records.get(entry.id)!.movable && !records.get(entry.id)!.mutableGold).map(entry => entry.slot))
        const allocated = new Set<number>()
        let slot = 0
        for (let index = 0; index < Math.min(this.movableCount, MAX_ITEMS - fixed.size); index++) {
          while (fixed.has(slot)) slot++
          allocated.add(slot++)
        }
        for (const entry of entries) {
          const original = records.get(entry.id)!
          if (original.movable && !(original.initialOwner === id && original.initialSlot === entry.slot) && !allocated.has(entry.slot)) {
            throw new Error('Transferred sparse slot is unreachable')
          }
        }
      }
    }
    const groundTiles = new Set<string>(), placements: Placement[] = [], nativeLocations = new Map<string, number>(), identified = new Map<string, boolean>(), itemLocations = new Map<string, number>(), nativePoses = new Map<string, NativeItemPose>()
    const nativeParents = new Map<string, string | null>()
    for (const item of ownership.items) {
      const nativeGold = typeof item?.id === 'string' && this.originalGoldGrid && records.get(item.id)?.mutableGold
      const nativeItem = typeof item?.id === 'string' && records.has(item.id) && this.nativeGroundRecord(records.get(item.id)!)
      const identification = typeof item?.id === 'string' ? records.get(item.id)?.identification : undefined
      const originalItemGrid = typeof item?.id === 'string' ? records.get(item.id)?.originalItemGrid : undefined
      if (!exactKeys(item, ['id', 'parent', 'groundLocation', ...(this.multipleMaps ? ['groundMapId'] as const : []), ...(nativeGold || originalItemGrid !== undefined ? ['inventoryLocation'] as const : []), ...(identification ? ['identified'] as const : []), ...(nativeItem ? ['nativePose'] as const : [])]) || typeof item.id !== 'string' || !records.has(item.id) || items.has(item.id)) {
        throw new Error('Invalid reciprocal parent')
      }
      const record = records.get(item.id)!
      if (identification) {
        if (typeof item.identified !== 'boolean' || identification !== this.identificationProfiles.get(record.entity)) throw new Error('Invalid saved item identification')
        originalItemIdentificationFlags(identification, item.identified)
        identified.set(item.id, item.identified)
      }
      const groundMap = this.multipleMaps ? typeof item.groundMapId === 'string' ? this.bindingMap.authorityWorld!.maps.get(item.groundMapId) : undefined : record.initialMap
      const tombstone = destroyed.get(item.id), native = this.nativeGroundRecord(record), nativeGround = native && !tombstone && item.parent === null
      let poseMap: AuthorityMap | undefined
      if (native) {
        const pose = item.nativePose
        if (!exactKeys(pose, ['mapId', 'location', 'offset']) || !(typeof pose.mapId === 'string' || pose.mapId === null && !this.multipleMaps) ||
          !Array.isArray(pose.offset) || pose.offset.length !== 2 || !pose.offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)) throw new Error('Invalid saved native item pose')
        poseMap = pose.mapId === null ? record.initialMap : authorityMaps(this.bindingMap).find(map => authorityMapId(map) === pose.mapId)
        if (!poseMap || !this.nativeGroundPositionValid(pose.location, poseMap)) throw new Error('Invalid native item pose geometry')
        if (tombstone && (!same(pose.location, tombstone.location) || pose.offset.some(value => value !== 0) || this.multipleMaps && pose.mapId !== tombstone.mapId) ||
          nativeGround && (!same(pose.location, item.groundLocation as Position) || poseMap !== groundMap || item.inventoryLocation === -1 && pose.offset.some(value => value !== 0))) throw new Error('Native lifecycle pose differs from ownership')
        nativePoses.set(item.id, { mapId: pose.mapId, location: [...pose.location], offset: [...pose.offset] as Position })
        nativeParents.set(item.id, item.parent as string | null)
      }
      if (originalItemGrid !== undefined) {
        if (record.type === 'Gold' || originalItemGrid !== this.originalItemGridProfiles.get(record.entity)?.location) throw new Error('Invalid saved original item grid source')
        const owner = typeof item.parent === 'string' ? ownerRecords.get(item.parent) : record.initialOwner ? ownerRecords.get(record.initialOwner) : undefined
        if (nativeGround) {
          if (item.inventoryLocation !== -1 && item.inventoryLocation !== originalItemGrid) throw new Error('Invalid native ground item grid')
        } else this.checkOriginalItemLocation(item.inventoryLocation, originalItemGrid, owner?.entity.base.type, !!tombstone)
        itemLocations.set(item.id, item.inventoryLocation)
      }
      if (nativeGold) {
        const limit = typeof item.parent === 'string' && ownerRecords.get(item.parent)?.entity.base.type === 'Container' ? 960 : 120
        if (!integer(item.inventoryLocation) || (tombstone ? item.inventoryLocation !== -1 : nativeGround ? item.inventoryLocation !== -1 && item.inventoryLocation !== record.invLocation : item.inventoryLocation < 0 || item.inventoryLocation >= limit)) throw new Error('Invalid saved Gold grid location')
        if (!tombstone && !nativeGround && !record.dynamicGold && item.inventoryLocation !== record.invLocation) throw new Error('Initial Gold grid location changed')
        nativeLocations.set(item.id, item.inventoryLocation)
      }
      if (tombstone) {
        if (item.parent !== null || item.groundLocation !== null || this.multipleMaps && item.groundMapId !== null || assigned.has(item.id)) throw new Error('Destroyed item has live ownership')
        assigned.set(item.id, null)
      } else if (item.parent === null) {
        if (!record.groundCapable || !groundMap || assigned.has(item.id) || (native ? !this.nativeGroundPositionValid(item.groundLocation, groundMap) :
          !this.groundPositionValid(item.groundLocation, item.id, groundMap, false) ||
          (!record.movable && !(record.initialOwner === null && groundMap === record.initialMap && same(item.groundLocation, record.initialLocation!))) ||
          groundTiles.has(`${authorityMapId(groundMap) ?? ''}:${(item.groundLocation as Position).join(',')}`))) throw new Error('Invalid ground placement')
        assigned.set(item.id, null); if (!native) groundTiles.add(`${authorityMapId(groundMap!) ?? ''}:${(item.groundLocation as Position).join(',')}`)
      } else if (typeof item.parent !== 'string' || !ownerRecords.has(item.parent) || assigned.get(item.id) !== item.parent || (item.groundLocation !== null || (this.multipleMaps && item.groundMapId !== null))) {
        throw new Error('Invalid reciprocal parent')
      }
      items.set(item.id, item.parent as string | null)
      if (tombstone) {
        const map = this.multipleMaps ? this.bindingMap.authorityWorld!.maps.get(tombstone.mapId!)! : record.initialMap
        placements.push([record, tombstone.location, false, map])
      } else if (record.groundCapable || this.destroyed.has(item.id) || record.dynamicGold) {
        if (!record.initialLocation && item.parent !== null) throw new Error('Item initial placement is unavailable')
        placements.push([record, native ? nativePoses.get(item.id)!.location : item.parent === null ? item.groundLocation as Position : record.initialLocation!, item.parent === null,
          native ? poseMap! : item.parent === null ? groundMap! : record.initialMap])
      }
    }
    if (assigned.size !== records.size) throw new Error('An item disappeared')
    this.validateOriginalGrid?.(ownership as unknown as OwnershipSnapshot, records)
    if (this.validateOriginalItemGrid) this.checkOriginalItemGrid(this.validateOriginalItemGrid, ownership as unknown as OwnershipSnapshot, records)
    const retiredNative: ItemRecord[] = []
    for (const [id, record] of this.items) if (!records.has(id)) {
      if (record.generatedOwner) {
        if (activeGenerated.has(record.generatedOwner) || generatedGroups.get(record.generatedOwner)?.items.get(id) !== record) throw new Error('Generated ownership retirement changed')
        continue
      }
      if (!(record.dynamicGold || record.dynamicItem && this.nativeRecord(record) && nativeProof?.retained.get(id) === record) || goldUniverse?.retained.get(id) !== record) throw new Error('Only retained born items can become inactive')
      if (record.dynamicItem) {
        retiredNative.push(record)
        placements.push([record, [...record.initialLocation!], false, record.initialMap, false])
      } else placements.push([record, position(record.entity), false, record.entity.map, false])
    }
    const values: OwnWrite[] = []
    for (const record of retiredNative) values.push([record.entity.base, 'flags', copyFlags(record.initialBaseFlags!.filter(flag => !['Inventory', 'Destroyed'].includes(flag)))],
      [record.entity.base, 'offset', record.initialOffset ? { ...record.initialOffset } : undefined])
    values.push([this, 'nativeItemPoses', nativePoses])
    values.push([this, 'nativeItemParents', nativeParents])
    values.push([this, 'identifiedItems', identified])
    values.push([this, 'originalItemLocations', itemLocations])
    // The ownership participant is the only physical flag writer. Active
    // records restore their saved bit; retained future items reset to source.
    const flagRecords = new Map<ItemEntity, ItemRecord>()
    for (const record of [...this.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])]) if (record.identification) flagRecords.set(record.entity, record)
    for (const group of generatedGroups.values()) for (const record of group.items.values()) if (record.identification) flagRecords.set(record.entity, record)
    let identificationChanged = false
    for (const [entity, record] of flagRecords) {
      if (record.identification !== this.identificationProfiles.get(entity) || entity.item.flags !== this.identificationFlagObjects.get(entity)) throw new Error('Retained identification source changed')
      const state = records.get(entity.sourcePath) === record ? identified.get(entity.sourcePath)! : record.identification!.initiallyIdentified
      if (state !== (this.identifiedItems.get(entity.sourcePath) ?? record.identification!.initiallyIdentified)) identificationChanged = true
      values.push([entity.item.flags, '_set', new Set(originalItemIdentificationFlags(record.identification!, state))])
    }
    const gridRecords = new Map<ItemEntity, ItemRecord>()
    for (const record of [...this.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])]) if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
    for (const group of generatedGroups.values()) for (const record of group.items.values()) if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
    let itemGridChanged = false
    for (const [entity, record] of gridRecords) {
      if (record.originalItemGrid !== this.originalItemGridProfiles.get(entity)?.location || !this.originalItemGridIdentityMatches(entity)) throw new Error('Retained original item grid source changed')
      const next = records.get(entity.sourcePath) === record ? itemLocations.get(entity.sourcePath)! : record.originalItemGrid!
      const before = this.destroyed.has(entity.sourcePath) ? -1 : this.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid!
      if (next !== before) itemGridChanged = true
      if (records.get(entity.sourcePath) !== record) values.push([entity.item, 'invLocation', next])
    }
    if (this.originalGoldGrid) values.push([this, 'nativeGoldLocations', nativeLocations], [this, 'nativeGoldOwners', nativeGoldOwners])
    if (goldUniverse) values.push([this, 'items', records])
    if (goldUniverse?.owners) values.push([this, 'owners', ownerRecords])
    if (proof) values.push([this, 'generatedGroups', generatedGroups], [this, 'activeGenerated', activeGenerated])
    for (const [id, entries] of owners) {
      const component = ownerRecords.get(id)!.component
      values.push([component, 'inventory', entries], [component, 'inventoryIndex', entries.length])
    }
    values.push(this.ownerProjectionWrite([...owners]))
    for (const [id, parent] of items) {
      const record = records.get(id)!, entity = record.entity
      values.push([entity.item, 'parent', parent])
      if (this.nativeGroundRecord(record) && !destroyed.has(id) && !this.destroyed.has(id)) {
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'))
        if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
        const pose = nativePoses.get(id)!
        values.push([entity.base, 'flags', copyFlags(flags)], [entity.base, 'offset', { x: pose.offset[0], y: pose.offset[1] }])
      }
      if (record.mutableGold && !destroyed.has(id) && !this.destroyed.has(id)) {
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Destroyed')
        if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
        if (!this.nativeGroundRecord(record)) values.push([entity.base, 'flags', copyFlags(flags)])
        values.push([entity.item, 'invLocation', this.originalGoldGrid ? nativeLocations.get(id)! : record.invLocation])
      }
      if (destroyed.has(id) || this.destroyed.has(id)) {
        const flags = record.initialBaseFlags!.filter(flag => flag !== 'Inventory')
        if (destroyed.has(id) && !flags.includes('Destroyed')) flags.push('Destroyed')
        const restoredFlags = this.nativeGroundRecord(record) ? record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory')) : record.initialBaseFlags!
        if (this.nativeGroundRecord(record) && parent !== null && !restoredFlags.includes('Inventory')) restoredFlags.push('Inventory')
        values.push([entity.item, 'invLocation', destroyed.has(id) ? -1 : record.originalItemGrid !== undefined ? itemLocations.get(id)! : this.originalGoldGrid && record.mutableGold ? nativeLocations.get(id)! : record.invLocation],
          [entity.base, 'flags', copyFlags(destroyed.has(id) ? flags : restoredFlags)],
          [entity.base, 'offset', destroyed.has(id) ? { x: 0, y: 0 } : this.nativeGroundRecord(record) ? { x: nativePoses.get(id)!.offset[0], y: nativePoses.get(id)!.offset[1] } : record.initialOffset ? { ...record.initialOffset } : undefined])
      } else if (record.originalItemGrid !== undefined) values.push([entity.item, 'invLocation', itemLocations.get(id)!])
    }
    this.preparePlacements(placements, values)
    const sectors = sharedSectors ?? new AuthoritySectorPlacement()
    this.stagePlacementSectors(placements, sectors)
    const changed = JSON.stringify([...destroyed.values()].sort((a, b) => a.id.localeCompare(b.id))) !== JSON.stringify([...this.destroyed.values()].sort((a, b) => a.id.localeCompare(b.id)))
    values.push([this, 'destroyed', destroyed], [this, 'lifecycleRevision', this.lifecycleRevision + (changed || inventoryChanged || identificationChanged || itemGridChanged ? 1 : 0)])
    const own = prepareExactWrites(values, baseline, () => { candidateReady(); this.validateCurrent() })
    if (sharedSectors) return own
    return withItemSectors(own, sectors.prepare())
  }

  clear() {
    this.owners.clear(); this.items.clear(); this.destroyed.clear(); this.destroyable.clear()
    this.destructionReview = undefined; this.destructionProfileBound = false
    this.nativeGoldLocations.clear(); this.nativeGoldOwners.clear(); this.fixedNativeGoldOwners.clear(); this.originalGoldGrid = false; this.validateOriginalGrid = undefined
    this.carriedArmor.clear(); this.generatedGroups.clear(); this.activeGenerated.clear()
    this.identifiedItems.clear(); this.identificationReview = undefined
    this.originalItemLocations.clear(); this.originalItemGridReview = undefined; this.validateOriginalItemGrid = undefined
    this.nativeItemReview = undefined; this.nativeItemPoses.clear(); this.nativeItemParents.clear(); this.ownerInventoryProjections.clear()
  }
}
