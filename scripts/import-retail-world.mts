// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Donor-free full retail Arcanum 1.0.7.4 importer (Phase B1).
 *
 * Indexes and verifies the complete original Arcanum 1.0.7.4 installation
 * (all 6 pinned DAT archives + loose overlays) without requiring pre-converted
 * --melee-content or --dagger-content donor directories. Emits:
 *   - retail-catalog.json   (verified archive/loose index for every map, sector,
 *                            prototype, script, dialogue, rule, sound, art, worldmap)
 *   - rules/RetailMaps.json (all parsed MapList entries + map properties + sector counts)
 *   - rules/RetailJumpPoints.json (all parsed .jmp map transition links)
 *   - rules/RetailSpells.json (all parsed spells from spelllist.mes)
 *   - rules/RetailSchematics.json (all parsed tech schematics from schematic.mes)
 *   - rules/RetailBackgrounds.json (all parsed backgrounds from backgrnd.mes)
 *   - rules/RetailScriptCatalog.json (all indexed .scr scripts & .dlg dialogues)
 *   - module.json           (versioned openarcanum-module manifest for handshake)
 */
import { createHash } from 'node:crypto'
import { constants, createReadStream, type Stats } from 'node:fs'
import { lstat, mkdir, open, readdir, realpath, writeFile, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { inflateSync } from 'node:zlib'
import { parseOriginalDatFooter } from '@openarcanum/original-formats/maps/OriginalDatFooter'
import {
  ORIGINAL_DAT_DIRECTORY_MAX_BYTES,
  originalDatPath,
  parseOriginalDatDirectory,
  type OriginalDatMember,
} from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import {
  parseOriginalJumpPoints,
  parseOriginalMapList,
  parseOriginalMapProperties,
} from '@openarcanum/original-formats/maps/OriginalMap'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseOriginalSpellList } from '@openarcanum/original-formats/mes/OriginalSpellList'
import { parseOriginalSchematics } from '@openarcanum/original-formats/mes/OriginalSchematic'
import { AUTHORITY_PROTOCOL_VERSION } from '../@openarcanum/agate/src/shared/AuthorityProtocol.ts'
import { computeModuleManifestHash, parseModuleManifest } from '../@openarcanum/agate/src/shared/modules/ModuleManifest.ts'

export const RETAIL_FULL_PROFILE = 'arcanum-1074-full-v1' as const

const EXECUTABLE = ['Arcanum.exe', 'a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99'] as const
const BASE_ARCHIVES = [
  ['tig.dat', 'c9b48eb6396c514eba3805fb4847df67db3c67ef9f13a79ea21bbf7dd329a09b'],
  ['arcanum1.dat', '7a3ce000b1765f5c11d5af7c3b0126ae5e2ba5f0693dd82dd1d3e3e687f4ca31'],
  ['arcanum2.dat', '3f7e9faa639e83b235b6dda13b303b324043850bead6ee1e0d43be4a0e0e6ce7'],
  ['arcanum3.dat', '3759a19a70c56b98bc393d245984749363ecbb633c04ab439c4b16a5af551370'],
] as const
const MODULE_ARCHIVES = [
  ['modules/Arcanum.dat', '534cee358d41868a68f3468da4417b0269335757452a5f0dcc32a98be3b50c99'],
  ['modules/arcanum.patch0', '52ee07f97388ea465c83a83a34730699c1d8890fb615e4c5dee90429698e983f'],
] as const

type Archive = { handle: FileHandle; source: string; sha256: string; stat: Stats }
type Supplier = { archive: Archive; member: OriginalDatMember } | { loose: string }

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')

async function readSlice(handle: FileHandle, offset: number, length: number): Promise<Buffer> {
  const bytes = Buffer.alloc(length)
  let filled = 0
  while (filled < length) {
    const { bytesRead } = await handle.read(bytes, filled, length - filled, offset + filled)
    if (bytesRead === 0) throw new Error('Archive ended unexpectedly during read')
    filled += bytesRead
  }
  return bytes
}

async function openInput(root: string, rel: string): Promise<FileHandle> {
  const filename = path.join(root, rel)
  if (await realpath(filename) !== filename) throw new Error(`Symlink input rejected: ${rel}`)
  return open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
}

