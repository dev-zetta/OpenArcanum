// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const MAX_SOURCE_BYTES = 64 * 1024 * 1024,
  MAX_RECORDS = 262144,
  MAX_MAPS = 200
type SourceFile = { path: string; sourceEntry: string; sha256: string }
export interface ImportJumpMap {
  mapId: string
  mapListKey: number
}
export interface ImportJumpPointsOptions {
  archive: string
  mapList: string
  mapListSourceEntry: string
  output: string
  maps: readonly ImportJumpMap[]
  /** Optional retained extraction receipt identifying these exact MapList bytes. */
  mapListReceipt?: string
}
type JumpDocument = {
  format: 'openarcanum-original-jump-points'
  version: 1
  profile: 'native-map-jmp-v1'
  mapList: SourceFile
  maps: { mapId: string; mapListKey: number; jumps: SourceFile }[]
}
type ParserApi = {
  parseOriginalMapList(
    raw: Uint8Array,
    sourceEntry: string,
  ): { maps: readonly { registryKey: number; runtimeMapId: number; name: string }[] }
  parseOriginalJumpPoints(raw: Uint8Array, sourceEntry: string): { points: readonly unknown[] }
  loadOriginalJumpPointContent(
    document: unknown,
    reader: { readBytes(filename: string): Promise<Uint8Array | undefined> },
  ): Promise<{ identity: string } | null>
}
let parserApi: Promise<ParserApi> | undefined
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const noTemplate = (name: string) => !name.split('/').some(part => /^module *template(?:\.|$)/i.test(part))
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error('Jump point import: ' + message)
}
function object(value: unknown): asserts value is Record<string, unknown> {
  check(
    value !== null &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) &&
      Reflect.ownKeys(value).every(
        key =>
          typeof key === 'string' &&
          Object.getOwnPropertyDescriptor(value, key)?.get === undefined &&
          Object.getOwnPropertyDescriptor(value, key)?.set === undefined,
      ),
    'plain data declaration required',
  )
}
function sameStat(a: import('node:fs').Stats, b: import('node:fs').Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs
}
function captureMaps(input: unknown): ImportJumpMap[] {
  check(
    Array.isArray(input) && !types.isProxy(input) && input.length > 0 && input.length <= MAX_MAPS,
    'require 1..200 declared maps',
  )
  const maps: ImportJumpMap[] = [],
    ids = new Set<string>(),
    keys = new Set<number>()
  for (let index = 0; index < input.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(input, String(index))
    check(descriptor && 'value' in descriptor, 'dense map declarations required')
    const row: unknown = descriptor.value
    object(row)
    check(
      Reflect.ownKeys(row).length === 2 &&
        Object.hasOwn(row, 'mapId') &&
        Object.hasOwn(row, 'mapListKey') &&
        safePath(row.mapId) &&
        !row.mapId.includes('/') &&
        row.mapId.length <= 128 &&
        Number.isSafeInteger(row.mapListKey) &&
        Number(row.mapListKey) >= 5000 &&
        Number(row.mapListKey) < 5000 + MAX_MAPS,
      'invalid map alias or MapList key',
    )
    check(!ids.has(row.mapId) && !keys.has(Number(row.mapListKey)), 'duplicate map alias or MapList key')
    ids.add(row.mapId)
    keys.add(Number(row.mapListKey))
    maps.push({ mapId: row.mapId, mapListKey: Number(row.mapListKey) })
  }
  return maps.sort((a, b) => a.mapListKey - b.mapListKey)
}
/** The exact runtime readers are bundled lazily. Importing this command does
 * not import a world, generate assets, or grant source metadata to the client. */
async function sourceApi(): Promise<ParserApi> {
  if (parserApi) return parserApi
  parserApi = (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents:
          "export {parseOriginalMapList,parseOriginalJumpPoints} from '../@openarcanum/original-formats/src/maps/OriginalMap.cts'; export {loadOriginalJumpPointContent} from '../@openarcanum/agate/src/server/authority/OriginalJumpPointContent';",
        resolveDir: root,
        sourcefile: 'jump-point-import-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const compiled = new ctor(path.join(root, 'local-tmp', 'jump-point-import-api.cjs')) as InstanceType<
      typeof Module
    > & { _compile(source: string, filename: string): void }
    compiled.filename = path.join(root, 'local-tmp', 'jump-point-import-api.cjs')
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports as ParserApi
  })()
  return parserApi
}

/** Preserve complete source JMPs for explicitly declared maps. Raw destinations
 * may refer outside this subset; engine admission decides which are playable.
 * Missing JMPs reject, while a genuine four-byte zero-count supplier is valid.
 * Publication preserves existing data and places changed output in a candidate. */
