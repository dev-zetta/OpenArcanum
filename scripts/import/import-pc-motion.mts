// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { parseOriginalPrototype, ORIGINAL_OBJECT_LIMITS } from '@openarcanum/original-formats/maps/OriginalObject'
import {
  decodeCritterArtId,
  parseCritterMissingArtMask,
  CRITTER_ART_DIRECTIONS,
} from '@openarcanum/original-formats/art/CritterArtId'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { publishArtFiles } from './import-art.mts'

const require = createRequire(import.meta.url)
const Zip = require('node-stream-zip') as typeof import('node-stream-zip')
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const clips = [
  ['walk', 1, 0],
  ['run', 6, 0],
  ['combatStand', 0, 1],
  ['stunned', 23, 1],
  ['fallDown', 7, 0],
  ['decapitation', 17, 0],
  ['blownOut', 18, 0],
  ['severedLeg', 19, 0],
  ['unarmedStand', 0, 0],
  ['attack', 20, 1],
  ['attackLow', 21, 1],
  ['getUp', 8, 0],
] as const
interface FileRef {
  path: string
  sha256: string
}
interface Clip {
  source: FileRef & { sourceEntry: string }
  meta: FileRef
  stages: { rotation: number; stage: FileRef; texture: FileRef; palette?: number }[]
}

/** Build a complete, private v7 PC16086 content bundle. Source filenames and
 * fallbacks come from the supplied archive's missing.dat. Existing/edited
 * output receives a candidate, never an in-place replacement. The runtime
 * independently joins this declaration to its actual PC and verifies pixels. */
