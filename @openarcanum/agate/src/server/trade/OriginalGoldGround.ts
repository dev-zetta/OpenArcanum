// SPDX-License-Identifier: GPL-3.0-or-later
import { ORIGINAL_GOLD_MAX_QUANTITY, type OriginalGoldPile } from './OriginalGoldTransfer'

/** Native UI578EA0 drop-bit2:464830 debit to NULL,464970 new Gold,4417A0,
 * then466E50. Unlike purchase settlement, Destroy2 veto does not cancel credit.
 * All reached leaves belong to the same poisonable authoritative draft. */
export interface OriginalGoldGroundDropHost {
  guard<T>(action: () => T): T
  readPile(ownerId: string): OriginalGoldPile | null
  setQuantity(itemId: string, quantity: number): void
  destroy(itemId: string): void
  /** Capture the holder's current LOCATION after debit hooks, then create9056.
   * The returned identity must be a genuine new retained allocation. */
  createAtHolder(ownerId: string, quantity: number): Readonly<{ id: string; location: readonly [number, number] }>
  pickup(itemId: string, ownerId: string): void
  /** Complete466E50 including genuine junk-pile queries/creation/insertion and
   * current-eligibility decay. An empty-tile policy is not a substitute. */
  drop(itemId: string, location: readonly [number, number]): void
}
export type OriginalGoldGroundDropResult =
  | Readonly<{ kind: 'no-op' }>
  | Readonly<{ kind: 'insufficient-funds'; available: number; quantity: number }>
  | Readonly<{ kind: 'staged'; sourceId: string | null; quantity: number; droppedId: string }>

export interface OriginalGoldInsertionHost {
  guard<T>(action: () => T): T
  /** Fresh462930 in66640, independently of the earlier66510 room check. */
  findMatchingStack(itemId: string, recipientId: string): string | null
  readQuantity(itemId: string): number
  setQuantity(itemId: string, quantity: number): void
  /** Native4415C0 before maintenance/Insert21/Destroy2. Does not remove from a
   * reciprocal list or change ITEM_INV_LOCATION. */
  groundIncomingAtRecipient(itemId: string, recipientId: string): void
  append(itemId: string, recipientId: string, inventoryLocation: number): void
  maintainRecipient(recipientId: string): void
  /** Notification: false is ignored; asynchronous values are faults. */
  notifyInsert(itemId: string, recipientId: string): boolean
  /** Genuine high-level43CCA0, including Destroy2 veto. */
  destroy(itemId: string): void
}
export interface OriginalGoldInsertionResult {
  readonly sourceId: string
  readonly quantity: number
  /** Target selected by66640. Hooks can subsequently change its final state. */
  readonly heldId: string
  readonly merged: boolean
}

function invalid(detail: string): never {
  throw Object.assign(new Error(`Original Gold ground: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function identity(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained identity')
}
function quantity(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > ORIGINAL_GOLD_MAX_QUANTITY)
    invalid('quantity must be nonnegative signed int32')
}
function mutation(value: unknown): void {
  if (value !== undefined) {
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    )
      void Promise.resolve(value).catch(() => {})
    invalid('mutations must finish synchronously without a result')
  }
}
function point(value: unknown): readonly [number, number] {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    value.some(coordinate => !Number.isInteger(coordinate) || coordinate < 0 || coordinate > 0xffffffff)
  )
    invalid('invalid holder LOCATION')
  return Object.freeze([value[0], value[1]] as const)
}

export function dropOriginalGoldToGround(
  host: OriginalGoldGroundDropHost,
  ownerId: string,
  amount: number,
): OriginalGoldGroundDropResult {
  if (!host || typeof host.guard !== 'function') invalid('shared draft guard required')
  return host.guard(() => {
    identity(ownerId)
    quantity(amount)
    if (amount === 0) return Object.freeze({ kind: 'no-op' })
    const selected = host.readPile(ownerId)
    let sourceId: string | null = null
    if (selected !== null) {
      identity(selected.id)
      identity(selected.ownerId)
      quantity(selected.quantity)
      if (selected.ownerId !== ownerId) invalid('selected pile belongs to another holder')
      sourceId = selected.id
      if (selected.quantity < amount)
        return Object.freeze({ kind: 'insufficient-funds', available: selected.quantity, quantity: amount })
      // Recipient NULL means NO source InsertItem21 notification. Native uses
      // the quantity sampled before any Destroy2/Remove28 callback.
      if (selected.quantity === amount) mutation(host.destroy(sourceId))
      else mutation(host.setQuantity(sourceId, selected.quantity - amount))
    }
    // Native464830 missing-pile fallthrough is retained by this kernel. A UI
    // authority must first bind the requested actual selected pile itself.
    const created = host.createAtHolder(ownerId, amount)
    if (!created || typeof created !== 'object') invalid('new Gold creation result required')
    identity(created.id)
    if (created.id === sourceId) invalid('UI drop must create a distinct Gold identity')
    const location = point(created.location)
    mutation(host.pickup(created.id, ownerId))
    mutation(host.drop(created.id, location))
    return Object.freeze({ kind: 'staged', sourceId, quantity: amount, droppedId: created.id })
  })
}

/** Native Gold branch66640. The merge credit precedes world drop, notification
 * and high-level destruction. A veto can leave the credited incoming pile on
 * the ground; no conservation or tombstone substitution is imposed here. */
export function insertOriginalGold(
  host: OriginalGoldInsertionHost,
  itemId: string,
  recipientId: string,
  inventoryLocation: number,
): OriginalGoldInsertionResult {
  if (!host || typeof host.guard !== 'function') invalid('shared draft guard required')
  return host.guard(() => {
    identity(itemId)
    identity(recipientId)
    if (!Number.isInteger(inventoryLocation) || inventoryLocation < 0 || inventoryLocation >= 960)
      invalid('reviewed ordinary grid location required')
    const match = host.findMatchingStack(itemId, recipientId)
    if (match !== null) {
      identity(match)
      if (match === itemId) invalid('matching stack must exclude incoming object')
    }
    const incoming = host.readQuantity(itemId)
    quantity(incoming)
    if (match !== null) {
      const previous = host.readQuantity(match)
      quantity(previous)
      if (previous > ORIGINAL_GOLD_MAX_QUANTITY - incoming) invalid('Gold merge signed overflow is unsupported')
      mutation(host.setQuantity(match, previous + incoming))
      mutation(host.groundIncomingAtRecipient(itemId, recipientId))
    } else mutation(host.append(itemId, recipientId, inventoryLocation))
    mutation(host.maintainRecipient(recipientId))
    const decision = host.notifyInsert(itemId, recipientId)
    if (typeof decision !== 'boolean') invalid('Insert21 must return a synchronous boolean')
    if (match !== null) mutation(host.destroy(itemId))
    return Object.freeze({ sourceId: itemId, quantity: incoming, heldId: match ?? itemId, merged: match !== null })
  })
}
