// SPDX-License-Identifier: GPL-3.0-or-later

/** Ordinary default-location item_transfer_ex (00461810 / 00461CA0).
 * Host capabilities read and change the SAME authoritative script draft.
 * This orchestration never starts or commits a transaction. Equipment,
 * explicit grid locations and stack merging require their separate policies. */
export interface OriginalWholeItemTransferHost {
  /** Bind to the active ScriptTransactionDraft.guard. Every orchestration
   * fault must poison the whole draft, including errors the driver catches. */
  guard<T>(prepare: () => T): T
  parent(itemId: string): string | null
  invoke(
    request: Readonly<{
      attachmentPoint: 4 | 32
      triggererId: string
      attacheeId: string
      extraObjectId: string | null
    }>,
  ): boolean
  checkRemove(itemId: string): number
  checkInsert(itemId: string, recipientId: string): Readonly<{ code: number; inventoryLocation?: number }>
  /** Native item_remove resolves the live parent again after permission hooks.
   * Its RemoveItem28 notification and maintenance belong in this capability. */
  remove(itemId: string): void
  /** Native object_pickup before insertion; includes world/Inventory changes. */
  pickup(itemId: string, recipientId: string): void
  /** Includes reciprocal ownership, InsertItem21 and reviewed maintenance. */
  insert(itemId: string, recipientId: string, inventoryLocation: number): void
  /** Native468110 clears matching decay events ONLY when the current item
   * cannot decay. An insertion hook can leave it on the ground/junk pile,
   * where cancellation must preserve an existing eligible decay event. */
  cancelDecay(itemId: string): void
  /** Re-evaluate eligibility AFTER insertion hooks, which can move the item. */
  scheduleDecay(itemId: string, delayMs: number): void
}

export type OriginalWholeItemTransferResult =
  | Readonly<{ ok: true; source: 'held' | 'ground'; inventoryLocation: number }>
  | Readonly<{ ok: false; reason: 'script-veto' }>
  | Readonly<{ ok: false; reason: 'cannot-remove' | 'cannot-insert'; code: number }>

export const ORIGINAL_ITEM_TRANSFER_DECAY_MS = 172800000

function invalid(detail: string): never {
  throw Object.assign(new Error(`Original whole-item transfer: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function objectId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function resultCode(value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0x7fffffff)
    invalid('invalid inventory rejection code')
}
function synchronous(value: unknown): void {
  if (value !== undefined) invalid('mutation capabilities must finish synchronously without a result')
}

/** Native NoDrop applies to HELD transfers before insertion checks. Other
 * unequip restrictions cannot be inferred from this flag or skipped. */
export function originalWholeItemRemoveCheck(itemFlags: number, inventoryLocation: number): number {
  if (
    !Number.isInteger(itemFlags) ||
    itemFlags < -0x80000000 ||
    itemFlags > 0xffffffff ||
    !Number.isInteger(inventoryLocation) ||
    inventoryLocation < -0x80000000 ||
    inventoryLocation > 0x7fffffff
  )
    invalid('invalid original removal fields')
  if ((itemFlags & 0x20) !== 0) return 11
  if (inventoryLocation >= 1000 && inventoryLocation <= 1008)
    invalid('equipped removal requires its reviewed unequip policy')
  return 0
}

/** A veto/rejection retains permitted preceding hook effects in the caller's
 * draft. A fault must poison/roll back that draft. Hosts must not implement
 * these capabilities with eager InventoryOwnership.take/put commits. */
export function transferOriginalWholeItem(
  host: OriginalWholeItemTransferHost,
  itemId: string,
  recipientId: string,
): OriginalWholeItemTransferResult {
  if (!host || typeof host.guard !== 'function') invalid('transfer requires a draft fault guard')
  return host.guard(() => transferInDraft(host, itemId, recipientId))
}

function transferInDraft(
  host: OriginalWholeItemTransferHost,
  itemId: string,
  recipientId: string,
): OriginalWholeItemTransferResult {
  objectId(itemId)
  objectId(recipientId)
  const parentId = host.parent(itemId)
  if (parentId !== null) objectId(parentId)
  const held = parentId !== null
  const allowed = host.invoke(
    held
      ? { attachmentPoint: 32, triggererId: parentId, attacheeId: recipientId, extraObjectId: itemId }
      : { attachmentPoint: 4, triggererId: recipientId, attacheeId: itemId, extraObjectId: null },
  )
  if (typeof allowed !== 'boolean') invalid('permission hook must return a synchronous default decision')
  if (!allowed) return { ok: false, reason: 'script-veto' }
  if (held) {
    const code = host.checkRemove(itemId)
    resultCode(code)
    if (code !== 0) return { ok: false, reason: 'cannot-remove', code }
  }
  const insertion = host.checkInsert(itemId, recipientId)
  if (!insertion || typeof insertion !== 'object') invalid('missing insertion decision')
  resultCode(insertion.code)
  if (insertion.code !== 0) return { ok: false, reason: 'cannot-insert', code: insertion.code }
  const location = insertion.inventoryLocation
  if (typeof location !== 'number' || !Number.isInteger(location) || location < 0 || location >= 960)
    invalid('ordinary insertion requires a reviewed free grid location')
  if (held) synchronous(host.remove(itemId))
  else synchronous(host.pickup(itemId, recipientId))
  synchronous(host.insert(itemId, recipientId, location))
  synchronous(host.cancelDecay(itemId))
  if (held) synchronous(host.scheduleDecay(itemId, ORIGINAL_ITEM_TRANSFER_DECAY_MS))
  return { ok: true, source: held ? 'held' : 'ground', inventoryLocation: location }
}
