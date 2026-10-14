// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { buildArtAtlases } = require('../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const { ART_DECODE_LIMITS } = require('../@openarcanum/asset-converter/dist/src/art/BinaryArt.cjs') as typeof import('../@openarcanum/asset-converter/lib/src/art/BinaryArt.cjs')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
export interface ImportArtOptions { file?: string; archive?: string; entry?: string; resource: string; output: string }
interface Comparison { missing: string[]; changed: string[]; extra: string[] }

async function compare(directory: string, files: Map<string, Buffer>): Promise<Comparison | null> {
  let stat
  try { stat = await fs.lstat(directory) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('ART output must be a directory, not a file or symlink')
  const missing: string[] = [], changed: string[] = [], extra: string[] = []
  const seen = new Set<string>()
  // Generated imports have at most 67 files. Do not traverse arbitrary existing
  // trees or follow symlinks merely to decide whether publication is a no-op.
  async function walk(relative: string): Promise<void> {
    const entries = await fs.readdir(path.join(directory, relative), { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))
    for (const entry of entries) {
      const name = relative ? `${relative}/${entry.name}` : entry.name
      if (entry.isDirectory() && [...files.keys()].some(file => file.startsWith(`${name}/`))) await walk(name)
      else if (entry.isFile() && files.has(name)) {
        seen.add(name)
        const expected = files.get(name)!, file = path.join(directory, name), before = await fs.lstat(file)
        if (before.isSymbolicLink() || before.size !== expected.length || !(await fs.readFile(file)).equals(expected)) changed.push(name)
      } else if (extra.length < 128) extra.push(name)
      else throw new Error('Existing ART output has too many unrelated entries to compare')
    }
  }
  await walk('')
  for (const name of files.keys()) if (!seen.has(name)) missing.push(name)
  return { missing: missing.sort(), changed: changed.sort(), extra: extra.sort() }
}
const equal = (value: Comparison) => !value.missing.length && !value.changed.length && !value.extra.length

/** Create a private, reviewable atlas tree. Existing/edited output is preserved;
 * changed imports go to a separate candidate with a comparison report. */
export async function importArt(options: ImportArtOptions) {
  if (options.file ? options.archive || options.entry : !options.archive || !options.entry) throw new Error('Choose exactly --file ART or --archive ZIP --entry ART_MEMBER')
  if (!options.output || !options.resource) throw new Error('ART import requires --output DIRECTORY and --resource NAMED_PATH')
  const filename = path.resolve(options.file || options.archive!), before = await fs.stat(filename)
  if (!before.isFile()) throw new Error('ART source must be a regular file')
  const entry = options.entry || path.basename(filename)
  let bytes: Buffer
  if (options.file) {
    if (before.size > ART_DECODE_LIMITS.maxFileBytes) throw new Error('ART exceeds decoder file bound')
    bytes = await fs.readFile(filename)
  } else {
    const zip = new StreamZip.async({ file: filename })
    try {
      const source = (await zip.entries())[entry]
      if (!source || source.isDirectory || source.size > ART_DECODE_LIMITS.maxFileBytes) throw new Error('Missing or oversized ART member')
      bytes = await zip.entryData(entry)
    } finally { await zip.close() }
  }
  const after = await fs.stat(filename)
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino) throw new Error('ART source changed during import')
  const built = buildArtAtlases(bytes, entry, options.resource)
  const files = new Map<string, Buffer>(), prefix = `Gfx/2D/${built.resourcePath}`
  files.set(`${prefix}/Meta.json`, json(built.meta))
  for (const sheet of built.sheets) {
    const stagePath = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`
    files.set(`${stagePath}/Stage.json`, json(sheet.stage))
    files.set(`${stagePath}/Sprite.png`, Buffer.from(sheet.png))
  }
  const inventory = [...files].map(([file, data]) => ({ path: file, byteLength: data.length, sha256: hash(data) }))
  const contentId = hash(json({ version: 1, source: built.source.sha256, resourcePath: built.resourcePath, files: inventory }))
  const manifest = { format: 'openarcanum-art-import', version: 1, contentId, resourcePath: built.resourcePath,
    source: { filename, ...built.source }, paletteSlots: built.meta.paletteSlots,
    colorPolicy: '8-bit indexed PNG; original RGB palette; index 0 transparent; other indices opaque', files: inventory }
  files.set('Import.json', json(manifest))
  const requested = path.resolve(options.output)
  await fs.mkdir(path.dirname(requested), { recursive: true })
  const base = path.join(await fs.realpath(path.dirname(requested)), path.basename(requested))
  const existing = await compare(base, files)
  if (existing && equal(existing)) return { status: 'unchanged', output: base, contentId, manifest }
  let destination = base, status: 'created' | 'candidate' = 'created'
  if (existing) {
    status = 'candidate'
    files.set('Comparison.json', json({ format: 'openarcanum-art-import-comparison', version: 1, against: base,
      candidateContentId: contentId, ...existing }))
    for (let index = 1; index <= 1000; index++) {
      destination = `${base}.candidate-${contentId.slice(0, 12)}${index === 1 ? '' : `-${index}`}`
      const candidate = await compare(destination, files)
      if (!candidate) break
      if (equal(candidate)) return { status: 'unchanged', output: destination, contentId, manifest, comparison: existing }
      if (index === 1000) throw new Error('Too many edited ART import candidates')
    }
  }
  const temporary = await fs.mkdtemp(path.join(path.dirname(base), `.${path.basename(base)}.import-`))
  try {
    for (const [file, data] of files) {
      const output = path.join(temporary, file)
      await fs.mkdir(path.dirname(output), { recursive: true, mode: 0o700 })
      await fs.writeFile(output, data, { mode: 0o600, flag: 'wx' })
    }
    // A competing import must not replace a directory published while this one
    // was being prepared. Normal complete output is nonempty as well.
    if (await compare(destination, files)) throw new Error('ART output appeared during publication; retry to compare it')
    await fs.rename(temporary, destination)
  } finally { await fs.rm(temporary, { recursive: true, force: true }) }
  return { status, output: destination, contentId, manifest, ...(existing ? { comparison: existing } : {}) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), options: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (!key || !['file', 'archive', 'entry', 'resource', 'output'].includes(key) || !args[index + 1] || options[key]) throw new Error('Usage: import-art (--file ART | --archive ZIP --entry ART_MEMBER) --resource NAMED_PATH --output DIRECTORY')
    options[key] = args[index + 1]
  }
  const result = await importArt(options as unknown as ImportArtOptions)
  console.log(JSON.stringify({ status: result.status, output: result.output, contentId: result.contentId,
    resourcePath: result.manifest.resourcePath, paletteSlots: result.manifest.paletteSlots,
    files: result.manifest.files.length, comparison: result.comparison || null }, null, 2))
}
