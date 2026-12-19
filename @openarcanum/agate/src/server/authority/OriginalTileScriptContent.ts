// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalTileScript } from '@openarcanum/original-formats/maps/OriginalSector'
import {
  assertOriginalGroundSources,
  type OriginalGroundSources,
  type OriginalGroundScriptSector,
} from './OriginalGroundSources'

export interface OriginalTileScriptMap {
  readonly mapId: string
  readonly sourceIdentity: string
  readonly sectors: readonly OriginalGroundScriptSector[]
}
export type OriginalTileScriptLookup =
  | Readonly<{ covered: false }>
  | Readonly<{ covered: true; sector: OriginalGroundScriptSector; script: OriginalTileScript | null }>
export type OriginalSectorScriptLookup =
  | Readonly<{ covered: false }>
  | Readonly<{ covered: true; sector: OriginalGroundScriptSector; script: OriginalGroundScriptSector['sectorScript'] }>
export interface OriginalTileScriptContent {
  readonly profile: 'original-tile-script-content-v1'
  readonly version: 1
  readonly identity: string
  readonly summary: Readonly<{ maps: number; sectors: number; tileScripts: number; sectorScripts: number }>
  readonly maps: readonly OriginalTileScriptMap[]
  /** Runtime position [original y,original x]. Covered absence is explicit.
   * Raw node/header values grant neither invocation nor header writeback. */
  lookup(mapId: string, runtimeLocation: readonly [number, number]): OriginalTileScriptLookup
  /** Sector metadata lookup is independent of tile nodes and duplicates. */
  lookupSector(mapId: string, runtimeLocation: readonly [number, number]): OriginalSectorScriptLookup
  assertBindings(sources: OriginalGroundSources): void
}
interface SectorIndex {
  readonly sector: OriginalGroundScriptSector
  readonly tiles: Map<number, { first: OriginalTileScript; count: number }>
}
type Index = Map<string, Map<string, SectorIndex>>
interface Binding {
  readonly sourceIdentity: string
  readonly maps: readonly OriginalTileScriptMap[]
}
const captures = new WeakMap<object, Binding>()
const absent: Readonly<{ covered: false }> = Object.freeze({ covered: false })
const MAX_SECTORS = 16384,
  MAX_TILE_SCRIPTS = 1048576
const fail = (detail: string): never => {
  throw new Error(`Original tile scripts: ${detail}`)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function position(input: unknown): readonly [number, number] {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      Array.isArray(input) &&
      Object.getPrototypeOf(input) === Array.prototype,
    'plain runtime position required',
  )
  const length = Object.getOwnPropertyDescriptor(input, 'length')
  check(length?.value === 2 && Reflect.ownKeys(input).length === 3, 'exact runtime position required')
  const x = Object.getOwnPropertyDescriptor(input, '0'),
    y = Object.getOwnPropertyDescriptor(input, '1')
  check(x && Object.hasOwn(x, 'value') && y && Object.hasOwn(y, 'value'), 'runtime position data fields required')
  check(
    Number.isSafeInteger(x.value) &&
      x.value >= 0 &&
      x.value <= 0xffffffff &&
      Number.isSafeInteger(y.value) &&
      y.value >= 0 &&
      y.value <= 0xffffffff,
    'runtime position is outside source coordinate range',
  )
  return [x.value, y.value]
}
function locatedSector(
  index: Index,
  mapId: string,
  runtimeLocation: readonly [number, number],
): { sector: SectorIndex | undefined; runtimeX: number; runtimeY: number } {
  check(
    typeof mapId === 'string' && mapId.length > 0 && mapId.length <= 1024 && !mapId.includes('\0'),
    'bounded map identity required',
  )
  const [runtimeX, runtimeY] = position(runtimeLocation)
  return {
    sector: index.get(mapId)?.get(Math.floor(runtimeY / 64) + ',' + Math.floor(runtimeX / 64)),
    runtimeX,
    runtimeY,
  }
}
function bindings(content: OriginalTileScriptContent, sources: OriginalGroundSources): void {
  assertOriginalGroundSources(sources)
  const binding = captures.get(content)
  check(
    binding &&
      sources.identity === binding.sourceIdentity &&
      sources.maps.length === binding.maps.length &&
      sources.maps.every(
        (row, index) =>
          row.mapId === binding.maps[index].mapId &&
          row.proof.identity === binding.maps[index].sourceIdentity &&
          row.scriptSectors === binding.maps[index].sectors,
      ),
    'foreign source content',
  )
}
export function assertOriginalTileScriptContent(
  value: unknown,
  sources?: OriginalGroundSources,
): asserts value is OriginalTileScriptContent {
  check(value && typeof value === 'object' && !types.isProxy(value) && captures.has(value), 'unminted content')
  if (sources !== undefined) bindings(value as OriginalTileScriptContent, sources)
}
// Kept outside captureOriginalTileScriptContent so no returned closure's
// lexical environment contains the source proof or its admitted ECS world.
function capability(
  identity: string,
  summary: OriginalTileScriptContent['summary'],
  maps: readonly OriginalTileScriptMap[],
  index: Index,
  sourceIdentity: string,
): OriginalTileScriptContent {
  const content: OriginalTileScriptContent = Object.freeze({
    profile: 'original-tile-script-content-v1',
    version: 1,
    identity,
    summary,
    maps,
    lookup: (mapId: string, runtimeLocation: readonly [number, number]): OriginalTileScriptLookup => {
      const { sector, runtimeX, runtimeY } = locatedSector(index, mapId, runtimeLocation)
      if (!sector) return absent
      const tile = sector.tiles.get((runtimeX % 64) * 64 + (runtimeY % 64))
      check(!tile || tile.count === 1, 'reached duplicate tile-script location is unsupported')
      return Object.freeze({ covered: true, sector: sector.sector, script: tile?.first ?? null })
    },
    lookupSector: (mapId: string, runtimeLocation: readonly [number, number]): OriginalSectorScriptLookup => {
      const { sector } = locatedSector(index, mapId, runtimeLocation)
      return sector
        ? Object.freeze({ covered: true, sector: sector.sector, script: sector.sector.sectorScript })
        : absent
    },
    assertBindings: (value: OriginalGroundSources): void => bindings(content, value),
  })
  captures.set(content, { sourceIdentity, maps })
  return content
}

