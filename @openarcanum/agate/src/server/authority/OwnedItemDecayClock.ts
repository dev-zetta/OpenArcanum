// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import type { OriginalDateTime } from './OriginalCalendar'

export interface OwnedItemDecayClock {
  readonly identity: string
  dateTime(gameClockMs: number): OriginalDateTime
}
/** Explicit date origin for owned test/module placements. This does not infer
 * the retail campaign's starting date or recover native pending events. */
export function loadOwnedItemDecayClock(raw: unknown): OwnedItemDecayClock | null {
  if (raw === null || raw === undefined) return null
  const own = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
    !!value &&
    typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      return descriptor && Object.hasOwn(descriptor, 'value')
    })
  const integer = (value: unknown, maximum: number): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
  if (
    !own(raw, ['format', 'version', 'profile', 'origin', 'initialProcessCount', 'editor']) ||
    raw.format !== 'openarcanum-item-decay' ||
    raw.version !== 1 ||
    raw.profile !== 'owned-game-time-origin-v1' ||
    raw.initialProcessCount !== 1 ||
    raw.editor !== false ||
    !own(raw.origin, ['days', 'milliseconds']) ||
    !integer(raw.origin.days, 0xffffffff) ||
    !integer(raw.origin.milliseconds, 86399999)
  )
    throw new Error('Invalid owned item-decay clock declaration')
  const days = raw.origin.days,
    milliseconds = raw.origin.milliseconds
  const declaration = {
    format: raw.format,
    version: raw.version,
    profile: raw.profile,
    origin: { days, milliseconds },
    initialProcessCount: 1,
    editor: false,
  }
  return Object.freeze({
    identity: createHash('sha256').update(JSON.stringify(declaration)).digest('hex'),
    dateTime(gameClockMs: number) {
      if (!integer(gameClockMs, Number.MAX_SAFE_INTEGER))
        throw new Error('Item-decay date requires the candidate integer game clock')
      const total = BigInt(days) * 86400000n + BigInt(milliseconds) + BigInt(gameClockMs)
      return Object.freeze({ days: Number((total / 86400000n) & 0xffffffffn), milliseconds: Number(total % 86400000n) })
    },
  })
}
