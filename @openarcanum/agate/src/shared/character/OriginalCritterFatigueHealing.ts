// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { planOriginalCritterHpHealing } from './OriginalCritterHpHealing'
import { originalCurrentResource } from './OriginalCritterResources'

export interface OriginalCritterFatigueHealingInput {
  readonly damage: number
  readonly healing: number
  readonly maximum: number
}
/** Detached arithmetic from4B58C0/4B5D83. It grants no actor, setter,
 * recovery event or434DE0 wake capability. The real caller owns life/status,
 *45D5A0's notification/queue and the subsequent current-FT wake test. */
export function planOriginalCritterFatigueHealing(input: OriginalCritterFatigueHealingInput) {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== 3
  )
    throw Error('Original fatigue healing: exact own-data input required')
  const row: Record<string, number> = Object.create(null)
  for (const key of ['damage', 'healing', 'maximum']) {
    const field = Object.getOwnPropertyDescriptor(input, key)
    if (
      !field ||
      !Object.hasOwn(field, 'value') ||
      !Number.isInteger(field.value) ||
      field.value < -0x80000000 ||
      field.value > 0x7fffffff
    )
      throw Error('Original fatigue healing: signed32 own-data fields required')
    row[key] = field.value
  }
  // Both native branches use amount>0/damage!=0, signed32 SUB, then JNS/clamp0.
  const subtraction = planOriginalCritterHpHealing({ damage: row.damage!, healing: row.healing! }),
    currentBefore = originalCurrentResource(row.maximum!, subtraction.damageBefore),
    currentAfter = originalCurrentResource(row.maximum!, subtraction.damageAfter)
  return Object.freeze({
    damageBefore: subtraction.damageBefore,
    healing: subtraction.healing,
    maximum: row.maximum!,
    subtractedDamage: subtraction.subtractedDamage,
    damageAfter: subtraction.damageAfter,
    writeRequired: subtraction.writeRequired,
    currentBefore,
    currentAfter,
    requestRecovery: subtraction.writeRequired && subtraction.damageAfter > 0,
    // The caller must run the genuine wake owner AFTER the setter/queue, not
    // infer wake from damage reaching zero or cancel an existing type8 event.
    wakeRequired: subtraction.writeRequired && currentBefore < 1 && currentAfter > 0,
  })
}
