// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Detached plans for the living-critter, HP-only branch of 004B58C0 and
 * 0043D530. The caller must separately establish the actual critter, life,
 * authority and HP-only packet (flags0/type0, no fatigue/poison healing).
 * Ordinary input data grants none of those permissions. Native multiplayer
 * gates/packets, mutable damage, callbacks, timers and combat visuals are not
 * executed here. Each returned intent still requires its genuine host. */
export interface OriginalCritterHpHealingInput {
  readonly damage: number
  readonly healing: number
}
export type OriginalCritterHpHealingIntent =
  | { readonly kind: 'write-hit-point-damage'; readonly field: 0x1d; readonly value: number }
  /** 0045EAB0 must be reached in this position. This is an attempt, not a
   * promise that an event was added: its native guards/coalescing and the
   * eventual Resting7 handler remain the consuming service's responsibility. */
  | { readonly kind: 'request-resting-schedule' }
  /** 004EE1D0 reaches 00460240 before its optional network packet. A modern
   * transaction must provide the health invalidation, including headless use;
   * this intent does not assert that any native widget callback is installed. */
  | { readonly kind: 'write-health-callback'; readonly required: true }
  /** 004B80E0 is reached even when the HP setter was skipped. Realtime returns
   * immediately; turnbased requires the reaction/flags/combat-visual host. The
   * current mode cannot be inferred from these scalar healing inputs. */
  | {
      readonly kind: 'heal-reaction-tail'
      readonly realtime: 'return'
      readonly turnbased: 'requires-reaction-and-combat-visual-host'
    }
export interface OriginalCritterHpHealingPlan {
  readonly damageBefore: number
  readonly healing: number
  /** Null means the native amount/damage gate skipped SUB and the setter. */
  readonly subtractedDamage: number | null
  readonly damageAfter: number
  readonly writeRequired: boolean
  readonly intents: readonly OriginalCritterHpHealingIntent[]
}
export class OriginalCritterHpHealingError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_CRITTER_HP_HEALING'
  constructor(detail: string) {
    super(`Original critter HP healing: ${detail}`)
    this.name = 'OriginalCritterHpHealingError'
  }
}
function fail(detail: string): never {
  throw new OriginalCritterHpHealingError(detail)
}
function inputData(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary own-data input required')
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 2 || !Object.hasOwn(value, 'damage') || !Object.hasOwn(value, 'healing'))
    fail('only damage and healing fields are admitted')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of ['damage', 'healing']) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('accessor input is unsupported')
    result[key] = descriptor.value
  }
  return result
}
function word(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    fail('signed32 word required')
  return (value as number) | 0
}
/** Native 004B5D50: amount>0 and existing damage!=0 gate the setter. SUB wraps
 * to signed32 before JNS/clamp0; this is intentionally not mathematical
 * saturating subtraction. 0043D530 writes first, requests Resting only for
 * positive remaining damage, then notifies health. No existing event is
 * cancelled by this selected branch. The reaction tail is always retained. */
export function planOriginalCritterHpHealing(input: OriginalCritterHpHealingInput): OriginalCritterHpHealingPlan {
  const row = inputData(input),
    damageBefore = word(row.damage),
    healing = word(row.healing)
  const writeRequired = healing > 0 && damageBefore !== 0
  const subtractedDamage = writeRequired ? (damageBefore - healing) | 0 : null
  const damageAfter = subtractedDamage === null ? damageBefore : Math.max(0, subtractedDamage)
  const intents: OriginalCritterHpHealingIntent[] = []
  if (writeRequired) {
    intents.push(Object.freeze({ kind: 'write-hit-point-damage', field: 0x1d, value: damageAfter }))
    if (damageAfter > 0) intents.push(Object.freeze({ kind: 'request-resting-schedule' }))
    intents.push(Object.freeze({ kind: 'write-health-callback', required: true }))
  }
  intents.push(
    Object.freeze({
      kind: 'heal-reaction-tail',
      realtime: 'return',
      turnbased: 'requires-reaction-and-combat-visual-host',
    }),
  )
  return Object.freeze({
    damageBefore,
    healing,
    subtractedDamage,
    damageAfter,
    writeRequired,
    intents: Object.freeze(intents),
  })
}
