// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const require = createRequire(import.meta.url)
const { parseOriginalSector } =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const EXE_SHA = 'a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99'
const COVERAGE_SHA = 'cb5a4b4139b742fc0312ac1d6ab78741b96392791a8da76c9914d6d6efbba0ea'
const COVERAGE_VA = 0x5a53a4,
  COVERAGE_BYTES = 208
const MAX_EXE_BYTES = 64 * 1024 * 1024,
  MAX_SOURCE_BYTES = 64 * 1024 * 1024
const MAX_SECTORS = 256,
  MAX_JSON_BYTES = 8 * 1024 * 1024

interface RoofContentApi {
  loadRoofOcclusionContent(reader: {
    loadFile(filename: string): Promise<Uint8Array | null>
  }): Promise<{ readonly identity: string } | null>
}
let api: Promise<RoofContentApi> | undefined
export type ImportRoofOcclusionOptions = {
  readonly output: string
  readonly shadeMes: string
  readonly shadeSourceEntry: 'art/roof/roofshade.mes'
  readonly shadeReceipt?: string
  /** Explicit selected SEC inputs and existing converted geometry. Neither a
   * directory scan nor the converted roof cells reconstructs native words. */
  readonly data?: string
  readonly sectorManifest?: string
} & (
  | { readonly executable: string; readonly profile?: undefined }
  | { readonly profile: string; readonly executable?: undefined }
)
export interface RoofOcclusionSectorInputs {
  readonly format: 'openarcanum-roof-occlusion-sector-inputs'
  readonly version: 1
  readonly maps: readonly {
    readonly mapId: string
    readonly sectors: readonly {
      readonly path: string
      readonly sourceEntry: string
      readonly sha256: string
      readonly runtimeSector: readonly [number, number]
      readonly convertedRoofPath: string
      readonly convertedRoofSha256: string
    }[]
  }[]
}
interface FilePin {
  readonly sha256: string
  readonly bytes: number
  readonly stat: import('node:fs').Stats
}
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error('Roof occlusion import: ' + message)
}
function record(value: unknown): asserts value is Record<string, unknown> {
  check(value !== null && typeof value === 'object' && !Array.isArray(value), 'object declaration required')
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  check(
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)),
    'unexpected declaration fields',
  )
}
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const sha256 = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const array = (value: unknown, max: number): readonly unknown[] => {
  check(Array.isArray(value) && value.length <= max, 'bounded array required')
  return value
}
function sameStat(a: import('node:fs').Stats, b: import('node:fs').Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs
}
async function sourceApi(): Promise<RoofContentApi> {
  return (api ??= (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents: "export {loadRoofOcclusionContent} from '../@openarcanum/agate/src/client/RoofOcclusion';",
        resolveDir: root,
        sourcefile: 'roof-occlusion-import-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const compiled = new ctor(path.join(root, 'local-tmp', 'roof-occlusion-import-api.cjs')) as InstanceType<
      typeof Module
    > & { _compile(source: string, filename: string): void }
    compiled.filename = path.join(root, 'local-tmp', 'roof-occlusion-import-api.cjs')
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports as RoofContentApi
  })())
}
/** Extract only the file-backed original coverage table. Hash admission of an
 * actual executable is performed by importRoofOcclusion, separately from this
 * generic PE32/i386 bounds reader used by owned byte fixtures. */
