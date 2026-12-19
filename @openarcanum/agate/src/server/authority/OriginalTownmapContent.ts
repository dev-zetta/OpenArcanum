// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalSector, type OriginalSectorMetadata } from '@openarcanum/original-formats/maps/OriginalSector'
import type { OriginalSourceSpan } from '@openarcanum/original-formats/maps/OriginalObject'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'

export interface OriginalTownmapFile {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalTownmapDocument {
  readonly format: 'openarcanum-original-townmaps'
  readonly version: 1
  readonly profile: 'native-isometric-townmap-v1'
  readonly townmapMes: OriginalTownmapFile
  readonly townmaps: readonly {
    readonly townmapId: number
    readonly tmi: OriginalTownmapFile
    readonly tiles?: readonly { readonly index: number; readonly bitmap: OriginalTownmapFile }[]
  }[]
  readonly sectors: readonly { readonly mapId: string; readonly sector: OriginalTownmapFile }[]
}
export interface OriginalTownmapInfo {
  readonly version: 2
  readonly nativeCacheMapId: number
  readonly width: number
  readonly height: number
  readonly columns: number
  readonly rows: number
  readonly center: Readonly<{ x: number; y: number }>
  readonly scale: Readonly<{ bits: number; value: number }>
  readonly opaque04: number
  readonly opaque1c: number
  readonly opaque2c: number
  readonly rawHex: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
}
export interface OriginalTownmapGeometry {
  readonly width: number
  readonly height: number
  readonly columns: number
  readonly rows: number
  readonly tileWidth: number
  readonly tileHeight: number
}
export interface OriginalTownmapEntry {
  readonly id: number
  readonly name: string
  readonly info: OriginalTownmapInfo
  readonly geometry: OriginalTownmapGeometry
  readonly source: OriginalTownmapFile
  readonly tiles: readonly Readonly<{ index: number; assetPath: string; source: OriginalTownmapFile }>[]
}
export interface OriginalTownmapSector {
  readonly mapId: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly sector: Readonly<{ x: number; y: number }>
  readonly sectionMarker: number
  readonly metadata: (OriginalSectorMetadata & { readonly source: OriginalSourceSpan }) | null
}
export interface OriginalTownmapCell {
  readonly column: number
  readonly row: number
  readonly index: number
}
export type OriginalTownmapLookup =
  | Readonly<{ covered: false }>
  | Readonly<{
      covered: true
      sector: OriginalTownmapSector
      townmap: OriginalTownmapEntry | null
      cell: OriginalTownmapCell | null
    }>
/** Immutable source metadata only. A bitmap declaration neither discovers its
 * cell nor authorizes its disclosure to another character. */
export interface OriginalTownmapContent {
  readonly profile: 'native-isometric-townmap-v1'
  readonly version: 1
  readonly identity: string
  /** Whole townmap MES row count used by native004BE400, including rows whose
   * TMI is outside this module's admitted source sectors. */
  readonly nameCount: number
  readonly townmaps: readonly OriginalTownmapEntry[]
  readonly sectors: readonly OriginalTownmapSector[]
  readonly summary: Readonly<{ townmaps: number; sectors: number; bitmaps: number }>
  townmap(id: number): OriginalTownmapEntry | null
  lookup(mapId: string, runtimeLocation: readonly [number, number]): OriginalTownmapLookup
  assertBindings(sources: OriginalGroundSources): void
}
export const ORIGINAL_TOWNMAP_LIMITS = Object.freeze({
  maxTownmaps: 4096,
  maxSectors: 16384,
  maxCells: 65536,
  maxDimension: 1000000,
  maxBitmaps: 65536,
  maxBitmapBytes: 16 * 1024 * 1024,
  maxTotalBytes: 256 * 1024 * 1024,
  maxMesBytes: 4 * 1024 * 1024,
})
const contents = new WeakSet<object>(),
  infos = new WeakSet<object>()
const absent: Readonly<{ covered: false }> = Object.freeze({ covered: false })
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Original townmaps: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_TOWNMAP_CONTENT' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(
  value: unknown,
  names: readonly string[],
  optional: readonly string[] = [],
): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own declaration required',
  )
  const keys = Reflect.ownKeys(value)
  check(
    keys.length >= names.length &&
      keys.length <= names.length + optional.length &&
      keys.every(key => typeof key === 'string' && [...names, ...optional].includes(key)) &&
      names.every(key => keys.includes(key)),
    'exact declaration fields required',
  )
  check(
    keys.every(key => Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value')),
    'own data fields required',
  )
}
function array(value: unknown, maximum: number, nonempty = false): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain data array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  check(Number.isSafeInteger(length) && length >= (nonempty ? 1 : 0) && length <= maximum, 'bounded array required')
  check(Reflect.ownKeys(value).length === length + 1, 'dense array required')
  return Array.from({ length }, (_, index) => {
    const row = Object.getOwnPropertyDescriptor(value, String(index))
    check(row && Object.hasOwn(row, 'value'), 'array data entries required')
    return row.value
  })
}
function sourcePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    value.trim() === value &&
    !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
    value.split('/').every(part => !!part && part !== '.' && part !== '..')
  )
}
function mapId(value: unknown): asserts value is string {
  check(sourcePath(value) && !value.includes('/'), 'invalid map identity')
}
function file(value: unknown): OriginalTownmapFile {
  data(value, ['path', 'sourceEntry', 'sha256'])
  check(
    sourcePath(value.path) &&
      sourcePath(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid source file',
  )
  return Object.freeze({ path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 })
}
function signed(value: unknown, nonzero = false): asserts value is number {
  check(
    Number.isInteger(value) &&
      typeof value === 'number' &&
      value >= -0x80000000 &&
      value <= 0x7fffffff &&
      (!nonzero || value !== 0),
    'signed native townmap ID required',
  )
}
function point(value: unknown): readonly [number, number] {
  const rows = array(value, 2)
  check(
    rows.length === 2 &&
      rows.every(row => typeof row === 'number' && Number.isSafeInteger(row) && row >= 0 && row <= 0xffffffff),
    'source coordinate pair required',
  )
  return rows as readonly [number, number]
}
function bytes(value: unknown, maximum: number): Buffer {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && value instanceof Uint8Array,
    'nonproxy source bytes required',
  )
  const proto = Uint8Array.prototype,
    buffer = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(proto), 'buffer')!.get!.call(
      value,
    ) as ArrayBufferLike
  const length = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(proto), 'byteLength')!.get!.call(value) as number
  const offset = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(proto), 'byteOffset')!.get!.call(value) as number
  check(buffer instanceof ArrayBuffer && length <= maximum, 'bounded nonshared source bytes required')
  return Buffer.from(new Uint8Array(buffer, offset, length))
}
const hash = (value: Uint8Array): string => createHash('sha256').update(value).digest('hex')
function nativeEntry(ref: OriginalTownmapFile, name: string, suffix: string): void {
  const expected = ('townmap/' + name + '/' + name + suffix).toLowerCase(),
    actual = ref.sourceEntry.toLowerCase()
  check(actual === expected || actual.endsWith('/' + expected), 'source entry differs from native townmap asset name')
}
export function assertOriginalTownmapInfo(value: unknown): asserts value is OriginalTownmapInfo {
  check(value && typeof value === 'object' && !types.isProxy(value) && infos.has(value), 'unminted TMI metadata')
}
/** Native 004BE4E0 reads these twelve words unchanged. Quarter scale and
 * positive integral IDIV-then-scale cell dimensions are this initial profile's
 * explicit admission, not a claim about every native float/overflow input. */