export async function importJumpPoints(options: ImportJumpPointsOptions) {
  const maps = captureMaps(options.maps),
    mapListSourceEntry = options.mapListSourceEntry
  check(
    typeof options.archive === 'string' &&
      options.archive &&
      typeof options.mapList === 'string' &&
      options.mapList &&
      typeof options.output === 'string' &&
      options.output &&
      safePath(mapListSourceEntry) &&
      noTemplate(mapListSourceEntry) &&
      /(?:^|\/)rules\/maplist\.mes$/i.test(mapListSourceEntry),
    'require archive, module rules/MapList.mes, output and map declarations',
  )
  // Capture caller-owned configuration before the first asynchronous read.
  const archivePath = path.resolve(options.archive),
    mapListPath = path.resolve(options.mapList),
    output = options.output,
    receiptPath = options.mapListReceipt === undefined ? null : path.resolve(options.mapListReceipt)
  const inputs = new Map<string, { sha256: string; size: number; stat: import('node:fs').Stats }>()
  const readFile = async (filename: string, max: number): Promise<Buffer> => {
    const resolved = path.resolve(filename),
      before = await fs.lstat(resolved)
    check(
      before.isFile() && !before.isSymbolicLink() && before.size <= max && (await fs.realpath(resolved)) === resolved,
      'missing, symlink or oversized input ' + resolved,
    )
    const raw = await fs.readFile(resolved),
      after = await fs.lstat(resolved),
      sha256 = hash(raw),
      prior = inputs.get(resolved)
    check(
      raw.length === before.size &&
        sameStat(before, after) &&
        (!prior || (prior.sha256 === sha256 && sameStat(prior.stat, after))),
      'input changed during import ' + resolved,
    )
    inputs.set(resolved, { sha256, size: raw.length, stat: after })
    return raw
  }
  const rawMapList = await readFile(mapListPath, 2 * 1024 * 1024),
    mapListHash = hash(rawMapList),
    api = await sourceApi()
  const registry = api.parseOriginalMapList(rawMapList, mapListSourceEntry),
    registryByKey = new Map(registry.maps.map(row => [row.registryKey, row]))
  for (const row of maps)
    check(registryByKey.has(row.mapListKey), 'declared key absent from complete MapList ' + row.mapListKey)
  let supplier: unknown = null
  if (receiptPath !== null) {
    const rawReceipt = await readFile(receiptPath, 4 * 1024 * 1024),
      receipt: unknown = JSON.parse(rawReceipt.toString('utf8'))
    check(Array.isArray(receipt) && receipt.length <= 10000, 'bounded extraction receipt required')
    const matches = receipt.filter(item => {
      object(item)
      return (
        item.sourceEntry === mapListSourceEntry &&
        typeof item.extracted === 'string' &&
        path.resolve(item.extracted) === mapListPath
      )
    })
    check(matches.length === 1, 'MapList extraction receipt must uniquely identify the supplied file')
    const row = matches[0] as Record<string, unknown>
    check(
      row.rawSha256 === mapListHash &&
        row.byteLength === rawMapList.length &&
        typeof row.archive === 'string' &&
        noTemplate(row.archive.replaceAll('\\', '/')),
      'MapList extraction receipt bytes or module supplier differ',
    )
    supplier = {
      receiptSha256: hash(rawReceipt),
      archive: row.archive,
      sourceEntry: row.sourceEntry,
      sha256: mapListHash,
      byteLength: rawMapList.length,
    }
  }
  const archiveBefore = await fs.lstat(archivePath)
  check(
    archiveBefore.isFile() && !archiveBefore.isSymbolicLink() && (await fs.realpath(archivePath)) === archivePath,
    'archive must be a regular non-symlink file',
  )
  const archive = new StreamZip.async({ file: archivePath }),
    files = new Map<string, Buffer>(),
    declarations: JumpDocument['maps'] = []
  let retainedBytes = 0,
    recordCount = 0,
    archiveInventorySha256 = ''
  const put = (filename: string, raw: Buffer) => {
    check(!files.has(filename) && files.size < MAX_MAPS + 4, 'duplicate output or bounded file count exceeded')
    retainedBytes += raw.length
    check(retainedBytes <= MAX_SOURCE_BYTES, '64 MiB retained source budget exceeded')
    files.set(filename, raw)
  }
  const mapListOutput = 'source/jumps/MapList.mes'
  put(mapListOutput, rawMapList)
  try {
    const entries = await archive.entries(),
      names = Object.keys(entries).sort(),
      byName = new Map<string, string[]>(),
      inventory = createHash('sha256')
    check(names.length <= 500000, 'ZIP member census exceeds limit')
    for (const name of names) {
      const entry = entries[name]!
      inventory.update(JSON.stringify([name, entry.size, entry.crc, entry.isDirectory]) + '\n')
      if (!safePath(name) || !noTemplate(name)) continue
      const lower = name.toLowerCase(),
        marker = lower.lastIndexOf('/maps/'),
        start = lower.startsWith('maps/') ? 0 : marker < 0 ? -1 : marker + 1
      if (start < 0) continue
      const key = lower.slice(start),
        matches = byName.get(key) ?? []
      matches.push(name)
      byName.set(key, matches)
    }
    archiveInventorySha256 = inventory.digest('hex')
    for (const row of maps) {
      const original = registryByKey.get(row.mapListKey)!,
        expected = `maps/${original.name}/map.jmp`,
        matches = byName.get(expected.toLowerCase()) ?? []
      check(
        matches.length === 1,
        matches.length ? 'ambiguous case-insensitive ZIP source ' + expected : 'missing declared map.jmp ' + expected,
      )
      const sourceEntry = matches[0]!,
        entry = entries[sourceEntry]!
      check(
        !entry.isDirectory && entry.size >= 4 && entry.size <= 4 + 65536 * 32,
        'invalid JMP member size ' + sourceEntry,
      )
      const raw = await archive.entryData(sourceEntry)
      check(raw.length === entry.size, 'ZIP member length differs ' + sourceEntry)
      const parsed = api.parseOriginalJumpPoints(raw, sourceEntry)
      recordCount += parsed.points.length
      check(recordCount <= MAX_RECORDS, '262144 record budget exceeded')
      const filename = `source/jumps/${original.runtimeMapId}/map.jmp`
      put(filename, raw)
      declarations.push({
        mapId: row.mapId,
        mapListKey: row.mapListKey,
        jumps: { path: filename, sourceEntry, sha256: hash(raw) },
      })
    }
    check(sameStat(archiveBefore, await fs.lstat(archivePath)), 'archive changed during import')
  } finally {
    await archive.close()
  }
  const document: JumpDocument = {
    format: 'openarcanum-original-jump-points',
    version: 1,
    profile: 'native-map-jmp-v1',
    mapList: { path: mapListOutput, sourceEntry: mapListSourceEntry, sha256: mapListHash },
    maps: declarations,
  }
  const content = await api.loadOriginalJumpPointContent(document, {
    async readBytes(filename) {
      return files.get(filename)
    },
  })
  check(content, 'runtime rejected imported source content')
  for (const [filename, expected] of inputs) {
    const raw = await readFile(filename, Math.max(expected.size, 1))
    check(hash(raw) === expected.sha256, 'input changed before publication ' + filename)
  }
  check(sameStat(archiveBefore, await fs.lstat(archivePath)), 'archive changed before publication')
  const retainedSourceBytes = retainedBytes
  put('rules/OriginalJumpPoints.json', json(document))
  const identity = hash(json(document))
  put(
    'JumpPointImport.json',
    json({
      format: 'openarcanum-jump-point-import',
      version: 1,
      contentId: identity,
      contentIdentity: content.identity,
      moduleMapListSupplier: supplier,
      sourceArchive: { inventorySha256: archiveInventorySha256, byteLength: archiveBefore.size },
      summary: {
        mapListEntries: registry.maps.length,
        maps: declarations.length,
        records: recordCount,
        retainedSourceBytes,
      },
      scope:
        'complete JMP bytes for declared maps only; no native VFS, destination geometry or gameplay admission claim',
      files: [...files].map(([filename, raw]) => ({ path: filename, byteLength: raw.length, sha256: hash(raw) })),
    }),
  )
  return { ...(await publishArtFiles(files, output, identity)), maps: declarations.length, records: recordCount }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const values: Record<string, string> = {},
    args = process.argv.slice(2)
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index],
      value = args[index + 1]
    check(
      key &&
        ['--archive', '--map-list', '--map-list-source-entry', '--map-list-receipt', '--maps', '--output'].includes(
          key,
        ) &&
        value &&
        !values[key],
      'Usage: import-jump-points --archive ZIP --map-list MES --map-list-source-entry rules/MapList.mes --maps JSON --output DIRECTORY [--map-list-receipt JSON]',
    )
    values[key] = value
  }
  // --maps is a bounded explicit alias/key array, not a directory-discovery rule.
  check(values['--maps'] && values['--maps'].length <= 65536, 'bounded --maps JSON required')
  console.log(
    JSON.stringify(
      await importJumpPoints({
        archive: values['--archive']!,
        mapList: values['--map-list']!,
        mapListSourceEntry: values['--map-list-source-entry']!,
        mapListReceipt: values['--map-list-receipt'],
        maps: JSON.parse(values['--maps']) as ImportJumpMap[],
        output: values['--output']!,
      }),
      null,
      2,
    ),
  )
}
