import {
  exactKeys,
  integer,
  record,
  validPosition,
  samePosition,
  position,
  type AuthorityMap,
  type AuthorityEntity,
  type Position,
} from './AuthorityTypes'

interface Binding {
  id: string
  objectId: string
  stepGameMs: number
  thinkGameMs: number
  leash: number
}
interface DerivedProfile extends Binding {
  home: Position
  waypoints: Position[]
  waypointWaitGameMs: 0
  switchMargin: 0.15
  minCommitGameMs: 0
  waypointArrivalRadius: 3
  initialWaypointIndex: number
}
export interface PreparedOriginalWaypointProfiles {
  rules: unknown
  bindings: Map<string, string>
}
const ID = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/
function invalid(reason: string): never {
  throw new Error(`Invalid original waypoint profile: ${reason}`)
}
function point(value: unknown): Position {
  if (validPosition(value)) return [...value]
  if (record(value) && integer(value.x) && integer(value.y)) return [value.x, value.y]
  return invalid('loaded waypoint/standpoint coordinates')
}
function inBounds(map: AuthorityMap, value: Position): boolean {
  return value[0] >= 0 && value[1] >= 0 && value[0] < map.width * 64 && value[1] < map.height * 64
}
const manhattan = (a: Position, b: Position) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])

/** A reviewed local catalog opts in specific source identities, independently of
 * original mutable NPC components. Definitions derive from loaded original data;
 * this adapter neither edits assets nor injects an aiProfile onto the NPC. Only
 * same-map routes active both day and night with a shared standpoint are covered. */
export function prepareOriginalWaypointProfiles(
  map: AuthorityMap,
  authoredRules: unknown,
  rawCatalog: unknown,
): PreparedOriginalWaypointProfiles {
  const bindings = new Map<string, string>()
  if (rawCatalog === null) return { rules: authoredRules, bindings }
  if (
    !exactKeys(rawCatalog, ['format', 'version', 'bindings']) ||
    rawCatalog.format !== 'openarcanum-original-waypoint-profiles' ||
    rawCatalog.version !== 1 ||
    !Array.isArray(rawCatalog.bindings) ||
    rawCatalog.bindings.length > 128
  )
    invalid('catalog')
  if (
    !integer(map.width) ||
    map.width < 1 ||
    !integer(map.height) ||
    map.height < 1 ||
    !integer(map.width * 64) ||
    !integer(map.height * 64)
  )
    invalid('map dimensions')
  let authored: unknown[] = []
  if (authoredRules !== null) {
    if (
      !exactKeys(authoredRules, ['format', 'version', 'profiles']) ||
      authoredRules.format !== 'openarcanum-ai-profiles' ||
      authoredRules.version !== 1 ||
      !Array.isArray(authoredRules.profiles)
    )
      invalid('authored catalog container')
    // The kernel validates every merged profile. Cloning keeps caller data and
    // the loaded world outside mutable definition/execution state.
    authored = structuredClone(authoredRules.profiles)
  }
  if (authored.length + rawCatalog.bindings.length > 128) invalid('merged profile count')
  const ids = new Set(authored.filter(record).map(profile => profile.id)),
    objects = new Set(authored.filter(record).map(profile => profile.objectId))
  const profiles: DerivedProfile[] = []
  for (const raw of rawCatalog.bindings) {
    if (
      !exactKeys(raw, ['id', 'objectId', 'stepGameMs', 'thinkGameMs', 'leash']) ||
      typeof raw.id !== 'string' ||
      !ID.test(raw.id) ||
      ids.has(raw.id) ||
      typeof raw.objectId !== 'string' ||
      !raw.objectId.length ||
      raw.objectId.length > 1024 ||
      objects.has(raw.objectId) ||
      !integer(raw.stepGameMs) ||
      raw.stepGameMs < 80 ||
      raw.stepGameMs > 600000 ||
      raw.stepGameMs % 8 !== 0 ||
      !integer(raw.thinkGameMs) ||
      raw.thinkGameMs < 80 ||
      raw.thinkGameMs > 600000 ||
      !integer(raw.leash) ||
      raw.leash < 1 ||
      raw.leash > 32
    )
      invalid('binding definition or duplicate identity')
    const matches = [...map.entityManager.entities.values()].filter(entity => entity.sourcePath === raw.objectId)
    const entity: AuthorityEntity | undefined = matches[0]
    if (
      matches.length !== 1 ||
      !entity ||
      map.entityManager.entities.get(entity.id) !== entity ||
      entity.map !== map ||
      entity.base.type !== 'Npc' ||
      !record(entity.npc) ||
      !record(entity.critter)
    )
      invalid('registered NPC identity')
    const npc = entity.npc as Record<string, unknown>,
      critter = entity.critter as Record<string, unknown>
    if (npc.aiProfile !== undefined && npc.aiProfile !== raw.id) invalid('existing NPC profile conflicts')
    if (
      !record(npc.flags) ||
      typeof npc.flags.has !== 'function' ||
      npc.flags.has('WaypointsDay') !== true ||
      npc.flags.has('WaypointsNight') !== true
    )
      invalid('route must be active both day and night')
    if (critter.teleportMap !== undefined && critter.teleportMap !== 0) invalid('cross-map route is unsupported')
    const home = point(npc.standpointDay),
      night = point(npc.standpointNight)
    if (!samePosition(home, night) || !inBounds(map, home)) invalid('day/night standpoints must match in this map')
    if (!record(npc.waypoints) || typeof npc.waypoints.toPlainObject !== 'function') invalid('loaded WaypointList')
    const values: unknown = npc.waypoints.toPlainObject()
    if (!Array.isArray(values) || !values.length || values.length > 64) invalid('loaded waypoint count')
    const waypoints = values.map(point),
      leash = raw.leash
    if (waypoints.some(target => !inBounds(map, target) || manhattan(target, home) > leash))
      invalid('waypoint outside map/leash')
    if (!integer(npc.waypointCurrent) || npc.waypointCurrent < 0 || npc.waypointCurrent >= waypoints.length)
      invalid('initial waypoint index')
    const initial = position(entity)
    if (!validPosition(initial) || !inBounds(map, initial) || manhattan(initial, home) > 32)
      invalid('initial NPC placement')
    // Exact waypoint tiles may be occupied or blocked. The original requests
    // move-near radius 3; the kernel/path service validates actual safe goals.
    profiles.push({
      id: raw.id,
      objectId: raw.objectId,
      home,
      waypoints,
      stepGameMs: raw.stepGameMs,
      thinkGameMs: raw.thinkGameMs,
      leash: raw.leash,
      waypointWaitGameMs: 0,
      switchMargin: 0.15,
      minCommitGameMs: 0,
      waypointArrivalRadius: 3,
      initialWaypointIndex: npc.waypointCurrent,
    })
    ids.add(raw.id)
    objects.add(raw.objectId)
    bindings.set(raw.objectId, raw.id)
  }
  return { rules: { format: 'openarcanum-ai-profiles', version: 1, profiles: [...authored, ...profiles] }, bindings }
}
