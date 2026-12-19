// SPDX-License-Identifier: GPL-3.0-or-later
/** Numeric43D5A0/43D600 weapon branch. The host supplies actual current,
 * authoritative fields and owns their lifetime/rollback; no defaults or writes. */
export interface OriginalWeaponConditionHost {
  guard<T>(body: () => T): T
  intField(itemId: string, field: 0x14f | 0x1b | 0x1c | 0x1d): number
}
function fail(): never {
  throw Object.assign(new Error('Original weapon condition requires actual signed32 Weapon fields'), {
    code: 'UNSUPPORTED_ORIGINAL_WEAPON_CONDITION',
  })
}
function field(host: OriginalWeaponConditionHost, id: string, key: 0x14f | 0x1b | 0x1c | 0x1d): number {
  const value = host.intField(id, key)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail()
  return value
}
function maximum(host: OriginalWeaponConditionHost, id: string): number {
  if (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id)) fail()
  //43D690 tests type before HP_PTS;43D5A0 rereads type after HP_ADJ.
  if (field(host, id, 0x14f) !== 5) fail()
  const points = field(host, id, 0x1b),
    adjustment = field(host, id, 0x1c)
  if (field(host, id, 0x14f) !== 5) fail()
  return (points + adjustment) | 0
}
export function originalMaximumWeaponHitPoints(host: OriginalWeaponConditionHost, id: string): number {
  return host.guard(() => maximum(host, id))
}
export function originalCurrentWeaponHitPoints(host: OriginalWeaponConditionHost, id: string): number {
  return host.guard(() => {
    const max = maximum(host, id)
    return (max - field(host, id, 0x1d)) | 0
  })
}
