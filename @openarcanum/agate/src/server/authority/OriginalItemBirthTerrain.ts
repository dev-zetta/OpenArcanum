// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { decodeOriginalGroundArtId, parseOriginalTileNames } from '@openarcanum/original-formats/maps/OriginalGroundArt'
import type { Position } from './AuthorityTypes'

export interface OriginalItemBirthTerrainFile {
  readonly path: string
  readonly sha256: string
  readonly sourceEntry: string
}
export interface OriginalItemBirthTerrainDocumentV1 {
  readonly format: 'openarcanum-original-item-birth-terrain'
  readonly version: 1
  readonly profile: 'original-sec-tile-metadata-v1'
  readonly tiles: readonly {
    readonly mapId: string
    readonly location: Position
    readonly sector: OriginalItemBirthTerrainFile
    readonly tileNames: OriginalItemBirthTerrainFile
  }[]
}
/** Whole-sector coverage changes intake, not the native metadata semantics. The
 * numeric SEC source entry supplies the original axes; callers supply no bounds. */
export interface OriginalItemBirthTerrainDocumentV2 {
  readonly format: 'openarcanum-original-item-birth-terrain'
  readonly version: 2
  readonly profile: 'original-sec-tile-metadata-v1'
  readonly sectors: readonly {
    readonly mapId: string
    readonly sector: OriginalItemBirthTerrainFile
    readonly tileNames: OriginalItemBirthTerrainFile
  }[]
}
export type OriginalItemBirthTerrainDocument = OriginalItemBirthTerrainDocumentV1 | OriginalItemBirthTerrainDocumentV2
export interface OriginalItemBirthTerrain {
  readonly identity: string
  readonly mapId: string
  readonly location: Position
  readonly sectorSha256: string
  readonly sectorSourceEntry: string
  readonly groundSpan: Readonly<{ offset: number; length: 4 }>
  readonly tileIndex: number
  readonly rawId: number
  readonly tileNamesSha256: string
  readonly tileNamesSourceEntry: string
  readonly mesId: number
  readonly mesSourceOffset: number
  readonly metadata: number
  readonly wading: boolean
  /** Literal loaded-sector metadata. Null means that SEC version has no such
   * field; absence is never a neutral aptitude assumption. */
  readonly aptitudeAdjustment: number | null
}
export interface OriginalItemBirthTerrains {
  readonly identity: string
  /** Explicit witnesses only. Whole-sector catalogs capture witnesses lazily. */
  readonly tiles: readonly OriginalItemBirthTerrain[]
  /** Complete-sector coverage only; a v1 tile declaration never admits its peers. */
  readonly sectors: readonly OriginalItemBirthTerrainSector[]
  terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
}
export interface OriginalItemBirthTerrainSector {
  readonly identity: string
  readonly mapId: string
  /** Original SEC axes, before runtime/native LOCATION transposition. */
  readonly sector: Readonly<{ x: number; y: number }>
  readonly packedId: string
  readonly sectorSha256: string
  readonly sectorSourceEntry: string
  readonly groundSpan: Readonly<{ offset: number; length: 16384 }>
  readonly tileNamesSha256: string
  readonly tileNamesSourceEntry: string
  readonly aptitudeAdjustment: number | null
}
/** Immutable native4D7110 content. This capsule grants no world/actor route
 * permission and exposes no source arrays or caller-selected providers. */
export interface OriginalRouteTerrainCatalog {
  readonly profile: 'original-sec-route-terrain-v1'
  readonly identity: string
  readonly sourceTerrainIdentity: string
  readonly sectors: readonly OriginalRouteTerrainSector[]
}
export interface OriginalRouteTerrainSector {
  readonly mapId: string
  readonly sector: Readonly<{ x: number; y: number }>
  readonly packedId: string
  readonly sectorSha256: string
  readonly sectorSourceEntry: string
  readonly groundSpan: Readonly<{ offset: number; length: 16384 }>
  readonly tileNamesSha256: string
  readonly tileNamesSourceEntry: string
  readonly sectionMarker: 0xaa0004
  readonly blockMaskSpan: Readonly<{ offset: number; length: 512 }>
}
export interface OriginalRouteTerrainPlanningCell {
  /** Native low/high coordinates; conversion from Source axes occurs here. */
  readonly location: readonly [number, number]
  readonly blocked: 0 | 1
  readonly ignoreBlocked: 0 | 1
}
export interface OriginalItemBirthTerrainInput {
  readonly mapId: string
  readonly location: Position
  readonly sector: Readonly<{ bytes: Uint8Array; sha256: string; sourceEntry: string }>
  readonly tileNames: Readonly<{ bytes: Uint8Array; sha256: string; sourceEntry: string }>
}
const witnesses = new WeakSet<object>(),
  catalogs = new WeakSet<object>()
