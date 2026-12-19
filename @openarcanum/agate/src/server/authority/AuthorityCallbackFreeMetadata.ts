// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

// Inspection only: no lifetime, Source, allocation or world-state approval.
// Every call inspects current DATA using fixed native operations. It never
// invokes an inspected method, getter, iterator, toJSON or returned callback.
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  keys = Reflect.ownKeys,
  isProxy = types.isProxy,
  isArray = Array.isArray,
  integer = Number.isInteger,
  nativeString = String,
  weakGet = WeakMap.prototype.get,
  weakHas = WeakSet.prototype.has,
  deref = WeakRef.prototype.deref,
  mapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!,
  mapGet = Map.prototype.get,
  every = Array.prototype.every,
  nativeCall = Function.prototype.call,
  globals = globalThis,
  reflect = Reflect,
  json = JSON,
  stringify = JSON.stringify,
  objectPrototype = Object.prototype
export const callbackFreeMetadataUnavailable = Symbol('callback-free-metadata-unavailable')
const object = (value: unknown): value is object =>
  value !== null && (typeof value === 'object' || typeof value === 'function')
export function callbackFreeMetadataOwn(input: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!object(input) || isProxy(input)) return undefined
  const d = own(input, key)
  return d && hasOwn(d, 'value') ? d : undefined
}
function descriptor(
  input: unknown,
  key: PropertyKey,
): PropertyDescriptor | undefined | typeof callbackFreeMetadataUnavailable {
  for (let depth = 0; depth < 32; depth++) {
    if (!object(input) || isProxy(input)) return callbackFreeMetadataUnavailable
    const d = own(input, key)
    if (d) return d
    input = prototype(input)
    if (input === null) return undefined
  }
  return callbackFreeMetadataUnavailable
}
function method(input: unknown, key: PropertyKey, expected: Function): boolean {
  const d = descriptor(input, key)
  return d !== callbackFreeMetadataUnavailable && !!d && hasOwn(d, 'value') && d.value === expected
}
export function callbackFreeMetadataWeakMap(input: unknown, key: unknown): unknown {
  if (!method(input, 'get', weakGet)) return callbackFreeMetadataUnavailable
  try {
    return apply(weakGet, input, [key])
  } catch {
    return callbackFreeMetadataUnavailable
  }
}
export function callbackFreeMetadataWeakRef(input: unknown): unknown {
  if (!method(input, 'deref', deref)) return callbackFreeMetadataUnavailable
  try {
    return apply(deref, input, [])
  } catch {
    return callbackFreeMetadataUnavailable
  }
}
export function callbackFreeMetadataWeakSet(input: unknown, key: unknown): boolean {
  if (!method(input, 'has', weakHas)) return false
  try {
    return apply(weakHas, input, [key]) as boolean
  } catch {
    return false
  }
}
export function callbackFreeMetadataMap(input: unknown, needsGet: boolean): boolean {
  const d = descriptor(input, 'size')
  if (
    d === callbackFreeMetadataUnavailable ||
    !d ||
    hasOwn(d, 'value') ||
    d.get !== mapSize ||
    (needsGet && !method(input, 'get', mapGet))
  )
    return false
  try {
    apply(mapSize, input, [])
    return true
  } catch {
    return false
  }
}
export function callbackFreeMetadataArray(input: unknown): number | null {
  if (!isArray(input) || isProxy(input) || !method(input, 'every', every)) return null
  const d = own(input, 'length')
  if (!d || !hasOwn(d, 'value') || !integer(d.value) || d.value < 0 || d.value > 64) return null
  for (let i = 0; i < d.value; i++) if (!callbackFreeMetadataOwn(input, nativeString(i))) return null
  return d.value as number
}
export function callbackFreeMetadataCall(input: unknown): boolean {
  return method(input, 'call', nativeCall)
}
export function callbackFreeMetadataAccessor(input: unknown, key: PropertyKey, getter: Function | undefined): boolean {
  const d = descriptor(input, key)
  return (
    typeof getter === 'function' &&
    d !== callbackFreeMetadataUnavailable &&
    !!d &&
    !hasOwn(d, 'value') &&
    d.get === getter
  )
}
export function callbackFreeMetadataGlobals(): boolean {
  if (
    !(
      callbackFreeMetadataOwn(globals, 'Reflect')?.value === reflect &&
      callbackFreeMetadataOwn(reflect, 'apply')?.value === apply &&
      callbackFreeMetadataOwn(globals, 'JSON')?.value === json &&
      callbackFreeMetadataOwn(json, 'stringify')?.value === stringify
    )
  )
    return false
  // A global lexical binding can shadow unchanged global-object DATA. Resolve
  // identifiers only AFTER proving property resolution cannot invoke a getter.
  try {
    return Reflect === reflect && JSON === json
  } catch {
    return false
  }
}
function primitive(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  )
}
/** Exact simple region domain only. More general JSON keeps the old fences. */
export function callbackFreeMetadataJson(input: unknown): boolean {
  if (primitive(input)) return true
  if (!object(input) || isProxy(input)) return false
  const p = prototype(input)
  if (p !== null && p !== objectPrototype) return false
  const toJSON = descriptor(input, 'toJSON')
  if (
    toJSON === callbackFreeMetadataUnavailable ||
    (toJSON && (!hasOwn(toJSON, 'value') || toJSON.value !== undefined))
  )
    return false
  const names = keys(input)
  for (let i = 0; i < names.length; i++) {
    const key = names[i]!,
      d = own(input, key)
    if (!d) return false
    if (typeof key === 'string' && d.enumerable && (!hasOwn(d, 'value') || !primitive(d.value))) return false
  }
  return true
}
