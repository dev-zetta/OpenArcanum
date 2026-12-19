// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Executable ordering of the ordinary NPC Heal10 branch of004C7160.
 * The real host must authenticate NPC16, a living PC64 target, the SAME
 * selected Generic14 healing kit, realtime mode and the initialized context.
 * These ports grant none of those roles. All writes/RNG/hooks must join the
 * caller's actual ScriptDraft; this module does not implement a transaction,
 * Source proof, animation queue, H fee or multiplayer packet. */
export interface OriginalHealSkillContext {
  /** 004C7090 initializes0;0042A2A0 may add2. Other contexts need their own
   * reached branches (Fate, combat, weapons, forced success and so on). */
  readonly flags: 0 | 2
  readonly difficulty: 0
}
export interface OriginalHealSkillLocation {
  readonly x: number
  readonly y: number
}
export interface OriginalHealSkillPorts {
  /** Native004C62E0 CHANCE (reviewed17102=95), not004C5EB0 skill LEVEL20.
   * Called twice, independently, before the first RNG draw. */
  readEffectiveSkill(): number
  readTraining(): number
  readTargetLocation(): OriginalHealSkillLocation
  readTargetType(): number
  readHealerType(): number
  readHealerCritterFlags(): number
  readKitType(): number
  readKitGenericFlags(): number
  readKitUsageBonus(): number
  roll(minimum: number, maximum: number): number
  /** Actual healer Special3 or5 effect fold (004EAB00/004EAB60), even if
   * the reviewed Source roster makes it an empty fold. */
  foldSpecial(id: 3 | 5, value: number): number
  /** 0043D600 is CURRENT HP (max minus damage), not HP damage. */
  readKitCurrentHitPoints(): number
  readKitMaximumHitPoints(): number
  /** Execute the real004B2210-compatible read/initialization boundary on
   * BOTH outcomes. Packet flags and all non-HP healing channels stay0. */
  initializeDamageInfo(): void
  /** Actual004C5EB0 result (0..20), including governing-stat/effect rules. */
  readBaseHealingAmount(): number
  /** Remove the first actual cause7, or report its genuinely empty result.
   * This is unrelated to the native Resting time-event type7. */
  removeFirstCauseSeven(): boolean
  readTargetCritterFlags(): number
  writeTargetCritterFlags(value: number): void
  /** Living PC HP-only004B58C0, including HP setter/Resting/health callback
   * and the realtime004B80E0 return, even if no HP setter is needed. */
  healHitPoints(amount: number): void
  readKitUses(): number
  writeKitUses(value: number): void
  /** Delegate actual ItemLifecycle.destroy/Destroy2. Native exhaustion
   * DOES NOT write0 first; a veto therefore retains the old use count.
   * The real host observes its same-draft result, never selects another kit. */
  destroySelectedKit(): 'destroyed' | 'retained'
}
export type OriginalHealSkillKitResult =
  | { readonly kind: 'uses-written'; readonly before: number; readonly after: number }
  | { readonly kind: 'destroyed' | 'retained'; readonly before: number }
export interface OriginalHealSkillResult {
  readonly processed: true
  readonly success: boolean
  readonly secondary: boolean
  readonly flags: number
  readonly targetLocation: Readonly<OriginalHealSkillLocation>
  readonly healingAmount: number | null
  readonly removedCauseSeven: boolean | null
  readonly kit: OriginalHealSkillKitResult
}
export class OriginalHealSkillError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_HEAL_SKILL'
  constructor(detail: string) {
    super(`Original Heal skill: ${detail}`)
    this.name = 'OriginalHealSkillError'
  }
}
const apply = Reflect.apply,
  freeze = Object.freeze
function fail(detail: string): never {
  throw new OriginalHealSkillError(detail)
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary own-data record required')
  const names = Reflect.ownKeys(value)
  if (names.length !== keys.length || names.some(key => typeof key !== 'string' || !keys.includes(key)))
    fail('unexpected or missing record field')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('accessor fields are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function word(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    fail('signed32 result required')
  return (value as number) | 0
}
function flags(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 0xffffffff)
    fail('unsigned32 flags required')
  return (value as number) >>> 0
}
function divided(numerator: number, denominator: number): number {
  if (denominator === 0 || (numerator === -0x80000000 && denominator === -1)) fail('native IDIV fault')
  return Math.trunc(numerator / denominator) | 0
}
const portNames = freeze([
  'readEffectiveSkill',
  'readTraining',
  'readTargetLocation',
  'readTargetType',
  'readHealerType',
  'readHealerCritterFlags',
  'readKitType',
  'readKitGenericFlags',
  'readKitUsageBonus',
  'roll',
  'foldSpecial',
  'readKitCurrentHitPoints',
  'readKitMaximumHitPoints',
  'initializeDamageInfo',
  'readBaseHealingAmount',
  'removeFirstCauseSeven',
  'readTargetCritterFlags',
  'writeTargetCritterFlags',
  'healHitPoints',
  'readKitUses',
  'writeKitUses',
  'destroySelectedKit',
] as const)

/** No port is cached across operations. Within this invocation only the
 * function identities are captured; every native query/result remains fresh.
 * Throws, including undefined, propagate immediately without later writes.
 * Failure rollback and sticky faults belong to the enclosing real draft. */
