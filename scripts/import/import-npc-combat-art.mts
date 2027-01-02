// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import {
  parseOriginalMobile,
  parseOriginalPrototype,
  ORIGINAL_OBJECT_LIMITS,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { CRITTER_ART_DIRECTIONS } from '@openarcanum/original-formats/art/CritterArtId'
import { publishArtFiles } from './import-art.mts'

const require = createRequire(import.meta.url)
const Zip = require('node-stream-zip') as typeof import('node-stream-zip')
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const roles = [
  [1, 0],
  [1, 14],
  [1, 20],
  [0, 7],
  [0, 8],
  [1, 7],
  [1, 8],
  [0, 23],
  [1, 23],
  [0, 17],
  [0, 18],
  [0, 19],
] as const
interface FileRef {
  path: string
  bytes: number
  sha256: string
}
interface SourceRef extends FileRef {
  sourceEntry: string
}
interface Clip {
  source: SourceRef
  meta: FileRef
  stages: { rotation: number; stage: FileRef; texture: FileRef }[]
}
export interface ImportNpcCombatArtOptions {
  archive: string
  mobile: string
  prototype: string
  actorId: string
  output: string
}

/** Capture one original Source NPC's standing, attack and injury/recovery
 * artwork. MOB overrides and its actual PRO define body/palette; filenames
 * and fallback aliases come from the same archive's original tables.
 * The runtime independently authenticates the Source tuple and every pixel.
 * Existing output is never overwritten; changed imports become candidates. */
export async function importNpcCombatArt(options: ImportNpcCombatArtOptions) {
  return importNpcArt(options, 'combat')
}

/** Standing-only capture for queued rotation. A noncombat actor does not need
 * attack/recovery resources in order to prove its eight standing directions.
 * This produces the same runtime rotation declaration as the combat import,
 * without declaring a combat role or supplying a current-word writer. */
export async function importNpcRotationArt(options: ImportNpcCombatArtOptions) {
  return importNpcArt(options, 'rotation')
}