export function parseOriginalTownmapInfo(input: Uint8Array, sourceEntry = '<memory>'): OriginalTownmapInfo {
  check(
    typeof sourceEntry === 'string' &&
      sourceEntry.length > 0 &&
      sourceEntry.length <= 1024 &&
      !sourceEntry.includes('\0'),
    'invalid TMI source identity',
  )
  const raw = bytes(input, 48)
  check(raw.length === 48 && raw.readInt32LE(0) === 2, 'exact version 2 TMI required')
  const width = raw.readInt32LE(12),
    height = raw.readInt32LE(16),
    columns = raw.readInt32LE(20),
    rows = raw.readInt32LE(24),
    scaleBits = raw.readUInt32LE(40)
  check(
    width > 0 &&
      height > 0 &&
      width <= ORIGINAL_TOWNMAP_LIMITS.maxDimension &&
      height <= ORIGINAL_TOWNMAP_LIMITS.maxDimension &&
      columns > 0 &&
      rows > 0 &&
      columns <= ORIGINAL_TOWNMAP_LIMITS.maxCells &&
      rows <= ORIGINAL_TOWNMAP_LIMITS.maxCells &&
      BigInt(columns) * BigInt(rows) <= BigInt(ORIGINAL_TOWNMAP_LIMITS.maxCells),
    'unsupported TMI dimensions',
  )
  check(
    scaleBits === 0x3e800000 &&
      Math.trunc(width / columns) % 4 === 0 &&
      Math.trunc(height / rows) % 4 === 0 &&
      Math.trunc(width / columns) > 0 &&
      Math.trunc(height / rows) > 0,
    'quarter-scale integral tile dimensions required',
  )
  const result: OriginalTownmapInfo = Object.freeze({
    version: 2,
    nativeCacheMapId: raw.readInt32LE(8),
    width,
    height,
    columns,
    rows,
    center: Object.freeze({ x: raw.readUInt32LE(32), y: raw.readUInt32LE(36) }),
    scale: Object.freeze({ bits: scaleBits, value: raw.readFloatLE(40) }),
    opaque04: raw.readUInt32LE(4),
    opaque1c: raw.readUInt32LE(28),
    opaque2c: raw.readUInt32LE(44),
    rawHex: raw.toString('hex'),
    sourceEntry,
    sourceSha256: hash(raw),
    source: Object.freeze({ offset: 0, length: 48 }),
  })
  infos.add(result)
  return result
}
/** 004BE8F0 with 004B8680 native isometric mode 0. Scale does not participate
 * in discovery. BigInt keeps the native signed 64-bit multiply/divide exact. */
