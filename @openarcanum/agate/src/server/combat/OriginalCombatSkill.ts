// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { originalCurrentAidAnimation } from '../../shared/entity/OriginalCurrentAid'
import { readOriginalCombatSkillId, type OriginalCombatSkillId } from './OriginalSourceCombatSkill'
import type { OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'
import type { OriginalAttackSkillResult } from './OriginalAttackResolution'

/** Initialized7090/440E0 combat context. Object IDs describe operands only. */
export interface OriginalCombatSkillContext {
  userId: string
  targetId: OriginalCombatObjectId
  weaponId: OriginalCombatObjectId
  targetLocation: OriginalCombatLocation | undefined
  skill: OriginalCombatSkillId
  hitLocation: number | undefined
  flags: number
  difficulty: number
}
export interface OriginalCombatSkillHost {
  guard<T>(body: () => T): T
  processingMode(): number
  chance(context: Readonly<OriginalCombatSkillContext>): number
  training(actor: string, skill: number): number
  objectType(id: OriginalCombatObjectId): number
  intField(id: OriginalCombatObjectId, field: number): number
  location(id: string): OriginalCombatLocation
  effectiveStat(actor: OriginalCombatObjectId, stat: 0 | 5 | 17): number
  skillLevel(actor: string, skill: 4): number
  adjustMagicValue(item: string, actor: string, value: number): number
  weaponMinimumStrength(item: string, actor: string): number
  unconscious(actor: string): boolean
  detectTarget(observer: string, target: string): number
  perceiveTarget(observer: string, target: string): number
  hitLocationPenalty(hitLocation: number): number
  armorClass(actor: string): number
  tileDistance(from: OriginalCombatLocation, to: OriginalCombatLocation): number
  weaponRange(item: string, actor: string, throwing: boolean): number
  ray(actor: string, target: OriginalCombatLocation): Readonly<{ blocker: OriginalCombatObjectId; penalty: number }>
  light(target: OriginalCombatObjectId, location: OriginalCombatLocation | undefined): number
  invertedVision(actor: OriginalCombatObjectId): boolean
  currentItemHitPoints(item: string): number
  maximumItemHitPoints(item: string): number
  foldSpecial(actor: string, special: 3 | 5, value: number): number
  roll(minimum: 1, maximum: 100): number
}
type OriginalDodgeHost = Pick<
  OriginalCombatSkillHost,
  | 'guard'
  | 'processingMode'
  | 'chance'
  | 'training'
  | 'objectType'
  | 'intField'
  | 'unconscious'
  | 'foldSpecial'
  | 'roll'
>

/** A defensive roll supplies only the defender to the shared skill driver. */
export function performOriginalDodge(host: OriginalDodgeHost, userId: string): OriginalAttackSkillResult {
  const unreachable = (): never => fail('Dodge cannot address an attack target, weapon or aim data')
  return performOriginalCombatSkill(
    {
      ...host,
      location: unreachable,
      effectiveStat: unreachable,
      skillLevel: unreachable,
      adjustMagicValue: unreachable,
      weaponMinimumStrength: unreachable,
      detectTarget: unreachable,
      perceiveTarget: unreachable,
      hitLocationPenalty: unreachable,
      armorClass: unreachable,
      tileDistance: unreachable,
      weaponRange: unreachable,
      ray: unreachable,
      light: unreachable,
      invertedVision: unreachable,
      currentItemHitPoints: unreachable,
      maximumItemHitPoints: unreachable,
    },
    {
      userId,
      skill: 1,
      targetId: null,
      weaponId: null,
      targetLocation: undefined,
      hitLocation: undefined,
      flags: 0,
      difficulty: 0,
    },
  )
}
// Original DWORD table5B6F64. These rows cover Bow/Dodge/Melee/Throwing only.
const SKILL_FLAGS = Object.freeze([0x58f, 0xe80, 0x58d, 0x58f])
const signed = (n: unknown): number => {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff) fail('signed32 required')
  return n
}
const word = (n: unknown): number => {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < -0x80000000 || n > 0xffffffff) fail('DWORD required')
  return n >>> 0
}
const add = (a: number, b: number) => (a + b) | 0
const divide = (a: number, b: number) => {
  if (b === 0 || (a === -0x80000000 && b === -1)) fail('native IDIV fault')
  return Math.trunc(a / b) | 0
}
function fail(message: string): never {
  throw Object.assign(new Error('Original combat skill: ' + message), { code: 'UNSUPPORTED_ORIGINAL_COMBAT_SKILL' })
}
function bool(n: unknown): boolean {
  if (typeof n !== 'boolean') fail('boolean result required')
  return n
}
function identity(id: unknown): asserts id is OriginalCombatObjectId {
  if (id !== null && (typeof id !== 'string' || id.length === 0 || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id)))
    fail('bounded object ID required')
}
function location(at: unknown): OriginalCombatLocation {
  if (!at || typeof at !== 'object' || types.isProxy(at)) fail('native LOCATION DATA required')
  const lo = Object.getOwnPropertyDescriptor(at, 'low'),
    hi = Object.getOwnPropertyDescriptor(at, 'high')
  if (!lo || !hi || !Object.hasOwn(lo, 'value') || !Object.hasOwn(hi, 'value')) fail('native LOCATION DATA required')
  return { low: word(lo.value), high: word(hi.value) }
}
function hitLocation(context: Readonly<OriginalCombatSkillContext>): number {
  if (context.hitLocation === undefined) fail('unwritten hit location reached')
  return signed(context.hitLocation)
}
function tier(n: unknown): number {
  const t = signed(n)
  if (t < 0 || t > 3) fail('training0..3 required')
  return t
}
function capture(input: Readonly<OriginalCombatSkillContext>): OriginalCombatSkillContext {
  const keys = ['userId', 'targetId', 'weaponId', 'targetLocation', 'skill', 'hitLocation', 'flags', 'difficulty']
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== keys.length ||
    keys.some(k => !Object.hasOwn(Object.getOwnPropertyDescriptor(input, k) ?? {}, 'value'))
  )
    fail('initialized combat context DATA required')
  identity(input.userId)
  identity(input.targetId)
  identity(input.weaponId)
  if (input.userId === null) fail('actual combat skill user required')
  return {
    ...input,
    skill: readOriginalCombatSkillId(input.skill),
    hitLocation: input.hitLocation === undefined ? undefined : signed(input.hitLocation),
    flags: word(input.flags),
    difficulty: signed(input.difficulty),
    targetLocation: input.targetLocation === undefined ? undefined : location(input.targetLocation),
  }
}

