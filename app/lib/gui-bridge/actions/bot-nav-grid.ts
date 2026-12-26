// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Compact 2D Tile Navigation Grid for OpenArcanum's Autonomous Player Bot.
 *
 * Adapted from OpenNox's `BotNavGrid` for Arcanum's tile coordinate space:
 * - Zero-GC reusable TypedArray A* buffers (allocated once per map/region)
 * - 8-way A* with diagonal corner-cutting prevention and LOS path smoothing
 * - Online obstacle learning (marks tiles that reject movement as blocked)
 * - BFS reachable frontier search (`findNearestFrontier`) so exploration never
 *   targets unreachable points behind walls or 1-tile dead-end pockets
 * - Guaranteed walkable escape tile lookup (`findEscapeTile`) for unstuck recovery
 */

export interface TilePoint {
  readonly x: number
  readonly y: number
}

export interface TilePathResult {
  readonly path: TilePoint[]
  readonly totalCost: number
  readonly reached: boolean
}

export interface ArcanumNavGridConfig {
  readonly minX: number
  readonly minY: number
  readonly width: number
  readonly height: number
  readonly blockedTiles?: ReadonlyArray<readonly [number, number]>
}

const SQRT2 = Math.SQRT2
const DIRS_8: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
]

const MAX_ASTAR_EXPANSIONS = 6000
const MAX_BFS_EXPANSIONS = 3200

export class ArcanumBotNavGrid {
  readonly minX: number
  readonly minY: number
  readonly width: number
  readonly height: number
  readonly #staticBlocked: Uint8Array
  readonly #staticCost: Uint8Array
  readonly #dynamicBlocked: Uint8Array

  // Reusable A* / BFS buffers (allocated once, zero per-query GC churn)
  readonly #gScore: Float32Array
  readonly #cameFrom: Int32Array
  readonly #closedGen: Uint32Array
  readonly #openGen: Uint32Array
  #gen = 1

  constructor(config: ArcanumNavGridConfig) {
    this.minX = Math.floor(config.minX)
    this.minY = Math.floor(config.minY)
    this.width = Math.max(1, Math.floor(config.width))
    this.height = Math.max(1, Math.floor(config.height))
    const total = this.width * this.height
    this.#staticBlocked = new Uint8Array(total)
    this.#staticCost = new Uint8Array(total)
    this.#dynamicBlocked = new Uint8Array(total)
    this.#gScore = new Float32Array(total)
    this.#cameFrom = new Int32Array(total)
    this.#closedGen = new Uint32Array(total)
    this.#openGen = new Uint32Array(total)

    if (config.blockedTiles) {
      for (const [tx, ty] of config.blockedTiles) {
        this.setStaticBlocked(tx, ty, true)
      }
      this.rebuildWallClearanceCosts()
    }
  }

  /** Creates a local rolling window grid centered on `(centerX, centerY)` with radius `halfExtent` tiles. */
  static createCentered(centerX: number, centerY: number, halfExtent = 64): ArcanumBotNavGrid {
    const r = Math.max(8, Math.floor(halfExtent))
    return new ArcanumBotNavGrid({
      minX: Math.floor(centerX) - r,
      minY: Math.floor(centerY) - r,
      width: r * 2 + 1,
      height: r * 2 + 1,
    })
  }

  private toCellX(tx: number): number {
    return Math.round(tx) - this.minX
  }

  private toCellY(ty: number): number {
    return Math.round(ty) - this.minY
  }

  private toTileX(cx: number): number {
    return cx + this.minX
  }

  private toTileY(cy: number): number {
    return cy + this.minY
  }

  inBoundsTile(tx: number, ty: number): boolean {
    const cx = this.toCellX(tx)
    const cy = this.toCellY(ty)
    return cx >= 0 && cy >= 0 && cx < this.width && cy < this.height
  }

  private isWalkableCell(cx: number, cy: number): boolean {
    if (cx < 0 || cy < 0 || cx >= this.width || cy >= this.height) return false
    const idx = cy * this.width + cx
    return this.#staticBlocked[idx] === 0 && this.#dynamicBlocked[idx] === 0
  }

  isWalkableTile(tx: number, ty: number): boolean {
    return this.isWalkableCell(this.toCellX(tx), this.toCellY(ty))
  }

