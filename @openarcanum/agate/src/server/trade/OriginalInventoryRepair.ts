// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalInventoryArrangementPlan } from './OriginalInventoryArrangement'
import type { OriginalInventoryHolder, OriginalInventoryInsertResult } from './OriginalInventoryGrid'

export type OriginalInventoryRepairCountField = 0x3b | 0xed
export type OriginalInventoryRepairArrayField = 0x3c | 0xee
export type OriginalInventoryRepairParent =
  Readonly<{ found: false }> | Readonly<{ found: true; parentId: string | null }>
export interface OriginalInventoryRepairDiagnostic {
  readonly kind: 'duplicate-entry' | 'missing-parent' | 'different-parent' | 'bad-inventory-art-cannot-remove'
  readonly ownerId: string
  readonly itemId: string
}
export interface OriginalInventoryRepairHost {
  /** Bind every capability to this same fault-poisonable ScriptDraft. Nothing
   * here may commit, publish, or mutate the live world independently. */
  guard<T>(action: () => T): T
  readHolderType(ownerId: string): OriginalInventoryHolder
  /** The initial type pins these native field IDs for the whole invocation.
   * Read the current candidate field/slot each time; do not normalize or
   * snapshot a list, remove duplicates, or substitute its array length. */
  readCount(ownerId: string, field: OriginalInventoryRepairCountField): number
  readEntry(ownerId: string, field: OriginalInventoryRepairArrayField, index: number): string
  stageEntry(ownerId: string, field: OriginalInventoryRepairArrayField, index: number, itemId: string): void
  /** Full407A20 array-field operation, including absent-field initialization
   * and native object-field dirty registration; not a guessed list splice. */
  stageArrayLength(ownerId: string, field: OriginalInventoryRepairArrayField, length: number): void
  stageCount(ownerId: string, field: OriginalInventoryRepairCountField, count: number): void
  /** Native4612A0: supported item + Base.Inventory gives found:true even
   * when ITEM_PARENT is null. A missing Inventory bit gives found:false.
   * If admitting a nonitem, the host must also stage4612A0's earlier native
   * unsupported-item diagnostic; it must not infer success from parent alone. */
  readItemParent(itemId: string): OriginalInventoryRepairParent
  /** Full467860 against this explicit expected holder, preserving cache,
   * wield, Remove28 hooks and diagnostics even for invalid parent/flags. */
  stageForceRemove(itemId: string, ownerId: string): void
  readInventoryArt(itemId: string): number
  stageInventoryArt(itemId: string, rawId: number): void
  readInventoryLocation(itemId: string): number
  /** Native466DA0 result, including NoDrop11 and equipment permission. */
  checkRemove(itemId: string): number
  /** Full461A90 nearby drop operation. Reset-generation's different drop
   * sequence is not a substitute for this capability. */
  stageDropNearby(itemId: string): void
  /** Real4670A0 horizontal packing using source inventory ART dimensions.
   * A no-room result is allowed and does not stop the following insert check. */
  stageArrangeInventory(ownerId: string, direction: 'horizontal'): OriginalInventoryArrangementPlan
  checkInsert(itemId: string, ownerId: string): OriginalInventoryInsertResult
  /** Full461810 normal transfer, including its own recheck and hooks. */
  stageTransferEx(itemId: string, ownerId: string, inventoryLocation: number): boolean
  stageDiagnostic(diagnostic: OriginalInventoryRepairDiagnostic): void
}

export class OriginalInventoryRepairError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_INVENTORY_REPAIR'
  constructor(
    readonly operation: string,
    detail: string,
    cause?: unknown,
  ) {
    super(`Original inventory repair ${operation}: ${detail}`, cause === undefined ? undefined : { cause })
    this.name = 'OriginalInventoryRepairError'
  }
}
function fail(operation: string, detail: string): never {
  throw new OriginalInventoryRepairError(operation, detail)
}
function identity(value: unknown, operation: string): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    fail(operation, 'retained object identity is required')
}
function signed(value: unknown, operation: string): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    fail(operation, 'signed native int32 is required')
}
function artWord(value: unknown): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0xffffffff)
    fail('inventory-art', 'native ART word is required')
}
/** Primary504490/502700: only type6 has the two-bit inventory selector. */
export function originalInventoryRepairArtSelector(rawId: number): number {
  artWord(rawId)
  return rawId >>> 28 === 6 ? (rawId >>> 12) & 3 : 0
}
/** Primary5044C0 called with selector1 by5761D0. A nonitem ART word is
 * returned unchanged, including its caller's signed/unsigned representation. */
