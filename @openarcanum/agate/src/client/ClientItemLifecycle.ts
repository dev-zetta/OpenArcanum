// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import type GameMap from '../shared/map/GameMap'
import type Sector from '../shared/map/Sector'
import type { Tile } from '../shared/map/Sector'
import type Flags from '../shared/Flags'
import Location from '../shared/Location'
import { isRecord, isInteger } from './SessionTypes'
import { travelMapId } from './ClientTravelTypes'
import type { GroundItem } from './ClientTypes'
import { captureProjectionCollection } from './ClientProjectionCollections'

export interface ItemLifecycleObject {
  id: string
  mapId: string
  location: [number, number]
  destroyed: boolean
}
/** Only initially public ground items. No current owner, inventory or private IDs. */
export interface ItemLifecycleSnapshot {
  version: 1
  objects: ItemLifecycleObject[]
}
export interface ItemLifecycleIdentity {
  entity: Entity
  base: Entity['base']
  item: Entity['item']
  visual: Entity['visual']
  location: Location
  flags: Flags
  prototype: Entity['prototype']
  prototypeId: number
}
export type ItemLifecycleRoster = ReadonlyMap<string, ItemLifecycleIdentity>
export interface LegacyGroundIdentity extends ItemLifecycleIdentity {
  initialMap: GameMap
  initialLocation: [number, number]
}
export type LegacyGroundRoster = ReadonlyMap<string, LegacyGroundIdentity>
export function readItemLifecycleSnapshot(value: unknown): ItemLifecycleSnapshot {
  if (
    !isRecord(value) ||
    Object.keys(value).length !== 2 ||
    value.version !== 1 ||
    !Array.isArray(value.objects) ||
    value.objects.length > 4096
  )
    throw new Error('Invalid authoritative item lifecycle')
  const ids = new Set<string>()
  const objects = value.objects.map(row => {
    if (
      !isRecord(row) ||
      Object.keys(row).length !== 4 ||
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 1024 ||
      ids.has(row.id) ||
      !travelMapId(row.mapId) ||
      !Array.isArray(row.location) ||
      row.location.length !== 2 ||
      !row.location.every(n => isInteger(n) && n >= 0) ||
      typeof row.destroyed !== 'boolean'
    )
      throw new Error('Invalid authoritative item lifecycle object')
    ids.add(row.id)
    return { id: row.id, mapId: row.mapId, location: [...row.location] as [number, number], destroyed: row.destroyed }
  })
  return { version: 1, objects }
}
export interface ItemLifecycleDraft {
  roster: ItemLifecycleRoster
  legacyRoster: LegacyGroundRoster
  objects: readonly ItemLifecycleObject[]
  changed: ReadonlySet<Entity>
  apply(): void
  preflightRollback(): void
  rollback(): void
}
interface Options {
  activeMapId: string
  groundItems: readonly GroundItem[]
  epoch: number
  previousEpoch?: number
  previousObjects?: readonly ItemLifecycleObject[]
  pinned?: ItemLifecycleRoster
  legacy?: LegacyGroundRoster
  /** NPC and item candidates share registry copies, never live Maps. */
  sectorEntities?: ReadonlyMap<Sector, Map<string, Entity>>
  /** Native item candidates own these writes; reuse their exact Generic copy. */
  typeBuckets?: ReadonlyMap<Tile, ReadonlyMap<string, Record<string, Entity>>>
}

/** Stage location, Destroyed and spatial membership together. Ground presence
 * comes only from active-map public groundItems, not from inferred ownership.
 * The canonical manager/component instances survive death and checkpoint load. */
