// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueItemLocation } from './OriginalDialogueItemTransfer'

/** The caller's Container-type/editor/process-count gate belongs to467860.
 * This host implements only the reached463540 maintenance body. Its latch is
 * shared by the entire draft/world, including forced-removal notifications. */
export interface OriginalJunkPileMaintenanceHost {
  guard<T>(action: () => T): T
  maintenanceActive(): boolean
  setMaintenanceActive(active: boolean): void
  /** Raw DAT0062AC6C.463540 tests bit0 even when bit1 is also set. */
  executionFlags(): number
  /** Exact004A5460 result, reached only when executionFlags&1. A source host
   * without this branch must refuse explicitly, never synthesize zero. */
  networkMaintenanceCheck(pileId: string): number
  basicPrototype(pileId: string): number
  storedInventoryCount(pileId: string): number
  /** Native field3C index0, never a sorted/reconstructed survivor list. */
  orderedInventoryItem(pileId: string, index: 0): string
  /** Complete466E00 -> current parent ->467860. Returns never veto collapse.
   * A host retains any genuine forced-removal continuation for fullRedrop. */
  forceRemove(itemId: string): unknown
  /** Current native LOCATION, read AFTER forced removal and its Remove28. */
  currentLocation(pileId: string): OriginalDialogueItemLocation
  /** High-level43CCA0, including already-Destroyed return and Destroy2 veto.
   * Its synchronous result is ignored. Never substitute a raw tombstone. */
  destroy(pileId: string): unknown
  /** Full466E50, including ordered piles/direct66640, ground fallback and
   * reached decay. Its synchronous result is ignored; no extra Get4/Transfer32. */
  fullRedrop(itemId: string, location: OriginalDialogueItemLocation): unknown
}
export const ORIGINAL_JUNK_PILE_BASIC = 3023
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original junk-pile maintenance: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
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
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid('native result must be signed32')
  return value
}
function flags(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid('execution flags must be a DWORD')
  return value >>> 0
}
function mutation(value: unknown): void {
  sync(value)
  if (value !== undefined) invalid('latch mutation must return no result')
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
      coordinate = field && 'value' in field ? field.value : undefined
    if (typeof coordinate !== 'number' || !Number.isInteger(coordinate) || coordinate < 0 || coordinate > 0xffffffff)
      invalid('LOCATION coordinate must be an unsigned DWORD')
    result.push(coordinate)
  }
  return Object.freeze([result[0]!, result[1]!] as const)
}

/** Exact463540 orchestration over admitted synchronous native leaves.
 * Caller467860 has already required holder type2, editor-state0 and signed
 * process count>0. This function neither repeats nor invents that caller gate.
 * Guard-finally is the modern exception-cleanup policy; it caches no approval. */
export function maintainOriginalJunkPile(host: OriginalJunkPileMaintenanceHost, pileId: string): 0 | 1 {
  if (!host || typeof host.guard !== 'function') invalid('a shared draft guard is required')
  return host.guard(() => {
    id(pileId)
    const active: unknown = sync(host.maintenanceActive())
    if (typeof active !== 'boolean') invalid('maintenance latch must be boolean')
    if (active) return 0
    if ((flags(host.executionFlags()) & 1) !== 0 && signed(host.networkMaintenanceCheck(pileId)) !== 0) return 0
    try {
      mutation(host.setMaintenanceActive(true))
      if (signed(host.basicPrototype(pileId)) !== ORIGINAL_JUNK_PILE_BASIC) return 0
      const count = signed(host.storedInventoryCount(pileId))
      if (count === 0) {
        sync(host.destroy(pileId))
        return 1
      }
      if (count !== 1) return 0
      const survivor = sync(host.orderedInventoryItem(pileId, 0))
      id(survivor)
      sync(host.forceRemove(survivor))
      const target = location(host.currentLocation(pileId))
      sync(host.destroy(pileId))
      sync(host.fullRedrop(survivor, target))
      return 1
    } finally {
      mutation(host.setMaintenanceActive(false))
    }
  })
}