export function extractRoofOcclusionPeWindow(input: Uint8Array): {
  bytes: Buffer
  fileOffset: number
  imageBase: number
} {
  check(input instanceof Uint8Array && input.length >= 64 && input.length <= MAX_EXE_BYTES, 'bounded PE input required')
  const raw = Buffer.from(input),
    pe = raw.readUInt32LE(0x3c)
  check(
    raw.toString('ascii', 0, 2) === 'MZ' && pe >= 64 && pe <= raw.length - 24 && raw.readUInt32LE(pe) === 0x4550,
    'invalid PE signature',
  )
  const count = raw.readUInt16LE(pe + 6),
    optionalBytes = raw.readUInt16LE(pe + 20),
    optional = pe + 24
  check(
    raw.readUInt16LE(pe + 4) === 0x14c &&
      count >= 1 &&
      count <= 96 &&
      optionalBytes >= 96 &&
      optional + optionalBytes + count * 40 <= raw.length,
    'bounded i386 PE32 headers required',
  )
  check(raw.readUInt16LE(optional) === 0x10b, 'PE32 optional header required')
  const imageBase = raw.readUInt32LE(optional + 28),
    rva = COVERAGE_VA - imageBase
  check(rva >= 0 && Number.isSafeInteger(rva), 'coverage VA precedes image base')
  const matches: number[] = []
  for (let n = 0; n < count; n++) {
    const at = optional + optionalBytes + n * 40,
      virtual = raw.readUInt32LE(at + 12),
      size = raw.readUInt32LE(at + 16),
      offset = raw.readUInt32LE(at + 20)
    if (rva < virtual || rva + COVERAGE_BYTES > virtual + size) continue
    const fileOffset = offset + rva - virtual
    check(
      offset + size <= raw.length && fileOffset >= offset && fileOffset + COVERAGE_BYTES <= offset + size,
      'coverage is not completely file backed',
    )
    matches.push(fileOffset)
  }
  check(matches.length === 1, 'coverage needs exactly one complete file-backed section')
  return {
    bytes: Buffer.from(raw.subarray(matches[0]!, matches[0]! + COVERAGE_BYTES)),
    fileOffset: matches[0]!,
    imageBase,
  }
}

/** A private visual overlay with exact raw suppliers. This does not reconstruct
 * unknown SEC words from legacy JSON, replay native VFS, or grant discovery,
 * notification32/loaded-list order or original pixel equivalence. */
