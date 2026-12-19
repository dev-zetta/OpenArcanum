// SPDX-License-Identifier: GPL-3.0-or-later
/** Original4270B0/427110. Numeric control flow only; providers own the real
 * Source body, maintained queries, life/Trap/terrain and transaction. */
import { types } from 'node:util'
export interface OriginalNextTilePoint {
  readonly low: number
  readonly high: number
}
export interface OriginalAttackSlot400Host {
  guard<T>(body: () => T): T
  actorSpellFlags(): number
  canOpenDoors(): number //45F550 ->4AEB10
  isBiped(): number //45F570, including its Critter ART early return
  terrainBlocked(next: OriginalNextTilePoint, flags: 0): number //4D7110
  collides(at: OriginalNextTilePoint, direction: number, flags: number): number //43FD70
}
export interface OriginalAttackNextTileHost<Actor extends object, Query extends object> {
  guard<T>(body: () => T): T
  actorPresent(): boolean
  assertionFailed(line: 0x13b6, expression: 'obj != OBJ_HANDLE_NULL'): void
  location(): OriginalNextTilePoint
  currentAid(): number
  pathFlags(): number
  pathIndex(): number
  pathCount(): number
  pathByte(index: number): number
  artRotation(aid: number): number
  adjacent(at: OriginalNextTilePoint, direction: number): OriginalNextTilePoint | null
  queryLocation(at: OriginalNextTilePoint, mask: 0x18000 | 0x20000): Query
  handles(query: Query): readonly Actor[]
  cleanupQuery(query: Query): void
  isDead(actor: Actor): number //45D8D0: zero means alive
  setBlocker(actor: Actor): void //frame20/24 only on a living near-end blocker
  slotFlags(): number
  slot400Interrupt(at: OriginalNextTilePoint, next: OriginalNextTilePoint, direction: number): number //425760
  objectRestricts(actor: Actor): number //4BBFE0
  trapEligible(actor: Actor): number //4BBE40; may perform its native effects
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  keys = Reflect.ownKeys,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  prototype = Object.getPrototypeOf,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  speciesGetter = descriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original next tile: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NEXT_TILE' })
}
function sync(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      b = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, Symbol.species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      b &&
      own(b, 'value') &&
      b.value === NativePromise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      void apply(promiseThen, value, [undefined, () => {}])
  }
  fail('synchronous scalar result required')
}
function data(value: unknown, key: string): unknown {
  if (isPromise(value)) sync(value)
  if (!value || typeof value !== 'object' || isProxy(value)) fail('own DATA record required')
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('own DATA field required: ' + key)
  return d.value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD result required')
  return value >>> 0
}
function point(value: unknown): OriginalNextTilePoint {
  return Object.freeze({ low: word(data(value, 'low')), high: word(data(value, 'high')) })
}
function object<T extends object>(value: unknown): T {
  if (isPromise(value)) sync(value)
  if (!value || typeof value !== 'object' || isProxy(value)) fail('opaque object result required')
  return value as T
}
function call<A extends object, Q extends object>(
  h: OriginalAttackNextTileHost<A, Q>,
  name: keyof OriginalAttackNextTileHost<A, Q>,
  args: readonly unknown[] = [],
): unknown {
  const fn = data(h, name)
  if (typeof fn !== 'function') fail('own DATA service required: ' + name)
  return apply(fn, h, args)
}
function write<A extends object, Q extends object>(
  h: OriginalAttackNextTileHost<A, Q>,
  name: keyof OriginalAttackNextTileHost<A, Q>,
  args: readonly unknown[],
): void {
  const value = call(h, name, args)
  sync(value)
  if (value !== undefined) fail('write must return no result')
}
function query<A extends object, Q extends object>(
  h: OriginalAttackNextTileHost<A, Q>,
  at: OriginalNextTilePoint,
  mask: 0x18000 | 0x20000,
  budget: { left: number },
  body: (row: A) => boolean,
): boolean {
  const q = object<Q>(call(h, 'queryLocation', [at, mask]))
  let result = false,
    failed = false,
    fault: unknown
  try {
    const input = call(h, 'handles', [q])
    if (isPromise(input)) sync(input)
    if (!Array.isArray(input) || isProxy(input) || prototype(input) !== Array.prototype)
      fail('ordinary query list required')
    const count = data(input, 'length')
    if (
      typeof count !== 'number' ||
      !Number.isInteger(count) ||
      count < 0 ||
      count > budget.left ||
      keys(input).length !== count + 1
    )
      fail('bounded dense query list required')
    budget.left -= count
    // Snapshot only opaque identities; reached facts stay lazy and ordered.
    const rows: A[] = []
    for (let i = 0; i < count; i++) rows.push(object<A>(data(input, String(i))))
    for (const row of rows)
      if (body(row)) {
        result = true
        break
      }
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    write(h, 'cleanupQuery', [q])
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'Next-tile query and cleanup failed')
    throw error
  }
  if (failed) throw fault
  return result
}
/**425760/4257E0. Collision bits are computed before terrain. The second
 * initialized local remains zero:4257E0 never writes its fourth argument. */
