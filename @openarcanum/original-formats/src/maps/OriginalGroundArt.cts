// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { parseArt, type ArtDecodeOptions } from '../art/BinaryArt.cjs'

/** The supplied Art.h API and original EXE0x503600..0x503990 establish these
 * selectors. All opaque bits remain part of the lossless packed identity. */
export interface OriginalTileArtFields {
  readonly type: 0
  readonly base: number
  readonly transition: number
  readonly points: number
  readonly random: number
  readonly outdoor: number
  readonly flippableBase: number
  readonly flippableTransition: number
  readonly palette: number
  readonly opaque: number
  readonly flip: number
}
export interface OriginalFacadeArtFields {
  readonly type: 11
  readonly number: number
  readonly outdoor: number
  readonly flippable: number
  readonly tile: number
  readonly frame: number
  readonly walkable: number
}
export type OriginalGroundArtFields = OriginalTileArtFields | OriginalFacadeArtFields
export type DecodedOriginalGroundArt =
  | { readonly rawId: number; readonly fields: OriginalTileArtFields; readonly points: number; readonly random: number }
  | { readonly rawId: number; readonly fields: OriginalFacadeArtFields }
export class OriginalGroundArtError extends Error {
  readonly code = 'ORIGINAL_GROUND_ART_INVALID'
  constructor(
    detail: string,
    readonly context: { rawId?: number; sourceEntry?: string; selector?: string } = {},
  ) {
    super(
      `Original ground ART${context.rawId === undefined ? '' : ` 0x${context.rawId.toString(16).padStart(8, '0')}`}: ${detail}`,
    )
    this.name = 'OriginalGroundArtError'
  }
}
const POINT_CANONICAL = Object.freeze([0, 1, 8, 3, 4, 5, 6, 7, 8, 3, 10, 11, 6, 7, 14, 15])
const POINT_MIRROR = Object.freeze([0, 1, 2, 9, 4, 5, 12, 13, 2, 9, 10, 11, 12, 13, 14, 15])
const POINT_FILENAME = '06b489237ea5dc10'
function fail(detail: string, context: { rawId?: number; sourceEntry?: string; selector?: string } = {}): never {
  throw new OriginalGroundArtError(detail, context)
}
function uint(value: unknown, maximum = 0xffffffff): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
}
function fieldsRange(fields: object, ranges: Record<string, number>): void {
  if (Object.keys(fields).length !== Object.keys(ranges).length || Object.keys(fields).some(key => !(key in ranges)))
    fail('Unexpected packed selector')
  for (const [key, maximum] of Object.entries(ranges))
    if (!uint((fields as Record<string, unknown>)[key], maximum)) fail(`Invalid ${key} selector`, { selector: key })
}
export function decodeOriginalGroundArtId(rawId: number): DecodedOriginalGroundArt {
  if (!uint(rawId)) fail('Expected an unsigned 32-bit identity')
  const type = rawId >>> 28
  if (type === 0) {
    const fields = Object.freeze({
      type: 0 as const,
      base: (rawId >>> 22) & 63,
      transition: (rawId >>> 16) & 63,
      points: (rawId >>> 12) & 15,
      random: (rawId >>> 9) & 7,
      outdoor: (rawId >>> 8) & 1,
      flippableBase: (rawId >>> 7) & 1,
      flippableTransition: (rawId >>> 6) & 1,
      palette: (rawId >>> 4) & 3,
      opaque: (rawId >>> 1) & 7,
      flip: rawId & 1,
    })
    const points = fields.flip ? POINT_MIRROR[fields.points] : fields.points
    const random = fields.random + (fields.flip && POINT_MIRROR[points] === POINT_CANONICAL[points] ? 8 : 0)
    return Object.freeze({ rawId, fields, points, random })
  }
  if (type === 11)
    return Object.freeze({
      rawId,
      fields: Object.freeze({
        type: 11 as const,
        number: ((rawId >>> 17) & 255) | (((rawId >>> 27) & 1) << 8),
        outdoor: (rawId >>> 25) & 1,
        flippable: (rawId >>> 26) & 1,
        tile: (rawId >>> 11) & 63,
        frame: (rawId >>> 1) & 1023,
        walkable: rawId & 1,
      }),
    })
  return fail(`Unsupported ground family ${type}`, { rawId, selector: 'type' })
}
/** Encoding means exact raw selector reconstruction, not semantic creation.
 * Flip-dependent point/random creation is a separate explicit operation below. */