export function originalInventoryRepairInventoryArt(rawId: number): number {
  artWord(rawId)
  return rawId >>> 28 === 6 ? (rawId & 0xffffcfff) | 0x1000 : rawId
}
function call<T>(operation: string, action: () => T): T {
  try {
    const result = action()
    if (
      result &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result as object, 'then') === 'function'
    ) {
      void Promise.resolve(result).catch(() => {})
      fail(operation, 'host capability must finish synchronously')
    }
    return result
  } catch (error) {
    if (error instanceof OriginalInventoryRepairError) throw error
    throw new OriginalInventoryRepairError(operation, error instanceof Error ? error.message : String(error), error)
  }
}
const names = [
  'readHolderType',
  'readCount',
  'readEntry',
  'stageEntry',
  'stageArrayLength',
  'stageCount',
  'readItemParent',
  'stageForceRemove',
  'readInventoryArt',
  'stageInventoryArt',
  'readInventoryLocation',
  'checkRemove',
  'stageDropNearby',
  'stageArrangeInventory',
  'checkInsert',
  'stageTransferEx',
  'stageDiagnostic',
] as const
function capabilities<T extends object, K extends keyof T>(host: T, selected: readonly K[]): Pick<T, K> {
  const result: Partial<T> = {}
  for (const name of selected) {
    const method = host[name]
    if (typeof method !== 'function') fail('capabilities', `missing ${String(name)}`)
    Object.defineProperty(result, name, { value: method.bind(host) })
  }
  return Object.freeze(result) as Pick<T, K>
}
function count(value: number): number {
  // Explicit bounded-host validation. Native5761D0 itself has no960 check.
  if (!Number.isInteger(value) || value < 0 || value > 960)
    fail('count', 'reviewed native inventory count must be in 0..960')
  return value
}
function arrangement(value: OriginalInventoryArrangementPlan): void {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    fail('arrange-inventory', 'invalid arrangement result')
  if (value.kind === 'no-room') {
    identity(value.itemId, 'arrange-inventory')
    return
  }
  if (value.kind !== 'arranged' || !Array.isArray(value.locations) || value.locations.length > 960)
    fail('arrange-inventory', 'invalid arrangement result')
  const ids = new Set<string>()
  for (const row of value.locations) {
    if (!row || typeof row !== 'object') fail('arrange-inventory', 'invalid arranged location')
    identity(row.id, 'arrange-inventory')
    if (
      ids.has(row.id) ||
      !Number.isInteger(row.inventoryLocation) ||
      row.inventoryLocation < 0 ||
      row.inventoryLocation > 959
    )
      fail('arrange-inventory', 'invalid arranged location')
    ids.add(row.id)
  }
}

/** Primary5761D0 +5764B0, a staged repair only. In particular, native caches
 * its count, rereads it only after NONFINAL parent removal, and restarts the
 * ART pass without rereading count. A host must expose stale-slot failures;
 * this kernel never silently replaces those semantics with a normalized list.
 * Retained primary evidence under local-data/research/:
 * original-campaign-services-2026-10-16/runtime-primary/005761D0;
 * original-stock-refresh-2026-10-16/merchant-repair-primary-attempt{1,2}/
 * {005764B0,005044C0,00407A20}; original-merchant-runtime-2026-10-15/
 * generator-native-mobile-load/004612a0; dialogue-recruitment-2026-10-14/
 * visual-art-primary/00504490 and text-primary/skills/00502700.
 * Nearby drop/transfer/arrangement remain real host operations, not admission
 * of an unproved gameplay branch. This function neither commits nor publishes. */
