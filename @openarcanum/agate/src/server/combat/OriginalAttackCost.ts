// SPDX-License-Identifier: GPL-3.0-or-later
/** Supplied 004B7C30 after the real worn1004/465CF0 queries. Native signed
 * division truncates toward zero. These numbers grant no actor or AP writer. */
export function originalAttackCostFromWeaponSpeed(speed: number): number {
  if (!Number.isInteger(speed) || speed < -0x80000000 || speed > 0x7fffffff)
    throw new Error('Original attack cost requires signed32 weapon speed')
  return speed < 21 ? Math.max(1, 8 - Math.trunc(speed / 3)) : speed < 25 ? 2 : 1
}
