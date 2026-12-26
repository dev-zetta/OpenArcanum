import type Scene from './Scene'
import type GameMap from './Map'
import type Entity from '../shared/entity/Entity'
import type Location from '../shared/Location'
import type { Container } from 'pixi.js'
import type { RoofData, RoofSector, RenderedTile } from './RenderTypes'
interface RoofCell {
  roof: RoofData
  sprite: Sprite
  x: number
  y: number
}
import Sprite from './Sprite'
import Sector from '../shared/map/Sector'
import { createAlphaHitArea } from './AlphaHitArea'
import RoofOcclusion, { type RoofOcclusionContent } from './RoofOcclusion'

// Roof cells cover 4x4 ground tiles. Piece coverage and directional boundaries
// follow the original roof format (also documented in Arcanum CE's roof.c).
const blockedPieces: Record<number, number[]> = {
  1: [0, 1, 4],
  3: [0, 2, 7],
  5: [7, 9, 11],
  7: [4, 9, 10],
}
const neighbors: [number, number, number][] = [
  [0, 1, 5],
  [0, -1, 1],
  [1, 0, 3],
  [-1, 0, 7],
]

export default class RoofLayer {
  declare scene: Scene
  declare map: GameMap
  declare container: Container
  declare cells: Map<string, RoofCell>
  declare hidden: Set<RoofCell>
  declare ground: (RenderedTile & { sprite: Sprite })[]
  declare objects: Map<string, { entity: Entity; sprite: Sprite }>
  declare lastLocation: string | null
  private wallOcclusionFades = new Set<string>()
  private native: RoofOcclusion | null = null
  private error: string | null = null
  private disposed = false
  private groundCoverageSynced = false
  private instancedSectors = new Set<RoofSector>()
  private loadedRoofSectors = new WeakSet<RoofSector>()
  private loadedSectorCoords = new Set<string>()
  private sectorLoadEpochs = new WeakMap<RoofSector, number>()
  private sectorBindings = new Map<
    RoofSector,
    { grid: NonNullable<RoofSector['roofs']>; rows: NonNullable<RoofSector['roofs']>; cells: (RoofData | null)[][] }
  >()

  constructor(scene: Scene, map: GameMap, content: RoofOcclusionContent | null = null) {
    this.scene = scene
    this.map = map
    this.container = scene.newGroup(map.rootGroup)
    this.cells = new Map()
    this.hidden = new Set()
    this.ground = []
    this.objects = new Map()
    this.lastLocation = null
    if (content) this.native = new RoofOcclusion(scene, map, content)
  }

