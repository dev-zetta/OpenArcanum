// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import type Scene from './Scene'
import type GameMap from './Map'
import type GameWorld from '../shared/GameWorld'
import type { RoofData, RoofSector } from './RenderTypes'
import {
  OriginalRoofOcclusion,
  parseOriginalRoofOcclusionProfile,
  originalRoofPiece,
  originalRoofShadeCorners,
  type OriginalRoofOcclusionProfile,
} from '../shared/render/OriginalRoofOcclusion'

const DESCRIPTOR = 'rules/OriginalRoofOcclusion.json',
  MAX_SECTORS = 256
const SHA = /^[0-9a-f]{64}$/
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
function invalid(detail: string): never {
  throw new Error(`Invalid original roof occlusion ${detail}`)
}
function object(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key))
  )
}
function safePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    value.trim() === value &&
    !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
    value.split('/').every(part => part && part !== '.' && part !== '..')
  )
}
function uint(value: unknown, maximum = 0xffffffff): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
}
function copyBytes(value: unknown, maximum: number): Uint8Array {
  try {
    const prototype = Object.getPrototypeOf(Uint8Array.prototype)
    if (Object.getOwnPropertyDescriptor(prototype, Symbol.toStringTag)!.get!.call(value) !== 'Uint8Array')
      return invalid('byte supplier')
    const length = Object.getOwnPropertyDescriptor(prototype, 'byteLength')!.get!.call(value) as number
    if (length > maximum) return invalid('file bound')
    const result = new Uint8Array(length)
    Uint8Array.prototype.set.call(result, value as Uint8Array)
    return result
  } catch {
    return invalid('byte supplier')
  }
}
function reference(value: unknown, source = false): value is { path: string; sha256: string; sourceEntry?: string } {
  return (
    object(value, source ? ['path', 'sha256', 'sourceEntry'] : ['path', 'sha256']) &&
    safePath(value.path) &&
    typeof value.sha256 === 'string' &&
    SHA.test(value.sha256) &&
    (!source || safePath(value.sourceEntry))
  )
}
interface SourceSector {
  readonly x: number
  readonly y: number
  readonly runtimeX: number
  readonly runtimeY: number
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly emptyMarker: 0 | 1
  readonly aids: readonly number[] | null
  readonly ground: readonly number[]
  readonly resources: readonly (string | null)[]
}
export interface RoofOcclusionContent {
  readonly identity: string
  readonly profile: OriginalRoofOcclusionProfile
  readonly maps: readonly { readonly mapId: string; readonly sectors: number; readonly cells: number }[]
}
// The public catalog is a scalar summary. A ReadonlyMap annotation would leave
// the actual source maps mutable to callers holding the branded content.
const contents = new WeakMap<object, ReadonlyMap<string, ReadonlyMap<string, SourceSector>>>()
type Reader = { loadFile(path: string): Promise<string | Uint8Array | null> }

/** Optional visual profile. Complete source SEC bytes are reparsed; converted
 * roof grids are joined without re-encoding AIDs or rewriting source assets. */
