// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatContext, OriginalCombatObjectId } from './OriginalCombatContext'
export interface OriginalHitEffectsHost {
  guard<T>(body: () => T): T
  objectType(id: string): number
  weaponEffect(context: OriginalCombatContext, source: OriginalCombatObjectId, target: string, component: 3): number
  zeroDamageEffect(target: string, context: OriginalCombatContext): void
  damageEffect(target: string, kind: number, unused: 0, context: OriginalCombatContext): void
}
/**4B6930. Largest of Normal/Poison/Electrical/Fire selects1..4; ties retain
 * the earliest channel. Fatigue never chooses this effect. Even all-zero
 * ordinary damage returns1 and reaches the zero-damage spell-effect query. */
export function originalHitEffects(host: OriginalHitEffectsHost, context: OriginalCombatContext): number {
  return host.guard(() => {
    if (context.targetId === null) return 0
    const type = host.objectType(context.targetId)
    if ((type !== 15 && type !== 16) || (context.flags & 2) === 0) return 0
    let kind = 6,
      largest = 0
    if ((context.flags & 4) === 0) {
      kind = 1
      for (let index = 0; index < 4; index++) {
        const value = context.damage[index]!
        if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
          throw Error('Original hit effect requires signed32 damage')
        if (value > largest) {
          largest = value
          kind = index + 1
        }
      }
    }
    const effect = host.weaponEffect(context, context.weaponId, context.targetId, 3)
    if (!Number.isInteger(effect)) throw Error('Original hit effect requires native weapon effect result')
    if (effect === 0) {
      if (largest < 1) host.zeroDamageEffect(context.targetId, context)
      else if ((context.flags & 0x80) === 0) host.damageEffect(context.targetId, kind, 0, context)
    }
    return kind
  })
}