  /** Captured runtime LOCATION owns FILL. Rendering alone never substitutes a
   * newer player pose; cached-map retirement deliberately retains this state. */
  refreshPosition(location: Location | readonly [number, number]): void {
    if (this.disposed) throw new Error('Roof layer disposed')
    if (!this.native) return
    const point = Array.isArray(location) ? location : [(location as Location).x, (location as Location).y]
    if (point.length !== 2 || !point.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff))
      throw new Error('Invalid captured roof LOCATION')
    try {
      this.native.refresh([point[0]!, point[1]!])
      this.lastLocation = null
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error)
      throw error
    }
  }

  snapshot() {
    if (this.disposed) return Object.freeze({ native: false, disposed: true, error: this.error })
    const state = this.native?.snapshot()
    return Object.freeze({
      native: !!state,
      identity: state?.identity ?? null,
      mapId: this.map.id,
      error: this.error,
      sourceCellCount: state?.sourceCellCount ?? 0,
      fillCount: this.hidden.size,
      sourceRoofCount: state?.sourceRoofCount ?? 0,
      fadeCount: [...this.cells.values()].filter(cell => cell.sprite.roofOcclusionPresentation?.fade).length,
      ...(state ? { enabled: state.enabled, cells: state.cells } : {}),
    })
  }

  static covers(piece: number, runtimeX: number, runtimeY: number) {
    // Runtime coordinates reverse the original SEC axes.
    const x = runtimeY % 4
    const y = runtimeX % 4
    switch (piece) {
      case 0:
        return y > 1 && x < 3
      case 1:
        return x < 3
      case 2:
        return y > 1
      case 3:
        return x < 3 || y > 1
      case 4:
        return x < 3 && y < 3
      case 5:
        return x < 3 || y < 3
      case 6:
        return x > 1 || y > 1
      case 7:
        return x > 1 && y > 1
      case 8:
        return true
      case 9:
        return x > 1 && y < 3
      case 10:
        return y < 3
      case 11:
        return x > 1
      case 12:
        return x > 1 || y < 3
      default:
        return false
    }
  }

  clearFloorGround(): void {
    this.ground.length = 0
    this.instancedSectors.clear()
    this.groundCoverageSynced = false
  }

  registerSectorFloorGround(sector: RoofSector): void {
    if (this.scene?.getSectorFloorMesh?.(sector as unknown as Sector)) {
      this.instancedSectors.add(sector)
      this.groundCoverageSynced = false
      return
    }
    for (const tile of (sector.tiles || []).flat()) {
      if (tile?.sprite) this.ground.push(tile as RenderedTile & { sprite: Sprite })
    }
    this.groundCoverageSynced = false
  }

  async addSector(sector: RoofSector) {
    if (this.disposed) throw new Error('Roof layer disposed')
    const loadEpoch = (this.sectorLoadEpochs.get(sector) ?? 0) + 1
    this.sectorLoadEpochs.set(sector, loadEpoch)
    this.native?.assertSector(sector)
    if (this.native)
      this.sectorBindings.set(sector, {
        grid: sector.roofs!,
        rows: [...sector.roofs!],
        cells: sector.roofs!.map(row => [...row]),
      })
    this.registerSectorFloorGround(sector)
    const pendingCells: Array<{
      roof: NonNullable<NonNullable<RoofSector['roofs']>[number][number]>
      cellX: number
      cellY: number
      sprite: Sprite
    }> = []
    for (let y = 0; y < (sector.roofs || []).length; y++) {
      const row = sector.roofs![y]
      if (!Array.isArray(row)) continue // Legacy archives have missing roof rows.
      for (let x = 0; x < row.length; x++) {
        const roof = row[x]
        if (!roof) continue
        if (roof.resource?.type !== 'Roof' || !Number.isInteger(roof.piece) || roof.piece < 0 || roof.piece > 12) {
          throw new Error(`Invalid converted roof at ${sector.id}/${x},${y}`)
        }
        const cellX = sector.x * 16 + x
        const cellY = sector.y * 16 + y
        this.native?.assertCell(cellX * 4 + 2, cellY * 4 + 2, roof)
        pendingCells.push({ roof, cellX, cellY, sprite: new Sprite(this.scene) })
      }
    }
    if (pendingCells.length > 0) {
      await Promise.all(pendingCells.map(({ sprite, roof }) => sprite.load(roof.resource)))
      if (this.disposed) {
        for (const { sprite } of pendingCells) sprite.iso.destroy()
        throw new Error('Roof layer disposed during sprite load')
      }
      if (this.sectorLoadEpochs.get(sector) !== loadEpoch) {
        // Sector was evicted while roof sprites were loading asynchronously; discard cleanly.
        for (const { sprite } of pendingCells) {
          if (!sprite.iso.destroyed) sprite.iso.destroy()
        }
        return
      }
      for (const { roof, cellX, cellY, sprite } of pendingCells) {
        this.native?.assertCell(cellX * 4 + 2, cellY * 4 + 2, roof)
        this.scene.addSprite(
          sprite,
          this.container,
          (cellX * 4 + 2) * Sector.TileHeight,
          (cellY * 4 + 2) * Sector.TileHeight,
          0,
          { x: -160, y: -220 },
        )
        // The original roof origin is location_xy-(120,200), relative to its
        // normalized cell center. Our entity origin is globally 20px above CE.
        // Flipped roof ART uses hotX=0, unlike generic mirrored object hotspots.
        if (roof.resource.flipped) sprite.iso.anchor.x = 1
        sprite.iso.hitArea = createAlphaHitArea(sprite.iso)
        sprite.setData({ type: 'Roof', roof })
        // Match original y-major/x-minor roof drawing in the reversed axes.
        sprite.iso.zIndex = cellX * this.map.height * 16 + cellY
        roof.sprite = sprite
        this.cells.set(`${cellX},${cellY}`, { roof, sprite, x: cellX, y: cellY })
      }
    }
    this.loadedRoofSectors.add(sector)
    this.loadedSectorCoords.add(`${sector.x},${sector.y}`)
    this.container.sortChildren()
  }

  hasLoadedSector(sector: RoofSector): boolean {
    return this.loadedRoofSectors.has(sector)
  }

  /**
   * Evicts a streamed overland sector's `16x16` roof cells and tracked sector entities when the
   * sector leaves the active 3x3 window, preventing unbounded scene-graph and `objects` growth
   * across 2,048x2,048 overland travel. No-op when `this.native` verification mode is active.
   */
  evictSector(sector: RoofSector, preserveEntityId?: string): boolean {
    if (this.disposed || this.native) return false
    this.sectorLoadEpochs.set(sector, (this.sectorLoadEpochs.get(sector) ?? 0) + 1)
    let changed = false
    if (this.instancedSectors.delete(sector)) changed = true
    this.loadedSectorCoords.delete(`${sector.x},${sector.y}`)
    if (this.loadedRoofSectors.has(sector)) {
      this.loadedRoofSectors.delete(sector)
      changed = true
    }
    const baseCellX = sector.x * 16
    const baseCellY = sector.y * 16
    for (let ry = 0; ry < 16; ry++) {
      for (let rx = 0; rx < 16; rx++) {
        const key = `${baseCellX + rx},${baseCellY + ry}`
        const existing = this.cells.get(key)
        if (!existing) continue
        this.hidden.delete(existing)
        this.cells.delete(key)
        if (existing.roof.sprite === existing.sprite) {
          delete existing.roof.sprite
        }
        if (!existing.sprite.iso.destroyed) {
          existing.sprite.iso.destroy()
        }
        changed = true
      }
    }
    const sectorEntities = (sector as unknown as { entities?: Map<string, Entity> }).entities
    if (sectorEntities) {
      for (const ent of sectorEntities.values()) {
        if (preserveEntityId && ent.id === preserveEntityId) continue
        const rawEnt = ent as unknown as {
          location?: { x?: number; y?: number }
          base?: { location?: { x?: number; y?: number } }
        }
        const loc = rawEnt.location ?? rawEnt.base?.location
        if (typeof loc?.x === 'number' && typeof loc?.y === 'number') {
          const entSecKey = `${Math.floor(loc.x / 64)},${Math.floor(loc.y / 64)}`
          if (this.loadedSectorCoords.has(entSecKey)) {
            // Preserve followers or roaming NPCs currently standing inside a still-loaded sector
            continue
          }
        }
        if (this.objects.delete(ent.id)) changed = true
      }
    }
    if (changed) {
      this.groundCoverageSynced = false
      this.lastLocation = null
    }
    return changed
  }

  /**
   * Live-patches 4x4 roof cells (`rx, ry` in `0..15`) inside `sector` during WorldEd Studio
   * painting. Detaches immutable retail `native` roof assertions once a map's roofs are customized.
   */
  async patchEditorRoofCells(
    sector: RoofSector,
    patches: ReadonlyArray<{ readonly rx: number; readonly ry: number; readonly roof: RoofData | null }>,
  ): Promise<number> {
    if (this.disposed || patches.length === 0) return 0
    if (this.native) {
      // Transition from immutable source roof occlusion verification to dynamic modder roof layer
      this.native = null
      this.sectorBindings.clear()
    }
    if (!Array.isArray(sector.roofs)) {
      sector.roofs = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null))
    }

    let count = 0
    for (const p of patches) {
      if (p.rx < 0 || p.rx >= 16 || p.ry < 0 || p.ry >= 16) continue
      const cellX = sector.x * 16 + p.rx
      const cellY = sector.y * 16 + p.ry
      const key = `${cellX},${cellY}`
      const existing = this.cells.get(key)
      if (existing) {
        this.hidden.delete(existing)
        if (!existing.sprite.iso.destroyed) existing.sprite.iso.destroy()
        this.cells.delete(key)
      }
      let row = sector.roofs[p.ry]
      if (!Array.isArray(row)) {
        row = Array.from({ length: 16 }, () => null)
        sector.roofs[p.ry] = row
      }
      if (!p.roof) {
        row[p.rx] = null
        count++
        continue
      }

      const roofCopy: RoofData = {
        ...p.roof,
        piece: Number.isInteger(p.roof.piece) && p.roof.piece >= 0 && p.roof.piece <= 12 ? p.roof.piece : 8,
      }
      row[p.rx] = roofCopy
      const sprite = new Sprite(this.scene)
      try {
        await sprite.load(roofCopy.resource)
        if (this.disposed) {
          sprite.iso.destroy()
          return count
        }
        this.scene.addSprite(
          sprite,
          this.container,
          (cellX * 4 + 2) * Sector.TileHeight,
          (cellY * 4 + 2) * Sector.TileHeight,
          0,
          { x: -160, y: -220 },
        )
        if (roofCopy.resource.flipped) sprite.iso.anchor.x = 1
        sprite.iso.hitArea = createAlphaHitArea(sprite.iso)
        sprite.setData({ type: 'Roof', roof: roofCopy })
        sprite.iso.zIndex = cellX * this.map.height * 16 + cellY
        roofCopy.sprite = sprite
        this.cells.set(key, { roof: roofCopy, sprite, x: cellX, y: cellY })
      } catch {
        if (!sprite.iso.destroyed) sprite.iso.destroy()
      }
      count++
    }

    this.lastLocation = null
    this.container.sortChildren()
    return count
  }

  updateVisibility(location: Location | null | undefined) {
    if (!location) return
    if (this.disposed) throw new Error('Roof layer disposed')
    if (this.native)
      for (const [sector, binding] of this.sectorBindings) {
        if (
          sector.roofs !== binding.grid ||
          binding.rows.some(
            (row, y) => sector.roofs![y] !== row || row.some((cell, x) => cell !== binding.cells[y]![x]),
          )
        )
          throw new Error('Loaded roof sector allocation changed')
        this.native.assertSector(sector)
      }
    const key = `${location.x},${location.y}`
    if (key === this.lastLocation) return
    this.lastLocation = key
    const prevHidden = !this.native && this.hidden.size > 0 ? new Set(this.hidden) : null
    for (const cell of this.hidden) cell.sprite.iso.visible = true
    this.hidden.clear()
    const start = this.cells.get(`${Math.floor(location.x / 4)},${Math.floor(location.y / 4)}`)
    // Hide the connected roof above the player, stopping at the format's edge
    // pieces. Restore the previous roof when exiting or entering another one.
    const pending: [RoofCell, number][] =
      !this.native && start && RoofLayer.covers(start.roof.piece, location.x, location.y) ? [[start, 0]] : []
    while (pending.length) {
      const [cell, direction] = pending.pop()!
      if (this.hidden.has(cell) || blockedPieces[direction]?.includes(cell.roof.piece)) continue
      cell.sprite.iso.visible = false
      this.hidden.add(cell)
      for (const [dx, dy, incoming] of neighbors) {
        const next = this.cells.get(`${cell.x + dx},${cell.y + dy}`)
        if (next) pending.push([next, incoming])
      }
    }
    if (this.native)
      for (const cell of this.cells.values()) {
        this.native.assertCell(cell.x * 4 + 2, cell.y * 4 + 2, cell.roof)
        const presentation = this.native.presentation(cell.x * 4 + 2, cell.y * 4 + 2)
        if (!presentation) throw new Error('Roof sprite has no original source cell')
        cell.sprite.setRoofOcclusion(presentation)
        cell.sprite.iso.visible = !presentation.fill
        if (presentation.fill) this.hidden.add(cell)
      }
    const hiddenUnchanged =
      !this.native &&
      (prevHidden === null
        ? this.hidden.size === 0
        : prevHidden.size === this.hidden.size && [...this.hidden].every(c => prevHidden.has(c)))
    // Covered interiors are omitted beneath visible roofs. Skip rescanning all
    // 36,864 floor tiles when outdoor roof coverage did not change on this step.
    if (this.native || !this.groundCoverageSynced || !hiddenUnchanged) {
      let groundChanged = false
      for (const tile of this.ground) {
        const nextVis = this.native
          ? !this.isCovered(tile.location)
          : tile.outdoor !== false || !this.isCovered(tile.location)
        const iso = tile.sprite.iso
        if (iso.visible !== nextVis) {
          iso.visible = nextVis
          groundChanged = true
        }
      }
      if (this.instancedSectors.size > 0) {
        const nativeMode = Boolean(this.native)
        for (const sector of this.instancedSectors) {
          const floorMesh = this.scene?.getSectorFloorMesh?.(sector as unknown as Sector)
          if (floorMesh) {
            floorMesh.updateRoofCoverage(nativeMode, (gx, gy) => this.isCovered({ x: gx, y: gy } as Location))
          }
        }
      }
      if (groundChanged) Sprite.bumpGroundCullingEpoch()
      this.groundCoverageSynced = true
    }
    for (const { entity, sprite } of this.objects.values()) {
      if (entity.map && entity.map !== this.map) continue
      const position = entity.base.location
      const tile = this.native ? null : this.map.getTile(position.x, position.y)
      sprite.iso.visible =
        entity.ground !== false &&
        !(entity.scriptOff ?? entity.base.flags.has('Off')) &&
        !entity.base.flags.has('Inventory') &&
        !entity.base.flags.has('Destroyed') &&
        (this.native ? !this.isCovered(position, true) : tile?.outdoor !== false || !this.isCovered(position, true))
    }
  }

  /** Complete wall-reference sets are converted to native zero/one transitions.
   * Only local state changes; source records and shared ART remain untouched. */
  setWallOcclusionFades(runtimeLocations: readonly (readonly [number, number])[]): void {
    if (!Array.isArray(runtimeLocations) || runtimeLocations.length > 64)
      throw new Error('Invalid wall roof fade coverage')
    const next = new Set<string>()
    for (const point of runtimeLocations) {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        !point.every(value => Number.isSafeInteger(value) && value >= 0)
      )
        throw new Error('Invalid wall roof fade location')
      next.add(`${Math.floor(point[0] / 4)},${Math.floor(point[1] / 4)}`)
    }
    if (next.size === this.wallOcclusionFades.size && [...next].every(key => this.wallOcclusionFades.has(key))) return
    if (this.disposed) throw new Error('Roof layer disposed')
    if (this.native) {
      const changes: { location: readonly [number, number]; enabled: boolean }[] = []
      const point = (key: string): readonly [number, number] => {
        const [x, y] = key.split(',').map(Number)
        return [x! * 4 + 2, y! * 4 + 2]
      }
      for (const key of this.wallOcclusionFades)
        if (!next.has(key)) changes.push({ location: point(key), enabled: false })
      for (const key of next)
        if (!this.wallOcclusionFades.has(key)) changes.push({ location: point(key), enabled: true })
      this.native.applyFades(changes)
    }
    this.wallOcclusionFades = next
    this.groundCoverageSynced = false
    // Coverage may change while the controlled PC remains on the same tile.
    this.lastLocation = null
  }

  trackEntity(entity: Entity, sprite: Sprite) {
    if (this.disposed) throw new Error('Roof layer disposed')
    this.objects.set(entity.id, { entity, sprite })
  }

  isCovered(location: Location, checkFaded = false) {
    if (this.native) return this.native.covers([location.x, location.y], checkFaded)
    const x = location.x + 3
    const y = location.y + 3
    const cell = this.cells.get(`${Math.floor(x / 4)},${Math.floor(y / 4)}`)
    return !!(
      cell &&
      !this.hidden.has(cell) &&
      (checkFaded || (!cell.roof.fade && !this.wallOcclusionFades.has(`${cell.x},${cell.y}`))) &&
      RoofLayer.covers(cell.roof.piece, x, y)
    )
  }

  /** Source ground selects native coverage. Legacy maps retain their converted
   * outdoor hint until a whole-SEC visual profile is explicitly admitted. */
  isInteriorVisible(location: Location, checkFaded = false): boolean {
    return this.native
      ? !this.isCovered(location, checkFaded)
      : this.map.getTile(location.x, location.y)?.outdoor !== false || !this.isCovered(location, checkFaded)
  }

  dispose(): void {
    if (this.disposed) return
    for (const cell of this.cells.values()) {
      cell.sprite.setRoofOcclusion(null)
      cell.sprite.iso.visible = true
    }
    this.native?.dispose()
    this.native = null
    this.disposed = true
    this.cells.clear()
    this.hidden.clear()
    this.ground.length = 0
    this.instancedSectors.clear()
    this.objects.clear()
    this.wallOcclusionFades.clear()
    this.sectorBindings.clear()
    // A retained disposed layer must not retain the retired world/scene graph.
    this.scene = null!
    this.map = null!
    this.container = null!
  }
}
