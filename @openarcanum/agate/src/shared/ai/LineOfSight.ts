import { AiValidationError } from './Utility'

/** Conservative center-to-center tile ray. Exact corner crossings visit both
 * side cells, so a wall on either side cannot leak visibility through a corner.
 * Opacity is a host policy, independent of movement occupancy or rendering. */
export function hasTileLineOfSight(
  origin: readonly [number, number],
  target: readonly [number, number],
  isOpaque: (x: number, y: number) => boolean,
): boolean {
  if (
    ![origin, target].every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isSafeInteger)) ||
    typeof isOpaque !== 'function'
  ) {
    throw new AiValidationError('Line of sight requires integer tile positions and an opacity provider')
  }
  const nx = Math.abs(target[0] - origin[0]),
    ny = Math.abs(target[1] - origin[1])
  if (nx + ny > 4096) throw new AiValidationError('Line of sight exceeds its tile budget')
  const sx = Math.sign(target[0] - origin[0]),
    sy = Math.sign(target[1] - origin[1])
  let x = origin[0],
    y = origin[1],
    ix = 0,
    iy = 0
  function opaque(px: number, py: number): boolean {
    const value = isOpaque(px, py)
    if (typeof value !== 'boolean') throw new AiValidationError('Opacity providers must return a boolean')
    return value
  }
  if (opaque(x, y)) return false
  while (ix < nx || iy < ny) {
    const crossing = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx
    if (crossing === 0) {
      if (opaque(x + sx, y) || opaque(x, y + sy)) return false
      x += sx
      y += sy
      ix++
      iy++
    } else if (crossing < 0) {
      x += sx
      ix++
    } else {
      y += sy
      iy++
    }
    if (opaque(x, y)) return false
  }
  return true
}
