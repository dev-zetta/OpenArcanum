// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'

// Equivalent local copies of the former BinaryScript MES helpers; the shared
// formats package must not depend on the converter or script opcode catalog.
const digest = (bytes: import('node:crypto').BinaryLike): string => createHash('sha256').update(bytes).digest('hex')
const decoder = new TextDecoder('windows-1252')
function parseMes(input: Uint8Array | string): { id: number; text: string }[] {
  const text = typeof input === 'string' ? input : decoder.decode(input)
  const records: { id: number; text: string }[] = []
  const pattern = /\{(\d+)\}\s*\{([^{}]*)\}|\/\/[^\r\n]*/g
  for (const match of text.matchAll(pattern))
    if (match[1] !== undefined) records.push({ id: Number(match[1]), text: match[2] })
  return records
}

export type MapLocation = readonly [number, number]
export interface OriginalMapDefinition {
  registryKey: number
  runtimeMapId: number
  name: string
  originalStart: MapLocation
  location: MapLocation
  type: 'NONE' | 'START_MAP' | 'SHOPPING_MAP'
  worldMap: number
  area: number
}
export interface OriginalMapList {
  sourceEntry: string
  sha256: string
  maps: readonly OriginalMapDefinition[]
}
export interface OriginalJumpPoint {
  index: number
  sourceOffset: number
  flags: number
  opaquePadding4: number
  opaquePadding20: number
  originalSource: MapLocation
  location: MapLocation
  destinationRuntimeMapId: number
  originalDestination: MapLocation
  destinationLocation: MapLocation
}
export interface OriginalJumpPoints {
  sourceEntry: string
  sha256: string
  points: readonly OriginalJumpPoint[]
}
export interface OriginalMapProperties {
  sourceEntry: string
  sha256: string
  terrain: number
  /** MSVC 4-byte struct alignment padding before int64 width (EXE 0x0040F4E0 never reads +4). */
  opaquePadding4: number
  originalWidthTiles: number
  originalHeightTiles: number
  width: number
  height: number
}
export interface OriginalMapInfo {
  sourceEntry: string
  sha256: string
  lightScheme: number | null
  soundScheme: { readonly music: number; readonly ambient: number } | null
}
export interface OriginalTerrainDefinition {
  sourceEntry: string
  sha256: string
  versionBits: number
  version: number
  flags: number
  compressed: boolean
  widthSectors: number
  heightSectors: number
  baseTerrain: number
  opaquePadding28: number
  payloadByteLength: number
}
export interface OriginalBlockedSector {
  readonly packedId: string
  readonly originalSector: readonly [number, number]
  readonly sector: readonly [number, number]
}
export interface OriginalSectorBlockingFile {
  sourceEntry: string
  sha256: string
  sectors: readonly OriginalBlockedSector[]
}
const uint32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const int32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const location = (x: number, y: number): MapLocation => Object.freeze([x, y])
const invalid = (entry: string, message: string): never => {
  throw new Error(`Original map ${entry}: ${message}`)
}
const signedToken = (token: string, entry: string): number => {
  if (!/^[+-]?\d+$/.test(token) || !int32(Number(token))) invalid(entry, 'expected a signed int32 field')
  return Number(token)
}
const coordinate = (token: string, entry: string): number => {
  if (!/^\+?\d+$/.test(token) || !uint32(Number(token))) invalid(entry, 'expected an unsigned tile coordinate')
  return Number(token)
}

/** Original executable0x4125C0 loads contiguous MES5000.., at most200 maps.
 * Its internal IDs are one-based (key−4999). Original X/Y are transposed only
 * at this boundary to match the existing OpenArcanum map coordinate system. */
