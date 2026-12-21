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
  type GeneratedOwnerRecord,
  type GeneratedOwnershipGroup,
  type GoldOwnershipUniverse,
  type InventoryItem,
  type ItemRecord,
  type OwnershipCandidate,
  type OwnershipItemView,
  type OwnershipTerrainFlags,
  type ReviewedUnlistedInventoryItem,
} from './support-2'


export const ITEM_TYPES = new Set([
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Keyring',
  'Written',
  'Generic',
])
export const ITEM_LABELS: Record<string, string> = {
  Generic: 'Item',
  Written: 'Written item',
  KeyRing: 'Key ring',
  Keyring: 'Key ring',
}
export const MAX_ITEMS = 1024
export const damageWearJson = JSON.stringify,
  damageWearSetPrototype = Object.setPrototypeOf,
  damageWearCreate = Object.create,
  damageWearInteger = Number.isInteger,
  damageWearString = String,
  damageWearError = Error,
  damageWearBaseFlags = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff))
export const damageWearRawCreate = createAuthorityRawPlanningData,
  damageWearRawOwn = readAuthorityRawPlanningOwn,
  damageWearRawField = readAuthorityRawPlanningField,
  damageWearRawArray = readAuthorityRawPlanningArray,
  damageWearRawFlags = readAuthorityRawPlanningFlags,
  damageWearRawAssert = assertAuthorityRawPlanningData,
  damageWearRawDispose = disposeAuthorityRawPlanningData
export const generatedSourceCapture = captureManagerSpatialAllocation,
  generatedSourceAssert = assertManagerSpatialAllocation,
  generatedSourceDispose = disposeManagerSpatialAllocation,
  generatedSourceWeakDelete = WeakMap.prototype.delete
export const originalEquipmentSpatialRead = AuthorityItemSpatialOperations.prototype.read,
  originalEquipmentSpatialAppend = AuthorityItemSpatialOperations.prototype.append
export const equipmentMap = Map,
  equipmentWeakMap = WeakMap,
  equipmentApply = Reflect.apply,
  equipmentFreeze = Object.freeze,
  npcPickupDefine = Object.defineProperty,
  npcPickupDescriptor = Object.getOwnPropertyDescriptor,
  npcPickupHasOwn = Object.hasOwn,
  npcPickupError = Error,
  npcPickupIsProxy = types.isProxy,
  npcPickupWeakRef = WeakRef,
  npcPickupDeref = WeakRef.prototype.deref,
  npcPickupAggregate = AggregateError,
  npcPickupIterator = Array.prototype[Symbol.iterator],
  npcPickupIteratorKey = Symbol.iterator,
  equipmentMapEach = Map.prototype.forEach,
  equipmentMapGet = Map.prototype.get,
  equipmentMapSet = Map.prototype.set,
  equipmentMapDelete = Map.prototype.delete,
  equipmentMapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  equipmentWeakGet = WeakMap.prototype.get,
  equipmentWeakSet = WeakMap.prototype.set,
  equipmentCapture = Manager.prototype.captureEntityAllocation
/** One genuine native selection's current inventory image. This read-only
 * projection grants no item mutation, Source membership or future validation. */
export interface InventoryOriginalNpcEquipmentSelection {
  readonly actor: AuthorityEntity
  readonly inventoryIndex: number
  readonly rows: readonly Readonly<{
    id: string
    slot: number
    entity: ItemEntity
    live: OwnershipItemView
    candidate: OwnershipItemView
  }>[]
  review(): void
  markPure(): void
  dispose(reason?: 'end' | 'effect' | 'provider'): void
}
export interface InventoryOriginalNpcEquipmentSelectionDiagnostics {
  readonly captures: number
  readonly pureSelections: number
  readonly releases: number
  readonly effectBoundaries: number
}
export const selectionRecordPrototype = Object.prototype,
  selectionArrayPrototype = Array.prototype,
  selectionArrayConstructor = Array,
  selectionMapPrototype = Map.prototype,
  selectionSetPrototype = Set.prototype,
  selectionMapMethods = Object.freeze([
    'get',
    'set',
    'delete',
    'has',
    'values',
    'entries',
    'keys',
    'forEach',
    Symbol.iterator,
  ] as const),
  selectionSetMethods = Object.freeze([
    'has',
    'add',
    'delete',
    'clear',
    'values',
    'entries',
    'keys',
    'forEach',
    Symbol.iterator,
  ] as const),
  selectionPrototype = Object.getPrototypeOf,
  selectionSame = Object.is,
  selectionSetEach = Set.prototype.forEach,
  selectionSetClear = Set.prototype.clear,
  selectionComponentTarget = readPrototypeNativeComponentGetTarget,
  selectionRawMap = readAuthorityRawPlanningMap,
  selectionWeakHas = WeakMap.prototype.has,
  selectionEngineDraft = ScriptEngine.prototype.assertDraft
/** Only actual own DATA containers enter this local fence. Entities/components
 * retain their existing census and Source recipes rather than being traversed. */
export function selectionData(
  recipe: AuthorityRawPlanningData,
  value: unknown,
  checks: (() => void)[],
  seen: Set<object>,
  depth = 0,
): void {
  if (!value || typeof value !== 'object' || seen.has(value)) return
  if (npcPickupIsProxy(value)) {
    // The defining loader's native component proxy is not traversed as a record;
    // its consumed fields receive the census/Source recipe below. Unknown traps
    // are rejected before any prototype or property operation.
    if (selectionComponentTarget(value)) return
    throw new Error('Selection DATA storage has an unknown Proxy provider')
  }
  if (depth > 16 || seen.size > 32768) throw new Error('Selection DATA graph exceeds its bounded profile')
  seen.add(value)
  const prototype = selectionPrototype(value)
  if (Array.isArray(value)) {
    if (
      prototype !== selectionArrayPrototype ||
      readAuthorityRawPlanningField(recipe, value, 'constructor') !== selectionArrayConstructor
    )
      throw new Error('Selection array has an unknown constructor provider')
    for (let index = 0; index < selectionArrayMethods.length; index++) {
      const saved = selectionArrayMethods[index]!
      if (readAuthorityRawPlanningField(recipe, value, saved[0]) !== saved[1])
        throw new Error('Selection array has an unknown method provider')
    }
    if (readAuthorityRawPlanningField(recipe, value, 'toJSON') !== undefined)
      throw new Error('Selection array has an unknown JSON provider')
    const rows = readAuthorityRawPlanningArray(recipe, value)
    for (let index = 0; index < rows.length; index++) selectionData(recipe, rows[index], checks, seen, depth + 1)
  } else if (prototype === selectionMapPrototype) {
    if (npcPickupDescriptor(value, 'size')) throw new Error('Selection Map has an unknown size provider')
    checks.push(() => {
      if (npcPickupDescriptor(value, 'size')) throw new Error('Selection Map size provider changed')
    })
    for (let index = 0; index < selectionMapMethods.length; index++) {
      const key = selectionMapMethods[index]!
      if (readAuthorityRawPlanningField(recipe, value, key) !== Reflect.get(selectionMapPrototype, key))
        throw new Error('Selection Map has an unknown method provider')
    }
    const rows = selectionRawMap(recipe, value)
    for (let index = 0; index < rows.length; index++) {
      selectionData(recipe, rows[index]![0], checks, seen, depth + 1)
      selectionData(recipe, rows[index]![1], checks, seen, depth + 1)
    }
  } else if (prototype === selectionSetPrototype) {
    if (npcPickupDescriptor(value, 'size')) throw new Error('Selection Set has an unknown size provider')
    checks.push(() => {
      if (npcPickupDescriptor(value, 'size')) throw new Error('Selection Set size provider changed')
    })
    for (let index = 0; index < selectionSetMethods.length; index++) {
      const key = selectionSetMethods[index]!
      if (readAuthorityRawPlanningField(recipe, value, key) !== Reflect.get(selectionSetPrototype, key))
        throw new Error('Selection Set has an unknown method provider')
    }
    const entries: unknown[] = []
    equipmentApply(selectionSetEach, value, [
      (entry: unknown) => {
        entries.push(entry)
      },
    ])
    checks.push(() => {
      let index = 0
      equipmentApply(selectionSetEach, value, [
        (entry: unknown) => {
          if (index >= entries.length || entry !== entries[index++]) throw new Error('Selection Set changed')
        },
      ])
      if (index !== entries.length) throw new Error('Selection Set changed')
    })
    for (let index = 0; index < entries.length; index++) selectionData(recipe, entries[index], checks, seen, depth + 1)
  } else if (prototype === selectionRecordPrototype || prototype === null) {
    if (readAuthorityRawPlanningField(recipe, value, 'toJSON') !== undefined)
      throw new Error('Selection record has an unknown JSON provider')
    const rows = readAuthorityRawPlanningRecord(recipe, value)
    for (let index = 0; index < rows.length; index++) selectionData(recipe, rows[index]![1], checks, seen, depth + 1)
  }
}
/** Capture every selected raw Source operand before Source/lineage suppliers
 * execute. This is only a field recipe; values are accepted by the unchanged
 * source reader later, so missing unvisited eligibility fields stay lazy. */
