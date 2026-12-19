// SPDX-License-Identifier: GPL-3.0-or-later
import type { CharacterBasicTrainingTier } from '../../shared/character/CharacterSkills'

export interface LockState {
  readonly targetId: string
  readonly difficulty: number // 0..100
  readonly keyId: number | null
  locked: boolean
  jammed: boolean
}

export function attemptLockpick(options: {
  readonly lock: LockState
  readonly hasLockpicks: boolean
  readonly pickLocksSkillRank: number
  readonly pickLocksTrainingTier: CharacterBasicTrainingTier
  readonly keyringKeyIds?: readonly number[]
  readonly viaUnlockingCantrip?: boolean
  readonly roll0to99: number
}): {
  readonly unlocked: boolean
  readonly jammedNow: boolean
  readonly method: 'key' | 'spell' | 'lockpick' | 'failed'
} {
  if (!options.lock.locked) return Object.freeze({ unlocked: true, jammedNow: false, method: 'key' })
  if (options.lock.keyId !== null && options.keyringKeyIds?.includes(options.lock.keyId)) {
    options.lock.locked = false
    options.lock.jammed = false
    return Object.freeze({ unlocked: true, jammedNow: false, method: 'key' })
  }
  if (options.viaUnlockingCantrip) {
    options.lock.locked = false
    options.lock.jammed = false
    return Object.freeze({ unlocked: true, jammedNow: false, method: 'spell' })
  }
  if (options.lock.jammed) {
    throw Object.assign(new Error('This lock is jammed and requires a matching key or magick'), { code: 'LOCK_JAMMED' })
  }
  if (!options.hasLockpicks) {
    throw Object.assign(new Error('Lockpicks are required to pick this lock'), { code: 'LOCKPICKS_REQUIRED' })
  }
  const chance =
    options.pickLocksTrainingTier >= 3
      ? 95
      : Math.max(
          5,
          Math.min(
            95,
            25 + options.pickLocksSkillRank * 4 + options.pickLocksTrainingTier * 10 - options.lock.difficulty,
          ),
        )
  if (options.roll0to99 < chance) {
    options.lock.locked = false
    return Object.freeze({ unlocked: true, jammedNow: false, method: 'lockpick' })
  }
  const jammedNow = options.pickLocksTrainingTier < 2 && options.roll0to99 >= 85
  if (jammedNow) options.lock.jammed = true
  return Object.freeze({ unlocked: false, jammedNow, method: 'failed' })
}

export function evaluateProwlingDetection(options: {
  readonly prowlingSkillRank: number
  readonly prowlingTrainingTier: CharacterBasicTrainingTier
  readonly lightLevel: number // 0..100
  readonly armorNoisePenalty: number
  readonly moving: boolean
  readonly observerPerception: number
  readonly unstealthedFollowerNearby: boolean
  readonly roll0to99: number
}): { readonly hidden: boolean; readonly exposedByFollower: boolean } {
  if (options.unstealthedFollowerNearby) {
    return Object.freeze({ hidden: false, exposedByFollower: true })
  }
  const lightPenalty = options.prowlingTrainingTier >= 1 ? 0 : Math.floor(options.lightLevel / 3)
  const movePenalty = options.moving && options.prowlingTrainingTier < 2 ? 15 : 0
  const hideChance = Math.max(
    5,
    Math.min(
      95,
      30 +
        options.prowlingSkillRank * 4 +
        options.prowlingTrainingTier * 8 -
        lightPenalty -
        movePenalty -
        options.armorNoisePenalty -
        options.observerPerception * 2,
    ),
  )
  return Object.freeze({ hidden: options.roll0to99 < hideChance, exposedByFollower: false })
}

export function evaluateBackstab(options: {
  readonly attackerHiddenOrFlanking: boolean
  readonly weaponClass: 'dagger' | 'sword' | 'axe' | 'blunt' | 'ranged'
  readonly backstabSkillRank: number
  readonly backstabTrainingTier: CharacterBasicTrainingTier
}): { readonly eligible: boolean; readonly damageMultiplier: number } {
  if (!options.attackerHiddenOrFlanking) return Object.freeze({ eligible: false, damageMultiplier: 1 })
  const weaponAllowed =
    options.weaponClass === 'dagger' ||
    (options.backstabTrainingTier >= 2 && (options.weaponClass === 'sword' || options.weaponClass === 'axe'))
  if (!weaponAllowed) return Object.freeze({ eligible: false, damageMultiplier: 1 })
  const mult = 1.5 + options.backstabSkillRank * 0.05 + options.backstabTrainingTier * 0.25
  return Object.freeze({ eligible: true, damageMultiplier: Number(mult.toFixed(2)) })
}

