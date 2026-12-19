// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueItemLocation } from './OriginalDialogueItemTransfer'

export type OriginalInventoryCountField = 0x3b | 0xed
export type OriginalInventoryArrayField = 0x3c | 0xee
/** Shared native leaves for463860 and4639E0. All effects belong to the caller's
 * transaction. These numeric ports confer no Source/object mutation authority. */
export interface OriginalInventorySpillCommonHost {
  guard<T>(body: () => T): T
  objectType(holderId: string): number
  containerFlags(holderId: string): number
  /** Full463E20 when a Container has InvenSpawnOnce. */
  generateInventory(holderId: string): unknown
  storedCount(holderId: string, field: OriginalInventoryCountField): number
  arrayLength(holderId: string, field: OriginalInventoryArrayField): number
  countMismatch(holderId: string, arrayLength: number, storedCount: number): void
  /** Read ONCE after count diagnostics, even for an empty inventory. */
  currentLocation(holderId: string): OriginalDialogueItemLocation
  /** Read the current native ordered array at this index, not a captured list. */
  itemAt(holderId: string, field: OriginalInventoryArrayField, index: number): string
  /** Full467860 against this explicit holder, including reached Remove28,
   * equipment/cache maintenance and the shared removal-failure latch. */
  forceRemove(itemId: string, holderId: string): unknown
  ground(itemId: string, location: OriginalDialogueItemLocation): unknown
  fullRedrop(itemId: string, location: OriginalDialogueItemLocation): unknown
}
export interface OriginalInventorySpillHost extends OriginalInventorySpillCommonHost {
  spellFlags(itemId: string): number
  itemFlags(itemId: string): number
  /** Exact467E70: read AND clear the shared failure latch immediately after
   * each removal. Never replace this with the removal function's return. */
  consumeRemovalFailure(): number
  /** Full43CCA0, including Destroy2; ignored return never vetoes later rows. */
  destroy(itemId: string): unknown
}
export interface OriginalInvulnerableInventorySpillHost extends OriginalInventorySpillCommonHost {
  basicPrototype(holderId: string): number
  objectFlags(itemId: string): number
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original inventory spill: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_INVENTORY_SPILL',
  })
}
function sync<T>(v: T): T {
  if (v && (typeof v === 'object' || typeof v === 'function') && typeof Reflect.get(v, 'then') === 'function') {
    void Promise.resolve(v).catch(() => {})
    fail('synchronous native capability required')
  }
  return v
}
function signed(v: unknown): number {
  sync(v)
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    fail('signed32 native value required')
  return v
}
function word(v: unknown): number {
  sync(v)
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('native DWORD required')
  return v >>> 0
}
function id(v: unknown): asserts v is string {
  sync(v)
  if (typeof v !== 'string' || !v.length || v.length > 2048 || /[\x00-\x1f\x7f]/.test(v))
    fail('bounded native object identity required')
}
function location(v: OriginalDialogueItemLocation): OriginalDialogueItemLocation {
  sync(v)
  if (!Array.isArray(v) || Object.getPrototypeOf(v) !== Array.prototype || Reflect.ownKeys(v).length !== 3)
    fail('two-DWORD LOCATION required')
  const length = Object.getOwnPropertyDescriptor(v, 'length')
  if (!length || !Object.hasOwn(length, 'value') || length.value !== 2) fail('two-DWORD LOCATION length required')
  const values = ['0', '1'].map(key => {
    const d = Object.getOwnPropertyDescriptor(v, key)
    if (
      !d ||
      !Object.hasOwn(d, 'value') ||
      typeof d.value !== 'number' ||
      !Number.isInteger(d.value) ||
      d.value < 0 ||
      d.value > 0xffffffff
    )
      fail('LOCATION requires unsigned DWORD DATA')
    return d.value as number
  })
  return Object.freeze([values[0]!, values[1]!] as const)
}
function guarded(
  host: OriginalInventorySpillCommonHost,
  holderId: string,
  mode: number,
  body: (mode: number) => void,
): void {
  let entered = false,
    finished = false
  const result = sync(
    host.guard(() => {
      if (entered) fail('native guard replay')
      entered = true
      id(holderId)
      mode = signed(mode)
      body(mode)
      finished = true
    }),
  )
  if (!entered || !finished || result !== undefined) fail('actual synchronous native guard required')
}
function inventory(
  host: OriginalInventorySpillCommonHost,
  holderId: string,
): Readonly<{ field: OriginalInventoryArrayField; count: number; at: OriginalDialogueItemLocation }> | null {
  const type = signed(host.objectType(holderId))
  let field: OriginalInventoryArrayField, countField: OriginalInventoryCountField
  if (type === 2) {
    if (word(host.containerFlags(holderId)) & 0x200) sync(host.generateInventory(holderId))
    field = 0x3c
    countField = 0x3b
  } else if (type === 15 || type === 16) {
    field = 0xee
    countField = 0xed
  } else return null
  const stored = signed(host.storedCount(holderId, countField)),
    count = signed(host.arrayLength(holderId, field))
  // Modern corrupt-content admission bound. Native signed overflow/invalid
  // array handles are not gameplay semantics or execution-budget permission.
  if (count < 0 || count > 65536) fail('bounded nonnegative native array length required')
  if (stored !== count && sync(host.countMismatch(holderId, count, stored)) !== undefined)
    fail('void diagnostic required')
  return Object.freeze({ field, count, at: location(host.currentLocation(holderId)) })
}
/** Full463860 orchestration. Snapshot flags BEFORE Remove28, retain one
 * LOCATION, and visit the live array from its initial last index downwards.
 * Summoned/NoDisplay items are grounded then destroyed even in redrop mode.
 * C+ASM: private research2026-11-09-corpse-inventory/attempt1. */
export function spillOriginalInventory(host: OriginalInventorySpillHost, holderId: string, mode: number): void {
  guarded(host, holderId, mode, mode => {
    const inv = inventory(host, holderId)
    if (!inv) return
    for (let i = inv.count - 1; i >= 0; i--) {
      const item = sync(host.itemAt(holderId, inv.field, i))
      id(item)
      const spells = word(host.spellFlags(item)),
        flags = word(host.itemFlags(item))
      sync(host.forceRemove(item, holderId))
      if (signed(host.consumeRemovalFailure()) !== 0) continue
      if ((spells & 0x4000) !== 0 || (flags & 0x10) !== 0) {
        sync(host.ground(item, inv.at))
        sync(host.destroy(item))
      } else if (mode === 0) sync(host.ground(item, inv.at))
      else sync(host.fullRedrop(item, inv.at))
    }
  })
}
/** Full4639E0 destruction tail: ONLY Invulnerable (object FLAGS bit22)
 * items survive their holder. Junk-pile basic3023 returns before TYPE reads.
 * This function deliberately does NOT read/reset467E70 or destroy any item. */
export function spillOriginalInvulnerableInventory(
  host: OriginalInvulnerableInventorySpillHost,
  holderId: string,
  mode: number,
): void {
  guarded(host, holderId, mode, mode => {
    if (signed(host.basicPrototype(holderId)) === 3023) return
    const inv = inventory(host, holderId)
    if (!inv) return
    for (let i = inv.count - 1; i >= 0; i--) {
      const item = sync(host.itemAt(holderId, inv.field, i))
      id(item)
      if ((word(host.objectFlags(item)) & 0x400000) === 0) continue
      sync(host.forceRemove(item, holderId))
      if (mode === 0) sync(host.ground(item, inv.at))
      else sync(host.fullRedrop(item, inv.at))
    }
  })
}
