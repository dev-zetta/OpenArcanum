// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native SEC/MES bytes; no retail terrain admission.
import type {
  OriginalItemBirthTerrain,
  OriginalItemBirthTerrainInput,
} from '../../dist-types/server/authority/OriginalItemBirthTerrain'
const { createHash } = require('node:crypto') as typeof import('node:crypto')
interface Api {
  captureOriginalItemBirthTerrain(input: OriginalItemBirthTerrainInput): OriginalItemBirthTerrain
}
type Point = [number, number]
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function originalItemBirthTerrainFixture(api: Api, initialMetadata = 0) {
  const sectors = new Map<string, Buffer>(),
    flags = new Map<string, number>(),
    proofs = new Map<string, OriginalItemBirthTerrain>(),
    files = new Map<string, Buffer>()
  const locationKey = (mapId: string, point: readonly number[]) => JSON.stringify([mapId, point])
  const inputAt = (mapId: string, point: Point): OriginalItemBirthTerrainInput => {
    const id = ((BigInt(Math.floor(point[0] / 64)) << 26n) | BigInt(Math.floor(point[1] / 64))).toString()
    if (!sectors.has(id)) {
      const ground = Buffer.alloc(4096 * 4)
      for (let index = 0; index < 4096; index++) ground.writeUInt32LE(0x80, index * 4)
      sectors.set(
        id,
        Buffer.concat([
          Buffer.alloc(4),
          ground,
          Buffer.from([1, 0, 0, 0]),
          Buffer.from([4, 0, 0xaa, 0]),
          Buffer.alloc(4 + 12 + 24 + 512 + 4),
        ]),
      )
    }
    const metadata = flags.get(locationKey(mapId, point)) ?? initialMetadata
    if (metadata !== 0 && metadata !== 2) throw new Error('Owned terrain fixture supplies only native dry/wet flags')
    const names = Buffer.from(`{0}{own${metadata ? '/s' : ''} 5}\n{200}{own${metadata ? '/s' : ''} 5}`),
      sector = sectors.get(id)!
    files.set(`source/${id}.sec`, sector)
    files.set(`source/tilename-${metadata}.mes`, names)
    return {
      mapId,
      location: [...point],
      sector: { bytes: sector, sourceEntry: `owned/${id}.sec`, sha256: hash(sector) },
      tileNames: { bytes: names, sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) },
    }
  }
  const terrainAt = (mapId: string, point: Point) => {
    const key = locationKey(mapId, point)
    let value = proofs.get(key)
    if (!value) {
      value = api.captureOriginalItemBirthTerrain(inputAt(mapId, point))
      proofs.set(key, value)
    }
    return value
  }
  const descriptor = (mapId: string, points: readonly Point[]) => ({
    format: 'openarcanum-original-item-birth-terrain',
    version: 1,
    profile: 'original-sec-tile-metadata-v1',
    tiles: points.map(point => {
      const input = inputAt(mapId, point),
        id = input.sector.sourceEntry.split('/').at(-1),
        metadata = flags.get(locationKey(mapId, point)) ?? initialMetadata
      return {
        mapId,
        location: [...point],
        sector: { path: `source/${id}`, sha256: input.sector.sha256, sourceEntry: input.sector.sourceEntry },
        tileNames: {
          path: `source/tilename-${metadata}.mes`,
          sha256: input.tileNames.sha256,
          sourceEntry: input.tileNames.sourceEntry,
        },
      }
    }),
  })
  return {
    files,
    inputAt,
    terrainAt,
    descriptor,
    reader: {
      async readBytes(name: string) {
        const bytes = files.get(name)
        return bytes && Buffer.from(bytes)
      },
    },
    setMetadata(mapId: string, point: Point, metadata: number) {
      const key = locationKey(mapId, point)
      flags.set(key, metadata)
      proofs.delete(key)
    },
  }
}
module.exports = { originalItemBirthTerrainFixture }
export type OwnedOriginalItemBirthTerrainFixtures = {
  originalItemBirthTerrainFixture: typeof originalItemBirthTerrainFixture
}
