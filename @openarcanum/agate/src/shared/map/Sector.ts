export interface Tile {
  type?: unknown
  blocked?: boolean
  location?: Location
  [key: string]: unknown
}
export interface SectorTileScriptDocument {
  readonly ordinal: number
  readonly location: number
  readonly x: number
  readonly y: number
  readonly flags: number
  readonly counters: number
  readonly scriptId: number
}
export interface SectorScriptDocument {
  readonly flags: number
  readonly counters: number
  readonly scriptId: number
}
export interface SectorMetadataDocument {
  readonly townmapInfo: number
  readonly aptitudeAdjustment: number
  readonly lightScheme: number
  readonly sounds: { readonly flags: number; readonly musicScheme: number; readonly ambientScheme: number }
}
export interface SectorDocument {
  tiles: (Tile | null | undefined)[][]
  lights?: Record<string, unknown>[]
  roofs?: unknown[]
  roof?: unknown[]
  tileScripts?: SectorTileScriptDocument[]
  sectorScript?: SectorScriptDocument | null
  metadata?: SectorMetadataDocument | null
}
import type GameMap from './GameMap'
import type Entity from '../entity/Entity'
import type {
  EntityAllocationLease,
  InitialSpatialAcquisition,
  InitialSpatialAcquisitionRecorder,
} from '../entity/Manager'
import type GameEngine from '../GameEngine'
import type AssetLoader from '../assets/AssetLoader'
import type { SectorFlatBufferView } from '../cache/RuntimeFlatBufferCache'
import type EventEmitter from '../misc/EventEmitter'

import Location from '../Location'

export interface InitialSectorAcquisition {
  readonly actor: WeakRef<Entity>
  readonly lease: EntityAllocationLease
  readonly id: string
  readonly sourcePath: string
  readonly mapId: string
  readonly location: readonly [number, number]
}
export default class Sector {
  readonly #initialRecorder: InitialSpatialAcquisitionRecorder | null
  #initialAcquisitions: InitialSectorAcquisition[] | null = []

  declare map: GameMap
  declare gameEngine: GameEngine
  declare tiles: (Tile | null | undefined)[][]
  declare roofs: unknown[]
  declare lights: Array<Record<string, unknown>>
  declare tileScripts: SectorTileScriptDocument[]
  declare sectorScript: SectorScriptDocument | null
  declare metadata: SectorMetadataDocument | null
  declare entities: Map<string, Entity>
  declare flatBufferView: SectorFlatBufferView | null
  declare id: string
  declare x: number
  declare y: number

  static get TileWidth(): number {
    return 80
  }
  static get TileWidthHalf(): number {
    return 40
  }

  static get TileHeight(): number {
    return 40
  }

  static get TileHeightHalf(): number {
    return 20
  }

  static get Width(): number {
    return 64
  }
  static get Height(): number {
    return 64
  }

