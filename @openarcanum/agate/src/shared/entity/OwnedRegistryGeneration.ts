// SPDX-License-Identifier: GPL-3.0-or-later
/** Immutable ordered membership only. These stamps confer no Manager,
 * installation, transaction phase, allocation lifetime or value-field proof. */
declare const generationBrand: unique symbol
declare const tokenBrand: unique symbol
declare const propertyTokenBrand: unique symbol
export interface OwnedRegistryGeneration<K, V> extends ReadonlyMap<K, V> {
  readonly [generationBrand]: true
}
export interface OwnedRegistryGenerationToken {
  readonly [tokenBrand]: true
  readonly profile: 'owned-registry-generation-v1'
  readonly version: 1
}
export interface OwnedRegistryPropertyToken {
  readonly [propertyTokenBrand]: true
  readonly profile: 'owned-registry-property-v1'
  readonly version: 1
}
export interface OwnedRegistryGenerationMetadata {
  readonly stamp: OwnedRegistryGenerationToken
  readonly size: number
}
export interface OwnedRegistryPropertyWriter<K, V> {
  get(): OwnedRegistryGeneration<K, V>
  install(generation: OwnedRegistryGeneration<K, V>): void
  readonly revision: number
}
interface Generation {
  readonly backing: Map<unknown, unknown>
  readonly metadata: OwnedRegistryGenerationMetadata
}
interface Slot {
  current: OwnedRegistryGeneration<unknown, unknown>
  revision: number
  readonly getter: () => unknown
}
interface PropertyCapture {
  readonly holder: WeakRef<object>
  readonly key: string | symbol
  readonly view: WeakRef<object>
  readonly stamp: OwnedRegistryGenerationToken
}
const apply = Reflect.apply,
  NativeMap = Map,
  NativeWeakMap = WeakMap,
  NativeWeakRef = WeakRef,
  freeze = Object.freeze,
  create = Object.create,
  define = Object.defineProperty,
  descriptor = Object.getOwnPropertyDescriptor,
  TypeErrorClass = TypeError,
  RangeErrorClass = RangeError,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  deref = WeakRef.prototype.deref,
  mapGet = Map.prototype.get,
  mapSet = Map.prototype.set,
  mapHas = Map.prototype.has,
  mapEntries = Map.prototype.entries,
  mapKeys = Map.prototype.keys,
  mapValues = Map.prototype.values,
  mapEach = Map.prototype.forEach,
  mapSize = descriptor(Map.prototype, 'size')!.get!,
  hasOwn = Object.hasOwn,
  string = String
const generations = new NativeWeakMap<object, Generation>(),
  tokenViews = new NativeWeakMap<object, WeakRef<object>>(),
  properties = new NativeWeakMap<object, Map<string | symbol, Slot>>(),
  propertyCaptures = new NativeWeakMap<object, PropertyCapture>()
const object = (value: unknown): value is object =>
  value !== null && (typeof value === 'object' || typeof value === 'function')
function generation(value: unknown): Generation | undefined {
  return object(value) ? (apply(weakGet, generations, [value]) as Generation | undefined) : undefined
}
function required(value: unknown): Generation {
  const row = generation(value)
  if (!row) throw new TypeErrorClass('Genuine owned registry generation required')
  return row
}
function keyOf(value: PropertyKey): string | symbol | undefined {
  return typeof value === 'string' || typeof value === 'symbol'
    ? value
    : typeof value === 'number'
      ? string(value)
      : undefined
}
function size(this: ReadonlyMap<unknown, unknown>): number {
  return required(this).metadata.size
}
function get<K, V>(this: ReadonlyMap<K, V>, key: K): V | undefined {
  return apply(mapGet, required(this).backing, [key]) as V | undefined
}
function has<K, V>(this: ReadonlyMap<K, V>, key: K): boolean {
  return apply(mapHas, required(this).backing, [key]) as boolean
}
function keys<K, V>(this: ReadonlyMap<K, V>): MapIterator<K> {
  return apply(mapKeys, required(this).backing, []) as MapIterator<K>
}
function values<K, V>(this: ReadonlyMap<K, V>): MapIterator<V> {
  return apply(mapValues, required(this).backing, []) as MapIterator<V>
}
function entries<K, V>(this: ReadonlyMap<K, V>): MapIterator<[K, V]> {
  return apply(mapEntries, required(this).backing, []) as MapIterator<[K, V]>
}
function forEach<K, V>(
  this: ReadonlyMap<K, V>,
  callback: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
  thisArg?: unknown,
): void {
  const backing = required(this).backing,
    view = this
  if (typeof callback !== 'function') throw new TypeErrorClass('Registry callback must be callable')
  apply(mapEach, backing, [(value: V, key: K) => apply(callback, thisArg, [value, key, view])])
}
/** Clone once; no caller receives the backing Map, including in forEach. */
export function createOwnedRegistryGeneration<K, V>(input: Iterable<readonly [K, V]>): OwnedRegistryGeneration<K, V> {
  const backing = new NativeMap<unknown, unknown>()
  for (const entry of input) {
    if (!object(entry)) throw new TypeErrorClass('Registry entry must be an object')
    apply(mapSet, backing, [entry[0], entry[1]])
  }
  return sealRegistryGeneration<K, V>(backing)
}
/** Copy native membership and optionally replace one entry in order without
 * consulting iteration or write hooks on the original map or view. */
