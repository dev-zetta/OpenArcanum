// SPDX-License-Identifier: GPL-3.0-or-later
import {
  originalSpellLocationInDirection,
  originalSpellLocationXY,
  type OriginalSpellGeometryContext,
} from './OriginalSpellGeometry'
import type { OriginalSpellLocation } from './OriginalSpellAdmission'

export interface OriginalPointLightQuery {
  readonly x: number
  readonly y: number
  /** Native coordinates; the authority transposes them once for its lists. */
  readonly firstX: number
  readonly lastX: number
  readonly firstY: number
  readonly lastY: number
}
function integer(n: number): number {
  if (!Number.isInteger(n) || n < -0x80000000 || n > 0x7fffffff)
    throw Error('Original point light requires signed32 offsets')
  return n
}
const i32 = (n: bigint) => Number(BigInt.asIntN(32, n))
/**4DC210 Portal branch. CURRENT_AID's requested rotation selects the adjoining
 * half-tile; object offsets and the ART's physical fallback rotation are unused.
 * Native4B8FF0 writes in place only on success, so a map-edge failure retains
 * the original LOCATION. Directions1 and7 do not call it at all. */
export function originalPortalLightSample(
  at: OriginalSpellLocation,
  aid: number,
  g: OriginalSpellGeometryContext,
): Readonly<{ at: OriginalSpellLocation; offset: readonly [number, number] }> {
  if (!Number.isInteger(aid) || aid < 0 || aid > 0xffffffff || aid >>> 28 !== 3)
    throw Error('Original Portal lighting requires its current Portal ART')
  // Also validates the original LOCATION and genuine geometry inputs.
  originalSpellLocationXY(at, g)
  const raw = (aid >>> 11) & 7,
    facing = raw & 1 ? raw : raw + 1,
    location = (facing === 3 || facing === 5 ? originalSpellLocationInDirection(at, facing, g) : null) ?? at
  return Object.freeze({
    at: Object.freeze({ ...location }),
    offset: Object.freeze([facing === 1 || facing === 5 ? 20 : -20, -10]) as readonly [number, number],
  })
}
/**4B98B0, distinct from the bounded/flooring4B8730 spell unprojection. */
function unproject(x: number, y: number, g: OriginalSpellGeometryContext): readonly [number, number] {
  if (g.mode === 'isometric') {
    const dx = i32(BigInt.asIntN(64, BigInt(x) - g.origin.x) >> 1n),
      dy = i32(BigInt(y) - g.origin.y)
    return [Math.trunc(((dy - dx) | 0) / 40), Math.trunc(((dy + dx) | 0) / 40)]
  }
  const zoom = BigInt(g.zoom)
  return [
    Number(BigInt.asIntN(64, g.origin.x + zoom - BigInt(x) - 1n) / zoom),
    Number(BigInt.asIntN(64, BigInt(y) - g.origin.y) / zoom),
  ]
}
/**4D89E0 point/1536x1024 query and4B9130 clipped location rectangle.
 * A failed query is null, never an assumed ambient or daylight result. */
export function originalPointLightQuery(
  at: OriginalSpellLocation,
  offset: readonly [number, number],
  g: OriginalSpellGeometryContext,
): OriginalPointLightQuery | null {
  const p = originalSpellLocationXY(at, g),
    ox = integer(offset[0]),
    oy = integer(offset[1])
  if (p.x < -0x80000000n || p.x > 0x7fffffffn || p.y < -0x80000000n || p.y > 0x7fffffffn) return null
  const x = (Number(p.x) + ox + 40) | 0,
    y = (Number(p.y) + oy + 20) | 0,
    left = (x - 768) | 0,
    top = (y - 512) | 0,
    right = (left + 1536) | 0,
    bottom = (top + 1024) | 0
  let firstY = unproject(left, top, g)[1],
    firstX = unproject(right, top, g)[0],
    lastX = unproject(left, bottom, g)[0],
    lastY = unproject(right, bottom, g)[1]
  if (firstX > lastX || firstY > lastY) return null
  const clamp = (n: number, max: bigint) => Math.max(0, Math.min(Number(max - 1n), n))
  firstX = clamp(firstX, g.limits.x)
  lastX = clamp(lastX, g.limits.x)
  firstY = clamp(firstY, g.limits.y)
  lastY = clamp(lastY, g.limits.y)
  if (firstX === lastX || firstY === lastY) return null
  return Object.freeze({ x, y, firstX, lastX, firstY, lastY })
}
function rgb(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffff) throw Error('Original point light requires RGB24')
  return n
}
/** Native RGB24 multiplication truncates each channel before its ordered
 * saturated addition/subtraction. Combining all lights before clamping differs. */
export function originalPointLightContribution(current: number, pixel: number, tint: number, dark: boolean): number {
  rgb(current)
  rgb(pixel)
  rgb(tint)
  if (typeof dark !== 'boolean') throw Error('Original point light requires Dark boolean')
  let value = 0
  for (const shift of [0, 8, 16]) {
    const amount = Math.trunc((((pixel >>> shift) & 255) * ((tint >>> shift) & 255)) / 255),
      before = (current >>> shift) & 255,
      channel = dark ? Math.max(0, before - amount) : Math.min(255, before + amount)
    value |= channel << shift
  }
  return value >>> 0
}
