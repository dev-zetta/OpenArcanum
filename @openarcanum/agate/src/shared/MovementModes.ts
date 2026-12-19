// SPDX-License-Identifier: GPL-3.0-or-later
/** Public request capability, separate from the authoritative active gait. */
export type MovementMode = 'walk' | 'run'
export type MovementModes = readonly ['walk', 'run']
export interface MovementModeState {
  readonly modes: MovementModes | null
  readonly selected: MovementMode
}

/** Exact optional snapshot extension. Absence preserves legacy Walk requests. */
export function readSnapshotMovementModes(snapshot: object): MovementModes | undefined {
  const field = Object.getOwnPropertyDescriptor(snapshot, 'movementModes')
  if (!field) {
    if ('movementModes' in snapshot) throw new Error('Authoritative movement modes must be own data')
    return undefined
  }
  if (!Object.hasOwn(field, 'value') || !Array.isArray(field.value))
    throw new Error('Invalid authoritative movement modes')
  const value = field.value,
    keys = Reflect.ownKeys(value),
    first = Object.getOwnPropertyDescriptor(value, '0'),
    second = Object.getOwnPropertyDescriptor(value, '1')
  if (
    value.length !== 2 ||
    keys.length !== 3 ||
    !keys.includes('length') ||
    !first ||
    !second ||
    !Object.hasOwn(first, 'value') ||
    !Object.hasOwn(second, 'value') ||
    first.value !== 'walk' ||
    second.value !== 'run'
  )
    throw new Error('Invalid authoritative movement modes')
  return Object.freeze(['walk', 'run'] as const)
}
