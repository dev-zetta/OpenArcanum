// SPDX-License-Identifier: GPL-3.0-or-later
import { decodeCritterArtId, parseCritterMissingArtMask, CRITTER_ART_DIRECTIONS } from './CritterArtId.cjs'
import { decodeMonsterArtId, parseMonsterMissingArtMask } from './MonsterArtId.cjs'

export interface OriginalVisualArtOptions {
  /** Canonical lowercase source MES paths, retaining original numeric keys. */
  readonly mes: ReadonlyMap<string, ReadonlyMap<number, string>>
  /** Source art/missing.dat is required for dynamic Critter/Monster identity. */
  readonly missingArt?: Uint8Array
  /** Optional explicit 32-species source-name table; otherwise read monster.mes. */
  readonly monsterNames?: readonly string[]
}
export interface ResolvedOriginalVisualArt {
  readonly sourceEntry: string
  readonly resourcePath: string
  readonly visual: Readonly<Record<string, unknown>>
  readonly provenance: Readonly<Record<string, unknown>>
}
export interface OriginalVisualArtSourceInfo {
  readonly sourceFlags: number
  readonly storedRotations: 1 | 8
  readonly framesPerRotation: number
  readonly paletteSlots: readonly number[]
  readonly sourceSha256?: string
}
export class OriginalVisualArtError extends Error {
  constructor(
    readonly rawId: number,
    detail: string,
  ) {
    super(`Original visual ART 0x${(rawId >>> 0).toString(16).padStart(8, '0')}: ${detail}`)
    this.name = 'OriginalVisualArtError'
  }
}
// Original executable 0x5BB6B0 (46 pointers) and 0x5BB6AC. These are filename
// syntax codes, not a bundled retail artwork/name table.
const WALL_PIECES = Object.freeze([
  'bse',
  'lfc',
  'bse',
  'bcl',
  'bcr',
  'tcl',
  'tcr',
  'uec',
  'lec',
  'w3l',
  'w3a',
  'w3r',
  'w4l',
  'w4a',
  'w4b',
  'w4r',
  'w5l',
  'w5a',
  'w5b',
  'w5c',
  'w5r',
  'd3l',
  'd3a',
  'd3r',
  'd4l',
  'd4a',
  'd4b',
  'd4r',
  'd6l',
  'd6a',
  'd6b',
  'd6c',
  'd6d',
  'd6r',
  'p3l',
  'p3a',
  'p3r',
  'p4l',
  'p4a',
  'p4b',
  'p4r',
  'p5l',
  'p5a',
  'p5b',
  'p5c',
  'p5r',
])
const WALL_DAMAGE = ['U', 'L', 'R'] as const
const ITEM_TABLES = ['item_ground', 'item_inven', 'item_paper', 'item_schematic'] as const
const TYPE_NAMES: Readonly<Record<number, string>> = Object.freeze({
  1: 'Wall',
  3: 'Portal',
  4: 'Scenery',
  6: 'Item',
  7: 'Container',
  9: 'Light',
  10: 'Roof',
})
// Existing renderer vocabulary, in UniqueNpc enum order. Source filename codes
// come exclusively from the supplied unique_npc.mes, never from these labels.
const UNIQUE_NPC_NAMES = Object.freeze([
  'HumanBarbarian',
  'HumanTownsperson',
  'HumanVillager',
  'GnomeVillager',
  'HumanKing',
  'DeadGnome',
  'HumanOldman',
  'ElvenVillager',
  'ElvenFemaleVillager',
  'GnomeVillager2',
  'GnomeFemaleVillager',
  'HumanFemaelVillager',
  'DwarfMaleVillager',
  'SilverLady',
  'RobedMale',
  'HumanPriest',
  'GnomeFemaleCityDweller',
  'HumanFemaleCityDweller',
  'ClockworkDecoy',
  'Arraya',
  'Dragon',
  'Gorwrath',
  'HellBeast',
  'Kite',
  'Krag',
  'Lycanthrope',
  'SnakeMan',
  'Kerghan1',
  'Kerghan2',
  'Kerghan3',
  'Kerghan4',
  'ShamblerMonster',
  'GolemMonster',
  'Familiar',
  'PhantomKnight1',
  'PhantomKnight2',
  'PhantomKnight3',
  'StillwaterGiant',
  'NakedHalfling',
  'VoormanMonster',
])
const WEAPON_CODES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'x', 'y', 'n', 'z'] as const
const freeze = <T,>(value: T): Readonly<T> => Object.freeze(value)