export function encodeOriginalGroundArtId(fields: OriginalGroundArtFields): number {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) fail('Expected packed ground selectors')
  if (fields.type === 0) {
    fieldsRange(fields, {
      type: 0,
      base: 63,
      transition: 63,
      points: 15,
      random: 7,
      outdoor: 1,
      flippableBase: 1,
      flippableTransition: 1,
      palette: 3,
      opaque: 7,
      flip: 1,
    })
    return (
      ((fields.base << 22) |
        (fields.transition << 16) |
        (fields.points << 12) |
        (fields.random << 9) |
        (fields.outdoor << 8) |
        (fields.flippableBase << 7) |
        (fields.flippableTransition << 6) |
        (fields.palette << 4) |
        (fields.opaque << 1) |
        fields.flip) >>>
      0
    )
  }
  if (fields.type === 11) {
    fieldsRange(fields, { type: 11, number: 511, outdoor: 1, flippable: 1, tile: 63, frame: 1023, walkable: 1 })
    return (
      ((11 << 28) |
        ((fields.number >>> 8) << 27) |
        (fields.flippable << 26) |
        (fields.outdoor << 25) |
        ((fields.number & 255) << 17) |
        (fields.tile << 11) |
        (fields.frame << 1) |
        fields.walkable) >>>
      0
    )
  }
  return fail('Unsupported packed ground family', { selector: 'type' })
}
/** Original point setter0x503740 then random setter0x503800. Inputs are logical
 * points/random0..15, while the returned identity stores four/three bits. */
export function createOriginalTileArtId(
  input: Omit<OriginalTileArtFields, 'type' | 'points' | 'random' | 'opaque' | 'flip'> & {
    readonly points: number
    readonly random: number
  },
): number {
  if (!input || !uint(input.points, 15) || !uint(input.random, 15)) fail('Logical points and random must be 0..15')
  if (
    Object.keys(input).length !== 8 ||
    Object.keys(input).some(
      key =>
        ![
          'base',
          'transition',
          'points',
          'random',
          'outdoor',
          'flippableBase',
          'flippableTransition',
          'palette',
        ].includes(key),
    )
  )
    fail('Unexpected tile creation selector')
  const initial: OriginalTileArtFields = {
    type: 0,
    base: input.base,
    transition: input.transition,
    points: 0,
    random: 0,
    outdoor: input.outdoor,
    flippableBase: input.flippableBase,
    flippableTransition: input.flippableTransition,
    palette: input.palette,
    opaque: 0,
    flip: 0,
  }
  let aid = encodeOriginalGroundArtId(initial),
    points = input.points
  const flippable = input.flippableBase !== 0 && input.flippableTransition !== 0
  if (points !== POINT_CANONICAL[points] && flippable) {
    aid |= 1
    points = POINT_CANONICAL[points]
  }
  aid = (aid & ~0xf000) | (points << 12)
  const logicalPoints = aid & 1 ? POINT_MIRROR[points] : points
  if (POINT_MIRROR[logicalPoints] === POINT_CANONICAL[logicalPoints]) {
    if (input.random < 8) aid &= ~1
    else if (flippable) aid |= 1
  }
  return ((aid & ~0xe00) | ((input.random & 7) << 9)) >>> 0
}

