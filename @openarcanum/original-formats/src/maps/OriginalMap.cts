// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'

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
  opaquePadding4: number
  originalWidthTiles: number
  originalHeightTiles: number
  width: number
  height: number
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