export function performOriginalHealSkill(
  input: OriginalHealSkillContext,
  ports: OriginalHealSkillPorts,
): OriginalHealSkillResult {
  const context = record(input, ['flags', 'difficulty'])
  if ((context.flags !== 0 && context.flags !== 2) || context.difficulty !== 0)
    fail('initialized ordinary Heal10 context required')
  const functions = record(ports, portNames)
  for (const name of portNames) {
    const fn = functions[name]
    if (typeof fn !== 'function' || types.isProxy(fn) || types.isAsyncFunction(fn))
      fail('explicit synchronous ports required')
  }
  const call = (name: (typeof portNames)[number], ...args: unknown[]): unknown =>
    apply(functions[name] as Function, undefined, args)
  const integer = (name: (typeof portNames)[number], ...args: unknown[]): number => word(call(name, ...args))
  const nothing = (name: (typeof portNames)[number], ...args: unknown[]): void => {
    if (call(name, ...args) !== undefined) fail('void port returned a value')
  }
  const roll = (minimum: number, maximum: number): number => {
    const value = integer('roll', minimum, maximum)
    if (value < minimum || value > maximum) fail('RNG result outside requested inclusive range')
    return value
  }
  const genericKit = (): void => {
    if (integer('readKitType') !== 14 || (flags(call('readKitGenericFlags')) & 8) === 0)
      fail('same selected Generic healing kit required')
  }
  const skill = integer('readEffectiveSkill'),
    training = integer('readTraining')
  if (training < 0 || training > 3) fail('native training tier0..3 required')
  //004C8430 repeats these calls BEFORE reading target location/healer flags.
  integer('readEffectiveSkill')
  const modifierTraining = integer('readTraining')
  if (modifierTraining < 0 || modifierTraining > 3) fail('native training tier0..3 required')
  const location = record(call('readTargetLocation'), ['x', 'y'])
  const targetLocation = freeze({ x: word(location.x), y: word(location.y) })
  //The early supplementary check in004C8430 precedes its target-type read.
  if (integer('readKitType') !== 14) fail('same selected Generic healing kit required')
  if (integer('readTargetType') !== 15) fail('reviewed Source PC target required')
  const healerFlags = flags(call('readHealerCritterFlags'))
  let resultFlags: number = context.flags,
    difficulty = 0
  // Actual skill10 table word005B6F8C=0x980. It does NOT enable the DA400
  // penalty, distance, light, weapon or contested-target branches.
  if (healerFlags & 0x80) {
    difficulty = (difficulty + 30) | 0
    resultFlags |= 0x800
  }
  if (healerFlags & 0x200) {
    difficulty = (difficulty + 50) | 0
    resultFlags |= 0x800
  } else if (healerFlags & 0x100) {
    difficulty = (difficulty + 20) | 0
    resultFlags |= 0x800
  }
  genericKit()
  difficulty = (difficulty - integer('readKitUsageBonus')) | 0
  const success = ((roll(1, 100) + difficulty) | 0) <= skill
  const secondaryRoll = roll(1, 100)
  let secondary: boolean
  if (success) {
    // Generic14 and initialized context skip weapon/combat critical terms.
    integer('readKitType') === 14 || fail('same selected Generic healing kit required')
    secondary = secondaryRoll <= integer('foldSpecial', 3, divided(skill, 2))
  } else {
    let threshold = divided((100 - skill) | 0, 2)
    const current = integer('readKitCurrentHitPoints'),
      maximum = integer('readKitMaximumHitPoints')
    if (current < maximum)
      threshold = (threshold + divided(Math.imul((maximum - current) | 0, 100), Math.imul(maximum, 2))) | 0
    integer('readKitType') === 14 || fail('same selected Generic healing kit required')
    threshold = integer('foldSpecial', 5, threshold)
    secondary = secondaryRoll <= Math.max(2, threshold)
  }
  //This fresh native type read selects the NPC/no-Fate branch.
  if (integer('readHealerType') !== 16) fail('reviewed NPC healer required')
  //004B2210 is reached even on failure.
  nothing('initializeDamageInfo')
  let healingAmount: number | null = null,
    removedCauseSeven: boolean | null = null
  if (!success) {
    if (secondary && training > 1) secondary = false
  } else {
    healingAmount = integer('readBaseHealingAmount')
    if (healingAmount < 0 || healingAmount > 20) fail('reviewed004C5EB0 amount0..20 required')
    if (training !== 0) healingAmount = divided(Math.imul(healingAmount, 3), 2)
    healingAmount = Math.max(1, healingAmount)
    if (training === 3 || secondary) {
      const removed = call('removeFirstCauseSeven')
      if (typeof removed !== 'boolean') fail('cause7 port must report actual removal or empty result')
      removedCauseSeven = removed
      const before = flags(call('readTargetCritterFlags'))
      const mask = before & 0x80 ? 0x80 : before & 0x200 ? 0x200 : before & 0x100 ? 0x100 : before & 0x400 ? 0x400 : 0
      if (mask) nothing('writeTargetCritterFlags', (before & ~mask) >>> 0)
    } else healingAmount = roll(1, healingAmount)
    nothing('healHitPoints', healingAmount)
  }
  //Fresh reads of the SAME selected kit occur AFTER the HP/failure branch.
  genericKit()
  const before = integer('readKitUses'),
    after = (before - (!success && secondary ? 5 : 1)) | 0
  let kit: OriginalHealSkillKitResult
  if (after < 1) {
    const outcome = call('destroySelectedKit')
    if (outcome !== 'destroyed' && outcome !== 'retained') fail('actual selected-kit destruction outcome required')
    kit = freeze({ kind: outcome, before })
  } else {
    nothing('writeKitUses', after)
    kit = freeze({ kind: 'uses-written', before, after })
  }
  resultFlags = (success ? resultFlags | 1 : resultFlags & ~1) >>> 0
  resultFlags = (secondary ? resultFlags | 0x10 : resultFlags & ~0x10) >>> 0
  return freeze({
    processed: true,
    success,
    secondary,
    flags: resultFlags,
    targetLocation,
    healingAmount,
    removedCauseSeven,
    kit,
  })
}
