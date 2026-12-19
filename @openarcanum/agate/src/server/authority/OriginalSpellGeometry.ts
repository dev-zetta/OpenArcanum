// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalSpellLocation, OriginalSpellScreenPoint } from './OriginalSpellAdmission'

/** Explicit inputs replacing location globals 5FC2D0/D4/E0/E8/F0 and 5FC288.
 * Their declaration grants no source-map, viewport, actor or query authority. */
export interface OriginalSpellGeometryContext {
  readonly mode: 'isometric' | 'top-down'
  readonly origin: OriginalSpellScreenPoint
  /** Native low-word x and high-word y exclusive limits, not runtime axes. */
  readonly limits: { readonly x: bigint; readonly y: bigint }
  /** Signed native zoom. Unused by isometric geometry; required explicitly. */
  readonly zoom: number
}
export class OriginalSpellGeometryError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SPELL_GEOMETRY'
  constructor(detail: string) {
    super(`Original spell geometry: ${detail}`)
    this.name = 'OriginalSpellGeometryError'
  }
}
function fail(detail: string): never {
  throw new OriginalSpellGeometryError(detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail('exact ordinary own data required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('accessors are unsupported')
    result[key] = descriptor.value
  }
  return result
}
function sint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed DWORD required')
  return value
}
function uint(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffffff)
    fail('unsigned DWORD required')
  return value
}
function signed64(value: unknown): bigint {
  if (typeof value !== 'bigint' || BigInt.asIntN(64, value) !== value) fail('signed64 coordinate required')
  return value
}
function location(value: unknown): OriginalSpellLocation {
  const fields = data(value, ['low', 'high'])
  return Object.freeze({ low: uint(fields.low), high: uint(fields.high) })
}
function screen(value: unknown): OriginalSpellScreenPoint {
  const fields = data(value, ['x', 'y'])
  return Object.freeze({ x: signed64(fields.x), y: signed64(fields.y) })
}
function context(value: unknown): OriginalSpellGeometryContext {
  const fields = data(value, ['mode', 'origin', 'limits', 'zoom']),
    origin = screen(fields.origin),
    limits = data(fields.limits, ['x', 'y']),
    zoom = sint(fields.zoom)
  if (fields.mode !== 'isometric' && fields.mode !== 'top-down') fail('explicit native view mode required')
  for (const key of ['x', 'y'])
    if (typeof limits[key] !== 'bigint' || (limits[key] as bigint) <= 0n || (limits[key] as bigint) > 0x100000000n)
      fail('positive native coordinate limits through 2^32 required')
  if (fields.mode === 'top-down' && zoom === 0) fail('top-down division by zero is unsupported')
  return Object.freeze({
    mode: fields.mode,
    origin,
    limits: Object.freeze({ x: limits.x as bigint, y: limits.y as bigint }),
    zoom,
  })
}
const wrap = (value: bigint) => BigInt.asIntN(64, value)
const signedLow = (value: bigint) => BigInt.asIntN(32, value)
const abs = (value: bigint) => (value < 0n ? -value : value)
const sign = (value: bigint) => (value < 0n ? -1n : value > 0n ? 1n : 0n)
function packed(x: bigint, y: bigint, value: OriginalSpellGeometryContext): OriginalSpellLocation | null {
  if (x < 0n || x >= value.limits.x || y < 0n || y >= value.limits.y) return null
  return Object.freeze({ low: Number(x), high: Number(y) })
}
function project(at: OriginalSpellLocation, value: OriginalSpellGeometryContext): OriginalSpellScreenPoint {
  const x = BigInt(at.low),
    y = BigInt(at.high),
    zoom = BigInt(value.zoom)
  return Object.freeze(
    value.mode === 'isometric'
      ? { x: wrap(value.origin.x + (y - x - 1n) * 40n), y: wrap(value.origin.y + (y + x) * 20n) }
      : { x: wrap(value.origin.x - zoom * x), y: wrap(value.origin.y + zoom * y) },
  )
}
/** Actual 4B8680. Coordinates remain signed64 even with nonzero origins. */
export function originalSpellLocationXY(
  at: OriginalSpellLocation,
  geometry: OriginalSpellGeometryContext,
): OriginalSpellScreenPoint {
  return project(location(at), context(geometry))
}
/** Actual 4B8730. NULL preserves failure-without-output; callers must not turn
 * it into LOCATION0 or clear-ray admission. This retains the asymmetric
 * signed32 guards and extra negative quotient decrement in the executable. */
