// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  parseOriginalJumpPoints,
  parseOriginalMapList,
  type OriginalJumpPoint,
  type OriginalMapList,
} from '@openarcanum/original-formats/maps/OriginalMap'
import type { OriginalSourceSpan } from '@openarcanum/original-formats/maps/OriginalObject'

export interface OriginalJumpPointFile {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalJumpPointDocument {
  readonly format: 'openarcanum-original-jump-points'
  readonly version: 1
  readonly profile: 'native-map-jmp-v1'
  readonly mapList: OriginalJumpPointFile
  readonly maps: readonly {
    readonly mapId: string
    readonly mapListKey: number
    readonly jumps: OriginalJumpPointFile
  }[]
}
export interface OriginalJumpPointRecord extends Readonly<OriginalJumpPoint> {
  readonly source: OriginalSourceSpan
}
export interface OriginalJumpPointMap {
  /** Modern loaded-map identity; it need not equal the native directory name. */
  readonly mapId: string
  readonly mapListKey: number
  readonly runtimeMapId: number
  readonly name: string
  readonly source: OriginalJumpPointFile
  readonly points: readonly OriginalJumpPointRecord[]
}
export type OriginalJumpPointLookup =
  | Readonly<{ covered: false }>
  | Readonly<{ covered: true; map: OriginalJumpPointMap; point: OriginalJumpPointRecord | null }>
/** Source metadata only. Native destination -1 means CURRENTMAP; other numeric
 * destinations are retained even when not declared as loaded modern maps.
 * Neither flags nor a lookup result grants travel or loaded geometry. */
export interface OriginalJumpPointContent {
  readonly version: 1
  readonly profile: 'native-map-jmp-v1'
  readonly identity: string
  readonly registry: Readonly<OriginalMapList>
  readonly maps: readonly OriginalJumpPointMap[]
  readonly summary: Readonly<{ maps: number; registryMaps: number; points: number }>
  map(mapId: string): OriginalJumpPointMap | null
  lookup(mapId: string, runtimeLocation: readonly [number, number]): OriginalJumpPointLookup
}
export const ORIGINAL_JUMP_POINT_LIMITS = Object.freeze({
  maxMaps: 200,
  maxPointsPerMap: 65536,
  maxTotalPoints: 262144,
  maxMapListBytes: 2 * 1024 * 1024,
  maxJumpBytes: 4 + 65536 * 32,
  maxTotalBytes: 64 * 1024 * 1024,
})
const contents = new WeakSet<object>()
const absent: Readonly<{ covered: false }> = Object.freeze({ covered: false })
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original jump points: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_JUMP_POINT_CONTENT',
    })
}
function record(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own declaration required',
  )
  check(
    Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const field = Object.getOwnPropertyDescriptor(value, name)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact own data fields required',
  )
}
function array(value: unknown, maximum: number, minimum = 0): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain data array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  check(
    Number.isSafeInteger(length) &&
      length >= minimum &&
      length <= maximum &&
      Reflect.ownKeys(value).length === length + 1,
    'bounded dense array required',
  )
  return Array.from({ length }, (_, index) => {
    const entry = Object.getOwnPropertyDescriptor(value, String(index))
    check(entry && Object.hasOwn(entry, 'value'), 'array data entries required')
    return entry.value
  })
}
function safePath(value: unknown): value is string {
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
  check(safePath(value) && !value.includes('/'), 'invalid modern map identity')
}
function file(value: unknown): OriginalJumpPointFile {
  record(value, ['path', 'sourceEntry', 'sha256'])
  check(
    safePath(value.path) &&
      safePath(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid source file',
  )
  return Object.freeze({ path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 })
}
function point(value: unknown): readonly [number, number] {
  const coordinates = array(value, 2)
  check(
    coordinates.length === 2 &&
      coordinates.every(
        value => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
      ),
    'runtime DWORD coordinate pair required',
  )
  return coordinates as readonly [number, number]
}
function bytes(value: unknown, maximum: number): Buffer {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && value instanceof Uint8Array,
    'nonproxy source bytes required',
  )
  const prototype = Object.getPrototypeOf(Uint8Array.prototype)
  const buffer = Object.getOwnPropertyDescriptor(prototype, 'buffer')!.get!.call(value) as ArrayBufferLike
  const length = Object.getOwnPropertyDescriptor(prototype, 'byteLength')!.get!.call(value) as number
  const offset = Object.getOwnPropertyDescriptor(prototype, 'byteOffset')!.get!.call(value) as number
  check(buffer instanceof ArrayBuffer && length <= maximum, 'bounded nonshared source bytes required')
  return Buffer.from(new Uint8Array(buffer, offset, length))
}
const hash = (value: Uint8Array): string => createHash('sha256').update(value).digest('hex')
function suffix(sourceEntry: string, expected: string): void {
  const actual = sourceEntry.toLowerCase(),
    name = expected.toLowerCase()
  check(actual === name || actual.endsWith('/' + name), 'source entry differs from native filename')
}
export function assertOriginalJumpPointContent(value: unknown): asserts value is OriginalJumpPointContent {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && contents.has(value),
    'unminted jump-point content',
  )
}
function capability(
  identity: string,
  registry: OriginalMapList,
  maps: readonly OriginalJumpPointMap[],
): OriginalJumpPointContent {
  const byId = new Map(maps.map(map => [map.mapId, map]))
  const locations = new Map<string, Map<string, OriginalJumpPointRecord>>()
  for (const map of maps) {
    const index = new Map<string, OriginalJumpPointRecord>()
    for (const point of map.points) {
      const key = point.location[0] + ',' + point.location[1]
      if (!index.has(key)) index.set(key, point)
    }
    locations.set(map.mapId, index)
  }
  const result: OriginalJumpPointContent = Object.freeze({
    version: 1,
    profile: 'native-map-jmp-v1',
    identity,
    registry,
    maps,
    summary: Object.freeze({
      maps: maps.length,
      registryMaps: registry.maps.length,
      points: maps.reduce((count, map) => count + map.points.length, 0),
    }),
    map(id: string): OriginalJumpPointMap | null {
      mapId(id)
      return byId.get(id) ?? null
    },
    lookup(id: string, location: readonly [number, number]): OriginalJumpPointLookup {
      mapId(id)
      const [x, y] = point(location),
        map = byId.get(id)
      return map ? Object.freeze({ covered: true, map, point: locations.get(id)!.get(x + ',' + y) ?? null }) : absent
    },
  })
  contents.add(result)
  return result
}