export function selectionSourceShape(
  recipe: AuthorityRawPlanningData,
  actual: unknown,
  template: unknown,
  checks: (() => void)[],
  seen: Set<object>,
  key = '',
): void {
  if (Array.isArray(template)) {
    if (key === 'flags') {
      selectionFlagMethods(recipe, actual)
      const set = readAuthorityRawPlanningField(recipe, actual, '_set')
      selectionStringFlags(recipe, set, checks, seen)
      return
    }
    if (template.length === 2 && typeof template[0] === 'number' && typeof template[1] === 'number') {
      selectionPointShape(recipe, actual, checks)
      return
    }
    const values = readAuthorityRawPlanningArray(recipe, actual)
    for (let index = 0; index < template.length; index++)
      selectionSourceShape(recipe, values[index], template[index], checks, seen, String(index))
  } else if (template && typeof template === 'object') {
    // Native points are DATA x/y objects while their source spelling is [x,y].
    for (const name of Object.keys(template))
      selectionSourceShape(
        recipe,
        readAuthorityRawPlanningField(recipe, actual, name),
        (template as Record<string, unknown>)[name],
        checks,
        seen,
        name,
      )
  }
}
export const selectionVectorPlain = Vec2.prototype.toPlainObject
export function selectionPointShape(recipe: AuthorityRawPlanningData, value: unknown, checks: (() => void)[]): void {
  const read = (key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key),
    method = read('toPlainObject')
  if (method !== undefined && method !== selectionVectorPlain)
    throw new Error('Selection vector has an unknown serialization provider')
  read('x')
  read('y')
  // Quarantine's default sector query consumes these known Location getters.
  // An own shadow must keep its old provider path instead of being invoked.
  const target =
    value && typeof value === 'object' ? (npcPickupIsProxy(value) ? selectionComponentTarget(value) : value) : null
  if (!target) throw new Error('Selection vector has an unknown target')
  const current = () => {
    if (npcPickupDescriptor(target, 'sectorX') || npcPickupDescriptor(target, 'sectorY'))
      throw new Error('Selection Location getter shadow changed')
  }
  current()
  checks.push(current)
}
export const selectionArrayMethods: readonly (readonly [PropertyKey, unknown])[] = equipmentFreeze(
  Reflect.ownKeys(Array.prototype).flatMap(key => {
    const d = npcPickupDescriptor(Array.prototype, key)!
    return key !== 'constructor' && npcPickupHasOwn(d, 'value') && typeof d.value === 'function'
      ? [equipmentFreeze([key, d.value] as const)]
      : []
  }),
)
export const selectionFlagDispatch = equipmentFreeze([
  ['has', Flags.prototype.has],
  ['hasAny', Flags.prototype.hasAny],
  ['toPlainObject', Flags.prototype.toPlainObject],
  [Symbol.iterator, Flags.prototype[Symbol.iterator]],
] as const)
export function selectionFlagMethods(recipe: AuthorityRawPlanningData, value: unknown): void {
  for (let index = 0; index < selectionFlagDispatch.length; index++) {
    const row = selectionFlagDispatch[index]!
    if (readAuthorityRawPlanningField(recipe, value, row[0]) !== row[1])
      throw new Error('Selection Flags has an unknown method provider')
  }
}
export function selectionStringFlags(
  recipe: AuthorityRawPlanningData,
  value: unknown,
  checks: (() => void)[],
  seen: Set<object>,
): void {
  if (
    !value ||
    typeof value !== 'object' ||
    npcPickupIsProxy(value) ||
    selectionPrototype(value) !== selectionSetPrototype
  )
    throw new Error('Selection flags require native Set DATA')
  equipmentApply(selectionSetEach, value, [
    (entry: unknown) => {
      if (typeof entry !== 'string') throw new Error('Selection flags have an unknown object provider')
    },
  ])
  selectionData(recipe, value, checks, seen)
}
export const selectionMetrics = channel('lru-cache:metrics'),
  selectionMetricsPrototype = Channel.prototype,
  selectionMetricsGetter = Object.getOwnPropertyDescriptor(selectionMetricsPrototype, 'hasSubscribers')!
/** SectorCache.get forwards undefined options for numeric coordinates. On a
 * missing key LRU#get returns before TTL/disposal/free-stack work, but its
 * wrapper still reads inherited options and the real metrics channel. */
export function selectionCacheMiss(cache: unknown, map: object, key: string): boolean {
  if (
    npcPickupDescriptor(selectionMetrics, 'hasSubscribers') ||
    selectionPrototype(selectionMetrics) !== selectionMetricsPrototype ||
    !sameDescriptor(npcPickupDescriptor(selectionMetricsPrototype, 'hasSubscribers'), selectionMetricsGetter)
  )
    return false
  if (!selectionMetricsGetter.get || equipmentApply(selectionMetricsGetter.get, selectionMetrics, []) !== false)
    return false
  for (let index = 0; index < selectionCacheOptions.length; index++)
    if (npcPickupDescriptor(Object.prototype, selectionCacheOptions[index]!)) return false
  return hasSectorCacheNativeMissMetadata(cache, map, key)
}
export const selectionCacheOptions = equipmentFreeze(['status', 'allowStale', 'updateAgeOnGet', 'noDeleteOnStaleGet'])
export const selectionMapLookupMethods = equipmentFreeze(
    ['getTile', 'getSector', 'getSectorFromLocation', 'isSectorInLoadedRegion'].map(key =>
      equipmentFreeze([key, Reflect.get(GameMap.prototype, key)] as const),
    ),
  ),
  selectionSectorLookupMethods = equipmentFreeze(
    ['getTile', 'getTileFromLocation'].map(key => equipmentFreeze([key, Reflect.get(Sector.prototype, key)] as const)),
  ),
  selectionGridGet = SectorGrid.prototype.get,
  selectionCacheGet = SectorCache.prototype.get,
  selectionLruPrototype = Object.getPrototypeOf(SectorCache.prototype),
  selectionLruGet = Object.getOwnPropertyDescriptor(selectionLruPrototype, 'get')!,
  selectionSectorMakeId = Sector.makeId,
  selectionVecPair = Vec2['pair'],
  selectionVecClean = Vec2.clean,
  selectionLookupAccessors = equipmentFreeze(
    [
      [Sector, 'Width'],
      [Sector, 'Height'],
      [SectorGrid, 'GridWidth'],
      [SectorGrid, 'GridHeight'],
      [Location.prototype, 'sectorX'],
      [Location.prototype, 'sectorY'],
      [Location.prototype, 'tileX'],
      [Location.prototype, 'tileY'],
    ].map(([owner, key]) => {
      const target = owner as object,
        name = key as PropertyKey,
        d = npcPickupDescriptor(target, name)!
      return equipmentFreeze([target, name, d] as const)
    }),
  ),
  selectionMapManagerGetter = Object.getOwnPropertyDescriptor(GameMap.prototype, 'entityManager')!.get!,
  selectionFlagsIterator = Flags.prototype[Symbol.iterator]
/** Describe the exact sparse indices used by the default getTile chain for
 * a census row. No semantic map query is executed and no unrelated tiles are
 * scanned. The first headless profile accepts only a proven per-key LRU miss;
 * cached/stale keys or unknown topology keep the original guarded path. */
export function selectionTileShape(
  recipe: AuthorityRawPlanningData,
  map: unknown,
  x: unknown,
  y: unknown,
  type: unknown,
  checks: (() => void)[],
  seen: Set<object>,
): void {
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isSafeInteger(x) ||
    !Number.isSafeInteger(y) ||
    x < 0 ||
    y < 0
  )
    return
  for (let index = 0; index < selectionLookupAccessors.length; index++) {
    const row = selectionLookupAccessors[index]!
    pinAuthorityRawPlanningAccessor(recipe, row[0], row[1], row[2].get, row[2].set)
  }
  if (
    field(Sector, 'makeId') !== selectionSectorMakeId ||
    field(Vec2, 'pair') !== selectionVecPair ||
    field(Vec2, 'clean') !== selectionVecClean
  )
    throw new Error('Selection location constructor dispatch changed')
  const width = field(map, 'width'),
    height = field(map, 'height'),
    sx = Math.floor(x / 64),
    sy = Math.floor(y / 64)
  if (typeof width !== 'number' || typeof height !== 'number')
    throw new Error('Selection map dimensions have an unknown provider')
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    sx >= width ||
    sy >= height
  )
    return
  const region = field(map, 'loadedSectorRegion')
  if (region) {
    const rx = field(region, 'x'),
      ry = field(region, 'y'),
      rw = field(region, 'width'),
      rh = field(region, 'height')
    if (typeof rx !== 'number' || typeof ry !== 'number' || typeof rw !== 'number' || typeof rh !== 'number')
      throw new Error('Selection region has an unknown numeric provider')
    if (sx < rx || sy < ry || sx >= rx + rw || sy >= ry + rh) return
  }
  const grid = field(map, 'sectors'),
    range = field(grid, 'rangeTopLeft'),
    rx = field(range, 0),
    ry = field(range, 1)
  if (typeof rx !== 'number' || typeof ry !== 'number')
    throw new Error('Selection grid range has an unknown numeric provider')
  const xi = sx - rx,
    yi = sy - ry
  let sector: unknown
  if (xi >= 0 && yi >= 0 && xi < 3 && yi < 3) {
    const rows = field(grid, 'sectors'),
      row = field(rows, yi)
    if (!row || typeof row !== 'object' || npcPickupIsProxy(row))
      throw new Error('Selection sparse grid row is unavailable')
    sector = field(row, xi)
  }
  if (!sector) {
    const cache = field(grid, 'cache'),
      key = `${sx}x${sy}`,
      missing = () => selectionCacheMiss(cache, map as object, key)
    if (!missing()) throw new Error('Selection requires a native missing sector-cache key')
    checks.push(() => {
      if (!missing()) throw new Error('Selection sector-cache miss topology changed')
    })
    const loaded = field(map, 'loadedSectors')
    sector = loaded ? equipmentApply(equipmentMapGet, loaded, [key]) : undefined
  }
  if (!sector) return
  for (let index = 0; index < selectionSectorLookupMethods.length; index++) {
    const saved = selectionSectorLookupMethods[index]!
    if (field(sector, saved[0]) !== saved[1])
      throw new Error('Selection selected sector has an unknown lookup provider')
  }
  const tiles = field(sector, 'tiles'),
    row = tiles && field(tiles, Math.floor(y % 64)),
    tile = row && field(row, Math.floor(x % 64))
  if (!tile) return
  field(tile, 'type')
  if (typeof type !== 'string') throw new Error('Selection tile family has an unknown key provider')
  const bucket = field(tile, type)
  if (bucket && typeof bucket === 'object') readAuthorityRawPlanningRecord(recipe, bucket)
  const entities = field(sector, 'entities')
  if (entities) selectionData(recipe, entities, checks, seen)
}
/** Only the real census's consumed read topology is admitted. These DATA
 * observations precede its first semantic provider; no getter/iterator override
 * becomes a new callback between the saved census and the pure selector. */
