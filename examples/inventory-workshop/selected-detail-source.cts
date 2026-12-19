// SPDX-License-Identifier: GPL-3.0-or-later
// Entirely authored Interface/MES suppliers. No retail bytes or converter are
// loaded: raw single-frame ART and indexed PNG use the same owned pixel grid.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const zlib = require('node:zlib') as typeof import('node:zlib')

interface IndexedFrame {
  width: number
  height: number
  pixels: Uint8Array
}
type Palette = readonly (readonly number[])[]
type PngChunk = (type: string, data: Buffer) => Buffer
const SELECTED_ICON_INDEXES = Object.freeze([435, 436, 437, 786, 832, 833, 834, 835, 836, 837, 838, 839] as const)
const SELECTED_ICON_FRAME = Object.freeze({ x: 0, y: 0, width: 32, height: 32 })
const SELECTED_ICON_IMAGE = Object.freeze({ width: 32, height: 32 })
const SELECTED_BOX_ICON = Object.freeze({
  index: 435,
  assetPath: 'asset://Gfx/2D/SelectedIcons/435/Sprite.png',
  imageWidth: SELECTED_ICON_IMAGE.width,
  imageHeight: SELECTED_ICON_IMAGE.height,
  frame: SELECTED_ICON_FRAME,
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

function validate(frame: IndexedFrame, palette: Palette): void {
  if (
    frame.width !== SELECTED_ICON_FRAME.width ||
    frame.height !== SELECTED_ICON_FRAME.height ||
    frame.pixels.length !== frame.width * frame.height ||
    palette.length < 2 ||
    palette.length > 256 ||
    palette.some(
      (rgba, index) =>
        rgba.length !== 4 ||
        rgba.some(value => !Number.isInteger(value) || value < 0 || value > 255) ||
        rgba[3] !== (index === 0 ? 0 : 255),
    ) ||
    frame.pixels.some(index => index >= palette.length)
  )
    throw Error('Invalid authored selected-icon pixels')
}
function art(frame: IndexedFrame, palette: Palette): Buffer {
  const header = Buffer.alloc(132)
  // NO_COMPRESSION, one rotation,8fps, one frame, palette0 present.
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeInt32LE(1, 32)
  const colors = Buffer.alloc(1024)
  for (const [index, rgba] of palette.entries())
    colors.writeUInt32LE(((rgba[0]! << 16) | (rgba[1]! << 8) | rgba[2]!) >>> 0, index * 4)
  const descriptor = Buffer.alloc(28)
  descriptor.writeInt32LE(frame.width, 0)
  descriptor.writeInt32LE(frame.height, 4)
  descriptor.writeInt32LE(frame.pixels.length, 8)
  return Buffer.concat([header, colors, descriptor, Buffer.from(frame.pixels)])
}
function png(frame: IndexedFrame, palette: Palette, chunk: PngChunk): Buffer {
  const { width, height } = SELECTED_ICON_IMAGE,
    header = Buffer.alloc(13),
    colors = Buffer.alloc(256 * 3),
    alpha = Buffer.alloc(256, 255)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 3
  alpha[0] = 0
  for (const [index, rgba] of palette.entries())
    for (let channel = 0; channel < 3; channel++) colors[index * 3 + channel] = rgba[channel]!
  const rows = Buffer.alloc((width + 1) * height)
  for (let y = 0; y < frame.height; y++)
    Buffer.from(frame.pixels.subarray(y * frame.width, (y + 1) * frame.width)).copy(
      rows,
      (y + SELECTED_ICON_FRAME.y) * (width + 1) + 1 + SELECTED_ICON_FRAME.x,
    )
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('PLTE', colors),
    chunk('tRNS', alpha),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function createWorkshopSelectedDetailSource(
  palette: Palette,
  frameFor: (index: number) => IndexedFrame,
  chunk: PngChunk,
) {
  const files = new Map<string, Buffer>()
  const put = (path: string, bytes: Buffer) => {
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  const text = put(
    'source/SelectedDetails/intgame.mes',
    Buffer.from(
      '// Whole authored workshop status table.\n{9}{Locked}\n{10}{Unlocked}\n{26}{Jammed}\n{27}{Magically held}\n',
      'ascii',
    ),
  )
  files.set(
    'rules/OriginalSelectedDetails.json',
    Buffer.from(
      JSON.stringify(
        {
          format: 'openarcanum-original-selected-details',
          version: 1,
          profile: 'native-selected-detail-text-v1',
          intgame: { ...text, sourceEntry: 'mes/intgame.mes' },
        },
        null,
        2,
      ) + '\n',
    ),
  )
  const names = put(
    'source/SelectedIcons/interface.mes',
    Buffer.from(
      '// Whole authored workshop noncritter Interface table.\n' +
        SELECTED_ICON_INDEXES.map(index => `{${index}}{owned_selected_${index}.art}`).join('\n') +
        '\n',
      'ascii',
    ),
  )
  const icons = SELECTED_ICON_INDEXES.map(index => {
    const frame = frameFor(index)
    validate(frame, palette)
    const filename = `owned_selected_${index}.art`,
      source = put(`source/SelectedIcons/${filename}`, art(frame, palette))
    const image = put(`Gfx/2D/SelectedIcons/${index}/Sprite.png`, png(frame, palette, chunk))
    return {
      index,
      source: { ...source, sourceEntry: `art/interface/${filename}` },
      image: { ...image, ...SELECTED_ICON_IMAGE },
      frame: SELECTED_ICON_FRAME,
    }
  })
  files.set(
    'rules/OriginalSelectedIcons.json',
    Buffer.from(
      JSON.stringify(
        {
          format: 'openarcanum-original-selected-icons',
          version: 1,
          profile: 'native-selected-icons-v1',
          names: { ...names, sourceEntry: 'art/interface/interface.mes' },
          icons,
        },
        null,
        2,
      ) + '\n',
    ),
  )
  return files
}

/** Authored quest-note icons use their own complete MES and source identity. */
function createWorkshopTownmapNoteIcons(palette: Palette, frameFor: (index: number) => IndexedFrame, chunk: PngChunk) {
  const files = new Map<string, Buffer>(),
    indexes = [142, 144, 141, 143, 204, 205, 206, 814]
  const put = (path: string, bytes: Buffer) => {
    files.set(path, bytes)
    return { path, sha256: hash(bytes) }
  }
  const names = put(
    'source/TownmapNoteIcons/interface.mes',
    Buffer.from(
      '// Whole authored note Interface table.\n' +
        indexes.map(index => `{${index}}{owned_note_${index}.art}`).join('\n') +
        '\n',
      'ascii',
    ),
  )
  const icons = indexes.map(index => {
    const frame = frameFor(index)
    validate(frame, palette)
    const filename = `owned_note_${index}.art`,
      source = put(`source/TownmapNoteIcons/${filename}`, art(frame, palette))
    const image = put(`Gfx/2D/TownmapNoteIcons/${index}/Sprite.png`, png(frame, palette, chunk))
    return {
      index,
      source: { ...source, sourceEntry: `art/interface/${filename}` },
      image: { ...image, ...SELECTED_ICON_IMAGE },
      frame: SELECTED_ICON_FRAME,
    }
  })
  files.set(
    'rules/OriginalTownmapNoteIcons.json',
    Buffer.from(
      JSON.stringify(
        {
          format: 'openarcanum-original-townmap-note-icons',
          version: 1,
          profile: 'native-townmap-note-icons-v1',
          names: { ...names, sourceEntry: 'art/interface/interface.mes' },
          icons,
        },
        null,
        2,
      ) + '\n',
    ),
  )
  return files
}

module.exports = {
  createWorkshopSelectedDetailSource,
  createWorkshopTownmapNoteIcons,
  SELECTED_ICON_INDEXES,
  SELECTED_ICON_FRAME,
  SELECTED_ICON_IMAGE,
  SELECTED_BOX_ICON,
}
export type WorkshopSelectedDetailSource = typeof createWorkshopSelectedDetailSource
export type WorkshopTownmapNoteIcons = typeof createWorkshopTownmapNoteIcons
export type WorkshopSelectedBoxIcon = typeof SELECTED_BOX_ICON
