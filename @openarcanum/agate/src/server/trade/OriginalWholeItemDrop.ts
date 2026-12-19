// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueItemLocation } from './OriginalDialogueItemTransfer'

/** Reached capabilities all operate on the SAME active script draft. The
 * authority adapter proves the item/holder/source and every native leaf; this
 * pure driver neither admits a runtime item nor starts/commits a transaction. */
export interface OriginalWholeItemDropHost {
  guard<T>(action: () => T): T
  /** Raw DAT0062AC6C; only bit0&&!bit1 selects the deferred body. */
  executionFlags(): number
  /** Full native identity/payload send. Local Drop5/removal/placement are not
   * reached in this branch. A local-only adapter must explicitly refuse it. */
  defer(request: Readonly<{ operation: 0x1a; itemId: string; radius: number }>): unknown
  /** Native4612A0, captured ONCE before Drop5. This admitted slice requires a
   * nonnil original holder; behavior for an originally unheld item is not
   * inferred from native nil-object getters. */
  parent(itemId: string): string | null
  invoke(
    request: Readonly<{ attachmentPoint: 5; triggererId: string; attacheeId: string; extraObjectId: null }>,
  ): boolean
  /** Full466DA0 on the CURRENT item: NoDrop first, then reached unequip policy.
   * Type of the captured holder is still read after any rejection result. */
  checkRemove(itemId: string): number
  /** Current field14F, read only at the exact native point for this identity. */
  objectType(objectId: string): number
  /** Full4673F0; reached for a rejected removal only when captured holder TYPE
   * was read as PC15. Its synchronous return is ignored. */
  removalRejected(holderId: string, code: number): unknown
  /** Captured original holder LOCATION, AFTER Drop5/check/type and BEFORE
   * forceRemove/Remove28. A detached two-DWORD copy is retained by the kernel. */
  currentLocation(holderId: string): OriginalDialogueItemLocation
  /** Full native4F4E40 result/out LOCATION, called at most ten times for a
   * POSITIVE radius. Null means the native call returned zero; any unused out
   * value is ignored. No random algorithm or radius2..4 wrapper is invented. */
  nearbyLocation(holderId: string, radius: number): OriginalDialogueItemLocation | null
  /** Full466E00 resolves the CURRENT parent again, including Remove28 and pile
   * maintenance. Do not remove from the captured original holder by assumption. */
  forceRemove(itemId: string): unknown
  /** Full466E50, including queries/direct insertion/ground fallback/decay and
   * its own later execution-flags branch. Its synchronous return is ignored. */
  fullRedrop(itemId: string, location: OriginalDialogueItemLocation): unknown
  /** Reached only for captured holder TYPE NPC16 AFTER fullRedrop and a fresh
   * item TYPE read. Preserve the real field118 values; Source-PC omits no tail. */
  critterFlags(holderId: string): number
  writeCritterFlags(holderId: string, flags: number): unknown
}
export type OriginalWholeItemDropResult =
  | Readonly<{ ok: true; deferred: boolean }>
  | Readonly<{ ok: false; reason: 'script-veto' }>
  | Readonly<{ ok: false; reason: 'cannot-remove'; code: number }>

function invalid(detail: string): never {
  throw Object.assign(new Error(`Original whole-item drop: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('capabilities must complete synchronously')
  }
  return value
}
function id(value: unknown): asserts value is string {
  sync(value)
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function signed(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid(detail)
  return value
}
function dword(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid(detail)
  return value >>> 0
}
function location(value: OriginalDialogueItemLocation): OriginalDialogueItemLocation {
  sync(value)
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== 3)
    invalid('LOCATION must be a plain two-DWORD array')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (!length || !('value' in length) || length.value !== 2) invalid('LOCATION requires two data entries')
  const result: number[] = []
  for (const key of ['0', '1']) {
    const field = Object.getOwnPropertyDescriptor(value, key),
      coordinate: unknown = field && 'value' in field ? field.value : undefined
    if (typeof coordinate !== 'number' || !Number.isInteger(coordinate) || coordinate < 0 || coordinate > 0xffffffff)
      invalid('LOCATION coordinates must be unsigned DWORDs')
    result.push(coordinate)
  }
  return Object.freeze([result[0]!, result[1]!] as const)
}

/** Ordinary held-item Drop461A70 delegates to461AB0 with radius0. The radius
 * argument also models461AB0's reached branch, but DOES NOT implement461A90's
 * separate4CEF00(2,4) random supplier. C+ASM are retained in
 * local-data/research/ordinary-item-ground-2026-10-20/drop-primary-attempt2/.
 * Synchronous-fault rejection, bounded identities and strict LOCATION shapes
 * are modern admission rules, not claims about native corrupt-handle behavior. */
export function dropOriginalWholeItem(
  host: OriginalWholeItemDropHost,
  itemId: string,
  radius = 0,
): OriginalWholeItemDropResult {
  if (!host || typeof host.guard !== 'function') invalid('a shared script draft guard is required')
  return host.guard<OriginalWholeItemDropResult>(() => {
    id(itemId)
    radius = signed(radius, 'radius must be signed32')
    const execution = dword(host.executionFlags(), 'execution flags must be a DWORD')
    if ((execution & 1) !== 0 && (execution & 2) === 0) {
      sync(host.defer(Object.freeze({ operation: 0x1a as const, itemId, radius })))
      return { ok: true, deferred: true }
    }
    const holderId = host.parent(itemId)
    if (holderId === null) invalid('ordinary held drop requires a captured original holder')
    id(holderId)
    const allowed = sync(
      host.invoke(
        Object.freeze({ attachmentPoint: 5 as const, triggererId: holderId, attacheeId: itemId, extraObjectId: null }),
      ),
    )
    if (typeof allowed !== 'boolean') invalid('Drop5 must return a synchronous default decision')
    if (!allowed) return { ok: false, reason: 'script-veto' }
    const code = signed(host.checkRemove(itemId), 'removal result must be signed32')
    const holderType = signed(host.objectType(holderId), 'holder TYPE must be signed32')
    if (code !== 0) {
      if (holderType === 15) sync(host.removalRejected(holderId, code))
      return { ok: false, reason: 'cannot-remove', code }
    }
    let target = location(host.currentLocation(holderId))
    if (radius > 0) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = sync(host.nearbyLocation(holderId, radius))
        if (candidate !== null) {
          target = location(candidate)
          break
        }
      }
    }
    sync(host.forceRemove(itemId))
    sync(host.fullRedrop(itemId, target))
    if (holderType === 16) {
      const itemType = signed(host.objectType(itemId), 'item TYPE must be signed32')
      if (itemType === 5 || itemType === 7) {
        const flags = dword(host.critterFlags(holderId), 'critter flags must be a DWORD')
        sync(host.writeCritterFlags(holderId, (flags | (itemType === 5 ? 0x02000000 : 0x04000000)) >>> 0))
      }
    }
    return { ok: true, deferred: false }
  })
}
