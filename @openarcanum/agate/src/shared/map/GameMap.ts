/** Absolute runtime sector axes, matching converted Sector/<runtimeX>/<runtimeY>. */
export interface LoadedSectorRegion {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface MapTileBounds {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}
export const MAX_LOADED_SECTORS = 4096
export interface MapDocument {
  width: number
  height: number
  startLocation?: unknown
  lighting?: unknown
  loadedSectorRegion?: unknown
  nonSpatialEntities?: unknown
}
import { isAbsolute, relative } from 'node:path'
import type GameEngine from '../GameEngine'
import type AssetLoader from '../assets/AssetLoader'
import type EventEmitter from '../misc/EventEmitter'

import Manager from '../entity/Manager'
import Location from '../Location'
import Sector from './Sector'

import PathFind from './PathFind'

import Entity from '../entity/Entity'

import { SectorGrid } from './SectorGrid'
import Utils from '../misc/Utils'

import * as Enums from '../entity/Enums'
import GameWorld from '../GameWorld'

export default class GameMap {
  declare startLocation: [number, number] | null
  declare lighting: unknown

  declare id: string
  declare world: GameWorld
  declare pathFind: PathFind
  declare isLoaded: boolean
  declare isLoading: boolean
  declare sectors: SectorGrid<Sector>
  declare center: Location
  declare path: string
  declare name: string
  declare width: number
  declare height: number
  loadedSectorRegion: LoadedSectorRegion | null = null
  private loadedSectors = new Map<string, Sector>()
  private sectorLoads = new Map<string, Promise<Sector>>()
  private streamedSectorIds = new Set<string>()
  private missingStreamedSectors = new Set<string>()
  /** Held items retain their original coordinates without requiring terrain there. */
  private nonSpatialEntities: readonly string[] = []

  /**
   *
   * @param world
   * @param id
   */
  constructor(world: GameWorld, id: string) {
    this.world = world
    this.id = id

    this.pathFind = new PathFind(this)
    this.isLoaded = false

    this.sectors = new SectorGrid(this)
  }

  /**
   *
   * @returns {GameEngine}
   */
  get gameEngine(): GameEngine {
    return this.world.gameEngine
  }