/** Pure source identity resolution. It never accesses the filesystem, selects
 * an available substitute, or guesses a filename for an unsupported family.
 * Dynamic characters keep the canonical animation resource vocabulary; static
 * families use an explicit Original/... atlas path independent of legacy names. */
export function resolveOriginalVisualArt(rawId: number, options: OriginalVisualArtOptions): ResolvedOriginalVisualArt {
  if (!Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff)
    throw new OriginalVisualArtError(rawId, 'Identifier must be UINT32')
  const fail = (detail: string): never => {
    throw new OriginalVisualArtError(rawId, detail)
  }
  if (!options || !options.mes || typeof options.mes.get !== 'function')
    return fail('Explicit source MES tables are required')
  const type = rawId >>> 28
  const mesEvidence: { path: string; key: number }[] = []
  const table = (path: string): ReadonlyMap<number, string> => {
    const value = options.mes.get(path)
    if (!value || typeof value.get !== 'function' || typeof value.entries !== 'function' || value.size > 65536)
      return fail(`Missing/invalid source MES ${path}`)
    return value
  }
  const lookup = (path: string, key: number): string => {
    const value = table(path).get(key)
    if (typeof value !== 'string' || !value.length || value.length > 4096 || /[\x00-\x1f\x7f]/.test(value))
      return fail(`Missing/invalid source MES ${path} key ${key}`)
    mesEvidence.push({ path, key })
    return value
  }
  const rows = (path: string, below = Infinity): readonly (readonly [number, string])[] => {
    const result = [...table(path).entries()].filter(([key]) => key < below).sort((a, b) => a[0] - b[0])
    if (
      !result.length ||
      result[0]![0] !== 0 ||
      result.some(([key, value]) => !Number.isSafeInteger(key) || key < 0 || typeof value !== 'string')
    )
      return fail(`Source MES ${path} requires ordered entries beginning at zero`)
    return result
  }
  const sourcePath = (family: string, name: string, extensionRequired: boolean): string => {
    const normalized = name.replaceAll('\\', '/')
    if (
      !normalized ||
      normalized !== normalized.trim() ||
      normalized.length > 900 ||
      /[:\x00-\x1f\x7f]/.test(normalized) ||
      normalized.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim())
    )
      return fail('Invalid source artwork filename')
    if (extensionRequired && !/\.art$/i.test(normalized)) return fail('Source artwork filename requires .art extension')
    return `art/${family}/${normalized}${extensionRequired ? '' : '.art'}`
  }
  if (type === 2 || type === 12 || type === 13) {
    if (!(options.missingArt instanceof Uint8Array)) return fail('Dynamic artwork requires source art/missing.dat')
    if (type === 2) {
      const candidate = decodeCritterArtId(rawId),
        index = candidate.normalization.missingArtIndex
      const missingArtMask = parseCritterMissingArtMask(options.missingArt, index >>> 1, index & 1)
      const decoded = decodeCritterArtId(rawId, { missingArtMask })
      return freeze({
        sourceEntry: decoded.sourceEntry,
        resourcePath: decoded.resourcePath,
        visual: freeze({ ...decoded.visual }),
        provenance: freeze({
          rawId,
          type,
          fields: freeze({ ...decoded.fields }),
          resolvedFields: freeze({ ...decoded.resolvedFields }),
          normalization: freeze({ ...decoded.normalization, changes: freeze([...decoded.normalization.changes]) }),
          missingArtMask,
          dynamic: true,
        }),
      })
    }
    if (type === 13) {
      const number = (rawId >>> 20) & 255,
        nameRows = rows('art/unique_npc/unique_npc.mes')
      if (
        nameRows.length > UNIQUE_NPC_NAMES.length ||
        nameRows.some(([key], index) => key !== index) ||
        !nameRows[number]
      )
        return fail('Unique NPC requires a complete contiguous supported name table')
      const code = lookup('art/unique_npc/unique_npc.mes', number)
      if (!/^[a-z0-9_-]{1,32}$/i.test(code)) return fail('Invalid Unique NPC source filename code')
      // Supplied missing.dat lays out count fingerprint +10Critter +32Monster
      // masks, then exactly one mask per Unique NPC MES entry. Validate every
      // known prefix/tail entry before interpreting this source-specific tail.
      parseMonsterMissingArtMask(options.missingArt, 0)
      if (options.missingArt.byteLength !== 172 + nameRows.length * 4)
        return fail('Unique NPC missing.dat tail differs from the declared name-table count')
      const data = new DataView(options.missingArt.buffer, options.missingArt.byteOffset, options.missingArt.byteLength)
      for (let index = 0; index < nameRows.length; index++)
        if (data.getUint32(172 + index * 4, true) > 0x7ffff) return fail('Unknown Unique NPC missing-art mask bits')
      const missingArtMask = data.getUint32(172 + number * 4, true)
      // Unique NPC and Monster use identical weapon/animation/shield fallback
      // machinery. Reuse that checked kernel with neutral species/armor; the
      // temporary identity is internal and never emitted as Monster artwork.
      const kernelId = (0xc0000000 | (rawId & 0xfffff)) >>> 0
      const normalized = decodeMonsterArtId(kernelId, { sourceNames: Array(32).fill('kernel'), missingArtMask })
      const { shield, weapon, animation } = normalized.resolvedFields
      const filenameWeapon = weapon === 7 && shield === 1 ? 3 : weapon
      const sourceEntry = `art/unique_npc/${code}/${code}${shield ? 's' : 'x'}${WEAPON_CODES[filenameWeapon]}${String.fromCharCode(97 + animation)}.ART`
      const visual = freeze({
        type: 'UniqueNpc',
        artIdentityVersion: 1,
        name: UNIQUE_NPC_NAMES[number],
        shield: normalized.visual.shield,
        weapon: normalized.visual.weapon,
        animation: normalized.visual.animation,
        stage: normalized.visual.stage,
        frame: normalized.visual.frame,
        variant: normalized.visual.variant,
      })
      const changes = normalized.normalization.changes
        .filter(change => change !== 'explode-filename-no-armor')
        .map(change => (change === 'explode-clears-armor-shield-weapon' ? 'explode-clears-shield-weapon' : change))
      return freeze({
        sourceEntry,
        resourcePath: ['UniqueNpc', visual.name, visual.shield, visual.weapon, visual.animation].join('/'),
        visual,
        provenance: freeze({
          rawId,
          type,
          fields: freeze({
            number,
            shield: (rawId >>> 19) & 1,
            weapon: rawId & 15,
            animation: (rawId >>> 6) & 31,
            rotation: (rawId >>> 11) & 7,
            frame: (rawId >>> 14) & 31,
            palette: (rawId >>> 4) & 3,
          }),
          resolvedFields: freeze({ number, shield, weapon, animation }),
          normalization: freeze({ missingArt: 'provided-mask', missingArtIndex: number, changes: freeze(changes) }),
          missingArtMask,
          mes: freeze(mesEvidence.map(row => freeze(row))),
          dynamic: true,
        }),
      })
    }
    const names = options.monsterNames ?? Array.from({ length: 32 }, (_, key) => lookup('art/monster/monster.mes', key))
    const missingArtMask = parseMonsterMissingArtMask(options.missingArt, (rawId >>> 23) & 31)
    const decoded = decodeMonsterArtId(rawId, { sourceNames: names, missingArtMask })
    return freeze({
      sourceEntry: decoded.sourceEntry,
      resourcePath: decoded.resourcePath,
      visual: freeze({ ...decoded.visual }),
      provenance: freeze({
        rawId,
        type,
        fields: freeze({ ...decoded.fields }),
        resolvedFields: freeze({ ...decoded.resolvedFields }),
        normalization: freeze({ ...decoded.normalization, changes: freeze([...decoded.normalization.changes]) }),
        missingArtMask,
        mes: freeze(mesEvidence.map(row => freeze(row))),
        dynamic: true,
      }),
    })
  }
  const typeName = TYPE_NAMES[type]
  if (!typeName) return fail(`Unsupported family ${type}; ground Tile/Facade uses OriginalGroundArt`)
  const number = (rawId >>> 19) & 511,
    palette = type === 9 ? 0 : (rawId >>> 4) & 3
  const rotation = type === 9 ? (rawId >>> 9) & 7 : type === 6 || type === 10 ? 0 : (rawId >>> 11) & 7
  const frame = type === 1 || type === 6 ? 0 : type === 9 ? (rawId >>> 12) & 127 : (rawId >>> 14) & 31
  const flags = type === 1 || type === 3 || type === 10 ? rawId & 15 : 0
  let sourceEntry: string
  let fields: Record<string, unknown> = { number, rotation, frame, palette, flags }
  if (type === 1) {
    const structureIndex = (rawId >>> 20) & 255,
      structureRows = rows('art/wall/structure.mes', 1000),
      structureRow = structureRows[structureIndex]
    if (!structureRow) return fail(`Missing wall structure ordinal ${structureIndex}`)
    const [structureKey] = structureRow,
      tokens = lookup('art/wall/structure.mes', structureKey).trim().split(/ +/)
    if (tokens.length < 2 || !tokens.slice(0, 2).every(token => /^[a-z0-9_-]{3}(?:[+-]?\d+)?$/i.test(token)))
      return fail('Wall structure requires verified three-character interior/exterior codes')
    const side = rotation >>> 1,
      selectedSide = side === 0 || side === 3 ? 'interior' : 'exterior',
      requestedPrefix = tokens[selectedSide === 'interior' ? 0 : 1]!.slice(0, 3)
    const wallNames = rows('art/wall/wallname.mes'),
      matches = wallNames.filter(([, value]) => value.slice(0, 3).toLowerCase() === requestedPrefix.toLowerCase())
    if (matches.length !== 1) return fail('Missing/ambiguous wall material prefix')
    const material = lookup('art/wall/wallname.mes', matches[0]![0]).slice(0, 3)
    let piece = (rawId >>> 14) & 63,
      damage = rawId & 0x480
    if (piece >= WALL_PIECES.length) return fail(`Unsupported wall piece ${piece}`)
    if ([2, 3, 6, 7].includes(rotation)) damage = (damage & 0x400 ? 0x80 : 0) | (damage & 0x80 ? 0x400 : 0)
    if (damage & 0x400) {
      damage = 0x400
      if (piece === 7) piece = 0
    } else if (damage & 0x80) {
      damage = 0x80
      if (piece === 8) piece = 0
    }
    // Supplied EXE 0x4ECFD8 includes piece1; supplemental a_name.c differs.
    const damageIndex = damage & 0x400 ? 1 : damage & 0x80 ? (piece >= 1 && piece <= 6 ? 1 : 2) : 0
    const variation = (rawId >>> 8) & 3
    sourceEntry = sourcePath('wall', `${material}${WALL_PIECES[piece]}${WALL_DAMAGE[damageIndex]}${variation}`, false)
    fields = {
      ...fields,
      number: structureIndex,
      structureIndex,
      structureKey,
      selectedSide,
      material,
      originalPiece: (rawId >>> 14) & 63,
      piece,
      originalDamage: rawId & 0x480,
      damage,
      variation,
    }
  } else if (type === 3) {
    // Original enum Window0 / Door1; only Window adds1001 to the MES key.
    const portalType = (rawId >>> 10) & 1,
      key = number + (portalType === 0 ? 1001 : 0)
    let name = lookup('art/portal/portal.mes', key).split(' ')[0]!
    if (rawId & 0x200) {
      if (name.length < 7) return fail('Damaged portal filename is too short')
      name = name.slice(0, name.length - 6) + 'D' + name.slice(name.length - 5)
    }
    sourceEntry = sourcePath('portal', name, true)
    fields = { ...fields, portalType, key, damaged: Boolean(rawId & 0x200) }
  } else if (type === 4 || type === 7) {
    const subtype = (rawId >>> 6) & 31,
      key = 1000 * subtype + number,
      family = type === 4 ? 'scenery' : 'container'
    sourceEntry = sourcePath(family, lookup(`art/${family}/${family}.mes`, key), true)
    fields = { ...fields, subtype, key }
  } else if (type === 6) {
    const itemNumber = (rawId >>> 17) & 2047,
      subtype = (rawId >>> 6) & 15,
      itemType = rawId & 15,
      coverage = (rawId >>> 14) & 7,
      disposition = (rawId >>> 12) & 3
    let key = itemNumber + 20 * (subtype + 50 * itemType)
    if (itemType === 2 && coverage !== 0) key += 20 * (5 * coverage + 10)
    const path = `art/item/${ITEM_TABLES[disposition]}.mes`
    sourceEntry = sourcePath('item', lookup(path, key), true)
    fields = {
      ...fields,
      number: itemNumber,
      subtype,
      itemType,
      coverage,
      disposition,
      key,
      damaged: Boolean(rawId & 0x800),
      destroyed: Boolean(rawId & 0x400),
    }
  } else if (type === 9) {
    const specialSides = Boolean(rawId & 1),
      sideIndex = specialSides ? ((rawId >>> 4) & 31) >>> 3 : 0
    const name = lookup('art/light/light.mes', number)
    sourceEntry = sourcePath('light', name + (specialSides ? `_s${sideIndex}` : ''), false)
    fields = { ...fields, specialSides, sideIndex, directionalIndex: specialSides ? (rawId >>> 4) & 31 : rotation }
  } else {
    const roofRow = rows('art/roof/roofname.mes')[number]
    if (!roofRow) return fail(`Missing roof name ordinal ${number}`)
    sourceEntry = sourcePath('roof', lookup('art/roof/roofname.mes', roofRow[0]), false)
    fields = {
      ...fields,
      piece: frame + (flags & 1 ? 9 : 0),
      fill: Boolean(rawId & 0x2000),
      fade: Boolean(rawId & 0x1000),
      nameKey: roofRow[0],
    }
  }
  const resourcePath = `Original/${sourceEntry.slice(4, -4)}`
  const visual = freeze({
    type: typeName,
    artIdentityVersion: 1,
    resourcePath,
    frame,
    stage: CRITTER_ART_DIRECTIONS[rotation],
    rotation,
    palette,
    variant: palette,
    flipped: Boolean(flags & 1),
    originalFlags: flags,
    rawId,
  })
  return freeze({
    sourceEntry,
    resourcePath,
    visual,
    provenance: freeze({
      rawId,
      type,
      fields: freeze(fields),
      mes: freeze(mesEvidence.map(row => freeze(row))),
      dynamic: false,
      scope:
        'Source identity and presentation selectors; caller must verify actual ART payload, frame, rotation and palette availability',
    }),
  })
}

