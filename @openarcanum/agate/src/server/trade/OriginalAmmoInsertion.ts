// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalInventoryHolder } from './OriginalInventoryGrid'
import { types } from 'node:util'

/** Ammo branch of supplied EXE00466640. The enclosing normal transfer owns
 * permission hooks, removal/pickup and decay. Every callback uses its draft. */
export interface OriginalAmmoInsertionHost {
  guard<T>(action: () => T): T
  holderType(recipientId: string): OriginalInventoryHolder
  /** Native465F790 before the stack lookup, including the merge branch. */
  encumbrance(recipientId: string): number
  /** Fresh462930; it is not the earlier room-check result. */
  findMatchingStack(itemId: string, recipientId: string): string | null
  quantity(itemId: string): number
  setQuantity(itemId: string, quantity: number): void
  /** Native4415C0; preserve the incoming quantity and inventory location. */
  groundIncomingAtRecipient(itemId: string, recipientId: string): void
  /** Only on nonmerging critter insertion, before the dense list append. */
  cacheIncoming(itemId: string, recipientId: string): void
  /** Complete list/parent link and native4CBAA0 pickup notification. That
   * notification precedes the encumbrance check; the merge branch skips it. */
  append(itemId: string, recipientId: string, inventoryLocation: number): void
  checkEncumbrance(recipientId: string, before: number): void
  markCheckWield(recipientId: string): void
  /** Native466D60, not cache repair or CheckWield. */
  inventoryChanged(recipientId: string): void
  notifyInsert(itemId: string, recipientId: string): unknown
  destroy(itemId: string): void
  /** Append-only tail: CCC00 and local-PC UI work, using the original
   * recipient after Insert21. The merge branch returns before this tail. */
  finishAppend(itemId: string, recipientId: string, inventoryLocation: number): void
}
export interface OriginalAmmoInsertionResult {
  readonly sourceId: string
  readonly heldId: string
  readonly merged: boolean
}
function invalid(message: string): never {
  throw Object.assign(new Error('Original Ammo insertion: ' + message), { code: 'UNSUPPORTED_OPERATION' })
}
function id(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained identity')
}
function int32(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    invalid('signed32 field required')
}
const NativePromise = Promise,
  nativePromisePrototype = Promise.prototype,
  nativePromiseThen = Promise.prototype.then,
  promiseSpecies = Symbol.species,
  promiseSpeciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  own = Object.hasOwn,
  apply = Reflect.apply,
  isPromise = types.isPromise,
  isProxy = types.isProxy
function synchronous(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  // Do not assimilate an unknown thenable after the draft has faulted. Consume
  // only an ordinary native Promise whose constructor/species cannot dispatch
  // custom code. Native script execution returns a scalar, never an object.
  if (!isProxy(value) && isPromise(value) && prototype(value) === nativePromisePrototype) {
    const field = descriptor(value, 'constructor'),
      base = descriptor(nativePromisePrototype, 'constructor'),
      species = descriptor(NativePromise, promiseSpecies)
    if (
      (!field || (own(field, 'value') && field.value === NativePromise)) &&
      base &&
      own(base, 'value') &&
      base.value === NativePromise &&
      species &&
      own(species, 'get') &&
      species.get === promiseSpeciesGetter
    )
      apply(nativePromiseThen, value, [undefined, () => {}])
  }
  invalid('capabilities must finish synchronously with a scalar result')
}
function mutation(value: unknown): void {
  synchronous(value)
  if (value !== undefined) invalid('mutation must return no result')
}

/** Merge does not append, repair caches, set CheckWield or run the append-only
 * tail. Its Destroy2 veto may leave the already credited incoming pile alive. */
export function insertOriginalAmmo(
  host: OriginalAmmoInsertionHost,
  itemId: string,
  recipientId: string,
  inventoryLocation: number,
): OriginalAmmoInsertionResult {
  if (!host || typeof host.guard !== 'function') invalid('shared draft guard required')
  return host.guard(() => {
    id(itemId)
    id(recipientId)
    if (!Number.isInteger(inventoryLocation) || inventoryLocation < 0 || inventoryLocation >= 960)
      invalid('reviewed ordinary inventory location required')
    const holder = host.holderType(recipientId)
    if (holder !== 'Pc' && holder !== 'Npc' && holder !== 'Container') invalid('unsupported native inventory holder')
    let before: number | undefined
    if (holder !== 'Container') {
      before = host.encumbrance(recipientId)
      int32(before)
      if (before < 0 || before > 6) invalid('invalid native encumbrance category')
    }
    const match = host.findMatchingStack(itemId, recipientId)
    if (match !== null) {
      id(match)
      if (match === itemId) invalid('matching stack must exclude the incoming object')
      const incoming = host.quantity(itemId)
      int32(incoming)
      const previous = host.quantity(match)
      int32(previous)
      mutation(host.setQuantity(match, (previous + incoming) | 0))
      mutation(host.groundIncomingAtRecipient(itemId, recipientId))
      mutation(host.inventoryChanged(recipientId))
      synchronous(host.notifyInsert(itemId, recipientId))
      mutation(host.destroy(itemId))
      return Object.freeze({ sourceId: itemId, heldId: match, merged: true })
    }
    if (holder !== 'Container') mutation(host.cacheIncoming(itemId, recipientId))
    mutation(host.append(itemId, recipientId, inventoryLocation))
    if (holder !== 'Container') mutation(host.checkEncumbrance(recipientId, before!))
    if (holder === 'Npc') mutation(host.markCheckWield(recipientId))
    mutation(host.inventoryChanged(recipientId))
    synchronous(host.notifyInsert(itemId, recipientId))
    mutation(host.finishAppend(itemId, recipientId, inventoryLocation))
    return Object.freeze({ sourceId: itemId, heldId: itemId, merged: false })
  })
}
