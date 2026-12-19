// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')

const TOWNMAP_NOTE_ICON_INDEXES = Object.freeze([142, 144, 141, 143, 204, 205, 206, 814])
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** Owned ART bytes, independent of any original icon. The taller second frame
 * makes the atlas extent differ from frame0's dimensions and gives frame0 a
 * nonzero crop, so note hit geometry cannot accidentally use atlas metadata. */
function ownedTownmapNoteIconArt(width = 7, height = 5, color = 0x00112233): Buffer {
  if (!Number.isInteger(width) || width < 1 || width > 32 || !Number.isInteger(height) || height < 1 || height > 8)
    throw new Error('Owned note icon requires bounded frame dimensions')
  const count = width * height,
    secondCount = 9
  const bytes = Buffer.alloc(132 + 1024 + 2 * 28 + count + secondCount)
  bytes.writeUInt32LE(1, 0)
  bytes.writeInt32LE(8, 4)
  bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12)
  bytes.writeInt32LE(2, 32)
  bytes.writeUInt32LE(color, 132 + 4)
  bytes.writeUInt32LE(0x00445566, 132 + 8)
  const first = 132 + 1024,
    second = first + 28
  for (const [at, w, h, pixels] of [
    [first, width, height, count],
    [second, 1, secondCount, secondCount],
  ]) {
    bytes.writeUInt32LE(w!, at!)
    bytes.writeUInt32LE(h!, at! + 4)
    bytes.writeUInt32LE(pixels!, at! + 8)
  }
  bytes.writeInt32LE(-2, first + 12)
  bytes.writeInt32LE(1, first + 16)
  const pixels = second + 28
  for (let index = 0; index < count; index++) bytes[pixels + index] = index === 0 ? 0 : 1
  bytes.fill(2, pixels + count)
  return bytes
}

function createTownmapNoteIconFixture(indexes: readonly number[] = TOWNMAP_NOTE_ICON_INDEXES) {
  const files = new Map<string, Buffer>(),
    rawArts = new Map<number, Buffer>()
  const namesBytes = Buffer.from(
    indexes.map(index => `{${index}}{OwnedNote${index}.ART}// authored note icon\n`).join(''),
  )
  const names = {
    path: 'source/TownmapNoteIcons/interface.mes',
    sourceEntry: 'art/interface/interface.mes',
    sha256: sha(namesBytes),
  }
  files.set(names.path, namesBytes)
  const icons = indexes.map(index => {
    // The independent maxima belong to different frame0 images: width7 and
    // height5. Other frames are deliberately taller but must not affect them.
    const width = index === 142 ? 7 : 3,
      height = index === 144 ? 5 : 3
    const raw = ownedTownmapNoteIconArt(width, height),
      sourceEntry = `art/interface/OwnedNote${index}.ART`,
      resourcePath = `TownmapNoteIcons/${index}`
    const built = buildArtAtlases(raw, sourceEntry, resourcePath)
    const sheet = built.sheets.find(row => row.paletteSlot === 0 && row.direction === 'North')!
    const first = sheet.stage.frames[`${resourcePath}/0/North/0`]!
    const source = { path: `source/TownmapNoteIcons/${index}.art`, sourceEntry, sha256: sha(raw) }
    const image = {
      path: `Gfx/2D/TownmapNoteIcons/${index}/Sprite.png`,
      sha256: sha(sheet.png),
      width: sheet.stage.meta.size.w,
      height: sheet.stage.meta.size.h,
    }
    const frame = { x: first.frame.x, y: first.frame.y, width: first.frame.w, height: first.frame.h }
    files.set(source.path, raw)
    files.set(image.path, Buffer.from(sheet.png))
    rawArts.set(index, raw)
    return { index, source, image, frame }
  })
  const document = {
    format: 'openarcanum-original-townmap-note-icons',
    version: 1,
    profile: 'native-townmap-note-icons-v1',
    names,
    icons,
  }
  return {
    document,
    files,
    namesBytes,
    rawArts,
    maximumFrameDimensions: Object.freeze({ width: 7, height: 5 }),
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}

export interface OriginalTownmapNoteIconFixtures {
  readonly TOWNMAP_NOTE_ICON_INDEXES: typeof TOWNMAP_NOTE_ICON_INDEXES
  ownedTownmapNoteIconArt: typeof ownedTownmapNoteIconArt
  createTownmapNoteIconFixture: typeof createTownmapNoteIconFixture
}
module.exports = { TOWNMAP_NOTE_ICON_INDEXES, ownedTownmapNoteIconArt, createTownmapNoteIconFixture }