export function prepareItemLifecycleProjection(
  projection: ItemLifecycleSnapshot,
  entities: Iterable<Entity>,
  worldMaps: ReadonlyMap<string, GameMap>,
  options: Options,
): ItemLifecycleDraft {
  function invalid(detail: string): never {
    throw new Error(`Invalid authoritative item lifecycle ${detail}`)
  }
  const all = [...entities],
    roster = new Map<string, ItemLifecycleIdentity>(),
    legacyRoster = new Map(options.legacy),
    changed = new Set<Entity>()
  const expected =
    options.pinned ||
    new Map(
      all
        .filter(
          entity =>
            entity.item?.groundTransferSupported === true && !entity.item.parent && !entity.base.flags.has('Inventory'),
        )
        .map(entity => [
          entity.sourcePath,
          {
            entity,
            base: entity.base,
            item: entity.item,
            visual: entity.visual,
            location: entity.base.location,
            flags: entity.base.flags,
            prototype: entity.prototype,
            prototypeId: entity.base.prototype,
          },
        ]),
    )
  if (
    !isInteger(options.epoch) ||
    options.epoch < 1 ||
    (options.previousEpoch !== undefined && options.epoch < options.previousEpoch)
  )
    invalid('epoch regressed')
  if (expected.size !== projection.objects.length) invalid('roster changed')
  const visible = new Map(options.groundItems.map(row => [row.id, row])),
    prior = new Map(options.previousObjects?.map(row => [row.id, row]))
  for (const ground of options.groundItems) {
    if (expected.has(ground.id) || legacyRoster.has(ground.id)) continue
    const matching = all.filter(entity => entity.sourcePath === ground.id),
      entity = matching[0]
    if (
      matching.length !== 1 ||
      !entity?.item ||
      entity.item.groundTransferSupported !== true ||
      entity.base.type !== 'Generic' ||
      !entity.base.flags.has('NoBlock')
    )
      invalid('unknown ground identity')
    legacyRoster.set(ground.id, {
      entity,
      base: entity.base,
      item: entity.item,
      visual: entity.visual,
      location: entity.base.location,
      flags: entity.base.flags,
      prototype: entity.prototype,
      prototypeId: entity.base.prototype,
      initialMap: entity.map,
      initialLocation: [entity.base.location.x, entity.base.location.y],
    })
  }
  const entries = [
    ...projection.objects.map(row => ({ row, publicObject: true })),
    ...[...legacyRoster].map(([id, identity]) => {
      const ground = visible.get(id)
      return {
        row: {
          id,
          mapId: ground ? options.activeMapId : identity.initialMap.id,
          location: ground?.location || identity.initialLocation,
          destroyed: false,
        },
        publicObject: false,
      }
    }),
  ]
  const ownSectors = new Map<Sector, Map<string, Entity>>(),
    buckets = new Map<Tile, Record<string, Entity>>()
  const sharedSectors = new Map<
    Sector,
    { original: Map<string, Entity>; candidate: Map<string, Entity>; before: () => boolean }
  >()
  const sharedBuckets = new Map<
    Tile,
    { original: unknown; candidate: Record<string, Entity>; before?: () => boolean }
  >()
  const writes: [object, PropertyKey, unknown][] = [],
    guards: (() => boolean)[] = [],
    identities: (() => boolean)[] = []
  const sector = (value: Sector) => {
    const shared = options.sectorEntities?.get(value)
    if (shared) {
      if (!sharedSectors.has(value))
        sharedSectors.set(value, {
          original: value.entities,
          candidate: shared,
          before: captureProjectionCollection(value.entities)!,
        })
      return shared
    }
    if (!ownSectors.has(value)) ownSectors.set(value, new Map(value.entities))
    return ownSectors.get(value)!
  }
  const bucket = (tile: Tile) => {
    if (!buckets.has(tile)) {
      if (
        tile.Generic !== undefined &&
        (!isRecord(tile.Generic) || ![Object.prototype, null].includes(Object.getPrototypeOf(tile.Generic)))
      )
        invalid('ground bucket')
      const shared = options.typeBuckets?.get(tile)?.get('Generic')
      if (shared) {
        if (
          !isRecord(shared) ||
          ![Object.prototype, null].includes(Object.getPrototypeOf(shared)) ||
          shared === tile.Generic
        )
          invalid('shared ground bucket')
        sharedBuckets.set(tile, {
          original: tile.Generic,
          candidate: shared,
          before: captureProjectionCollection(tile.Generic, true),
        })
        buckets.set(tile, shared)
      } else buckets.set(tile, { ...(tile.Generic as Record<string, Entity> | undefined) })
    }
    return buckets.get(tile)!
  }
  for (const { row, publicObject } of entries) {
    const matching = all.filter(entity => entity.sourcePath === row.id),
      identity = publicObject ? expected.get(row.id) : legacyRoster.get(row.id),
      entity = matching[0]
    if (
      matching.length !== 1 ||
      !identity ||
      !entity ||
      identity.entity !== entity ||
      identity.base !== entity.base ||
      identity.item !== entity.item ||
      identity.location !== entity.base.location ||
      identity.flags !== entity.base.flags ||
      identity.prototype !== entity.prototype ||
      identity.visual !== entity.visual ||
      identity.prototypeId !== entity.base.prototype ||
      entity.item?.groundTransferSupported !== true ||
      entity.base.type !== 'Generic' ||
      !entity.base.flags.has('NoBlock')
    )
      invalid('unknown or private identity')
    if (
      publicObject &&
      prior.get(row.id)?.destroyed &&
      !row.destroyed &&
      options.epoch <= (options.previousEpoch ?? options.epoch)
    )
      invalid('resurrection outside checkpoint epoch')
    const map = worldMaps.get(row.mapId),
      origin = entity.map,
      location = entity.base.location
    if (
      !map ||
      map.id !== row.mapId ||
      !origin ||
      worldMaps.get(origin.id) !== origin ||
      row.location[0] >= map.width * 64 ||
      row.location[1] >= map.height * 64
    )
      invalid('map or position')
    const targetSector = map.getSectorFromLocation(new Location(row.location)),
      targetTile = map.getTile(...row.location)
    const originSector = origin.getSectorFromLocation(location),
      originTile = origin.getTile(location.x, location.y)
    if (
      !targetSector ||
      !targetTile ||
      !originSector ||
      !originTile ||
      !(targetSector.entities instanceof Map) ||
      !(originSector.entities instanceof Map)
    )
      invalid('unloaded geometry')
    const ground = visible.get(row.id)
    if (
      ground &&
      (row.destroyed ||
        row.mapId !== options.activeMapId ||
        (ground.mapId !== undefined && ground.mapId !== row.mapId) ||
        ground.location[0] !== row.location[0] ||
        ground.location[1] !== row.location[1] ||
        ground.prototypeId !== entity.base.prototype ||
        ground.type !== entity.base.type)
    )
      invalid('ground disagreement')
    const spatial = !!ground && !row.destroyed && row.mapId === options.activeMapId
    const originalBucket = bucket(originTile),
      originalRegistry = sector(originSector)
    if (
      (Object.hasOwn(originalBucket, entity.id) && originalBucket[entity.id] !== entity) ||
      (originalRegistry.has(entity.id) && originalRegistry.get(entity.id) !== entity)
    )
      invalid('duplicate origin membership')
    if (
      publicObject &&
      !options.pinned &&
      (originalBucket[entity.id] !== entity || originalRegistry.get(entity.id) !== entity)
    )
      invalid('initial ground membership')
    delete originalBucket[entity.id]
    originalRegistry.delete(entity.id)
    if (spatial) {
      const targetBucket = bucket(targetTile),
        targetRegistry = sector(targetSector)
      if (Object.hasOwn(targetBucket, entity.id) || targetRegistry.has(entity.id))
        invalid('duplicate destination membership')
      targetBucket[entity.id] = entity
      targetRegistry.set(entity.id, entity)
    }
    const flagSet = entity.base.flags._set,
      nextFlags = new Set(flagSet)
    if (!(flagSet instanceof Set)) invalid('flags')
    const originalFlags = [...flagSet]
    if (publicObject) {
      if (row.destroyed) nextFlags.add('Destroyed')
      else nextFlags.delete('Destroyed')
    }
    const oldGround = entity.ground
    const sameIdentity = () =>
      entity.sourcePath === row.id &&
      entity.base === identity.base &&
      entity.item === identity.item &&
      entity.base.flags === identity.flags &&
      entity.base.location === identity.location &&
      entity.prototype === identity.prototype &&
      entity.visual === identity.visual &&
      entity.base.prototype === identity.prototypeId &&
      entity.item?.groundTransferSupported === true &&
      entity.base.type === 'Generic'
    identities.push(sameIdentity)
    guards.push(
      () =>
        sameIdentity() &&
        entity.base.flags._set === flagSet &&
        flagSet.size === originalFlags.length &&
        originalFlags.every(flag => flagSet.has(flag)),
    )
    if (
      origin !== map ||
      location.x !== row.location[0] ||
      location.y !== row.location[1] ||
      flagSet.has('Destroyed') !== row.destroyed ||
      oldGround !== spatial
    )
      changed.add(entity)
    writes.push(
      [entity, 'map', map],
      [location, 'x', row.location[0]],
      [location, 'y', row.location[1]],
      [entity.base.flags, '_set', nextFlags],
      [entity, 'ground', spatial],
    )
    if (publicObject) roster.set(row.id, identity)
  }
  for (const [tile, occupants] of buckets) if (!sharedBuckets.has(tile)) writes.push([tile, 'Generic', occupants])
  for (const [value, occupants] of ownSectors) writes.push([value, 'entities', occupants])
  const prepared = writes.map(([object, key, value]) => {
    const before = Object.getOwnPropertyDescriptor(object, key)
    if (before ? !('value' in before) || !before.writable : !Object.isExtensible(object) || key in object)
      invalid('non-writable projection')
    return {
      object,
      key,
      before,
      after: before ? { ...before, value } : { value, writable: true, configurable: true, enumerable: true },
    }
  })
  const beforeCollections = prepared
    .map(write => captureProjectionCollection(write.before?.value, write.key === 'Generic'))
    .filter((guard): guard is () => boolean => !!guard)
  let afterCollections: (() => boolean)[] = [],
    sharedAfterCollections: (() => boolean)[] = [],
    applied = false,
    finished = false
  const checkRollback = () => {
    if (finished) invalid('finished projection cannot roll back')
    if (!applied) return
    if (
      identities.some(guard => !guard()) ||
      [...beforeCollections, ...afterCollections, ...sharedAfterCollections].some(guard => !guard()) ||
      [...sharedSectors].some(([value, state]) => value.entities !== state.candidate || !state.before()) ||
      [...sharedBuckets].some(([tile, state]) => tile.Generic !== state.candidate || (state.before && !state.before()))
    )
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
    if (!applied) {
      finished = true
      return
    }
    if (!partial) checkRollback()
    for (const write of [...prepared].reverse()) {
      if (write.before) Object.defineProperty(write.object, write.key, write.before)
      else Reflect.deleteProperty(write.object, write.key)
    }
    applied = false
    finished = true
  }
  return {
    roster,
    legacyRoster,
    objects: projection.objects,
    changed,
    apply() {
      if (applied || finished) invalid('projection replay')
      if (
        [...guards, ...beforeCollections].some(guard => !guard()) ||
        [...sharedSectors].some(([value, state]) => value.entities !== state.candidate || !state.before()) ||
        [...sharedBuckets].some(
          ([tile, state]) => tile.Generic !== state.candidate || (state.before && !state.before()),
        )
      ) {
        finished = true
        invalid('projection superseded')
      }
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
        ) {
          finished = true
          invalid('projection superseded')
        }
      }
      afterCollections = prepared
        .map(write => captureProjectionCollection(write.after.value, write.key === 'Generic'))
        .filter((guard): guard is () => boolean => !!guard)
      sharedAfterCollections = [
        ...[...sharedSectors.values()].map(state => captureProjectionCollection(state.candidate)!),
        ...[...sharedBuckets.values()].map(state => captureProjectionCollection(state.candidate, true)!),
      ]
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
