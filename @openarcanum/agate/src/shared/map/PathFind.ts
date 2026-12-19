import type GameMap from './GameMap'
import Sector from './Sector'
import Location from '../Location'
import Math from '../misc/Math'

// https://github.com/qiao/PathFinding.js
interface PathGrid {
  setWalkableAt(x: number, y: number, walkable: boolean): void
}
interface Pathfinder {
  findPath(x: number, y: number, targetX: number, targetY: number, grid: PathGrid): [number, number][]
}
const PF = require('pathfinding') as {
  Grid: new (width: number, height: number) => PathGrid
  AStarFinder: new (options: {
    allowDiagonal: boolean
    dontCrossCorners: boolean
    heuristic: (dx: number, dy: number) => number
  }) => Pathfinder
  Heuristic: { chebyshev(dx: number, dy: number): number }
}
export const MAX_PATHFINDING_TILES = 262144
type PathMap = Pick<GameMap, 'width' | 'height' | 'isTileBlocked'> & Partial<Pick<GameMap, 'getTileBounds' | 'getTile'>>

export default class PathFind {
  declare map: PathMap
  declare finder: InstanceType<typeof PF.AStarFinder>
  declare grid: InstanceType<typeof PF.Grid>

  /**
   *
   * @param map
   */
  constructor(map: PathMap) {
    this.map = map

    this.finder = new PF.AStarFinder({
      allowDiagonal: true,
      dontCrossCorners: true,
      heuristic: PF.Heuristic.chebyshev,
    })
  }

  async findPathAsync(start: Location, end: Location): Promise<Location[]> {
    return this.findPath(start, end)
  }

  /**
   *
   * @param start
   * @param end
   */
  findPath(start: Location, end: Location) {
    const map = this.map
    const bounds = map.getTileBounds?.() || {
      minX: 0,
      minY: 0,
      maxX: map.width * Sector.Width - 1,
      maxY: map.height * Sector.Height - 1,
    }
    if (
      ![start.x, start.y, end.x, end.y, ...Object.values(bounds)].every(Number.isSafeInteger) ||
      start.x < bounds.minX ||
      start.y < bounds.minY ||
      end.x < bounds.minX ||
      end.y < bounds.minY ||
      start.x > bounds.maxX ||
      end.x > bounds.maxX ||
      start.y > bounds.maxY ||
      end.y > bounds.maxY
    )
      return []

    // Cover both directions and every boundary cell. Empty/unloaded tiles remain
    // blocked; an object click must never force a wall or void to be walkable.
    const isOverlandStreamed = (map as { isOverlandStreamed?: () => boolean }).isOverlandStreamed?.() === true
    const maxStreamedRange = Math.max(96, Math.ceil(start.distanceTo(end)))
    let range = Math.max(8, Math.ceil(start.distanceTo(end) / 2))
    let checkedEndpoints = false
    for (;;) {
      if (isOverlandStreamed && range > maxStreamedRange) return []
      const startX = Math.max(bounds.minX, Math.min(start.x, end.x) - range)
      const startY = Math.max(bounds.minY, Math.min(start.y, end.y) - range)
      const endX = Math.min(bounds.maxX, Math.max(start.x, end.x) + range)
      const endY = Math.min(bounds.maxY, Math.max(start.y, end.y) + range)
      const count = (endX - startX + 1) * (endY - startY + 1)
      if (!Number.isSafeInteger(count) || count < 1 || count > MAX_PATHFINDING_TILES) return []
      if (!checkedEndpoints) {
        if (map.isTileBlocked(end.x, end.y)) return []
        // The actor can occupy its origin, but cannot make absent terrain walkable.
        const origin = map.getTile?.(start.x, start.y)
        if (map.getTile && (!origin?.type || origin.blocked)) return []
        checkedEndpoints = true
      }
      this.grid = new PF.Grid(endX - startX + 1, endY - startY + 1)
      for (let y = startY; y <= endY; y++) {
        for (let x = startX; x <= endX; x++) {
          this.grid.setWalkableAt(x - startX, y - startY, !map.isTileBlocked(x, y))
        }
      }
      this.grid.setWalkableAt(start.x - startX, start.y - startY, true)
      const points = this.finder.findPath(start.x - startX, start.y - startY, end.x - startX, end.y - startY, this.grid)
      if (points.length) return points.map(point => new Location(point[0] + startX, point[1] + startY))
      if (startX === bounds.minX && startY === bounds.minY && endX === bounds.maxX && endY === bounds.maxY) return []
      // A nearby destination can require a long real detour around a building.
      // Widen the search before declaring no route, staying inside declared
      // geometry and the same bounded allocation policy on every attempt.
      range *= 2
    }
  }
}