export function projectOriginalTownmapCell(
  info: OriginalTownmapInfo,
  originalLocation: readonly [number, number],
): OriginalTownmapCell | null {
  assertOriginalTownmapInfo(info)
  const [x, y] = point(originalLocation)
  const dx = BigInt(x) - BigInt(info.center.x),
    dy = BigInt(y) - BigInt(info.center.y)
  const sx = BigInt(Math.trunc(info.width / 2)) + 40n * (dy - dx),
    sy = BigInt(Math.trunc(info.height / 2)) + 20n * (dx + dy)
  if (sx < 0n || sy < 0n || sx >= BigInt(info.width) || sy >= BigInt(info.height)) return null
  const column = Number((BigInt(info.columns) * sx) / BigInt(info.width)),
    row = Number((BigInt(info.rows) * sy) / BigInt(info.height))
  return Object.freeze({ column, row, index: column + info.columns * row })
}
export interface OriginalTownmapName {
  readonly id: number
  readonly name: string
  readonly waitable: boolean
  readonly rawValue: string
}
export function parseOriginalTownmapNames(input: Uint8Array, sourceEntry = '<memory>'): readonly OriginalTownmapName[] {
  check(
    typeof sourceEntry === 'string' &&
      sourceEntry.length > 0 &&
      sourceEntry.length <= 1024 &&
      !sourceEntry.includes('\0'),
    'invalid MES source identity',
  )
  const raw = bytes(input, ORIGINAL_TOWNMAP_LIMITS.maxMesBytes)
  const text = raw.toString('latin1'),
    rows: OriginalTownmapName[] = [],
    seen = new Set<number>()
  // MES braces are data; comments outside entries do not create catalog rows.
  let offset = 0
  while (offset < text.length) {
    if (/\s/.test(text[offset]!)) {
      offset++
      continue
    }
    if (text.startsWith('//', offset)) {
      const end = text.indexOf('\n', offset)
      offset = end < 0 ? text.length : end + 1
      continue
    }
    check(text[offset] === '{', 'invalid townmap MES syntax')
    const idEnd = text.indexOf('}', offset + 1)
    check(idEnd >= 0, 'truncated townmap MES key')
    const key = text.slice(offset + 1, idEnd).trim()
    check(/^-?\d{1,10}$/.test(key), 'invalid townmap MES key')
    const id = Number(key)
    signed(id)
    offset = idEnd + 1
    while (offset < text.length && /\s/.test(text[offset]!)) offset++
    check(text[offset] === '{', 'missing townmap MES value')
    const valueEnd = text.indexOf('}', offset + 1)
    check(valueEnd >= 0, 'truncated townmap MES value')
    const value = text.slice(offset + 1, valueEnd)
    check(value.length <= 1024 && !seen.has(id), 'duplicate or unbounded townmap MES row')
    seen.add(id)
    // Native module-name normalization is closed by 004BE1C0; preserve case.
    const lower = value.indexOf('[w:'),
      flag = lower >= 0 ? lower : value.indexOf('[W:')
    const name = flag < 0 ? value : value.slice(0, flag).replace(/[\t\n\v\f\r ]+$/, '')
    check(name.length > 0 && !/[\\/:\x00-\x1f\x7f]/.test(name) && name !== '.' && name !== '..', 'unsafe townmap name')
    const suffix = flag < 0 ? '' : value.slice(flag + 3).replace(/^[\t\n\v\f\r ]+/, '')
    rows.push(Object.freeze({ id, name, waitable: suffix.startsWith('1'), rawValue: value }))
    offset = valueEnd + 1
    check(rows.length <= 65536, 'townmap MES census exceeds bound')
  }
  return Object.freeze(rows)
}
/** Bounded uncompressed BMP intake for loose source assets. No pixel palette,
 * renderer, native BMP decoder or visibility equivalence is granted. */
