// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Converts all remaining retail Arcanum 1.0.7.4 text/table & binary metadata formats
 * into modern, human-readable, modding-friendly UTF-8 JSON with idempotent writes:
 *
 *  1. All `.mes` files (`238+` across `Arcanum*.dat`, `modules/Arcanum.dat`, patches, and `tig.dat`)
 *     -> `<outDir>/mes-catalog/<virtualPath>.json` + `<outDir>/mes-catalog/mes-manifest.json`
 *  2. All `players/*.mpc` (`12` pre-generated hero mobile binaries + auto-level schemes)
 *     -> `<outDir>/players/<slug>.json` + `<outDir>/players/players-manifest.json`
 *  3. All `art/facade/facwalk.*` (`256` `"FacWalk V101  "` binary walkability masks)
 *     -> `<outDir>/facades/facwalk-masks.json`
 *
 * Idempotent SSD-friendly writes: compares serialized JSON bytes in memory against any existing
 * target file and skips writing when identical.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'
import { OriginalObjectReader, readOriginalObject, type OriginalObject } from '../maps/OriginalObject.cjs'

const win1252Decoder = new TextDecoder('windows-1252')

export type MesJsonEntryValue = string | readonly string[]

export interface ConvertedMesDocument {
  readonly format: 'openarcanum-mes'
  readonly version: 1
  readonly sourcePath: string
  readonly sourceSha256: string
  readonly entryCount: number
  readonly entries: Readonly<Record<string, MesJsonEntryValue>>
  readonly duplicateKeys?: readonly { readonly key: string; readonly value: MesJsonEntryValue }[]
}

export interface ConvertedPregenPlayerSummary {
  readonly displayName: string
  readonly slug: string
  readonly guidStem: string
  readonly prototypeId: number | null
  readonly race: string
  readonly gender: 'Male' | 'Female'
  readonly age: number
  readonly baseAttributes: {
    readonly strength: number
    readonly dexterity: number
    readonly constitution: number
    readonly beauty: number
    readonly intelligence: number
    readonly perception: number
    readonly willpower: number
    readonly charisma: number
  }
  readonly biography: string
  readonly portraitSmallFile: string | null
  readonly portraitBigFile: string | null
  readonly autoLevelSteps: readonly string[]
  readonly autoLevelStepCount: number
  readonly sourcePath: string
  readonly outputFile: string
  readonly sourceSha256: string
}

export interface ConvertedPregenPlayerDocument {
  readonly format: 'openarcanum-pregen-player'
  readonly version: 1
  readonly sourcePath: string
  readonly sourceSha256: string
  readonly guidStem: string
  readonly prototypeId: number | null
  readonly displayName: string
  readonly internalName: string
  readonly race: string
  readonly gender: 'Male' | 'Female'
  readonly age: number
  readonly baseAttributes: ConvertedPregenPlayerSummary['baseAttributes']
  readonly biography: string
  readonly portraitSmallFile: string | null
  readonly portraitBigFile: string | null
  readonly autoLevelSchemeRaw: string
  readonly autoLevelSteps: readonly string[]
  readonly extraStrings: readonly string[]
  readonly mobileByteLength: number
  readonly mobile: OriginalObject
}

export interface ConvertedFacWalkEntry {
  readonly idHex: string
  readonly id: number
  readonly sourcePath: string
  readonly sourceSha256: string
  readonly signature: string
  readonly terrain: number
  readonly outdoor: number
  readonly flippable: number
  readonly width: number
  readonly height: number
  readonly cells: readonly { readonly x: number; readonly y: number; readonly walkable: boolean; readonly rawFlag: number }[]
}

export interface ConvertMesAndMetadataOptions {
  readonly sourceDir: string
  readonly outDir: string
  readonly force?: boolean
}