export function selectionCensusShape(
  recipe: AuthorityRawPlanningData,
  map: AuthorityMap,
  manager: Manager,
  checks: (() => void)[],
  seen: Set<object>,
): void {
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key),
    maps: unknown[] = [],
    world = field(map, 'authorityWorld')
  if (world) {
    const registry = field(world, 'maps')
    selectionData(recipe, registry, checks, seen)
    const rows = selectionRawMap(recipe, registry)
    for (let index = 0; index < rows.length; index++) maps.push(rows[index]![1])
  } else maps.push(map)
  for (let index = 0; index < maps.length; index++) {
    const current = maps[index]!
    if (
      !current ||
      typeof current !== 'object' ||
      npcPickupIsProxy(current) ||
      selectionPrototype(current) !== GameMap.prototype ||
      npcPickupDescriptor(current, 'entityManager')
    )
      throw new Error('Selection map has an unknown manager getter')
    pinAuthorityRawPlanningAccessor(recipe, GameMap.prototype, 'entityManager', selectionMapManagerGetter)
    checks.push(() => {
      if (npcPickupDescriptor(current, 'entityManager')) throw new Error('Selection map manager getter changed')
    })
    if (field(field(current, 'world'), 'entityManager') !== manager)
      throw new Error('Selection map has a foreign manager')
    for (let at = 0; at < selectionMapLookupMethods.length; at++) {
      const saved = selectionMapLookupMethods[at]!
      if (field(current, saved[0]) !== saved[1]) throw new Error('Selection map has an unknown lookup provider')
    }
    const grid = field(current, 'sectors'),
      cache = field(grid, 'cache')
    if (
      field(grid, 'get') !== selectionGridGet ||
      field(cache, 'get') !== selectionCacheGet ||
      !sameDescriptor(npcPickupDescriptor(selectionLruPrototype, 'get'), selectionLruGet)
    )
      throw new Error('Selection sector cache has an unknown lookup provider')
    checks.push(() => {
      if (!sameDescriptor(npcPickupDescriptor(selectionLruPrototype, 'get'), selectionLruGet))
        throw new Error('Selection sector cache lookup changed')
    })
    const loaded = field(current, 'loadedSectors')
    if (loaded) {
      selectionData(recipe, loaded, checks, seen)
      const sectors = selectionRawMap(recipe, loaded)
      for (let at = 0; at < sectors.length; at++) {
        const sector = sectors[at]![1]
        for (let method = 0; method < selectionSectorLookupMethods.length; method++) {
          const saved = selectionSectorLookupMethods[method]!
          if (field(sector, saved[0]) !== saved[1]) throw new Error('Selection sector has an unknown lookup provider')
        }
      }
    }
  }
  const registry =
    readOwnedRegistryProperty<string, AuthorityEntity>(manager, 'entities') ??
    (field(manager, 'entities') as ReadonlyMap<string, AuthorityEntity>)
  if (!readOwnedRegistryGenerationMetadata(registry)) selectionData(recipe, registry, checks, seen)
  const rows = selectionRawMap(recipe, registry)
  checks.push(() => {
    if (
      (readOwnedRegistryProperty<string, AuthorityEntity>(manager, 'entities') ?? field(manager, 'entities')) !==
      registry
    )
      throw new Error('Selection registry changed')
  })
  for (let index = 0; index < rows.length; index++) {
    const entity = rows[index]![1],
      at = field(entity, 'map')
    let selected = false
    for (let mapIndex = 0; mapIndex < maps.length; mapIndex++)
      if (at === maps[mapIndex]) {
        selected = true
        break
      }
    if (!selected) continue
    field(entity, 'id')
    field(entity, 'sourcePath')
    const base = field(entity, 'base'),
      type = base && field(base, 'type')
    if (base) field(base, 'prototype')
    const item = field(entity, 'item'),
      component =
        type === 'Container'
          ? field(entity, 'container')
          : type === 'Pc' || type === 'Npc'
            ? field(entity, 'critter')
            : null
    if (!item && !component) continue
    const flags = (value: unknown) => {
      if (!value) return
      selectionFlagMethods(recipe, value)
      if (field(value, Symbol.iterator) !== selectionFlagsIterator)
        throw new Error('Selection Flags iterator is an unknown provider')
      selectionStringFlags(recipe, field(value, '_set'), checks, seen)
    }
    if (base) {
      flags(field(base, 'flags'))
      for (const key of ['location', 'offset']) {
        const point = field(base, key)
        if (point) {
          selectionPointShape(recipe, point, checks)
          const x = field(point, 'x'),
            y = field(point, 'y')
          if (key === 'location') selectionTileShape(recipe, at, x, y, type, checks, seen)
        }
      }
    }
    field(entity, 'prototype')
    field(entity, 'ground')
    if (item) {
      for (const key of ['parent', 'invLocation', 'weight', 'magicWeightAdj', 'groundTransferSupported'])
        field(item, key)
      flags(field(item, 'flags'))
    }
    for (const [key, value] of [
      ['gold', 'quantity'],
      ['ammo', 'quantity'],
      ['key', 'keyId'],
    ] as const) {
      const part = field(entity, key)
      if (part) field(part, value)
    }
    if (component) {
      for (const key of ['inventorySource', 'inventoryIndex']) field(component, key)
      const inventory = field(component, 'inventory')
      if (Array.isArray(inventory)) {
        selectionData(recipe, inventory, checks, seen)
        const entries = readAuthorityRawPlanningArray(recipe, inventory)
        for (let at = 0; at < entries.length; at++) {
          const entry = entries[at]
          if (entry && typeof entry === 'object') readAuthorityRawPlanningRecord(recipe, entry)
        }
      }
    }
  }
}
/** The genuine birth callback reaches only this graph's canonical PRO,
 * capability fields and component identities. Admit their actual DATA lookup
 * shape before the first lineage invocation; never substitute its verdict. */
export function selectionGeneratedShape(
  recipe: AuthorityRawPlanningData,
  manager: Manager,
  group: GeneratedOwnerRecord,
  checks: (() => void)[],
  seen: Set<object>,
): void {
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key),
    prototypes = field(manager, 'prototypes')
  if (
    !prototypes ||
    typeof prototypes !== 'object' ||
    npcPickupIsProxy(prototypes) ||
    selectionPrototype(prototypes) !== Map.prototype
  )
    throw new Error('Selection generated canonical prototypes have an unknown provider')
  selectionData(recipe, prototypes, checks, seen)
  const entities: AuthorityEntity[] = [group.owner.entity]
  equipmentApply(equipmentMapEach, group.items, [
    (record: ItemRecord) => {
      entities.push(record.entity)
    },
  ])
  for (let index = 0; index < entities.length; index++) {
    const entity = entities[index]!,
      base = field(entity, 'base'),
      id = field(base, 'prototype')
    if (typeof id !== 'number') throw new Error('Selection generated prototype has an unknown numeric provider')
    const prototype = equipmentApply(equipmentMapGet, prototypes, [String(id)]),
      tokens = field(prototype, 'components')
    selectionData(recipe, tokens, checks, seen)
    selectionData(recipe, field(entity, 'components'), checks, seen)
    const sourceTokens = readAuthorityRawPlanningArray(recipe, tokens),
      actualTokens = readAuthorityRawPlanningArray(recipe, field(entity, 'components'))
    // Initial graph validation already matched the complete raw document keys to
    // the actual Entity token list. Canonical PRO tokens may be only a subset.
    for (const components of [sourceTokens, actualTokens])
      for (let at = 0; at < components.length; at++) {
        const token = components[at],
          name = field(token, 'componentName') || field(token, 'name')
        if (typeof name !== 'string' || name.length === 0)
          throw new Error('Selection generated component name has an unknown provider')
        const key = name[0]!.toLowerCase() + name.slice(1),
          part = field(prototype, key)
        if (part) selectionData(recipe, field(part, '_originalData'), checks, seen)
        field(entity, key)
      }
    for (const [name, keys] of [
      ['critter', ['progressionSupported', 'equipmentSupported', 'combatSupported']],
      ['npc', ['aiProfile', 'conversationSupported', 'conversationId']],
      ['item', ['groundTransferSupported']],
    ] as const) {
      const part = field(entity, name)
      if (part) for (let at = 0; at < keys.length; at++) field(part, keys[at]!)
    }
  }
}
export function selectionWeakObjectEntryCheck(
  table: WeakMap<object, unknown>,
  key: object,
  identities: WeakMap<object, object>,
  expected: object,
  name: string,
): () => void {
  return () => {
    const current = equipmentApply(equipmentWeakGet, table, [key])
    if (
      !current ||
      (typeof current !== 'object' && typeof current !== 'function') ||
      equipmentApply(equipmentWeakGet, identities, [current]) !== expected
    )
      throw new Error('Selection WeakMap entry changed: ' + name)
  }
}
export function selectionWeakPrimitiveEntryCheck(
  table: WeakMap<object, unknown>,
  key: object,
  expected: unknown,
  name: string,
): () => void {
  return () => {
    if (!selectionSame(equipmentApply(equipmentWeakGet, table, [key]), expected))
      throw new Error('Selection WeakMap entry changed: ' + name)
  }
}
/** The actual census/item-view call graph consumes these finite WeakMap
 * keys. Observe native dispatch and exact entry identity before any supplier,
 * then independently close them after suppliers. This is not Source approval. */