export async function importPcMotion(archive: string, prototypeFile: string, output: string, dagger = false) {
  const archivePath = path.resolve(archive),
    prototypePath = path.resolve(prototypeFile)
  const before = await fs.stat(archivePath),
    proBefore = await fs.stat(prototypePath)
  if (!before.isFile() || !proBefore.isFile() || proBefore.size > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
    throw new Error('Regular archive and bounded native PC prototype required')
  const prototypeBytes = await fs.readFile(prototypePath),
    prototype = parseOriginalPrototype(prototypeBytes, path.basename(prototypePath))
  if (prototype.type !== 'Pc' || prototype.prototype !== 16086 || prototype.fields.CURRENT_AID !== 0x28002000)
    throw new Error('Only original PC16086 with initial AID28002000 is supported')
  const files = new Map<string, Buffer>()
  const put = (name: string, bytes: Uint8Array): FileRef => {
    const raw = Buffer.from(bytes),
      existing = files.get(name)
    if (existing && !existing.equals(raw)) throw new Error('Conflicting resolved PC artifact: ' + name)
    files.set(name, raw)
    return { path: name, sha256: hash(raw) }
  }
  put('source/OriginalPcMotion/16086.pro', prototypeBytes)
  const zip = new Zip.async({ file: archivePath }),
    declarations: Record<string, Clip> = {},
    resolutions: unknown[] = []
  let missingRef: FileRef & { sourceEntry: string }
  try {
    const entries = await zip.entries(),
      names = Object.keys(entries)
    if (names.length > 100000) throw new Error('PC artwork archive exceeds entry bound')
    const index = new Map<string, string[]>()
    for (const name of names) {
      const key = name.toLowerCase(),
        prior = index.get(key)
      if (!prior) index.set(key, [name])
      else if (prior.length === 1) prior.push(name)
    }
    const member = async (name: string, maximum: number) => {
      const matches = index.get(name.toLowerCase())
      if (matches?.length !== 1) throw new Error('Missing or ambiguous PC source member: ' + name)
      const entry = entries[matches[0]!]!
      if (entry.isDirectory || entry.size < 1 || entry.size > maximum)
        throw new Error('Invalid or oversized PC source member: ' + name)
      const bytes = await zip.entryData(entry.name)
      if (bytes.length !== entry.size) throw new Error('PC source member size changed: ' + name)
      return { entry: entry.name, bytes }
    }
    const missing = await member('art/missing.dat', 1024 * 1024)
    missingRef = { ...put('source/OriginalPcMotion/missing.dat', missing.bytes), sourceEntry: 'art/missing.dat' }
    if (dagger) {
      // Inventory AID from verified Weapon6049. Its icon provides grid dimensions.
      const aid = 0x60081080,
        namesEntry = 'art/item/item_inven.mes'
      const names = await member(namesEntry, 1024 * 1024)
      const visual = resolveOriginalVisualArt(aid, { mes: new Map([[namesEntry, parseOriginalMes(names.bytes)]]) })
      const art = await member(visual.sourceEntry, 1024 * 1024)
      const source = (value: typeof names) => ({
        ...put('source/OriginalPcMotion/' + path.posix.basename(value.entry), value.bytes),
        sourceEntry: value.entry,
      })
      put(
        'rules/OriginalPcDaggerInventory.json',
        json({
          format: 'openarcanum-pc-dagger-inventory-art',
          version: 1,
          aid,
          names: source(names),
          art: source(art),
        }),
      )
    }
    const selected = dagger ? ([...clips, ['vault', 13, 0], ['daggerAttack', 20, 2]] as const) : clips
    for (const [key, animation, weapon] of selected) {
      const aid = ((0x28002000 & ~((31 << 6) | 7)) | (animation << 6) | weapon) >>> 0,
        initial = decodeCritterArtId(aid),
        i = initial.normalization.missingArtIndex,
        resolved = decodeCritterArtId(aid, {
          missingArtMask: parseCritterMissingArtMask(missing.bytes, Math.floor(i / 2), i % 2),
        }),
        source = await member(resolved.sourceEntry, 4 * 1024 * 1024),
        built = buildArtAtlases(source.bytes, source.entry, resolved.resourcePath)
      // This profile captures distinct original attack/death art. A fallback
      // to another animation is evidence to review, not an invented clip.
      if (
        resolved.resolvedFields.animation !== animation ||
        ((animation === 20 || animation === 21) && resolved.resolvedFields.weapon !== weapon)
      )
        throw new Error('PC clip requires review of original fallback: ' + key)
      const gait = key === 'walk' || key === 'run',
        moving = gait || key === 'vault',
        prefix = `Gfx/2D/${built.resourcePath}`
      const expectedResource = `Critter/Human/Male/Underwear/None/${weapon === 2 ? 'Dagger' : weapon === 1 ? 'Default' : 'Unarmed'}/${initial.visual.animation}`
      if (
        built.resourcePath !== expectedResource ||
        built.meta.sourceFlags !== (moving ? 2 : 0) ||
        built.meta.stageCount !== 8 ||
        built.meta.frameCount < 1 ||
        built.meta.frameCount > 32 ||
        built.meta.frameRate < 1 ||
        (!gait && JSON.stringify(built.meta.paletteSlots) !== '[0,1,2,3]') ||
        ((animation === 20 || animation === 21) &&
          (built.meta.triggerFrame < 0 || built.meta.triggerFrame >= built.meta.frameCount))
      )
        throw new Error('Unsupported PC source clip layout: ' + key)
      if (key === 'daggerAttack') {
        const low = decodeCritterArtId(((aid & ~(31 << 6)) | (21 << 6)) >>> 0, {
          missingArtMask: parseCritterMissingArtMask(missing.bytes, Math.floor(i / 2), i % 2),
        })
        if (low.resourcePath !== resolved.resourcePath || low.sourceEntry !== resolved.sourceEntry)
          throw new Error('PC dagger AttackLow resolves to a different source clip')
      }
      const stages: Clip['stages'] = []
      for (const sheet of built.sheets) {
        const base = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`,
          stage = put(base + '/Stage.json', json(sheet.stage)),
          texture = put(base + '/Sprite.png', sheet.png)
        if (!gait || sheet.paletteSlot === 0)
          stages.push({
            ...(gait ? {} : { palette: sheet.paletteSlot }),
            rotation: CRITTER_ART_DIRECTIONS.indexOf(sheet.direction),
            stage,
            texture,
          })
      }
      declarations[key] = {
        source: {
          ...put('source/OriginalPcMotion/' + path.posix.basename(source.entry), source.bytes),
          sourceEntry: source.entry,
        },
        meta: put(prefix + '/Meta.json', json(built.meta)),
        stages,
      }
      resolutions.push({ clip: key, requestedAid: aid, resolved })
    }
  } finally {
    await zip.close()
  }
  const [after, proAfter] = await Promise.all([fs.stat(archivePath), fs.stat(prototypePath)])
  for (const [a, b] of [
    [before, after],
    [proBefore, proAfter],
  ])
    if (a.ino !== b.ino || a.size !== b.size || a.mtimeMs !== b.mtimeMs)
      throw new Error('PC import source changed during conversion')
  const rule = {
    format: 'openarcanum-original-pc-motion',
    version: dagger ? 9 : 7,
    profile: 'selected-source-pc16086-walk-run-content-v1',
    actorId: '16086.json',
    prototypeSha256: prototype.sourceSha256,
    missingArt: missingRef!,
    clips: declarations,
  }
  put('rules/OriginalPcMotion.json', json(rule))
  const inventory = [...files].map(([name, bytes]) => ({ path: name, bytes: bytes.length, sha256: hash(bytes) })),
    contentId = hash(json(inventory))
  const manifest = {
    format: 'openarcanum-original-pc-motion-import',
    version: 1,
    contentId,
    prototypeSha256: prototype.sourceSha256,
    resolutions,
    files: inventory,
  }
  put('Import.json', json(manifest))
  return {
    ...(await publishArtFiles(files, output, contentId)),
    clips: Object.keys(declarations).length,
    files: files.size,
    manifest,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 5 && !(process.argv.length === 6 && process.argv[5] === '--dagger'))
    throw new Error(
      'Usage: npm run local -- node scripts/import/import-pc-motion.mts ARCHIVE NATIVE_PC16086_PRO OUTPUT [--dagger]',
    )
  const { manifest: _, ...result } = await importPcMotion(
    process.argv[2]!,
    process.argv[3]!,
    process.argv[4]!,
    process.argv[5] === '--dagger',
  )
  console.log(JSON.stringify(result, null, 2))
}
