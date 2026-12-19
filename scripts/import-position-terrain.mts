// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { parseOriginalSector } =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
const { parseOriginalTileNames, decodeOriginalGroundArtId } =
  require('@openarcanum/original-formats/maps/OriginalGroundArt') as typeof import('@openarcanum/original-formats/maps/OriginalGroundArt')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
export interface ImportPositionTerrainOptions {
  archive: string
  maps: readonly string[]
  output: string
}

/** Retain whole SECs and their original tile-name table. The runtime resolves
 * every terrain sample from these hashed bytes. Existing imports are preserved
 * and changed input is published as a separate candidate. Retail bytes remain
 * private; this tool does not embed or download original game assets. */
export async function importPositionTerrain(options: ImportPositionTerrainOptions) {
  if (
    !options.archive ||
    !options.output ||
    !Array.isArray(options.maps) ||
    !options.maps.length ||
    options.maps.length > 64 ||
    new Set(options.maps.map(name => name.toLowerCase())).size !== options.maps.length ||
    options.maps.some(
      name => !name || name.length > 256 || /[\\/:\x00-\x1f\x7f]/.test(name) || name === '.' || name === '..',
    )
  )
    throw Error('Terrain import requires archive, output and unique map names')
  const filename = path.resolve(options.archive),
    before = await fs.stat(filename)
  if (!before.isFile()) throw Error('Terrain source must be an archive file')
  const archive = new StreamZip.async({ file: filename }),
    files = new Map<string, Buffer>()
  try {
    const entries = await archive.entries(),
      names = Object.keys(entries).sort()
    const tables = names.filter(name => /(?:^|\/)art\/tile\/tilename\.mes$/i.test(name))
    if (tables.length !== 1) throw Error('Terrain import requires one original art/tile/tilename.mes')
    const read = async (entry: string, max: number): Promise<Buffer> => {
      const record = entries[entry]
      if (!record || record.isDirectory || record.size < 1 || record.size > max)
        throw Error('Missing or oversized terrain member: ' + entry)
      const bytes = await archive.entryData(entry)
      if (bytes.length !== record.size) throw Error('Terrain member size changed: ' + entry)
      return bytes
    }
    const tableBytes = await read(tables[0], 1024 * 1024),
      table = parseOriginalTileNames(tableBytes, tables[0])
    const tablePath = 'OriginalPositionTerrain/tilename.mes'
    files.set(tablePath, tableBytes)
    const tileNames = { path: tablePath, sourceEntry: tables[0], sha256: hash(tableBytes) }
    const sectors: {
      mapId: string
      sector: { path: string; sourceEntry: string; sha256: string }
      tileNames: typeof tileNames
    }[] = []
    let totalBytes = tableBytes.length,
      wetTiles = 0
    for (const mapId of [...options.maps].sort()) {
      const matching = names.filter(name => {
        const match = name.match(/(?:^|\/)maps\/([^/]+)\/(\d+)\.sec$/i)
        return match && match[1].toLowerCase() === mapId.toLowerCase()
      })
      if (!matching.length || matching.length > 256) throw Error('Map requires 1..256 captured SECs: ' + mapId)
      const coordinates = new Set<string>()
      for (const entry of matching) {
        if (sectors.length >= 1000) throw Error('Terrain import exceeds bounded sector count')
        const bytes = await read(entry, 16 * 1024 * 1024),
          parsed = parseOriginalSector(bytes, entry)
        totalBytes += bytes.length
        if (totalBytes > 64 * 1024 * 1024) throw Error('Terrain import exceeds 64 MiB retained bytes')
        const coordinate = `${parsed.sector.x},${parsed.sector.y}`
        if (coordinates.has(coordinate)) throw Error('Ambiguous terrain sector: ' + entry)
        coordinates.add(coordinate)
        // Parse and validate the complete source, including every tile selector;
        // no sparse witness or assumed-dry fallback can silently fill gaps.
        for (const rawId of parsed.groundAids) {
          // Match the runtime's 004EBB30 selector, including facade-associated
          // terrain. Full ART filename/facade lookup is a separate operation.
          const fields = decodeOriginalGroundArtId(rawId).fields
          const flippable = fields.type === 0 ? fields.flippableBase : fields.flippable
          const group = fields.outdoor
            ? flippable
              ? table.outdoorFlippable
              : table.outdoorNonFlippable
            : flippable
              ? table.indoorFlippable
              : table.indoorNonFlippable
          const row = group[fields.type === 0 ? fields.base : fields.tile]
          if (!row) throw Error('Unresolved terrain tile-name metadata: ' + entry)
          if (row.flags & 2) wetTiles++
        }
        const sectorPath = `OriginalPositionTerrain/${sectors.length}.sec`
        files.set(sectorPath, bytes)
        sectors.push({ mapId, sector: { path: sectorPath, sourceEntry: entry, sha256: hash(bytes) }, tileNames })
      }
    }
    const after = await fs.stat(filename)
    if (
      before.size !== after.size ||
      before.mtimeMs !== after.mtimeMs ||
      before.ctimeMs !== after.ctimeMs ||
      before.ino !== after.ino
    )
      throw Error('Terrain archive changed during import')
    const descriptor = {
      format: 'openarcanum-original-position-terrain',
      version: 1,
      profile: 'original-sec-tile-metadata-v1',
      sectors,
    }
    files.set('rules/OriginalPositionTerrain.json', json(descriptor))
    const identity = hash(json(descriptor))
    files.set(
      'TerrainImport.json',
      json({
        format: 'openarcanum-position-terrain-import',
        version: 1,
        contentId: identity,
        maps: [...options.maps].sort(),
        sectors: sectors.length,
        wetTiles,
        retainedBytes: totalBytes,
        files: [...files].map(([name, bytes]) => ({ path: name, bytes: bytes.length, sha256: hash(bytes) })),
      }),
    )
    return { ...(await publishArtFiles(files, options.output, identity)), sectors: sectors.length, wetTiles }
  } finally {
    await archive.close()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    maps: string[] = [],
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index],
      value = args[index + 1]
    if (!['--archive', '--output', '--map'].includes(key) || !value || (key !== '--map' && values[key]))
      throw Error('Usage: import-position-terrain --archive ZIP --map MAP [--map MAP] --output DIRECTORY')
    if (key === '--map') maps.push(value)
    else values[key] = value
  }
  console.log(
    JSON.stringify(
      await importPositionTerrain({ archive: values['--archive'], output: values['--output'], maps }),
      null,
      2,
    ),
  )
}
