// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'
import type * as Townmaps from '../../@openarcanum/agate/dist-types/server/authority/OriginalTownmapContent'

const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { parseOriginalSector } =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const MAX_BYTES = 64 * 1024 * 1024,
  MAX_FILES = 1000,
  MAX_SECTORS = 256
let parserApi: Promise<typeof Townmaps> | undefined
type SourceFile = { path: string; sourceEntry: string; sha256: string }
type Coverage = { mapId: string; sector: SourceFile }
export interface ImportTownmapsOptions {
  archive: string
  data: string
  mes: string
  mesSourceEntry: string
  output: string
  /** Exactly one existing coverage declaration is required. */
  terrainRules?: string
  groundRules?: string
  /** Optional retained extraction receipt. It must identify these exact MES bytes. */
  mesReceipt?: string
}
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const noTemplate = (name: string) => !name.split('/').some(part => /^module *template(?:\.|$)/i.test(part))
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error('Townmap import: ' + message)
}
function object(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value), 'object declaration required')
}
function ref(value: unknown): SourceFile {
  object(value)
  check(
    safePath(value.path) &&
      safePath(value.sourceEntry) &&
      noTemplate(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid or template source reference',
  )
  return { path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 }
}
function rows(value: unknown, max: number): unknown[] {
  check(Array.isArray(value) && value.length <= max, 'bounded declaration array required')
  return value
}
function sameStat(a: import('node:fs').Stats, b: import('node:fs').Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs
}
/** Reuse the runtime's exact parsers and validation. This in-memory bundle is
 * created only when the importer runs; it writes no generated source or assets. */
async function sourceApi(): Promise<typeof Townmaps> {
  return (parserApi ??= buildSourceApi())
}
async function buildSourceApi(): Promise<typeof Townmaps> {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {parseOriginalTownmapInfo,parseOriginalTownmapNames,parseOriginalTownmapBitmap,loadOriginalTownmapContent} from '../@openarcanum/agate/src/server/authority/OriginalTownmapContent';",
      resolveDir: root,
      sourcefile: 'townmap-import-api.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
  const compiled = new ctor(path.join(root, 'local-tmp', 'townmap-import-api.cjs')) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = path.join(root, 'local-tmp', 'townmap-import-api.cjs')
  compiled.paths = ctor._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  return compiled.exports as typeof Townmaps
}

/** Build a private source-pinned overlay, not a native VFS or discovery-state
 * dump. Only townmap IDs in the explicitly supplied complete SECs are selected.
 * Changed output is a separate candidate; existing game data is never patched. */
export async function importTownmaps(options: ImportTownmapsOptions) {
  check(
    options.archive &&
      options.data &&
      options.mes &&
      options.output &&
      safePath(options.mesSourceEntry) &&
      options.mesSourceEntry.toLowerCase() === 'rules/townmap.mes' &&
      noTemplate(options.mesSourceEntry) &&
      !!options.terrainRules !== !!options.groundRules,
    'require archive, data, module rules/townmap.mes, output and exactly one coverage declaration',
  )
  const dataRoot = await fs.realpath(path.resolve(options.data)),
    inputs = new Map<string, { sha256: string; size: number }>()
  const readFile = async (filename: string, max: number): Promise<Buffer> => {
    const resolved = path.resolve(filename),
      before = await fs.lstat(resolved)
    check(
      before.isFile() && !before.isSymbolicLink() && before.size <= max,
      'missing, symlink or oversized input ' + resolved,
    )
    const raw = await fs.readFile(resolved),
      after = await fs.lstat(resolved)
    check(raw.length === before.size && sameStat(before, after), 'input changed during read ' + resolved)
    const prior = inputs.get(resolved),
      sha256 = hash(raw)
    check(!prior || prior.sha256 === sha256, 'input changed during import ' + resolved)
    inputs.set(resolved, { sha256, size: raw.length })
    return raw
  }
  const readData = async (relative: string, max: number) => {
    check(safePath(relative), 'unsafe module path')
    const filename = path.join(dataRoot, relative),
      real = await fs.realpath(filename)
    check(
      real === filename &&
        path.relative(dataRoot, real) !== '' &&
        !path.relative(dataRoot, real).startsWith('..' + path.sep),
      'module input escapes or follows a symlink',
    )
    return readFile(filename, max)
  }
  const coveragePath = path.resolve(options.terrainRules ?? options.groundRules!),
    coverageBytes = await readFile(coveragePath, 4 * 1024 * 1024)
  const declaration: unknown = JSON.parse(coverageBytes.toString('utf8'))
  object(declaration)
  const coverage: Coverage[] = []
  if (options.terrainRules) {
    check(
      declaration.format === 'openarcanum-original-position-terrain' &&
        declaration.version === 1 &&
        declaration.profile === 'original-sec-tile-metadata-v1',
      'unsupported terrain coverage',
    )
    for (const item of rows(declaration.sectors, MAX_SECTORS)) {
      object(item)
      check(safePath(item.mapId) && !item.mapId.includes('/'), 'invalid map ID')
      coverage.push({ mapId: item.mapId, sector: ref(item.sector) })
    }
  } else {
    check(
      declaration.format === 'openarcanum-original-ground-sources' && [1, 2, 3].includes(declaration.version as number),
      'unsupported ground coverage',
    )
    const formats = {
      1: require('@openarcanum/original-formats/maps/OriginalGroundCensus').readOriginalGroundCensus,
      2: require('@openarcanum/original-formats/maps/OriginalNativeGroundCensus').readOriginalNativeGroundCensus,
      3: require('@openarcanum/original-formats/maps/OriginalOverlayGroundCensus').readOriginalOverlayGroundCensus,
    } as Record<number, (input: unknown) => { sectors: readonly { sourceEntry: string; sha256: string }[] }>
    for (const item of rows(declaration.maps, 32)) {
      object(item)
      check(safePath(item.mapId) && !item.mapId.includes('/'), 'invalid map ID')
      object(item.census)
      check(safePath(item.census.path) && typeof item.census.sha256 === 'string', 'invalid census reference')
      const raw = await readData(item.census.path, 32 * 1024 * 1024)
      check(hash(raw) === item.census.sha256, 'census hash differs')
      const census = formats[declaration.version as number]!(JSON.parse(raw.toString('utf8'))),
        sources = rows(item.sources, 204096).map(ref)
      for (const sector of census.sectors) {
        const matches = sources.filter(
          source => source.sourceEntry === sector.sourceEntry && source.sha256 === sector.sha256,
        )
        check(matches.length === 1, 'missing or ambiguous complete ground SEC supplier')
        coverage.push({ mapId: item.mapId, sector: matches[0]! })
      }
    }
  }
  check(coverage.length > 0 && coverage.length <= MAX_SECTORS, 'require 1..256 complete covered SECs')
  coverage.sort(
    (a, b) => a.mapId.localeCompare(b.mapId, 'en') || a.sector.sourceEntry.localeCompare(b.sector.sourceEntry, 'en'),
  )
  const files = new Map<string, Buffer>(),
    sectors: Coverage[] = [],
    townmapIds = new Set<number>(),
    sectorKeys = new Set<string>()
  let retainedBytes = 0
  const put = (filename: string, raw: Buffer): void => {
    check(!files.has(filename) && files.size < MAX_FILES, 'duplicate output or bounded file count exceeded')
    retainedBytes += raw.length
    check(retainedBytes <= MAX_BYTES, '64 MiB retained source budget exceeded')
    files.set(filename, raw)
  }
  for (const row of coverage) {
    const raw = await readData(row.sector.path, 8 * 1024 * 1024)
    check(hash(raw) === row.sector.sha256, 'covered SEC hash differs ' + row.sector.path)
    const parsed = parseOriginalSector(raw, row.sector.sourceEntry),
      key = row.mapId + '\0' + parsed.sector.x + ',' + parsed.sector.y
    check(!sectorKeys.has(key), 'duplicate covered map sector')
    sectorKeys.add(key)
    check(parsed.metadata !== null, 'covered SEC has no native townmap metadata')
    if (parsed.metadata.townmapInfo !== 0) townmapIds.add(parsed.metadata.townmapInfo)
    const filename = `OriginalTownmaps/sectors/${sectors.length}.sec`
    put(filename, raw)
    sectors.push({
      mapId: row.mapId,
      sector: { path: filename, sourceEntry: row.sector.sourceEntry, sha256: hash(raw) },
    })
  }
  const mes = await readFile(options.mes, 4 * 1024 * 1024),
    mesHash = hash(mes)
  let supplier: unknown = null
  if (options.mesReceipt) {
    const receiptBytes = await readFile(options.mesReceipt, 4 * 1024 * 1024),
      receipt: unknown = JSON.parse(receiptBytes.toString('utf8'))
    const matching = rows(receipt, 10000).filter(item => {
      object(item)
      return (
        item.sourceEntry === options.mesSourceEntry &&
        typeof item.extracted === 'string' &&
        path.resolve(item.extracted) === path.resolve(options.mes)
      )
    })
    check(matching.length === 1, 'MES extraction receipt must uniquely identify the supplied file')
    const row = matching[0] as Record<string, unknown>
    check(
      row.rawSha256 === mesHash &&
        row.byteLength === mes.length &&
        typeof row.archive === 'string' &&
        noTemplate(row.archive.replaceAll('\\', '/')),
      'MES extraction receipt bytes or module supplier differ',
    )
    supplier = {
      receiptSha256: hash(receiptBytes),
      archive: row.archive,
      sourceEntry: row.sourceEntry,
      sha256: mesHash,
      byteLength: mes.length,
    }
  }
  const api = await sourceApi(),
    names = new Map(api.parseOriginalTownmapNames(mes, options.mesSourceEntry).map(row => [row.id, row]))
  const mesPath = 'OriginalTownmaps/townmap.mes'
  put(mesPath, mes)
  const archivePath = path.resolve(options.archive),
    archiveBefore = await fs.lstat(archivePath)
  check(archiveBefore.isFile() && !archiveBefore.isSymbolicLink(), 'archive must be a regular file')
  const archive = new StreamZip.async({ file: archivePath })
  const townmaps: Townmaps.OriginalTownmapDocument['townmaps'][number][] = [],
    absence: { townmapId: number; index: number; expectedSourceEntry: string }[] = []
  let archiveInventorySha256 = '',
    bitmapCount = 0,
    expectedBitmapCount = 0
  try {
    const entries = await archive.entries(),
      byName = new Map<string, string[]>()
    const inventory = createHash('sha256')
    for (const name of Object.keys(entries).sort()) {
      const entry = entries[name]!
      inventory.update(JSON.stringify([name, entry.size, entry.crc, entry.isDirectory]) + '\n')
      const lower = name.toLowerCase(),
        marker = lower.indexOf('/townmap/'),
        start = lower.startsWith('townmap/') ? 0 : marker < 0 ? -1 : marker + 1
      if (start < 0 || !noTemplate(name)) continue
      const key = lower.slice(start),
        matches = byName.get(key) ?? []
      matches.push(name)
      byName.set(key, matches)
    }
    archiveInventorySha256 = inventory.digest('hex')
    const find = (name: string): string | null => {
      const matches = byName.get(name.toLowerCase()) ?? []
      check(matches.length <= 1, 'ambiguous case-insensitive ZIP source ' + name)
      return matches[0] ?? null
    }
    const read = async (name: string, max: number) => {
      const entry = entries[name]
      check(
        entry && !entry.isDirectory && entry.size > 0 && entry.size <= max && safePath(name) && noTemplate(name),
        'missing, unsafe or oversized ZIP member ' + name,
      )
      const raw = await archive.entryData(name)
      check(raw.length === entry.size, 'ZIP member length differs')
      return raw
    }
    for (const townmapId of [...townmapIds].sort((a, b) => a - b)) {
      const row = names.get(townmapId)
      check(row, 'covered townmap is absent from module MES ' + townmapId)
      const expected = `townmap/${row.name}/${row.name}`,
        tmiEntry = find(expected + '.tmi')
      check(tmiEntry, 'missing covered townmap TMI ' + expected + '.tmi')
      const raw = await read(tmiEntry, 48),
        info = api.parseOriginalTownmapInfo(raw, tmiEntry)
      check(info.nativeCacheMapId === 0 || info.nativeCacheMapId === townmapId, 'nonzero TMI cache ID differs')
      expectedBitmapCount += info.columns * info.rows
      check(expectedBitmapCount <= 65536, '65536 expected bitmap cell budget exceeded')
      const tmiPath = `OriginalTownmaps/maps/${townmapId}/map.tmi`
      put(tmiPath, raw)
      const tiles: { index: number; bitmap: SourceFile }[] = []
      for (let index = 0; index < info.columns * info.rows; index++) {
        const expectedSourceEntry = expected + String(index).padStart(6, '0') + '.bmp',
          entry = find(expectedSourceEntry)
        if (entry === null) {
          absence.push({ townmapId, index, expectedSourceEntry })
          continue
        }
        const image = await read(entry, 16 * 1024 * 1024),
          dimensions = api.parseOriginalTownmapBitmap(image)
        check(
          dimensions.width === Math.trunc(info.width / info.columns) / 4 &&
            dimensions.height === Math.trunc(info.height / info.rows) / 4,
          'BMP dimensions differ from native quarter-scale cell ' + entry,
        )
        const filename = `OriginalTownmaps/maps/${townmapId}/${String(index).padStart(6, '0')}.bmp`
        put(filename, image)
        tiles.push({ index, bitmap: { path: filename, sourceEntry: entry, sha256: hash(image) } })
        bitmapCount++
      }
      townmaps.push({ townmapId, tmi: { path: tmiPath, sourceEntry: tmiEntry, sha256: hash(raw) }, tiles })
    }
    const after = await fs.lstat(archivePath)
    check(sameStat(archiveBefore, after), 'archive changed during import')
  } finally {
    await archive.close()
  }
  const document: Townmaps.OriginalTownmapDocument = {
    format: 'openarcanum-original-townmaps',
    version: 1,
    profile: 'native-isometric-townmap-v1',
    townmapMes: { path: mesPath, sourceEntry: options.mesSourceEntry, sha256: mesHash },
    townmaps,
    sectors,
  }
  const content = await api.loadOriginalTownmapContent(document, {
    async readBytes(filename) {
      return files.get(filename)
    },
  })
  check(content, 'runtime rejected imported source content')
  // Rehash bounded loose inputs after all parsing/ZIP work, before publishing.
  for (const [filename, expected] of inputs) {
    const raw = await readFile(filename, Math.max(expected.size, 1))
    check(hash(raw) === expected.sha256, 'input changed before publication ' + filename)
  }
  const retainedSourceBytes = retainedBytes,
    rulesPath = 'rules/OriginalTownmaps.json'
  put(rulesPath, json(document))
  const identity = hash(json(document))
  put(
    'TownmapImport.json',
    json({
      format: 'openarcanum-townmap-import',
      version: 1,
      contentId: identity,
      contentIdentity: content.identity,
      coverage: {
        profile: options.terrainRules ? 'position-terrain' : 'original-ground-sources',
        sha256: hash(coverageBytes),
      },
      moduleMesSupplier: supplier,
      sourceArchive: { inventorySha256: archiveInventorySha256, byteLength: archiveBefore.size },
      summary: { sectors: sectors.length, townmaps: townmaps.length, bitmaps: bitmapCount, retainedSourceBytes },
      absentBitmapScope: 'only exact expected entries in the inspected ZIP; no native VFS or discovery claim',
      absentBitmaps: absence,
      files: [...files].map(([filename, raw]) => ({ path: filename, byteLength: raw.length, sha256: hash(raw) })),
    }),
  )
  return {
    ...(await publishArtFiles(files, options.output, identity)),
    sectors: sectors.length,
    townmaps: townmaps.length,
    bitmaps: bitmapCount,
    absentBitmaps: absence.length,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const values: Record<string, string> = {},
    args = process.argv.slice(2)
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index],
      value = args[index + 1]
    check(
      key &&
        [
          '--archive',
          '--data',
          '--terrain-rules',
          '--ground-rules',
          '--mes',
          '--mes-source-entry',
          '--mes-receipt',
          '--output',
        ].includes(key) &&
        value &&
        !values[key],
      'Usage: import-townmaps --archive ZIP --data DATA (--terrain-rules JSON|--ground-rules JSON) --mes MES --mes-source-entry rules/townmap.mes [--mes-receipt JSON] --output DIRECTORY',
    )
    values[key] = value
  }
  console.log(
    JSON.stringify(
      await importTownmaps({
        archive: values['--archive']!,
        data: values['--data']!,
        terrainRules: values['--terrain-rules'],
        groundRules: values['--ground-rules'],
        mes: values['--mes']!,
        mesSourceEntry: values['--mes-source-entry']!,
        mesReceipt: values['--mes-receipt'],
        output: values['--output']!,
      }),
      null,
      2,
    ),
  )
}
