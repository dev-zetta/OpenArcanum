export interface TravelMapDefinition {
  readonly id: string
  readonly mapListId: number
}
export interface TravelExitDefinition {
  readonly id: string
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly destinationMapId: string
  readonly destination: readonly [number, number]
  readonly activation: 'tile'
  readonly label: string
}
export interface TravelRules {
  readonly format: 'openarcanum-travel'
  readonly version: 1
  readonly entryMapId: string
  readonly maps: readonly TravelMapDefinition[]
  readonly exits: readonly TravelExitDefinition[]
}
export interface TravelTarget {
  id: string
  label: string
  location: [number, number]
  destinationMapId: string
}
export interface TravelProjection {
  mapIds: string[]
  targets: TravelTarget[]
}
/** Stable within the source table. Changing its order changes content identity;
 * source flags and destination coordinates do not become identity aliases. */
export function originalJumpExitId(runtimeMapId: number, index: number): string {
  if (
    !Number.isInteger(runtimeMapId) ||
    runtimeMapId < 1 ||
    runtimeMapId > 200 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 65536
  )
    throw new Error('Invalid original jump-point identity')
  return `original-jump:map-${runtimeMapId}-row-${index}`
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const exact = (value: unknown, names: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === names.length && names.every(name => Object.hasOwn(value, name))
export const validTravelMapId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim() === value &&
  value.length > 0 &&
  value.length <= 128 &&
  !/[\\/\x00-\x1f\x7f]/.test(value) &&
  value !== '.' &&
  value !== '..'
const position = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every(item => typeof item === 'number' && Number.isSafeInteger(item) && item >= 0 && item <= 0xffffffff)
const invalid = (): never => {
  throw new Error('Invalid or unsupported world travel rules')
}
export function parseTravelRules(value: unknown): TravelRules | null {
  if (value === null || value === undefined) return null
  if (
    !exact(value, ['format', 'version', 'entryMapId', 'maps', 'exits']) ||
    value.format !== 'openarcanum-travel' ||
    value.version !== 1 ||
    !validTravelMapId(value.entryMapId) ||
    !Array.isArray(value.maps) ||
    value.maps.length < 1 ||
    value.maps.length > 64 ||
    !Array.isArray(value.exits) ||
    value.exits.length > 4096
  )
    return invalid()
  const maps: TravelMapDefinition[] = [],
    mapIds = new Set<string>(),
    numbers = new Set<number>()
  for (const row of value.maps) {
    if (
      !exact(row, ['id', 'mapListId']) ||
      !validTravelMapId(row.id) ||
      mapIds.has(row.id) ||
      typeof row.mapListId !== 'number' ||
      !Number.isSafeInteger(row.mapListId) ||
      row.mapListId < 5000 ||
      row.mapListId > 2147483647 ||
      numbers.has(row.mapListId)
    )
      return invalid()
    mapIds.add(row.id)
    numbers.add(row.mapListId)
    maps.push(Object.freeze({ id: row.id, mapListId: row.mapListId }))
  }
  if (!mapIds.has(value.entryMapId)) return invalid()
  const exits: TravelExitDefinition[] = [],
    ids = new Set<string>(),
    locations = new Set<string>()
  for (const row of value.exits) {
    if (
      !exact(row, ['id', 'mapId', 'location', 'destinationMapId', 'destination', 'activation', 'label']) ||
      typeof row.id !== 'string' ||
      !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.mapId !== 'string' ||
      !mapIds.has(row.mapId) ||
      typeof row.destinationMapId !== 'string' ||
      !mapIds.has(row.destinationMapId) ||
      !position(row.location) ||
      !position(row.destination) ||
      row.activation !== 'tile' ||
      typeof row.label !== 'string' ||
      !row.label.trim() ||
      row.label.length > 128 ||
      /[\x00-\x1f\x7f]/.test(row.label)
    )
      return invalid()
    const key = JSON.stringify([row.mapId, row.location])
    if (locations.has(key)) return invalid()
    ids.add(row.id)
    locations.add(key)
    exits.push(
      Object.freeze({
        id: row.id,
        mapId: row.mapId,
        location: Object.freeze([...row.location]) as readonly [number, number],
        destinationMapId: row.destinationMapId,
        destination: Object.freeze([...row.destination]) as readonly [number, number],
        activation: 'tile',
        label: row.label,
      }),
    )
  }
  return Object.freeze({
    format: 'openarcanum-travel',
    version: 1,
    entryMapId: value.entryMapId,
    maps: Object.freeze(maps),
    exits: Object.freeze(exits),
  })
}