export interface ConvertMesAndMetadataSummary {
  readonly ok: boolean
  readonly sourceDir: string
  readonly outDir: string
  readonly mesTotal: number
  readonly mesWritten: number
  readonly mesSkipped: number
  readonly playersTotal: number
  readonly playersWritten: number
  readonly playersSkipped: number
  readonly facwalkTotal: number
  readonly facwalkWritten: boolean
  readonly writtenBytes: number
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * Idempotently writes UTF-8 JSON to disk only when target is absent or differs byte-for-byte.
 */
function writeJsonIdempotent(destPath: string, payload: unknown, force = false): { written: boolean; bytes: number } {
  const serialized = Buffer.from(`${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  if (!force && fs.existsSync(destPath)) {
    try {
      const existing = fs.readFileSync(destPath)
      if (existing.byteLength === serialized.byteLength && existing.equals(serialized)) {
        return { written: false, bytes: 0 }
      }
    } catch {
      // Proceed with atomic rewrite
    }
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  const tmpPath = `${destPath}.${process.pid}.tmp`
  fs.writeFileSync(tmpPath, serialized)
  fs.renameSync(tmpPath, destPath)
  return { written: true, bytes: serialized.byteLength }
}

/**
 * Lossless Windows-1252 `.mes` parser supporting single-value `{id}{text}`, multi-column
 * `{id}{col1}{col2}...` rows, signed integer or symbolic keys, `//` comments outside braces,
 * and multi-line `{...}` text blocks (such as book/newspaper/slide prose).
 */
export function parseRetailMesToStructuredJson(rawBytes: Uint8Array, sourcePath: string): ConvertedMesDocument {
  const text = win1252Decoder.decode(rawBytes).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const n = text.length
  let i = 0

  // Tokenize `{...}` blocks alongside line breaks while skipping `// ... \n` comments outside braces
  type Token = { kind: 'field'; value: string; line: number }
  const tokens: Token[] = []
  let line = 1

  while (i < n) {
    const ch = text.charCodeAt(i)
    if (ch === 0x0a) {
      line++
      i++
      continue
    }
    // `//` comment outside `{...}`
    if (ch === 0x2f && i + 1 < n && text.charCodeAt(i + 1) === 0x2f) {
      i += 2
      while (i < n && text.charCodeAt(i) !== 0x0a) i++
      continue
    }
    if (ch === 0x7b /* '{' */) {
      const fieldLine = line
      i++
      const start = i
      while (i < n && text.charCodeAt(i) !== 0x7d /* '}' */) {
        if (text.charCodeAt(i) === 0x0a) line++
        i++
      }
      const val = text.slice(start, i)
      if (i < n && text.charCodeAt(i) === 0x7d) i++
      tokens.push({ kind: 'field', value: val, line: fieldLine })
      continue
    }
    i++
  }

  // Group fields into logical records:
  // If multiple `{...}` appear on the same starting line (e.g. `{100}{col1}{col2}`),
  // or a key `{100}` is followed on the next line by a multi-line `{value}` when lines alternate,
  // pair `{key}` with its value field(s).
  const entries: Record<string, MesJsonEntryValue> = {}
  const duplicateKeys: { key: string; value: MesJsonEntryValue }[] = []

  // Check whether any line has >= 3 fields (multi-column table like dlg/rules/sound tables)
  const fieldsPerLine = new Map<number, Token[]>()
  for (const tok of tokens) {
    let arr = fieldsPerLine.get(tok.line)
    if (!arr) {
      arr = []
      fieldsPerLine.set(tok.line, arr)
    }
    arr.push(tok)
  }
  const hasMultiColumnLines = [...fieldsPerLine.values()].some(
    arr => arr.length >= 3 && !(arr.length % 2 === 0 && arr.every((t, idx) => idx % 2 !== 0 || /^-?\d+$/.test(t.value.trim()))),
  )

  const recordEntry = (rawKey: string, cols: readonly string[]) => {
    const key = rawKey.trim()
    const val: MesJsonEntryValue = cols.length === 1 ? cols[0]! : cols
    if (Object.prototype.hasOwnProperty.call(entries, key)) {
      duplicateKeys.push({ key, value: val })
    }
    entries[key] = val
  }

  if (hasMultiColumnLines) {
    let idx = 0
    while (idx < tokens.length) {
      const keyTok = tokens[idx]!
      const sameLineVals: string[] = []
      idx++
      while (idx < tokens.length && tokens[idx]!.line === keyTok.line) {
        sameLineVals.push(tokens[idx]!.value)
        idx++
      }
      if (sameLineVals.length === 0 && idx < tokens.length) {
        sameLineVals.push(tokens[idx]!.value)
        idx++
      }
      recordEntry(keyTok.value, sameLineVals.length > 0 ? sameLineVals : [''])
    }
  } else {
    for (let idx = 0; idx < tokens.length; idx += 2) {
      const k = tokens[idx]!.value
      const v = idx + 1 < tokens.length ? tokens[idx + 1]!.value : ''
      recordEntry(k, [v])
    }
  }

  return {
    format: 'openarcanum-mes',
    version: 1,
    sourcePath,
    sourceSha256: sha256Hex(rawBytes),
    entryCount: Object.keys(entries).length,
    entries,
    ...(duplicateKeys.length > 0 ? { duplicateKeys } : {}),
  }
}

const RACE_NAMES_BY_INDEX: Readonly<Record<number, string>> = Object.freeze({
  0: 'Human',
  1: 'Dwarf',
  2: 'Elf',
  3: 'Half-Elf',
  4: 'Gnome',
  5: 'Halfling',
  6: 'Half-Orc',
  7: 'Half-Ogre',
})

function extractMobileStatInt32Map(mobile: OriginalObject): ReadonlyMap<number, number> {
  const out = new Map<number, number>()
  const fields = (mobile as unknown as { fields?: Record<string, unknown> }).fields
  const statArr = fields?.CRITTER_STAT_BASE_IDX as
    | { entries?: readonly { readonly slot?: number; readonly bytes?: string }[] }
    | undefined
  for (const entry of statArr?.entries ?? []) {
    if (typeof entry.slot === 'number' && typeof entry.bytes === 'string' && entry.bytes.length >= 8) {
      out.set(entry.slot, Buffer.from(entry.bytes, 'hex').readInt32LE(0))
    }
  }
  return out
}

function convertBmpBytesToLosslessWebp(bmpBytes: Uint8Array, destWebpPath: string, force = false): number {
  if (!force && fs.existsSync(destWebpPath) && fs.statSync(destWebpPath).size > 32) {
    return 0
  }
  fs.mkdirSync(path.dirname(destWebpPath), { recursive: true })
  const tmpPath = `${destWebpPath}.${process.pid}.tmp.webp`
  const res = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-threads',
      '1',
      '-y',
      '-f',
      'bmp_pipe',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-lossless',
      '1',
      '-compression_level',
      '4',
      tmpPath,
    ],
    { input: bmpBytes, maxBuffer: 16 * 1024 * 1024 },
  )
  if (res.status !== 0 || !fs.existsSync(tmpPath)) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
    } catch {}
    return 0
  }
  const sz = fs.statSync(tmpPath).size
  fs.renameSync(tmpPath, destWebpPath)
  return sz
}

