// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMesTextMode } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { createOriginalWrittenFont, type OriginalWrittenFont } from './OriginalWrittenFont'
import { WRITTEN_BACKGROUNDS, WRITTEN_BITMAP } from './WrittenStyle'
import {
  writtenArray as array,
  writtenCheck as check,
  writtenData as data,
  writtenInteger as integer,
} from './WrittenData'
import type { WrittenPresentationDocument } from './WrittenImage'

export interface WrittenBitmap {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
}
export interface WrittenAssetReference {
  readonly id: number
  readonly sourceEntry: string
  readonly path: string
  readonly sha256: string
}
export interface OriginalWrittenAssets {
  readonly identity: string
  readonly fonts: readonly WrittenAssetReference[]
  readonly backgrounds: readonly WrittenAssetReference[]
  readonly images: readonly WrittenAssetReference[]
  font(id: number): OriginalWrittenFont
  background(id: number): WrittenBitmap
  image(id: number): WrittenBitmap
  validateDocument(document: WrittenPresentationDocument): void
  dispose(): void
}
const captures = new WeakMap<object, () => void>(),
  hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const safePath = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= 1024 &&
  v.trim() === v &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(p => p && p !== '.' && p !== '..')
export function assertOriginalWrittenAssets(assets: OriginalWrittenAssets): void {
  const live = captures.get(assets)
  check(live, 'uncaptured written assets')
  live()
}

/** Fixed local declaration; wire documents carry IDs only. Full original byte
 * hashes and interface MES bindings are checked before any art is admitted.
 * This read-only catalog grants no item, script, player or presentation right. */
