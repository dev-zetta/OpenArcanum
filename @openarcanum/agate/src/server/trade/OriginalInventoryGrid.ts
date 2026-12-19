// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

export type OriginalInventoryHolder = 'Pc' | 'Npc' | 'Container'
export type OriginalInventoryItemType =
  'Weapon' | 'Ammo' | 'Armor' | 'Gold' | 'Food' | 'Scroll' | 'Key' | 'KeyRing' | 'Written' | 'Generic'
export interface OriginalInventoryFootprint {
  readonly columns: number
  readonly rows: number
}
export interface OriginalInventoryGridEntry {
  readonly id: string
  /** Original ITEM_INV_LOCATION, independent of the ordered inventory index. */
  readonly inventoryLocation: number
  /** Resolve the reviewed ITEM_INV_AID frame, never the ground artwork. Worn
   * and hotkey entries do not request a footprint in the native grid builder. */
  footprint(): OriginalInventoryFootprint
}
export interface OriginalInventoryOccupancy {
  readonly columns: 10
  readonly rows: 12 | 96
  /** Zero means free; occupied cells retain original list index + 1. */
  readonly cells: readonly number[]
}
export type OriginalInventoryInsertResult =
  Readonly<{ code: 0; inventoryLocation: number }> | Readonly<{ code: 1 | 2 | 15 }>

/** Bind every capability to the current authoritative transaction candidate.
 * They are reads: this module cannot mutate, transfer or commit an item. */
export interface OriginalInventoryInsertHost {
  readonly itemId: string
  readonly itemType: OriginalInventoryItemType
  readonly holderType: OriginalInventoryHolder
  keyRingPresent(): boolean
  readCurrentWeight(): number
  readIncomingWeight(): number
  readCarryCapacity(): number
  readMagicTechComplexity(): number
  readBackgroundId(): number
  /** Native 00462930 excludes the incoming object and matches exact prototype
   * identity. Called only for the original Gold/Ammo stack families. */
  findMatchingStack(): string | null
  readEntries(): readonly OriginalInventoryGridEntry[]
  readIncomingFootprint(): OriginalInventoryFootprint
}

const MIN = -0x80000000,
  MAX = 0x7fffffff
const ITEM_TYPES = new Set<OriginalInventoryItemType>([
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
])
const sourceFootprints = new WeakSet<OriginalInventoryFootprint>()
export class OriginalInventoryGridError extends Error {
  constructor(
    readonly code: 'INVALID_INVENTORY_GRID_FACTS' | 'UNSUPPORTED_INVENTORY_GRID_ARITHMETIC',
    detail: string,
  ) {
    super(`Original inventory grid: ${detail}`)
    this.name = 'OriginalInventoryGridError'
  }
}
function invalid(detail: string): never {
  throw new OriginalInventoryGridError('INVALID_INVENTORY_GRID_FACTS', detail)
}
function int32(value: unknown, label: string): asserts value is number {
  if (!Number.isInteger(value) || (value as number) < MIN || (value as number) > MAX)
    invalid(`${label} must be signed int32`)
}
function objectId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function holderRows(holder: OriginalInventoryHolder): 12 | 96 {
  if (holder === 'Container') return 96
  if (holder === 'Pc' || holder === 'Npc') return 12
  return invalid('holder requires a reviewed critter or container')
}
function footprint(value: OriginalInventoryFootprint): void {
  if (
    !value ||
    !Number.isInteger(value.columns) ||
    value.columns < 1 ||
    value.columns > MAX ||
    !Number.isInteger(value.rows) ||
    value.rows < 1 ||
    value.rows > MAX
  )
    invalid('missing or invalid reviewed icon footprint')
}
function arithmetic(value: bigint): number {
  if (value < BigInt(MIN) || value > BigInt(MAX))
    throw new OriginalInventoryGridError(
      'UNSUPPORTED_INVENTORY_GRID_ARITHMETIC',
      'native signed int32 overflow requires a reviewed policy',
    )
  return Number(value)
}

/** 00461780: positive inventory-frame dimensions round UP in 32-pixel cells.
 * Native failed artwork lookup falls back to 1×1. This bounded host instead
 * rejects missing dimensions so retail placement cannot silently invent space. */