export function parseOriginalMapList(input: Uint8Array | string, sourceEntry = 'Rules/MapList.mes'): OriginalMapList {
  const bytes = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input)
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) invalid(sourceEntry, 'empty or oversized map registry')
  const records = parseMes(input),
    definitions = records.filter(row => row.id >= 5000),
    maps: OriginalMapDefinition[] = []
  if (!definitions.length || definitions.length > 200)
    invalid(sourceEntry, 'requires1..200 contiguous definitions starting at5000')
  const keys = new Set<number>(),
    names = new Set<string>()
  for (const row of definitions.sort((a, b) => a.id - b.id)) {
    if (!Number.isSafeInteger(row.id) || keys.has(row.id) || row.id !== 5000 + maps.length)
      invalid(sourceEntry, 'duplicate or noncontiguous map registry key')
    keys.add(row.id)
    const fields = row.text.split(',').map(value => value.trim()),
      name = fields.shift()!
    if (
      !name ||
      name.length > 255 ||
      /[/\\\x00-\x1f\x7f]/.test(name) ||
      name === '.' ||
      name === '..' ||
      names.has(name.toLowerCase())
    )
      invalid(sourceEntry, 'invalid or duplicated map name')
    names.add(name.toLowerCase())
    if (fields.length < 2) invalid(sourceEntry, 'missing map starting coordinates')
    const x = coordinate(fields.shift()!, sourceEntry),
      y = coordinate(fields.shift()!, sourceEntry)
    let type: OriginalMapDefinition['type'] = 'NONE',
      worldMap = -1,
      area = 0
    const seen = new Set<string>()
    for (const field of fields) {
      const match = field.match(/^(Type|WorldMap|Area)\s*:\s*(.+)$/i)
      if (!match || seen.has(match[1].toLowerCase())) invalid(sourceEntry, 'unknown or repeated map metadata')
      const key = match![1].toLowerCase(),
        value = match![2]
      seen.add(key)
      if (key === 'type') {
        if (!['NONE', 'START_MAP', 'SHOPPING_MAP'].includes(value.toUpperCase()))
          invalid(sourceEntry, 'unsupported map type')
        type = value.toUpperCase() as OriginalMapDefinition['type']
      } else if (key === 'worldmap') worldMap = signedToken(value, sourceEntry)
      else area = signedToken(value, sourceEntry)
    }
    maps.push(
      Object.freeze({
        registryKey: row.id,
        runtimeMapId: row.id - 4999,
        name,
        originalStart: location(x, y),
        location: location(y, x),
        type,
        worldMap,
        area,
      }),
    )
  }
  return Object.freeze({ sourceEntry, sha256: digest(bytes), maps: Object.freeze(maps) })
}

/** 0x4E3800 reads count then count×32 bytes. Nonnegative count≤65536 and
 * exact EOF are explicit modern admission, not native reader checks. Flags
 * and padding remain opaque. Destination IDs use one-based runtime IDs;
 * -1 is CURRENTMAP in native004D3460. */
export function parseOriginalJumpPoints(input: Uint8Array, sourceEntry = 'map.jmp'): OriginalJumpPoints {
  const bytes = Buffer.from(input)
  if (bytes.length < 4) invalid(sourceEntry, 'truncated jump-point count')
  const count = bytes.readInt32LE(0)
  if (count < 0 || count > 65536 || bytes.length !== 4 + count * 32)
    invalid(sourceEntry, 'invalid jump-point count or exact size')
  const points = Array.from({ length: count }, (_, index): OriginalJumpPoint => {
    const at = 4 + index * 32,
      x = bytes.readUInt32LE(at + 8),
      y = bytes.readUInt32LE(at + 12)
    const dx = bytes.readUInt32LE(at + 24),
      dy = bytes.readUInt32LE(at + 28)
    return Object.freeze({
      index,
      sourceOffset: at,
      flags: bytes.readUInt32LE(at),
      opaquePadding4: bytes.readUInt32LE(at + 4),
      opaquePadding20: bytes.readUInt32LE(at + 20),
      originalSource: location(x, y),
      location: location(y, x),
      destinationRuntimeMapId: bytes.readInt32LE(at + 16),
      originalDestination: location(dx, dy),
      destinationLocation: location(dy, dx),
    })
  })
  return Object.freeze({ sourceEntry, sha256: digest(bytes), points: Object.freeze(points) })
}

/** Byte-exact reconstruction keeps even opaque words and unknown destination
 * identities. Installing a playable exit is a separate reviewed world policy. */
