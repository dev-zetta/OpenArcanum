// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalCombatObjectId } from './OriginalCombatContext'
/** Numeric465D80/465CA0/4F0BF0 attack selectors. The caller owns Source,
 * selected item/actor and transaction; these helpers grant no inventory access. */
export interface OriginalAttackItemHost {
  guard<T>(body: () => T): T
  intField(id: string, field: 0x14f | 0x70 | 0x60 | 0x79 | 0x7d | 0x21): number
}
const signed = (v: number) => {
  if (!Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    throw Error('Original attack item requires signed32 field')
  return v
}
const identity = (id: OriginalCombatObjectId) => {
  if (id !== null && (typeof id !== 'string' || !id || id.length > 2048))
    throw Error('Original attack item identity required')
  return id
}
export function originalAttackAmmoType(host: OriginalAttackItemHost, id: OriginalCombatObjectId): number {
  return host.guard(() => {
    identity(id)
    return id === null || signed(host.intField(id, 0x14f)) !== 5 ? 10000 : signed(host.intField(id, 0x7d))
  })
}
export function originalAttackWeaponSkill(host: OriginalAttackItemHost, id: OriginalCombatObjectId): number {
  return host.guard(() => {
    identity(id)
    if (id === null) return 2
    if (signed(host.intField(id, 0x14f)) !== 5 || (signed(host.intField(id, 0x70)) & 0x40) !== 0) return 3
    const complexity = signed(host.intField(id, 0x60)),
      ammo = originalAttackAmmoType(host, id)
    if ((-complexity | 0) > 0 && signed(host.intField(id, 0x79)) > 2 && (ammo === 1 || ammo === 3 || ammo === 2))
      return 13
    return ammo === 0 ? 0 : 2
  })
}
/**4F0BF0 cases2/3. Lookup still occurs with a muted playback device. Other
 * events have different material/RNG/availability semantics and are separate. */
export function originalAttackReleaseSound(
  host: OriginalAttackItemHost,
  id: OriginalCombatObjectId,
  event: 2 | 3,
): number {
  return host.guard(() => {
    identity(id)
    if (event !== 2 && event !== 3) throw Error('Original release sound event required')
    const base = id === null ? 0 : signed(host.intField(id, 0x21))
    return base === 0 ? -1 : event === 2 ? base : (base + 7) | 0
  })
}
/**461700 returns before actor stat16 for non-technological items. */
export function originalAttackItemFailureChance(
  host: OriginalAttackItemHost,
  id: string,
  actor: string,
  aptitude: (actor: string) => number,
): number {
  return host.guard(() => {
    identity(id)
    identity(actor)
    const complexity = signed(host.intField(id, 0x60))
    if (complexity >= 0) return 0
    const type = signed(host.intField(actor, 0x14f))
    if (type !== 15 && type !== 16) return 0
    const value = signed(aptitude(actor))
    return value < 1 ? 0 : Math.trunc(-Math.imul(value, complexity) / 100) | 0
  })
}

/**461620 queries both critter aptitudes even for zero item complexity. */
export function originalAttackInterferenceChance(
  host: OriginalAttackItemHost,
  id: string,
  actor: string,
  target: string,
  aptitude: (actor: string) => number,
): number {
  return host.guard(() => {
    identity(id)
    identity(actor)
    identity(target)
    const complexity = signed(host.intField(id, 0x60)),
      type = signed(host.intField(actor, 0x14f))
    if (type !== 15 && type !== 16) return 0
    const source = signed(aptitude(actor)),
      targetType = signed(host.intField(target, 0x14f))
    if (targetType !== 15 && targetType !== 16) return 0
    const destination = signed(aptitude(target))
    if (complexity > 0 && destination < 0)
      return source < 0 ? -destination | 0 : Math.trunc(-Math.imul((100 - source) | 0, destination) / 100) | 0
    if (complexity < 0 && destination > 0)
      return source > 0 ? destination : Math.trunc(Math.imul((source + 100) | 0, destination) / 100) | 0
    return 0
  })
}