export function originalInventoryFootprint(
  frame: Readonly<{ width: number; height: number }>,
): OriginalInventoryFootprint {
  if (
    !frame ||
    !Number.isInteger(frame.width) ||
    frame.width < 1 ||
    frame.width > MAX ||
    !Number.isInteger(frame.height) ||
    frame.height < 1 ||
    frame.height > MAX
  )
    invalid('positive source inventory ART dimensions are required')
  const shape = Object.freeze({
    columns: Math.floor((frame.width - 1) / 32) + 1,
    rows: Math.floor((frame.height - 1) / 32) + 1,
  })
  sourceFootprints.add(shape)
  return shape
}

export function originalInventorySpecialLocation(location: number): 'equipment' | 'hotkey' | null {
  int32(location, 'inventory location')
  if (location >= 1000 && location <= 1008) return 'equipment'
  if (location >= 2000 && location <= 2009) return 'hotkey'
  return null
}

/** 00466260 / 00466310. Original native marking blindly overwrites overlaps
 * and can address outside its array for malformed fields. Rejecting those
 * layouts here is explicit modern validation, not a claimed native check. */
export function buildOriginalInventoryOccupancy(
  holder: OriginalInventoryHolder,
  entries: readonly OriginalInventoryGridEntry[],
): OriginalInventoryOccupancy {
  return buildOccupancy(holder, entries)
}

interface LayoutRectangle extends OriginalInventoryFootprint {
  readonly location: number
}
interface LayoutProof {
  readonly geometry: readonly (LayoutRectangle | null)[]
  readonly occupancy: OriginalInventoryOccupancy
}
interface LayoutComparison {
  previous?: LayoutProof
  current?: LayoutProof
}
const setPrototype = Object.setPrototypeOf
const appendLayoutRectangle = Function.prototype.call.bind(Array.prototype.push) as (
  geometry: (LayoutRectangle | null)[],
  rectangle: LayoutRectangle | null,
) => void
const copyGridCells = Array.from.bind(Array) as (
  cells: readonly number[],
  transform: (cell: number) => number,
) => number[]

export class OriginalInventoryLayoutReview {
  readonly #layouts = new Map<string, LayoutProof>()
  #reused = 0

  get reused(): number {
    return this.#reused
  }