export function selectionWeakBindings(
  recipe: AuthorityRawPlanningData,
  owner: InventoryOwnership,
  checks: (() => void)[],
  seen: Set<object>,
): void {
  const field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key),
    tables = new equipmentMap<string, WeakMap<object, unknown>>(),
    identities = new equipmentWeakMap<object, object>()
  const table = (name: string): WeakMap<object, unknown> => {
    const saved = equipmentApply(equipmentMapGet, tables, [name]) as WeakMap<object, unknown> | undefined
    if (saved) return saved
    const actual = field(owner, name)
    if (!actual || typeof actual !== 'object' || npcPickupIsProxy(actual))
      throw new Error('Selection WeakMap storage has an unknown provider: ' + name)
    equipmentApply(selectionWeakHas, actual, [owner])
    if (selectionPrototype(actual) !== WeakMap.prototype || field(actual, 'get') !== equipmentWeakGet)
      throw new Error('Selection WeakMap get has an unknown provider: ' + name)
    const value = actual as WeakMap<object, unknown>
    equipmentApply(equipmentMapSet, tables, [name, value])
    return value
  }
  const entry = (name: string, key: object): unknown => {
    const actual = table(name),
      before = equipmentApply(equipmentWeakGet, actual, [key])
    if (before && (typeof before === 'object' || typeof before === 'function')) {
      let expected = equipmentApply(equipmentWeakGet, identities, [before]) as object | undefined
      if (!expected) {
        expected = {}
        equipmentApply(equipmentWeakSet, identities, [before, expected])
      }
      checks.push(selectionWeakObjectEntryCheck(actual, key, identities, expected, name))
    } else checks.push(selectionWeakPrimitiveEntryCheck(actual, key, before, name))
    return before
  }
  // The first lookup is unconditional for each complete-census ItemRecord.
  const records = field(owner, 'items')
  equipmentApply(equipmentMapEach, records, [
    (record: ItemRecord) => {
      const entity = field(record, 'entity')
      if (!entity || typeof entity !== 'object' || npcPickupIsProxy(entity))
        throw new Error('Selection item record has an unknown entity')
      const identification = entry('identificationProfiles', entity)
      if (identification) {
        selectionData(recipe, identification, checks, seen)
        const identity = entry('identificationIdentities', entity)
        if (identity) {
          for (const key of ['id', 'sourcePath', 'base', 'item', 'prototype']) field(identity, key)
          entry('identificationFlagObjects', entity)
        }
      }
      const grid = entry('originalItemGridProfiles', entity)
      if (grid) {
        for (const key of ['location', 'id', 'sourcePath', 'base', 'item', 'prototype']) field(grid, key)
      }
      // nativeRecord short-circuits before this get for ordinary/Gold records.
      if (field(record, 'nativeItem') === true && field(record, 'type') !== 'Gold') entry('nativeItemRecords', entity)
    },
  ])
  const quarantine = readAuthorityRawPlanningArray(recipe, field(owner, 'quarantinedItems'))
  for (let index = 0; index < quarantine.length; index++) {
    const profile = quarantine[index]
    if (!profile || typeof profile !== 'object' || npcPickupIsProxy(profile))
      throw new Error('Selection quarantine profile has an unknown key')
    entry('quarantineCensusReviews', profile)
  }
  // candidates.get is already dispatch-checked and its exact draft entry plus
  // candidate contents are closed by captureOriginalNpcEquipmentSelection.
  // Native item/owner/generated universe tables belong to restore APIs and are
  // not read by this invocation, so they deliberately receive no new checks.
}
export interface InventoryOriginalNpcEquipmentExpected {
  readonly root: AuthorityOriginalNpcScriptMovementRoot
  readonly actor: AuthorityEntity
  readonly metadata: OriginalNpcEquipmentContent
}
/** Validation only: actual Source owner/token still authenticate the exact saved image. */
export interface InventoryOriginalNpcEquipmentRestoreContext {
  readonly owner: AuthorityOriginalNpcEquipment
  readonly token: AuthorityOriginalNpcEquipmentOwnershipRestore
}
export interface SourceEquipmentBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcEquipment>
  readonly expected: InventoryOriginalNpcEquipmentExpected
  readonly record: ItemRecord
  readonly source: OriginalNpcEquipmentItem
}
export let sourceEquipmentEnrollment:
    | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
    | undefined,
  sourceEquipmentRestore:
    | typeof import('../AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentOwnershipRestore
    | undefined,
  sourceEquipmentRestoreTransaction:
    | typeof import('../AuthorityOriginalNpcEquipment').assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction
    | undefined
// This producer depends on Reference/Resource owners that capture Ownership
// methods during module initialization. Resolve its private-brand reader only
// when an actual generated group is inspected, after those modules are ready.
export let sourceEquipmentGeneratedInput:
  | typeof import('../AuthorityNpcBirths').isAuthorityNpcBirthsEquipmentInputCurrent
  | undefined
export function equipmentGeneratedInputCurrent(
  input: unknown,
  owner: InventoryOwnership,
  published = false,
): input is GeneratedOwnershipGroup {
  const read = (sourceEquipmentGeneratedInput ??= (
    require('../AuthorityNpcBirths') as typeof import('../AuthorityNpcBirths')
  ).isAuthorityNpcBirthsEquipmentInputCurrent)
  return read(input, owner, published)
}
export function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected) {
  const read = (sourceEquipmentEnrollment ??= (
    require('../AuthorityOriginalNpcEquipment') as typeof import('../AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
export interface SourceNativeDensity {
  readonly candidate: OwnershipCandidate
  readonly owner: AuthorityEntity
  readonly rows: readonly Readonly<{ record: ItemRecord; binding: SourceEquipmentBinding; location: number }>[]
}
export interface NativeEquipmentProjection {
  readonly holder: AuthorityEntity
  readonly location: number
}
export interface NativeEquipmentRemoval {
  readonly transactions: AuthorityItemTransactions
  readonly draft: ScriptTransactionDraft
  readonly item: ItemEntity
  readonly holder: AuthorityEntity
  readonly location: number
  readonly leases: readonly EntityAllocationLease[]
  readonly source?: SourceEquipmentBinding
}
export const equipmentLocation = (value: unknown): value is number =>
  integer(value) && ((value >= 0 && value < 120) || (value >= 1000 && value <= 1008))
export const wornLocation = (value: number): boolean => value >= 1000 && value <= 1008
export function componentOf(entity: AuthorityEntity): InventoryComponent | null | undefined {
  if (entity.container === undefined && entity.critter === undefined) return null
  const type = entity.base?.type
  if (type === 'Container') return entity.container
  return type === 'Pc' || type === 'Npc' ? entity.critter : null
}
export const entitiesOf = authorityEntities
export const copyEntries = (entries: InventoryEntry[]) => entries.map(entry => ({ id: entry.id, slot: entry.slot }))
export const hasKeyRing = (items: InventoryItem[]) => items.some(item => item.type === 'KeyRing' || item.type === 'Keyring')
export const validKeyId = (value: unknown): value is number => integer(value) && value > 0 && value <= 2147483647
export const effectiveInventory = (entity: AuthorityEntity) =>
  !entity.base.flags.has('Destroyed') &&
  (entity.item?.groundTransferSupported === true && entity.base.type === 'Generic' && typeof entity.ground === 'boolean'
    ? !entity.ground
    : entity.base.flags.has('Inventory'))
export const groundVisualIdentity = (entity: AuthorityEntity) => {
  const visual = entity.visual?.getCurrent()
  return (
    visual &&
    Object.fromEntries(
      (['type', 'category', 'subcat', 'number', 'display', 'stage', 'frame'] as const).map(key => [key, visual[key]]),
    )
  )
}
export const fixedItemIdentity = (
  entity: ItemEntity,
  original?: { invLocation: number; baseFlags: readonly string[] },
  mutableGold = false,
  itemFlags: readonly string[] = [...entity.item.flags],
  inventoryLocation = entity.item.invLocation,
  mutableAmmo = false,
) =>
  JSON.stringify({
    type: entity.base.type,
    prototypeId: entity.base.prototype,
    invLocation: original ? original.invLocation : inventoryLocation,
    flags: itemFlags,
    baseFlags: original ? original.baseFlags : [...entity.base.flags],
    groundTransferSupported: entity.item.groundTransferSupported,
    ...(entity.item.groundTransferSupported === true ? { groundVisual: groundVisualIdentity(entity) } : {}),
    ...(entity.base.type === 'Key' ? { keyId: entity.key?.keyId } : {}),
    quantity:
      entity.base.type === 'Gold'
        ? mutableGold
          ? undefined
          : entity.gold?.quantity
        : entity.base.type === 'Ammo'
          ? mutableAmmo
            ? undefined
            : entity.ammo?.quantity
          : undefined,
  })
export const weightIdentity = (entity: ItemEntity) =>
  JSON.stringify({ weight: entity.item.weight, magicWeightAdj: entity.item.magicWeightAdj })
/** Source-facing fields only: exclude component backreferences and transient
 * renderer state, while reading inherited converted fields through proxies. */
export function retainedSourceValue(value: unknown, shape: unknown): unknown {
  if (value && typeof value === 'object' && typeof Reflect.get(value, 'toPlainObject') === 'function')
    return Reflect.apply(Reflect.get(value, 'toPlainObject'), value, [])
  if (Array.isArray(shape))
    return Array.isArray(value) ? value.map((row, index) => retainedSourceValue(row, shape[index])) : value
  if (shape && typeof shape === 'object')
    return value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(shape)
            .filter(([key]) => key !== 'entity' && !key.startsWith('_'))
            .map(([key, child]) => [key, retainedSourceValue(Reflect.get(value, key), child)]),
        )
      : value
  return value
}

// arcanum-ce item.c sub_463340 (0x463340): zero never matches, and one on
// either side is a master key/lock. This slice uses positive signed int IDs.
export const keyMatchesLock = (keyId: unknown, lockId: unknown) =>
  validKeyId(keyId) && validKeyId(lockId) && (keyId === 1 || lockId === 1 || keyId === lockId)

export interface OwnershipValidationCensus {
  readonly bySource: ReadonlyMap<string, AuthorityEntity>
  readonly components: ReadonlyMap<AuthorityEntity, InventoryComponent>
  /** One claimant, or null when more than one owner claims the ID. */
  readonly claims: ReadonlyMap<unknown, AuthorityEntity | null>
  readonly parents: ReadonlyMap<unknown, readonly AuthorityEntity[]>
  assertCurrent(): void
}

declare const nativePublicationCensusBrand: unique symbol
export interface NativePublicationCensus {
  readonly [nativePublicationCensusBrand]: true
}
export interface NativePublicationReview {
  readonly map: AuthorityMap
  readonly quarantine: readonly ReviewedUnlistedInventoryItem[]
  readonly layouts: OriginalInventoryLayoutReview
  census?: OwnershipValidationCensus
  checking: boolean
}

export interface AmmoGeneratedConstruction {
  readonly owner: AuthorityEntity
  readonly ownerRaw: RawEntityDocument
  readonly ownerMap: AuthorityMap
  readonly children: readonly Readonly<{
    entity: ItemEntity
    sourceId: string
    sourceSlot: number
    slot: number
    constructionRaw: RawEntityDocument
    constructionMap: AuthorityMap
  }>[]
}
export let ammoGeneratedConstruction:
  | ((input: GeneratedOwnershipGroup, ownership: InventoryOwnership) => AmmoGeneratedConstruction | null)
  | undefined
export function readAmmoGeneratedConstruction(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
): AmmoGeneratedConstruction | null {
  const read = (ammoGeneratedConstruction ??= (
    require('../AuthorityNpcBirths') as {
      readAuthorityNpcGeneratedConstruction: (
        input: GeneratedOwnershipGroup,
        ownership: InventoryOwnership,
      ) => AmmoGeneratedConstruction | null
    }
  ).readAuthorityNpcGeneratedConstruction)
  return equipmentApply(read, undefined, [input, ownership]) as AmmoGeneratedConstruction | null
}
export let ammoGeneratedPlacement:
  | ((
      input: GeneratedOwnershipGroup,
      ownership: InventoryOwnership,
      generated: object,
      sectors: AuthoritySectorPlacement,
      entity: ItemEntity,
    ) => boolean)
  | undefined
export function readAmmoGeneratedPlacement(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
  generated: object,
  sectors: AuthoritySectorPlacement,
  entity: ItemEntity,
): boolean {
  const read = (ammoGeneratedPlacement ??= (
    require('../AuthorityNpcBirths') as {
      readAuthorityNpcGeneratedAmmoPlacement: NonNullable<typeof ammoGeneratedPlacement>
    }
  ).readAuthorityNpcGeneratedAmmoPlacement)
  return equipmentApply(read, undefined, [input, ownership, generated, sectors, entity]) === true
}
export interface AmmoPhysicalMethods {
  identity(owner: AuthorityAmmo, ownership: InventoryOwnership): void
  physical(owner: AuthorityAmmo, ownership: InventoryOwnership, entity: ItemEntity): OriginalAmmoPhysicalConstruction
  projection(
    owner: AuthorityAmmo,
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ quantity: number; type: number }> | null
  actor(owner: AuthorityAmmo, entity: AuthorityEntity): readonly unknown[] | null
  assertWeight(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeightContext['view'],
    universe: GoldOwnershipUniverse,
  ): void
  weightOwnership(
    owner: AuthorityAmmo,
    view: AuthorityAmmoRestoreWeightContext['view'],
    universe: GoldOwnershipUniverse,
  ): OwnershipTerrainFlags
}
export let ammoPhysicalMethods: AmmoPhysicalMethods | undefined
export function actualAmmoPhysicalMethods(): AmmoPhysicalMethods {
  if (!ammoPhysicalMethods) {
    const module = require('../AuthorityAmmo') as {
      readAuthorityAmmoOwnerIdentity: AmmoPhysicalMethods['identity']
      readAuthorityAmmoPhysicalEnrollment: AmmoPhysicalMethods['physical']
      readAuthorityAmmoItemProjection: AmmoPhysicalMethods['projection']
      readAuthorityAmmoActorProjection: AmmoPhysicalMethods['actor']
      assertAuthorityAmmoRestoreWeight: AmmoPhysicalMethods['assertWeight']
      readAuthorityAmmoRestoreWeightOwnership: AmmoPhysicalMethods['weightOwnership']
    }
    ammoPhysicalMethods = Object.freeze({
      identity: module.readAuthorityAmmoOwnerIdentity,
      physical: module.readAuthorityAmmoPhysicalEnrollment,
      projection: module.readAuthorityAmmoItemProjection,
      actor: module.readAuthorityAmmoActorProjection,
      assertWeight: module.assertAuthorityAmmoRestoreWeight,
      weightOwnership: module.readAuthorityAmmoRestoreWeightOwnership,
    })
  }
  return ammoPhysicalMethods
}
export const ownershipCensusDefineProperty = Object.defineProperty

export interface OwnershipCensusInventoryRow {
  readonly row: InventoryEntry | undefined
  readonly id: unknown
  readonly slot: unknown
  readonly keys: readonly PropertyKey[]
  readonly idDescriptor: PropertyDescriptor | undefined
  readonly slotDescriptor: PropertyDescriptor | undefined
}
/** Invocation-local intake only; never exposed to Source callbacks or retained. */
export type OwnershipCensusWitness =
  | {
      readonly entity: AuthorityEntity
      readonly rich: false
      readonly id: unknown
      readonly sourcePath: unknown
      readonly map: unknown
      readonly base: unknown
      readonly type: unknown
      readonly prototype: unknown
      readonly item: unknown
      readonly current: unknown
    }
  | {
      readonly entity: AuthorityEntity
      readonly rich: true
      readonly component: InventoryComponent | null | undefined
      readonly inventory: InventoryEntry[] | undefined
      readonly id: unknown
      readonly sourcePath: unknown
      readonly map: unknown
      readonly base: unknown
      readonly type: unknown
      readonly prototype: unknown
      readonly baseFlags: unknown
      readonly baseFlagsValues: readonly unknown[] | null
      readonly location: unknown
      readonly locationX: unknown
      readonly locationY: unknown
      readonly offset: unknown
      readonly offsetX: unknown
      readonly offsetY: unknown
      readonly entityProto: unknown
      readonly item: unknown
      readonly itemParent: unknown
      readonly itemInvLocation: unknown
      readonly itemFlags: unknown
      readonly itemFlagsValues: readonly unknown[] | null
      readonly itemWeight: unknown
      readonly itemMagicWeightAdj: unknown
      readonly itemGroundTransferSupported: unknown
      readonly ground: unknown
      readonly gold: unknown
      readonly goldQuantity: unknown
      readonly ammo: unknown
      readonly ammoQuantity: unknown
      readonly key: unknown
      readonly keyId: unknown
      readonly current: unknown
      readonly hasOwnInventory: unknown
      readonly inventorySource: unknown
      readonly inventoryIndex: unknown
      readonly entries: unknown
      readonly invDescriptor: PropertyDescriptor | undefined
      readonly idxDescriptor: PropertyDescriptor | undefined
      readonly srcDescriptor: PropertyDescriptor | undefined
      readonly rows: readonly OwnershipCensusInventoryRow[] | null
    }
export function ownershipCensusChanged(): never {
  throw new Error('Ownership validation inputs changed')
}
export function captureFlagIterable(flags: unknown): readonly unknown[] | null {
  if (!flags) return null
  return [...(flags as Iterable<unknown>)]
}
export function sameFlagIterable(flags: unknown, expected: readonly unknown[] | null): boolean {
  if (!flags) return expected === null
  if (expected === null) return false
  let index = 0
  for (const value of flags as Iterable<unknown>) {
    if (index >= expected.length || !Object.is(value, expected[index])) return false
    index++
  }
  return index === expected.length
}
export function reviewOwnershipCensusWitness(witness: OwnershipCensusWitness): void {
  const { entity } = witness,
    changed: () => never = ownershipCensusChanged
  if (!witness.rich) {
    const base = entity.base,
      item = entity.item,
      current = componentOf(entity)
    if (
      !Object.is(entity.id, witness.id) ||
      !Object.is(entity.sourcePath, witness.sourcePath) ||
      !Object.is(entity.map, witness.map) ||
      !Object.is(base, witness.base) ||
      !Object.is(base?.type, witness.type) ||
      !Object.is(base?.prototype, witness.prototype) ||
      !Object.is(item, witness.item) ||
      !Object.is(current, witness.current)
    )
      changed()
    return
  }
  const base = entity.base,
    item = entity.item,
    current = componentOf(entity),
    entries = current?.inventory
  const baseFlags = base?.flags,
    itemFlags = item?.flags
  if (
    !Object.is(entity.id, witness.id) ||
    !Object.is(entity.sourcePath, witness.sourcePath) ||
    !Object.is(entity.map, witness.map) ||
    !Object.is(base, witness.base) ||
    !Object.is(base?.type, witness.type) ||
    !Object.is(base?.prototype, witness.prototype) ||
    !Object.is(baseFlags, witness.baseFlags) ||
    !sameFlagIterable(baseFlags, witness.baseFlagsValues) ||
    !Object.is(base?.location, witness.location) ||
    !Object.is(base?.location?.x, witness.locationX) ||
    !Object.is(base?.location?.y, witness.locationY) ||
    !Object.is(base?.offset, witness.offset) ||
    !Object.is(base?.offset?.x, witness.offsetX) ||
    !Object.is(base?.offset?.y, witness.offsetY) ||
    !Object.is(Reflect.get(entity, 'prototype'), witness.entityProto) ||
    !Object.is(item, witness.item) ||
    !Object.is(item?.parent, witness.itemParent) ||
    !Object.is(item?.invLocation, witness.itemInvLocation) ||
    !Object.is(itemFlags, witness.itemFlags) ||
    !sameFlagIterable(itemFlags, witness.itemFlagsValues) ||
    !Object.is(item?.weight, witness.itemWeight) ||
    !Object.is(item?.magicWeightAdj, witness.itemMagicWeightAdj) ||
    !Object.is(item?.groundTransferSupported, witness.itemGroundTransferSupported) ||
    !Object.is(entity.ground, witness.ground) ||
    !Object.is(entity.gold, witness.gold) ||
    !Object.is(entity.gold?.quantity, witness.goldQuantity) ||
    !Object.is(entity.ammo, witness.ammo) ||
    !Object.is(entity.ammo?.quantity, witness.ammoQuantity) ||
    !Object.is(entity.key, witness.key) ||
    !Object.is(entity.key?.keyId, witness.keyId) ||
    !Object.is(current, witness.current) ||
    !Object.is(current && Object.hasOwn(current, 'inventory'), witness.hasOwnInventory) ||
    !Object.is(current?.inventorySource, witness.inventorySource) ||
    !Object.is(current?.inventoryIndex, witness.inventoryIndex) ||
    !Object.is(entries, witness.entries)
  )
    changed()
  const { component, inventory, rows } = witness
  if (
    component &&
    (!sameDescriptor(Object.getOwnPropertyDescriptor(component, 'inventory'), witness.invDescriptor) ||
      !sameDescriptor(Object.getOwnPropertyDescriptor(component, 'inventoryIndex'), witness.idxDescriptor) ||
      !sameDescriptor(Object.getOwnPropertyDescriptor(component, 'inventorySource'), witness.srcDescriptor))
  )
    changed()
  if (rows) {
    if (!Array.isArray(inventory) || inventory.length !== rows.length) changed()
    for (let index = 0; index < rows.length; index++) {
      const saved = rows[index]!,
        row = inventory[index],
        keys = row && typeof row === 'object' ? Reflect.ownKeys(row) : []
      if (row !== saved.row || row?.id !== saved.id || row?.slot !== saved.slot || keys.length !== saved.keys.length)
        changed()
      for (let at = 0; at < keys.length; at++) if (keys[at] !== saved.keys[at]) changed()
      if (
        row &&
        typeof row === 'object' &&
        (!sameDescriptor(Object.getOwnPropertyDescriptor(row, 'id'), saved.idDescriptor) ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(row, 'slot'), saved.slotDescriptor))
      )
        changed()
    }
    if (inventory.length !== rows.length) changed()
  }
}

/** One synchronous bulk validation owns this index. It is never retained or
 * passed to source callbacks. Recheck the intake after those callbacks so an
 * earlier reciprocal check cannot bless their later mutations. */
export function ownershipValidationCensus(map: AuthorityMap, reviewedUnlisted: boolean): OwnershipValidationCensus {
  const captureSpan = authorityProfile.begin('ownership', 'Capture ownership census')
  try {
    const manager = map.entityManager,
      registry = manager.entities,
      ownedRegistry = readOwnedRegistryProperty<string, AuthorityEntity>(manager, 'entities'),
      registryRows = ownedRegistry === registry ? null : [...registry],
      maps = authorityMaps(map),
      entities = entitiesOf(map),
      bySource = new Map<string, AuthorityEntity>(),
      components = new Map<AuthorityEntity, InventoryComponent>(),
      claims = new Map<unknown, AuthorityEntity | null>(),
      parents = new Map<unknown, AuthorityEntity[]>(),
      reviews = Object.setPrototypeOf(
        new Array<OwnershipCensusWitness>(entities.length),
        null,
      ) as OwnershipCensusWitness[]
    const changed = ownershipCensusChanged
    for (let entityIndex = 0; entityIndex < entities.length; entityIndex++) {
      const entity = entities[entityIndex]!
      const component = componentOf(entity),
        inventory = component?.inventory,
        inventoryLength = Array.isArray(inventory) ? inventory.length : null
      if (
        inventoryLength !== null &&
        (!Number.isSafeInteger(inventoryLength) || inventoryLength < 0 || inventoryLength > MAX_ITEMS)
      )
        throw new Error('Ownership inventory exceeds the bounded item limit')
      // The old quarantine scan invokes inventory?.some on every raw owner.
      // Non-array non-null values are not valid negative claim evidence.
      if (reviewedUnlisted && inventory != null && !Array.isArray(inventory))
        throw new Error('Ownership raw inventory is malformed')
      if (component) components.set(entity, component)
      if (entity.sourcePath) {
        if (bySource.has(entity.sourcePath)) throw new Error('Ownership source identities are inconsistent')
        bySource.set(entity.sourcePath, entity)
      }
      // All raw owners and all Item parents are negative witnesses, including
      // entities outside the admitted movable item/owner profiles.
      if (Array.isArray(inventory))
        for (let index = 0; index < inventoryLength!; index++) {
          const id = inventory[index]?.id,
            claimant = claims.get(id)
          if (claimant === undefined) claims.set(id, entity)
          else if (claimant !== entity && claimant !== null) claims.set(id, null)
        }
      if (Array.isArray(inventory) && inventory.length !== inventoryLength) changed()
      if (entity.item) {
        const parent = entity.item.parent,
          siblings = parents.get(parent)
        if (siblings) siblings.push(entity)
        else parents.set(parent, [entity])
      }
      const rich = !!entity.item || !!component
      if (!rich) {
        const base = entity.base,
          item = entity.item
        reviews[entityIndex] = {
          entity,
          rich: false,
          id: entity.id,
          sourcePath: entity.sourcePath,
          map: entity.map,
          base,
          type: base?.type,
          prototype: base?.prototype,
          item,
          current: component,
        }
      } else {
        const base = entity.base,
          item = entity.item,
          current = component,
          entries = current?.inventory
        const baseFlags = base?.flags,
          itemFlags = item?.flags
        const invDescriptor = component ? Object.getOwnPropertyDescriptor(component, 'inventory') : undefined
        const idxDescriptor = component ? Object.getOwnPropertyDescriptor(component, 'inventoryIndex') : undefined
        const srcDescriptor = component ? Object.getOwnPropertyDescriptor(component, 'inventorySource') : undefined
        if (Array.isArray(inventory) && inventory.length !== inventoryLength) changed()
        let rows: OwnershipCensusInventoryRow[] | null = null
        if (Array.isArray(inventory)) {
          rows = new Array<OwnershipCensusInventoryRow>(inventoryLength!)
          for (let index = 0; index < inventoryLength!; index++) {
            const row = inventory[index]
            rows[index] = {
              row,
              id: row?.id,
              slot: row?.slot,
              keys: row && typeof row === 'object' ? Reflect.ownKeys(row) : [],
              idDescriptor: row && typeof row === 'object' ? Object.getOwnPropertyDescriptor(row, 'id') : undefined,
              slotDescriptor: row && typeof row === 'object' ? Object.getOwnPropertyDescriptor(row, 'slot') : undefined,
            }
          }
        }
        if (Array.isArray(inventory) && inventory.length !== inventoryLength) changed()
        reviews[entityIndex] = {
          entity,
          rich: true,
          component,
          inventory,
          id: entity.id,
          sourcePath: entity.sourcePath,
          map: entity.map,
          base,
          type: base?.type,
          prototype: base?.prototype,
          baseFlags,
          baseFlagsValues: captureFlagIterable(baseFlags),
          location: base?.location,
          locationX: base?.location?.x,
          locationY: base?.location?.y,
          offset: base?.offset,
          offsetX: base?.offset?.x,
          offsetY: base?.offset?.y,
          entityProto: Reflect.get(entity, 'prototype'),
          item,
          itemParent: item?.parent,
          itemInvLocation: item?.invLocation,
          itemFlags,
          itemFlagsValues: captureFlagIterable(itemFlags),
          itemWeight: item?.weight,
          itemMagicWeightAdj: item?.magicWeightAdj,
          itemGroundTransferSupported: item?.groundTransferSupported,
          ground: entity.ground,
          gold: entity.gold,
          goldQuantity: entity.gold?.quantity,
          ammo: entity.ammo,
          ammoQuantity: entity.ammo?.quantity,
          key: entity.key,
          keyId: entity.key?.keyId,
          current,
          hasOwnInventory: current && Object.hasOwn(current, 'inventory'),
          inventorySource: current?.inventorySource,
          inventoryIndex: current?.inventoryIndex,
          entries,
          invDescriptor,
          idxDescriptor,
          srcDescriptor,
          rows,
        }
      }
    }
    return {
      bySource,
      components,
      claims,
      parents,
      assertCurrent() {
        const reviewSpan = authorityProfile.begin('ownership', 'Recheck ownership census')
        try {
          const currentMaps = authorityMaps(map)
          if (registryRows) {
            const currentRows = [...registry],
              currentEntities = entitiesOf(map)
            if (
              map.entityManager !== manager ||
              manager.entities !== registry ||
              currentMaps.length !== maps.length ||
              currentMaps.some((value, index) => value !== maps[index]) ||
              currentRows.length !== registryRows.length ||
              currentRows.some(
                ([id, entity], index) => id !== registryRows[index]![0] || entity !== registryRows[index]![1],
              ) ||
              currentEntities.length !== entities.length ||
              currentEntities.some((entity, index) => entity !== entities[index])
            )
              changed()
          } else {
            // The private generation proves ordered registry membership. Entity map
            // links are still live, including rows that were outside the census.
            if (
              map.entityManager !== manager ||
              readOwnedRegistryProperty(manager, 'entities') !== ownedRegistry ||
              currentMaps.length !== maps.length ||
              currentMaps.some((value, index) => value !== maps[index])
            )
              changed()
            const worldMaps = new Set(currentMaps)
            let index = 0
            registryMapForEach(registry, entity => {
              if (worldMaps.has(entity.map) && entity !== entities[index++]) changed()
            })
            if (
              index !== entities.length ||
              map.entityManager !== manager ||
              readOwnedRegistryProperty(manager, 'entities') !== ownedRegistry
            )
              changed()
          }
          for (let index = 0; index < reviews.length; index++) reviewOwnershipCensusWitness(reviews[index]!)
        } finally {
          authorityProfile.end(reviewSpan)
        }
      },
    }
  } finally {
    authorityProfile.end(captureSpan)
  }
}

/** Boolean counterpart used only by the private bulk pass. Private wire rows
 * and their sorted signature are unnecessary here; standalone reads below
 * still perform their own fresh intake and produce those receipts. */
export function validateCensusOwnership(
  owner: AuthorityEntity,
  inventorySource: number,
  census: OwnershipValidationCensus,
  unlisted: ReadonlySet<AuthorityEntity>,
): boolean {
  const component = census.components.get(owner),
    inventory = component?.inventory
  if (
    !owner.sourcePath ||
    !component ||
    !Object.hasOwn(component, 'inventory') ||
    !Array.isArray(inventory) ||
    inventory.length > MAX_ITEMS ||
    component.inventorySource !== inventorySource ||
    !Number.isSafeInteger(component.inventoryIndex) ||
    component.inventoryIndex !== inventory.length ||
    census.bySource.get(owner.sourcePath) !== owner
  )
    return false
  const ids = new Set<string>(),
    slots = new Set<number>()
  for (const entry of inventory) {
    if (
      !exactKeys(entry, ['id', 'slot']) ||
      typeof entry.id !== 'string' ||
      !entry.id ||
      !integer(entry.slot) ||
      entry.slot < 0 ||
      ids.has(entry.id) ||
      slots.has(entry.slot)
    )
      return false
    const entity = census.bySource.get(entry.id)
    if (
      !entity?.item ||
      !ITEM_TYPES.has(entity.base?.type) ||
      !effectiveInventory(entity) ||
      entity.base.flags.hasAny(['Off', 'Destroyed']) ||
      !Object.hasOwn(entity.item, 'parent') ||
      entity.item.parent !== owner.sourcePath ||
      !Number.isSafeInteger(entity.base.prototype) ||
      entity.base.prototype < 1
    )
      return false
    const quantity =
      entity.base.type === 'Gold'
        ? entity.gold?.quantity
        : entity.base.type === 'Ammo'
          ? entity.ammo?.quantity
          : undefined
    if (
      (entity.base.type === 'Gold' || entity.base.type === 'Ammo') &&
      (!integer(quantity) || quantity < (entity.base.type === 'Ammo' ? 0 : 1) || quantity > 0x7fffffff)
    )
      return false
    const claimant = census.claims.get(entry.id)
    if (claimant !== undefined && claimant !== owner) return false
    ids.add(entry.id)
    slots.add(entry.slot)
  }
  return !census.parents
    .get(owner.sourcePath)
    ?.some(entity => (!entity.sourcePath || !ids.has(entity.sourcePath)) && !unlisted.has(entity))
}

export interface CarryingRoster {
  readonly entities: readonly AuthorityEntity[]
  readonly bySource: ReadonlyMap<string, AuthorityEntity>
  readonly mutablePaths: readonly { entity: AuthorityEntity; sourcePath: string }[]
}
export interface CarryingMembership {
  registry?: ReadonlyMap<string, AuthorityEntity>
  members?: readonly AuthorityEntity[]
  selected?: AuthorityEntity[]
}
export interface CarryingRosterSlot extends CarryingMembership {
  current?: CarryingRoster
}

/** Within a sealed registry generation, reuse the ordered member array.
 * Read every live map link before consulting Source paths or owner claims. */
export function readCarryingRoster(map: AuthorityMap, slot: CarryingMembership) {
  const maps = new Set(authorityMaps(map)),
    registry = map.entityManager.entities
  if (!readOwnedRegistryGenerationMetadata(registry)) {
    slot.registry = undefined
    slot.members = undefined
    slot.selected = undefined
    return { sealed: false, entities: [...registry.values()].filter(entity => maps.has(entity.map)) }
  }
  if (slot.registry !== registry) {
    const members: AuthorityEntity[] = []
    registryMapForEach(registry, entity => {
      npcPickupDefine(members, members.length, {
        __proto__: null,
        value: entity,
        writable: true,
        enumerable: true,
        configurable: true,
      } as PropertyDescriptor)
    })
    slot.members = members
    slot.registry = registry
  }
  const members = slot.members!,
    previous = slot.selected
  let rows: AuthorityEntity[] | undefined = previous ? undefined : []
  let index = 0
  for (let at = 0; at < members.length; at++) {
    const entity = members[at]!
    if (!maps.has(entity.map)) continue
    if (!rows && previous![index] !== entity) rows = previous!.slice(0, index)
    if (rows) rows.push(entity)
    index++
  }
  const entities = rows ?? (previous!.length === index ? previous! : previous!.slice(0, index))
  slot.selected = entities
  return { sealed: true, entities }
}

export function sourceIndex(
  entities: readonly AuthorityEntity[],
  slot?: CarryingRosterSlot,
): ReadonlyMap<string, AuthorityEntity> | null {
  const previous = slot?.current
  if (
    previous?.entities === entities &&
    previous.mutablePaths.every(({ entity, sourcePath }) => {
      const field = npcPickupDescriptor(entity, 'sourcePath')
      return field && npcPickupHasOwn(field, 'value') && field.value === sourcePath
    })
  ) {
    authorityProfile.counter('ownership', 'Reused carrying roster and index', previous.bySource.size, 'count')
    return previous.bySource
  }
  if (slot) slot.current = undefined
  const bySource = new Map<string, AuthorityEntity>()
  const mutablePaths: { entity: AuthorityEntity; sourcePath: string }[] = []
  let retain = slot !== undefined
  for (const entity of entities) {
    if (retain) {
      const field = npcPickupIsProxy(entity) ? undefined : npcPickupDescriptor(entity, 'sourcePath')
      if (field && npcPickupHasOwn(field, 'value')) {
        const path = field.value as AuthorityEntity['sourcePath']
        if (path) {
          if (bySource.has(path)) return null
          bySource.set(path, entity)
        }
        if (field.configurable || field.writable) mutablePaths.push({ entity, sourcePath: path })
        continue
      }
      // An accessor or inherited path still participates through the ordinary
      // read and prevents retaining an index across carrying reads.
      retain = false
    }
    if (!entity.sourcePath) continue
    if (bySource.has(entity.sourcePath)) return null
    bySource.set(entity.sourcePath, entity)
  }
  if (slot && retain) slot.current = { entities, bySource, mutablePaths }
  return bySource
}

/** Shared reciprocal validation for container inspection and owned inventories. */
export function validateOwnership(
  map: AuthorityMap,
  owner: AuthorityEntity,
  code = 'UNSUPPORTED_CONTAINER',
  inventorySource = 0,
  reviewedUnlistedItems: readonly ReviewedUnlistedInventoryItem[] = [],
): Outcome<{ items: InventoryItem[]; signature: string }> {
  const validated = validateInventoryOwnership(map, owner, code, inventorySource, reviewedUnlistedItems)
  return validated.code === undefined
    ? { items: validated.items, signature: JSON.stringify(validated.items) }
    : validated
}

export function validateInventoryOwnership(
  map: AuthorityMap,
  owner: AuthorityEntity,
  code: string,
  inventorySource: number,
  reviewedUnlistedItems: readonly ReviewedUnlistedInventoryItem[],
  rosterSlot?: CarryingRosterSlot,
): Outcome<{ items: InventoryItem[] }> {
  const invalid = () => error(code, 'Recovered inventory ownership is missing or inconsistent')
  const component = componentOf(owner)
  const inventory = component?.inventory
  if (
    !owner.sourcePath ||
    !component ||
    !Object.hasOwn(component, 'inventory') ||
    !Array.isArray(inventory) ||
    inventory.length > MAX_ITEMS ||
    component.inventorySource !== inventorySource ||
    !Number.isSafeInteger(component.inventoryIndex) ||
    component.inventoryIndex !== inventory.length
  )
    return invalid()
  const roster = rosterSlot ? readCarryingRoster(map, rosterSlot) : undefined
  if (roster && !roster.sealed) rosterSlot!.current = undefined
  const entities = roster?.entities ?? entitiesOf(map),
    bySource = sourceIndex(entities, roster?.sealed ? rosterSlot : undefined)
  if (!bySource) return invalid()
  const unlisted = new Set<AuthorityEntity>()
  if (!Array.isArray(reviewedUnlistedItems)) return invalid()
  for (const profile of reviewedUnlistedItems) {
    const item = profile?.entity,
      holder = profile?.owner
    if (
      !item?.item ||
      !holder ||
      unlisted.has(item) ||
      !ITEM_TYPES.has(item.base.type) ||
      bySource.get(item.sourcePath) !== item ||
      bySource.get(holder.sourcePath) !== holder ||
      !componentOf(holder) ||
      !item.base.flags.has('Inventory') ||
      item.base.flags.hasAny(['Off', 'Destroyed']) ||
      !Object.hasOwn(item.item, 'parent') ||
      item.item.parent !== holder.sourcePath ||
      typeof profile.review !== 'function' ||
      entities.some(entity => componentOf(entity)?.inventory?.some(row => row.id === item.sourcePath))
    )
      return invalid()
    try {
      if (profile.review() !== true) return invalid()
    } catch {
      return invalid()
    }
    unlisted.add(item)
  }
  if (bySource.get(owner.sourcePath) !== owner) return invalid()
  const ids = new Set<string>(),
    slots = new Set<number>(),
    items: InventoryItem[] = []
  for (const entry of inventory) {
    if (
      !exactKeys(entry, ['id', 'slot']) ||
      typeof entry.id !== 'string' ||
      !entry.id ||
      !integer(entry.slot) ||
      entry.slot < 0 ||
      ids.has(entry.id) ||
      slots.has(entry.slot)
    )
      return invalid()
    const entity = bySource.get(entry.id)
    if (
      !entity?.item ||
      !ITEM_TYPES.has(entity.base?.type) ||
      !effectiveInventory(entity) ||
      entity.base.flags.hasAny(['Off', 'Destroyed']) ||
      !Object.hasOwn(entity.item, 'parent') ||
      entity.item.parent !== owner.sourcePath ||
      !Number.isSafeInteger(entity.base.prototype) ||
      entity.base.prototype < 1
    )
      return invalid()
    const item: InventoryItem = {
      id: entry.id,
      slot: entry.slot,
      label: ITEM_LABELS[entity.base.type] || entity.base.type,
      type: entity.base.type,
      prototypeId: entity.base.prototype,
    }
    const quantity =
      entity.base.type === 'Gold'
        ? entity.gold?.quantity
        : entity.base.type === 'Ammo'
          ? entity.ammo?.quantity
          : undefined
    if (entity.base.type === 'Gold' || entity.base.type === 'Ammo') {
      if (!integer(quantity) || quantity < (entity.base.type === 'Ammo' ? 0 : 1) || quantity > 0x7fffffff)
        return invalid()
      item.quantity = quantity
    }
    ids.add(entry.id)
    slots.add(entry.slot)
    items.push(item)
  }
  const hasListedItems = ids.size > 0,
    ownerPath = owner.sourcePath
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i]!
    if (
      entity.item?.parent === ownerPath &&
      (!entity.sourcePath || !ids.has(entity.sourcePath)) &&
      !unlisted.has(entity)
    )
      return invalid()
    // An empty inventory has no listed ID for another owner to claim. Still
    // check reverse parent links so an unlisted item cannot pass admission.
    if (!hasListedItems || entity === owner) continue
    const other = componentOf(entity),
      otherInv = other?.inventory
    if (Array.isArray(otherInv)) {
      for (let j = 0; j < otherInv.length; j++) if (ids.has(otherInv[j]?.id)) return invalid()
    }
  }
  items.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
  return { items }
}

