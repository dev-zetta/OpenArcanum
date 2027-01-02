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
const { repairMonsterArtwork } =
  require('../../@openarcanum/asset-converter/dist/src/art/MonsterArtworkRecovery.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/MonsterArtworkRecovery.cjs')
const { readPrototypeCurrentArtPrefix } =
  require('../../@openarcanum/asset-converter/dist/src/art/CritterArtworkRecovery.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/CritterArtworkRecovery.cjs')
const { parseMonsterArtNames, parseMonsterMissingArtMask } =
  require('../../@openarcanum/asset-converter/dist/src/art/MonsterArtId.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/MonsterArtId.cjs')
const { parsePrototype } = require('../../@openarcanum/agate/tools/recover-inventories.cts') as {
  parsePrototype(input: Uint8Array): { id: number; type: string; fields: Record<string, unknown> }
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
const plain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const monsterVisual = (value: unknown): boolean =>
  plain(value) &&
  plain(value.Visual) &&
  plain(value.Visual.classes) &&
  plain(value.Visual.classes.current) &&
  value.Visual.classes.current.type === 'Monster'
async function hashFile(file: string) {
  const digest = createHash('sha256')
  for await (const bytes of createReadStream(file)) digest.update(bytes)
  return digest.digest('hex')
}
export interface RecoverMonsterArtworkOptions {
  original: string
  converted: string
  art: string
  output: string
  data?: string
}

/** Prepare reviewed JSON overrides for the original AirElemental Stand weapon
 * fallback. This writes neither active data nor artwork, and preserves edits. */
export async function recoverMonsterArtwork(options: RecoverMonsterArtworkOptions) {
  if (!options.original || !options.converted || !options.art || !options.output)
    throw new Error('Monster artwork recovery requires --original ZIP --converted ZIP --art ZIP --output DIRECTORY')
  const originalFile = path.resolve(options.original),
    convertedFile = path.resolve(options.converted),
    artFile = path.resolve(options.art)
  const sourceFiles = [originalFile, convertedFile, artFile],
    before = await Promise.all(sourceFiles.map(file => fs.stat(file)))
  if (before.some(stat => !stat.isFile())) throw new Error('Monster artwork source archives must be regular files')
  const original = new StreamZip.async({ file: originalFile }),
    converted = new StreamZip.async({ file: convertedFile }),
    art = new StreamZip.async({ file: artFile })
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
    const [sourceEntries, convertedEntries, artEntries] = await Promise.all([
      original.entries(),
      converted.entries(),
      art.entries(),
    ])
    const contextEntry = (wanted: string, maximum: number): string => {
      const matches = Object.keys(artEntries).filter(name => name.toLowerCase() === wanted)
      if (matches.length !== 1 || artEntries[matches[0]].isDirectory || artEntries[matches[0]].size > maximum)
        throw new Error(`Monster artwork recovery requires one bounded ${wanted} from the same ART archive`)
      return matches[0]
    }
    const namesEntry = contextEntry('art/monster/monster.mes', 64 * 1024),
      missingEntry = contextEntry('art/missing.dat', 1024 * 1024)
    const [namesBytes, missingBytes] = await Promise.all([art.entryData(namesEntry), art.entryData(missingEntry)])
    const sourceNames = parseMonsterArtNames(namesBytes)
    // This checks the complete known Critter+Monster mask prefix. The remaining
    // unique-NPC tail and source ART-count fingerprint are not inferred here.
    const masks = Array.from({ length: 32 }, (_, species) => parseMonsterMissingArtMask(missingBytes, species))
    const context = {
      nameTable: { entry: namesEntry, byteLength: namesBytes.length, sha256: hash(namesBytes) },
      missingArt: {
        entry: missingEntry,
        byteLength: missingBytes.length,
        sha256: hash(missingBytes),
        scope: 'critter-and-monster-mask-prefix',
      },
    }
    const byPrototype = new Map<number, string[]>()
    for (const name of Object.keys(sourceEntries)) {
      const match = name.match(/(?:^|\/)proto\/(\d+)[^/]*\.pro$/i)
      if (match) byPrototype.set(Number(match[1]), [...(byPrototype.get(Number(match[1])) || []), name])
    }
    for (const entry of Object.keys(convertedEntries).sort()) {
      const match = entry.match(/^Prototypes\/(Npc|Pc)\/(\d+)\.json$/)
      if (!match) continue
      if (convertedEntries[entry].isDirectory || convertedEntries[entry].size > 4 * 1024 * 1024)
        throw new Error(`Invalid or oversized converted prototype: ${entry}`)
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
      // Archived candidates remain visible when a mod changes/removes their
      // current descriptor type. Intentional edits are reported, never lost.
      if (!monsterVisual(object) && !monsterVisual(JSON.parse(archived.toString('utf8')))) continue
      const sources = byPrototype.get(Number(match[2])) || []
      if (
        sources.length !== 1 ||
        sourceEntries[sources[0]].isDirectory ||
        sourceEntries[sources[0]].size > 4 * 1024 * 1024
      )
        throw new Error(`Missing, ambiguous or oversized original prototype: ${entry}`)
      const source = await original.entryData(sources[0]),
        prefix = readPrototypeCurrentArtPrefix(source, sources[0])
      if (prefix.prototypeId !== Number(match[2]) || prefix.type !== match[1])
        throw new Error(`Original/converted prototype identity mismatch: ${entry}`)
      if (prefix.type === 'Npc') {
        const full = parsePrototype(source),
          rawArtId = full.fields.CURRENT_AID
        // The generic field reader exposes INT32, whereas artwork identities
        // are UINT32. Monster type12 intentionally sets the sign bit.
        if (
          full.id !== prefix.prototypeId ||
          full.type !== prefix.type ||
          typeof rawArtId !== 'number' ||
          rawArtId >>> 0 !== prefix.rawArtId
        )
          throw new Error(`Full NPC record and artwork prefix disagree: ${entry}`)
        stats.fullNpcRecordsVerified++
      } else stats.pcArtPrefixesVerified++
      const result = repairMonsterArtwork(source, sources[0], object, {
        sourceNames,
        missingArtMask: masks[(prefix.rawArtId >>> 23) & 31],
      })
      stats.examined++
      if (result.status === 'corrected') {
        if (!result.object) throw new Error('Monster artwork correction has no output object')
        files.set(entry, json(result.object))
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
    if (!stats.examined) throw new Error('No original-correlated Monster prototypes were found')
    const archiveHashes = await Promise.all(sourceFiles.map(hashFile)),
      after = await Promise.all(sourceFiles.map(file => fs.stat(file)))
    for (let index = 0; index < before.length; index++)
      if (
        before[index].size !== after[index].size ||
        before[index].mtimeMs !== after[index].mtimeMs ||
        before[index].ctimeMs !== after[index].ctimeMs ||
        before[index].ino !== after[index].ino ||
        before[index].dev !== after[index].dev
      )
        throw new Error('Monster artwork source archive changed during recovery')
    const inventory = [...files].map(([file, bytes]) => ({ path: file, byteLength: bytes.length, sha256: hash(bytes) }))
    const contentId = hash(json({ version: 1, archiveHashes, context, records, files: inventory }))
    const report = {
      format: 'openarcanum-monster-artwork-recovery',
      version: 1,
      contentId,
      source: {
        original: originalFile,
        originalSha256: archiveHashes[0],
        converted: convertedFile,
        convertedSha256: archiveHashes[1],
        art: artFile,
        artSha256: archiveHashes[2],
        data: options.data ? path.resolve(options.data) : null,
      },
      context,
      scope:
        'Original-correlated AirElemental NPC Stand legacy Unarmed to Default weapon metadata only; no palette correction, artwork installation or gameplay changes',
      stats,
      records,
      files: inventory,
    }
    files.set('Recovery.json', json(report))
    return { ...(await publishArtFiles(files, options.output, contentId)), report }
  } finally {
    await Promise.allSettled([original.close(), converted.close(), art.close()])
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    options: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (
      !key ||
      !['original', 'converted', 'art', 'output', 'data'].includes(key) ||
      !args[index + 1] ||
      args[index + 1].startsWith('--') ||
      options[key]
    )
      throw new Error(
        'Usage: recover-monster-artwork --original ZIP --converted ZIP --art ZIP --output DIRECTORY [--data DATA_ROOT]',
      )
    options[key] = args[index + 1]
  }
  const result = await recoverMonsterArtwork(options as unknown as RecoverMonsterArtworkOptions)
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
