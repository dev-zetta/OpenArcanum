// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  assertOriginalItemBirthTerrain,
  assertOriginalItemBirthTerrains,
  loadOriginalItemBirthTerrains,
  ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS,
  type OriginalItemBirthTerrain,
  type OriginalItemBirthTerrainFile,
  type OriginalItemBirthTerrainSector,
} from './OriginalItemBirthTerrain'
import type { Position } from './AuthorityTypes'

export interface OriginalPositionTerrainDocument {
  readonly format: 'openarcanum-original-position-terrain'
  readonly version: 1
  readonly profile: 'original-sec-tile-metadata-v1'
  readonly sectors: readonly {
    readonly mapId: string
    readonly sector: OriginalItemBirthTerrainFile
    readonly tileNames: OriginalItemBirthTerrainFile
  }[]
}
/** Byte-backed complete-sector metadata. This catalog grants neither item
 * creation nor Dynamic, movement, water walking or presentation behavior. */
export interface OriginalPositionTerrainContent {
  readonly version: 1
  readonly profile: 'original-sec-tile-metadata-v1'
  readonly identity: string
  readonly sectors: readonly OriginalItemBirthTerrainSector[]
  terrainAt(mapId: string, location: readonly [number, number]): OriginalItemBirthTerrain
}
const contents = new WeakSet<object>()
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value)
    throw Object.assign(new Error(`Original position terrain: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_POSITION_TERRAIN',
    })
}
function record(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain declaration required',
  )
  check(
    Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const field = Object.getOwnPropertyDescriptor(value, name)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact declaration data fields required',
  )
}
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
function file(value: unknown): OriginalItemBirthTerrainFile {
  record(value, ['path', 'sha256', 'sourceEntry'])
  check(
    path(value.path) &&
      path(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid source file declaration',
  )
  return Object.freeze({ path: value.path, sha256: value.sha256, sourceEntry: value.sourceEntry })
}
function rows(value: unknown): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain sector array required',
  )
  const length = Object.getOwnPropertyDescriptor(value, 'length')!
  check(
    Object.hasOwn(length, 'value') &&
      Number.isSafeInteger(length.value) &&
      length.value > 0 &&
      length.value <= ORIGINAL_ITEM_BIRTH_TERRAIN_LIMITS.maxSectors,
    'bounded nonempty sector array required',
  )
  check(Reflect.ownKeys(value).length === length.value + 1, 'dense sector data array required')
  const result: unknown[] = []
  for (let index = 0; index < length.value; index++) {
    const entry = Object.getOwnPropertyDescriptor(value, String(index))
    check(entry && Object.hasOwn(entry, 'value'), 'sector data entries required')
    result.push(entry.value)
  }
  return result
}
export function assertOriginalPositionTerrainContent(value: unknown): asserts value is OriginalPositionTerrainContent {
  check(value && typeof value === 'object' && contents.has(value), 'uncaptured position terrain content')
}
export async function loadOriginalPositionTerrainContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalPositionTerrainContent | null> {
  if (value === null || value === undefined) return null
  record(value, ['format', 'version', 'profile', 'sectors'])
  check(
    value.format === 'openarcanum-original-position-terrain' &&
      value.version === 1 &&
      value.profile === 'original-sec-tile-metadata-v1',
    'invalid descriptor identity',
  )
  // Snapshot only own JSON data before source awaits; the reused intake never
  // receives caller accessors, sparse rows, serializers or mutable declarations.
  const sectors = rows(value.sectors).map(row => {
    record(row, ['mapId', 'sector', 'tileNames'])
    check(path(row.mapId) && !row.mapId.includes('/'), 'invalid map identity')
    return Object.freeze({ mapId: row.mapId, sector: file(row.sector), tileNames: file(row.tileNames) })
  })
  const catalog = await loadOriginalItemBirthTerrains(
    {
      format: 'openarcanum-original-item-birth-terrain',
      version: 2,
      profile: 'original-sec-tile-metadata-v1',
      sectors,
    },
    reader,
  )
  assertOriginalItemBirthTerrains(catalog)
  const identity = createHash('sha256')
    .update(JSON.stringify(['original-position-terrain-v1', 'original-sec-tile-metadata-v1', catalog.identity]))
    .digest('hex')
  const result: OriginalPositionTerrainContent = Object.freeze({
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    identity,
    sectors: catalog.sectors,
    terrainAt(mapId: string, location: readonly [number, number]) {
      const terrain = catalog.terrainAt(mapId, location as Position)
      assertOriginalItemBirthTerrain(terrain)
      return terrain
    },
  })
  contents.add(result)
  return result
}