export function parseOriginalTownmapBitmap(input: Uint8Array): Readonly<{ width: number; height: number }> {
  const raw = bytes(input, ORIGINAL_TOWNMAP_LIMITS.maxBitmapBytes)
  check(
    raw.length >= 54 && raw.toString('ascii', 0, 2) === 'BM' && raw.readUInt32LE(2) === raw.length,
    'bounded complete BMP required',
  )
  const dib = raw.readUInt32LE(14),
    pixelOffset = raw.readUInt32LE(10)
  check(
    [40, 52, 56, 108, 124].includes(dib) &&
      14 + dib <= raw.length &&
      pixelOffset >= 14 + dib &&
      pixelOffset <= raw.length,
    'unsupported BMP header',
  )
  const width = raw.readInt32LE(18),
    signedHeight = raw.readInt32LE(22),
    depth = raw.readUInt16LE(28),
    compression = raw.readUInt32LE(30)
  check(
    width > 0 &&
      signedHeight !== 0 &&
      signedHeight !== -0x80000000 &&
      raw.readUInt16LE(26) === 1 &&
      [1, 4, 8, 16, 24, 32].includes(depth) &&
      compression === 0,
    'unsupported BMP pixel layout',
  )
  const height = Math.abs(signedHeight),
    stride = Math.ceil((width * depth) / 32) * 4
  if (depth <= 8) {
    const colors = raw.readUInt32LE(46) || 2 ** depth
    check(colors <= 2 ** depth && pixelOffset >= 14 + dib + colors * 4, 'truncated BMP palette')
  }
  check(BigInt(stride) * BigInt(height) <= BigInt(raw.length - pixelOffset), 'truncated BMP pixels')
  return Object.freeze({ width, height })
}
function bindings(sectors: readonly OriginalTownmapSector[], sources: OriginalGroundSources): void {
  assertOriginalGroundSources(sources)
  const index = new Map(sectors.map(row => [row.mapId + '\0' + row.sector.x + ',' + row.sector.y, row]))
  for (const map of sources.maps)
    for (const source of map.scriptSectors) {
      const found = index.get(map.mapId + '\0' + source.sector.x + ',' + source.sector.y)
      check(
        found && found.sourceEntry === source.sourceEntry && found.sourceSha256 === source.sourceSha256,
        'source sector binding differs or is undeclared',
      )
    }
}
export function assertOriginalTownmapContent(
  value: unknown,
  sources?: OriginalGroundSources,
): asserts value is OriginalTownmapContent {
  check(value && typeof value === 'object' && !types.isProxy(value) && contents.has(value), 'unminted townmap content')
  if (sources !== undefined) bindings((value as OriginalTownmapContent).sectors, sources)
}
// Only compact source metadata enters this returned method environment; the
// byte reader, parsed SEC graphs and optional source/world proof do not.
function capability(
  identity: string,
  townmaps: readonly OriginalTownmapEntry[],
  sectors: readonly OriginalTownmapSector[],
  nameCount: number,
): OriginalTownmapContent {
  const byId = new Map(townmaps.map(row => [row.id, row])),
    bySector = new Map(sectors.map(row => [row.mapId + '\0' + row.sector.x + ',' + row.sector.y, row]))
  const result: OriginalTownmapContent = Object.freeze({
    profile: 'native-isometric-townmap-v1',
    version: 1,
    identity,
    nameCount,
    townmaps,
    sectors,
    summary: Object.freeze({
      townmaps: townmaps.length,
      sectors: sectors.length,
      bitmaps: townmaps.reduce((count, row) => count + row.tiles.length, 0),
    }),
    townmap(id: number): OriginalTownmapEntry | null {
      signed(id)
      return byId.get(id) ?? null
    },
    lookup(map: string, location: readonly [number, number]): OriginalTownmapLookup {
      mapId(map)
      const [runtimeX, runtimeY] = point(location),
        sector = bySector.get(map + '\0' + Math.floor(runtimeY / 64) + ',' + Math.floor(runtimeX / 64))
      if (!sector) return absent
      check(sector.metadata !== null, 'reached SEC version has no townmap metadata')
      const townmap = byId.get(sector.metadata.townmapInfo) ?? null
      return Object.freeze({
        covered: true,
        sector,
        townmap,
        cell: townmap === null ? null : projectOriginalTownmapCell(townmap.info, [runtimeY, runtimeX]),
      })
    },
    assertBindings: (value: OriginalGroundSources): void => bindings(sectors, value),
  })
  contents.add(result)
  return result
}
/** Local source-pinned opt-in only. Missing SEC coverage is distinct from a
 * covered SEC's townmap ID zero. No bitmap, waitability or exploration state
 * grants gameplay, co-op sharing or native loader/cache behavior. */
