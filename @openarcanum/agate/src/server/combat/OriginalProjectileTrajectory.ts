// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatLocation } from './OriginalCombatContext'

export type OriginalX87Precision = 24 | 53 | 64
export interface OriginalProjectileProjection {
  readonly mode: number
  readonly scale: number
  readonly originX: OriginalCombatLocation
  readonly originY: OriginalCombatLocation
}
const zero = Object.freeze({ low: 0, high: 0 })
export const ORIGINAL_PROJECTILE_ISOMETRIC_PROJECTION: OriginalProjectileProjection = Object.freeze({
  mode: 0,
  scale: 40,
  originX: zero,
  originY: zero,
})
/** Deterministic headless policy. It is independent of a legacy renderer's
 * mutable hardware FPU control word; the other verified precisions remain
 * available explicitly to original numeric callers. */
export const ORIGINAL_PROJECTILE_SERVER_NUMERICS = Object.freeze({
  profile: 'original-isometric-projectile-x87-p53-v1' as const,
  precision: 53 as const,
  projection: ORIGINAL_PROJECTILE_ISOMETRIC_PROJECTION,
})
const descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  own = Object.hasOwn,
  isProxy = types.isProxy,
  keys = Reflect.ownKeys,
  signed64 = BigInt.asIntN,
  apply = Reflect.apply,
  bigIntString = BigInt.prototype.toString
function fail(detail: string): never {
  throw Object.assign(new Error('Original projectile trajectory: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_PROJECTILE_TRAJECTORY',
  })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
function record(input: unknown, fields: readonly string[]): Record<string, unknown> {
  check(input && typeof input === 'object' && !isProxy(input), 'plain trajectory DATA required')
  const p = prototype(input)
  check(p === null || p === Object.prototype, 'plain trajectory prototype required')
  const actual = keys(input)
  check(actual.length === fields.length, 'trajectory fields differ')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of fields) {
    const d = descriptor(input, key)
    check(d && own(d, 'value'), 'trajectory field must be own DATA: ' + key)
    result[key] = d.value
  }
  return result
}
function uint(v: unknown): number {
  check(
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff,
    'unsigned native location word required',
  )
  return v
}
function location(input: OriginalCombatLocation): OriginalCombatLocation {
  const d = record(input, ['low', 'high'])
  return { low: uint(d.low), high: uint(d.high) }
}
function long(input: OriginalCombatLocation): bigint {
  const p = location(input)
  return signed64(64, BigInt(p.low) | (BigInt(p.high) << 32n))
}

// 256 fractional bits bound the series error far below an x87 significand.
// No host atan2, host FPU mode, floating-point division or process state enters
// the angular calculation. Integer projections preserve native signed64 wrap.
const FRACTION_BITS = 256n,
  ONE = 1n << FRACTION_BITS
function atanSeries(z: bigint): bigint {
  const square = (z * z) / ONE
  let power = z,
    total = z
  for (let term = 1n; term < 512n; term++) {
    power = -((power * square) / ONE)
    const contribution = power / (2n * term + 1n)
    if (contribution === 0n) return total
    total += contribution
  }
  return fail('bounded arctangent series did not converge')
}
const PI = 16n * atanSeries(ONE / 5n) - 4n * atanSeries(ONE / 239n)
function smallAtan(numerator: bigint, denominator: bigint): bigint {
  if (numerator === 0n) return 0n
  return numerator * 2n > denominator
    ? PI / 4n + atanSeries(((numerator - denominator) * ONE) / (numerator + denominator))
    : atanSeries((numerator * ONE) / denominator)
}
function atan2Fixed(y: bigint, x: bigint): bigint {
  if (x === 0n && y === 0n) return 0n
  const ay = y < 0n ? -y : y,
    ax = x < 0n ? -x : x
  let angle = ay > ax ? PI / 2n - smallAtan(ax, ay) : smallAtan(ay, ax)
  if (x < 0n) angle = PI - angle
  return y < 0n ? -angle : angle
}
/** Round-to-nearest/ties-even at the original x87 precision after EACH
 * arithmetic instruction. FPATAN itself supplies a64-bit significand. */
function roundBinary(value: bigint, precision: OriginalX87Precision): bigint {
  const negative = value < 0n
  if (negative) value = -value
  if (value === 0n) return 0n
  const bits = (apply(bigIntString, value, [2]) as string).length,
    shift = BigInt(bits - precision)
  if (shift <= 0n) return negative ? -value : value
  let significand = value >> shift
  const remainder = value - (significand << shift),
    half = 1n << (shift - 1n)
  if (remainder > half || (remainder === half && (significand & 1n) !== 0n)) significand++
  const rounded = significand << shift
  return negative ? -rounded : rounded
}
function originalDouble(bits: bigint): bigint {
  const exponent = Number((bits >> 52n) & 2047n) - 1023 - 52,
    significand = (bits & 0xfffffffffffffn) | (1n << 52n),
    shift = BigInt(exponent) + FRACTION_BITS
  return shift >= 0n ? significand << shift : significand >> -shift
}
// Exact original binary64 bytes596098/596088. They differ from substituting
// Math.PI*2 and1/(Math.PI*2), including at ordinary direction boundaries.
const ORIGINAL_TWO_PI = originalDouble(0x401921fb54442d11n),
  ORIGINAL_INVERSE_TWO_PI = originalDouble(0x3fc45f306dc9c889n)

/**4B6A00 +4B8680. Numeric DATA only: no Source/object/goal/transaction grant.
 * Equal input locations return0 before reading otherwise-unused projection
 * or precision, including when an alternate projection collapses other points. */
export function originalProjectileTrajectoryDirection(
  from: OriginalCombatLocation,
  to: OriginalCombatLocation,
  projection: OriginalProjectileProjection = ORIGINAL_PROJECTILE_ISOMETRIC_PROJECTION,
  precision: OriginalX87Precision = 53,
): number {
  const start = location(from),
    target = location(to)
  if (start.low === target.low && start.high === target.high) return 0
  check(precision === 24 || precision === 53 || precision === 64, 'x87 precision24/53/64 required')
  const p = record(projection, ['mode', 'scale', 'originX', 'originY']),
    mode = uint(p.mode),
    scale = p.scale
  check(
    typeof scale === 'number' && Number.isInteger(scale) && scale >= -0x80000000 && scale <= 0x7fffffff,
    'signed native projection scale required',
  )
  const originX = long(p.originX as OriginalCombatLocation),
    originY = long(p.originY as OriginalCombatLocation),
    step = BigInt(scale),
    project = (at: OriginalCombatLocation): readonly [bigint, bigint] =>
      mode !== 0
        ? [signed64(64, originX - BigInt(at.low) * step), signed64(64, originY + BigInt(at.high) * step)]
        : [
            signed64(64, (BigInt(at.high) - BigInt(at.low) - 1n) * 40n + originX),
            signed64(64, (BigInt(at.high) + BigInt(at.low)) * 20n + originY),
          ],
    a = project(start),
    b = project(target),
    dx = signed64(64, b[0] - a[0]),
    dy = signed64(64, b[1] - a[1])
  let angle = roundBinary(atan2Fixed(dy, dx), 64)
  if (angle < 0n) angle = roundBinary(angle + ORIGINAL_TWO_PI, precision)
  angle = roundBinary(angle * 32n, precision)
  angle = roundBinary((angle * ORIGINAL_INVERSE_TWO_PI) / ONE, precision)
  let direction = Number(angle / ONE) //original ftol switches truncation, preserving PC
  if (direction < 0 || direction > 31) direction = 0
  return (direction + 8) % 32
}