async function importNpcArt(options: ImportNpcCombatArtOptions, scope: 'combat' | 'rotation') {
  const { actorId } = options
  if (
    typeof actorId !== 'string' ||
    actorId.length > 1024 ||
    !actorId.endsWith('.json') ||
    /[\\:\x00-\x1f\x7f]/.test(actorId) ||
    actorId.split('/').some(part => !part || part === '.' || part === '..')
  )
    throw new Error('Relative Source NPC actorId ending in .json required')
  const inputs = [options.archive, options.mobile, options.prototype].map(p => path.resolve(p))
  const before = await Promise.all(inputs.map(p => fs.stat(p)))
  if (
    before.some(s => !s.isFile()) ||
    before.slice(1).some(s => s.size < 1 || s.size > ORIGINAL_OBJECT_LIMITS.maxRecordBytes)
  )
    throw new Error('Regular archive and bounded native MOB/PRO required')
  const [mobileBytes, prototypeBytes] = await Promise.all(inputs.slice(1).map(p => fs.readFile(p)))
  const mobile = parseOriginalMobile(mobileBytes!, path.basename(inputs[1]!)),
    prototype = parseOriginalPrototype(prototypeBytes!, path.basename(inputs[2]!))
  if (mobile.type !== 'Npc' || prototype.type !== 'Npc' || mobile.prototype !== prototype.prototype)
    throw new Error('NPC mobile and its matching native prototype required')
  const value = Object.hasOwn(mobile.fields, 'CURRENT_AID') ? mobile.fields.CURRENT_AID : prototype.fields.CURRENT_AID
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    throw new Error('Native initial NPC CURRENT_AID required')
  const aid = value >>> 0,
    family = aid >>> 28,
    palette = (aid >>> 4) & 3
  if (![2, 13].includes(family) || (aid & 15) !== 0 || ((aid >>> 6) & 31) !== 0 || ((aid >>> 14) & 31) !== 0)
    throw new Error('Captured Critter/UniqueNpc unarmed standing body required')
  const files = new Map<string, Buffer>()
  const put = (name: string, bytes: Uint8Array): FileRef => {
    const raw = Buffer.from(bytes),
      existing = files.get(name)
    if (raw.length < 1 || raw.length > 16 * 1024 * 1024)
      throw new Error('NPC catalog file exceeds runtime content bound: ' + name)
    if (existing && !existing.equals(raw)) throw new Error('Conflicting native NPC artwork: ' + name)
    files.set(name, raw)
    return { path: name, bytes: raw.length, sha256: hash(raw) }
  }
  const sourceRoot = scope === 'combat' ? 'source/OriginalNpcCombatArt' : 'source/OriginalNpcRotationArt'
  const mobileRef = put(sourceRoot + '/actor.mob', mobileBytes!),
    prototypeRef = put(sourceRoot + '/actor.pro', prototypeBytes!)
  const zip = new Zip.async({ file: inputs[0]! }),
    resolutions: unknown[] = [],
    clips: (Clip & { weapon: number; animation: number })[] = []
  let standing: Clip,
    missingArt: SourceRef,
    names: SourceRef[] = []
  try {
    const entries = await zip.entries(),
      keys = Object.keys(entries)
    if (keys.length > 100000) throw new Error('NPC artwork archive exceeds entry bound')
    const index = new Map<string, string[]>()
    for (const name of keys) {
      const key = name.toLowerCase(),
        old = index.get(key)
      if (!old) index.set(key, [name])
      else if (old.length === 1) old.push(name)
    }
    const member = async (name: string, maximum: number) => {
      const matches = index.get(name.toLowerCase())
      if (matches?.length !== 1) throw new Error('Missing or ambiguous original NPC member: ' + name)
      const entry = entries[matches[0]!]!
      if (entry.isDirectory || entry.size < 1 || entry.size > maximum)
        throw new Error('Invalid or oversized original NPC member: ' + name)
      const bytes = await zip.entryData(entry.name)
      if (bytes.length !== entry.size) throw new Error('NPC source member size changed: ' + name)
      return { entry: entry.name, bytes }
    }
    const original = async (name: string, maximum: number) => {
      const s = await member(name, maximum)
      return { bytes: s.bytes, ref: { ...put(sourceRoot + '/' + s.entry, s.bytes), sourceEntry: s.entry } }
    }
    const missing = await original('art/missing.dat', 1024 * 1024)
    missingArt = missing.ref
    const mes = new Map<string, ReadonlyMap<number, string>>()
    if (family === 13) {
      const table = await original('art/unique_npc/unique_npc.mes', 1024 * 1024)
      names = [table.ref]
      mes.set('art/unique_npc/unique_npc.mes', parseOriginalMes(table.bytes))
    }
    const build = async (weapon: number, animation: number): Promise<Clip> => {
      const requestedAid = ((aid & ~(15 | (31 << 6))) | weapon | (animation << 6)) >>> 0,
        resolved = resolveOriginalVisualArt(requestedAid, { mes, missingArt: missing.bytes }),
        source = await original(resolved.sourceEntry, 16 * 1024 * 1024)
      const built = buildArtAtlases(source.bytes, source.ref.sourceEntry, resolved.resourcePath, {
        trailingData: 'preserve',
      })
      if (
        built.meta.sourceFlags !== 0 ||
        built.meta.stageCount !== 8 ||
        built.meta.frameCount < 1 ||
        built.meta.frameCount > 32 ||
        (weapon === 0 && animation === 0 && built.meta.frameCount !== 1) ||
        built.meta.frameRate < 1 ||
        built.meta.frameRate > 1000 ||
        !built.meta.paletteSlots.includes(palette) ||
        resolved.visual.variant !== palette
      )
        throw new Error('Unsupported ordinary NPC source clip layout')
      const prefix = 'Gfx/2D/' + built.resourcePath,
        stages: Clip['stages'] = []
      for (const sheet of built.sheets) {
        if (sheet.paletteSlot !== palette) continue
        const base = prefix + '/' + palette + '/' + sheet.direction
        stages.push({
          rotation: CRITTER_ART_DIRECTIONS.indexOf(sheet.direction),
          stage: put(base + '/Stage.json', json(sheet.stage)),
          texture: put(base + '/Sprite.png', sheet.png),
        })
      }
      if (stages.length !== 8 || stages.some((s, i) => s.rotation !== i))
        throw new Error('Complete ordered NPC rotations required')
      if (built.trailer) put(sourceRoot + '/trailers/' + hash(source.bytes) + '.bin', built.trailer.bytes)
      resolutions.push({ requestedAid, weapon, animation, resolved, source: source.ref })
      return { source: source.ref, meta: put(prefix + '/Meta.json', json(built.meta)), stages }
    }
    standing = await build(0, 0)
    if (scope === 'combat')
      for (const [weapon, animation] of roles) clips.push({ weapon, animation, ...(await build(weapon, animation)) })
  } finally {
    await zip.close()
  }
  const after = await Promise.all(inputs.map(p => fs.stat(p)))
  for (let i = 0; i < inputs.length; i++) {
    const a = before[i]!,
      b = after[i]!
    if (a.ino !== b.ino || a.size !== b.size || a.mtimeMs !== b.mtimeMs)
      throw new Error('NPC import source changed during conversion')
  }
  const actor = {
    actorId,
    sourceSha256: mobile.sourceSha256,
    prototypeSha256: prototype.sourceSha256,
    missingArt: missingArt!,
    names,
  }
  put(
    'rules/OriginalNpcRotation.json',
    json({ format: 'openarcanum-original-npc-rotation', version: 1, actors: [{ ...actor, standing: standing! }] }),
  )
  if (scope === 'combat')
    put(
      'rules/OriginalNpcCombatArt.json',
      json({ format: 'openarcanum-original-npc-combat-art', version: 1, actors: [{ ...actor, clips }] }),
    )
  const inventory = [...files].map(([name, bytes]) => ({ path: name, bytes: bytes.length, sha256: hash(bytes) })),
    contentId = hash(json(inventory))
  const manifest = {
    format:
      scope === 'combat'
        ? 'openarcanum-original-npc-combat-art-import'
        : 'openarcanum-original-npc-rotation-art-import',
    version: 1,
    contentId,
    actorId,
    initialAid: aid,
    palette,
    mobile: mobileRef,
    prototype: prototypeRef,
    resolutions,
    files: inventory,
  }
  put('Import.json', json(manifest))
  return {
    ...(await publishArtFiles(files, options.output, contentId)),
    clips: clips.length + 1,
    files: files.size,
    manifest,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 7)
    throw new Error(
      'Usage: npm run local -- node scripts/import/import-npc-combat-art.mts ARCHIVE NATIVE_MOB NATIVE_PRO ACTOR_ID OUTPUT',
    )
  const { manifest: _, ...result } = await importNpcCombatArt({
    archive: process.argv[2]!,
    mobile: process.argv[3]!,
    prototype: process.argv[4]!,
    actorId: process.argv[5]!,
    output: process.argv[6]!,
  })
  console.log(JSON.stringify(result, null, 2))
}
