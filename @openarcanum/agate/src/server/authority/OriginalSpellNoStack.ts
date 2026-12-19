// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalObjectHandle } from '@openarcanum/original-formats/maps/OriginalObjectPool'

/** Native453410 search ports. Results are physical slot DATA, never a run key,
 * reference capability, cancellation grant or permission to install a spell.
 * The caller separately authenticates its actual pool/content/reference owners. */
export interface OriginalSpellNoStackHost {
  flags(slot: number): number
  target(slot: number): OriginalObjectHandle
  definitionId(slot: number): number
  runId(slot: number): number
  definitionFlags(definitionId: number): number
  parent(slot: number): OriginalObjectHandle
}
function fail(detail: string): never {
  throw Error('Original spell NoStack: ' + detail)
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    fail('signed32 field required')
  return v
}
function unsigned(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 0xffffffff) fail('unsigned32 field required')
  return v
}
function handle(value: unknown): OriginalObjectHandle {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== 2
  )
    fail('exact native handle required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value'))
    fail('handle own-data words required')
  return Object.freeze({ low: unsigned(low.value), high: unsigned(high.value) })
}
const same = (a: OriginalObjectHandle, b: OriginalObjectHandle) => a.low === b.low && a.high === b.high
/** Exact native physical order0..511. Flags&1 selects an active cell even if
 * its action is already End. A direct target match does not read definition
 * flags. Only a NULL stored target reaches the definition.flags&1 parent
 * fallback, and that flag read precedes the definition-ID/exclusion checks.
 * A NULL requested target returns without consulting any pool supplier. */
export function findOriginalSpellNoStack(
  host: OriginalSpellNoStackHost,
  excludedRunId: number,
  definitionId: number,
  target: OriginalObjectHandle,
): number | null {
  signed(excludedRunId)
  signed(definitionId)
  const requested = handle(target)
  if (requested.low === 0 && requested.high === 0) return null
  for (let slot = 0; slot < 512; slot++) {
    if ((unsigned(host.flags(slot)) & 1) === 0) continue
    const current = handle(host.target(slot))
    if (same(current, requested)) {
      if (signed(host.definitionId(slot)) === definitionId && signed(host.runId(slot)) !== excludedRunId) return slot
    } else if (current.low === 0 && current.high === 0) {
      const id = signed(host.definitionId(slot))
      if (
        (unsigned(host.definitionFlags(id)) & 1) !== 0 &&
        id === definitionId &&
        signed(host.runId(slot)) !== excludedRunId &&
        same(handle(host.parent(slot)), requested)
      )
        return slot
    }
  }
  return null
}