export function encodeOriginalJumpPoints(points: readonly OriginalJumpPoint[]): Buffer {
  if (!Array.isArray(points) || points.length > 65536) invalid('map.jmp', 'invalid jump-point array')
  const bytes = Buffer.alloc(4 + points.length * 32)
  bytes.writeInt32LE(points.length)
  for (const [index, row] of points.entries()) {
    if (
      !row ||
      ![row.flags, row.opaquePadding4, row.opaquePadding20, ...row.originalSource, ...row.originalDestination].every(
        uint32,
      ) ||
      !int32(row.destinationRuntimeMapId) ||
      row.originalSource.length !== 2 ||
      row.originalDestination.length !== 2
    )
      invalid('map.jmp', 'invalid jump-point fields')
    const at = 4 + index * 32
    bytes.writeUInt32LE(row.flags, at)
    bytes.writeUInt32LE(row.opaquePadding4, at + 4)
    bytes.writeUInt32LE(row.originalSource[0], at + 8)
    bytes.writeUInt32LE(row.originalSource[1], at + 12)
    bytes.writeInt32LE(row.destinationRuntimeMapId, at + 16)
    bytes.writeUInt32LE(row.opaquePadding20, at + 20)
    bytes.writeUInt32LE(row.originalDestination[0], at + 24)
    bytes.writeUInt32LE(row.originalDestination[1], at + 28)
  }
  return bytes
}

/** map.prp contains terrain i32, opaque padding, width/height signed i64.
 * This bounded converter supports positive whole64-tile sectors only. */
export function parseOriginalMapProperties(input: Uint8Array, sourceEntry = 'map.prp'): OriginalMapProperties {
  const bytes = Buffer.from(input)
  if (bytes.length !== 24) invalid(sourceEntry, 'map properties require exactly24 bytes')
  const width = bytes.readBigInt64LE(8),
    height = bytes.readBigInt64LE(16)
  if (width <= 0n || height <= 0n || width > 0xffffffffn || height > 0xffffffffn || width % 64n || height % 64n)
    invalid(sourceEntry, 'unsupported map dimensions; expected positive whole64-tile sectors')
  return Object.freeze({
    sourceEntry,
    sha256: digest(bytes),
    terrain: bytes.readInt32LE(0),
    opaquePadding4: bytes.readUInt32LE(4),
    originalWidthTiles: Number(width),
    originalHeightTiles: Number(height),
    width: Number(height) / 64,
    height: Number(width) / 64,
  })
}

/** EXE 0x004115D0 reads maps/<map>/mapinfo.txt for LightScheme:<id> and SoundScheme:<music>,<ambient>. */
export function parseOriginalMapInfo(input: Uint8Array | string, sourceEntry = 'mapinfo.txt'): OriginalMapInfo {
  const bytes = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input)
  if (bytes.length > 256 * 1024) invalid(sourceEntry, 'oversized mapinfo.txt')
  const text = typeof input === 'string' ? input : decoder.decode(bytes)
  let lightScheme: number | null = null
  let soundScheme: { readonly music: number; readonly ambient: number } | null = null
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('//') || line.startsWith('#')) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const val = line.slice(colon + 1).trim()
    if (key === 'lightscheme') {
      lightScheme = signedToken(val, sourceEntry)
    } else if (key === 'soundscheme') {
      const parts = val.split(',').map(part => part.trim())
      if (parts.length < 2) invalid(sourceEntry, 'SoundScheme requires music and ambient scheme IDs')
      soundScheme = Object.freeze({
        music: signedToken(parts[0]!, sourceEntry),
        ambient: signedToken(parts[1]!, sourceEntry),
      })
    }
  }
  return Object.freeze({
    sourceEntry,
    sha256: digest(bytes),
    lightScheme,
    soundScheme,
  })
}

/** EXE 0x004E7CB0 reads maps/<map>/terrain.tdf: 32-byte header (float version 1.2 = 0x3f99999a,
 * flags bit 0 = compressed, int64 widthSectors, int64 heightSectors, int32 baseTerrain, u32 pad)
 * followed by the compressed or raw uint16 per-sector terrain grid. */