  validate(ownerId: string, holder: OriginalInventoryHolder, entries: readonly OriginalInventoryGridEntry[]): void {
    const comparison: LayoutComparison = { previous: this.#layouts.get(ownerId) }
    buildOccupancy(holder, entries, comparison)
    if (comparison.current && comparison.current === comparison.previous) {
      this.#reused++
      return
    }
    if (comparison.current) this.#layouts.set(ownerId, comparison.current)
    else this.#layouts.delete(ownerId)
  }
}

const gridReviews = new WeakMap<object, OriginalInventoryLayoutReview>()

export function hasOriginalInventoryLayoutReview(snapshot: object): boolean {
  return gridReviews.has(snapshot)
}

/** Use one publication's private layout review while a detached snapshot is
 * being validated. Source callbacks and ownership checks still read live. */
export function withOriginalInventoryLayoutReview<T>(
  snapshot: object,
  review: OriginalInventoryLayoutReview | undefined,
  validate: () => T,
): T {
  if (!review) return validate()
  const previous = gridReviews.get(snapshot)
  gridReviews.set(snapshot, review)
  try {
    return validate()
  } finally {
    if (previous) gridReviews.set(snapshot, previous)
    else gridReviews.delete(snapshot)
  }
}

export function validateOriginalInventoryLayout(
  snapshot: object,
  ownerId: string,
  holder: OriginalInventoryHolder,
  entries: readonly OriginalInventoryGridEntry[],
): void {
  const review = gridReviews.get(snapshot)
  if (review) review.validate(ownerId, holder, entries)
  else buildOccupancy(holder, entries)
}

function buildOccupancy(
  holder: OriginalInventoryHolder,
  entries: readonly OriginalInventoryGridEntry[],
  comparison?: LayoutComparison,
): OriginalInventoryOccupancy {
  const rows = holderRows(holder),
    previous = comparison?.previous?.occupancy.rows === rows ? comparison.previous : undefined
  let cells = previous ? undefined : Array<number>(rows * 10).fill(0)
  const ids = new Set<string>()
  let geometry: (LayoutRectangle | null)[] | undefined
  let capture = comparison !== undefined,
    length = 0
  const restorePrefix = (index: number) =>
    copyGridCells(previous!.occupancy.cells, value => (value <= index ? value : 0))
  if (!Array.isArray(entries) || entries.length > 1024) invalid('invalid ordered inventory entries')
  for (const [index, entry] of entries.entries()) {
    length = index + 1
    if (!entry) invalid('missing inventory entry')
    objectId(entry.id)
    if (ids.has(entry.id)) invalid('duplicate inventory identity')
    ids.add(entry.id)
    if (originalInventorySpecialLocation(entry.inventoryLocation)) {
      if (!cells && previous!.geometry[index] === null) continue
      cells ??= restorePrefix(index)
      if (capture) {
        geometry ??= copyLayoutPrefix(previous, index)
        appendLayoutRectangle(geometry, null)
      }
      continue
    }
    if (typeof entry.footprint !== 'function') invalid('inventory entry lacks a reviewed footprint')
    const shape = entry.footprint()
    footprint(shape)
    if (capture) {
      const field = !types.isProxy(entry) && Object.getOwnPropertyDescriptor(entry, 'inventoryLocation')
      const location: unknown = field && Object.hasOwn(field, 'value') ? field.value : undefined
      const saved = previous?.geometry[index]
      if (typeof location !== 'number' || !Number.isInteger(location) || !sourceFootprints.has(shape)) capture = false
      else {
        if (
          !cells &&
          saved &&
          saved.location === location &&
          saved.columns === shape.columns &&
          saved.rows === shape.rows
        )
          continue
        geometry ??= copyLayoutPrefix(previous, index)
        appendLayoutRectangle(geometry, { location, columns: shape.columns, rows: shape.rows })
      }
    }
    // The verified prefix is still current. Rebuild only from the first
    // change so invalid geometry rejects before later providers are read.
    cells ??= restorePrefix(index)
    const x = entry.inventoryLocation % 10,
      y = Math.floor(entry.inventoryLocation / 10)
    if (entry.inventoryLocation < 0 || x + shape.columns > 10 || y + shape.rows > rows)
      invalid('existing inventory footprint lies outside the source grid')
    for (let dy = 0; dy < shape.rows; dy++)
      for (let dx = 0; dx < shape.columns; dx++) {
        const cell = entry.inventoryLocation + dy * 10 + dx
        if (cells[cell] !== 0) invalid('existing inventory footprints overlap')
        cells[cell] = index + 1
      }
  }
  if (!cells && previous!.geometry.length === length) {
    comparison!.current = previous
    return previous!.occupancy
  }
  const occupancy = Object.freeze({ columns: 10 as const, rows, cells: Object.freeze(cells ?? restorePrefix(length)) })
  if (comparison && capture)
    comparison.current = { geometry: geometry ?? copyLayoutPrefix(previous, length), occupancy }
  return occupancy
}

/** Record geometry only for a new layout or after an exact prefix diverges.
 * Source providers cannot intercept writes through inherited array setters. */
function copyLayoutPrefix(previous: LayoutProof | undefined, length: number): (LayoutRectangle | null)[] {
  const rectangles: (LayoutRectangle | null)[] = setPrototype([], null)
  if (previous) {
    for (let index = 0; index < length; index++) appendLayoutRectangle(rectangles, previous.geometry[index]!)
  }
  return rectangles
}

function occupancy(value: OriginalInventoryOccupancy): void {
  if (
    !value ||
    value.columns !== 10 ||
    ![12, 96].includes(value.rows) ||
    !Array.isArray(value.cells) ||
    value.cells.length !== value.rows * 10 ||
    value.cells.some(cell => !Number.isInteger(cell) || cell < 0 || cell > MAX)
  )
    invalid('invalid reviewed grid occupancy')
}

/** 004675A0 scans rows first, then columns, then the entire icon rectangle. */
export function findOriginalInventoryLocation(
  grid: OriginalInventoryOccupancy,
  shape: OriginalInventoryFootprint,
): number {
  occupancy(grid)
  footprint(shape)
  for (let y = 0; y <= grid.rows - shape.rows; y++)
    for (let x = 0; x <= 10 - shape.columns; x++) {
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

/** Explicit ordinary position branch of 00466390. A distinct matching stack
 * bypasses rectangle geometry, after the equipment/hotkey exclusions. The
 * caller must implement the stack merge separately; success is no free item. */
export function originalInventoryHasRoom(
  input: Readonly<{
    itemId: string
    itemType: OriginalInventoryItemType
    inventoryLocation: number
    matchingStackId: string | null
    readGrid(): OriginalInventoryOccupancy
    readFootprint(): OriginalInventoryFootprint
  }>,
): boolean {
  objectId(input.itemId)
  if (!ITEM_TYPES.has(input.itemType)) invalid('unknown original item type')
  if (originalInventorySpecialLocation(input.inventoryLocation)) return false
  if (input.matchingStackId !== null) {
    if (input.itemType !== 'Gold' && input.itemType !== 'Ammo') invalid('ordinary items have no native stack shortcut')
    objectId(input.matchingStackId)
    if (input.matchingStackId === input.itemId) invalid('stack lookup must exclude the incoming object')
    return true
  }
  if (input.inventoryLocation < 0) invalid('negative ordinary inventory positions are not supported')
  const grid = input.readGrid(),
    shape = input.readFootprint()
  occupancy(grid)
  footprint(shape)
  const x = input.inventoryLocation % 10,
    y = Math.floor(input.inventoryLocation / 10)
  if (x + shape.columns > 10 || y + shape.rows > grid.rows) return false
  for (let dy = 0; dy < shape.rows; dy++)
    for (let dx = 0; dx < shape.columns; dx++) {
      if (grid.cells[input.inventoryLocation + dy * 10 + dx] !== 0) return false
    }
  return true
}

/** 00466510 default insertion permission. Capability order is significant:
 * carry weight and Technophobia are checked before stack/space shortcuts. */
export function checkOriginalInventoryInsertion(host: OriginalInventoryInsertHost): OriginalInventoryInsertResult {
  if (!host) invalid('missing insertion capabilities')
  objectId(host.itemId)
  holderRows(host.holderType)
  if (!ITEM_TYPES.has(host.itemType)) invalid('unknown original item type')
  let location = -1
  if (host.holderType !== 'Container') {
    if (host.itemType === 'Key') {
      const ring = host.keyRingPresent()
      if (typeof ring !== 'boolean') invalid('key ring lookup must be synchronous')
      if (ring) location = 0
    }
    if (location === -1) {
      const current = host.readCurrentWeight()
      int32(current, 'current effective weight')
      const incoming = host.readIncomingWeight()
      int32(incoming, 'incoming effective weight')
      const capacity = host.readCarryCapacity()
      int32(capacity, 'effective carry capacity')
      if (arithmetic(BigInt(current) + BigInt(incoming)) > capacity) return Object.freeze({ code: 1 })
    }
    const complexity = host.readMagicTechComplexity()
    int32(complexity, 'magic/tech complexity')
    if (complexity < 0) {
      const background = host.readBackgroundId()
      int32(background, 'background identity')
      if (background === 0x48) return Object.freeze({ code: 15 })
    }
  }
  if (host.itemType === 'Gold' || host.itemType === 'Ammo') {
    const match = host.findMatchingStack()
    if (match !== null) {
      objectId(match)
      if (match === host.itemId) invalid('stack lookup must exclude the incoming object')
      location = 0
    }
  }
  if (location === -1) {
    const grid = buildOriginalInventoryOccupancy(host.holderType, host.readEntries())
    const shape = host.readIncomingFootprint()
    footprint(shape)
    location = findOriginalInventoryLocation(grid, shape)
    if (location === -1) return Object.freeze({ code: 2 })
  }
  return Object.freeze({ code: 0, inventoryLocation: location })
}

/** 00461370: Gold contributes zero. Ammo applies its quantity to the adjusted
 * unit weight BEFORE signed division by four. Effective magic adjustment is a
 * caller-provided source result; this helper does not assume neutral aptitude. */
export function originalInventoryItemWeight(
  facts: Readonly<{
    type: OriginalInventoryItemType
    baseWeight: number
    effectiveMagicWeightAdjustment: number
    ammoQuantity: number | null
  }>,
): number {
  if (!facts || !ITEM_TYPES.has(facts.type)) invalid('unknown weight item type')
  if (facts.type === 'Gold') return 0
  int32(facts.baseWeight, 'base item weight')
  int32(facts.effectiveMagicWeightAdjustment, 'effective magic weight adjustment')
  const adjusted = arithmetic(BigInt(facts.baseWeight) + BigInt(facts.effectiveMagicWeightAdjustment))
  if (facts.type !== 'Ammo') {
    if (facts.ammoQuantity !== null) invalid('ordinary items have no source Ammo quantity scaling')
    return adjusted
  }
  int32(facts.ammoQuantity, 'Ammo quantity')
  const product = arithmetic(BigInt(adjusted) * BigInt(facts.ammoQuantity))
  return Math.trunc(product / 4) || 0
}
