// SPDX-License-Identifier: GPL-3.0-or-later
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')
const defaultIndexes = [435, 436, 437, 786, 832, 833, 834, 835, 836, 837, 838, 839]
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
/** Independently authored two-frame, one-rotation ART. Height-first packing
 * places frame0 below another frame, so the visible icon needs a real crop. */
function ownedSelectedIconArt(color = 0x00112233): Buffer {
  const bytes = Buffer.alloc(132 + 1024 + 2 * 28 + 5)
  bytes.writeUInt32LE(1, 0)
  bytes.writeInt32LE(8, 4)
  bytes.writeUInt32LE(8, 8)
  bytes.writeUInt32LE(1, 12)
  bytes.writeInt32LE(2, 32)
  bytes.writeUInt32LE(color, 132 + 4)
  bytes.writeUInt32LE(0x00445566, 132 + 8)
  const first = 132 + 1024,
    second = first + 28
  for (const [at, width, height, count] of [
    [first, 2, 1, 2],
    [second, 1, 3, 3],
  ]) {
    bytes.writeUInt32LE(width, at)
    bytes.writeUInt32LE(height, at + 4)
    bytes.writeUInt32LE(count, at + 8)
  }
  bytes.writeInt32LE(-2, first + 12)
  bytes.writeInt32LE(1, first + 16)
  bytes.set([1, 0, 2, 1, 2], second + 28)
  return bytes
}
function createSelectedIconFixture(indexes: readonly number[] = defaultIndexes) {
  const files = new Map<string, Buffer>(),
    rawArts = new Map<number, Buffer>()
  const namesBytes = Buffer.from(indexes.map(index => `{${index}}{Owned${index}.ART}// authored icon\n`).join(''))
  const names = {
    path: 'source/SelectedIcons/interface.mes',
    sourceEntry: 'art/interface/interface.mes',
    sha256: sha(namesBytes),
  }
  files.set(names.path, namesBytes)
  const icons = indexes.map(index => {
    const raw = ownedSelectedIconArt(),
      sourceEntry = `art/interface/Owned${index}.ART`,
      resourcePath = `SelectedIcons/${index}`
    const built = buildArtAtlases(raw, sourceEntry, resourcePath),
      sheet = built.sheets.find(row => row.paletteSlot === 0 && row.direction === 'North')!
    const first = sheet.stage.frames[`${resourcePath}/0/North/0`]!,
      source = { path: `source/SelectedIcons/${index}.art`, sourceEntry, sha256: sha(raw) }
    const image = {
      path: `Gfx/2D/SelectedIcons/${index}/Sprite.png`,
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
    format: 'openarcanum-original-selected-icons',
    version: 1,
    profile: 'native-selected-icons-v1',
    names,
    icons,
  }
  return {
    document,
    files,
    namesBytes,
    rawArts,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
export interface OriginalSelectedIconFixtures {
  ownedSelectedIconArt: typeof ownedSelectedIconArt
  createSelectedIconFixture: typeof createSelectedIconFixture
}
module.exports = { ownedSelectedIconArt, createSelectedIconFixture }