export async function loadOriginalTownmapContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  sources?: OriginalGroundSources,
): Promise<OriginalTownmapContent | null> {
  if (value === undefined || value === null) return null
  data(value, ['format', 'version', 'profile', 'townmapMes', 'townmaps', 'sectors'])
  check(
    value.format === 'openarcanum-original-townmaps' &&
      value.version === 1 &&
      value.profile === 'native-isometric-townmap-v1',
    'invalid descriptor identity',
  )
  const mes = file(value.townmapMes),
    declaredMaps = array(value.townmaps, ORIGINAL_TOWNMAP_LIMITS.maxTownmaps).map(row => {
      data(row, ['townmapId', 'tmi'], ['tiles'])
      signed(row.townmapId, true)
      const tiles = array(Object.hasOwn(row, 'tiles') ? row.tiles : [], ORIGINAL_TOWNMAP_LIMITS.maxBitmaps).map(
        tile => {
          data(tile, ['index', 'bitmap'])
          check(
            typeof tile.index === 'number' && Number.isSafeInteger(tile.index) && tile.index >= 0,
            'invalid bitmap cell index',
          )
          return Object.freeze({ index: tile.index, bitmap: file(tile.bitmap) })
        },
      )
      return Object.freeze({ id: row.townmapId, tmi: file(row.tmi), tiles: Object.freeze(tiles) })
    }),
    declaredSectors = array(value.sectors, ORIGINAL_TOWNMAP_LIMITS.maxSectors, true).map(row => {
      data(row, ['mapId', 'sector'])
      mapId(row.mapId)
      return Object.freeze({ mapId: row.mapId, sector: file(row.sector) })
    })
  check(new Set(declaredMaps.map(row => row.id)).size === declaredMaps.length, 'duplicate townmap declaration')
  check(
    declaredMaps.reduce((count, row) => count + row.tiles.length, 0) <= ORIGINAL_TOWNMAP_LIMITS.maxBitmaps,
    'bitmap census exceeds bound',
  )
  let total = 0
  const read = async (ref: OriginalTownmapFile, maximum: number): Promise<Buffer> => {
    const value = await reader.readBytes(ref.path)
    check(value !== undefined, 'missing source file ' + ref.path)
    const raw = bytes(value, maximum)
    total += raw.length
    check(total <= ORIGINAL_TOWNMAP_LIMITS.maxTotalBytes, 'source byte budget exceeded')
    check(hash(raw) === ref.sha256, 'source hash differs ' + ref.path)
    return raw
  }
  const names = new Map(
      parseOriginalTownmapNames(await read(mes, ORIGINAL_TOWNMAP_LIMITS.maxMesBytes), mes.sourceEntry).map(row => [
        row.id,
        row.name,
      ]),
    ),
    townmaps: OriginalTownmapEntry[] = []
  for (const row of declaredMaps) {
    const info = parseOriginalTownmapInfo(await read(row.tmi, 48), row.tmi.sourceEntry),
      name = names.get(row.id)
    check(name !== undefined, 'townmap is absent from module MES')
    check(
      info.nativeCacheMapId === 0 || info.nativeCacheMapId === row.id,
      'nonzero native cache map ID differs from requested townmap',
    )
    nativeEntry(row.tmi, name, '.tmi')
    const geometry = Object.freeze({
      width: info.width,
      height: info.height,
      columns: info.columns,
      rows: info.rows,
      tileWidth: Math.trunc(info.width / info.columns) / 4,
      tileHeight: Math.trunc(info.height / info.rows) / 4,
    })
    check(new Set(row.tiles.map(tile => tile.index)).size === row.tiles.length, 'duplicate bitmap cell')
    const tiles: OriginalTownmapEntry['tiles'][number][] = []
    for (const tile of row.tiles) {
      check(
        tile.index < info.columns * info.rows &&
          /\.bmp$/i.test(tile.bitmap.path) &&
          /\.bmp$/i.test(tile.bitmap.sourceEntry),
        'bitmap is outside townmap cells or BMP source profile',
      )
      nativeEntry(tile.bitmap, name, String(tile.index).padStart(6, '0') + '.bmp')
      const image = parseOriginalTownmapBitmap(await read(tile.bitmap, ORIGINAL_TOWNMAP_LIMITS.maxBitmapBytes))
      check(
        image.width === geometry.tileWidth && image.height === geometry.tileHeight,
        'bitmap dimensions differ from native quarter-scale cell',
      )
      tiles.push(Object.freeze({ index: tile.index, assetPath: 'asset://' + tile.bitmap.path, source: tile.bitmap }))
    }
    townmaps.push(Object.freeze({ id: row.id, name, info, geometry, source: row.tmi, tiles: Object.freeze(tiles) }))
  }
  const sectors: OriginalTownmapSector[] = [],
    sectorKeys = new Set<string>()
  for (const row of declaredSectors) {
    const parsed = parseOriginalSector(await read(row.sector, 8 * 1024 * 1024), row.sector.sourceEntry),
      key = row.mapId + '\0' + parsed.sector.x + ',' + parsed.sector.y
    check(!sectorKeys.has(key), 'duplicate map sector')
    sectorKeys.add(key)
    const metadata =
      parsed.metadata === null ? null : Object.freeze({ ...parsed.metadata, source: parsed.spans.metadata! })
    check(
      metadata === null || metadata.townmapInfo === 0 || townmaps.some(townmap => townmap.id === metadata.townmapInfo),
      'nonzero sector townmap is undeclared',
    )
    sectors.push(
      Object.freeze({
        mapId: row.mapId,
        sourceEntry: parsed.sourceEntry,
        sourceSha256: parsed.sourceSha256,
        sector: parsed.sector,
        sectionMarker: parsed.sectionMarker,
        metadata,
      }),
    )
  }
  const frozenSectors = Object.freeze(sectors),
    frozenMaps = Object.freeze(townmaps)
  if (sources !== undefined) bindings(frozenSectors, sources)
  const identity = hash(
    Buffer.from(JSON.stringify(['native-isometric-townmap-v1', 1, mes, declaredMaps, declaredSectors])),
  )
  return capability(identity, frozenMaps, frozenSectors, names.size)
}
