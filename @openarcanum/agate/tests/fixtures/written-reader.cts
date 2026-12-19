// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored bitmap/MES fixtures; no original-game payloads.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
function art(width: number, height: number, count: number, font = false): Buffer {
  const header = Buffer.alloc(132),
    palette = Buffer.alloc(1024),
    frames: Buffer[] = [],
    pixels: Buffer[] = []
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeUInt32LE(count, 32)
  palette.writeUInt32LE(font ? 0xffffff : 0xddbb88, 4)
  for (let i = 0; i < count; i++) {
    const f = Buffer.alloc(28)
    f.writeUInt32LE(width, 0)
    f.writeUInt32LE(height, 4)
    f.writeUInt32LE(width * height, 8)
    f.writeInt32LE(width, 12)
    frames.push(f)
    pixels.push(Buffer.alloc(width * height, font && i === 1 ? 0 : 1))
  }
  return Buffer.concat([header, palette, ...frames, ...pixels])
}
function ownedWrittenFixture() {
  const fonts = [28, 37, 171, 479, 480, 481, 497, 744],
    backgrounds = [477, 489, 491, 633],
    files = new Map<string, Buffer>()
  files.set('owned/font.ART', art(8, 12, 225, true))
  files.set('owned/background.ART', art(668, 400, 1))
  files.set(
    'owned/interface.mes',
    Buffer.from(
      [...fonts.map(id => `{${id}}{ownedFont.ART}`), ...backgrounds.map(id => `{${id}}{ownedBackground.ART}`)].join(
        '\n',
      ),
    ),
  )
  const reference = (id: number, font: boolean) => {
    const path = font ? 'owned/font.ART' : 'owned/background.ART'
    return {
      id,
      sourceEntry: 'art/interface/' + (font ? 'ownedFont.ART' : 'ownedBackground.ART'),
      path,
      sha256: hash(files.get(path)!),
    }
  }
  const declaration = {
    format: 'openarcanum-original-written-assets',
    version: 1,
    profile: 'original-written-bitmap-v1',
    interfaceMes: { path: 'owned/interface.mes', sha256: hash(files.get('owned/interface.mes')!) },
    fonts: fonts.map(id => reference(id, true)),
    backgrounds: backgrounds.map(id => reference(id, false)),
  }
  const reader = {
    async readBytes(path: string) {
      const b = files.get(path)
      return b && Buffer.from(b)
    },
  }
  return { files, declaration, reader, hash, art }
}
module.exports = { ownedWrittenFixture }
export type OwnedWrittenFixtures = { ownedWrittenFixture: typeof ownedWrittenFixture }
