// SPDX-License-Identifier: GPL-3.0-or-later
import {
  buildOriginalInventoryOccupancy,
  findOriginalInventoryLocation,
  originalInventorySpecialLocation,
  type OriginalInventoryFootprint,
  type OriginalInventoryGridEntry,
  type OriginalInventoryHolder,
  type OriginalInventoryOccupancy,
} from './OriginalInventoryGrid'

export type OriginalInventoryArrangementDirection = 'horizontal' | 'vertical'
export interface OriginalInventoryArrangedLocation {
  readonly id: string
  readonly inventoryLocation: number
}
export type OriginalInventoryArrangementPlan =
  | Readonly<{ kind: 'arranged'; locations: readonly OriginalInventoryArrangedLocation[] }>
  | Readonly<{ kind: 'no-room'; itemId: string }>

export class OriginalInventoryArrangementError extends Error {
  readonly code = 'INVALID_INVENTORY_ARRANGEMENT'
  constructor(detail: string) {
    super(`Original inventory arrangement: ${detail}`)
    this.name = 'OriginalInventoryArrangementError'
  }
}
function invalid(detail: string): never {
  throw new OriginalInventoryArrangementError(detail)
}
function identity(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function direction(value: unknown): asserts value is OriginalInventoryArrangementDirection {
  if (value !== 'horizontal' && value !== 'vertical') invalid('unreviewed arrangement direction')
}
function synchronous(value: unknown): void {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('host capabilities must finish synchronously')
  }
}
function footprint(value: unknown): OriginalInventoryFootprint {
  synchronous(value)
  if (!value || typeof value !== 'object') invalid('reviewed inventory ART dimensions are required')
  const { columns, rows } = value as OriginalInventoryFootprint
  if (
    !Number.isInteger(columns) ||
    columns < 1 ||
    columns > 0x7fffffff ||
    !Number.isInteger(rows) ||
    rows < 1 ||
    rows > 0x7fffffff
  )
    invalid('invalid inventory ART footprint')
  return Object.freeze({ columns, rows })
}

/** 004676A0 differs from the shared horizontal first-fit only in scan order.
 * The shared helper validates the grid/shape and establishes whether any free
 * rectangle exists; a vertical scan then chooses its first column/row pair. */
function findLocation(
  grid: OriginalInventoryOccupancy,
  shape: OriginalInventoryFootprint,
  order: OriginalInventoryArrangementDirection,
): number {
  const horizontal = findOriginalInventoryLocation(grid, shape)
  if (order === 'horizontal' || horizontal === -1) return horizontal
  for (let x = 0; x <= 10 - shape.columns; x++)
    for (let y = 0; y <= grid.rows - shape.rows; y++) {
      let clear = true
      for (let dy = 0; dy < shape.rows && clear; dy++)
        for (let dx = 0; dx < shape.columns; dx++) {
          if (grid.cells[x + y * 10 + dx + dy * 10] !== 0) {
            clear = false
            break
          }
        }
      if (clear) return x + y * 10
    }
  return -1
}

/** Native004670A0 works on a temporary handle list. Exclusion and comparison
 * swaps can reorder equal-size items, so a stable sort is not equivalent.
 * Actual owner order and worn/hotkey locations remain unchanged. Missing ART
 * and malformed identities reject instead of using native's1x1 fallback. */
