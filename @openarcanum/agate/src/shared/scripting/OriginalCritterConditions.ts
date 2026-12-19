// SPDX-License-Identifier: GPL-3.0-or-later
/** Primary0045D8D0: null handles are dead; present handles use native current
 * HP (effective maximum minus HP_DAMAGE), rather than modern combat labels. */
export function originalCritterIsDead(currentHp: number | null): boolean {
  if (currentHp === null) return true
  if (!Number.isSafeInteger(currentHp) || currentHp < -0x80000000 || currentHp > 0x7fffffff)
    throw new Error('Invalid original current HP')
  return currentHp < 1
}

/** Primary004451B0 case25 ->004AF210 ->004AAB00. CRITTER_FLAGS Fleeing
 * (bit4) takes precedence over Surrendered (bit14); only NPCs qualify. */
export function originalNpcHasSurrendered(nativeType: number, critterFlags: number): boolean {
  if (
    !Number.isInteger(nativeType) ||
    nativeType < 0 ||
    nativeType > 17 ||
    !Number.isInteger(critterFlags) ||
    critterFlags < -0x80000000 ||
    critterFlags > 0xffffffff
  )
    throw new Error('Invalid original critter condition fields')
  const word = critterFlags >>> 0
  return nativeType === 16 && (word & 0x10) === 0 && (word & 0x4000) !== 0
}

/** Literal45D800 and45D790 providers. The caller owns the actor/draft and
 * canonical signed current resources; labels such as combatLife are not
 * substitutes for the native HP/fatigue predicates. */
export interface OriginalCritterLivenessHost<Actor> {
  guard<T>(body: () => T): T
  objectFlags(actor: Actor | null): number
  objectType(actor: Actor): number
  critterFlags(actor: Actor): number
  spellFlags(actor: Actor): number
  currentHp(actor: Actor): number
  currentFatigue(actor: Actor): number
}
function livenessWord(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    throw new Error('Invalid native liveness word')
  return value >>> 0
}
function livenessCurrent(value: number): number {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw new Error('Invalid native current resource')
  return value
}
function unconscious<Actor>(
  actor: Actor | null,
  host: Pick<OriginalCritterLivenessHost<Actor>, 'objectType' | 'critterFlags' | 'currentFatigue'>,
): boolean {
  if (actor === null) return true
  // Native rereads TYPE only when the first value is not PC15.
  if (livenessWord(host.objectType(actor)) !== 15 && livenessWord(host.objectType(actor)) !== 16) return true
  if ((livenessWord(host.critterFlags(actor)) & 4) !== 0) return false
  return livenessCurrent(host.currentFatigue(actor)) < 1
}
export function originalCritterIsUnconscious<Actor>(
  actor: Actor | null,
  host: Pick<OriginalCritterLivenessHost<Actor>, 'guard' | 'objectType' | 'critterFlags' | 'currentFatigue'>,
): boolean {
  return host.guard(() => unconscious(actor, host))
}
/**45D870 is sleeping, not fatigue-based45D800 unconsciousness. */
export function originalCritterIsSleeping<Actor>(
  actor: Actor | null,
  host: Pick<OriginalCritterLivenessHost<Actor>, 'guard' | 'objectType' | 'critterFlags'>,
): boolean {
  return host.guard(() => {
    if (actor === null) return false
    if (livenessWord(host.objectType(actor)) !== 15 && livenessWord(host.objectType(actor)) !== 16) return false
    return (livenessWord(host.critterFlags(actor)) & 0x1000) !== 0
  })
}
export function originalCritterCanAct<Actor>(actor: Actor | null, host: OriginalCritterLivenessHost<Actor>): 0 | 1 {
  return host.guard(() => {
    if ((livenessWord(host.objectFlags(actor)) & 3) !== 0) return 0
    if (originalCritterIsDead(actor === null ? null : livenessCurrent(host.currentHp(actor)))) return 0
    if (unconscious(actor, host)) return 0
    if ((livenessWord(host.critterFlags(actor!)) & 0x60) !== 0) return 0
    return (livenessWord(host.spellFlags(actor!)) & 0x10000) !== 0 ? 0 : 1
  })
}

export interface OriginalCritterVisionHost<Actor> {
  guard<T>(body: () => T): T
  objectType(actor: Actor): number
  pcBackground(actor: Actor): number
  critterFlags2(actor: Actor): number
}
/** Primary4C2690: only PCs have the native background field101. NPCs and
 * null/noncritter handles return0 without consulting a background provider. */
function visionBackground<Actor>(actor: Actor, host: OriginalCritterVisionHost<Actor>): number {
  return livenessWord(host.objectType(actor)) === 15 ? livenessCurrent(host.pcBackground(actor)) : 0
}
/** Primary45FB90: background78 or current CRITTER_FLAGS2.DarkSight800.
 * Keep4C2690's distinct TYPE reread and the background-first short circuit. */
export function originalCritterHasInvertedVision<Actor>(
  actor: Actor | null,
  host: OriginalCritterVisionHost<Actor>,
): boolean {
  return host.guard(() => {
    if (actor === null) return false
    const type = livenessWord(host.objectType(actor))
    if (type !== 15 && type !== 16) return false
    if (visionBackground(actor, host) === 78) return true
    return (livenessWord(host.critterFlags2(actor)) & 0x800) !== 0
  })
}
