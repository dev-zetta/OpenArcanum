import type Entity from '../shared/entity/Entity'
import type GameMap from '../shared/map/GameMap'
import type Sector from '../shared/map/Sector'
import type { Tile } from '../shared/map/Sector'
import Location from '../shared/Location'
import { isRecord, isInteger } from './SessionTypes'
import { travelMapId } from './ClientTravelTypes'
import { captureProjectionCollection } from './ClientProjectionCollections'

export interface ManagedNpcPlacement {
  id: string
  mapId: string
  location: [number, number]
}
/** Complete public placement only; follower ownership and orders stay private. */
export interface ManagedNpcSnapshot {
  version: 1
  objects: ManagedNpcPlacement[]
}
export interface ManagedNpcIdentity {
  entity: Entity
  base: Entity['base']
  location: Location
}
export type ManagedNpcRoster = ReadonlyMap<string, ManagedNpcIdentity>

export function readManagedNpcSnapshot(value: unknown): ManagedNpcSnapshot {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 2 ||
    value.version !== 1 ||
    !Array.isArray(value.objects) ||
    value.objects.length > 4096
  )
    throw new Error('Invalid authoritative managed NPC placements')
  const ids = new Set<string>()
  const objects = value.objects.map(row => {
    if (
      !isRecord(row) ||
      Object.keys(row).length !== 3 ||
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 1024 ||
      ids.has(row.id) ||
      !travelMapId(row.mapId) ||
      !Array.isArray(row.location) ||
      row.location.length !== 2 ||
      !row.location.every(coordinate => isInteger(coordinate) && coordinate >= 0)
    )
      throw new Error('Invalid authoritative managed NPC placement')
    ids.add(row.id)
    return { id: row.id, mapId: row.mapId, location: [...row.location] as [number, number] }
  })
  return { version: 1, objects }
}

export interface ManagedNpcPlacementDraft {
  roster: ManagedNpcRoster
  maps: ReadonlyMap<string, GameMap>
  objects: readonly ManagedNpcPlacement[]
  changed: ReadonlySet<Entity>
  relocated: ReadonlySet<Entity>
  /** Private candidate registries shared by the item projection in one commit. */
  sectorEntities: ReadonlyMap<Sector, Map<string, Entity>>
  /** Shared with generated-NPC presentation candidates in the same packet. */
  npcBuckets: ReadonlyMap<Tile, Record<string, Entity>>
  apply(): void
  preflightRollback(): void
  rollback(): void
}

/** Prepare every pose, tile bucket and sector registry together. No callbacks
 * run during a projection commit, and a failed preflight changes no world data.
 * Occupied tiles are allowed: bodies and disabled source objects can overlap. */
