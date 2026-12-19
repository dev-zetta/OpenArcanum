// SPDX-License-Identifier: GPL-3.0-or-later
/** Public presentation state, independent of animation and private death goals.
 * Dying may veto default corpse creation despite lethal HP. */
export interface OriginalNpcLifecycle {
  readonly life: 'conscious' | 'unconscious' | 'dead'
  readonly corpseApplied: boolean
  readonly destroyed: boolean
}
export function readOriginalNpcLifecycle(value: unknown): OriginalNpcLifecycle {
  const fail: () => never = () => {
    throw new Error('Invalid authoritative NPC lifecycle')
  }
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== 3
  )
    fail()
  const life = Object.getOwnPropertyDescriptor(value, 'life'),
    corpse = Object.getOwnPropertyDescriptor(value, 'corpseApplied'),
    destroyed = Object.getOwnPropertyDescriptor(value, 'destroyed')
  if (
    !life ||
    !Object.hasOwn(life, 'value') ||
    !corpse ||
    !Object.hasOwn(corpse, 'value') ||
    !destroyed ||
    !Object.hasOwn(destroyed, 'value') ||
    !['conscious', 'unconscious', 'dead'].includes(life.value) ||
    typeof corpse.value !== 'boolean' ||
    typeof destroyed.value !== 'boolean' ||
    (corpse.value && life.value !== 'dead')
  )
    fail()
  return Object.freeze({
    life: life.value as OriginalNpcLifecycle['life'],
    corpseApplied: corpse.value as boolean,
    destroyed: destroyed.value as boolean,
  })
}
