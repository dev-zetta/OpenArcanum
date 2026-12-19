// SPDX-License-Identifier: GPL-3.0-or-later
export interface OriginalAreaSource {
  readonly sourceEntry: string
  readonly sha256: string
}
/** Original coordinates throughout. The authority explicitly transposes its
 * runtime location before calling this reader; no map-name/PRP inference runs. */
export interface OriginalAreasDocument {
  readonly format: 'openarcanum-original-areas'
  readonly version: 1
  readonly sourceProfile: string
  readonly gamearea: OriginalAreaSource & {
    readonly entries: readonly { readonly id: number; readonly location: readonly [number, number] }[]
  }
  readonly maplist: OriginalAreaSource & {
    readonly entries: readonly { readonly id: number; readonly areaId: number; readonly startMap: boolean }[]
  }
  readonly sectors: readonly (OriginalAreaSource & {
    readonly mapId: number
    readonly sector: readonly [number, number]
    readonly townmapInfo: number
  })[]
}
export interface ResolvedOriginalArea {
  readonly areaId: number
  readonly reason:
    | 'null-object'
    | 'map-area'
    | 'zero-townmap'
    | 'nearest-unknown'
    | 'townmap-mismatch'
    | 'matching-townmap'
  readonly nearestDistance?: number
  readonly townmapInfo?: number
  readonly sourceProfile: string
  readonly provenance: readonly Readonly<OriginalAreaSource>[]
}
export class OriginalAreaError extends Error {
  constructor(
    readonly code: 'INVALID_AREA_CATALOG' | 'INVALID_AREA_LOCATION' | 'UNKNOWN_AREA_MAP' | 'UNDECLARED_AREA_SECTOR',
    message: string,
  ) {
    super(`Original area: ${message}`)
    this.name = 'OriginalAreaError'
  }
}
export interface OriginalAreas {
  areaOfObject(mapId: number, originalLocation: readonly [number, number] | null): ResolvedOriginalArea
}
const fail = (code: OriginalAreaError['code'], message: string): never => {
  throw new OriginalAreaError(code, message)
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Object.keys(value).sort().join('\0') === [...keys].sort().join('\0')
const integer = (value: unknown, min = 0, max = 0xffffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
const point = (value: unknown, maximum = 0xffffffff): value is readonly [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(value => integer(value, 0, maximum))
function source(value: unknown): value is OriginalAreaSource {
  return (
    record(value) &&
    typeof value.sourceEntry === 'string' &&
    value.sourceEntry.length > 0 &&
    value.sourceEntry.length <= 1024 &&
    !/[\x00-\x1f\x7f]/.test(value.sourceEntry) &&
    !/^(?:\/|[A-Za-z]:)/.test(value.sourceEntry) &&
    !value.sourceEntry
      .replaceAll('\\', '/')
      .split('/')
      .some(part => part === '..' || part === '.' || !part) &&
    typeof value.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(value.sha256)
  )
}
const copySource = (value: OriginalAreaSource): Readonly<OriginalAreaSource> =>
  Object.freeze({ sourceEntry: value.sourceEntry, sha256: value.sha256 })

/** Original0x4CB6A0/0x4CB630: an explicit map area wins. Only the START_MAP's
 * area0 falls back to nearest area origin plus equal nonzero SEC townmapInfo.
 * The nearest search includes area0, uses Chebyshev distance and strict< ties;
 * neither discovery radius, known-area flags nor a convenient town name apply.
 * Missing source sector declarations are faults, distinct from source zero. */
export function createOriginalAreas(document: OriginalAreasDocument): OriginalAreas {
  if (
    !exact(document, ['format', 'version', 'sourceProfile', 'gamearea', 'maplist', 'sectors']) ||
    document.format !== 'openarcanum-original-areas' ||
    document.version !== 1 ||
    typeof document.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(document.sourceProfile) ||
    !exact(document.gamearea, ['sourceEntry', 'sha256', 'entries']) ||
    !source(document.gamearea) ||
    !Array.isArray(document.gamearea.entries) ||
    document.gamearea.entries.length < 1 ||
    document.gamearea.entries.length > 4096 ||
    !exact(document.maplist, ['sourceEntry', 'sha256', 'entries']) ||
    !source(document.maplist) ||
    !Array.isArray(document.maplist.entries) ||
    document.maplist.entries.length > 65536 ||
    !Array.isArray(document.sectors) ||
    document.sectors.length > 65536
  )
    return fail('INVALID_AREA_CATALOG', 'Expected a bounded declared source-area catalog')
  const areas = document.gamearea.entries
    .map(row => {
      if (!exact(row, ['id', 'location']) || !integer(row.id, 0, 4095) || !point(row.location))
        return fail('INVALID_AREA_CATALOG', 'Invalid source area identity/location')
      return { id: row.id, location: [...row.location] as [number, number] }
    })
    .sort((a, b) => a.id - b.id)
  // Original loader stores entries by sequential ordinal; a sparse ID file is
  // outside this catalog profile instead of silently relabeling its areas.
  if (areas.some((row, index) => row.id !== index))
    return fail('INVALID_AREA_CATALOG', 'Source gamearea identities must match sequential original ordinals')
  const maps = new Map<number, { areaId: number; startMap: boolean }>()
  let startMaps = 0
  for (const row of document.maplist.entries) {
    if (
      !exact(row, ['id', 'areaId', 'startMap']) ||
      !integer(row.id, 1, 0x7fffffff) ||
      !integer(row.areaId, 0, areas.length - 1) ||
      typeof row.startMap !== 'boolean' ||
      maps.has(row.id) ||
      (row.startMap && ++startMaps > 1)
    )
      return fail('INVALID_AREA_CATALOG', 'Invalid/duplicate original MapList identity or START_MAP')
    maps.set(row.id, { areaId: row.areaId, startMap: row.startMap })
  }
  const sectors = new Map<string, { townmapInfo: number; source: Readonly<OriginalAreaSource> }>()
  for (const row of document.sectors) {
    if (
      !exact(row, ['sourceEntry', 'sha256', 'mapId', 'sector', 'townmapInfo']) ||
      !source(row) ||
      !integer(row.mapId, 1, 0x7fffffff) ||
      !maps.has(row.mapId) ||
      !point(row.sector, 0x3ffffff) ||
      !integer(row.townmapInfo, -0x80000000, 0x7fffffff)
    )
      return fail('INVALID_AREA_CATALOG', 'Invalid source SEC townmap declaration')
    const key = `${row.mapId}:${row.sector[0]},${row.sector[1]}`
    if (sectors.has(key)) return fail('INVALID_AREA_CATALOG', 'Duplicate source SEC townmap declaration')
    sectors.set(key, { townmapInfo: row.townmapInfo, source: copySource(row) })
  }
  const profile = document.sourceProfile,
    mapSource = copySource(document.maplist),
    areaSource = copySource(document.gamearea)
  const resolved = (
    areaId: number,
    reason: ResolvedOriginalArea['reason'],
    provenance: readonly Readonly<OriginalAreaSource>[],
    fields: Pick<ResolvedOriginalArea, 'nearestDistance' | 'townmapInfo'> = {},
  ): ResolvedOriginalArea =>
    Object.freeze({
      areaId,
      reason,
      ...fields,
      sourceProfile: profile,
      provenance: Object.freeze([
        ...new Map(provenance.map(row => [`${row.sourceEntry}:${row.sha256}`, row])).values(),
      ]),
    })
  const townmap = (mapId: number, location: readonly [number, number]) => {
    const x = Math.floor(location[0] / 64),
      y = Math.floor(location[1] / 64),
      found = sectors.get(`${mapId}:${x},${y}`)
    if (!found) return fail('UNDECLARED_AREA_SECTOR', `No reviewed SEC townmap data for map${mapId} sector${x},${y}`)
    return found
  }
  return Object.freeze({
    areaOfObject(mapId: number, location: readonly [number, number] | null): ResolvedOriginalArea {
      if (location === null) return resolved(0, 'null-object', [])
      if (!point(location)) return fail('INVALID_AREA_LOCATION', 'Use an unsigned original [x,y] tile location')
      const map = maps.get(mapId)
      if (!map) return fail('UNKNOWN_AREA_MAP', 'Map is outside the declared source registry')
      if (map.areaId !== 0 || !map.startMap) return resolved(map.areaId, 'map-area', [mapSource])
      const current = townmap(mapId, location)
      if (current.townmapInfo === 0) return resolved(0, 'zero-townmap', [mapSource, current.source], { townmapInfo: 0 })
      let nearest = areas[0]!,
        distance = Math.max(Math.abs(nearest.location[0] - location[0]), Math.abs(nearest.location[1] - location[1]))
      for (const area of areas.slice(1)) {
        const candidate = Math.max(Math.abs(area.location[0] - location[0]), Math.abs(area.location[1] - location[1]))
        if (candidate < distance) {
          nearest = area
          distance = candidate
        }
      }
      if (nearest.id === 0)
        return resolved(0, 'nearest-unknown', [mapSource, areaSource, current.source], {
          nearestDistance: distance,
          townmapInfo: current.townmapInfo,
        })
      const origin = townmap(mapId, nearest.location),
        provenance = [mapSource, areaSource, current.source, origin.source]
      return resolved(
        origin.townmapInfo !== 0 && current.townmapInfo === origin.townmapInfo ? nearest.id : 0,
        origin.townmapInfo !== 0 && current.townmapInfo === origin.townmapInfo
          ? 'matching-townmap'
          : origin.townmapInfo === 0
            ? 'zero-townmap'
            : 'townmap-mismatch',
        provenance,
        { nearestDistance: distance, townmapInfo: current.townmapInfo },
      )
    },
  })
}