export function copyOwnedRegistryGeneration<K, V>(
  input: ReadonlyMap<K, V>,
  replacement?: readonly [K, V],
): OwnedRegistryGeneration<K, V> {
  const backing = new NativeMap<unknown, unknown>()
  apply(mapEach, generation(input)?.backing ?? input, [(value: V, key: K) => apply(mapSet, backing, [key, value])])
  if (replacement) apply(mapSet, backing, replacement)
  return sealRegistryGeneration<K, V>(backing)
}
function sealRegistryGeneration<K, V>(backing: Map<unknown, unknown>): OwnedRegistryGeneration<K, V> {
  const view = create(null) as OwnedRegistryGeneration<K, V>,
    stamp = freeze({
      profile: 'owned-registry-generation-v1' as const,
      version: 1 as const,
    }) as OwnedRegistryGenerationToken,
    metadata = freeze({ stamp, size: apply(mapSize, backing, []) as number })
  for (const [key, value] of [
    ['get', get],
    ['has', has],
    ['keys', keys],
    ['values', values],
    ['entries', entries],
    ['forEach', forEach],
    [Symbol.iterator, entries],
  ] as const)
    define(view, key, {
      __proto__: null,
      value,
      writable: false,
      enumerable: false,
      configurable: false,
    } as PropertyDescriptor)
  define(view, 'size', { __proto__: null, get: size, enumerable: false, configurable: false } as PropertyDescriptor)
  apply(weakSet, generations, [view, { backing, metadata }])
  apply(weakSet, tokenViews, [stamp, new NativeWeakRef(view)])
  return freeze(view)
}
/** Exact private mint lookup: no public property, method, iterator or getter. */
export function readOwnedRegistryGenerationMetadata(value: unknown): OwnedRegistryGenerationMetadata | null {
  return generation(value)?.metadata ?? null
}
export function captureOwnedRegistryGeneration(value: unknown): OwnedRegistryGenerationToken | null {
  return generation(value)?.metadata.stamp ?? null
}
export function assertOwnedRegistryGeneration(token: OwnedRegistryGenerationToken, value: unknown): void {
  const row = generation(value),
    owner = object(token) ? (apply(weakGet, tokenViews, [token]) as WeakRef<object> | undefined) : undefined
  if (!row || row.metadata.stamp !== token || !owner || apply(deref, owner, []) !== value)
    throw new TypeErrorClass('Owned registry membership stamp differs')
}
export function copyOwnedRegistryGenerationEntries<K, V>(view: ReadonlyMap<K, V>): readonly (readonly [K, V])[] {
  const backing = required(view).backing,
    out: (readonly [K, V])[] = []
  apply(mapEach, backing, [
    (value: V, key: K) =>
      define(out, out.length, {
        __proto__: null,
        value: freeze([key, value] as const),
        writable: true,
        enumerable: true,
        configurable: true,
      } as PropertyDescriptor),
  ])
  return freeze(out)
}
/** Known registry consumers use these captured operations. The generic arm
 * retains native Map brand checks and never unwraps an arbitrary Proxy. */
export function registryMapGet<K, V>(map: ReadonlyMap<K, V>, key: K): V | undefined {
  return apply(mapGet, generation(map)?.backing ?? map, [key]) as V | undefined
}
export function registryMapSize(map: ReadonlyMap<unknown, unknown>): number {
  return generation(map)?.metadata.size ?? (apply(mapSize, map, []) as number)
}
export function registryMapEntries<K, V>(map: ReadonlyMap<K, V>): MapIterator<[K, V]> {
  return apply(mapEntries, generation(map)?.backing ?? map, []) as MapIterator<[K, V]>
}
export function registryMapValues<K, V>(map: ReadonlyMap<K, V>): MapIterator<V> {
  return apply(mapValues, generation(map)?.backing ?? map, []) as MapIterator<V>
}
export function registryMapForEach<K, V>(
  map: ReadonlyMap<K, V>,
  callback: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
  thisArg?: unknown,
): void {
  const row = generation(map)
  if (row) apply(forEach, map, [callback, thisArg])
  else apply(mapEach, map, [callback, thisArg])
}
function slot(holder: unknown, key: string | symbol): Slot | undefined {
  const rows = object(holder)
    ? (apply(weakGet, properties, [holder]) as Map<string | symbol, Slot> | undefined)
    : undefined
  return rows ? (apply(mapGet, rows, [key]) as Slot | undefined) : undefined
}
function currentSlot(owner: WeakRef<object>, key: string | symbol): Slot {
  const holder = apply(deref, owner, []) as object | undefined,
    row = slot(holder, key)
  if (!row) throw new TypeErrorClass('Owned registry property owner expired')
  return row
}
/** Installer requires the actual ordinary owner, not a Proxy. Its defining
 * owner authenticates that precondition; no portable Proxy detector is added.
 * Registered-holder metadata callers must retain that ordinary-owner proof. */