/**
 * Decodes a binary `players/*.mpc` pre-generated character record into structured JSON.
 */
export function parsePregenPlayerMpc(
  rawBytes: Uint8Array,
  sourcePath: string,
  options?: {
    readonly gamebackEntries?: Readonly<Record<string, MesJsonEntryValue>>
    readonly portraitSmallFile?: string | null
    readonly portraitBigFile?: string | null
  },
): ConvertedPregenPlayerDocument {
  const buf = Buffer.from(rawBytes)
  if (buf.byteLength < 12) {
    throw new Error(`Truncated .mpc file ${sourcePath} (${buf.byteLength} bytes)`)
  }
  const mobileByteLength = buf.readUInt32LE(0)
  const mobileSlice = buf.subarray(0, Math.min(buf.byteLength, 4 + mobileByteLength))
  const reader = new OriginalObjectReader(mobileSlice, sourcePath, 4)
  const mobile = readOriginalObject(reader, 'mobile')

  let offset = 4 + mobileByteLength
  const tailStrings: string[] = []
  while (offset + 4 <= buf.byteLength) {
    const strLen = buf.readUInt32LE(offset)
    offset += 4
    if (strLen > buf.byteLength - offset) break
    const rawStr = win1252Decoder.decode(buf.subarray(offset, offset + strLen)).replace(/\0+$/g, '').trim()
    tailStrings.push(rawStr)
    offset += strLen
  }

  const autoLevelSchemeRaw = tailStrings[0] ?? ''
  const internalName = tailStrings[1] || path.posix.basename(sourcePath, '.mpc')
  const autoLevelSteps = autoLevelSchemeRaw
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)

  const protoObj = (mobile as unknown as { prototypeId?: { id?: number } | number }).prototypeId
  const prototypeId =
    typeof protoObj === 'number'
      ? protoObj
      : typeof protoObj === 'object' && protoObj !== null && typeof protoObj.id === 'number'
        ? protoObj.id
        : null

  // Retail `mes/gameback.mes` entries `1039..1050` map 1:1 to pregen prototypes `16087..16098`
  let displayName = internalName
  let biography = ''
  if (prototypeId !== null && prototypeId >= 16087 && prototypeId <= 16098 && options?.gamebackEntries) {
    const gbKey = String(1039 + (prototypeId - 16087))
    const rawBio = options.gamebackEntries[gbKey]
    const bioStr = typeof rawBio === 'string' ? rawBio.trim() : Array.isArray(rawBio) ? rawBio.join('\n').trim() : ''
    if (bioStr) {
      const nlIdx = bioStr.indexOf('\n')
      if (nlIdx > 0) {
        const headerName = bioStr.slice(0, nlIdx).trim()
        const bodyText = bioStr.slice(nlIdx).replace(/^\s+/, '').replace(/\n\t/g, '\n\n')
        if (headerName) displayName = headerName
        biography = bodyText
      } else {
        biography = bioStr
      }
    }
  }

  const statMap = extractMobileStatInt32Map(mobile)
  const age = Math.max(16, statMap.get(25) ?? 20)
  const gender: 'Male' | 'Female' = (statMap.get(26) ?? 1) === 0 ? 'Female' : 'Male'
  const race = RACE_NAMES_BY_INDEX[statMap.get(27) ?? 0] ?? 'Human'
  const baseAttributes = {
    strength: statMap.get(0) ?? 8,
    dexterity: statMap.get(1) ?? 8,
    constitution: statMap.get(2) ?? 8,
    beauty: statMap.get(3) ?? 8,
    intelligence: statMap.get(4) ?? 8,
    perception: statMap.get(5) ?? 8,
    willpower: statMap.get(6) ?? 8,
    charisma: statMap.get(7) ?? 8,
  }

  return {
    format: 'openarcanum-pregen-player',
    version: 1,
    sourcePath,
    sourceSha256: sha256Hex(rawBytes),
    guidStem: path.posix.basename(sourcePath, '.mpc'),
    prototypeId,
    displayName,
    internalName,
    race,
    gender,
    age,
    baseAttributes,
    biography,
    portraitSmallFile: options?.portraitSmallFile ?? null,
    portraitBigFile: options?.portraitBigFile ?? null,
    autoLevelSchemeRaw,
    autoLevelSteps,
    extraStrings: tailStrings.slice(2),
    mobileByteLength,
    mobile,
  }
}