  /**
   *
   * @param map
   */
  constructor(map: GameMap) {
    this.map = map
    this.gameEngine = map.gameEngine
    this.flatBufferView = null
    // Keep this transport type-only: Location -> Sector must not import the
    // Manager -> Npc -> Waypoint -> Location runtime chain. The server boundary
    // authenticates this recorder through captured genuine Manager intrinsics.
    const manager = map.entityManager
    this.#initialRecorder =
      typeof manager?.initialSpatialAcquisitionRecorder === 'function'
        ? manager.initialSpatialAcquisitionRecorder()
        : null
    if (!this.#initialRecorder) this.#initialAcquisitions = null

    //this.onEntityLoad = null
  }

  /**
   *
   * @returns {AssetLoader}
   */
  get assetLoader(): AssetLoader {
    return this.gameEngine.assetLoader
  }

  /**
   *
   * @returns {EventEmitter}
   */
  get events(): EventEmitter {
    return this.gameEngine.events
  }

  /**
   *
   * @param x
   * @param y
   * @returns {string}
   */
  static makeId(x: number, y: number): string {
    return `${x}x${y}` // (y *  this.height) + this.width
  }

  /**
   *
   * @param x
   * @param y
   * @returns {boolean|Event|*}
   */
  isTileBlocked(x: number, y: number): boolean {
    const tile = this.getTile(x, y)
    if (!tile || tile.blocked) {
      return true
    }

    return false
  }

  /**
   *
   * @param x
   * @param y
   * @returns {*}
   */
  getTile(x: number, y: number): Tile | null | undefined {
    if (!this.tiles || !this.tiles[y]) {
      return null
    }

    const tile = this.tiles[y][x]
    return tile
  }

  /**
   *
   * @returns {Object}
   * @param location
   */
  getTileFromLocation(location: Location) {
    return this.getTile(location.tileX, location.tileY)
  }

  /**
   *
   * @param entity
   * @param location
   * @returns {boolean}
   */
  addEntity(entity: Entity, location: Location | null | undefined = null) {
    if (this.entities.has(entity.id)) {
      lll(`Duplicate entity!!! ${entity.id}`, entity)

      return false
    }

    if (!location) {
      location = entity.base.location
    }

    const tile = this.getTileFromLocation(location)

    if (!tile) throw new Error('Entity requires a loaded tile')
    this.addEntityToTile(tile, entity)

    this.entities.set(entity.id, entity)
    const recorder = this.#initialRecorder
    if (
      recorder &&
      this.#initialAcquisitions &&
      this.map.entityManager.initialSpatialAcquisitionRecorder() === recorder
    ) {
      const point = entity.base.location
      if (
        location !== point ||
        entity.map !== this.map ||
        !Number.isSafeInteger(point.x) ||
        !Number.isSafeInteger(point.y) ||
        point.sectorX !== this.x ||
        point.sectorY !== this.y ||
        this.map.entityManager.entities.get(entity.id) !== entity
      )
        throw new Error('Initial spatial acquisition requires its actual registered native pose')
      this.#initialAcquisitions.push(
        Object.freeze({
          actor: new WeakRef(entity),
          lease: recorder.capture(entity),
          id: entity.id,
          sourcePath: entity.sourcePath,
          mapId: this.map.id,
          location: Object.freeze([point.x, point.y]) as readonly [number, number],
        }),
      )
    }
  }