export function originalAttackSlot400Interrupt(
  h: OriginalAttackSlot400Host,
  at: OriginalNextTilePoint,
  next: OriginalNextTilePoint,
  direction: number,
): 0 | 1 {
  const from = point(at),
    to = point(next),
    rotation = signed(direction)
  if (rotation < 0 || rotation > 7) fail('actual slot400 direction required')
  const invoke = (name: keyof OriginalAttackSlot400Host, args: readonly unknown[] = []) => {
      const fn = data(h, name)
      if (typeof fn !== 'function') fail('own DATA slot400 service required: ' + name)
      return apply(fn, h, args)
    },
    result = invoke('guard', [
      () => {
        let flags = (word(invoke('actorSpellFlags')) & 0x20000) !== 0 ? 3 : 0
        if (signed(invoke('canOpenDoors')) === 0) flags |= 1
        if (signed(invoke('isBiped')) === 0) flags |= 2
        if (signed(invoke('terrainBlocked', [to, 0])) !== 0) return 1
        return signed(invoke('collides', [from, rotation, flags])) !== 0 ? 1 : 0
      },
    ])
  if (result !== 0 && result !== 1) {
    sync(result)
    fail('guard must return slot400 result')
  }
  return result
}
export function originalAttackNextTileInterrupt<A extends object, Q extends object>(
  h: OriginalAttackNextTileHost<A, Q>,
): 0 | 1 {
  const result = call(h, 'guard', [
    () => {
      const present = call(h, 'actorPresent')
      sync(present)
      if (typeof present !== 'boolean') fail('actor presence result required')
      if (!present) {
        write(h, 'assertionFailed', [0x13b6, 'obj != OBJ_HANDLE_NULL'])
        return 0
      }
      //4270B0 LOCATION precedes427110 CURRENT_AID, including path-byte mode.
      const at = point(call(h, 'location')),
        aid = word(call(h, 'currentAid'))
      const direction =
        (word(call(h, 'pathFlags')) & 1) === 0
          ? signed(call(h, 'pathByte', [signed(call(h, 'pathIndex'))]))
          : signed(call(h, 'artRotation', [aid]))
      if (direction < -128 || direction > 127) fail('native signed direction byte required')
      if ((word(call(h, 'pathFlags')) & 2) !== 0) return 0
      const neighbor = call(h, 'adjacent', [at, direction])
      if (neighbor === null) return 0
      const next = point(neighbor),
        budget = { left: 100000 }
      if (((signed(call(h, 'pathCount')) - 2) | 0) < signed(call(h, 'pathIndex'))) {
        if (
          query(h, next, 0x18000, budget, row => {
            if (signed(call(h, 'isDead', [row])) !== 0) return false
            write(h, 'setBlocker', [row])
            return true
          })
        )
          return 1
      }
      if (
        (word(call(h, 'slotFlags')) & 0x400) !== 0 &&
        signed(call(h, 'slot400Interrupt', [at, next, direction])) !== 0
      )
        return 1
      if (
        signed(call(h, 'pathIndex')) < signed(call(h, 'pathCount')) &&
        query(
          h,
          next,
          0x20000,
          budget,
          row => signed(call(h, 'objectRestricts', [row])) === 0 && signed(call(h, 'trapEligible', [row])) !== 0,
        )
      )
        return 1
      return 0
    },
  ])
  if (result !== 0 && result !== 1) {
    sync(result)
    fail('guard must return callback result')
  }
  return result
}
