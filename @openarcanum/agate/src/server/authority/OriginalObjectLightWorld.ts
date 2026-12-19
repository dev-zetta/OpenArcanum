// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Entity from '../../shared/entity/Entity'
import Manager from '../../shared/entity/Manager'
import Prototype from '../../shared/entity/Prototype'
import type { OriginalGroundSources } from './OriginalGroundSources'
import { assertOriginalMapLightingContent, type OriginalMapLightingContent } from './OriginalMapLightingContent'
import type GameMap from '../../shared/map/GameMap'
import type { OriginalObjectLightAmbient } from '../../shared/render/OriginalObjectLightState'
import { assertOriginalObjectLightContent, type OriginalObjectLightContent } from './OriginalObjectLightContent'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'

export interface OriginalObjectLightSourceAmbient {
  readonly content: OriginalMapLightingContent
  readonly sources: OriginalGroundSources
  readonly hour: number
}
export interface OriginalObjectLightWorld {
  readonly controlledSourcePath: string
  readonly ambient: OriginalObjectLightAmbient
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original object light world: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_OBJECT_LIGHT_WORLD',
    })
}
const uint = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function rgb(value: unknown): number {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      Reflect.ownKeys(value).length === 4 &&
      value.length === 3,
    'three ambient RGB bytes required',
  )
  const bytes = [0, 1, 2].map(index => {
    const item = Object.getOwnPropertyDescriptor(value, String(index))
    check(
      item && Object.hasOwn(item, 'value') && uint(item.value) && item.value <= 255,
      'own ambient RGB bytes required',
    )
    return item.value as number
  })
  return (bytes[0]! << 16) | (bytes[1]! << 8) | bytes[2]!
}
function ambientOf(map: AuthorityMap): OriginalObjectLightAmbient {
  const lighting: unknown = Reflect.get(map, 'lighting')
  check(
    lighting && typeof lighting === 'object' && !types.isProxy(lighting),
    'recovered constant map lighting required',
  )
  const field = (name: string): unknown => {
    const item = Object.getOwnPropertyDescriptor(lighting, name)
    check(item && Object.hasOwn(item, 'value'), 'own recovered map lighting fields required')
    return item.value
  }
  check(field('constant') === true, 'recovered constant map lighting required')
  return Object.freeze({ indoor: rgb(field('indoor')), outdoor: rgb(field('outdoor')) })
}
function coordinates(value: unknown): readonly (readonly [number, number])[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && value.length > 0 && value.length <= 4096,
    'bounded loadable sector declaration required',
  )
  return value.map(point => {
    check(
      Array.isArray(point) && !types.isProxy(point) && point.length === 2 && uint(point[0]) && uint(point[1]),
      'unsigned runtime sector pair required',
    )
    return Object.freeze([point[0], point[1]]) as readonly [number, number]
  })
}
const sectorKey = (mapId: string, point: readonly [number, number]) => JSON.stringify([mapId, point[0], point[1]])

/** Initial-world coverage admission, before births or light-service creation.
 * This proves the complete modern loaded source roster and static SEC closure;
 * it does not allocate native handles or grant a source catalog to an entity.
 * The legacy path requires a common constant ambient pair and homogeneous
 * ground. A genuine source scheme capability instead authenticates the active
 * map/sector/hour pair and permits both declared ground environments. */
export function assertOriginalObjectLightWorld(
  content: OriginalObjectLightContent,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
): OriginalObjectLightWorld {
  return admitOriginalObjectLightWorld(content, manager, maps, player, true)
}
/** Geometry, static SEC, controlled seed and ambient admission only. The real
 * population host must separately authenticate every active owner through its
 * complete reference candidate and genuine light-seed facade. */