/** Byte-backed metadata, independent of ECS/world lifetime. Original SEC axes
 * are converted exactly once at lookup; source rows/spans remain unchanged.
 * This initial profile does not interpret nodeFlags, execute sector scripts,
 * select a script module, or provide mutable attachment state. */
export function captureOriginalTileScriptContent(sources: OriginalGroundSources): OriginalTileScriptContent {
  assertOriginalGroundSources(sources)
  const maps: OriginalTileScriptMap[] = [],
    index: Index = new Map()
  let sectors = 0,
    tileScripts = 0,
    sectorScripts = 0
  for (const source of sources.maps) {
    const bySector = new Map<string, SectorIndex>()
    for (const sector of source.scriptSectors) {
      check(++sectors <= MAX_SECTORS, 'sector census exceeds admission bound')
      const key = sector.sector.x + ',' + sector.sector.y
      check(!bySector.has(key), 'duplicate source sector')
      const tiles = new Map<number, { first: OriginalTileScript; count: number }>()
      for (const script of sector.tileScripts) {
        check(++tileScripts <= MAX_TILE_SCRIPTS, 'tile-script census exceeds admission bound')
        const previous = tiles.get(script.location)
        if (previous) previous.count++
        else tiles.set(script.location, { first: script, count: 1 })
      }
      if (sector.sectorScript !== null) sectorScripts++
      bySector.set(key, { sector, tiles })
    }
    maps.push(
      Object.freeze({ mapId: source.mapId, sourceIdentity: source.proof.identity, sectors: source.scriptSectors }),
    )
    index.set(source.mapId, bySector)
  }
  const frozenMaps = Object.freeze(maps),
    summary = Object.freeze({ maps: maps.length, sectors, tileScripts, sectorScripts })
  const profile = 'original-tile-script-content-v1' as const
  const identity = createHash('sha256')
    .update(
      JSON.stringify([
        profile,
        1,
        sources.identity,
        maps.map(row => [
          row.mapId,
          row.sourceIdentity,
          row.sectors.map(sector => [
            sector.sourceEntry,
            sector.sourceSha256,
            sector.sector.x,
            sector.sector.y,
            sector.sectionMarker,
          ]),
        ]),
      ]),
    )
    .digest('hex')
  return capability(identity, summary, frozenMaps, index, sources.identity)
}
