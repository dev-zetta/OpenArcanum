// SPDX-License-Identifier: GPL-3.0-or-later
import { parseOriginalJumpPoints, parseOriginalMapList, parseOriginalMapProperties } from '@openarcanum/original-formats/maps/OriginalMap'
import { parseOriginalSector, type OriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'

export interface MaterializedMapDescriptor {
  readonly id: number
  readonly name: string
  readonly startX: number
  readonly startY: number
  readonly widthTiles: number
  readonly heightTiles: number
  readonly sectorFiles: readonly string[]
  readonly jumpPointCount: number
}

export interface MaterializedSectorSummary {
  readonly mapName: string
  readonly sectorFile: string
  readonly lights: number
  readonly tileScripts: number
  readonly objects: number
  readonly musicScheme: number
  readonly ambientScheme: number
}

/**
 * On-demand streaming retail world materializer (Phase C4).
 * Reads any of the 81 Arcanum 1.0.7.4 maps, 1,663 sectors, jump points,
 * ART sprites, and audio directly from RetailDatVirtualFs without unpacking
 * gigabytes of duplicate files to disk.
 */
export class RetailWorldMaterializer {
  readonly vfs: RetailDatVirtualFs
  #mapsCache: readonly MaterializedMapDescriptor[] | null = null

  constructor(vfs: RetailDatVirtualFs) {
    this.vfs = vfs
  }

  async listMaps(): Promise<readonly MaterializedMapDescriptor[]> {
    if (this.#mapsCache) return this.#mapsCache
    const mapListBytes = await this.vfs.readBytes('rules/maplist.mes')
    const parsedMaps = parseOriginalMapList(mapListBytes, 'rules/MapList.mes')

    const descriptors: MaterializedMapDescriptor[] = []
    for (const entry of parsedMaps.maps) {
      const mapPrefix = `maps/${entry.name.toLowerCase()}/`
      const sectorFiles = this.vfs.list(mapPrefix)
        .filter(e => e.normalizedPath.endsWith('.sec'))
        .map(e => e.displayPath)
      let widthTiles = 0
      let heightTiles = 0
      const prpPath = `${mapPrefix}map.prp`
      if (this.vfs.has(prpPath)) {
        try {
          const prp = parseOriginalMapProperties(await this.vfs.readBytes(prpPath), prpPath)
          widthTiles = prp.originalWidthTiles
          heightTiles = prp.originalHeightTiles
        } catch { /* retain defaults */ }
      }
      let jumpPointCount = 0
      const jmpPath = `${mapPrefix}map.jmp`
      if (this.vfs.has(jmpPath)) {
        try {
          jumpPointCount = parseOriginalJumpPoints(await this.vfs.readBytes(jmpPath), jmpPath).points.length
        } catch { /* retain 0 */ }
      }
      descriptors.push(Object.freeze({
        id: entry.runtimeMapId,
        name: entry.name,
        startX: entry.originalStart[0],
        startY: entry.originalStart[1],
        widthTiles,
        heightTiles,
        sectorFiles: Object.freeze(sectorFiles),
        jumpPointCount,
      }))
    }
    this.#mapsCache = Object.freeze(descriptors)
    return this.#mapsCache
  }

  async materializeSector(sectorVirtualPath: string): Promise<OriginalSector> {
    const bytes = await this.vfs.readBytes(sectorVirtualPath)
    return parseOriginalSector(bytes, sectorVirtualPath)
  }

  async summarizeMapSectors(mapName: string, limit = 8): Promise<readonly MaterializedSectorSummary[]> {
    const maps = await this.listMaps()
    const target = maps.find(m => m.name.toLowerCase() === mapName.toLowerCase())
    if (!target) throw new Error(`Unknown retail map: ${mapName}`)
    const out: MaterializedSectorSummary[] = []
    for (const sectorFile of target.sectorFiles.slice(0, Math.max(1, limit))) {
      const parsed = await this.materializeSector(sectorFile)
      out.push(Object.freeze({
        mapName: target.name,
        sectorFile,
        lights: parsed.lights.length,
        tileScripts: parsed.tileScripts.length,
        objects: parsed.objects.length,
        musicScheme: parsed.metadata?.sounds.musicScheme ?? 0,
        ambientScheme: parsed.metadata?.sounds.ambientScheme ?? 0,
      }))
    }
    return Object.freeze(out)
  }

  async readArtBytes(virtualPath: string): Promise<Buffer> {
    return this.vfs.readBytes(virtualPath)
  }

  async readAudioBytes(virtualPath: string): Promise<Buffer> {
    return this.vfs.readBytes(virtualPath)
  }
}
