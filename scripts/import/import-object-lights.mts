// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type {
  OriginalObjectLightDocument,
  OriginalObjectLightFile,
  OriginalObjectLightSourceFile,
  OriginalObjectLightContent,
} from '../../@openarcanum/agate/dist-types/server/authority/OriginalObjectLightContent'

const require = createRequire(import.meta.url)
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const MAX_BYTES = 256 * 1024 * 1024,
  MAX_FILE = 64 * 1024 * 1024,
  MAX_FILES = 20000
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
export interface ImportObjectLightsOptions {
  readonly manifest: string
  readonly data: string
  readonly output: string
}
export interface OriginalObjectLightImportDocument extends Omit<OriginalObjectLightDocument, 'format' | 'art'> {
  readonly format: 'openarcanum-original-object-lights-inputs'
  readonly art: null | Readonly<{
    lightNames: OriginalObjectLightSourceFile
    records: readonly Readonly<{ source: OriginalObjectLightSourceFile; resourcePath: string }>[]
    literalZero?: Readonly<{
      tileNames: OriginalObjectLightSourceFile
      source: OriginalObjectLightSourceFile
      resourcePath: string
    }>
  }>
}
interface Api {
  loadOriginalObjectLightContent(
    value: unknown,
    reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
  ): Promise<OriginalObjectLightContent | null>
}
interface Input {
  readonly filename: string
  readonly sha256: string
  readonly stat: import('node:fs').Stats
}
let loading: Promise<Api> | undefined
function check(value: unknown, detail: string): asserts value {
  if (!value) throw Error('Object light import: ' + detail)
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
function ref(value: unknown, entry = false): asserts value is OriginalObjectLightSourceFile {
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
async function api(): Promise<Api> {
  return (loading ??= (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents:
          "export {loadOriginalObjectLightContent} from '../@openarcanum/agate/src/server/authority/OriginalObjectLightContent';",
        sourcefile: 'object-light-import-api.ts',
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
    const compiled = new ctor(path.join(root, 'local-tmp', 'object-light-import-api.cjs')) as InstanceType<
      typeof Module
    > & { _compile(source: string, filename: string): void }
    compiled.filename = path.join(root, 'local-tmp', 'object-light-import-api.cjs')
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
        const bytes = await fs.readFile(filename)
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
      json({ format: 'openarcanum-object-lights-import-comparison', version: 1, against: base, contentId, ...prior }),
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
      throw Error('Object light import: output appeared during publication')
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
/** Explicit local supplier manifest. This importer neither guesses a VFS
 * winner nor reconstructs a raw record from lossy converted JSON. Sources and
 * converted documents must be prepared independently and hash-pinned first. */
export async function importObjectLights(options: ImportObjectLightsOptions) {
  const sourceManifest = options?.manifest,
    sourceDirectory = options?.data,
    output = options?.output
  check(
    typeof sourceManifest === 'string' && typeof sourceDirectory === 'string' && typeof output === 'string',
    '--manifest, --data and --output required',
  )
  const input = path.resolve(sourceManifest),
    requestedOutput = path.resolve(output),
    directory = await fs.realpath(path.resolve(sourceDirectory)),
    pins = new Map<string, Input>(),
    files = new Map<string, Buffer>()
  let total = 0
  const readPhysical = async (filename: string, maximum = MAX_FILE): Promise<Buffer> => {
    const before = await fs.lstat(filename)
    check(
      before.isFile() && !before.isSymbolicLink() && before.size <= maximum,
      'regular bounded input required: ' + filename,
    )
    const bytes = await fs.readFile(filename)
    check(same(before, await fs.lstat(filename)), 'input changed during read: ' + filename)
    const sha256 = hash(bytes),
      previous = pins.get(filename)
    check(!previous || (previous.sha256 === sha256 && same(previous.stat, before)), 'input changed between reads')
    pins.set(filename, { filename, sha256, stat: before })
    return bytes
  }
  const manifestBytes = await readPhysical(input, 4 * 1024 * 1024)
  const manifest = JSON.parse(manifestBytes.toString('utf8')) as unknown
  exact(manifest, ['format', 'version', 'profile', 'prototypes', 'sectors', 'owners', 'art'])
  check(
    manifest.format === 'openarcanum-original-object-lights-inputs' &&
      manifest.version === 1 &&
      manifest.profile === 'native-object-light-fields-v1',
    'unsupported input manifest',
  )
  const capture = async (reference: OriginalObjectLightFile): Promise<Buffer> => {
    check(
      !['rules/OriginalObjectLights.json', 'ObjectLightsImport.json', 'Comparison.json'].includes(reference.path),
      'reserved output path used as input',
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
    check(hash(bytes) === reference.sha256, 'manifest source hash differs: ' + reference.path)
    total += bytes.length
    check(total <= MAX_BYTES && files.size < MAX_FILES, 'aggregate input budget exceeded')
    files.set(reference.path, bytes)
    return bytes
  }
  for (const prototype of array(manifest.prototypes, 10000)) {
    exact(prototype, ['source', 'converted'])
    ref(prototype.source, true)
    ref(prototype.converted)
    await capture(prototype.source)
    await capture(prototype.converted)
  }
  for (const sector of array(manifest.sectors, 4096)) {
    exact(sector, ['mapId', 'source'])
    ref(sector.source, true)
    await capture(sector.source)
  }
  for (const owner of array(manifest.owners, 100000)) {
    exact(owner, ['mapId', 'sourcePath', 'kind', 'source', 'converted'])
    ref(owner.converted)
    await capture(owner.converted)
    check(owner.source && typeof owner.source === 'object' && !Array.isArray(owner.source), 'owner source required')
    const source = owner.source as Record<string, unknown>
    if (source.kind !== 'prototype') {
      ref(source.file, true)
      await capture(source.file)
    }
  }
  let art: OriginalObjectLightDocument['art'] = null
  if (manifest.art !== null) {
    const hasLiteralZero =
      typeof manifest.art === 'object' && manifest.art !== null && Object.hasOwn(manifest.art, 'literalZero')
    exact(manifest.art, hasLiteralZero ? ['lightNames', 'records', 'literalZero'] : ['lightNames', 'records'])
    ref(manifest.art.lightNames, true)
    await capture(manifest.art.lightNames)
    const buildRecord = async (row: unknown) => {
      exact(row, ['source', 'resourcePath'])
      ref(row.source, true)
      check(safe(row.resourcePath), 'safe ART resource path required')
      const raw = await capture(row.source),
        built = buildArtAtlases(raw, row.source.sourceEntry, row.resourcePath, { trailingData: 'preserve' })
      const put = (name: string, bytes: Uint8Array): OriginalObjectLightFile => {
        const buffer = Buffer.from(bytes),
          old = files.get(name)
        check(!old || old.equals(buffer), 'generated atlas collides with an input')
        if (!old) {
          total += buffer.length
          check(total <= MAX_BYTES, 'aggregate generated atlas budget exceeded')
          files.set(name, buffer)
        }
        return { path: name, sha256: hash(buffer) }
      }
      const prefix = 'Gfx/2D/' + row.resourcePath,
        meta = put(prefix + '/Meta.json', json(built.meta)),
        stages = []
      // Native Light ART uses palette0. Other original palettes stay in the raw
      // supplier; no arbitrary palette is renamed to0 to make the load pass.
      for (const sheet of built.sheets.filter(sheet => sheet.paletteSlot === 0)) {
        const rotation = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'].indexOf(
          sheet.direction,
        )
        stages.push({
          rotation,
          stage: put(prefix + '/0/' + sheet.direction + '/Stage.json', json(sheet.stage)),
          texture: put(prefix + '/0/' + sheet.direction + '/Sprite.png', sheet.png),
        })
      }
      return { source: row.source, resourcePath: row.resourcePath, meta, stages }
    }
    const records = []
    for (const row of array(manifest.art.records, 4096)) records.push(await buildRecord(row))
    let literalZero: NonNullable<OriginalObjectLightDocument['art']>['literalZero']
    if (Object.hasOwn(manifest.art, 'literalZero')) {
      const row = manifest.art.literalZero
      exact(row, ['tileNames', 'source', 'resourcePath'])
      ref(row.tileNames, true)
      await capture(row.tileNames)
      literalZero = {
        ...(await buildRecord({ source: row.source, resourcePath: row.resourcePath })),
        tileNames: row.tileNames,
      }
    }
    art = { lightNames: manifest.art.lightNames, records, ...(literalZero ? { literalZero } : {}) }
  }
  const descriptor = { ...manifest, format: 'openarcanum-original-object-lights', art }
  const content = await (await api()).loadOriginalObjectLightContent(descriptor, {
    async readBytes(name) {
      return files.get(name)
    },
  })
  check(content, 'source catalog did not mint')
  for (const pin of pins.values())
    check(
      same(pin.stat, await fs.lstat(pin.filename)) && hash(await fs.readFile(pin.filename)) === pin.sha256,
      'input changed before publication: ' + pin.filename,
    )
  const descriptorPath = 'rules/OriginalObjectLights.json'
  check(!files.has(descriptorPath) && !files.has('ObjectLightsImport.json'), 'reserved output path used as input')
  files.set(descriptorPath, json(descriptor))
  const inventory = [...files].map(([filename, bytes]) => ({
    path: filename,
    sha256: hash(bytes),
    byteLength: bytes.length,
  }))
  const contentId = hash(json({ identity: content.identity, inventory }))
  files.set(
    'ObjectLightsImport.json',
    json({
      format: 'openarcanum-object-lights-import',
      version: 1,
      contentId,
      sourceManifest: { filename: input, sha256: hash(manifestBytes) },
      contentIdentity: content.identity,
      summary: content.summary,
      inputs: [...pins.values()].map(pin => ({
        filename: pin.filename,
        sha256: pin.sha256,
        byteLength: pin.stat.size,
      })),
      files: inventory,
      scope:
        'Raw source light fields joined to explicit owner/prototype JSON. Light ART masks and metadata verified independently. No native bootstrap, raw-handle authority or main visual ART parity claim.',
    }),
  )
  return { ...(await publish(files, requestedOutput, contentId)), identity: content.identity, summary: content.summary }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index],
      value = args[index + 1]
    check(
      name && ['--manifest', '--data', '--output'].includes(name) && value && !Object.hasOwn(values, name),
      'Usage: import-object-lights --manifest FILE --data DIRECTORY --output DIRECTORY',
    )
    values[name] = value
  }
  console.log(
    JSON.stringify(
      await importObjectLights({
        manifest: values['--manifest']!,
        data: values['--data']!,
        output: values['--output']!,
      }),
    ),
  )
}