  /** One read after the Manager interval closes. A caller supplies no rows or
   * insertion indices; successful addEntity calls are the only private writer. */
  takeInitialSpatialAcquisitions(acquisition: InitialSpatialAcquisition): Readonly<{
    recorder: InitialSpatialAcquisitionRecorder
    rows: readonly InitialSectorAcquisition[]
  }> {
    if (!this.#initialRecorder || this.#initialRecorder.acquisition !== acquisition || !this.#initialAcquisitions)
      throw new Error('Initial Sector acquisitions are foreign, unavailable or consumed')
    this.map.entityManager.assertInitialSpatialAcquisition(acquisition, this.#initialRecorder)
    const rows = Object.freeze(this.#initialAcquisitions)
    this.#initialAcquisitions = null
    return Object.freeze({ recorder: this.#initialRecorder, rows })
  }

  /**
   *
   * @param tile
   * @param types
   * @returns {*}
   */
  getTileEntities(tile: Tile, types: (string | import('../misc/Enum').EnumItem)[]): Record<string, Entity> {
    const result: Record<string, Entity> = {}
    for (const type of types) {
      const list = tile[String(type)] as Record<string, Entity> | undefined
      if (!list) {
        continue
      }

      for (const id in list) {
        result[id] = list[id]
      }
    }

    return result
  }

  /**
   *
   * @param tile
   * @param entity
   */
  addEntityToTile(tile: Tile, entity: Entity) {
    const name = String(entity.base.type)
    if (!tile[name]) {
      tile[name] = {
        //count: 0
      }
      //lll(`Replacing entity: ${name}`)
    }

    ;(tile[name] as Record<string, Entity>)[entity.id] = entity
    //tile[name].count++
  }

  /**
   *
   * @param tile
   * @param entity
   */
  removeEntityFromTile(tile: Tile, entity: Entity) {
    const name = String(entity.base.type)
    if (!tile[name] || !(tile[name] as Record<string, Entity>)[entity.id]) {
      lll(`entity not found`)
      return
    }

    delete (tile[name] as Record<string, Entity>)[entity.id]
    //tile[name].count--
  }

  /**
   *
   * @param path
   * @param x
   * @param y
   * @returns {Promise<void>}
   */
  async load(path: string, x: number, y: number) {
    lll(`Loading sector: ${path}`)

    const data = (await this.assetLoader.loadJsonFile(`${path}/Sector.json`)) as SectorDocument | null
    ///lll(`...Loaded`)

    if (!data || !Array.isArray(data.tiles)) {
      throw new Error(`Invalid or missing converted sector: ${path}/Sector.json`)
    }

    // The legacy converter keeps SEC tile rows in original y/x order, but
    // reverses the packed x/y location of every entity and light. Runtime
    // coordinates follow those entities, so transpose whole tiles (including
    // blocking flags) rather than reflecting only their rendered positions.
    // AssetLoader caches JSON; locations, sprites and occupants belong to this
    // sector instance and must never be attached to the cached source objects.
    const rawTiles = data.tiles
    this.tiles = Array.from({ length: Sector.Height }, (_, ty) =>
      Array.from({ length: Sector.Width }, (_, tx) => {
        const raw = rawTiles[tx]?.[ty]
        return raw && typeof raw === 'object' ? ({ ...raw } as Tile) : (raw as unknown as Tile)
      }),
    )
    this.x = x
    this.y = y
    this.id = Sector.makeId(x, y)

    // Light locations already use the converter's reversed entity axes.
    const rawLights = data.lights || []
    this.lights = rawLights.map(light =>
      light && typeof light === 'object'
        ? ({
            ...(light as Record<string, unknown>),
            ...((light as { resource?: unknown }).resource &&
            typeof (light as { resource?: unknown }).resource === 'object'
              ? { resource: { ...(light as { resource: Record<string, unknown> }).resource } }
              : {}),
          } as (typeof this.lights)[number])
        : light,
    )
    const rawRoofs = data.roofs || data.roof || []
    // Older archives contain null rows where roof conversion failed. Preserve
    // that missing data; transpose only an actual roof grid, without inventing
    // roof graphics or enabling the unfinished roof renderer.
    const cloneRoofCell = (cell: unknown) =>
      cell && typeof cell === 'object'
        ? {
            ...(cell as Record<string, unknown>),
            ...((cell as { resource?: unknown }).resource &&
            typeof (cell as { resource?: unknown }).resource === 'object'
              ? { resource: { ...(cell as { resource: Record<string, unknown> }).resource } }
              : {}),
          }
        : cell
    this.roofs = rawRoofs.some(Array.isArray)
      ? Array.from({ length: rawRoofs.length }, (_, ry) =>
          Array.from({ length: rawRoofs.length }, (_, rx) => cloneRoofCell((rawRoofs[rx] as unknown[] | null)?.[ry])),
        )
      : rawRoofs.map(cloneRoofCell)
    this.tileScripts = Array.isArray(data.tileScripts) ? data.tileScripts.map(row => ({ ...row })) : []
    this.sectorScript = data.sectorScript ? { ...data.sectorScript } : null
    this.metadata = data.metadata
      ? {
          ...data.metadata,
          sounds: { ...data.metadata.sounds },
        }
      : null

    this.events.emit(`Sector:Loading`, this)

    for (let ty = 0; ty < Sector.Height; ty++) {
      for (let tx = 0; tx < Sector.Width; tx++) {
        const tile = this.getTile(tx, ty)
        if (!tile) {
          continue
        }

        tile.location = Location.make(x, y, tx, ty)

        // if (this.onTileLoad) {
        //   await this.onTileLoad(tile)
        // }

        //this.events.emit('Sector:TileLoading', tile)
      }
    }

    this.entities = new Map()
    if (
      typeof this.assetLoader.loadSectorFlatBuffer === 'function' &&
      (this.assetLoader.canLoadSectorFlatBuffer?.() || this.assetLoader.fbCache)
    ) {
      this.flatBufferView = await this.assetLoader.loadSectorFlatBuffer(`${path}/Sector.json`)
    }
    await this.map.loadEntities(path, this)

    this.events.emit(`Sector:Loaded`, this)
  }

  /**
   *
   * @param callback
   */
  inspectTiles(callback: (tile: Tile | null | undefined, x: number, y: number) => unknown) {
    for (let ty = 0; ty < Sector.Height; ty++) {
      for (let tx = 0; tx < Sector.Width; tx++) {
        const tile = this.getTile(tx, ty)
        if (callback(tile, tx, ty) === false) {
          return
        }
      }
    }
  }
}
