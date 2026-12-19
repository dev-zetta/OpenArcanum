// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native-layout SEC/TMI/BMP/JMP suppliers for two owned maps.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
function relocationSources(mapIds: readonly string[]) {
  const files = new Map<string, Buffer>()
  const put = (name: string, sourceEntry: string, bytes: Buffer) => {
    files.set(name, bytes)
    return { path: name, sourceEntry, sha256: createHash('sha256').update(bytes).digest('hex') }
  }
  const tileNames = put(
    'source/relocations/tilename.mes',
    'art/tile/tilename.mes',
    Buffer.from('{0}{dry 5}\n{1}{wet/s 7}\n{100}{out 5}\n{200}{ind 5}\n{300}{inf 5}\n'),
  )
  const townmapMes = put(
    'source/relocations/townmap.mes',
    'rules/townmap.mes',
    Buffer.from('{1}{Owned camp}\n{2}{Owned expedition}\n'),
  )
  const terrainSectors: { mapId: string; sector: ReturnType<typeof put>; tileNames: typeof tileNames }[] = []
  const townmapSectors: { mapId: string; sector: ReturnType<typeof put> }[] = []
  const townmaps = mapIds.map((mapId, mapIndex) => {
    const id = mapIndex + 1,
      name = mapIndex === 0 ? 'Owned camp' : 'Owned expedition'
    const sectorBytes = Buffer.alloc(4 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 4)
    for (let x = 0; x < 64; x++)
      for (let y = 0; y < 64; y++) {
        const wet = mapIndex === 1 || (x === 12 && y === 10)
        sectorBytes.writeUInt32LE(wet ? 0x00400180 : 0x180, 4 + (x * 64 + y) * 4)
      }
    const tail = 4 + 4096 * 4
    sectorBytes.writeUInt32LE(1, tail)
    sectorBytes.writeUInt32LE(0xaa0003, tail + 4)
    sectorBytes.writeInt32LE(id, tail + 24)
    const sector = put(`source/relocations/${id}/0.sec`, `maps/${mapId}/0.sec`, sectorBytes)
    terrainSectors.push({ mapId, sector, tileNames })
    townmapSectors.push({ mapId, sector })
    const info = Buffer.alloc(48)
    info.writeInt32LE(2)
    info.writeInt32LE(id, 8)
    info.writeInt32LE(2560, 12)
    info.writeInt32LE(1280, 16)
    info.writeInt32LE(8, 20)
    info.writeInt32LE(8, 24)
    info.writeUInt32LE(5, 32)
    info.writeUInt32LE(3, 36)
    info.writeFloatLE(0.25, 40)
    const tmi = put(`source/relocations/${id}/map.tmi`, `townmap/${name}/${name}.tmi`, info)
    const tiles = Array.from({ length: 64 }, (_, index) => {
      const bmp = Buffer.alloc(54 + 240 * 40)
      bmp.write('BM')
      bmp.writeUInt32LE(bmp.length, 2)
      bmp.writeUInt32LE(54, 10)
      bmp.writeUInt32LE(40, 14)
      bmp.writeInt32LE(80, 18)
      bmp.writeInt32LE(40, 22)
      bmp.writeUInt16LE(1, 26)
      bmp.writeUInt16LE(24, 28)
      bmp.writeUInt32LE(240 * 40, 34)
      bmp.fill(40 + index, 54)
      return {
        index,
        bitmap: put(
          `source/relocations/${id}/${index}.bmp`,
          `townmap/${name}/${name}${String(index).padStart(6, '0')}.bmp`,
          bmp,
        ),
      }
    })
    return { townmapId: id, tmi, tiles }
  })
  return {
    files,
    terrain: {
      format: 'openarcanum-original-position-terrain',
      version: 1,
      profile: 'original-sec-tile-metadata-v1',
      sectors: terrainSectors,
    },
    townmaps: {
      format: 'openarcanum-original-townmaps',
      version: 1,
      profile: 'native-isometric-townmap-v1',
      townmapMes,
      townmaps,
      sectors: townmapSectors,
    },
  }
}

/** These records are authored directly from the wire layout, independently of
 * the projected Travel rules. Runtime [X,Y] pairs are written as original
 * [Y,X] pairs, transposing the coordinate system exactly once. */
function jumpSources(mapIds: readonly string[]) {
  if (mapIds.length !== 2) throw new Error('Owned jump suppliers require exactly two maps')
  const files = new Map<string, Buffer>()
  const put = (name: string, sourceEntry: string, bytes: Buffer) => {
    files.set(name, bytes)
    return { path: name, sourceEntry, sha256: createHash('sha256').update(bytes).digest('hex') }
  }
  const mapList = put(
    'source/jumps/MapList.mes',
    'rules/MapList.mes',
    Buffer.from(`{5000}{${mapIds[0]},5,3}\n{5001}{${mapIds[1]},5,2}\n`),
  )
  const camp = Buffer.alloc(4 + 2 * 32)
  camp.writeInt32LE(2)
  // Camp [3,1] -> expedition [3,9], retaining uninterpreted nonzero words.
  camp.writeUInt32LE(0x80000001, 4)
  camp.writeUInt32LE(0x12345678, 8)
  camp.writeUInt32LE(1, 12)
  camp.writeUInt32LE(3, 16)
  camp.writeInt32LE(2, 20)
  camp.writeUInt32LE(0x90abcdef, 24)
  camp.writeUInt32LE(9, 28)
  camp.writeUInt32LE(3, 32)
  // Destination -1 selects the current map; it is not a MapList registry key.
  camp.writeUInt32LE(0x40000002, 36)
  camp.writeUInt32LE(0x87654321, 40)
  camp.writeUInt32LE(10, 44)
  camp.writeUInt32LE(1, 48)
  camp.writeInt32LE(-1, 52)
  camp.writeUInt32LE(0xfedcba09, 56)
  camp.writeUInt32LE(10, 60)
  camp.writeUInt32LE(12, 64)
  const expedition = Buffer.alloc(4 + 32)
  expedition.writeInt32LE(1)
  expedition.writeUInt32LE(0x20000004, 4)
  expedition.writeUInt32LE(0x10203040, 8)
  expedition.writeUInt32LE(10, 12)
  expedition.writeUInt32LE(3, 16)
  expedition.writeInt32LE(1, 20)
  expedition.writeUInt32LE(0x50607080, 24)
  expedition.writeUInt32LE(2, 28)
  expedition.writeUInt32LE(3, 32)
  const maps = [camp, expedition].map((bytes, index) => ({
    mapId: mapIds[index]!,
    mapListKey: 5000 + index,
    jumps: put(`source/jumps/${index + 1}/map.jmp`, `maps/${mapIds[index]}/map.jmp`, bytes),
  }))
  return {
    files,
    jumpPoints: { format: 'openarcanum-original-jump-points', version: 1, profile: 'native-map-jmp-v1', mapList, maps },
  }
}
export interface RelocationSourcesFixtures {
  relocationSources: typeof relocationSources
  jumpSources: typeof jumpSources
}
module.exports = { relocationSources, jumpSources }