export function originalSpellLocationAt(
  point: OriginalSpellScreenPoint,
  geometry: OriginalSpellGeometryContext,
): OriginalSpellLocation | null {
  const at = screen(point),
    value = context(geometry)
  if (value.mode === 'top-down') {
    const zoom = BigInt(value.zoom),
      numerator = wrap(wrap(wrap(zoom - at.x) + value.origin.x) - 1n),
      dy = wrap(at.y - value.origin.y)
    if (zoom === -1n && (numerator === -0x8000000000000000n || dy === -0x8000000000000000n))
      fail('signed64 division overflow is unsupported')
    return packed(numerator / zoom, dy / zoom, value)
  }
  const dx = wrap(at.x - value.origin.x) >> 1n,
    dy = wrap(at.y - value.origin.y),
    first = wrap(dy - dx)
  if (first < -0x80000000n) return null
  const firstLow = signedLow(first),
    x = firstLow / 40n - (firstLow < 0n ? 1n : 0n)
  if (x < 0n || x >= value.limits.x) return null
  const secondTotal = dy + dx,
    second = wrap(secondTotal),
    secondOverflow = secondTotal !== second
  // 4B8806 JS accepts negative high words; the following JG uses the ADC
  // overflow flag before its low-word comparison. Preserve that flag edge
  // instead of replacing this with a symmetric int32 range predicate.
  if (second >= 0n && ((!secondOverflow && second >> 32n !== 0n) || BigInt.asUintN(32, second) > 0x7fffffffn))
    return null
  const secondLow = signedLow(second),
    y = secondLow / 40n - (secondLow < 0n ? 1n : 0n)
  return packed(x, y, value)
}
/** Actual 4B8FF0. Out-of-switch DWORDs retain the input before limit checks. */
export function originalSpellLocationInDirection(
  at: OriginalSpellLocation,
  direction: number,
  geometry: OriginalSpellGeometryContext,
): OriginalSpellLocation | null {
  const from = location(at),
    value = context(geometry)
  if (!Number.isInteger(direction) || direction < -0x80000000 || direction > 0xffffffff)
    fail('direction DWORD required')
  let x = BigInt(from.low),
    y = BigInt(from.high)
  switch (direction >>> 0) {
    case 0:
      x--
      y--
      break
    case 1:
      x--
      break
    case 2:
      x--
      y++
      break
    case 3:
      y++
      break
    case 4:
      x++
      y++
      break
    case 5:
      x++
      break
    case 6:
      x++
      y--
      break
    case 7:
      y--
      break
  }
  return packed(x, y, value)
}
/**4B90D0. Failed steps leave the output at the last valid LOCATION. Compute
 * the same straight run in bounded time, even for a signed32 step count. */
export function originalSpellLocationAdvance(
  at: OriginalSpellLocation,
  direction: number,
  distance: number,
  geometry: OriginalSpellGeometryContext,
): Readonly<{ location: OriginalSpellLocation; status: 0 | 1 }> {
  const from = location(at),
    value = context(geometry),
    steps = sint(distance)
  if (!Number.isInteger(direction) || direction < -0x80000000 || direction > 0xffffffff)
    fail('direction DWORD required')
  if (steps <= 0) return Object.freeze({ location: from, status: 1 })
  const first = originalSpellLocationInDirection(from, direction, value)
  if (first === null) return Object.freeze({ location: from, status: 0 })
  const dx = BigInt(first.low) - BigInt(from.low),
    dy = BigInt(first.high) - BigInt(from.high),
    remaining = BigInt(steps - 1)
  let accepted = remaining
  for (const [start, delta, limit] of [
    [BigInt(first.low), dx, value.limits.x],
    [BigInt(first.high), dy, value.limits.y],
  ] as const) {
    if (delta === 0n) continue
    const available = delta > 0n ? limit - 1n - start : start
    if (available < accepted) accepted = available
  }
  return Object.freeze({
    location: Object.freeze({
      low: Number(BigInt(first.low) + dx * accepted),
      high: Number(BigInt(first.high) + dy * accepted),
    }),
    status: accepted === remaining ? 1 : 0,
  })
}
/** Actual 4B8D50. Doubled absolute deltas and exact half-slope ties select
 * native directions; same LOCATION returns5, not an invented sentinel. */