const hash = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex')
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
/** Capture before keying or reading source bytes. Caller accessors, sparse arrays,
 * custom serializers and proxies must never choose a different cache identity. */
function captureLocation(value: unknown): Position | null {
  if (types.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null
  const descriptors = Object.getOwnPropertyDescriptors(value) as unknown as Record<PropertyKey, PropertyDescriptor>,
    keys = Reflect.ownKeys(descriptors)
  if (
    keys.length !== 3 ||
    !Object.hasOwn(descriptors, '0') ||
    !Object.hasOwn(descriptors, '1') ||
    !Object.hasOwn(descriptors, 'length') ||
    descriptors.length!.value !== 2
  )
    return null
  const coordinate = (descriptor: PropertyDescriptor): descriptor is PropertyDescriptor & { value: number } =>
    Object.hasOwn(descriptor, 'value') &&
    Number.isSafeInteger(descriptor.value) &&
    descriptor.value >= 0 &&
    descriptor.value <= 0x7fffffff
  const x = descriptors['0']!,
    y = descriptors['1']!
  if (!coordinate(x) || !coordinate(y)) return null
  return Object.freeze([x.value, y.value]) as unknown as Position
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item birth terrain: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_ITEM_BIRTH_TERRAIN',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const key = (mapId: string, point: Position): string => JSON.stringify([mapId, point])
const sectorKey = (mapId: string, x: number, y: number): string => JSON.stringify([mapId, x, y])
export const ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS = Object.freeze({
  maxTiles: 4096,
  maxSectors: 4096,
  maxCachedWitnesses: 4096,
  maxSourceBytes: 64 * 1024 * 1024,
})
const MAX_SECTOR_BYTES = 8 * 1024 * 1024,
  MAX_NAMES_BYTES = 4 * 1024 * 1024
interface GroundTable {
  readonly sector: Readonly<{ x: number; y: number }>
  readonly packedId: string
  readonly sha256: string
  readonly offset: number
  readonly aptitudeAdjustment: number | null
  /** Private compact copy: full parsed SEC object/MOB graphs are discarded. */
  readonly aids: Uint32Array
  readonly sectionMarker: number
  /** Private compact copy. Missing old-version masks remain explicit absence. */
  readonly blockMask: Uint32Array | null
  readonly blockMaskSpan: Readonly<{ offset: number; length: 512 }> | null
}
interface TileMetadata {
  readonly mesId: number
  readonly sourceOffset: number
  readonly flags: number
  readonly soundType: number
}
interface NamesTable {
  readonly sha256: string
  readonly outdoorFlippable: readonly TileMetadata[]
  readonly outdoorNonFlippable: readonly TileMetadata[]
  readonly indoorFlippable: readonly TileMetadata[]
  readonly indoorNonFlippable: readonly TileMetadata[]
}
interface SectorCoverage {
  readonly summary: OriginalItemBirthTerrainSector
  readonly ground: GroundTable
  readonly names: NamesTable
}
interface RouteCoverage {
  readonly identity: string
  readonly coverage: ReadonlyMap<string, SectorCoverage>
}
const routeSources = new WeakMap<object, RouteCoverage>(),
  routeCatalogs = new WeakMap<object, RouteCoverage>(),
  routeCaptures = new WeakMap<object, OriginalRouteTerrainCatalog>()
const planningTerrainGet = WeakMap.prototype.get,
  planningTerrainMapGet = Map.prototype.get,
  planningTerrainIsProxy = types.isProxy,
  planningTerrainStringify = JSON.stringify
function parseGround(bytes: Uint8Array, sourceEntry: string): GroundTable {
  const parsed = parseOriginalSector(bytes, sourceEntry)
  return Object.freeze({
    sector: parsed.sector,
    packedId: parsed.packedId,
    sha256: parsed.sourceSha256,
    offset: parsed.spans.ground!.offset,
    aptitudeAdjustment: parsed.metadata?.aptitudeAdjustment ?? null,
    aids: Uint32Array.from(parsed.groundAids),
    sectionMarker: parsed.sectionMarker,
    blockMask: parsed.blockMask === null ? null : Uint32Array.from(parsed.blockMask),
    blockMaskSpan: parsed.spans.blockMask
      ? Object.freeze({ offset: parsed.spans.blockMask.offset, length: 512 as const })
      : null,
  })
}
function parseNames(bytes: Uint8Array, sourceEntry: string): NamesTable {
  const parsed = parseOriginalTileNames(bytes, sourceEntry)
  const compact = (rows: readonly TileMetadata[]): readonly TileMetadata[] =>
    Object.freeze(
      rows.map(row =>
        Object.freeze({ mesId: row.mesId, sourceOffset: row.sourceOffset, flags: row.flags, soundType: row.soundType }),
      ),
    )
  return Object.freeze({
    sha256: parsed.sha256,
    outdoorFlippable: compact(parsed.outdoorFlippable),
    outdoorNonFlippable: compact(parsed.outdoorNonFlippable),
    indoorFlippable: compact(parsed.indoorFlippable),
    indoorNonFlippable: compact(parsed.indoorNonFlippable),
  })
}
function metadataAt(rawId: number, names: NamesTable): TileMetadata {
  const fields = decodeOriginalGroundArtId(rawId).fields
  const group =
    fields.type === 0
      ? fields.outdoor
        ? fields.flippableBase
          ? names.outdoorFlippable
          : names.outdoorNonFlippable
        : fields.flippableBase
          ? names.indoorFlippable
          : names.indoorNonFlippable
      : fields.outdoor
        ? fields.flippable
          ? names.outdoorFlippable
          : names.outdoorNonFlippable
        : fields.flippable
          ? names.indoorFlippable
          : names.indoorNonFlippable
  const row = group[fields.type === 0 ? fields.base : fields.tile]
  check(
    row && Number.isSafeInteger(row.flags) && row.flags >= 0 && row.flags <= 63,
    'native tile metadata is unresolved',
  )
  return row
}
function capturePoint(
  mapId: string,
  point: Position,
  ground: GroundTable,
  sectorSourceEntry: string,
  names: NamesTable,
  tileNamesSourceEntry: string,
): OriginalItemBirthTerrain {
  check(
    ground.sector.x === Math.floor(point[1] / 64) && ground.sector.y === Math.floor(point[0] / 64),
    'SEC does not contain the native location',
  )
  const tileIndex = (point[0] % 64) * 64 + (point[1] % 64),
    rawId = ground.aids[tileIndex]!,
    row = metadataAt(rawId, names),
    offset = ground.offset + tileIndex * 4
  // Preserve the v1 witness identity byte-for-byte, including lazy v2 witnesses.
  const identity = hash(
    JSON.stringify([
      'original-item-birth-terrain-v1',
      mapId,
      point,
      ground.sha256,
      sectorSourceEntry,
      offset,
      rawId,
      names.sha256,
      tileNamesSourceEntry,
      row.mesId,
      row.flags,
    ]),
  )
  const result = Object.freeze({
    identity,
    mapId,
    location: point,
    sectorSha256: ground.sha256,
    sectorSourceEntry,
    groundSpan: Object.freeze({ offset, length: 4 as const }),
    tileIndex,
    rawId,
    tileNamesSha256: names.sha256,
    tileNamesSourceEntry,
    mesId: row.mesId,
    mesSourceOffset: row.sourceOffset,
    metadata: row.flags,
    wading: Boolean(row.flags & 2),
    aptitudeAdjustment: ground.aptitudeAdjustment,
  })
  witnesses.add(result)
  return result
}

/** 00444270 -> 004D71A0 -> 004EBB30 observes native terrain metadata bit2,
 * not rendered colors, facade walkability, collision or a caller boolean. */
export function captureOriginalItemBirthTerrain(input: OriginalItemBirthTerrainInput): OriginalItemBirthTerrain {
  const point = captureLocation(input?.location)
  check(input && path(input.mapId) && !input.mapId.includes('/') && point, 'invalid map or native location')
  const copy = (source: OriginalItemBirthTerrainInput['sector'], maximum: number): Buffer => {
    check(
      source &&
        source.bytes instanceof Uint8Array &&
        source.bytes.length <= maximum &&
        sha(source.sha256) &&
        path(source.sourceEntry),
      'invalid bounded source bytes',
    )
    const bytes = Buffer.from(source.bytes)
    check(hash(bytes) === source.sha256, 'source hash differs')
    return bytes
  }
  const sectorBytes = copy(input.sector, MAX_SECTOR_BYTES),
    namesBytes = copy(input.tileNames, MAX_NAMES_BYTES)
  return capturePoint(
    input.mapId,
    point,
    parseGround(sectorBytes, input.sector.sourceEntry),
    input.sector.sourceEntry,
    parseNames(namesBytes, input.tileNames.sourceEntry),
    input.tileNames.sourceEntry,
  )
}
export function assertOriginalItemBirthTerrain(value: unknown): asserts value is OriginalItemBirthTerrain {
  check(!!value && typeof value === 'object' && witnesses.has(value), 'uncaptured terrain witness')
}
export function assertOriginalItemBirthTerrains(value: unknown): asserts value is OriginalItemBirthTerrains {
  check(!!value && typeof value === 'object' && catalogs.has(value), 'uncaptured terrain catalog')
}
/** Normal creation always marks Dynamic. Unless DisallowWading is set, native
 * creation both sets wet Wading and clears a stale source Wading on dry land.
 * This birth projection does not claim terrain-aware later drop/move behavior. */
export function originalItemBirthBaseFlags(
  source: readonly string[],
  terrain: OriginalItemBirthTerrain,
): readonly string[] {
  assertOriginalItemBirthTerrain(terrain)
  check(
    Array.isArray(source) && source.every(flag => typeof flag === 'string') && new Set(source).size === source.length,
    'invalid source Base flags',
  )
  const flags = [...new Set([...source, 'Dynamic'])]
  if (!flags.includes('DisallowWading')) {
    const index = flags.indexOf('Wading')
    if (index !== -1) flags.splice(index, 1)
    if (terrain.wading) flags.push('Wading')
  }
  return Object.freeze(flags)
}
export async function loadOriginalItemBirthTerrains(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalItemBirthTerrains | null> {
  if (value === null || value === undefined) return null
  const file = (v: unknown): v is OriginalItemBirthTerrainFile =>
    exact(v, ['path', 'sha256', 'sourceEntry']) && path(v.path) && sha(v.sha256) && path(v.sourceEntry)
  const v1 =
    exact(value, ['format', 'version', 'profile', 'tiles']) &&
    value.version === 1 &&
    Array.isArray(value.tiles) &&
    value.tiles.length > 0 &&
    value.tiles.length <= ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS.maxTiles
  const v2 =
    exact(value, ['format', 'version', 'profile', 'sectors']) &&
    value.version === 2 &&
    Array.isArray(value.sectors) &&
    value.sectors.length > 0 &&
    value.sectors.length <= ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS.maxSectors
  check(
    (v1 || v2) &&
      value.format === 'openarcanum-original-item-birth-terrain' &&
      value.profile === 'original-sec-tile-metadata-v1',
    'invalid terrain descriptor',
  )
  // Validate/capture tuples before structuredClone could invoke an element
  // accessor. Preserve these same copies through asynchronous source intake.
  const points = v1
    ? (value.tiles as unknown[]).map(row => {
        check(record(row), 'invalid terrain tile declaration')
        const point = captureLocation(row.location)
        check(point, 'invalid terrain tile declaration')
        return point
      })
    : []
  const document = structuredClone(value) as unknown as OriginalItemBirthTerrainDocument
  const bytes = new Map<string, { sha256: string; bytes: Uint8Array; sourceEntry: string }>(),
    groundTables = new Map<string, GroundTable>(),
    nameTables = new Map<string, NamesTable>()
  const tiles: OriginalItemBirthTerrain[] = [],
    byLocation = new Map<string, OriginalItemBirthTerrain>(),
    coverage = new Map<string, SectorCoverage>()
  let capturedBytes = 0
  const read = async (ref: OriginalItemBirthTerrainFile, maximum: number) => {
    const old = bytes.get(ref.path)
    if (old) {
      check(
        old.sha256 === ref.sha256 &&
          old.bytes.length <= maximum &&
          (document.version === 1 || old.sourceEntry === ref.sourceEntry),
        'conflicting source file',
      )
      return old.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= maximum, 'missing bounded source file')
    capturedBytes += input.length
    check(
      capturedBytes <= ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS.maxSourceBytes,
      'terrain source closure exceeds bounded intake',
    )
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, 'source file hash differs')
    bytes.set(ref.path, { sha256: ref.sha256, bytes: copy, sourceEntry: ref.sourceEntry })
    return copy
  }
  const tables = async (sector: OriginalItemBirthTerrainFile, tileNames: OriginalItemBirthTerrainFile) => {
    // SEC identity includes its filename-derived coordinates; source entries with
    // different coordinates are distinct SECs even when their payloads match.
    const groundKey = JSON.stringify([sector.sha256, sector.sourceEntry]),
      sectorBytes = await read(sector, MAX_SECTOR_BYTES),
      namesBytes = await read(tileNames, MAX_NAMES_BYTES)
    let ground = groundTables.get(groundKey),
      names = nameTables.get(tileNames.sha256)
    if (!ground) {
      ground = parseGround(sectorBytes, sector.sourceEntry)
      groundTables.set(groundKey, ground)
    }
    if (!names) {
      names = parseNames(namesBytes, tileNames.sourceEntry)
      nameTables.set(tileNames.sha256, names)
    }
    return { ground, names, groundKey }
  }
  if (document.version === 1) {
    for (const [index, row] of document.tiles.entries()) {
      check(
        exact(row, ['mapId', 'location', 'sector', 'tileNames']) &&
          path(row.mapId) &&
          !row.mapId.includes('/') &&
          file(row.sector) &&
          file(row.tileNames),
        'invalid terrain tile declaration',
      )
      const point = points[index]!
      check(!byLocation.has(key(row.mapId, point)), 'duplicate terrain location')
      const { ground, names } = await tables(row.sector, row.tileNames)
      const terrain = capturePoint(row.mapId, point, ground, row.sector.sourceEntry, names, row.tileNames.sourceEntry)
      tiles.push(terrain)
      byLocation.set(key(row.mapId, point), terrain)
    }
  } else {
    const checkedMetadata = new Set<string>()
    for (const row of document.sectors) {
      check(
        exact(row, ['mapId', 'sector', 'tileNames']) &&
          path(row.mapId) &&
          !row.mapId.includes('/') &&
          file(row.sector) &&
          file(row.tileNames),
        'invalid terrain sector declaration',
      )
      const { ground, names, groundKey } = await tables(row.sector, row.tileNames),
        coordinates = ground.sector
      check(
        coordinates.x <= Math.floor(0x7fffffff / 64) && coordinates.y <= Math.floor(0x7fffffff / 64),
        'SEC exceeds native location bounds',
      )
      const at = sectorKey(row.mapId, coordinates.x, coordinates.y)
      check(!coverage.has(at), 'duplicate or conflicting terrain sector')
      const metadataKey = JSON.stringify([groundKey, names.sha256])
      if (!checkedMetadata.has(metadataKey)) {
        // Admit the complete ground table, without constructing 4096 witnesses.
        for (const rawId of new Set(ground.aids)) metadataAt(rawId, names)
        checkedMetadata.add(metadataKey)
      }
      const tuple = [
        row.mapId,
        coordinates.x,
        coordinates.y,
        ground.packedId,
        ground.sha256,
        row.sector.sourceEntry,
        ground.offset,
        16384,
        names.sha256,
        row.tileNames.sourceEntry,
      ]
      const summary = Object.freeze({
        identity: hash(JSON.stringify(['original-item-birth-terrain-sector-v2', tuple])),
        mapId: row.mapId,
        sector: coordinates,
        packedId: ground.packedId,
        sectorSha256: ground.sha256,
        sectorSourceEntry: row.sector.sourceEntry,
        groundSpan: Object.freeze({ offset: ground.offset, length: 16384 as const }),
        tileNamesSha256: names.sha256,
        tileNamesSourceEntry: row.tileNames.sourceEntry,
        aptitudeAdjustment: ground.aptitudeAdjustment,
      })
      coverage.set(at, Object.freeze({ summary, ground, names }))
    }
  }
  // Intake buffers and full parser outputs never belong to the live catalog.
  bytes.clear()
  groundTables.clear()
  nameTables.clear()
  const sectors = Object.freeze(
    [...coverage.values()]
      .map(row => row.summary)
      .sort((a, b) =>
        a.mapId < b.mapId ? -1 : a.mapId > b.mapId ? 1 : a.sector.x - b.sector.x || a.sector.y - b.sector.y,
      ),
  )
  const identity =
    document.version === 1
      ? hash(JSON.stringify(['original-item-birth-terrains-v1', tiles.map(tile => tile.identity)]))
      : hash(JSON.stringify(['original-item-birth-terrains-v2', sectors.map(sector => sector.identity)]))
  const result = Object.freeze({
    identity,
    tiles: Object.freeze(tiles),
    sectors,
    terrainAt(mapId: string, inputPoint: Position) {
      const point = captureLocation(inputPoint)
      check(path(mapId) && !mapId.includes('/') && point, 'invalid map or native location')
      const at = key(mapId, point),
        terrain = byLocation.get(at)
      if (terrain) {
        if (document.version === 2) {
          byLocation.delete(at)
          byLocation.set(at, terrain)
        }
        return terrain
      }
      check(document.version === 2, 'location has no captured terrain witness')
      const row = coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
      check(row, 'location has no captured terrain sector')
      const captured = capturePoint(
        mapId,
        point,
        row.ground,
        row.summary.sectorSourceEntry,
        row.names,
        row.summary.tileNamesSourceEntry,
      )
      if (byLocation.size >= ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS.maxCachedWitnesses)
        byLocation.delete(byLocation.keys().next().value!)
      byLocation.set(at, captured)
      return captured
    },
  })
  catalogs.add(result)
  if (document.version === 2) routeSources.set(result, Object.freeze({ identity, coverage }))
  return result
}

function routeFail(detail: string): never {
  throw Object.assign(new Error(`Original route terrain: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_ROUTE_TERRAIN' })
}
function routeCheck(value: unknown, detail: string): asserts value {
  if (!value) routeFail(detail)
}
/** Capture only the whole-sector tables retained by the genuine v2 loader.
 * Existing birth catalog identities and serialized witness shapes stay exact. */
export function captureOriginalRouteTerrainCatalog(catalog: OriginalItemBirthTerrains): OriginalRouteTerrainCatalog {
  const source =
    catalog && typeof catalog === 'object' && !types.isProxy(catalog) ? routeSources.get(catalog) : undefined
  routeCheck(source && catalogs.has(catalog), 'genuine whole-sector terrain catalog required')
  const previous = routeCaptures.get(catalog)
  if (previous) return previous
  const rows = [...source.coverage.values()].sort((a, b) =>
    a.summary.mapId < b.summary.mapId
      ? -1
      : a.summary.mapId > b.summary.mapId
        ? 1
        : a.ground.sector.x - b.ground.sector.x || a.ground.sector.y - b.ground.sector.y,
  )
  const sectors = Object.freeze(
    rows.map(({ summary, ground }): OriginalRouteTerrainSector => {
      routeCheck(
        ground.sectionMarker === 0xaa0004 && ground.blockMask?.length === 128 && ground.blockMaskSpan?.length === 512,
        'route terrain requires explicit AA0004 sector block masks',
      )
      return Object.freeze({
        mapId: summary.mapId,
        sector: summary.sector,
        packedId: summary.packedId,
        sectorSha256: summary.sectorSha256,
        sectorSourceEntry: summary.sectorSourceEntry,
        groundSpan: summary.groundSpan,
        tileNamesSha256: summary.tileNamesSha256,
        tileNamesSourceEntry: summary.tileNamesSourceEntry,
        sectionMarker: 0xaa0004,
        blockMaskSpan: ground.blockMaskSpan,
      })
    }),
  )
  const identity = hash(
    JSON.stringify([
      'original-sec-route-terrain-v1',
      source.identity,
      sectors.map(row => [
        row.mapId,
        row.sector.x,
        row.sector.y,
        row.sectorSha256,
        row.sectorSourceEntry,
        row.blockMaskSpan.offset,
        row.blockMaskSpan.length,
      ]),
    ]),
  )
  const result: OriginalRouteTerrainCatalog = Object.freeze({
    profile: 'original-sec-route-terrain-v1',
    identity,
    sourceTerrainIdentity: source.identity,
    sectors,
  })
  routeCatalogs.set(result, source)
  routeCaptures.set(catalog, result)
  return result
}
export function assertOriginalRouteTerrainCatalog(value: unknown): asserts value is OriginalRouteTerrainCatalog {
  routeCheck(
    !!value && typeof value === 'object' && !types.isProxy(value) && routeCatalogs.has(value),
    'uncaptured route terrain catalog',
  )
}
/** Native4D7110 over immutable source tables, after an independent world/draft
 * owner has admitted its query. Source[x,y] is native[high,low] exactly once.
 * No actor, mutable world, host callback or field write belongs to this reader. */
export function readOriginalRouteTerrainBlocked(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
  ignoreOrdinaryTerrain: 0 | 1,
): 0 | 1 {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(
    path(mapId) && !mapId.includes('/') && point && (ignoreOrdinaryTerrain === 0 || ignoreOrdinaryTerrain === 1),
    'invalid map, source location or native terrain parameter',
  )
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'location has no captured route terrain sector')
  return routeBlockedCell(row, point, ignoreOrdinaryTerrain)
}
function routeBlockedCell(row: SectorCoverage, point: Position, ignoreOrdinaryTerrain: 0 | 1): 0 | 1 {
  const ordinal = (point[0] & 63) * 64 + (point[1] & 63),
    ground = row.ground
  routeCheck(ground.blockMask && ground.blockMaskSpan, 'captured sector block mask is unavailable')
  //4BB410 reads the native SEC mask before ground art, including ignore mode.
  if ((ground.blockMask[ordinal >>> 5]! & (1 << (ordinal & 31))) !== 0) return 1
  const rawId = ground.aids[ordinal]!
  // FamilyB returns before the ordinary ignore-terrain branch (504AC0).
  if (rawId >>> 28 === 0xb) return (rawId & 1) === 0 ? 1 : 0
  //4EBAB0's sentinel bypasses the TILENAME query. Existing intake stays stricter.
  if (rawId === 0xffffffff) return 0
  const blocked = (metadataAt(rawId, row.names).flags & 1) as 0 | 1
  if (ignoreOrdinaryTerrain === 0) return blocked
  // The reachedD71A0 rereads the same immutable ground and TILENAME bit2; it
  // does not write actor Wading and its returnvalue is ignored by4D7110.
  if (blocked) void (metadataAt(ground.aids[ordinal]!, row.names).flags & 2)
  return 0
}

/** Detached native search terrain. This reads the genuine immutable catalog
 * with captured intrinsics and accepts no world/provider callback. It grants
 * no loaded-coverage or movement permission; the owning Route supplies those.
 * Missing sectors stay absent and the fixed search refuses if it reaches one.
 * Materialization occurs before the original weighted-search clock begins. */
export function captureOriginalRouteTerrainPlanningCells(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  from: readonly [number, number],
  target: readonly [number, number],
): readonly OriginalRouteTerrainPlanningCell[] {
  const content =
      catalog && typeof catalog === 'object' && !planningTerrainIsProxy(catalog)
        ? (planningTerrainGet.call(routeCatalogs, catalog) as RouteCoverage | undefined)
        : undefined,
    start = captureLocation(from),
    end = captureLocation(target)
  routeCheck(
    content && path(mapId) && !mapId.includes('/') && start && end,
    'genuine catalog, map and native DATA points required',
  )
  if (start[0] === end[0] && start[1] === end[1]) return Object.freeze([])
  const dx = Math.abs(start[0] - end[0]),
    dy = Math.abs(start[1] - end[1]),
    cells: OriginalRouteTerrainPlanningCell[] = [],
    left = Math.min(start[0], end[0]) - Math.trunc((64 - dx) / 2),
    top = Math.min(start[1], end[1]) - Math.trunc((64 - dy) / 2)
  const append = (low: number, high: number) => {
    if (low < 0 || high < 0 || low > 0x7fffffff || high > 0x7fffffff) return
    const sector =
        '[' + planningTerrainStringify(mapId) + ',' + Math.floor(low / 64) + ',' + Math.floor(high / 64) + ']',
      row = planningTerrainMapGet.call(content.coverage, sector) as SectorCoverage | undefined
    if (!row) return
    const source = Object.freeze([high, low]) as Position
    cells.push(
      Object.freeze({
        location: Object.freeze([low, high]) as readonly [number, number],
        blocked: routeBlockedCell(row, source, 0),
        ignoreBlocked: routeBlockedCell(row, source, 1),
      }),
    )
  }
  // Greedy accepts32 while weighted accepts31. The same64-cell envelope
  // covers greedy edge collision's neighboring probes at that outer boundary.
  if (dx <= 32 && dy <= 32) {
    for (let high = top; high < top + 64; high++) for (let low = left; low < left + 64; low++) append(low, high)
  } else append(end[0], end[1]) //41F3C0 still checks the distant destination first.
  return Object.freeze(cells)
}

/** Exact4D71C0/4EBB80. Unlike4D7110 this reads no SEC blocking mask
 * and applies no familyB walkable special case. It grants no world query. */
export function readOriginalRouteTerrainSlippery(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
): 0 | 8 {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(path(mapId) && !mapId.includes('/') && point, 'invalid map or source location')
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'location has no captured route terrain sector')
  const ordinal = (point[0] & 63) * 64 + (point[1] & 63),
    rawId = row.ground.aids[ordinal]!
  if (rawId === 0xffffffff) return 0
  return (metadataAt(rawId, row.names).flags & 8) as 0 | 8
}

/** Exact supported0/B TILENAME sound selector.4EBBE0 has no sentinel-zero
 * branch; existing v2 intake still rejects unsupported familyF/sentinel. */
export function readOriginalRouteTerrainSoundType(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
): number {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(path(mapId) && !mapId.includes('/') && point, 'invalid map or source location')
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'location has no captured route terrain sector')
  const ordinal = (point[0] & 63) * 64 + (point[1] & 63),
    rawId = row.ground.aids[ordinal]!
  routeCheck(rawId >>> 28 === 0 || rawId >>> 28 === 0xb, 'only supported ground0/B sound metadata is admitted')
  const sound = metadataAt(rawId, row.names).soundType
  routeCheck(
    Number.isInteger(sound) && sound >= 0 && sound < 6,
    'native six-entry footstep sound table index is unsupported',
  )
  return sound
}

/**45A060 over a genuinely captured loaded sector. An absent/unloaded
 * sector is not silently treated as neutral content by this adapter. */
export function readOriginalRouteTerrainAptitudeAdjustment(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
): number {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(path(mapId) && !mapId.includes('/') && point, 'invalid aptitude map/location')
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'aptitude location has no captured loaded sector')
  const value = row.ground.aptitudeAdjustment
  routeCheck(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'sector aptitude field is unavailable',
  )
  return value
}

/** Exact4D7180 ->4EBBC0. The sentinel returns0 before native MES lookup;
 * ordinary tile metadata returns bit20. This is distinct from footstep type. */
export function readOriginalRouteTerrainSoundDamping(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
): 0 | 0x20 {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(path(mapId) && !mapId.includes('/') && point, 'invalid map or source location')
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'location has no captured route terrain sector')
  const ordinal = (point[0] & 63) * 64 + (point[1] & 63),
    rawId = row.ground.aids[ordinal]!
  if (rawId === 0xffffffff) return 0
  return (metadataAt(rawId, row.names).flags & 0x20) as 0 | 0x20
}

/**4D70B0 ->5038C0. Native Tile0 and FacadeB have distinct exterior bits.
 * Other ART families (including the empty sentinel) select indoor0. */
export function readOriginalRouteTerrainExterior(
  catalog: OriginalRouteTerrainCatalog,
  mapId: string,
  inputPoint: Position,
): 0 | 1 {
  assertOriginalRouteTerrainCatalog(catalog)
  const point = captureLocation(inputPoint)
  routeCheck(path(mapId) && !mapId.includes('/') && point, 'invalid exterior map/location')
  const row = routeCatalogs
    .get(catalog)!
    .coverage.get(sectorKey(mapId, Math.floor(point[1] / 64), Math.floor(point[0] / 64)))
  routeCheck(row, 'exterior location has no captured loaded sector')
  const raw = row.ground.aids[(point[0] & 63) * 64 + (point[1] & 63)]!,
    type = raw >>> 28
  return (type === 0 ? (raw >>> 8) & 1 : type === 0xb ? (raw >>> 25) & 1 : 0) as 0 | 1
}
