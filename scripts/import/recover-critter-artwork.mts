// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { repairCritterArtwork, readPrototypeCurrentArtPrefix } =
  require('../../@openarcanum/asset-converter/dist/src/art/CritterArtworkRecovery.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/CritterArtworkRecovery.cjs')
const { parsePrototype } = require('../../@openarcanum/agate/tools/recover-inventories.cts') as {
  parsePrototype(input: Uint8Array): { id: number; type: string; fields: Record<string, unknown> }
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
const plain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const critterVisual = (value: unknown): boolean =>
  plain(value) &&
  plain(value.Visual) &&
  plain(value.Visual.classes) &&
  plain(value.Visual.classes.current) &&
  value.Visual.classes.current.type === 'Critter'
async function hashFile(file: string) {
  const digest = createHash('sha256')
  for await (const bytes of createReadStream(file)) digest.update(bytes)
  return digest.digest('hex')
}
export interface RecoverCritterArtworkOptions {
  original: string
  converted: string
  output: string
  data?: string
}

/** Recover only the witnessed two-bit male Elf metadata defect. Other
 * projections and modder edits are reported without being rewritten. */
export async function recoverCritterArtwork(options: RecoverCritterArtworkOptions) {
  if (!options.original || !options.converted || !options.output)
    throw new Error('Artwork recovery requires --original ZIP --converted ZIP --output DIRECTORY')
  const originalFile = path.resolve(options.original),
    convertedFile = path.resolve(options.converted)
  const before = await Promise.all([fs.stat(originalFile), fs.stat(convertedFile)])
  if (before.some(stat => !stat.isFile())) throw new Error('Artwork source archives must be regular files')
  const original = new StreamZip.async({ file: originalFile }),
    converted = new StreamZip.async({ file: convertedFile })
  const files = new Map<string, Buffer>(),
    records = []
  const stats = {
    examined: 0,
    corrected: 0,
    unchanged: 0,
    conflict: 0,
    notApplicable: 0,
    fullNpcRecordsVerified: 0,
    pcArtPrefixesVerified: 0,
  }
  try {
    const [sourceEntries, convertedEntries] = await Promise.all([original.entries(), converted.entries()])
    const byPrototype = new Map<number, string[]>()
    for (const name of Object.keys(sourceEntries)) {
      const match = name.match(/(?:^|\/)proto\/(\d+)[^/]*\.pro$/i)
      if (match) byPrototype.set(Number(match[1]), [...(byPrototype.get(Number(match[1])) || []), name])
    }
    for (const entry of Object.keys(convertedEntries).sort()) {
      const match = entry.match(/^Prototypes\/(Npc|Pc)\/(\d+)\.json$/)
      if (!match) continue
      if (convertedEntries[entry].size > 4 * 1024 * 1024) throw new Error(`Oversized converted prototype: ${entry}`)
      const archived = await converted.entryData(entry)
      let bytes: Buffer
      if (options.data) {
        const file = path.join(path.resolve(options.data), entry)
        try {
          const stat = await fs.stat(file)
          if (!stat.isFile() || stat.size > 4 * 1024 * 1024) throw new Error(`Invalid loose prototype: ${entry}`)
          bytes = await fs.readFile(file)
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
          bytes = archived
        }
      } else bytes = archived
      const object: unknown = JSON.parse(bytes.toString('utf8'))
      if (
        !plain(object) ||
        !plain(object.Base) ||
        object.Base.type !== match[1] ||
        object.Base.prototype !== Number(match[2])
      )
        throw new Error(`Converted prototype identity mismatch: ${entry}`)
      // Keep known original Critter descriptors in the review set even when a
      // loose mod changes/removes their type; the helper reports that conflict.
      if (!critterVisual(object) && !critterVisual(JSON.parse(archived.toString('utf8')))) continue
      const sources = byPrototype.get(Number(match[2])) || []
      if (sources.length !== 1 || sourceEntries[sources[0]].size > 4 * 1024 * 1024)
        throw new Error(`Missing, ambiguous or oversized original prototype: ${entry}`)
      const source = await original.entryData(sources[0]),
        prefix = readPrototypeCurrentArtPrefix(source, sources[0])
      if (prefix.prototypeId !== Number(match[2]) || prefix.type !== match[1])
        throw new Error(`Original/converted prototype identity mismatch: ${entry}`)
      if (prefix.type === 'Npc') {
        const full = parsePrototype(source)
        if (full.id !== prefix.prototypeId || full.type !== prefix.type || full.fields.CURRENT_AID !== prefix.rawArtId)
          throw new Error(`Full NPC record and artwork prefix disagree: ${entry}`)
        stats.fullNpcRecordsVerified++
      } else stats.pcArtPrefixesVerified++
      const result = repairCritterArtwork(source, sources[0], object)
      stats.examined++
      if (result.status === 'corrected') {
        if (!result.object) throw new Error('Artwork correction has no output object')
        const corrected = json(result.object)
        files.set(entry, corrected)
        stats.corrected++
      } else if (result.status === 'unchanged') stats.unchanged++
      else if (result.status === 'conflict') stats.conflict++
      else stats.notApplicable++
      records.push({
        target: entry,
        beforeSha256: hash(bytes),
        afterSha256: files.has(entry) ? hash(files.get(entry)!) : hash(bytes),
        status: result.status,
        sourceValidation: prefix.type === 'Npc' ? 'full-record-exact-eof' : 'current-art-prefix-only',
        ...result.evidence,
      })
    }
    if (!stats.examined) throw new Error('No original-correlated Critter prototypes were found')
    const archiveHashes = await Promise.all([hashFile(originalFile), hashFile(convertedFile)])
    const after = await Promise.all([fs.stat(originalFile), fs.stat(convertedFile)])
    for (let index = 0; index < before.length; index++)
      if (
        before[index].size !== after[index].size ||
        before[index].mtimeMs !== after[index].mtimeMs ||
        before[index].ino !== after[index].ino
      )
        throw new Error('Artwork source archive changed during recovery')
    const inventory = [...files].map(([file, bytes]) => ({ path: file, byteLength: bytes.length, sha256: hash(bytes) }))
    const contentId = hash(json({ version: 1, archiveHashes, records, files: inventory }))
    const report = {
      format: 'openarcanum-critter-artwork-recovery',
      version: 1,
      contentId,
      source: {
        original: originalFile,
        originalSha256: archiveHashes[0],
        converted: convertedFile,
        convertedSha256: archiveHashes[1],
        data: options.data ? path.resolve(options.data) : null,
      },
      scope: 'Original-correlated male Elf current artwork metadata; no gameplay race or runtime auto-correction',
      stats,
      records,
      files: inventory,
    }
    files.set('Recovery.json', json(report))
    return { ...(await publishArtFiles(files, options.output, contentId)), report }
  } finally {
    await Promise.allSettled([original.close(), converted.close()])
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    options: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (!key || !['original', 'converted', 'output', 'data'].includes(key) || !args[index + 1] || options[key])
      throw new Error(
        'Usage: recover-critter-artwork --original ZIP --converted ZIP --output DIRECTORY [--data DATA_ROOT]',
      )
    options[key] = args[index + 1]
  }
  const result = await recoverCritterArtwork(options as unknown as RecoverCritterArtworkOptions)
  console.log(
    JSON.stringify(
      {
        status: result.status,
        output: result.output,
        contentId: result.contentId,
        stats: result.report.stats,
        comparison: result.comparison || null,
      },
      null,
      2,
    ),
  )
}