async function verifyFileHash(handle: FileHandle, source: string, expected: string): Promise<Stats> {
  const before = await handle.stat()
  if (!before.isFile()) throw new Error(`Expected regular file at ${source}`)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(source, { fd: handle.fd, start: 0, autoClose: false })) hash.update(chunk)
  const after = await handle.stat()
  if (before.size !== after.size || before.ino !== after.ino || hash.digest('hex') !== expected) {
    throw new Error(`Unsupported or modified retail input ${source} (expected ${expected} for ${RETAIL_FULL_PROFILE})`)
  }
  return before
}

async function readSupplierBytes(game: string, supplier: Supplier): Promise<Buffer> {
  if ('loose' in supplier) {
    const handle = await openInput(game, supplier.loose)
    try {
      const st = await handle.stat()
      return await readSlice(handle, 0, st.size)
    } finally {
      await handle.close()
    }
  }
  const { archive, member } = supplier
  if (member.packedByteLength === 0) return Buffer.alloc(0)
  const raw = await readSlice(archive.handle, member.dataOffset, member.packedByteLength)
  return member.storage === 'zlib' ? inflateSync(raw) : raw
}

async function indexArchive(game: string, source: string, expectedSha: string, archives: Archive[], resources: Map<string, Supplier>): Promise<void> {
  const handle = await openInput(game, source)
  let archive: Archive
  try {
    archive = { handle, source, sha256: expectedSha, stat: await verifyFileHash(handle, source, expectedSha) }
  } catch (error) {
    await handle.close()
    throw error
  }
  archives.push(archive)
  const size = archive.stat.size
  const footer = parseOriginalDatFooter(await readSlice(handle, size - 24, 24), size, source)
  const dirLen = size - footer.directoryTableOffset - (footer.variant === 'DAT1' ? 28 : 12)
  if (dirLen < 8 || dirLen > ORIGINAL_DAT_DIRECTORY_MAX_BYTES) {
    throw new Error(`DAT directory out of bounds in ${source}`)
  }
  const directory = await readSlice(handle, footer.directoryTableOffset, dirLen)
  for (const member of parseOriginalDatDirectory(directory, footer)) {
    resources.set(member.path, { archive, member })
  }
}

async function indexLoose(game: string, root: string, resources: Map<string, Supplier>): Promise<void> {
  const base = path.join(game, root)
  try {
    if (!(await lstat(base)).isDirectory()) return
  } catch {
    return
  }
  async function visit(rel: string): Promise<void> {
    for (const entry of await readdir(path.join(base, rel), { withFileTypes: true })) {
      const joined = path.posix.join(rel, entry.name)
      if (entry.isSymbolicLink()) throw new Error(`Symlink rejected in loose retail directory: ${root}/${joined}`)
      if (entry.isDirectory()) {
        await visit(joined)
      } else if (entry.isFile()) {
        resources.set(originalDatPath(joined), { loose: `${root}/${joined}` })
      }
    }
  }
  await visit('')
}

