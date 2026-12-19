// SPDX-License-Identifier: GPL-3.0-or-later
import Location from '../../shared/Location'
import { types } from 'node:util'
import { readOwnedRegistryGenerationMetadata, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import { readPrototypeNativeDescriptorTarget } from '../../shared/entity/Prototype'
import {
  validPosition,
  type AuthorityEntity,
  type AuthorityMap,
  type AuthorityTile,
  type Position,
  type Transaction,
} from './AuthorityTypes'
import type AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { copyAuthoritySpatialMove, type AuthoritySpatialMove } from './AuthoritySpatialOperations'
import {
  assertAuthorityOriginalNpcMotionPlanningInstallFence,
  type AuthorityOriginalNpcMotionPlanningInstallFence,
} from './AuthorityOriginalNpcMotion'
import { registerAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'
export { readAuthorityPartyPlacementPhysical } from './AuthorityPartyPlacementPhysical'

export interface PartyPlacementRow {
  entity: AuthorityEntity
  destination: AuthorityMap
  position: Position
  sourceOffset?: readonly [number, number]
}
export interface PreparedPartyPlacement extends Transaction {
  readonly movementOperations: readonly AuthoritySpatialMove[]
  preflightApply(): void
  preflightRollback(): void
}
export type PartyPlacementDestinationPolicy = 'distinct' | 'validated-overlap'
export type AuthorityPartyPlacementPhase = 'prepared' | 'applied' | 'rolled-back' | 'failed'
export interface AuthorityPartyPlacementPhysicalRow {
  readonly entity: AuthorityEntity
  readonly source: AuthorityMap
  readonly destination: AuthorityMap
  readonly origin: Position
  readonly position: Position
}
const partyPhysicalDefine = Object.defineProperty,
  partyPhysicalDescriptor = Object.getOwnPropertyDescriptor,
  partyPhysicalFreeze = Object.freeze,
  partyPhysicalHas = Object.hasOwn
const partyPhysicalExtensible = Object.isExtensible,
  partyPhysicalDelete = Reflect.deleteProperty,
  partyPhysicalIsProxy = types.isProxy
const nativePlanningInstalls = new WeakMap<
    PreparedPartyPlacement,
    (fence: AuthorityOriginalNpcMotionPlanningInstallFence) => void
  >(),
  nativePlanningGet = WeakMap.prototype.get,
  nativePlanningSet = WeakMap.prototype.set,
  nativePlanningDefine = Object.defineProperty
/** Only the genuine Motion-owned ephemeral fence can close the last native
 * Source checks. No caller-selected validation callback is accepted here. */
export function applyPartyPlacementWithOriginalNpcPlanningFence(
  prepared: PreparedPartyPlacement,
  fence: AuthorityOriginalNpcMotionPlanningInstallFence,
): void {
  const install = nativePlanningGet.call(nativePlanningInstalls, prepared) as
    | ((fence: AuthorityOriginalNpcMotionPlanningInstallFence) => void)
    | undefined
  if (!install) unavailable('Genuine prepared party placement required')
  install(fence)
}
interface PlacementSector {
  entities: Map<string, AuthorityEntity>
}
interface PlacementMap extends AuthorityMap {
  getSectorFromLocation?(point: Location): PlacementSector | null | undefined
}
interface Field {
  object: object
  key: PropertyKey
  previous: PropertyDescriptor | undefined
  value: unknown
  next?: PropertyDescriptor
}
interface Bucket {
  tile: AuthorityTile
  type: 'Pc' | 'Npc'
  value: Record<string, AuthorityEntity> | undefined
  descriptors: Map<PropertyKey, PropertyDescriptor>
  prototype: object | null
  changed: boolean
}
interface Sector {
  sector: PlacementSector
  map: AuthorityMap
  previous: Map<string, AuthorityEntity>
  entries: readonly (readonly [string, AuthorityEntity])[]
  next: Map<string, AuthorityEntity>
  changed: boolean
}

/** A checkpoint can relocate every opted-in NPC plus the PC. This transaction
 * bound matches the 65,536-NPC world limit; it is not a follower admission cap. */
export const MAX_PARTY_PLACEMENT = 65537
function unavailable(message: string): never {
  throw Object.assign(new Error(message), { code: 'TRAVEL_UNAVAILABLE' })
}
function descriptorEquals(a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean {
  return a === undefined || b === undefined
    ? a === b
    : a.configurable === b.configurable &&
        a.enumerable === b.enumerable &&
        a.writable === b.writable &&
        a.value === b.value &&
        a.get === b.get &&
        a.set === b.set
}
function ownDescriptors(object: object): Map<PropertyKey, PropertyDescriptor> {
  return new Map(Reflect.ownKeys(object).map(key => [key, Object.getOwnPropertyDescriptor(object, key)!]))
}
function descriptorsEqual(object: object, expected: ReadonlyMap<PropertyKey, PropertyDescriptor>): boolean {
  const keys = Reflect.ownKeys(object)
  return (
    keys.length === expected.size &&
    keys.every(key => descriptorEquals(Object.getOwnPropertyDescriptor(object, key), expected.get(key)))
  )
}
function mapEntriesEqual<K, V>(map: Map<K, V>, entries: readonly (readonly [K, V])[]): boolean {
  const current = [...Map.prototype.entries.call(map)] as [K, V][]
  return (
    current.length === entries.length &&
    current.every(([key, value], index) => key === entries[index][0] && value === entries[index][1])
  )
}

function placementWriteTarget(object: object): object | null {
  if (!partyPhysicalIsProxy(object)) return object
  const target = readPrototypeNativeDescriptorTarget(object)
  return target && !partyPhysicalIsProxy(target) ? target : null
}

function dataDescriptor(descriptor: PropertyDescriptor): PropertyDescriptor {
  return {
    __proto__: null,
    value: descriptor.value,
    writable: descriptor.writable,
    enumerable: descriptor.enumerable,
    configurable: descriptor.configurable,
  } as PropertyDescriptor
}

/** Place the same registered PC/NPC instances as one atomic world operation.
 * Formation and collision policy belong to the caller, including pending Off
 * changes. This primitive only enforces loaded geometry and exact bookkeeping;
 * it never calls legacy move/sector/event hooks. Inputs are copied immediately.
 * The explicit overlap mode is for callers that already validated checkpoint
 * collision against candidate Off/life state; ordinary travel stays distinct. */
export function preparePartyPlacement(
  input: readonly PartyPlacementRow[],
  destinationPolicy: PartyPlacementDestinationPolicy = 'distinct',
  sharedSectors?: AuthoritySectorPlacement,
  operationMode: 'live' | 'restore' | 'player-step' = 'live',
): PreparedPartyPlacement {
  if (destinationPolicy !== 'distinct' && destinationPolicy !== 'validated-overlap')
    unavailable('Invalid party destination policy')
  if (operationMode !== 'live' && operationMode !== 'restore' && operationMode !== 'player-step')
    unavailable('Invalid party operation mode')
  if (!Array.isArray(input) || !input.length || input.length > MAX_PARTY_PLACEMENT)
    unavailable('Invalid party placement batch')
  const fields = new Map<object, Map<PropertyKey, Field>>()
  const checks: (() => void)[] = []
  const originalBuckets: {
    object: object
    prototype: object | null
    descriptors: ReadonlyMap<PropertyKey, PropertyDescriptor>
  }[] = []
  const outputBuckets: typeof originalBuckets = []
  const buckets = new Map<AuthorityTile, Map<'Pc' | 'Npc', Bucket>>()
  const sectors = new Map<PlacementSector, Sector>()
  const tileSites = new Map<AuthorityTile, { map: AuthorityMap; point: Position }>()
  const entityIds = new Set<string>(),
    entities = new Set<AuthorityEntity>()
  const destinations = new Map<AuthorityMap, Set<string>>()
  let batchWorld: object | undefined
  const capture = (object: object, key: PropertyKey): Field => {
    let keys = fields.get(object)
    if (!keys) fields.set(object, (keys = new Map()))
    let field = keys.get(key)
    if (!field) {
      const value = (object as Record<PropertyKey, unknown>)[key]
      field = { object, key, previous: Object.getOwnPropertyDescriptor(object, key), value }
      keys.set(key, field)
    }
    return field
  }
  const stage = (object: object, key: PropertyKey, value: unknown) => {
    const field = capture(object, key),
      previous = field.previous
    if (field.next) unavailable('Duplicate party placement write')
    if (
      (previous && (!Object.hasOwn(previous, 'value') || !previous.writable)) ||
      (!previous && !Object.isExtensible(object))
    )
      unavailable('Party placement state is not writable')
    field.next = previous ? { ...previous, value } : { value, writable: true, configurable: true, enumerable: true }
  }
  const tileAt = (map: AuthorityMap, point: Position): AuthorityTile => {
    capture(map, 'getTile')
    capture(map, 'width')
    capture(map, 'height')
    // Map width/height are sector counts; getTile resolves loaded runtime tile
    // coordinates, including sparse regions at original-world offsets.
    if (
      typeof map.getTile !== 'function' ||
      !Number.isSafeInteger(map.width) ||
      !Number.isSafeInteger(map.height) ||
      map.width <= 0 ||
      map.height <= 0 ||
      map.width > Number.MAX_SAFE_INTEGER / 64 ||
      map.height > Number.MAX_SAFE_INTEGER / 64 ||
      point[0] < 0 ||
      point[1] < 0 ||
      point[0] >= map.width * 64 ||
      point[1] >= map.height * 64
    )
      unavailable('Party placement is outside loaded geometry')
    const tile = map.getTile(...point)
    if (!tile || typeof tile.type !== 'string' || !tile.type.length)
      unavailable('Party placement geometry is unavailable')
    capture(tile, 'type')
    const site = tileSites.get(tile)
    if (site && (site.map !== map || site.point[0] !== point[0] || site.point[1] !== point[1]))
      unavailable('Party placement geometry aliases another tile')
    tileSites.set(tile, { map, point })
    checks.push(() => {
      if (map.getTile(...point) !== tile) unavailable('Party placement tile identity changed')
    })
    return tile
  }
  const bucketAt = (tile: AuthorityTile, type: 'Pc' | 'Npc'): Bucket => {
    let types = buckets.get(tile)
    if (!types) buckets.set(tile, (types = new Map()))
    let bucket = types.get(type)
    if (!bucket) {
      const value = capture(tile, type).value
      if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value)))
        unavailable('Invalid party occupancy bucket')
      const record = value as Record<string, AuthorityEntity> | undefined
      const prototype = record ? Object.getPrototypeOf(record) : Object.prototype
      const descriptors = record ? ownDescriptors(record) : new Map<PropertyKey, PropertyDescriptor>()
      if (record) originalBuckets.push({ object: record, prototype, descriptors: new Map(descriptors) })
      bucket = { tile, type, value: record, descriptors, prototype, changed: false }
      types.set(type, bucket)
    }
    return bucket
  }
  const sectorAt = (map: AuthorityMap, point: Position): Sector => {
    const lookup = (map as PlacementMap).getSectorFromLocation
    if (typeof lookup !== 'function') unavailable('Party placement requires both sector registries')
    const sector = lookup.call(map, new Location(point))
    if (!sector || typeof sector !== 'object' || !(sector.entities instanceof Map))
      unavailable('Party placement sector is not loaded')
    checks.push(() => {
      if (lookup.call(map, new Location(point)) !== sector) unavailable('Party placement sector identity changed')
    })
    let staged = sectors.get(sector)
    if (staged && staged.map !== map) unavailable('Party placement sector belongs to two maps')
    if (!staged) {
      const external = sharedSectors?.at(map, point)
      if (external && external.sector !== sector) unavailable('Shared party sector identity changed')
      const previous = external?.previous ?? (capture(sector, 'entities').value as Map<string, AuthorityEntity>)
      const entries = [...Map.prototype.entries.call(previous)] as [string, AuthorityEntity][]
      staged = { sector, map, previous, entries, next: external?.next ?? new Map(entries), changed: false }
      sectors.set(sector, staged)
    }
    return staged
  }
  // Copy caller rows and coordinate arrays. Neither later array edits nor a row
  // object reassignment can redirect the prepared operation.
  const rows = input.map(row => {
    if (!row || typeof row !== 'object' || !validPosition(row.position)) unavailable('Invalid party placement row')
    const entity = row.entity,
      destination = row.destination
    if (!entity || typeof entity !== 'object' || !destination || typeof destination !== 'object')
      unavailable('Invalid party placement instance')
    const point = Object.freeze([...row.position]) as unknown as Position
    const source = capture(entity, 'map').value as AuthorityMap
    const base = capture(entity, 'base').value as AuthorityEntity['base']
    const id = capture(entity, 'id').value,
      sourcePath = capture(entity, 'sourcePath').value
    if (
      typeof id !== 'string' ||
      !id.length ||
      typeof sourcePath !== 'string' ||
      !sourcePath.length ||
      !source ||
      !base ||
      (base.type !== 'Pc' && base.type !== 'Npc')
    )
      unavailable('Only registered PC and NPC instances may travel')
    if (entities.has(entity) || entityIds.has(id)) unavailable('Duplicate party entity')
    entities.add(entity)
    entityIds.add(id)
    capture(base, 'type')
    capture(base, 'prototype')
    capture(base, 'flags')
    capture(base, 'location')
    // Optional components may be absent in an owned placement fixture. Their
    // captured presence/absence is still part of the exact ECS instance: pool
    // replacement cannot redirect a prepared commit or superseded rollback.
    capture(entity, 'npc')
    capture(entity, 'critter')
    const location = base.location
    if (!location || typeof location !== 'object') unavailable('Invalid party entity location')
    const origin = Object.freeze([capture(location, 'x').value, capture(location, 'y').value]) as unknown as Position
    if (!validPosition(origin)) unavailable('Invalid party entity origin')
    const offset = capture(base, 'offset').value as AuthorityEntity['base']['offset']
    // Missing offsets in legacy owned placement adapters retain their explicit
    // modern zero-offset policy. This plan is not native source admission: the
    // journal consumer must authenticate its own current offset. Original AI
    // callers supply their brain-owned offset through sourceOffset.
    const sourceOffset =
      row.sourceOffset ?? (offset ? [capture(offset, 'x').value, capture(offset, 'y').value] : [0, 0])
    if (
      !Array.isArray(sourceOffset) ||
      sourceOffset.length !== 2 ||
      !sourceOffset.every(
        value => typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
      )
    )
      unavailable('Invalid party source offset')
    const movement = copyAuthoritySpatialMove({
      actor: entity,
      from: { map: source, location: origin, offset: sourceOffset as unknown as readonly [number, number] },
      to: { map: destination, location: point, offset: sourceOffset as unknown as readonly [number, number] },
      reason: 'party-travel',
    })
    const type = base.type as 'Pc' | 'Npc'
    const sourceScope = capture(source, 'authorityWorld').value as AuthorityMap['authorityWorld']
    const destinationScope = capture(destination, 'authorityWorld').value
    const world = sourceScope ?? source
    if (batchWorld !== undefined && batchWorld !== world)
      unavailable('Party placement batch spans authoritative worlds')
    batchWorld = world
    capture(source, 'id')
    capture(destination, 'id')
    if (source !== destination && (!sourceScope || destinationScope !== sourceScope))
      unavailable('Party placement crosses authoritative worlds')
    if (sourceScope) {
      const registry = capture(sourceScope, 'maps').value as ReadonlyMap<string, AuthorityMap>
      if (
        !(registry instanceof Map) ||
        sourceScope.maps.get(source.id!) !== source ||
        sourceScope.maps.get(destination.id!) !== destination
      )
        unavailable('Party maps are not registered in this world')
      const entries = [...registry.entries()]
      checks.push(() => {
        if (!mapEntriesEqual(registry, entries)) unavailable('Party world registry changed')
      })
    } else if (destinationScope !== undefined) unavailable('Party placement has an inconsistent world scope')
    const manager = capture(source, 'entityManager').value as AuthorityMap['entityManager']
    if (!manager || capture(destination, 'entityManager').value !== manager)
      unavailable('Party placement entity registries differ')
    const registry = capture(manager, 'entities').value as ReadonlyMap<string, AuthorityEntity>,
      ownedRegistry = readOwnedRegistryGenerationMetadata(registry)
    if (
      (!ownedRegistry && !(registry instanceof Map)) ||
      (ownedRegistry ? registryMapGet(registry, id) : registry.get(id)) !== entity
    )
      unavailable('Party placement entity is not the registered instance')
    checks.push(() => {
      if ((ownedRegistry ? registryMapGet(registry, id) : registry.get(id)) !== entity)
        unavailable('Party placement entity registration changed')
    })
    let points = destinations.get(destination)
    if (!points) destinations.set(destination, (points = new Set()))
    const pointKey = `${point[0]},${point[1]}`
    if (destinationPolicy === 'distinct' && points.has(pointKey)) unavailable('Duplicate party destination')
    points.add(pointKey)
    const sourceTile = tileAt(source, origin),
      targetTile = tileAt(destination, point)
    const from = bucketAt(sourceTile, type),
      to = bucketAt(targetTile, type)
    const sourceEntry = from.descriptors.get(id)
    if (!sourceEntry || !Object.hasOwn(sourceEntry, 'value') || sourceEntry.value !== entity)
      unavailable('Party source occupancy changed')
    if (from !== to && to.descriptors.has(id)) unavailable('Party entity already occupies its destination')
    const otherType = type === 'Pc' ? 'Npc' : 'Pc'
    if (bucketAt(sourceTile, otherType).descriptors.has(id) || bucketAt(targetTile, otherType).descriptors.has(id))
      unavailable('Party entity occupies the wrong type bucket')
    const sourceLookup = capture(source, 'getSectorFromLocation').value
    const targetLookup = capture(destination, 'getSectorFromLocation').value
    let sourceSector: Sector | undefined, targetSector: Sector | undefined
    if (sourceLookup !== undefined || targetLookup !== undefined) {
      sourceSector = sectorAt(source, origin)
      targetSector = sectorAt(destination, point)
      if (sourceSector.previous.get(id) !== entity) unavailable('Party source sector membership changed')
      if (sourceSector !== targetSector && targetSector.previous.has(id))
        unavailable('Party entity already occupies the destination sector')
    }
    return Object.freeze({
      entity,
      id,
      source,
      destination,
      location,
      origin,
      point,
      from,
      to,
      sourceSector,
      targetSector,
      movement,
      moved: source !== destination || origin[0] !== point[0] || origin[1] !== point[1],
    })
  })
  // Remove the entire origin set first; same-map swaps cannot overwrite another
  // departing actor, and each shared tile/sector is cloned only once.
  for (const row of rows)
    if (row.moved) {
      row.from.descriptors.delete(row.id)
      row.from.changed = true
      if (row.sourceSector && row.sourceSector !== row.targetSector) {
        row.sourceSector.next.delete(row.id)
        row.sourceSector.changed = true
      }
    }
  for (const row of rows)
    if (row.moved) {
      row.to.descriptors.set(row.id, { value: row.entity, writable: true, enumerable: true, configurable: true })
      row.to.changed = true
      if (row.targetSector && row.sourceSector !== row.targetSector) {
        row.targetSector.next.set(row.id, row.entity)
        row.targetSector.changed = true
      }
      if (row.source !== row.destination) stage(row.entity, 'map', row.destination)
      if (row.origin[0] !== row.point[0]) stage(row.location, 'x', row.point[0])
      if (row.origin[1] !== row.point[1]) stage(row.location, 'y', row.point[1])
    }
  for (const types of buckets.values())
    for (const bucket of types.values())
      if (bucket.changed) {
        const output = Object.create(bucket.prototype) as Record<string, AuthorityEntity>
        for (const [key, descriptor] of bucket.descriptors) Object.defineProperty(output, key, descriptor)
        outputBuckets.push({ object: output, prototype: bucket.prototype, descriptors: new Map(bucket.descriptors) })
        stage(bucket.tile, bucket.type, output)
      }
  for (const sector of sectors.values())
    if (sector.changed && !sharedSectors) stage(sector.sector, 'entities', sector.next)
  const allFields = [...fields.values()].flatMap(keys => [...keys.values()]),
    writes = allFields.filter(field => field.next)
  const step = rows[0]!,
    playerStep =
      operationMode === 'player-step' &&
      destinationPolicy === 'distinct' &&
      !sharedSectors &&
      rows.length === 1 &&
      step.from.type === 'Pc' &&
      step.source === step.destination &&
      !!step.sourceSector &&
      step.sourceSector === step.targetSector &&
      Math.max(Math.abs(step.origin[0] - step.point[0]), Math.abs(step.origin[1] - step.point[1])) === 1
  const rawTargets = playerStep ? writes.map(field => placementWriteTarget(field.object)) : []
  const rawWrites =
    rawTargets.length > 0 && rawTargets.every(target => target !== null)
      ? writes.map((field, index) => ({
          owner: field.object,
          object: rawTargets[index]!,
          key: field.key,
          previous: field.previous && dataDescriptor(field.previous),
          next: dataDescriptor(field.next!),
        }))
      : null
  const checkRawWrites = (selected: NonNullable<typeof rawWrites>) => {
    // Geometry callbacks run in check(false). Recheck the write targets after
    // they return, before installing any detached DATA descriptors.
    for (let index = 0; index < selected.length; index++) {
      const field = selected[index]!,
        before = field.previous,
        current = partyPhysicalDescriptor(field.object, field.key)
      if (placementWriteTarget(field.owner) !== field.object)
        unavailable('Player step write target changed during placement')
      if (before) {
        if (
          !current ||
          !partyPhysicalHas(current, 'value') ||
          current.value !== before.value ||
          current.writable !== before.writable ||
          current.enumerable !== before.enumerable ||
          current.configurable !== before.configurable
        )
          unavailable('Player step write target changed during placement')
      } else if (current || !partyPhysicalExtensible(field.object))
        unavailable('Player step write target changed during placement')
    }
  }
  const check = (after: boolean) => {
    // Preflight every descriptor and registry before the first write. Detached
    // old buckets are checked too: rollback must never restore a mutated cache.
    for (const field of allFields) {
      const expected = after && field.next ? field.next : field.previous
      const value = after && field.next ? field.next.value : field.value
      if (
        !descriptorEquals(Object.getOwnPropertyDescriptor(field.object, field.key), expected) ||
        (field.object as Record<PropertyKey, unknown>)[field.key] !== value
      )
        unavailable('Party placement state changed')
      if (!after && field.next && !field.previous && !Object.isExtensible(field.object))
        unavailable('Party placement state is no longer extensible')
    }
    for (const bucket of originalBuckets)
      if (
        Object.getPrototypeOf(bucket.object) !== bucket.prototype ||
        !descriptorsEqual(bucket.object, bucket.descriptors)
      )
        unavailable('Party occupancy contents changed')
    if (after)
      for (const bucket of outputBuckets)
        if (
          Object.getPrototypeOf(bucket.object) !== bucket.prototype ||
          !descriptorsEqual(bucket.object, bucket.descriptors)
        )
          unavailable('Committed party occupancy contents changed')
    for (const sector of sectors.values()) {
      if (!mapEntriesEqual(sector.previous, sector.entries)) unavailable('Party sector contents changed')
    }
    for (const validate of checks) validate()
  }
  // Retain immutable expected output entries, separate from mutable Map values.
  const sectorOutputs = new Map(
    [...sectors.values()].filter(row => row.changed).map(row => [row, [...row.next.entries()]]),
  )
  let state: 'prepared' | 'applied' | 'rolled-back' | 'failed' = 'prepared'
  let applied = 0
  const restore = () => {
    for (let index = applied - 1; index >= 0; index--) {
      const field = (rawWrites ?? writes)[index]!
      if (rawWrites) {
        if (field.previous) nativePlanningDefine(field.object, field.key, field.previous)
        else if (!partyPhysicalDelete(field.object, field.key)) unavailable('Party placement rollback failed')
      } else if (field.previous) Object.defineProperty(field.object, field.key, field.previous)
      else if (!Reflect.deleteProperty(field.object, field.key)) unavailable('Party placement rollback failed')
    }
    applied = 0
  }
  const install = (native: boolean, fence?: AuthorityOriginalNpcMotionPlanningInstallFence) => {
    if (state !== 'prepared') unavailable('Party placement transaction has already been used')
    try {
      check(false)
      if (native) assertAuthorityOriginalNpcMotionPlanningInstallFence(fence!, prepared)
      if (rawWrites) checkRawWrites(rawWrites)
      const installWrites = rawWrites ?? writes
      for (let index = 0; index < installWrites.length; index++) {
        const field = installWrites[index]!
        nativePlanningDefine(field.object, field.key, field.next!)
        applied++
      }
      state = 'applied'
    } catch (error) {
      restore()
      state = 'failed'
      throw error
    }
  }
  const prepared: PreparedPartyPlacement = {
    movementOperations: Object.freeze(operationMode === 'restore' ? [] : rows.map(row => row.movement)),
    preflightApply() {
      if (state !== 'prepared') unavailable('Party placement transaction has already been used')
      check(false)
    },
    preflightRollback() {
      if (state !== 'applied') {
        if (state === 'prepared' || state === 'rolled-back') return
        unavailable('Party placement transaction failed')
      }
      check(true)
      for (const [sector, entries] of sectorOutputs)
        if (!mapEntriesEqual(sector.next, entries)) unavailable('Committed party sector contents changed')
    },
    apply() {
      install(false)
    },
    rollback() {
      if (state !== 'applied') {
        if (state === 'prepared') state = 'rolled-back'
        return
      }
      check(true)
      for (const [sector, entries] of sectorOutputs)
        if (!mapEntriesEqual(sector.next, entries)) unavailable('Committed party sector contents changed')
      restore()
      state = 'rolled-back'
    },
  }
  const physicalRows: AuthorityPartyPlacementPhysicalRow[] = []
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index]!
    partyPhysicalDefine(physicalRows, index, {
      __proto__: null,
      value: partyPhysicalFreeze({
        entity: row.entity,
        source: row.source,
        destination: row.destination,
        origin: row.origin,
        position: row.point,
      }),
      enumerable: true,
    } as PropertyDescriptor)
  }
  partyPhysicalFreeze(physicalRows)
  registerAuthorityPartyPlacementPhysical(
    prepared,
    () => {
      // Selected component DATA is checked without running the placement's full
      // provider preflights. This phase image never blesses an arbitrary live pose.
      for (let index = 0; index < rows.length; index++) {
        const row = rows[index]!,
          point = state === 'applied' ? row.point : row.origin,
          x = partyPhysicalDescriptor(row.location, 'x'),
          y = partyPhysicalDescriptor(row.location, 'y')
        if (
          !x ||
          !y ||
          !partyPhysicalHas(x, 'value') ||
          !partyPhysicalHas(y, 'value') ||
          x.value !== point[0] ||
          y.value !== point[1]
        )
          unavailable('Prepared physical placement DATA differs from its actual phase')
      }
      return partyPhysicalFreeze({ phase: state, rows: physicalRows })
    },
    rawWrites !== null,
  )
  nativePlanningSet.call(nativePlanningInstalls, prepared, (fence: AuthorityOriginalNpcMotionPlanningInstallFence) =>
    install(true, fence),
  )
  return prepared
}
