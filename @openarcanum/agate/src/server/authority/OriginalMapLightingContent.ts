// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import type { AuthorityMap } from './AuthorityTypes'
import type { OriginalObjectLightAmbient } from '../../shared/render/OriginalObjectLightState'
import { assertOriginalGroundSources, type OriginalGroundSources } from './OriginalGroundSources'

interface SourceFile {
  readonly path: string
  readonly sha256: string
  readonly sourceEntry: string
}
export interface OriginalMapLightingDocument {
  readonly format: 'openarcanum-original-map-lighting'
  readonly version: 1
  readonly profile: 'native-hourly-map-lighting-v1'
  readonly registry: SourceFile
  readonly schemes: readonly Readonly<{ id: number; source: SourceFile }>[]
  readonly maps: readonly Readonly<{ mapId: string; mapInfo: SourceFile }>[]
}
export interface OriginalMapLightingContent {
  readonly identity: string
  /** Exact captured world and genuine source capability; no actor/light grant. */
  assertWorld(maps: ReadonlyMap<string, AuthorityMap>, sources: OriginalGroundSources): void
  /** Runtime sector axes, after the single original [y,x] transposition.
   * This is pure selection, not a native event13 timer or clock owner. */
  colors(mapId: string, sector: readonly [number, number], hour: number): OriginalObjectLightAmbient
}
const admitted = new WeakSet<object>(),
  decoder = new TextDecoder('windows-1252')
