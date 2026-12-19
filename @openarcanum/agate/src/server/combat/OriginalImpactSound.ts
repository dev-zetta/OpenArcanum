// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId } from './OriginalCombatContext'
export interface OriginalImpactSoundHost {
  guard<T>(body: () => T): T
  intField(id: string, field: 0x21 | 0x14f | 0x1e): number
  worn(target: string, slot: 1006): string | null
  effectiveItemWeight(item: string, attacker: OriginalCombatObjectId): number
  /** Actual41A940 status:0 found, nonzero unavailable. A muted native device
   * returns16, so material fallback still consumes its original RNG calls. */
  lookupSound(sound: number): number
  random(minimum: 0, maximum: 1): number
}
const signed = (value: number) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw Error('Original impact sound requires signed32')
  return value
}
//5BB928, native material0..13 -> impact category. Independent of5BB960's
// pickup/drop table; wood/leather and light/heavy metal are not interchangeable.
const categories = Object.freeze([3, 3, 4, 4, 0, 2, 1, 0, 0, 0, 0, 1, 0, 0])
function category(material: number): number {
  signed(material)
  const value = categories[material]
  if (value === undefined) throw Error('Original impact sound material is outside0..13')
  return value
}
/**4F0BF0 cases4/5/6. Named sound lookup precedes body armor and material
 * fallback; case4 consumes its selection roll even when lookup fails. */
export function originalImpactSound(
  host: OriginalImpactSoundHost,
  item: OriginalCombatObjectId,
  attacker: OriginalCombatObjectId,
  target: OriginalCombatObjectId,
  event: 4 | 5 | 6,
): number {
  return host.guard(() => {
    if (event !== 4 && event !== 5 && event !== 6) throw Error('Original impact sound event4/5/6 required')
    const base = item === null ? 0 : signed(host.intField(item, 0x21))
    if (event === 5) return item === null || base === 0 ? 4010 : (base + 3) | 0
    if (target === null) return -1
    const random = () => {
      const value = signed(host.random(0, 1))
      if (value !== 0 && value !== 1) throw Error('Original impact sound RNG outside0..1')
      return value
    }
    if (base !== 0) {
      let sound = (base + (event === 6 ? 6 : 4)) | 0
      if (event === 4 && random() === 1) sound = (base + 5) | 0
      if (signed(host.lookupSound(sound)) === 0) return sound
    }
    let surface = target
    const type = signed(host.intField(target, 0x14f))
    if (type === 15 || type === 16) {
      const armor = host.worn(target, 1006)
      if (armor !== null) surface = armor
    }
    const destination = category(host.intField(surface, 0x1e))
    let source = item === null ? 0 : category(host.intField(item, 0x1e))
    if (source === 2 && item !== null && signed(host.effectiveItemWeight(item, attacker)) < 2001) source = 1
    return (random() + (source * 5 + 1750) * 4 + destination * 3) | 0
  })
}
