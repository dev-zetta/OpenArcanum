// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { parseOriginalDescriptionMessages } from './OriginalObjectDescription'

/** Internal common intake. Public feature modules own their separate brands. */
export interface OriginalInterfaceIconFile {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalInterfaceIconFrame {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface OriginalInterfaceIcon {
  readonly index: number
  readonly assetPath: string
  readonly imageWidth: number
  readonly imageHeight: number
  readonly frame: OriginalInterfaceIconFrame
}
export interface OriginalInterfaceIconDocument {
  readonly format: string
  readonly version: 1
  readonly profile: string
  readonly names: OriginalInterfaceIconFile
  readonly icons: readonly {
    readonly index: number
    readonly source: OriginalInterfaceIconFile
    readonly image: { readonly path: string; readonly sha256: string; readonly width: number; readonly height: number }
    readonly frame: OriginalInterfaceIconFrame
  }[]
}
interface OriginalInterfaceIconContent {
  readonly identity: string
  readonly sources: readonly OriginalInterfaceIconFile[]
  readonly icons: readonly OriginalInterfaceIcon[]
  icon(index: number): OriginalInterfaceIcon | null
}
interface Policy {
  readonly format: string
  readonly profile: string
  readonly assets: string
  readonly indexes: readonly number[]
  readonly requireAll: boolean
  readonly label: string
  readonly code: string
  readonly indexError: string
}
export const ORIGINAL_INTERFACE_ICON_LIMITS = Object.freeze({
  icons: 64,
  namesBytes: 4 * 1024 * 1024,
  fileBytes: 64 * 1024 * 1024,
  dimension: 4096,
  pixels: 16 * 1024 * 1024,
  totalBytes: 256 * 1024 * 1024,
})
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')

// The escaping lookup closes only over detached icon facts and static policy,
// never the async loader's reader, raw ART or decoded frame buffers.
function iconLookup(
  icons: ReadonlyMap<number, OriginalInterfaceIcon>,
  check: (value: unknown, detail: string) => void,
) {
  return (index: number): OriginalInterfaceIcon | null => {
    check(
      typeof index === 'number' && Number.isInteger(index) && index >= 0 && index <= 0x7fffffff,
      'nonnegative signed icon index required',
    )
    return icons.get(index) ?? null
  }
}

export function createOriginalInterfaceIconLoader(input: Policy) {
  const policy = Object.freeze({ ...input, indexes: Object.freeze([...input.indexes]) })
  function check(value: unknown, detail: string): asserts value {
    if (!value) throw Object.assign(new Error(`${policy.label}: ${detail}`), { code: policy.code })
  }
  function record(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
    check(
      value &&
        typeof value === 'object' &&
        !types.isProxy(value) &&
        [Object.prototype, null].includes(Object.getPrototypeOf(value)),
      'plain own descriptor required',
    )
    check(
      Reflect.ownKeys(value).length === keys.length &&
        keys.every(key => {
          const field = Object.getOwnPropertyDescriptor(value, key)
          return field && Object.hasOwn(field, 'value')
        }),
      'exact descriptor data required',
    )
  }
  function safePath(value: unknown): value is string {
    return (
      typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 1024 &&
      value.split('/').every(part => /^[A-Za-z0-9_.-]+$/.test(part) && part !== '.' && part !== '..')
    )
  }
  function digest(value: unknown): value is string {
    return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
  }
  function integer(value: unknown, minimum: number, maximum: number): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
  }
  function supplier(value: unknown): OriginalInterfaceIconFile {
    record(value, ['path', 'sourceEntry', 'sha256'])
    check(safePath(value.path) && safePath(value.sourceEntry) && digest(value.sha256), 'invalid supplier identity/path')
    return Object.freeze({ path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 })
  }
  /** Native interface names are relative to art/interface. This admitted loose
   * profile accepts no traversal, alternate namespace, whitespace or CSS syntax. */
  function sourceEntry(name: string): string {
    check(typeof name === 'string', 'missing interface name')
    const relative = name.replace(/\\/g, '/')
    check(safePath(relative) && /\.art$/i.test(relative), 'unsafe interface ART name')
    return `art/interface/${relative}`
  }
  function canonicalEntry(entry: string): string {
    const match = /(?:^|\/)art\/interface\/(.+)$/i.exec(entry)
    check(match, 'source entry is outside art/interface')
    return sourceEntry(match[1]!).toLowerCase()
  }
  /** Source names, whole ART and converted PNG are pinned independently. The
   * runtime checks binary frame0/palette0/rotation0 and the declared crop/image
   * bounds. Converter-backed intake and its independent receipt establish exact
   * atlas packing/pixels; this loader does not infer an archive/VFS winner or
   * implement the asset converter inside the gameplay server. */
  async function load(
    value: unknown,
    reader: {
      readBytes(path: string): Promise<Uint8Array | undefined>
    },
  ): Promise<OriginalInterfaceIconContent> {
    record(value, ['format', 'version', 'profile', 'names', 'icons'])
    check(
      value.format === policy.format && value.version === 1 && value.profile === policy.profile,
      'unsupported content profile',
    )
    const names = supplier(value.names)
    check(/(?:^|\/)art\/interface\/interface\.mes$/i.test(names.sourceEntry), 'wrong interface MES source entry')
    check(
      Array.isArray(value.icons) &&
        !types.isProxy(value.icons) &&
        value.icons.length > 0 &&
        value.icons.length <= ORIGINAL_INTERFACE_ICON_LIMITS.icons &&
        Reflect.ownKeys(value.icons).length === value.icons.length + 1,
      'bounded dense icons required',
    )
    const entries = value.icons
    const rows = Array.from({ length: entries.length }, (_, index) => {
      const property = Object.getOwnPropertyDescriptor(entries, String(index))
      check(property && Object.hasOwn(property, 'value'), 'own icon data required')
      const row = property.value
      record(row, ['index', 'source', 'image', 'frame'])
      check(integer(row.index, 0, 0x7fffffff) && policy.indexes.includes(row.index), policy.indexError)
      const source = supplier(row.source)
      record(row.image, ['path', 'sha256', 'width', 'height'])
      check(
        safePath(row.image.path) &&
          row.image.path.startsWith(`Gfx/2D/${policy.assets}/`) &&
          /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(row.image.path.slice(`Gfx/2D/${policy.assets}/`.length)) &&
          digest(row.image.sha256) &&
          integer(row.image.width, 1, ORIGINAL_INTERFACE_ICON_LIMITS.dimension) &&
          integer(row.image.height, 1, ORIGINAL_INTERFACE_ICON_LIMITS.dimension) &&
          row.image.width * row.image.height <= ORIGINAL_INTERFACE_ICON_LIMITS.pixels,
        'invalid bounded PNG image',
      )
      const image = Object.freeze({
        path: row.image.path,
        sha256: row.image.sha256,
        width: row.image.width,
        height: row.image.height,
      })
      record(row.frame, ['x', 'y', 'width', 'height'])
      check(
        integer(row.frame.x, 0, image.width - 1) &&
          integer(row.frame.y, 0, image.height - 1) &&
          integer(row.frame.width, 1, image.width) &&
          integer(row.frame.height, 1, image.height) &&
          row.frame.x + row.frame.width <= image.width &&
          row.frame.y + row.frame.height <= image.height,
        'invalid frame crop',
      )
      const frame = Object.freeze({ x: row.frame.x, y: row.frame.y, width: row.frame.width, height: row.frame.height })
      return Object.freeze({ index: row.index, source, image, frame })
    })
    check(new Set(rows.map(row => row.index)).size === rows.length, 'duplicate icon index')
    check(
      !policy.requireAll ||
        (rows.length === policy.indexes.length && policy.indexes.every(index => rows.some(row => row.index === index))),
      'complete required icon set is missing',
    )
    const paths = [names.path, ...rows.flatMap(row => [row.source.path, row.image.path])]
    check(new Set(paths.map(name => name.toLowerCase())).size === paths.length, 'aliased supplier/image paths')
    let totalBytes = 0
    async function read(path: string, sha256: string, maximum: number): Promise<Uint8Array> {
      const raw = await reader.readBytes(path)
      check(raw && !types.isProxy(raw) && types.isUint8Array(raw), 'missing byte supplier')
      const length = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(Uint8Array.prototype),
        'byteLength',
      )!.get!.call(raw) as number
      check(
        length <= maximum && totalBytes + length <= ORIGINAL_INTERFACE_ICON_LIMITS.totalBytes,
        'supplier byte budget exceeded',
      )
      totalBytes += length
      const copy = new Uint8Array(length)
      Uint8Array.prototype.set.call(copy, raw)
      check(hash(copy) === sha256, 'supplier hash differs')
      return copy
    }
    const table = parseOriginalDescriptionMessages(
      await read(names.path, names.sha256, ORIGINAL_INTERFACE_ICON_LIMITS.namesBytes),
    )
    const icons = new Map<number, OriginalInterfaceIcon>()
    for (const row of rows) {
      const name = table.get(row.index)
      check(
        name !== undefined && sourceEntry(name).toLowerCase() === canonicalEntry(row.source.sourceEntry),
        'MES row does not select declared ART supplier',
      )
      const raw = await read(row.source.path, row.source.sha256, ORIGINAL_INTERFACE_ICON_LIMITS.fileBytes)
      const art = parseArt(raw, row.source.sourceEntry, { trailingData: 'preserve' })
      const first = art.frames[0]
      check(
        art.palettes.some(palette => palette.slot === 0) &&
          first &&
          first.rotation === 0 &&
          first.frame === 0 &&
          first.width === row.frame.width &&
          first.height === row.frame.height &&
          art.frames.every(
            frame =>
              frame.width <= ORIGINAL_INTERFACE_ICON_LIMITS.dimension &&
              frame.height <= ORIGINAL_INTERFACE_ICON_LIMITS.dimension,
          ),
        'ART palette0/rotation0/frame0 dimensions differ',
      )
      const png = await read(row.image.path, row.image.sha256, ORIGINAL_INTERFACE_ICON_LIMITS.fileBytes)
      const signature = [137, 80, 78, 71, 13, 10, 26, 10]
      check(
        png.length >= 33 &&
          signature.every((byte, index) => png[index] === byte) &&
          new DataView(png.buffer, png.byteOffset, png.byteLength).getUint32(8) === 13 &&
          png[12] === 73 &&
          png[13] === 72 &&
          png[14] === 68 &&
          png[15] === 82,
        'missing PNG IHDR',
      )
      const header = new DataView(png.buffer, png.byteOffset, png.byteLength)
      check(
        header.getUint32(16) === row.image.width &&
          header.getUint32(20) === row.image.height &&
          png[24] === 8 &&
          png[25] === 3 &&
          png[26] === 0 &&
          png[27] === 0 &&
          png[28] === 0,
        'PNG dimensions/indexed palette profile differs',
      )
      icons.set(
        row.index,
        Object.freeze({
          index: row.index,
          assetPath: `asset://${row.image.path}`,
          imageWidth: row.image.width,
          imageHeight: row.image.height,
          frame: row.frame,
        }),
      )
    }
    const sources = Object.freeze([names, ...rows.map(row => row.source)])
    const identity = hash(JSON.stringify({ profile: policy.profile, names, icons: rows }))
    const content: OriginalInterfaceIconContent = Object.freeze({
      identity,
      sources,
      icons: Object.freeze([...icons.values()]),
      icon: iconLookup(icons, check),
    })
    return content
  }

  return Object.freeze({ sourceEntry, load })
}
