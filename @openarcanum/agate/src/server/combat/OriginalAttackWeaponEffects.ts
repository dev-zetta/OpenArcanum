// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatContext } from './OriginalCombatContext'
export interface OriginalWeaponEyeCandyHost {
  guard<T>(body: () => T): T
  objectType(object: OriginalCombatObjectId): number
  equippedWeapon(object: OriginalCombatObjectId, slot: 1004): OriginalCombatObjectId
  basicPrototype(weapon: OriginalCombatObjectId): number
  currentAid(object: OriginalCombatObjectId): number
  artRotation(aid: number): number
  effect(target: OriginalCombatObjectId, index: number, rotation: number, component: number): number
  assertion(line: 0x4498 | 0x4499): never
}
type WeaponEffectContext = Readonly<Pick<OriginalCombatContext, 'flags' | 'weaponId'>>
function contextField(context: WeaponEffectContext, key: 'flags' | 'weaponId'): unknown {
  if (!context || typeof context !== 'object' || types.isProxy(context))
    throw new Error('Original weapon effect needs combat-context DATA')
  const field = Object.getOwnPropertyDescriptor(context, key)
  if (!field || !Object.hasOwn(field, 'value')) throw new Error('Original weapon effect needs own combat-context DATA')
  return field.value
}
/**4377C0, including the40000 combat-context weapon override used after release.
 * This numeric driver grants no actor, weapon, effect or Source permission. */
export function startOriginalAttackWeaponEyeCandy(
  source: OriginalCombatObjectId,
  target: OriginalCombatObjectId,
  component: number,
  host: OriginalWeaponEyeCandyHost,
  context: WeaponEffectContext | null = null,
): 0 | 1 {
  const result = host.guard(() => {
    if (!Number.isInteger(component)) throw new Error('Original weapon effect component must be an integer')
    if (component < 0) host.assertion(0x4498)
    if (component > 4) host.assertion(0x4499)
    if (source === null) return 0
    const type = host.objectType(source)
    if (!Number.isInteger(type)) throw new Error('Original weapon effect needs a synchronous object type')
    let weapon: OriginalCombatObjectId
    if (type === 15 || type === 16) {
      let override = false
      if (context !== null) {
        const flags = contextField(context, 'flags')
        if (typeof flags !== 'number' || !Number.isInteger(flags) || flags < -0x80000000 || flags > 0xffffffff)
          throw new Error('Original weapon effect needs native combat flags')
        override = (flags & 0x40000) !== 0
      }
      if (override) {
        const selected = contextField(context!, 'weaponId')
        if (
          selected !== null &&
          (typeof selected !== 'string' || !selected || selected.length > 2048 || /[\x00-\x1f\x7f]/.test(selected))
        )
          throw new Error('Original weapon effect needs a retained weapon identity')
        weapon = selected
        if (weapon === null) return 0
        const selectedType = host.objectType(weapon)
        if (!Number.isInteger(selectedType)) throw new Error('Original weapon effect needs a synchronous weapon type')
        if (selectedType !== 5) return 0
      } else weapon = host.equippedWeapon(source, 1004)
    } else weapon = type === 5 ? source : null
    if (weapon === null) return 0
    const aid = host.currentAid(source),
      basic = host.basicPrototype(weapon)
    if (
      !Number.isInteger(aid) ||
      aid < 0 ||
      aid > 0xffffffff ||
      !Number.isInteger(basic) ||
      basic < -0x80000000 ||
      basic > 0x7fffffff
    )
      throw new Error('Original weapon effect needs native integer operands')
    const index = (Math.imul((basic - 6029) | 0, 5) + component) | 0,
      rotation = host.artRotation(aid)
    if (!Number.isInteger(rotation) || rotation < 0 || rotation > 7)
      throw new Error('Original weapon effect needs synchronous rotation')
    const effect = host.effect(target, index, rotation, component)
    if (!Number.isInteger(effect)) throw new Error('Original weapon effect needs synchronous native result')
    if (effect === 0) return 0
    if (component === 3)
      throw Object.assign(new Error('Original secondary weapon impact requires its complete effect owner'), {
        code: 'UNSUPPORTED_ORIGINAL_WEAPON_SECONDARY_EFFECT',
      })
    return 1 as const
  })
  if (types.isPromise(result)) {
    void result.catch(() => {})
    throw new Error('Original weapon effect guard must finish synchronously')
  }
  if (result !== 0 && result !== 1) throw new Error('Original weapon effect result must be native boolean')
  return result
}
