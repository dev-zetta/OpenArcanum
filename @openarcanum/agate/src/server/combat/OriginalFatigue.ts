// SPDX-License-Identifier: GPL-3.0-or-later
import {
  foldOriginalResourceEffects,
  type OriginalResourceEffect,
} from '../../shared/character/OriginalCritterResources'
import type { ScriptFatigueEvent } from '../../shared/scripting/ScriptApi'

export const ORIGINAL_FATIGUE_RECOVERY_DELAY_MS = 80000
export interface OriginalFatigueQueueEntry {
  readonly dueMs: number
  readonly event: Readonly<ScriptFatigueEvent>
}
const signed = (n: number) => {
  if (!Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff) throw Error('Original fatigue requires signed32')
  return n
}
/**4B0740 stat12,4EA690 and native5B5194/5B5204 bounds1..6. */
export function originalFatigueHealRate(constitution: number, effects: readonly OriginalResourceEffect[]): number {
  const base = Math.trunc(((signed(constitution) + 1) | 0) / 3) | 0
  return Math.max(1, Math.min(6, foldOriginalResourceEffects(base, 12, effects)))
}
/**45E610 recovery subtype0.45A820 subtracts saved DWORD seconds before an
 * arithmetic shift by3 and signed division by10. IMUL/subtraction wrap. */
export function originalFatigueRecovery(
  damage: number,
  healRate: number,
  nowSeconds: number,
  scheduledAtSeconds: number,
): Readonly<{ writeRequired: boolean; damageAfter: number; intervals: number }> {
  signed(damage)
  signed(healRate)
  signed(nowSeconds)
  signed(scheduledAtSeconds)
  const intervals = Math.max(1, Math.trunc((((nowSeconds - scheduledAtSeconds) | 0) >> 3) / 10))
  if (damage <= 0) return Object.freeze({ writeRequired: false, damageAfter: damage, intervals })
  const after = (damage - Math.imul(healRate, intervals)) | 0
  return Object.freeze({ writeRequired: true, damageAfter: after < 0 ? 0 : after, intervals })
}
/** Detached consistency check only. Callers authenticate their actual Engine,
 * Resource and Calendar owners before supplying these queue projections. */
export function validateOriginalFatigueQueue(
  rows: readonly OriginalFatigueQueueEntry[],
  fatigued: boolean,
  secondsAt: (clockMs: number) => number,
  holderId = '0',
): void {
  if (typeof holderId !== 'string' || !holderId.length || rows.length > 1 || (fatigued && rows.length !== 1))
    throw Error('Original fatigue requires one saved recovery event per injured actor')
  for (const row of rows) {
    const event = row.event
    if (
      event.kind !== 'original-fatigue' ||
      event.nativeType !== 8 ||
      event.holderId !== holderId ||
      event.subtype !== 0 ||
      !Number.isSafeInteger(row.dueMs) ||
      row.dueMs < ORIGINAL_FATIGUE_RECOVERY_DELAY_MS ||
      signed(event.scheduledAtSeconds) !== secondsAt(row.dueMs - ORIGINAL_FATIGUE_RECOVERY_DELAY_MS)
    )
      throw Error('Original fatigue event timestamp/deadline differs from its Calendar')
  }
}
