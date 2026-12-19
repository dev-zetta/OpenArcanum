// SPDX-License-Identifier: GPL-3.0-or-later
/** Primary004B98B0/004B9130 unscaled isometric branch. The fixed authority
 * window uses whole-tile centering; it does not attest a retail client window. */
export interface OriginalStockTileBounds {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}
type Point = readonly [number, number]
function invalid(): never {
  throw new Error('Original stock vicinity: unsupported native geometry')
}
const integer = (value: unknown): value is number => Number.isSafeInteger(value)
function point(value: Point): void {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(integer)) invalid()
}
const low32 = (value: bigint) => BigInt.asIntN(32, value)
/** Native SAR64 then low32 signed arithmetic and truncation, not CE /2. */
export function originalStockUnscaledInverse(screen: Point, origin: Point): Point {
  point(screen)
  point(origin)
  const half = (BigInt(screen[0]) - BigInt(origin[0])) >> 1n,
    y = BigInt(screen[1]) - BigInt(origin[1])
  return Object.freeze([Number(low32(y - half) / 40n), Number(low32(y + half) / 40n)])
}
export function originalStockNativeVicinityBounds(
  holder: Point,
  origin: Point,
  limits: Point,
): OriginalStockTileBounds | null {
  point(holder)
  point(origin)
  point(limits)
  if (
    limits.some(value => value < 1 || value > 0x100000000) ||
    holder.some((value, index) => value < 0 || value >= limits[index]!)
  )
    invalid()
  //004B8730 differs from004B98B0: it checks full-width intermediate bounds and
  // decrements negative quotients before checking the map limits.
  const half = (640n - BigInt(origin[0])) >> 1n,
    y = 450n - BigInt(origin[1]),
    a = y - half,
    b = y + half
  if (a < -0x80000000n || b > 0x7fffffffn) return null
  const divide = (value: bigint) => {
      const native = low32(value)
      return native / 40n - (native < 0n ? 1n : 0n)
    },
    center = [divide(a), divide(b)]
  if (center.some((value, index) => value < 0n || value >= BigInt(limits[index]!))) return null
  const project = (location: readonly bigint[]) => [
    40n * (location[1]! - location[0]! - 1n),
    20n * (location[1]! + location[0]!),
  ]
  const object = project(holder.map(BigInt)),
    projected = project(center)
  const x = Number(low32(object[0]! - projected[0]!)),
    top = Number(low32(object[1]! - projected[1]!))
  const right = (x + 1280) | 0,
    bottom = (top + 900) | 0
  const tl = originalStockUnscaledInverse([x, top], origin),
    tr = originalStockUnscaledInverse([right, top], origin),
    bl = originalStockUnscaledInverse([x, bottom], origin),
    br = originalStockUnscaledInverse([right, bottom], origin)
  if (tr[0] > bl[0] || tl[1] > br[1]) return null
  const clamp = (value: number, limit: number) => Math.max(0, Math.min(value, limit - 1))
  const x1 = clamp(tr[0], limits[0]),
    x2 = clamp(bl[0], limits[0]),
    y1 = clamp(tl[1], limits[1]),
    y2 = clamp(br[1], limits[1])
  return x1 === x2 || y1 === y2 ? null : Object.freeze({ x1, y1, x2, y2 })
}
/** Approved fixed1280x900 whole-tile-centered policy, with primary native
 * conversion/clamps. Centering on any whole controlled tile gives this same
 * holder-relative query; observers and client camera state are absent. */
export function originalStockFixedVicinityBounds(holder: Point, limits: Point): OriginalStockTileBounds | null {
  point(holder)
  return originalStockNativeVicinityBounds(
    holder,
    [640 - 40 * (holder[1] - holder[0]), 450 - 20 * (holder[1] + holder[0])],
    limits,
  )
}
export function originalStockTileInVicinity(pointValue: Point, bounds: OriginalStockTileBounds | null): boolean {
  point(pointValue)
  return (
    bounds !== null &&
    pointValue[0] >= bounds.x1 &&
    pointValue[0] <= bounds.x2 &&
    pointValue[1] >= bounds.y1 &&
    pointValue[1] <= bounds.y2
  )
}
