// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION, type AuthorityProtocolVersion } from '../shared/AuthorityProtocol'
export interface TownmapGeometry {
  readonly width: number
  readonly height: number
  readonly columns: number
  readonly rows: number
  readonly tileWidth: number
  readonly tileHeight: number
}
export interface TownmapCell {
  readonly index: number
  readonly assetPath: string
}
export interface TownmapNoteIcon {
  readonly index: number
  readonly assetPath: string
  readonly imageWidth: number
  readonly imageHeight: number
  readonly frame: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
}
export interface TownmapNote {
  readonly id: number
  readonly type: number
  readonly text: string
  readonly coords: readonly [number, number]
  readonly icon: TownmapNoteIcon
}
export interface TownmapView {
  readonly kind: 'townmap'
  readonly supported: boolean
  readonly identity: string | null
  readonly knownMaps: readonly { readonly id: number; readonly label: string }[]
  readonly selected: null | {
    readonly id: number
    readonly label: string
    readonly geometry: TownmapGeometry
    readonly cells: readonly TownmapCell[]
    readonly notes: readonly TownmapNote[]
    readonly currentCell?: number
  }
}
export interface TownmapInvalidation {
  readonly version: AuthorityProtocolVersion
  readonly actorId: string
  readonly epoch: number
  readonly revision: number
  readonly mapId: string
  readonly mapEpoch: number
}
export interface TownmapState {
  readonly open: boolean
  readonly status: 'pending' | 'ready' | 'stale' | 'rejected'
  readonly message: string
  readonly view: TownmapView | null
  readonly revision?: number
}
function fail(detail: string): never {
  throw new Error(`Invalid authoritative townmap ${detail}`)
}
export const townmapId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value !== 0 && value >= -0x80000000 && value <= 0x7fffffff
const integer = (value: unknown, low = 0, high = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high
const text = (value: unknown, maximum: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= maximum && !/[\x00-\x1f\x7f]/.test(value)
function record(
  value: unknown,
  keys: readonly string[],
  optional: readonly string[] = [],
): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    fail('plain record')
  const actual = Reflect.ownKeys(value)
  if (
    actual.length < keys.length ||
    actual.length > keys.length + optional.length ||
    actual.some(key => typeof key !== 'string' || ![...keys, ...optional].includes(key)) ||
    keys.some(key => !Object.hasOwn(value, key)) ||
    actual.some(key => !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'))
  )
    fail('exact data fields')
}
function array(value: unknown, maximum: number): asserts value is unknown[] {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > maximum ||
    Reflect.ownKeys(value).length !== value.length + 1 ||
    Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).some(
      field => !field || !Object.hasOwn(field, 'value'),
    )
  )
    fail('bounded dense array')
}
function assetPath(value: unknown): value is string {
  if (!text(value, 2048) || !value.startsWith('asset://') || !/\.bmp$/i.test(value)) return false
  try {
    const decoded = decodeURIComponent(value.slice(8)),
      url = new URL(value)
    return (
      url.protocol === 'asset:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.search &&
      !url.hash &&
      !/[\\:\x00-\x1f\x7f]/.test(decoded) &&
      decoded.split('/').every(part => !!part && part !== '.' && part !== '..')
    )
  } catch {
    return false
  }
}
// Public Interface constructor selectors; source artwork remains in the
// separate whole-MES/ART catalog. Note positions are already canvas pixels.
const noteIcons = [142, 144, 141, 143, 204, 205, 206, 814] as const
const cp1252 = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018,
  0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
])
function noteText(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 249 &&
    [...value].every(char => {
      const point = char.codePointAt(0)!
      return point > 0 && (point <= 0x7f || (point >= 0xa0 && point <= 0xff) || cp1252.has(point))
    })
  )
}
function readNoteIcon(value: unknown, type: number): TownmapNoteIcon {
  record(value, ['index', 'assetPath', 'imageWidth', 'imageHeight', 'frame'])
  if (
    !integer(value.index, 0, 0xfff) ||
    value.index !== noteIcons[type] ||
    typeof value.assetPath !== 'string' ||
    value.assetPath.length > 2048 ||
    !/^asset:\/\/Gfx\/2D\/TownmapNoteIcons\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(value.assetPath) ||
    !integer(value.imageWidth, 1, 4096) ||
    !integer(value.imageHeight, 1, 4096) ||
    value.imageWidth * value.imageHeight > 16 * 1024 * 1024
  )
    fail('note icon')
  const frame = value.frame
  record(frame, ['x', 'y', 'width', 'height'])
  if (
    !integer(frame.x, 0, value.imageWidth - 1) ||
    !integer(frame.y, 0, value.imageHeight - 1) ||
    !integer(frame.width, 1, value.imageWidth - frame.x) ||
    !integer(frame.height, 1, value.imageHeight - frame.y)
  )
    fail('note icon crop')
  return Object.freeze({
    index: value.index,
    assetPath: value.assetPath,
    imageWidth: value.imageWidth,
    imageHeight: value.imageHeight,
    frame: Object.freeze({ x: frame.x, y: frame.y, width: frame.width, height: frame.height }),
  })
}
function readNotes(value: unknown): readonly TownmapNote[] {
  array(value, 199)
  const seen = new Set<number>()
  return Object.freeze(
    value.map(row => {
      record(row, ['id', 'type', 'text', 'coords', 'icon'])
      if (
        !integer(row.id, -0x80000000, 0x7fffffff) ||
        seen.has(row.id) ||
        !integer(row.type, 0, 7) ||
        !noteText(row.text)
      )
        fail('note fields')
      seen.add(row.id)
      const coords = row.coords
      array(coords, 2)
      if (
        coords.length !== 2 ||
        !integer(coords[0], -0x80000000, 0x7fffffff) ||
        !integer(coords[1], -0x80000000, 0x7fffffff)
      )
        fail('note coordinates')
      return Object.freeze({
        id: row.id,
        type: row.type,
        text: row.text,
        coords: Object.freeze([coords[0], coords[1]] as const),
        icon: readNoteIcon(row.icon, row.type),
      })
    }),
  )
}
export function readTownmapView(input: unknown): TownmapView {
  record(input, ['kind', 'supported', 'identity', 'knownMaps', 'selected'])
  if (input.kind !== 'townmap' || typeof input.supported !== 'boolean') fail('view identity')
  array(input.knownMaps, 4096)
  const known = new Map<number, string>()
  const knownMaps = input.knownMaps.map(row => {
    record(row, ['id', 'label'])
    if (!townmapId(row.id) || !text(row.label, 256) || known.has(row.id)) fail('known map')
    known.set(row.id, row.label)
    return Object.freeze({ id: row.id, label: row.label })
  })
  if (!input.supported) {
    if (input.identity !== null || knownMaps.length || input.selected !== null) fail('unsupported view disclosure')
    return Object.freeze({
      kind: 'townmap',
      supported: false,
      identity: null,
      knownMaps: Object.freeze([]),
      selected: null,
    })
  }
  if (typeof input.identity !== 'string' || !/^[a-f0-9]{64}$/.test(input.identity)) fail('content identity')
  let selected: TownmapView['selected'] = null
  if (input.selected !== null) {
    const row = input.selected
    record(row, ['id', 'label', 'geometry', 'cells', 'notes'], ['currentCell'])
    if (!townmapId(row.id) || known.get(row.id) !== row.label) fail('undisclosed selected map')
    const g = row.geometry
    record(g, ['width', 'height', 'columns', 'rows', 'tileWidth', 'tileHeight'])
    if (
      !integer(g.width, 1, 1000000) ||
      !integer(g.height, 1, 1000000) ||
      !integer(g.columns, 1, 65536) ||
      !integer(g.rows, 1, 65536) ||
      g.columns * g.rows > 65536 ||
      !integer(g.tileWidth, 1, 1000000) ||
      !integer(g.tileHeight, 1, 1000000) ||
      g.columns * g.tileWidth > 1000000 ||
      g.rows * g.tileHeight > 1000000 ||
      Math.trunc(g.width / g.columns) / 4 !== g.tileWidth ||
      Math.trunc(g.height / g.rows) / 4 !== g.tileHeight
    )
      fail('raster geometry')
    const geometry: TownmapGeometry = Object.freeze({
      width: g.width,
      height: g.height,
      columns: g.columns,
      rows: g.rows,
      tileWidth: g.tileWidth,
      tileHeight: g.tileHeight,
    })
    array(row.cells, 65536)
    const seen = new Set<number>()
    const cells = row.cells
      .map(cell => {
        record(cell, ['index', 'assetPath'])
        if (
          !integer(cell.index, 0, geometry.columns * geometry.rows - 1) ||
          seen.has(cell.index) ||
          !assetPath(cell.assetPath)
        )
          fail('disclosed cell')
        seen.add(cell.index)
        return Object.freeze({ index: cell.index, assetPath: cell.assetPath })
      })
      .sort((a, b) => a.index - b.index)
    const notes = readNotes(row.notes)
    if (Object.hasOwn(row, 'currentCell') && !integer(row.currentCell, 0, geometry.columns * geometry.rows - 1))
      fail('current cell')
    selected = Object.freeze({
      id: row.id,
      label: row.label as string,
      geometry,
      cells: Object.freeze(cells),
      notes,
      ...(row.currentCell === undefined ? {} : { currentCell: row.currentCell as number }),
    })
  } else if (knownMaps.length) fail('known maps require a selected map')
  return Object.freeze({
    kind: 'townmap',
    supported: true,
    identity: input.identity,
    knownMaps: Object.freeze(knownMaps),
    selected,
  })
}
export function readTownmapInvalidation(input: unknown): TownmapInvalidation {
  record(input, ['version', 'actorId', 'epoch', 'revision', 'mapId', 'mapEpoch'])
  if (
    input.version !== AUTHORITY_PROTOCOL_VERSION ||
    !text(input.actorId, 1024) ||
    !integer(input.epoch, 1) ||
    !integer(input.revision) ||
    !text(input.mapId, 1024) ||
    !integer(input.mapEpoch, 1)
  )
    fail('invalidation')
  return Object.freeze({
    version: AUTHORITY_PROTOCOL_VERSION,
    actorId: input.actorId,
    epoch: input.epoch,
    revision: input.revision,
    mapId: input.mapId,
    mapEpoch: input.mapEpoch,
  })
}