export function planOriginalInventoryArrangement(
  holder: OriginalInventoryHolder,
  entries: readonly OriginalInventoryGridEntry[],
  order: OriginalInventoryArrangementDirection = 'horizontal',
): OriginalInventoryArrangementPlan {
  direction(order)
  const empty = buildOriginalInventoryOccupancy(holder, []),
    ids = new Set<string>()
  // Original temporary handle/location buffers each have960 entries. Reject
  // an oversized owner before exclusions rather than reproduce a buffer overrun.
  if (!Array.isArray(entries) || entries.length > 960)
    invalid('ordered inventory exceeds the native arrangement buffer')
  const temporary: { id: string; inventoryLocation: number; footprint(): OriginalInventoryFootprint }[] = []
  for (const entry of entries) {
    if (!entry) invalid('missing ordered inventory entry')
    const { id, inventoryLocation } = entry
    identity(id)
    if (ids.has(id)) invalid('duplicate ordered inventory identity')
    ids.add(id)
    originalInventorySpecialLocation(inventoryLocation) // Validates its signed source field.
    const read = typeof entry.footprint === 'function' ? entry.footprint.bind(entry) : null
    let shape: OriginalInventoryFootprint | undefined
    temporary.push({
      id,
      inventoryLocation,
      footprint: () => {
        if (!shape) {
          if (!read) invalid('missing reviewed inventory footprint')
          shape = footprint(read())
        }
        return shape
      },
    })
  }
  let count = temporary.length
  for (let index = 0; index < count; index++)
    if (originalInventorySpecialLocation(temporary[index]!.inventoryLocation)) {
      const last = temporary[count - 1]!
      temporary[count - 1] = temporary[index]!
      temporary[index] = last
      count--
      index--
    }
  // This is the original nested compare/swap loop, including equal-size ties.
  for (let index = 1; index < count; index++)
    for (let next = index; next < count; next++) {
      const current = temporary[index - 1]!,
        candidate = temporary[next]!,
        before = current.footprint(),
        after = candidate.footprint()
      if (after.rows > before.rows || (after.rows === before.rows && after.columns > before.columns)) {
        temporary[index - 1] = candidate
        temporary[next] = current
      }
    }
  const cells = [...empty.cells],
    grid = { columns: 10 as const, rows: empty.rows, cells },
    locations: OriginalInventoryArrangedLocation[] = []
  for (let index = 0; index < count; index++) {
    const item = temporary[index]!,
      shape = item.footprint(),
      location = findLocation(grid, shape, order)
    if (location === -1) return Object.freeze({ kind: 'no-room', itemId: item.id })
    for (let dy = 0; dy < shape.rows; dy++)
      for (let dx = 0; dx < shape.columns; dx++) cells[location + dy * 10 + dx] = 1
    locations.push(Object.freeze({ id: item.id, inventoryLocation: location }))
  }
  return Object.freeze({ kind: 'arranged', locations: Object.freeze(locations) })
}

export interface OriginalInventoryArrangementHost {
  /** Bind to ScriptTransactionDraft.guard; no capability may commit/publish. */
  guard<T>(action: () => T): T
  readHolderType(ownerId: string): OriginalInventoryHolder
  /** Dense current owner-list order, not a list sorted by icon positions. */
  readEntries(ownerId: string): readonly Readonly<{ id: string; inventoryLocation: number }>[]
  /** Source ITEM_INV_AID dimensions. The host pins the reviewed ART identity
   * and dimensions through the enclosing transaction's preflights. */
  readFootprint(itemId: string): OriginalInventoryFootprint
  /** Stage the complete locations batch atomically in the same candidate;
   * preserve ownership/list order and guard exact identities at apply/rollback.
   * Called once only if every ordinary icon fits, including unchanged values. */
  stageLocations(ownerId: string, locations: readonly OriginalInventoryArrangedLocation[]): void
}

export function stageOriginalInventoryArrangement(
  host: OriginalInventoryArrangementHost,
  request: Readonly<{ ownerId: string; direction?: OriginalInventoryArrangementDirection }>,
): OriginalInventoryArrangementPlan {
  if (!host || typeof host.guard !== 'function') invalid('a draft fault guard is required')
  return host.guard(() => {
    if (!request || typeof request !== 'object' || Array.isArray(request)) invalid('invalid arrangement request')
    const ownerId = request.ownerId,
      order = request.direction === undefined ? 'horizontal' : request.direction
    identity(ownerId)
    direction(order)
    if (typeof host.readHolderType !== 'function' || typeof host.readEntries !== 'function')
      invalid('current holder and ordered entries are required')
    const holder = host.readHolderType(ownerId)
    synchronous(holder)
    const entries = host.readEntries(ownerId)
    synchronous(entries)
    if (!Array.isArray(entries) || entries.length > 960) invalid('bounded ordered inventory entries are required')
    const captured: OriginalInventoryGridEntry[] = []
    for (const row of entries) {
      if (!row) invalid('missing ordered inventory entry')
      const { id, inventoryLocation } = row
      captured.push({
        id,
        inventoryLocation,
        footprint: () => {
          if (typeof host.readFootprint !== 'function') invalid('reviewed inventory footprint capability is required')
          return footprint(host.readFootprint(id))
        },
      })
    }
    const plan = planOriginalInventoryArrangement(holder, captured, order)
    if (plan.kind === 'arranged' && plan.locations.length) {
      if (typeof host.stageLocations !== 'function') invalid('atomic staged locations capability is required')
      const result: unknown = host.stageLocations(ownerId, plan.locations)
      synchronous(result)
      if (result !== undefined) invalid('location staging must finish synchronously without a result')
    }
    return plan
  })
}