// Legacy components are proxies, and assigning an inherited array through
// their setter can modify the prototype. Define own instance fields instead;
// retain exact descriptors so a failed synchronous transaction can roll back.
export function prepareOwnWrites(values: OwnWrite[]): Transaction {
  const writes = values.map(([object, key, value]) => {
    const previous = Object.getOwnPropertyDescriptor(object, key)
    if (
      (previous && (!Object.hasOwn(previous, 'value') || !previous.writable)) ||
      (!previous && !Object.isExtensible(object))
    )
      throw new Error('Inventory state is not writable')
    const next = previous ? { ...previous, value } : { value, writable: true, configurable: true, enumerable: true }
    return { object, key, value, previous, next }
  })
  let applied = 0
  return {
    apply() {
      try {
        for (const write of writes) {
          Object.defineProperty(write.object, write.key, write.next)
          applied++
        }
      } catch (failure) {
        this.rollback()
        throw failure
      }
    },
    rollback() {
      for (let index = applied - 1; index >= 0; index--) {
        const write = writes[index]
        if (write.previous) Object.defineProperty(write.object, write.key, write.previous)
        else delete (write.object as Record<PropertyKey, unknown>)[write.key]
      }
      applied = 0
    },
  }
}

export const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
  a === undefined || b === undefined
    ? a === b
    : a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.configurable === b.configurable &&
      a.enumerable === b.enumerable
