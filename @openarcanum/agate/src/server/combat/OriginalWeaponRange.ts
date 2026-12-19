// SPDX-License-Identifier: GPL-3.0-or-later
import { originalItemAdjustedMagicValue, type OriginalItemValueHost } from './OriginalArmorClass'

export interface OriginalWeaponRangeHost extends OriginalItemValueHost {
  objectType(): number
  field(field: 0x79 | 0x7a): number
}
/**465E30: weapon type, magic range,461590 adjustment, then base range.
 * Signed addition wraps. Nonweapons return1 without reading item fields. */
export function originalWeaponRange(host: OriginalWeaponRangeHost): number {
  if (host.objectType() !== 5) return 1
  const adjustment = originalItemAdjustedMagicValue(host, host.field(0x7a))
  return (host.field(0x79) + adjustment) | 0
}
export interface OriginalThrownRangeHost {
  strength(): number
  throwingTraining(): number
  effectiveItemWeight(): number
}
/**4622A0: training>=expert adds half ST*50 before native signed divisions.
 * The host must supply461370's effective weight, including item aptitude. */
export function originalThrownRange(host: OriginalThrownRangeHost): number {
  let distance = Math.imul(host.strength(), 50)
  if (host.throwingTraining() > 1) distance = (distance + Math.trunc(distance / 2)) | 0
  const weight = Math.max(1, Math.trunc(host.effectiveItemWeight() / 10))
  return Math.max(1, Math.trunc(Math.trunc(distance / weight) / 5))
}
