// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import { constants } from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type {
  OriginalScriptEyeCandyDocument,
  ScriptEyeCandyFile,
  ScriptEyeCandySource,
  OriginalScriptEyeCandyContent,
} from '../../@openarcanum/agate/dist-types/server/authority/OriginalScriptEyeCandyContent'
import type {
  OriginalSpellEyeCandyDocument,
  OriginalSpellEyeCandyContent,
} from '../../@openarcanum/agate/dist-types/server/authority/OriginalSpellEyeCandyContent'
import type {
  OriginalAnimEyeCandyDocument,
  OriginalAnimEyeCandyContent,
} from '../../@openarcanum/agate/dist-types/server/authority/OriginalAnimEyeCandyContent'
const require = createRequire(import.meta.url)
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const MAX_BYTES = 256 * 1024 * 1024,
  MAX_FILE = 64 * 1024 * 1024,
  MAX_FILES = 20000
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
export interface ImportScriptEyeCandyOptions {
  readonly manifest: string
  readonly data: string
  readonly output: string
}
export type ImportSpellEyeCandyOptions = ImportScriptEyeCandyOptions
export type ImportAnimEyeCandyOptions = ImportScriptEyeCandyOptions
export interface AnimEyeCandyImportDocument extends Omit<OriginalAnimEyeCandyDocument, 'format' | 'art'> {
  readonly format: 'openarcanum-original-anim-eye-candy-inputs'
  readonly art: readonly Readonly<{ source: ScriptEyeCandySource; resourcePath: string }>[]
}
export interface SpellEyeCandyImportDocument extends Omit<OriginalSpellEyeCandyDocument, 'format' | 'art'> {
  readonly format: 'openarcanum-original-spell-eye-candy-inputs'
  readonly art: readonly Readonly<{ source: ScriptEyeCandySource; resourcePath: string }>[]
}
export interface ScriptEyeCandyImportDocument extends Omit<OriginalScriptEyeCandyDocument, 'format' | 'art'> {
  readonly format: 'openarcanum-original-script-eye-candy-inputs'
  readonly art: readonly Readonly<{ source: ScriptEyeCandySource; resourcePath: string }>[]
}
interface Api {
  loadOriginalScriptEyeCandyContent(
    value: unknown,
    reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  ): Promise<OriginalScriptEyeCandyContent>
  loadOriginalSpellEyeCandyContent(
    value: unknown,
    reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  ): Promise<OriginalSpellEyeCandyContent>
  loadOriginalAnimEyeCandyContent(
    value: unknown,
    reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  ): Promise<OriginalAnimEyeCandyContent>
}
interface Input {
  readonly filename: string
  readonly sha256: string
  readonly stat: import('node:fs').BigIntStats
}
let loading: Promise<Api> | undefined
function check(value: unknown, detail: string): asserts value {
  if (!value) throw Error('Script EyeCandy import: ' + detail)
}
const safe = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => Object.hasOwn(value, key)),
    'exact JSON declaration required',
  )
}
function ref(value: unknown, entry = false): asserts value is ScriptEyeCandySource {
  exact(value, entry ? ['path', 'sourceEntry', 'sha256'] : ['path', 'sha256'])
  check(
    safe(value.path) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256) &&
      (!entry || safe(value.sourceEntry)),
    'invalid source reference',
  )
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(Array.isArray(value) && value.length <= maximum, 'bounded JSON array required')
  return value
}
function same(a: import('node:fs').Stats, b: import('node:fs').Stats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs
}
function sameSource(a: import('node:fs').BigIntStats, b: import('node:fs').BigIntStats): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs
}
async function readBounded(filename: string, maximum: number) {
  const handle = await fs.open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const before = await handle.stat({ bigint: true }),
      link = await fs.lstat(filename, { bigint: true })
    check(
      before.isFile() &&
        !link.isSymbolicLink() &&
        sameSource(before, link) &&
        before.size > 0n &&
        before.size <= BigInt(maximum) &&
        (await fs.realpath(filename)) === filename,
      'regular bounded non-symlink input required',
    )
    const buffer = Buffer.alloc(Number(before.size) + 1)
    let length = 0
    while (length < buffer.length) {
      const result = await handle.read(buffer, length, buffer.length - length, length)
      if (!result.bytesRead) break
      length += result.bytesRead
    }
    const after = await handle.stat({ bigint: true }),
      current = await fs.lstat(filename, { bigint: true })
    check(
      length === Number(before.size) &&
        after.isFile() &&
        !current.isSymbolicLink() &&
        sameSource(before, after) &&
        sameSource(after, current) &&
        (await fs.realpath(filename)) === filename,
      'input changed during bounded read',
    )
    return { bytes: Buffer.from(buffer.subarray(0, length)), stat: after }
  } finally {
    await handle.close()
  }
}
async function api(): Promise<Api> {
  return (loading ??= (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents:
          "export {loadOriginalAnimEyeCandyContent} from '../@openarcanum/agate/src/server/authority/OriginalAnimEyeCandyContent';export {loadOriginalScriptEyeCandyContent} from '../@openarcanum/agate/src/server/authority/OriginalScriptEyeCandyContent'; export {loadOriginalSpellEyeCandyContent} from '../@openarcanum/agate/src/server/authority/OriginalSpellEyeCandyContent';",
        sourcefile: 'script-eye-candy-import-api.ts',
        resolveDir: root,
      },
      bundle: true,
      platform: 'node',
      target: 'node24',
      format: 'cjs',
      write: false,
      external: ['electron', 'workerpool'],
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const compiled = new ctor(path.join(root, 'local-tmp', 'script-eye-candy-import-api.cjs')) as InstanceType<
      typeof Module
    > & { _compile(source: string, filename: string): void }
    compiled.filename = path.join(root, 'local-tmp', 'script-eye-candy-import-api.cjs')
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, compiled.filename)
    return compiled.exports as Api
  })())
}
async function comparison(
  directory: string,
  files: ReadonlyMap<string, Buffer>,
): Promise<{ missing: string[]; changed: string[]; extra: string[] } | null> {
  let stat
  try {
    stat = await fs.lstat(directory)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
  check(stat.isDirectory() && !stat.isSymbolicLink(), 'output must be a regular directory')
  const missing: string[] = [],
    changed: string[] = [],
    extra: string[] = [],
    seen = new Set<string>()
  let count = 0
  async function walk(relative: string): Promise<void> {
    for (const entry of await fs.readdir(path.join(directory, relative), { withFileTypes: true })) {
      check(++count <= MAX_FILES * 4, 'existing output entry limit exceeded')
      const name = relative ? relative + '/' + entry.name : entry.name
      if (entry.isDirectory() && [...files.keys()].some(file => file.startsWith(name + '/'))) await walk(name)
      else if (entry.isFile() && files.has(name)) {
        seen.add(name)
        const filename = path.join(directory, name),
          before = await fs.lstat(filename),
          expected = files.get(name)!
        if (before.size !== expected.length) {
          changed.push(name)
          continue
        }
        const bytes = (await readBounded(filename, expected.length)).bytes
        check(same(before, await fs.lstat(filename)), 'output changed during no-op comparison')
        if (!bytes.equals(expected)) changed.push(name)
      } else extra.push(name)
    }
  }
  await walk('')
  for (const name of files.keys()) if (!seen.has(name)) missing.push(name)
  return { missing: missing.sort(), changed: changed.sort(), extra: extra.sort() }
}
async function publish(files: Map<string, Buffer>, output: string, contentId: string) {
  check(
    files.size <= MAX_FILES && [...files].every(([name, bytes]) => safe(name) && bytes.length <= MAX_FILE),
    'bounded explicit output inventory required',
  )
  const requested = path.resolve(output)
  await fs.mkdir(path.dirname(requested), { recursive: true })
  const base = path.join(await fs.realpath(path.dirname(requested)), path.basename(requested))
  const prior = await comparison(base, files),
    equal = (v: { missing: string[]; changed: string[]; extra: string[] }) =>
      !v.missing.length && !v.changed.length && !v.extra.length
  if (prior && equal(prior)) return { status: 'unchanged' as const, output: base, contentId }
  let destination = base,
    status: 'created' | 'candidate' = 'created'
  if (prior) {
    status = 'candidate'
    files.set(
      'Comparison.json',
      json({
        format: 'openarcanum-script-eye-candy-import-comparison',
        version: 1,
        against: base,
        contentId,
        ...prior,
      }),
    )
    for (let index = 1; index <= 1000; index++) {
      destination = base + '.candidate-' + contentId.slice(0, 12) + (index === 1 ? '' : '-' + index)
      const candidate = await comparison(destination, files)
      if (!candidate) break
      if (equal(candidate)) return { status: 'unchanged' as const, output: destination, contentId, comparison: prior }
      check(index < 1000, 'too many changed import candidates')
    }
  }
  const temporary = await fs.mkdtemp(path.join(path.dirname(base), '.' + path.basename(base) + '.import-'))
  try {
    for (const [name, bytes] of files) {
      const filename = path.join(temporary, name)
      await fs.mkdir(path.dirname(filename), { recursive: true, mode: 0o700 })
      await fs.writeFile(filename, bytes, { flag: 'wx', mode: 0o600 })
    }
    // Directory publication must never overwrite an existing/edited tree.
    try {
      await fs.lstat(destination)
      throw Error('Script EyeCandy import: output appeared during publication')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    await fs.rename(temporary, destination)
  } catch (error) {
    await fs.rm(temporary, { recursive: true, force: true })
    throw error
  }
  return { status, output: destination, contentId, ...(prior ? { comparison: prior } : {}) }
}

/** Explicit local suppliers only; never infer archive precedence or mutate an
 * accepted output. Changed output is published as a fresh review candidate. */
async function importOriginalEyeCandy(options: ImportScriptEyeCandyOptions, kind: 'script' | 'spell' | 'anim') {
  const config =
    kind === 'script'
      ? {
          input: 'openarcanum-original-script-eye-candy-inputs',
          format: 'openarcanum-original-script-eye-candy',
          profile: 'native-healing-eye-candy-v1',
          descriptor: 'rules/OriginalScriptEyeCandy.json',
          report: 'ScriptEyeCandyImport.json',
          reportFormat: 'openarcanum-script-eye-candy-import',
          scope: 'Nine source-backed selected healing EyeCandy rows.',
        }
      : kind === 'anim'
        ? {
            input: 'openarcanum-original-anim-eye-candy-inputs',
            format: 'openarcanum-original-anim-eye-candy',
            profile: 'native-damage-eye-candy-v1',
            descriptor: 'rules/OriginalAnimEyeCandy.json',
            report: 'AnimEyeCandyImport.json',
            reportFormat: 'openarcanum-anim-eye-candy-import',
            scope:
              'Eleven native AnimEyeCandy damage records with independent normal/add blend and sound selection facts.',
          }
        : {
            input: 'openarcanum-original-spell-eye-candy-inputs',
            format: 'openarcanum-original-spell-eye-candy',
            profile: 'native-item-spell-eye-candy-v1',
            descriptor: 'rules/OriginalSpellEyeCandy.json',
            report: 'SpellEyeCandyImport.json',
            reportFormat: 'openarcanum-spell-eye-candy-import',
            scope: 'Selected native spell150 destination row1502 / runtime902 in its loaded source prefix.',
          }

  const sourceManifest = options?.manifest,
    sourceDirectory = options?.data,
    output = options?.output
  check(
    typeof sourceManifest === 'string' && typeof sourceDirectory === 'string' && typeof output === 'string',
    '--manifest, --data and --output required',
  )
  const input = path.resolve(sourceManifest),
    directory = await fs.realpath(path.resolve(sourceDirectory)),
    pins = new Map<string, Input>(),
    files = new Map<string, Buffer>()
  let total = 0
  const readPhysical = async (filename: string, maximum = MAX_FILE): Promise<Buffer> => {
    const { bytes, stat } = await readBounded(filename, maximum)
    const sha256 = hash(bytes),
      previous = pins.get(filename)
    check(!previous || (previous.sha256 === sha256 && sameSource(previous.stat, stat)), 'input changed between reads')
    pins.set(filename, { filename, sha256, stat })
    return bytes
  }
  const manifestBytes = await readPhysical(input, 4 * 1024 * 1024),
    manifest = JSON.parse(manifestBytes.toString('utf8')) as unknown
  exact(manifest, ['format', 'version', 'profile', 'rules', 'names', 'sound', 'art'])
  const timed =
    kind === 'spell' && manifest.version === 2 && manifest.profile === 'native-item-spell-eye-candy-150-189-v2'
  check(
    manifest.format === config.input && (timed || (manifest.version === 1 && manifest.profile === config.profile)),
    'unsupported input manifest',
  )
  const capture = async (reference: ScriptEyeCandyFile): Promise<Buffer> => {
    check(
      ![
        'rules/OriginalAnimEyeCandy.json',
        'AnimEyeCandyImport.json',
        'rules/OriginalScriptEyeCandy.json',
        'ScriptEyeCandyImport.json',
        'rules/OriginalSpellEyeCandy.json',
        'SpellEyeCandyImport.json',
        'Comparison.json',
      ].includes(reference.path),
      'reserved output used as source',
    )
    const old = files.get(reference.path)
    if (old) {
      check(hash(old) === reference.sha256, 'conflicting input hash')
      return old
    }
    const filename = path.join(directory, reference.path),
      canonical = await fs.realpath(filename)
    check(canonical.startsWith(directory + path.sep), 'input escapes source directory')
    const bytes = await readPhysical(filename)
    check(hash(bytes) === reference.sha256, 'manifest hash differs: ' + reference.path)
    total += bytes.length
    check(total <= MAX_BYTES && files.size < MAX_FILES, 'aggregate input limit exceeded')
    files.set(reference.path, bytes)
    return bytes
  }
  for (const key of ['rules', 'names', 'sound'] as const) {
    ref(manifest[key], true)
    await capture(manifest[key])
  }
  const records: OriginalScriptEyeCandyDocument['art'][number][] = []
  for (const value of array(manifest.art, 32)) {
    exact(value, ['source', 'resourcePath'])
    ref(value.source, true)
    check(
      safe(value.resourcePath) && value.resourcePath.startsWith('Original/eye_candy/'),
      'invalid EyeCandy resource path',
    )
    const source = value.source,
      resourcePath = value.resourcePath,
      raw = await capture(source)
    const atlas = buildArtAtlases(raw, source.sourceEntry, resourcePath, {
      trailingData: 'preserve',
      missingPalette: 'fallback-zero',
    })
    const put = (name: string, bytes: Buffer): ScriptEyeCandyFile => {
      const old = files.get(name)
      check(!old || old.equals(bytes), 'conflicting converted output: ' + name)
      if (!old) {
        total += bytes.length
        check(total <= MAX_BYTES && files.size < MAX_FILES, 'aggregate output limit exceeded')
        files.set(name, bytes)
      }
      return { path: name, sha256: hash(bytes) }
    }
    const meta = put(`Gfx/2D/${resourcePath}/Meta.json`, json(atlas.meta))
    const stages = atlas.sheets.map(sheet => ({
      rotation: ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'].indexOf(
        sheet.direction,
      ),
      palette: sheet.paletteSlot,
      stage: put(`Gfx/2D/${resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`, json(sheet.stage)),
      texture: put(`Gfx/2D/${resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, Buffer.from(sheet.png)),
    }))
    records.push({ source, resourcePath, meta, stages })
  }
  const descriptor = {
    format: config.format,
    version: timed ? 2 : 1,
    profile: timed ? 'native-item-spell-eye-candy-150-189-v2' : config.profile,
    rules: manifest.rules as unknown as ScriptEyeCandySource,
    names: manifest.names as unknown as ScriptEyeCandySource,
    sound: manifest.sound as unknown as ScriptEyeCandySource,
    art: records,
  }
  const loader = await api(),
    read = {
      async readBytes(name: string) {
        return files.get(name)
      },
    }
  const content = await (kind === 'script'
    ? loader.loadOriginalScriptEyeCandyContent(descriptor, read)
    : kind === 'anim'
      ? loader.loadOriginalAnimEyeCandyContent(descriptor, read)
      : loader.loadOriginalSpellEyeCandyContent(descriptor, read))
  const projection = content.projection(),
    contentId = content.identity
  content.dispose()
  files.set(config.descriptor, json(descriptor))
  const report = {
    format: config.reportFormat,
    version: 1,
    contentId,
    manifest: { path: input, sha256: hash(manifestBytes) },
    definitions: projection.definitions.map(row => ({
      id: row.id,
      identity: row.identity,
      scalePercent: row.scalePercent,
      ...(kind === 'anim' ? { blend: row.blend } : {}),
      fps: row.fps,
      frameCount: row.frameCount,
      layers: row.layers.map(layer => layer.kind),
    })),
    sources: [...pins.values()].map(row => ({ path: row.filename, sha256: row.sha256, bytes: Number(row.stat.size) })),
    files: [...files].map(([path, bytes]) => ({ path, sha256: hash(bytes), bytes: bytes.length })),
    scope:
      (timed
        ? 'Selected native spell150/189 destination rows1502/1892 and distinct runtime IDs902/1136.'
        : config.scope) +
      ' Raw ART, physical palettes, all frame metadata and indexed PNG pixels independently validated. Explicit suppliers only; no native runtime, VFS winner, audio playback or pixel parity claim.',
  }
  files.set(config.report, json(report))
  // Recheck every input immediately before publication, including sources
  // reused by aliases. No escaping API retains raw buffers or reader closures.
  for (const row of pins.values()) {
    const { bytes, stat } = await readBounded(row.filename, MAX_FILE)
    check(sameSource(row.stat, stat) && hash(bytes) === row.sha256, 'input bytes changed before publication')
  }
  return { ...(await publish(files, output, contentId)), definitions: projection.definitions.length, files: files.size }
}
export async function importScriptEyeCandy(options: ImportScriptEyeCandyOptions) {
  return importOriginalEyeCandy(options, 'script')
}
export async function importSpellEyeCandy(options: ImportSpellEyeCandyOptions) {
  return importOriginalEyeCandy(options, 'spell')
}
export async function importAnimEyeCandy(options: ImportAnimEyeCandyOptions) {
  return importOriginalEyeCandy(options, 'anim')
}
export function eyeCandyImportArguments(argv: string[]): ImportScriptEyeCandyOptions {
  const values = new Map<string, string>()
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index],
      value = argv[index + 1]
    check(
      key && ['--manifest', '--data', '--output'].includes(key) && value && !values.has(key),
      'usage: --manifest file --data source-directory --output fresh-directory',
    )
    values.set(key, value)
  }
  check(values.size === 3, '--manifest, --data and --output required')
  return { manifest: values.get('--manifest')!, data: values.get('--data')!, output: values.get('--output')! }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  importScriptEyeCandy(eyeCandyImportArguments(process.argv.slice(2)))
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    })
}