export function prepareManagedNpcPlacements(
  projection: ManagedNpcSnapshot,
  entities: Iterable<Entity>,
  worldMaps: ReadonlyMap<string, GameMap>,
  pinned?: ManagedNpcRoster,
): ManagedNpcPlacementDraft {
  function invalid(detail: string): never {
    throw new Error(`Invalid authoritative managed NPC ${detail}`)
  }
  const all = [...entities],
    roster = new Map<string, ManagedNpcIdentity>(),
    maps = new Map<string, GameMap>()
  const changed = new Set<Entity>(),
    relocated = new Set<Entity>(),
    buckets = new Map<Tile, Record<string, Entity>>(),
    sectors = new Map<Sector, Map<string, Entity>>()
  const identities: (() => boolean)[] = [],
    beforePoses: (() => boolean)[] = [],
    afterPoses: (() => boolean)[] = []
  const writes: [object, PropertyKey, unknown][] = []
  const bucket = (tile: Tile) => {
    if (!buckets.has(tile)) {
      if (
        tile.Npc !== undefined &&
        (!isRecord(tile.Npc) ||
          (Object.getPrototypeOf(tile.Npc) !== Object.prototype && Object.getPrototypeOf(tile.Npc) !== null))
      )
        invalid('occupancy bucket')
      buckets.set(tile, { ...(tile.Npc as Record<string, Entity> | undefined) })
    }
    return buckets.get(tile)!
  }
  const sectorEntities = (sector: Sector) => {
    if (!sectors.has(sector)) sectors.set(sector, new Map(sector.entities))
    return sectors.get(sector)!
  }
  if (pinned && pinned.size !== projection.objects.length) invalid('roster changed')
  for (const row of projection.objects) {
    const matching = all.filter(entity => entity.sourcePath === row.id)
    if (matching.length !== 1 || matching[0]!.base.type !== 'Npc') invalid('identity')
    const entity = matching[0]!,
      old = pinned?.get(row.id)
    if (pinned && (!old || old.entity !== entity || old.base !== entity.base || old.location !== entity.base.location))
      invalid('roster changed')
    const map = worldMaps.get(row.mapId)
    if (!map || map.id !== row.mapId || row.location[0] >= map.width * 64 || row.location[1] >= map.height * 64)
      invalid('destination map')
    const targetLocation = new Location(row.location),
      targetSector = map.getSectorFromLocation(targetLocation),
      targetTile = map.getTile(...row.location)
    const originMap = entity.map,
      originLocation = entity.base.location
    const originSector = originMap?.getSectorFromLocation(originLocation),
      originTile = originMap?.getTile(originLocation.x, originLocation.y)
    if (
      !originMap ||
      worldMaps.get(originMap.id) !== originMap ||
      !originSector ||
      !targetSector ||
      !originTile ||
      !targetTile ||
      !(originSector.entities instanceof Map) ||
      !(targetSector.entities instanceof Map) ||
      originSector.entities.get(entity.id) !== entity ||
      bucket(originTile)[entity.id] !== entity
    )
      invalid('source or destination geometry')
    if (originSector !== targetSector && targetSector.entities.has(entity.id)) invalid('duplicate sector membership')
    if (originTile !== targetTile && Object.hasOwn(bucket(targetTile), entity.id)) invalid('duplicate tile membership')
    roster.set(row.id, { entity, base: entity.base, location: originLocation })
    maps.set(row.id, map)
    const base = entity.base,
      originX = originLocation.x,
      originY = originLocation.y
    identities.push(
      () => entity.sourcePath === row.id && entity.base === base && entity.base.location === originLocation,
    )
    beforePoses.push(() => entity.map === originMap && originLocation.x === originX && originLocation.y === originY)
    afterPoses.push(
      () => entity.map === map && originLocation.x === row.location[0] && originLocation.y === row.location[1],
    )
    if (originMap === map && originLocation.equals(targetLocation)) continue
    changed.add(entity)
    if (originMap !== map) relocated.add(entity)
    if (originTile !== targetTile) {
      delete bucket(originTile)[entity.id]
      Object.defineProperty(bucket(targetTile), entity.id, {
        value: entity,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    }
    if (originSector !== targetSector) {
      sectorEntities(originSector).delete(entity.id)
      sectorEntities(targetSector).set(entity.id, entity)
    }
    writes.push([entity, 'map', map], [originLocation, 'x', row.location[0]], [originLocation, 'y', row.location[1]])
  }
  for (const [tile, occupants] of buckets) writes.push([tile, 'Npc', occupants])
  for (const [sector, occupants] of sectors) writes.push([sector, 'entities', occupants])
  const prepared = writes.map(([object, key, value]) => {
    const before = Object.getOwnPropertyDescriptor(object, key)
    if (before ? !('value' in before) || !before.writable : !Object.isExtensible(object) || key in object)
      invalid('non-writable placement')
    return {
      object,
      key,
      before,
      after: before ? { ...before, value } : { value, writable: true, configurable: true, enumerable: true },
    }
  })
  const beforeCollections = prepared
    .map(write => captureProjectionCollection(write.before?.value, write.key === 'Npc'))
    .filter((guard): guard is () => boolean => !!guard)
  let afterCollections: (() => boolean)[] = [],
    applied = false
  const checkRollback = () => {
    if (!applied) return
    if ([...identities, ...afterPoses, ...beforeCollections, ...afterCollections].some(guard => !guard()))
      invalid('rollback superseded collection')
    for (const write of prepared) {
      const current = Object.getOwnPropertyDescriptor(write.object, write.key)
      if (
        !current ||
        current.value !== write.after.value ||
        current.writable !== write.after.writable ||
        current.configurable !== write.after.configurable ||
        current.enumerable !== write.after.enumerable
      )
        invalid('rollback superseded')
    }
  }
  const rollback = (partial = false) => {
    if (!applied) return
    if (!partial) checkRollback()
    for (const write of [...prepared].reverse()) {
      if (write.before) Object.defineProperty(write.object, write.key, write.before)
      else Reflect.deleteProperty(write.object, write.key)
    }
    applied = false
  }
  return {
    roster,
    maps,
    objects: projection.objects,
    changed,
    relocated,
    sectorEntities: sectors,
    npcBuckets: buckets,
    apply() {
      if (applied) invalid('placement already applied')
      if ([...identities, ...beforePoses, ...beforeCollections].some(guard => !guard()))
        invalid('placement draft superseded collection')
      for (const write of prepared) {
        const current = Object.getOwnPropertyDescriptor(write.object, write.key),
          before = write.before
        if (
          before
            ? !current ||
              current.value !== before.value ||
              current.writable !== before.writable ||
              current.configurable !== before.configurable ||
              current.enumerable !== before.enumerable
            : current !== undefined
        )
          invalid('placement draft superseded')
      }
      // Item preparation can extend shared candidate sector registries. Capture
      // their final contents only when the complete batch is ready to apply.
      afterCollections = prepared
        .map(write => captureProjectionCollection(write.after.value, write.key === 'Npc'))
        .filter((guard): guard is () => boolean => !!guard)
      applied = true
      try {
        for (const write of prepared) Object.defineProperty(write.object, write.key, write.after)
      } catch (error) {
        rollback(true)
        throw error
      }
    },
    preflightRollback: checkRollback,
    rollback,
  }
}
