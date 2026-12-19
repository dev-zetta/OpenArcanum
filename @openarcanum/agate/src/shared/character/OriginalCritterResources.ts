// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
/** Detached arithmetic from original 004EA6C0, 0043D5A0/630/690 and
 * 0045D670. These functions grant no source membership, actor permission,
 * mutable resource state, effect parsing or resource-write side effects.
 * Callers supply already effective ST/CN/WP/level, after their own genuine
 * source/current-stat review. Native invalid-memory and IDIV faults are not
 * reproduced: this bounded ordinary-data interface rejects them explicitly. */
export interface OriginalResourceEffectChange {
  readonly id: number
  /** 0 add, 1 multiply, 2 divide, 3 lower bound, 4 upper bound, 5 percent.
   * The native unsigned switch ignores every other signed32 word. */
  readonly operator: number
  readonly value: number
}
export interface OriginalResourceEffect {
  readonly cause: number
  readonly changes: readonly OriginalResourceEffectChange[]
}
export interface OriginalResourceEffectOptions {
  readonly ignoreInnate?: boolean
}
export interface OriginalResourceStatContext {
  readonly background: 0
  readonly poisonLevel: 0
}
export interface OriginalHitPointMaximum {
  readonly points: number
  readonly adjustment: number
  readonly level: number
  readonly strength: number
  readonly willpower: number
  readonly specialEffects: readonly OriginalResourceEffect[]
}
export interface OriginalFatigueMaximum {
  readonly points: number
  readonly adjustment: number
  readonly level: number
  readonly constitution: number
  readonly willpower: number
  readonly specialEffects: readonly OriginalResourceEffect[]
}
/** Only the effective stats reached by resource maxima are admitted here.
 * Other stats have additional native branches and remain outside this kernel. */
export type OriginalResourceStatId = 0 | 2 | 6 | 17
export class OriginalCritterResourcesError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_CRITTER_RESOURCES'
  constructor(detail: string) {
    super(`Original critter resources: ${detail}`)
    this.name = 'OriginalCritterResourcesError'
  }
}
function fail(detail: string): never {
  throw new OriginalCritterResourcesError(detail)
}
const word = (value: unknown): number => {
  if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > 0x7fffffff)
    fail('signed32 word required')
  return (value as number) | 0
}
function data(value: unknown, keys: readonly string[], optional?: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || types.isProxy(value)) fail('ordinary own-data record required')
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) fail('ordinary own-data record required')
  const names = Reflect.ownKeys(value)
  const nameCount = names.length
  if (nameCount < keys.length || nameCount > keys.length + (optional ? optional.length : 0))
    fail('unexpected or missing record field')
  const result: Record<string, unknown> = Object.create(null)
  let requiredSeen = 0
  for (let i = 0; i < nameCount; i++) {
    const key = names[i]
    if (typeof key !== 'string') fail('unexpected or missing record field')
    const isRequired = keys.includes(key)
    if (!isRequired && (!optional || !optional.includes(key))) fail('unexpected or missing record field')
    if (isRequired) requiredSeen++
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('accessor fields are unsupported')
    result[key] = descriptor.value
  }
  if (requiredSeen !== keys.length) fail('unexpected or missing record field')
  return result
}
function list(value: unknown, maximum: number): readonly unknown[] {
  if (types.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    fail('ordinary dense array required')
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!Number.isInteger(length) || length < 0 || length > maximum || Reflect.ownKeys(value).length !== length + 1)
    fail('array limit, hole or extra field')
  const result = new Array<unknown>(length)
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('array index must be own data')
    result[index] = descriptor.value
  }
  return result
}
const EFFECT_KEYS = ['cause', 'changes'] as const
const CHANGE_KEYS = ['id', 'operator', 'value'] as const
function effects(value: unknown): readonly OriginalResourceEffect[] {
  const rawEffects = list(value, 400)
  const out = new Array<OriginalResourceEffect>(rawEffects.length)
  for (let i = 0; i < rawEffects.length; i++) {
    const row = data(rawEffects[i], EFFECT_KEYS),
      cause = word(row.cause)
    const rawChanges = list(row.changes, 7)
    const changes = new Array<OriginalResourceEffectChange>(rawChanges.length)
    for (let j = 0; j < rawChanges.length; j++) {
      const change = data(rawChanges[j], CHANGE_KEYS)
      changes[j] = { id: word(change.id), operator: word(change.operator), value: word(change.value) }
    }
    out[i] = { cause, changes }
  }
  return out
}
const add = (a: number, b: number): number => (a + b) | 0
const multiply = (a: number, b: number): number => Math.imul(a, b)
function divide(value: number, divisor: number): number {
  if (divisor === 0 || (value === -0x80000000 && divisor === -1)) fail('native IDIV would fault')
  return Math.trunc(value / divisor) | 0
}
function fold(value: number, id: number, rows: readonly OriginalResourceEffect[], ignoreInnate: boolean): number {
  let adds = 0,
    multiplies = 1,
    divides = 1,
    lower = -1,
    upper = -1,
    percents = 0
  for (let i = 0; i < rows.length; i++) {
    const effect = rows[i]!,
      cause = effect.cause
    if (ignoreInnate && (cause === 0 || cause === 1 || cause === 2 || cause === 9)) continue
    const changes = effect.changes
    for (let j = 0; j < changes.length; j++) {
      const change = changes[j]!
      if (change.id !== id) continue
      switch (change.operator) {
        case 0:
          adds = add(adds, change.value)
          break
        case 1:
          multiplies = multiply(multiplies, change.value)
          break
        case 2:
          divides = multiply(divides, change.value)
          break
        case 3:
          if (lower === -1 || lower < change.value) lower = change.value
          break
        case 4:
          if (upper === -1 || change.value < upper) upper = change.value
          break
        case 5:
          percents = add(percents, change.value)
          break
      }
    }
  }
  // The native fold collects each operation family first. It does not execute
  // operations sequentially in the authored row order. Every IMUL/ADD wraps.
  if (percents !== 0) value = divide(multiply(add(percents, 100), value), 100)
  if (multiplies !== 1) value = multiply(multiplies, value)
  if (divides !== 1) value = divide(value, divides)
  if (adds !== 0) value = add(value, adds)
  if (lower !== -1 && value < lower) value = lower
  if (upper !== -1 && upper < value) value = upper
  return value
}
const EMPTY_KEYS: readonly string[] = []
const IGNORE_INNATE_KEYS = ['ignoreInnate'] as const
const STAT_CONTEXT_KEYS = ['background', 'poisonLevel'] as const
const HP_KEYS = ['points', 'adjustment', 'level', 'strength', 'willpower', 'specialEffects'] as const
const FATIGUE_KEYS = ['points', 'adjustment', 'level', 'constitution', 'willpower', 'specialEffects'] as const
/** 004EA6C0: preserve repeated effects and the -1 bound sentinel. Unknown
 * operator words are no-ops; malformed input and unsafe native faults reject. */
