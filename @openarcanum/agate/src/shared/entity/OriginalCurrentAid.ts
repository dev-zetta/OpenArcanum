// SPDX-License-Identifier: GPL-3.0-or-later
/** Pure 00503E20 /0045D730 arithmetic and reached-read order. This grants no
 * source identity, current animation owner, actor permission or state writer. */
function word(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff)
    throw new RangeError('Original current AID: native unsigned32 word required')
  return value
}
export function originalCurrentAidAnimation(currentAid: number): number {
  const aid = word(currentAid),
    family = aid >>> 28
  return family === 2 || family === 12 || family === 13 ? (aid >>> 6) & 31 : 0
}
/**005040D0 is the weapon selector, unlike503E20's animation selector. The
 * attack update tests styles6/8/10 through this leaf, even for animation20. */
export function originalCurrentAidWeapon(currentAid: number): number {
  const aid = word(currentAid),
    family = aid >>> 28
  return family === 2 || family === 12 || family === 13 ? aid & 15 : 0
}
export function originalIsProne(objectFlags: number, objectType: number, readCurrentAid: () => number): boolean {
  if (word(objectFlags) & 3) return false
  const type = word(objectType)
  if (type !== 15 && type !== 16) return false
  return originalCurrentAidAnimation(readCurrentAid()) === 7
}

/** Exact00502880 family-dependent rotation bits. Physical ART rotation count
 * and effective palette fallback never rewrite this current-AID selector. */
export function originalCurrentAidRotation(currentAid: number): number {
  const aid = word(currentAid),
    family = aid >>> 28
  if ([0, 5, 6, 8, 10, 11].includes(family)) return 0
  return family === 9 || family === 14 ? (aid >>> 9) & 7 : (aid >>> 11) & 7
}

/** Exact00503EA0: race bits are reached only for family2 Critter AIDs. */
export function originalCurrentAidCritterRace(currentAid: number): number {
  const aid = word(currentAid)
  return aid >>> 28 === 2 ? (aid >>> 24) & 7 : 0
}

/** Exact00504030 armor selector. Monster AIDs use three bits; Critters use
 * four. Other families, including UniqueNpc, return0 in the native leaf. */
export function originalCurrentAidArmor(currentAid: number): number {
  const aid = word(currentAid),
    family = aid >>> 28
  return family === 2 ? (aid >>> 20) & 15 : family === 12 ? (aid >>> 20) & 7 : 0
}

/** Native00502930 for Critter, Monster and UniqueNpc families. These families
 * bypass both special wall/scenery repairs and the light bit0 sentinel.
 * Other ART families require their complete native implementation. */
export function withOriginalCritterAidRotation(currentAid: number, rotation: number): number {
  const aid = word(currentAid),
    family = aid >>> 28
  if (family !== 2 && family !== 12 && family !== 13)
    throw new RangeError('Original current AID: supported critter family required')
  if (!Number.isInteger(rotation) || rotation < -0x80000000 || rotation > 0x7fffffff)
    throw new RangeError('Original current AID: native signed rotation required')
  return ((aid & ~0x3800) | ((rotation < 0 ? 7 : rotation >= 8 ? 0 : rotation) << 11)) >>> 0
}

/** 00503F60 through its actual00502710/00503F20 callees. In this executable
 * Critter art_get_num returns0, so the other four adjacent Critter table entries
 * are not indexed by body/race. Monster species selects its full32-entry table. */
const monsterSizes: readonly number[] = Object.freeze([
  0, 0, 1, 2, 1, 1, 1, 1, 2, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 2, 2, 2, 1, 1, 1,
])
export function originalCurrentAidSize(currentAid: number): number {
  const aid = word(currentAid)
  return aid >>> 28 === 12 ? monsterSizes[(aid >>> 23) & 31]! : 1
}
/** Detached00503E50 result. The caller owns its reached range diagnostic and
 * any actual installation. Negative signed values retain native shift/OR
 * behavior; only values above25 take the diagnostic/reset branch. */
export function originalCurrentAidAnimationChange(
  currentAid: number,
  animation: number,
): Readonly<{ aid: number; rangeExceeded: boolean }> {
  const aid = word(currentAid),
    family = aid >>> 28
  if (family !== 2 && family !== 12 && family !== 13) return Object.freeze({ aid, rangeExceeded: false })
  if (!Number.isInteger(animation) || animation < -0x80000000 || animation > 0x7fffffff)
    throw new RangeError('Original current AID: native signed animation required')
  const rangeExceeded = animation > 25,
    value = rangeExceeded ? 0 : animation
  return Object.freeze({ aid: ((aid & 0xfffff83f) | (value << 6)) >>> 0, rangeExceeded })
}