/** Second pass after decoding the actual source ART. Original animation data /
 * video buffer code selects palette0 when the requested slot is absent and
 * shares rotation0 for single-rotation ART. Wall/Portal video buffers normalize
 * odd rotations through rotation_set first. Requested values stay in evidence.
 * Dynamic visuals retain requested direction/palette for later animation loads;
 * their atlas Meta must declare the same verified paletteFallback:'zero'. */
export function applyOriginalVisualArtPresentation(
  resolved: ResolvedOriginalVisualArt,
  source: OriginalVisualArtSourceInfo,
): ResolvedOriginalVisualArt {
  const rawId = resolved.provenance.rawId
  if (typeof rawId !== 'number' || !Number.isSafeInteger(rawId) || rawId < 0 || rawId > 0xffffffff)
    throw new Error('Original visual presentation requires a resolved raw identity')
  const fail = (message: string): never => {
    throw new OriginalVisualArtError(rawId, message)
  }
  if (
    !source ||
    !Number.isSafeInteger(source.sourceFlags) ||
    source.sourceFlags < 0 ||
    source.sourceFlags > 0x3f ||
    ![1, 8].includes(source.storedRotations) ||
    (source.sourceFlags & 1 ? 1 : 8) !== source.storedRotations ||
    !Number.isSafeInteger(source.framesPerRotation) ||
    source.framesPerRotation < 1 ||
    source.framesPerRotation > 4096 ||
    !Array.isArray(source.paletteSlots) ||
    !source.paletteSlots.length ||
    source.paletteSlots.length > 4 ||
    source.paletteSlots.some(slot => !Number.isInteger(slot) || slot < 0 || slot > 3) ||
    new Set(source.paletteSlots).size !== source.paletteSlots.length ||
    (source.sourceSha256 !== undefined && !/^[0-9a-f]{64}$/.test(source.sourceSha256))
  )
    return fail('Invalid decoded source ART metadata')
  const type = rawId >>> 28,
    dynamic = type === 2 || type === 12 || type === 13
  const requestedRotation = type === 9 ? (rawId >>> 9) & 7 : type === 6 || type === 10 ? 0 : (rawId >>> 11) & 7
  const requestedPalette = type === 9 ? 0 : (rawId >>> 4) & 3
  const requestedFlags = type === 1 || type === 3 || type === 10 ? rawId & 15 : 0
  let normalizedRotation = requestedRotation,
    normalizedPalette = requestedPalette,
    normalizedFlags = requestedFlags
  const changes: string[] = []
  if ((type === 1 || type === 3) && normalizedRotation & 1) {
    normalizedRotation--
    const cardinal = normalizedRotation >>> 1
    normalizedFlags = cardinal === 1 || cardinal === 3 ? 1 : 0
    normalizedPalette = normalizedFlags
    changes.push('wall-portal-odd-rotation-uses-previous-even-and-cardinal-flags-palette')
  }
  const physicalRotation = source.storedRotations === 1 ? 0 : normalizedRotation
  if (physicalRotation !== normalizedRotation) changes.push('single-rotation-art-uses-source-rotation-zero')
  const physicalPalette = source.paletteSlots.includes(normalizedPalette) ? normalizedPalette : 0
  if (!source.paletteSlots.includes(physicalPalette))
    return fail('Requested palette is absent and source palette0 is unavailable')
  if (physicalPalette !== normalizedPalette) changes.push('absent-source-palette-uses-source-slot-zero')
  const frame = resolved.visual.frame
  if (typeof frame !== 'number' || !Number.isSafeInteger(frame) || frame < 0 || frame >= source.framesPerRotation)
    return fail('Requested frame is outside actual source ART')
  const visual = freeze(
    dynamic
      ? { ...resolved.visual }
      : {
          ...resolved.visual,
          stage: CRITTER_ART_DIRECTIONS[physicalRotation],
          rotation: physicalRotation,
          palette: physicalPalette,
          variant: physicalPalette,
          flipped: Boolean(normalizedFlags & 1),
        },
  )
  return freeze({
    ...resolved,
    visual,
    provenance: freeze({
      ...resolved.provenance,
      presentation: freeze({
        requestedRotation,
        requestedPalette,
        requestedFlags,
        normalizedRotation,
        normalizedPalette,
        normalizedFlags,
        physicalRotation,
        physicalPalette,
        frame,
        changes: freeze(changes),
        dynamicSelectionPolicy: dynamic
          ? 'Retain requested direction/palette; source-stage and palette0 alias are resolved per loaded animation metadata'
          : 'Explicit physical source selection',
      }),
      sourceArt: freeze({ ...source, paletteSlots: freeze([...source.paletteSlots]) }),
    }),
  })
}
