// SPDX-License-Identifier: GPL-3.0-or-later
/** SCR133 -> 502930 for the admitted Critter/Monster/UniqueNpc families.
 * Other ART families have different fields and must use their own handlers. */
export function originalNpcScriptRotation(currentAid: number, requested: number): number {
  if (
    !Number.isInteger(currentAid) ||
    currentAid < 0 ||
    currentAid > 0xffffffff ||
    ![2, 12, 13].includes(currentAid >>> 28)
  )
    throw Error('Original NPC rotation requires a Critter, Monster or UniqueNpc DWORD')
  if (!Number.isInteger(requested) || requested < -0x80000000 || requested > 0x7fffffff)
    throw Error('Original NPC rotation requires a signed32 direction')
  const direction = requested < 0 ? 7 : requested >= 8 ? 0 : requested
  return ((currentAid & ~0x3800) | (direction << 11)) >>> 0
}