export async function importRoofOcclusion(options: ImportRoofOcclusionOptions) {
  check(options && typeof options === 'object', 'import options required')
  // Capture every path before the first await; a retained mutable options object
  // cannot redirect subsequent reads or publication.
  const { executable, profile, shadeMes, shadeSourceEntry, shadeReceipt, data, sectorManifest } = options
  const output = typeof options.output === 'string' ? path.resolve(options.output) : ''
  check(
    typeof options.output === 'string' &&
      options.output.length > 0 &&
      output &&
      typeof shadeMes === 'string' &&
      shadeMes.length > 0 &&
      shadeSourceEntry === 'art/roof/roofshade.mes',
    'output and exact art/roof/roofshade.mes source required',
  )
  check(
    (typeof executable === 'string' && executable.length > 0 && profile === undefined) ||
      (typeof profile === 'string' && profile.length > 0 && executable === undefined),
    'choose exactly one executable or authored coverage profile',
  )
  check(
    (data === undefined && sectorManifest === undefined) ||
      (typeof data === 'string' && data.length > 0 && typeof sectorManifest === 'string' && sectorManifest.length > 0),
    'data and sector manifest must be supplied together',
  )
  const pins = new Map<string, FilePin>()
  const read = async (filename: string, maximum: number): Promise<Buffer> => {
    const absolute = path.resolve(filename),
      before = await fs.lstat(absolute)
    check(
      before.isFile() &&
        !before.isSymbolicLink() &&
        (await fs.realpath(absolute)) === absolute &&
        before.size <= maximum,
      'regular bounded input required: ' + absolute,
    )
    const bytes = await fs.readFile(absolute),
      after = await fs.lstat(absolute),
      digest = hash(bytes),
      old = pins.get(absolute)
    check(bytes.length === before.size && sameStat(before, after), 'input changed during read: ' + absolute)
    check(!old || (old.sha256 === digest && sameStat(old.stat, after)), 'input changed during import: ' + absolute)
    if (!old) pins.set(absolute, { sha256: digest, bytes: bytes.length, stat: before })
    return bytes
  }
  const filename = path.resolve(executable ?? profile!),
    raw = await read(filename, executable ? MAX_EXE_BYTES : COVERAGE_BYTES)
  let coverage: Buffer, coverageSource: Record<string, unknown>
  if (executable) {
    check(hash(raw) === EXE_SHA, 'unsupported original executable hash')
    const extracted = extractRoofOcclusionPeWindow(raw)
    coverage = extracted.bytes
    check(extracted.imageBase === 0x400000 && hash(coverage) === COVERAGE_SHA, 'original coverage window differs')
    coverageSource = {
      kind: 'original-executable',
      path: filename,
      bytes: raw.length,
      sha256: hash(raw),
      start: '005A53A4',
      endExclusive: '005A5474',
      fileOffset: extracted.fileOffset,
    }
  } else {
    coverage = raw
    coverageSource = { kind: 'authored-profile', path: filename, bytes: raw.length, sha256: hash(raw) }
  }
  const shade = await read(shadeMes, 4 * 1024 * 1024)
  let shadeSupplier: unknown = null
  if (shadeReceipt !== undefined) {
    check(typeof shadeReceipt === 'string' && shadeReceipt.length > 0, 'shade receipt path required')
    const bytes = await read(shadeReceipt, 4 * 1024 * 1024),
      receipt: unknown = JSON.parse(bytes.toString('utf8'))
    const matches = array(receipt, 10000).filter(value => {
      record(value)
      return (
        value.sourceEntry === shadeSourceEntry &&
        typeof value.extracted === 'string' &&
        path.resolve(value.extracted) === path.resolve(shadeMes)
      )
    })
    check(matches.length === 1, 'shade receipt must identify the exact supplied MES')
    const row = matches[0] as Record<string, unknown>
    check(
      row.rawSha256 === hash(shade) && row.byteLength === shade.length && typeof row.archive === 'string',
      'shade receipt source bytes differ',
    )
    shadeSupplier = {
      receiptSha256: hash(bytes),
      archive: row.archive,
      sourceEntry: row.sourceEntry,
      sha256: hash(shade),
      bytes: shade.length,
    }
  }
  const files = new Map<string, Buffer>()
  let retainedBytes = 0
  const put = (name: string, bytes: Buffer): void => {
    check(safePath(name), 'unsafe output path')
    const prior = files.get(name)
    if (prior) {
      check(hash(prior) === hash(bytes), 'conflicting output source: ' + name)
      return
    }
    retainedBytes += bytes.length
    check(retainedBytes <= MAX_SOURCE_BYTES && files.size < 1024, '64 MiB retained source/file admission exceeded')
    files.set(name, bytes)
  }
  const coveragePath = 'source/RoofOcclusion/coverage.bin',
    shadePath = 'source/RoofOcclusion/roofshade.mes',
    sectorsPath = 'source/RoofOcclusion/sectors.json'
  put(coveragePath, coverage)
  put(shadePath, shade)
  const maps: {
    mapId: string
    sectors: {
      path: string
      sourceEntry: string
      sha256: string
      runtimeSector: readonly [number, number]
      convertedRoofPath: string
      convertedRoofSha256: string
    }[]
  }[] = []
  const observations: {
    mapId: string
    runtimeSector: readonly [number, number]
    emptyMarker: number
    rawWords: number
    roofCells: number
    roofSource: { offset: number; length: number }
    sourceEntry: string
    sourceSha256: string
  }[] = []
  let manifestSource: unknown = null,
    sectorCount = 0
  if (sectorManifest !== undefined && data !== undefined) {
    const dataRoot = await fs.realpath(path.resolve(data)),
      manifest = await read(sectorManifest, 4 * 1024 * 1024)
    const document: unknown = JSON.parse(manifest.toString('utf8'))
    record(document)
    exact(document, ['format', 'version', 'maps'])
    check(
      document.format === 'openarcanum-roof-occlusion-sector-inputs' && document.version === 1,
      'unsupported explicit sector inputs',
    )
    const mapIds = new Set<string>()
    const readData = async (name: string, maximum: number): Promise<Buffer> => {
      check(safePath(name), 'unsafe data source path')
      const absolute = path.join(dataRoot, name),
        real = await fs.realpath(absolute),
        relative = path.relative(dataRoot, real)
      check(
        real === absolute && relative.length > 0 && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative),
        'source escapes data or follows a symlink',
      )
      return read(absolute, maximum)
    }
    for (const value of array(document.maps, MAX_SECTORS)) {
      record(value)
      exact(value, ['mapId', 'sectors'])
      check(
        safePath(value.mapId) && !value.mapId.includes('/') && !mapIds.has(value.mapId),
        'invalid or duplicate map identity',
      )
      const mapId = value.mapId
      mapIds.add(mapId)
      const target: (typeof maps)[number] = { mapId, sectors: [] },
        occupied = new Set<string>()
      for (const item of array(value.sectors, MAX_SECTORS)) {
        record(item)
        exact(item, ['path', 'sourceEntry', 'sha256', 'runtimeSector', 'convertedRoofPath', 'convertedRoofSha256'])
        check(
          typeof item.path === 'string' &&
            item.path.length > 0 &&
            item.path.length <= 4096 &&
            (path.isAbsolute(item.path) || safePath(item.path)) &&
            safePath(item.sourceEntry) &&
            sha256(item.sha256) &&
            safePath(item.convertedRoofPath) &&
            sha256(item.convertedRoofSha256),
          'invalid raw/converted sector reference',
        )
        const coordinates = array(item.runtimeSector, 2)
        check(
          coordinates.length === 2 &&
            coordinates.every(
              word => typeof word === 'number' && Number.isSafeInteger(word) && word >= 0 && word <= 0x3ffffff,
            ),
          'invalid runtime sector coordinates',
        )
        const runtimeSector = [coordinates[0] as number, coordinates[1] as number] as const,
          key = runtimeSector.join(',')
        check(!occupied.has(key) && ++sectorCount <= MAX_SECTORS, 'duplicate sector or sector admission exceeded')
        occupied.add(key)
        check(
          item.convertedRoofPath === `${mapId}/Sector/${runtimeSector[0]}/${runtimeSector[1]}/Sector.json`,
          'converted sector path differs from declared map/axes',
        )
        // Explicit manifest suppliers may live outside the converted data root.
        // The emitted runtime reference is always a fresh safe relative path.
        const bytes = path.isAbsolute(item.path)
          ? await read(item.path, 8 * 1024 * 1024)
          : await readData(item.path, 8 * 1024 * 1024)
        check(hash(bytes) === item.sha256, 'raw SEC hash differs')
        const sector = parseOriginalSector(bytes, item.sourceEntry)
        check(
          sector.sector.y === runtimeSector[0] && sector.sector.x === runtimeSector[1],
          'raw SEC identity differs from runtime axes',
        )
        const converted = await readData(item.convertedRoofPath, MAX_JSON_BYTES)
        check(hash(converted) === item.convertedRoofSha256, 'converted roof document hash differs')
        const sourcePath = `source/RoofOcclusion/sectors/${sectorCount - 1}.sec`
        put(sourcePath, bytes)
        put(item.convertedRoofPath, converted)
        target.sectors.push({
          path: sourcePath,
          sourceEntry: item.sourceEntry,
          sha256: hash(bytes),
          runtimeSector,
          convertedRoofPath: item.convertedRoofPath,
          convertedRoofSha256: hash(converted),
        })
        observations.push({
          mapId,
          runtimeSector,
          emptyMarker: sector.roof.emptyMarker,
          rawWords: sector.roof.aids?.length ?? 0,
          roofCells: sector.roof.aids?.filter(word => word !== 0xffffffff).length ?? 0,
          roofSource: { ...sector.spans.roof! },
          sourceEntry: sector.sourceEntry,
          sourceSha256: sector.sourceSha256,
        })
      }
      check(target.sectors.length > 0, 'declared map requires at least one exact SEC supplier')
      maps.push(target)
    }
    manifestSource = { path: path.resolve(sectorManifest), sha256: hash(manifest), bytes: manifest.length }
  }
  const sectors = { format: 'openarcanum-original-roof-sectors', version: 1, maps }
  put(sectorsPath, json(sectors))
  const descriptor = {
    format: 'openarcanum-original-roof-occlusion',
    version: 1,
    profile: 'native-roof-occlusion-v1',
    mode: 'constant-alpha',
    coverage: { path: coveragePath, sha256: hash(coverage) },
    shade: { path: shadePath, sourceEntry: shadeSourceEntry, sha256: hash(shade) },
    sectors: { path: sectorsPath, sha256: hash(files.get(sectorsPath)!) },
  }
  put('rules/OriginalRoofOcclusion.json', json(descriptor))
  // The actual runtime loader checks MES/profile admission and every raw SEC to
  // converted JSON roof-slot join. There is no second permissive importer path.
  const content = await (await sourceApi()).loadRoofOcclusionContent({
    async loadFile(name) {
      return files.get(name) ?? null
    },
  })
  check(content && typeof content.identity === 'string', 'runtime rejected imported source content')
  for (const [name, expected] of pins) {
    const bytes = await read(name, Math.max(expected.bytes, 1))
    check(hash(bytes) === expected.sha256, 'source changed before publication')
  }
  const contentId = hash(json(descriptor))
  put(
    'RoofOcclusionImport.json',
    json({
      format: 'openarcanum-roof-occlusion-import',
      version: 1,
      contentId,
      contentIdentity: content.identity,
      coverageSource,
      shadeSource: {
        path: path.resolve(shadeMes),
        sourceEntry: shadeSourceEntry,
        bytes: shade.length,
        sha256: hash(shade),
        supplier: shadeSupplier,
      },
      sectorManifest: manifestSource,
      summary: {
        maps: maps.length,
        sectors: sectorCount,
        coverageBytes: coverage.length,
        retainedSourceBytes: retainedBytes,
      },
      sectors: observations,
      files: [...files].map(([name, bytes]) => ({ path: name, bytes: bytes.length, sha256: hash(bytes) })),
      scope:
        'Private source-backed visual profile. Exact whole SEC bytes preserve roof marker, raw words and opaque bits; converted slots are joined, never used to invent lost source words. Missing maps are not admitted. No native VFS, notification32, loaded-order or original pixel claim.',
    }),
  )
  return {
    ...(await publishArtFiles(files, output, contentId)),
    maps: maps.length,
    sectors: sectorCount,
    coverageBytes: coverage.length,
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
          '--executable',
          '--profile',
          '--shade-mes',
          '--shade-source-entry',
          '--shade-receipt',
          '--data',
          '--sector-manifest',
          '--output',
        ].includes(key) &&
        value &&
        !Object.hasOwn(values, key),
      'Usage: import-roof-occlusion (--executable EXE|--profile OWNED_BIN) --shade-mes MES --shade-source-entry art/roof/roofshade.mes [--shade-receipt JSON] [--data DATA --sector-manifest JSON] --output DIRECTORY',
    )
    values[key] = value
  }
  const common = {
    output: values['--output']!,
    shadeMes: values['--shade-mes']!,
    shadeSourceEntry: values['--shade-source-entry'] as 'art/roof/roofshade.mes',
    shadeReceipt: values['--shade-receipt'],
    data: values['--data'],
    sectorManifest: values['--sector-manifest'],
  }
  const options = values['--executable']
    ? { ...common, executable: values['--executable'] }
    : { ...common, profile: values['--profile']! }
  console.log(JSON.stringify(await importRoofOcclusion(options), null, 2))
}
