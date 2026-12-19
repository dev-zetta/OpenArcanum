// SPDX-License-Identifier: GPL-3.0-or-later
const typedArrayProto = Object.getPrototypeOf(Uint8Array.prototype) as object
const typedArrayTagGetter = Object.getOwnPropertyDescriptor(typedArrayProto, Symbol.toStringTag)?.get
const mapSizeGetter = Object.getOwnPropertyDescriptor(Map.prototype, 'size')?.get
const setSizeGetter = Object.getOwnPropertyDescriptor(Set.prototype, 'size')?.get
const arrayBufferLengthGetter = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength')?.get
const sharedArrayBufferLengthGetter =
  typeof SharedArrayBuffer === 'function'
    ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, 'byteLength')?.get
    : undefined
const dataViewLengthGetter = Object.getOwnPropertyDescriptor(DataView.prototype, 'byteLength')?.get
const dateValueOf = Date.prototype.getTime
const regExpFlagsGetter = Object.getOwnPropertyDescriptor(RegExp.prototype, 'flags')?.get
const weakMapHas = WeakMap.prototype.has
const weakSetHas = WeakSet.prototype.has
const promiseThen = Promise.prototype.then
const AsyncFunctionCtor = Object.getPrototypeOf(async function () {}).constructor
const GeneratorFunctionCtor = Object.getPrototypeOf(function* () {}).constructor

function hasBrand(getter: ((this: unknown) => unknown) | undefined, value: unknown): boolean {
  if (!getter || value === null || typeof value !== 'object') return false
  try {
    getter.call(value)
    return true
  } catch {
    return false
  }
}

export const types = Object.freeze({
  // Browser runtimes have no v8::Value::IsProxy intrinsic; authoritative
  // verification always runs in the Node authority process with real node:util.
  isProxy(_value: unknown): boolean {
    return false
  },
  isUint8Array(value: unknown): value is Uint8Array {
    if (!typedArrayTagGetter || value === null || typeof value !== 'object') return false
    try {
      return typedArrayTagGetter.call(value) === 'Uint8Array'
    } catch {
      return false
    }
  },
  isTypedArray(value: unknown): boolean {
    if (!typedArrayTagGetter || value === null || typeof value !== 'object') return false
    try {
      return typeof typedArrayTagGetter.call(value) === 'string'
    } catch {
      return false
    }
  },
  isArrayBuffer(value: unknown): value is ArrayBuffer {
    return hasBrand(arrayBufferLengthGetter, value)
  },
  isSharedArrayBuffer(value: unknown): value is SharedArrayBuffer {
    return hasBrand(sharedArrayBufferLengthGetter, value)
  },
  isArrayBufferView(value: unknown): value is ArrayBufferView {
    return ArrayBuffer.isView(value)
  },
  isDataView(value: unknown): value is DataView {
    return hasBrand(dataViewLengthGetter, value)
  },
  isMap(value: unknown): value is Map<unknown, unknown> {
    return hasBrand(mapSizeGetter, value)
  },
  isSet(value: unknown): value is Set<unknown> {
    return hasBrand(setSizeGetter, value)
  },
  isWeakMap(value: unknown): value is WeakMap<object, unknown> {
    if (value === null || typeof value !== 'object') return false
    try {
      weakMapHas.call(value, types)
      return true
    } catch {
      return false
    }
  },
  isWeakSet(value: unknown): value is WeakSet<object> {
    if (value === null || typeof value !== 'object') return false
    try {
      weakSetHas.call(value, types)
      return true
    } catch {
      return false
    }
  },
  isDate(value: unknown): value is Date {
    if (value === null || typeof value !== 'object') return false
    try {
      dateValueOf.call(value)
      return true
    } catch {
      return false
    }
  },
  isRegExp(value: unknown): value is RegExp {
    return hasBrand(regExpFlagsGetter, value)
  },
  isPromise(value: unknown): value is Promise<unknown> {
    if (value === null || typeof value !== 'object') return false
    try {
      promiseThen.call(value)
      return true
    } catch {
      return false
    }
  },
  isAsyncFunction(value: unknown): boolean {
    return typeof value === 'function' && value instanceof AsyncFunctionCtor
  },
  isGeneratorFunction(value: unknown): boolean {
    return typeof value === 'function' && value instanceof GeneratorFunctionCtor
  },
})

export default { types }
