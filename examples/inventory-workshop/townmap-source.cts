// SPDX-License-Identifier: GPL-3.0-or-later
// Complete independently authored SEC/TMI/BMP suppliers. No retail bytes.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
function createWorkshopTownmapSource(mapId: string) {
  const files = new Map<string, Buffer>()
  const put = (name: string, sourceEntry: string, bytes: Buffer) => {
    files.set(name, bytes)
    return { path: name, sourceEntry, sha256: createHash('sha256').update(bytes).digest('hex') }
  }
  const mes = put('source/Townmaps/townmap.mes', 'rules/townmap.mes', Buffer.from('{0}{<none>}\n{1}{Workshop town}\n'))
  const info = Buffer.alloc(48)
  info.writeInt32LE(2)
  info.writeInt32LE(1, 8)
  info.writeInt32LE(800, 12)
  info.writeInt32LE(400, 16)
  info.writeInt32LE(4, 20)
  info.writeInt32LE(2, 24)
  info.writeUInt32LE(4, 32)
  info.writeUInt32LE(4, 36)
  info.writeFloatLE(0.25, 40)
  const tmi = put('source/Townmaps/1.tmi', 'townmap/Workshop town/Workshop town.tmi', info)
  const sector = Buffer.alloc(4 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 4)
  sector.writeUInt32LE(1, 4 + 4096 * 4)
  sector.writeUInt32LE(0xaa0003, 8 + 4096 * 4)
  sector.writeInt32LE(1, 4 + 4096 * 4 + 4 + 4 + 4 + 12)
  const sec = put('source/Townmaps/0.sec', 'maps/Workshop/0.sec', sector)
  const tiles = Array.from({ length: 8 }, (_, index) => {
    const stride = 152,
      bitmap = Buffer.alloc(54 + stride * 50)
    bitmap.write('BM')
    bitmap.writeUInt32LE(bitmap.length, 2)
    bitmap.writeUInt32LE(54, 10)
    bitmap.writeUInt32LE(40, 14)
    bitmap.writeInt32LE(50, 18)
    bitmap.writeInt32LE(50, 22)
    bitmap.writeUInt16LE(1, 26)
    bitmap.writeUInt16LE(24, 28)
    bitmap.writeUInt32LE(stride * 50, 34)
    for (let y = 0; y < 50; y++)
      for (let x = 0; x < 50; x++) {
        const offset = 54 + y * stride + x * 3
        bitmap[offset] = 50 + index * 8
        bitmap[offset + 1] = 80
        bitmap[offset + 2] = 65
      }
    return {
      index,
      bitmap: put(
        `source/Townmaps/1-${index}.bmp`,
        `townmap/Workshop town/Workshop town${String(index).padStart(6, '0')}.bmp`,
        bitmap,
      ),
    }
  })
  files.set(
    'rules/OriginalTownmaps.json',
    Buffer.from(
      JSON.stringify(
        {
          format: 'openarcanum-original-townmaps',
          version: 1,
          profile: 'native-isometric-townmap-v1',
          townmapMes: mes,
          townmaps: [{ townmapId: 1, tmi, tiles }],
          sectors: [{ mapId, sector: sec }],
        },
        null,
        2,
      ) + '\n',
    ),
  )
  return files
}
module.exports = { createWorkshopTownmapSource }
export type WorkshopTownmapSource = typeof createWorkshopTownmapSource