/**
 * Decodes a binary `art/facade/facwalk.<hex>` `"FacWalk V101  "` walkability mask.
 */
export function parseFacWalkMask(rawBytes: Uint8Array, sourcePath: string): ConvertedFacWalkEntry {
  const buf = Buffer.from(rawBytes)
  if (buf.byteLength < 38) {
    throw new Error(`Truncated FacWalk mask ${sourcePath} (${buf.byteLength} bytes)`)
  }
  const signature = buf.toString('ascii', 0, 14).trim()
  const terrain = buf.readInt32LE(14)
  const outdoor = buf.readInt32LE(18)
  const flippable = buf.readInt32LE(22)
  const width = buf.readInt32LE(26)
  const height = buf.readInt32LE(30)
  const entryCount = buf.readInt32LE(34)

  const cells: { x: number; y: number; walkable: boolean; rawFlag: number }[] = []
  let off = 38
  for (let idx = 0; idx < entryCount && off + 12 <= buf.byteLength; idx++, off += 12) {
    const x = buf.readInt32LE(off)
    const y = buf.readInt32LE(off + 4)
    const rawFlag = buf.readInt32LE(off + 8)
    cells.push({ x, y, walkable: rawFlag !== 0, rawFlag })
  }

  const extHex = path.posix.extname(sourcePath).replace(/^\./, '').toLowerCase()
  const parsedId = Number.parseInt(extHex, 16)

  return {
    idHex: extHex,
    id: Number.isFinite(parsedId) ? parsedId : -1,
    sourcePath,
    sourceSha256: sha256Hex(rawBytes),
    signature,
    terrain,
    outdoor,
    flippable,
    width,
    height,
    cells,
  }
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'player'
  )
}