export function assertOriginalObjectLightGeometry(
  content: OriginalObjectLightContent,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
  sourceAmbient?: OriginalObjectLightSourceAmbient,
): OriginalObjectLightWorld {
  return admitOriginalObjectLightWorld(content, manager, maps, player, false, sourceAmbient)
}
function admitOriginalObjectLightWorld(
  content: OriginalObjectLightContent,
  manager: Manager,
  maps: ReadonlyMap<string, AuthorityMap>,
  player: AuthorityEntity,
  requireSourceOwners: boolean,
  sourceAmbient?: OriginalObjectLightSourceAmbient,
): OriginalObjectLightWorld {
  assertOriginalObjectLightContent(content)
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      player instanceof Entity &&
      player.manager === manager &&
      player.base?.type === 'Pc',
    'real headless Manager and controlled PC required',
  )
  check(
    maps instanceof Map && !types.isProxy(maps) && maps.size > 0 && maps.size <= 64,
    'bounded canonical map registry required',
  )
  const entries = [...maps],
    bindingMap = player.map
  check(
    entries.some(([, map]) => map === bindingMap) && new Set(entries.map(([, map]) => map)).size === entries.length,
    'controlled PC map is not canonical',
  )
  for (const [id, map] of entries)
    check(
      typeof id === 'string' &&
        id.length > 0 &&
        map.id === id &&
        map.entityManager === manager &&
        sameAuthorityWorld(bindingMap, map) &&
        sameAuthorityWorld(map, bindingMap),
      'foreign or aliased map binding',
    )
  const worldMaps = authorityMaps(bindingMap)
  check(
    worldMaps.length === entries.length && worldMaps.every(map => maps.get(map.id!) === map),
    'map registry is not the complete authority world',
  )
  const live = [...manager.entities],
    leases = live.map(([id, entity]) => {
      check(
        entity instanceof Entity &&
          entity.id === id &&
          entity.manager === manager &&
          maps.get(entity.map?.id) === entity.map &&
          sameAuthorityWorld(bindingMap, entity.map as unknown as AuthorityMap),
        'initial owner is outside the current authority world',
      )
      const lease = manager.captureEntityAllocation(entity)
      const prototypeId = entity.base?.prototype,
        prototype = manager.prototypes.get(String(prototypeId))
      check(
        uint(prototypeId) &&
          prototypeId > 0 &&
          prototype instanceof Prototype &&
          prototype.manager === manager &&
          prototype.base?.prototype === prototypeId,
        'initial owner requires a canonical numeric prototype',
      )
      return lease
    })
  check(
    live.some(([, entity]) => entity === player),
    'controlled PC allocation is not registered',
  )
  const controlled = content.owners.filter(owner => owner.kind === 'controlled-prototype')
  check(
    controlled.length === 1 &&
      controlled[0]!.type === 'Pc' &&
      controlled[0]!.prototypeId === player.base.prototype &&
      controlled[0]!.mapId === bindingMap.id,
    'exactly one matching controlled PC seed required',
  )
  const initial = new Map<string, Entity>()
  for (const [, entity] of live) {
    if (entity === player) continue
    check(
      typeof entity.sourcePath === 'string' && entity.sourcePath.length > 0 && !initial.has(entity.sourcePath),
      'initial source owner paths must be unique',
    )
    initial.set(entity.sourcePath, entity)
  }
  const sourceOwners = content.owners.filter(owner => owner.kind === 'source')
  if (requireSourceOwners)
    check(sourceOwners.length === initial.size, 'catalog does not cover the complete initial owner union')
  for (const owner of content.owners) check(maps.has(owner.mapId), 'catalog owner map is outside the authority world')
  for (const owner of requireSourceOwners ? sourceOwners : []) {
    const entity = initial.get(owner.sourcePath)
    check(
      entity &&
        entity.map.id === owner.mapId &&
        entity.base.type === owner.type &&
        entity.base.prototype === owner.prototypeId,
      `catalog source owner is missing or differs: ${owner.sourcePath}`,
    )
  }
  const declared = new Set<string>()
  for (const source of content.sectors) {
    const key = sectorKey(source.mapId, source.runtimeSector)
    check(maps.has(source.mapId) && !declared.has(key), 'duplicate or foreign source SEC coordinate')
    declared.add(key)
  }
  let ambient: OriginalObjectLightAmbient | undefined
  if (sourceAmbient) {
    assertOriginalMapLightingContent(sourceAmbient.content)
    sourceAmbient.content.assertWorld(maps, sourceAmbient.sources)
    const location = player.base.location
    ambient = sourceAmbient.content.colors(
      bindingMap.id!,
      [Math.floor(location.x / 64), Math.floor(location.y / 64)],
      sourceAmbient.hour,
    )
  }
  const expected = new Set<string>()
  for (const [mapId, map] of entries) {
    if (!sourceAmbient) {
      const currentAmbient = ambientOf(map)
      check(
        !ambient || (currentAmbient.indoor === ambient.indoor && currentAmbient.outdoor === ambient.outdoor),
        'loaded maps require the same constant ambient pair',
      )
      ambient ??= currentAmbient
    }
    const geometry = map as unknown as Pick<GameMap, 'getLoadableSectorCoordinates' | 'getSector'>
    check(
      typeof geometry.getLoadableSectorCoordinates === 'function' && typeof geometry.getSector === 'function',
      'loaded map geometry is unavailable',
    )
    const environments = new Set<unknown>()
    for (const coordinate of coordinates(geometry.getLoadableSectorCoordinates())) {
      const key = sectorKey(mapId, coordinate)
      check(!expected.has(key), 'duplicate loadable sector coordinate')
      expected.add(key)
      check(declared.has(key), `source SEC is missing for ${mapId}/${coordinate.join('/')}`)
      const sector = geometry.getSector(coordinate[0], coordinate[1])
      check(
        sector &&
          sector.map === map &&
          sector.x === coordinate[0] &&
          sector.y === coordinate[1] &&
          typeof sector.inspectTiles === 'function',
        'every declared sector must be loaded before light admission',
      )
      sector.inspectTiles(tile => {
        if (
          !tile?.type ||
          (tile.type === 'Tile' && (tile.end as { category?: unknown } | undefined)?.category === 'BlackYall')
        )
          return
        environments.add(tile.outdoor)
      })
    }
    check(
      environments.size >= 1 &&
        environments.size <= (sourceAmbient ? 2 : 1) &&
        [...environments].every(value => typeof value === 'boolean'),
      'map requires supported ground lighting environments',
    )
  }
  check(expected.size === declared.size, 'catalog contains an extra source SEC coordinate')
  check(
    maps.size === entries.length &&
      entries.every(([id, map]) => maps.get(id) === map) &&
      manager.entities.size === live.length &&
      live.every(([id, entity], index) => manager.entities.get(id) === entity && leases[index]!.isCurrent()),
    'initial world changed during light admission',
  )
  return Object.freeze({ controlledSourcePath: controlled[0]!.sourcePath, ambient: ambient! })
}