const digest = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const integer = (value: unknown, min = 0, max = 0x7fffffff): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
const safe = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part.trim() === part && part !== '.' && part !== '..')
function fail(detail: string): never {
  throw Object.assign(new Error(`Original map lighting: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_MAP_LIGHTING' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: object, key: PropertyKey): unknown {
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own declaration data required')
  return d.value
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain declaration required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)),
    'exact declaration fields required',
  )
  for (const key of keys) data(value, key)
}
function array(value: unknown, max: number): readonly unknown[] {
  check(
    Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype,
    'plain declaration array required',
  )
  const length = data(value, 'length')
  check(
    integer(length, 0, max) && Reflect.ownKeys(value).length === length + 1,
    'bounded dense declaration array required',
  )
  return Array.from({ length }, (_, i) => data(value, String(i)))
}
function file(value: unknown): SourceFile {
  exact(value, ['path', 'sha256', 'sourceEntry'])
  check(
    safe(value.path) &&
      safe(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'bounded source reference required',
  )
  return Object.freeze({ path: value.path, sha256: value.sha256, sourceEntry: value.sourceEntry })
}
const byteLength = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!.get!
const byteOffset = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteOffset')!.get!
const backing = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'buffer')!.get!
function bytes(value: unknown): Buffer {
  check(value instanceof Uint8Array && !types.isProxy(value), 'source bytes required')
  const length = byteLength.call(value) as number
  check(length > 0 && length <= 65536, 'source must contain1..65536 bytes')
  return Buffer.from(Buffer.from(backing.call(value) as ArrayBuffer, byteOffset.call(value) as number, length))
}
function messages(input: Uint8Array): ReadonlyMap<number, string> {
  const rows = parseOriginalMes(bytes(input))
  check(rows.size > 0 && rows.size <= 1024, 'bounded nonempty MES table required')
  return new Map([...rows].map(([id, text]) => [id, text.trim()]))
}

/** Native004115D0 consumes explicit LightScheme lines. Requiring exactly one
 * positive declaration is modern strict admission, never an absent-file default. */
export function parseOriginalLightingMapInfo(input: Uint8Array): number {
  const rows = [
    ...decoder.decode(bytes(input)).matchAll(/(?:^|[\r\n])\s*LightScheme\s*:\s*([+-]?\d+)\s*(?=[\r\n]|$)/gi),
  ]
  check(rows.length === 1 && integer(Number(rows[0]![1]), 1), 'one positive explicit map LightScheme required')
  return Number(rows[0]![1])
}
/** Original004A8060: source outdoor RGB first, indoor RGB second. Every empty
 * run uses six signed-IDIV steps computed once, followed by repeated addition.
 * Explicit0/23 and all24 records avoid the native uninitialized edge cases. */
export function parseOriginalLightingScheme(input: Uint8Array): readonly OriginalObjectLightAmbient[] {
  const rows = messages(input)
  check(
    rows.size === 24 && Array.from({ length: 24 }, (_, i) => rows.has(i)).every(Boolean) && rows.get(0) && rows.get(23),
    'all24 hours with explicit0/23 required',
  )
  const values: (number[] | null)[] = Array.from({ length: 24 }, (_, i) => {
    const text = rows.get(i)!
    if (!text) return null
    const tokens = text.split(',')
    check(
      tokens.length === 6 && tokens.every(token => /^\s*[+-]?\d+\s*$/.test(token)),
      'six integer RGB components required',
    )
    const colors = tokens.map(Number)
    check(
      colors.every(n => integer(n, 0, 255)),
      'RGB bytes required',
    )
    return colors
  })
  let previous = 0
  for (let hour = 1; hour < 24; hour++)
    if (values[hour]) {
      if (hour > previous + 1) {
        const start = values[previous]!,
          end = values[hour]!,
          steps = start.map((v, i) => Math.trunc((end[i]! - v) / (hour - previous)))
        for (let at = previous + 1; at < hour; at++) values[at] = start.map((v, i) => v + steps[i]! * (at - previous))
      }
      previous = hour
    }
  const rgb = (row: number[], offset: number) => row[offset]! * 65536 + row[offset + 1]! * 256 + row[offset + 2]!
  return Object.freeze(values.map(row => Object.freeze({ indoor: rgb(row!, 3), outdoor: rgb(row!, 0) })))
}
interface WorldRow {
  readonly id: string
  readonly map: WeakRef<AuthorityMap>
  readonly manager: WeakRef<object>
  readonly region: string
}
interface State {
  readonly identity: string
  readonly maps: WeakRef<ReadonlyMap<string, AuthorityMap>>
  readonly sources: WeakRef<OriginalGroundSources>
  readonly rows: readonly WorldRow[]
  readonly defaults: ReadonlyMap<string, number>
  readonly sectors: ReadonlyMap<string, ReadonlyMap<string, number>>
  readonly schemes: ReadonlyMap<number, readonly OriginalObjectLightAmbient[]>
}
const mapSize = Object.getOwnPropertyDescriptor(Map.prototype, 'size')!.get!
function regionOf(map: AuthorityMap): string {
  const region = data(map, 'loadedSectorRegion')
  exact(region, ['x', 'y', 'width', 'height'])
  check(
    integer(region.x) && integer(region.y) && integer(region.width, 1, 4096) && integer(region.height, 1, 4096),
    'bounded loaded sector region required',
  )
  return JSON.stringify([region.x, region.y, region.width, region.height])
}
function assertBinding(state: State, maps: ReadonlyMap<string, AuthorityMap>, sources: OriginalGroundSources): void {
  check(maps === state.maps.deref() && sources === state.sources.deref(), 'foreign or retired world binding')
  assertOriginalGroundSources(sources)
  check(mapSize.call(maps) === state.rows.length, 'captured map registry changed')
  for (const row of state.rows) {
    const map = row.map.deref()
    check(
      map &&
        Map.prototype.get.call(maps, row.id) === map &&
        map.id === row.id &&
        map.entityManager === row.manager.deref() &&
        regionOf(map) === row.region,
      'captured map allocation or geometry changed',
    )
  }
}
function makeContent(state: State): OriginalMapLightingContent {
  const content: OriginalMapLightingContent = Object.freeze({
    identity: state.identity,
    assertWorld(maps: ReadonlyMap<string, AuthorityMap>, sources: OriginalGroundSources) {
      assertOriginalMapLightingContent(this)
      check(this === content, 'foreign content receiver')
      assertBinding(state, maps, sources)
    },
    colors(mapId: string, sector: readonly [number, number], hour: number) {
      assertOriginalMapLightingContent(this)
      check(this === content, 'foreign content receiver')
      const maps = state.maps.deref(),
        sources = state.sources.deref()
      check(maps && sources, 'retired source world')
      assertBinding(state, maps, sources)
      const pair = array(sector, 2)
      check(
        typeof mapId === 'string' && pair.length === 2 && pair.every(n => integer(n)) && integer(hour, 0, 23),
        'current map/sector/hour required',
      )
      const selected = state.sectors.get(mapId)?.get(JSON.stringify(pair))
      check(selected !== undefined, 'sector is outside the captured source closure')
      const scheme = selected === 0 ? state.defaults.get(mapId) : selected,
        result = scheme === undefined ? undefined : state.schemes.get(scheme)?.[hour]
      check(result, 'selected native scheme is unavailable')
      return result
    },
  })
  admitted.add(content)
  return content
}
export function assertOriginalMapLightingContent(value: unknown): asserts value is OriginalMapLightingContent {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && admitted.has(value),
    'unminted map lighting content',
  )
}
/** Immutable source facts bound once to the actual full map registry and the
 * genuine compact SEC metadata capability. No Map.lighting mutation/fallback,
 * clock, live node grant, or source/native event scheduler is created here. */
export async function loadOriginalMapLightingContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  binding: { maps: ReadonlyMap<string, AuthorityMap>; sources: OriginalGroundSources },
): Promise<OriginalMapLightingContent | null> {
  if (value === null || value === undefined) return null
  exact(value, ['format', 'version', 'profile', 'registry', 'schemes', 'maps'])
  check(
    value.format === 'openarcanum-original-map-lighting' &&
      value.version === 1 &&
      value.profile === 'native-hourly-map-lighting-v1',
    'invalid content profile',
  )
  assertOriginalGroundSources(binding.sources)
  check(
    binding.maps instanceof Map && !types.isProxy(binding.maps) && binding.maps.size > 0 && binding.maps.size <= 32,
    'canonical bounded map registry required',
  )
  const rows: WorldRow[] = [...binding.maps].map(([id, map]) => {
      check(
        safe(id) && !id.includes('/') && map.id === id && map.entityManager && typeof map.entityManager === 'object',
        'canonical map identity required',
      )
      return Object.freeze({
        id,
        map: new WeakRef(map),
        manager: new WeakRef(map.entityManager),
        region: regionOf(map),
      })
    }),
    sectors = new Map<string, ReadonlyMap<string, number>>(),
    defaults = new Map<string, number>(),
    wanted = new Set<number>(),
    refs: SourceFile[] = []
  check(
    binding.sources.maps.length === rows.length && binding.sources.maps.every(source => binding.maps.has(source.mapId)),
    'complete GroundSources map join required',
  )
  for (const map of binding.sources.maps) {
    const region = map.proof.census.loadedSectorRegion,
      cells = new Map<string, number>()
    check(
      map.scriptSectors.length > 0 &&
        map.scriptSectors.length <= 4096 &&
        map.scriptSectors.length === region.width * region.height &&
        regionOf(Map.prototype.get.call(binding.maps, map.mapId) as AuthorityMap) ===
          JSON.stringify([region.x, region.y, region.width, region.height]),
      'complete source sector metadata and loaded geometry join required',
    )
    for (const sector of map.scriptSectors) {
      check(
        sector.metadata && integer(sector.metadata.lightScheme),
        'explicit native sector lighting metadata required',
      )
      const coordinate = [sector.sector.y, sector.sector.x],
        key = JSON.stringify(coordinate)
      check(
        !cells.has(key) &&
          coordinate[0]! >= region.x &&
          coordinate[0]! < region.x + region.width &&
          coordinate[1]! >= region.y &&
          coordinate[1]! < region.y + region.height,
        'source sector axes/coverage differ',
      )
      cells.set(key, sector.metadata.lightScheme)
      if (sector.metadata.lightScheme !== 0) wanted.add(sector.metadata.lightScheme)
    }
    sectors.set(map.mapId, cells)
  }
  const registryRef = file(value.registry)
  check(
    /(?:^|\/)rules\/lighting schemes\.mes$/i.test(registryRef.sourceEntry),
    'original lighting registry source required',
  )
  const read = async (ref: SourceFile): Promise<Buffer> => {
      const raw = await reader.readBytes(ref.path)
      check(raw, `missing source: ${ref.path}`)
      const payload = bytes(raw)
      check(digest(payload) === ref.sha256, `source hash differs: ${ref.path}`)
      refs.push(ref)
      return payload
    },
    registry = messages(await read(registryRef)),
    names = new Map<number, string>()
  check(registry.get(0) === '<map default>' && registry.has(1), 'native registry default markers required')
  for (const [id, name] of registry)
    if (id !== 0) {
      check(
        name.length > 0 && name.length <= 255 && !/[\\/:\x00-\x1f\x7f]/.test(name),
        'safe native scheme basename required',
      )
      names.set(id, name)
    }
  const declarations = array(value.maps, 32)
  check(declarations.length === rows.length, 'complete mapinfo declaration required')
  for (const row of declarations) {
    exact(row, ['mapId', 'mapInfo'])
    check(
      typeof row.mapId === 'string' && sectors.has(row.mapId) && !defaults.has(row.mapId),
      'foreign/duplicate mapinfo declaration',
    )
    const ref = file(row.mapInfo)
    check(
      ref.sourceEntry.toLowerCase().endsWith(`/maps/${row.mapId}/mapinfo.txt`.toLowerCase()) ||
        ref.sourceEntry.toLowerCase() === `maps/${row.mapId}/mapinfo.txt`.toLowerCase(),
      'mapinfo source map differs',
    )
    const scheme = parseOriginalLightingMapInfo(await read(ref))
    check(names.has(scheme), 'map default scheme is absent from native registry')
    defaults.set(row.mapId, scheme)
    wanted.add(scheme)
  }
  const schemes = new Map<number, readonly OriginalObjectLightAmbient[]>()
  for (const row of array(value.schemes, 1024)) {
    exact(row, ['id', 'source'])
    check(
      integer(row.id, 1) && names.has(row.id) && wanted.has(row.id) && !schemes.has(row.id),
      'unexpected/duplicate selected scheme declaration',
    )
    const ref = file(row.source)
    check(
      ref.sourceEntry.toLowerCase().endsWith(`/rules/${names.get(row.id)}.mes`.toLowerCase()) ||
        ref.sourceEntry.toLowerCase() === `rules/${names.get(row.id)}.mes`.toLowerCase(),
      'scheme source name differs from registry',
    )
    schemes.set(row.id, parseOriginalLightingScheme(await read(ref)))
  }
  check(schemes.size === wanted.size && [...wanted].every(id => schemes.has(id)), 'all reached source schemes required')
  const state: State = {
    identity: digest(
      JSON.stringify([
        'native-hourly-map-lighting-v1',
        binding.sources.identity,
        refs.map(ref => [ref.sourceEntry, ref.sha256]).sort(),
        [...defaults].sort(),
        [...sectors].map(([id, cells]) => [id, [...cells].sort()]).sort(),
      ]),
    ),
    maps: new WeakRef(binding.maps),
    sources: new WeakRef(binding.sources),
    rows: Object.freeze(rows),
    defaults,
    sectors,
    schemes,
  }
  assertBinding(state, binding.maps, binding.sources)
  return makeContent(state)
}