export function foldOriginalResourceEffects(
  value: number,
  id: number,
  input: readonly OriginalResourceEffect[],
  options?: OriginalResourceEffectOptions,
): number {
  const capturedValue = word(value),
    capturedId = word(id),
    rows = effects(input)
  let ignoreInnate = false
  if (options !== undefined) {
    const settings = data(options, EMPTY_KEYS, IGNORE_INNATE_KEYS)
    if (settings.ignoreInnate !== undefined && typeof settings.ignoreInnate !== 'boolean')
      fail('explicit boolean innate policy required')
    ignoreInnate = settings.ignoreInnate === true
  }
  return fold(capturedValue, capturedId, rows, ignoreInnate)
}
/** Stat8:4B0740 derives500*effective ST;4B0490 folds effects, then clamps
 * against the original5B5194/5B5204 tables (300..10000). No stat authority. */
export function originalCarryCapacity(strength: number, input: readonly OriginalResourceEffect[]): number {
  const value = word(strength)
  if (value < 1 || value > 26) fail('effective original Strength1..26 required')
  return Math.max(300, Math.min(10000, foldOriginalResourceEffects(Math.imul(value, 500), 8, input)))
}
/** 004B0490/4EA690/4B0FC0/4B0FD0 selected path. These four stats have no
 * extra-background branch except ST/WP background66..68, whose absence the
 * caller must prove. The explicit ordinary context rejects every nonzero
 * background/poison value rather than skipping their unmodeled terms. This
 * function folds supplied effects and applies exact native race/min/max caps;
 * it does not claim a complete effective-stat getter. */
export function effectiveOriginalResourceStat(
  raw: number,
  statId: OriginalResourceStatId,
  race: number,
  input: readonly OriginalResourceEffect[],
  context: OriginalResourceStatContext,
): number {
  const value = word(raw),
    id = word(statId),
    raceId = word(race),
    rows = effects(input)
  const ordinary = data(context, STAT_CONTEXT_KEYS)
  if (ordinary.background !== 0 || ordinary.poisonLevel !== 0)
    fail('nonzero background or poison requires its native stat delegates')
  if (id !== 0 && id !== 2 && id !== 6 && id !== 17) fail('stat is outside the resource maximum closure')
  let maximum = id === 17 ? 51 : 20
  if (id === 0 || id === 2) {
    if (raceId === 1 || raceId === 6) maximum = 21
    else if (raceId === 10) maximum = 22
    else if (id === 0 && raceId === 7) maximum = 24
    else if (id === 0 && raceId === 9) maximum = 26
  }
  if (id === 6) {
    if (raceId === 2 || raceId === 8) maximum = 21
    else if (raceId === 4) maximum = 22
  }
  return Math.max(id === 17 ? 0 : 1, Math.min(maximum, fold(value, id, rows, false)))
}
/** Critter branch only: effective WP + 4 + 2*(effective LV+ST), then
 * 4*HP_PTS + HP_ADJ and the special maxhps fold. No positivity clamp. */
export function originalMaximumHitPoints(input: OriginalHitPointMaximum): number {
  const row = data(input, HP_KEYS)
  const points = word(row.points),
    adjustment = word(row.adjustment),
    level = word(row.level),
    strength = word(row.strength),
    willpower = word(row.willpower),
    rows = effects(row.specialEffects)
  const derived = add(add(willpower, 4), multiply(add(level, strength), 2))
  return fold(add(add(multiply(points, 4), adjustment), derived), 0, rows, false)
}
/** Critter branch only: 4*FT_PTS + FT_ADJ + 4 + 2*(effective LV+CN)
 * + effective WP, then the special maxfatigue fold. No positivity clamp. */
export function originalMaximumFatigue(input: OriginalFatigueMaximum): number {
  const row = data(input, FATIGUE_KEYS)
  const points = word(row.points),
    adjustment = word(row.adjustment),
    level = word(row.level),
    constitution = word(row.constitution),
    willpower = word(row.willpower),
    rows = effects(row.specialEffects)
  const base = add(add(add(multiply(points, 4), adjustment), 4), multiply(add(level, constitution), 2))
  return fold(add(base, willpower), 1, rows, false)
}
/** 0043D600/0045D700: signed32 subtraction, including negative resources. */
export function originalCurrentResource(maximum: number, damage: number): number {
  return add(word(maximum), -word(damage))
}
