// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalActorGoalHandle } from '../authority/OriginalActorGoalSlots'

export interface OriginalActorCrowdingHost {
  guard<T>(body: () => T): T
  /** Original4407C0 query: the source LOCATION, mask0x18000, list order intact. */
  sameTileCritters(source: OriginalActorGoalHandle): readonly OriginalActorGoalHandle[]
  isDead(actor: OriginalActorGoalHandle): number
  hasHeader12ZeroGoal(actor: OriginalActorGoalHandle): number
  objectType(actor: OriginalActorGoalHandle): number
  legacyNetworkFlags(): number
  pleaseMove(source: OriginalActorGoalHandle, actor: OriginalActorGoalHandle): void
  assertionFailed(): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original actor crowding: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ACTOR_CROWDING' })
}
function integer(value: unknown, low = -0x80000000, high = 0x7fffffff): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < low || value > high)
    fail('native integer required')
  return value
}
function handle(value: OriginalActorGoalHandle): OriginalActorGoalHandle {
  if (!value || typeof value !== 'object' || types.isProxy(value)) fail('numeric handle required')
  return Object.freeze({ low: integer(value.low, 0, 0xffffffff), high: integer(value.high, 0, 0xffffffff) })
}
function effect(value: unknown): void {
  if (types.isPromise(value)) {
    void value.catch(() => {})
    fail('synchronous effect required')
  }
  if (value !== undefined) fail('native effect must return no result')
}
const same = (a: OriginalActorGoalHandle, b: OriginalActorGoalHandle) => a.low === b.low && a.high === b.high
const lower = (a: OriginalActorGoalHandle, b: OriginalActorGoalHandle) =>
  (a.high | 0) < (b.high | 0) || (a.high === b.high && a.low < b.low)

/** Original4364D0 resolves same-tile crowding after an unsuccessful request.
 * It does not clear the source's animation goal. These numeric reads and
 * decisions grant no object access or movement authority to their caller. */
export function resolveOriginalActorCrowding(source: OriginalActorGoalHandle, host: OriginalActorCrowdingHost): void {
  return host.guard(() => {
    const self = handle(source)
    if (self.low === 0 && self.high === 0) {
      effect(host.assertionFailed())
      return
    }
    const input = host.sameTileCritters(self)
    if (!Array.isArray(input) || types.isProxy(input) || input.length > 4096) fail('bounded same-tile list required')
    const rows: OriginalActorGoalHandle[] = []
    for (let i = 0; i < input.length; i++) {
      if (!Object.hasOwn(input, i)) fail('dense same-tile list required')
      rows.push(handle(input[i]!))
    }
    const eligible = (actor: OriginalActorGoalHandle) =>
      integer(host.isDead(actor)) === 0 && integer(host.hasHeader12ZeroGoal(actor)) === 0
    let count = 0
    for (const actor of rows) if (eligible(actor)) count++
    if (count < 2) return
    const npcs: OriginalActorGoalHandle[] = [],
      others: OriginalActorGoalHandle[] = []
    let representative: OriginalActorGoalHandle | null = null,
      npcRepresentative: OriginalActorGoalHandle | null = null
    // The native routine makes a second live eligibility pass. Its temporary
    // linked lists prepend each member, reversing their source query order.
    for (const actor of rows)
      if (eligible(actor)) {
        if (integer(host.objectType(actor)) === 16) {
          npcs.push(actor)
          if (representative === null && (npcRepresentative === null || lower(actor, npcRepresentative)))
            npcRepresentative = actor
        } else {
          others.push(actor)
          if (representative === null || lower(actor, representative)) representative = actor
        }
      }
    representative ??= npcRepresentative
    // Eligibility can change between passes. Native lists then remain empty;
    // no movement request is made with a fabricated representative.
    if (representative === null) return
    for (let i = npcs.length - 1; i >= 0; i--)
      if (!same(representative, npcs[i]!)) effect(host.pleaseMove(representative, npcs[i]!))
    if (others.length > 0 && (integer(host.legacyNetworkFlags(), -0x80000000, 0xffffffff) & 3) === 3) {
      // Preserve the original list+8 start: skip its newest non-NPC member.
      // This does not mean 'skip the representative', which may be another row.
      for (let i = others.length - 2; i >= 0; i--) effect(host.pleaseMove(representative, others[i]!))
    }
  })
}
