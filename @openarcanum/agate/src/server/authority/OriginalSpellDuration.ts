// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { originalDateTimeAdd, type OriginalDateTime } from './OriginalCalendar'
/** Pure native arithmetic/planning. Results are DATA, never a run key, object
 * capability, timer enrollment or permission to invoke End on a live actor. */
function signed(value: number): void {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw Error('Original spell duration: signed32 required')
}
function unsigned(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff)
    throw Error('Original spell duration: unsigned32 required')
}
/**453FA0/455250/45A950, selected fixed-duration TECHNOLOGY path (stat=-1).
 * Period0 with stat=-1 has no duration branch. Signed source values become
 * native DWORDs; multiplication and the final x8 scale wrap as unsigned32.
 * Technology excludes the college-mastery doubling branch. A missing critter
 * parent/target is represented by null only for this arithmetic input.
 *
 *455250 computes a signed absolute difference and only adjusts when it is
 * NEGATIVE: ordinary aptitude differences therefore leave duration unchanged.
 * Retain even its signed-overflow branch and unsigned DIV fault. */
export function originalFixedTechnologyDurationMilliseconds(
  period: number,
  parentAptitude: number | null,
  targetAptitude: number | null,
): number | null {
  signed(period)
  if (parentAptitude !== null) signed(parentAptitude)
  if (targetAptitude !== null) signed(targetAptitude)
  if (period === 0) return null
  let milliseconds = Math.imul(period, 1000) >>> 0
  if (parentAptitude !== null && targetAptitude !== null && milliseconds !== 0) {
    const difference =
      (parentAptitude > targetAptitude ? parentAptitude - targetAptitude : targetAptitude - parentAptitude) | 0
    if (difference < 0) {
      const divisor = (difference + 100) >>> 0
      if (divisor === 0) throw Error('Original spell duration: native unsigned DIV by zero')
      milliseconds = Math.floor((Math.imul(milliseconds, 100) >>> 0) / divisor)
    }
  }
  return (milliseconds << 3) >>> 0
}
export interface OriginalFixedSpellDurationPlan {
  readonly action: number
  readonly flags: number
  readonly triggerCounter: number
  readonly delayMilliseconds: number
  readonly event: Readonly<{ type: 5; runId: number; mode: 1 }>
}
/**453FA0 marks a zero-counter run End/unresistable BEFORE queuing event5/1.
 * It remains active until that callback dispatches End. Positive counters are
 * decremented without changing the current action. No event's unspecified
 * native fields, absolute clock or run+148 deadline output are invented here.
 * The caller must still own the actual run, shared scheduler and transaction. */
export function planOriginalFixedTechnologyDuration(
  input: Readonly<{
    runId: number
    action: 0 | 3
    flags: number
    triggerCounter: number
    period: number
    parentAptitude: number | null
    targetAptitude: number | null
  }>,
): OriginalFixedSpellDurationPlan | null {
  signed(input.runId)
  signed(input.triggerCounter)
  unsigned(input.flags)
  if (input.runId < 0 || input.runId >= 512 || (input.action !== 0 && input.action !== 3) || (input.flags & 0x10) !== 0)
    throw Error('Original spell duration: reached fixed-duration run required')
  const delay = originalFixedTechnologyDurationMilliseconds(input.period, input.parentAptitude, input.targetAptitude)
  if (delay === null) return null
  const repeating = input.triggerCounter > 0
  return Object.freeze({
    action: repeating ? input.action : 2,
    flags: repeating ? input.flags : (input.flags | 0x10) >>> 0,
    triggerCounter: repeating ? input.triggerCounter - 1 : input.triggerCounter,
    delayMilliseconds: delay,
    event: Object.freeze({ type: 5 as const, runId: input.runId, mode: 1 as const }),
  })
}

/**45B880 passes NULL as the base and run+148 as an OUTPUT.45BA30 chooses the
 * actual type5 game clock;45B8C0 writes its successfully queued deadline back.
 * This arithmetic helper grants neither that clock nor queue/run authority.
 * A wrapped zero delay stays zero, rather than becoming a new1ms interval. */
export function originalSpellScheduledDeadline(now: OriginalDateTime, delayMilliseconds: number): OriginalDateTime {
  unsigned(delayMilliseconds)
  if (
    !now ||
    typeof now !== 'object' ||
    types.isProxy(now) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(now)) ||
    Reflect.ownKeys(now).length !== 2
  )
    throw Error('Original spell deadline: exact clock data required')
  const values: Record<string, number> = Object.create(null)
  for (const key of ['days', 'milliseconds']) {
    const d = Object.getOwnPropertyDescriptor(now, key)
    if (!d || !Object.hasOwn(d, 'value')) throw Error('Original spell deadline: clock accessors are unsupported')
    unsigned(d.value)
    values[key] = d.value
  }
  return originalDateTimeAdd(
    { days: values.days!, milliseconds: values.milliseconds! },
    { days: 0, milliseconds: delayMilliseconds },
  )
}

/**457110 selects a callback before clearing the target list and cancelling
 * this run's type5 events. A rejected processed189 Begin with End components
 * selects action4, so its empty EndCallback cannot remove the old buff. */
export function originalSpellInterruptedAction(
  action: number,
  beginComponents: number,
  endComponents: number,
): 2 | 3 | 4 {
  signed(action)
  signed(beginComponents)
  signed(endComponents)
  if (beginComponents < 0 || endComponents < 0)
    throw Error('Original spell interruption: nonnegative component counts required')
  if (endComponents > 0) return action === 1 ? 2 : 4
  return beginComponents > 0 ? 3 : 2
}