export interface OriginalGroundMesEntry {
  readonly id: number
  readonly text: string
  readonly sourceOffset: number
}
export interface OriginalTileName {
  /** Compact original table index within its MES group, not a numeric Enum. */
  readonly index: number
  readonly mesId: number
  readonly prefix: string
  readonly raw: string
  readonly flagSuffix: string
  readonly ignoredFlagCharacters: string
  readonly flags: number
  readonly soundType: number
  readonly sourceOffset: number
}
export interface OriginalTileNames {
  readonly sourceEntry: string
  readonly sha256: string
  readonly outdoorFlippable: readonly OriginalTileName[]
  readonly outdoorNonFlippable: readonly OriginalTileName[]
  readonly indoorFlippable: readonly OriginalTileName[]
  readonly indoorNonFlippable: readonly OriginalTileName[]
  readonly edges: readonly OriginalGroundMesEntry[]
}
export interface OriginalFacadeName {
  readonly index: number
  readonly mesId: number
  readonly name: string
  readonly sourceOffset: number
}
export interface OriginalFacadeNames {
  readonly sourceEntry: string
  readonly sha256: string
  readonly names: readonly OriginalFacadeName[]
}
function parseMes(
  input: Uint8Array | string,
  sourceEntry: string,
): { entries: OriginalGroundMesEntry[]; sha256: string } {
  if ((typeof input !== 'string' && !(input instanceof Uint8Array)) || !sourceEntry || sourceEntry.length > 1024)
    fail('Invalid MES input', { sourceEntry })
  const bytes =
    typeof input === 'string'
      ? Buffer.from(input, 'utf8')
      : Buffer.from(input.buffer, input.byteOffset, input.byteLength)
  if (bytes.byteLength > 4 * 1024 * 1024) fail('MES exceeds bounded source size', { sourceEntry })
  const text = typeof input === 'string' ? input : bytes.toString('latin1'),
    tokens: { text: string; offset: number }[] = []
  for (let index = 0; index < text.length; ) {
    if (text[index] === '/' && text[index + 1] === '/') {
      const end = text.indexOf('\n', index)
      index = end < 0 ? text.length : end + 1
      continue
    }
    if (text[index] === '}') fail('Unmatched MES closing brace', { sourceEntry })
    if (text[index] !== '{') {
      index++
      continue
    }
    const end = text.indexOf('}', index + 1)
    if (end < 0 || text.slice(index + 1, end).includes('{')) fail('Malformed MES brace field', { sourceEntry })
    tokens.push({ text: text.slice(index + 1, end), offset: index })
    index = end + 1
    if (tokens.length > 65536) fail('MES exceeds bounded entry count', { sourceEntry })
  }
  if (tokens.length % 2 !== 0) fail('MES entry lacks its value', { sourceEntry })
  const entries: OriginalGroundMesEntry[] = [],
    ids = new Set<number>()
  for (let index = 0; index < tokens.length; index += 2) {
    if (!/^\d+$/.test(tokens[index].text.trim())) fail('MES identity must be a nonnegative integer', { sourceEntry })
    const id = Number(tokens[index].text.trim())
    if (!uint(id, 2147483647) || ids.has(id)) fail('Invalid or duplicate MES identity', { sourceEntry })
    ids.add(id)
    entries.push(Object.freeze({ id, text: tokens[index + 1].text, sourceOffset: tokens[index].offset }))
  }
  entries.sort((a, b) => a.id - b.id)
  return { entries, sha256: createHash('sha256').update(bytes).digest('hex') }
}
function sourceName(name: string, sourceEntry: string): string {
  if (
    !name ||
    name.length > 240 ||
    /[\\/<>:"|?*\x00-\x1f\x7f-\uffff]/.test(name) ||
    name === '.' ||
    name === '..' ||
    /[ .]$/.test(name)
  )
    fail('Unsafe or unsupported source ART name', { sourceEntry })
  return name
}
function originalAtoi(text: string, sourceEntry: string): number {
  const match = /^\s*([+-]?\d+)/.exec(text),
    result = match ? Number(match[1]) : 0
  if (!Number.isSafeInteger(result) || result < -2147483648 || result > 2147483647)
    fail('Footstep sound integer is outside INT32', { sourceEntry })
  return result
}
export function parseOriginalTileNames(
  input: Uint8Array | string,
  sourceEntry = 'art/tile/tilename.mes',
): OriginalTileNames {
  const parsed = parseMes(input, sourceEntry)
  function group(base: number): readonly OriginalTileName[] {
    const entries = parsed.entries.filter(row => row.id >= base && row.id < base + 100)
    if (entries.length && entries[0].id !== base) fail(`Tile MES group${base} lacks its initial entry`, { sourceEntry })
    return Object.freeze(
      entries.map((row, index) => {
        const slash = row.text.indexOf('/'),
          prefix = slash < 0 ? row.text.slice(0, 3) : row.text.slice(0, slash)
        if (!/^[A-Za-z0-9]{3}$/.test(prefix))
          fail('Tile MES prefix must be exactly three ASCII letters/digits', { sourceEntry })
        sourceName(prefix, sourceEntry)
        const after = slash < 0 ? '' : row.text.slice(slash + 1),
          boundary = after.indexOf(' ')
        const flagSuffix = boundary < 0 ? after : after.slice(0, boundary)
        let flags = 0,
          ignoredFlagCharacters = ''
        for (const flag of flagSuffix) {
          if (flag === 'b') flags |= 1
          else if (flag === 's') flags |= 2
          else if (flag === 'f') flags |= 5
          else if (flag === 'i') flags |= 8
          else if (flag === 'n') flags |= 16
          else if (flag === 'p') flags |= 32
          else if (flag !== '/') ignoredFlagCharacters += flag
        }
        // Original0x4EB2E0 parses sound BEFORE truncating a no-slash prefix.
        // The supplemental source currently reverses those operations.
        const soundText = slash < 0 ? row.text.slice(3) : boundary < 0 ? '' : after.slice(boundary)
        return Object.freeze({
          index,
          mesId: row.id,
          prefix,
          raw: row.text,
          flagSuffix,
          ignoredFlagCharacters,
          flags,
          soundType: originalAtoi(soundText, sourceEntry),
          sourceOffset: row.sourceOffset,
        })
      }),
    )
  }
  if (!parsed.entries.some(row => row.id === 0)) fail('Tile MES lacks its first group', { sourceEntry })
  return Object.freeze({
    sourceEntry,
    sha256: parsed.sha256,
    outdoorFlippable: group(0),
    outdoorNonFlippable: group(100),
    indoorFlippable: group(200),
    indoorNonFlippable: group(300),
    edges: Object.freeze(parsed.entries.filter(row => row.id >= 400)),
  })
}
export function parseOriginalFacadeNames(
  input: Uint8Array | string,
  sourceEntry = 'art/facade/facadename.mes',
): OriginalFacadeNames {
  const parsed = parseMes(input, sourceEntry)
  if (!parsed.entries.length || parsed.entries.length >= 512 || parsed.entries[0].id !== 0)
    fail('Facade MES must start at0 and contain1..511 names', { sourceEntry })
  return Object.freeze({
    sourceEntry,
    sha256: parsed.sha256,
    names: Object.freeze(
      parsed.entries.map((row, index) =>
        Object.freeze({
          index,
          mesId: row.id,
          name: sourceName(row.text, sourceEntry),
          sourceOffset: row.sourceOffset,
        }),
      ),
    ),
  })
}
export interface OriginalGroundSource {
  readonly entry: string
  readonly offset: number
  readonly ordinal: number
}
export interface OriginalGroundVisual extends Readonly<Record<string, unknown>> {
  readonly type: 'Tile' | 'Facade'
  readonly artIdentityVersion: 1
  readonly resourcePath: string
  readonly name: string
  readonly stage: 'North'
  readonly frame: number
  readonly palette: number
  readonly variant: number
  readonly flipped: boolean
}
export interface OriginalGroundProjection {
  readonly rawId: number
  readonly decoded: DecodedOriginalGroundArt
  readonly normalizedId: number
  readonly sourceEntry: string
  readonly resourcePath: string
  readonly visual: OriginalGroundVisual
  readonly blocking: {
    readonly sectorMask: boolean
    readonly artBlocked: boolean
    readonly artCause: 'tile-name-block' | 'facade-not-walkable' | null
    readonly grounded: boolean
    readonly ignoringOrdinaryTileNames: boolean
    readonly associatedTileFlags: number
  }
  readonly provenance: {
    readonly source: OriginalGroundSource | null
    readonly tileNames: {
      readonly sourceEntry: string
      readonly sha256: string
      readonly base: OriginalTileName
      readonly transition: OriginalTileName | null
    }
    readonly facadeName: {
      readonly sourceEntry: string
      readonly sha256: string
      readonly entry: OriginalFacadeName
    } | null
    readonly filenamePoints: number | null
    readonly filenameRandom: number | null
    readonly opaqueTileBits: number | null
  }
}
export interface ResolveOriginalGroundArtOptions {
  readonly tileNames: OriginalTileNames
  readonly facadeNames: OriginalFacadeNames
  readonly sectorBlocked: boolean
  readonly source?: OriginalGroundSource
}
function tileName(
  table: OriginalTileNames,
  number: number,
  outdoor: number,
  flippable: number,
  rawId: number,
): OriginalTileName {
  const group = outdoor
    ? flippable
      ? table.outdoorFlippable
      : table.outdoorNonFlippable
    : flippable
      ? table.indoorFlippable
      : table.indoorNonFlippable
  const result = group[number]
  if (!result)
    fail(`Missing tile MES selector outdoor${outdoor}/flippable${flippable}/number${number}`, {
      rawId,
      sourceEntry: table.sourceEntry,
    })
  return result
}
export function resolveOriginalGroundArt(
  rawId: number,
  options: ResolveOriginalGroundArtOptions,
): OriginalGroundProjection {
  const decoded = decodeOriginalGroundArtId(rawId),
    fields = decoded.fields
  if (!options || typeof options.sectorBlocked !== 'boolean' || !options.tileNames || !options.facadeNames)
    fail('Explicit MES tables and sector block cause are required', { rawId })
  if (
    options.source &&
    (!options.source.entry ||
      !uint(options.source.offset, Number.MAX_SAFE_INTEGER) ||
      !uint(options.source.ordinal, Number.MAX_SAFE_INTEGER))
  )
    fail('Invalid source cell provenance', { rawId })
  const source = options.source ? Object.freeze({ ...options.source }) : null
  let stem: string,
    normalizedId: number,
    frame: number,
    palette: number,
    flipped: boolean,
    base: OriginalTileName,
    transition: OriginalTileName | null = null,
    facadeName: OriginalGroundProjection['provenance']['facadeName'] = null,
    filenamePoints: number | null = null,
    filenameRandom: number | null = null,
    opaqueTileBits: number | null = null,
    artBlocked: boolean
  if (fields.type === 0) {
    // name_resolve_path0x41DAE0 normalizes before invoking tile filename helpers.
    // The source filename is not obtained from flip-adjusted logical points.
    normalizedId = rawId & ~0x3f
    filenameRandom = fields.random
    opaqueTileBits = fields.opaque
    base = tileName(options.tileNames, fields.base, fields.outdoor, fields.flippableBase, rawId)
    transition = tileName(options.tileNames, fields.transition, fields.outdoor, fields.flippableTransition, rawId)
    let first = base.prefix,
      second = transition.prefix,
      points = fields.points
    if (points === 15 || first.toLowerCase() === second.toLowerCase()) second = 'bse'
    else if (points === 0) {
      first = second
      second = 'bse'
    } else {
      const outdoorNames = [...options.tileNames.outdoorFlippable, ...options.tileNames.outdoorNonFlippable]
      const firstIndex = outdoorNames.findIndex(row => row.prefix.toLowerCase() === first.toLowerCase())
      const secondIndex = outdoorNames.findIndex(row => row.prefix.toLowerCase() === second.toLowerCase())
      if (firstIndex < 0) second = 'bse'
      else if (secondIndex < 0) {
        first = second
        second = 'bse'
        points = 15 - points
      } else if (firstIndex >= secondIndex) {
        ;[first, second] = [second, first]
        points = 15 - points
      }
    }
    filenamePoints = points
    stem = first + second + POINT_FILENAME[points] + String.fromCharCode(97 + fields.random)
    frame = 0
    palette = fields.palette
    flipped = fields.flip !== 0
    if (flipped && !(fields.flippableBase && fields.flippableTransition))
      fail('A flipped nonflippable Tile has no verified ground-render projection', { rawId })
    artBlocked = (base.flags & 1) !== 0
  } else {
    base = tileName(options.tileNames, fields.tile, fields.outdoor, fields.flippable, rawId)
    const name = options.facadeNames.names[fields.number]
    if (!name) fail(`Missing facade number${fields.number}`, { rawId, sourceEntry: options.facadeNames.sourceEntry })
    stem = name.name
    normalizedId = encodeOriginalGroundArtId({ ...fields, tile: 0, flippable: 0, frame: 0, walkable: 0 })
    frame = fields.frame
    palette = 0
    flipped = false
    artBlocked = !fields.walkable
    facadeName = Object.freeze({
      sourceEntry: options.facadeNames.sourceEntry,
      sha256: options.facadeNames.sha256,
      entry: name,
    })
  }
  const family = fields.type === 0 ? 'tile' : 'facade',
    sourceEntry = `art/${family}/${stem}.art`,
    resourcePath = `Original/${family}/${stem}`
  const artCause = artBlocked
    ? fields.type === 0
      ? ('tile-name-block' as const)
      : ('facade-not-walkable' as const)
    : null
  const visual = Object.freeze({
    type: fields.type === 0 ? ('Tile' as const) : ('Facade' as const),
    artIdentityVersion: 1 as const,
    resourcePath,
    name: stem,
    stage: 'North' as const,
    frame,
    palette,
    variant: palette,
    flipped,
  })
  return Object.freeze({
    rawId,
    decoded,
    normalizedId: normalizedId >>> 0,
    sourceEntry,
    resourcePath,
    visual,
    blocking: Object.freeze({
      sectorMask: options.sectorBlocked,
      artBlocked,
      artCause,
      grounded: options.sectorBlocked || artBlocked,
      ignoringOrdinaryTileNames: options.sectorBlocked || (fields.type === 11 && artBlocked),
      associatedTileFlags: base.flags,
    }),
    provenance: Object.freeze({
      source,
      tileNames: Object.freeze({
        sourceEntry: options.tileNames.sourceEntry,
        sha256: options.tileNames.sha256,
        base,
        transition,
      }),
      facadeName,
      filenamePoints,
      filenameRandom,
      opaqueTileBits,
    }),
  })
}
export interface VerifiedOriginalGroundArt {
  readonly sourceEntry: string
  readonly sha256: string
  readonly byteLength: number
  readonly flags: number
  readonly storedRotations: 1 | 8
  readonly framesPerRotation: number
  readonly paletteSlots: readonly number[]
  readonly frame: number
  readonly width: number
  readonly height: number
  readonly sourceHotspot: Readonly<{ x: number; y: number }>
  readonly sourceMotion: Readonly<{ x: number; y: number }>
  /** Exact original frame_data API geometry. Ground tile_draw uses a fixed
   * rectangle for Tile and Facade, without consuming this placement hotspot. */
  readonly presentationHotspot: Readonly<{ x: number; y: number }>
  readonly presentationMotion: Readonly<{ x: number; y: number }>
}
/** Structural resolution is separate from source availability. This call proves
 * actual frame/palette payloads exist; it never aliases an absent palette/frame.
 * The retained frame_data geometry is evidence, not ordinary tile_draw origin. */
export function verifyOriginalGroundArtSource(
  projection: OriginalGroundProjection,
  bytes: Uint8Array,
  options: ArtDecodeOptions = {},
): VerifiedOriginalGroundArt {
  const art = parseArt(bytes, projection.sourceEntry, options),
    selected = art.frames.find(row => row.rotation === 0 && row.frame === projection.visual.frame)
  if (!selected)
    fail(`Selected frame${projection.visual.frame} is absent from source ART`, {
      rawId: projection.rawId,
      sourceEntry: projection.sourceEntry,
    })
  if (!art.palettes.some(row => row.slot === projection.visual.palette))
    fail(`Selected palette${projection.visual.palette} is absent from source ART`, {
      rawId: projection.rawId,
      sourceEntry: projection.sourceEntry,
    })
  if (projection.visual.type === 'Facade' && (art.header.flags & 8) === 0)
    fail('Facade identity resolves to ART without facade format flag', {
      rawId: projection.rawId,
      sourceEntry: projection.sourceEntry,
    })
  const flipped = projection.visual.flipped
  return Object.freeze({
    sourceEntry: projection.sourceEntry,
    sha256: art.sha256,
    byteLength: art.byteLength,
    flags: art.header.flags,
    storedRotations: art.storedRotations,
    framesPerRotation: art.header.framesPerRotation,
    paletteSlots: Object.freeze(art.palettes.map(row => row.slot)),
    frame: selected.frame,
    width: selected.width,
    height: selected.height,
    sourceHotspot: Object.freeze({ ...selected.hotspot }),
    sourceMotion: Object.freeze({ ...selected.motion }),
    // Supplied EXE0x50331A..0x503331 uses signed16 geometry in its flag mirror
    // branch, unlike the wider unmirrored fields and supplemental expression.
    presentationHotspot: Object.freeze({
      x: flipped ? ((selected.width - selected.hotspot.x - 2) << 16) >> 16 : selected.hotspot.x,
      y: selected.hotspot.y,
    }),
    presentationMotion: Object.freeze({
      x: flipped ? -((selected.motion.x << 16) >> 16) : selected.motion.x,
      y: selected.motion.y,
    }),
  })
}