  setStaticBlocked(tx: number, ty: number, blocked: boolean): void {
    const cx = this.toCellX(tx)
    const cy = this.toCellY(ty)
    if (cx < 0 || cy < 0 || cx >= this.width || cy >= this.height) return
    this.#staticBlocked[cy * this.width + cx] = blocked ? 1 : 0
  }

  markStaticObstacle(tx: number, ty: number, radiusTiles = 0.5): void {
    const r = Math.max(0, Math.ceil(radiusTiles))
    const rSq = radiusTiles * radiusTiles
    const baseX = Math.round(tx)
    const baseY = Math.round(ty)
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= rSq + 0.01) {
          this.setStaticBlocked(baseX + dx, baseY + dy, true)
        }
      }
    }
  }

  markHazardCost(tx: number, ty: number, extraCost: number, radiusTiles = 1): void {
    const cost = Math.max(0, Math.min(255, Math.round(extraCost)))
    const r = Math.max(0, Math.ceil(radiusTiles))
    const baseCx = this.toCellX(tx)
    const baseCy = this.toCellY(ty)
    for (let dy = -r; dy <= r; dy++) {
      const cy = baseCy + dy
      if (cy < 0 || cy >= this.height) continue
      const row = cy * this.width
      for (let dx = -r; dx <= r; dx++) {
        const cx = baseCx + dx
        if (cx < 0 || cx >= this.width) continue
        if (cost > this.#staticCost[row + cx]!) {
          this.#staticCost[row + cx] = cost
        }
      }
    }
  }

  clearDynamicObstacles(): void {
    this.#dynamicBlocked.fill(0)
  }

  markDynamicObstacle(tx: number, ty: number, radiusTiles = 0): void {
    const r = Math.max(0, Math.ceil(radiusTiles))
    const baseCx = this.toCellX(tx)
    const baseCy = this.toCellY(ty)
    for (let dy = -r; dy <= r; dy++) {
      const cy = baseCy + dy
      if (cy < 0 || cy >= this.height) continue
      const row = cy * this.width
      for (let dx = -r; dx <= r; dx++) {
        const cx = baseCx + dx
        if (cx < 0 || cx >= this.width) continue
        if (dx * dx + dy * dy <= radiusTiles * radiusTiles + 0.01) {
          this.#dynamicBlocked[row + cx] = 1
        }
      }
    }
  }

  /** Adds a light +2 wall-hugging penalty on walkable cells adjacent to static walls. */
  rebuildWallClearanceCosts(): void {
    for (let cy = 0; cy < this.height; cy++) {
      const base = cy * this.width
      for (let cx = 0; cx < this.width; cx++) {
        if (this.#staticBlocked[base + cx]) continue
        if (
          (cx > 0 && this.#staticBlocked[base + cx - 1]) ||
          (cx + 1 < this.width && this.#staticBlocked[base + cx + 1]) ||
          (cy > 0 && this.#staticBlocked[base - this.width + cx]) ||
          (cy + 1 < this.height && this.#staticBlocked[base + this.width + cx])
        ) {
          if (this.#staticCost[base + cx]! < 2) this.#staticCost[base + cx] = 2
        }
      }
    }
  }

  findNearestWalkableTile(tx: number, ty: number, maxRadius = 6): TilePoint | null {
    const cx = Math.max(0, Math.min(this.width - 1, this.toCellX(tx)))
    const cy = Math.max(0, Math.min(this.height - 1, this.toCellY(ty)))
    if (this.isWalkableCell(cx, cy)) return { x: this.toTileX(cx), y: this.toTileY(cy) }
    for (let r = 1; r <= maxRadius; r++) {
      let bestX = -1
      let bestY = -1
      let bestDistSq = Number.POSITIVE_INFINITY
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
          const nx = cx + dx
          const ny = cy + dy
          if (!this.isWalkableCell(nx, ny)) continue
          const dSq = dx * dx + dy * dy
          if (dSq < bestDistSq) {
            bestDistSq = dSq
            bestX = nx
            bestY = ny
          }
        }
      }
      if (bestX >= 0) return { x: this.toTileX(bestX), y: this.toTileY(bestY) }
    }
    return null
  }

  hasLineOfSight(x0: number, y0: number, x1: number, y1: number): boolean {
    const dx = x1 - x0
    const dy = y1 - y0
    const dist = Math.hypot(dx, dy)
    if (dist < 0.5) return this.isWalkableTile(x1, y1)
    const steps = Math.ceil(dist * 2)
    const stepX = dx / steps
    const stepY = dy / steps
    for (let i = 1; i <= steps; i++) {
      const cx = this.toCellX(x0 + stepX * i)
      const cy = this.toCellY(y0 + stepY * i)
      if (!this.isWalkableCell(cx, cy)) return false
      if (this.#staticCost[cy * this.width + cx]! > 2) return false
    }
    return true
  }

  #nextGen(): number {
    this.#gen++
    if (this.#gen >= 0xfffffffe) {
      this.#closedGen.fill(0)
      this.#openGen.fill(0)
      this.#gen = 1
    }
    return this.#gen
  }

  findPath(
    startX: number,
    startY: number,
    goalX: number,
    goalY: number,
    requireComplete = false,
  ): TilePathResult | null {
    const startTile = this.findNearestWalkableTile(startX, startY, 4)
    const goalTile = this.findNearestWalkableTile(goalX, goalY, 6)
    if (!startTile || !goalTile) return null

    const sx = this.toCellX(startTile.x)
    const sy = this.toCellY(startTile.y)
    const gx = this.toCellX(goalTile.x)
    const gy = this.toCellY(goalTile.y)

    if (sx === gx && sy === gy) {
      return { path: [{ x: goalTile.x, y: goalTile.y }], totalCost: 0, reached: true }
    }

    if (this.hasLineOfSight(startTile.x, startTile.y, goalTile.x, goalTile.y)) {
      return {
        path: [{ x: goalTile.x, y: goalTile.y }],
        totalCost: Math.hypot(gx - sx, gy - sy),
        reached: true,
      }
    }

    const gen = this.#nextGen()
    const w = this.width
    const startIdx = sy * w + sx
    const goalIdx = gy * w + gx

    const gScore = this.#gScore
    const cameFrom = this.#cameFrom
    const closedGen = this.#closedGen
    const openGen = this.#openGen

    const heapIdx: number[] = [startIdx]
    const heapF: number[] = [Math.hypot(gx - sx, gy - sy)]
    gScore[startIdx] = 0
    cameFrom[startIdx] = -1
    openGen[startIdx] = gen

    let expansions = 0
    let bestIdx = startIdx
    let bestH = Math.hypot(gx - sx, gy - sy)

    const pushHeap = (idx: number, f: number): void => {
      let i = heapIdx.length
      heapIdx.push(idx)
      heapF.push(f)
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (heapF[parent]! <= f) break
        heapIdx[i] = heapIdx[parent]!
        heapF[i] = heapF[parent]!
        i = parent
      }
      heapIdx[i] = idx
      heapF[i] = f
    }

    const popHeap = (): number => {
      const top = heapIdx[0]!
      const lastIdx = heapIdx.pop()!
      const lastF = heapF.pop()!
      const len = heapIdx.length
      if (len > 0) {
        let i = 0
        for (;;) {
          const left = (i << 1) + 1
          if (left >= len) break
          const right = left + 1
          const smallest = right < len && heapF[right]! < heapF[left]! ? right : left
          if (lastF <= heapF[smallest]!) break
          heapIdx[i] = heapIdx[smallest]!
          heapF[i] = heapF[smallest]!
          i = smallest
        }
        heapIdx[i] = lastIdx
        heapF[i] = lastF
      }
      return top
    }

    let reached = false
    while (heapIdx.length > 0 && expansions < MAX_ASTAR_EXPANSIONS) {
      const current = popHeap()
      if (closedGen[current] === gen) continue
      closedGen[current] = gen
      expansions++

      if (current === goalIdx) {
        reached = true
        bestIdx = goalIdx
        break
      }

      const cx = current % w
      const cy = (current - cx) / w
      const curG = gScore[current]!

      for (let d = 0; d < DIRS_8.length; d++) {
        const [dx, dy, stepCost] = DIRS_8[d]!
        const nx = cx + dx
        const ny = cy + dy
        if (!this.isWalkableCell(nx, ny)) continue
        if (dx !== 0 && dy !== 0) {
          if (!this.isWalkableCell(cx + dx, cy) || !this.isWalkableCell(cx, cy + dy)) continue
        }
        const nIdx = ny * w + nx
        if (closedGen[nIdx] === gen) continue

        const tentativeG = curG + stepCost + this.#staticCost[nIdx]!
        if (openGen[nIdx] !== gen || tentativeG < gScore[nIdx]!) {
          cameFrom[nIdx] = current
          gScore[nIdx] = tentativeG
          openGen[nIdx] = gen
          const h = Math.hypot(gx - nx, gy - ny)
          if (h < bestH) {
            bestH = h
            bestIdx = nIdx
          }
          pushHeap(nIdx, tentativeG + h)
        }
      }
    }

    if (!reached && requireComplete) return null
    const endIdx = reached ? goalIdx : bestIdx
    if (endIdx === startIdx) return null

    const raw: TilePoint[] = []
    let cur = endIdx
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % w
      const cy = (cur - cx) / w
      raw.push({ x: this.toTileX(cx), y: this.toTileY(cy) })
      cur = cameFrom[cur]!
    }
    raw.reverse()
    return {
      path: this.#smoothPath(startTile.x, startTile.y, raw),
      totalCost: gScore[endIdx]!,
      reached,
    }
  }

  /**
   * BFS over walkable tiles from `(startX, startY)` to find the nearest reachable
   * open tile whose exploration cell (`mapId:floor(x/cellSize),floor(y/cellSize)`)
   * has not been visited yet.
   */
  findNearestFrontier(
    mapId: string,
    startX: number,
    startY: number,
    visitedCells: ReadonlySet<string>,
    cellSizeTiles = 4,
  ): TilePoint | null {
    const startTile = this.findNearestWalkableTile(startX, startY, 4)
    if (!startTile) return null

    const gen = this.#nextGen()
    const w = this.width
    const closedGen = this.#closedGen
    const sx = this.toCellX(startTile.x)
    const sy = this.toCellY(startTile.y)
    const startIdx = sy * w + sx
    closedGen[startIdx] = gen

    const queue: number[] = [startIdx]
    let head = 0

    while (head < queue.length && head < MAX_BFS_EXPANSIONS) {
      const current = queue[head++]!
      const cx = current % w
      const cy = (current - cx) / w
      const tx = this.toTileX(cx)
      const ty = this.toTileY(cy)
      const cellKey = `${mapId}:${Math.floor(tx / cellSizeTiles)},${Math.floor(ty / cellSizeTiles)}`

      if (current !== startIdx && !visitedCells.has(cellKey)) {
        let openNeighbors = 0
        for (let nd = 0; nd < DIRS_8.length; nd++) {
          const [ndx, ndy] = DIRS_8[nd]!
          if (this.isWalkableCell(cx + ndx, cy + ndy)) openNeighbors++
        }
        if (openNeighbors >= 5) {
          return { x: tx, y: ty }
        }
      }

      for (let d = 0; d < 4; d++) {
        const [dx, dy] = DIRS_8[d]!
        const nx = cx + dx
        const ny = cy + dy
        if (!this.isWalkableCell(nx, ny)) continue
        const nIdx = ny * w + nx
        if (closedGen[nIdx] === gen) continue
        closedGen[nIdx] = gen
        queue.push(nIdx)
      }
    }
    return null
  }

  /** Find a guaranteed walkable escape tile 2..5 tiles away, rotating by `attempt`. */
  findEscapeTile(startX: number, startY: number, attempt: number): TilePoint | null {
    const angles = 8
    const startSlot = Math.abs(attempt) % angles
    for (let dist = 5; dist >= 2; dist--) {
      for (let i = 0; i < angles; i++) {
        const angle = (((startSlot + i) % angles) / angles) * Math.PI * 2
        const tx = Math.round(startX + Math.cos(angle) * dist)
        const ty = Math.round(startY + Math.sin(angle) * dist)
        if (this.isWalkableTile(tx, ty) && this.hasLineOfSight(startX, startY, tx, ty)) {
          return { x: tx, y: ty }
        }
      }
    }
    return null
  }

  #smoothPath(startX: number, startY: number, raw: readonly TilePoint[]): TilePoint[] {
    if (raw.length <= 1) return [...raw]
    const smoothed: TilePoint[] = []
    let anchorX = startX
    let anchorY = startY
    let i = 0
    while (i < raw.length) {
      let farthest = i
      const maxLookahead = Math.min(raw.length - 1, i + 10)
      for (let j = maxLookahead; j > i; j--) {
        const pt = raw[j]!
        if (this.hasLineOfSight(anchorX, anchorY, pt.x, pt.y)) {
          farthest = j
          break
        }
      }
      const chosen = raw[farthest]!
      smoothed.push(chosen)
      anchorX = chosen.x
      anchorY = chosen.y
      i = farthest + 1
    }
    return smoothed
  }
}