export function installOwnedRegistryProperty<K, V>(
  holder: object,
  key: PropertyKey,
  initialGeneration: OwnedRegistryGeneration<K, V>,
): OwnedRegistryPropertyWriter<K, V> {
  required(initialGeneration)
  const normalized = keyOf(key)
  if (!object(holder) || normalized === undefined || slot(holder, normalized))
    throw new TypeErrorClass('New ordinary registry owner slot required')
  const owner = new NativeWeakRef(holder),
    binding = new NativeWeakMap<object, Slot>()
  const getter = function (this: object): unknown {
    // The exact receiver selects the live slot in one weak lookup. An
    // extracted getter does not keep the registry or its owner alive.
    const row = apply(weakGet, binding, [this]) as Slot | undefined
    if (!row) throw new TypeErrorClass('Foreign owned registry property receiver')
    return row.current
  }
  define(holder, normalized, {
    __proto__: null,
    get: getter,
    set: undefined,
    enumerable: true,
    configurable: false,
  } as PropertyDescriptor)
  let rows = apply(weakGet, properties, [holder]) as Map<string | symbol, Slot> | undefined
  if (!rows) {
    rows = new NativeMap()
    apply(weakSet, properties, [holder, rows])
  }
  const row: Slot = { current: initialGeneration, revision: 0, getter }
  apply(weakSet, binding, [holder, row])
  apply(mapSet, rows, [normalized, row])
  return freeze({
    get: () => currentSlot(owner, normalized).current as OwnedRegistryGeneration<K, V>,
    install(next: OwnedRegistryGeneration<K, V>) {
      required(next)
      const row = currentSlot(owner, normalized),
        holder = apply(deref, owner, []) as object | undefined
      if (!holder || readOwnedRegistryProperty(holder, normalized) !== row.current)
        throw new TypeErrorClass('Owned registry property changed before install')
      if (row.revision >= 0x1fffffffffffff) throw new RangeErrorClass('Owned registry property revision exhausted')
      row.current = next as OwnedRegistryGeneration<unknown, unknown>
      row.revision++
    },
    get revision() {
      return currentSlot(owner, normalized).revision
    },
  })
}
/** Unknown holders miss the private brand before any descriptor probe. This
 * never invokes the installed getter; exact nonconfigurable identity is checked. */
export function readOwnedRegistryProperty<K = unknown, V = unknown>(
  holder: object,
  key: PropertyKey,
): OwnedRegistryGeneration<K, V> | null {
  const normalized = keyOf(key)
  if (normalized === undefined) return null
  const row = slot(holder, normalized)
  if (!row) return null
  const d = descriptor(holder, normalized)
  return d &&
    !hasOwn(d, 'value') &&
    d.get === row.getter &&
    d.set === undefined &&
    d.enumerable === true &&
    d.configurable === false
    ? (row.current as OwnedRegistryGeneration<K, V>)
    : null
}
export function captureOwnedRegistryProperty(holder: object, key: PropertyKey): OwnedRegistryPropertyToken | null {
  const view = readOwnedRegistryProperty(holder, key),
    normalized = keyOf(key)
  if (!view || normalized === undefined) return null
  const token = freeze({
    profile: 'owned-registry-property-v1' as const,
    version: 1 as const,
  }) as OwnedRegistryPropertyToken
  apply(weakSet, propertyCaptures, [
    token,
    {
      holder: new NativeWeakRef(holder),
      key: normalized,
      view: new NativeWeakRef(view),
      stamp: required(view).metadata.stamp,
    },
  ])
  return token
}
export function assertOwnedRegistryProperty(token: OwnedRegistryPropertyToken, holder: object, key: PropertyKey): void {
  const row = object(token) ? (apply(weakGet, propertyCaptures, [token]) as PropertyCapture | undefined) : undefined,
    normalized = keyOf(key)
  if (!row || row.key !== normalized || apply(deref, row.holder, []) !== holder)
    throw new TypeErrorClass('Owned registry property stamp differs')
  const view = readOwnedRegistryProperty(holder, key)
  if (!view || apply(deref, row.view, []) !== view)
    throw new TypeErrorClass('Owned registry property generation differs')
  assertOwnedRegistryGeneration(row.stamp, view)
}