export async function convertRetailMesAndMetadata(
  options: ConvertMesAndMetadataOptions,
): Promise<ConvertMesAndMetadataSummary> {
  const sourceDir = path.resolve(options.sourceDir)
  const outDir = path.resolve(options.outDir)
  const force = Boolean(options.force)

  const vfs = await RetailDatVirtualFs.open(sourceDir)
  let writtenBytes = 0
  let mesTotal = 0
  let mesWritten = 0
  let mesSkipped = 0
  let playersTotal = 0
  let playersWritten = 0
  let playersSkipped = 0

  try {
    const allEntries = vfs.list('')

    // 1. Convert ALL `.mes` files from RetailDatVirtualFs + `tig.dat`
    const mesManifestEntries: {
      sourcePath: string
      outputFile: string
      entryCount: number
      sourceSha256: string
    }[] = []

    const mesVfsEntries = allEntries.filter(e => e.normalizedPath.toLowerCase().endsWith('.mes'))
    for (const entry of mesVfsEntries) {
      mesTotal++
      const raw = await vfs.readBytes(entry.normalizedPath)
      const doc = parseRetailMesToStructuredJson(raw, entry.normalizedPath)
      const relJson = entry.normalizedPath.replace(/\.mes$/i, '.json')
      const destPath = path.join(outDir, 'mes-catalog', relJson)
      const res = writeJsonIdempotent(destPath, doc, force)
      if (res.written) {
        mesWritten++
        writtenBytes += res.bytes
      } else {
        mesSkipped++
      }
      mesManifestEntries.push({
        sourcePath: entry.normalizedPath,
        outputFile: relJson,
        entryCount: doc.entryCount,
        sourceSha256: doc.sourceSha256,
      })
    }

    mesManifestEntries.sort((a, b) => a.sourcePath.localeCompare(b.sourcePath))
    const mesManifestRes = writeJsonIdempotent(
      path.join(outDir, 'mes-catalog', 'mes-manifest.json'),
      {
        format: 'openarcanum-mes-manifest',
        version: 1,
        totalFiles: mesManifestEntries.length,
        entries: mesManifestEntries,
      },
      force,
    )
    writtenBytes += mesManifestRes.bytes

    // 2. Convert ALL `players/*.mpc` pre-generated characters + `players/*.bmp` portraits -> `<outDir>/players/`
    let gamebackEntries: Readonly<Record<string, MesJsonEntryValue>> | undefined
    const gbEntry = vfs.getEntry('mes/gameback.mes')
    if (gbEntry) {
      gamebackEntries = parseRetailMesToStructuredJson(await vfs.readBytes(gbEntry.normalizedPath), gbEntry.normalizedPath).entries
    }

    const playerManifestEntries: ConvertedPregenPlayerSummary[] = []
    const mpcEntries = allEntries.filter(e => e.normalizedPath.toLowerCase().endsWith('.mpc'))
    for (const entry of mpcEntries) {
      playersTotal++
      const raw = await vfs.readBytes(entry.normalizedPath)
      const guidStem = path.posix.basename(entry.normalizedPath, '.mpc')

      let portraitSmallFile: string | null = null
      const smallBmpEntry = vfs.getEntry(`players/${guidStem}.bmp`)
      if (smallBmpEntry) {
        const relSmall = `portraits/${guidStem}.webp`
        writtenBytes += convertBmpBytesToLosslessWebp(
          await vfs.readBytes(smallBmpEntry.normalizedPath),
          path.join(outDir, 'players', relSmall),
          force,
        )
        portraitSmallFile = relSmall
      }

      let portraitBigFile: string | null = null
      const bigBmpEntry = vfs.getEntry(`players/${guidStem}_b.bmp`)
      if (bigBmpEntry) {
        const relBig = `portraits/${guidStem}_b.webp`
        writtenBytes += convertBmpBytesToLosslessWebp(
          await vfs.readBytes(bigBmpEntry.normalizedPath),
          path.join(outDir, 'players', relBig),
          force,
        )
        portraitBigFile = relBig
      }

      const doc = parsePregenPlayerMpc(raw, entry.normalizedPath, {
        ...(gamebackEntries ? { gamebackEntries } : {}),
        portraitSmallFile,
        portraitBigFile,
      })
      const slug = `${slugifyName(doc.displayName)}-${doc.guidStem.slice(0, 10)}`
      const outFile = `${slug}.json`
      const destPath = path.join(outDir, 'players', outFile)
      const res = writeJsonIdempotent(destPath, doc, force)
      if (res.written) {
        playersWritten++
        writtenBytes += res.bytes
      } else {
        playersSkipped++
      }
      playerManifestEntries.push({
        displayName: doc.displayName,
        slug,
        guidStem: doc.guidStem,
        prototypeId: doc.prototypeId,
        race: doc.race,
        gender: doc.gender,
        age: doc.age,
        baseAttributes: doc.baseAttributes,
        biography: doc.biography,
        portraitSmallFile: doc.portraitSmallFile,
        portraitBigFile: doc.portraitBigFile,
        autoLevelSteps: doc.autoLevelSteps,
        autoLevelStepCount: doc.autoLevelSteps.length,
        sourcePath: entry.normalizedPath,
        outputFile: outFile,
        sourceSha256: doc.sourceSha256,
      })
    }

    // Order by retail prototypeId (16087 Merwin Tumblebrook first!) so index 0 matches vanilla Arcanum
    playerManifestEntries.sort(
      (a, b) => (a.prototypeId ?? 999999) - (b.prototypeId ?? 999999) || a.displayName.localeCompare(b.displayName),
    )
    const playersManifestRes = writeJsonIdempotent(
      path.join(outDir, 'players', 'players-manifest.json'),
      {
        format: 'openarcanum-pregen-players-manifest',
        version: 1,
        totalPlayers: playerManifestEntries.length,
        players: playerManifestEntries,
      },
      force,
    )
    writtenBytes += playersManifestRes.bytes

    // 3. Convert ALL `art/facade/facwalk.*` binary walk masks -> `<outDir>/facades/facwalk-masks.json`
    const facwalkEntries = allEntries.filter(e => /(?:^|\/)facwalk\.[0-9a-f]+$/i.test(e.normalizedPath))
    const masksByHex: Record<string, ConvertedFacWalkEntry> = {}
    for (const entry of facwalkEntries) {
      const raw = await vfs.readBytes(entry.normalizedPath)
      const parsed = parseFacWalkMask(raw, entry.normalizedPath)
      masksByHex[parsed.idHex] = parsed
    }
    const sortedHexKeys = Object.keys(masksByHex).sort((a, b) => Number.parseInt(a, 16) - Number.parseInt(b, 16))
    const orderedMasks: Record<string, ConvertedFacWalkEntry> = {}
    for (const k of sortedHexKeys) orderedMasks[k] = masksByHex[k]!

    const facRes = writeJsonIdempotent(
      path.join(outDir, 'facades', 'facwalk-masks.json'),
      {
        format: 'openarcanum-facwalk-masks',
        version: 1,
        totalMasks: sortedHexKeys.length,
        masks: orderedMasks,
      },
      force,
    )
    writtenBytes += facRes.bytes

    return {
      ok: true,
      sourceDir,
      outDir,
      mesTotal,
      mesWritten,
      mesSkipped,
      playersTotal,
      playersWritten,
      playersSkipped,
      facwalkTotal: sortedHexKeys.length,
      facwalkWritten: facRes.written,
      writtenBytes,
    }
  } finally {
    await (vfs as { close?: () => Promise<void> }).close?.()
  }
}
