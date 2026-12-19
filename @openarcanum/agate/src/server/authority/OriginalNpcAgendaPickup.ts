// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric A8F90 filters and loose-item selection only. Passing never grants inventory
 * admission, a pickup goal, container access or any item/effect mutation. */
export interface OriginalNpcAgendaPickupItemHost {
  itemFlags(): number
  itemWorth(): number
}
const integer = Number.isInteger
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC agenda pickup: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_AGENDA_PICKUP',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && integer(value) && value >= -0x80000000 && value <= 0xffffffff,
    'native DWORD required',
  )
  return value >>> 0
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && integer(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'native signed32 ITEM_WORTH required',
  )
  return value
}
/** A8F90 reads ITEM_FLAGS57 before461F60 reads ITEM_WORTH5B. A rejected
 * flag word never reads worth. Negative worth remains nonzero natively. */
export function originalNpcAgendaPickupItemPassesPreliminaryFilters(host: OriginalNpcAgendaPickupItemHost): boolean {
  if ((word(host.itemFlags()) & 0x80010) !== 0) return false
  return signed(host.itemWorth()) !== 0
}
/**49B290 decodes prototype ObjectID DWORD2 and subtracts20; A8F90's
 * container fallback requires normalized prototype0xBCF. This argument is the
 * authoritative database prototype ID, never NAME/DESCRIPTION/descIndex. */
export function originalNpcAgendaPickupContainerPassesPreliminaryFilter(prototypeDatabaseId: number): boolean {
  return ((word(prototypeDatabaseId) - 0x14) | 0) === 0xbcf
}

/** Opaque original object identities, never ART/AID values. Query ownership,
 * canonical handle admission and every real world check belong to the host. */
export interface OriginalNpcAgendaLoosePickupHost<Handle extends object, Query extends object> {
  readonly actor: Handle
  /** The caller already owns A8F90's upstream guard/radius/mask decisions. */
  openLooseItems(): Query
  /** Preserve native query order. Null marks the end, not an object row. */
  nextLooseItem(query: Query): Handle | null
  itemFlags(item: Handle): number
  /** Raw signed32 ITEM_WORTH, as in the existing preliminary filter. */
  itemWorth(item: Handle): number
  /** Native66510 takes ITEM first, ACTOR second, optional location output NULL0. Zero return permits. */
  checkInsertion(item: Handle, actor: Handle, locationOutput: 0): number
  /** Native441AE0's EDX:EAX result interpreted as signed64, without Number loss. */
  distance(actor: Handle, item: Handle): bigint
  /** One4356C0 request only; a nonzero DWORD reports that request succeeded. */
  queuePickup(actor: Handle, item: Handle): number
  releaseLooseItems(query: Query): void
}
function opaque(value: unknown, detail: string): asserts value is object {
  check(value !== null && typeof value === 'object', detail)
}
function pickupDistance(value: unknown): bigint {
  check(
    typeof value === 'bigint' && value >= -0x8000000000000000n && value <= 0x7fffffffffffffffn,
    'native signed64 pickup distance required',
  )
  return value
}
/** Numeric A8F90 loose-item branch only. False explicitly continues the caller's
 * decision; it does not implement or suppress A8F90's later container branch.
 *
 * ASM905C–9068 compares signed HIGH, then unsigned LOW, and rejects equality.
 * Signed64 BigInt ordering is equivalent. Distance is read for EVERY surviving
 * row before even the first-selection test. Queue attempt precedes query free.
 *
 * JS qualification: once a query is acquired, release is attempted on faults
 * too. One failure keeps its identity; primary then release failures aggregate.
 * No returned number, item handle or true result grants Source authority. */
export function tryOriginalNpcAgendaLooseItemPickup<Handle extends object, Query extends object>(
  host: OriginalNpcAgendaLoosePickupHost<Handle, Query>,
): boolean {
  const actor = host.actor
  opaque(actor, 'opaque actor handle required')
  const query = host.openLooseItems()
  opaque(query, 'opaque acquired loose-item query required')
  let row: Handle | null = null,
    selected: Handle | null = null,
    best = 0n,
    queued = false,
    failed = false,
    primary: unknown
  // Reuse the exact existing lazy flag/worth helper without a per-row adapter.
  const preliminary = { itemFlags: () => host.itemFlags(row!), itemWorth: () => host.itemWorth(row!) }
  try {
    for (row = host.nextLooseItem(query); row !== null; row = host.nextLooseItem(query)) {
      opaque(row, 'opaque loose-item handle required')
      if (!originalNpcAgendaPickupItemPassesPreliminaryFilters(preliminary)) continue
      if (word(host.checkInsertion(row, actor, 0)) !== 0) continue
      const distance = pickupDistance(host.distance(actor, row))
      if (selected === null || distance < best) {
        selected = row
        best = distance
      }
    }
    if (selected !== null) queued = word(host.queuePickup(actor, selected)) !== 0
  } catch (error) {
    failed = true
    primary = error
  }
  let releaseFailed = false,
    releaseError: unknown
  try {
    check(host.releaseLooseItems(query) === undefined, 'void synchronous query release required')
  } catch (error) {
    releaseFailed = true
    releaseError = error
  }
  if (failed && releaseFailed)
    throw new AggregateError([primary, releaseError], 'Original NPC agenda pickup body and query release failed')
  if (failed) throw primary
  if (releaseFailed) throw releaseError
  return queued
}