export function parseOriginalTerrainDefinition(
  input: Uint8Array,
  sourceEntry = 'terrain.tdf',
): OriginalTerrainDefinition {
  const bytes = Buffer.from(input)
  if (bytes.length < 32) invalid(sourceEntry, 'truncated terrain.tdf header')
  const versionBits = bytes.readUInt32LE(0)
  if (versionBits !== 0x3f99999a) invalid(sourceEntry, `unsupported terrain.tdf version 0x${versionBits.toString(16)}`)
  const flags = bytes.readUInt32LE(4)
  const widthSectors = bytes.readBigInt64LE(8)
  const heightSectors = bytes.readBigInt64LE(16)
  if (widthSectors <= 0n || heightSectors <= 0n || widthSectors > 65536n || heightSectors > 65536n)
    invalid(sourceEntry, 'unsupported terrain.tdf sector dimensions')
  const baseTerrain = bytes.readInt32LE(24)
  const opaquePadding28 = bytes.readUInt32LE(28)
  const compressed = (flags & 1) !== 0
  const payloadByteLength = bytes.length - 32
  if (!compressed && BigInt(payloadByteLength) !== widthSectors * heightSectors * 2n)
    invalid(sourceEntry, 'uncompressed terrain.tdf payload size mismatch')
  return Object.freeze({
    sourceEntry,
    sha256: digest(bytes),
    versionBits,
    version: bytes.readFloatLE(0),
    flags,
    compressed,
    widthSectors: Number(widthSectors),
    heightSectors: Number(heightSectors),
    baseTerrain,
    opaquePadding28,
    payloadByteLength,
  })
}

/** EXE 0x004E9580 + 0x004E9490: decodes terrain.tdf into a flat Uint16Array of
 * widthSectors * heightSectors terrain descriptors. When flags & 1 is set, each
 * row is [uint32 compressedByteLength][zlib-compressed widthSectors * 2 bytes]. */
export function decodeOriginalTerrainGrid(
  input: Uint8Array,
  sourceEntry = 'terrain.tdf',
): { readonly definition: OriginalTerrainDefinition; readonly grid: Uint16Array } {
  const bytes = Buffer.from(input)
  const definition = parseOriginalTerrainDefinition(bytes, sourceEntry)
  const totalCells = definition.widthSectors * definition.heightSectors
  if (totalCells > 16_777_216) invalid(sourceEntry, 'terrain.tdf grid exceeds decode limit')
  const rowBytes = definition.widthSectors * 2
  const out = Buffer.allocUnsafe(totalCells * 2)
  if (!definition.compressed) {
    bytes.copy(out, 0, 32, 32 + totalCells * 2)
  } else {
    let offset = 32
    for (let row = 0; row < definition.heightSectors; row++) {
      if (offset + 4 > bytes.length) invalid(sourceEntry, `truncated terrain.tdf row ${row} length`)
      const compLen = bytes.readUInt32LE(offset)
      offset += 4
      if (offset + compLen > bytes.length) invalid(sourceEntry, `truncated terrain.tdf row ${row} payload`)
      const inflated = inflateSync(bytes.subarray(offset, offset + compLen))
      if (inflated.length !== rowBytes)
        invalid(sourceEntry, `terrain.tdf row ${row} inflated to ${inflated.length} bytes, expected ${rowBytes}`)
      inflated.copy(out, row * rowBytes)
      offset += compLen
    }
    if (offset !== bytes.length) invalid(sourceEntry, 'trailing bytes after compressed terrain.tdf rows')
  }
  const grid = new Uint16Array(out.buffer, out.byteOffset, totalCells)
  return Object.freeze({ definition, grid })
}

/** EXE 0x004D31C0 reads maps/<map>/map.sbf: uint32 count followed by count × uint64 packed sector IDs
 * listing wholly blocked sectors (e.g. impassable mountains/oceans on the world map). */
export function parseOriginalSectorBlockingFile(
  input: Uint8Array,
  sourceEntry = 'map.sbf',
): OriginalSectorBlockingFile {
  const bytes = Buffer.from(input)
  if (bytes.length < 4) invalid(sourceEntry, 'truncated map.sbf count')
  const count = bytes.readUInt32LE(0)
  if (count > 1000000 || bytes.length !== 4 + count * 8)
    invalid(sourceEntry, 'invalid map.sbf sector count or exact size')
  const sectors = Array.from({ length: count }, (_, index): OriginalBlockedSector => {
    const id = bytes.readBigUInt64LE(4 + index * 8)
    const x = Number(id & 0x3ffffffn)
    const y = Number((id >> 26n) & 0x3ffffffn)
    return Object.freeze({
      packedId: id.toString(),
      originalSector: Object.freeze([x, y] as const),
      sector: Object.freeze([y, x] as const),
    })
  })
  return Object.freeze({
    sourceEntry,
    sha256: digest(bytes),
    sectors: Object.freeze(sectors),
  })
}
