// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptRestingEvent } from '../../shared/scripting/ScriptApi'

export const ORIGINAL_RESTING_DELAY_MS = 3600000
function word(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw Error('Original Resting requires signed32 words')
  return value | 0
}
/**45EA00/45E910. Unlike type8, elapsed seconds are NOT shifted by3.
 * The event counts at least one hour; native IMUL and SUB wrap before clamp. */
export function originalRestingRecovery(
  hpDamage: number,
  fatigueDamage: number,
  healRate: number,
  now: number,
  scheduledAt: number,
): Readonly<{ hours: number; healthDamage: number; fatigueDamage: number; writeHp: boolean; writeFatigue: boolean }> {
  const hp = word(hpDamage),
    ft = word(fatigueDamage),
    rate = word(healRate),
    elapsed = (word(now) - word(scheduledAt)) | 0
  if (hp < 0 || ft < 0 || rate < 1 || rate > 6)
    throw Error('Original Resting requires nonnegative injuries and actual HealRate1..6')
  const hours = Math.max(1, Math.trunc(elapsed / 3600)),
    healing = Math.imul(rate, hours)
  return Object.freeze({
    hours,
    healthDamage: hp > 0 ? Math.max(0, (hp - healing) | 0) : hp,
    fatigueDamage: ft > 0 ? Math.max(0, (ft - Math.imul(healing, 3)) | 0) : ft,
    writeHp: hp > 0,
    writeFatigue: ft > 0,
  })
}
export function validateOriginalRestingQueue(
  rows: readonly Readonly<{ dueMs: number; event: Readonly<ScriptRestingEvent> }>[],
  injured: boolean,
  secondsAt: (clock: number) => number,
  holderId: string,
): void {
  if (rows.length > 1 || (injured && rows.length !== 1))
    throw Error('Original Resting requires one recovery event per injured actor')
  for (const row of rows) {
    const at = row.dueMs - ORIGINAL_RESTING_DELAY_MS
    if (
      !Number.isSafeInteger(at) ||
      at < 0 ||
      row.event.kind !== 'original-resting' ||
      row.event.nativeType !== 7 ||
      row.event.holderId !== holderId ||
      word(row.event.scheduledAtSeconds) !== word(secondsAt(at))
    )
      throw Error('Original Resting recovery timer/calendar differs')
  }
}