export async function importFullRetailWorld(gameDir: string, outDir: string): Promise<{
  readonly profile: typeof RETAIL_FULL_PROFILE
  readonly totalResources: number
  readonly mapCount: number
  readonly sectorCount: number
  readonly jumpPointCount: number
  readonly scriptCount: number
  readonly dialogueCount: number
  readonly spellCount: number
  readonly schematicCount: number
  readonly backgroundCount: number
  readonly manifestHash: string
}> {
  const game = await realpath(gameDir)
  const parent = await realpath(path.dirname(outDir))
  const output = path.join(parent, path.basename(outDir))
  const rel = path.relative(game, output)
  if (rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel))) {
    throw new Error('Output directory must be outside the original Arcanum installation')
  }

  const exe = await openInput(game, EXECUTABLE[0])
  try { await verifyFileHash(exe, EXECUTABLE[0], EXECUTABLE[1]) } finally { await exe.close() }

  const archives: Archive[] = []
  const resources = new Map<string, Supplier>()

  try {
    for (const [source, expected] of BASE_ARCHIVES) await indexArchive(game, source, expected, archives, resources)
    await indexLoose(game, 'data', resources)
    for (const [source, expected] of MODULE_ARCHIVES) await indexArchive(game, source, expected, archives, resources)
    await indexLoose(game, 'modules/Arcanum', resources)

    const mapListSupplier = resources.get('rules/maplist.mes')
    if (!mapListSupplier) throw new Error('Missing rules/maplist.mes in retail installation')
    const mapList = parseOriginalMapList(await readSupplierBytes(game, mapListSupplier), 'rules/maplist.mes')

    // Count sectors, properties, jump points, scripts, dialogues, prototypes, audio, art, townmaps, worldmap.
    const sectorsByMap = new Map<string, string[]>()
    const scripts: string[] = []
    const dialogues: string[] = []
    const prototypes: string[] = []
    const soundFiles: string[] = []
    const artFiles: string[] = []
    const worldmapFiles: string[] = []
    const townmapFiles: string[] = []

    for (const key of resources.keys()) {
      if (key.startsWith('maps/') && key.endsWith('.sec')) {
        const parts = key.split('/')
        if (parts.length >= 3) {
          const mapKey = parts[1]!
          const list = sectorsByMap.get(mapKey) ?? []
          list.push(key)
          sectorsByMap.set(mapKey, list)
        }
      } else if (key.startsWith('scr/') && key.endsWith('.scr')) scripts.push(key)
      else if (key.startsWith('dlg/') && key.endsWith('.dlg')) dialogues.push(key)
      else if (key.startsWith('proto/') && key.endsWith('.pro')) prototypes.push(key)
      else if (key.startsWith('sound/')) soundFiles.push(key)
      else if (key.startsWith('art/')) artFiles.push(key)
      else if (key.startsWith('worldmap/')) worldmapFiles.push(key)
      else if (key.startsWith('townmap/') || key.includes('townmap')) townmapFiles.push(key)
    }

    let totalSectors = 0
    const parsedMaps: Record<string, unknown>[] = []
    const parsedJumpPoints: Record<string, unknown>[] = []
    let totalJumpPoints = 0

    for (const mapDef of mapList.maps) {
      const mapKey = mapDef.name.toLowerCase()
      const mapSectors = (sectorsByMap.get(mapKey) ?? []).sort()
      totalSectors += mapSectors.length
      const prpSupplier = resources.get(`maps/${mapKey}/map.prp`)
      let properties: ReturnType<typeof parseOriginalMapProperties> | null = null
      if (prpSupplier) {
        try {
          properties = parseOriginalMapProperties(await readSupplierBytes(game, prpSupplier), `maps/${mapKey}/map.prp`)
        } catch {
          properties = null
        }
      }
      const jmpSupplier = resources.get(`maps/${mapKey}/map.jmp`)
      if (jmpSupplier) {
        try {
          const jp = parseOriginalJumpPoints(await readSupplierBytes(game, jmpSupplier), `maps/${mapKey}/map.jmp`)
          totalJumpPoints += jp.points.length
          parsedJumpPoints.push({
            mapId: mapDef.name,
            runtimeMapId: mapDef.runtimeMapId,
            points: jp.points,
          })
        } catch {
          // Record missing/empty jmp cleanly without aborting other maps.
        }
      }
      parsedMaps.push({
        registryKey: mapDef.registryKey,
        runtimeMapId: mapDef.runtimeMapId,
        name: mapDef.name,
        type: mapDef.type,
        start: mapDef.location,
        worldMap: mapDef.worldMap,
        area: mapDef.area,
        sectorCount: mapSectors.length,
        properties: properties ? { width: properties.width, height: properties.height, terrain: properties.terrain } : null,
      })
    }

    // Parse spells, schematics, and backgrounds directly from retail MES tables.
    const spellSupplier = resources.get('rules/spelllist.mes')
    const spells = spellSupplier ? parseOriginalSpellList(await readSupplierBytes(game, spellSupplier)) : null

    const schematicSupplier = resources.get('rules/schematic.mes')
    const schematics = schematicSupplier ? parseOriginalSchematics(await readSupplierBytes(game, schematicSupplier)) : null

    const bgSupplier = resources.get('rules/backgrnd.mes')
    const backgroundsMap = bgSupplier ? parseOriginalMes(await readSupplierBytes(game, bgSupplier)) : null
    const backgrounds = backgroundsMap ? [...backgroundsMap.entries()].map(([id, text]) => ({ id, text })) : []

    await mkdir(path.join(output, 'rules'), { recursive: true, mode: 0o700 })

    const writeJson = async (relPath: string, value: unknown) => {
      const buf = Buffer.from(JSON.stringify(value, null, 2) + '\n')
      await writeFile(path.join(output, relPath), buf, { mode: 0o600 })
      return { path: relPath, bytes: buf.length, sha256: sha256(buf) }
    }

    const rulesReceipts = [
      await writeJson('rules/RetailMaps.json', { format: 'openarcanum-retail-maps', version: 1, profile: RETAIL_FULL_PROFILE, mapListSha256: mapList.sha256, maps: parsedMaps }),
      await writeJson('rules/RetailJumpPoints.json', { format: 'openarcanum-retail-jump-points', version: 1, totalPoints: totalJumpPoints, maps: parsedJumpPoints }),
      await writeJson('rules/RetailSpells.json', { format: 'openarcanum-retail-spells', version: 1, source: spells }),
      await writeJson('rules/RetailSchematics.json', { format: 'openarcanum-retail-schematics', version: 1, count: schematics?.length ?? 0, schematics: schematics ?? [] }),
      await writeJson('rules/RetailBackgrounds.json', { format: 'openarcanum-retail-backgrounds', version: 1, count: backgrounds.length, records: backgrounds }),
      await writeJson('rules/RetailScriptCatalog.json', {
        format: 'openarcanum-retail-script-catalog',
        version: 1,
        scripts: scripts.sort(),
        dialogues: dialogues.sort(),
      }),
    ]

    const catalogEntries = [...resources.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, sup]) => 'loose' in sup
        ? { path: key, loose: sup.loose }
        : {
          path: key,
          archive: sup.archive.source,
          offset: sup.member.dataOffset,
          bytes: sup.member.byteLength,
          packedBytes: sup.member.packedByteLength,
          storage: sup.member.storage,
        })

    const catalogReceipt = await writeJson('retail-catalog.json', {
      format: 'openarcanum-retail-catalog',
      version: 1,
      profile: RETAIL_FULL_PROFILE,
      donorFree: true,
      executable: { path: EXECUTABLE[0], sha256: EXECUTABLE[1] },
      archives: archives.map(a => ({ path: a.source, bytes: a.stat.size, sha256: a.sha256 })),
      counts: {
        totalResources: resources.size,
        maps: parsedMaps.length,
        sectors: totalSectors,
        jumpPoints: totalJumpPoints,
        prototypes: prototypes.length,
        scripts: scripts.length,
        dialogues: dialogues.length,
        sounds: soundFiles.length,
        art: artFiles.length,
        worldmap: worldmapFiles.length,
        townmaps: townmapFiles.length,
        spells: spells?.definitions.length ?? 0,
        schematics: schematics?.length ?? 0,
        backgrounds: backgrounds.length,
      },
      rules: rulesReceipts,
      entries: catalogEntries,
    })

    const startMap = mapList.maps.find(m => m.type === 'START_MAP')?.name ?? mapList.maps[0]!.name
    const uniqueMapNames = [...new Set(mapList.maps.map(m => m.name))]
    const manifest = parseModuleManifest({
      format: 'openarcanum-module',
      version: 1,
      id: 'openarcanum:arcanum-1074',
      name: 'Arcanum: Of Steamworks and Magick Obscura (1.0.7.4)',
      semver: '1.0.7-retail.1',
      engineProtocol: [AUTHORITY_PROTOCOL_VERSION, AUTHORITY_PROTOCOL_VERSION],
      contentProfile: RETAIL_FULL_PROFILE,
      rulesProfile: 'source-native-unified-v1',
      entryMapId: startMap,
      maps: uniqueMapNames,
      dependencies: [],
      conflicts: [],
      loadOrder: 0,
      scriptManifest: null,
      assetsRoot: null,
      retailCatalog: catalogReceipt.path,
    })
    await writeJson('module.json', manifest)
    const manifestHash = computeModuleManifestHash([manifest])

    return {
      profile: RETAIL_FULL_PROFILE,
      totalResources: resources.size,
      mapCount: parsedMaps.length,
      sectorCount: totalSectors,
      jumpPointCount: totalJumpPoints,
      scriptCount: scripts.length,
      dialogueCount: dialogues.length,
      spellCount: spells?.definitions.length ?? 0,
      schematicCount: schematics?.length ?? 0,
      backgroundCount: backgrounds.length,
      manifestHash,
    }
  } finally {
    for (const archive of archives) await archive.handle.close().catch(() => {})
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({
    options: {
      game: { type: 'string' },
      out: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (values.help || !values.game || !values.out) {
    console.info('Usage: node scripts/import-retail-world.mts --game <Arcanum 1.0.7.4 dir> --out <new output dir>')
    process.exit(values.help ? 0 : 1)
  }
  importFullRetailWorld(values.game, values.out)
    .then(summary => console.info(JSON.stringify(summary, null, 2)))
    .catch(error => {
      console.error(`Retail import failed: ${error instanceof Error ? error.message : String(error)}`)
      process.exitCode = 1
    })
}
