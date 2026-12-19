// SPDX-License-Identifier: GPL-3.0-or-later
/** Original passive request queries. Numeric results grant no actor, common
 * slot, Source read lease, interruption, registration or scheduler permission. */
import {
  findOriginalActorGoalSlot,
  type OriginalActorGoalHandle,
  type OriginalActorGoalSlot,
} from './OriginalActorGoalSlots'
import { readOriginalInitializedActorGoalData, type OriginalInitializedActorGoalData } from './OriginalActorGoalData'
interface Header12 {
  readonly goal: number
  readonly header12: number
}
function fail(detail: string): never {
  throw new Error('Original actor goal request query: ' + detail)
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    fail('DWORD operand required')
  return value
}
/**44E710 scans every eligible physical slot. Only the requested goal's three
 * aliases are considered. It compares up to SIX pairs, but accepts FIVE equal
 * pairs even when pair6 differs. Reading pair6 remains part of native order. */
export function findOriginalActorDuplicateGoal(
  rows: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  data: OriginalInitializedActorGoalData,
  aliases: readonly [number, number, number],
  readRootOperand: (slot: OriginalActorGoalSlot, pair: number) => OriginalActorGoalHandle,
): OriginalActorGoalSlot | null {
  const request = readOriginalInitializedActorGoalData(data)
  if (actor.low === 0 && actor.high === 0) return null
  if (!Array.isArray(aliases) || aliases.length !== 3 || aliases.some(g => !Number.isInteger(g) || g < -1 || g > 86))
    fail('three native aliases required')
  const goals = [request.goalType]
  for (const alias of aliases) {
    if (alias === -1) break
    goals.push(alias)
  }
  let prior = -1
  for (;;) {
    const row = findOriginalActorGoalSlot(rows, actor, prior)
    if (!row) return null
    for (const goal of goals) {
      if (row.rootGoal !== goal) continue
      let equal = 0
      for (let pair = 0; pair < 6; pair++) {
        const root = readRootOperand(row, pair),
          at = 2 + pair * 2
        const low = word(request.knownWords[at]),
          high = word(request.knownWords[at + 1])
        if (low !== word(root.low) || high !== word(root.high)) break
        equal++
      }
      if (equal >= 5) return row
    }
    prior = row.slot
  }
}
/**44E8C0 examines ROOT header+0xC, distinct from423300's header+8. */
export function findOriginalActorHeader12ZeroGoal(
  rows: readonly OriginalActorGoalSlot[],
  actor: OriginalActorGoalHandle,
  metadata: readonly Header12[],
): OriginalActorGoalSlot | null {
  if (actor.low === 0 && actor.high === 0) return null
  let prior = -1
  for (;;) {
    const row = findOriginalActorGoalSlot(rows, actor, prior)
    if (!row) return null
    const header = metadata.find(h => h.goal === row.rootGoal)
    if (!header || !Number.isInteger(header.header12) || header.header12 < -0x80000000 || header.header12 > 0x7fffffff)
      fail('actual root header+0xC required')
    if (header.header12 === 0) return row
    prior = row.slot
  }
}