export async function loadRoofOcclusionContent(reader: Reader): Promise<RoofOcclusionContent | null> {
  const read = reader.loadFile.bind(reader),
    first = await read(DESCRIPTOR)
  if (first === null) return null
  let retainedBytes = 0
  const raw = async (path: string, maximum: number, supplied?: string | Uint8Array): Promise<Uint8Array> => {
    const value = supplied ?? (await read(path))
    if (value === null) return invalid(`missing file ${path}`)
    const result = typeof value === 'string' ? new TextEncoder().encode(value) : copyBytes(value, maximum)
    if (result.length > maximum) return invalid('file bound')
    retainedBytes += result.length
    if (retainedBytes > 64 * 1024 * 1024) invalid('64 MiB retained source bound')
    return result
  }
  const parse = (bytes: Uint8Array): unknown => {
    try {
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    } catch {
      return invalid('JSON')
    }
  }
  const descriptorBytes = await raw(DESCRIPTOR, 16384, first),
    descriptor = parse(descriptorBytes)
  if (
    !object(descriptor, ['format', 'version', 'profile', 'mode', 'coverage', 'shade', 'sectors']) ||
    descriptor.format !== 'openarcanum-original-roof-occlusion' ||
    descriptor.version !== 1 ||
    descriptor.profile !== 'native-roof-occlusion-v1' ||
    descriptor.mode !== 'constant-alpha' ||
    !reference(descriptor.coverage) ||
    !reference(descriptor.shade, true) ||
    !reference(descriptor.sectors)
  )
    invalid('descriptor')
  const readReference = async (ref: { path: string; sha256: string }, maximum: number) => {
    const value = await raw(ref.path, maximum)
    if (hash(value) !== ref.sha256) invalid(`source hash ${ref.path}`)
    return value
  }
  const coverage = await readReference(descriptor.coverage, 208)
  if (coverage.length !== 208) invalid('coverage length')
  if (!/(?:^|\/)art\/roof\/roofshade\.mes$/i.test(descriptor.shade.sourceEntry!)) invalid('shade source identity')
  const shadeBytes = await readReference(descriptor.shade, 4 * 1024 * 1024)
  const shadeText = new TextDecoder('windows-1252').decode(shadeBytes).replace(/\/\/[^\r\n]*/g, '')
  const shades = new Map<number, number>()
  for (const row of shadeText.matchAll(/\{\s*(\d+)\s*\}\s*\{\s*([+-]?\d+)\s*\}/g)) {
    const key = Number(row[1]),
      value = Number(row[2])
    if (shades.has(key) || !uint(value, 255)) invalid('shade entries')
    shades.set(key, value)
  }
  if (![0, 1, 2].every(key => shades.has(key))) invalid('required shade entries')
  const profile = parseOriginalRoofOcclusionProfile(coverage, {
    full: shades.get(0)!,
    partial: shades.get(1)!,
    transparent: shades.get(2)!,
  })
  const sidecar = parse(await readReference(descriptor.sectors, 4 * 1024 * 1024))
  if (
    !object(sidecar, ['format', 'version', 'maps']) ||
    sidecar.format !== 'openarcanum-original-roof-sectors' ||
    sidecar.version !== 1 ||
    !Array.isArray(sidecar.maps) ||
    sidecar.maps.length > 200
  )
    invalid('sector catalog')
  const maps = new Map<string, ReadonlyMap<string, SourceSector>>()
  let count = 0
  for (const map of sidecar.maps) {
    if (
      !object(map, ['mapId', 'sectors']) ||
      typeof map.mapId !== 'string' ||
      !safePath(map.mapId) ||
      map.mapId.includes('/') ||
      maps.has(map.mapId) ||
      !Array.isArray(map.sectors)
    )
      invalid('map catalog')
    const sectors = new Map<string, SourceSector>()
    for (const row of map.sectors) {
      if (
        ++count > MAX_SECTORS ||
        !object(row, ['path', 'sourceEntry', 'sha256', 'runtimeSector', 'convertedRoofPath', 'convertedRoofSha256']) ||
        !safePath(row.path) ||
        !safePath(row.sourceEntry) ||
        typeof row.sha256 !== 'string' ||
        !SHA.test(row.sha256) ||
        !Array.isArray(row.runtimeSector) ||
        row.runtimeSector.length !== 2 ||
        !row.runtimeSector.every(value => uint(value, 0x3ffffff)) ||
        !safePath(row.convertedRoofPath) ||
        typeof row.convertedRoofSha256 !== 'string' ||
        !SHA.test(row.convertedRoofSha256)
      )
        invalid('sector reference')
      const source = parseOriginalSector(
        await readReference({ path: row.path, sha256: row.sha256 }, 8 * 1024 * 1024),
        row.sourceEntry,
      )
      const [rx, ry] = row.runtimeSector as number[],
        key = `${rx},${ry}`
      if (
        rx !== source.sector.y ||
        ry !== source.sector.x ||
        sectors.has(key) ||
        row.convertedRoofPath !== `${map.mapId}/Sector/${rx}/${ry}/Sector.json`
      )
        invalid('sector axis/path identity')
      const converted = parse(
        await readReference({ path: row.convertedRoofPath, sha256: row.convertedRoofSha256 }, 8 * 1024 * 1024),
      )
      if (!converted || typeof converted !== 'object') invalid('converted sector')
      const doc = converted as Record<string, unknown>,
        grid = doc.roofs ?? doc.roof
      if (!Array.isArray(grid) || grid.length !== 16 || !grid.every(row => Array.isArray(row) && row.length === 16))
        invalid('converted roof grid')
      const resources: (string | null)[] = []
      for (let ordinal = 0; ordinal < 256; ordinal++) {
        const aid = source.roof.aids?.[ordinal] ?? 0xffffffff,
          cell = grid[ordinal >>> 4][ordinal & 15]
        if (aid === 0xffffffff) {
          if (cell !== null) invalid('converted roof sentinel join')
          resources.push(null)
          continue
        }
        const piece = originalRoofPiece(aid)
        if (piece < 0 || piece > 12) invalid('unsupported source Roof ART segment')
        if (
          !cell ||
          typeof cell !== 'object' ||
          cell.rawId !== aid ||
          cell.fill !== !!(aid & 0x2000) ||
          cell.fade !== !!(aid & 0x1000) ||
          cell.piece !== piece
        )
          invalid('converted roof source join')
        if (
          !cell.resource ||
          typeof cell.resource !== 'object' ||
          cell.resource.type !== 'Roof' ||
          (cell.resource.rawId !== undefined && cell.resource.rawId !== aid) ||
          (cell.resource.flipped !== undefined && cell.resource.flipped !== !!(aid & 1))
        )
          invalid('converted roof resource identity')
        resources.push(hash(JSON.stringify(cell.resource)))
      }
      sectors.set(
        key,
        Object.freeze({
          x: source.sector.x,
          y: source.sector.y,
          runtimeX: rx!,
          runtimeY: ry!,
          sourceEntry: source.sourceEntry,
          sourceSha256: source.sourceSha256,
          emptyMarker: source.roof.emptyMarker,
          aids: source.roof.aids === null ? null : Object.freeze([...source.roof.aids]),
          ground: Object.freeze([...source.groundAids]),
          resources: Object.freeze(resources),
        }),
      )
    }
    maps.set(map.mapId, sectors)
  }
  const result = Object.freeze({
    identity: hash(
      JSON.stringify([
        'openarcanum-roof-visual-v1',
        hash(descriptorBytes),
        descriptor.coverage.sha256,
        descriptor.shade.sha256,
        descriptor.sectors.sha256,
      ]),
    ),
    profile,
    maps: Object.freeze(
      [...maps].map(([mapId, sectors]) => Object.freeze({ mapId, sectors: sectors.size, cells: sectors.size * 256 })),
    ),
  })
  contents.set(result, maps)
  return result
}