export function originalSpellRotationBetween(from: OriginalSpellLocation, to: OriginalSpellLocation): number {
  const a = location(from),
    b = location(to),
    dx = BigInt(b.low) - BigInt(a.low),
    dy = BigInt(b.high) - BigInt(a.high),
    ddx = abs(dx) * 2n,
    ddy = abs(dy) * 2n
  let sx = sign(dx),
    sy = sign(dy)
  if (ddx > ddy) {
    if (ddy - (ddx >> 1n) < 0n) sy = 0n
  } else if (ddx - (ddy >> 1n) < 0n) sx = 0n
  if (sy < 0n) return sx < 0n ? 0 : sx > 0n ? 6 : 7
  if (sx < 0n) return sy > 0n ? 2 : 1
  if (sy > 0n) return sx > 0n ? 4 : 3
  return 5
}
/** Actual 4201C0/420330/4203B0. Emits signed-byte screen deltas every ten
 * callbacks, including the initial point, then pads the final partial sample.
 * A later callback after byte200 latches failure and the native result is0. */
export function originalSpellStraightPath(
  from: OriginalSpellLocation,
  to: OriginalSpellLocation,
  geometry: OriginalSpellGeometryContext,
): Uint8Array {
  const a = location(from),
    b = location(to),
    value = context(geometry),
    pa = project(a, value),
    pb = project(b, value),
    start = { x: wrap(pa.x + 40n), y: wrap(pa.y + 20n) },
    end = { x: wrap(pb.x + 40n), y: wrap(pb.y + 20n) },
    dx = wrap(end.x - start.x),
    dy = wrap(end.y - start.y),
    adx = abs(dx),
    ady = abs(dy)
  // Native signed64 doubled deltas outside this domain can wrap negative and
  // produce nonconvergent loops. Never guess a bounded ray for those inputs.
  if (adx >= 0x4000000000000000n || ady >= 0x4000000000000000n)
    fail('overflowed native line-step domain is unsupported')
  // At least1001 callbacks necessarily overflow420330's200-byte buffer. No
  // remaining callback can clear that latched failure; avoid a huge pure loop.
  if (adx >= 1000n || ady >= 1000n) return new Uint8Array(0)
  const ddx = adx * 2n,
    ddy = ady * 2n,
    sx = sign(dx),
    sy = sign(dy),
    output = new Uint8Array(200)
  let x = start.x,
    y = start.y,
    lastX = x,
    lastY = y,
    counter = 0
  const state = { count: 0 }
  const sample = (sampleX: bigint, sampleY: bigint) => {
    if (state.count === -1 || state.count >= 200) {
      state.count = -1
      return
    }
    counter++
    if (counter === 10) {
      output[state.count] = Number(BigInt.asUintN(8, sampleX - lastX))
      output[state.count + 1] = Number(BigInt.asUintN(8, sampleY - lastY))
      lastX = sampleX
      lastY = sampleY
      state.count += 2
      counter = 0
    }
  }
  sample(x, y)
  if (ddx > ddy) {
    let error = ddy - (ddx >> 1n)
    while (x !== end.x) {
      if (error >= 0n) {
        y = wrap(y + sy)
        error -= ddx
      }
      x = wrap(x + sx)
      error += ddy
      sample(x, y)
    }
  } else {
    let error = ddx - (ddy >> 1n)
    while (y !== end.y) {
      if (error >= 0n) {
        x = wrap(x + sx)
        error -= ddy
      }
      y = wrap(y + sy)
      error += ddx
      sample(x, y)
    }
  }
  if (state.count === -1) return new Uint8Array(0)
  while (counter !== 0) sample(end.x, end.y)
  return state.count === -1 ? new Uint8Array(0) : output.slice(0, state.count)
}
