// SPDX-License-Identifier: GPL-3.0-or-later
import type Entity from '../shared/entity/Entity'
import { effectiveWading } from '../shared/entity/EntityTerrain'
import {
  generatedNpcTemplateDocument,
  generatedNpcTemplateText,
  type GeneratedNpcTemplateDocument,
} from '../shared/entity/GeneratedNpcPresentation'
export {
  generatedNpcTemplateDocument,
  generatedNpcTemplateText,
  type GeneratedNpcTemplateDocument,
} from '../shared/entity/GeneratedNpcPresentation'
import type Manager from '../shared/entity/Manager'
import type { StagedEntityAllocation, StagedEntityRegistration, StagedEntityRetirement } from '../shared/entity/Manager'
import type GameMap from '../shared/map/GameMap'
import type Sector from '../shared/map/Sector'
import type { Tile } from '../shared/map/Sector'
import Location from '../shared/Location'
import { isRecord, isInteger } from './SessionTypes'
import { travelMapId } from './ClientTravelTypes'
import { captureProjectionCollection } from './ClientProjectionCollections'

/** Complete session-retained births, including off objects after a rewind.
 * These IDs have a separate placement authority from static managedNpcs. */
export interface GeneratedNpcObject {
  id: string
  sourceId: string
  templateHash: string
  mapId: string
  location: [number, number]
  off: boolean
}
export interface GeneratedNpcTemplateDeclaration {
  sourceId: string
  templateHash: string
}
export interface GeneratedNpcSnapshot {
  version: 1
  templates: GeneratedNpcTemplateDeclaration[]
  objects: GeneratedNpcObject[]
}
export interface GeneratedNpcIdentity {
  readonly entity: Entity
  readonly base: Entity['base']
  readonly visual: NonNullable<Entity['visual']>
  readonly location: Location
  readonly sourceId: string
  readonly templateHash: string
}
export type GeneratedNpcRoster = ReadonlyMap<string, GeneratedNpcIdentity>
export interface GeneratedNpcTemplate {
  readonly sourceId: string
  readonly templateHash: string
  readonly document: GeneratedNpcTemplateDocument
}
export type GeneratedNpcTemplates = ReadonlyMap<string, GeneratedNpcTemplate>
interface CapturedTemplate extends GeneratedNpcTemplate {
  readonly source: Entity
  readonly valid: () => boolean
}
const capturedTemplates = new WeakMap<GeneratedNpcTemplates, ReadonlyMap<string, CapturedTemplate>>()
const capturedRosters = new WeakMap<GeneratedNpcRoster, () => boolean>()
const id = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\x00-\x1f\x7f]/.test(value)
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative generated NPC ${detail}`)
}

export function readGeneratedNpcSnapshot(value: unknown): GeneratedNpcSnapshot {
  if (
    !exact(value, ['version', 'templates', 'objects']) ||
    value.version !== 1 ||
    !Array.isArray(value.templates) ||
    value.templates.length > 4096 ||
    !Array.isArray(value.objects) ||
    value.objects.length > 4096
  )
    invalid('birth roster')
  const declarations = new Map<string, string>()
  const templates = value.templates.map(row => {
    if (
      !exact(row, ['sourceId', 'templateHash']) ||
      !id(row.sourceId) ||
      !hash(row.templateHash) ||
      declarations.has(row.sourceId)
    )
      invalid('template declaration')
    declarations.set(row.sourceId, row.templateHash)
    return { sourceId: row.sourceId, templateHash: row.templateHash }
  })
  const ids = new Set<string>()
  return {
    version: 1,
    templates,
    objects: value.objects.map(row => {
      if (
        !exact(row, ['id', 'sourceId', 'templateHash', 'mapId', 'location', 'off']) ||
        !id(row.id) ||
        !id(row.sourceId) ||
        declarations.has(row.id) ||
        ids.has(row.id) ||
        declarations.get(row.sourceId) !== row.templateHash ||
        !hash(row.templateHash) ||
        !travelMapId(row.mapId) ||
        typeof row.off !== 'boolean' ||
        !Array.isArray(row.location) ||
        row.location.length !== 2 ||
        !row.location.every(n => isInteger(n) && n >= 0)
      )
        invalid('birth')
      ids.add(row.id)
      return {
        id: row.id,
        sourceId: row.sourceId,
        templateHash: row.templateHash,
        mapId: row.mapId,
        location: [...row.location] as [number, number],
        off: row.off,
      }
    }),
  }
}

/** Templates and birth lineage are fixed for this client session. Rewinds
 * retain prior IDs, hiding objects through off rather than deleting identity. */
export function validateGeneratedNpcTimeline(next: GeneratedNpcSnapshot, previous?: GeneratedNpcSnapshot): void {
  if (!previous) return
  if (JSON.stringify(next.templates) !== JSON.stringify(previous.templates)) invalid('template declarations changed')
  const current = new Map(next.objects.map(row => [row.id, row]))
  for (const row of previous.objects) {
    const value = current.get(row.id)
    if (!value || value.sourceId !== row.sourceId || value.templateHash !== row.templateHash)
      invalid('retained birth changed or omitted')
  }
}

function freezeTree<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeTree(child)
    Object.freeze(value)
  }
  return value
}

/** Run after local source entities/prototypes are loaded, before accepting a
 * birth. Hash verification is asynchronous; snapshot preparation stays sync. */
export async function captureGeneratedNpcTemplates(
  rows: readonly { sourceId: string; templateHash: string; entity: Entity }[],
): Promise<GeneratedNpcTemplates> {
  if (!Array.isArray(rows) || rows.length > 4096) invalid('templates')
  const result = new Map<string, CapturedTemplate>()
  for (const row of rows.map(row => ({ ...row }))) {
    const source = row.entity
    if (
      !id(row.sourceId) ||
      !hash(row.templateHash) ||
      result.has(row.sourceId) ||
      source.sourcePath !== row.sourceId ||
      source.manager.entities.get(source.id) !== source
    )
      invalid('template identity')
    const document = generatedNpcTemplateDocument(source),
      text = JSON.stringify(document)
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    const actual = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
    if (actual !== row.templateHash) invalid('template hash')
    const base = source.base,
      visual = source.visual,
      current = visual?.classes.current,
      flags = base.flags,
      flagSet = flags._set
    const flagGuard = captureProjectionCollection(flagSet)!
    const valid = () =>
      source.manager.entities.get(source.id) === source &&
      source.sourcePath === row.sourceId &&
      source.base === base &&
      base.flags === flags &&
      flags._set === flagSet &&
      flagGuard() &&
      source.visual === visual &&
      visual?.classes.current === current &&
      generatedNpcTemplateText(source) === text
    if (!valid()) invalid('template changed during capture')
    result.set(
      row.sourceId,
      Object.freeze({ sourceId: row.sourceId, templateHash: actual, document: freezeTree(document), source, valid }),
    )
  }
  // The public view deliberately excludes the source Entity/private fields.
  const view = new Map<string, GeneratedNpcTemplate>(
    [...result].map(([key, row]) => [
      key,
      Object.freeze({ sourceId: key, templateHash: row.templateHash, document: row.document }),
    ]),
  )
  capturedTemplates.set(view, result)
  return view
}

/** Empty worlds require no asynchronous source lookup and gain no ability to
 * admit an undeclared template later. */
export function emptyGeneratedNpcTemplates(): GeneratedNpcTemplates {
  const view = new Map<string, GeneratedNpcTemplate>()
  capturedTemplates.set(view, new Map())
  return view
}

export interface GeneratedNpcProjection {
  readonly roster: GeneratedNpcRoster
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly maps: ReadonlyMap<string, GameMap>
  readonly sectorEntities: ReadonlyMap<Sector, Map<string, Entity>>
  readonly npcBuckets: ReadonlyMap<Tile, Record<string, Entity>>
  readonly changed: ReadonlySet<Entity>
  readonly relocated: ReadonlySet<Entity>
  readonly births: readonly Entity[]
  /** Exact common NPC/native batch, available only for terminal unpublished
   * presentation teardown when normal guarded rollback cannot proceed. */
  readonly retirement?: StagedEntityRetirement
  apply(): void
  /** Call all participants' rollback preflights before mutating any of them. */
  preflightRollback(): void
  rollback(): void
  /** Notifications are irreversible; call after the whole snapshot commits. */
  publish(): void
  /** Releases only never-published new allocations, after rejection/rollback. */
  discard(): void
}
interface ProjectionOptions {
  pinned?: GeneratedNpcRoster
  /** Private complete-snapshot terrain projection. This does not change the
   * generated-NPC wire layout or source template hash. */
  wading?: ReadonlyMap<string, boolean>
  /** Native items join the same registration; their placement participant is
   * applied after this NPC participant and owns their allocation disposal. */
  additionalAllocations?: readonly StagedEntityAllocation[]
  /** Managed-NPC candidates are applied first, this projection next, and item
   * candidates last. Shared sector Maps are extended before any apply(). */
  sectorEntities?: ReadonlyMap<Sector, Map<string, Entity>>
  npcBuckets?: ReadonlyMap<Tile, Record<string, Entity>>
}
interface Write {
  owner: object
  key: PropertyKey
  before: PropertyDescriptor | undefined
  after: PropertyDescriptor
}
const sameDescriptor = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined) =>
  a === undefined
    ? b === undefined
    : !!b &&
      a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.configurable === b.configurable &&
      a.enumerable === b.enumerable

/** Client-only presentation, not a gameplay clone. Allocations, placement and
 * off state are one reversible candidate; the hidden source stays untouched. */
export function prepareGeneratedNpcs(
  input: GeneratedNpcSnapshot,
  manager: Manager,
  worldMaps: ReadonlyMap<string, GameMap>,
  templates: GeneratedNpcTemplates,
  options: ProjectionOptions = {},
): GeneratedNpcProjection {
  const projection = readGeneratedNpcSnapshot(input),
    captured = capturedTemplates.get(templates)
  if (
    !captured ||
    templates.size !== captured.size ||
    [...captured].some(
      ([key, row]) =>
        templates.get(key)?.sourceId !== key ||
        templates.get(key)?.document !== row.document ||
        templates.get(key)?.templateHash !== row.templateHash ||
        !row.valid(),
    )
  )
    invalid('unreviewed or changed templates')
  if (
    projection.templates.length !== templates.size ||
    projection.templates.some(row => templates.get(row.sourceId)?.templateHash !== row.templateHash)
  )
    invalid('unverified template declarations')
  if (options.pinned && !capturedRosters.get(options.pinned)?.()) invalid('unreviewed or changed retained roster')
  const ids = new Set(projection.objects.map(row => row.id))
  if ([...(options.pinned?.keys() || [])].some(key => !ids.has(key))) invalid('retained birth omitted')
  const allocations: StagedEntityAllocation[] = [],
    roster = new Map<string, GeneratedNpcIdentity>(),
    maps = new Map<string, GameMap>()
  const changed = new Set<Entity>(),
    relocated = new Set<Entity>(),
    writes: Write[] = [],
    identityGuards: (() => boolean)[] = []
  const ownSectors = new Map<Sector, Map<string, Entity>>(),
    sectorEntities = new Map(options.sectorEntities),
    buckets = new Map<Tile, Record<string, Entity>>()
  const npcBuckets = new Map(options.npcBuckets)
  const shared = new Map<
    Sector,
    { original: Map<string, Entity>; candidate: Map<string, Entity>; valid: () => boolean }
  >()
  const sharedBuckets = new Map<Tile, { candidate: Record<string, Entity>; valid: () => boolean }>()
  let registration: StagedEntityRegistration | undefined,
    applied = false,
    finished = false,
    published = false
  const write = (owner: object, key: PropertyKey, value: unknown) => {
    const before = Object.getOwnPropertyDescriptor(owner, key)
    if (before ? !Object.hasOwn(before, 'value') || !before.writable : !Object.isExtensible(owner) || key in owner)
      invalid('non-writable placement')
    writes.push({
      owner,
      key,
      before,
      after: before ? { ...before, value } : { value, writable: true, configurable: true, enumerable: true },
    })
  }
  const sector = (value: Sector) => {
    if (!(value.entities instanceof Map)) invalid('sector registry')
    const prior = options.sectorEntities?.get(value)
    if (prior) {
      if (!shared.has(value))
        shared.set(value, {
          original: value.entities,
          candidate: prior,
          valid: captureProjectionCollection(value.entities)!,
        })
      return prior
    }
    if (!ownSectors.has(value)) {
      const next = new Map(value.entities)
      ownSectors.set(value, next)
      sectorEntities.set(value, next)
    }
    return ownSectors.get(value)!
  }
  const bucket = (tile: Tile) => {
    const prior = options.npcBuckets?.get(tile)
    if (prior) {
      if (!sharedBuckets.has(tile))
        sharedBuckets.set(tile, {
          candidate: prior,
          valid: captureProjectionCollection(tile.Npc, true) ?? (() => true),
        })
      return prior
    }
    if (!buckets.has(tile)) {
      if (
        tile.Npc !== undefined &&
        (!isRecord(tile.Npc) || ![Object.prototype, null].includes(Object.getPrototypeOf(tile.Npc)))
      )
        invalid('NPC bucket')
      const next = { ...(tile.Npc as Record<string, Entity> | undefined) }
      buckets.set(tile, next)
      npcBuckets.set(tile, next)
    }
    return buckets.get(tile)!
  }
  try {
    for (const row of projection.objects) {
      const template = captured.get(row.sourceId),
        previous = options.pinned?.get(row.id)
      if (
        !template ||
        template.templateHash !== row.templateHash ||
        template.source.manager !== manager ||
        captured.has(row.id)
      )
        invalid('unknown or aliased template')
      const map = worldMaps.get(row.mapId)
      if (!map || map.id !== row.mapId || row.location[0] >= map.width * 64 || row.location[1] >= map.height * 64)
        invalid('destination map')
      let entity: Entity
      if (previous) {
        entity = previous.entity
        if (
          previous.sourceId !== row.sourceId ||
          previous.templateHash !== row.templateHash ||
          manager.entities.get(row.id) !== entity ||
          previous.base !== entity.base ||
          previous.visual !== entity.visual ||
          previous.location !== entity.base.location
        )
          invalid('retained identity changed')
      } else {
        if ([...manager.entities.values()].some(entity => entity.sourcePath === row.id)) invalid('identity collision')
        const raw = structuredClone(template.document)
        raw.Base.location = [...row.location]
        const allocation = manager.stageNpcPresentation(row.id, raw)
        allocations.push(allocation)
        entity = allocation.entity
        entity.sourcePath = row.id
        entity.map = map
        entity.scriptOff = row.off
      }
      const base = entity.base,
        visual = entity.visual!,
        location = base.location,
        originMap = entity.map
      const identity = Object.freeze({
        entity,
        base,
        visual,
        location,
        sourceId: row.sourceId,
        templateHash: row.templateHash,
      })
      roster.set(row.id, identity)
      maps.set(row.id, map)
      const flags = base.flags,
        flagSet = flags._set,
        flagGuard = captureProjectionCollection(flagSet)!,
        prototype = base.prototype,
        constructors = [...entity.components]
      const wading = options.wading?.get(row.id)
      if (options.wading && typeof wading !== 'boolean') invalid('missing terrain state')
      if (typeof wading === 'boolean') {
        if (effectiveWading(entity) !== wading) changed.add(entity)
        write(entity, 'terrainWading', wading)
      }
      identityGuards.push(
        () =>
          entity.id === row.id &&
          entity.sourcePath === row.id &&
          entity.base === base &&
          base.type === 'Npc' &&
          base.prototype === prototype &&
          base.flags === flags &&
          flags._set === flagSet &&
          flagGuard() &&
          base.location === location &&
          entity.visual === visual &&
          entity.authoritativeNpc === true &&
          constructors.length === 2 &&
          entity.components.length === constructors.length &&
          entity.components.every((token, index) => token === constructors[index]) &&
          !entity.critter &&
          !entity.npc &&
          !entity.item,
      )
      const targetLocation = new Location(row.location),
        targetTile = map.getTile(...row.location),
        targetSector = map.getSectorFromLocation(targetLocation)
      if (!targetTile || !targetSector) invalid('unloaded destination geometry')
      identityGuards.push(
        () =>
          worldMaps.get(row.mapId) === map &&
          map.getTile(...row.location) === targetTile &&
          map.getSectorFromLocation(targetLocation) === targetSector,
      )
      if (previous) {
        const originTile = originMap?.getTile(location.x, location.y),
          originSector = originMap?.getSectorFromLocation(location)
        if (
          !originMap ||
          worldMaps.get(originMap.id) !== originMap ||
          !originTile ||
          !originSector ||
          bucket(originTile)[entity.id] !== entity ||
          sector(originSector).get(entity.id) !== entity
        )
          invalid('origin membership')
        const originLocation = new Location(location.x, location.y)
        identityGuards.push(
          () =>
            worldMaps.get(originMap.id) === originMap &&
            originMap.getTile(originLocation.x, originLocation.y) === originTile &&
            originMap.getSectorFromLocation(originLocation) === originSector,
        )
        if (originTile !== targetTile) {
          delete bucket(originTile)[entity.id]
          if (Object.hasOwn(bucket(targetTile), entity.id)) invalid('duplicate tile membership')
          Object.defineProperty(bucket(targetTile), entity.id, {
            value: entity,
            writable: true,
            configurable: true,
            enumerable: true,
          })
        }
        if (originSector !== targetSector) {
          sector(originSector).delete(entity.id)
          if (sector(targetSector).has(entity.id)) invalid('duplicate sector membership')
          sector(targetSector).set(entity.id, entity)
        }
        if (originMap !== map) relocated.add(entity)
        if (
          originMap !== map ||
          location.x !== row.location[0] ||
          location.y !== row.location[1] ||
          entity.scriptOff !== row.off
        )
          changed.add(entity)
        write(entity, 'map', map)
        write(location, 'x', row.location[0])
        write(location, 'y', row.location[1])
        write(entity, 'scriptOff', row.off)
      } else {
        identityGuards.push(
          () =>
            entity.map === map &&
            location.x === row.location[0] &&
            location.y === row.location[1] &&
            entity.scriptOff === row.off,
        )
        if (Object.hasOwn(bucket(targetTile), entity.id) || sector(targetSector).has(entity.id))
          invalid('duplicate birth membership')
        // IDs are opaque. Assignment to "__proto__" on an ordinary bucket
        // invokes its inherited setter instead of creating a member.
        Object.defineProperty(bucket(targetTile), entity.id, {
          value: entity,
          writable: true,
          configurable: true,
          enumerable: true,
        })
        sector(targetSector).set(entity.id, entity)
        changed.add(entity)
      }
    }
    for (const [tile, occupants] of buckets) write(tile, 'Npc', occupants)
    for (const [value, occupants] of ownSectors) write(value, 'entities', occupants)
    const commonAllocations = [...allocations, ...(options.additionalAllocations || [])]
    registration = commonAllocations.length ? manager.prepareStagedEntities(commonAllocations) : undefined
  } catch (error) {
    // Shared candidates belong to an enclosing rejected projection and are
    // discarded by that owner; no live sector/manager registry was changed.
    for (const allocation of allocations.reverse()) allocation.dispose()
    throw error
  }
  const beforeCollections = writes
    .map(row => captureProjectionCollection(row.before?.value, row.key === 'Npc'))
    .filter((guard): guard is () => boolean => !!guard)
  const rosterGuard = captureProjectionCollection(roster)!,
    mapGuard = captureProjectionCollection(maps)!,
    originalEntities = manager.entities
  const managerGuard = captureProjectionCollection(originalEntities)!
  capturedRosters.set(roster, rosterGuard)
  let afterCollections: (() => boolean)[] = []
  const check = (after: boolean) => {
    if (
      !rosterGuard() ||
      !mapGuard() ||
      !managerGuard() ||
      (!registration && manager.entities !== originalEntities) ||
      identityGuards.some(guard => !guard()) ||
      beforeCollections.some(guard => !guard()) ||
      (after && afterCollections.some(guard => !guard()))
    )
      invalid('projection superseded collection or identity')
    for (const row of writes)
      if (!sameDescriptor(Object.getOwnPropertyDescriptor(row.owner, row.key), after ? row.after : row.before))
        invalid('projection superseded')
    for (const [value, state] of shared)
      if (!state.valid() || value.entities !== state.candidate) invalid('shared sector superseded')
    for (const [tile, state] of sharedBuckets)
      if (!state.valid() || tile.Npc !== state.candidate) invalid('shared NPC bucket superseded')
    registration?.preflight()
  }
  const rollback = () => {
    if (published) invalid('published projection cannot roll back')
    if (!applied) {
      finished = true
      return
    }
    check(true)
    for (const row of [...writes].reverse()) {
      if (row.before) Object.defineProperty(row.owner, row.key, row.before)
      else Reflect.deleteProperty(row.owner, row.key)
    }
    registration?.rollback()
    applied = false
    finished = true
  }
  return {
    roster,
    maps,
    changed,
    relocated,
    sectorEntities,
    npcBuckets,
    births: Object.freeze(allocations.map(row => row.entity)),
    entityRegistry: registration?.entityRegistry ?? manager.entities,
    ...(registration?.retirement ? { retirement: registration.retirement } : {}),
    apply() {
      if (finished || applied) invalid('projection replay')
      check(false)
      afterCollections = [
        ...writes.map(row => captureProjectionCollection(row.after.value, row.key === 'Npc')),
        ...[...shared.values()].map(row => captureProjectionCollection(row.candidate)),
        ...[...sharedBuckets.values()].map(row => captureProjectionCollection(row.candidate, true)),
      ].filter((guard): guard is () => boolean => !!guard)
      let count = 0
      try {
        registration?.apply()
        for (const row of writes) {
          Object.defineProperty(row.owner, row.key, row.after)
          count++
        }
        applied = true
      } catch (error) {
        for (const row of writes.slice(0, count).reverse()) {
          if (row.before) Object.defineProperty(row.owner, row.key, row.before)
          else Reflect.deleteProperty(row.owner, row.key)
        }
        registration?.rollback()
        finished = true
        throw error
      }
    },
    preflightRollback() {
      if (published) invalid('published projection cannot roll back')
      if (applied) check(true)
    },
    rollback,
    publish() {
      if (finished || !applied) invalid('projection must be applied before publication')
      check(true)
      published = true
      finished = true
      registration?.publish()
    },
    discard() {
      if (applied || published) invalid('committed projection cannot be discarded')
      finished = true
      for (const allocation of allocations) allocation.dispose()
    },
  }
}