export function stageOriginalInventoryRepair(
  host: OriginalInventoryRepairHost,
  input: Readonly<{ ownerId: string | null }>,
): void {
  if (!host || typeof host.guard !== 'function') fail('guard', 'a draft fault guard is required')
  const guard = host.guard.bind(host)
  const result = call('guard', () =>
    guard(() => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail('request', 'invalid repair request')
      const ownerId = input.ownerId
      if (ownerId === null) return
      identity(ownerId, 'request')
      const ops = capabilities(host, names)
      // Modern work bound rejects malformed/unreviewed hook cycles. It never
      // substitutes a successful native repair or changes any accepted ordering.
      let work = 0
      const invoke = <T>(operation: string, action: () => T): T => {
        if (++work > 2_000_000) fail('work-bound', 'repair did not finish within the reviewed work bound')
        return call(operation, action)
      }
      const effect = (operation: string, action: () => unknown): void => {
        if (invoke(operation, action) !== undefined) fail(operation, 'staged effect must return no result')
      }
      const type = invoke('holder', () => ops.readHolderType(ownerId))
      if (type !== 'Pc' && type !== 'Npc' && type !== 'Container') fail('holder', 'unreviewed inventory holder type')
      const countField: OriginalInventoryRepairCountField = type === 'Container' ? 0x3b : 0xed,
        arrayField: OriginalInventoryRepairArrayField = type === 'Container' ? 0x3c : 0xee
      let cachedCount = count(invoke('count', () => ops.readCount(ownerId, countField)))
      const read = (index: number): string => {
        const id = invoke('entry', () => ops.readEntry(ownerId, arrayField, index))
        identity(id, 'entry')
        return id
      }
      const diagnose = (kind: OriginalInventoryRepairDiagnostic['kind'], itemId: string): void => {
        effect('diagnostic', () => ops.stageDiagnostic(Object.freeze({ kind, ownerId, itemId })))
      }
      for (let first = 0; cachedCount > 1 && first < cachedCount; first++) {
        const anchor = read(first)
        for (let next = first + 1; next < cachedCount; next++) {
          if (read(next) !== anchor) continue
          diagnose('duplicate-entry', anchor)
          cachedCount--
          for (let index = next; index < cachedCount; index++) {
            const shifted = read(index + 1)
            effect('entry-write', () => ops.stageEntry(ownerId, arrayField, index, shifted))
          }
          effect('array-length', () => ops.stageArrayLength(ownerId, arrayField, cachedCount))
          effect('count-write', () => ops.stageCount(ownerId, countField, cachedCount))
          next--
        }
      }
      for (let index = 0; index < cachedCount; index++) {
        const itemId = read(index),
          parent = invoke('parent', () => ops.readItemParent(itemId))
        if (!parent || typeof parent !== 'object' || Array.isArray(parent))
          fail('parent', 'native item-parent result is required')
        const found = parent.found
        if (typeof found !== 'boolean') fail('parent', 'native item-parent result is required')
        if (found) {
          const parentId = parent.parentId
          if (parentId !== null) identity(parentId, 'parent')
          if (parentId === ownerId) continue
          diagnose('different-parent', itemId)
        } else diagnose('missing-parent', itemId)
        effect('force-remove', () => ops.stageForceRemove(itemId, ownerId))
        if (index < cachedCount - 1) {
          cachedCount = count(invoke('count', () => ops.readCount(ownerId, countField)))
          index--
        }
      }
      for (let index = 0; index < cachedCount; index++) {
        const itemId = read(index),
          rawId = invoke('inventory-art', () => ops.readInventoryArt(itemId))
        if (originalInventoryRepairArtSelector(rawId) !== 0) continue
        const repaired = originalInventoryRepairInventoryArt(rawId)
        effect('inventory-art-write', () => ops.stageInventoryArt(itemId, repaired))
        const location = invoke('inventory-location', () => ops.readInventoryLocation(itemId))
        signed(location, 'inventory-location')
        if ((location >= 1000 && location <= 1008) || (location >= 2000 && location <= 2009)) continue
        const removal = invoke('check-remove', () => ops.checkRemove(itemId))
        signed(removal, 'check-remove')
        if (removal === 0) {
          effect('drop-nearby', () => ops.stageDropNearby(itemId))
          arrangement(invoke('arrange-inventory', () => ops.stageArrangeInventory(ownerId, 'horizontal')))
          const insertion = invoke('check-insert', () => ops.checkInsert(itemId, ownerId))
          if (!insertion || typeof insertion !== 'object' || Array.isArray(insertion))
            fail('check-insert', 'native insertion result is required')
          const code = insertion.code
          if (code === 0) {
            const destination = insertion.inventoryLocation
            signed(destination, 'check-insert')
            const transferred = invoke('transfer-ex', () => ops.stageTransferEx(itemId, ownerId, destination))
            if (typeof transferred !== 'boolean') fail('transfer-ex', 'native transfer success must be boolean')
            if (!transferred) cachedCount--
          } else {
            if (code !== 1 && code !== 2 && code !== 15) fail('check-insert', 'unreviewed native insertion failure')
            cachedCount--
          }
        } else diagnose('bad-inventory-art-cannot-remove', itemId)
        index = -1
      }
    }),
  )
  if (result !== undefined) fail('guard', 'draft guard must preserve the staged operation result')
}
