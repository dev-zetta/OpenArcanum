import { LRUCache } from 'lru-cache'
import Sector from './Sector'
import type { GridMap, GridSector } from './SectorGrid'

const cacheOwners = new WeakMap<object, object>(),
  cacheApply = Reflect.apply,
  cacheWeakGet = WeakMap.prototype.get,
  cacheWeakSet = WeakMap.prototype.set,
  cacheDescriptor = Object.getOwnPropertyDescriptor,
  cachePrototype = Object.getPrototypeOf,
  cacheOwn = Object.hasOwn,
  cacheMapGet = Map.prototype.get,
  cacheMapPrototype = Map.prototype,
  cacheUnavailable = Object.freeze({})
function cacheData(value: object, key: PropertyKey): unknown {
  const d = cacheDescriptor(value, key)
  return d && cacheOwn(d, 'value') ? d.value : cacheUnavailable
}
function cacheMethod(value: object, key: PropertyKey, prototype: object): unknown {
  const own = cacheDescriptor(value, key),
    inherited = cacheDescriptor(prototype, key)
  if (!inherited || !cacheOwn(inherited, 'value')) return cacheUnavailable
  return own ? (cacheOwn(own, 'value') ? own.value : cacheUnavailable) : inherited.value
}

export default class Cache<Value extends GridSector = Sector> extends LRUCache<string, Value> {
  declare map: GridMap<Value>
  constructor(map: GridMap<Value>) {
    super({ max: 500, ttl: 1000 * 60 * 60 })
    this.map = map
    if (
      cachePrototype(Cache) === cacheBase &&
      cachePrototype(Cache.prototype) === cacheBasePrototype &&
      cachePrototype(this) === Cache.prototype
    )
      cacheApply(cacheWeakSet, cacheOwners, [this, map])
  }
  add(sector: Value): void {
    this.set(sector.id, sector)
  }
  get(key: string, options?: Parameters<LRUCache<string, Value>['get']>[1]): Value | undefined
  get(x: number, y: number): Value | undefined
  get(x: string | number, y?: number | Parameters<LRUCache<string, Value>['get']>[1]): Value | undefined {
    return super.get(
      typeof y === 'number' ? Sector.makeId(Number(x), y) : String(x),
      typeof y === 'object' ? y : undefined,
    )
  }
  has(key: string, options?: Parameters<LRUCache<string, Value>['has']>[1]): boolean
  has(x: number, y: number): boolean
  has(x: string | number, y?: number | Parameters<LRUCache<string, Value>['has']>[1]): boolean {
    return super.has(
      typeof y === 'number' ? Sector.makeId(Number(x), y) : String(x),
      typeof y === 'object' ? y : undefined,
    )
  }
}

const cacheGet = Cache.prototype.get,
  cacheBase = Object.getPrototypeOf(Cache) as typeof LRUCache,
  cacheBasePrototype = Object.getPrototypeOf(Cache.prototype),
  cacheBaseGet = cacheDescriptor(cacheBasePrototype, 'get')!,
  cacheInternals = cacheData(cacheBase, 'unsafeExposeInternals') as Function,
  cacheCallbackGetters = Object.freeze(
    ['fetchMethod', 'memoMethod', 'dispose', 'disposeAfter', 'onInsert'].map(key =>
      Object.freeze([key, cacheDescriptor(cacheBasePrototype, key)!] as const),
    ),
  )
/** Read-only native MISS metadata, not a Source/map validation verdict. It
 * executes no get/peek, clock, TTL, disposal or diagnostics query. The Node
 * consumer must separately close Object-prototype option reads, metrics and
 * its actual get-call environment. Hits/stale entries keep the ordinary path. */
export function hasSectorCacheNativeMissMetadata(value: unknown, map: object, key: string): boolean {
  try {
    // A Proxy wrapper is not the constructor-enrolled receiver and returns here
    // before any descriptor/prototype operation could dispatch its traps.
    if (
      !value ||
      typeof value !== 'object' ||
      cacheApply(cacheWeakGet, cacheOwners, [value]) !== map ||
      cachePrototype(Cache) !== cacheBase ||
      cachePrototype(Cache.prototype) !== cacheBasePrototype
    )
      return false
    if (
      cachePrototype(value) !== Cache.prototype ||
      cacheData(value, 'map') !== map ||
      cacheMethod(value, 'get', Cache.prototype) !== cacheGet
    )
      return false
    const base = cacheDescriptor(cacheBasePrototype, 'get')
    if (
      !base ||
      !cacheOwn(base, 'value') ||
      base.value !== cacheBaseGet.value ||
      base.get !== cacheBaseGet.get ||
      base.set !== cacheBaseGet.set ||
      base.configurable !== cacheBaseGet.configurable ||
      base.writable !== cacheBaseGet.writable
    )
      return false
    for (let index = 0; index < cacheCallbackGetters.length; index++) {
      const row = cacheCallbackGetters[index]!,
        current = cacheDescriptor(cacheBasePrototype, row[0]),
        expected = row[1]
      if (
        !current ||
        current.get !== expected.get ||
        current.set !== expected.set ||
        current.configurable !== expected.configurable ||
        !expected.get ||
        cacheApply(expected.get, value, []) !== undefined
      )
        return false
    }
    for (let index = 0; index < cacheOptionNames.length; index++)
      if (cacheData(value, cacheOptionNames[index]!) !== false) return false
    const internals = cacheApply(cacheInternals, cacheBase, [value]) as object,
      keyMap = cacheData(internals, 'keyMap')
    if (!keyMap || typeof keyMap !== 'object') return false
    // The native brand operation comes first: an unknown Proxy receiver throws
    // intrinsically without executing getPrototypeOf or other supplied traps.
    const entry = cacheApply(cacheMapGet, keyMap, [key])
    return (
      cachePrototype(keyMap) === cacheMapPrototype &&
      cacheMethod(keyMap, 'get', cacheMapPrototype) === cacheMapGet &&
      entry === undefined
    )
  } catch {
    return false
  }
}
const cacheOptionNames = Object.freeze(['allowStale', 'updateAgeOnGet', 'noDeleteOnStaleGet'])