  /**
   *
   * @returns {Manager}
   */
  get entityManager(): Manager {
    return this.world.entityManager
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
   * @returns {number[]}
   */
  getCenterLocation(): Location {
    return this.center
  }

  /**
   *
   * @returns {number[]}
   */
  getStartLocation(): Location {
    // Imported legacy maps retain their historical development spawn. Owned
    // modules may declare an integer tile in Map.json without engine edits.
    return new Location(this.startLocation || [92, 99])
  }

  /**
   *
   * @param x
   * @param y
   * @returns {string}
   */
  getSectorPath(x: number, y: number): string {
    // Archive directories are originalY/originalX, which are runtimeX/runtimeY
    // because the legacy converter reverses entity location coordinates.
    return `${this.path}/Sector/${x}/${y}`
  }

  isSectorInLoadedRegion(x: number, y: number): boolean {
    if (
      ![x, y, this.width, this.height].every(Number.isSafeInteger) ||
      this.width < 1 ||
      this.height < 1 ||
      x < 0 ||
      y < 0 ||
      x >= this.width ||
      y >= this.height
    )
      return false
    if (this.streamedSectorIds.size > 0) {
      const id = Sector.makeId(x, y)
      if (this.streamedSectorIds.has(id) || this.loadedSectors?.has(id)) return true
    }
    const region = this.loadedSectorRegion
    return !region || (x >= region.x && y >= region.y && x < region.x + region.width && y < region.y + region.height)
  }

  /** Eager hosts and replicas enumerate this finite declaration, never world area. */
  getLoadableSectorCoordinates(): readonly (readonly [number, number])[] {
    const region = this.loadedSectorRegion || { x: 0, y: 0, width: this.width, height: this.height }
    const count = region.width * region.height
    if (!Number.isSafeInteger(count) || count < 1 || count > MAX_LOADED_SECTORS) {
      throw new Error('Map exceeds the loaded sector limit; declare a bounded loadedSectorRegion')
    }
    const coordinates: [number, number][] = []
    for (let y = region.y; y < region.y + region.height; y++) {
      for (let x = region.x; x < region.x + region.width; x++) coordinates.push([x, y])
    }
    return coordinates
  }

  isOverlandStreamed(): boolean {
    return this.streamedSectorIds.size > 0
  }

  /** Inclusive absolute tile bounds; dimensions and source paths are never rebased. */
  getTileBounds(): MapTileBounds {
    if (this.streamedSectorIds.size > 0) {
      return { minX: 0, minY: 0, maxX: this.width * Sector.Width - 1, maxY: this.height * Sector.Height - 1 }
    }
    const region = this.loadedSectorRegion || { x: 0, y: 0, width: this.width, height: this.height }
    return {
      minX: region.x * Sector.Width,
      minY: region.y * Sector.Height,
      maxX: (region.x + region.width) * Sector.Width - 1,
      maxY: (region.y + region.height) * Sector.Height - 1,
    }
  }

  /**
   *
   * @param path
   * @returns {Promise<boolean>}
   */
  async load(path: string, landing?: Location): Promise<boolean> {
    if (this.isLoaded) {
      if (landing) await this.ensureLocationLoaded(landing)
      return true
    }
    this.path = path
    this.name = ``
    this.isLoading = true
    this.isLoaded = false

    this.events.emit(`Map:Loading`, this)

    console.info(`Loading map: ${path}`)
    let data = (await this.assetLoader.loadJsonFile(`${path}/Map.json`)) as MapDocument | null

    if (
      !data ||
      !Number.isSafeInteger(data.width) ||
      !Number.isSafeInteger(data.height) ||
      data.width < 1 ||
      data.height < 1 ||
      !Number.isSafeInteger(data.width * Sector.Width) ||
      !Number.isSafeInteger(data.height * Sector.Height)
    ) {
      throw new Error(`Invalid or missing converted map: ${path}/Map.json`)
    }
    this.width = data.height
    this.height = data.width
    this.loadedSectorRegion = null
    if (Object.hasOwn(data, 'loadedSectorRegion')) {
      const value = data.loadedSectorRegion
      if (
        !value ||
        typeof value !== 'object' ||
        Array.isArray(value) ||
        Object.keys(value).length !== 4 ||
        !['x', 'y', 'width', 'height'].every(key => Object.hasOwn(value, key))
      ) {
        throw new Error(`Invalid converted map loaded sector region: ${path}/Map.json`)
      }
      const region = value as LoadedSectorRegion
      if (
        ![region.x, region.y, region.width, region.height].every(Number.isSafeInteger) ||
        region.x < 0 ||
        region.y < 0 ||
        region.width < 1 ||
        region.height < 1 ||
        region.x + region.width > this.width ||
        region.y + region.height > this.height ||
        region.width * region.height > MAX_LOADED_SECTORS
      ) {
        throw new Error(`Invalid converted map loaded sector region: ${path}/Map.json`)
      }
      this.loadedSectorRegion = Object.freeze({ x: region.x, y: region.y, width: region.width, height: region.height })
      if (!Object.hasOwn(data, 'startLocation'))
        throw new Error(`A loaded sector region requires an explicit map start location: ${path}/Map.json`)
    }
    if (Object.hasOwn(data, 'startLocation')) {
      const location = data.startLocation
      if (
        !Array.isArray(location) ||
        location.length !== 2 ||
        !location.every(Number.isSafeInteger) ||
        location[0] < 0 ||
        location[1] < 0 ||
        location[0] >= this.width * Sector.Width ||
        location[1] >= this.height * Sector.Height ||
        !this.isSectorInLoadedRegion(Math.floor(location[0] / Sector.Width), Math.floor(location[1] / Sector.Height))
      ) {
        throw new Error(`Invalid converted map start location: ${path}/Map.json`)
      }
      this.startLocation = [...location] as [number, number]
    } else this.startLocation = null
    this.nonSpatialEntities = this.validateNonSpatialDeclaration(data.nonSpatialEntities)
    this.lighting = data.lighting ? structuredClone(data.lighting) : null
    this.center = new Location([(this.width / 2) * 64, (this.height / 2) * 64])

    this.sectors.clear()

    /*let promises = []
    for (let col = 0; col < this.height; col++) {
      this.sectors[col] = []
      for (let row = 0; row < this.width; row++) {
        promises.push(this.loadSector(row, col))
      }
    }

    await Promise.all(promises)
*/

    const initialLocation = landing || (this.startLocation ? new Location(this.startLocation) : this.center)
    this.validateLocation(initialLocation)
    await this.sectors.load(initialLocation.sectorX, initialLocation.sectorY)
    await this.loadNonSpatialInventory()

    this.isLoading = false
    this.isLoaded = true

    this.events.emit(`Map:Loaded`, this)
    return true
  }

  /**
   *
   * @param x
   * @param y
   * @returns {Promise<void>}
   */
  async loadSector(x: number, y: number): Promise<Sector> {
    if (!this.isSectorInLoadedRegion(x, y)) throw new Error('Sector is outside the declared loaded map region')
    this.loadedSectors ||= new Map()
    this.sectorLoads ||= new Map()
    const key = Sector.makeId(x, y),
      existing = this.loadedSectors.get(key)
    if (existing) return existing
    if (this.streamedSectorIds.size > 0 && this.missingStreamedSectors.has(key)) {
      return null as unknown as Sector
    }
    const pending = this.sectorLoads.get(key)
    if (pending) return pending
    const sector = new Sector(this),
      loading = sector
        .load(this.getSectorPath(x, y), x, y)
        .then(() => {
          this.loadedSectors.set(key, sector)
          return sector
        })
        .catch(error => {
          if (
            this.streamedSectorIds.size > 0 &&
            error instanceof Error &&
            error.message.includes('Invalid or missing converted sector:')
          ) {
            this.missingStreamedSectors.add(key)
            this.streamedSectorIds.delete(key)
            return null as unknown as Sector
          }
          throw error
        })
    this.sectorLoads.set(key, loading)
    try {
      return await loading
    } finally {
      if (this.sectorLoads.get(key) === loading) this.sectorLoads.delete(key)
    }
  }

  private validateLocation(location: Location): void {
    if (
      !Number.isSafeInteger(location.x) ||
      !Number.isSafeInteger(location.y) ||
      location.x < 0 ||
      location.y < 0 ||
      location.x >= this.width * Sector.Width ||
      location.y >= this.height * Sector.Height
    )
      throw new Error('Map landing is outside its bounds')
    if (!this.isSectorInLoadedRegion(location.sectorX, location.sectorY))
      throw new Error('Map landing is outside the declared loaded region')
  }

  async ensureLocationLoaded(location: Location): Promise<void> {
    if (this.streamedSectorIds.size > 0 && !this.isSectorInLoadedRegion(location.sectorX, location.sectorY)) {
      await this.streamToLocation(location)
      return
    }
    this.validateLocation(location)
    if (!this.getActiveSectors().some(sector => sector.x === location.sectorX && sector.y === location.sectorY)) {
      await this.sectors.load(location.sectorX, location.sectorY)
    }
    if (!this.getTile(location.x, location.y)) throw new Error('Map landing requires a loaded tile')
  }

  async streamToLocation(location: Location): Promise<void> {
    if (
      !Number.isSafeInteger(location.x) ||
      !Number.isSafeInteger(location.y) ||
      location.x < 0 ||
      location.y < 0 ||
      location.x >= this.width * Sector.Width ||
      location.y >= this.height * Sector.Height
    ) {
      throw new Error('Map landing is outside its bounds')
    }
    if (this.loadedSectorRegion) {
      for (const existingKey of this.loadedSectors.keys()) this.streamedSectorIds.add(existingKey)
      const w = Math.max(4, this.loadedSectorRegion.width)
      const h = Math.max(4, this.loadedSectorRegion.height)
      const nextX = Math.max(0, Math.min(this.width - w, location.sectorX - Math.floor(w / 2)))
      const nextY = Math.max(0, Math.min(this.height - h, location.sectorY - Math.floor(h / 2)))
      for (let sy = Math.max(0, location.sectorY - 2); sy <= Math.min(this.height - 1, location.sectorY + 2); sy++) {
        for (let sx = Math.max(0, location.sectorX - 2); sx <= Math.min(this.width - 1, location.sectorX + 2); sx++) {
          this.streamedSectorIds.add(Sector.makeId(sx, sy))
        }
      }
      for (let sy = nextY; sy < nextY + h; sy++) {
        for (let sx = nextX; sx < nextX + w; sx++) {
          this.streamedSectorIds.add(Sector.makeId(sx, sy))
        }
      }
      this.loadedSectorRegion = Object.freeze({ x: nextX, y: nextY, width: w, height: h })
    }
    await this.sectors.load(location.sectorX, location.sectorY)
    if (!this.getTile(location.x, location.y)) throw new Error('Map landing requires a loaded tile')
  }

  /**
   *
   * @param path
   * @param target
   * @returns {Promise<void>}
   */
  async loadEntities(path: string, target: ((entity: Entity) => unknown) | { addEntity(entity: Entity): unknown }) {
    console.debug(`Loading entities: ${path}`)

    let entityTypes = await this.assetLoader.findDirs(`${path}/`)

    let dirFiles = []
    for (const key of entityTypes instanceof Map
      ? entityTypes.keys()
      : entityTypes.map(name => Utils.getFileName(name))) {
      dirFiles.push(this.assetLoader.findFiles(`${path}/${key}`, `.json`))
    }

    dirFiles = await Promise.all(dirFiles)

    const filenames: string[] = []
    for (let entityFiles of dirFiles) {
      for (const filename of entityFiles instanceof Map
        ? [...entityFiles.values()]
            .filter(value => !(value instanceof Map))
            .map(value => (value as import('../assets/AssetLoader').ArchiveEntry).name)
        : entityFiles) {
        filenames.push(filename)
      }
    }

    const docs = await this.assetLoader.loadJsonFiles(filenames)
    const batchEntries = filenames.map((filename, idx) => {
      const sourcePath = this.entitySourcePath(filename)
      return {
        id: Utils.getFileBase(filename),
        raw: docs[idx] as import('../GameWorld').RawEntityDocument,
        prepare: (entity: Entity) => {
          entity.map = this
          entity.sourcePath = sourcePath
        },
      }
    })
    const entityList =
      typeof (this.entityManager as unknown as { newEntitiesBatch?: unknown }).newEntitiesBatch === 'function'
        ? this.entityManager.newEntitiesBatch(batchEntries)
        : await Promise.all(
            batchEntries.map(async entry => {
              const entity = await this.entityManager.newEntity(entry.id, entry.raw)
              entry.prepare(entity)
              return entity
            }),
          )
    for (const entity of entityList) {
      this.events.emit('Map:NewEntity', this, entity)
    }

    for (let entity of entityList) {
      if (typeof target === `function`) {
        target(entity)
      } else {
        target.addEntity(entity)
      }
    }
  }

  /**
   *
   * @param path
   * @returns {Promise<Entity>}
   */
  async loadEntity(path: string) {
    const entity = await this.createEntity(path)
    this.events.emit('Map:NewEntity', this, entity)
    return entity
  }

  /** Loose files and archive entries must identify the same converted object. */
  private entitySourcePath(filename: string): string {
    const name = (isAbsolute(filename) ? relative(AGate.getAppPath(), filename) : filename)
      .replaceAll('\\', '/')
      .replace(/^\.\//, '')
    if (
      !name ||
      /[\\:\x00-\x1f\x7f]/.test(name) ||
      name.split('/').some(part => !part || part === '.' || part === '..')
    ) {
      throw new Error('Converted entity resolved outside its data root')
    }
    return name
  }

  private async createEntity(path: string): Promise<Entity> {
    //AGate.Utils.logError(`Loading entity: ${path}`)

    const sourcePath = this.entitySourcePath(path)
    let data = (await this.assetLoader.loadJsonFile(`${path}`)) as import('../GameWorld').RawEntityDocument

    let id = Utils.getFileBase(path)
    let entity = await this.entityManager.newEntity(id, data)
    entity.map = this
    // Runtime GUIDs can be renamed when two converted records share a basename.
    // The full converted entry identifies the same object on every replica.
    entity.sourcePath = sourcePath
    return entity
  }

  private inventoryPath(path: string): { x: number; y: number } | null {
    const parts = path.split('/')
    if (
      parts.length !== 6 ||
      parts[0] !== this.id ||
      parts[1] !== 'Sector' ||
      !/^(0|[1-9]\d*)$/.test(parts[2]) ||
      !/^(0|[1-9]\d*)$/.test(parts[3]) ||
      !parts[5].endsWith('.json') ||
      parts.some(part => !part || part.trim() !== part || part === '.' || part === '..') ||
      /[\\:\x00-\x1f\x7f]/.test(path)
    )
      return null
    const x = Number(parts[2]),
      y = Number(parts[3])
    return Number.isSafeInteger(x) && Number.isSafeInteger(y) && x < this.width && y < this.height ? { x, y } : null
  }

  private validateNonSpatialDeclaration(value: unknown): readonly string[] {
    if (value === undefined) return []
    const itemTypes = new Set([
      'Weapon',
      'Ammo',
      'Armor',
      'Gold',
      'Food',
      'Scroll',
      'Key',
      'KeyRing',
      'Written',
      'Generic',
    ])
    if (
      !Array.isArray(value) ||
      value.length > 1024 ||
      new Set(value).size !== value.length ||
      value.some(entry => {
        if (typeof entry !== 'string' || entry.length > 1024) return true
        const coordinates = this.inventoryPath(entry)
        return (
          !coordinates ||
          !itemTypes.has(entry.split('/')[4]) ||
          this.isSectorInLoadedRegion(coordinates.x, coordinates.y)
        )
      })
    )
      throw new Error('Invalid converted map nonspatial inventory declaration')
    return Object.freeze([...value] as string[])
  }

  /** Only reciprocal held inventory may bypass spatial loading. A failed
   * declaration is removed before Map:NewEntity can expose it to the client. */
  private async loadNonSpatialInventory(): Promise<void> {
    if (!this.nonSpatialEntities.length) return
    const added: Entity[] = []
    const invalid = (): never => {
      throw new Error('Invalid converted map nonspatial inventory ownership')
    }
    try {
      for (const sourcePath of this.nonSpatialEntities) {
        if ([...this.entityManager.entities.values()].some(entity => entity.sourcePath === sourcePath)) invalid()
        const entity = await this.createEntity(sourcePath)
        added.push(entity)
        const coordinates = this.inventoryPath(sourcePath)!,
          location = entity.base?.location,
          parent = entity.item?.parent
        if (
          entity.sourceId ||
          !entity.item ||
          entity.base.type !== sourcePath.split('/')[4] ||
          !entity.base.flags.has('Inventory') ||
          !location ||
          !Number.isSafeInteger(location.x) ||
          !Number.isSafeInteger(location.y) ||
          location.sectorX !== coordinates.x ||
          location.sectorY !== coordinates.y ||
          typeof parent !== 'string'
        )
          invalid()
        const ownerCoordinates = this.inventoryPath(parent!)
        if (
          !ownerCoordinates ||
          !['Pc', 'Npc', 'Container'].includes(parent!.split('/')[4]) ||
          !this.isSectorInLoadedRegion(ownerCoordinates.x, ownerCoordinates.y)
        )
          invalid()
        await this.loadSector(ownerCoordinates!.x, ownerCoordinates!.y)
      }
      const entities = [...this.entityManager.entities.values()].filter(entity => entity.map === this)
      for (const entity of added) {
        const owners = entities.filter(candidate => candidate.sourcePath === entity.item!.parent)
        if (owners.length !== 1) invalid()
        const owner = owners[0],
          component = owner.base.type === 'Container' ? owner.container : owner.critter
        if (
          !component ||
          !Object.hasOwn(component, 'inventory') ||
          component.inventorySource !== 0 ||
          !Array.isArray(component.inventory) ||
          component.inventoryIndex !== component.inventory.length ||
          component.inventory.length > 1024 ||
          !owner.base.location ||
          !this.isSectorInLoadedRegion(owner.base.location.sectorX, owner.base.location.sectorY)
        )
          invalid()
        const entries = component!.inventory
        if (
          entries.some(
            entry => !entry || typeof entry.id !== 'string' || !Number.isSafeInteger(entry.slot) || entry.slot < 0,
          ) ||
          new Set(entries.map(entry => entry.id)).size !== entries.length ||
          new Set(entries.map(entry => entry.slot)).size !== entries.length ||
          entries.filter(entry => entry.id === entity.sourcePath).length !== 1
        )
          invalid()
        const references = entities.flatMap(candidate => {
          const inventory =
            candidate.base.type === 'Container' ? candidate.container?.inventory : candidate.critter?.inventory
          return Array.isArray(inventory)
            ? inventory.filter(entry => entry?.id === entity.sourcePath).map(() => candidate)
            : []
        })
        if (references.length !== 1 || references[0] !== owner) invalid()
      }
      for (const entity of added) this.events.emit('Map:NewEntity', this, entity)
    } catch (failure) {
      for (const entity of added.reverse()) this.entityManager.removeEntity(entity)
      throw failure
    }
  }

  /**
   *
   * @param location/x
   * @param y
   * @returns {boolean}
   */
  isTileBlocked(location: Location | number, y?: number): boolean {
    if (!(location instanceof Location)) {
      location = new Location(location, y)
    }
    if (!Number.isSafeInteger(location.x) || !Number.isSafeInteger(location.y) || location.x < 0 || location.y < 0)
      return true

    let sector = this.getSectorFromLocation(location)
    if (!sector) {
      return true
    }

    let tile = sector.getTileFromLocation(location)
    if (!tile) {
      lll(`tile not found`)
      return true
    }

    if (!tile.type || tile.blocked) {
      return true
    }

    const entities = sector.getTileEntities(tile, [
      Enums.Entity.Wall,
      Enums.Entity.Portal,
      Enums.Entity.Npc,
      Enums.Entity.Pc,
      Enums.Entity.Scenery,
      Enums.Entity.Container,
    ])
    for (const entity of Object.values(entities)) {
      // Legacy combat removes collision on death. Original NPC replicas wait
      // for the server's default corpse action to install NoBlock; Dying may
      // suppress that action, and the fall animation can still be running.
      if (
        (entity.scriptOff ?? entity.base.flags.has('Off')) ||
        entity.base.flags.hasAny(['Inventory', 'Destroyed']) ||
        (entity.combatLife === 'dead' && entity.originalNpcLifecycle === undefined)
      )
        continue
      if (entity.base.type === 'Portal' && typeof entity.portalOpen === 'boolean') {
        // A converted open door can inherit NoBlock. Its committed instance
        // state overrides that saved flag when it is subsequently closed.
        if (entity.portalOpen) continue
        return true
      }
      if (entity.base.type === 'Wall') {
        // Arcanum.exe 0x0043FE00 ignores OF_NO_BLOCK on Wall objects: solid
        // walls (e.g. TrebseU0) and small windows (pieces 10,13,14,17,18,19)
        // block walking even when Base.flags includes NoBlock; only doorway
        // arch pieces (22,25,26,29,30,31,32) or Passwalled walls allow passage.
        const rawId = entity.visual?.classes?.current?.rawId ?? entity.visual?.classes?.normal?.rawId
        if (typeof rawId === 'number' && Number.isInteger(rawId) && rawId >>> 28 === 1) {
          const piece = (rawId >>> 14) & 63
          if (
            piece === 22 ||
            piece === 25 ||
            piece === 26 ||
            piece === 29 ||
            piece === 30 ||
            piece === 31 ||
            piece === 32 ||
            entity.spell?.flags?.has?.('Passwalled') === true
          )
            continue
          return true
        }
      }
      if (entity.base.flags.has('NoBlock')) continue
      // Unmanaged portals retain the converted flags; other solid objects block.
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
  getSector(x: number, y: number): Sector | null | undefined {
    if (!this.isSectorInLoadedRegion(x, y)) return null
    return this.sectors.get(x, y) || this.loadedSectors?.get(Sector.makeId(x, y))
  }

  /**
   *
   * @param location
   * @returns {Sector}
   */
  getSectorFromLocation(location: Location) {
    return this.getSector(location.sectorX, location.sectorY)
  }

  /**
   *
   * @param x
   * @param y
   * @returns {*}
   */
  getTile(x: number, y: number): import('./Sector').Tile | null | undefined {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0) return null
    let location = new Location(x, y)

    let sector = this.getSectorFromLocation(location)
    if (!sector) {
      return null
    }

    return sector.getTileFromLocation(location)
  }

  /**
   *
   */
  getActiveSectors(): Array<Sector> {
    return this.sectors.getAll()
  }

  /**
   *
   * @param options
   * @returns {Array}
   */
  getEntitiesInRange(options: {
    types?: (string | import('../misc/Enum').EnumItem)[]
    center: Location
    range: number
    ignore?: Entity[]
    filter?: (entity: Entity) => boolean
  }): Array<Entity> {
    let { types, center, range, ignore, filter } = options

    let names = []
    if (types) {
      for (let i = 0; i < types.length; i++) {
        let name = String(types[i])
        names.push(name)
      }
    }

    let tilesX = this.width * Sector.Width
    let startX = center.x - range
    let endX = center.x + range

    if (startX < 0) {
      startX = 0
    }

    if (endX >= tilesX) {
      endX = tilesX - 1
    }

    let tilesY = this.height * Sector.Height
    let startY = center.y - range
    let endY = center.y + range

    if (startY < 0) {
      startY = 0
    }

    if (endY >= tilesY) {
      endY = tilesY - 1
    }

    let result: Entity[] = []
    for (let y = startY; y <= endY; y++) {
      let tileY = y % Sector.Height
      let sectorY = Math.floor(y / Sector.Height)

      for (let x = startX; x <= endX; x++) {
        let tileX = x % Sector.Width
        let sectorX = Math.floor(x / Sector.Width)

        let sector = this.getSector(sectorX, sectorY)
        if (!sector) {
          continue
        }

        let tile = sector.getTile(tileX, tileY)
        if (!tile) {
          continue
        }

        if (types) {
          // Has tile the entity of given type
          let entityList = sector.getTileEntities(tile, names)
          if (!entityList) {
            continue
          }
          for (let id in entityList) {
            let entity = entityList[id]

            // Is entity being ignored?
            if (ignore) {
              let ignored = false
              for (let other of ignore) {
                if (other.id == entity.id) {
                  ignored = true
                  break
                }
              }

              if (ignored) {
                continue
              }
            }

            if (filter && !filter(entity)) {
              continue
            }
            // Put entity into list
            ;(entity as Entity & { _distanceToCenter: number })._distanceToCenter = center.distanceTo(
              entity.base.location,
            )
            result.push(entity)
          }
        } else {
          //tile
          debugger
        }
      }
    }

    result.sort(
      (a, b) =>
        (a as Entity & { _distanceToCenter: number })._distanceToCenter -
        (b as Entity & { _distanceToCenter: number })._distanceToCenter,
    ) // sort, from shorter distance to longer

    return result
  }

  /**
   * Returns all the game world objects which match a criteria
   * @param {Object} query The query object
   * @param {Object} [query.id] object id
   * @param {Object} [query.playerId] player id
   * @param {Class} [query.instanceType] matches whether `object instanceof instanceType`
   * @param {Array} [query.components] An array of component names
   * @param {Boolean} [query.returnSingle] Return the first object matched
   * @returns {Array} All game objects which match all the query parameters
   */
  queryEntities(query: Record<string, unknown>): Array<Entity> {
    let queriedObjects = []

    for (const type in query) {
      const params = query[type]

      let entity = null
      switch (type) {
        case 'id': {
          entity = this.entityManager.getEntityById(String(params))
          break
        }
      }

      if (entity) {
        queriedObjects.push(entity)
      }
    }

    return queriedObjects
  }

  /**
   * Returns The first game object encountered which matches a criteria.
   * Syntactic sugar for {@link queryObject} with `returnSingle: true`
   * @param query See queryObjects
   * @returns {Entity}
   */
  queryEntity(query: Record<string, unknown>): Entity | null | undefined {
    const result = this.queryEntities(
      Object.assign(query, {
        returnSingle: true,
      }),
    )

    return result.length ? result[0] : null
  }

  /**
   *
   * @param entity
   * @param origin
   * @param target
   */
  moveEntity(entity: Entity, origin: Location, target: Location) {
    //lll(`moving entity to different tile`, { entity, origin, target })

    const ex = origin.sectorX
    const ey = origin.sectorY
    const wx = target.sectorX
    const wy = target.sectorY

    let originSector = this.getSector(ex, ey)
    let targetSector = this.getSector(wx, wy)

    if (ex !== wx || ey !== wy) {
      this.events.emit(`Entity:MoveToSector`, {
        entity,
        originSector,
        targetSector,
      })
      /*entity.onSectorLeave(originSector)
      entity.onSectorEnter(targetSector)

      originSector.onEntityLeave(entity)
      targetSector.onEntityEnter(entity)*/
    }

    if (!originSector || !targetSector) throw new Error('Movement requires loaded sectors')
    let originTile = originSector.getTileFromLocation(origin)
    let targetTile = targetSector.getTileFromLocation(target)

    if (!originTile || !targetTile) throw new Error('Movement requires loaded tiles')
    originSector.removeEntityFromTile(originTile, entity)
    targetSector.addEntityToTile(targetTile, entity)
    if (originSector !== targetSector) {
      originSector.entities.delete(entity.id)
      targetSector.entities.set(entity.id, entity)
    }
  }

  relocateEntityToStreamedTile(entity: Entity, origin: Location, target: Location): void {
    const ex = origin.sectorX
    const ey = origin.sectorY
    const wx = target.sectorX
    const wy = target.sectorY
    const originSector = this.loadedSectors?.get(Sector.makeId(ex, ey)) ?? this.getSector(ex, ey) ?? null
    const targetSector = this.getSector(wx, wy) ?? this.loadedSectors?.get(Sector.makeId(wx, wy)) ?? null
    if (!targetSector) throw new Error('Streamed destination sector is not loaded')
    const targetTile = targetSector.getTileFromLocation(target)
    if (!targetTile) throw new Error('Streamed destination tile is not loaded')
    if (originSector) {
      const originTile = originSector.getTileFromLocation(origin)
      if (originTile) originSector.removeEntityFromTile(originTile, entity)
      if (originSector !== targetSector) originSector.entities.delete(entity.id)
    }
    targetSector.addEntityToTile(targetTile, entity)
    targetSector.entities.set(entity.id, entity)
    entity.base.location.set([target.x, target.y])
    if (ex !== wx || ey !== wy) {
      this.events.emit('Entity:MoveToSector', { entity, originSector, targetSector })
    }
  }
}
