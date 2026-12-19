// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import Manager from '../shared/entity/Manager'
import type { StagedEntityAllocation } from '../shared/entity/Manager'
import type GameMap from '../shared/map/GameMap'
import type Sector from '../shared/map/Sector'
import type { Tile } from '../shared/map/Sector'
import Location from '../shared/Location'
import {
  nativeBloodCurrentArt,
  nativeBloodTemplateIdentityText,
  nativeBloodDocumentText,
  nativeBloodEntityTemplateDocument,
} from '../shared/entity/NativeBloodPresentation'
import {
  readNativeBloodSnapshot,
  type NativeBloodSnapshot,
  type NativeBloodObject,
  type NativeBloodTemplateDeclaration,
} from '../shared/entity/NativeBloodProjection'
import { captureProjectionCollection } from './ClientProjectionCollections'

type Templates = ReadonlyMap<string, NativeBloodTemplateDeclaration>
export type NativeBloodTemplates = Templates
export interface NativeBloodIdentity {
  readonly entity: Entity
  readonly base: Entity['base']
  readonly visual: NonNullable<Entity['visual']>
  readonly prototypeId: number
  readonly templateHash: string
  readonly publicId: string
  readonly runtimeId: string
  /** Only presentation allocations belong to this service's teardown. */
  readonly owned: true
}
export type NativeBloodRoster = ReadonlyMap<string, NativeBloodIdentity>
const templateProofs = new WeakMap<Templates, () => boolean>()
const rosterProofs = new WeakMap<NativeBloodRoster, () => boolean>()
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native blood ${detail}`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
export function emptyNativeBloodTemplates(): Templates {
  const view = new Map<string, NativeBloodTemplateDeclaration>()
  templateProofs.set(view, () => view.size === 0)
  return view
}
/** Public presentation documents are verified once, before synchronous world
 * preparation. They contain only Base, Visual and Scenery rendering flags. */
export async function captureNativeBloodTemplates(input: NativeBloodSnapshot): Promise<Templates> {
  const rows = readNativeBloodSnapshot(input).templates,
    view = new Map<string, NativeBloodTemplateDeclaration>()
  const texts = new Map<string, string>()
  for (const row of rows) {
    const text = nativeBloodTemplateIdentityText(row.document, row.frameCount)
    const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    const hash = [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('')
    if (hash !== row.templateHash) invalid('template hash differs from public document')
    const captured = freeze(structuredClone(row))
    view.set(hash, captured)
    texts.set(hash, text)
  }
  const members = [...view]
  templateProofs.set(
    view,
    () =>
      view.size === members.length &&
      [...view].every(
        ([key, row], index) =>
          key === members[index]![0] &&
          row === members[index]![1] &&
          row.templateHash === key &&
          nativeBloodTemplateIdentityText(row.document, row.frameCount) === texts.get(key),
      ),
  )
  return view
}
interface Write {
  object: object
  key: PropertyKey
  before: PropertyDescriptor | undefined
  after: PropertyDescriptor
}
const same = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
  a === undefined
    ? b === undefined
    : !!b &&
      a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.configurable === b.configurable &&
      a.enumerable === b.enumerable
export interface NativeBloodProjection {
  readonly roster: NativeBloodRoster
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly sectorEntities: ReadonlyMap<Sector, Map<string, Entity>>
  /** Retains other public projections' exact buckets alongside Scenery. */
  readonly typeBuckets: ReadonlyMap<Tile, ReadonlyMap<string, Record<string, Entity>>>
  readonly changed: ReadonlySet<Entity>
  readonly objects: readonly NativeBloodObject[]
  /** Seal after every shared projection has finished drafting. */
  seal(): void
  apply(): void
  preflightRollback(): void
  rollback(): void
  publish(): void
  discard(): void
}
export interface NativeBloodResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(
    registry: ReadonlyMap<string, Entity>,
    sectors: ReadonlyMap<Sector, Map<string, Entity>>,
    typeBuckets?: ReadonlyMap<Tile, ReadonlyMap<string, Record<string, Entity>>>,
  ): NativeBloodProjection
  discard(): void
}

/** Allocate first, then let the encompassing public projections build ONE
 * Manager registration. Placement uses its final registry and sector copies. */
export function stageNativeBlood(
  input: NativeBloodSnapshot,
  manager: Manager,
  maps: ReadonlyMap<string, GameMap>,
  templates: Templates,
  previous?: NativeBloodRoster,
): NativeBloodResources {
  const snapshot = freeze(readNativeBloodSnapshot(input))
  if (!(maps instanceof Map) || ((snapshot.objects.length > 0 || previous?.size) && !(manager instanceof Manager)))
    invalid('real rendering manager and map registry required')
  if (
    !templateProofs.get(templates)?.() ||
    snapshot.templates.length !== templates.size ||
    snapshot.templates.some(
      row =>
        templates.get(row.templateHash)?.prototypeId !== row.prototypeId ||
        nativeBloodDocumentText(templates.get(row.templateHash)!.document) !== nativeBloodDocumentText(row.document),
    )
  )
    invalid('unverified template catalog')
  if (previous && !rosterProofs.get(previous)?.()) invalid('unverified retained roster')
  if ([...(previous?.keys() || [])].some(id => !snapshot.objects.some(row => row.id === id)))
    invalid('known public identity omitted')
  const allocations: StagedEntityAllocation[] = [],
    roster = new Map<string, NativeBloodIdentity>(),
    rows = new Map<string, NativeBloodObject>()
  const newEntities = new Set<Entity>(),
    guards: (() => boolean)[] = [],
    mapsGuard = captureProjectionCollection(maps)!
  const sourceIds = new Set([...manager.entities.values()].map(entity => entity.sourcePath))
  let prepared = false,
    applied = false,
    finished = false,
    revoked = false,
    disposed = false
  let retainedStateGuard: () => boolean = () => true
  const discard = () => {
    if (applied) invalid('committed replica cannot be discarded')
    if (disposed) return
    // Check the whole batch first, so a bad teardown order cannot dispose only
    // a prefix while a common registration still owns another allocation.
    if (allocations.some(row => manager.entities.get(row.entity.id) === row.entity))
      invalid('roll back common registration before discarding replicas')
    finished = true
    revoked = true
    for (const allocation of allocations) allocation.dispose()
    disposed = true
  }
  try {
    for (const row of snapshot.objects) {
      const template = templates.get(row.templateHash),
        prior = previous?.get(row.id),
        map = maps.get(row.mapId)
      if (
        !template ||
        template.prototypeId !== row.prototypeId ||
        !map ||
        map.id !== row.mapId ||
        !Number.isSafeInteger(map.width) ||
        map.width < 1 ||
        !Number.isSafeInteger(map.height) ||
        map.height < 1 ||
        row.location[0] >= map.width * 64 ||
        row.location[1] >= map.height * 64 ||
        !map.getTile(...row.location)
      )
        invalid('unknown lineage or map')
      // A previously announced visible Scenery can become hidden while initial
      // map/template loading is pending. The accepted wire timeline owns that
      // announcement; even its first physical replica uses only the last
      // public pose and presentation document.
      let entity: Entity
      if (prior) {
        entity = prior.entity
        if (
          prior.owned !== true ||
          prior.templateHash !== row.templateHash ||
          prior.prototypeId !== row.prototypeId ||
          manager.entities.get(prior.runtimeId) !== entity ||
          entity.base !== prior.base ||
          entity.visual !== prior.visual
        )
          invalid('retained identity changed')
        if (
          row.state !== 'visible' &&
          (entity.map?.id !== row.mapId ||
            entity.base.location.x !== row.location[0] ||
            entity.base.location.y !== row.location[1] ||
            entity.base.offset?.x !== row.offset[0] ||
            entity.base.offset?.y !== row.offset[1] ||
            entity.base.flags.has('Wading') !== row.wading ||
            entity.visual?.classes.current.rawId !== row.currentAid)
        )
          invalid('hidden pose changed')
      } else {
        if (sourceIds.has(row.id)) invalid('fixed source Scenery adoption is unsupported')
        const allocation = manager.stageNativeBloodPresentation(row.id, template.document)
        allocations.push(allocation)
        entity = allocation.entity
        newEntities.add(entity)
        entity.sourcePath = row.id
        entity.map = map
        entity.base.location.x = row.location[0]
        entity.base.location.y = row.location[1]
      }
      const base = entity.base,
        visual = entity.visual,
        runtimeId = entity.id,
        components = entity.components,
        componentTokens = [...components],
        componentObjects = componentTokens.map(token =>
          Reflect.get(
            entity,
            (token.componentName || token.name).replace(/^./, value => value.toLowerCase()),
          ),
        ),
        baseFlags = base.flags,
        location = base.location,
        offset = base.offset,
        sourcePath = entity.sourcePath,
        prototype = base.prototype,
        prototypeAlias = entity.prototype,
        prototypeEntry = manager.prototypes.get(String(prototype)),
        templateText = nativeBloodDocumentText(template.document)
      if (
        !visual ||
        !offset ||
        base.type !== template.type ||
        prototype !== template.prototypeId ||
        sourcePath !== row.id
      )
        invalid('replica components differ')
      const identity = Object.freeze({
        entity,
        base,
        visual,
        prototypeId: prototype,
        templateHash: row.templateHash,
        publicId: row.id,
        runtimeId,
        owned: true as const,
      })
      roster.set(row.id, identity)
      rows.set(row.id, row)
      guards.push(
        () =>
          entity.manager === manager &&
          entity.id === runtimeId &&
          entity.sourcePath === sourcePath &&
          entity.base === base &&
          entity.visual === visual &&
          base.type === template.type &&
          base.prototype === prototype &&
          base.flags === baseFlags &&
          base.location === location &&
          base.offset === offset &&
          entity.prototype === prototypeAlias &&
          manager.prototypes.get(String(prototype)) === prototypeEntry &&
          entity.components === components &&
          components.length === componentTokens.length &&
          components.every(
            (token, index) =>
              token === componentTokens[index] &&
              Reflect.get(
                entity,
                (token.componentName || token.name).replace(/^./, value => value.toLowerCase()),
              ) === componentObjects[index],
          ) &&
          entity.authoritativeBlood === true &&
          entity.authoritativeContainer === undefined &&
          entity.authoritativeItem === undefined &&
          entity.authoritativeNpc === undefined &&
          componentTokens.length === 3 &&
          componentTokens.every(token => ['Base', 'Visual', 'Scenery'].includes(token.componentName || token.name)) &&
          componentObjects.every(
            component => !!component && typeof component === 'object' && Reflect.get(component, 'entity') === entity,
          ) &&
          [
            'container',
            'item',
            'food',
            'generic',
            'written',
            'gold',
            'critter',
            'npc',
            'spell',
            'key',
            'keyRing',
            'portal',
            'weapon',
            'armor',
            'ammo',
            'pc',
            'scroll',
            'trap',
            'wall',
            'projectile',
          ].every(key => Reflect.get(entity, key) === undefined) &&
          base.health === undefined &&
          prototypeAlias === undefined &&
          nativeBloodDocumentText(
            nativeBloodEntityTemplateDocument(entity, template.document.Visual.classes.current),
          ) === templateText &&
          nativeBloodCurrentArt(
            template.document.Visual.classes.current,
            template.frameCount,
            entity.visual!.classes.current.rawId as number,
          ).rawId === entity.visual!.classes.current.rawId,
      )
    }
  } catch (error) {
    discard()
    throw error
  }
  const rosterGuard = captureProjectionCollection(roster)!
  rosterProofs.set(roster, () => !revoked && rosterGuard() && guards.every(guard => guard()) && retainedStateGuard())
  return {
    allocations: Object.freeze([...allocations]),
    discard,
    prepare(registry, sectors, typeBuckets = new Map()) {
      if (prepared || finished) invalid('resources consumed twice')
      prepared = true
      if (
        !(registry instanceof Map) ||
        !(sectors instanceof Map) ||
        !(typeBuckets instanceof Map) ||
        !mapsGuard() ||
        !templateProofs.get(templates)?.()
      )
        invalid('superseded source collections')
      for (const identity of roster.values())
        if (registry.get(identity.runtimeId) !== identity.entity) invalid('common registry omitted replica')
      const writes: Write[] = [],
        ownSectors = new Map<Sector, Map<string, Entity>>(),
        allSectors = new Map(sectors),
        buckets = new Map<Tile, Map<string, Record<string, Entity>>>(
          [...typeBuckets].map(([tile, types]) => [tile, new Map(types)]),
        ),
        shared = new Map<
          Sector,
          { original: Map<string, Entity>; candidate: Map<string, Entity>; guard: () => boolean }
        >(),
        sharedBuckets = new Map<Tile, { original: unknown; candidate: Record<string, Entity>; guard?: () => boolean }>()
      const inputCollections = [
        captureProjectionCollection(sectors)!,
        captureProjectionCollection(typeBuckets)!,
        ...[...typeBuckets.values()].map(value => captureProjectionCollection(value)!),
      ]
      const ownBuckets = new Set<Record<string, Entity>>()
      const changed = new Set<Entity>()
      const geometry: (() => boolean)[] = []
      const write = (object: object, key: PropertyKey, value: unknown) => {
        const before = Object.getOwnPropertyDescriptor(object, key)
        if (
          before ? !Object.hasOwn(before, 'value') || !before.writable : !Object.isExtensible(object) || key in object
        )
          invalid('non-writable placement')
        writes.push({
          object,
          key,
          before,
          after: before ? { ...before, value } : { value, writable: true, configurable: true, enumerable: true },
        })
      }
      const sector = (value: Sector) => {
        if (!(value.entities instanceof Map)) invalid('invalid sector registry')
        const existing = sectors.get(value)
        if (existing) {
          if (!(existing instanceof Map) || existing === value.entities)
            invalid('shared sector is not a private candidate')
          if (!shared.has(value))
            shared.set(value, {
              original: value.entities,
              candidate: existing,
              guard: captureProjectionCollection(value.entities)!,
            })
          return existing
        }
        if (!ownSectors.has(value)) {
          const original = value.entities,
            next = new Map(original)
          ownSectors.set(value, next)
          allSectors.set(value, next)
        }
        return ownSectors.get(value)!
      }
      const bucket = (tile: Tile, type: string) => {
        let types = buckets.get(tile)
        if (!types) {
          types = new Map()
          buckets.set(tile, types)
        }
        if (!types.has(type)) {
          const current = tile[type as keyof Tile]
          if (
            current !== undefined &&
            (!current ||
              typeof current !== 'object' ||
              Array.isArray(current) ||
              ![Object.prototype, null].includes(Object.getPrototypeOf(current)) ||
              Reflect.ownKeys(current).some(
                key => !Object.hasOwn(Object.getOwnPropertyDescriptor(current, key)!, 'value'),
              ))
          )
            invalid('invalid type bucket')
          const next = { ...(current as Record<string, Entity> | undefined) }
          types.set(type, next)
          ownBuckets.add(next)
        } else if (!ownBuckets.has(types.get(type)!)) {
          const candidate = types.get(type)!,
            original = tile[type as keyof Tile]
          if (
            !candidate ||
            typeof candidate !== 'object' ||
            Array.isArray(candidate) ||
            ![Object.prototype, null].includes(Object.getPrototypeOf(candidate)) ||
            candidate === original
          )
            invalid('shared type bucket is not a private candidate')
          if (!sharedBuckets.has(tile))
            sharedBuckets.set(tile, { original, candidate, guard: captureProjectionCollection(original, true) })
        }
        return types.get(type)!
      }
      for (const [id, identity] of roster) {
        const row = rows.get(id)!,
          entity = identity.entity,
          base = identity.base,
          map = maps.get(row.mapId)!,
          origin = entity.map,
          targetTile = map.getTile(...row.location)!,
          targetSector = map.getSectorFromLocation(new Location(row.location)),
          visible = row.state === 'visible'
        if (!targetSector || !(targetSector.entities instanceof Map)) invalid('unloaded target sector')
        const width = map.width,
          height = map.height,
          getTile = map.getTile,
          getSector = map.getSectorFromLocation
        geometry.push(
          () =>
            maps.get(row.mapId) === map &&
            map.width === width &&
            map.height === height &&
            map.getTile === getTile &&
            map.getSectorFromLocation === getSector &&
            map.getTile(...row.location) === targetTile &&
            map.getSectorFromLocation(new Location(row.location)) === targetSector,
        )
        if (!newEntities.has(entity)) {
          const originTile = origin?.getTile(base.location.x, base.location.y),
            originSector = origin?.getSectorFromLocation(base.location)
          if (!origin || maps.get(origin.id) !== origin || !originTile || !originSector)
            invalid('unloaded source geometry')
          const originX = base.location.x,
            originY = base.location.y,
            originGetTile = origin.getTile,
            originGetSector = origin.getSectorFromLocation
          geometry.push(
            () =>
              maps.get(origin.id) === origin &&
              origin.getTile === originGetTile &&
              origin.getSectorFromLocation === originGetSector &&
              origin.getTile(originX, originY) === originTile &&
              origin.getSectorFromLocation(new Location([originX, originY])) === originSector,
          )
          const sourceBucket = bucket(originTile, base.type),
            sourceSector = sector(originSector)
          if (
            (Object.hasOwn(sourceBucket, entity.id) && sourceBucket[entity.id] !== entity) ||
            (sourceSector.has(entity.id) && sourceSector.get(entity.id) !== entity)
          )
            invalid('aliased source membership')
          if (entity.ground === true && (sourceBucket[entity.id] !== entity || sourceSector.get(entity.id) !== entity))
            invalid('public origin membership changed')
          delete sourceBucket[entity.id]
          sourceSector.delete(entity.id)
        }
        if (visible) {
          const targetBucket = bucket(targetTile, base.type),
            targetRegistry = sector(targetSector)
          if (Object.hasOwn(targetBucket, entity.id) || targetRegistry.has(entity.id))
            invalid('duplicate destination membership')
          Object.defineProperty(targetBucket, entity.id, {
            value: entity,
            writable: true,
            configurable: true,
            enumerable: true,
          })
          targetRegistry.set(entity.id, entity)
        }
        const flags = new Set(base.flags._set)
        flags.delete('Inventory')
        flags.delete('Destroyed')
        flags.delete('Off')
        flags.delete('Wading')
        flags.add('Dynamic')
        if (!visible) flags.add('Off')
        if (row.state === 'destroyed') flags.add('Destroyed')
        if (row.wading) flags.add('Wading')
        write(entity, 'map', map)
        write(base.location, 'x', row.location[0])
        write(base.location, 'y', row.location[1])
        write(base.offset!, 'x', row.offset[0])
        write(base.offset!, 'y', row.offset[1])
        write(base.flags, '_set', flags)
        const initial = templates.get(row.templateHash)!,
          current = entity.visual!.classes.current
        if (current.rawId !== row.currentAid) {
          write(entity.visual!.classes, 'current', {
            ...nativeBloodCurrentArt(initial.document.Visual.classes.current, initial.frameCount, row.currentAid),
            ...(current.sprite ? { sprite: current.sprite } : {}),
          })
          changed.add(entity)
        }
        write(entity, 'ground', visible)
        write(entity, 'authoritativeBlood', true)
        write(entity, 'scriptOff', !visible)
        if (
          newEntities.has(entity) ||
          entity.ground !== visible ||
          entity.map !== map ||
          base.location.x !== row.location[0] ||
          base.location.y !== row.location[1] ||
          base.offset!.x !== row.offset[0] ||
          base.offset!.y !== row.offset[1] ||
          base.flags.has('Wading') !== row.wading ||
          base.flags.has('Destroyed') !== (row.state === 'destroyed') ||
          base.flags.has('Off') !== !visible ||
          entity.authoritativeBlood !== true ||
          entity.scriptOff !== !visible
        )
          changed.add(entity)
      }
      for (const [tile, types] of buckets)
        for (const [type, value] of types) if (ownBuckets.has(value)) write(tile, type, value)
      for (const [value, entries] of ownSectors) write(value, 'entities', entries)
      const beforeCollections = writes
        .map(row => captureProjectionCollection(row.before?.value, row.key === 'Scenery'))
        .filter((guard): guard is () => boolean => !!guard)
      let afterCollections: (() => boolean)[] = [],
        committed = false,
        sealed = false
      const spatialObjects = new Set<object>([...buckets.keys(), ...ownSectors.keys()]),
        entityWrites = writes.filter(row => !spatialObjects.has(row.object))
      const originalGuard = () =>
        inputCollections.every(guard => guard()) &&
        beforeCollections.every(guard => guard()) &&
        [...shared.values()].every(state => state.guard()) &&
        [...sharedBuckets.values()].every(state => !state.guard || state.guard())
      const seal = () => {
        if (sealed || applied || finished) invalid('projection seal replay')
        if (
          !mapsGuard() ||
          !templateProofs.get(templates)?.() ||
          !rosterGuard() ||
          guards.some(guard => !guard()) ||
          geometry.some(guard => !guard()) ||
          !originalGuard() ||
          [...shared].some(([value, state]) => value.entities !== state.original) ||
          [...sharedBuckets].some(([tile, state]) => tile.Scenery !== state.original)
        )
          invalid('superseded replica sources')
        for (const row of writes)
          if (!same(Object.getOwnPropertyDescriptor(row.object, row.key), row.before)) invalid('superseded placement')
        // Shared candidates now include the subsequent legacy item changes.
        afterCollections = [
          captureProjectionCollection(registry)!,
          captureProjectionCollection(allSectors)!,
          captureProjectionCollection(buckets)!,
          captureProjectionCollection(changed)!,
          ...[...buckets.values()].map(value => captureProjectionCollection(value)!),
          ...[...allSectors.values()].map(value => captureProjectionCollection(value)!),
          ...[...buckets.values()].flatMap(value =>
            [...value.values()].map(bucket => captureProjectionCollection(bucket, true)!),
          ),
          ...writes.map(row => captureProjectionCollection(row.after.value, row.key === 'Scenery')),
        ].filter((guard): guard is () => boolean => !!guard)
        sealed = true
      }
      const check = (after: boolean) => {
        if (
          !sealed ||
          !mapsGuard() ||
          !templateProofs.get(templates)?.() ||
          !rosterGuard() ||
          guards.some(guard => !guard()) ||
          geometry.some(guard => !guard()) ||
          manager.entities !== registry ||
          !originalGuard() ||
          afterCollections.some(guard => !guard())
        )
          invalid('superseded replica collections')
        for (const row of writes)
          if (!same(Object.getOwnPropertyDescriptor(row.object, row.key), after ? row.after : row.before))
            invalid('superseded placement')
        for (const [value, state] of shared)
          if (value.entities !== state.candidate || !state.guard()) invalid('superseded shared sector')
        for (const [tile, state] of sharedBuckets)
          if (tile.Scenery !== state.candidate || (state.guard && !state.guard()))
            invalid('superseded shared type bucket')
      }
      const rewind = (partial = false) => {
        if (!applied) return
        if (!partial) check(true)
        for (const row of [...writes].reverse()) {
          if (row.before) Object.defineProperty(row.object, row.key, row.before)
          else Reflect.deleteProperty(row.object, row.key)
        }
        applied = false
        finished = true
        revoked = true
      }
      return {
        roster,
        entityRegistry: registry,
        sectorEntities: allSectors,
        typeBuckets: buckets,
        changed,
        objects: snapshot.objects,
        seal,
        apply() {
          if (finished || applied || committed) invalid('projection replay')
          check(false)
          let count = 0
          try {
            for (const row of writes) {
              Object.defineProperty(row.object, row.key, row.after)
              count++
            }
            applied = true
            committed = true
            const flagsGuards = entityWrites
              .map(row => captureProjectionCollection(row.after.value))
              .filter((guard): guard is () => boolean => !!guard)
            retainedStateGuard = () =>
              entityWrites.every(row => same(Object.getOwnPropertyDescriptor(row.object, row.key), row.after)) &&
              flagsGuards.every(guard => guard())
          } catch (error) {
            for (const row of writes.slice(0, count).reverse()) {
              if (row.before) Object.defineProperty(row.object, row.key, row.before)
              else Reflect.deleteProperty(row.object, row.key)
            }
            finished = true
            throw error
          }
        },
        preflightRollback() {
          if (finished) invalid('published or discarded replica cannot roll back')
          if (applied) check(true)
        },
        rollback: rewind,
        publish() {
          if (!applied || finished) invalid('publication requires one committed projection')
          check(true)
          finished = true
        },
        discard,
      }
    },
  }
}
