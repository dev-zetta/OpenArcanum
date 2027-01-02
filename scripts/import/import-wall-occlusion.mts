// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const EXE_SHA = 'a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99'
const TABLE_SHA = 'f5093370d52de4b90cd40bc3975d97298c16e1f63483143b0c93fc6789b8f44d'
const TABLE_VA = 0x5a3e80,
  TABLE_BYTES = 5328,
  MAX_EXE_BYTES = 64 * 1024 * 1024
export type ImportWallOcclusionOptions =
  | { output: string; executable: string; profile?: undefined }
  | { output: string; profile: string; executable?: undefined }
type ProfileReader = {
  parseOriginalWallOcclusionProfile(bytes: Uint8Array): {
    enabled: boolean
    cells: readonly unknown[]
    patterns: readonly unknown[]
  }
}
let api: Promise<ProfileReader> | undefined
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error('Wall occlusion import: ' + message)
}
async function reader(): Promise<ProfileReader> {
  api ??= (async () => {
    const { build } = await import('esbuild')
    const result = await build({
      stdin: {
        contents:
          "export {parseOriginalWallOcclusionProfile} from '../@openarcanum/agate/src/shared/render/OriginalWallOcclusion';",
        resolveDir: root,
        sourcefile: 'wall-occlusion-import-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const compiled = new ctor(path.join(root, 'local-tmp', 'wall-occlusion-import-api.cjs')) as InstanceType<
      typeof Module
    > & { _compile(source: string, filename: string): void }
    compiled.filename = path.join(root, 'local-tmp', 'wall-occlusion-import-api.cjs')
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(result.outputFiles[0]!.text, compiled.filename)
    return compiled.exports as ProfileReader
  })()
  return api
}
/** Resolve the whole data window in one file-backed PE32/i386 section. Version
 * admission is separate: importing an executable also checks its complete hash. */
export function extractWallOcclusionPeWindow(input: Uint8Array): {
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
    rva = TABLE_VA - imageBase
  check(rva >= 0 && Number.isSafeInteger(rva), 'table VA precedes image base')
  const matches: number[] = []
  for (let n = 0; n < count; n++) {
    const at = optional + optionalBytes + n * 40,
      virtual = raw.readUInt32LE(at + 12),
      size = raw.readUInt32LE(at + 16),
      offset = raw.readUInt32LE(at + 20)
    if (rva < virtual || rva + TABLE_BYTES > virtual + size) continue
    const fileOffset = offset + rva - virtual
    check(
      offset + size <= raw.length && fileOffset >= offset && fileOffset + TABLE_BYTES <= offset + size,
      'table is not completely file backed',
    )
    matches.push(fileOffset)
  }
  check(matches.length === 1, 'table needs exactly one complete file-backed section')
  return {
    bytes: Buffer.from(raw.subarray(matches[0]!, matches[0]! + TABLE_BYTES)),
    fileOffset: matches[0]!,
    imageBase,
  }
}
function sameStat(a: import('node:fs').Stats, b: import('node:fs').Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs
}

/** A known local executable supplies the private source table. An explicitly
 * authored profile can use the same wire layout for owned modules and mods.
 * Neither path embeds retail bytes in this tool or grants gameplay authority. */
export async function importWallOcclusion(options: ImportWallOcclusionOptions) {
  check(
    options && typeof options === 'object' && typeof options.output === 'string' && options.output.length > 0,
    'output directory required',
  )
  const executable = options.executable,
    profile = options.profile,
    output = path.resolve(options.output)
  check(
    (typeof executable === 'string' && executable.length > 0 && profile === undefined) ||
      (typeof profile === 'string' && profile.length > 0 && executable === undefined),
    'choose exactly one executable or authored profile',
  )
  const filename = path.resolve(executable ?? profile!),
    before = await fs.lstat(filename)
  check(
    before.isFile() &&
      !before.isSymbolicLink() &&
      (await fs.realpath(filename)) === filename &&
      before.size >= 1 &&
      before.size <= (executable ? MAX_EXE_BYTES : TABLE_BYTES),
    'regular bounded input required',
  )
  const raw = await fs.readFile(filename),
    sourceSha = sha(raw)
  let tables: Buffer, source: Record<string, unknown>
  if (executable) {
    check(sourceSha === EXE_SHA, 'unsupported original executable hash')
    const extracted = extractWallOcclusionPeWindow(raw)
    tables = extracted.bytes
    check(extracted.imageBase === 0x400000 && sha(tables) === TABLE_SHA, 'original table window differs')
    source = {
      kind: 'original-executable',
      path: filename,
      bytes: raw.length,
      sha256: sourceSha,
      start: '005A3E80',
      endExclusive: '005A5350',
      fileOffset: extracted.fileOffset,
    }
  } else {
    tables = raw
    source = { kind: 'authored-profile', path: filename, bytes: raw.length, sha256: sourceSha }
  }
  const parsed = (await reader()).parseOriginalWallOcclusionProfile(tables)
  check(
    sameStat(before, await fs.lstat(filename)) && sha(await fs.readFile(filename)) === sourceSha,
    'input changed during import',
  )
  const tablePath = 'source/WallOcclusion/tables.bin'
  const descriptor = {
    format: 'openarcanum-original-wall-occlusion',
    version: 1,
    profile: 'native-wall-occlusion-v1',
    mode: 'constant-alpha',
    tables: { path: tablePath, sha256: sha(tables) },
  }
  const files = new Map<string, Buffer>([
    [tablePath, tables],
    ['rules/OriginalWallOcclusion.json', json(descriptor)],
  ])
  const contentId = sha(json(descriptor))
  files.set(
    'WallOcclusionImport.json',
    json({
      format: 'openarcanum-wall-occlusion-import',
      version: 1,
      contentId,
      source,
      tables: { path: tablePath, bytes: tables.length, sha256: sha(tables) },
      enabled: parsed.enabled,
      cells: parsed.cells.length,
      patterns: parsed.patterns.length,
      scope:
        'Transient visual profile only. Modern client query/render lifecycle is separate from native notification32, handle order and original gameplay/pixel acceptance.',
    }),
  )
  return {
    ...(await publishArtFiles(files, output, contentId)),
    enabled: parsed.enabled,
    cells: parsed.cells.length,
    patterns: parsed.patterns.length,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let n = 0; n < args.length; n += 2) {
    const name = args[n],
      value = args[n + 1]
    check(
      ['--executable', '--profile', '--output'].includes(name) && !!value && !Object.hasOwn(values, name),
      'Usage: import-wall-occlusion (--executable EXE | --profile OWNED_BIN) --output DIRECTORY',
    )
    values[name] = value
  }
  const options = values['--executable']
    ? { executable: values['--executable'], output: values['--output'] }
    : { profile: values['--profile'], output: values['--output'] }
  console.log(JSON.stringify(await importWallOcclusion(options), null, 2))
}