export async function loadOriginalWrittenAssets(
  input: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalWrittenAssets | null> {
  if (input === null || input === undefined) return null
  check(input && typeof input === 'object' && !types.isProxy(input), 'own written asset DATA required')
  const version = Object.getOwnPropertyDescriptor(input, 'version')?.value
  const d = data(input, [
    'format',
    'version',
    'profile',
    'interfaceMes',
    'fonts',
    'backgrounds',
    ...(version === 2 ? ['images'] : []),
  ])
  check(
    d.format === 'openarcanum-original-written-assets' &&
      (version === 1 || version === 2) &&
      d.profile === 'original-written-bitmap-v1',
    'incompatible written art declaration',
  )
  const reference = (v: unknown) => {
    const r = data(v, ['id', 'sourceEntry', 'path', 'sha256'])
    check(
      safePath(r.path) && safePath(r.sourceEntry) && typeof r.sha256 === 'string' && /^[a-f0-9]{64}$/.test(r.sha256),
      'invalid written asset reference',
    )
    return Object.freeze({ id: integer(r.id, 0, 8191), sourceEntry: r.sourceEntry, path: r.path, sha256: r.sha256 })
  }
  // Capture all references before the first await, including unused local modes.
  const m = data(d.interfaceMes, ['path', 'sha256'])
  check(
    safePath(m.path) && typeof m.sha256 === 'string' && /^[a-f0-9]{64}$/.test(m.sha256),
    'invalid interface MES reference',
  )
  const interfaceMes = Object.freeze({ path: m.path, sha256: m.sha256 }),
    fonts = Object.freeze(array(d.fonts, 64).map(reference)),
    backgrounds = Object.freeze(array(d.backgrounds, 4).map(reference))
  const images = Object.freeze(version === 2 ? array(d.images, 64).map(reference) : [])
  check(
    fonts.length > 0 &&
      new Set([...fonts, ...backgrounds, ...images].map(r => r.id)).size ===
        fonts.length + backgrounds.length + images.length,
    'duplicate or empty written assets',
  )
  check(
    backgrounds.length === 4 && Object.values(WRITTEN_BACKGROUNDS).every(id => backgrounds.some(r => r.id === id)),
    'complete original backgrounds required',
  )
  const read = reader.readBytes.bind(reader),
    paths = new Map<string, string>()
  let total = 0
  const bytes = async (ref: Readonly<{ path: string; sha256: string }>, maximum: number) => {
    check(!paths.has(ref.path) || paths.get(ref.path) === ref.sha256, 'conflicting local asset reference')
    paths.set(ref.path, ref.sha256)
    const supplied = await read(ref.path)
    check(
      supplied instanceof Uint8Array && supplied.length > 0 && supplied.length <= maximum,
      'missing or oversized written asset',
    )
    const raw = Buffer.from(supplied)
    total += raw.length
    check(total <= 32 * 1024 * 1024 && hash(raw) === ref.sha256, 'changed or excessive written assets')
    return raw
  }
  const table = parseOriginalMesTextMode(await bytes(interfaceMes, 1024 * 1024)),
    fontData = new Map<number, OriginalWrittenFont>(),
    backgroundData = new Map<number, DecodedArt>(),
    imageData = new Map<number, DecodedArt>()
  for (const ref of [...fonts, ...backgrounds, ...images]) {
    const entry = table.get(ref.id)
    check(
      entry !== undefined && ref.sourceEntry.toLowerCase() === ('art/interface/' + entry).toLowerCase(),
      'written interface MES identity differs',
    )
    const raw = await bytes(ref, 4 * 1024 * 1024)
    if (fonts.includes(ref)) fontData.set(ref.id, createOriginalWrittenFont(raw, ref))
    else {
      // Some supplied backgrounds have opaque trailers. Retain them through
      // the existing parser option; never trim supplier bytes or weaken it.
      const art = parseArt(raw, ref.sourceEntry, { trailingData: 'preserve' }),
        frame = art.frames[0]
      check(
        art.storedRotations === 1 &&
          art.frames.length === 1 &&
          frame?.width === WRITTEN_BITMAP.width &&
          frame.height === WRITTEN_BITMAP.height &&
          art.palettes.some(p => p.slot === 0),
        'original background frame differs',
      )
      ;(images.includes(ref) ? imageData : backgroundData).set(ref.id, art)
    }
  }
  let active = true
  const live = () => check(active, 'written assets disposed')
  const identity = hash(
    JSON.stringify([
      d.format,
      d.version,
      d.profile,
      interfaceMes,
      [...fonts].sort((a, b) => a.id - b.id),
      [...backgrounds].sort((a, b) => a.id - b.id),
      ...(version === 2 ? [[...images].sort((a, b) => a.id - b.id)] : []),
    ]),
  )
  const bitmap = (art: DecodedArt | undefined) => {
    live()
    check(art, 'undeclared original bitmap')
    const frame = art.frames[0]!,
      palette = art.palettes.find(p => p.slot === 0)!.words,
      pixels = new Uint8ClampedArray(frame.width * frame.height * 4)
    for (let i = 0; i < frame.indices.length; i++) {
      const index = frame.indices[i]!
      if (index === 0) continue
      const word = palette[index]!
      pixels[i * 4] = (word >>> 16) & 255
      pixels[i * 4 + 1] = (word >>> 8) & 255
      pixels[i * 4 + 2] = word & 255
      pixels[i * 4 + 3] = 255
    }
    return Object.freeze({ width: frame.width, height: frame.height, pixels })
  }
  const assets: OriginalWrittenAssets = Object.freeze({
    identity,
    fonts,
    backgrounds,
    images,
    font(id: number) {
      live()
      const font = fontData.get(id)
      check(font, 'undeclared original font ' + id)
      return font
    },
    background(id: number) {
      return bitmap(backgroundData.get(id))
    },
    image(id: number) {
      return bitmap(imageData.get(id))
    },
    validateDocument(document: WrittenPresentationDocument) {
      live()
      if (document.kind === 'image') {
        check(imageData.has(document.imageId), 'missing written image')
        return
      }
      check(backgroundData.has(document.background), 'missing document background')
      for (const row of [
        ...document.paragraphs,
        ...document.elements,
        ...(document.footer ? [document.footer.paragraph] : []),
      ])
        check(fontData.has(row.font), 'missing document font ' + row.font)
    },
    dispose() {
      active = false
      fontData.clear()
      backgroundData.clear()
      imageData.clear()
    },
  })
  captures.set(assets, live)
  return assets
}
