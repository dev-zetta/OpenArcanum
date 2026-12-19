import { authorityProfile } from '../../shared/profiler/runtime'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type AuthorityAmmo from './AuthorityAmmo'
import type { AuthorityAmmoRestoreWeightContext } from './AuthorityAmmo'
import type { OriginalAmmoPhysicalConstruction } from './OriginalAmmoSource'
import {
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapForEach,
  registryMapGet,
} from '../../shared/entity/OwnedRegistryGeneration'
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
} from './AuthorityTypes'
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
} from './AuthorityRawPlanningData'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { ContainerPolicy } from './ContainerInteractions'
import Location from '../../shared/Location'
import Vec2 from '../../shared/misc/Vec2'
import GameMap from '../../shared/map/GameMap'
import Sector from '../../shared/map/Sector'
import { SectorGrid } from '../../shared/map/SectorGrid'
import SectorCache, { hasSectorCacheNativeMissMetadata } from '../../shared/map/SectorCache'
import { channel, Channel } from 'node:diagnostics_channel'
import { readPrototypeNativeComponentGetTarget } from '../../shared/entity/Prototype'
import {
  authorityEntities,
  authorityMaps,
  activeAuthorityMap,
  sameAuthorityWorld,
  authorityMapId,
} from './AuthorityWorldScope'
import { carryingState, type CarryingState } from '../../shared/character/CarryWeight'
import type { EquipmentSlot, EquipmentView } from '../../shared/equipment/Equipment'
import Flags from '../../shared/Flags'
import type { PreparedScriptParticipant, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityAllocationLease,
} from '../../shared/entity/Manager'
import AuthoritySectorPlacement, { type SectorPlacementTransaction } from './AuthoritySectorPlacement'
import type { OriginalStartingClothing } from './OriginalStartingInventory'
import {
  captureOriginalItemIdentification,
  originalItemIdentificationFlags,
  validateOriginalItemIdentification,
  type OriginalItemIdentificationProfile,
} from './OriginalItemIdentification'
import {
  originalInventorySpecialLocation,
  originalInventoryItemWeight,
  OriginalInventoryLayoutReview,
  withOriginalInventoryLayoutReview,
} from '../trade/OriginalInventoryGrid'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from './AuthorityContainerBirths'
import {
  assertAuthorityItemLifecycleTransactions,
  coordinateAuthorityItemLifecycleDraft,
} from './AuthorityItemTransactions'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthorityOriginalNpcEquipment from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcEquipmentOwnershipRestore } from './AuthorityOriginalNpcEquipment'
import type { AuthorityOriginalNpcScriptMovementRoot } from './AuthorityOriginalNpcScriptMovement'
import {
  assertOriginalNpcEquipmentContent,
  readOriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContent,
  type OriginalNpcEquipmentItem,
  type OriginalNpcEquipmentContentBindings,
} from './OriginalNpcEquipmentContent'
import type { ContainerEntity } from './AuthorityTypes'
import type { AuthoritySpatialPose } from './AuthoritySpatialOperations'
import OwnedGroundOrder from './OwnedGroundOrder'
import AuthorityItemSpatialOperations, {
  captureAuthorityItemSpatialState,
  captureAuthorityItemSpatialPlan,
  type AuthorityItemSpatialKind,
  type AuthorityItemSpatialOperation,
  type AuthorityItemSpatialPlan,
  type AuthorityItemSpatialState,
} from './AuthorityItemSpatialOperations'

const ITEM_TYPES = new Set([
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
const ITEM_LABELS: Record<string, string> = {
  Generic: 'Item',
  Written: 'Written item',
  KeyRing: 'Key ring',
  Keyring: 'Key ring',
}
const MAX_ITEMS = 1024
const damageWearJson = JSON.stringify,
  damageWearSetPrototype = Object.setPrototypeOf,
  damageWearCreate = Object.create,
  damageWearInteger = Number.isInteger,
  damageWearString = String,
  damageWearError = Error,
  damageWearBaseFlags = Object.freeze(projectOriginalFlags('FLAGS', 0x7fffffff))
const damageWearRawCreate = createAuthorityRawPlanningData,
  damageWearRawOwn = readAuthorityRawPlanningOwn,
  damageWearRawField = readAuthorityRawPlanningField,
  damageWearRawArray = readAuthorityRawPlanningArray,
  damageWearRawFlags = readAuthorityRawPlanningFlags,
  damageWearRawAssert = assertAuthorityRawPlanningData,
  damageWearRawDispose = disposeAuthorityRawPlanningData
const generatedSourceCapture = captureManagerSpatialAllocation,
  generatedSourceAssert = assertManagerSpatialAllocation,
  generatedSourceDispose = disposeManagerSpatialAllocation,
  generatedSourceWeakDelete = WeakMap.prototype.delete
const originalEquipmentSpatialRead = AuthorityItemSpatialOperations.prototype.read,
  originalEquipmentSpatialAppend = AuthorityItemSpatialOperations.prototype.append
const equipmentMap = Map,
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
const selectionRecordPrototype = Object.prototype,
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
function selectionData(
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
function selectionSourceShape(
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
const selectionVectorPlain = Vec2.prototype.toPlainObject
function selectionPointShape(recipe: AuthorityRawPlanningData, value: unknown, checks: (() => void)[]): void {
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
const selectionArrayMethods: readonly (readonly [PropertyKey, unknown])[] = equipmentFreeze(
  Reflect.ownKeys(Array.prototype).flatMap(key => {
    const d = npcPickupDescriptor(Array.prototype, key)!
    return key !== 'constructor' && npcPickupHasOwn(d, 'value') && typeof d.value === 'function'
      ? [equipmentFreeze([key, d.value] as const)]
      : []
  }),
)
const selectionFlagDispatch = equipmentFreeze([
  ['has', Flags.prototype.has],
  ['hasAny', Flags.prototype.hasAny],
  ['toPlainObject', Flags.prototype.toPlainObject],
  [Symbol.iterator, Flags.prototype[Symbol.iterator]],
] as const)
function selectionFlagMethods(recipe: AuthorityRawPlanningData, value: unknown): void {
  for (let index = 0; index < selectionFlagDispatch.length; index++) {
    const row = selectionFlagDispatch[index]!
    if (readAuthorityRawPlanningField(recipe, value, row[0]) !== row[1])
      throw new Error('Selection Flags has an unknown method provider')
  }
}
function selectionStringFlags(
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
const selectionMetrics = channel('lru-cache:metrics'),
  selectionMetricsPrototype = Channel.prototype,
  selectionMetricsGetter = Object.getOwnPropertyDescriptor(selectionMetricsPrototype, 'hasSubscribers')!
/** SectorCache.get forwards undefined options for numeric coordinates. On a
 * missing key LRU#get returns before TTL/disposal/free-stack work, but its
 * wrapper still reads inherited options and the real metrics channel. */
function selectionCacheMiss(cache: unknown, map: object, key: string): boolean {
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
const selectionCacheOptions = equipmentFreeze(['status', 'allowStale', 'updateAgeOnGet', 'noDeleteOnStaleGet'])
const selectionMapLookupMethods = equipmentFreeze(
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
function selectionTileShape(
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
function selectionCensusShape(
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
function selectionGeneratedShape(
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
function selectionWeakObjectEntryCheck(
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
function selectionWeakPrimitiveEntryCheck(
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
function selectionWeakBindings(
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
interface SourceEquipmentBinding {
  readonly owner: WeakRef<AuthorityOriginalNpcEquipment>
  readonly expected: InventoryOriginalNpcEquipmentExpected
  readonly record: ItemRecord
  readonly source: OriginalNpcEquipmentItem
}
let sourceEquipmentEnrollment:
    | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentEnrollment
    | undefined,
  sourceEquipmentRestore:
    | typeof import('./AuthorityOriginalNpcEquipment').readAuthorityOriginalNpcEquipmentOwnershipRestore
    | undefined,
  sourceEquipmentRestoreTransaction:
    | typeof import('./AuthorityOriginalNpcEquipment').assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction
    | undefined
// This producer depends on Reference/Resource owners that capture Ownership
// methods during module initialization. Resolve its private-brand reader only
// when an actual generated group is inspected, after those modules are ready.
let sourceEquipmentGeneratedInput:
  | typeof import('./AuthorityNpcBirths').isAuthorityNpcBirthsEquipmentInputCurrent
  | undefined
function equipmentGeneratedInputCurrent(
  input: unknown,
  owner: InventoryOwnership,
  published = false,
): input is GeneratedOwnershipGroup {
  const read = (sourceEquipmentGeneratedInput ??= (
    require('./AuthorityNpcBirths') as typeof import('./AuthorityNpcBirths')
  ).isAuthorityNpcBirthsEquipmentInputCurrent)
  return read(input, owner, published)
}
function equipmentEnrollment(owner: AuthorityOriginalNpcEquipment, expected: InventoryOriginalNpcEquipmentExpected) {
  const read = (sourceEquipmentEnrollment ??= (
    require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
  ).readAuthorityOriginalNpcEquipmentEnrollment)
  return read(owner, expected)
}
interface SourceNativeDensity {
  readonly candidate: OwnershipCandidate
  readonly owner: AuthorityEntity
  readonly rows: readonly Readonly<{ record: ItemRecord; binding: SourceEquipmentBinding; location: number }>[]
}
interface NativeEquipmentProjection {
  readonly holder: AuthorityEntity
  readonly location: number
}
interface NativeEquipmentRemoval {
  readonly transactions: AuthorityItemTransactions
  readonly draft: ScriptTransactionDraft
  readonly item: ItemEntity
  readonly holder: AuthorityEntity
  readonly location: number
  readonly leases: readonly EntityAllocationLease[]
  readonly source?: SourceEquipmentBinding
}
const equipmentLocation = (value: unknown): value is number =>
  integer(value) && ((value >= 0 && value < 120) || (value >= 1000 && value <= 1008))
const wornLocation = (value: number): boolean => value >= 1000 && value <= 1008
function componentOf(entity: AuthorityEntity): InventoryComponent | null | undefined {
  if (entity.container === undefined && entity.critter === undefined) return null
  const type = entity.base?.type
  if (type === 'Container') return entity.container
  return type === 'Pc' || type === 'Npc' ? entity.critter : null
}
const entitiesOf = authorityEntities
const copyEntries = (entries: InventoryEntry[]) => entries.map(entry => ({ id: entry.id, slot: entry.slot }))
const hasKeyRing = (items: InventoryItem[]) => items.some(item => item.type === 'KeyRing' || item.type === 'Keyring')
const validKeyId = (value: unknown): value is number => integer(value) && value > 0 && value <= 2147483647
const effectiveInventory = (entity: AuthorityEntity) =>
  !entity.base.flags.has('Destroyed') &&
  (entity.item?.groundTransferSupported === true && entity.base.type === 'Generic' && typeof entity.ground === 'boolean'
    ? !entity.ground
    : entity.base.flags.has('Inventory'))
const groundVisualIdentity = (entity: AuthorityEntity) => {
  const visual = entity.visual?.getCurrent()
  return (
    visual &&
    Object.fromEntries(
      (['type', 'category', 'subcat', 'number', 'display', 'stage', 'frame'] as const).map(key => [key, visual[key]]),
    )
  )
}
const fixedItemIdentity = (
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
const weightIdentity = (entity: ItemEntity) =>
  JSON.stringify({ weight: entity.item.weight, magicWeightAdj: entity.item.magicWeightAdj })
/** Source-facing fields only: exclude component backreferences and transient
 * renderer state, while reading inherited converted fields through proxies. */
function retainedSourceValue(value: unknown, shape: unknown): unknown {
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

interface OwnershipValidationCensus {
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
interface NativePublicationReview {
  readonly map: AuthorityMap
  readonly quarantine: readonly ReviewedUnlistedInventoryItem[]
  readonly layouts: OriginalInventoryLayoutReview
  census?: OwnershipValidationCensus
  checking: boolean
}

interface AmmoGeneratedConstruction {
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
let ammoGeneratedConstruction:
  | ((input: GeneratedOwnershipGroup, ownership: InventoryOwnership) => AmmoGeneratedConstruction | null)
  | undefined
function readAmmoGeneratedConstruction(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
): AmmoGeneratedConstruction | null {
  const read = (ammoGeneratedConstruction ??= (
    require('./AuthorityNpcBirths') as {
      readAuthorityNpcGeneratedConstruction: (
        input: GeneratedOwnershipGroup,
        ownership: InventoryOwnership,
      ) => AmmoGeneratedConstruction | null
    }
  ).readAuthorityNpcGeneratedConstruction)
  return equipmentApply(read, undefined, [input, ownership]) as AmmoGeneratedConstruction | null
}
let ammoGeneratedPlacement:
  | ((
      input: GeneratedOwnershipGroup,
      ownership: InventoryOwnership,
      generated: object,
      sectors: AuthoritySectorPlacement,
      entity: ItemEntity,
    ) => boolean)
  | undefined
function readAmmoGeneratedPlacement(
  input: GeneratedOwnershipGroup,
  ownership: InventoryOwnership,
  generated: object,
  sectors: AuthoritySectorPlacement,
  entity: ItemEntity,
): boolean {
  const read = (ammoGeneratedPlacement ??= (
    require('./AuthorityNpcBirths') as {
      readAuthorityNpcGeneratedAmmoPlacement: NonNullable<typeof ammoGeneratedPlacement>
    }
  ).readAuthorityNpcGeneratedAmmoPlacement)
  return equipmentApply(read, undefined, [input, ownership, generated, sectors, entity]) === true
}
interface AmmoPhysicalMethods {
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
let ammoPhysicalMethods: AmmoPhysicalMethods | undefined
function actualAmmoPhysicalMethods(): AmmoPhysicalMethods {
  if (!ammoPhysicalMethods) {
    const module = require('./AuthorityAmmo') as {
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
const ownershipCensusDefineProperty = Object.defineProperty

interface OwnershipCensusInventoryRow {
  readonly row: InventoryEntry | undefined
  readonly id: unknown
  readonly slot: unknown
  readonly keys: readonly PropertyKey[]
  readonly idDescriptor: PropertyDescriptor | undefined
  readonly slotDescriptor: PropertyDescriptor | undefined
}
/** Invocation-local intake only; never exposed to Source callbacks or retained. */
type OwnershipCensusWitness =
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
function ownershipCensusChanged(): never {
  throw new Error('Ownership validation inputs changed')
}
function captureFlagIterable(flags: unknown): readonly unknown[] | null {
  if (!flags) return null
  return [...(flags as Iterable<unknown>)]
}
function sameFlagIterable(flags: unknown, expected: readonly unknown[] | null): boolean {
  if (!flags) return expected === null
  if (expected === null) return false
  let index = 0
  for (const value of flags as Iterable<unknown>) {
    if (index >= expected.length || !Object.is(value, expected[index])) return false
    index++
  }
  return index === expected.length
}
function reviewOwnershipCensusWitness(witness: OwnershipCensusWitness): void {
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
function ownershipValidationCensus(map: AuthorityMap, reviewedUnlisted: boolean): OwnershipValidationCensus {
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
function validateCensusOwnership(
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

interface CarryingRoster {
  readonly entities: readonly AuthorityEntity[]
  readonly bySource: ReadonlyMap<string, AuthorityEntity>
  readonly mutablePaths: readonly { entity: AuthorityEntity; sourcePath: string }[]
}
interface CarryingMembership {
  registry?: ReadonlyMap<string, AuthorityEntity>
  members?: readonly AuthorityEntity[]
  selected?: AuthorityEntity[]
}
interface CarryingRosterSlot extends CarryingMembership {
  current?: CarryingRoster
}

/** Within a sealed registry generation, reuse the ordered member array.
 * Read every live map link before consulting Source paths or owner claims. */
function readCarryingRoster(map: AuthorityMap, slot: CarryingMembership) {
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

function sourceIndex(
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

function validateInventoryOwnership(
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

const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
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

function copyFlags(values: readonly string[]): Flags {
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
interface OwnershipTerrainFlagProof {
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
interface OwnershipRestoreItemsProof {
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
const ownershipRestoreItems = new equipmentWeakMap<OwnershipTerrainFlags, OwnershipRestoreItemsProof>()
interface OwnershipRestoreWeightScope {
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
const ownershipRestoreWeightSelections = new equipmentWeakMap<
  OwnershipTerrainFlags,
  WeakRef<OwnershipRestoreWeightScope>
>()
const ownershipWeightInputChecks = new equipmentWeakMap<AuthorityRawPlanningData, readonly (() => void)[]>(),
  ownershipWeightSetIterator = Set.prototype[Symbol.iterator]
function assertOwnershipWeightInput(recipe: AuthorityRawPlanningData): void {
  damageWearRawAssert(recipe)
  const checks = equipmentApply(equipmentWeakGet, ownershipWeightInputChecks, [recipe]) as
    | readonly (() => void)[]
    | undefined
  if (!checks) throw new Error('Checkpoint weight DATA fence is closed')
  for (let i = 0; i < checks.length; i++) checks[i]!()
  damageWearRawAssert(recipe)
}
function disposeOwnershipWeightInput(recipe: AuthorityRawPlanningData): void {
  damageWearRawDispose(recipe)
  equipmentApply(generatedSourceWeakDelete, ownershipWeightInputChecks, [recipe])
}
/** Fence only the finite JSON ownership image and consumed universe headers.
 * The physical validator, not this DATA observation, grants the selected rows. */
function captureOwnershipWeightInput(input: unknown, universe: GoldOwnershipUniverse): AuthorityRawPlanningData {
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
const ownershipTerrainFlags = new WeakMap<OwnershipTerrainFlags, OwnershipTerrainFlagProof>()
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
const captureTerrainAllocation = Manager.prototype.captureEntityAllocation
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
function withOwnershipTerrainFlags(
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

function withItemSectors(own: OwnershipTransaction, sector: SectorPlacementTransaction): OwnershipTransaction {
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
interface GeneratedItemSourceAllocation {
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
interface GeneratedOwnerRecord {
  readonly owner: OwnerRecord
  readonly items: ReadonlyMap<string, ItemRecord>
  readonly identity: () => void
  readonly review: () => boolean
}
interface GeneratedUniverseProof {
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
function copyNativeItemPose({ mapId, location, offset }: NativeItemPose): NativeItemPose {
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
function ownerSourceProjection(entries: readonly InventoryEntry[]): NativeOwnerSourceProjection {
  return Object.freeze({
    inventory: Object.freeze(entries.map(entry => Object.freeze({ ...entry }))),
    inventoryIndex: entries.length,
  })
}
export interface NativeDropTarget {
  readonly mapId: string
  readonly location: Position
}
interface NativeItemUniverseProof {
  readonly active: ReadonlyMap<string, ItemRecord>
  readonly retained: ReadonlyMap<string, ItemRecord>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  checkPrepared(): void
  check(): void
}
interface NativeOwnerUniverseProof {
  readonly active: ReadonlyMap<string, NativeContainerRecord>
  readonly retained: ReadonlyMap<string, NativeContainerRecord>
  readonly owners: ReadonlyMap<string, OwnerRecord>
  readonly registry: ReadonlyMap<string, AuthorityEntity>
  checkPrepared(): void
  check(): void
}
interface OwnershipCandidate {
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
  nativeCombatMode?: import('../../shared/equipment/Equipment').NativeCombatMode
}
export interface ItemResult {
  kind: string
  itemId?: string | null
  itemIds?: string[]
  targetId?: string
  items?: InventoryItem[]
  inventory?: ActorInventory
  ground?: GroundItem
  gold?: import('../../shared/network/GoldGroundTransfer').GoldGroundTransferOutcome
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
type Placement = [ItemRecord, Position, boolean, AuthorityMap?, boolean?]
/** Immutable content universe plus whole Generic and standalone Key transfers. */
export type InventoryNpcPickupSupplierReview = <T>(supplier: () => T) => T
interface NpcPickupNativeBinding {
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
const ownershipBindings = new WeakMap<object, { readonly map: AuthorityMap; readonly actor: ActorEntity }>()
interface CoordinatedOwnershipDraft {
  readonly owner: WeakRef<InventoryOwnership>
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly candidate: WeakRef<OwnershipCandidate>
}
const coordinatedOwnershipDrafts = new WeakMap<OwnershipTransaction, CoordinatedOwnershipDraft>()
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

interface InitialAmmoField {
  readonly present: boolean
  readonly available: boolean
  readonly value: unknown
}
interface InitialAmmoItem {
  readonly record: ItemRecord
  readonly id: string
  readonly prototypeId: number
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly ammo: NonNullable<ItemEntity['ammo']>
  readonly quantity: number | undefined
  readonly subtype: InitialAmmoField
}
interface InitialAmmoOwner {
  readonly record: OwnerRecord
  readonly id: string
  readonly base: AuthorityEntity['base']
  readonly component: InventoryComponent
  readonly type: string
  readonly prototypeId: number
  readonly caches: readonly InitialAmmoField[]
}
const initialAmmoSlots = equipmentFreeze(['arrowsId', 'bulletsId', 'powerCellsId', 'fuelId'] as const)
/** Four immutable initial cache fields only. Unknown getters/Proxy traps never
 * run or acquire an initial role. The genuine component proxy's DATA fallback
 * is read through its defining private metadata rather than invoking its get. */
function initialAmmoField(input: unknown, key: PropertyKey, depth = 0): InitialAmmoField | null {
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
function initialAmmoCaches(component: InventoryComponent): readonly InitialAmmoField[] | null {
  const rows: InitialAmmoField[] = []
  for (let i = 0; i < 4; i++) {
    const field = initialAmmoField(component, initialAmmoSlots[i]!)
    if (!field || (field.value !== undefined && field.value !== null && typeof field.value !== 'string')) return null
    npcPickupDefine(rows, i, { value: field, writable: true, enumerable: true, configurable: true })
  }
  return rows
}
export default class InventoryOwnership {
  readonly #nativePublicationReviews = new WeakMap<NativePublicationCensus, NativePublicationReview>()
  readonly #committedCarryingRoster: CarryingRosterSlot = {}
  readonly #quarantineCarryingRoster: CarryingMembership = {}
  readonly #selectionDiagnostics = { captures: 0, pureSelections: 0, releases: 0, effectBoundaries: 0 }
  #equipmentCurrent = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
  #equipmentDrafts = new equipmentWeakMap<ScriptTransactionDraft, Map<ItemEntity, NativeEquipmentProjection>>()
  #equipmentRemovals = new equipmentWeakMap<ForcedRemovalToken, NativeEquipmentRemoval>()
  #sourceEquipment = new equipmentWeakMap<ItemEntity, SourceEquipmentBinding>()
  #sourceEquipmentOwners = new equipmentMap<string, AuthorityEntity>()
  #equipmentSelectionProviders = new equipmentWeakMap<AuthorityEntity, readonly (readonly [PropertyKey, unknown])[]>()
  #equipmentGeneratedInputs = new equipmentWeakMap<GeneratedOwnerRecord, GeneratedOwnershipGroup>()
  #equipmentSelectionNested = new equipmentWeakMap<
    AuthorityEntity,
    Readonly<{
      armor: readonly (readonly [unknown, unknown])[]
      quarantine: readonly (readonly [ReviewedUnlistedInventoryItem, unknown])[]
    }>
  >()
  #sourceNativeDensity = new equipmentWeakMap<ScriptTransactionDraft, Map<string, SourceNativeDensity>>()
  #npcPickupNativeBinding: NpcPickupNativeBinding | undefined
  #npcPickupNativeReading = false
  readonly #npcPickupInitialRecords = new equipmentWeakMap<ItemEntity, ItemRecord>()
  readonly #reviewedGroundEquipment: WeakSet<ItemEntity>
  readonly bindingMap: AuthorityMap
  get map(): AuthorityMap {
    return activeAuthorityMap(this.bindingMap)
  }
  private get multipleMaps(): boolean {
    return authorityMaps(this.bindingMap).length > 1
  }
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
  private readonly prepareGroundReferences?: (plan: AuthorityItemSpatialPlan) => PreparedScriptParticipant
  private destroyed = new Map<string, DestroyedItemState>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, OwnershipCandidate>()
  readonly #nativePlanningCandidates = this.candidates
  private readonly itemSpatialOperations = new AuthorityItemSpatialOperations()
  readonly #originalNpcEquipmentSpatialOperations = this.itemSpatialOperations
  private readonly destroyable = new Set<string>()
  private destructionReview?: (entity: ItemEntity) => boolean
  private destructionProfileBound = false
  #ammoPhysicalOwner: WeakRef<AuthorityAmmo> | null = null
  readonly #ammoPhysicalRecords = new WeakMap<ItemEntity, ItemRecord>()
  readonly #initialAmmoItems = new equipmentWeakMap<ItemEntity, InitialAmmoItem>()
  readonly #initialAmmoOwners = new equipmentWeakMap<AuthorityEntity, InitialAmmoOwner>()
  private ammoReview?: (entity: ItemEntity) => boolean
  private ammoQuantity?: (id: string, draft: ScriptTransactionDraft) => number
  private ammoWeight?: (
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
    universe?: GoldOwnershipUniverse,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ) => number
  private ammoRemoved?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void
  private goldReview?: (entity: ItemEntity) => boolean
  private goldQuantity?: (id: string, draft: ScriptTransactionDraft) => number
  private goldRemoved?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void
  private nativeItemReview?: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean
  private nativeItemWeight?: (
    entity: ItemEntity,
    universe?: GoldOwnershipUniverse,
    metadataReview?: InventoryNpcPickupSupplierReview,
  ) => number
  private readonly nativeItemRecords = new WeakMap<ItemEntity, ItemRecord>()
  private readonly nativeItemUniverses = new WeakMap<object, NativeItemUniverseProof>()
  private nativeContainerProfile?: AuthorityContainerBirths
  private readonly nativeContainerRecords = new WeakMap<AuthorityEntity, NativeContainerRecord>()
  private readonly nativeOwnerUniverses = new WeakMap<object, NativeOwnerUniverseProof>()
  private retainedContainers = new Map<string, NativeContainerRecord>()
  private nativeOwnerStates = new Map<string, NativeContainerOwnerState>()
  private readonly removalTokens = new WeakMap<
    ForcedRemovalToken,
    { draft: ScriptTransactionDraft; record: ItemRecord; used: boolean }
  >()
  private nativeItemPoses = new Map<string, NativeItemPose>()
  private nativeItemParents = new Map<string, string | null>()
  private ownerInventoryProjections = new Map<
    string,
    { readonly inventory: readonly InventoryEntry[]; readonly projection: NativeOwnerSourceProjection }
  >()
  private readonly fixedItems = new Map<string, ItemRecord>()
  private readonly fixedOwners = new Map<string, OwnerRecord>()
  private generatedGroups = new Map<string, GeneratedOwnerRecord>()
  private activeGenerated = new Set<string>()
  private readonly generatedUniverses = new WeakMap<object, GeneratedUniverseProof>()
  private originalGoldGrid = false
  private nativeGoldLocations = new Map<string, number>()
  private nativeGoldOwners = new Set<string>()
  private fixedNativeGoldOwners = new Set<string>()
  private validateOriginalGrid?: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners?: ReadonlyMap<string, OwnerRecord>,
  ) => void
  private readonly carriedArmor = new Map<string, () => number>()
  private identificationReview?: (entity: ItemEntity) => readonly string[] | null
  private readonly identificationProfiles = new WeakMap<ItemEntity, OriginalItemIdentificationProfile>()
  private readonly identificationFlagObjects = new WeakMap<ItemEntity, ItemComponent['flags']>()
  private readonly identificationIdentities = new WeakMap<
    ItemEntity,
    {
      id: string
      sourcePath: string
      base: ItemEntity['base']
      item: ItemEntity['item']
      prototype: number
      map: AuthorityMap
    }
  >()
  private identifiedItems = new Map<string, boolean>()
  private originalItemGridReview?: (entity: ItemEntity) => number | null
  private validateOriginalItemGrid?: (
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord>,
  ) => void
  readonly #generatedItemSourceAllocations = new equipmentWeakMap<ItemEntity, GeneratedItemSourceAllocation>()
  private readonly originalItemGridProfiles = new WeakMap<
    ItemEntity,
    {
      readonly location: number
      readonly id: string
      readonly sourcePath: string
      readonly base: ItemEntity['base']
      readonly item: ItemComponent
      readonly prototype: number
      readonly map: AuthorityMap
    }
  >()
  private originalItemLocations = new Map<string, number>()
  private readonly quarantinedItems: readonly ReviewedUnlistedInventoryItem[]
  private readonly quarantineCensusReviews = new WeakMap<
    ReviewedUnlistedInventoryItem,
    (census: OwnershipValidationCensus, sourceReview: boolean) => void
  >()
  private ownedGroundOrder?: OwnedGroundOrder
  lifecycleRevision = 0
  #mutationVersion = 0
  get mutationVersion(): number {
    return this.#mutationVersion
  }

  #versionedTransaction(transaction: OwnershipTransaction): OwnershipTransaction {
    return {
      preflight: after => transaction.preflight(after),
      apply: () => {
        try {
          transaction.apply()
        } finally {
          this.#mutationVersion++
        }
      },
      rollback: () => {
        try {
          transaction.rollback()
        } finally {
          this.#mutationVersion++
        }
      },
    }
  }

  bindOwnedGroundOrder(order: OwnedGroundOrder): void {
    if (this.ownedGroundOrder || !(order instanceof OwnedGroundOrder) || order.ownership !== this)
      throw new Error('Owned ground order must bind once to its ownership service')
    this.ownedGroundOrder = order
    order.validateCurrent()
    this.#mutationVersion++
  }

  /** Immutable source admission only. This callback must prove the supplied
   * baseline against original content, not copy whichever flags happen to be
   * present. Later item births use the same captured source profile. */
  bindIdentificationProfile(review: (entity: ItemEntity) => readonly string[] | null): void {
    if (
      this.identificationReview ||
      this.generatedGroups.size ||
      [...this.items.values()].some(item => item.dynamicGold) ||
      typeof review !== 'function'
    )
      throw new Error('Identification source profile must bind once before dynamic births')
    this.validateCurrent()
    const profiles = new Map<ItemRecord, OriginalItemIdentificationProfile>()
    for (const record of this.items.values()) {
      const source = this.readIdentificationSource(review, record.entity)
      if (source === null) continue
      if (this.carriedArmor.has(record.entity.sourcePath))
        throw new Error('Reviewed carried Armor does not support mutable identification')
      const profile = captureOriginalItemIdentification(source)
      if (!(record.entity.item.flags instanceof Flags))
        throw new Error('Identification requires the engine Flags component')
      validateOriginalItemIdentification(profile, record.entity.item.flags, profile.initiallyIdentified)
      profiles.set(record, profile)
    }
    this.identificationReview = review
    for (const [record, profile] of profiles) {
      record.identification = profile
      this.captureIdentification(record.entity, profile)
    }
    this.#mutationVersion++
  }
  private readIdentificationSource(
    review: (entity: ItemEntity) => readonly string[] | null,
    entity: ItemEntity,
  ): readonly string[] | null {
    const value = review(entity)
    if (value && ['object', 'function'].includes(typeof value) && typeof Reflect.get(value, 'then') === 'function') {
      void Promise.resolve(value).catch(() => {})
      throw new Error('Identification source review must finish synchronously')
    }
    return value
  }
  private identificationIdentityMatches(entity: ItemEntity): boolean {
    const source = this.identificationIdentities.get(entity)
    return (
      !!source &&
      entity.id === source.id &&
      entity.sourcePath === source.sourcePath &&
      entity.base === source.base &&
      entity.item === source.item &&
      entity.base.prototype === source.prototype &&
      entity.item.flags === this.identificationFlagObjects.get(entity)
    )
  }
  private captureIdentification(entity: ItemEntity, profile: OriginalItemIdentificationProfile): void {
    if (!(entity.item.flags instanceof Flags)) throw new Error('Identification requires the engine Flags component')
    this.identificationProfiles.set(entity, profile)
    this.identificationFlagObjects.set(entity, entity.item.flags)
    this.identificationIdentities.set(entity, {
      id: entity.id,
      sourcePath: entity.sourcePath,
      base: entity.base,
      item: entity.item,
      prototype: entity.base.prototype,
      map: entity.map,
    })
  }
  /** Explicit new-birth intake only. Generic identity readers cannot retire
   * profiles, and an untracked initial allocation gains no reset authority. */
  preparePooledItemSourceBirth(entity: ItemEntity): void {
    if (equipmentApply(equipmentWeakGet, this.#generatedItemSourceAllocations, [entity]))
      this.#prepareGeneratedItemSourceEnrollment(entity)
  }
  private enrollIdentification(entity: ItemEntity): OriginalItemIdentificationProfile | undefined {
    if (equipmentApply(equipmentWeakGet, this.#generatedItemSourceAllocations, [entity]))
      this.#prepareGeneratedItemSourceEnrollment(entity)
    const existing = this.identificationProfiles.get(entity)
    if (existing) {
      if (this.identificationIdentityMatches(entity)) return existing
      const before = this.identificationIdentities.get(entity)!
      if (
        before.map.entityManager.entities.get(before.id) === entity ||
        entity.map.entityManager.entities.get(entity.id) === entity ||
        [...this.items.values()].some(record => record.entity === entity) ||
        [...this.generatedGroups.values()].some(group =>
          [...group.items.values()].some(record => record.entity === entity),
        )
      )
        throw new Error('Live identified allocation identity changed')
      // Manager may reuse a disposed, never-published pooled Entity. Only
      // this explicit birth path may seek a new source approval for it.
      this.identificationProfiles.delete(entity)
      this.identificationFlagObjects.delete(entity)
      this.identificationIdentities.delete(entity)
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
    if (!this.identificationIdentityMatches(entity))
      throw new Error('Identified item allocation or Flags instance changed')
    validateOriginalItemIdentification(
      profile,
      entity.item.flags,
      this.identifiedItems.get(entity.sourcePath) ?? profile.initiallyIdentified,
    )
    return profile.sourceFlags
  }
  private itemIdentity(
    entity: ItemEntity,
    original?: { invLocation: number; baseFlags: readonly string[] },
    mutableGold = false,
  ): string {
    return fixedItemIdentity(
      entity,
      original,
      mutableGold,
      this.itemFlagsForIdentity(entity),
      this.itemInventoryLocationForIdentity(entity),
      this.ammoReview?.(entity) === true,
    )
  }

  /** Approve independently proved native non-Gold locations, never whichever
   * cells happen to be live. Footprints and complete owner layouts remain the
   * required source-backed host validator's responsibility. */
  bindOriginalItemGrid(
    review: (entity: ItemEntity) => number | null,
    validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners: ReadonlyMap<string, OwnerRecord>,
    ) => void,
  ): void {
    if (
      this.originalItemGridReview ||
      this.generatedGroups.size ||
      [...this.items.values()].some(row => row.dynamicGold) ||
      typeof review !== 'function' ||
      typeof validate !== 'function'
    )
      throw new Error('Original item grid must bind once before dynamic births')
    this.validateCurrent()
    const approved = new Map<ItemRecord, number>(),
      snapshot = this.rawSnapshot(),
      candidateRecords = new Map(this.items)
    for (const [id, record] of this.items) {
      const location = this.readOriginalItemGridSource(review, record.entity)
      if (location === null) continue
      if (record.type === 'Gold' || this.carriedArmor.has(id) || record.entity.item.invLocation !== location)
        throw new Error('Unreviewed original item grid baseline')
      this.checkOriginalItemLocation(
        location,
        location,
        record.initialOwner ? this.owners.get(record.initialOwner)?.entity.base.type : undefined,
        false,
      )
      approved.set(record, location)
      snapshot.items.find(row => row.id === id)!.inventoryLocation = location
      candidateRecords.set(id, { ...record, originalItemGrid: location })
    }
    this.checkOriginalItemGrid(validate, snapshot, candidateRecords)
    this.validateCurrent()
    for (const [record, location] of approved)
      if (record.entity.item.invLocation !== location)
        throw new Error('Original item grid source changed during binding')
    this.originalItemGridReview = review
    this.validateOriginalItemGrid = validate
    for (const [record, location] of approved) {
      record.originalItemGrid = location
      this.captureOriginalItemGrid(record.entity, location)
      this.originalItemLocations.set(record.entity.sourcePath, location)
    }
    this.#mutationVersion++
  }
  private readOriginalItemGridSource(review: (entity: ItemEntity) => number | null, entity: ItemEntity): number | null {
    const location: unknown = review(entity)
    if (
      location &&
      ['object', 'function'].includes(typeof location) &&
      typeof Reflect.get(location as object, 'then') === 'function'
    ) {
      void Promise.resolve(location).catch(() => {})
      throw new Error('Original item grid source review must finish synchronously')
    }
    if (location !== null && (!integer(location) || location < 0 || entity.base.type === 'Gold'))
      throw new Error('Invalid independently reviewed original item grid location')
    return location
  }
  private originalItemGridIdentityMatches(entity: ItemEntity): boolean {
    const profile = this.originalItemGridProfiles.get(entity)
    return (
      !!profile &&
      entity.id === profile.id &&
      entity.sourcePath === profile.sourcePath &&
      entity.base === profile.base &&
      entity.item === profile.item &&
      entity.base.prototype === profile.prototype
    )
  }
  private captureOriginalItemGrid(entity: ItemEntity, location: number): void {
    this.originalItemGridProfiles.set(
      entity,
      Object.freeze({
        location,
        id: entity.id,
        sourcePath: entity.sourcePath,
        base: entity.base,
        item: entity.item,
        prototype: entity.base.prototype,
        map: entity.map,
      }),
    )
  }
  private enrollOriginalItemGrid(entity: ItemEntity): number | undefined {
    if (equipmentApply(equipmentWeakGet, this.#generatedItemSourceAllocations, [entity]))
      this.#prepareGeneratedItemSourceEnrollment(entity)
    const before = this.originalItemGridProfiles.get(entity)
    if (before) {
      if (this.originalItemGridIdentityMatches(entity)) return before.location
      if (
        before.map.entityManager.entities.get(before.id) === entity ||
        entity.map.entityManager.entities.get(entity.id) === entity ||
        [...this.items.values()].some(row => row.entity === entity) ||
        [...this.generatedGroups.values()].some(group => [...group.items.values()].some(row => row.entity === entity))
      )
        throw new Error('Live original grid allocation identity changed')
      this.originalItemGridProfiles.delete(entity)
    }
    if (!this.originalItemGridReview) return undefined
    const location = this.readOriginalItemGridSource(this.originalItemGridReview, entity)
    if (location === null) return undefined
    if (entity.item.invLocation !== location)
      throw new Error('Original grid birth differs from independently reviewed location')
    this.captureOriginalItemGrid(entity, location)
    return location
  }
  /** Return source identity only after the central live projection is valid. */
  itemInventoryLocationForIdentity(entity: ItemEntity): number {
    const profile = this.originalItemGridProfiles.get(entity)
    if (!profile) return entity.item.invLocation
    if (!this.originalItemGridIdentityMatches(entity) || entity.base.type === 'Gold')
      throw new Error('Original grid item allocation changed')
    const expected = this.destroyed.has(entity.sourcePath)
      ? -1
      : (this.originalItemLocations.get(entity.sourcePath) ?? profile.location)
    if (entity.item.invLocation !== expected) throw new Error('Original item grid projection changed')
    return profile.location
  }
  private checkOriginalItemLocation(
    value: unknown,
    source: number,
    ownerType: string | undefined,
    destroyed: boolean,
  ): asserts value is number {
    if (!integer(value) || (destroyed ? value !== -1 : value < 0))
      throw new Error('Invalid original item grid location')
    if (destroyed) return
    const sourceSpecial = originalInventorySpecialLocation(source),
      special = originalInventorySpecialLocation(value)
    if (sourceSpecial || special) {
      if (value !== source) throw new Error('Original item grid cannot change worn or hotkey locations')
      return
    }
    if (value >= (ownerType === 'Container' ? 960 : 120))
      throw new Error('Original item grid is outside its owner bounds')
  }
  private checkOriginalItemGrid(
    validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners: ReadonlyMap<string, OwnerRecord>,
    ) => void,
    snapshot: Readonly<OwnershipSnapshot>,
    records: ReadonlyMap<string, ItemRecord>,
    owners: ReadonlyMap<string, OwnerRecord> = this.owners,
  ): void {
    const before = JSON.stringify(snapshot),
      entries = [...records],
      ownerEntries = [...owners],
      result: unknown = validate(snapshot, records, owners)
    if (
      result &&
      ['object', 'function'].includes(typeof result) &&
      typeof Reflect.get(result as object, 'then') === 'function'
    )
      void Promise.resolve(result).catch(() => {})
    if (
      result !== undefined ||
      JSON.stringify(snapshot) !== before ||
      records.size !== entries.length ||
      [...records].some(([id, row], index) => id !== entries[index]![0] || row !== entries[index]![1]) ||
      owners.size !== ownerEntries.length ||
      [...owners].some(([id, row], index) => id !== ownerEntries[index]![0] || row !== ownerEntries[index]![1])
    )
      throw new Error('Original item grid validation must be synchronous and read only')
  }
  /** Arrangement changes icons only. The saved owner list/order, parents,
   * source capabilities, equipment and Gold locations are not changed here. */
  stageInventoryLocations(
    ownerId: string,
    rows: readonly { readonly id: string; readonly inventoryLocation: number }[],
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      ownerId = ownerId === this.actor.id ? this.actor.sourcePath : ownerId
      if (
        !this.originalItemGridReview ||
        typeof ownerId !== 'string' ||
        !Array.isArray(rows) ||
        rows.length > MAX_ITEMS
      )
        throw new Error('Original item grid staging is unavailable')
      const candidate = this.candidate(draft),
        owner = candidate.snapshot.owners.find(row => row.id === ownerId),
        holder = this.owners.get(ownerId),
        ids = new Set<string>()
      if (!owner || !holder) throw new Error('Unknown original item grid owner')
      for (const row of rows) {
        if (!exactKeys(row, ['id', 'inventoryLocation']) || typeof row.id !== 'string' || ids.has(row.id))
          throw new Error('Invalid original item grid batch')
        ids.add(row.id)
        const record = candidate.records.get(row.id),
          item = candidate.snapshot.items.find(item => item.id === row.id)
        if (
          record?.originalItemGrid === undefined ||
          record.type === 'Gold' ||
          !item ||
          item.parent !== ownerId ||
          owner.items.filter(entry => entry.id === row.id).length !== 1 ||
          candidate.removed.has(row.id) ||
          candidate.snapshot.destroyed.some(item => item.id === row.id)
        )
          throw new Error('Unreviewed or unowned original grid item')
        if (!this.nativeRecord(record) && this.#sourceEquipmentRecord(record))
          throw new Error('Source equipment locations require the genuine native equipment continuation')
        this.itemInventoryLocationForIdentity(record.entity)
        this.checkOriginalItemLocation(row.inventoryLocation, record.originalItemGrid, holder.entity.base.type, false)
        item.inventoryLocation = row.inventoryLocation
      }
    })
  }
  isIdentified(id: string, draft?: ScriptTransactionDraft): boolean {
    const candidate = draft ? this.candidates.get(draft) : undefined,
      record = (candidate?.records ?? this.items).get(id)
    if (!record?.identification) throw new Error('Unreviewed item identification')
    this.itemFlagsForIdentity(record.entity)
    const row = candidate?.snapshot.items.find(item => item.id === id)
    return row?.identified ?? this.identifiedItems.get(id) ?? record.identification.initiallyIdentified
  }
  identifyItems(ids: readonly string[], draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      if (!Array.isArray(ids) || ids.length > MAX_ITEMS || new Set(ids).size !== ids.length)
        throw new Error('Invalid identify-all selection')
      const candidate = this.candidate(draft)
      for (const id of ids) {
        const record = candidate.records.get(id),
          row = candidate.snapshot.items.find(item => item.id === id)
        if (!record?.identification || !row || candidate.snapshot.destroyed.some(item => item.id === id))
          throw new Error('Unreviewed or destroyed identify-all item')
        this.itemFlagsForIdentity(record.entity)
        row.identified = true
      }
    })
  }
  constructor(
    map: AuthorityMap,
    actor: ActorEntity,
    {
      canTakeFrom = () => false,
      containerPolicy,
      canAccessContainer,
      getCarryCapacity,
      equipmentItems,
      isEquipped,
      inventorySources = new Map(),
      reviewedCarriedArmor = [],
      reviewedUnlistedItems = [],
      reviewedGroundEquipment = [],
      prepareGroundReferences,
    }: OwnershipOptions = {},
  ) {
    this.prepareGroundReferences = prepareGroundReferences
    this.bindingMap = map
    this.actor = actor
    this.getCarryCapacity = getCarryCapacity
    this.equipmentItems = new Set(equipmentItems)
    this.#reviewedGroundEquipment = new WeakSet(reviewedGroundEquipment)
    this.isEquipped = isEquipped || (() => false)
    // Structural content eligibility never depends on current possession.
    // Actual commands separately recheck access, including a currently held key.
    this.containerPolicy =
      containerPolicy ||
      (entity =>
        canTakeFrom(entity)
          ? { locked: false }
          : error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers'))
    this.canTakeFrom = entity => !this.containerPolicy(entity).code
    this.canAccessContainer = canAccessContainer || (entity => this.containerPolicy(entity))
    this.owners = new Map()
    this.items = new Map()
    this.invalidBaseline = false
    this.quarantinedItems = this.captureUnlistedItems(reviewedUnlistedItems)
    const sources = new Map(inventorySources)
    for (const [id, source] of sources)
      if (typeof id !== 'string' || !id || !integer(source) || source < 1 || source > 0x7fffffff)
        throw new Error('Invalid reviewed inventory source')
    for (const entity of entitiesOf(map)) {
      const component = componentOf(entity)
      // Absent recovered metadata remains unknown, particularly the original
      // controlled actor. Never turn an omitted field into an empty inventory.
      if (!component || !Object.hasOwn(component, 'inventory')) continue
      const inventorySource = sources.get(entity.sourcePath) ?? 0
      const validated = validateOwnership(map, entity, 'UNSUPPORTED_CONTAINER', inventorySource, this.quarantinedItems)
      if (validated.code !== undefined || this.owners.has(entity.sourcePath)) {
        this.invalidBaseline = true
        continue
      }
      const policy = entity.base.type === 'Container' ? this.containerPolicy(entity) : null
      const usableContainer = !!policy && !policy.code && !policy.locked
      sources.delete(entity.sourcePath)
      this.owners.set(entity.sourcePath, {
        initialMap: entity.map,
        entity,
        component,
        entries: copyEntries(component.inventory),
        usableContainer,
        inventorySource,
        ...(policy && !policy.code && policy.locked ? { lockedKeyId: policy.keyId } : {}),
      })
      for (const row of validated.items) {
        const item = entitiesOf(map).find(candidate => candidate.sourcePath === row.id) as ItemEntity
        if (this.items.has(row.id)) {
          this.invalidBaseline = true
          continue
        }
        const record: ItemRecord = {
          initialMap: item.map,
          entity: item,
          initialOwner: entity.sourcePath,
          initialSlot: row.slot,
          type: row.type,
          prototypeId: row.prototypeId,
          invLocation: item.item.invLocation,
          initialLocation: item.base.location ? position(item) : null,
          identity: this.itemIdentity(item),
          ...(row.type === 'Key' ? { keyComponent: item.key } : {}),
          ...(Object.hasOwn(row, 'quantity') ? { quantity: row.quantity } : {}),
        }
        equipmentApply(equipmentWeakSet, this.#npcPickupInitialRecords, [item, record])
        this.items.set(row.id, record)
      }
    }
    if (sources.size) throw new Error('Reviewed inventory source owner is absent or inconsistent')
    // Parentless items require authored ground support or a reviewed source
    // equipment allocation. Omitted original ownership does not grant pickup.
    for (const entity of entitiesOf(map)) {
      if (
        !entity.item ||
        !Object.hasOwn(entity.item, 'parent') ||
        entity.item.parent !== null ||
        entity.base.flags.has('Inventory') ||
        !this.groundSupported(entity)
      )
        continue
      if (
        !entity.sourcePath ||
        this.items.has(entity.sourcePath) ||
        !Number.isSafeInteger(entity.base.prototype) ||
        entity.base.prototype < 1 ||
        !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false)
      ) {
        this.invalidBaseline = true
        continue
      }
      const record: ItemRecord = {
        initialMap: entity.map,
        entity: entity as ItemEntity,
        initialOwner: null,
        initialSlot: null,
        type: entity.base.type,
        prototypeId: entity.base.prototype,
        invLocation: entity.item.invLocation,
        initialLocation: position(entity),
        identity: this.itemIdentity(entity as ItemEntity),
      }
      equipmentApply(equipmentWeakSet, this.#npcPickupInitialRecords, [entity, record])
      this.items.set(entity.sourcePath, record)
    }
    const actorKnown = actor.sourcePath === '16086.json' && this.owners.has(actor.sourcePath)
    const initialActor = actorKnown
      ? validateOwnership(map, actor, 'UNSUPPORTED_CONTAINER', 0, this.quarantinedItems)
      : null
    this.standaloneKeys = !!initialActor && initialActor.code === undefined && !hasKeyRing(initialActor.items)
    // Fixed point over INITIAL reciprocal ownership only. Initially held keys
    // and keys from unlocked supported containers can admit reviewed locked
    // containers, whose keys may admit later ones. A key behind its own lock or
    // a disconnected cycle never bootstraps itself into the movable universe.
    if (this.standaloneKeys) {
      const attainable = new Set<number>()
      const collect = (ownerId: string) => {
        for (const record of this.items.values()) {
          if (record.initialOwner === ownerId && this.keySupported(record.entity))
            attainable.add(record.entity.key!.keyId)
        }
      }
      collect(actor.sourcePath)
      for (const [id, owner] of this.owners) if (owner.usableContainer) collect(id)
      let changed
      do {
        changed = false
        for (const [id, owner] of this.owners) {
          if (
            !owner.usableContainer &&
            validKeyId(owner.lockedKeyId) &&
            [...attainable].some(keyId => keyMatchesLock(keyId, owner.lockedKeyId))
          ) {
            owner.usableContainer = true
            collect(id)
            changed = true
          }
        }
      } while (changed)
    }
    this.movableCount = 0
    for (const record of this.items.values()) {
      record.baseComponent = record.entity.base
      record.itemComponent = record.entity.item
      record.initialBaseFlags = [...record.entity.base.flags]
      record.initialOffset = record.entity.base.offset
        ? { x: record.entity.base.offset.x, y: record.entity.base.offset.y }
        : undefined
      // Capture before the progression service is bound; enforce this separate
      // identity only when a supported live/saved capacity is supplied.
      record.weightIdentity = weightIdentity(record.entity)
      record.movable =
        actorKnown &&
        (this.genericSupported(record.entity) ||
          this.equipmentSupported(record.entity) ||
          (this.standaloneKeys && this.keySupported(record.entity))) &&
        (record.initialOwner === actor.sourcePath ||
          this.owners.get(record.initialOwner!)?.usableContainer === true ||
          record.initialOwner === null)
      record.groundCapable = this.groundSupported(record.entity)
      if (record.groundCapable) {
        record.visualComponent = record.entity.visual
        record.itemComponent = record.entity.item
        record.entity.ground = record.initialOwner === null
        this.nativeItemPoses.set(record.entity.sourcePath, this.birthNativePose(record))
      }
      if (record.movable) this.movableCount++
      this.fixedItems.set(record.entity.sourcePath, record)
      if (record.type === 'Ammo') {
        const field = initialAmmoField(record.entity, 'ammo'),
          ammo = field?.value,
          subtype = ammo && typeof ammo === 'object' ? initialAmmoField(ammo, 'type') : null
        const id = initialAmmoField(record.entity, 'sourcePath')
        if (ammo && typeof ammo === 'object' && subtype && typeof id?.value === 'string')
          equipmentApply(equipmentWeakSet, this.#initialAmmoItems, [
            record.entity,
            {
              record,
              id: id.value,
              prototypeId: record.prototypeId,
              base: record.baseComponent!,
              item: record.itemComponent!,
              ammo,
              quantity: record.quantity,
              subtype,
            },
          ])
      }
    }
    if (!Array.isArray(reviewedCarriedArmor)) throw new Error('Invalid reviewed carried Armor profiles')
    for (const profile of reviewedCarriedArmor) this.bindCarriedArmor(profile)
    for (const [id, owner] of this.owners) {
      this.fixedOwners.set(id, owner)
      const baseField = initialAmmoField(owner.entity, 'base'),
        base = baseField?.value,
        type = base && typeof base === 'object' ? initialAmmoField(base, 'type') : null,
        prototype = base && typeof base === 'object' ? initialAmmoField(base, 'prototype') : null
      if (
        base &&
        typeof base === 'object' &&
        (type?.value === 'Pc' || type?.value === 'Npc') &&
        typeof prototype?.value === 'number'
      ) {
        const caches = initialAmmoCaches(owner.component),
          path = initialAmmoField(owner.entity, 'sourcePath')
        if (caches && typeof path?.value === 'string')
          equipmentApply(equipmentWeakSet, this.#initialAmmoOwners, [
            owner.entity,
            {
              record: owner,
              id: path.value,
              base,
              component: owner.component,
              type: type.value,
              prototypeId: prototype.value,
              caches,
            },
          ])
      }
      this.ownerInventoryProjections.set(id, {
        inventory: owner.component.inventory,
        projection: ownerSourceProjection(owner.entries),
      })
    }
    ownershipBindings.set(this, { map, actor })
    this.#npcPickupNativeBinding = {
      map,
      actor,
      items: this.items,
      nativeRecords: this.nativeItemRecords,
      initialRecords: this.#npcPickupInitialRecords,
    }
  }

  private captureUnlistedItems(
    input: readonly ReviewedUnlistedInventoryItem[],
  ): readonly ReviewedUnlistedInventoryItem[] {
    if (!Array.isArray(input) || input.length > 4096) throw new Error('Invalid reviewed unlisted inventory profiles')
    const profiles = input.map(profile => ({
      entity: profile?.entity,
      owner: profile?.owner,
      review: profile?.review?.bind(profile),
    }))
    const ids = new Set<string>(),
      result: ReviewedUnlistedInventoryItem[] = []
    for (const profile of profiles) {
      const { entity, owner, review } = profile,
        component = owner && componentOf(owner)
      if (
        !entity?.item ||
        !owner ||
        !component ||
        typeof review !== 'function' ||
        ids.has(entity.sourcePath) ||
        validateOwnership(this.bindingMap, owner, 'UNSUPPORTED_CONTAINER', component.inventorySource, profiles).code
      )
        throw new Error('Unlisted inventory source review failed')
      ids.add(entity.sourcePath)
      const id = entity.id,
        sourcePath = entity.sourcePath,
        map = entity.map,
        manager = map.entityManager,
        base = entity.base,
        item = entity.item,
        visual = entity.visual,
        prototype = Reflect.get(entity, 'prototype'),
        ownerBase = owner.base,
        ownerId = owner.sourcePath,
        ownerRuntimeId = owner.id,
        location = base.location,
        at = position(entity),
        offset = base.offset,
        offsets = offset ? [offset.x, offset.y] : null,
        baseFlags = base.flags,
        itemFlags = item.flags,
        flagContents = JSON.stringify([[...baseFlags], [...itemFlags]]),
        identity = this.itemIdentity(entity),
        weight = weightIdentity(entity),
        parent = Object.getOwnPropertyDescriptor(item, 'parent'),
        invLocation = Object.getOwnPropertyDescriptor(item, 'invLocation'),
        tileLookup = map.getTile,
        tile = tileLookup.call(map, ...at),
        initialBucket = tile?.[base.type],
        tileEntry =
          initialBucket && typeof initialBucket === 'object'
            ? Object.getOwnPropertyDescriptor(initialBucket, id)
            : undefined
      const sectorLookup: unknown = Reflect.get(map, 'getSectorFromLocation')
      const initialSector =
        typeof sectorLookup === 'function'
          ? (Reflect.apply(sectorLookup, map, [location]) as { entities?: Map<string, AuthorityEntity> } | undefined)
          : undefined
      const sectorMember = initialSector?.entities?.get(id)
      const names = [
        'base',
        'item',
        'visual',
        'weapon',
        'armor',
        'ammo',
        'gold',
        'food',
        'scroll',
        'spell',
        'key',
        'generic',
        'written',
        'keyRing',
      ]
      const components = names
        .filter(name => Reflect.get(entity, name) !== undefined)
        .map(name => {
          const value = Reflect.get(entity, name),
            inherited = Reflect.get(value, '_prototype')
          const shape = {
            ...((inherited && Reflect.get(inherited, '_originalData')) || {}),
            ...(Reflect.get(value, '_originalData') || value),
          }
          return { name, value, shape, source: JSON.stringify(retainedSourceValue(value, shape)) }
        })
      const check = (census?: OwnershipValidationCensus, sourceReview = true) => {
        if (
          entity.id !== id ||
          entity.sourcePath !== sourcePath ||
          entity.map !== map ||
          map.entityManager !== manager ||
          manager.entities.get(id) !== entity ||
          entity.base !== base ||
          entity.item !== item ||
          entity.visual !== visual ||
          Reflect.get(entity, 'prototype') !== prototype ||
          owner.id !== ownerRuntimeId ||
          owner.sourcePath !== ownerId ||
          owner.base !== ownerBase ||
          componentOf(owner) !== component ||
          owner.map.entityManager.entities.get(owner.id) !== owner ||
          !sameAuthorityWorld(this.bindingMap, owner.map) ||
          !sameAuthorityWorld(this.bindingMap, map) ||
          base.location !== location ||
          !same(position(entity), at) ||
          base.offset !== offset ||
          (offset && (offset.x !== offsets![0] || offset.y !== offsets![1])) ||
          base.flags !== baseFlags ||
          item.flags !== itemFlags ||
          JSON.stringify([[...baseFlags], [...itemFlags]]) !== flagContents ||
          this.itemIdentity(entity) !== identity ||
          weightIdentity(entity) !== weight ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'parent'), parent) ||
          components.some(
            row =>
              Reflect.get(entity, row.name) !== row.value ||
              JSON.stringify(retainedSourceValue(row.value, row.shape)) !== row.source,
          ) ||
          !sameDescriptor(Object.getOwnPropertyDescriptor(item, 'invLocation'), invLocation) ||
          item.parent !== ownerId ||
          (census
            ? census.claims.has(sourcePath)
            : readCarryingRoster(this.bindingMap, this.#quarantineCarryingRoster).entities.some(candidate =>
                componentOf(candidate)?.inventory?.some(row => row.id === sourcePath),
              )) ||
          map.getTile !== tileLookup ||
          tileLookup.call(map, ...at) !== tile ||
          Reflect.get(map, 'getSectorFromLocation') !== sectorLookup
        )
          throw new Error('Quarantined source inventory changed')
        const bucket = tile?.[base.type],
          currentEntry = bucket && typeof bucket === 'object' ? Object.getOwnPropertyDescriptor(bucket, id) : undefined
        if (
          !sameDescriptor(currentEntry, tileEntry) ||
          (initialSector &&
            (typeof sectorLookup !== 'function' ||
              Reflect.apply(sectorLookup, map, [location]) !== initialSector ||
              initialSector.entities?.get(id) !== sectorMember)) ||
          (sourceReview && review() !== true)
        )
          throw new Error('Quarantined source inventory registration/review changed')
      }
      check()
      const captured = Object.freeze({
        entity,
        owner,
        review: () => {
          check()
          return true
        },
      })
      this.quarantineCensusReviews.set(captured, (census, sourceReview) => check(census, sourceReview))
      result.push(captured)
    }
    return Object.freeze(result)
  }

  /** Construct an ownership candidate without registering objects or changing
   * the live ledger. The enclosing copy participant owns ECS/spatial admission.
   * Existing retained records keep their first baseline across rewinds. */
  prepareGeneratedUniverse(
    groups: readonly GeneratedOwnershipGroup[],
    entityRegistry: ReadonlyMap<string, AuthorityEntity> = this.bindingMap.entityManager.entities,
  ): GeneratedOwnershipUniverse {
    this.validateCurrent()
    if (
      !Array.isArray(groups) ||
      groups.length > 4096 ||
      (!(entityRegistry instanceof Map) && readOwnedRegistryGenerationMetadata(entityRegistry) === null)
    )
      throw new Error('Invalid generated ownership catalogue')
    for (const [id, entity] of this.bindingMap.entityManager.entities)
      if (entityRegistry.get(id) !== entity)
        throw new Error('Generated candidate replaced an existing canonical entity')
    const retained = new Map<string, GeneratedOwnerRecord>(),
      active = new Set<string>(),
      newAmmoInputs = new Map<ItemRecord, GeneratedOwnershipGroup>()
    const owners = new Map([
        ...this.fixedOwners,
        ...[...this.owners].filter(([, owner]) => this.nativeContainerRecords.get(owner.entity) === owner),
      ]),
      records = new Map([...this.items].filter(([, row]) => !row.generatedOwner))
    const occupied = new Set([...this.fixedOwners.keys(), ...this.fixedItems.keys()])
    for (const input of [...groups]) {
      if (
        !input ||
        typeof input.active !== 'boolean' ||
        typeof input.review !== 'function' ||
        !Array.isArray(input.items)
      )
        throw new Error('Invalid generated ownership group')
      const construction = this.#ammoPhysicalOwner ? readAmmoGeneratedConstruction(input, this) : null
      if ((this.#ammoPhysicalOwner && !construction) || (!construction && input.items.length !== 7))
        throw new Error('Generated Ammo ownership requires the actual copy producer construction')
      const entity = input.owner,
        id = entity?.sourcePath
      if (typeof id !== 'string' || !id || entity.id !== id || retained.has(id) || occupied.has(id))
        throw new Error('Generated owner identity collision')
      const previous = this.generatedGroups.get(id)
      let group: GeneratedOwnerRecord
      if (previous) {
        if (
          previous.owner.entity !== entity ||
          input.items.some((item: ItemEntity, index: number) => item !== [...previous.items.values()][index]?.entity)
        )
          throw new Error('Retained generated ownership identity changed')
        group = previous
      } else group = this.captureGeneratedGroup(input, construction)
      if (!previous && construction)
        for (const record of group.items.values())
          if (this.#ammoPhysicalRecord(record)) newAmmoInputs.set(record, input)
      group.identity()
      if (input.review() !== true || group.review() !== true)
        throw new Error('Generated ownership source review failed')
      retained.set(id, group)
      occupied.add(id)
      for (const [itemId, record] of group.items) {
        if (occupied.has(itemId)) throw new Error('Generated item identity collision')
        occupied.add(itemId)
        if (entityRegistry.get(record.entity.id) !== record.entity)
          throw new Error('Generated item is absent from the candidate registry')
      }
      if (entityRegistry.get(entity.id) !== entity)
        throw new Error('Generated owner is absent from the candidate registry')
      if (input.active) {
        active.add(id)
        owners.set(id, group.owner)
        for (const [itemId, record] of group.items) records.set(itemId, record)
      }
    }
    if ([...this.generatedGroups.keys()].some(id => !retained.has(id)))
      throw new Error('Retained generated ownership group was omitted')
    const registryRows = [...entityRegistry],
      ownerRows = [...owners],
      itemRows = [...records],
      groupRows = [...retained],
      activeRows = [...active]
    const sameMap = <K, V>(value: ReadonlyMap<K, V>, rows: readonly (readonly [K, V])[]) =>
      value.size === rows.length &&
      [...value].every(([key, row], index) => key === rows[index]![0] && row === rows[index]![1])
    const check = () => {
      if (
        !sameMap(entityRegistry, registryRows) ||
        !sameMap(owners, ownerRows) ||
        !sameMap(records, itemRows) ||
        !sameMap(retained, groupRows) ||
        active.size !== activeRows.length ||
        [...active].some((id, index) => id !== activeRows[index])
      )
        throw new Error('Generated ownership candidate was superseded')
      for (const group of retained.values()) {
        group.identity()
        if (group.review() !== true) throw new Error('Generated ownership source review failed')
      }
    }
    const generated = Object.freeze({})
    this.generatedUniverses.set(generated, {
      groups: retained,
      active,
      registry: entityRegistry,
      records,
      owners,
      newAmmoInputs,
      check,
    })
    const initialSnapshot = this.rawSnapshot()
    initialSnapshot.owners = initialSnapshot.owners.filter(row => owners.has(row.id))
    initialSnapshot.items = initialSnapshot.items.filter(row => records.has(row.id))
    initialSnapshot.destroyed = initialSnapshot.destroyed.filter(row => records.has(row.id))
    for (const id of active) {
      const group = retained.get(id)!
      if (!this.activeGenerated.has(id)) {
        initialSnapshot.owners.push({
          id,
          inventoryIndex: group.owner.entries.length,
          items: copyEntries(group.owner.entries),
        })
        for (const [itemId, record] of group.items)
          initialSnapshot.items.push({
            id: itemId,
            parent: id,
            groundLocation: null,
            ...(this.multipleMaps ? { groundMapId: null } : {}),
            ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
            ...(record.originalItemGrid !== undefined ? { inventoryLocation: record.originalItemGrid } : {}),
            ...(this.hasItemPose(record) ? { nativePose: this.birthNativePose(record) } : {}),
          })
      }
    }
    initialSnapshot.owners.sort((a, b) => a.id.localeCompare(b.id))
    initialSnapshot.items.sort((a, b) => a.id.localeCompare(b.id))
    const allRetained = new Map(records)
    for (const group of retained.values()) for (const [id, record] of group.items) allRetained.set(id, record)
    return { records, retained: allRetained, owners, generated, initialSnapshot }
  }

  /** Read-only handoff eligibility for the actual copy producer. Only a new
   * privately reviewed group and its genuine Ammo physical record qualify;
   * retained reactivation and structural/caller-supplied groups never do. */
  static readGeneratedAmmoPlacement(
    owner: InventoryOwnership,
    universe: GeneratedOwnershipUniverse,
    entity: AuthorityEntity,
  ): boolean {
    if (!ownershipBindings.has(owner)) throw new Error('Genuine Inventory ownership required')
    const proof = owner.generatedUniverses.get(universe.generated)
    if (!proof || universe.records !== proof.records || universe.owners !== proof.owners)
      throw new Error('Unreviewed generated Ammo placement universe')
    proof.check()
    const record = [...proof.newAmmoInputs.keys()].find(row => row.entity === entity)
    if (!record) return false
    if (
      !record.generatedOwner ||
      proof.groups.get(record.generatedOwner)?.items.get(entity.sourcePath) !== record ||
      proof.registry.get(entity.id) !== entity ||
      owner.items.has(entity.sourcePath) ||
      !owner.#ammoPhysicalRecord(record)
    )
      throw new Error('Generated Ammo placement role changed')
    proof.check()
    return true
  }

  /** Failed, never-published graphs return their actors to Manager pools. Only
   * a different genuine allocation may retire their paired source profiles;
   * a changed identity in the same allocation is always a hard failure. */
  #prepareGeneratedItemSourceEnrollment(entity: ItemEntity): void {
    const before = equipmentApply(equipmentWeakGet, this.#generatedItemSourceAllocations, [entity]) as
        | GeneratedItemSourceAllocation
        | undefined,
      actor = entity as unknown as Entity,
      manager = actor.manager
    // Structural fixtures keep their existing source validation. They cannot
    // retire a profile through this native allocation lifetime path.
    if (!before && !(manager instanceof Manager)) return
    if (
      !(manager instanceof Manager) ||
      entity.map.entityManager !== manager ||
      this.bindingMap.entityManager !== manager ||
      (before && before.manager !== manager)
    )
      throw new Error('Generated item source Manager changed')
    const same = (value: GeneratedItemSourceAllocation) =>
      entity.id === value.id &&
      entity.sourcePath === value.sourcePath &&
      entity.map === value.map &&
      entity.base === value.base &&
      entity.item === value.item &&
      entity.base.prototype === value.prototype &&
      entity.item.flags === value.flags
    if (before) {
      let current = true
      try {
        generatedSourceAssert(manager, before.stamp, actor)
      } catch {
        current = false
      }
      if (current) {
        if (!same(before)) throw new Error('Generated item source allocation identity changed')
        return
      }
    }
    // Capture a current private token before deleting any old metadata. A
    // disposed actor that has not been allocated again cannot enter here.
    const stamp = generatedSourceCapture(manager, actor),
      next: GeneratedItemSourceAllocation = {
        manager,
        stamp,
        id: entity.id,
        sourcePath: entity.sourcePath,
        map: entity.map,
        base: entity.base,
        item: entity.item,
        prototype: entity.base.prototype,
        flags: entity.item.flags,
      }
    try {
      if (before) {
        let retained =
          !!equipmentApply(equipmentWeakGet, this.nativeItemRecords, [entity]) ||
          !!equipmentApply(equipmentWeakGet, this.nativeContainerRecords, [entity])
        const item = (record: ItemRecord) => {
            if (record.entity === entity) retained = true
          },
          owner = (record: OwnerRecord) => {
            if (record.entity === entity) retained = true
          }
        equipmentApply(equipmentMapEach, this.items, [item])
        equipmentApply(equipmentMapEach, this.fixedItems, [item])
        equipmentApply(equipmentMapEach, this.owners, [owner])
        equipmentApply(equipmentMapEach, this.fixedOwners, [owner])
        equipmentApply(equipmentMapEach, this.retainedContainers, [owner])
        equipmentApply(equipmentMapEach, this.generatedGroups, [
          (group: GeneratedOwnerRecord) => {
            owner(group.owner)
            equipmentApply(equipmentMapEach, group.items, [item])
          },
        ])
        if (
          registryMapGet(before.map.entityManager.entities, before.id) === entity ||
          registryMapGet(manager.entities, next.id) === entity ||
          retained
        )
          throw new Error('Live generated item source allocation identity changed')
        let expired = false
        try {
          generatedSourceAssert(manager, before.stamp, actor)
        } catch {
          expired = true
        }
        if (!expired) throw new Error('Generated item source allocation is not retired')
      }
      generatedSourceAssert(manager, stamp, actor)
      if (!same(next)) throw new Error('Generated item source allocation changed during enrollment')
      if (before) {
        this.#ammoPhysicalRecords.delete(entity)
        equipmentApply(generatedSourceWeakDelete, this.originalItemGridProfiles, [entity])
        equipmentApply(generatedSourceWeakDelete, this.identificationProfiles, [entity])
        equipmentApply(generatedSourceWeakDelete, this.identificationFlagObjects, [entity])
        equipmentApply(generatedSourceWeakDelete, this.identificationIdentities, [entity])
      }
      equipmentApply(equipmentWeakSet, this.#generatedItemSourceAllocations, [entity, next])
    } catch (error) {
      generatedSourceDispose(manager, stamp)
      throw error
    }
    if (before) generatedSourceDispose(manager, before.stamp)
  }

  private captureGeneratedGroup(
    input: GeneratedOwnershipGroup,
    construction: AmmoGeneratedConstruction | null = null,
  ): GeneratedOwnerRecord {
    const entity = input.owner,
      component = entity.critter,
      base = entity.base,
      npc = entity.npc,
      id = entity.sourcePath
    const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
      expectedCount = construction?.children.length ?? 7,
      prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
    if (
      base.type !== 'Npc' ||
      base.prototype !== 17139 ||
      !component ||
      !npc ||
      entity.item ||
      !Object.hasOwn(component, 'inventory') ||
      component.inventorySource !== 0 ||
      component.inventoryIndex !== expectedCount ||
      !Array.isArray(component.inventory) ||
      component.inventory.length !== expectedCount ||
      !base.flags.has('Dynamic') ||
      base.flags.hasAny(['Inventory', 'Off', 'Destroyed', 'Invulnerable']) ||
      !npc.flags?.has('Generated') ||
      component.progressionSupported !== undefined ||
      component.equipmentSupported !== undefined ||
      component.combatSupported !== undefined
    )
      throw new Error('Unsupported generated ownership source')
    if (construction) {
      if (
        construction.owner !== entity ||
        construction.ownerMap !== entity.map ||
        expectedCount < 6 ||
        expectedCount > 7 ||
        input.items.length !== expectedCount
      )
        throw new Error('Copied membership differs from actual construction')
      const slots = new Set<number>()
      for (let slot = 0; slot < expectedCount; slot++) {
        const row = construction.children[slot]!,
          sourceSlot = row.sourceSlot
        if (
          row.slot !== slot ||
          row.entity !== input.items[slot] ||
          row.constructionMap !== row.entity.map ||
          !integer(sourceSlot) ||
          sourceSlot < 0 ||
          sourceSlot > 6 ||
          slots.has(sourceSlot)
        )
          throw new Error('Copied source slot is duplicate or foreign')
        slots.add(sourceSlot)
      }
      for (let slot = 0; slot < 6; slot++)
        if (!slots.has(slot)) throw new Error('Original non-Ammo child cannot be omitted')
    }
    const items = new Map<string, ItemRecord>(),
      itemChecks: (() => void)[] = []
    for (const [slot, item] of input.items.entries()) {
      const itemId = item?.sourcePath,
        entry = component.inventory[slot],
        sourceSlot = construction?.children[slot]?.sourceSlot ?? slot
      if (
        !item ||
        typeof itemId !== 'string' ||
        !itemId ||
        item.id !== itemId ||
        items.has(itemId) ||
        !exactKeys(entry, ['id', 'slot']) ||
        entry.id !== itemId ||
        entry.slot !== slot ||
        item.base.type !== kinds[sourceSlot] ||
        item.base.prototype !== prototypes[sourceSlot] ||
        !item.item ||
        item.gold ||
        componentOf(item) ||
        !Object.hasOwn(item.item, 'parent') ||
        item.item.parent !== id ||
        !integer(item.item.invLocation) ||
        item.item.invLocation < 0 ||
        !item.base.flags.has('Inventory') ||
        !item.base.flags.has('Dynamic') ||
        item.base.flags.hasAny(['Off', 'Destroyed']) ||
        item.item.groundTransferSupported !== undefined ||
        !sameAuthorityWorld(this.bindingMap, item.map) ||
        !validPosition(position(item)) ||
        !item.map.getTile(...position(item)) ||
        item.base.location.x < 0 ||
        item.base.location.y < 0 ||
        item.base.location.x >= item.map.width * 64 ||
        item.base.location.y >= item.map.height * 64 ||
        (item.base.offset && (!integer(item.base.offset.x) || !integer(item.base.offset.y))) ||
        (item.base.type === 'Ammo' && (!integer(item.ammo?.quantity) || item.ammo.quantity < 0))
      )
        throw new Error('Invalid generated source child')
      this.#prepareGeneratedItemSourceEnrollment(item)
      const ammoPhysical =
        item.base.type === 'Ammo' && this.ammoReview?.(item) === true ? this.#prepareAmmoPhysical(item) : null
      const identification = this.enrollIdentification(item),
        originalItemGrid = this.enrollOriginalItemGrid(item)
      const record: ItemRecord = {
        initialMap: item.map,
        entity: item,
        initialOwner: id,
        initialSlot: slot,
        type: item.base.type,
        prototypeId: item.base.prototype,
        invLocation: item.item.invLocation,
        initialLocation: position(item),
        identity: this.itemIdentity(item),
        weightIdentity: weightIdentity(item),
        ...(item.base.type === 'Ammo' ? { quantity: item.ammo!.quantity } : {}),
        ...(ammoPhysical ? { mutableAmmo: true, ammoComponent: item.ammo, visualComponent: item.visual } : {}),
        movable: false,
        groundCapable: !!ammoPhysical,
        baseComponent: item.base,
        itemComponent: item.item,
        initialBaseFlags: [...item.base.flags],
        initialOffset: item.base.offset ? { x: item.base.offset.x, y: item.base.offset.y } : undefined,
        generatedOwner: id,
        ...(identification ? { identification } : {}),
        ...(originalItemGrid !== undefined ? { originalItemGrid } : {}),
      }
      const location = item.base.location,
        offset = item.base.offset
      itemChecks.push(() => {
        const ownedAmmo = this.#ammoPhysicalRecord(record)
        if (
          item.id !== itemId ||
          item.sourcePath !== itemId ||
          item.base !== record.baseComponent ||
          item.item !== record.itemComponent ||
          (!ownedAmmo &&
            (item.base.location !== location ||
              item.base.offset !== offset ||
              item.map !== record.initialMap ||
              !same(position(item), record.initialLocation!) ||
              (offset && (offset.x !== record.initialOffset!.x || offset.y !== record.initialOffset!.y)))) ||
          (ownedAmmo
            ? this.itemIdentity(item, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! })
            : this.itemIdentity(item)) !== record.identity ||
          weightIdentity(item) !== record.weightIdentity ||
          item.gold ||
          componentOf(item)
        )
          throw new Error('Generated source child identity changed')
      })
      Object.freeze(record.initialLocation)
      Object.freeze(record.initialBaseFlags)
      Object.freeze(record.initialOffset)
      items.set(itemId, Object.freeze(record))
      if (ammoPhysical) this.#ammoPhysicalRecords.set(item, record)
    }
    if (construction) {
      const closed = readAmmoGeneratedConstruction(input, this)
      if (
        !closed ||
        closed.owner !== construction.owner ||
        closed.ownerRaw !== construction.ownerRaw ||
        closed.ownerMap !== construction.ownerMap ||
        closed.children.length !== construction.children.length
      )
        throw new Error('Copied construction changed during item capture')
      for (let slot = 0; slot < closed.children.length; slot++) {
        const before = construction.children[slot]!,
          after = closed.children[slot]!
        if (
          after.entity !== before.entity ||
          after.sourceId !== before.sourceId ||
          after.sourceSlot !== before.sourceSlot ||
          after.slot !== before.slot ||
          after.constructionRaw !== before.constructionRaw ||
          after.constructionMap !== before.constructionMap
        )
          throw new Error('Copied child construction changed during item capture')
      }
    }
    const owner: OwnerRecord = {
      initialMap: entity.map,
      entity,
      component,
      entries: copyEntries(component.inventory),
      usableContainer: false,
      inventorySource: 0,
    }
    const review = input.review.bind(input)
    const identity = () => {
      if (
        entity.id !== id ||
        entity.sourcePath !== id ||
        entity.base !== base ||
        base.type !== 'Npc' ||
        base.prototype !== 17139 ||
        entity.critter !== component ||
        entity.npc !== npc ||
        entity.item ||
        component.inventorySource !== 0 ||
        !sameAuthorityWorld(this.bindingMap, entity.map) ||
        component.progressionSupported !== undefined ||
        component.equipmentSupported !== undefined ||
        component.combatSupported !== undefined
      )
        throw new Error('Generated owner identity changed')
      for (const check of itemChecks) check()
    }
    for (const entry of owner.entries) Object.freeze(entry)
    Object.freeze(owner.entries)
    Object.freeze(owner)
    const result = Object.freeze({ owner, items, identity, review })
    if (equipmentGeneratedInputCurrent(input, this))
      equipmentApply(equipmentWeakSet, this.#equipmentGeneratedInputs, [result, input])
    return result
  }

  private bindCarriedArmor(profile: ReviewedCarriedArmor): void {
    const invalid: () => never = () => {
      throw new Error('Unsupported or changed reviewed carried Armor')
    }
    if (
      !profile ||
      typeof profile.id !== 'string' ||
      !profile.id ||
      this.carriedArmor.has(profile.id) ||
      typeof profile.review !== 'function'
    )
      invalid()
    const id = profile.id,
      source = profile.source,
      fields = source?.fields,
      record = this.items.get(id),
      entity = record?.entity
    if (
      !source ||
      !Object.isFrozen(source) ||
      !fields ||
      !Object.isFrozen(fields) ||
      source.format !== 'openarcanum-original-starting-clothing' ||
      source.version !== 1 ||
      ![8069, 8130].includes(source.prototypeId) ||
      source.basicPrototypeId !== source.prototypeId - 20 ||
      !/^[a-f0-9]{64}$/.test(source.sourceSha256) ||
      fields.DESCRIPTION !== source.basicPrototypeId ||
      fields.ARMOR_FLAGS !== (source.prototypeId === 8069 ? 10 : 2) ||
      fields.SCRIPTS_IDX !== null ||
      fields.ITEM_PARENT !== null ||
      fields.ITEM_INV_LOCATION !== 0 ||
      !integer(fields.ITEM_WEIGHT) ||
      fields.ITEM_WEIGHT < 0 ||
      fields.ITEM_WEIGHT > 0x7fffffff ||
      !record ||
      !entity ||
      record.initialOwner !== this.actor.sourcePath ||
      this.actor.sourcePath !== '16086.json' ||
      entity.base.type !== 'Armor' ||
      entity.base.prototype !== source.prototypeId ||
      record.movable ||
      this.equipmentItems.has(id) ||
      !integer(record.invLocation) ||
      record.invLocation < 0 ||
      record.invLocation >= 120
    )
      invalid()
    for (const key of [
      'SPELL_FLAGS',
      'ITEM_FLAGS',
      'ITEM_MAGIC_WEIGHT_ADJ',
      'ITEM_MAGIC_TECH_COMPLEXITY',
      'ITEM_MANA_STORE',
      'ITEM_SPELL_MANA_STORE',
      'ITEM_AI_ACTION',
      'ARMOR_MAGIC_AC_ADJ',
      'ARMOR_MAGIC_SILENT_MOVE_ADJ',
      'ARMOR_UNARMED_BONUS_DAMAGE',
    ])
      if (!Object.hasOwn(fields, key) || fields[key] !== 0) invalid()
    for (const key of ['ITEM_SPELL_1', 'ITEM_SPELL_2', 'ITEM_SPELL_3', 'ITEM_SPELL_4', 'ITEM_SPELL_5'])
      if (fields[key] !== 10000) invalid()
    const armor = (
      entity as ItemEntity & { armor?: { flags: import('./AuthorityTypes').Flags } & Record<string, unknown> }
    ).armor
    const base = entity.base,
      item = entity.item,
      spell = entity.spell,
      baseFlags = base.flags,
      itemFlags = item.flags,
      armorFlags = armor?.flags,
      spellFlags = spell?.flags
    const resistance = armor?.resistanceAdjustment,
      magicResistance = armor?.magicResistanceAdjustment
    const review = profile.review.bind(profile),
      weight = fields.ITEM_WEIGHT as number
    const flagSets = [baseFlags, itemFlags, armorFlags, spellFlags].map(
      flag => (flag as { _set?: unknown } | undefined)?._set,
    )
    const scalarState = (native = false) =>
      JSON.stringify([
        ...[
          'weight',
          'magicWeightAdj',
          'magicTechComplexity',
          'manaStore',
          'spellManaStore',
          'aiAction',
          'discipline',
        ].map(key => (item as unknown as Record<string, unknown>)[key]),
        ...[
          'armorClassAdjustment',
          'magicArmorClassAdjustment',
          'silentMoveAdjustment',
          'magicSilentMoveAdjustment',
          'unarmedBonusDamage',
        ].map(key => armor?.[key]),
        ...[resistance, magicResistance].map(value =>
          value && typeof value === 'object'
            ? ['damage', 'fire', 'electrical', 'poison', 'magic'].map(key => (value as Record<string, unknown>)[key])
            : value,
        ),
        native ? [...base.flags].filter(name => name !== 'Inventory' && name !== 'Destroyed') : [...baseFlags],
        ...[itemFlags, armorFlags, spellFlags].map(flag => (flag ? [...flag] : null)),
      ])
    if (
      !armor ||
      !armorFlags ||
      !spell ||
      !spellFlags ||
      item.weight !== weight ||
      item.magicWeightAdj !== 0 ||
      item.magicTechComplexity !== 0 ||
      [...itemFlags].length ||
      [...spellFlags].length ||
      ['manaStore', 'spellManaStore', 'aiAction'].some(
        key => (item as unknown as Record<string, unknown>)[key] !== 0,
      ) ||
      ['magicArmorClassAdjustment', 'magicSilentMoveAdjustment', 'unarmedBonusDamage'].some(key => armor[key] !== 0)
    )
      invalid()
    const fingerprint = scalarState(),
      nativeFingerprint = scalarState(true),
      sourceFingerprint = JSON.stringify(source)
    const stable = () => {
      // A later genuine native-profile bind owns mutable placement/FLAGS.
      // This immutable weight/source review grants no placement by itself;
      // complete Ownership validates its private parent/pose/grid projections.
      const native = record.nativeItem === true && this.nativeItemRecords.get(entity) === record
      if (
        JSON.stringify(source) !== sourceFingerprint ||
        this.items.get(id) !== record ||
        record.entity !== entity ||
        entity.sourcePath !== id ||
        entity.base !== base ||
        entity.item !== item ||
        entity.spell !== spell ||
        (entity as unknown as { armor: unknown }).armor !== armor ||
        entity.base.type !== 'Armor' ||
        entity.base.prototype !== source.prototypeId ||
        armor.resistanceAdjustment !== resistance ||
        armor.magicResistanceAdjustment !== magicResistance ||
        (!native && (base.flags !== baseFlags || (baseFlags as { _set?: unknown })._set !== flagSets[0])) ||
        item.flags !== itemFlags ||
        armor.flags !== armorFlags ||
        spell.flags !== spellFlags ||
        [itemFlags, armorFlags, spellFlags].some(
          (flag, index) => (flag as { _set?: unknown })._set !== flagSets[index + 1],
        ) ||
        (!native && (entity.item.parent !== this.actor.sourcePath || entity.item.invLocation !== record.invLocation)) ||
        this.isEquipped(id) ||
        scalarState(native) !== (native ? nativeFingerprint : fingerprint)
      )
        invalid()
    }
    const check = () => {
      stable()
      const accepted: unknown = review(entity)
      if (accepted !== true) {
        if (
          accepted &&
          (typeof accepted === 'object' || typeof accepted === 'function') &&
          typeof (accepted as { then?: unknown }).then === 'function'
        )
          void Promise.resolve(accepted).catch(() => {})
        invalid()
      }
      stable()
      return weight
    }
    check()
    this.carriedArmor.set(id, check)
  }

  /** Native ground/drop and retained birth admission is separate from owned
   * Generic transfer permissions. A source service must attest each exact
   * allocation; public record flags cannot mint this private capability.
   * Optional carrying weights must prove the same exact allocation/source,
   * including the supplied private restore universe for pending births. */
  bindNativeItemProfile(
    review: (entity: ItemEntity, metadataReview?: InventoryNpcPickupSupplierReview) => boolean,
    weight?: (
      entity: ItemEntity,
      universe?: GoldOwnershipUniverse,
      metadataReview?: InventoryNpcPickupSupplierReview,
    ) => number,
  ): void {
    if (
      this.nativeItemReview ||
      typeof review !== 'function' ||
      (weight !== undefined && typeof weight !== 'function') ||
      this.destroyed.size ||
      [...this.items.values()].some(record => record.dynamicItem)
    )
      throw new Error('Native item profile must bind once before births')
    this.validateCurrent()
    this.nativeItemReview = review
    this.nativeItemWeight = weight
    const binding = this.#npcPickupNativeBinding
    if (!binding) throw new Error('Native item profile requires its original Ownership world binding')
    const pickupRecords = new equipmentWeakMap<ItemEntity, ItemRecord>()
    // Food carrying is admitted by the source profile, rather than by the
    // owned Generic command. In particular, an initial ground potion has no
    // reciprocal inventory row through which the constructor could find it.
    // Capture the ordinary fixed baseline before minting its private native
    // capability below; never manufacture an initially-held item.
    for (const entity of entitiesOf(this.bindingMap)) {
      if (
        entity.base.type !== 'Food' ||
        !entity.item ||
        Object.hasOwn(entity.item, 'quantity') ||
        !Object.hasOwn(entity.item, 'parent') ||
        entity.item.parent !== null ||
        entity.base.flags.has('Inventory') ||
        this.items.has(entity.sourcePath) ||
        !this.reviewNativeEntity(entity as ItemEntity)
      )
        continue
      if (
        !entity.sourcePath ||
        !Number.isSafeInteger(entity.base.prototype) ||
        entity.base.prototype < 1 ||
        !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false)
      )
        throw new Error('Reviewed initial Food has an invalid ground baseline')
      const item = entity as ItemEntity
      const record: ItemRecord = {
        initialMap: entity.map,
        entity: item,
        initialOwner: null,
        initialSlot: null,
        type: 'Food',
        prototypeId: entity.base.prototype,
        invLocation: item.item.invLocation,
        initialLocation: position(entity),
        identity: this.itemIdentity(item),
        baseComponent: entity.base,
        itemComponent: item.item,
        initialBaseFlags: [...entity.base.flags],
        weightIdentity: weightIdentity(item),
        movable: false,
        groundCapable: false,
        ...(entity.base.offset ? { initialOffset: { x: entity.base.offset.x, y: entity.base.offset.y } } : {}),
      }
      equipmentApply(equipmentWeakSet, binding.initialRecords, [item, record])
      this.items.set(entity.sourcePath, record)
      this.fixedItems.set(entity.sourcePath, record)
      const identification = this.enrollIdentification(item)
      if (identification) record.identification = identification
    }
    for (const record of this.items.values())
      if (record.type !== 'Gold' && this.reviewNativeEntity(record.entity)) {
        record.nativeItem = true
        record.groundCapable = true
        record.visualComponent = record.entity.visual
        record.initialLocation ??= position(record.entity)
        if (record.originalItemGrid === undefined) {
          if (!integer(record.invLocation) || record.invLocation < 0)
            throw new Error('Native initial item grid is unavailable')
          this.captureOriginalItemGrid(record.entity, record.invLocation)
          record.originalItemGrid = record.invLocation
          this.originalItemLocations.set(record.entity.sourcePath, record.invLocation)
        }
        this.nativeItemRecords.set(record.entity, record)
        const pickupEntity = record.entity
        if (equipmentApply(equipmentWeakGet, binding.initialRecords, [pickupEntity]) === record)
          equipmentApply(equipmentWeakSet, pickupRecords, [pickupEntity, record])
        this.nativeItemPoses.set(record.entity.sourcePath, this.captureNativePose(record.entity))
        this.nativeItemParents.set(record.entity.sourcePath, record.entity.item.parent)
        record.entity.ground = record.initialOwner === null
      }
    this.validateCurrent()
    // Publish this new read-only role only after the original complete bind
    // succeeds. Replacing both exposed tables cannot mint a new pickup member.
    binding.nativeProfile = equipmentFreeze({ review, weight, records: pickupRecords })
    this.#mutationVersion++
  }
  private reviewNativeEntity(entity: ItemEntity): boolean {
    const accepted: unknown = this.nativeItemReview?.(entity)
    if (accepted && (typeof accepted === 'object' || typeof accepted === 'function'))
      void Promise.resolve(accepted).catch(() => {})
    if (accepted !== undefined && typeof accepted !== 'boolean')
      throw new Error('Native item review must return a synchronous boolean')
    return accepted === true
  }
  private nativeRecord(record: ItemRecord): boolean {
    return (
      this.#ammoPhysicalRecord(record) ||
      (record.nativeItem === true &&
        record.type !== 'Gold' &&
        this.nativeItemRecords.get(record.entity) === record &&
        this.reviewNativeEntity(record.entity))
    )
  }
  /** Immutable Source membership is a separate equipment-only role. It never
   * changes nativeRecord, ground placement, Destroy, Drop or transfer grants. */
  enrollOriginalNpcEquipment(
    owner: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
  ): void {
    void this.#sourceEquipment
    const enrollment = equipmentEnrollment(owner, expected),
      root = enrollment.root,
      actor = expected.actor,
      metadata = expected.metadata
    if (
      root !== expected.root ||
      root.ownership !== this ||
      root.manager !== this.bindingMap.entityManager ||
      root.map !== this.bindingMap ||
      enrollment.metadata !== metadata ||
      enrollment.owners.options.actor !== actor ||
      enrollment.transactions.factory !== root.manager
    )
      throw new Error('Source equipment requires its genuine ready Ownership tuple')
    assertAuthorityItemLifecycleTransactions(enrollment.transactions, this)
    assertOriginalNpcEquipmentContent(metadata, { sources: root.sources, manager: root.manager, map: root.map, actor })
    this.validateCurrent()
    const holder = this.owners.get(actor.sourcePath),
      entries = holder?.component.inventory,
      rows: readonly OriginalNpcEquipmentItem[] = metadata.items,
      approved: { record: ItemRecord; source: OriginalNpcEquipmentItem }[] = []
    if (
      equipmentApply(equipmentMapGet, this.#sourceEquipmentOwners, [actor.sourcePath]) ||
      holder?.entity !== actor ||
      actor.base?.type !== 'Npc' ||
      !Array.isArray(entries) ||
      entries.length !== rows.length ||
      holder.component.inventoryIndex !== rows.length
    )
      throw new Error('Source equipment requires the complete original holder inventory')
    for (let index = 0; index < rows.length; index++) {
      const source = rows[index]!,
        entry = entries[index],
        record = this.items.get(source.sourcePath),
        item = record?.entity
      if (
        !record ||
        !item ||
        this.fixedItems.get(source.sourcePath) !== record ||
        record.type === 'Gold' ||
        source.listSlot !== index ||
        entry?.id !== source.sourcePath ||
        entry.slot !== index ||
        record.initialOwner !== actor.sourcePath ||
        record.initialSlot !== index ||
        item.item.parent !== actor.sourcePath ||
        item.item.invLocation !== source.sourceInvLocation ||
        !equipmentLocation(source.sourceInvLocation) ||
        readOriginalNpcEquipmentItem(metadata, item) !== source ||
        equipmentApply(equipmentWeakGet, this.#sourceEquipment, [item]) ||
        (record.originalItemGrid !== undefined && record.originalItemGrid !== source.sourceInvLocation)
      )
        throw new Error('Source equipment original mixed inventory differs')
      approved.push({ record, source })
    }
    // Admission records only immutable source identity. No physical slot/list
    // or general native capability is written here.
    for (const { record, source } of approved) {
      if (record.originalItemGrid === undefined) {
        record.originalItemGrid = source.sourceInvLocation
        this.captureOriginalItemGrid(record.entity, source.sourceInvLocation)
        this.originalItemLocations.set(record.entity.sourcePath, source.sourceInvLocation)
      }
      equipmentApply(equipmentWeakSet, this.#sourceEquipment, [
        record.entity,
        equipmentFreeze({
          owner: new WeakRef(owner),
          expected: equipmentFreeze({ root, actor, metadata }),
          record,
          source,
        }),
      ])
    }
    const providers: (readonly [PropertyKey, unknown])[] = []
    for (const name of inventorySelectionCallbackNames) {
      const d = npcPickupDescriptor(this, name)
      // Initial absent callbacks stay absent. This records only dispatch
      // identities from actual Server enrollment, never a validation verdict.
      providers.push(equipmentFreeze([name, d && npcPickupHasOwn(d, 'value') ? d.value : undefined] as const))
    }
    equipmentApply(equipmentWeakSet, this.#equipmentSelectionProviders, [actor, equipmentFreeze(providers)])
    const armor: (readonly [unknown, unknown])[] = [],
      quarantine: (readonly [ReviewedUnlistedInventoryItem, unknown])[] = []
    equipmentApply(equipmentMapEach, this.carriedArmor, [
      (value: unknown, key: unknown) => armor.push(equipmentFreeze([key, value] as const)),
    ])
    for (let index = 0; index < this.quarantinedItems.length; index++) {
      const profile = this.quarantinedItems[index]!
      quarantine.push(
        equipmentFreeze([profile, equipmentApply(equipmentWeakGet, this.quarantineCensusReviews, [profile])] as const),
      )
    }
    equipmentApply(equipmentWeakSet, this.#equipmentSelectionNested, [
      actor,
      equipmentFreeze({ armor: equipmentFreeze(armor), quarantine: equipmentFreeze(quarantine) }),
    ])
    this.#mutationVersion++
    equipmentApply(equipmentMapSet, this.#sourceEquipmentOwners, [actor.sourcePath, actor])
  }
  #sourceEquipmentRecord(record: ItemRecord): SourceEquipmentBinding | undefined {
    const binding = equipmentApply(equipmentWeakGet, this.#sourceEquipment, [record.entity]) as
      | SourceEquipmentBinding
      | undefined
    if (!binding) return undefined
    const owner = binding.owner.deref()
    if (!owner || binding.record !== record || this.items.get(record.entity.sourcePath) !== record)
      throw new Error('Source equipment enrollment expired or changed')
    const enrolled = equipmentEnrollment(owner, binding.expected),
      { root, actor, metadata } = binding.expected
    if (
      enrolled.root !== root ||
      root.ownership !== this ||
      root.map !== this.bindingMap ||
      root.manager !== this.bindingMap.entityManager ||
      enrolled.metadata !== metadata ||
      enrolled.owners.options.actor !== actor
    )
      throw new Error('Source equipment actual owner tuple changed')
    assertOriginalNpcEquipmentContent(metadata, { sources: root.sources, manager: root.manager, map: root.map, actor })
    if (
      readOriginalNpcEquipmentItem(metadata, record.entity) !== binding.source ||
      record.initialOwner !== actor.sourcePath
    )
      throw new Error('Source equipment immutable item changed')
    return binding
  }
  #sourceEquipmentContext(
    owner: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
    item: ItemEntity,
  ): SourceEquipmentBinding {
    if (!item || types.isProxy(item)) throw new Error('Source equipment requires its actual item')
    const enrolled = equipmentEnrollment(owner, expected),
      record = this.items.get(item.sourcePath),
      binding = record && this.#sourceEquipmentRecord(record)
    if (
      !record ||
      record.entity !== item ||
      !binding ||
      binding.owner.deref() !== owner ||
      binding.expected.root !== enrolled.root ||
      binding.expected.actor !== enrolled.owners.options.actor ||
      binding.expected.metadata !== enrolled.metadata
    )
      throw new Error('Source equipment requires its exact genuine enrollment')
    return binding
  }
  #compactEquipmentInventory(
    ownerId: string,
    entries: readonly InventoryEntry[],
    records: ReadonlyMap<string, ItemRecord>,
    goldOwners: ReadonlySet<string>,
  ): InventoryEntry[] {
    return entries.map((entry, slot) => {
      const record = records.get(entry.id),
        source = record && this.#sourceEquipmentRecord(record)
      if (
        !record ||
        (source && record.initialOwner !== ownerId) ||
        (entry.slot !== slot &&
          !goldOwners.has(ownerId) &&
          !record.movable &&
          !this.nativeRecord(record) &&
          !source &&
          !(record.dynamicGold && record.mutableGold && this.goldReview?.(record.entity) === true))
      )
        throw new Error('Native equipment list normalization would move an immutable item')
      return { id: entry.id, slot }
    })
  }
  /** General-native Key/Gold operations may change only dense indices of
   * surviving Source gear. This is not a Source removal/slot/transfer grant. */
  #noteSourceNativeDensity(
    ownerId: string,
    records: ReadonlyMap<string, ItemRecord>,
    draft: ScriptTransactionDraft | undefined,
  ): SourceNativeDensity | undefined {
    const owner = this.owners.get(ownerId)
    if (!owner || equipmentApply(equipmentMapGet, this.#sourceEquipmentOwners, [ownerId]) !== owner.entity)
      return undefined
    const current = this.nativeOwnerSourceProjection(owner.entity)
    if (!current) return undefined
    const rows: SourceNativeDensity['rows'][number][] = []
    for (const entry of current.inventory) {
      const record = records.get(entry.id),
        binding = record && !this.nativeRecord(record) && this.#sourceEquipmentRecord(record)
      if (!record || !binding) continue
      if (binding.expected.actor !== owner.entity || record.initialOwner !== ownerId)
        throw new Error('Native density has a foreign Source companion')
      if (!draft) throw new Error('Source companion density requires an actual native Script draft')
      const service = binding.owner.deref()
      if (!service) throw new Error('Source companion density owner expired')
      const enrollment = equipmentEnrollment(service, binding.expected)
      this.#equipmentOwner(enrollment.transactions, draft)
      const location = this.originalItemLocations.get(entry.id)
      if (!equipmentLocation(location)) throw new Error('Source companion current slot is unavailable')
      rows.push(equipmentFreeze({ record, binding, location }))
    }
    if (!rows.length) return undefined
    const candidate = this.candidates.get(draft!)
    if (!candidate || candidate.sealed || candidate.records !== records)
      throw new Error('Source companion density requires its actual live candidate')
    let owners = equipmentApply(equipmentWeakGet, this.#sourceNativeDensity, [draft!]) as
      | Map<string, SourceNativeDensity>
      | undefined
    if (!owners) {
      owners = new equipmentMap()
      equipmentApply(equipmentWeakSet, this.#sourceNativeDensity, [draft!, owners])
    }
    const old = equipmentApply(equipmentMapGet, owners, [ownerId]) as SourceNativeDensity | undefined,
      proof = old ?? equipmentFreeze({ candidate, owner: owner.entity, rows: equipmentFreeze(rows) })
    if (
      old &&
      (old.candidate !== candidate ||
        old.owner !== owner.entity ||
        old.rows.length !== rows.length ||
        old.rows.some(
          (row, index) =>
            row.record !== rows[index]!.record ||
            row.binding !== rows[index]!.binding ||
            row.location !== rows[index]!.location,
        ))
    )
      throw new Error('Source companion density prefix changed')
    this.#checkSourceNativeDensity(ownerId, proof, candidate)
    if (!old) equipmentApply(equipmentMapSet, owners, [ownerId, proof])
    return proof
  }
  #checkSourceNativeDensity(ownerId: string, proof: SourceNativeDensity, candidate: OwnershipCandidate): void {
    const owner = candidate.owners.get(ownerId),
      inventory = candidate.snapshot.owners.find(row => row.id === ownerId)
    if (
      proof.candidate !== candidate ||
      owner?.entity !== proof.owner ||
      equipmentApply(equipmentMapGet, this.#sourceEquipmentOwners, [ownerId]) !== proof.owner ||
      !inventory
    )
      throw new Error('Source companion density candidate changed')
    const source = inventory.items.filter(entry => {
      const record = candidate.records.get(entry.id)
      return !!record && !this.nativeRecord(record) && !!this.#sourceEquipmentRecord(record)
    })
    if (
      source.length !== proof.rows.length ||
      proof.rows.some((row, index) => {
        const item = candidate.snapshot.items.find(value => value.id === row.record.entity.sourcePath)
        return (
          candidate.records.get(row.record.entity.sourcePath) !== row.record ||
          this.#sourceEquipmentRecord(row.record) !== row.binding ||
          source[index]?.id !== row.record.entity.sourcePath ||
          item?.parent !== ownerId ||
          item.inventoryLocation !== row.location ||
          candidate.snapshot.destroyed.some(value => value.id === row.record.entity.sourcePath)
        )
      })
    )
      throw new Error('Native density cannot remove, reorder, reparent or change a Source equipment slot')
  }
  #sourceDraftIntent(
    candidate: OwnershipCandidate,
    draft: ScriptTransactionDraft,
    equipment: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined,
  ): boolean {
    const density = equipmentApply(equipmentWeakGet, this.#sourceNativeDensity, [draft]) as
      | Map<string, SourceNativeDensity>
      | undefined
    let admitted = false
    if (density)
      equipmentApply(equipmentMapEach, density, [
        (proof: SourceNativeDensity, id: string) => {
          this.#checkSourceNativeDensity(id, proof, candidate)
          admitted = true
        },
      ])
    if (equipment)
      equipmentApply(equipmentMapEach, equipment, [
        (_projection: NativeEquipmentProjection, item: ItemEntity) => {
          const record = candidate.records.get(item.sourcePath)
          if (record && record.entity === item && !this.nativeRecord(record) && this.#sourceEquipmentRecord(record))
            admitted = true
        },
      ])
    return admitted
  }
  prepareOriginalNpcEquipmentRestore(
    owner: AuthorityOriginalNpcEquipment,
    token: AuthorityOriginalNpcEquipmentOwnershipRestore,
    snapshot: unknown,
    sectors?: AuthoritySectorPlacement,
    universe?: GoldOwnershipUniverse,
    inventoryChanged = false,
  ): OwnershipTransaction {
    void this.#sourceEquipment
    const read = (sourceEquipmentRestore ??= (
        require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
      ).readAuthorityOriginalNpcEquipmentOwnershipRestore),
      rows = read(owner, token, { ownership: this, snapshot }),
      allowed = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
    for (const row of rows) {
      const record = this.items.get(row.item.sourcePath),
        binding = record && this.#sourceEquipmentRecord(record)
      if (
        !record ||
        record.entity !== row.item ||
        !binding ||
        binding.owner.deref() !== owner ||
        binding.expected.actor !== row.holder ||
        record.initialOwner !== row.holder.sourcePath ||
        !equipmentLocation(row.location) ||
        equipmentApply(equipmentMapGet, allowed, [row.item])
      )
        throw new Error('Source equipment restore membership changed')
      equipmentApply(equipmentMapSet, allowed, [
        row.item,
        equipmentFreeze({ holder: row.holder, location: row.location }),
      ])
    }
    // The defining service authenticates the exact saved image and later binds
    // this SAME transaction to its actual SourceGeneration before any apply.
    const inner = this.#validateCheckpointEquipment(snapshot, sectors, universe, inventoryChanged, allowed, true),
      check = (sourceEquipmentRestoreTransaction ??= (
        require('./AuthorityOriginalNpcEquipment') as typeof import('./AuthorityOriginalNpcEquipment')
      ).assertAuthorityOriginalNpcEquipmentOwnershipRestoreTransaction)
    let applied = false
    const transaction: OwnershipTransaction = {
      preflight: installed => {
        check(owner, token, transaction, installed ? 'installed' : 'before')
        inner.preflight(installed)
      },
      apply: () => {
        check(owner, token, transaction, 'before')
        inner.apply()
        applied = true
        check(owner, token, transaction, 'installed')
      },
      rollback: () => {
        if (!applied) return
        check(owner, token, transaction, 'installed')
        inner.rollback()
        applied = false
        check(owner, token, transaction, 'before')
      },
    }
    // Derived restore readers need this SAME genuine inner physical-write proof.
    // The Source generation still authenticates the exact outer transaction.
    ownershipCensusDefineProperty(transaction, 'objectPoses', {
      __proto__: null,
      value: inner.objectPoses,
      enumerable: true,
    } as PropertyDescriptor)
    ownershipCensusDefineProperty(transaction, 'terrainFlags', {
      __proto__: null,
      value: inner.terrainFlags,
      enumerable: true,
    } as PropertyDescriptor)
    if (inner.terrainFlags) {
      const reference = equipmentApply(equipmentWeakGet, ownershipRestoreWeightSelections, [inner.terrainFlags]) as
          | WeakRef<OwnershipRestoreWeightScope>
          | undefined,
        scope = reference && (equipmentApply(npcPickupDeref, reference, []) as OwnershipRestoreWeightScope | undefined)
      if (scope) {
        npcPickupDefine(scope, 'equipment', {
          value: equipmentFreeze({ owner, token }),
          writable: true,
          configurable: true,
          enumerable: true,
        })
        const sourceClose = scope.sourceClose
        npcPickupDefine(scope, 'sourceClose', {
          value: () => {
            let failed = false,
              fault: unknown
            try {
              check(owner, token, transaction, 'before')
              sourceClose()
            } catch (error) {
              failed = true
              fault = error
            }
            let closeFailed = false,
              closeFault: unknown
            try {
              check(owner, token, transaction, 'before')
            } catch (error) {
              closeFailed = true
              closeFault = error
            }
            if (failed) {
              if (closeFailed)
                throw new AggregateError(
                  [fault, closeFault],
                  'Checkpoint weight Source and independent equipment close failed',
                  { cause: fault },
                )
              throw fault
            }
            if (closeFailed) throw closeFault
          },
        })
      }
    }
    return transaction
  }
  private nativeGroundRecord(record: ItemRecord): boolean {
    return (
      this.nativeRecord(record) ||
      (this.originalGoldGrid && record.mutableGold === true && this.goldReview?.(record.entity) === true)
    )
  }
  /** Native list indices are distinct from icon-grid locations. Only exact
   * reviewed rows can opt a mixed holder into this list operation. */
  private nativeInventoryList(
    ownerId: string,
    entries: readonly InventoryEntry[],
    records: ReadonlyMap<string, ItemRecord> = this.items,
    goldOwners: ReadonlySet<string> = this.nativeGoldOwners,
  ): boolean {
    return (
      goldOwners.has(ownerId) ||
      entries.some(entry => {
        const record = records.get(entry.id)
        return !!record && this.nativeRecord(record)
      })
    )
  }
  private compactInventoryList(
    ownerId: string,
    entries: readonly InventoryEntry[],
    records: ReadonlyMap<string, ItemRecord> = this.items,
    goldOwners: ReadonlySet<string> = this.nativeGoldOwners,
    draft?: ScriptTransactionDraft,
  ): InventoryEntry[] {
    const source = this.#noteSourceNativeDensity(ownerId, records, draft)
    return entries.map((entry, slot) => {
      const record = records.get(entry.id)
      if (
        !record ||
        (entry.slot !== slot &&
          !goldOwners.has(ownerId) &&
          !record.movable &&
          !this.nativeRecord(record) &&
          !source?.rows.some(row => row.record === record) &&
          !(record.dynamicGold && record.mutableGold && this.goldReview?.(record.entity) === true))
      )
        throw new Error('Native list normalization would move an immutable item')
      return { id: entry.id, slot }
    })
  }
  /** Both native source items and the explicit modern whole-Generic command
   * retain LOCATION while held. Pose storage alone grants no native lineage. */
  private hasItemPose(record: ItemRecord): boolean {
    return record.groundCapable === true || this.nativeGroundRecord(record)
  }
  private captureNativePose(entity: ItemEntity): NativeItemPose {
    const mapId = authorityMapId(entity.map),
      offset: Position = [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]
    if (
      (this.multipleMaps && !mapId) ||
      !this.nativeGroundPositionValid(position(entity), entity.map) ||
      !offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)
    )
      throw new Error('Native item pose is unavailable')
    return { mapId, location: position(entity), offset }
  }
  private birthNativePose(record: ItemRecord): NativeItemPose {
    return {
      mapId: authorityMapId(record.initialMap),
      location: [...record.initialLocation!],
      offset: [record.initialOffset?.x ?? 0, record.initialOffset?.y ?? 0],
    }
  }
  /** Source reviewers use the private lifecycle ledger rather than blessing
   * arbitrary current flags or coordinates. Do not call the source reviewer
   * here: fixed source enrollment itself invokes that reviewer. */
  nativeItemSourceProjection(entity: ItemEntity): {
    readonly parent: string | null
    readonly inventoryLocation: number
    readonly location: Position
    readonly offset: Position
    readonly flags: readonly string[]
  } | null {
    const record =
      this.items.get(entity.sourcePath) ?? this.nativeItemRecords.get(entity) ?? this.#ammoPhysicalRecords.get(entity)
    if (
      !record ||
      record.entity !== entity ||
      !(
        (record.nativeItem && this.nativeItemRecords.get(entity) === record) ||
        (record.mutableGold && this.originalGoldGrid && this.goldReview) ||
        this.#ammoPhysicalRecord(record) ||
        (equipmentApply(equipmentWeakGet, this.#sourceEquipment, [entity]) as SourceEquipmentBinding | undefined)
          ?.record === record
      )
    )
      return null
    const destroyed = this.destroyed.get(entity.sourcePath),
      parent = destroyed
        ? null
        : this.nativeItemParents.has(entity.sourcePath)
          ? this.nativeItemParents.get(entity.sourcePath)!
          : record.initialOwner
    const pose = this.nativeItemPoses.get(entity.sourcePath) ?? this.birthNativePose(record)
    const flags = record.initialBaseFlags!.filter(
      flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'),
    )
    if (destroyed) flags.push('Destroyed')
    else if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
    return Object.freeze({
      parent,
      inventoryLocation: destroyed
        ? -1
        : record.mutableGold
          ? (this.nativeGoldLocations.get(entity.sourcePath) ?? record.invLocation)
          : (this.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid ?? record.invLocation),
      location: Object.freeze([...pose.location]) as unknown as Position,
      offset: Object.freeze([...pose.offset]) as unknown as Position,
      flags: Object.freeze(flags),
    })
  }
  /** Independent of the live inventory component: only successful ownership
   * participants replace this immutable projection. Source hosts use it to
   * permit authentic list changes without blessing external array edits. */
  nativeOwnerSourceProjection(entity: AuthorityEntity): NativeOwnerSourceProjection | null {
    const owner = this.owners.get(entity.sourcePath) ?? this.retainedContainers.get(entity.sourcePath)
    if (
      !owner ||
      owner.entity !== entity ||
      owner.component !== componentOf(entity) ||
      entity.map.entityManager.entities.get(entity.id) !== entity
    )
      return null
    const source = this.ownerInventoryProjections.get(entity.sourcePath)
    if (!source) return null
    if (
      owner.component.inventory !== source.inventory ||
      owner.component.inventoryIndex !== source.projection.inventoryIndex ||
      JSON.stringify(owner.component.inventory) !== JSON.stringify(source.projection.inventory)
    )
      throw new Error('Native owner inventory projection changed')
    return source.projection
  }
  private ownerProjectionWrite(rows: readonly (readonly [string, readonly InventoryEntry[]])[]): OwnWrite {
    const next = new Map(this.ownerInventoryProjections)
    for (const [id, entries] of rows) next.set(id, { inventory: entries, projection: ownerSourceProjection(entries) })
    return [this, 'ownerInventoryProjections', next]
  }
  bindNativeContainerProfile(service: AuthorityContainerBirths): void {
    if (this.nativeContainerProfile || this.retainedContainers.size || this.nativeOwnerStates.size)
      throw new Error('Native Container profile must bind once before births')
    this.validateCurrent()
    assertAuthorityContainerBirths(service, this)
    this.nativeContainerProfile = service
    this.#mutationVersion++
  }
  nativeContainerProfileBound(): boolean {
    return this.nativeContainerProfile !== undefined
  }
  private nativeContainerRecordCurrent(record: NativeContainerRecord): boolean {
    if (!this.nativeContainerProfile || this.nativeContainerRecords.get(record.entity) !== record) return false
    assertAuthorityContainerBirths(this.nativeContainerProfile, this)
    const result: unknown = this.nativeContainerProfile.reviewContainer(record.entity)
    if (result && (typeof result === 'object' || typeof result === 'function'))
      void Promise.resolve(result).catch(() => {})
    if (typeof result !== 'boolean') throw new Error('Native Container review must finish synchronously')
    return result
  }
  nativeContainerRecord(entity: ContainerEntity): NativeContainerRecord {
    if (!this.nativeContainerProfile) throw new Error('Native Container source profile is unavailable')
    assertAuthorityContainerBirths(this.nativeContainerProfile, this)
    if (
      this.nativeContainerRecords.has(entity) ||
      this.nativeContainerProfile.reviewContainer(entity) !== true ||
      entity.base.type !== 'Container' ||
      !entity.sourcePath ||
      !sameAuthorityWorld(this.bindingMap, entity.map) ||
      !this.nativeGroundPositionValid(position(entity), entity.map) ||
      !Object.hasOwn(entity.container, 'inventory') ||
      !Array.isArray(entity.container.inventory) ||
      entity.container.inventory.length ||
      entity.container.inventoryIndex !== 0 ||
      entity.container.inventorySource !== 0 ||
      entity.base.flags.hasAny(['Inventory', 'Destroyed'])
    )
      throw new Error('Unreviewed native Container allocation')
    const record = Object.freeze({
      initialMap: entity.map,
      entity,
      component: entity.container,
      entries: Object.freeze([]),
      usableContainer: true,
      inventorySource: 0,
      dynamicOwner: true,
      initialBaseFlags: Object.freeze([...entity.base.flags]),
      initialLocation: Object.freeze(position(entity)),
      initialOffset: Object.freeze([entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]),
    }) as unknown as NativeContainerRecord
    this.nativeContainerRecords.set(entity, record)
    return record
  }
  releaseNativeContainerRecord(record: NativeContainerRecord): void {
    if (
      this.nativeContainerRecords.get(record.entity) !== record ||
      this.owners.get(record.entity.sourcePath) === record ||
      this.retainedContainers.get(record.entity.sourcePath) === record ||
      record.entity.map.entityManager.entities.get(record.entity.id) === record.entity
    )
      throw new Error('Cannot release a live or foreign native Container proof')
    this.nativeContainerRecords.delete(record.entity)
  }
  inventoryOwnerRecord(id: string, draft?: ScriptTransactionDraft): OwnerRecord | undefined {
    if (id === this.actor.id) id = this.actor.sourcePath
    return (draft ? this.candidates.get(draft)?.owners : undefined)?.get(id) ?? this.owners.get(id)
  }
  /** Read-only SCR target admission for a genuine pending native Container.
   * Candidate DATA alone is insufficient: the actual birth factory must still
   * recognize this precise allocation and its privately minted owner record. */
  assertNativeScriptContainer(entity: AuthorityEntity, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidates.get(draft),
        id = entity.sourcePath,
        owner = candidate?.owners.get(id),
        state = candidate?.snapshot.nativeOwners?.find(row => row.id === id)
      if (
        !candidate ||
        !owner ||
        owner.entity !== entity ||
        entity.base.type !== 'Container' ||
        this.nativeContainerRecords.get(entity) !== owner ||
        !state ||
        state.destroyed ||
        !sameAuthorityWorld(this.bindingMap, entity.map) ||
        !this.nativeContainerRecordCurrent(owner as NativeContainerRecord)
      )
        throw new Error('Actual pending native Container script target required')
    })
  }
  /** Private native Container lineage, including a genuine prepared restore
   * universe. This grants no cache, permission hook or public container access. */
  isNativeContainerOwner(id: string, universe?: GoldOwnershipUniverse): boolean {
    const proof =
      universe?.nativeOwners === undefined ? undefined : this.nativeOwnerUniverses.get(universe.nativeOwners)
    if (universe?.nativeOwners !== undefined && !proof) throw new Error('Unreviewed native Container universe')
    // A restore universe is prepared before its registry is installed. Its
    // private active/owner allocation joins are valid here; the complete
    // installed-registry proof remains the ownership participant's boundary.
    if (proof && universe?.owners !== proof.owners) throw new Error('Native Container owner universe changed')
    const owner = (universe?.owners ?? this.owners).get(id)
    return (
      !!owner &&
      this.nativeContainerRecords.get(owner.entity) === owner &&
      (proof
        ? proof.active.get(id) === owner && proof.registry.get(owner.entity.id) === owner.entity
        : this.owners.get(id) === owner && this.nativeOwnerStates.has(id)) &&
      this.nativeContainerRecordCurrent(owner as NativeContainerRecord)
    )
  }

  /** Enroll only a privately minted live/staged native Container in this
   * draft's Gold dense-list/grid partition. Never create a critter cache. */
  stageNativeGoldContainerRecipient(id: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidate(draft),
        owner = candidate.owners.get(id),
        state = candidate.snapshot.nativeOwners?.find(row => row.id === id)
      if (
        !this.originalGoldGrid ||
        !owner ||
        this.nativeContainerRecords.get(owner.entity) !== owner ||
        !state ||
        state.destroyed ||
        !this.nativeContainerRecordCurrent(owner as NativeContainerRecord)
      )
        throw new Error('Unreviewed native Gold Container recipient')
      if (!candidate.originalGoldRecipients.has(id)) {
        candidate.originalGoldRecipients.add(id)
        candidate.inventoryChanged = true
      }
    })
  }

  nativeContainerState(id: string, draft?: ScriptTransactionDraft): NativeContainerOwnerState | null {
    const candidate = draft ? this.candidates.get(draft) : undefined
    const value = candidate
      ? candidate.snapshot.nativeOwners?.find(row => row.id === id)
      : this.nativeOwnerStates.get(id)
    return value ? Object.freeze({ ...value }) : null
  }
  nativeContainerSourceProjection(entity: AuthorityEntity): Readonly<{
    active: boolean
    destroyed: boolean
    location: Position
    offset: Position
    flags: readonly string[]
    inventory: readonly InventoryEntry[]
    inventoryIndex: number
  }> | null {
    const record = this.nativeContainerRecords.get(entity),
      id = entity.sourcePath
    if (
      !record ||
      record.entity !== entity ||
      this.retainedContainers.get(id) !== record ||
      entity.map.entityManager.entities.get(entity.id) !== entity
    )
      return null
    const active = this.owners.get(id) === record,
      state = this.nativeOwnerStates.get(id),
      inventory = this.nativeOwnerSourceProjection(entity)
    if (active !== !!state || !inventory) throw new Error('Native Container projection is unavailable')
    const flags = record.initialBaseFlags.filter(flag => flag !== 'Destroyed')
    if (state?.destroyed) flags.push('Destroyed')
    return Object.freeze({
      active,
      destroyed: state?.destroyed ?? false,
      location: Object.freeze([...record.initialLocation]) as unknown as Position,
      offset: Object.freeze([...record.initialOffset]) as unknown as Position,
      flags: Object.freeze(flags),
      inventory: inventory.inventory,
      inventoryIndex: inventory.inventoryIndex,
    })
  }
  stageOwnerBirth(record: NativeContainerRecord, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidate(draft),
        id = record.entity.sourcePath
      if (
        !this.nativeContainerRecordCurrent(record) ||
        candidate.owners.has(id) ||
        !candidate.snapshot.nativeOwners ||
        candidate.snapshot.nativeOwners.some(row => row.id === id)
      )
        throw new Error('Duplicate or unreviewed native Container birth')
      candidate.owners.set(id, record)
      candidate.snapshot.owners.push({ id, inventoryIndex: 0, items: [] })
      candidate.snapshot.nativeOwners.push({ id, destroyed: false })
      candidate.inventoryChanged = true
    })
  }
  stageOwnerDestruction(id: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      const candidate = this.candidate(draft),
        owner = candidate.owners.get(id),
        row = candidate.snapshot.owners.find(row => row.id === id),
        index = candidate.snapshot.nativeOwners?.findIndex(row => row.id === id) ?? -1
      if (
        !owner ||
        this.nativeContainerRecords.get(owner.entity) !== owner ||
        !this.nativeContainerRecordCurrent(owner as NativeContainerRecord) ||
        index < 0 ||
        candidate.snapshot.nativeOwners![index]!.destroyed ||
        !row ||
        row.inventoryIndex !== 0 ||
        row.items.length
      )
        throw new Error('Native Container destruction requires an empty live source owner')
      const entity = owner.entity,
        offset = entity.base.offset
      if (!offset) throw new Error('Native Container destruction has no source spatial offset')
      const pose = {
        map: entity.map,
        location: position(entity),
        offset: [offset.x, offset.y] as Position,
        parent: null,
        inventory: false,
        off: draft.objectIsOff(id),
      }
      const from = captureAuthorityItemSpatialState(entity, { ...pose, destroyed: false })
      candidate.snapshot.nativeOwners![index] = { id, destroyed: true }
      candidate.inventoryChanged = true
      this.itemSpatialOperations.append(draft, {
        kind: 'destroy',
        actor: entity,
        from,
        to: captureAuthorityItemSpatialState(entity, { ...pose, destroyed: true }),
      })
    })
  }
  prepareNativeOwnerUniverse(
    active: readonly NativeContainerRecord[],
    retained: readonly NativeContainerRecord[],
    baseUniverse?: GoldOwnershipUniverse,
    registry: ReadonlyMap<string, Entity> = this.bindingMap.entityManager.entities as unknown as ReadonlyMap<
      string,
      Entity
    >,
  ): GoldOwnershipUniverse {
    const capture = (rows: readonly NativeContainerRecord[]) => {
      if (!Array.isArray(rows) || rows.length > 65536) throw new Error('Invalid retained native Container partition')
      const result = new Map<string, NativeContainerRecord>()
      for (const record of rows) {
        const id = record?.entity.sourcePath
        if (!id || result.has(id) || !this.nativeContainerRecordCurrent(record))
          throw new Error('Unminted retained native Container record')
        result.set(id, record)
      }
      return result
    }
    const activeOwners = capture(active),
      retainedOwners = capture(retained)
    if (
      [...activeOwners].some(([id, record]) => retainedOwners.get(id) !== record) ||
      [...this.retainedContainers].some(([id, record]) => retainedOwners.get(id) !== record)
    )
      throw new Error('Retained native Container identity was omitted')
    const owners = new Map(
      [...(baseUniverse?.owners ?? this.owners)].filter(
        ([, record]) => this.nativeContainerRecords.get(record.entity) !== record,
      ),
    )
    for (const [id, record] of activeOwners) {
      if (owners.has(id)) throw new Error('Native Container conflicts with fixed owner')
      owners.set(id, record)
    }
    const token = Object.freeze({}),
      candidateRegistry = registry as unknown as ReadonlyMap<string, AuthorityEntity>,
      ownerRows = [...owners],
      retainedRows = [...retainedOwners],
      activeRows = [...activeOwners]
    const exact = <T>(value: ReadonlyMap<string, T>, rows: readonly (readonly [string, T])[]) =>
      value.size === rows.length &&
      [...value].every(([id, row], index) => id === rows[index]![0] && row === rows[index]![1])
    const rostersCurrent = () =>
      exact(owners, ownerRows) && exact(retainedOwners, retainedRows) && exact(activeOwners, activeRows)
    const checkMembers = () => {
      for (const [id, record] of retainedOwners)
        if (
          record.entity.sourcePath !== id ||
          candidateRegistry.get(record.entity.id) !== record.entity ||
          !this.nativeContainerRecordCurrent(record)
        )
          throw new Error('Retained native Container allocation changed')
    }
    const proof: NativeOwnerUniverseProof = {
      active: activeOwners,
      retained: retainedOwners,
      owners,
      registry: candidateRegistry,
      checkPrepared: () => {
        if (!rostersCurrent()) throw new Error('Native Container candidate registry changed')
        checkMembers()
      },
      check: () => {
        if (!rostersCurrent() || this.bindingMap.entityManager.entities !== candidateRegistry)
          throw new Error('Native Container candidate registry changed')
        checkMembers()
      },
    }
    this.nativeOwnerUniverses.set(token, proof)
    return {
      ...baseUniverse,
      records: baseUniverse?.records ?? this.items,
      retained: baseUniverse?.retained ?? this.items,
      owners,
      nativeOwners: token,
    }
  }
  prepareNativeOwnerDraft(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || !this.nativeContainerProfile) return
    const retained = new Map(this.retainedContainers),
      active: NativeContainerRecord[] = []
    for (const [id, record] of candidate.owners)
      if (this.nativeContainerRecords.get(record.entity) === record) {
        retained.set(id, record as NativeContainerRecord)
        active.push(record as NativeContainerRecord)
      }
    const universe = this.prepareNativeOwnerUniverse(
      active,
      [...retained.values()],
      this.candidateUniverse(candidate),
      registry,
    )
    candidate.owners = new Map(universe.owners)
    candidate.nativeOwners = universe.nativeOwners
  }
  isNativeItem(id: string, draft?: ScriptTransactionDraft): boolean {
    return !this.isDestroyed(id, draft) && this.hasNativeItemSource(id, draft)
  }
  /** Retained code/source identity survives Destroyed. Reached native leaves
   * such as a Drop5 continuation must prove that identity independently of
   * live interaction admission; public item flags never mint this proof. */
  hasNativeItemSource(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = (draft ? this.candidates.get(draft)?.records.get(id) : undefined) ?? this.items.get(id)
    return !!record && this.nativeRecord(record)
  }
  hasNativeDaggerSource(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = this.fixedItems.get(id)
    return (
      this.equipmentItems.has(id) &&
      record?.type === 'Weapon' &&
      record.prototypeId === 6049 &&
      this.hasNativeItemSource(id, draft)
    )
  }
  nativeItemRecord(entity: ItemEntity): ItemRecord {
    if (
      this.nativeItemRecords.has(entity) ||
      !this.reviewNativeEntity(entity) ||
      !ITEM_TYPES.has(entity.base.type) ||
      entity.base.type === 'Gold' ||
      !entity.sourcePath ||
      entity.item.parent !== null ||
      !sameAuthorityWorld(this.bindingMap, entity.map) ||
      !this.nativeGroundPositionValid(position(entity), entity.map)
    )
      throw new Error('Unreviewed dynamic native item')
    const ammoPhysical =
      entity.base.type === 'Ammo' && this.ammoReview?.(entity) === true ? this.#prepareAmmoPhysical(entity) : null
    const identification = this.enrollIdentification(entity),
      sourceLocation = this.enrollOriginalItemGrid(entity) ?? entity.item.invLocation
    if (!integer(sourceLocation) || sourceLocation < 0 || sourceLocation >= 120)
      throw new Error('Invalid native item prototype grid')
    if (!this.originalItemGridProfiles.has(entity)) this.captureOriginalItemGrid(entity, sourceLocation)
    const baseFlags = [...entity.base.flags],
      offset = entity.base.offset ? { x: entity.base.offset.x, y: entity.base.offset.y } : undefined
    const record: ItemRecord = Object.freeze({
      initialMap: entity.map,
      entity,
      initialOwner: null,
      initialSlot: null,
      type: entity.base.type,
      prototypeId: entity.base.prototype,
      invLocation: sourceLocation,
      initialLocation: Object.freeze(position(entity)) as unknown as Position,
      identity: this.itemIdentity(entity, { invLocation: sourceLocation, baseFlags }),
      weightIdentity: weightIdentity(entity),
      baseComponent: entity.base,
      itemComponent: entity.item,
      visualComponent: entity.visual,
      keyComponent: entity.key,
      quantity: entity.base.type === 'Ammo' ? entity.ammo?.quantity : undefined,
      ...(ammoPhysical ? { mutableAmmo: true, ammoComponent: entity.ammo } : {}),
      initialBaseFlags: Object.freeze(baseFlags) as unknown as string[],
      initialOffset: offset ? Object.freeze(offset) : undefined,
      nativeItem: true,
      dynamicItem: true,
      movable: false,
      groundCapable: true,
      originalItemGrid: sourceLocation,
      ...(identification ? { identification } : {}),
    })
    this.nativeItemRecords.set(entity, record)
    if (ammoPhysical) this.#ammoPhysicalRecords.set(entity, record)
    return record
  }
  releaseNativeItemRecord(record: ItemRecord): void {
    if (
      !record.dynamicItem ||
      this.nativeItemRecords.get(record.entity) !== record ||
      this.items.get(record.entity.sourcePath) === record ||
      record.entity.map.entityManager.entities.get(record.entity.id) === record.entity
    )
      throw new Error('Cannot release a live or foreign native item proof')
    this.nativeItemRecords.delete(record.entity)
    this.#ammoPhysicalRecords.delete(record.entity)
    // These source profiles belong to this exact allocation, just like the
    // native record. A later pooled Gold allocation must not inherit a
    // discarded Food/Generic/Written grid or identification witness.
    this.originalItemGridProfiles.delete(record.entity)
    this.identificationProfiles.delete(record.entity)
  }
  activeItemRecords(): ReadonlyMap<string, ItemRecord> {
    return new Map([...this.items].filter(([, record]) => record.dynamicItem && this.nativeRecord(record)))
  }
  stageItemBirth(record: ItemRecord, draft: ScriptTransactionDraft, sourceBaseFlags?: readonly string[]): void {
    draft.guard(() => {
      const candidate = this.candidate(draft),
        id = record.entity.sourcePath
      if (!record.dynamicItem || !this.nativeRecord(record) || candidate.records.has(id))
        throw new Error('Duplicate or unreviewed native item birth')
      candidate.records.set(id, record)
      candidate.snapshot.items.push({
        id,
        parent: null,
        groundLocation: [...record.initialLocation!],
        ...(this.multipleMaps ? { groundMapId: authorityMapId(record.initialMap) } : {}),
        inventoryLocation: record.invLocation,
        nativePose: this.birthNativePose(record),
        ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
      })
      candidate.inventoryChanged = true
      // The real normal-prototype producer supplies its captured Base flags.
      // Item identification flags are a separate field and cannot stand in
      // for the source creation state before Find and world entry.
      if (sourceBaseFlags)
        this.stagePrototypeBirthSpatial(record.entity, sourceBaseFlags, draft, {
          map: record.initialMap,
          location: record.initialLocation!,
        })
      else {
        // Compatibility for explicit modern initial-record hosts. This flat
        // data is not a raw prototype creation or light synchronization grant.
        // The genuine AuthorityItemBirths producer always supplies Base flags.
        const born = this.itemSpatialBefore(id, draft, 'birth')
        if (born)
          this.itemSpatialOperations.append(draft, { kind: 'birth', actor: record.entity, from: null, to: born })
      }
    })
  }
  prepareNativeItemUniverse(
    active: readonly ItemRecord[],
    retained: readonly ItemRecord[],
    baseUniverse?: GoldOwnershipUniverse,
    registry: ReadonlyMap<string, Entity> = this.bindingMap.entityManager.entities as unknown as ReadonlyMap<
      string,
      Entity
    >,
  ): GoldOwnershipUniverse {
    const capture = (rows: readonly ItemRecord[]) => {
      if (!Array.isArray(rows)) throw new Error('Invalid retained native item partition')
      const result = new Map<string, ItemRecord>()
      for (const record of rows) {
        const id = record?.entity.sourcePath
        if (!record?.dynamicItem || !this.nativeRecord(record) || !id || result.has(id))
          throw new Error('Unminted retained native item record')
        result.set(id, record)
      }
      return result
    }
    const activeItems = capture(active),
      retainedItems = capture(retained)
    if ([...activeItems].some(([id, record]) => retainedItems.get(id) !== record))
      throw new Error('Active native item has no retained identity')
    const sourceRecords = baseUniverse?.records ?? this.items,
      sourceRetained = baseUniverse?.retained ?? this.items
    const records = new Map([...sourceRecords].filter(([, record]) => !record.dynamicItem)),
      kept = new Map([...sourceRetained].filter(([, record]) => !record.dynamicItem))
    for (const [id, record] of activeItems) {
      if (records.has(id)) throw new Error('Native item conflicts with fixed content')
      records.set(id, record)
    }
    for (const [id, record] of retainedItems) {
      if (kept.has(id)) throw new Error('Retained native item conflicts with fixed content')
      kept.set(id, record)
    }
    const token = Object.freeze({}),
      manager = this.bindingMap.entityManager,
      candidateRegistry = registry as unknown as ReadonlyMap<string, AuthorityEntity>
    const checkPrepared = () => {
      for (const [id, record] of retainedItems)
        if (
          !this.nativeRecord(record) ||
          record.entity.sourcePath !== id ||
          candidateRegistry.get(record.entity.id) !== record.entity ||
          !sameAuthorityWorld(this.bindingMap, record.entity.map)
        )
          throw new Error('Retained native item identity changed')
    }
    const proof: NativeItemUniverseProof = {
      active: activeItems,
      retained: retainedItems,
      registry: candidateRegistry,
      checkPrepared,
      check: () => {
        checkPrepared()
        if (manager.entities !== candidateRegistry) throw new Error('Native item registry is not installed')
      },
    }
    this.nativeItemUniverses.set(token, proof)
    return { ...baseUniverse, records, retained: kept, nativeItems: token }
  }
  /** Finalizers use the revoked draft only as a lookup identity. */
  prepareNativeItemDraft(draft: ScriptTransactionDraft, registry: ReadonlyMap<string, Entity>): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || ![...candidate.records.values()].some(record => record.dynamicItem)) return
    const records = [...candidate.records.values()].filter(record => record.dynamicItem)
    const universe = this.prepareNativeItemUniverse(records, records, this.candidateUniverse(candidate), registry)
    candidate.nativeItems = universe.nativeItems
  }

  /** Constructor baseline only, never a quantity/cache mutation permission.
   * The caller must separately prove genuine initial Reference origin. */
  static unmanagedInitialAmmo(owner: InventoryOwnership, record: ItemRecord): boolean {
    if (!owner || typeof owner !== 'object' || npcPickupIsProxy(owner) || !(#initialAmmoItems in owner))
      throw new Error('Genuine initial Ownership required')
    if (!equipmentApply(equipmentWeakGet, ownershipBindings, [owner])) throw new Error('Initial Ownership was cleared')
    if (!record || typeof record !== 'object' || npcPickupIsProxy(record)) return false
    const entityField = npcPickupDescriptor(record, 'entity')
    if (!entityField || !npcPickupHasOwn(entityField, 'value')) return false
    const entity = entityField.value as ItemEntity,
      proof = equipmentApply(equipmentWeakGet, owner.#initialAmmoItems, [entity]) as InitialAmmoItem | undefined
    if (!proof || proof.record !== record) return false
    const managed = equipmentApply(equipmentWeakGet, owner.#ammoPhysicalRecords, [entity])
    if (managed === record) return false
    if (managed) throw new Error('Initial Ammo physical record was replaced')
    const fixed = initialAmmoField(owner, 'fixedItems'),
      items = initialAmmoField(owner, 'items'),
      mutable = initialAmmoField(record, 'mutableAmmo'),
      dynamic = initialAmmoField(record, 'dynamicItem'),
      gold = initialAmmoField(record, 'dynamicGold'),
      generated = initialAmmoField(record, 'generatedOwner')
    if (
      !fixed?.present ||
      !items?.present ||
      !mutable ||
      !dynamic ||
      !gold ||
      !generated ||
      equipmentApply(equipmentMapGet, fixed.value, [proof.id]) !== record ||
      equipmentApply(equipmentMapGet, items.value, [proof.id]) !== record ||
      mutable.value ||
      dynamic.value ||
      gold.value ||
      generated.value
    )
      throw new Error('Initial Ammo is mutable, replaced or outside its fixed Ownership baseline')
    const ammo = initialAmmoField(entity, 'ammo'),
      quantity = ammo?.value && typeof ammo.value === 'object' ? initialAmmoField(ammo.value, 'quantity') : null,
      subtype = ammo?.value && typeof ammo.value === 'object' ? initialAmmoField(ammo.value, 'type') : null,
      base = initialAmmoField(entity, 'base'),
      item = initialAmmoField(entity, 'item'),
      path = initialAmmoField(entity, 'sourcePath'),
      type = initialAmmoField(proof.base, 'type'),
      prototype = initialAmmoField(proof.base, 'prototype'),
      recordQuantity = initialAmmoField(record, 'quantity'),
      recordType = initialAmmoField(record, 'type'),
      recordPrototype = initialAmmoField(record, 'prototypeId'),
      recordBase = initialAmmoField(record, 'baseComponent'),
      recordItem = initialAmmoField(record, 'itemComponent')
    if (
      base?.value !== proof.base ||
      item?.value !== proof.item ||
      path?.value !== proof.id ||
      ammo?.value !== proof.ammo ||
      type?.value !== 'Ammo' ||
      prototype?.value !== proof.prototypeId ||
      recordType?.value !== 'Ammo' ||
      recordPrototype?.value !== proof.prototypeId ||
      recordBase?.value !== proof.base ||
      recordItem?.value !== proof.item ||
      !recordQuantity ||
      recordQuantity.value !== proof.quantity ||
      !quantity ||
      quantity.value !== proof.quantity ||
      !subtype ||
      subtype.present !== proof.subtype.present ||
      subtype.available !== proof.subtype.available ||
      !selectionSame(subtype.value, proof.subtype.value)
    )
      throw new Error('Immutable initial Ammo component, quantity or subtype changed')
    return true
  }
  static unmanagedInitialAmmoActor(owner: InventoryOwnership, record: OwnerRecord): boolean {
    if (!owner || typeof owner !== 'object' || npcPickupIsProxy(owner) || !(#initialAmmoOwners in owner))
      throw new Error('Genuine initial Ownership required')
    if (!equipmentApply(equipmentWeakGet, ownershipBindings, [owner])) throw new Error('Initial Ownership was cleared')
    if (!record || typeof record !== 'object' || npcPickupIsProxy(record)) return false
    const entityField = npcPickupDescriptor(record, 'entity')
    if (!entityField || !npcPickupHasOwn(entityField, 'value')) return false
    const entity = entityField.value as AuthorityEntity,
      proof = equipmentApply(equipmentWeakGet, owner.#initialAmmoOwners, [entity]) as InitialAmmoOwner | undefined
    if (!proof || proof.record !== record) return false
    const ammo = owner.#ammoPhysicalOwner?.deref()
    if (!ammo) throw new Error('Actual bound Ammo owner required for initial cache exclusion')
    if (actualAmmoPhysicalMethods().actor(ammo, entity) !== null) return false
    const fixed = initialAmmoField(owner, 'fixedOwners'),
      owners = initialAmmoField(owner, 'owners'),
      base = initialAmmoField(entity, 'base'),
      path = initialAmmoField(entity, 'sourcePath'),
      type = initialAmmoField(proof.base, 'type'),
      prototype = initialAmmoField(proof.base, 'prototype'),
      component = initialAmmoField(record, 'component'),
      critter = initialAmmoField(entity, 'critter')
    if (
      !fixed?.present ||
      !owners?.present ||
      equipmentApply(equipmentMapGet, fixed.value, [proof.id]) !== record ||
      equipmentApply(equipmentMapGet, owners.value, [proof.id]) !== record ||
      base?.value !== proof.base ||
      path?.value !== proof.id ||
      type?.value !== proof.type ||
      prototype?.value !== proof.prototypeId ||
      component?.value !== proof.component ||
      critter?.value !== proof.component
    )
      throw new Error('Immutable initial cache actor differs from its fixed Ownership baseline')
    const caches = initialAmmoCaches(proof.component)
    if (!caches) throw new Error('Immutable initial Ammo cache fields have an unknown provider')
    for (let i = 0; i < 4; i++) {
      const field = caches[i]!,
        before = proof.caches[i]!
      if (
        field.present !== before.present ||
        field.available !== before.available ||
        !selectionSame(field.value, before.value)
      )
        throw new Error('Immutable initial Ammo cache changed')
    }
    return true
  }
  #ammoPhysicalRecord(record: ItemRecord): boolean {
    if (
      record.type !== 'Ammo' ||
      record.mutableAmmo !== true ||
      this.#ammoPhysicalRecords.get(record.entity) !== record
    )
      return false
    const owner = this.#ammoPhysicalOwner?.deref()
    if (!owner) throw new Error('Ammo physical owner expired')
    actualAmmoPhysicalMethods().identity(owner, this)
    const current = actualAmmoPhysicalMethods().projection(owner, record.entity)
    if (!current || record.entity.ammo !== record.ammoComponent || current.type !== record.entity.ammo?.type)
      throw new Error('Ammo physical allocation changed')
    return true
  }
  #prepareAmmoPhysical(entity: ItemEntity): OriginalAmmoPhysicalConstruction {
    const owner = this.#ammoPhysicalOwner?.deref()
    if (!owner) throw new Error('Ammo physical owner is unbound')
    const reader = actualAmmoPhysicalMethods(),
      physical = reader.physical(owner, this, entity),
      base = physical.raw.Base as {
        type?: unknown
        prototype?: unknown
        location?: unknown
        offset?: unknown
        flags?: unknown
      },
      item = physical.raw.Item as { parent?: unknown; invLocation?: unknown },
      ammo = physical.raw.Ammo as { type?: unknown }
    if (
      !base ||
      !item ||
      !ammo ||
      base.type !== 'Ammo' ||
      base.prototype !== entity.base.prototype ||
      physical.map !== entity.map ||
      !validPosition(base.location) ||
      !validPosition(base.offset) ||
      !Array.isArray(base.flags) ||
      base.flags.some(flag => typeof flag !== 'string') ||
      !same(position(entity), base.location) ||
      !same([entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0], base.offset) ||
      JSON.stringify([...entity.base.flags]) !== JSON.stringify(base.flags) ||
      item.parent !== entity.item.parent ||
      item.invLocation !== entity.item.invLocation ||
      !integer(item.invLocation) ||
      item.invLocation < 0 ||
      item.invLocation >= 120 ||
      ammo.type !== entity.ammo?.type ||
      !this.nativeGroundPositionValid(base.location, physical.map)
    )
      throw new Error('Ammo physical fields differ from actual immutable construction')
    if (reader.physical(owner, this, entity) !== physical)
      throw new Error('Ammo physical construction changed during enrollment')
    return physical
  }

  /** Exact Ammo component/subtype and quantity remain owned by the one
   * enrolled service. A serialized row or an arbitrary current quantity does
   * not opt an otherwise immutable Ammo record into this partition. */
  /** Read through the exact privately bound quantity owner; no incoming
   * source row, entity scalar, or replacement public callback is a grant. */
  nativePlanningAmmo(
    entity: ItemEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ quantity: number; type: number }> | null {
    const record = equipmentApply(equipmentWeakGet, this.#ammoPhysicalRecords, [entity]) as ItemRecord | undefined,
      owner = this.#ammoPhysicalOwner
        ? (equipmentApply(npcPickupDeref, this.#ammoPhysicalOwner, []) as AuthorityAmmo | undefined)
        : undefined
    if (!record) return null
    if (!owner || record.entity !== entity || record.ammoComponent !== entity.ammo)
      throw new Error('Actual managed Ammo construction/owner required')
    const methods = actualAmmoPhysicalMethods()
    methods.identity(owner, this)
    const value = methods.projection(owner, entity, draft)
    if (!value) throw new Error('Managed Ammo lost its real quantity projection')
    methods.identity(owner, this)
    return equipmentFreeze({ quantity: value.quantity, type: value.type })
  }

  bindAmmoProfile(
    review: (entity: ItemEntity) => boolean,
    quantity: (id: string, draft: ScriptTransactionDraft) => number,
    removed: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void,
    weight: (
      entity: ItemEntity,
      draft?: ScriptTransactionDraft,
      universe?: GoldOwnershipUniverse,
      savedWeight?: AuthorityAmmoRestoreWeightContext,
    ) => number,
    owner: AuthorityAmmo,
  ): void {
    if (
      this.ammoReview ||
      typeof review !== 'function' ||
      typeof quantity !== 'function' ||
      typeof removed !== 'function' ||
      typeof weight !== 'function'
    )
      throw new Error('Ammo profile already bound or invalid')
    this.validateCurrent()
    actualAmmoPhysicalMethods().identity(owner, this)
    this.#ammoPhysicalOwner = new WeakRef(owner)
    this.ammoReview = review
    this.ammoQuantity = quantity
    this.ammoRemoved = removed
    this.ammoWeight = weight
    for (const record of this.items.values())
      if (record.type === 'Ammo' && review(record.entity)) {
        const physical = this.#prepareAmmoPhysical(record.entity)
        if (
          record.initialMap !== physical.map ||
          record.initialOwner !== (physical.raw.Item as { parent: string | null }).parent ||
          !same(record.initialLocation!, position(record.entity))
        )
          throw new Error('Ammo original record differs from genuine construction')
        record.mutableAmmo = true
        record.ammoComponent = record.entity.ammo
        record.groundCapable = true
        record.visualComponent = record.entity.visual
        if (record.originalItemGrid === undefined) {
          record.originalItemGrid = record.invLocation
          this.captureOriginalItemGrid(record.entity, record.invLocation)
          this.originalItemLocations.set(record.entity.sourcePath, record.invLocation)
        }
        this.nativeItemPoses.set(record.entity.sourcePath, this.birthNativePose(record))
        this.nativeItemParents.set(record.entity.sourcePath, record.initialOwner)
        record.entity.ground = record.initialOwner === null
        this.#ammoPhysicalRecords.set(record.entity, record)
        record.weightIdentity ??= weightIdentity(record.entity)
        record.identity = this.itemIdentity(record.entity)
      }
    this.#mutationVersion++
  }

  /** Opt in only reviewed Gold. Its component identity stays fixed while the
   * currency participant alone owns quantity/cache validation and writes. */
  bindGoldProfile(
    review: (entity: ItemEntity) => boolean,
    removed?: (id: string, holderId: string | null, draft: ScriptTransactionDraft) => void,
    quantity?: (id: string, draft: ScriptTransactionDraft) => number,
  ): void {
    if (this.goldReview || (quantity !== undefined && typeof quantity !== 'function'))
      throw new Error('Gold ownership profile already bound or invalid')
    this.validateCurrent()
    this.goldReview = review
    this.goldRemoved = removed
    this.goldQuantity = quantity
    for (const record of this.items.values())
      if (record.type === 'Gold' && review(record.entity)) {
        record.mutableGold = true
        record.goldComponent = record.entity.gold
        record.identity = this.itemIdentity(record.entity, undefined, true)
      }
    this.#mutationVersion++
  }

  /** Native grid cells and ordered list indices are separate state. This opt-in
   * applies only to reviewed currency; the host must validate actual footprints
   * for the complete candidate, including when restoring a fresh process. */
  bindOriginalGoldGrid(
    recipientIds: readonly string[],
    validate: (
      snapshot: Readonly<OwnershipSnapshot>,
      records: ReadonlyMap<string, ItemRecord>,
      owners?: ReadonlyMap<string, OwnerRecord>,
    ) => void,
  ): void {
    if (
      !this.goldReview ||
      this.originalGoldGrid ||
      typeof validate !== 'function' ||
      !Array.isArray(recipientIds) ||
      new Set(recipientIds).size !== recipientIds.length
    )
      throw new Error('Invalid original Gold grid binding')
    this.validateCurrent()
    const owners = new Set(recipientIds.map(id => (id === this.actor.id ? this.actor.sourcePath : id))),
      locations = new Map<string, number>()
    for (const [id, record] of this.items)
      if (record.mutableGold) {
        if (!integer(record.entity.item.invLocation) || record.entity.item.invLocation < 0)
          throw new Error('Invalid initial Gold grid location')
        locations.set(id, record.entity.item.invLocation)
        record.groundCapable = true
        record.visualComponent = record.entity.visual
        record.entity.ground = record.initialOwner === null
        this.nativeItemPoses.set(id, this.captureNativePose(record.entity))
        this.nativeItemParents.set(id, record.entity.item.parent)
        if (record.initialOwner) owners.add(record.initialOwner)
      }
    for (const id of owners)
      if (!this.owners.has(id) || this.owners.get(id)!.component.inventory.some((entry, index) => entry.slot !== index))
        throw new Error('Original inventory list is not dense')
    // The validator sees source positions, never a synthesized one-cell layout.
    const snapshot = this.rawSnapshot()
    for (const item of snapshot.items)
      if (this.items.get(item.id)!.mutableGold) item.inventoryLocation = locations.get(item.id)!
    validate(snapshot, this.items, this.owners)
    this.nativeGoldLocations = locations
    this.nativeGoldOwners = owners
    this.fixedNativeGoldOwners = new Set(owners)
    this.validateOriginalGrid = validate
    this.originalGoldGrid = true
    this.#mutationVersion++
  }

  /** Currency must attest the source recipient first. This capability owns
   * the native dense-list/grid partition and grants no container access. */
  stageOriginalGoldRecipient(id: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      id = id === this.actor.id ? this.actor.sourcePath : id
      const owner = this.owners.get(id)
      if (
        !this.originalGoldGrid ||
        !owner ||
        owner.entity.base.type !== 'Npc' ||
        owner.entity.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
        owner.component.inventory.some((entry, index) => entry.slot !== index)
      )
        throw new Error('Unreviewed original Gold recipient')
      const candidate = this.candidate(draft)
      if (!candidate.originalGoldRecipients.has(id)) {
        candidate.originalGoldRecipients.add(id)
        candidate.inventoryChanged = true
      }
    })
  }

  goldRecord(entity: ItemEntity): ItemRecord {
    const identification = this.enrollIdentification(entity)
    if (
      !this.goldReview?.(entity) ||
      !entity.gold ||
      entity.base.type !== 'Gold' ||
      !entity.sourcePath ||
      !sameAuthorityWorld(this.bindingMap, entity.map) ||
      !validPosition(position(entity))
    )
      throw new Error('Unreviewed dynamic Gold')
    const flags = [...entity.base.flags]
    if (!flags.includes('Inventory')) flags.push('Inventory')
    return {
      initialMap: entity.map,
      entity,
      initialOwner: null,
      initialSlot: null,
      type: 'Gold',
      prototypeId: entity.base.prototype,
      invLocation: entity.item.invLocation,
      initialLocation: position(entity),
      identity: this.itemIdentity(entity, { invLocation: entity.item.invLocation, baseFlags: flags }, true),
      weightIdentity: weightIdentity(entity),
      baseComponent: entity.base,
      itemComponent: entity.item,
      goldComponent: entity.gold,
      initialBaseFlags: flags,
      initialOffset: entity.base.offset ? { ...entity.base.offset } : undefined,
      mutableGold: true,
      dynamicGold: true,
      ...(this.originalGoldGrid ? { groundCapable: true, visualComponent: entity.visual } : {}),
      ...(identification ? { identification } : {}),
    }
  }

  activeGoldRecords(): ReadonlyMap<string, ItemRecord> {
    return new Map([...this.items].filter(([, record]) => record.dynamicGold))
  }

  stageGoldBirth(record: ItemRecord, draft: ScriptTransactionDraft, sourceFlags?: readonly string[]): void {
    const candidate = this.candidate(draft),
      id = record.entity.sourcePath
    if (!record.dynamicGold || !this.goldReview?.(record.entity) || candidate.records.has(id))
      throw new Error('Duplicate or unreviewed Gold birth')
    candidate.records.set(id, record)
    candidate.snapshot.items.push({
      id,
      parent: null,
      groundLocation: this.originalGoldGrid ? [...record.initialLocation!] : null,
      ...(this.multipleMaps ? { groundMapId: this.originalGoldGrid ? authorityMapId(record.initialMap) : null } : {}),
      ...(this.originalGoldGrid ? { nativePose: this.birthNativePose(record) } : {}),
      ...(record.identification ? { identified: record.identification.initiallyIdentified } : {}),
      ...(this.originalGoldGrid ? { inventoryLocation: record.invLocation } : {}),
    })
    if (this.originalGoldGrid) {
      if (!sourceFlags) throw new Error('Native Gold birth source flags are unavailable')
      this.stagePrototypeBirthSpatial(record.entity, sourceFlags, draft, {
        map: record.initialMap,
        location: record.initialLocation!,
      })
    } else {
      // This named owned profile declares a modern single-pile admission;
      // it does not inherit the native prototype/world-entry claim.
      this.itemSpatialOperations.append(draft, {
        kind: 'birth',
        actor: record.entity,
        from: null,
        to: this.itemSpatialState(id, draft),
      })
    }
  }

  ownedEntries(id: string, draft?: ScriptTransactionDraft): readonly InventoryEntry[] {
    if (id === this.actor.id) id = this.actor.sourcePath
    const owner = this.inventoryOwnerRecord(id, draft)
    if (!owner) throw new Error('Unknown inventory owner')
    const value = draft ? this.candidates.get(draft)?.snapshot.owners.find(row => row.id === id)?.items : undefined
    return copyEntries(value ?? owner.component.inventory)
  }

  /** Read the native count independently of the list. In particular, repair
   * admission must not silently turn a malformed count into list.length. */
  inventoryOwnerView(id: string, draft?: ScriptTransactionDraft): OwnershipOwnerView {
    if (id === this.actor.id) id = this.actor.sourcePath
    const owner = this.inventoryOwnerRecord(id, draft)
    if (!owner) throw new Error('Unknown inventory owner')
    const row = draft ? this.candidates.get(draft)?.snapshot.owners.find(value => value.id === id) : undefined
    return Object.freeze({
      entity: owner.entity,
      inventoryIndex: row ? row.inventoryIndex : owner.component.inventoryIndex,
      entries: Object.freeze(
        copyEntries(row ? row.items : owner.component.inventory).map(entry => Object.freeze(entry)),
      ),
    })
  }
  /**461410 input for an actual current native creature, including candidate
   * Ammo quantities and item births. No caller-provided weights or capacities. */
  nativeOwnerWeight(
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
    source?: Readonly<{
      sources: OriginalNpcEquipmentContentBindings['sources']
      metadata: OriginalNpcEquipmentContent
    }>,
  ): number {
    const candidate = this.candidate(draft),
      view = this.inventoryOwnerView(actor.sourcePath, draft)
    if (
      view.entity !== actor ||
      actor.map !== this.map ||
      !['Pc', 'Npc'].includes(actor.base.type) ||
      view.inventoryIndex !== view.entries.length ||
      view.entries.length > 1024
    )
      throw new Error('Actual complete native critter inventory required')
    const review = () => {
      if (source)
        assertOriginalNpcEquipmentContent(source.metadata, {
          sources: source.sources,
          manager: this.map.entityManager as unknown as Manager,
          map: this.map,
          actor,
        })
    }
    review()
    const universe = this.candidateUniverse(candidate),
      seen = new Set<string>(),
      weights: { weight: number }[] = []
    for (const entry of view.entries) {
      const item = this.itemView(entry.id, draft)
      if (
        seen.has(entry.id) ||
        !item ||
        item.destroyed ||
        item.parent !== actor.sourcePath ||
        item.entity.map !== actor.map
      )
        throw new Error('Current unique native held item required')
      seen.add(entry.id)
      const initial = source && readOriginalNpcEquipmentItem(source.metadata, item.entity)
      if (!initial || item.entity.base.type === 'Ammo') {
        weights.push({ weight: this.weightOf(entry.id, universe, draft) })
        continue
      }
      const raw = createAuthorityRawPlanningData()
      try {
        const component = readAuthorityRawPlanningField(raw, item.entity, 'item'),
          base = readAuthorityRawPlanningField(raw, component, 'weight'),
          adjustment = readAuthorityRawPlanningField(raw, component, 'magicWeightAdj')
        if (
          base !== initial.sourceWeight.base ||
          adjustment !== initial.sourceWeight.magicAdjustment ||
          !integer(base) ||
          base < 0 ||
          base > 0x7fffffff ||
          adjustment !== 0
        )
          throw new Error('Initial NPC weight requires its exact unadjusted source fields')
        // Gold is weightless. All remaining non-Ammo items use the same native
        // signed base+adjustment formula; their class grants no quantity read.
        weights.push({
          weight: originalInventoryItemWeight({
            type: item.entity.base.type === 'Gold' ? 'Gold' : 'Armor',
            baseWeight: base,
            effectiveMagicWeightAdjustment: 0,
            ammoQuantity: null,
          }),
        })
        assertAuthorityRawPlanningData(raw)
        review()
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
    }
    const weight = this.totalWeight(weights),
      after = this.inventoryOwnerView(actor.sourcePath, draft)
    candidate.checkBaseline()
    review()
    if (
      after.entity !== actor ||
      after.inventoryIndex !== view.inventoryIndex ||
      JSON.stringify(after.entries) !== JSON.stringify(view.entries)
    )
      throw new Error('Native held inventory changed during weight query')
    return weight
  }

  /** Passive canonical held projection for a separate genuine planning
   * reservation. No Source validator, item getter, callback or draft method
   * runs here. The returned DATA is not an ownership/transfer capability. */
  readNativePlanningHeld(
    raw: AuthorityRawPlanningData,
    actor: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): InventoryNativePlanningHeld {
    const table = this.#nativePlanningCandidates
    if (readAuthorityRawPlanningOwn(raw, this, 'candidates') !== table)
      throw new Error('Native planning Ownership candidate table was replaced')
    const field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k),
      list = (o: unknown) => readAuthorityRawPlanningArray(raw, o),
      map = (o: unknown) => readAuthorityRawPlanningMap(raw, o),
      find = (rows: readonly (readonly [unknown, unknown])[], key: unknown) => {
        for (let i = 0; i < rows.length; i++) if (rows[i]![0] === key) return rows[i]![1]
        return undefined
      },
      ownerId = field(actor, 'sourcePath'),
      actorMap = field(actor, 'map'),
      candidate = equipmentApply(equipmentWeakGet, this.#nativePlanningCandidates, [draft]) as
        | OwnershipCandidate
        | undefined,
      committedOwners = map(field(this, 'owners')),
      committedItems = map(field(this, 'items')),
      candidateOwners = candidate ? map(field(candidate, 'owners')) : null,
      candidateItems = candidate ? map(field(candidate, 'records')) : null,
      owner = find(candidateOwners ?? committedOwners, ownerId) ?? find(committedOwners, ownerId)
    if (typeof ownerId !== 'string' || !owner || field(owner, 'entity') !== actor)
      throw new Error('Native planning requires the actual canonical inventory owner')
    let ownerRow: unknown,
      items: readonly unknown[] = [],
      destroyed: readonly unknown[] = []
    if (candidate) {
      const snapshot = field(candidate, 'snapshot'),
        owners = list(field(snapshot, 'owners'))
      items = list(field(snapshot, 'items'))
      destroyed = list(field(snapshot, 'destroyed'))
      for (let i = 0; i < owners.length; i++)
        if (field(owners[i], 'id') === ownerId) {
          if (ownerRow) throw new Error('Duplicate canonical planning holder')
          ownerRow = owners[i]
        }
    }
    const component = field(owner, 'component'),
      entries = list(ownerRow ? field(ownerRow, 'items') : field(component, 'inventory')),
      count = ownerRow ? field(ownerRow, 'inventoryIndex') : field(component, 'inventoryIndex')
    if (!Number.isInteger(count) || count !== entries.length || entries.length > 1024)
      throw new Error('Complete native planning inventory count/list required')
    const result: InventoryNativePlanningHeld['items'][number][] = [],
      seen = new Set<string>(),
      committedDestroyed = map(field(this, 'destroyed'))
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i],
        id = field(entry, 'id'),
        slot = field(entry, 'slot')
      if (typeof id !== 'string' || seen.has(id) || !Number.isSafeInteger(slot))
        throw new Error('Unique dense canonical planning entries required')
      seen.add(id)
      const record = find(candidateItems ?? committedItems, id) ?? find(committedItems, id),
        entity = record ? (field(record, 'entity') as ItemEntity) : undefined
      if (!entity || field(entity, 'sourcePath') !== id || field(entity, 'map') !== actorMap)
        throw new Error('Native planning held record/allocation changed')
      if (!candidate && committedDestroyed.some(pair => pair[0] === id))
        throw new Error('Destroyed item remains in native planning holder')
      let row: unknown
      for (let j = 0; j < items.length; j++)
        if (field(items[j], 'id') === id) {
          if (row) throw new Error('Duplicate canonical planning item')
          row = items[j]
        }
      for (let j = 0; j < destroyed.length; j++)
        if (field(destroyed[j], 'id') === id) throw new Error('Destroyed item remains in native planning holder')
      const item = field(entity, 'item'),
        parent = row ? field(row, 'parent') : field(item, 'parent'),
        candidateLocation = row ? field(row, 'inventoryLocation') : undefined,
        // OwnershipSnapshot stores an override only for admitted mutable grid
        // items. Starter Armor and ordinary carried items keep their genuine
        // live location, exactly as itemView does. A candidate row alone does
        // not imply that its optional location field has been written.
        invLocation = candidateLocation === undefined ? field(item, 'invLocation') : candidateLocation
      if (
        parent !== ownerId ||
        typeof invLocation !== 'number' ||
        !Number.isInteger(invLocation) ||
        invLocation < -0x80000000 ||
        invLocation > 0x7fffffff
      )
        throw new Error('Native planning reciprocal item parent/location changed')
      const removed = candidate ? readAuthorityRawPlanningMap(raw, field(candidate, 'removed')) : [],
        forced = candidate ? readAuthorityRawPlanningMap(raw, field(candidate, 'forced')) : []
      if (removed.some(pair => pair[0] === id) || forced.some(pair => pair[0] === id))
        throw new Error('Removed item remains in native planning holder')
      if (
        !row &&
        (readAuthorityRawPlanningFlags(raw, field(field(entity, 'base'), 'flags'), damageWearBaseFlags) &
          (2 ** damageWearBaseFlags.indexOf('Inventory'))) ===
          0
      )
        throw new Error('Native planning held item lacks Inventory projection')
      result.push(Object.freeze({ id, slot: slot as number, invLocation, entity }))
    }
    assertAuthorityRawPlanningData(raw)
    return Object.freeze({ actor, ownerId, inventoryIndex: count as number, items: Object.freeze(result) })
  }
  /**4612A0's Inventory-bit/parent query from the canonical candidate. The
   * caller owns the live World/draft/Reference tuple. DATA returned here is
   * neither permission to use the item nor a retained ownership capability. */
  readNativePlanningItemParent(
    raw: AuthorityRawPlanningData,
    item: ItemEntity,
    draft: ScriptTransactionDraft,
  ): Readonly<{ found: 0 | 1; parent: AuthorityEntity | null }> {
    const table = this.#nativePlanningCandidates
    if (readAuthorityRawPlanningOwn(raw, this, 'candidates') !== table)
      throw new Error('Native item parent candidate table was replaced')
    const field = (o: unknown, k: PropertyKey) => readAuthorityRawPlanningField(raw, o, k),
      entries = (o: unknown) => readAuthorityRawPlanningMap(raw, o),
      list = (o: unknown) => readAuthorityRawPlanningArray(raw, o),
      find = (rows: readonly (readonly [unknown, unknown])[], key: unknown) => rows.find(row => row[0] === key)?.[1],
      id = field(item, 'sourcePath'),
      candidate = equipmentApply(equipmentWeakGet, table, [draft]) as OwnershipCandidate | undefined,
      record =
        find(candidate ? entries(field(candidate, 'records')) : entries(field(this, 'items')), id) ??
        find(entries(field(this, 'items')), id)
    if (
      typeof id !== 'string' ||
      !record ||
      field(record, 'entity') !== item ||
      !ITEM_TYPES.has(field(field(item, 'base'), 'type') as string)
    )
      throw new Error('Actual canonical native item parent operand required')
    const snapshot = candidate ? field(candidate, 'snapshot') : null,
      rows = snapshot ? list(field(snapshot, 'items')) : [],
      matches = rows.filter(row => field(row, 'id') === id)
    if (matches.length > 1) throw new Error('Duplicate native item parent candidate')
    const row = matches[0],
      destroyed = snapshot
        ? list(field(snapshot, 'destroyed')).some(row => field(row, 'id') === id)
        : find(entries(field(this, 'destroyed')), id) !== undefined,
      removed = candidate && find(entries(field(candidate, 'removed')), id) !== undefined,
      forced = candidate && find(entries(field(candidate, 'forced')), id) !== undefined
    if (destroyed || removed || forced) {
      assertAuthorityRawPlanningData(raw)
      return equipmentFreeze({ found: 0, parent: null })
    }
    const flags = readAuthorityRawPlanningFlags(raw, field(field(item, 'base'), 'flags'), damageWearBaseFlags),
      nativeItem =
        field(record, 'nativeItem') === true &&
        field(record, 'type') !== 'Gold' &&
        equipmentApply(equipmentWeakGet, field(this, 'nativeItemRecords'), [item]) === record,
      // A canonical candidate owns the Inventory flag when it owns placement.
      // Other immutable carried items retain their actual raw flag.
      inventory =
        row && (field(record, 'groundCapable') === true || nativeItem)
          ? field(row, 'parent') !== null
          : row && field(record, 'mutableGold') === true
            ? field(row, 'parent') !== null || (flags & 0x1000) !== 0
            : (flags & 0x1000) !== 0
    if (!inventory) {
      assertAuthorityRawPlanningData(raw)
      return equipmentFreeze({ found: 0, parent: null })
    }
    const parent = row ? field(row, 'parent') : field(field(item, 'item'), 'parent')
    if (parent === null) {
      assertAuthorityRawPlanningData(raw)
      return equipmentFreeze({ found: 1, parent: null })
    }
    const holder =
        find(candidate ? entries(field(candidate, 'owners')) : entries(field(this, 'owners')), parent) ??
        find(entries(field(this, 'owners')), parent),
      actor = holder ? (field(holder, 'entity') as AuthorityEntity) : undefined
    if (typeof parent !== 'string' || !actor) throw new Error('Native item parent has no canonical holder')
    const held = equipmentApply(nativePlanningHeld, this, [raw, actor, draft]) as InventoryNativePlanningHeld
    if (held.items.filter(row => row.entity === item).length !== 1)
      throw new Error('Native item parent requires reciprocal canonical membership')
    assertAuthorityRawPlanningData(raw)
    return equipmentFreeze({ found: 1, parent: actor })
  }
  /** Actual defining-owner capture only. The caller enters this inside its
   * real native guard; no image or successful review survives an operation. */
  captureOriginalNpcEquipmentSelection(
    service: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
    draft: ScriptTransactionDraft,
  ): InventoryOriginalNpcEquipmentSelection | null {
    const enrollment = equipmentEnrollment(service, expected),
      root = enrollment.root,
      actor = expected.actor
    if (
      root !== expected.root ||
      root.ownership !== this ||
      root.map !== this.bindingMap ||
      root.manager !== this.bindingMap.entityManager ||
      enrollment.metadata !== expected.metadata ||
      enrollment.owners.options.actor !== actor ||
      equipmentApply(equipmentMapGet, this.#sourceEquipmentOwners, [actor.sourcePath]) !== actor
    )
      throw new Error('Selection requires the genuine same-world Equipment holder')
    // The experimental census has not admitted the new Ammo metadata role.
    const ammoProfile = npcPickupDescriptor(this, 'ammoReview')
    if (ammoProfile && (!npcPickupHasOwn(ammoProfile, 'value') || ammoProfile.value !== undefined)) return null
    const recipe = createAuthorityRawPlanningData(),
      checks: (() => void)[] = [],
      seen = new Set<object>(),
      field = (object: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, object, key)
    let candidate: OwnershipCandidate | undefined
    try {
      const activeDrafts = field(root.scripts.engine, 'activeDrafts')
      // Native receiver probe precedes all table descriptor reads. An unknown
      // Proxy/table/has override keeps the old authentication/query path.
      equipmentApply(selectionWeakHas, activeDrafts, [draft])
      if (selectionPrototype(activeDrafts) !== WeakMap.prototype || field(activeDrafts, 'has') !== selectionWeakHas) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      equipmentApply(selectionEngineDraft, root.scripts.engine, [draft])
      // Admission is DATA/method shape only. Unknown providers keep the complete
      // old path; no semantic validation failure is converted into fallback.
      if (selectionPrototype(this) !== inventorySelectionPrototype) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      for (let index = 0; index < inventorySelectionMethods.length; index++) {
        const saved = inventorySelectionMethods[index]!
        if (field(this, saved[0]) !== saved[1]) {
          disposeAuthorityRawPlanningData(recipe)
          return null
        }
      }
      // The two defining getters are not invoked by admission. Pin their exact
      // descriptors and forbid own shadows before original semantic validation.
      for (let index = 0; index < inventorySelectionAccessors.length; index++) {
        const saved = inventorySelectionAccessors[index]!,
          review = () => {
            if (
              npcPickupDescriptor(this, saved[0]) ||
              !sameDescriptor(npcPickupDescriptor(inventorySelectionPrototype, saved[0]), saved[1])
            )
              throw new Error('Selection accessor dispatch changed')
          }
        review()
        checks.push(review)
      }
      const providers = equipmentApply(equipmentWeakGet, this.#equipmentSelectionProviders, [actor]) as
        | readonly (readonly [PropertyKey, unknown])[]
        | undefined
      if (!providers) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      for (let index = 0; index < providers.length; index++) {
        const saved = providers[index]!
        if (field(this, saved[0]) !== saved[1]) {
          disposeAuthorityRawPlanningData(recipe)
          return null
        }
      }
      // Born/copied/generated and retained container source closures retain the
      // old complete path. Fixed carried-armor/quarantine roles must still be
      // the defining owner's exact Server-enrolled functions, not just DATA.
      selectionWeakBindings(recipe, this, checks, seen)
      const nested = equipmentApply(equipmentWeakGet, this.#equipmentSelectionNested, [actor]) as
        | Readonly<{
            armor: readonly (readonly [unknown, unknown])[]
            quarantine: readonly (readonly [ReviewedUnlistedInventoryItem, unknown])[]
          }>
        | undefined
      if (!nested) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      const nestedCurrent = () => {
        if (equipmentApply(equipmentMapSize, this.retainedContainers, []) !== 0) return false
        let generated = true
        equipmentApply(equipmentMapEach, this.generatedGroups, [
          (group: GeneratedOwnerRecord) => {
            const input = equipmentApply(equipmentWeakGet, this.#equipmentGeneratedInputs, [group])
            if (!input || !equipmentGeneratedInputCurrent(input, this, true)) generated = false
          },
        ])
        if (!generated) return false
        let index = 0,
          current = true
        equipmentApply(equipmentMapEach, this.carriedArmor, [
          (value: unknown, key: unknown) => {
            const row = nested.armor[index++]
            if (!row || row[0] !== key || row[1] !== value) current = false
          },
        ])
        if (!current || index !== nested.armor.length || this.quarantinedItems.length !== nested.quarantine.length)
          return false
        for (let at = 0; at < nested.quarantine.length; at++) {
          const row = nested.quarantine[at]!
          if (
            this.quarantinedItems[at] !== row[0] ||
            equipmentApply(equipmentWeakGet, this.quarantineCensusReviews, [row[0]]) !== row[1]
          )
            return false
        }
        return true
      }
      if (!nestedCurrent()) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      checks.push(() => {
        if (!nestedCurrent()) throw new Error('Selection defining nested Source provider changed')
      })
      for (const name of inventorySelectionFields) selectionData(recipe, field(this, name), checks, seen)
      equipmentApply(equipmentMapEach, this.generatedGroups, [
        (group: GeneratedOwnerRecord) => selectionGeneratedShape(recipe, root.manager, group, checks, seen),
      ])
      selectionCensusShape(recipe, this.bindingMap, root.manager, checks, seen)
      const candidates = field(this, 'candidates')
      if (
        !candidates ||
        typeof candidates !== 'object' ||
        npcPickupIsProxy(candidates) ||
        selectionPrototype(candidates) !== WeakMap.prototype ||
        Object.hasOwn(candidates, 'get') ||
        Object.hasOwn(candidates, 'has')
      ) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      candidate = equipmentApply(equipmentWeakGet, candidates, [draft]) as OwnershipCandidate | undefined
      selectionData(recipe, candidate, checks, seen)
      const preview = equipmentApply(inventorySelectionOwnerView, this, [actor.sourcePath, draft]) as OwnershipOwnerView
      if (preview.entity !== actor || preview.entries.length > MAX_ITEMS) {
        disposeAuthorityRawPlanningData(recipe)
        return null
      }
      const registry = this.bindingMap.entityManager.entities,
        actorTemplate = expected.metadata.actorSource.raw as Record<string, unknown>
      // The pure actor operand is Spell.flags. Census already fences current
      // pose/inventory; unvisited waypoint/other service objects stay lazy.
      if (actorTemplate.Spell) selectionSourceShape(recipe, field(actor, 'spell'), actorTemplate.Spell, checks, seen)
      for (let index = 0; index < preview.entries.length; index++) {
        const id = preview.entries[index]!.id,
          record = equipmentApply(equipmentMapGet, candidate?.records ?? this.items, [id]) as ItemRecord | undefined
        if (!record) {
          disposeAuthorityRawPlanningData(recipe)
          return null
        }
        let template: Record<string, unknown> | undefined
        for (let mapIndex = 0; mapIndex < root.sources.maps.length && !template; mapIndex++) {
          const objects = root.sources.maps[mapIndex]!.proof.objects
          for (let objectIndex = 0; objectIndex < objects.length; objectIndex++)
            if (objects[objectIndex]!.census.relativePath === id) {
              template = objects[objectIndex]!.projectedDocument as Record<string, unknown>
              break
            }
        }
        // Newborn/copied providers have no actual fixed Ground row here. They
        // retain their independent complete old query path.
        if (!template) {
          disposeAuthorityRawPlanningData(recipe)
          return null
        }
        for (const name of Object.keys(template)) {
          const component = name[0]!.toLowerCase() + name.slice(1)
          selectionSourceShape(recipe, field(record.entity, component), template[name], checks, seen)
        }
        if (registry !== this.bindingMap.entityManager.entities) {
          disposeAuthorityRawPlanningData(recipe)
          return null
        }
      }
    } catch (_admission) {
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    let live = true,
      pure = false,
      census: OwnershipValidationCensus | undefined
    const decline = (): null => {
      live = false
      checks.length = 0
      equipmentApply(selectionSetClear, seen, [])
      census = undefined
      disposeAuthorityRawPlanningData(recipe)
      return null
    }
    const close = () => {
      if (!live) throw new Error('Equipment selection projection expired')
      assertAuthorityRawPlanningData(recipe)
      equipmentApply(selectionEngineDraft, root.scripts.engine, [draft])
      if (equipmentApply(equipmentWeakGet, this.candidates, [draft]) !== candidate)
        throw new Error('Equipment selection candidate changed')
      for (let index = 0; index < checks.length; index++) checks[index]!()
      census?.assertCurrent()
      assertAuthorityRawPlanningData(recipe)
    }
    try {
      // Exactly one complete ownership pass creates the actual saved census.
      // Every Source provider below still closes that census immediately.
      census = this.#validateCurrentAndInventory(false).census
      close()
      const owner = equipmentApply(inventorySelectionOwnerView, this, [actor.sourcePath, draft]) as OwnershipOwnerView
      close()
      if (
        owner.entity !== actor ||
        !Number.isInteger(owner.inventoryIndex) ||
        owner.inventoryIndex < 0 ||
        owner.inventoryIndex > MAX_ITEMS ||
        owner.entries.length !== owner.inventoryIndex
      )
        return decline()
      const rows: {
          id: string
          slot: number
          entity: ItemEntity
          live: OwnershipItemView
          candidate: OwnershipItemView
        }[] = [],
        ids = new Set<string>(),
        slots = new Set<number>()
      for (let index = 0; index < owner.entries.length; index++) {
        const entry = owner.entries[index]!
        if (
          typeof entry.id !== 'string' ||
          ids.has(entry.id) ||
          !Number.isInteger(entry.slot) ||
          entry.slot < 0 ||
          slots.has(entry.slot)
        )
          return decline()
        ids.add(entry.id)
        slots.add(entry.slot)
        const before = equipmentApply(inventorySelectionItemView, this, [entry.id]) as OwnershipItemView | null
        close()
        const current = equipmentApply(inventorySelectionItemView, this, [entry.id, draft]) as OwnershipItemView | null
        close()
        if (
          !before ||
          !current ||
          before.entity !== current.entity ||
          before.destroyed ||
          current.destroyed ||
          before.parent !== actor.sourcePath ||
          current.parent !== actor.sourcePath
        )
          return decline()
        rows.push(
          equipmentFreeze({
            id: entry.id,
            slot: entry.slot,
            entity: current.entity,
            live: equipmentFreeze({ ...before, location: equipmentFreeze([...before.location]) as Position }),
            candidate: equipmentFreeze({ ...current, location: equipmentFreeze([...current.location]) as Position }),
          }),
        )
      }
      close()
      this.#selectionDiagnostics.captures++
      return equipmentFreeze({
        actor,
        inventoryIndex: owner.inventoryIndex,
        rows: equipmentFreeze(rows),
        review: close,
        markPure: () => {
          close()
          if (!pure) {
            pure = true
            this.#selectionDiagnostics.pureSelections++
          }
        },
        dispose: (reason: 'end' | 'effect' | 'provider' = 'end') => {
          if (!live) return
          live = false
          this.#selectionDiagnostics.releases++
          if (reason === 'effect') this.#selectionDiagnostics.effectBoundaries++
          checks.length = 0
          equipmentApply(selectionSetClear, seen, [])
          census = undefined
          disposeAuthorityRawPlanningData(recipe)
        },
      })
    } catch (error) {
      try {
        close()
      } catch (closing) {
        const faults = [error, closing]
        npcPickupDefine(faults, npcPickupIteratorKey, {
          __proto__: null,
          value: npcPickupIterator,
        } as PropertyDescriptor)
        throw new npcPickupAggregate(faults, 'Equipment semantic capture and independent DATA close failed')
      } finally {
        live = false
        checks.length = 0
        equipmentApply(selectionSetClear, seen, [])
        disposeAuthorityRawPlanningData(recipe)
      }
      throw error
    }
  }
  originalNpcEquipmentSelectionDiagnostics(): InventoryOriginalNpcEquipmentSelectionDiagnostics {
    if (!ownershipBindings.has(this)) throw new Error('Genuine inventory owner required')
    return equipmentFreeze({ ...this.#selectionDiagnostics })
  }

  /** Callback-free selected wearer image only. The string contains detached
   * scalars, not permission or a cached source-review verdict. The caller owns
   * Engine/draft authentication and retains all ordinary lineage checks. */
  sourcePcDamageWearFingerprint(actor: ActorEntity, draft: ScriptTransactionDraft): string {
    const binding = equipmentApply(equipmentWeakGet, ownershipBindings, [this]) as
      | { map: AuthorityMap; actor: ActorEntity }
      | undefined
    if (!binding || binding.actor !== actor) throw new damageWearError('Genuine selected inventory wearer required')
    const raw = damageWearRawCreate()
    try {
      const own = (object: unknown, key: PropertyKey) => damageWearRawOwn(raw, object, key),
        field = (object: unknown, key: PropertyKey) => damageWearRawField(raw, object, key),
        get = (map: unknown, key: unknown) => equipmentApply(equipmentMapGet, map, [key]),
        array = (value: unknown) => damageWearRawArray(raw, value),
        list = () => damageWearSetPrototype([] as unknown[], null),
        dictionary = () => damageWearCreate(null) as Record<string, unknown>,
        append = (target: unknown[], value: unknown) =>
          npcPickupDefine(target, damageWearString(target.length), {
            __proto__: null,
            value,
            enumerable: true,
            writable: true,
            configurable: true,
          } as PropertyDescriptor),
        selected = (input: unknown, wanted: string): unknown => {
          const rows = array(input)
          let found: unknown
          for (let index = 0; index < rows.length; index++) {
            const row = rows[index]
            if (own(row, 'id') === wanted) {
              if (found) throw new damageWearError('Duplicate selected inventory row')
              found = row
            }
          }
          return found
        }
      if (own(this, 'bindingMap') !== binding.map || own(this, 'actor') !== actor)
        throw new damageWearError('Selected inventory binding changed')
      const candidate = equipmentApply(equipmentWeakGet, own(this, 'candidates'), [draft]) as
          | OwnershipCandidate
          | undefined,
        snapshot = candidate ? own(candidate, 'snapshot') : undefined,
        ownerId = own(actor, 'sourcePath')
      if (typeof ownerId !== 'string' || (candidate && own(candidate, 'sealed') !== false))
        throw new damageWearError('Current unsealed selected inventory required')
      const records = candidate ? own(candidate, 'records') : own(this, 'items'),
        canonicalRecords = own(this, 'items'),
        owners = candidate ? own(candidate, 'owners') : own(this, 'owners'),
        owner = get(owners, ownerId),
        component = own(owner, 'component'),
        ownerRow = snapshot ? selected(own(snapshot, 'owners'), ownerId) : undefined,
        entries = ownerRow ? own(ownerRow, 'items') : field(component, 'inventory'),
        count = ownerRow ? own(ownerRow, 'inventoryIndex') : field(component, 'inventoryIndex'),
        rows = array(entries),
        image = dictionary(),
        parts = list()
      if (
        own(owner, 'entity') !== actor ||
        !damageWearInteger(count) ||
        (count as number) < 0 ||
        (count as number) > MAX_ITEMS ||
        rows.length !== count
      )
        throw new damageWearError('Selected inventory count/list changed')
      image.ownerId = ownerId
      image.inventoryIndex = count
      image.items = parts
      for (let index = 0; index < rows.length; index++) {
        const entry = rows[index],
          id = own(entry, 'id'),
          slot = own(entry, 'slot')
        if (typeof id !== 'string' || !damageWearInteger(slot))
          throw new damageWearError('Selected inventory DATA required')
        const record = get(records, id),
          entity = own(record, 'entity'),
          item = own(entity, 'item'),
          base = own(entity, 'base'),
          row = snapshot ? selected(own(snapshot, 'items'), id) : undefined,
          destroyed = snapshot
            ? !!selected(own(snapshot, 'destroyed'), id)
            : get(own(this, 'destroyed'), id) !== undefined,
          removed = candidate ? get(own(candidate, 'removed'), id) !== undefined : false,
          forced = candidate ? get(own(candidate, 'forced'), id) !== undefined : false,
          parent = row ? own(row, 'parent') : field(item, 'parent'),
          candidateLocation = row ? own(row, 'inventoryLocation') : undefined,
          location = destroyed || removed || forced ? -1 : (candidateLocation ?? field(item, 'invLocation')),
          flags = damageWearRawFlags(raw, field(base, 'flags'), damageWearBaseFlags),
          ground = field(record, 'groundCapable') === true,
          mutableGold = field(record, 'mutableGold') === true,
          nativeItem = field(record, 'nativeItem') === true,
          nativeMatch = equipmentApply(equipmentWeakGet, own(this, 'nativeItemRecords'), [entity]) === record,
          nativeEligible = nativeItem && own(record, 'type') !== 'Gold' && nativeMatch,
          projected = destroyed
            ? false
            : row && (ground || nativeEligible || removed || forced)
              ? parent !== null
              : row && mutableGold
                ? parent !== null || (flags & 0x1000) !== 0
                : (flags & 0x1000) !== 0,
          identity = own(record, 'identity'),
          entityId = own(entity, 'id'),
          sourcePath = own(entity, 'sourcePath'),
          part = dictionary()
        if (
          typeof identity !== 'string' ||
          typeof entityId !== 'string' ||
          typeof sourcePath !== 'string' ||
          (parent !== null && typeof parent !== 'string') ||
          !damageWearInteger(location)
        )
          throw new damageWearError('Selected item scalar identity required')
        part.id = id
        part.slot = slot
        part.recordIdentity = identity
        part.sameCanonicalRecord = get(canonicalRecords, id) === record
        part.entityId = entityId
        part.sourcePath = sourcePath
        part.parent = parent
        part.invLocation = location
        part.destroyed = destroyed
        part.sameOwnerMap = own(entity, 'map') === own(actor, 'map')
        part.sameOwnerManager = own(entity, 'manager') === own(actor, 'manager')
        part.projectedInventory = projected
        part.flags = flags
        part.groundCapable = ground
        part.mutableGold = mutableGold
        part.nativeItem = nativeItem
        part.nativeMatch = nativeMatch
        part.removed = removed
        part.forced = forced
        append(parts, part)
      }
      damageWearRawAssert(raw)
      // All serialized values are primitives or fresh null-prototype DATA;
      // inherited toJSON/accessors/iterators cannot observe this final close.
      return damageWearJson(image)
    } finally {
      damageWearRawDispose(raw)
    }
  }

  /** Normal source transfer hooks/permission checks belong to the caller. This
   * capability stages only the sole reciprocal ownership/list mutation. */
  stageGoldTransfer(
    id: string,
    ownerId: string,
    slot: number,
    draft: ScriptTransactionDraft,
    inventoryLocation?: number,
  ): void {
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    const candidate = this.candidate(draft),
      record = candidate.records.get(id),
      view = this.itemView(id, draft)
    const destination = candidate.snapshot.owners.find(owner => owner.id === ownerId)
    if (
      !record?.mutableGold ||
      !this.goldReview?.(record.entity) ||
      !view ||
      view.destroyed ||
      !destination ||
      !integer(slot) ||
      slot < 0 ||
      slot >= (this.originalGoldGrid ? MAX_ITEMS : 960)
    )
      throw new Error('Unreviewed Gold insertion')
    if (
      this.originalGoldGrid
        ? !candidate.originalGoldRecipients.has(ownerId) ||
          !integer(inventoryLocation) ||
          inventoryLocation < 0 ||
          inventoryLocation >= (candidate.owners.get(ownerId)!.entity.base.type === 'Container' ? 960 : 120)
        : inventoryLocation !== undefined
    )
      throw new Error('Unreviewed Gold grid location')
    const from = this.itemSpatialBefore(id, draft, 'held-insert'),
      picked = candidate.picked.get(id)
    if (picked !== undefined && picked !== ownerId) throw new Error('Gold pickup recipient changed before insertion')
    if (view.parent !== null && picked === undefined) {
      const source = candidate.snapshot.owners.find(owner => owner.id === view.parent)
      if (!source || source.items.filter(row => row.id === id).length !== 1)
        throw new Error('Gold removal is not reciprocal')
      const dense =
        this.originalGoldGrid ||
        this.nativeInventoryList(view.parent, source.items, candidate.records, candidate.originalGoldRecipients)
      const remaining = source.items.filter(row => row.id !== id)
      source.items = dense
        ? this.compactInventoryList(view.parent, remaining, candidate.records, candidate.originalGoldRecipients, draft)
        : remaining
      source.inventoryIndex = source.items.length
    }
    const denseDestination = this.nativeInventoryList(
      ownerId,
      destination.items,
      candidate.records,
      candidate.originalGoldRecipients,
    )
    if ((this.originalGoldGrid || denseDestination) && slot !== destination.items.length)
      throw new Error('Original insertion must append to the ordered list')
    if (denseDestination)
      destination.items = this.compactInventoryList(
        ownerId,
        destination.items,
        candidate.records,
        candidate.originalGoldRecipients,
        draft,
      )
    if (destination.items.some(row => row.id === id || row.slot === slot))
      throw new Error('Gold inventory slot is occupied')
    destination.items.push({ id, slot })
    destination.inventoryIndex = destination.items.length
    const row = candidate.snapshot.items.find(row => row.id === id)!
    row.parent = ownerId
    row.groundLocation = null
    if (this.originalGoldGrid) row.inventoryLocation = inventoryLocation
    if (this.multipleMaps) row.groundMapId = null
    candidate.picked.delete(id)
    this.appendItemSpatial(id, draft, 'held-insert', from)
  }

  /** Sole native66640 no-stack writer. A direct junk-pile insert may consume
   * a pickup whose exposed parent is the PC, rather than the destination. */
  stageNativeGoldInsertion(
    id: string,
    ownerId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
    removal?: ForcedRemovalToken,
  ): void {
    draft.guard(() => {
      if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
      const candidate = this.candidate(draft),
        record = candidate.records.get(id),
        view = this.itemView(id, draft),
        owner = candidate.owners.get(ownerId),
        row = candidate.snapshot.items.find(item => item.id === id),
        destination = candidate.snapshot.owners.find(item => item.id === ownerId),
        picked = candidate.picked.get(id),
        proof = removal ? this.removalTokens.get(removal) : undefined
      if (
        !this.originalGoldGrid ||
        !record?.mutableGold ||
        !this.goldReview?.(record.entity) ||
        !view ||
        view.destroyed ||
        !owner ||
        !row ||
        !destination ||
        !candidate.originalGoldRecipients.has(ownerId) ||
        candidate.removed.has(id) ||
        !integer(inventoryLocation) ||
        inventoryLocation < 0 ||
        inventoryLocation >= (owner.entity.base.type === 'Container' ? 960 : 120) ||
        destination.items.length >= MAX_ITEMS
      )
        throw new Error('Unreviewed native Gold insertion')
      if (
        removal &&
        (!proof ||
          proof.used ||
          proof.draft !== draft ||
          removal.itemId !== id ||
          candidate.forced.get(id) !== removal ||
          proof.record !== record)
      )
        throw new Error('Native Gold removal continuation changed')
      if (
        (candidate.forced.has(id) && !removal) ||
        (view.parent !== null && picked !== view.parent && (!proof || view.parent !== removal!.holder.sourcePath)) ||
        (picked !== undefined &&
          (candidate.snapshot.owners.find(holder => holder.id === picked)?.items.some(entry => entry.id === id) ||
            view.parent !== picked))
      )
        throw new Error('Native Gold insertion requires an exact detached prefix')
      const before = this.itemSpatialBefore(id, draft, 'held-insert'),
        entries = this.compactInventoryList(
          ownerId,
          destination.items,
          candidate.records,
          candidate.originalGoldRecipients,
          draft,
        )
      if (entries.some(entry => entry.id === id)) throw new Error('Native Gold is already in the recipient list')
      if (proof) {
        proof.used = true
        candidate.forced.delete(id)
      }
      candidate.picked.delete(id)
      destination.items = [...entries, { id, slot: entries.length }]
      destination.inventoryIndex = destination.items.length
      row.parent = ownerId
      row.groundLocation = null
      row.inventoryLocation = inventoryLocation
      if (this.multipleMaps) row.groundMapId = null
      candidate.inventoryChanged = true
      this.appendItemSpatial(id, draft, 'held-insert', before)
    })
  }

  private rawSnapshot(): OwnershipSnapshot {
    return {
      owners: [...this.owners]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, state]) => ({
          id,
          inventoryIndex: state.component.inventoryIndex,
          items: copyEntries(state.component.inventory),
        })),
      items: [...this.items]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, state]) => ({
          id,
          parent: state.entity.item.parent,
          ...(state.identification
            ? { identified: this.identifiedItems.get(id) ?? state.identification.initiallyIdentified }
            : {}),
          ...((this.originalGoldGrid && state.mutableGold) || state.originalItemGrid !== undefined
            ? { inventoryLocation: state.entity.item.invLocation }
            : {}),
          ...(this.hasItemPose(state)
            ? { nativePose: copyNativeItemPose(this.nativeItemPoses.get(id) ?? this.birthNativePose(state)) }
            : {}),
          groundLocation:
            !this.destroyed.has(id) && state.groundCapable && state.entity.ground ? position(state.entity) : null,
          ...(this.multipleMaps
            ? {
                groundMapId:
                  !this.destroyed.has(id) && state.groundCapable && state.entity.ground
                    ? authorityMapId(state.entity.map)
                    : null,
              }
            : {}),
        })),
      destroyed: [...this.destroyed.values()]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(row => ({ ...row, location: [...row.location] })),
      ...(this.nativeContainerProfile
        ? {
            nativeOwners: [...this.nativeOwnerStates.values()]
              .sort((a, b) => a.id.localeCompare(b.id))
              .map(row => ({ ...row })),
          }
        : {}),
    }
  }

  /** Capture the exact live selection before hooks run, including array identity
   * and surviving list order. Preparing a later candidate cannot bless a stale
   * earlier selection merely because the new arrays contain the same IDs. */
  private baselineCheck(): () => void {
    this.validateCurrent()
    const fields: { object: object; key: PropertyKey; descriptor: PropertyDescriptor | undefined; value: unknown }[] =
      []
    const checks: (() => void)[] = []
    const field = (object: object, key: PropertyKey) =>
      fields.push({
        object,
        key,
        descriptor: Object.getOwnPropertyDescriptor(object, key),
        value: (object as Record<PropertyKey, unknown>)[key],
      })
    for (const owner of this.owners.values()) {
      field(owner.entity, 'critter')
      field(owner.entity, 'container')
      field(owner.component, 'inventory')
      field(owner.component, 'inventoryIndex')
      field(owner.component, 'inventorySource')
      const entries = owner.component.inventory,
        content = JSON.stringify(entries)
      checks.push(() => {
        if (JSON.stringify(entries) !== content) throw new Error('Selected owner contents changed')
      })
    }
    for (const record of this.items.values()) {
      const entity = record.entity
      for (const key of ['id', 'sourcePath', 'map', 'base', 'item', 'visual', 'key', 'ground'] as const)
        field(entity, key)
      for (const key of ['type', 'prototype', 'nameIndex', 'flags', 'location', 'offset'] as const)
        field(entity.base, key)
      for (const key of ['parent', 'invLocation', 'flags'] as const) field(entity.item, key)
      if (record.identification) field(entity.item.flags, '_set')
      const location = entity.base.location,
        point = location ? position(entity) : null,
        offset = entity.base.offset,
        flags = JSON.stringify([...entity.base.flags])
      const item = this.itemIdentity(entity, undefined, record.mutableGold),
        weight = weightIdentity(entity),
        offsets = offset ? [offset.x, offset.y] : null
      checks.push(() => {
        if (
          this.itemIdentity(entity, undefined, record.mutableGold) !== item ||
          weightIdentity(entity) !== weight ||
          JSON.stringify([...entity.base.flags]) !== flags ||
          (point && !same(position(entity), point)) ||
          (offset && (offset.x !== offsets![0] || offset.y !== offsets![1])) ||
          entity.map.entityManager.entities.get(entity.id) !== entity ||
          (this.destroyable.has(entity.sourcePath) && !this.canDestroy(entity.sourcePath))
        )
          throw new Error('Selected item metadata changed')
      })
      if (point) {
        const tile = entity.map.getTile(...point),
          bucket = tile?.[record.type]
        if (tile) field(tile, record.type)
        const object = bucket && typeof bucket === 'object' ? bucket : null
        const content = object ? Object.getOwnPropertyDescriptors(object) : null
        checks.push(() => {
          if (
            entity.map.getTile(...point) !== tile ||
            (content &&
              (!object ||
                Reflect.ownKeys(object).length !== Reflect.ownKeys(content).length ||
                Reflect.ownKeys(content).some(
                  key =>
                    !sameDescriptor(Object.getOwnPropertyDescriptor(object, key), content[key as keyof typeof content]),
                )))
          )
            throw new Error('Selected item registration changed')
        })
      }
    }
    const destroyed = this.destroyed,
      content = JSON.stringify([...destroyed]),
      goldLocations = this.nativeGoldLocations,
      gridContent = JSON.stringify([...goldLocations]),
      identified = this.identifiedItems,
      identifiedContent = JSON.stringify([...identified])
    const originalLocations = this.originalItemLocations,
      originalLocationContents = JSON.stringify([...originalLocations])
    const goldOwners = this.nativeGoldOwners,
      goldOwnerContent = JSON.stringify([...goldOwners]),
      fixedGoldOwners = this.fixedNativeGoldOwners,
      fixedGoldOwnerContent = JSON.stringify([...fixedGoldOwners])
    const owners = this.owners,
      items = this.items,
      groups = this.generatedGroups,
      active = this.activeGenerated
    const nativePoses = this.nativeItemPoses,
      nativePoseContents = JSON.stringify([...nativePoses])
    const nativeParents = this.nativeItemParents,
      nativeParentContents = JSON.stringify([...nativeParents])
    const ownerProjections = this.ownerInventoryProjections,
      ownerProjectionContents = JSON.stringify([...ownerProjections])
    const retainedContainers = this.retainedContainers,
      retainedContainerRows = [...retainedContainers],
      nativeOwnerStates = this.nativeOwnerStates,
      nativeOwnerRows = [...nativeOwnerStates],
      nativeOwnerContents = JSON.stringify(nativeOwnerRows),
      nativeContainerProfile = this.nativeContainerProfile
    const ownerRows = [...owners],
      itemRows = [...items],
      groupRows = [...groups],
      activeRows = [...active]
    return () => {
      for (const profile of this.quarantinedItems) profile.review()
      for (const check of this.carriedArmor.values()) check()
      for (const row of fields)
        if (
          !sameDescriptor(Object.getOwnPropertyDescriptor(row.object, row.key), row.descriptor) ||
          (row.object as Record<PropertyKey, unknown>)[row.key] !== row.value
        )
          throw new Error('Selected ownership reference changed')
      for (const check of checks) check()
      if (this.destroyed !== destroyed || JSON.stringify([...destroyed]) !== content)
        throw new Error('Selected lifecycle changed')
      if (this.nativeGoldLocations !== goldLocations || JSON.stringify([...goldLocations]) !== gridContent)
        throw new Error('Selected Gold grid changed')
      if (
        this.nativeGoldOwners !== goldOwners ||
        JSON.stringify([...goldOwners]) !== goldOwnerContent ||
        this.fixedNativeGoldOwners !== fixedGoldOwners ||
        JSON.stringify([...fixedGoldOwners]) !== fixedGoldOwnerContent
      )
        throw new Error('Selected Gold recipient partition changed')
      if (this.identifiedItems !== identified || JSON.stringify([...identified]) !== identifiedContent)
        throw new Error('Selected item identification changed')
      if (
        this.originalItemLocations !== originalLocations ||
        JSON.stringify([...originalLocations]) !== originalLocationContents
      )
        throw new Error('Selected original item grid changed')
      if (this.nativeItemPoses !== nativePoses || JSON.stringify([...nativePoses]) !== nativePoseContents)
        throw new Error('Selected native item poses changed')
      if (this.nativeItemParents !== nativeParents || JSON.stringify([...nativeParents]) !== nativeParentContents)
        throw new Error('Selected native item parents changed')
      if (
        this.ownerInventoryProjections !== ownerProjections ||
        JSON.stringify([...ownerProjections]) !== ownerProjectionContents
      )
        throw new Error('Selected owner inventory projections changed')
      if (
        this.nativeContainerProfile !== nativeContainerProfile ||
        this.retainedContainers !== retainedContainers ||
        this.nativeOwnerStates !== nativeOwnerStates ||
        retainedContainers.size !== retainedContainerRows.length ||
        [...retainedContainers].some(
          ([id, row], index) => id !== retainedContainerRows[index]![0] || row !== retainedContainerRows[index]![1],
        ) ||
        nativeOwnerStates.size !== nativeOwnerRows.length ||
        [...nativeOwnerStates].some(
          ([id, row], index) => id !== nativeOwnerRows[index]![0] || row !== nativeOwnerRows[index]![1],
        ) ||
        JSON.stringify([...nativeOwnerStates]) !== nativeOwnerContents
      )
        throw new Error('Selected native Container universe changed')
      for (const record of retainedContainers.values())
        if (!this.nativeContainerRecordCurrent(record)) throw new Error('Selected native Container source changed')
      if (
        this.owners !== owners ||
        this.items !== items ||
        this.generatedGroups !== groups ||
        this.activeGenerated !== active ||
        owners.size !== ownerRows.length ||
        [...owners].some(([id, row], index) => id !== ownerRows[index]![0] || row !== ownerRows[index]![1]) ||
        items.size !== itemRows.length ||
        [...items].some(([id, row], index) => id !== itemRows[index]![0] || row !== itemRows[index]![1]) ||
        groups.size !== groupRows.length ||
        [...groups].some(([id, row], index) => id !== groupRows[index]![0] || row !== groupRows[index]![1]) ||
        active.size !== activeRows.length ||
        [...active].some((id, index) => id !== activeRows[index])
      )
        throw new Error('Selected ownership universe changed')
      // Source-backed hosts review fields beyond the generic ownership
      // identity (for example ITEM_DISCIPLINE and Written text ranges).
      // Recheck them before any prepared write; a preparation-time layout
      // check cannot approve a later external source-field edit. Use only the
      // current ledger, since the common registry may already contain staged
      // newborn owners which have not joined ownership yet.
      this.validateOriginalGrid?.(this.rawSnapshot(), this.items, this.owners)
      if (this.validateOriginalItemGrid)
        this.checkOriginalItemGrid(this.validateOriginalItemGrid, this.rawSnapshot(), this.items)
    }
  }

  private candidate(draft: ScriptTransactionDraft): OwnershipCandidate {
    let candidate = this.candidates.get(draft)
    if (candidate) {
      if (candidate.sealed) throw new Error('Item lifecycle draft is sealed')
      return candidate
    }
    candidate = {
      snapshot: this.rawSnapshot(),
      records: new Map(this.items),
      owners: new Map(this.owners),
      originalGoldRecipients: new Set(this.nativeGoldOwners),
      removed: new Map(),
      forced: new Map(),
      picked: new Map(),
      destructionHolders: new Set(),
      checkBaseline: this.baselineCheck(),
      sealed: false,
    }
    this.candidates.set(draft, candidate)
    const pending = candidate
    let applied = false
    draft.enlist({
      apply: () => {
        if (pending.coordinated) return
        if (!pending.sealed || !pending.transaction || applied)
          throw new Error('Item lifecycle draft was not finalized or was replayed')
        pending.checkBaseline()
        pending.transaction.apply()
        applied = true
      },
      preflightRollback: () => {
        if (!pending.coordinated && applied) pending.transaction!.preflight(true)
      },
      rollback: () => {
        if (!pending.coordinated && applied) {
          pending.transaction!.rollback()
          applied = false
        }
      },
    })
    return candidate
  }

  beginItemLifecycle(draft: ScriptTransactionDraft): void {
    this.candidate(draft)
  }

  /** Read-only copied producer data; legal after synchronous draft revocation.
   * No nonce, actor or row here is an allocation/source capability. */
  itemSpatialPlan(draft: ScriptTransactionDraft): AuthorityItemSpatialPlan {
    return this.itemSpatialOperations.read(draft)
  }
  /** Actual constructor-retained journal, not a replaceable legacy TS field or
   * read override. Source equipment alone owns this narrow provenance read. */
  readOriginalNpcEquipmentSpatialPlan(
    owner: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
    draft: ScriptTransactionDraft,
  ): AuthorityItemSpatialPlan {
    const enrolled = equipmentEnrollment(owner, expected)
    if (enrolled.root.ownership !== this || enrolled.root.manager !== this.bindingMap.entityManager)
      throw new Error('Source equipment spatial journal belongs to another owner')
    return equipmentApply(originalEquipmentSpatialRead, this.#originalNpcEquipmentSpatialOperations, [
      draft,
    ]) as AuthorityItemSpatialPlan
  }
  #appendOriginalNpcEquipmentSpatial(
    item: ItemEntity,
    draft: ScriptTransactionDraft,
    from: AuthorityItemSpatialState | null,
  ): void {
    const to = this.itemSpatialState(item.sourcePath, draft)
    equipmentApply(originalEquipmentSpatialAppend, this.#originalNpcEquipmentSpatialOperations, [
      draft,
      { kind: 'held-insert', actor: item, from, to },
    ])
  }

  /** Shared append boundary for genuine creation hosts. Rows remain data;
   * only the final candidate can authenticate their allocations and order. */
  stageSpatialOperation(draft: ScriptTransactionDraft, operation: AuthorityItemSpatialOperation): void {
    draft.guard(() => this.itemSpatialOperations.append(draft, operation))
  }

  /** Prototype creation4058E0 attaches Find before442260 enters the world.
   * Source flags precede Dynamic; terrain Wading follows the loaded insertion.
   * The caller supplies its exact source creation flags, never final-pose
   * reconstruction or inferred recursive-copy order. */
  stagePrototypeBirthSpatial(
    entity: AuthorityEntity,
    sourceFlags: readonly string[],
    draft: ScriptTransactionDraft,
    loadedAt: { readonly map: AuthorityMap; readonly location: readonly [number, number] },
  ): void {
    draft.guard(() => {
      if (
        !Array.isArray(sourceFlags) ||
        new Set(sourceFlags).size !== sourceFlags.length ||
        !authorityMaps(this.bindingMap).includes(entity.map) ||
        !authorityMaps(this.bindingMap).includes(loadedAt.map)
      )
        throw new Error('Birth spatial source context is unavailable')
      const offset = entity.base.offset
      if (!offset)
        throw Object.assign(new Error('Birth spatial offset is unavailable'), {
          code: 'UNSUPPORTED_ITEM_SPATIAL_OPERATION',
        })
      const at = position(entity),
        screen: Position = [offset.x, offset.y]
      const state = (flags: readonly string[]) =>
        captureAuthorityItemSpatialState(entity, {
          map: entity.map,
          location: at,
          offset: screen,
          parent: null,
          inventory: flags.includes('Inventory'),
          destroyed: flags.includes('Destroyed'),
          off: flags.includes('Off'),
          baseFlags: flags,
        })
      const created = state(sourceFlags),
        entered = state([...new Set([...sourceFlags, 'Dynamic'])]),
        final = state([...entity.base.flags])
      this.itemSpatialOperations.append(draft, { kind: 'admit', actor: entity, from: null, to: created })
      this.itemSpatialOperations.append(draft, { kind: 'find-attach', actor: entity, from: created, to: created })
      this.itemSpatialOperations.append(draft, {
        kind: 'world-entry',
        actor: entity,
        from: created,
        to: entered,
        loadedAt,
      })
      this.itemSpatialOperations.append(draft, { kind: 'facts', actor: entity, from: entered, to: final })
    })
  }

  private itemSpatialState(id: string, draft: ScriptTransactionDraft): AuthorityItemSpatialState {
    const candidate = this.candidates.get(draft),
      record = candidate?.records.get(id),
      view = this.itemView(id, draft)
    if (
      !record ||
      !view ||
      !authorityMaps(this.bindingMap).includes(view.map) ||
      !view.map.getTile(...view.location)?.type
    )
      throw new Error('Item spatial operation requires a canonical current pose')
    const sourceOffset = record.entity.base.offset
    if (!sourceOffset)
      throw Object.assign(new Error('Native item spatial offset is unavailable'), {
        code: 'UNSUPPORTED_ITEM_SPATIAL_OPERATION',
      })
    const row = candidate!.snapshot.items.find(row => row.id === id),
      nativePose = row?.nativePose ?? this.nativeItemPoses.get(id)
    const offset = nativePose?.offset ?? ([sourceOffset.x, sourceOffset.y] as Position)
    return captureAuthorityItemSpatialState(record.entity, {
      map: view.map,
      location: view.location,
      offset,
      parent: view.parent,
      inventory: view.projectedInventory,
      destroyed: view.destroyed,
      off: draft.objectIsOff(id),
    })
  }

  private itemSpatialBefore(
    id: string,
    draft: ScriptTransactionDraft,
    kind: AuthorityItemSpatialKind,
  ): AuthorityItemSpatialState | null {
    const record = this.candidates.get(draft)?.records.get(id)
    if (!record) throw new Error('Item spatial operation requires a retained allocation')
    if (
      !this.nativeGroundRecord(record) &&
      !record.groundCapable &&
      !(record.mutableGold && this.goldReview?.(record.entity) === true)
    ) {
      this.itemSpatialOperations.unavailable(
        draft,
        record.entity,
        kind,
        'No declared native item/source spatial profile',
      )
      return null
    }
    return this.itemSpatialState(id, draft)
  }

  private appendItemSpatial(
    id: string,
    draft: ScriptTransactionDraft,
    kind: 'pickup' | 'held-insert' | 'drop' | 'destroy',
    from: AuthorityItemSpatialState | null,
  ): void {
    if (from)
      this.itemSpatialOperations.append(draft, {
        kind,
        actor: this.candidates.get(draft)!.records.get(id)!.entity,
        from,
        to: this.itemSpatialState(id, draft),
      })
  }

  coordinateItemDraft(draft: ScriptTransactionDraft): OwnershipTransaction {
    const candidate = this.candidate(draft)
    if (candidate.coordinated) throw new Error('Ownership draft already coordinated')
    candidate.coordinated = true
    const coordination: OwnershipTransaction = {
      preflight: after => {
        if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized')
        candidate.transaction.preflight(after)
      },
      apply: () => {
        if (!candidate.sealed || !candidate.transaction) throw new Error('Ownership draft was not finalized')
        candidate.transaction.apply()
      },
      rollback: () => candidate.transaction?.rollback(),
    }
    coordinatedOwnershipDrafts.set(coordination, {
      owner: new WeakRef(this),
      draft: new WeakRef(draft),
      candidate: new WeakRef(candidate),
    })
    return coordination
  }
  coordinateGoldDraft(draft: ScriptTransactionDraft): OwnershipTransaction {
    return this.coordinateItemDraft(draft)
  }

  markGoldInventoryChanged(draft: ScriptTransactionDraft): void {
    this.candidate(draft).inventoryChanged = true
  }
  markAmmoInventoryChanged(draft: ScriptTransactionDraft): void {
    if (!this.ammoReview) throw new Error('Ammo profile is not bound')
    this.candidate(draft).inventoryChanged = true
  }

  goldInsertionCode(ownerId: string, draft: ScriptTransactionDraft): number {
    ownerId = ownerId === this.actor.id ? this.actor.sourcePath : ownerId
    if (ownerId !== this.actor.sourcePath || !this.getCarryCapacity) return 0
    const capacity = this.carryCapacity()
    if (capacity === null) throw new Error('Owned Gold insertion requires a supported carrying profile')
    const candidate = this.candidate(draft),
      universe = this.candidateUniverse(candidate)
    const weight = this.totalWeight(
      this.ownedEntries(ownerId, draft).map(row => ({ weight: this.weightOf(row.id, universe, draft) })),
    )
    return weight > capacity ? 1 : 0
  }

  private candidateUniverse(candidate: OwnershipCandidate): GoldOwnershipUniverse {
    return {
      records: candidate.records,
      retained: candidate.records,
      owners: candidate.owners,
      ...(candidate.nativeItems ? { nativeItems: candidate.nativeItems } : {}),
      ...(candidate.nativeOwners ? { nativeOwners: candidate.nativeOwners } : {}),
      ...(this.originalGoldGrid ? { originalGoldRecipients: candidate.originalGoldRecipients } : {}),
    }
  }
  finalizeDraft(draft: ScriptTransactionDraft): void {
    const candidate = this.candidates.get(draft)
    if (!candidate || candidate.sealed) return
    if (candidate.removed.size || candidate.forced.size || candidate.picked.size)
      throw new Error('Incomplete item removal, pickup or destruction')
    candidate.checkBaseline()
    const equipment = equipmentApply(equipmentWeakGet, this.#equipmentDrafts, [draft]) as
        | ReadonlyMap<ItemEntity, NativeEquipmentProjection>
        | undefined,
      sourceIntent = this.#sourceDraftIntent(candidate, draft, equipment)
    candidate.transaction =
      !candidate.inventoryChanged && JSON.stringify(candidate.snapshot) === JSON.stringify(this.rawSnapshot())
        ? { preflight: () => candidate.checkBaseline(), apply: () => candidate.checkBaseline(), rollback() {} }
        : this.#validateCheckpointEquipment(
            candidate.snapshot,
            undefined,
            this.candidateUniverse(candidate),
            candidate.inventoryChanged,
            equipment,
            sourceIntent,
          )
    candidate.sealed = true
  }

  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean {
    return draft && this.candidates.has(draft)
      ? this.candidates.get(draft)!.snapshot.destroyed.some(row => row.id === id)
      : this.destroyed.has(id)
  }

  /** Bind one reviewed profile before serving commands or restoring saves.
   * An unsupported first NAME match must fault rather than fall through. */
  bindDestructionProfile(review: (entity: ItemEntity) => boolean): void {
    if (this.destroyed.size || this.destructionProfileBound)
      throw new Error('Item destruction profile is already bound')
    this.destructionProfileBound = true
    this.destructionReview = review
    this.#mutationVersion++
    // Missing or inconsistent recovered ownership must disable this optional
    // capability, not prevent unrelated movement/rendering from loading.
    // Inventory commands, saves and actual lifecycle mutations still validate
    // the ledger and fail closed at their own boundary.
    if (this.invalidBaseline) return
    this.validateCurrent()
    for (const [id, record] of this.items) if (review(record.entity)) this.destroyable.add(id)
  }

  canDestroy(id: string, draft?: ScriptTransactionDraft): boolean {
    const record = draft ? (this.candidates.get(draft)?.records.get(id) ?? this.items.get(id)) : this.items.get(id)
    return (
      !!record &&
      this.destructionReview?.(record.entity) === true &&
      ((record.mutableGold && this.goldReview?.(record.entity) === true) ||
        (record.mutableAmmo && this.ammoReview?.(record.entity) === true) ||
        this.nativeRecord(record) ||
        this.destroyable.has(id))
    )
  }

  private liveTransferSupported(record: ItemRecord): boolean {
    const entity = this.liveItem(record)
    return (
      this.genericSupported(entity) ||
      this.equipmentSupported(entity) ||
      (this.standaloneKeys && this.keySupported(entity))
    )
  }

  private liveItem(record: ItemRecord): ItemEntity {
    if (!this.destroyed.has(record.entity.sourcePath)) return record.entity
    // Legacy component proxies resolve inherited prototype fields through
    // property reads. Spreading them would erase type/weight/visual metadata.
    const entity = Object.create(record.entity) as ItemEntity
    const base = Object.create(record.entity.base) as ItemEntity['base'],
      item = Object.create(record.entity.item) as ItemEntity['item']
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
    return (
      !!candidate &&
      (candidate.removed.size > 0 ||
        candidate.forced.size > 0 ||
        candidate.inventoryChanged === true ||
        JSON.stringify(candidate.snapshot.destroyed) !== JSON.stringify(this.rawSnapshot().destroyed))
    )
  }

  itemView(id: string, draft?: ScriptTransactionDraft): OwnershipItemView | null {
    const record = (draft ? this.candidates.get(draft)?.records.get(id) : undefined) ?? this.items.get(id)
    if (!record) return null
    const candidate = draft ? this.candidates.get(draft) : undefined,
      row = candidate?.snapshot.items.find(item => item.id === id)
    const destroyed = candidate ? candidate.snapshot.destroyed.find(item => item.id === id) : this.destroyed.get(id)
    const mapId = destroyed?.mapId ?? row?.groundMapId
    const map = mapId
      ? (this.bindingMap.authorityWorld?.maps.get(mapId) ?? record.entity.map)
      : destroyed
        ? record.initialMap
        : row?.groundLocation
          ? record.entity.map
          : record.entity.map
    const nativePose = row?.nativePose ?? this.nativeItemPoses.get(id)
    const location = destroyed?.location ?? row?.groundLocation ?? nativePose?.location ?? position(record.entity)
    const nativeMap = nativePose
      ? authorityMaps(this.bindingMap).find(map => authorityMapId(map) === nativePose.mapId)
      : undefined
    // Mirror the ownership participant's physical flag projection without
    // reading an uncommitted newborn's stale raw Inventory flag.
    const detached = !!destroyed
    const projectedInventory = detached
      ? false
      : row &&
          (record.groundCapable ||
            this.nativeGroundRecord(record) ||
            candidate?.removed.has(id) ||
            candidate?.forced.has(id))
        ? row.parent !== null
        : row && record.mutableGold
          ? row.parent !== null || record.initialBaseFlags!.includes('Inventory')
          : record.entity.base.flags.has('Inventory')
    return {
      entity: record.entity,
      parent: row ? row.parent : record.entity.item.parent,
      invLocation:
        destroyed || candidate?.removed.has(id) || candidate?.forced.has(id)
          ? -1
          : (row?.inventoryLocation ?? record.entity.item.invLocation),
      location: [...location],
      map: nativeMap ?? map,
      destroyed: !!destroyed,
      projectedInventory,
    }
  }

  inventoryNames(ownerId: string | null, draft?: ScriptTransactionDraft): readonly number[] {
    if (!ownerId) return []
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    const owner = this.inventoryOwnerRecord(ownerId, draft)
    if (!owner) return []
    const candidate = draft ? this.candidates.get(draft) : undefined
    const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
    return entries.map(entry => {
      const name = (
        (candidate?.records.get(entry.id) ?? this.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & {
          nameIndex?: number
        }
      ).nameIndex
      if (!integer(name) || name < 0) throw new Error('Inventory NAME is unavailable')
      return name
    })
  }

  findNamedOwnedItem(ownerId: string | null, nameId: number, draft?: ScriptTransactionDraft): string | null {
    if (!integer(nameId) || nameId < -2147483648 || nameId > 2147483647) throw new Error('Invalid item NAME')
    if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
    if (!ownerId) return null
    const owner = this.inventoryOwnerRecord(ownerId, draft),
      candidate = draft ? this.candidates.get(draft) : undefined
    if (!owner) return null
    const entries = candidate?.snapshot.owners.find(row => row.id === ownerId)?.items ?? owner.component.inventory
    for (const entry of entries) {
      const name = (
        (candidate?.records.get(entry.id) ?? this.items.get(entry.id))!.entity.base as AuthorityEntity['base'] & {
          nameIndex?: number
        }
      ).nameIndex
      if (!integer(name) || name < -2147483648 || name > 2147483647) throw new Error('Inventory NAME is unavailable')
      if (name === nameId) return entry.id
    }
    return null
  }

  removeForDestruction(id: string, draft: ScriptTransactionDraft): DestructionDrop {
    const candidate = this.candidate(draft),
      view = this.itemView(id, draft)
    if (!view || view.destroyed || !this.canDestroy(id, draft) || candidate.removed.has(id))
      throw new Error('Item destruction is unavailable or reentrant')
    // Native removal clears only the actual physical holder's cache, before
    // searching/compacting that holder's inventory. Foreign aliases stay raw.
    if (candidate.records.get(id)?.mutableAmmo) this.ammoRemoved?.(id, view.parent, draft)
    const owner = view.parent === null ? undefined : candidate.owners.get(view.parent)
    if (view.parent !== null && !owner) throw new Error('Unknown item holder')
    const location = Object.freeze(owner ? position(owner.entity) : view.location) as unknown as Position,
      map = owner?.entity.map ?? view.map
    if (!map.getTile(...location)?.type) throw new Error('Item destruction drop geometry is unavailable')
    let notifyRemoval = false
    if (owner) {
      const row = candidate.snapshot.owners.find(row => row.id === view.parent)!
      const matches = row.items.filter(entry => entry.id === id).length,
        pending = candidate.forced.get(id)
      if (
        matches === 0 &&
        ((pending?.holder === owner.entity && this.removalTokens.get(pending)?.record === candidate.records.get(id)) ||
          candidate.picked.get(id) === view.parent)
      ) {
        // Remove28 may destroy the still-parented item. The nested native
        // remover misses the already-compacted list and returns before another
        // notification, while Destroy continues to its captured-holder drop.
      } else {
        if (matches !== 1) throw new Error('Item removal is not reciprocal')
        const dense =
          this.nativeInventoryList(view.parent!, row.items, candidate.records, candidate.originalGoldRecipients) ||
          this.nativeGroundRecord(candidate.records.get(id)!)
        const remaining = row.items.filter(entry => entry.id !== id)
        row.items = dense
          ? this.compactInventoryList(
              view.parent!,
              remaining,
              candidate.records,
              candidate.originalGoldRecipients,
              draft,
            )
          : remaining
        row.inventoryIndex = row.items.length
        notifyRemoval = true
      }
    }
    const drop: DestructionDrop = Object.freeze({
      holder: owner?.entity ?? null,
      holderId: owner ? (owner.entity === this.actor ? this.actor.id : owner.entity.sourcePath) : null,
      location,
      map,
      notifyRemoval,
    })
    const row = candidate.snapshot.items.find(row => row.id === id)!
    // Item.parent is the effective parent projection. Native item_remove
    // preserves parent/Inventory through Remove28; drop clears them later.
    row.groundLocation = null
    if (
      (this.originalGoldGrid && candidate.records.get(id)?.mutableGold) ||
      candidate.records.get(id)?.originalItemGrid !== undefined
    )
      row.inventoryLocation = -1
    if (this.multipleMaps) row.groundMapId = null
    if (candidate.records.get(id)?.mutableGold) this.goldRemoved?.(id, view.parent, draft)
    candidate.removed.set(id, drop)
    if (drop.holderId !== null) candidate.destructionHolders.add(drop.holderId)
    return drop
  }

  /** Ledger-only native equipment continuation. Eligibility, Remove28/Insert21,
   * worn effects/ART and the chronological Social flag consumer belong upstream.
   * No item or ordinary NPC is enrolled by these methods. */
  #equipmentOwner(transactions: AuthorityItemTransactions, draft: ScriptTransactionDraft): Manager {
    void this.#equipmentCurrent // defining-owner private brand before public input
    const binding = ownershipBindings.get(this),
      manager = binding?.map.entityManager
    if (
      !binding ||
      this.bindingMap !== binding.map ||
      this.actor !== binding.actor ||
      !(manager instanceof Manager) ||
      types.isProxy(manager)
    )
      throw new Error('Native equipment requires genuine current Ownership/Manager')
    assertAuthorityItemLifecycleTransactions(transactions, this)
    if (transactions.factory !== manager)
      throw new Error('Native equipment requires the paired actual Manager coordinator')
    coordinateAuthorityItemLifecycleDraft(transactions, this, draft)
    return manager
  }
  stageNativeEquipmentRemoval(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): ForcedRemovalToken {
    return this.#stageEquipmentRemoval(transactions, item, holder, draft)
  }
  stageOriginalNpcEquipmentRemoval(
    owner: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): ForcedRemovalToken {
    this.#equipmentOwner(transactions, draft)
    const source = this.#sourceEquipmentContext(owner, expected, item)
    if (holder !== source.expected.actor || equipmentEnrollment(owner, expected).transactions !== transactions)
      throw new Error('Source equipment removal tuple changed')
    return this.#stageEquipmentRemoval(transactions, item, holder, draft, source)
  }
  #stageEquipmentRemoval(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    draft: ScriptTransactionDraft,
    source?: SourceEquipmentBinding,
  ): ForcedRemovalToken {
    const manager = this.#equipmentOwner(transactions, draft)
    return draft.guard(() => {
      if (!item || !holder || types.isProxy(item) || types.isProxy(holder))
        throw new Error('Native equipment requires actual item and holder')
      const record =
          source?.record ??
          (equipmentApply(equipmentWeakGet, this.nativeItemRecords, [item]) as ItemRecord | undefined),
        owner = this.owners.get(holder.sourcePath),
        view = record && this.itemView(item.sourcePath, draft)
      if (
        !record ||
        record.entity !== item ||
        this.items.get(item.sourcePath) !== record ||
        !(source ? this.#sourceEquipmentRecord(record) === source : this.nativeRecord(record)) ||
        owner?.entity !== holder ||
        !['Pc', 'Npc'].includes(holder.base.type) ||
        registryMapGet(manager.entities, item.id) !== item ||
        registryMapGet(manager.entities, holder.id) !== holder ||
        !view ||
        view.parent !== holder.sourcePath ||
        !view.projectedInventory ||
        !equipmentLocation(view.invLocation) ||
        item.map !== holder.map
      )
        throw new Error('Native equipment requires current reviewed same-holder inventory')
      const leases = equipmentFreeze([
          equipmentApply(equipmentCapture, manager, [item]),
          equipmentApply(equipmentCapture, manager, [holder]),
        ]) as readonly EntityAllocationLease[],
        location = view.invLocation,
        token = this.#stageForcedRemoval(item.sourcePath, holder.sourcePath, draft, source)
      for (const lease of leases) if (!lease.isCurrent()) throw new Error('Native equipment allocation expired')
      equipmentApply(equipmentWeakSet, this.#equipmentRemovals, [
        token,
        equipmentFreeze({ transactions, draft, item, holder, location, leases, source }),
      ])
      return token
    })
  }
  stageNativeEquipmentInsertion(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    location: number,
    draft: ScriptTransactionDraft,
    removal: ForcedRemovalToken,
  ): void {
    this.#stageEquipmentInsertion(transactions, item, holder, location, draft, removal)
  }
  stageOriginalNpcEquipmentInsertion(
    owner: AuthorityOriginalNpcEquipment,
    expected: InventoryOriginalNpcEquipmentExpected,
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    location: number,
    draft: ScriptTransactionDraft,
    removal: ForcedRemovalToken,
  ): void {
    this.#equipmentOwner(transactions, draft)
    const source = this.#sourceEquipmentContext(owner, expected, item)
    if (holder !== source.expected.actor || equipmentEnrollment(owner, expected).transactions !== transactions)
      throw new Error('Source equipment insertion tuple changed')
    this.#stageEquipmentInsertion(transactions, item, holder, location, draft, removal, source)
  }
  #stageEquipmentInsertion(
    transactions: AuthorityItemTransactions,
    item: ItemEntity,
    holder: AuthorityEntity,
    location: number,
    draft: ScriptTransactionDraft,
    removal: ForcedRemovalToken,
    source?: SourceEquipmentBinding,
  ): void {
    this.#equipmentOwner(transactions, draft)
    draft.guard(() => {
      const context = equipmentApply(equipmentWeakGet, this.#equipmentRemovals, [removal]) as
        | NativeEquipmentRemoval
        | undefined
      if (
        !context ||
        context.source !== source ||
        context.transactions !== transactions ||
        context.draft !== draft ||
        context.item !== item ||
        context.holder !== holder ||
        !equipmentLocation(location) ||
        (!wornLocation(location) && !wornLocation(context.location))
      )
        throw new Error('Native equipment requires its exact same-draft removal continuation and slot')
      if (source && !wornLocation(location) && location !== source.source.sourceInvLocation)
        throw new Error('Source equipment unworn location must retain its original source location')
      for (const lease of context.leases) if (!lease.isCurrent()) throw new Error('Native equipment allocation expired')
      const candidate = this.candidate(draft),
        record = candidate.records.get(item.sourcePath),
        owner = candidate.owners.get(holder.sourcePath),
        inventory = candidate.snapshot.owners.find(row => row.id === holder.sourcePath),
        row = candidate.snapshot.items.find(row => row.id === item.sourcePath),
        proof = this.removalTokens.get(removal)
      if (
        !record ||
        record.entity !== item ||
        !(source ? this.#sourceEquipmentRecord(record) === source : this.nativeRecord(record)) ||
        owner?.entity !== holder ||
        !['Pc', 'Npc'].includes(holder.base.type) ||
        !inventory ||
        !row ||
        !proof ||
        proof.used ||
        proof.draft !== draft ||
        proof.record !== record ||
        candidate.forced.get(item.sourcePath) !== removal ||
        removal.holder !== holder ||
        row.parent !== holder.sourcePath ||
        row.inventoryLocation !== -1 ||
        inventory.items.some(entry => entry.id === item.sourcePath) ||
        this.isDestroyed(item.sourcePath, draft) ||
        candidate.removed.has(item.sourcePath) ||
        candidate.picked.has(item.sourcePath)
      )
        throw new Error('Native equipment removal was superseded')
      if (
        wornLocation(location) &&
        inventory.items.some(entry =>
          candidate.snapshot.items.some(
            value =>
              value.id === entry.id && value.parent === holder.sourcePath && value.inventoryLocation === location,
          ),
        )
      )
        throw new Error('Native equipment slot is occupied')
      const entries = source
          ? this.#compactEquipmentInventory(
              holder.sourcePath,
              inventory.items,
              candidate.records,
              candidate.originalGoldRecipients,
            )
          : this.compactInventoryList(
              holder.sourcePath,
              inventory.items,
              candidate.records,
              candidate.originalGoldRecipients,
              draft,
            ),
        before = source
          ? this.itemSpatialState(item.sourcePath, draft)
          : this.itemSpatialBefore(item.sourcePath, draft, 'held-insert')
      if (entries.length >= MAX_ITEMS) throw new Error('Native equipment inventory is full')
      proof.used = true
      candidate.forced.delete(item.sourcePath)
      inventory.items = [...entries, { id: item.sourcePath, slot: entries.length }]
      inventory.inventoryIndex = inventory.items.length
      row.parent = holder.sourcePath
      row.groundLocation = null
      row.inventoryLocation = location
      if (this.multipleMaps) row.groundMapId = null
      let projected = equipmentApply(equipmentWeakGet, this.#equipmentDrafts, [draft]) as
        | Map<ItemEntity, NativeEquipmentProjection>
        | undefined
      if (!projected) {
        projected = new equipmentMap()
        equipmentApply(equipmentWeakSet, this.#equipmentDrafts, [draft, projected])
      }
      equipmentApply(equipmentMapSet, projected, [item, equipmentFreeze({ holder, location })])
      candidate.inventoryChanged = true
      if (source) this.#appendOriginalNpcEquipmentSpatial(item, draft, before)
      else this.appendItemSpatial(item.sourcePath, draft, 'held-insert', before)
    })
  }
  #checkEquipmentLocation(
    record: ItemRecord,
    value: unknown,
    owner: AuthorityEntity | undefined,
    destroyed: boolean,
    staged: ReadonlyMap<ItemEntity, NativeEquipmentProjection> | undefined,
    next: Map<ItemEntity, NativeEquipmentProjection>,
  ): asserts value is number {
    const expected = ((staged && equipmentApply(equipmentMapGet, staged, [record.entity])) ||
      equipmentApply(equipmentMapGet, this.#equipmentCurrent, [record.entity])) as NativeEquipmentProjection | undefined
    if (
      !destroyed &&
      expected &&
      expected.location === value &&
      expected.holder === owner &&
      equipmentLocation(value) &&
      (this.nativeRecord(record) ||
        (this.#sourceEquipmentRecord(record) && owner?.sourcePath === record.initialOwner)) &&
      owner &&
      ['Pc', 'Npc'].includes(owner.base.type)
    ) {
      if (value !== record.originalItemGrid) equipmentApply(equipmentMapSet, next, [record.entity, expected])
      return
    }
    const source = this.#sourceEquipmentRecord(record)
    if (source && !this.nativeRecord(record)) {
      if (destroyed || owner !== source.expected.actor || value !== source.source.sourceInvLocation)
        throw new Error('Source equipment slot requires an authentic equipment or restore projection')
    } else this.checkOriginalItemLocation(value, record.originalItemGrid!, owner?.base.type, destroyed)
    equipmentApply(equipmentMapDelete, next, [record.entity])
  }
  /** Only the actual fully validated own-write participant may advance this
   * private table lifetime. Readers never adopt public table substitutions. */
  #npcPickupItemsTransaction(transaction: OwnershipTransaction, next: Map<string, ItemRecord>): OwnershipTransaction {
    const binding = this.#npcPickupNativeBinding
    if (!binding || next === binding.items) return transaction
    const slot = npcPickupDescriptor(this, 'items')
    if (
      !slot ||
      !npcPickupHasOwn(slot, 'value') ||
      slot.value !== binding.items ||
      npcPickupIsProxy(slot.value) ||
      npcPickupIsProxy(next)
    )
      throw new npcPickupError('NPC pickup table preparation requires its exact current DATA Map')
    equipmentApply(equipmentMapSize, slot.value, [])
    equipmentApply(equipmentMapSize, next, [])
    return InventoryOwnership.#npcPickupItemsReceipt(
      new npcPickupWeakRef(this),
      new npcPickupWeakRef(binding),
      new npcPickupWeakRef(binding.items),
      new npcPickupWeakRef(next),
      equipmentFreeze({ writable: slot.writable, enumerable: slot.enumerable, configurable: slot.configurable }),
      transaction,
    )
  }
  /** Separate frame: private binding/owner/Map lifetimes remain weak; the
   * underlying existing participant owns its original write images. */
  static #npcPickupItemsReceipt(
    owner: WeakRef<InventoryOwnership>,
    bindingRef: WeakRef<NpcPickupNativeBinding>,
    beforeRef: WeakRef<Map<string, ItemRecord>>,
    afterRef: WeakRef<Map<string, ItemRecord>>,
    attributes: Readonly<{
      writable: boolean | undefined
      enumerable: boolean | undefined
      configurable: boolean | undefined
    }>,
    transaction: OwnershipTransaction,
  ): OwnershipTransaction {
    let applied = false,
      advanced = false
    const state = (privateAfter: boolean, publicAfter: boolean): NpcPickupNativeBinding => {
      const self = equipmentApply(npcPickupDeref, owner, []) as InventoryOwnership | undefined,
        binding = equipmentApply(npcPickupDeref, bindingRef, []) as NpcPickupNativeBinding | undefined,
        expected = equipmentApply(npcPickupDeref, privateAfter ? afterRef : beforeRef, []) as
          | Map<string, ItemRecord>
          | undefined,
        current = equipmentApply(npcPickupDeref, publicAfter ? afterRef : beforeRef, []) as
          | Map<string, ItemRecord>
          | undefined
      if (
        !self ||
        !binding ||
        !expected ||
        !current ||
        self.#npcPickupNativeBinding !== binding ||
        binding.items !== expected ||
        npcPickupIsProxy(current)
      )
        throw new npcPickupError('NPC pickup table lifetime was superseded')
      const slot = npcPickupDescriptor(self, 'items')
      if (
        !slot ||
        !npcPickupHasOwn(slot, 'value') ||
        slot.value !== current ||
        slot.writable !== attributes.writable ||
        slot.enumerable !== attributes.enumerable ||
        slot.configurable !== attributes.configurable
      )
        throw new npcPickupError('NPC pickup table publication DATA changed')
      equipmentApply(equipmentMapSize, current, [])
      return binding
    }
    const combine = (first: unknown, second: unknown): AggregateError => {
      const errors = [first, second]
      npcPickupDefine(errors, npcPickupIteratorKey, { __proto__: null, value: npcPickupIterator } as PropertyDescriptor)
      return new npcPickupAggregate(errors, 'NPC pickup table operation and independent continuity close failed')
    }
    const observed = (body: () => void, close: () => void): void => {
      let failed = false,
        fault: unknown
      try {
        body()
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        close()
      } catch (error) {
        if (failed) throw combine(fault, error)
        throw error
      }
      if (failed) throw fault
    }
    const rollback = (): void => {
      if (!applied) return
      let failed = false,
        fault: unknown
      const record = (error: unknown) => {
        if (failed) fault = combine(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      try {
        state(advanced, true)
      } catch (error) {
        record(error)
      }
      let undone = false
      try {
        transaction.rollback()
        undone = true
        applied = false
      } catch (error) {
        record(error)
      }
      if (undone)
        try {
          const binding = state(advanced, false)
          if (advanced) binding.items = equipmentApply(npcPickupDeref, beforeRef, []) as Map<string, ItemRecord>
          advanced = false
          state(false, false)
        } catch (error) {
          record(error)
        }
      if (failed) throw fault
    }
    return {
      preflight(after) {
        state(after, after)
        observed(
          () => transaction.preflight(after),
          () => {
            state(after, after)
          },
        )
      },
      apply() {
        if (applied) throw new npcPickupError('NPC pickup item table transaction already applied')
        state(false, false)
        try {
          transaction.apply()
          applied = true
          const binding = state(false, true)
          binding.items = equipmentApply(npcPickupDeref, afterRef, []) as Map<string, ItemRecord>
          advanced = true
          state(true, true)
        } catch (error) {
          if (applied) {
            try {
              rollback()
            } catch (undo) {
              throw combine(error, undo)
            }
          } else
            try {
              state(false, false)
            } catch (close) {
              throw combine(error, close)
            }
          throw error
        }
      },
      rollback,
    }
  }

  #equipmentTransaction(
    transaction: OwnershipTransaction,
    before: Map<ItemEntity, NativeEquipmentProjection>,
    after: Map<ItemEntity, NativeEquipmentProjection>,
  ): OwnershipTransaction {
    if (equipmentApply(equipmentMapSize, before, []) === 0 && equipmentApply(equipmentMapSize, after, []) === 0)
      return transaction
    let applied = false
    const check = (state: Map<ItemEntity, NativeEquipmentProjection>) => {
      if (this.#equipmentCurrent !== state) throw new Error('Native equipment projection was superseded')
    }
    return {
      preflight: installed => {
        check(installed ? after : before)
        transaction.preflight(installed)
      },
      apply: () => {
        check(before)
        transaction.apply()
        this.#equipmentCurrent = after
        applied = true
      },
      rollback: () => {
        if (!applied) return
        check(after)
        transaction.rollback()
        this.#equipmentCurrent = before
        applied = false
      },
    }
  }

  stageForcedRemoval(id: string, expectedHolderId: string, draft: ScriptTransactionDraft): ForcedRemovalToken {
    return this.#stageForcedRemoval(id, expectedHolderId, draft)
  }
  #stageForcedRemoval(
    id: string,
    expectedHolderId: string,
    draft: ScriptTransactionDraft,
    source?: SourceEquipmentBinding,
  ): ForcedRemovalToken {
    return draft.guard(() => {
      const candidate = this.candidate(draft),
        record = candidate.records.get(id),
        view = this.itemView(id, draft)
      const ownerId = expectedHolderId === this.actor.id ? this.actor.sourcePath : expectedHolderId,
        owner = candidate.owners.get(ownerId)
      if (
        !record ||
        !view ||
        view.destroyed ||
        !owner ||
        view.parent !== ownerId ||
        candidate.forced.has(id) ||
        candidate.removed.has(id) ||
        !(source
          ? source.record === record &&
            source.expected.actor === owner.entity &&
            this.#sourceEquipmentRecord(record) === source
          : this.nativeRecord(record) || (record.mutableGold && this.goldReview?.(record.entity) === true))
      )
        throw new Error('Native forced removal is unavailable')
      if (record.mutableAmmo) this.ammoRemoved?.(id, ownerId, draft)
      const inventory = candidate.snapshot.owners.find(row => row.id === ownerId)!,
        item = candidate.snapshot.items.find(row => row.id === id)!
      if (!inventory || !item || inventory.items.filter(entry => entry.id === id).length !== 1)
        throw new Error('Native forced removal is not reciprocal')
      inventory.items = source
        ? this.#compactEquipmentInventory(
            ownerId,
            inventory.items.filter(entry => entry.id !== id),
            candidate.records,
            candidate.originalGoldRecipients,
          )
        : this.compactInventoryList(
            ownerId,
            inventory.items.filter(entry => entry.id !== id),
            candidate.records,
            candidate.originalGoldRecipients,
            draft,
          )
      inventory.inventoryIndex = inventory.items.length
      item.groundLocation = null
      if (this.multipleMaps) item.groundMapId = null
      if (record.originalItemGrid !== undefined || (this.originalGoldGrid && record.mutableGold))
        item.inventoryLocation = -1
      if (record.mutableGold) this.goldRemoved?.(id, ownerId, draft)
      const token: ForcedRemovalToken = Object.freeze({
        itemId: id,
        holder: owner.entity,
        holderId: owner.entity === this.actor ? this.actor.id : ownerId,
      })
      this.removalTokens.set(token, { draft, record, used: false })
      candidate.forced.set(id, token)
      candidate.destructionHolders.add(token.holderId)
      candidate.inventoryChanged = true
      return token
    })
  }
  finishDrop(
    id: string,
    token: ForcedRemovalToken,
    target: Readonly<NativeDropTarget>,
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      if (
        (equipmentApply(equipmentWeakGet, this.#equipmentRemovals, [token]) as NativeEquipmentRemoval | undefined)
          ?.source
      )
        throw new Error('Source equipment removal cannot become a Drop continuation')
      const candidate = this.candidate(draft),
        proof = this.removalTokens.get(token)
      if (
        !proof ||
        proof.used ||
        proof.draft !== draft ||
        token.itemId !== id ||
        candidate.forced.get(id) !== token ||
        candidate.records.get(id) !== proof.record
      )
        throw new Error('Native removal continuation changed')
      proof.used = true
      candidate.forced.delete(id)
      // Native004415C0 observes nested destruction before reading/writing pose.
      if (this.isDestroyed(id, draft)) return
      const map = target && authorityMaps(this.bindingMap).find(map => authorityMapId(map) === target.mapId)
      if (!map || !this.nativeGroundPositionValid(target.location, map))
        throw new Error('Native drop geometry is unavailable')
      const row = candidate.snapshot.items.find(row => row.id === id)!
      if (row.parent !== token.holder.sourcePath || candidate.removed.has(id))
        throw new Error('Native removal hook reparented an unfinished drop')
      const before = this.itemSpatialBefore(id, draft, 'drop')
      row.parent = null
      row.groundLocation = [...target.location]
      row.nativePose = { mapId: target.mapId, location: [...target.location], offset: [0, 0] }
      if (this.multipleMaps) row.groundMapId = target.mapId
      if (proof.record.originalItemGrid !== undefined || (this.originalGoldGrid && proof.record.mutableGold))
        row.inventoryLocation = -1
      candidate.inventoryChanged = true
      this.appendItemSpatial(id, draft, 'drop', before)
    })
  }

  /** Native4415C0 after a genuine4417A0 prefix, without reciprocal list
   * removal/Remove28. Keep ITEM_INV_LOCATION unchanged (newborn Gold uses0). */
  finishPickedItemDrop(
    id: string,
    expectedOwnerId: string,
    target: Readonly<NativeDropTarget>,
    draft: ScriptTransactionDraft,
  ): void {
    draft.guard(() => {
      expectedOwnerId = expectedOwnerId === this.actor.id ? this.actor.sourcePath : expectedOwnerId
      const candidate = this.candidate(draft),
        record = candidate.records.get(id),
        row = candidate.snapshot.items.find(item => item.id === id)
      if (
        !record ||
        !(
          (this.originalGoldGrid && record.mutableGold && this.goldReview?.(record.entity)) ||
          this.#ammoPhysicalRecord(record)
        ) ||
        !row
      )
        throw new Error('Unreviewed native picked item drop')
      if (this.isDestroyed(id, draft)) return
      const owner = candidate.owners.get(expectedOwnerId),
        inventory = candidate.snapshot.owners.find(item => item.id === expectedOwnerId)
      if (
        !owner ||
        !inventory ||
        candidate.picked.get(id) !== expectedOwnerId ||
        row.parent !== expectedOwnerId ||
        inventory.items.some(entry => entry.id === id) ||
        candidate.forced.has(id) ||
        candidate.removed.has(id)
      )
        throw new Error('Native picked Gold continuation changed')
      const map = target && authorityMaps(this.bindingMap).find(value => authorityMapId(value) === target.mapId)
      if (!map || !this.nativeGroundPositionValid(target.location, map))
        throw new Error('Native picked Gold drop geometry is unavailable')
      const before = this.itemSpatialBefore(id, draft, 'drop')
      candidate.picked.delete(id)
      row.parent = null
      row.groundLocation = [...target.location]
      row.nativePose = { mapId: target.mapId, location: [...target.location], offset: [0, 0] }
      if (this.multipleMaps) row.groundMapId = target.mapId
      candidate.inventoryChanged = true
      this.appendItemSpatial(id, draft, 'drop', before)
    })
  }

  /** Native4417A0 precedes66640: remove the ground loaded link, then expose
   * Inventory/parent before the recipient list is appended. Find/pose stay. */
  stageItemPickup(id: string, ownerId: string, draft: ScriptTransactionDraft): void {
    draft.guard(() => {
      if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
      const candidate = this.candidate(draft),
        record = candidate.records.get(id),
        view = this.itemView(id, draft),
        owner = candidate.owners.get(ownerId),
        row = candidate.snapshot.items.find(row => row.id === id)
      if (
        !record ||
        !view ||
        !row ||
        !owner ||
        view.destroyed ||
        view.parent !== null ||
        view.projectedInventory ||
        candidate.forced.has(id) ||
        candidate.removed.has(id) ||
        candidate.picked.has(id) ||
        !this.nativeGroundRecord(record)
      )
        throw new Error('Native ground pickup is unavailable')
      const before = this.itemSpatialBefore(id, draft, 'pickup')
      row.parent = ownerId
      row.groundLocation = null
      if (this.multipleMaps) row.groundMapId = null
      candidate.picked.set(id, ownerId)
      candidate.inventoryChanged = true
      this.appendItemSpatial(id, draft, 'pickup', before)
    })
  }

  /** Normal permission/Get4/Transfer32 checks belong to the reviewed host.
   * The sole ledger writer accepts only a privately minted detached item. */
  stageItemInsertion(
    id: string,
    ownerId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
    removal?: ForcedRemovalToken,
  ): void {
    draft.guard(() => {
      if (ownerId === this.actor.id) ownerId = this.actor.sourcePath
      const candidate = this.candidate(draft),
        record = candidate.records.get(id),
        owner = candidate.owners.get(ownerId)
      const row = candidate.snapshot.items.find(row => row.id === id),
        inventory = candidate.snapshot.owners.find(row => row.id === ownerId)
      const proof = removal ? this.removalTokens.get(removal) : undefined
      const picked = candidate.picked.get(id) === ownerId
      if (
        removal &&
        (!proof ||
          proof.used ||
          proof.draft !== draft ||
          removal.itemId !== id ||
          candidate.forced.get(id) !== removal ||
          proof.record !== record)
      )
        throw new Error('Native removal continuation changed')
      if (
        !record ||
        !this.nativeRecord(record) ||
        !owner ||
        !inventory ||
        !row ||
        (row.parent !== null && !picked && (!proof || row.parent !== removal!.holder.sourcePath)) ||
        this.isDestroyed(id, draft) ||
        candidate.removed.has(id) ||
        (candidate.forced.has(id) && !removal) ||
        inventory.items.length >= MAX_ITEMS
      )
        throw new Error('Native item insertion requires a detached reviewed item')
      this.checkOriginalItemLocation(inventoryLocation, record.originalItemGrid!, owner.entity.base.type, false)
      const entries = this.compactInventoryList(
        ownerId,
        inventory.items,
        candidate.records,
        candidate.originalGoldRecipients,
        draft,
      )
      const before = this.itemSpatialBefore(id, draft, 'held-insert')
      // Held transfer never calls object_drop or object_pickup. Consume only
      // the exact removal continuation and retain LOCATION, offsets and map.
      if (proof) {
        proof.used = true
        candidate.forced.delete(id)
      }
      candidate.picked.delete(id)
      inventory.items = [...entries, { id, slot: entries.length }]
      inventory.inventoryIndex = inventory.items.length
      row.parent = ownerId
      row.groundLocation = null
      row.inventoryLocation = inventoryLocation
      if (this.multipleMaps) row.groundMapId = null
      candidate.inventoryChanged = true
      this.appendItemSpatial(id, draft, 'held-insert', before)
    })
  }

  finishDestruction(id: string, drop: DestructionDrop, draft: ScriptTransactionDraft): void {
    const candidate = this.candidate(draft)
    if (candidate.removed.get(id) !== drop) throw new Error('Item destruction continuation changed')
    const row = candidate.snapshot.items.find(row => row.id === id)!
    const beforeDrop = drop.holder ? this.itemSpatialBefore(id, draft, 'drop') : null
    if (drop.holder) {
      row.parent = null
      row.groundLocation = [...drop.location]
      if (this.multipleMaps) row.groundMapId = authorityMapId(drop.map)
      if (this.hasItemPose(candidate.records.get(id)!))
        row.nativePose = { mapId: authorityMapId(drop.map)!, location: [...drop.location], offset: [0, 0] }
      this.appendItemSpatial(id, draft, 'drop', beforeDrop)
    }
    const before = this.itemSpatialBefore(id, draft, 'destroy')
    // The legacy owned destruction profile projects offset0. Native unheld
    // destruction separately preserves its exact captured offset.
    if (this.hasItemPose(candidate.records.get(id)!) && !this.nativeGroundRecord(candidate.records.get(id)!)) {
      row.nativePose = { mapId: authorityMapId(drop.map)!, location: [...drop.location], offset: [0, 0] }
    }
    candidate.snapshot.destroyed.push({
      id,
      location: [...drop.location],
      ...(this.multipleMaps ? { mapId: authorityMapId(drop.map)! } : {}),
    })
    row.parent = null
    row.groundLocation = null
    if (this.multipleMaps) row.groundMapId = null
    candidate.removed.delete(id)
    candidate.picked.delete(id)
    this.appendItemSpatial(id, draft, 'destroy', before)
    this.ownedGroundOrder?.stageDestruction(id, drop.map, drop.location, draft)
  }

  publicObjects(
    draft?: ScriptTransactionDraft,
  ): { id: string; mapId: string; location: Position; destroyed: boolean }[] {
    return [...this.items]
      .filter(([, record]) => record.groundCapable && record.initialOwner === null)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id]) => {
        const view = this.itemView(id, draft)!
        return { id, mapId: authorityMapId(view.map)!, location: view.location, destroyed: view.destroyed }
      })
  }

  actorInventory(draft?: ScriptTransactionDraft, allowCommittedWalkRead = false): Outcome<ActorInventory> {
    if (draft)
      return draft.guard(() => {
        if (allowCommittedWalkRead && !this.candidates.has(draft)) {
          const live = this.#committedActorInventory()
          // This motion read only consumes carrying weight. Ammo can change
          // weight through its own draft ledger, even without an item move.
          if (live.code === undefined && !live.items.some(item => item.type === 'Ammo') && !this.candidates.has(draft))
            return live
        }
        if (this.actor.sourcePath !== '16086.json' || !this.owners.has(this.actor.sourcePath))
          return error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
        const candidate = this.candidate(draft),
          owner = this.inventoryOwnerView(this.actor.sourcePath, draft),
          ids = new Set<string>(),
          slots = new Set<number>(),
          capacity = this.carryCapacity(),
          universe: GoldOwnershipUniverse = this.candidateUniverse(candidate)
        if (
          owner.entity !== this.actor ||
          owner.inventoryIndex !== owner.entries.length ||
          owner.entries.length > MAX_ITEMS
        )
          throw new Error('Invalid candidate actor inventory')
        const items: InventoryItem[] = owner.entries.map((entry, index) => {
          const record = candidate.records.get(entry.id),
            view = this.itemView(entry.id, draft)
          if (
            !record ||
            !view ||
            view.entity !== record.entity ||
            record.entity.sourcePath !== entry.id ||
            record.type !== record.entity.base.type ||
            record.prototypeId !== record.entity.base.prototype ||
            !view.projectedInventory ||
            view.destroyed ||
            view.parent !== this.actor.sourcePath ||
            ids.has(entry.id) ||
            slots.has(entry.slot) ||
            !integer(entry.slot) ||
            entry.slot < 0 ||
            (this.nativeGoldOwners.has(this.actor.sourcePath) && entry.slot !== index) ||
            candidate.snapshot.items.filter(row => row.id === entry.id).length !== 1 ||
            candidate.removed.has(entry.id) ||
            candidate.forced.has(entry.id)
          )
            throw new Error('Candidate actor inventory is not reciprocal')
          ids.add(entry.id)
          slots.add(entry.slot)
          const row: InventoryItem = {
            id: entry.id,
            slot: entry.slot,
            label: ITEM_LABELS[record.type] || record.type,
            type: record.type,
            prototypeId: record.prototypeId,
            ...(capacity === null
              ? {}
              : {
                  weight: this.weightOf(entry.id, universe, draft),
                  ...(this.carriedArmor.has(entry.id) ? { weightProfile: 'original-starting-armor-v1' as const } : {}),
                }),
          }
          if (record.type === 'Gold' || record.type === 'Ammo') {
            if (
              record.type === 'Gold' &&
              (!record.mutableGold || !this.goldReview?.(record.entity) || !this.goldQuantity)
            )
              throw new Error('Candidate Gold requires the bound currency ledger')
            if (record.mutableAmmo && (!this.ammoReview?.(record.entity) || !this.ammoQuantity))
              throw new Error('Candidate Ammo requires the bound ammunition owner')
            const value: unknown =
              record.type === 'Gold'
                ? this.goldQuantity!(entry.id, draft)
                : record.mutableAmmo
                  ? this.ammoQuantity!(entry.id, draft)
                  : record.entity.ammo?.quantity
            if (value && ['object', 'function'].includes(typeof value)) void Promise.resolve(value).catch(() => {})
            if (!integer(value) || value < (record.type === 'Ammo' ? 0 : 1) || value > 0x7fffffff)
              throw new Error('Invalid candidate inventory quantity')
            row.quantity = value
          }
          return row
        })
        candidate.checkBaseline()
        return {
          ownerId: this.actor.sourcePath,
          items,
          ...(capacity === null
            ? this.getCarryCapacity
              ? { carrying: { supported: false as const } }
              : {}
            : { carrying: carryingState(this.totalWeight(items), capacity) }),
        }
      })
    return this.#committedActorInventory()
  }

  #committedActorInventory(): Outcome<ActorInventory> {
    if (this.actor.sourcePath !== '16086.json' || !this.owners.has(this.actor.sourcePath)) {
      return error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
    }
    const validated = validateInventoryOwnership(
      this.map,
      this.actor,
      'INVENTORY_UNAVAILABLE',
      0,
      this.quarantinedItems,
      this.#committedCarryingRoster,
    )
    if (validated.code !== undefined) return validated
    try {
      const capacity = this.carryCapacity()
      if (capacity === null)
        return {
          ownerId: this.actor.sourcePath,
          items: validated.items,
          ...(this.getCarryCapacity ? { carrying: { supported: false as const } } : {}),
        }
      const items = this.weightedItems(validated.items)
      return { ownerId: this.actor.sourcePath, items, carrying: carryingState(this.totalWeight(items), capacity) }
    } catch {
      return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
    }
  }

  private carryCapacity(): number | null {
    const capacity = this.getCarryCapacity ? this.getCarryCapacity() : null
    if (capacity !== null && (!integer(capacity) || capacity < 1)) throw new Error('Invalid carrying capacity')
    return capacity
  }

  private weightOf(
    id: string,
    universe?: GoldOwnershipUniverse,
    draft?: ScriptTransactionDraft,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ): number {
    if (savedWeight !== undefined && draft !== undefined)
      throw new Error('Saved Ammo weight cannot use an execution draft')
    const record = universe?.records.get(id) ?? this.items.get(id),
      entity = record ? this.liveItem(record) : undefined
    if (savedWeight !== undefined && record?.type === 'Ammo' && !record.mutableAmmo)
      throw new Error('Saved Ammo weight requires its actual mutable Ammo record')
    if (record?.mutableAmmo) {
      if (
        !this.#ammoPhysicalRecord(record) ||
        record.entity.ammo !== record.ammoComponent ||
        !this.ammoReview?.(record.entity) ||
        !this.ammoWeight ||
        record.weightIdentity !== weightIdentity(record.entity) ||
        this.itemIdentity(record.entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }) !==
          record.identity
      )
        throw new Error('Ammo weight identity changed')
      const weight: unknown =
        savedWeight === undefined
          ? this.ammoWeight(record.entity, draft, universe)
          : this.ammoWeight(record.entity, draft, universe, savedWeight)
      if (weight && (typeof weight === 'object' || typeof weight === 'function'))
        void Promise.resolve(weight).catch(() => {})
      if (!integer(weight) || weight < 0 || weight > 0x7fffffff)
        throw new Error('Ammo weight must be a synchronous reviewed nonnegative int32')
      return weight
    }
    const sourceEquipment = record && this.#sourceEquipmentRecord(record)
    if (record && entity && sourceEquipment && !this.nativeRecord(record)) {
      const source = sourceEquipment.source.sourceWeight
      if (
        record.weightIdentity !== weightIdentity(entity) ||
        this.itemIdentity(entity) !== record.identity ||
        entity.item.weight !== source.base ||
        entity.item.magicWeightAdj !== source.magicAdjustment ||
        !integer(source.base) ||
        source.base < 0 ||
        source.base > 0x7fffffff ||
        source.magicAdjustment !== 0
      )
        throw new Error('Source equipment weight requires unchanged authenticated zero-adjustment metadata')
      return source.base
    }
    if (record && this.nativeItemWeight && this.nativeRecord(record)) {
      if (
        record.weightIdentity !== weightIdentity(record.entity) ||
        this.itemIdentity(record.entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }) !==
          record.identity
      )
        throw new Error('Native item weight source identity changed')
      const weight: unknown = this.nativeItemWeight(record.entity, universe)
      if (weight && ['object', 'function'].includes(typeof weight)) void Promise.resolve(weight).catch(() => {})
      if (!integer(weight) || weight < 0 || weight > 0x7fffffff)
        throw new Error('Native item weight must be a synchronous reviewed int32')
      return weight
    }
    if (
      record?.mutableGold &&
      entity &&
      entity.gold === record.goldComponent &&
      this.goldReview?.(record.entity) &&
      this.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }, true) ===
        record.identity &&
      weightIdentity(entity) === record.weightIdentity
    )
      return 0
    const carriedArmor = this.carriedArmor.get(id)
    if (carriedArmor) return carriedArmor()
    if (
      !record ||
      !entity ||
      (!['Generic', 'Key'].includes(entity.base.type) && !this.equipmentSupported(entity)) ||
      record.weightIdentity !== weightIdentity(entity) ||
      this.itemIdentity(entity) !== record.identity ||
      !integer(entity.item.weight) ||
      entity.item.weight < 0 ||
      (entity.item.magicWeightAdj !== undefined && entity.item.magicWeightAdj !== 0)
    ) {
      throw new Error('Unsupported or changed whole-item weight metadata')
    }
    return entity.item.weight
  }
  /** Internal host composition uses the existing authenticated source policy;
   * it must not copy a foreign item's current Item.weight as new evidence. */
  reviewedItemWeight(entity: ItemEntity): number {
    if (this.items.get(entity.sourcePath)?.entity !== entity)
      throw new Error('Carrying weight requires the exact retained item allocation')
    return this.weightOf(entity.sourcePath)
  }

  /** Callback-free current membership only. The genuine Input may add this
   * incoming record to its existing operand recipe, without receiving the
   * record or a new authority DTO. This never reviews Source providers. */
  assertNpcPickupNativeMembership(entity: ItemEntity, recipe?: AuthorityRawPlanningData): void {
    const binding = this.#npcPickupNativeBinding,
      profile = binding?.nativeProfile
    if (!binding || !profile)
      throw new npcPickupError('NPC pickup membership requires its retained native Source profile')
    const data = (object: object, key: PropertyKey): unknown => {
      const d = npcPickupDescriptor(object, key)
      if (!d || !npcPickupHasOwn(d, 'value')) throw new npcPickupError('NPC pickup membership requires own DATA fields')
      return d.value
    }
    if (
      data(this, 'bindingMap') !== binding.map ||
      data(this, 'actor') !== binding.actor ||
      data(this, 'items') !== binding.items ||
      data(this, 'nativeItemRecords') !== binding.nativeRecords ||
      data(this, 'nativeItemReview') !== profile.review ||
      data(this, 'nativeItemWeight') !== profile.weight
    )
      throw new npcPickupError('NPC pickup native membership owner fields changed')
    const record = equipmentApply(equipmentWeakGet, profile.records, [entity]) as ItemRecord | undefined
    if (!record || data(record, 'entity') !== entity || data(record, 'nativeItem') !== true)
      throw new npcPickupError('NPC pickup requires its actual retained initial native record')
    const type = data(record, 'type'),
      path = data(entity, 'sourcePath')
    if (
      (type !== 'Food' && type !== 'Generic' && type !== 'Written') ||
      equipmentApply(equipmentMapGet, binding.items, [path]) !== record ||
      equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record
    )
      throw new npcPickupError('NPC pickup native canonical membership changed')
    if (recipe) {
      for (const key of ['bindingMap', 'actor', 'items', 'nativeItemRecords', 'nativeItemReview', 'nativeItemWeight'])
        readAuthorityRawPlanningField(recipe, this, key)
      readAuthorityRawPlanningRecord(recipe, record)
      const flags = data(record, 'initialBaseFlags')
      if (flags) readAuthorityRawPlanningArray(recipe, flags)
    }
  }

  /** Native-only read for the bounded NPC66510 carrying rejection. A true
   * private binding authenticates the constructor record table and bind-once
   * Source callbacks; TypeScript-private public fields are never the proof.
   * Input may supply its existing structural operand recipe so each supplier
   * also closes the earlier carrying read. That recipe grants no membership. */
  readNpcPickupNativeWeight(
    entity: ItemEntity,
    inputOperands?: AuthorityRawPlanningData,
    metadataReview?: InventoryNpcPickupSupplierReview,
  ): number {
    const binding = this.#npcPickupNativeBinding,
      profile = binding?.nativeProfile
    if (!binding || !profile)
      throw new Error('NPC pickup weight requires its retained native ordinary item Source policy')
    if (this.#npcPickupNativeReading) throw new Error('NPC pickup native weight read is nonreentrant')
    this.#npcPickupNativeReading = true
    try {
      const recipe = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(recipe, value, key)
      let membership: (() => void) | undefined
      const observed = <T>(body: () => T): T => {
        assertAuthorityRawPlanningData(recipe)
        membership?.()
        if (inputOperands) assertAuthorityRawPlanningData(inputOperands)
        let value: T | undefined,
          failed = false,
          fault: unknown
        try {
          value = body()
        } catch (error) {
          failed = true
          fault = error
        }
        // Table pointers and record DATA do not witness entry replacement.
        // Keep both independent closes before any later supplier can repair it.
        let rawFailed = false,
          rawFault: unknown,
          memberFailed = false,
          memberFault: unknown,
          inputFailed = false,
          inputFault: unknown
        try {
          assertAuthorityRawPlanningData(recipe)
        } catch (error) {
          rawFailed = true
          rawFault = error
        }
        try {
          membership?.()
        } catch (error) {
          memberFailed = true
          memberFault = error
        }
        try {
          if (inputOperands) assertAuthorityRawPlanningData(inputOperands)
        } catch (error) {
          inputFailed = true
          inputFault = error
        }
        if (rawFailed || memberFailed || inputFailed) {
          const errors: unknown[] = [],
            append = (error: unknown) => {
              npcPickupDefine(errors, errors.length, {
                __proto__: null,
                value: error,
                writable: true,
                enumerable: true,
                configurable: true,
              } as PropertyDescriptor)
            }
          if (failed) append(fault)
          if (rawFailed) append(rawFault)
          if (memberFailed) append(memberFault)
          if (inputFailed) append(inputFault)
          if (errors.length === 1) throw errors[0]
          throw new AggregateError(
            errors,
            'NPC native weight Source provider and independent DATA/membership closes failed',
          )
        }
        if (failed) throw fault
        return value as T
      }
      let result: number | undefined,
        failed = false,
        fault: unknown
      try {
        if (
          field(this, 'bindingMap') !== binding.map ||
          field(this, 'actor') !== binding.actor ||
          field(this, 'nativeItemRecords') !== binding.nativeRecords ||
          field(this, 'nativeItemReview') !== profile.review ||
          field(this, 'nativeItemWeight') !== profile.weight
        )
          throw new Error('NPC pickup native record table or configured Source callbacks changed')
        const items = field(this, 'items'),
          path = field(entity, 'sourcePath'),
          record = equipmentApply(equipmentMapGet, items, [path]) as ItemRecord | undefined,
          review = profile.review,
          weight = profile.weight
        if (
          items !== binding.items ||
          !record ||
          typeof weight !== 'function' ||
          equipmentApply(equipmentWeakGet, profile.records, [entity]) !== record
        )
          throw new Error(
            'NPC pickup weight requires an actual retained initial native ordinary record and weight policy',
          )
        readAuthorityRawPlanningRecord(recipe, record)
        const base = field(entity, 'base'),
          part = field(entity, 'item'),
          type = field(base, 'type')
        field(base, 'prototype')
        field(part, 'weight')
        field(part, 'magicWeightAdj')
        if (
          record.entity !== entity ||
          record.nativeItem !== true ||
          record.type !== type ||
          (record.type !== 'Food' && record.type !== 'Generic' && record.type !== 'Written') ||
          equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record
        )
          throw new Error('NPC pickup native record identity differs')
        if (record.initialBaseFlags) readAuthorityRawPlanningArray(recipe, record.initialBaseFlags)
        for (let i = 0; i < npcPickupIdentityMethods.length; i++) {
          const method = npcPickupIdentityMethods[i]!
          if (field(this, method.name) !== method.value)
            throw new Error('NPC pickup native identity dispatch changed: ' + method.name)
        }
        membership = () => {
          if (
            this.#npcPickupNativeBinding !== binding ||
            binding.nativeProfile !== profile ||
            binding.items !== items ||
            equipmentApply(equipmentMapGet, items, [path]) !== record ||
            equipmentApply(equipmentWeakGet, binding.nativeRecords, [entity]) !== record ||
            equipmentApply(equipmentWeakGet, profile.records, [entity]) !== record
          )
            throw new Error('NPC pickup native canonical membership changed during Source callbacks')
        }
        const accepted: unknown = observed(() =>
          equipmentApply(review, this, metadataReview ? [entity, metadataReview] : [entity]),
        )
        if (accepted && (typeof accepted === 'object' || typeof accepted === 'function'))
          void Promise.resolve(accepted).catch(() => {})
        if (accepted !== true) throw new Error('NPC pickup native item Source review refused')
        if (
          record.weightIdentity !== weightIdentity(entity) ||
          observed(() =>
            this.itemIdentity(entity, { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! }),
          ) !== record.identity
        )
          throw new Error('NPC pickup native item weight source identity changed')
        const value: unknown = observed(() =>
          equipmentApply(weight, this, metadataReview ? [entity, undefined, metadataReview] : [entity]),
        )
        if (value && (typeof value === 'object' || typeof value === 'function'))
          void Promise.resolve(value).catch(() => {})
        if (!integer(value) || value < 0 || value > 0x7fffffff)
          throw new Error('NPC pickup native weight must be a synchronous reviewed nonnegative int32')
        membership()
        result = value
      } catch (error) {
        failed = true
        fault = error
      }
      try {
        assertAuthorityRawPlanningData(recipe)
      } catch (error) {
        if (failed) throw new AggregateError([fault, error], 'NPC native weight operation and final DATA close failed')
        throw error
      } finally {
        disposeAuthorityRawPlanningData(recipe)
      }
      if (failed) throw fault
      return result!
    } finally {
      this.#npcPickupNativeReading = false
    }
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
      if (!integer(row.weight) || row.weight < 0 || !Number.isSafeInteger(total + row.weight))
        throw new Error('Invalid total carrying weight')
      total += row.weight
    }
    return total
  }

  /** Enrich only private, authorized rows; public ground descriptors stay lean. */
  privateItems(rows: readonly InventoryItem[]): InventoryItem[] {
    let supported = false
    try {
      supported = this.carryCapacity() !== null
    } catch {
      /* An unavailable profile cannot establish a container item's effective weight. */
    }
    return rows.map(({ weight: _weight, weightProfile: _profile, ...row }) => {
      if (supported) {
        try {
          return { ...row, ...this.weightProjection(row.id) }
        } catch {
          /* Container-only unknown weight stays unknown. */
        }
      }
      return row
    })
  }

  private checkIncomingWeight(ids: readonly string[]): Outcome<{}> {
    try {
      const capacity = this.carryCapacity()
      if (capacity === null) return {}
      const entries = this.actor.critter.inventory
      const total = this.totalWeight([
        ...entries.map(entry => ({ weight: this.weightOf(entry.id) })),
        ...ids.map(id => ({ weight: this.weightOf(id) })),
      ])
      return total > capacity ? error('TOO_HEAVY', 'The complete transfer exceeds your carrying capacity.') : {}
    } catch {
      return error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
    }
  }

  genericSupported(item: AuthorityEntity | undefined): item is ItemEntity {
    return !!(
      item?.base?.type === 'Generic' &&
      item.item &&
      Number.isSafeInteger(item.item.invLocation) &&
      item.item.invLocation >= 0 &&
      item.item.flags &&
      [...item.item.flags].length === 0
    )
  }

  /** Only explicitly bound mundane equipment joins the transfer universe.
   * Omitted original coverage/damage metadata is never interpreted as zero. */
  equipmentSupported(item: AuthorityEntity | undefined): item is ItemEntity {
    return !!(
      item?.sourcePath &&
      this.equipmentItems.has(item.sourcePath) &&
      ['Weapon', 'Armor'].includes(item.base.type) &&
      item.item &&
      integer(item.item.invLocation) &&
      item.item.invLocation >= 0 &&
      item.item.invLocation < 1000 &&
      item.item.flags &&
      [...item.item.flags].length === 0 &&
      integer(item.item.weight) &&
      item.item.weight >= 0 &&
      (item.item.magicWeightAdj === undefined || item.item.magicWeightAdj === 0) &&
      item.item.magicTechComplexity === 0
    )
  }

  groundSupported(entity: AuthorityEntity): entity is ItemEntity {
    const visual = entity.visual?.getCurrent()
    if (
      !entity.base?.flags.has('NoBlock') ||
      entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) ||
      !entity.base.location ||
      !validPosition(position(entity))
    )
      return false
    if (this.equipmentSupported(entity) && this.#reviewedGroundEquipment.has(entity)) return visual?.type === 'Item'
    return !!(
      this.genericSupported(entity) &&
      entity.item.groundTransferSupported === true &&
      visual?.type === 'Item' &&
      typeof visual.category === 'string' &&
      /^[A-Za-z0-9_-]{1,64}$/.test(visual.category) &&
      visual.subcat === 'Base' &&
      integer(visual.number) &&
      visual.number >= 0 &&
      visual.display === 'Ground' &&
      visual.stage === 'North' &&
      visual.frame === 0
    )
  }

  groundPositionValid(
    location: unknown,
    ignoreGroundId: string | null = null,
    map = this.map,
    avoidActors = true,
  ): location is Position {
    if (!validPosition(location)) return false
    const [x, y] = location,
      tile = map.getTile?.(x, y)
    if (x < 0 || y < 0 || !tile?.type || tile.blocked) return false
    // Items never block movement. Allow sharing the controlled actor's tile,
    // but do not place through walls, closed doors or other solid world props.
    return (
      !entitiesOf(this.bindingMap).some(
        entity =>
          entity.map === map &&
          entity !== this.actor &&
          entity.base?.location &&
          (avoidActors || !['Pc', 'Npc'].includes(entity.base.type)) &&
          ['Wall', 'Portal', 'Pc', 'Npc', 'Scenery', 'Container'].includes(entity.base.type) &&
          same(position(entity), location) &&
          !entity.base.flags.hasAny(['Inventory', 'Off', 'Destroyed']) &&
          (entity.base.type === 'Portal' || !entity.base.flags.has('NoBlock')),
      ) &&
      !entitiesOf(this.bindingMap).some(
        entity =>
          entity.map === map &&
          entity.item &&
          entity.sourcePath !== ignoreGroundId &&
          !this.items.has(entity.sourcePath) &&
          !effectiveInventory(entity) &&
          !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) &&
          same(position(entity), location),
      )
    )
  }
  private nativeGroundPositionValid(location: unknown, map: AuthorityMap): location is Position {
    return (
      validPosition(location) &&
      location[0] >= 0 &&
      location[1] >= 0 &&
      sameAuthorityWorld(this.bindingMap, map) &&
      !!map.getTile(...location)?.type
    )
  }

  canDrop(itemId: string) {
    const record = this.items.get(itemId)
    return (
      !!record?.movable &&
      record.groundCapable &&
      this.groundSupported(record.entity) &&
      record.entity.visual === record.visualComponent &&
      record.entity.item === record.itemComponent &&
      this.itemIdentity(record.entity) === record.identity
    )
  }

  groundItems(): GroundItem[] {
    const rows: GroundItem[] = [...this.items.values()]
      .filter(record => record.groundCapable && record.entity.ground === true && record.entity.map === this.map)
      .sort((a, b) => a.entity.sourcePath.localeCompare(b.entity.sourcePath))
      .map(record => ({
        id: record.entity.sourcePath,
        kind: 'ground',
        label: 'Item',
        type: record.type,
        prototypeId: record.prototypeId,
        location: position(record.entity),
        ...(this.multipleMaps ? { mapId: authorityMapId(record.entity.map)! } : {}),
      }))
    return this.ownedGroundOrder ? this.ownedGroundOrder.orderRows(rows) : rows
  }

  groundTarget(targetId: string): Outcome<{ record: ItemRecord }> {
    const record = this.items.get(targetId)
    if (
      !record?.groundCapable ||
      record.entity.map !== this.map ||
      record.entity.ground !== true ||
      record.entity.item.parent !== null
    ) {
      return error('UNKNOWN_TARGET', 'No supported ground item has that authored entry id')
    }
    try {
      this.validateCurrent()
    } catch {
      return error('UNSUPPORTED_ITEM', 'Ground item metadata changed')
    }
    return { record }
  }

  preparePlacements(placements: Placement[], values: OwnWrite[]) {
    this.#preparePlacements(placements, values)
  }
  #preparePlacements(placements: Placement[], values: OwnWrite[], generatedAmmo: ReadonlySet<ItemRecord> = new Set()) {
    const tiles = new Map<AuthorityTile, Map<string, Record<string, AuthorityEntity>>>()
    const list = (tile: AuthorityTile | undefined, type: string): Record<string, AuthorityEntity> => {
      if (
        !tile ||
        (tile[type] !== undefined && (!tile[type] || typeof tile[type] !== 'object' || Array.isArray(tile[type])))
      ) {
        throw new Error('Invalid item tile registration')
      }
      if (!tiles.has(tile)) tiles.set(tile, new Map())
      const types = tiles.get(tile)!
      if (!types.has(type)) types.set(type, { ...((tile[type] as Record<string, AuthorityEntity>) || {}) })
      return types.get(type)!
    }
    for (const [record, location, ground, destinationMap, present = true] of placements) {
      const entity = record.entity,
        origin = position(entity),
        targetMap = destinationMap ?? entity.map
      if (!sameAuthorityWorld(this.bindingMap, targetMap) || !sameAuthorityWorld(this.bindingMap, entity.map))
        throw new Error('Ground item map is outside this world')
      const source = list(entity.map.getTile(...origin), record.type)
      const newGold = (record.dynamicGold || record.dynamicItem) && !this.items.has(entity.sourcePath)
      if (
        generatedAmmo.has(record)
          ? Object.hasOwn(source, entity.id)
          : source[entity.id] !== entity && !(newGold && !Object.hasOwn(source, entity.id))
      )
        throw new Error('Item source tile registration changed')
      delete source[entity.id]
      if (present) {
        const target = list(targetMap.getTile(...location), record.type)
        if (target[entity.id] && target[entity.id] !== entity)
          throw new Error('Item destination tile registration changed')
        target[entity.id] = entity
      }
      values.push(
        [entity.base, 'location', new Location(location)],
        [entity, 'ground', ground],
        [entity, 'map', targetMap],
      )
      if (record.dynamicGold) values.push([entity, 'authorityGoldActive', present])
      if (record.dynamicItem) values.push([entity, 'authorityItemActive', present])
      if (!present) values.push([entity.item, 'parent', null])
    }
    for (const [tile, types] of tiles) for (const [type, entries] of types) values.push([tile, type, entries])
  }

  private stagePlacementSectors(
    placements: Placement[],
    sectors: AuthoritySectorPlacement,
    generatedAmmo: ReadonlySet<ItemRecord> = new Set(),
  ): void {
    for (const [record, target, , targetMap, present = true] of placements) {
      const source = record.entity.map,
        destination = targetMap ?? source
      const sourceLookup = (source as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
      const targetLookup = (destination as AuthorityMap & { getSectorFromLocation?: unknown }).getSectorFromLocation
      // Minimal owned unit maps predate loaded sector registries. Real maps
      // always supply both; mixed availability cannot bypass membership.
      if (sourceLookup !== undefined || targetLookup !== undefined) {
        if (generatedAmmo.has(record)) {
          const from = sectors.at(source, position(record.entity)),
            to = sectors.at(destination, target)
          if (
            from.previous.has(record.entity.id) ||
            from.next.has(record.entity.id) ||
            to.previous.has(record.entity.id) ||
            to.next.has(record.entity.id)
          )
            throw new Error('Generated Ammo source/destination sector identity is occupied')
          if (present) to.next.set(record.entity.id, record.entity)
        } else if ((record.dynamicGold || record.dynamicItem) && !this.items.has(record.entity.sourcePath)) {
          const to = sectors.at(destination, target)
          if (to.previous.has(record.entity.id) || to.next.has(record.entity.id))
            throw new Error('Born Gold sector identity is occupied')
          if (present) to.next.set(record.entity.id, record.entity)
        } else if (!present) {
          const from = sectors.at(source, position(record.entity))
          if (from.previous.get(record.entity.id) !== record.entity)
            throw new Error('Retired Gold sector membership changed')
          from.next.delete(record.entity.id)
        } else sectors.stage(record.entity, source, position(record.entity), destination, target)
      }
    }
  }
  private prepareNativeOwnerPresence(
    retained: ReadonlyMap<string, NativeContainerRecord>,
    active: ReadonlyMap<string, NativeContainerRecord>,
    values: OwnWrite[],
    sectors: AuthoritySectorPlacement,
  ): () => void {
    const buckets = new Map<AuthorityTile, Record<string, AuthorityEntity>>(),
      checks: (() => void)[] = []
    for (const [id, record] of retained) {
      const entity = record.entity,
        map = record.initialMap,
        location = record.initialLocation,
        lookup = map.getTile,
        tile = lookup.call(map, ...location)
      if (
        !tile ||
        !tile.type ||
        (tile.Container !== undefined &&
          (!tile.Container || typeof tile.Container !== 'object' || Array.isArray(tile.Container)))
      )
        throw new Error('Native Container tile is unavailable')
      checks.push(() => {
        if (map.getTile !== lookup || lookup.call(map, ...location) !== tile)
          throw new Error('Native Container tile identity changed')
      })
      const present = active.get(id) === record,
        wasPresent = this.owners.get(id) === record
      const original = tile.Container as Record<string, AuthorityEntity> | undefined,
        member = original?.[entity.id]
      if (wasPresent ? member !== entity : member !== undefined)
        throw new Error('Native Container source tile membership changed')
      let next = buckets.get(tile)
      if (!next) {
        next = { ...(original ?? {}) }
        buckets.set(tile, next)
      }
      if (present) next[entity.id] = entity
      else delete next[entity.id]
      const sector = sectors.at(map, [...location])
      if (wasPresent ? sector.previous.get(entity.id) !== entity : sector.previous.has(entity.id))
        throw new Error('Native Container source sector membership changed')
      if (present) sector.next.set(entity.id, entity)
      else sector.next.delete(entity.id)
    }
    for (const [tile, entries] of buckets) values.push([tile, 'Container', entries])
    return () => {
      for (const check of checks) check()
    }
  }

  drop(itemId: string): Outcome<{ result: ItemResult }> {
    if (this.actor.map !== this.map)
      return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    if (!actor.items.some(item => item.id === itemId))
      return error('UNKNOWN_ITEM', 'The item is not owned by the controlled actor')
    if (!this.canDrop(itemId))
      return error('UNSUPPORTED_ITEM', 'Only authored whole Generic ground items can be dropped')
    const location = position(this.actor)
    if (!this.groundPositionValid(location)) return error('BLOCKED', 'The actor tile cannot hold a ground item')
    if (
      entitiesOf(this.map).some(
        entity =>
          entity.map === this.map &&
          entity.item &&
          !effectiveInventory(entity) &&
          !entity.base.flags.hasAny(['Off', 'Destroyed', 'DontDraw']) &&
          same(position(entity), location) &&
          !this.ownedGroundOrder?.canShare(itemId, entity.sourcePath),
      )
    ) {
      return error('GROUND_OCCUPIED', 'Only one ground item per tile is supported')
    }
    return this.transferGround(this.items.get(itemId)!, location, true)
  }

  pickup(targetId: string): Outcome<{ result: ItemResult }> {
    if (this.actor.map !== this.map)
      return error('INVENTORY_UNAVAILABLE', 'The controlled actor is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    const target = this.groundTarget(targetId)
    if (target.code !== undefined) return target
    if (!target.record.movable) return error('UNSUPPORTED_ITEM', 'Ground item ownership is not verified for this actor')
    if (
      Math.abs(position(this.actor)[0] - position(target.record.entity)[0]) +
        Math.abs(position(this.actor)[1] - position(target.record.entity)[1]) >
      1
    ) {
      return error('OUT_OF_RANGE', 'Actor must reach a cardinal neighbor of the ground item')
    }
    if (actor.items.length >= MAX_ITEMS)
      return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold this item')
    return this.transferGround(target.record, position(target.record.entity), false)
  }

  private directGroundSpatialPlan(record: ItemRecord, location: Position, dropping: boolean): AuthorityItemSpatialPlan {
    const entity = record.entity,
      offset = entity.base.offset,
      kind = dropping ? 'drop' : 'pickup'
    if (!offset)
      return captureAuthorityItemSpatialPlan(
        [],
        [{ actor: entity, kind, reason: 'Direct ground operation has no exact source offset' }],
      )
    const off = entity.scriptOff ?? entity.base.flags.has('Off')
    const from = captureAuthorityItemSpatialState(entity, {
      map: entity.map,
      location: position(entity),
      offset: [offset.x, offset.y],
      parent: entity.item.parent,
      inventory: effectiveInventory(entity),
      destroyed: false,
      off,
    })
    const to = captureAuthorityItemSpatialState(entity, {
      map: dropping ? this.map : entity.map,
      location,
      offset: dropping ? [0, 0] : [offset.x, offset.y],
      parent: dropping ? null : this.actor.sourcePath,
      inventory: !dropping,
      destroyed: false,
      off,
    })
    return captureAuthorityItemSpatialPlan(
      dropping
        ? [{ kind: 'drop', actor: entity, from, to }]
        : [
            { kind: 'pickup', actor: entity, from, to },
            { kind: 'held-insert', actor: entity, from: to, to },
          ],
    )
  }

  transferGround(record: ItemRecord, location: Position, dropping: boolean): Outcome<{ result: ItemResult }> {
    let transaction: Transaction | undefined
    let ordered: ReturnType<OwnedGroundOrder['prepareTransfer']> | undefined
    let references: PreparedScriptParticipant | undefined
    let committed = false
    let pendingFailure: unknown
    try {
      this.validateCurrent()
      const spatial = this.directGroundSpatialPlan(record, location, dropping)
      references = this.prepareGroundReferences?.(spatial)
      const component = this.actor.critter,
        dense = this.nativeInventoryList(this.actor.sourcePath, component.inventory)
      let entries = dense
        ? this.compactInventoryList(this.actor.sourcePath, component.inventory)
        : copyEntries(component.inventory)
      const id = record.entity.sourcePath
      if (dropping) {
        entries.splice(
          entries.findIndex(entry => entry.id === id),
          1,
        )
        if (dense) entries = this.compactInventoryList(this.actor.sourcePath, entries)
      } else {
        const slots = new Set(entries.map(entry => entry.slot))
        let slot = 0
        while (slots.has(slot)) slot++
        entries.push({ id, slot })
        entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
      }
      if (!dropping) {
        const weight = this.checkIncomingWeight([id])
        if (weight.code !== undefined) return weight
      }
      const values: OwnWrite[] = [
        [component, 'inventory', entries],
        [component, 'inventoryIndex', entries.length],
        [record.entity.item, 'parent', dropping ? null : this.actor.sourcePath],
        this.ownerProjectionWrite([[this.actor.sourcePath, entries]]),
      ]
      const targetMap = dropping ? this.map : record.entity.map
      const placements: Placement[] = [[record, location, dropping, targetMap]]
      const poses = new Map(this.nativeItemPoses),
        previous = poses.get(id) ?? this.birthNativePose(record)
      poses.set(id, {
        mapId: authorityMapId(targetMap),
        location: [...location],
        offset: dropping ? [0, 0] : ([...previous.offset] as Position),
      })
      values.push([this, 'nativeItemPoses', poses])
      if (dropping) values.push([record.entity.base, 'offset', { x: 0, y: 0 }])
      if (this.nativeGroundRecord(record)) {
        const parents = new Map(this.nativeItemParents)
        parents.set(id, dropping ? null : this.actor.sourcePath)
        const flags = record.initialBaseFlags!.filter(
          flag => flag !== 'Destroyed' && (!dropping || flag !== 'Inventory'),
        )
        if (!dropping && !flags.includes('Inventory')) flags.push('Inventory')
        values.push([this, 'nativeItemParents', parents], [record.entity.base, 'flags', copyFlags(flags)])
      }
      const baseline = this.baselineCheck(),
        sectors = new AuthoritySectorPlacement()
      this.preparePlacements(placements, values)
      this.stagePlacementSectors(placements, sectors)
      const physical = withItemSectors(
        prepareExactWrites(values, baseline, () => this.validateCurrent()),
        sectors.prepare(),
      )
      if (this.ownedGroundOrder?.supports(id))
        ordered = this.ownedGroundOrder.prepareTransfer(id, targetMap, location, dropping)
      let physicalApplied = false,
        orderApplied = false,
        referencesStarted = false,
        referencesApplied = false
      transaction = {
        apply: () => {
          references?.preflightApply?.()
          physical.preflight(false)
          ordered?.transaction.preflight(false)
          try {
            physical.apply()
            physicalApplied = true
            if (ordered) {
              ordered.transaction.apply()
              orderApplied = true
            }
            if (references) {
              referencesStarted = true
              references.apply()
              referencesApplied = true
            }
          } finally {
            this.#mutationVersion++
          }
        },
        rollback: () => {
          if (referencesApplied) references!.preflightRollback?.()
          if (orderApplied) ordered!.transaction.preflight(true)
          if (physicalApplied) physical.preflight(true)
          // A composed participant may install its first child before a
          // later child throws. Its partial rollback owns the child barriers;
          // never rewind physical placement beneath that installed prefix.
          try {
            if (referencesStarted) {
              references!.rollback()
              referencesStarted = referencesApplied = false
            }
            if (orderApplied) {
              ordered!.transaction.rollback()
              orderApplied = false
            }
            if (physicalApplied) {
              physical.rollback()
              physicalApplied = false
            }
          } finally {
            this.#mutationVersion++
          }
        },
      }
      transaction.apply()
      this.validateCurrent()
      this.ownedGroundOrder?.validateCurrent()
      const inventory = this.actorInventory()
      if (inventory.code !== undefined) throw new Error('Invalid final inventory')
      const result: ItemResult = dropping
        ? { kind: 'drop', itemId: id, ground: this.groundItems().find(item => item.id === id), inventory }
        : { kind: 'pickup', targetId: id, inventory }
      committed = true
      // Publication follows final validation. Delivery faults cannot undo an
      // already committed transfer or leave the candidate replayable.
      try {
        references?.publish?.()
      } catch (failure) {
        console.error(
          'Ground reference publication failed:',
          failure instanceof Error ? failure.message : String(failure),
        )
      }
      return { result }
    } catch (failure) {
      pendingFailure = failure
      if (!committed) {
        try {
          transaction?.rollback()
        } catch (undoFailure) {
          pendingFailure = new AggregateError([failure, undoFailure], 'Ground transfer rollback failed')
          throw pendingFailure
        }
      }
      return error('INVENTORY_UNAVAILABLE', 'Verified ground ownership could not be changed safely')
    } finally {
      const failures: unknown[] = []
      try {
        references?.discard?.()
      } catch (failure) {
        failures.push(failure)
      }
      try {
        ordered?.discard()
      } catch (failure) {
        failures.push(failure)
      }
      if (failures.length)
        throw new AggregateError(
          pendingFailure === undefined ? failures : [pendingFailure, ...failures],
          'Ground transfer cleanup failed',
        )
    }
  }

  keySupported(item: AuthorityEntity | undefined): item is ItemEntity & { key: { keyId: number } } {
    return !!(
      item?.base?.type === 'Key' &&
      item.item &&
      item.key &&
      validKeyId(item.key.keyId) &&
      Number.isSafeInteger(item.item.invLocation) &&
      item.item.invLocation >= 0 &&
      item.item.flags &&
      [...item.item.flags].length === 0
    )
  }

  transferSupported(item: AuthorityEntity, actorItems: InventoryItem[]) {
    return (
      this.genericSupported(item) ||
      this.equipmentSupported(item) ||
      (this.standaloneKeys && !hasKeyRing(actorItems) && this.keySupported(item))
    )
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
    } catch {
      return false
    }
  }

  canEverUseKey(lockId: unknown) {
    if (!validKeyId(lockId) || !this.standaloneKeys) return false
    try {
      this.validateCurrent()
      // Keys remain in the fixed verified universe. An open door may be saved
      // after putting its key away, even though opening it again requires the
      // key to be held. Only reviewed locked sources reached by the initial
      // key closure grant keys; unreviewed or unreachable sources never do.
      return [...this.items.values()].some(
        record =>
          record.movable && this.keySupported(record.entity) && keyMatchesLock(record.entity.key!.keyId, lockId),
      )
    } catch {
      return false
    }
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

  transfer(
    container: AuthorityEntity,
    itemId: string | null,
    kind: 'take' | 'put' | 'take-all',
  ): Outcome<{ result: ItemResult }> {
    if (container.map !== this.map || this.actor.map !== container.map)
      return error('UNKNOWN_TARGET', 'The container is not on the active map')
    const actor = this.actorInventory()
    if (actor.code !== undefined) return actor
    const owned = validateOwnership(
      this.map,
      container,
      'UNSUPPORTED_CONTAINER',
      this.owners.get(container.sourcePath)?.inventorySource ?? 0,
      this.quarantinedItems,
    )
    if (owned.code !== undefined) return owned
    if (!this.owners.get(container.sourcePath)?.usableContainer || !this.canTakeFrom(container)) {
      return error('UNSUPPORTED_CONTAINER', 'Container was not verified for item transfers')
    }
    const access = this.canAccessContainer(container, this.actor)
    if (access.code) return error(access.code, access.message!)
    const all = kind === 'take-all'
    const taking = kind !== 'put'
    const source = taking ? container : this.actor,
      destination = taking ? this.actor : container
    const sourceComponent = componentOf(source)!,
      destinationComponent = componentOf(destination)!
    const sourceItems = taking ? owned.items : actor.items
    if (all && !sourceItems.length) return error('EMPTY_CONTAINER', 'The container is empty')
    if (!all && !sourceItems.some(item => item.id === itemId)) {
      return error(
        'UNKNOWN_ITEM',
        taking
          ? 'The item is no longer owned by this container'
          : 'The item is no longer owned by the controlled actor',
      )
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
    let entries: InventoryEntry[], remaining: InventoryEntry[]
    const daggers = itemIds.filter(id => this.hasNativeDaggerSource(id))
    try {
      entries = this.nativeInventoryList(destination.sourcePath, destinationComponent.inventory)
        ? this.compactInventoryList(destination.sourcePath, destinationComponent.inventory)
        : copyEntries(destinationComponent.inventory)
      const selected = new Set(itemIds),
        survivors = copyEntries(sourceComponent.inventory).filter(entry => !selected.has(entry.id))
      // The fixed crate can contain items without native removal metadata.
      // Once its dagger is removed, only compact a still-native inventory.
      const sourceEntries = taking && daggers.length ? survivors : sourceComponent.inventory
      remaining = this.nativeInventoryList(source.sourcePath, sourceEntries)
        ? this.compactInventoryList(source.sourcePath, survivors)
        : survivors
    } catch {
      return error('INVENTORY_UNAVAILABLE', 'Verified inventory list cannot be normalized safely')
    }
    if (entries.length + itemIds.length > MAX_ITEMS)
      return error('INVENTORY_UNAVAILABLE', 'The verified inventory cannot hold the complete transfer')
    const occupied = new Set(entries.map(entry => entry.slot))
    let slot = 0
    for (const id of itemIds) {
      while (occupied.has(slot)) slot++
      entries.push({ id, slot })
      occupied.add(slot)
    }
    entries.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
    let transaction: Transaction | undefined
    try {
      this.validateCurrent()
      if (!taking && itemIds.some(id => this.isEquipped(id)))
        return error('ITEM_EQUIPPED', 'Unequip the item before putting it in a container')
      const currentActor = this.actorInventory()
      if (
        currentActor.code !== undefined ||
        itemIds.some(id => !this.transferSupported(this.items.get(id)!.entity, currentActor.items))
      ) {
        throw new Error('Item transfer support changed')
      }
      const currentAccess = this.canAccessContainer(container, this.actor)
      if (currentAccess.code) return error(currentAccess.code, currentAccess.message!)
      if (taking) {
        const weight = this.checkIncomingWeight(itemIds)
        if (weight.code !== undefined) return weight
      }
      const values: OwnWrite[] = [
        [sourceComponent, 'inventory', remaining],
        [sourceComponent, 'inventoryIndex', remaining.length],
        [destinationComponent, 'inventory', entries],
        [destinationComponent, 'inventoryIndex', entries.length],
        this.ownerProjectionWrite([
          [source.sourcePath, remaining],
          [destination.sourcePath, entries],
        ]),
        ...itemIds.map((id): OwnWrite => [this.items.get(id)!.entity.item, 'parent', destination.sourcePath]),
      ]
      if (daggers.length) {
        const parents = new Map(this.nativeItemParents)
        for (const id of daggers) parents.set(id, destination.sourcePath)
        values.push([this, 'nativeItemParents', parents])
      }
      transaction = prepareOwnWrites(values)
      try {
        transaction.apply()
      } finally {
        this.#mutationVersion++
      }
      const contents = validateOwnership(
        this.map,
        container,
        'UNSUPPORTED_CONTAINER',
        this.owners.get(container.sourcePath)?.inventorySource ?? 0,
        this.quarantinedItems,
      )
      const inventory = this.actorInventory()
      if (contents.code !== undefined || inventory.code !== undefined)
        throw new Error('Transfer did not preserve reciprocal ownership')
      return {
        result: {
          kind,
          targetId: container.sourcePath,
          ...(all ? { itemIds } : { itemId }),
          items: contents.items,
          inventory,
        },
      }
    } catch (_) {
      try {
        transaction?.rollback()
      } finally {
        if (transaction) this.#mutationVersion++
      }
      return error('INVENTORY_UNAVAILABLE', 'Verified inventory state could not be changed safely')
    }
  }

  /** Share census inputs and validated layouts within one synchronous audience snapshot. */
  withNativePublicationCensus<T>(project: (scope: NativePublicationCensus) => T): T {
    const scope = Object.freeze({}) as NativePublicationCensus
    this.#nativePublicationReviews.set(scope, {
      map: this.map,
      quarantine: this.quarantinedItems,
      layouts: new OriginalInventoryLayoutReview(),
      checking: false,
    })
    try {
      return project(scope)
    } finally {
      this.#nativePublicationReviews.delete(scope)
    }
  }

  validateCurrent(scope?: NativePublicationCensus): void {
    if (scope === undefined) {
      this.validateCurrentAndInventory(false)
      return
    }
    const review = this.#nativePublicationReviews.get(scope)
    if (!review || review.checking || review.map !== this.map || review.quarantine !== this.quarantinedItems)
      ownershipCensusChanged()
    review.checking = true
    try {
      const { census } = this.#validateCurrentAndInventory(false, review.census, review.layouts)
      if (review.map !== this.map || review.quarantine !== this.quarantinedItems) ownershipCensusChanged()
      review.census = census
    } catch (error) {
      this.#nativePublicationReviews.delete(scope)
      throw error
    } finally {
      review.checking = false
    }
  }

  /** A fresh complete ownership pass and detached actor projection share only
   * this synchronous invocation. No census or validation capability escapes. */
  validatedActorInventory(): Outcome<ActorInventory> {
    const inventory = this.validateCurrentAndInventory(true)
    if (!inventory) throw new Error('Actor inventory projection did not complete')
    return inventory
  }

  private validateCurrentAndInventory(includeActor: boolean): Outcome<ActorInventory> | undefined {
    return this.#validateCurrentAndInventory(includeActor).inventory
  }
  #validateCurrentAndInventory(
    includeActor: boolean,
    captured?: OwnershipValidationCensus,
    layouts?: OriginalInventoryLayoutReview,
  ): { inventory: Outcome<ActorInventory> | undefined; census: OwnershipValidationCensus } {
    const profileSpan = authorityProfile.begin('ownership', 'Ownership validation')
    try {
      if (this.invalidBaseline) throw new Error('Ownership content is inconsistent')
      // Reuse indexes after reviewing their live inputs. Source callbacks and
      // all ownership policy and ledger checks still run on every pass.
      captured?.assertCurrent()
      const census = captured ?? ownershipValidationCensus(this.map, this.quarantinedItems.length > 0),
        unlisted = new Set<AuthorityEntity>()
      for (const profile of this.quarantinedItems) {
        const { entity, owner } = profile,
          review = this.quarantineCensusReviews.get(profile)
        if (
          !entity.item ||
          !review ||
          unlisted.has(entity) ||
          !ITEM_TYPES.has(entity.base.type) ||
          census.bySource.get(entity.sourcePath) !== entity ||
          census.bySource.get(owner.sourcePath) !== owner ||
          !census.components.get(owner) ||
          !entity.base.flags.has('Inventory') ||
          entity.base.flags.hasAny(['Off', 'Destroyed']) ||
          !Object.hasOwn(entity.item, 'parent') ||
          entity.item.parent !== owner.sourcePath ||
          census.claims.has(entity.sourcePath)
        )
          throw new Error('Quarantined source inventory changed')
        review(census, true)
        unlisted.add(entity)
      }
      if (!captured || this.quarantinedItems.length) census.assertCurrent()
      // Capture only the controlled actor's bounded scalars before provider
      // callbacks. A later callback cannot grow the projection loop; the final
      // census still rejects every observed row/reference/metadata change.
      let actorRows: { id: unknown; slot: unknown }[] | null = null
      if (
        includeActor &&
        this.actor.sourcePath === '16086.json' &&
        this.owners.get(this.actor.sourcePath)?.entity === this.actor
      ) {
        const entries = census.components.get(this.actor)?.inventory,
          length = Array.isArray(entries) ? entries.length : null
        if (length === null || !Number.isSafeInteger(length) || length < 0 || length > MAX_ITEMS)
          throw new Error('Actor inventory exceeds the bounded item limit')
        actorRows = Array.from({ length }, (_, index) => {
          const row = entries![index]
          return { id: row?.id, slot: row?.slot }
        })
        if (entries!.length !== length) throw new Error('Ownership validation inputs changed')
      }
      for (const check of this.carriedArmor.values()) check()
      for (const [id, group] of this.generatedGroups) {
        group.identity()
        if (
          group.review() !== true ||
          this.map.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
          [...group.items.values()].some(
            record => this.map.entityManager.entities.get(record.entity.id) !== record.entity,
          )
        )
          throw new Error('Retained generated ownership identity changed')
        if (
          this.activeGenerated.has(id)
            ? this.owners.get(id) !== group.owner ||
              [...group.items].some(([key, record]) => this.items.get(key) !== record)
            : this.owners.has(id) || [...group.items.keys()].some(key => this.items.has(key))
        )
          throw new Error('Generated ownership partition changed')
      }
      if ([...this.activeGenerated].some(id => !this.generatedGroups.has(id)))
        throw new Error('Unknown active generated owner')
      for (const [id, record] of this.retainedContainers) {
        const state = this.nativeOwnerStates.get(id),
          active = !!state,
          entity = record.entity,
          projection = this.nativeContainerSourceProjection(entity)
        if (
          !this.nativeContainerRecordCurrent(record) ||
          id !== entity.sourcePath ||
          entity.map !== record.initialMap ||
          componentOf(entity) !== record.component ||
          this.bindingMap.entityManager.entities.get(entity.id) !== entity ||
          (active ? this.owners.get(id) !== record : this.owners.has(id)) ||
          !projection ||
          !same(position(entity), record.initialLocation) ||
          !same(projection.offset as Position, [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0]) ||
          JSON.stringify([...entity.base.flags]) !== JSON.stringify(projection.flags)
        )
          throw new Error('Native Container source or active partition changed')
        const tile = entity.map.getTile(...record.initialLocation),
          member = (tile?.Container as Record<string, AuthorityEntity> | undefined)?.[entity.id]
        if (active ? member !== entity : member !== undefined)
          throw new Error('Native Container tile membership changed')
        if (
          (!active || state!.destroyed) &&
          (record.component.inventory.length || record.component.inventoryIndex !== 0)
        )
          throw new Error('Inactive or destroyed native Container still owns items')
        // Sector collections have their own exact participant. Its rollback
        // precedes this ledger's rollback, so a ledger invariant cannot require
        // the sector to remain in the after-state during that transition.
      }
      if ([...this.nativeOwnerStates.keys()].some(id => !this.retainedContainers.has(id)))
        throw new Error('Unknown active native Container owner')
      for (const [id, identified] of this.identifiedItems) {
        const record = this.items.get(id)
        if (!record?.identification || typeof identified !== 'boolean')
          throw new Error('Unknown saved identification owner')
        originalItemIdentificationFlags(record.identification, identified)
      }
      for (const [id, location] of this.originalItemLocations) {
        const record = this.items.get(id)
        if (record?.originalItemGrid === undefined || !integer(location))
          throw new Error('Unknown saved original item grid owner')
      }
      const checkWeight = this.carryCapacity() !== null
      const assigned = new Set<string>()
      // Include components without an inventory at intake. A source callback
      // can add the field before this check, so its presence must be read live.
      for (const [entity, component] of census.components) {
        if (Object.hasOwn(component, 'inventory') && !this.owners.has(entity.sourcePath)) {
          if (
            this.generatedGroups.get(entity.sourcePath)?.owner.entity === entity &&
            !this.activeGenerated.has(entity.sourcePath)
          )
            continue
          if (
            this.retainedContainers.get(entity.sourcePath)?.entity === entity &&
            !this.nativeOwnerStates.has(entity.sourcePath)
          )
            continue
          throw new Error('Owner content changed')
        }
      }
      for (const [id, owner] of this.owners) {
        if (
          owner.entity.sourcePath !== id ||
          !sameAuthorityWorld(this.bindingMap, owner.entity.map) ||
          (owner.entity.base.type === 'Container' && owner.entity.map !== owner.initialMap) ||
          this.map.entityManager.entities.get(owner.entity.id) !== owner.entity ||
          componentOf(owner.entity) !== owner.component ||
          !validateCensusOwnership(owner.entity, owner.inventorySource, census, unlisted) ||
          (this.nativeGoldOwners.has(id) && owner.component.inventory.some((entry, index) => entry.slot !== index))
        ) {
          throw new Error('Ownership content changed')
        }
        for (const entry of owner.component.inventory) {
          if (typeof entry.id !== 'string' || !this.items.has(entry.id) || assigned.has(entry.id))
            throw new Error('Item universe changed')
          assigned.add(entry.id)
        }
      }
      const groundTiles = new Map<string, string>()
      for (const [id, record] of this.items) {
        const entity = record.entity,
          tombstone = this.destroyed.get(id)
        if (record.identification !== this.identificationProfiles.get(entity))
          throw new Error('Item identification source binding changed')
        if (
          record.originalItemGrid !== this.originalItemGridProfiles.get(entity)?.location ||
          (record.originalItemGrid !== undefined && !this.originalItemLocations.has(id))
        )
          throw new Error('Original item grid source binding changed')
        const quantity =
          record.type === 'Gold' ? entity.gold?.quantity : record.type === 'Ammo' ? entity.ammo?.quantity : undefined
        const nativeGold = this.originalGoldGrid && record.mutableGold,
          native = this.nativeGroundRecord(record)
        if (native && (!this.nativeItemParents.has(id) || entity.item.parent !== this.nativeItemParents.get(id)))
          throw new Error('Native item parent projection changed')
        const identity =
          tombstone || native
            ? this.itemIdentity(
                entity,
                { invLocation: record.invLocation, baseFlags: record.initialBaseFlags! },
                record.mutableGold,
              )
            : this.itemIdentity(
                entity,
                nativeGold ? { invLocation: record.invLocation, baseFlags: [...entity.base.flags] } : undefined,
                record.mutableGold,
              )
        if (
          entity.sourcePath !== id ||
          !sameAuthorityWorld(this.bindingMap, entity.map) ||
          (!tombstone && !record.groundCapable && entity.map !== record.initialMap) ||
          this.map.entityManager.entities.get(entity.id) !== entity ||
          entity.base !== record.baseComponent ||
          entity.item !== record.itemComponent ||
          entity.base.type !== record.type ||
          entity.base.prototype !== record.prototypeId ||
          (record.type === 'Key' && entity.key !== record.keyComponent) ||
          (record.groundCapable &&
            (entity.visual !== record.visualComponent ||
              entity.item !== record.itemComponent ||
              (!tombstone && !native && !this.groundSupported(entity)) ||
              typeof entity.ground !== 'boolean')) ||
          entity.item.invLocation !==
            (tombstone
              ? -1
              : record.originalItemGrid !== undefined
                ? this.originalItemLocations.get(id)
                : nativeGold
                  ? this.nativeGoldLocations.get(id)
                  : record.invLocation) ||
          (record.mutableGold
            ? entity.gold !== record.goldComponent ||
              !this.goldReview?.(entity) ||
              !integer(quantity) ||
              quantity < 0 ||
              quantity > 0x7fffffff
            : record.mutableAmmo
              ? entity.ammo !== record.ammoComponent ||
                !this.ammoReview?.(entity) ||
                !integer(quantity) ||
                quantity < 0 ||
                quantity > 0x7fffffff
              : quantity !== record.quantity) ||
          identity !== record.identity ||
          (checkWeight && weightIdentity(entity) !== record.weightIdentity)
        ) {
          throw new Error('Item content changed')
        }
        if (tombstone) {
          if (!this.canDestroy(id)) throw new Error('Destroyed item profile changed')
          const flags = record.initialBaseFlags!.filter(flag => flag !== 'Inventory')
          if (!flags.includes('Destroyed')) flags.push('Destroyed')
          const offset = native ? this.nativeItemPoses.get(id)?.offset : [0, 0]
          if (
            assigned.has(id) ||
            entity.item.parent !== null ||
            effectiveInventory(entity) ||
            entity.ground === true ||
            !same(position(entity), tombstone.location) ||
            (this.multipleMaps && authorityMapId(entity.map) !== tombstone.mapId) ||
            JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) ||
            !offset ||
            entity.base.offset?.x !== offset[0] ||
            entity.base.offset?.y !== offset[1] ||
            (entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[
              entity.id
            ] !== entity
          )
            throw new Error('Destroyed item state changed')
          assigned.add(id)
          continue
        }
        if (record.groundCapable) {
          if (entity.ground) {
            const tileKey = `${authorityMapId(entity.map) ?? ''}:${position(entity).join(',')}`
            if (
              assigned.has(id) ||
              entity.item.parent !== null ||
              (native
                ? !this.nativeGroundPositionValid(position(entity), entity.map)
                : !this.groundPositionValid(position(entity), entity.sourcePath, entity.map, false) ||
                  (groundTiles.has(tileKey) && !this.ownedGroundOrder?.canShare(id, groundTiles.get(tileKey)!)))
            ) {
              throw new Error('Ground ownership changed')
            }
            assigned.add(id)
            if (!native) groundTiles.set(tileKey, id)
          } else if (entity.item.parent === null) {
            throw new Error('Held ground item placement changed')
          }
          if (
            (entity.map.getTile(...position(entity))?.[record.type] as Record<string, AuthorityEntity> | undefined)?.[
              entity.id
            ] !== entity
          ) {
            throw new Error('Ground item tile registration changed')
          }
        }
        if (this.hasItemPose(record)) {
          const pose = this.nativeItemPoses.get(id)
          if (
            !pose ||
            authorityMapId(entity.map) !== pose.mapId ||
            !same(position(entity), pose.location) ||
            (entity.base.offset?.x ?? 0) !== pose.offset[0] ||
            (entity.base.offset?.y ?? 0) !== pose.offset[1]
          )
            throw new Error('Retained item pose changed')
        }
        if (native) {
          const flags = record.initialBaseFlags!.filter(
            flag => flag !== 'Destroyed' && (entity.item.parent !== null || flag !== 'Inventory'),
          )
          if (entity.item.parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
          const pose = this.nativeItemPoses.get(id)
          if (
            !pose ||
            JSON.stringify([...entity.base.flags]) !== JSON.stringify(flags) ||
            !same(position(entity), pose.location) ||
            authorityMapId(entity.map) !== pose.mapId ||
            (entity.base.offset?.x ?? 0) !== pose.offset[0] ||
            (entity.base.offset?.y ?? 0) !== pose.offset[1]
          )
            throw new Error('Native item lifecycle projection changed')
        }
      }
      if (assigned.size !== this.items.size || [...this.destroyed.keys()].some(id => !this.items.has(id)))
        throw new Error('Item universe changed')
      const reusedBefore = layouts?.reused ?? 0
      const validateGoldGrid = this.validateOriginalGrid
      if (validateGoldGrid != null) {
        const snapshot = this.rawSnapshot()
        withOriginalInventoryLayoutReview(snapshot, layouts, () =>
          Reflect.apply(validateGoldGrid, this, [snapshot, this.items, this.owners]),
        )
      }
      const validateItemGrid = this.validateOriginalItemGrid
      if (validateItemGrid) {
        const snapshot = this.rawSnapshot()
        withOriginalInventoryLayoutReview(snapshot, layouts, () =>
          this.checkOriginalItemGrid(validateItemGrid, snapshot, this.items),
        )
      }
      if (layouts && layouts.reused > reusedBefore)
        authorityProfile.counter('ownership', 'Shared inventory layouts', layouts.reused - reusedBefore, 'count')
      let projected: Outcome<ActorInventory> | undefined
      if (includeActor) {
        if (actorRows === null)
          projected = error('INVENTORY_UNAVAILABLE', 'The controlled actor has no verified inventory ownership')
        else if (census.components.get(this.actor)?.inventorySource !== 0)
          projected = error('INVENTORY_UNAVAILABLE', 'Recovered inventory ownership is missing or inconsistent')
        else {
          const rows: InventoryItem[] = actorRows.map(entry => {
            if (typeof entry.id !== 'string' || !integer(entry.slot))
              throw new Error('Actor inventory projection changed')
            const entity = census.bySource.get(entry.id)
            if (!entity?.item || !ITEM_TYPES.has(entity.base.type))
              throw new Error('Actor inventory projection changed')
            const row: InventoryItem = {
              id: entry.id,
              slot: entry.slot,
              label: ITEM_LABELS[entity.base.type] || entity.base.type,
              type: entity.base.type,
              prototypeId: entity.base.prototype,
            }
            if (entity.base.type === 'Gold' || entity.base.type === 'Ammo') {
              const quantity = entity.base.type === 'Gold' ? entity.gold?.quantity : entity.ammo?.quantity
              if (!integer(quantity) || quantity < (entity.base.type === 'Ammo' ? 0 : 1) || quantity > 0x7fffffff)
                throw new Error('Actor inventory quantity changed')
              row.quantity = quantity
            }
            return row
          })
          rows.sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
          try {
            const capacity = this.carryCapacity()
            if (capacity === null)
              projected = {
                ownerId: this.actor.sourcePath,
                items: rows,
                ...(this.getCarryCapacity ? { carrying: { supported: false as const } } : {}),
              }
            else {
              const items = this.weightedItems(rows)
              projected = {
                ownerId: this.actor.sourcePath,
                items,
                carrying: carryingState(this.totalWeight(items), capacity),
              }
            }
          } catch {
            projected = error('INVENTORY_UNAVAILABLE', 'Carrying weight could not be safely verified')
          }
        }
      }
      // Projection callbacks remain inside the complete validation pass. Even an
      // unavailable projection cannot bypass the terminal source/raw-world fence.
      for (const profile of this.quarantinedItems) this.quarantineCensusReviews.get(profile)!(census, false)
      census.assertCurrent()
      return { inventory: projected, census }
    } finally {
      authorityProfile.end(profileSpan)
    }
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
  validateCheckpointWeight(
    ownership: unknown,
    capacity: number | null,
    goldUniverse?: GoldOwnershipUniverse,
    equipment?: InventoryOriginalNpcEquipmentRestoreContext,
    savedWeight?: AuthorityAmmoRestoreWeightContext,
  ): void {
    if (savedWeight !== undefined) {
      this.#validateSavedCheckpointWeight(ownership, capacity, goldUniverse, equipment, savedWeight)
      return
    }
    if (capacity === null) return
    if (!integer(capacity) || capacity < 1) throw new Error('Invalid saved carrying capacity')
    if (equipment === undefined) this.validateCheckpoint(ownership, undefined, goldUniverse)
    else
      prepareInventoryOriginalNpcEquipmentRestore(
        this,
        equipment.owner,
        equipment.token,
        ownership,
        undefined,
        goldUniverse,
      )
    // validateCheckpoint establishes this exact structure and complete owner set.
    const candidate = ownership as { owners: { id: string; items: InventoryEntry[] }[] }
    const actor = candidate.owners.find(owner => owner.id === this.actor.sourcePath)
    if (!actor) throw new Error('Saved actor inventory is unknown')
    const weight = this.totalWeight(actor.items.map(entry => ({ weight: this.weightOf(entry.id, goldUniverse) })))
    if (weight > capacity) throw new Error('Saved actor inventory exceeds saved carrying capacity')
  }

  /** Saved quantities are a separate prepared-owner role. The normal/live
   * path above retains its exact calls and never discovers a restore by ID. */
  #validateSavedCheckpointWeight(
    ownership: unknown,
    capacity: number | null,
    universe: GoldOwnershipUniverse | undefined,
    equipment: InventoryOriginalNpcEquipmentRestoreContext | undefined,
    savedWeight: AuthorityAmmoRestoreWeightContext,
  ): void {
    if (!universe || !savedWeight || typeof savedWeight !== 'object' || npcPickupIsProxy(savedWeight))
      throw new Error('Saved Ammo weight requires its actual context and universe')
    const ownerField = npcPickupDescriptor(savedWeight, 'owner'),
      viewField = npcPickupDescriptor(savedWeight, 'view')
    if (!ownerField || !npcPickupHasOwn(ownerField, 'value') || !viewField || !npcPickupHasOwn(viewField, 'value'))
      throw new Error('Saved Ammo weight context must contain own DATA bindings')
    const context = equipmentFreeze({
        owner: ownerField.value as AuthorityAmmo,
        view: viewField.value as AuthorityAmmoRestoreWeightContext['view'],
      }),
      methods = actualAmmoPhysicalMethods()
    const close = () => {
      if (this.#ammoPhysicalOwner?.deref() !== context.owner)
        throw new Error('Saved Ammo weight owner differs from the actual Ownership binding')
      methods.identity(context.owner, this)
      methods.assertWeight(context.owner, context.view, universe)
    }
    let selection: OwnershipRestoreWeightSelection | undefined,
      failed = false,
      fault: unknown
    try {
      if (capacity !== null) {
        if (!integer(capacity) || capacity < 1) throw new Error('Invalid saved carrying capacity')
        if (this.#ammoPhysicalOwner?.deref() !== context.owner)
          throw new Error('Saved Ammo weight owner differs from the actual Ownership binding')
        const physical = methods.weightOwnership(context.owner, context.view, universe)
        selection = readInventoryOwnershipRestoreWeightSelection(physical, this, ownership, universe, equipment)
      }
      close()
      if (capacity !== null) {
        const weights: { weight: number }[] = []
        for (let i = 0; i < selection!.entries.length; i++)
          npcPickupDefine(weights, i, {
            value: { weight: this.weightOf(selection!.entries[i]!.id, universe, undefined, context) },
            writable: true,
            configurable: true,
            enumerable: true,
          })
        const weight = this.totalWeight(weights)
        if (weight > capacity) throw new Error('Saved actor inventory exceeds saved carrying capacity')
      }
    } catch (error) {
      failed = true
      fault = error
    }
    let closeFailed = false,
      closeFault: unknown
    try {
      selection?.close()
    } catch (error) {
      closeFailed = true
      closeFault = error
    }
    try {
      close()
    } catch (error) {
      if (closeFailed)
        closeFault = new AggregateError(
          [closeFault, error],
          'Saved Ammo weight selection and independent owner close failed',
          { cause: closeFault },
        )
      else {
        closeFailed = true
        closeFault = error
      }
    }
    if (failed) {
      if (closeFailed)
        throw new AggregateError(
          [fault, closeFault],
          'Saved Ammo weight validation and independent context close failed',
          { cause: fault },
        )
      throw fault
    }
    if (closeFailed) throw closeFault
  }

  validateCheckpoint(
    ownership: unknown,
    sharedSectors?: AuthoritySectorPlacement,
    goldUniverse?: GoldOwnershipUniverse,
    inventoryChanged = false,
  ): OwnershipTransaction {
    return this.#validateCheckpointEquipment(ownership, sharedSectors, goldUniverse, inventoryChanged)
  }
  #validateCheckpointEquipment(
    ownership: unknown,
    sharedSectors?: AuthoritySectorPlacement,
    goldUniverse?: GoldOwnershipUniverse,
    inventoryChanged = false,
    equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>,
    sourceIntent = false,
  ): OwnershipTransaction {
    const recipe =
      this.#ammoPhysicalOwner && sharedSectors && goldUniverse
        ? captureOwnershipWeightInput(ownership, goldUniverse)
        : undefined
    let transferred = false
    try {
      const transaction = this.#validateCheckpointEquipmentBody(
        ownership,
        sharedSectors,
        goldUniverse,
        inventoryChanged,
        equipment,
        sourceIntent,
        recipe,
      )
      transferred = true
      return transaction
    } finally {
      if (recipe && !transferred) disposeOwnershipWeightInput(recipe)
    }
  }
  #validateCheckpointEquipmentBody(
    ownership: unknown,
    sharedSectors?: AuthoritySectorPlacement,
    goldUniverse?: GoldOwnershipUniverse,
    inventoryChanged = false,
    equipment?: ReadonlyMap<ItemEntity, NativeEquipmentProjection>,
    sourceIntent = false,
    weightRecipe?: AuthorityRawPlanningData,
  ): OwnershipTransaction {
    const beforeEquipment = this.#equipmentCurrent,
      afterEquipment = new equipmentMap<ItemEntity, NativeEquipmentProjection>()
    this.validateCurrent()
    const originalBaseline = this.baselineCheck()
    const proof =
      goldUniverse?.generated === undefined ? undefined : this.generatedUniverses.get(goldUniverse.generated)
    if (goldUniverse?.generated !== undefined && !proof) throw new Error('Unreviewed generated ownership universe')
    const nativeProof =
      goldUniverse?.nativeItems === undefined ? undefined : this.nativeItemUniverses.get(goldUniverse.nativeItems)
    if (goldUniverse?.nativeItems !== undefined && !nativeProof) throw new Error('Unreviewed native item universe')
    const nativeOwnerProof =
      goldUniverse?.nativeOwners === undefined ? undefined : this.nativeOwnerUniverses.get(goldUniverse.nativeOwners)
    if (goldUniverse?.nativeOwners !== undefined && !nativeOwnerProof)
      throw new Error('Unreviewed native Container universe')
    proof?.check()
    const generatedGroups = proof?.groups ?? this.generatedGroups,
      activeGenerated = proof?.active ?? this.activeGenerated
    const currentContainers = new Map<string, NativeContainerRecord>()
    for (const [id, owner] of this.owners) {
      const native = this.nativeContainerRecords.get(owner.entity)
      if (native && native === owner) currentContainers.set(id, native)
    }
    const retainedContainers = nativeOwnerProof?.retained ?? this.retainedContainers,
      activeContainers = nativeOwnerProof?.active ?? currentContainers
    const ownerRecords = goldUniverse?.owners ? new Map(goldUniverse.owners) : this.owners
    const expectedOwners = new Map(this.fixedOwners)
    const generatedItems = new Map<string, ItemRecord>()
    for (const id of activeGenerated) {
      const group = generatedGroups.get(id)
      if (!group) throw new Error('Unknown generated ownership owner')
      expectedOwners.set(id, group.owner)
      for (const [itemId, record] of group.items) generatedItems.set(itemId, record)
    }
    for (const [id, owner] of activeContainers) {
      if (expectedOwners.has(id) || retainedContainers.get(id) !== owner || !this.nativeContainerRecordCurrent(owner))
        throw new Error('Invalid native Container owner universe')
      expectedOwners.set(id, owner)
    }
    if (
      ownerRecords.size !== expectedOwners.size ||
      [...expectedOwners].some(([id, owner]) => ownerRecords.get(id) !== owner)
    )
      throw new Error('Invalid ownership owner universe')
    // Currency attests additional recipients. Ownership independently preserves
    // the initially reviewed partition and validates each candidate owner.
    const nativeGoldOwners = new Set(this.fixedNativeGoldOwners)
    const suppliedRecipients = goldUniverse?.originalGoldRecipients ?? this.nativeGoldOwners
    if (!this.originalGoldGrid && goldUniverse?.originalGoldRecipients !== undefined)
      throw new Error('Original Gold recipient partition is unavailable')
    for (const id of suppliedRecipients) {
      if (
        typeof id !== 'string' ||
        !ownerRecords.has(id) ||
        (!this.fixedNativeGoldOwners.has(id) &&
          ownerRecords.get(id)!.entity.base.type !== 'Npc' &&
          activeContainers.get(id) !== ownerRecords.get(id))
      )
        throw new Error('Invalid original Gold recipient')
      nativeGoldOwners.add(id)
      if (nativeGoldOwners.size > ownerRecords.size) throw new Error('Invalid original Gold recipient partition')
    }
    if ([...nativeGoldOwners].some(id => !ownerRecords.has(id)))
      throw new Error('Fixed original Gold owner disappeared')
    const records = goldUniverse ? new Map(goldUniverse.records) : this.items
    for (const [id, record] of generatedItems)
      if (records.get(id) !== record) throw new Error('Generated ownership item was omitted or replaced')
    // Retired owners receive no writes. A newer edit to their retained list
    // must nevertheless prevent a rollback from reactivating a stale ledger.
    const inactiveChecks: (() => void)[] = []
    for (const [id, group] of generatedGroups)
      if (!activeGenerated.has(id)) {
        const component = group.owner.component,
          entries = component.inventory,
          contents = JSON.stringify(entries)
        const fields = (['inventory', 'inventoryIndex', 'inventorySource'] as const).map(
          key => [key, Object.getOwnPropertyDescriptor(component, key), component[key]] as const,
        )
        inactiveChecks.push(() => {
          if (
            JSON.stringify(entries) !== contents ||
            fields.some(
              ([key, descriptor, value]) =>
                !sameDescriptor(Object.getOwnPropertyDescriptor(component, key), descriptor) ||
                component[key] !== value,
            )
          )
            throw new Error('Inactive generated ownership contents changed')
        })
      }
    let checkNativePresence = () => {}
    const candidateReady = () => {
      proof?.check()
      nativeProof?.check()
      nativeOwnerProof?.check()
      checkNativePresence()
      for (const record of retainedContainers.values())
        if (
          !this.nativeContainerRecordCurrent(record) ||
          this.bindingMap.entityManager.entities.get(record.entity.id) !== record.entity
        )
          throw new Error('Native Container candidate source changed')
      for (const check of inactiveChecks) check()
      if (proof && this.bindingMap.entityManager.entities !== proof.registry)
        throw new Error('Generated ownership registry is not installed')
      for (const group of generatedGroups.values()) {
        group.identity()
        if (
          group.review() !== true ||
          this.bindingMap.entityManager.entities.get(group.owner.entity.id) !== group.owner.entity ||
          [...group.items.values()].some(
            record => this.bindingMap.entityManager.entities.get(record.entity.id) !== record.entity,
          )
        )
          throw new Error('Generated ownership candidate identity changed')
      }
    }
    const baseline = () => {
      originalBaseline()
      candidateReady()
    }
    for (const [id, record] of this.fixedItems)
      if (records.get(id) !== record) throw new Error('Fixed ownership content was replaced')
    for (const [id, record] of records)
      if (!this.fixedItems.has(id) && generatedItems.get(id) !== record) {
        const native =
          record.dynamicItem &&
          this.nativeRecord(record) &&
          (nativeProof ? nativeProof.active.get(id) === record : this.items.get(id) === record)
        if (!native && (!record.dynamicGold || record.entity.sourcePath !== id || !this.goldReview?.(record.entity)))
          throw new Error('Invalid retained item universe')
      }
    if (nativeProof && [...nativeProof.active].some(([id, record]) => records.get(id) !== record))
      throw new Error('Native item partition was omitted or replaced')
    if (
      !exactKeys(ownership, [
        'owners',
        'items',
        'destroyed',
        ...(this.nativeContainerProfile ? (['nativeOwners'] as const) : []),
      ]) ||
      !Array.isArray(ownership.owners) ||
      !Array.isArray(ownership.items) ||
      !Array.isArray(ownership.destroyed) ||
      ownership.owners.length !== ownerRecords.size ||
      ownership.items.length !== records.size
    )
      throw new Error('Invalid ownership set')
    const nativeOwnerStates = new Map<string, NativeContainerOwnerState>()
    if (this.nativeContainerProfile) {
      if (!Array.isArray(ownership.nativeOwners) || ownership.nativeOwners.length !== activeContainers.size)
        throw new Error('Invalid native Container lifecycle set')
      for (const row of ownership.nativeOwners) {
        if (
          !exactKeys(row, ['id', 'destroyed']) ||
          typeof row.id !== 'string' ||
          typeof row.destroyed !== 'boolean' ||
          nativeOwnerStates.has(row.id) ||
          !activeContainers.has(row.id)
        )
          throw new Error('Invalid native Container lifecycle row')
        nativeOwnerStates.set(row.id, Object.freeze({ id: row.id, destroyed: row.destroyed }))
      }
    }
    const destroyed = new Map<string, DestroyedItemState>()
    for (const row of ownership.destroyed) {
      if (
        !exactKeys(row, ['id', 'location', ...(this.multipleMaps ? (['mapId'] as const) : [])]) ||
        typeof row.id !== 'string' ||
        !records.has(row.id) ||
        !(records.get(row.id)!.mutableGold
          ? this.goldReview?.(records.get(row.id)!.entity) && this.destructionReview?.(records.get(row.id)!.entity)
          : this.nativeRecord(records.get(row.id)!)
            ? this.destructionReview?.(records.get(row.id)!.entity)
            : this.canDestroy(row.id)) ||
        destroyed.has(row.id) ||
        !validPosition(row.location)
      )
        throw new Error('Invalid destroyed item')
      const map =
        this.multipleMaps && typeof row.mapId === 'string'
          ? this.bindingMap.authorityWorld?.maps.get(row.mapId)
          : records.get(row.id)!.initialMap
      if (!map || (this.multipleMaps && typeof row.mapId !== 'string') || !map.getTile(...row.location)?.type)
        throw new Error('Invalid destroyed item placement')
      destroyed.set(row.id, {
        id: row.id,
        location: [...row.location],
        ...(this.multipleMaps ? { mapId: row.mapId as string } : {}),
      })
    }
    const owners = new Map<string, InventoryEntry[]>(),
      items = new Map<string, string | null>(),
      assigned = new Map<string, string | null>()
    for (const owner of ownership.owners) {
      if (
        !exactKeys(owner, ['id', 'inventoryIndex', 'items']) ||
        typeof owner.id !== 'string' ||
        !ownerRecords.has(owner.id) ||
        owners.has(owner.id) ||
        !Array.isArray(owner.items) ||
        owner.items.length > MAX_ITEMS ||
        !Number.isSafeInteger(owner.inventoryIndex) ||
        owner.inventoryIndex !== owner.items.length
      )
        throw new Error('Invalid owner inventory')
      if (nativeOwnerStates.get(owner.id)?.destroyed && owner.items.length)
        throw new Error('Destroyed native Container has inventory')
      const slots = new Set<number>()
      for (const [index, entry] of owner.items.entries()) {
        if (
          !exactKeys(entry, ['id', 'slot']) ||
          typeof entry.id !== 'string' ||
          !records.has(entry.id) ||
          destroyed.has(entry.id) ||
          assigned.has(entry.id) ||
          !integer(entry.slot) ||
          entry.slot < 0 ||
          slots.has(entry.slot) ||
          (nativeGoldOwners.has(owner.id) && entry.slot !== index)
        )
          throw new Error('Invalid inventory entry')
        const original = records.get(entry.id)!
        if (original.mutableGold) {
          if (!this.goldReview?.(original.entity)) throw new Error('Gold profile changed')
          // Full native insertion/redrop can move the ORIGINAL physical pile,
          // without a debit/new-Gold replacement. The separately attested
          // original-grid recipient partition owns its dense list and cells.
          // Legacy owned currency keeps its fixed initial owner and slot.
          if (
            !original.dynamicGold &&
            !(this.originalGoldGrid && nativeGoldOwners.has(owner.id)) &&
            (owner.id !== original.initialOwner || entry.slot !== original.initialSlot)
          )
            throw new Error('Initial Gold ownership changed')
        } else if (this.nativeRecord(original)) {
          if (entry.slot !== index) throw new Error('Native item inventory list is not dense')
        } else if (this.#sourceEquipmentRecord(original)) {
          if (owner.id !== original.initialOwner || entry.slot !== index)
            throw new Error('Source equipment requires its original holder and dense native list')
        } else if (!original.movable) {
          if (
            owner.id !== original.initialOwner ||
            (!nativeGoldOwners.has(owner.id) && entry.slot !== original.initialSlot)
          )
            throw new Error('Immovable item changed')
        } else {
          const source = ownerRecords.get(original.initialOwner!)?.entity
          const destination = ownerRecords.get(owner.id)!
          if (
            (original.initialOwner !== null && source !== this.actor && !this.canTakeFrom(source!)) ||
            (owner.id !== this.actor.sourcePath &&
              (!destination.usableContainer || !this.canTakeFrom(destination.entity))) ||
            !this.liveTransferSupported(original)
          ) {
            throw new Error('Unsupported ownership transfer')
          }
        }
        assigned.set(entry.id, owner.id)
        slots.add(entry.slot)
      }
      // First NAME selection uses the ordered immediate inventory, not the
      // presentation's slot sort. Removal may compact that list but cannot
      // reverse surviving immovable source entries (notably NPC inventories).
      if (
        !sourceIntent &&
        owner.items.some((entry: InventoryEntry) => {
          const record = records.get(entry.id)!
          return !this.nativeRecord(record) && !!this.#sourceEquipmentRecord(record)
        })
      ) {
        const current = this.nativeOwnerSourceProjection(ownerRecords.get(owner.id)!.entity)
        if (!current || JSON.stringify(owner.items) !== JSON.stringify(current.inventory))
          throw new Error('Source equipment saved list requires the genuine restore owner')
      }
      const expectedOrder = ownerRecords
        .get(owner.id)!
        .entries.filter(
          entry =>
            !records.get(entry.id)!.movable &&
            !records.get(entry.id)!.mutableGold &&
            !this.nativeRecord(records.get(entry.id)!) &&
            !this.#sourceEquipmentRecord(records.get(entry.id)!) &&
            !destroyed.has(entry.id),
        )
        .map(entry => entry.id)
      const candidateOrder = (owner.items as InventoryEntry[])
        .filter(
          entry =>
            !records.get(entry.id)!.movable &&
            !records.get(entry.id)!.mutableGold &&
            !this.nativeRecord(records.get(entry.id)!) &&
            !this.#sourceEquipmentRecord(records.get(entry.id)!),
        )
        .map(entry => entry.id)
      if (
        expectedOrder.length !== candidateOrder.length ||
        expectedOrder.some((id, index) => id !== candidateOrder[index])
      )
        throw new Error('Immovable inventory order changed')
      owners.set(owner.id, copyEntries(owner.items as InventoryEntry[]))
    }
    {
      // Put can leave holes in any inventory. A moved item may occupy any of
      // the first N free slots around immutable entries: earlier slots could
      // have held the other N-1 admitted competitors before they left. Native
      // items share this list despite not granting the legacy movable flag.
      // Count exact reviewed candidate records, never saved rows or item types;
      // Initial Gold competes only in its original owner: exhaustion can free
      // its slot, so even a fixed initial slot is not a permanent reservation.
      // An untouched converted entry may retain its original sparse slot.
      const nativeItems = new Set([...records.values()].filter(record => this.nativeRecord(record)))
      const goldItems = [...records.values()].filter(
        record => record.mutableGold && this.goldReview?.(record.entity) === true,
      )
      const nativeCompetitors = [...nativeItems].filter(record => !record.movable).length
      for (const [id, entries] of owners) {
        const fixed = new Set(
          ownerRecords
            .get(id)!
            .entries.filter(entry => {
              const record = records.get(entry.id)!
              return !record.movable && !record.mutableGold && !nativeItems.has(record)
            })
            .map(entry => entry.slot),
        )
        const competitors =
          this.movableCount +
          nativeCompetitors +
          goldItems.filter(record => !record.movable && (record.dynamicGold || record.initialOwner === id)).length
        const allocated = new Set<number>()
        let slot = 0
        for (let index = 0; index < Math.min(competitors, MAX_ITEMS - fixed.size); index++) {
          while (fixed.has(slot)) slot++
          allocated.add(slot++)
        }
        for (const entry of entries) {
          const original = records.get(entry.id)!
          if (
            original.movable &&
            !(original.initialOwner === id && original.initialSlot === entry.slot) &&
            !allocated.has(entry.slot)
          ) {
            throw new Error('Transferred sparse slot is unreachable')
          }
        }
      }
    }
    const groundTiles = new Map<string, string>(),
      placements: Placement[] = [],
      nativeLocations = new Map<string, number>(),
      identified = new Map<string, boolean>(),
      itemLocations = new Map<string, number>(),
      nativePoses = new Map<string, NativeItemPose>()
    const nativeParents = new Map<string, string | null>()
    for (const item of ownership.items) {
      const nativeGold = typeof item?.id === 'string' && this.originalGoldGrid && records.get(item.id)?.mutableGold
      const nativeItem = typeof item?.id === 'string' && records.has(item.id) && this.hasItemPose(records.get(item.id)!)
      const identification = typeof item?.id === 'string' ? records.get(item.id)?.identification : undefined
      const originalItemGrid = typeof item?.id === 'string' ? records.get(item.id)?.originalItemGrid : undefined
      if (
        !exactKeys(item, [
          'id',
          'parent',
          'groundLocation',
          ...(this.multipleMaps ? (['groundMapId'] as const) : []),
          ...(nativeGold || originalItemGrid !== undefined ? (['inventoryLocation'] as const) : []),
          ...(identification ? (['identified'] as const) : []),
          ...(nativeItem ? (['nativePose'] as const) : []),
        ]) ||
        typeof item.id !== 'string' ||
        !records.has(item.id) ||
        items.has(item.id)
      ) {
        throw new Error('Invalid reciprocal parent')
      }
      const record = records.get(item.id)!
      if (identification) {
        if (typeof item.identified !== 'boolean' || identification !== this.identificationProfiles.get(record.entity))
          throw new Error('Invalid saved item identification')
        originalItemIdentificationFlags(identification, item.identified)
        identified.set(item.id, item.identified)
      }
      const groundMap = this.multipleMaps
        ? typeof item.groundMapId === 'string'
          ? this.bindingMap.authorityWorld!.maps.get(item.groundMapId)
          : undefined
        : record.initialMap
      const tombstone = destroyed.get(item.id),
        native = this.nativeGroundRecord(record),
        poseBacked = this.hasItemPose(record),
        nativeGround = native && !tombstone && item.parent === null
      let poseMap: AuthorityMap | undefined
      if (poseBacked) {
        const pose = item.nativePose
        if (
          !exactKeys(pose, ['mapId', 'location', 'offset']) ||
          !(typeof pose.mapId === 'string' || (pose.mapId === null && !this.multipleMaps)) ||
          !Array.isArray(pose.offset) ||
          pose.offset.length !== 2 ||
          !pose.offset.every(value => integer(value) && value >= -0x80000000 && value <= 0x7fffffff)
        )
          throw new Error('Invalid saved native item pose')
        poseMap =
          pose.mapId === null
            ? record.initialMap
            : authorityMaps(this.bindingMap).find(map => authorityMapId(map) === pose.mapId)
        if (!poseMap || !this.nativeGroundPositionValid(pose.location, poseMap))
          throw new Error('Invalid native item pose geometry')
        // Unheld43CCA0 marks Destroyed without415C0, preserving offsets. A
        // held destruction's preceding drop has already stored offset0.
        if (
          (tombstone &&
            (!same(pose.location, tombstone.location) || (this.multipleMaps && pose.mapId !== tombstone.mapId))) ||
          (!tombstone &&
            item.parent === null &&
            (!same(pose.location, item.groundLocation as Position) || poseMap !== groundMap)) ||
          (nativeGround && item.inventoryLocation === -1 && pose.offset.some(value => value !== 0))
        )
          throw new Error('Native lifecycle pose differs from ownership')
        if (
          !native &&
          !record.movable &&
          !tombstone &&
          (poseMap !== record.initialMap ||
            !same(pose.location, record.initialLocation!) ||
            pose.offset[0] !== (record.initialOffset?.x ?? 0) ||
            pose.offset[1] !== (record.initialOffset?.y ?? 0))
        )
          throw new Error('Fixed item pose changed')
        nativePoses.set(item.id, {
          mapId: pose.mapId,
          location: [...pose.location],
          offset: [...pose.offset] as Position,
        })
        if (native) nativeParents.set(item.id, item.parent as string | null)
      }
      if (originalItemGrid !== undefined) {
        if (record.type === 'Gold' || originalItemGrid !== this.originalItemGridProfiles.get(record.entity)?.location)
          throw new Error('Invalid saved original item grid source')
        const owner =
          typeof item.parent === 'string'
            ? ownerRecords.get(item.parent)
            : record.initialOwner
              ? ownerRecords.get(record.initialOwner)
              : undefined
        if (nativeGround) {
          if (item.inventoryLocation !== -1 && item.inventoryLocation !== originalItemGrid)
            throw new Error('Invalid native ground item grid')
        } else {
          if (
            !sourceIntent &&
            !this.nativeRecord(record) &&
            this.#sourceEquipmentRecord(record) &&
            item.inventoryLocation !== this.originalItemLocations.get(item.id)
          )
            throw new Error('Source equipment saved slot requires the genuine restore owner')
          this.#checkEquipmentLocation(
            record,
            item.inventoryLocation,
            owner?.entity,
            !!tombstone,
            equipment,
            afterEquipment,
          )
        }
        itemLocations.set(item.id, item.inventoryLocation)
      }
      if (nativeGold) {
        const limit =
          typeof item.parent === 'string' && ownerRecords.get(item.parent)?.entity.base.type === 'Container' ? 960 : 120
        if (
          !integer(item.inventoryLocation) ||
          (tombstone
            ? item.inventoryLocation !== -1
            : nativeGround
              ? item.inventoryLocation !== -1 && item.inventoryLocation !== record.invLocation
              : item.inventoryLocation < 0 || item.inventoryLocation >= limit)
        )
          throw new Error('Invalid saved Gold grid location')
        // The same retained original pile can occupy a new cell after native
        // insertion. Only the independently attested recipient/grid partition
        // admits that change; complete occupancy validation still runs below.
        if (
          !tombstone &&
          !nativeGround &&
          !record.dynamicGold &&
          (typeof item.parent !== 'string' || !nativeGoldOwners.has(item.parent)) &&
          item.inventoryLocation !== record.invLocation
        )
          throw new Error('Initial Gold grid location changed')
        nativeLocations.set(item.id, item.inventoryLocation)
      }
      if (tombstone) {
        if (
          item.parent !== null ||
          item.groundLocation !== null ||
          (this.multipleMaps && item.groundMapId !== null) ||
          assigned.has(item.id)
        )
          throw new Error('Destroyed item has live ownership')
        assigned.set(item.id, null)
      } else if (item.parent === null) {
        const tileKey = `${authorityMapId(groundMap ?? record.initialMap) ?? ''}:${validPosition(item.groundLocation) ? item.groundLocation.join(',') : ''}`
        if (
          !record.groundCapable ||
          !groundMap ||
          assigned.has(item.id) ||
          (native
            ? !this.nativeGroundPositionValid(item.groundLocation, groundMap)
            : !this.groundPositionValid(item.groundLocation, item.id, groundMap, false) ||
              (!record.movable &&
                !(
                  record.initialOwner === null &&
                  groundMap === record.initialMap &&
                  same(item.groundLocation, record.initialLocation!)
                )) ||
              (groundTiles.has(tileKey) && !this.ownedGroundOrder?.canShare(item.id, groundTiles.get(tileKey)!)))
        )
          throw new Error('Invalid ground placement')
        assigned.set(item.id, null)
        if (!native) groundTiles.set(tileKey, item.id)
      } else if (
        typeof item.parent !== 'string' ||
        !ownerRecords.has(item.parent) ||
        assigned.get(item.id) !== item.parent ||
        item.groundLocation !== null ||
        (this.multipleMaps && item.groundMapId !== null)
      ) {
        throw new Error('Invalid reciprocal parent')
      }
      items.set(item.id, item.parent as string | null)
      if (tombstone) {
        const map = this.multipleMaps ? this.bindingMap.authorityWorld!.maps.get(tombstone.mapId!)! : record.initialMap
        placements.push([record, tombstone.location, false, map])
      } else if (record.groundCapable || this.destroyed.has(item.id) || record.dynamicGold) {
        if (!record.initialLocation && item.parent !== null) throw new Error('Item initial placement is unavailable')
        placements.push([
          record,
          poseBacked
            ? nativePoses.get(item.id)!.location
            : item.parent === null
              ? (item.groundLocation as Position)
              : record.initialLocation!,
          item.parent === null,
          poseBacked ? poseMap! : item.parent === null ? groundMap! : record.initialMap,
        ])
      }
    }
    if (assigned.size !== records.size) throw new Error('An item disappeared')
    this.validateOriginalGrid?.(ownership as unknown as OwnershipSnapshot, records, ownerRecords)
    if (this.validateOriginalItemGrid)
      this.checkOriginalItemGrid(
        this.validateOriginalItemGrid,
        ownership as unknown as OwnershipSnapshot,
        records,
        ownerRecords,
      )
    const retiredNative: ItemRecord[] = []
    for (const [id, record] of this.items)
      if (!records.has(id)) {
        if (record.generatedOwner) {
          if (
            activeGenerated.has(record.generatedOwner) ||
            generatedGroups.get(record.generatedOwner)?.items.get(id) !== record
          )
            throw new Error('Generated ownership retirement changed')
          continue
        }
        if (
          !(
            record.dynamicGold ||
            (record.dynamicItem && this.nativeRecord(record) && nativeProof?.retained.get(id) === record)
          ) ||
          goldUniverse?.retained.get(id) !== record
        )
          throw new Error('Only retained born items can become inactive')
        if (record.dynamicItem) {
          retiredNative.push(record)
          placements.push([record, [...record.initialLocation!], false, record.initialMap, false])
        } else placements.push([record, position(record.entity), false, record.entity.map, false])
      }
    // A fresh inactive retained graph still owns real registered allocations.
    // Its managed Ammo shares this participant's bucket recipe with the seed,
    // but never enters the active inventory/pose/quantity/cache partitions.
    if (proof)
      for (const record of proof.newAmmoInputs.keys())
        if (!activeGenerated.has(record.generatedOwner!)) {
          const entity = record.entity
          if (
            records.has(entity.sourcePath) ||
            proof.groups.get(record.generatedOwner!)?.items.get(entity.sourcePath) !== record ||
            !this.#ammoPhysicalRecord(record) ||
            entity.map !== record.initialMap ||
            !same(position(entity), record.initialLocation!) ||
            entity.item.parent !== record.initialOwner ||
            entity.item.invLocation !== record.invLocation ||
            !same(
              [entity.base.offset?.x ?? 0, entity.base.offset?.y ?? 0],
              [record.initialOffset?.x ?? 0, record.initialOffset?.y ?? 0],
            ) ||
            JSON.stringify([...entity.base.flags]) !== JSON.stringify(record.initialBaseFlags)
          )
            throw new Error('Inactive generated Ammo differs from its actual construction')
          placements.push([record, [...record.initialLocation!], false, record.initialMap])
        }
    const values: OwnWrite[] = []
    for (const record of retiredNative)
      values.push(
        [
          record.entity.base,
          'flags',
          copyFlags(record.initialBaseFlags!.filter(flag => !['Inventory', 'Destroyed'].includes(flag))),
        ],
        [record.entity.base, 'offset', record.initialOffset ? { ...record.initialOffset } : undefined],
      )
    values.push([this, 'nativeItemPoses', nativePoses])
    values.push([this, 'nativeItemParents', nativeParents])
    values.push([this, 'identifiedItems', identified])
    values.push([this, 'originalItemLocations', itemLocations])
    // The ownership participant is the only physical flag writer. Active
    // records restore their saved bit; retained future items reset to source.
    const flagRecords = new Map<ItemEntity, ItemRecord>()
    for (const record of [...this.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])])
      if (record.identification) flagRecords.set(record.entity, record)
    for (const group of generatedGroups.values())
      for (const record of group.items.values()) if (record.identification) flagRecords.set(record.entity, record)
    let identificationChanged = false
    for (const [entity, record] of flagRecords) {
      if (
        record.identification !== this.identificationProfiles.get(entity) ||
        entity.item.flags !== this.identificationFlagObjects.get(entity)
      )
        throw new Error('Retained identification source changed')
      const state =
        records.get(entity.sourcePath) === record
          ? identified.get(entity.sourcePath)!
          : record.identification!.initiallyIdentified
      if (state !== (this.identifiedItems.get(entity.sourcePath) ?? record.identification!.initiallyIdentified))
        identificationChanged = true
      values.push([entity.item.flags, '_set', new Set(originalItemIdentificationFlags(record.identification!, state))])
    }
    const gridRecords = new Map<ItemEntity, ItemRecord>()
    for (const record of [...this.items.values(), ...records.values(), ...(goldUniverse?.retained.values() ?? [])])
      if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
    for (const group of generatedGroups.values())
      for (const record of group.items.values())
        if (record.originalItemGrid !== undefined) gridRecords.set(record.entity, record)
    let itemGridChanged = false
    for (const [entity, record] of gridRecords) {
      if (
        record.originalItemGrid !== this.originalItemGridProfiles.get(entity)?.location ||
        !this.originalItemGridIdentityMatches(entity)
      )
        throw new Error('Retained original item grid source changed')
      const next =
        records.get(entity.sourcePath) === record ? itemLocations.get(entity.sourcePath)! : record.originalItemGrid!
      const before = this.destroyed.has(entity.sourcePath)
        ? -1
        : (this.originalItemLocations.get(entity.sourcePath) ?? record.originalItemGrid!)
      if (next !== before) itemGridChanged = true
      if (records.get(entity.sourcePath) !== record) values.push([entity.item, 'invLocation', next])
    }
    if (this.originalGoldGrid)
      values.push([this, 'nativeGoldLocations', nativeLocations], [this, 'nativeGoldOwners', nativeGoldOwners])
    if (goldUniverse) values.push([this, 'items', records])
    if (goldUniverse?.owners) values.push([this, 'owners', ownerRecords])
    if (proof) values.push([this, 'generatedGroups', generatedGroups], [this, 'activeGenerated', activeGenerated])
    const retiredOwners: (readonly [string, readonly InventoryEntry[]])[] = []
    if (this.nativeContainerProfile) {
      values.push(
        [this, 'retainedContainers', new Map(retainedContainers)],
        [this, 'nativeOwnerStates', nativeOwnerStates],
      )
      for (const [id, record] of retainedContainers) {
        const active = activeContainers.has(id),
          state = nativeOwnerStates.get(id)
        if (active || this.nativeOwnerStates.has(id) || !this.retainedContainers.has(id)) {
          const flags = record.initialBaseFlags.filter(flag => flag !== 'Destroyed')
          if (state?.destroyed) flags.push('Destroyed')
          values.push([record.entity.base, 'flags', copyFlags(flags)])
        }
        // Fixed items can return to PC/stock during rewind. A retained future
        // pile must stop listing them physically, even though its exact source
        // allocation remains registered for deterministic reactivation.
        if (!active && (this.nativeOwnerStates.has(id) || !this.retainedContainers.has(id))) {
          const empty: InventoryEntry[] = []
          values.push([record.component, 'inventory', empty], [record.component, 'inventoryIndex', 0])
          retiredOwners.push([id, empty])
        }
      }
    }
    for (const [id, entries] of owners) {
      const component = ownerRecords.get(id)!.component
      values.push([component, 'inventory', entries], [component, 'inventoryIndex', entries.length])
    }
    values.push(this.ownerProjectionWrite([...owners, ...retiredOwners]))
    for (const [id, parent] of items) {
      const record = records.get(id)!,
        entity = record.entity
      values.push([entity.item, 'parent', parent])
      if (this.nativeGroundRecord(record) && !destroyed.has(id) && !this.destroyed.has(id)) {
        const flags = record.initialBaseFlags!.filter(
          flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'),
        )
        if (parent !== null && !flags.includes('Inventory')) flags.push('Inventory')
        const pose = nativePoses.get(id)!
        values.push(
          [entity.base, 'flags', copyFlags(flags)],
          [entity.base, 'offset', { x: pose.offset[0], y: pose.offset[1] }],
        )
      }
      if (
        this.hasItemPose(record) &&
        !this.nativeGroundRecord(record) &&
        !destroyed.has(id) &&
        !this.destroyed.has(id)
      ) {
        const pose = nativePoses.get(id)!
        values.push([entity.base, 'offset', { x: pose.offset[0], y: pose.offset[1] }])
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
        const restoredFlags = this.nativeGroundRecord(record)
          ? record.initialBaseFlags!.filter(flag => flag !== 'Destroyed' && (parent !== null || flag !== 'Inventory'))
          : record.initialBaseFlags!
        if (this.nativeGroundRecord(record) && parent !== null && !restoredFlags.includes('Inventory'))
          restoredFlags.push('Inventory')
        values.push(
          [
            entity.item,
            'invLocation',
            destroyed.has(id)
              ? -1
              : record.originalItemGrid !== undefined
                ? itemLocations.get(id)!
                : this.originalGoldGrid && record.mutableGold
                  ? nativeLocations.get(id)!
                  : record.invLocation,
          ],
          [entity.base, 'flags', copyFlags(destroyed.has(id) ? flags : restoredFlags)],
          [
            entity.base,
            'offset',
            this.hasItemPose(record)
              ? { x: nativePoses.get(id)!.offset[0], y: nativePoses.get(id)!.offset[1] }
              : destroyed.has(id)
                ? { x: 0, y: 0 }
                : record.initialOffset
                  ? { ...record.initialOffset }
                  : undefined,
          ],
        )
      } else if (record.originalItemGrid !== undefined)
        values.push([entity.item, 'invLocation', itemLocations.get(id)!])
    }
    // Births owns the other seven graph placements. Newly allocated managed
    // Ammo is handed to this participant so a fresh saved pose can differ from
    // construction. The defining producer must attest its exact omission from
    // the SAME registration/universe/shared sector recipe before absence is legal.
    const generatedAmmo = new Set<ItemRecord>()
    if (proof && sharedSectors)
      for (const [record] of placements) {
        const input = proof.newAmmoInputs.get(record)
        if (
          input &&
          this.#ammoPhysicalRecord(record) &&
          readAmmoGeneratedPlacement(input, this, goldUniverse!.generated!, sharedSectors, record.entity)
        )
          generatedAmmo.add(record)
      }
    if (generatedAmmo.size) this.#preparePlacements(placements, values, generatedAmmo)
    else this.preparePlacements(placements, values)
    const sectors = sharedSectors ?? new AuthoritySectorPlacement()
    this.stagePlacementSectors(placements, sectors, generatedAmmo)
    if (this.nativeContainerProfile)
      checkNativePresence = this.prepareNativeOwnerPresence(retainedContainers, activeContainers, values, sectors)
    const changed =
      JSON.stringify([...destroyed.values()].sort((a, b) => a.id.localeCompare(b.id))) !==
      JSON.stringify([...this.destroyed.values()].sort((a, b) => a.id.localeCompare(b.id)))
    values.push(
      [this, 'destroyed', destroyed],
      [
        this,
        'lifecycleRevision',
        this.lifecycleRevision + (changed || inventoryChanged || identificationChanged || itemGridChanged ? 1 : 0),
      ],
    )
    const own = this.#versionedTransaction(
      this.#npcPickupItemsTransaction(
        prepareExactWrites(values, baseline, () => {
          candidateReady()
          this.validateCurrent()
        }),
        records,
      ),
    )
    const transaction = this.#equipmentTransaction(
        sharedSectors ? own : withItemSectors(own, sectors.prepare()),
        beforeEquipment,
        afterEquipment,
      ),
      manager = this.bindingMap.entityManager
    // Legacy unit adapters have no genuine Manager allocation capability.
    // They retain their existing transaction API and cannot mint this proof.
    if (!(manager instanceof Manager)) {
      if (weightRecipe) disposeOwnershipWeightInput(weightRecipe)
      return transaction
    }
    const terrainEntities = new Set<AuthorityEntity>([...manager.entities.values()] as unknown as AuthorityEntity[])
    for (const record of [...records.values(), ...(goldUniverse?.retained.values() ?? [])])
      terrainEntities.add(record.entity)
    for (const record of retainedContainers.values()) terrainEntities.add(record.entity)
    for (const group of generatedGroups.values()) {
      terrainEntities.add(group.owner.entity)
      for (const record of group.items.values()) terrainEntities.add(record.entity)
    }
    let weightScope: OwnershipRestoreWeightScope | undefined
    if (weightRecipe && goldUniverse) {
      const actorBinding = equipmentApply(equipmentWeakGet, ownershipBindings, [this]) as
          | { map: AuthorityMap; actor: ActorEntity }
          | undefined,
        actor = actorBinding?.actor,
        selected = actor && owners.get(actor.sourcePath),
        component = actor && componentOf(actor)
      if (!selected || !component) throw new Error('Validated checkpoint has no selected PC inventory')
      assertOwnershipWeightInput(weightRecipe)
      const selectedRows = damageWearRawArray(weightRecipe, selected),
        savedOwners = damageWearRawArray(weightRecipe, damageWearRawOwn(weightRecipe, ownership, 'owners')),
        entries: Readonly<InventoryEntry>[] = []
      let savedEntries: readonly unknown[] | undefined
      for (let i = 0; i < savedOwners.length; i++)
        if (damageWearRawOwn(weightRecipe, savedOwners[i], 'id') === actor!.sourcePath)
          savedEntries = damageWearRawArray(weightRecipe, damageWearRawOwn(weightRecipe, savedOwners[i], 'items'))
      if (!savedEntries || savedEntries.length !== selectedRows.length)
        throw new Error('Checkpoint weight parsed PC selection differs from its saved image')
      for (let i = 0; i < selectedRows.length; i++) {
        const id = damageWearRawOwn(weightRecipe, selectedRows[i], 'id'),
          slot = damageWearRawOwn(weightRecipe, selectedRows[i], 'slot')
        if (
          typeof id !== 'string' ||
          !integer(slot) ||
          slot < 0 ||
          id !== damageWearRawOwn(weightRecipe, savedEntries[i], 'id') ||
          slot !== damageWearRawOwn(weightRecipe, savedEntries[i], 'slot')
        )
          throw new Error('Checkpoint weight parsed PC entry differs from its saved image')
        npcPickupDefine(entries, i, {
          value: equipmentFreeze({ id, slot }),
          writable: true,
          configurable: true,
          enumerable: true,
        })
      }
      equipmentFreeze(entries)
      assertOwnershipWeightInput(weightRecipe)
      weightScope = {
        active: true,
        equipment: undefined,
        owner: new npcPickupWeakRef(this),
        input: new npcPickupWeakRef(ownership as object),
        universe: new npcPickupWeakRef(goldUniverse),
        actor: new npcPickupWeakRef(actor!),
        actorId: actor!.sourcePath,
        component: new npcPickupWeakRef(component),
        recipe: weightRecipe,
        entries,
        sourceClose: () => {
          originalBaseline()
          proof?.check()
          nativeProof?.checkPrepared()
          nativeOwnerProof?.checkPrepared()
          for (const check of inactiveChecks) check()
        },
      }
    }
    return withOwnershipTerrainFlags(transaction, manager, [...terrainEntities], values, this, weightScope)
  }

  clear() {
    this.#npcPickupNativeBinding = undefined
    this.#equipmentCurrent = new equipmentMap()
    this.#equipmentDrafts = new equipmentWeakMap()
    this.#equipmentRemovals = new equipmentWeakMap()
    this.#sourceEquipment = new equipmentWeakMap()
    this.#sourceEquipmentOwners = new equipmentMap()
    this.#equipmentSelectionProviders = new equipmentWeakMap()
    this.#equipmentSelectionNested = new equipmentWeakMap()
    this.#equipmentGeneratedInputs = new equipmentWeakMap()
    this.#sourceNativeDensity = new equipmentWeakMap()
    ownershipBindings.delete(this)
    this.owners.clear()
    this.items.clear()
    this.destroyed.clear()
    this.destroyable.clear()
    this.destructionReview = undefined
    this.destructionProfileBound = false
    this.nativeGoldLocations.clear()
    this.nativeGoldOwners.clear()
    this.fixedNativeGoldOwners.clear()
    this.originalGoldGrid = false
    this.validateOriginalGrid = undefined
    this.carriedArmor.clear()
    this.generatedGroups.clear()
    this.activeGenerated.clear()
    this.identifiedItems.clear()
    this.identificationReview = undefined
    this.originalItemLocations.clear()
    this.originalItemGridReview = undefined
    this.validateOriginalItemGrid = undefined
    this.#ammoPhysicalOwner = null
    this.ammoReview = undefined
    this.ammoQuantity = undefined
    this.ammoRemoved = undefined
    this.ammoWeight = undefined
    this.nativeItemReview = undefined
    this.nativeItemWeight = undefined
    this.goldQuantity = undefined
    this.nativeItemPoses.clear()
    this.nativeItemParents.clear()
    this.ownerInventoryProjections.clear()
    this.nativeContainerProfile = undefined
    this.retainedContainers.clear()
    this.nativeOwnerStates.clear()
    this.#mutationVersion++
  }
}

const nativeEquipmentRemove = InventoryOwnership.prototype.stageNativeEquipmentRemoval,
  nativeEquipmentInsert = InventoryOwnership.prototype.stageNativeEquipmentInsertion
export function removeInventoryNativeEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageNativeEquipmentRemoval']>
): ForcedRemovalToken {
  return equipmentApply(nativeEquipmentRemove, owner, args)
}
export function insertInventoryNativeEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageNativeEquipmentInsertion']>
): void {
  equipmentApply(nativeEquipmentInsert, owner, args)
}

const sourceEquipmentEnroll = InventoryOwnership.prototype.enrollOriginalNpcEquipment,
  sourceEquipmentPrepareRestore = InventoryOwnership.prototype.prepareOriginalNpcEquipmentRestore,
  sourceEquipmentRemove = InventoryOwnership.prototype.stageOriginalNpcEquipmentRemoval,
  sourceEquipmentInsert = InventoryOwnership.prototype.stageOriginalNpcEquipmentInsertion
export function enrollInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['enrollOriginalNpcEquipment']>
): void {
  equipmentApply(sourceEquipmentEnroll, owner, args)
}
export function prepareInventoryOriginalNpcEquipmentRestore(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['prepareOriginalNpcEquipmentRestore']>
): OwnershipTransaction {
  return equipmentApply(sourceEquipmentPrepareRestore, owner, args)
}
export function removeInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageOriginalNpcEquipmentRemoval']>
): ForcedRemovalToken {
  return equipmentApply(sourceEquipmentRemove, owner, args)
}
export function insertInventoryOriginalNpcEquipment(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['stageOriginalNpcEquipmentInsertion']>
): void {
  equipmentApply(sourceEquipmentInsert, owner, args)
}

const generatedAmmoPlacementRead = InventoryOwnership.readGeneratedAmmoPlacement
/** Defining private-role read only; never a Source or mutation permission. */
export function readInventoryGeneratedAmmoPlacement(
  owner: InventoryOwnership,
  universe: GeneratedOwnershipUniverse,
  entity: AuthorityEntity,
): boolean {
  return equipmentApply(generatedAmmoPlacementRead, InventoryOwnership, [owner, universe, entity]) === true
}

const npcPickupIdentityMethods = equipmentFreeze(
  [
    'itemIdentity',
    'itemFlagsForIdentity',
    'itemInventoryLocationForIdentity',
    'identificationIdentityMatches',
    'originalItemGridIdentityMatches',
  ].map(name =>
    equipmentFreeze({ name, value: Object.getOwnPropertyDescriptor(InventoryOwnership.prototype, name)!.value }),
  ),
)
const npcPickupNativeWeight = InventoryOwnership.prototype.readNpcPickupNativeWeight
const npcPickupMembership = InventoryOwnership.prototype.assertNpcPickupNativeMembership
/** Identity/DATA fence only; never a Source review, weight or transfer grant. */
export function assertInventoryNpcPickupNativeMembership(
  owner: InventoryOwnership,
  entity: ItemEntity,
  recipe?: AuthorityRawPlanningData,
): void {
  equipmentApply(npcPickupMembership, owner, [entity, recipe])
}
/** Native Source membership/weight read only; no insertion or transfer grant. */
export function readInventoryNpcPickupNativeWeight(
  owner: InventoryOwnership,
  entity: ItemEntity,
  inputOperands?: AuthorityRawPlanningData,
  metadataReview?: InventoryNpcPickupSupplierReview,
): number {
  return equipmentApply(npcPickupNativeWeight, owner, [entity, inputOperands, metadataReview]) as number
}

const sourceEquipmentSpatialPlan = InventoryOwnership.prototype.readOriginalNpcEquipmentSpatialPlan
export function readInventoryOriginalNpcEquipmentSpatialPlan(
  owner: InventoryOwnership,
  ...args: Parameters<InventoryOwnership['readOriginalNpcEquipmentSpatialPlan']>
): AuthorityItemSpatialPlan {
  return equipmentApply(sourceEquipmentSpatialPlan, owner, args) as AuthorityItemSpatialPlan
}

const sourcePcDamageWearRead = InventoryOwnership.prototype.sourcePcDamageWearFingerprint
/** Pure same-draft image only; no native/item/source validation is bypassed. */
export function readInventoryOwnershipSourcePcDamageWearFingerprint(
  owner: InventoryOwnership,
  actor: ActorEntity,
  draft: ScriptTransactionDraft,
): string {
  return equipmentApply(sourcePcDamageWearRead, owner, [actor, draft]) as string
}

// Fixed defining-owner methods only. A shadowed public/TS-private provider never
// acquires the operation projection; its ordinary guarded path remains intact.
const inventorySelectionOwnerView = InventoryOwnership.prototype.inventoryOwnerView,
  inventorySelectionItemView = InventoryOwnership.prototype.itemView,
  inventorySelectionCapture = InventoryOwnership.prototype.captureOriginalNpcEquipmentSelection,
  inventorySelectionDiagnostics = InventoryOwnership.prototype.originalNpcEquipmentSelectionDiagnostics
const inventorySelectionPrototype = InventoryOwnership.prototype,
  inventorySelectionMethods: readonly (readonly [PropertyKey, unknown])[] = equipmentFreeze(
    Reflect.ownKeys(inventorySelectionPrototype)
      .filter(key => key !== 'constructor')
      .flatMap(key => {
        const d = npcPickupDescriptor(inventorySelectionPrototype, key)!
        return npcPickupHasOwn(d, 'value') ? [equipmentFreeze([key, d.value] as const)] : []
      }),
  ),
  inventorySelectionAccessors: readonly (readonly [PropertyKey, PropertyDescriptor])[] = equipmentFreeze(
    Reflect.ownKeys(inventorySelectionPrototype).flatMap(key => {
      const d = npcPickupDescriptor(inventorySelectionPrototype, key)!
      return npcPickupHasOwn(d, 'value') ? [] : [equipmentFreeze([key, equipmentFreeze(d)] as const)]
    }),
  )
const inventorySelectionCallbackNames = Object.freeze([
  'nativeItemReview',
  'nativeItemWeight',
  'goldReview',
  'goldQuantity',
  'getCarryCapacity',
  'identificationReview',
  'originalItemGridReview',
  'validateOriginalGrid',
  'validateOriginalItemGrid',
  'nativeContainerProfile',
] as const)
const inventorySelectionFields = Object.freeze([
  'actor',
  'bindingMap',
  'owners',
  'items',
  'invalidBaseline',
  'destroyed',
  'fixedItems',
  'fixedOwners',
  'nativeGoldLocations',
  'nativeGoldOwners',
  'fixedNativeGoldOwners',
  'identifiedItems',
  'originalItemLocations',
  'nativeItemPoses',
  'nativeItemParents',
  'ownerInventoryProjections',
  'retainedContainers',
  'nativeOwnerStates',
  'generatedGroups',
  'activeGenerated',
  'carriedArmor',
  'quarantinedItems',
  'quarantineCensusReviews',
  'nativeContainerProfile',
  'nativeItemReview',
  'nativeItemWeight',
  'goldReview',
  'getCarryCapacity',
  'validateOriginalGrid',
  'validateOriginalItemGrid',
] as const)
export function captureInventoryOriginalNpcEquipmentSelection(
  owner: InventoryOwnership,
  service: AuthorityOriginalNpcEquipment,
  expected: InventoryOriginalNpcEquipmentExpected,
  draft: ScriptTransactionDraft,
): InventoryOriginalNpcEquipmentSelection | null {
  return equipmentApply(inventorySelectionCapture, owner, [service, expected, draft])
}
/** Additive counters only; never Source, validation or execution permission. */
export function readInventoryOriginalNpcEquipmentSelectionDiagnostics(
  owner: InventoryOwnership,
): InventoryOriginalNpcEquipmentSelectionDiagnostics {
  return equipmentApply(inventorySelectionDiagnostics, owner, [])
}

const unmanagedInitialAmmo = InventoryOwnership.unmanagedInitialAmmo,
  unmanagedInitialAmmoActor = InventoryOwnership.unmanagedInitialAmmoActor
/** Exclusion from an Ammo partition only; requires separate initial Reference proof. */
export function readInventoryUnmanagedInitialAmmo(owner: InventoryOwnership, record: ItemRecord): boolean {
  return equipmentApply(unmanagedInitialAmmo, undefined, [owner, record]) as boolean
}
export function readInventoryUnmanagedInitialAmmoActor(owner: InventoryOwnership, record: OwnerRecord): boolean {
  return equipmentApply(unmanagedInitialAmmoActor, undefined, [owner, record]) as boolean
}

export interface InventoryNativePlanningHeld {
  readonly actor: AuthorityEntity
  readonly ownerId: string
  readonly inventoryIndex: number
  readonly items: readonly Readonly<{ id: string; slot: number; invLocation: number; entity: ItemEntity }>[]
}
const nativePlanningHeld = InventoryOwnership.prototype.readNativePlanningHeld
const nativePlanningItemParent = InventoryOwnership.prototype.readNativePlanningItemParent
export function readInventoryNativePlanningItemParent(
  owner: InventoryOwnership,
  raw: AuthorityRawPlanningData,
  item: ItemEntity,
  draft: ScriptTransactionDraft,
): ReturnType<InventoryOwnership['readNativePlanningItemParent']> {
  return equipmentApply(nativePlanningItemParent, owner, [raw, item, draft])
}
/** DATA producer only; the Native planner owns its actual invocation, captured
 * allocation leases and complete Source/Resource/Script planning reservation. */
export function readInventoryNativePlanningHeld(
  owner: InventoryOwnership,
  raw: AuthorityRawPlanningData,
  actor: AuthorityEntity,
  draft: ScriptTransactionDraft,
): InventoryNativePlanningHeld {
  return equipmentApply(nativePlanningHeld, owner, [raw, actor, draft])
}

const nativePlanningAmmo = InventoryOwnership.prototype.nativePlanningAmmo
export function readInventoryNativePlanningAmmo(
  owner: InventoryOwnership,
  entity: ItemEntity,
  draft?: ScriptTransactionDraft,
): Readonly<{ quantity: number; type: number }> | null {
  return equipmentApply(nativePlanningAmmo, owner, [entity, draft])
}