/** Per-map visual state, independent of source records and authority handles.
 * Cached-map retirement does not reset FILL; world disposal expires the host. */
export default class RoofOcclusion {
  private scene: Scene | null
  private map: GameMap | null
  private world: GameWorld | null
  private kernel: OriginalRoofOcclusion | null
  private sources: ReadonlyMap<string, SourceSector> | null
  private readonly mapId: string
  private readonly sectorClosure: string
  constructor(
    scene: Scene,
    map: GameMap,
    private content: RoofOcclusionContent | null,
  ) {
    if (!content || !contents.has(content)) invalid('untrusted content')
    this.scene = scene
    this.map = map
    this.world = map.world
    this.mapId = map.id
    this.sources = contents.get(content)!.get(map.id) ?? null
    if (!this.sources) invalid(`map has no source coverage: ${map.id}`)
    const required = map.getLoadableSectorCoordinates()
    if (required.length !== this.sources.size || required.some(([x, y]) => !this.sources!.has(`${x},${y}`)))
      invalid('loaded sector closure')
    this.kernel = new OriginalRoofOcclusion(content.profile)
    this.sectorClosure = required
      .map(point => point.join(','))
      .sort()
      .join(';')
    this.live()
  }
  private live(): GameMap {
    const map = this.map,
      world = this.world,
      scene = this.scene
    if (
      !map ||
      !world ||
      !scene ||
      !this.kernel ||
      scene.client.world !== world ||
      scene.gameEngine.world !== world ||
      map.world !== world ||
      map.id !== this.mapId ||
      world.maps.get(this.mapId) !== map
    )
      throw new Error('Roof occlusion world/map expired')
    return map
  }
  private preflight(): void {
    const map = this.live()
    if (
      map
        .getLoadableSectorCoordinates()
        .map(point => point.join(','))
        .sort()
        .join(';') !== this.sectorClosure
    )
      throw new Error('Roof occlusion loaded sector closure changed')
  }
  private readRoof = (point: readonly [number, number]) => {
    this.live()
    const x = point[0],
      y = point[1],
      source = this.sources!.get(`${Math.floor(y / 64)},${Math.floor(x / 64)}`)
    if (!source) return { covered: false as const }
    const index = Math.floor((y % 64) / 4) * 16 + Math.floor((x % 64) / 4)
    return { covered: true as const, aid: source.aids?.[index] ?? 0xffffffff }
  }
  private host = { readRoof: this.readRoof }
  assertSector(sector: RoofSector): void {
    this.preflight()
    const source = this.sources!.get(`${sector.x},${sector.y}`),
      grid = sector.roofs
    if (
      !source ||
      !Array.isArray(grid) ||
      grid.length !== 16 ||
      !grid.every(row => Array.isArray(row) && row.length === 16)
    )
      invalid('loaded roof sector grid')
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        // Sector.load transposes the original JSON rows exactly once.
        const aid = source.aids?.[x * 16 + y] ?? 0xffffffff,
          roof = grid[y]![x]
        if (aid === 0xffffffff) {
          if (roof != null) invalid('loaded roof sentinel differs from source')
          continue
        }
        if (!roof) invalid('loaded roof record missing')
        this.assertCell(sector.x * 64 + x * 4 + 2, sector.y * 64 + y * 4 + 2, roof)
      }
  }
  assertCell(runtimeX: number, runtimeY: number, roof: RoofData): void {
    this.preflight()
    const source = this.sources!.get(`${Math.floor(runtimeX / 64)},${Math.floor(runtimeY / 64)}`),
      index = Math.floor((runtimeX % 64) / 4) * 16 + Math.floor((runtimeY % 64) / 4)
    const aid = source?.aids?.[index]
    if (
      aid === undefined ||
      aid === 0xffffffff ||
      roof.rawId !== aid ||
      roof.piece !== originalRoofPiece(aid) ||
      roof.fill !== !!(aid & 0x2000) ||
      roof.fade !== !!(aid & 0x1000) ||
      hash(JSON.stringify(roof.resource)) !== source!.resources[index]
    )
      invalid('loaded roof record differs from source join')
  }
  refresh(runtimeLocation: readonly [number, number]): void {
    this.preflight()
    this.kernel!.refresh([runtimeLocation[1], runtimeLocation[0]], this.host)
  }
  applyFades(requests: readonly { readonly location: readonly [number, number]; readonly enabled: boolean }[]): void {
    this.preflight()
    // Native zero-to-one/one-to-zero wall references set/clear the bit. A
    // released reference clears even an originally faded source word.
    this.kernel!.applyFades(
      requests.map(({ location, enabled }) => ({ location: [location[1], location[0]], enabled })),
      this.host,
    )
  }
  presentation(runtimeX: number, runtimeY: number) {
    this.preflight()
    const aid = this.kernel!.aid([runtimeY, runtimeX], this.host)
    if (aid === 0xffffffff) return null
    return Object.freeze({
      aid,
      fill: !!(aid & 0x2000),
      fade: !!(aid & 0x1000),
      piece: originalRoofPiece(aid),
      corners: originalRoofShadeCorners(this.content!.profile, originalRoofPiece(aid)),
    })
  }
  covers(runtimeLocation: readonly [number, number], checkFaded: boolean): boolean {
    this.preflight()
    const [rx, ry] = runtimeLocation
    if (![rx, ry].every(value => uint(value))) invalid('runtime ground LOCATION')
    const source = this.sources!.get(`${Math.floor(rx / 64)},${Math.floor(ry / 64)}`)
    if (!source) throw new Error('Roof occlusion ground source coverage is missing')
    const raw = source.ground[(rx % 64) * 64 + (ry % 64)]!
    // Reached 5038C0 returns zero for other ART families; a strict ground
    // decoder would reject raw words accepted by the native coverage getter.
    const groundType = raw >>> 28 === 0 ? (raw >>> 8) & 1 : raw >>> 28 === 11 ? (raw >>> 25) & 1 : 0
    return this.kernel!.covers([ry, rx], groundType, checkFaded, this.host)
  }
  snapshot() {
    this.live()
    return Object.freeze({
      identity: this.content!.identity,
      mapId: this.map!.id,
      sourceCellCount: this.sources!.size * 256,
      sourceRoofCount: [...this.sources!.values()].reduce(
        (count, source) => count + (source.aids?.filter(aid => aid !== 0xffffffff).length ?? 0),
        0,
      ),
      ...this.kernel!.snapshot(),
    })
  }
  dispose(): void {
    this.kernel?.dispose()
    this.kernel = null
    this.sources = null
    this.map = null
    this.world = null
    this.scene = null
    this.content = null
  }
}
