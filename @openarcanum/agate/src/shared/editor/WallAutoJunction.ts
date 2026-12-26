// SPDX-License-Identifier: GPL-3.0-or-later

export const WALL_NEIGHBOR_NORTH = 1 << 0 // (tx, ty - 1)
export const WALL_NEIGHBOR_EAST = 1 << 1 // (tx + 1, ty)
export const WALL_NEIGHBOR_SOUTH = 1 << 2 // (tx, ty + 1)
export const WALL_NEIGHBOR_WEST = 1 << 3 // (tx - 1, ty)

export type WallJunctionRole =
  | 'straight-ew'
  | 'straight-ns'
  | 'corner-ne'
  | 'corner-se'
  | 'corner-sw'
  | 'corner-nw'
  | 'tee-nes'
  | 'tee-esw'
  | 'tee-swn'
  | 'tee-wne'
  | 'cross-4'

export interface WallAutoJunctionPiece {
  readonly mask: number
  readonly role: WallJunctionRole
  /** Canonical 0..10 junction index (matching isometric straight, 4 corners, 4 tees, 4-way cross). */
  readonly directionIndex: number
  /** Suggested prototype offset relative to a wall style family's base prototype ID. */
  readonly prototypeOffset: number
  readonly rotation: number
}

const MASK_TO_JUNCTION: Readonly<Record<number, Omit<WallAutoJunctionPiece, 'mask'>>> = Object.freeze({
  0: { role: 'straight-ew', directionIndex: 0, prototypeOffset: 0, rotation: 2 },
  [WALL_NEIGHBOR_EAST]: { role: 'straight-ew', directionIndex: 0, prototypeOffset: 0, rotation: 2 },
  [WALL_NEIGHBOR_WEST]: { role: 'straight-ew', directionIndex: 0, prototypeOffset: 0, rotation: 2 },
  [WALL_NEIGHBOR_EAST | WALL_NEIGHBOR_WEST]: {
    role: 'straight-ew',
    directionIndex: 0,
    prototypeOffset: 0,
    rotation: 2,
  },

  [WALL_NEIGHBOR_NORTH]: { role: 'straight-ns', directionIndex: 1, prototypeOffset: 1, rotation: 0 },
  [WALL_NEIGHBOR_SOUTH]: { role: 'straight-ns', directionIndex: 1, prototypeOffset: 1, rotation: 0 },
  [WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_SOUTH]: {
    role: 'straight-ns',
    directionIndex: 1,
    prototypeOffset: 1,
    rotation: 0,
  },

  [WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_EAST]: { role: 'corner-ne', directionIndex: 2, prototypeOffset: 2, rotation: 1 },
  [WALL_NEIGHBOR_SOUTH | WALL_NEIGHBOR_EAST]: { role: 'corner-se', directionIndex: 3, prototypeOffset: 3, rotation: 3 },
  [WALL_NEIGHBOR_SOUTH | WALL_NEIGHBOR_WEST]: { role: 'corner-sw', directionIndex: 4, prototypeOffset: 4, rotation: 5 },
  [WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_WEST]: { role: 'corner-nw', directionIndex: 5, prototypeOffset: 5, rotation: 7 },

  [WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_EAST | WALL_NEIGHBOR_SOUTH]: {
    role: 'tee-nes',
    directionIndex: 6,
    prototypeOffset: 6,
    rotation: 2,
  },
  [WALL_NEIGHBOR_EAST | WALL_NEIGHBOR_SOUTH | WALL_NEIGHBOR_WEST]: {
    role: 'tee-esw',
    directionIndex: 7,
    prototypeOffset: 7,
    rotation: 4,
  },
  [WALL_NEIGHBOR_SOUTH | WALL_NEIGHBOR_WEST | WALL_NEIGHBOR_NORTH]: {
    role: 'tee-swn',
    directionIndex: 8,
    prototypeOffset: 8,
    rotation: 6,
  },
  [WALL_NEIGHBOR_WEST | WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_EAST]: {
    role: 'tee-wne',
    directionIndex: 9,
    prototypeOffset: 9,
    rotation: 0,
  },

  [WALL_NEIGHBOR_NORTH | WALL_NEIGHBOR_EAST | WALL_NEIGHBOR_SOUTH | WALL_NEIGHBOR_WEST]: {
    role: 'cross-4',
    directionIndex: 10,
    prototypeOffset: 10,
    rotation: 0,
  },
})

/** Computes the 4-cardinal isometric wall neighbor bitmask and junction piece for `[tx, ty]`. */
export function computeWallAutoJunction(
  tx: number,
  ty: number,
  hasWallAt: (x: number, y: number) => boolean,
): WallAutoJunctionPiece {
  let mask = 0
  if (ty > 0 && hasWallAt(tx, ty - 1)) mask |= WALL_NEIGHBOR_NORTH
  if (hasWallAt(tx + 1, ty)) mask |= WALL_NEIGHBOR_EAST
  if (hasWallAt(tx, ty + 1)) mask |= WALL_NEIGHBOR_SOUTH
  if (tx > 0 && hasWallAt(tx - 1, ty)) mask |= WALL_NEIGHBOR_WEST
  const entry = MASK_TO_JUNCTION[mask] ?? MASK_TO_JUNCTION[0]!
  return {
    mask,
    ...entry,
  }
}

/**
 * Re-solves `[tx, ty]` and any occupied orthogonal neighbor walls after adding or
 * removing a wall tile so corners, T-junctions, and 4-way crosses snap automatically.
 */
export function solveWallNeighborhood(
  changedTiles: ReadonlyArray<readonly [number, number]>,
  hasWallAt: (x: number, y: number) => boolean,
): ReadonlyArray<{ readonly tile: readonly [number, number]; readonly junction: WallAutoJunctionPiece }> {
  const candidates = new Map<string, readonly [number, number]>()
  for (const [tx, ty] of changedTiles) {
    const coords: Array<readonly [number, number]> = [
      [tx, ty],
      [tx, ty - 1],
      [tx + 1, ty],
      [tx, ty + 1],
      [tx - 1, ty],
    ]
    for (const [cx, cy] of coords) {
      if (cx >= 0 && cy >= 0 && hasWallAt(cx, cy)) {
        candidates.set(`${cx},${cy}`, [cx, cy])
      }
    }
  }
  const results: Array<{ readonly tile: readonly [number, number]; readonly junction: WallAutoJunctionPiece }> = []
  for (const tile of candidates.values()) {
    results.push({
      tile,
      junction: computeWallAutoJunction(tile[0], tile[1], hasWallAt),
    })
  }
  return results
}
