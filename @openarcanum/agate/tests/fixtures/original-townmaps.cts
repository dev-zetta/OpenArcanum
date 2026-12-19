// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored, complete SEC/TMI/BMP bytes. No retail content.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const MAP = 'Owned townmap',
  TOWNMAP = 1
function createOwnedTownmapFixture() {
  const files = new Map<string, Buffer>()
  const put = (name: string, sourceEntry: string, bytes: Buffer) => {
    files.set(name, bytes)
    return { path: name, sourceEntry, sha256: createHash('sha256').update(bytes).digest('hex') }
  }
  const mes = put(
    'Townmaps/townmap.mes',
    'rules/townmap.mes',
    Buffer.from('{0}{<none>}\n{1}{Owned town [w:1]}\n{2}{Other town}\n'),
  )
  const info = (id: number) => {
    const bytes = Buffer.alloc(48)
    bytes.writeInt32LE(2)
    bytes.writeInt32LE(id, 8)
    bytes.writeInt32LE(800, 12)
    bytes.writeInt32LE(400, 16)
    bytes.writeInt32LE(4, 20)
    bytes.writeInt32LE(2, 24)
    bytes.writeUInt32LE(12, 32)
    bytes.writeUInt32LE(10, 36)
    bytes.writeFloatLE(0.25, 40)
    return bytes
  }
  const tmi = put('Townmaps/1.tmi', 'townmap/Owned town/Owned town.tmi', info(1))
  const second = put('Townmaps/2.tmi', 'townmap/Other town/Other town.tmi', info(2))
  const bytes = Buffer.alloc(4 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 4)
  let offset = 4 + 4096 * 4
  bytes.writeUInt32LE(1, offset)
  offset += 4 // no roofs
  bytes.writeUInt32LE(0xaa0003, offset)
  offset += 4
  bytes.writeUInt32LE(0, offset)
  offset += 4 // no tile scripts
  offset += 12 // empty sector script
  bytes.writeInt32LE(TOWNMAP, offset) // full 24-byte metadata; empty object footer
  const sector = put('Townmaps/0.sec', 'maps/Owned townmap/0.sec', bytes)
  const bitmap = (index: number) => {
    const stride = 152,
      bmp = Buffer.alloc(54 + stride * 50)
    bmp.write('BM')
    bmp.writeUInt32LE(bmp.length, 2)
    bmp.writeUInt32LE(54, 10)
    bmp.writeUInt32LE(40, 14)
    bmp.writeInt32LE(50, 18)
    bmp.writeInt32LE(50, 22)
    bmp.writeUInt16LE(1, 26)
    bmp.writeUInt16LE(24, 28)
    bmp.writeUInt32LE(stride * 50, 34)
    bmp.fill(32 + index * 16, 54)
    return put(`Townmaps/1-${index}.bmp`, `townmap/Owned town/Owned town${String(index).padStart(6, '0')}.bmp`, bmp)
  }
  const descriptor = {
    format: 'openarcanum-original-townmaps',
    version: 1,
    profile: 'native-isometric-townmap-v1',
    townmapMes: mes,
    townmaps: [
      { townmapId: 1, tmi, tiles: Array.from({ length: 8 }, (_, index) => ({ index, bitmap: bitmap(index) })) },
      { townmapId: 2, tmi: second, tiles: [] },
    ],
    sectors: [{ mapId: MAP, sector }],
  }
  return {
    files,
    descriptor,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
    sector,
    tmi,
    mes,
  }
}
export interface OwnedTownmapFixtures {
  createOwnedTownmapFixture: typeof createOwnedTownmapFixture
  MAP: typeof MAP
  TOWNMAP: typeof TOWNMAP
}
module.exports = { createOwnedTownmapFixture, MAP, TOWNMAP }