/**004C8430 combat subgraph. Mutates this invocation's diagnostic flags and
 * target LOCATION, never actor/world state. The final return already includes
 * context.difficulty;7160 deliberately adds that original cell again. */
export function originalCombatSkillModifier(
  host: OriginalCombatSkillHost,
  context: OriginalCombatSkillContext,
): number {
  const skill = context.skill,
    table = SKILL_FLAGS[skill]!,
    chance = signed(host.chance(context)),
    training = tier(host.training(context.userId, skill))
  let difficulty = context.difficulty
  if (context.targetId !== null) context.targetLocation = location(host.location(context.targetId))
  if (context.weaponId !== null && signed(host.objectType(context.weaponId)) === 5) {
    let bonus = signed(host.intField(context.weaponId, 0x72))
    if ((context.flags & 0x10000) === 0)
      bonus = add(
        bonus,
        signed(host.adjustMagicValue(context.weaponId, context.userId, signed(host.intField(context.weaponId, 0x73)))),
      )
    difficulty = add(difficulty, -bonus)
    const required = signed(host.weaponMinimumStrength(context.weaponId, context.userId)),
      strength = signed(host.effectiveStat(context.userId, 0)),
      shortage = add(strength, -required)
    if (shortage < 0) {
      context.flags |= 0x40
      difficulty = add(difficulty, Math.imul(shortage, -5))
    }
  }
  const targetType = context.targetId === null ? null : signed(host.objectType(context.targetId))
  if (table & 8 && context.targetId !== null && (targetType === 15 || targetType === 16)) {
    const flags = word(host.intField(context.targetId, 0xda))
    if (flags & 0x40 || bool(host.unconscious(context.targetId))) difficulty = add(difficulty, -50)
    else {
      const animation = originalCurrentAidAnimation(word(host.intField(context.targetId, 1)))
      if (animation === 7 || flags & 0x20) difficulty = add(difficulty, -30)
      else if (flags & 0x1000) difficulty = add(difficulty, -50)
      else {
        const currentType = signed(host.objectType(context.targetId)),
          fighting =
            (currentType === 15 || currentType === 16) && (word(host.intField(context.targetId, 0xda)) & 0x40000) !== 0
        if (
          !fighting &&
          signed(host.detectTarget(context.targetId, context.userId)) !== 0 &&
          signed(host.perceiveTarget(context.targetId, context.userId)) !== 0
        )
          difficulty = add(difficulty, -30)
      }
    }
  }
  if (table & 1 && context.targetId !== null) {
    if (context.flags & 8) difficulty = add(difficulty, -signed(host.hitLocationPenalty(hitLocation(context))))
    if ((context.flags & 0x8000) === 0 || tier(host.training(context.userId, 4)) === 0) {
      const armor = signed(host.armorClass(context.targetId))
      difficulty = add(difficulty, divide(Math.imul(divide(armor, 2), chance), 100))
    }
  }
  if (table & 2) {
    if (!context.targetLocation) fail('ranged target LOCATION unavailable')
    const distance = host.tileDistance(context.targetLocation, location(host.location(context.userId)))
    if (typeof distance !== 'number' || !Number.isSafeInteger(distance) || distance < 0)
      fail('native unsigned tile distance required')
    if (distance > 0x7fffffff) return 1000000
    if (context.weaponId !== null) {
      const range =
        skill === 3 || signed(host.objectType(context.weaponId)) === 5
          ? signed(host.weaponRange(context.weaponId, context.userId, skill === 3))
          : 10
      if (range < distance) {
        difficulty = add(difficulty, 1000000)
        context.flags |= 0x80
      }
    }
    if ((skill !== 0 && skill !== 3) || training < 3) {
      const beyond = add(distance, -divide(signed(host.effectiveStat(context.userId, 5)), 2))
      if (beyond > 0) {
        difficulty = add(difficulty, Math.imul(beyond, 5))
        context.flags |= 0x100
      }
    }
    const ray = host.ray(context.userId, context.targetLocation)
    if (!ray || typeof ray !== 'object' || types.isProxy(ray)) fail('native ray result DATA required')
    const blocker = Object.getOwnPropertyDescriptor(ray, 'blocker'),
      penalty = Object.getOwnPropertyDescriptor(ray, 'penalty')
    if (!blocker || !penalty || !Object.hasOwn(blocker, 'value') || !Object.hasOwn(penalty, 'value'))
      fail('native ray result DATA required')
    identity(blocker.value)
    if (blocker.value !== null) {
      difficulty = add(difficulty, 1000000)
      context.flags |= 0x20000
    } else if (signed(penalty.value) > 0) {
      difficulty = add(difficulty, penalty.value)
      context.flags |= 0x200
    }
  }
  const flags = word(host.intField(context.userId, 0xda))
  if ((flags & 4) === 0 && ((table & 4) !== 0 || (context.flags & 0x4000) !== 0)) {
    // Combat rows0..3 have no prowling/disarm training exemption.
    const target = context.flags & 0x4000 ? context.userId : context.targetId,
      packedLight = word(host.light(target, context.targetLocation))
    let penalty = divide(Math.imul(255 - (packedLight & 255), 30), 255)
    if (flags & 0x400000) penalty = divide(penalty, 4)
    else if (flags & 0x200000) penalty = divide(penalty, 3)
    else if (flags & 0x100000) penalty = divide(penalty, 2)
    else if (flags & 0x80000) penalty = divide(Math.imul(penalty, 3), 4)
    const inverted = bool(host.invertedVision(context.flags & 0x4000 ? context.targetId! : context.userId))
    if (context.flags & 0x4000 ? !inverted : inverted) penalty = add(30, -penalty)
    if (penalty > 0) {
      difficulty = add(difficulty, penalty)
      context.flags |= 0x400
    }
  }
  if (table & 0x80 && flags & 0x80) {
    difficulty = add(difficulty, 30)
    context.flags |= 0x800
  }
  if (table & 0x100) {
    if (flags & 0x200) {
      difficulty = add(difficulty, 50)
      context.flags |= 0x800
    } else if (flags & 0x100) {
      difficulty = add(difficulty, 20)
      context.flags |= 0x800
    }
  }
  if (table & 0x200 && flags & 0x400) {
    difficulty = add(difficulty, 30)
    context.flags |= 0x800
  }
  return difficulty
}

