// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalReferenceHandle } from './OriginalReferenceConversion.cjs'

export type OriginalObjectHandle = OriginalReferenceHandle
export interface OriginalObjectPoolOptions {
  /** Explicit host seed. Supplying this does not attest any native clock. */
  readonly initialGeneration: number
  /** Modern admission bound, independent of the native backing-block capacity. */
  readonly maxSlots?: number
}
export interface OriginalObjectPoolRestoreOptions {
  readonly maxSlots?: number
}
export interface OriginalObjectPoolState {
  readonly version: 1
  readonly nextGeneration: number
  readonly capacity: number
  readonly freeCapacity: number
  readonly liveCount: number
  /** Native headers for the used range, including released slots. */
  readonly headers: readonly number[]
  /** Active native free-list prefix, in stack order; deliberately not repaired. */
  readonly freeIndices: readonly number[]
  readonly requestedHandle: OriginalObjectHandle
}
export interface OriginalObjectPoolEntry {
  readonly slot: number
  readonly header: number
  readonly handle: OriginalObjectHandle
}
export const ORIGINAL_OBJECT_POOL_LIMITS = Object.freeze({
  defaultMaxSlots: 100000,
  nativeMaxSlots: 0x200000,
  maxGeneration: 0x7fffff,
  capacityBlock: 0x2000,
  initialFreeCapacity: 0x1000,
  freeCapacityBlock: 0x800,
})
export class OriginalObjectPoolError extends Error {
  constructor(detail: string) {
    super(`Original object pool: ${detail}`)
    this.name = 'OriginalObjectPoolError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalObjectPoolError(detail)
}
const NULL_HANDLE = Object.freeze({ low: 0, high: 0 })
const issuedHandles = new WeakSet<OriginalObjectHandle>()
const issuedHandleHas = WeakSet.prototype.has.bind(issuedHandles)
const issuedHandleAdd = WeakSet.prototype.add.bind(issuedHandles)
const freezeIssuedHandle = Object.freeze
const applyHandleFreeze = Reflect.apply
const H = 0x48,
  P = 0x50
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum
function data(value: unknown, allowed: readonly string[], required = allowed): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('plain own data required')
  const keys = Reflect.ownKeys(value)
  if (
    keys.length > allowed.length ||
    keys.some(key => typeof key !== 'string' || !allowed.includes(key)) ||
    required.some(key => !keys.includes(key))
  )
    return fail('unexpected or missing data keys')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(descriptor, 'value')) return fail('accessors are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function bound(value: unknown): number {
  if (!integer(value, 1, ORIGINAL_OBJECT_POOL_LIMITS.nativeMaxSlots)) return fail('invalid slot admission bound')
  return value
}
function generation(value: unknown): number {
  if (!integer(value, 1, ORIGINAL_OBJECT_POOL_LIMITS.maxGeneration)) return fail('invalid initial or next generation')
  return value
}
function readHandle(value: unknown): OriginalObjectHandle {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return fail('plain own data required')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return fail('plain own data required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (!low || !high || Reflect.ownKeys(value).length !== 2) return fail('unexpected or missing data keys')
  if (!Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value')) return fail('accessors are unsupported')
  if (!integer(low.value, 0, 0xffffffff) || !integer(high.value, 0, 0xffffffff))
    return fail('handle words must be unsigned DWORDs')
  return { low: low.value, high: high.value }
}
function captureHandle(value: unknown): OriginalObjectHandle {
  return Object.freeze(readHandle(value))
}
function isNull(value: OriginalObjectHandle): boolean {
  return value.low === 0 && value.high === 0
}
// Arithmetic shift of the signed 64-bit handle by 29 leaves a signed 35-bit
// slot, which a Number can represent exactly. Generation occupies low bits 3–25.
function nativeSlot(low: number, high: number): number {
  return (high | 0) * 8 + (low >>> 29)
}
function nativeGeneration(value: OriginalObjectHandle): number {
  return (value.low >>> 3) & 0x7fffff
}
function makeHandle(slot: number, value: number): OriginalObjectHandle {
  // 004E58C0 uses signed 64-bit multiplication/addition, not JS bitwise shifts.
  const result = BigInt.asUintN(64, BigInt.asIntN(64, (BigInt(slot) * 0x4000000n + BigInt(value | 0)) * 8n + 2n))
  const words = { low: Number(result & 0xffffffffn), high: Number(result >> 32n) }
  const owner = Object,
    freeze: (value: OriginalObjectHandle) => OriginalObjectHandle = owner.freeze
  if (freeze !== freezeIssuedHandle) return applyHandleFreeze(freeze, owner, [words])
  const handle = freezeIssuedHandle(words)
  if (words.low === words.low >>> 0 && words.high === words.high >>> 0) issuedHandleAdd(handle)
  return handle
}
function array(value: unknown, maximum: number, label: string): number[] {
  if (types.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return fail(`${label} must be a plain dense array`)
  const length = Object.getOwnPropertyDescriptor(value, 'length')!.value as unknown
  if (!integer(length, 0, maximum)) return fail(`${label} exceeds slot admission bound`)
  const keys = Reflect.ownKeys(value)
  if (keys.length !== length + 1) return fail(`${label} must contain only dense indices`)
  const result: number[] = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !integer(descriptor.value, 0, 0xffffffff))
      return fail(`${label} requires own DWORD values`)
    result.push(descriptor.value)
  }
  return result
}

/** 004E4CD0 masks a returned time word; this pure helper accepts the caller's
 * 32-bit word and does not establish its clock domain or read time itself. */
export function createOriginalPoolInitialGeneration(clockSeconds: number): number {
  if (!integer(clockSeconds, -0x80000000, 0xffffffff)) return fail('time word must be a 32-bit integer')
  return (clockSeconds & 0x3fffff) * 2 + 1
}

// Fresh defining-owner consumed-path metadata only. This never calls the
// inspected validator and does not attest a handle's validity or lifetime.
const poolMetadataObject = Object,
  poolMetadataReflect = Reflect,
  poolMetadataNumber = Number,
  poolMetadataGlobal = globalThis,
  poolMetadataOwn = Object.hasOwn,
  poolMetadataDescriptor = Object.getOwnPropertyDescriptor,
  poolMetadataPrototype = Object.getPrototypeOf,
  poolMetadataKeys = Reflect.ownKeys,
  poolMetadataString = String,
  poolMetadataIsArray = Array.isArray,
  poolMetadataSafeInteger = Number.isSafeInteger,
  poolMetadataObjectPrototype = Object.prototype,
  poolMetadataUtil = require('node:util') as typeof import('node:util'),
  poolMetadataTypes = types,
  poolMetadataIsProxy = types.isProxy
function poolMetadataData(value: unknown, key: PropertyKey): PropertyDescriptor | undefined {
  if (!value || (typeof value !== 'object' && typeof value !== 'function') || poolMetadataIsProxy(value)) return
  const slot = poolMetadataDescriptor(value, key)
  return slot && poolMetadataOwn(slot, 'value') ? slot : undefined
}
function poolMetadataMember(value: unknown, key: PropertyKey): { readonly value: unknown } | undefined {
  let current = value
  for (let depth = 0; depth < 64; depth++) {
    if (current === null) return { value: undefined }
    if (!current || (typeof current !== 'object' && typeof current !== 'function') || poolMetadataIsProxy(current))
      return
    const slot = poolMetadataDescriptor(current, key)
    if (slot) return poolMetadataOwn(slot, 'value') ? { value: slot.value } : undefined
    current = poolMetadataPrototype(current)
  }
}
function poolMetadataParserCurrent(): boolean {
  // Admit DATA exports before evaluating the live global/import identifiers.
  if (
    poolMetadataData(poolMetadataGlobal, 'Object')?.value !== poolMetadataObject ||
    poolMetadataData(poolMetadataGlobal, 'Reflect')?.value !== poolMetadataReflect ||
    poolMetadataData(poolMetadataGlobal, 'Number')?.value !== poolMetadataNumber ||
    poolMetadataData(poolMetadataUtil, 'types')?.value !== poolMetadataTypes ||
    poolMetadataData(poolMetadataTypes, 'isProxy')?.value !== poolMetadataIsProxy
  )
    return false
  if (
    Object !== poolMetadataObject ||
    Reflect !== poolMetadataReflect ||
    Number !== poolMetadataNumber ||
    types !== poolMetadataTypes
  )
    return false
  const objectSlots = [
    ['prototype', poolMetadataObjectPrototype],
    ['getPrototypeOf', poolMetadataPrototype],
    ['getOwnPropertyDescriptor', poolMetadataDescriptor],
    ['hasOwn', poolMetadataOwn],
  ] as const
  for (let index = 0; index < objectSlots.length; index++) {
    const slot = objectSlots[index]!
    if (poolMetadataData(poolMetadataObject, slot[0])?.value !== slot[1]) return false
  }
  return (
    poolMetadataData(poolMetadataReflect, 'ownKeys')?.value === poolMetadataKeys &&
    poolMetadataData(poolMetadataNumber, 'isSafeInteger')?.value === poolMetadataSafeInteger &&
    poolMetadataPrototype(poolMetadataObjectPrototype) === null
  )
}
let poolMetadataValidHandle: ((pool: unknown, method: unknown, input: unknown) => boolean) | undefined

/** Pure pool/header machinery, not a native allocation/bootstrap chronology or
 * an ECS ownership grant. Exact PE-backed routines: 004E4CD0 initialization,
 * 004E4E60 allocation, 004E5640 acquisition, 004E56A0 release, 004E56E0 block
 * growth, 004E5770 free push, 004E5530 request, 004E5470 validity, 004E58C0
 * handle construction, 004E5900 signed extraction, 004E5980 header generation.
 * Unsafe native pointer access/counter underflow is rejected before mutation.
 */
export class OriginalObjectPool {
  readonly #maximum: number
  #nextGeneration: number
  #capacity: number = ORIGINAL_OBJECT_POOL_LIMITS.capacityBlock
  #freeCapacity: number = ORIGINAL_OBJECT_POOL_LIMITS.initialFreeCapacity
  #liveCount = 0
  #headers: number[] = []
  #freeIndices: number[] = []
  #requestedHandle: OriginalObjectHandle = NULL_HANDLE

  constructor(options: OriginalObjectPoolOptions) {
    const row = data(options, ['initialGeneration', 'maxSlots'], ['initialGeneration'])
    this.#nextGeneration = generation(row.initialGeneration)
    this.#maximum = Object.hasOwn(row, 'maxSlots') ? bound(row.maxSlots) : ORIGINAL_OBJECT_POOL_LIMITS.defaultMaxSlots
  }
  #slot(value: OriginalObjectHandle): number | null {
    if (isNull(value) || (value.low & 7) !== 2) return null
    const slot = nativeSlot(value.low, value.high)
    return slot >= 0 && slot < this.#maximum ? slot : null
  }
  /** Modern bounded extraction: NULL, unmarked and negative/oversized slots fault. */
  slotOf(input: OriginalObjectHandle): number {
    const slot = this.#slot(readHandle(input))
    return slot === null ? fail('handle slot outside admitted domain') : slot
  }
  isValidHandle(input: OriginalObjectHandle): boolean {
    // Issued records have two immutable own DWORDs. This bypasses only
    // parsing. Bounds and the live generation still belong to this pool.
    const value = issuedHandleHas(input) ? input : readHandle(input)
    if (isNull(value)) return true // Native 004E5470; caches independently reject NULL.
    const slot = this.#slot(value)
    if (slot === null || slot >= this.#headers.length) return false
    const header = this.#headers[slot]!
    return (header & 0xff) === H && header >> 8 === nativeGeneration(value)
  }
  #growFor(slot: number): void {
    while (slot >= this.#capacity) this.#capacity += ORIGINAL_OBJECT_POOL_LIMITS.capacityBlock
  }
  #pushFree(slot: number): void {
    if (this.#freeIndices.length === this.#freeCapacity)
      this.#freeCapacity += ORIGINAL_OBJECT_POOL_LIMITS.freeCapacityBlock
    this.#freeIndices.push(slot)
  }
  allocate(): OriginalObjectHandle | null {
    if (this.#liveCount >= this.#maximum) return null
    if (!isNull(this.#requestedHandle)) {
      // Native 004E4E60 decrements the prefix WITHOUT searching/reordering it.
      // A preceding non-top request can leave H indices and duplicates there.
      if (!this.#freeIndices.length) return fail('requested allocation would underflow free prefix')
      const value = this.#requestedHandle,
        slot = this.slotOf(value)
      this.#headers[slot] = (nativeGeneration(value) * 0x100 + H) >>> 0
      this.#freeIndices.pop()
      this.#liveCount++
      this.#requestedHandle = NULL_HANDLE
      return value
    }
    let slot: number
    if (this.#freeIndices.length) slot = this.#freeIndices.pop()!
    else {
      slot = this.#liveCount
      if (slot >= this.#maximum) return null
      this.#growFor(slot)
    }
    const result = makeHandle(slot, this.#nextGeneration)
    this.#headers[slot] = (this.#nextGeneration * 0x100 + H) >>> 0
    this.#liveCount++
    this.#nextGeneration =
      this.#nextGeneration === ORIGINAL_OBJECT_POOL_LIMITS.maxGeneration ? 1 : this.#nextGeneration + 1
    return result
  }
  /** Modern release admission rejects stale, NULL and duplicate releases. */
  release(input: OriginalObjectHandle): void {
    const value = captureHandle(input)
    if (isNull(value) || !this.isValidHandle(value) || this.#liveCount < 1)
      return fail('release requires a current non-NULL handle')
    const slot = this.slotOf(value)
    this.#pushFree(slot)
    this.#liveCount--
    this.#headers[slot] = P
  }
  request(input: OriginalObjectHandle): boolean {
    const value = captureHandle(input),
      slot = this.#slot(value)
    if (slot === null) return false
    if (slot < this.#headers.length) {
      if ((this.#headers[slot]! & 0xff) !== P) return false
    } else {
      this.#growFor(slot)
      for (let index = this.#headers.length; index <= slot; index++) {
        this.#headers.push(P)
        this.#pushFree(index)
      }
    }
    this.#requestedHandle = value
    return true
  }
  /** Loaded pool walk: H headers only, descending used slot range. */
  walk(): readonly OriginalObjectPoolEntry[] {
    const result: OriginalObjectPoolEntry[] = []
    // 004E53C0 does not start an iterator when the native live counter is zero.
    if (this.#liveCount === 0) return Object.freeze(result)
    for (let slot = this.#headers.length - 1; slot >= 0; slot--) {
      const header = this.#headers[slot]!
      if ((header & 0xff) === H) result.push(Object.freeze({ slot, header, handle: makeHandle(slot, header >> 8) }))
    }
    return Object.freeze(result)
  }
  snapshot(): OriginalObjectPoolState {
    return Object.freeze({
      version: 1,
      nextGeneration: this.#nextGeneration,
      capacity: this.#capacity,
      freeCapacity: this.#freeCapacity,
      liveCount: this.#liveCount,
      headers: Object.freeze([...this.#headers]),
      freeIndices: Object.freeze([...this.#freeIndices]),
      requestedHandle: Object.freeze({ ...this.#requestedHandle }),
    })
  }
  static fromSnapshot(
    input: OriginalObjectPoolState,
    options: OriginalObjectPoolRestoreOptions = {},
  ): OriginalObjectPool {
    const opts = data(options, ['maxSlots'], []),
      maximum = Object.hasOwn(opts, 'maxSlots') ? bound(opts.maxSlots) : ORIGINAL_OBJECT_POOL_LIMITS.defaultMaxSlots
    const row = data(input, [
      'version',
      'nextGeneration',
      'capacity',
      'freeCapacity',
      'liveCount',
      'headers',
      'freeIndices',
      'requestedHandle',
    ])
    if (row.version !== 1) return fail('unsupported snapshot version')
    const nextGeneration = generation(row.nextGeneration),
      headers = array(row.headers, maximum, 'headers'),
      freeIndices = array(row.freeIndices, maximum, 'free indices')
    if (
      !integer(row.capacity, 0x2000, 0x200000) ||
      row.capacity % 0x2000 ||
      headers.length > row.capacity ||
      !integer(row.freeCapacity, 0x1000, 0x200000) ||
      (row.freeCapacity - 0x1000) % 0x800 ||
      freeIndices.length > row.freeCapacity ||
      !integer(row.liveCount, 0, maximum) ||
      row.liveCount + freeIndices.length !== headers.length
    )
      return fail('inconsistent snapshot counts or capacity')
    for (const header of headers)
      if (((header & 0xff) !== H && header !== P) || header > 0x7fffff48) return fail('unsupported slot header')
    // Do not require uniqueness, P membership or count(H)==liveCount: native
    // request followed by allocation/release can break all three conditions.
    for (const slot of freeIndices) if (slot >= headers.length) return fail('free index outside used range')
    const requested = captureHandle(row.requestedHandle),
      result = new OriginalObjectPool({ initialGeneration: nextGeneration, maxSlots: maximum })
    if (!isNull(requested)) {
      const slot = result.#slot(requested)
      if (slot === null || slot >= headers.length || (headers[slot]! & 0xff) !== P)
        return fail('invalid requested slot in snapshot')
    }
    result.#capacity = row.capacity
    result.#freeCapacity = row.freeCapacity
    result.#liveCount = row.liveCount
    result.#headers = headers
    result.#freeIndices = freeIndices
    result.#requestedHandle = requested
    return result
  }
  static {
    const original = poolMetadataDescriptor(OriginalObjectPool.prototype, 'isValidHandle')!.value
    poolMetadataValidHandle = (pool: unknown, method: unknown, input: unknown): boolean => {
      try {
        if (
          !pool ||
          typeof pool !== 'object' ||
          poolMetadataIsProxy(pool) ||
          !(#headers in pool) ||
          method !== original
        )
          return false
        if (!input || typeof input !== 'object' || poolMetadataIsProxy(input)) return false
        const prototype = poolMetadataPrototype(input)
        if (prototype !== poolMetadataObjectPrototype && prototype !== null) return false
        if (poolMetadataMember(pool, 'isValidHandle')?.value !== original || !poolMetadataParserCurrent()) return false
        const keys = poolMetadataKeys(input)
        if (
          keys.length !== 2 ||
          !((keys[0] === 'low' && keys[1] === 'high') || (keys[0] === 'high' && keys[1] === 'low'))
        )
          return false
        const low = poolMetadataData(input, 'low')?.value,
          high = poolMetadataData(input, 'high')?.value
        if (
          typeof low !== 'number' ||
          !poolMetadataSafeInteger(low) ||
          low < 0 ||
          low > 0xffffffff ||
          typeof high !== 'number' ||
          !poolMetadataSafeInteger(high) ||
          high < 0 ||
          high > 0xffffffff
        )
          return false
        // These branches never consume a backing header.
        if ((low === 0 && high === 0) || (low & 7) !== 2) return true
        const maximum = pool.#maximum
        if (typeof maximum !== 'number' || !poolMetadataSafeInteger(maximum) || maximum < 1 || maximum > 0x200000)
          return false
        const slot = nativeSlot(low, high)
        if (slot < 0 || slot >= maximum) return true
        const headers = pool.#headers
        if (poolMetadataIsProxy(headers) || !poolMetadataIsArray(headers)) return false
        const length = poolMetadataData(headers, 'length')?.value
        if (typeof length !== 'number' || !poolMetadataSafeInteger(length) || length < 0 || length > 0xffffffff)
          return false
        if (slot >= length) return true
        const header = poolMetadataData(headers, poolMetadataString(slot))?.value
        return typeof header === 'number' && poolMetadataSafeInteger(header) && header >= 0 && header <= 0xffffffff
      } catch {
        return false
      }
    }
  }
}

/** Callback-free eligibility only; the original isValidHandle must still run. */
export function isOriginalObjectPoolValidHandleCallbackFree(pool: unknown, method: unknown, input: unknown): boolean {
  return poolMetadataValidHandle?.(pool, method, input) ?? false
}
