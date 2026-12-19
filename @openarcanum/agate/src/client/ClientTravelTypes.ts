import { isInteger, isRecord } from './SessionTypes'

export interface TravelTarget {
  id: string
  label: string
  location: [number, number]
  destinationMapId: string
  destinationLabel?: string
}
export interface TravelSnapshot {
  mapIds: string[]
  targets: TravelTarget[]
}
export interface TravelState extends TravelSnapshot {
  status: 'ready' | 'pending' | 'loading' | 'rejected'
  mapId: string
  mapEpoch: number
  message: string
}
export interface ScriptUseTarget {
  id: string
  kind: 'script'
  label: string
  location: [number, number]
  usable: boolean
}
const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && !!value.trim() && value.length <= max && !/[\x00-\x1f\x7f]/.test(value)
export const travelMapId = (value: unknown): value is string =>
  text(value, 128) && value.trim() === value && !/[\\/]/.test(value) && value !== '.' && value !== '..'
const exact = (value: unknown, keys: string[], optional: string[] = []): value is Record<string, unknown> =>
  isRecord(value) &&
  keys.every(key => Object.hasOwn(value, key)) &&
  Object.keys(value).every(key => keys.includes(key) || optional.includes(key))
const invalid = () => new Error('Local server supplied invalid travel state')

/** The host advertises active-map exits. No client selects a landing tile. */
export function readTravelSnapshot(value: unknown, mapId: string, mapEpoch: unknown): TravelSnapshot | undefined {
  if (value === undefined) {
    if (mapEpoch !== undefined) throw invalid()
    return undefined
  }
  if (
    !isInteger(mapEpoch) ||
    mapEpoch < 1 ||
    !travelMapId(mapId) ||
    !exact(value, ['mapIds', 'targets']) ||
    !Array.isArray(value.mapIds) ||
    !value.mapIds.length ||
    value.mapIds.length > 64 ||
    !value.mapIds.every(travelMapId) ||
    new Set(value.mapIds).size !== value.mapIds.length ||
    !value.mapIds.includes(mapId) ||
    !Array.isArray(value.targets) ||
    value.targets.length > 4096
  )
    throw invalid()
  const ids = new Set<string>(),
    maps = new Set(value.mapIds)
  const targets = value.targets.map(row => {
    if (
      !exact(row, ['id', 'label', 'location', 'destinationMapId'], ['destinationLabel']) ||
      !text(row.id, 1024) ||
      ids.has(row.id) ||
      !text(row.label, 128) ||
      !travelMapId(row.destinationMapId) ||
      !maps.has(row.destinationMapId) ||
      (row.destinationLabel !== undefined && !text(row.destinationLabel, 128)) ||
      !Array.isArray(row.location) ||
      row.location.length !== 2 ||
      !row.location.every(value => isInteger(value) && value >= 0)
    )
      throw invalid()
    ids.add(row.id)
    return {
      id: row.id,
      label: row.label,
      location: [...row.location] as [number, number],
      destinationMapId: row.destinationMapId,
      ...(row.destinationLabel === undefined ? {} : { destinationLabel: row.destinationLabel }),
    }
  })
  return { mapIds: [...value.mapIds], targets }
}

export function readScriptUseTargets(value: unknown): ScriptUseTarget[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 4096) throw invalid()
  const ids = new Set<string>()
  return value.map(row => {
    if (
      !exact(row, ['id', 'kind', 'label', 'location', 'usable']) ||
      !text(row.id, 1024) ||
      ids.has(row.id) ||
      row.kind !== 'script' ||
      !text(row.label, 128) ||
      row.usable !== true ||
      !Array.isArray(row.location) ||
      row.location.length !== 2 ||
      !row.location.every(value => isInteger(value) && value >= 0)
    )
      throw invalid()
    ids.add(row.id)
    return {
      id: row.id,
      kind: 'script',
      label: row.label,
      location: [...row.location] as [number, number],
      usable: true,
    }
  })
}