export function attemptPickpocketOrPlant(options: {
  readonly action: 'steal' | 'plant'
  readonly itemWeightStone: number
  readonly itemEquipped: boolean
  readonly itemIsArmor: boolean
  readonly pickPocketSkillRank: number
  readonly pickPocketTrainingTier: CharacterBasicTrainingTier
  readonly targetPerception: number
  readonly roll0to99: number
}): { readonly succeeded: boolean; readonly caught: boolean; readonly reactionDelta: number } {
  if (options.action === 'steal' && options.itemEquipped) {
    if (options.itemIsArmor || options.pickPocketTrainingTier < 2) {
      throw Object.assign(new Error('Cannot pickpocket that equipped item'), { code: 'CANNOT_STEAL_EQUIPPED' })
    }
  }
  const weightPenalty = options.pickPocketTrainingTier >= 1 ? 0 : Math.floor(options.itemWeightStone / 10)
  const equippedPenalty = options.itemEquipped ? 25 : 0
  const chance = Math.max(
    5,
    Math.min(
      95,
      25 +
        options.pickPocketSkillRank * 4 +
        options.pickPocketTrainingTier * 10 -
        weightPenalty -
        equippedPenalty -
        options.targetPerception * 2,
    ),
  )
  if (options.roll0to99 < chance) {
    return Object.freeze({ succeeded: true, caught: false, reactionDelta: 0 })
  }
  const caught = options.pickPocketTrainingTier < 3
  return Object.freeze({ succeeded: false, caught, reactionDelta: caught ? -40 : 0 })
}

export interface ServerTrapRecord {
  readonly trapId: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly kind: 'mechanical' | 'magickal'
  readonly difficulty: number
  readonly damage: number
  armed: boolean
  readonly spottedByActors: Set<string>
}

/**
 * Authoritative hidden trap manager (F19). Never discloses unspotted traps
 * to unaware clients; mechanical disarm refuses magickal traps (Dispel required).
 */
export default class TrapRegistry {
  readonly #traps = new Map<string, ServerTrapRecord>()

  registerTrap(trap: Omit<ServerTrapRecord, 'armed' | 'spottedByActors'>): void {
    this.#traps.set(trap.trapId, { ...trap, armed: true, spottedByActors: new Set() })
  }

  /** Strictly filters visible traps for a given client actorId (zero unspotted leaks). */
  visibleTrapsForActor(
    actorId: string,
    mapId: string,
  ): readonly {
    readonly trapId: string
    readonly location: readonly [number, number]
    readonly kind: 'mechanical' | 'magickal'
    readonly armed: boolean
  }[] {
    const visible: {
      readonly trapId: string
      readonly location: readonly [number, number]
      readonly kind: 'mechanical' | 'magickal'
      readonly armed: boolean
    }[] = []
    for (const trap of this.#traps.values()) {
      if (trap.mapId !== mapId || !trap.spottedByActors.has(actorId)) continue
      visible.push(Object.freeze({ trapId: trap.trapId, location: trap.location, kind: trap.kind, armed: trap.armed }))
    }
    return Object.freeze(visible)
  }

  attemptSpotTrap(
    actorId: string,
    trapId: string,
    spotTrapSkillRank: number,
    spotTrapTrainingTier: CharacterBasicTrainingTier,
    roll0to99: number,
  ): boolean {
    const trap = this.#traps.get(trapId)
    if (!trap || !trap.armed) return false
    if (trap.kind === 'magickal' && spotTrapTrainingTier < 2) return false
    const chance =
      spotTrapTrainingTier >= 3
        ? 100
        : Math.max(5, Math.min(95, 25 + spotTrapSkillRank * 4 + spotTrapTrainingTier * 10 - trap.difficulty))
    if (roll0to99 < chance) {
      trap.spottedByActors.add(actorId)
      return true
    }
    return false
  }

  attemptDisarmTrap(options: {
    readonly actorId: string
    readonly trapId: string
    readonly disarmSkillRank: number
    readonly disarmTrainingTier: CharacterBasicTrainingTier
    readonly viaDispelMagick?: boolean
    readonly roll0to99: number
  }): {
    readonly disarmed: boolean
    readonly triggered: boolean
    readonly damageDealt: number
    readonly salvagedComponents: boolean
  } {
    const trap = this.#traps.get(options.trapId)
    if (!trap || !trap.armed) throw Object.assign(new Error('Trap is not armed'), { code: 'TRAP_NOT_ARMED' })
    if (!trap.spottedByActors.has(options.actorId) && !options.viaDispelMagick) {
      throw Object.assign(new Error('Cannot disarm an undetected trap'), { code: 'TRAP_UNDETECTED' })
    }
    if (trap.kind === 'magickal' && !options.viaDispelMagick && options.disarmTrainingTier < 3) {
      throw Object.assign(new Error('Magickal traps require Disperse Magick or Master Disarm Traps'), {
        code: 'MAGICKAL_TRAP_REQUIRES_DISPEL',
      })
    }
    if (options.viaDispelMagick) {
      trap.armed = false
      return Object.freeze({ disarmed: true, triggered: false, damageDealt: 0, salvagedComponents: false })
    }
    const chance = Math.max(
      5,
      Math.min(95, 25 + options.disarmSkillRank * 4 + options.disarmTrainingTier * 10 - trap.difficulty),
    )
    if (options.roll0to99 < chance) {
      trap.armed = false
      return Object.freeze({
        disarmed: true,
        triggered: false,
        damageDealt: 0,
        salvagedComponents: options.disarmTrainingTier >= 1,
      })
    }
    if (options.disarmTrainingTier >= 2) {
      return Object.freeze({ disarmed: false, triggered: false, damageDealt: 0, salvagedComponents: false })
    }
    trap.armed = false
    return Object.freeze({ disarmed: false, triggered: true, damageDealt: trap.damage, salvagedComponents: false })
  }
}