/**004C7160/81A0/82E0 basic combat kernel. Real services own all providers,
 * RNG and transaction rollback; a failed ordinary roll is a processed result. */
export function performOriginalCombatSkill(
  host: OriginalCombatSkillHost,
  input: Readonly<OriginalCombatSkillContext>,
): OriginalAttackSkillResult {
  return host.guard(() => {
    const context = capture(input),
      mode = word(host.processingMode())
    if ((mode & 1) !== 0 && (mode & 2) === 0) return { nativeReturn: 0, flags: context.flags }
    const chance = signed(host.chance(context)),
      training = tier(host.training(context.userId, context.skill)),
      difficulty = add(context.difficulty, originalCombatSkillModifier(host, context)),
      roll = () => {
        const n = signed(host.roll(1, 100))
        if (n < 1 || n > 100) fail('RNG outside requested range')
        return n
      }
    let success = add(roll(), difficulty) <= chance || (context.flags & 0x1000) !== 0
    const secondaryRoll = roll(),
      table = SKILL_FLAGS[context.skill]!
    let secondary = false
    if (success) {
      let threshold = divide(chance, table & 0x400 ? 20 : 2)
      if (context.flags & 8)
        threshold = add(threshold, divide(signed(host.hitLocationPenalty(hitLocation(context))), -5))
      if (
        context.weaponId !== null &&
        signed(host.objectType(context.weaponId)) === 5 &&
        (context.flags & 0x10000) === 0
      )
        threshold = add(
          threshold,
          signed(
            host.adjustMagicValue(context.weaponId, context.userId, signed(host.intField(context.weaponId, 0x82))),
          ),
        )
      if (context.flags & 0x8000) {
        const backstab = signed(host.skillLevel(context.userId, 4)),
          targetLevel = signed(host.effectiveStat(context.targetId, 17))
        threshold = add(threshold, add(Math.imul(backstab, 2), -targetLevel))
        if (tier(host.training(context.userId, 4)) === 3) threshold = add(threshold, 20)
      }
      secondary = secondaryRoll <= signed(host.foldSpecial(context.userId, 3, threshold))
    } else if (context.skill !== 2 || training < 3) {
      const divisor = table & 0x400 ? 7 : 2
      let threshold = divide(add(100, -chance), divisor)
      if (context.weaponId !== null) {
        const current = signed(host.currentItemHitPoints(context.weaponId)),
          maximum = signed(host.maximumItemHitPoints(context.weaponId))
        if (current < maximum)
          threshold = add(threshold, divide(Math.imul(add(maximum, -current), 100), Math.imul(maximum, divisor)))
        if (signed(host.objectType(context.weaponId)) === 5 && (context.flags & 0x10000) === 0)
          threshold = add(
            threshold,
            signed(
              host.adjustMagicValue(context.weaponId, context.userId, signed(host.intField(context.weaponId, 0x85))),
            ),
          )
      }
      secondary = secondaryRoll <= Math.max(2, signed(host.foldSpecial(context.userId, 5, threshold)))
    }
    const userType = signed(host.objectType(context.userId))
    if (userType !== 15 && userType !== 16) fail('actual critter skill user required')
    // No Fate subcase for combat0..3. Dodge still performs its own late checks.
    if (
      context.skill === 1 &&
      (bool(host.unconscious(context.userId)) ||
        (word(host.intField(context.userId, 0x14)) & 0x10000) !== 0 ||
        (word(host.intField(context.userId, 0xda)) & 0x60) !== 0)
    ) {
      success = false
      secondary = false
    }
    context.flags = success ? (context.flags | 1) >>> 0 : (context.flags & ~1) >>> 0
    context.flags = secondary ? (context.flags | 0x10) >>> 0 : (context.flags & ~0x10) >>> 0
    return { nativeReturn: 1, flags: context.flags }
  })
}