/** Hash-pinned, complete map.jmp suppliers for explicitly declared maps. The
 * parser's count/EOF limits and this aggregate budget are modern admission.
 * Native004E3450 chooses the first matching source LOCATION without inspecting
 * row flags/padding; native004101D0 passes the destination with request flags0.
 * This catalog does not resolve loaded geometry or execute either path. */
export async function loadOriginalJumpPointContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalJumpPointContent | null> {
  if (value === null || value === undefined) return null
  record(value, ['format', 'version', 'profile', 'mapList', 'maps'])
  check(
    value.format === 'openarcanum-original-jump-points' && value.version === 1 && value.profile === 'native-map-jmp-v1',
    'invalid descriptor identity',
  )
  const mapList = file(value.mapList)
  suffix(mapList.sourceEntry, 'rules/maplist.mes')
  // Snapshot only own scalar declarations before the first source await.
  const declarations = array(value.maps, ORIGINAL_JUMP_POINT_LIMITS.maxMaps, 1).map(row => {
    record(row, ['mapId', 'mapListKey', 'jumps'])
    mapId(row.mapId)
    check(
      typeof row.mapListKey === 'number' &&
        Number.isSafeInteger(row.mapListKey) &&
        row.mapListKey >= 5000 &&
        row.mapListKey < 5200,
      'native MapList key required',
    )
    return Object.freeze({ mapId: row.mapId, mapListKey: row.mapListKey, jumps: file(row.jumps) })
  })
  check(
    new Set(declarations.map(row => row.mapId)).size === declarations.length &&
      new Set(declarations.map(row => row.mapListKey)).size === declarations.length,
    'duplicate modern or native map declaration',
  )
  let totalBytes = 0,
    totalPoints = 0
  const read = async (source: OriginalJumpPointFile, maximum: number): Promise<Buffer> => {
    const input = await reader.readBytes(source.path)
    check(input !== undefined, 'missing source file ' + source.path)
    const raw = bytes(input, maximum)
    totalBytes += raw.length
    check(totalBytes <= ORIGINAL_JUMP_POINT_LIMITS.maxTotalBytes, 'source byte budget exceeded')
    check(hash(raw) === source.sha256, 'source hash differs ' + source.path)
    return raw
  }
  const registry = parseOriginalMapList(
    await read(mapList, ORIGINAL_JUMP_POINT_LIMITS.maxMapListBytes),
    mapList.sourceEntry,
  )
  const maps: OriginalJumpPointMap[] = []
  for (const declaration of declarations) {
    const definition = registry.maps.find(map => map.registryKey === declaration.mapListKey)
    check(
      definition && definition.runtimeMapId === declaration.mapListKey - 4999,
      'declared key is absent from MapList',
    )
    suffix(declaration.jumps.sourceEntry, 'maps/' + definition.name + '/map.jmp')
    const parsed = parseOriginalJumpPoints(
      await read(declaration.jumps, ORIGINAL_JUMP_POINT_LIMITS.maxJumpBytes),
      declaration.jumps.sourceEntry,
    )
    totalPoints += parsed.points.length
    check(totalPoints <= ORIGINAL_JUMP_POINT_LIMITS.maxTotalPoints, 'aggregate point budget exceeded')
    const points = Object.freeze(
      parsed.points.map(point =>
        Object.freeze({ ...point, source: Object.freeze({ offset: point.sourceOffset, length: 32 }) }),
      ),
    )
    maps.push(
      Object.freeze({
        mapId: declaration.mapId,
        mapListKey: declaration.mapListKey,
        runtimeMapId: definition.runtimeMapId,
        name: definition.name,
        source: declaration.jumps,
        points,
      }),
    )
  }
  const identity = hash(Buffer.from(JSON.stringify(['native-map-jmp-v1', 1, mapList, declarations])))
  return capability(identity, registry, Object.freeze(maps))
}
