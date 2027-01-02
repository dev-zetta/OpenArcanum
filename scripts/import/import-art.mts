// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const { ART_DECODE_LIMITS } =
  require('../../@openarcanum/asset-converter/dist/src/art/BinaryArt.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/BinaryArt.cjs')
const { decodeCritterArtId, parseCritterMissingArtMask } =
  require('../../@openarcanum/asset-converter/dist/src/art/CritterArtId.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/CritterArtId.cjs')
const { decodeMonsterArtId, parseMonsterArtNames, parseMonsterMissingArtMask } =
  require('../../@openarcanum/asset-converter/dist/src/art/MonsterArtId.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/MonsterArtId.cjs')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
export interface ImportArtOptions {
  file?: string
  archive?: string
  entry?: string
  resource?: string
  output: string
  artId?: number
  trailingData?: 'reject' | 'preserve'
  missingPalette?: 'reject' | 'fallback-zero'
}
interface Comparison {
  missing: string[]
  changed: string[]
  extra: string[]
}

async function compare(directory: string, files: Map<string, Buffer>): Promise<Comparison | null> {
  let stat
  try {
    stat = await fs.lstat(directory)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
  if (stat.isSymbolicLink() || !stat.isDirectory())
    throw new Error('ART output must be a directory, not a file or symlink')
  const missing: string[] = [],
    changed: string[] = [],
    extra: string[] = []
  const seen = new Set<string>()
  // Do not traverse unrelated existing trees or follow symlinks merely to
  // decide whether a bounded artifact publication is a no-op.
  async function walk(relative: string): Promise<void> {
    const entries = await fs.readdir(path.join(directory, relative), { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))
    for (const entry of entries) {
      const name = relative ? `${relative}/${entry.name}` : entry.name
      if (entry.isDirectory() && [...files.keys()].some(file => file.startsWith(`${name}/`))) await walk(name)
      else if (entry.isFile() && files.has(name)) {
        seen.add(name)
        const expected = files.get(name)!,
          file = path.join(directory, name),
          before = await fs.lstat(file)
        if (before.isSymbolicLink() || before.size !== expected.length || !(await fs.readFile(file)).equals(expected))
          changed.push(name)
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
  const numeric = options.artId !== undefined
  if (
    numeric
      ? options.file || !options.archive
      : options.file
        ? options.archive || options.entry
        : !options.archive || !options.entry
  )
    throw new Error('Choose --file ART, --archive ZIP --entry ART_MEMBER, or --archive ZIP --art-id ID')
  if (!options.output || (!numeric && !options.resource))
    throw new Error('ART import requires --output DIRECTORY and an explicit --resource or --art-id')
  const filename = path.resolve(options.file || options.archive!),
    before = await fs.stat(filename)
  if (!before.isFile()) throw new Error('ART source must be a regular file')
  let entry = options.entry || path.basename(filename),
    resource = options.resource
  let identity: ReturnType<typeof decodeCritterArtId> | ReturnType<typeof decodeMonsterArtId> | undefined
  let missingArt: { entry: string; sha256: string; mask: number } | undefined
  let nameTable: { entry: string; sha256: string } | undefined
  let bytes: Buffer
  if (options.file) {
    if (before.size > ART_DECODE_LIMITS.maxFileBytes) throw new Error('ART exceeds decoder file bound')
    bytes = await fs.readFile(filename)
  } else {
    const zip = new StreamZip.async({ file: filename })
    try {
      const entries = await zip.entries()
      if (numeric) {
        const rawId = options.artId!
        if (!Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff)
          throw new Error('ART ID must be an unsigned 32-bit integer')
        const family = rawId >>> 28
        if (family !== 2 && family !== 12)
          throw new Error(
            `Unsupported numeric ART family ${family}; supported families are Critter (2) and Monster (12)`,
          )
        const missingEntries = Object.keys(entries).filter(name => name.toLowerCase() === 'art/missing.dat')
        if (
          missingEntries.length !== 1 ||
          entries[missingEntries[0]].isDirectory ||
          entries[missingEntries[0]].size > 1024 * 1024
        )
          throw new Error('Numeric ART import requires one bounded art/missing.dat from the same archive')
        const missingBytes = await zip.entryData(missingEntries[0])
        let mask: number
        if (family === 2) {
          const candidate = decodeCritterArtId(rawId),
            index = candidate.normalization.missingArtIndex
          mask = parseCritterMissingArtMask(missingBytes, Math.floor(index / 2), index % 2)
          identity = decodeCritterArtId(rawId, { missingArtMask: mask })
        } else {
          const namesEntries = Object.keys(entries).filter(name => name.toLowerCase() === 'art/monster/monster.mes')
          if (
            namesEntries.length !== 1 ||
            entries[namesEntries[0]].isDirectory ||
            entries[namesEntries[0]].size > 1024 * 1024
          )
            throw new Error('Numeric Monster import requires one bounded art/monster/monster.mes from the same archive')
          const namesBytes = await zip.entryData(namesEntries[0]),
            sourceNames = parseMonsterArtNames(namesBytes)
          const candidate = decodeMonsterArtId(rawId, { sourceNames })
          mask = parseMonsterMissingArtMask(missingBytes, candidate.normalization.missingArtIndex)
          identity = decodeMonsterArtId(rawId, { sourceNames, missingArtMask: mask })
          nameTable = { entry: namesEntries[0], sha256: hash(namesBytes) }
        }
        const familyName = family === 2 ? 'Critter' : 'Monster'
        if (options.entry && options.entry.toLowerCase() !== identity.sourceEntry.toLowerCase())
          throw new Error(`Explicit entry conflicts with resolved ${familyName} ART identity`)
        if (options.resource && options.resource !== identity.resourcePath)
          throw new Error(`Explicit resource conflicts with resolved ${familyName} ART identity`)
        const matching = Object.keys(entries).filter(name => name.toLowerCase() === identity!.sourceEntry.toLowerCase())
        if (matching.length !== 1)
          throw new Error(`Missing or ambiguous resolved ${familyName} ART member: ${identity.sourceEntry}`)
        entry = matching[0]
        resource = identity.resourcePath
        missingArt = { entry: missingEntries[0], sha256: hash(missingBytes), mask }
      }
      const source = entries[entry]
      if (!source || source.isDirectory || source.size > ART_DECODE_LIMITS.maxFileBytes)
        throw new Error('Missing or oversized ART member')
      bytes = await zip.entryData(entry)
    } finally {
      await zip.close()
    }
  }
  const after = await fs.stat(filename)
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino)
    throw new Error('ART source changed during import')
  const built = buildArtAtlases(bytes, entry, resource!, {
    trailingData: options.trailingData,
    missingPalette: options.missingPalette,
  })
  const paletteProjection =
    identity && !built.meta.paletteSlots.includes(identity.visual.variant) && built.meta.paletteFallback === 'zero'
      ? { requested: identity.visual.variant, stored: 0, policy: 'slot-zero' as const }
      : undefined
  if (
    identity &&
    ((!built.meta.paletteSlots.includes(identity.visual.variant) && !paletteProjection) ||
      identity.visual.frame >= built.meta.frameCount ||
      !built.sheets.some(sheet => sheet.direction === identity!.visual.stage))
  )
    throw new Error(`Requested ${identity.visual.type} palette, frame or direction is not stored by this ART`)
  const files = new Map<string, Buffer>(),
    prefix = `Gfx/2D/${built.resourcePath}`
  files.set(`${prefix}/Meta.json`, json(built.meta))
  for (const sheet of built.sheets) {
    const stagePath = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`
    files.set(`${stagePath}/Stage.json`, json(sheet.stage))
    files.set(`${stagePath}/Sprite.png`, Buffer.from(sheet.png))
  }
  // Kept outside the runtime asset tree: preservation grants no interpretation
  // or execution semantics to the bytes ignored by the original ART loader.
  if (built.trailer) files.set('OriginalTrailer.bin', Buffer.from(built.trailer.bytes))
  if (identity) {
    files.set('Visual.json', json(identity.visual))
    files.set(
      'ArtIdentity.json',
      json({
        format:
          identity.visual.type === 'Critter' ? 'openarcanum-critter-art-identity' : 'openarcanum-monster-art-identity',
        version: 1,
        ...identity,
        missingArt,
        ...(nameTable ? { nameTable } : {}),
        ...(paletteProjection ? { presentation: { palette: paletteProjection } } : {}),
      }),
    )
  }
  const inventory = [...files].map(([file, data]) => ({ path: file, byteLength: data.length, sha256: hash(data) }))
  const contentId = hash(
    json({ version: 1, source: built.source.sha256, resourcePath: built.resourcePath, files: inventory }),
  )
  const manifest = {
    format: 'openarcanum-art-import',
    version: 1,
    contentId,
    resourcePath: built.resourcePath,
    source: { filename, ...built.source },
    paletteSlots: built.meta.paletteSlots,
    ...(identity ? { originalArtId: identity.rawId, missingArt } : {}),
    ...(nameTable ? { nameTable } : {}),
    ...(built.meta.paletteFallback ? { paletteFallback: built.meta.paletteFallback } : {}),
    ...(paletteProjection ? { presentation: { palette: paletteProjection } } : {}),
    colorPolicy: '8-bit indexed PNG; original RGB palette; index 0 transparent; other indices opaque',
    files: inventory,
  }
  files.set('Import.json', json(manifest))
  return { ...(await publishArtFiles(files, options.output, contentId)), manifest }
}

/** Shared publication for bounded ART images and reviewed artwork corrections.
 * The inventory is explicit; callers never grant access to arbitrary paths. */
export async function publishArtFiles(input: Map<string, Buffer>, output: string, contentId: string) {
  if (!input.size || input.size > 1024 || !/^[a-f0-9]{64}$/.test(contentId) || !output)
    throw new Error('Invalid ART artifact inventory or identity')
  for (const [name, bytes] of input) {
    if (
      !name ||
      /[\\:\x00-\x1f\x7f]/.test(name) ||
      name.split('/').some(part => !part || part === '.' || part === '..') ||
      !Buffer.isBuffer(bytes) ||
      bytes.length > 64 * 1024 * 1024
    )
      throw new Error('Invalid ART artifact file path or size')
  }
  const files = new Map(input)
  const requested = path.resolve(output)
  await fs.mkdir(path.dirname(requested), { recursive: true })
  const base = path.join(await fs.realpath(path.dirname(requested)), path.basename(requested))
  const existing = await compare(base, files)
  if (existing && equal(existing)) return { status: 'unchanged', output: base, contentId }
  let destination = base,
    status: 'created' | 'candidate' = 'created'
  if (existing) {
    status = 'candidate'
    files.set(
      'Comparison.json',
      json({
        format: 'openarcanum-art-import-comparison',
        version: 1,
        against: base,
        candidateContentId: contentId,
        ...existing,
      }),
    )
    for (let index = 1; index <= 1000; index++) {
      destination = `${base}.candidate-${contentId.slice(0, 12)}${index === 1 ? '' : `-${index}`}`
      const candidate = await compare(destination, files)
      if (!candidate) break
      if (equal(candidate)) return { status: 'unchanged', output: destination, contentId, comparison: existing }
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
    if (await compare(destination, files))
      throw new Error('ART output appeared during publication; retry to compare it')
    await fs.rename(temporary, destination)
  } finally {
    await fs.rm(temporary, { recursive: true, force: true })
  }
  return { status, output: destination, contentId, ...(existing ? { comparison: existing } : {}) }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    options: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (
      !key ||
      !['file', 'archive', 'entry', 'resource', 'output', 'art-id', 'trailing-data', 'missing-palette'].includes(key) ||
      !args[index + 1] ||
      options[key]
    )
      throw new Error(
        'Usage: import-art (--file ART --resource PATH | --archive ZIP --entry MEMBER --resource PATH | --archive ZIP --art-id ID) --output DIRECTORY [--trailing-data reject|preserve] [--missing-palette reject|fallback-zero]',
      )
    options[key] = args[index + 1]
  }
  if (options['art-id'] && !/^(?:0x[\da-f]{1,8}|\d{1,10})$/i.test(options['art-id']))
    throw new Error('ART ID must be unsigned decimal or hexadecimal')
  const result = await importArt({
    ...options,
    ...(options['art-id'] ? { artId: Number(options['art-id']) } : {}),
    ...(options['trailing-data'] ? { trailingData: options['trailing-data'] } : {}),
    ...(options['missing-palette'] ? { missingPalette: options['missing-palette'] } : {}),
  } as unknown as ImportArtOptions)
  console.log(
    JSON.stringify(
      {
        status: result.status,
        output: result.output,
        contentId: result.contentId,
        resourcePath: result.manifest.resourcePath,
        paletteSlots: result.manifest.paletteSlots,
        files: result.manifest.files.length,
        trailingData: result.manifest.source.trailingData || null,
        paletteFallback: result.manifest.paletteFallback || null,
        presentation: result.manifest.presentation || null,
        comparison: result.comparison || null,
      },
      null,
      2,
    ),
  )
}