/** Both directions preflight the whole write set. A superseded rollback must
 * fail before restoring even one stale reference. Original and replacement
 * arrays/buckets remain immutable for the lifetime of the transaction. */
export function prepareExactWrites(
  values: OwnWrite[],
  baseline: () => void,
  invariant: () => void,
): Transaction & { preflight(after: boolean): void } {
  const objects = new Map<object, Map<PropertyKey, unknown>>()
  const writes = values.map(([object, key, value]) => {
    let keys = objects.get(object)
    if (!keys) objects.set(object, (keys = new Map()))
    if (keys.has(key)) throw new Error('Duplicate ownership write')
    keys.set(key, value)
    const previous = Object.getOwnPropertyDescriptor(object, key),
      previousValue = (object as Record<PropertyKey, unknown>)[key]
    if (
      (previous && (!Object.hasOwn(previous, 'value') || !previous.writable)) ||
      (!previous && !Object.isExtensible(object))
    )
      throw new Error('Ownership state is not writable')
    const next = previous ? { ...previous, value } : { value, writable: true, configurable: true, enumerable: true }
    return { object, key, previous, previousValue, next }
  })
  const contents: (() => void)[] = []
  const captured = new Set<object>()
  const capture = (value: unknown) => {
    if (!value || typeof value !== 'object' || captured.has(value)) return
    captured.add(value)
    if (value instanceof Location) {
      const x = value.x,
        y = value.y
      contents.push(() => {
        if (value.x !== x || value.y !== y) throw new Error('Ownership coordinates changed')
      })
      return
    }
    if (value instanceof Map) {
      const entries = [...value]
      contents.push(() => {
        const current = [...value]
        if (
          current.length !== entries.length ||
          current.some(([key, row], index) => key !== entries[index][0] || row !== entries[index][1])
        )
          throw new Error('Ownership lifecycle contents changed')
      })
      for (const [, row] of entries) {
        capture(row)
        if (row && typeof row === 'object' && 'location' in row) capture(row.location)
      }
      return
    }
    if (value instanceof Set) {
      const entries = [...value]
      contents.push(() => {
        const current = [...value]
        if (current.length !== entries.length || current.some((entry, index) => !Object.is(entry, entries[index])))
          throw new Error('Ownership set contents changed')
      })
      for (const entry of entries) capture(entry)
      return
    }
    if (
      Array.isArray(value) ||
      Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null
    ) {
      const descriptors = new Map(
        Reflect.ownKeys(value).map(key => [key, Object.getOwnPropertyDescriptor(value, key)!]),
      )
      const prototype = Object.getPrototypeOf(value)
      contents.push(() => {
        if (
          Object.getPrototypeOf(value) !== prototype ||
          Reflect.ownKeys(value).length !== descriptors.size ||
          [...descriptors].some(
            ([key, descriptor]) => !sameDescriptor(Object.getOwnPropertyDescriptor(value, key), descriptor),
          )
        )
          throw new Error('Ownership contents changed')
      })
      if (Array.isArray(value)) for (const row of value) capture(row)
    }
    if (value instanceof Flags) {
      const set = value._set,
        flags = [...value]
      contents.push(() => {
        if (value._set !== set || JSON.stringify([...value]) !== JSON.stringify(flags))
          throw new Error('Ownership flags changed')
      })
    }
  }
  for (const write of writes) {
    capture(write.previousValue)
    capture(write.next.value)
  }
  let applied = false
  const check = (after: boolean) => {
    for (const write of writes)
      if (
        !sameDescriptor(
          Object.getOwnPropertyDescriptor(write.object, write.key),
          after ? write.next : write.previous,
        ) ||
        (write.object as Record<PropertyKey, unknown>)[write.key] !== (after ? write.next.value : write.previousValue)
      )
        throw new Error(`Ownership transaction was superseded at ${String(write.key).slice(0, 128)}`)
    for (const content of contents) content()
  }
  return {
    preflight(after) {
      if (after) invariant()
      else baseline()
      check(after)
    },
    apply() {
      if (applied) throw new Error('Ownership transaction already applied')
      baseline()
      check(false)
      let count = 0
      try {
        for (const write of writes) {
          Object.defineProperty(write.object, write.key, write.next)
          count++
        }
        applied = true
      } catch (error) {
        for (let index = count - 1; index >= 0; index--) {
          const write = writes[index]
          if (write.previous) Object.defineProperty(write.object, write.key, write.previous)
          else delete (write.object as Record<PropertyKey, unknown>)[write.key]
        }
        throw error
      }
    },
    rollback() {
      if (!applied) return
      invariant()
      check(true)
      for (const write of [...writes].reverse())
        if (write.previous) Object.defineProperty(write.object, write.key, write.previous)
        else delete (write.object as Record<PropertyKey, unknown>)[write.key]
      applied = false
    },
  }
}

