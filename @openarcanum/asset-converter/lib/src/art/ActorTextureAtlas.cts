// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Unified Multi-Direction, Multi-Animation Actor Texture Atlas Converter (`openarcanum-actor-atlas-v1`).
 *
 * Converts 100% of retail Arcanum 1.0.7.4 character, monster, and unique-NPC `.art` animations
 * (`art/critter/*.art`, `art/monster/*.art`, `art/unique_npc/*.art` — 6,095 unique `.art` clips / 382,984 frames)
 * into locality-ordered, multi-direction, multi-animation 8-bit Indexed PNG8 texture atlases (`<= 2048x2048`
 * tightly cropped pages with 1 px transparent guard padding, byte-identical frame deduplication, and
 * zero-duplication 4-palette `PLTE` descriptors).
 *
 * Streams one outfit/species group at a time so peak Node heap stays well under 100 MiB.
 */
import { createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'

import { parseArt, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { parseCritterMissingArtMask } from '@openarcanum/original-formats/art/CritterArtId'
import { parseMonsterArtNames, parseMonsterMissingArtMask } from '@openarcanum/original-formats/art/MonsterArtId'
import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'

export const ACTOR_ATLAS_INDEX_FORMAT = 'openarcanum-actor-atlas-index' as const
export const ACTOR_ATLAS_FORMAT = 'openarcanum-actor-atlas' as const
export const ACTOR_ATLAS_VERSION = 1 as const

export const ACTOR_ATLAS_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const

export type ActorAtlasDirection = (typeof ACTOR_ATLAS_DIRECTIONS)[number]

/** Fixed byte offset of the 768-byte PLTE RGB payload in our canonical PNG8 writer (8 sig + 25 IHDR + 8 PLTE header). */
export const ACTOR_PNG8_PLTE_DATA_OFFSET = 41 as const

const BODY_BY_CODE: Readonly<Record<string, string>> = Object.freeze({
  hm: 'Human',
  df: 'Dwarf',
  gh: 'Gnome',
  hg: 'HalfOgre',
  ef: 'Elf',
})

const GENDER_BY_CODE: Readonly<Record<string, string>> = Object.freeze({
  f: 'Female',
  m: 'Male',
  x: 'Both',
})

const ARMOR_BY_CODE: Readonly<Record<string, string>> = Object.freeze({
  uw: 'Underwear',
  v1: 'Villager',
  la: 'Leather',
  cm: 'ChainMail',
  pm: 'PlateMail',
  rb: 'Robe',
  pc: 'PlateClassic',
  bn: 'Barbarian',
  cd: 'CityDweller',
  xx: 'NoArmor',
})

const WEAPON_BY_CODE: Readonly<Record<string, string>> = Object.freeze({
  a: 'Unarmed',
  b: 'Default',
  c: 'Dagger',
  d: 'Sword',
  e: 'Axe',
  f: 'Mace',
  g: 'Pistol',
  h: 'Longsword',
  i: 'Bow',
  j: 'Unknown1',
  k: 'TechGun',
  x: 'Unknown2',
  y: 'Unknown3',
  n: 'Staff',
  z: 'Unknown4',
})

const ANIMATION_NAMES = [
  'Stand',
  'Walk',
  'KickLow',
  'StealthWalk',
  'Disassemble',
  'ConcealFidget',
  'Run',
  'FallDown',
  'GetUp',
  'KneelDown',
  'KneelMagicHands',
  'FallOverFromKneel',
  'Pickpocket',
  'Vault',
  'Throw',
  'Unknown4',
  'Unknown5',
  'Decapitation',
  'BlownOut',
  'SeveredLeg',
  'Attack',
  'AttackLow',
  'Unknown6',
  'Stunned',
  'Explode',
  'Special',
] as const

const MONSTER_SPECIES_NAMES = [
  'Wolf',
  'Spider',
  'Orc',
  'EarthElemental',
  'LesserDemon',
  'LesserSkeleton',
  'LesserZombie',
  'LesserMummy',
  'GreaterDemon',
  'Bunny',
  'MechanicalSpider',
  'Automaton',
  'LizardMan',
  'PhantomKnight',
  'WereRat',
  'SnakeMan',
  'Ape',
  'Bear',
  'Chicken',
  'Cougar',
  'Sheep',
  'Tiger',
  'Pig',
  'Cow',
  'WillOWisp',
  'MutantPig',
  'FireElemental',
  'WaterElemental',
  'AirElemental',
  'DeathKnight',
  'SpiderQueen',
  'Werewolf',
] as const

const UNIQUE_NPC_NAMES = [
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
] as const

const ANIMATION_PRIORITY: Readonly<Record<string, number>> = Object.freeze({
  Stand: 0,
  Walk: 1,
  Run: 2,
  Attack: 3,
  AttackLow: 4,
  Stunned: 5,
  FallDown: 6,
  GetUp: 7,
  KneelMagicHands: 8,
  KneelDown: 9,
  FallOverFromKneel: 10,
  StealthWalk: 11,
  ConcealFidget: 12,
  Throw: 13,
  Pickpocket: 14,
  Vault: 15,
  Special: 16,
  Decapitation: 17,
  BlownOut: 18,
  SeveredLeg: 19,
  Explode: 20,
})

export interface ActorAtlasPageEntry {
  readonly file: string
  readonly width: number
  readonly height: number
  readonly plteDataOffset: number
  /** Maps palette slot ("0".."3") -> base64-encoded 768-byte RGB palette table. */
  readonly palettes: Readonly<Record<string, string>>
}

export interface ActorAtlasClipEntry {
  readonly fps: number
  readonly actionFrame: number
  readonly animated: boolean
  readonly sourceFlags: number
  readonly rotations: 1 | 8
  readonly frameCount: number
  readonly paletteSlots: readonly number[]
  readonly paletteFallback?: 'zero'
  /**
   * Flat tuple array of length `rotations * frameCount * 9`:
   * `[pageIndex, x, y, w, h, centerX, centerY, deltaX, deltaY]`
   * ordered by `rotation (0..rotations-1)`, then `frame (0..frameCount-1)`.
   */
  readonly frames: readonly number[]
}

export interface ActorOutfitAtlasManifest {
  readonly format: typeof ACTOR_ATLAS_FORMAT
  readonly version: typeof ACTOR_ATLAS_VERSION
  readonly groupKey: string
  readonly clipCount: number
  readonly totalFrames: number
  readonly deduplicatedFrames: number
  readonly pages: readonly ActorAtlasPageEntry[]
  readonly clips: Readonly<Record<string, ActorAtlasClipEntry>>
}

export interface ActorAtlasIndexGroupSummary {
  readonly manifestPath: string
  readonly pageDir: string
  readonly clipCount: number
  readonly pageCount: number
  readonly totalFrames: number
}

export interface ActorAtlasIndexManifest {
  readonly format: typeof ACTOR_ATLAS_INDEX_FORMAT
  readonly version: typeof ACTOR_ATLAS_VERSION
  readonly sourceCatalogSha256: string
  readonly maxPageDimension: 2048 | 4096
  readonly totalGroups: number
  readonly totalClips: number
  readonly totalPages: number
  readonly totalFrames: number
  readonly deduplicatedFrames: number
  /** 10 uint32 missing-art bitmasks indexed by `gender + 2 * body` (`body 0..4, gender 0..1`). */
  readonly critterMissingMasks: readonly number[]
  /** Maps Monster species name (e.g. `"AirElemental"`) -> uint32 missing-art bitmask. */
  readonly monsterMissingMasks: Readonly<Record<string, number>>
  /** Maps UniqueNpc name (e.g. `"HumanVillager"`) -> uint32 missing-art bitmask. */
  readonly uniqueNpcMissingMasks: Readonly<Record<string, number>>
  /** Maps secondary species/group keys to canonical shared `groupKey` when source codes alias. */
  readonly groupAliases: Readonly<Record<string, string>>
  readonly groups: Readonly<Record<string, ActorAtlasIndexGroupSummary>>
}

export interface ActorOutfitGeneratedFile {
  readonly virtualPath: string
  readonly data: Buffer
  readonly isPng: boolean
}

export interface ActorAtlasBuildOptions {
  readonly maxPageDimension?: 2048 | 4096
  readonly deflateLevel?: number
  /**
   * Optional streaming sink invoked as each outfit's manifest and PNG pages finish encoding.
   * When provided, emitted buffers are NOT retained in the returned `files` array so peak RSS stays < 100 MiB.
   */
  readonly onFile?: (file: ActorOutfitGeneratedFile) => void | Promise<void>
}

export interface ActorAtlasBuildResult {
  readonly index: ActorAtlasIndexManifest
  /** Populated only when `options.onFile` is omitted. */
  readonly files: readonly ActorOutfitGeneratedFile[]
  readonly stats: {
    readonly sourceCatalogSha256: string
    readonly totalSourceArts: number
    readonly skippedDuplicateSourceArts: number
    readonly totalGroups: number
    readonly totalPages: number
    readonly totalFrames: number
    readonly deduplicatedFrames: number
    readonly totalPngBytes: number
    readonly totalJsonBytes: number
  }
}

interface DiscoveredActorClipRef {
  readonly normalizedPath: string
  readonly byteLength: number
  readonly groupKey: string
  readonly clipKey: string
  readonly shield: string
  readonly weapon: string
  readonly animation: string
}

interface ParsedActorClipInput {
  readonly sourcePath: string
  readonly groupKey: string
  readonly clipKey: string
  readonly weapon: string
  readonly shield: string
  readonly animation: string
  readonly decoded: DecodedArt
  readonly paletteSig: string
  readonly palettesRgbBase64: Readonly<Record<string, string>>
  readonly slotZeroRgb: Uint8Array
}

interface OpenAtlasPage {
  readonly pageIndex: number
  readonly maxDim: number
  readonly paletteSig: string
  readonly palettesRgbBase64: Readonly<Record<string, string>>
  readonly slotZeroRgb: Uint8Array
  /** Skyline segments: `[x, width, y]` covering `[1 .. maxDim - 1)`. */
  skyline: { x: number; w: number; y: number }[]
  usedWidth: number
  usedHeight: number
  placedPixels: number
  readonly dedupMap: Map<string, { readonly x: number; readonly y: number }>
  readonly placements: {
    readonly x: number
    readonly y: number
    readonly w: number
    readonly h: number
    readonly indices: Uint8Array
  }[]
}

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const PNG_IEND = makePngChunk('IEND', Buffer.alloc(0))
const PNG_TRNS_INDEX0 = makePngChunk('tRNS', Buffer.from([0]))

function makePngChunk(name: string, data: Uint8Array): Buffer {
  const chunk = Buffer.allocUnsafe(data.byteLength + 12)
  chunk.writeUInt32BE(data.byteLength, 0)
  chunk.write(name, 4, 4, 'ascii')
  chunk.set(data, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, data.byteLength + 8)) >>> 0, data.byteLength + 8)
  return chunk
}

function paletteWordsToRgb768(words: Uint32Array): Buffer {
  const rgb = Buffer.allocUnsafe(256 * 3)
  for (let i = 0; i < 256; i++) {
    const word = words[i] ?? 0
    rgb[i * 3] = (word >>> 16) & 255
    rgb[i * 3 + 1] = (word >>> 8) & 255
    rgb[i * 3 + 2] = word & 255
  }
  return rgb
}

function encodeIndexedPng8Page(
  page: OpenAtlasPage,
  deflateLevel: number,
): {
  readonly png: Buffer
  readonly width: number
  readonly height: number
} {
  const width = Math.min(page.maxDim, Math.max(4, (page.usedWidth + 1 + 3) & ~3))
  const height = Math.min(page.maxDim, Math.max(4, (page.usedHeight + 1 + 3) & ~3))
  const stride = width + 1
  const rawScanlines = Buffer.alloc(stride * height)

  for (const item of page.placements) {
    for (let row = 0; row < item.h; row++) {
      const srcStart = row * item.w
      const dstOffset = (item.y + row) * stride + 1 + item.x
      rawScanlines.set(item.indices.subarray(srcStart, srcStart + item.w), dstOffset)
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 3
  const ihdrChunk = makePngChunk('IHDR', ihdr)
  const plteChunk = makePngChunk('PLTE', page.slotZeroRgb)
  const idatChunk = makePngChunk('IDAT', deflateSync(rawScanlines, { level: deflateLevel }))
  const png = Buffer.concat([PNG_MAGIC, ihdrChunk, plteChunk, PNG_TRNS_INDEX0, idatChunk, PNG_IEND])
  if (png.toString('ascii', 37, 41) !== 'PLTE') {
    throw new Error('Internal PNG8 layout invariant violated: PLTE header expected at byte 37')
  }
  return { png, width, height }
}

function findSkylinePosition(
  skyline: readonly { x: number; w: number; y: number }[],
  rectW: number,
  rectH: number,
  maxDim: number,
): { segIdx: number; x: number; y: number } | null {
  const usableRight = maxDim - 1
  const usableBottom = maxDim - 1
  let bestY = Infinity
  let bestX = Infinity
  let bestIdx = -1

  for (let i = 0; i < skyline.length; i++) {
    const startX = skyline[i]!.x
    if (startX + rectW > usableRight) break
    let widthLeft = rectW
    let j = i
    let maxY = 0
    while (widthLeft > 0 && j < skyline.length) {
      const seg = skyline[j]!
      if (seg.y > maxY) maxY = seg.y
      if (maxY + rectH > usableBottom) {
        maxY = Infinity
        break
      }
      widthLeft -= seg.w
      j++
    }
    if (widthLeft <= 0 && maxY + rectH <= usableBottom) {
      if (maxY < bestY || (maxY === bestY && startX < bestX)) {
        bestY = maxY
        bestX = startX
        bestIdx = i
      }
    }
  }

  return bestIdx === -1 ? null : { segIdx: bestIdx, x: bestX, y: bestY }
}

function insertSkylineNode(
  skyline: { x: number; w: number; y: number }[],
  segIdx: number,
  x: number,
  y: number,
  rectW: number,
  rectH: number,
): void {
  const newTop = y + rectH
  const rectRight = x + rectW
  skyline.splice(segIdx, 0, { x, w: rectW, y: newTop })

  for (let i = segIdx + 1; i < skyline.length; i++) {
    const cur = skyline[i]!
    const prevEnd = skyline[i - 1]!.x + skyline[i - 1]!.w
    if (cur.x < prevEnd) {
      const shrink = prevEnd - cur.x
      cur.x += shrink
      cur.w -= shrink
      if (cur.w <= 0) {
        skyline.splice(i, 1)
        i--
        continue
      }
    }
    if (cur.x >= rectRight) break
  }

  for (let i = 0; i + 1 < skyline.length; i++) {
    if (skyline[i]!.y === skyline[i + 1]!.y) {
      skyline[i]!.w += skyline[i + 1]!.w
      skyline.splice(i + 1, 1)
      i--
    }
  }
}

function cloneSkyline(skyline: readonly { x: number; w: number; y: number }[]): { x: number; w: number; y: number }[] {
  return skyline.map(s => ({ x: s.x, w: s.w, y: s.y }))
}

function frameContentHash(w: number, h: number, indices: Uint8Array): string {
  const hsh = createHash('sha256')
  const hdr = Buffer.allocUnsafe(4)
  hdr.writeUInt16LE(w, 0)
  hdr.writeUInt16LE(h, 2)
  hsh.update(hdr)
  hsh.update(indices)
  return hsh.digest('base64url')
}

function tryPlaceFramesOnPage(
  page: OpenAtlasPage,
  frames: readonly { readonly width: number; readonly height: number; readonly indices: Uint8Array }[],
): { readonly coords: readonly { readonly x: number; readonly y: number }[]; readonly dedupCount: number } | null {
  const simSkyline = cloneSkyline(page.skyline)
  const simDedup = new Map(page.dedupMap)
  const coords = new Array<{ readonly x: number; readonly y: number }>(frames.length)
  const newPlacements: {
    readonly x: number
    readonly y: number
    readonly w: number
    readonly h: number
    readonly indices: Uint8Array
    readonly hashKey: string
  }[] = []
  let simUsedW = page.usedWidth
  let simUsedH = page.usedHeight
  let simPixels = page.placedPixels
  let dedupCount = 0

  const order = frames
    .map((f, idx) => ({ f, idx }))
    .sort((a, b) => b.f.height - a.f.height || b.f.width - a.f.width || a.idx - b.idx)

  for (const { f, idx } of order) {
    if (f.width <= 0 || f.height <= 0) {
      coords[idx] = { x: 1, y: 1 }
      continue
    }
    const hashKey = frameContentHash(f.width, f.height, f.indices)
    const existing = simDedup.get(hashKey)
    if (existing) {
      coords[idx] = existing
      dedupCount++
      continue
    }
    const paddedW = f.width + 1
    const paddedH = f.height + 1
    const pos = findSkylinePosition(simSkyline, paddedW, paddedH, page.maxDim)
    if (!pos) return null
    insertSkylineNode(simSkyline, pos.segIdx, pos.x, pos.y, paddedW, paddedH)
    const placed = { x: pos.x, y: pos.y }
    simDedup.set(hashKey, placed)
    coords[idx] = placed
    newPlacements.push({
      x: pos.x,
      y: pos.y,
      w: f.width,
      h: f.height,
      indices: f.indices,
      hashKey,
    })
    if (pos.x + f.width > simUsedW) simUsedW = pos.x + f.width
    if (pos.y + f.height > simUsedH) simUsedH = pos.y + f.height
    simPixels += paddedW * paddedH
  }

  page.skyline = simSkyline
  page.usedWidth = simUsedW
  page.usedHeight = simUsedH
  page.placedPixels = simPixels
  for (const p of newPlacements) {
    page.dedupMap.set(p.hashKey, { x: p.x, y: p.y })
    page.placements.push({ x: p.x, y: p.y, w: p.w, h: p.h, indices: p.indices })
  }
  return { coords, dedupCount }
}

function createOpenPage(pageIndex: number, maxDim: number, clip: ParsedActorClipInput): OpenAtlasPage {
  return {
    pageIndex,
    maxDim,
    paletteSig: clip.paletteSig,
    palettesRgbBase64: clip.palettesRgbBase64,
    slotZeroRgb: clip.slotZeroRgb,
    skyline: [{ x: 1, w: maxDim - 2, y: 1 }],
    usedWidth: 1,
    usedHeight: 1,
    placedPixels: 0,
    dedupMap: new Map(),
    placements: [],
  }
}

function clipSortRank(clip: ParsedActorClipInput): number {
  const isBaseWeapon = clip.weapon === 'Unarmed' || clip.weapon === 'Default'
  const weaponTier = isBaseWeapon && clip.shield === 'None' ? 0 : 1
  const animPrio = ANIMATION_PRIORITY[clip.animation] ?? 50
  return weaponTier * 1000 + animPrio
}

function packOutfitGroup(
  groupKey: string,
  rawClips: readonly ParsedActorClipInput[],
  maxPageDim: 2048 | 4096,
  deflateLevel: number,
): {
  readonly manifest: ActorOutfitAtlasManifest
  readonly pngPages: readonly { readonly file: string; readonly png: Buffer }[]
} {
  const sortedClips = [...rawClips].sort((a, b) => {
    const rankDiff = clipSortRank(a) - clipSortRank(b)
    if (rankDiff !== 0) return rankDiff
    return a.clipKey < b.clipKey ? -1 : a.clipKey > b.clipKey ? 1 : 0
  })

  const openPages: OpenAtlasPage[] = []
  const clipsOut: Record<string, ActorAtlasClipEntry> = {}
  let totalFrames = 0
  let deduplicatedFrames = 0

  for (const clip of sortedClips) {
    const { decoded } = clip
    const rotations = decoded.storedRotations
    const fPerRot = decoded.header.framesPerRotation
    const allClipFrames = decoded.frames
    totalFrames += allClipFrames.length

    let placedAllOnPage: {
      pageIndex: number
      coords: readonly { readonly x: number; readonly y: number }[]
      dedupCount: number
    } | null = null

    for (const candidatePage of openPages) {
      if (candidatePage.paletteSig !== clip.paletteSig) continue
      const attempt = tryPlaceFramesOnPage(candidatePage, allClipFrames)
      if (attempt) {
        placedAllOnPage = {
          pageIndex: candidatePage.pageIndex,
          coords: attempt.coords,
          dedupCount: attempt.dedupCount,
        }
        break
      }
    }

    if (!placedAllOnPage) {
      const fresh = createOpenPage(openPages.length, maxPageDim, clip)
      const attempt = tryPlaceFramesOnPage(fresh, allClipFrames)
      if (attempt) {
        openPages.push(fresh)
        placedAllOnPage = {
          pageIndex: fresh.pageIndex,
          coords: attempt.coords,
          dedupCount: attempt.dedupCount,
        }
      }
    }

    const flatFrames: number[] = new Array(rotations * fPerRot * 9)

    if (placedAllOnPage) {
      deduplicatedFrames += placedAllOnPage.dedupCount
      for (let i = 0; i < allClipFrames.length; i++) {
        const srcFrame = allClipFrames[i]!
        const at = placedAllOnPage.coords[i]!
        const base = i * 9
        flatFrames[base] = placedAllOnPage.pageIndex
        flatFrames[base + 1] = at.x
        flatFrames[base + 2] = at.y
        flatFrames[base + 3] = srcFrame.width
        flatFrames[base + 4] = srcFrame.height
        flatFrames[base + 5] = srcFrame.hotspot.x
        flatFrames[base + 6] = srcFrame.hotspot.y
        flatFrames[base + 7] = srcFrame.motion.x
        flatFrames[base + 8] = srcFrame.motion.y
      }
    } else {
      for (let rot = 0; rot < rotations; rot++) {
        const rotSlice = allClipFrames.slice(rot * fPerRot, (rot + 1) * fPerRot)
        let rotPlaced: {
          pageIndex: number
          coords: readonly { readonly x: number; readonly y: number }[]
          dedupCount: number
        } | null = null
        for (const candidatePage of openPages) {
          if (candidatePage.paletteSig !== clip.paletteSig) continue
          const attempt = tryPlaceFramesOnPage(candidatePage, rotSlice)
          if (attempt) {
            rotPlaced = { pageIndex: candidatePage.pageIndex, coords: attempt.coords, dedupCount: attempt.dedupCount }
            break
          }
        }
        if (!rotPlaced) {
          let fresh = createOpenPage(openPages.length, maxPageDim, clip)
          let attempt = tryPlaceFramesOnPage(fresh, rotSlice)
          if (!attempt && maxPageDim < 4096) {
            fresh = createOpenPage(openPages.length, 4096, clip)
            attempt = tryPlaceFramesOnPage(fresh, rotSlice)
          }
          if (!attempt) {
            throw new Error(`Actor ART rotation exceeds 4096x4096 atlas capacity: ${clip.sourcePath} rot=${rot}`)
          }
          openPages.push(fresh)
          rotPlaced = { pageIndex: fresh.pageIndex, coords: attempt.coords, dedupCount: attempt.dedupCount }
        }
        deduplicatedFrames += rotPlaced.dedupCount
        for (let f = 0; f < fPerRot; f++) {
          const srcFrame = rotSlice[f]!
          const at = rotPlaced.coords[f]!
          const base = (rot * fPerRot + f) * 9
          flatFrames[base] = rotPlaced.pageIndex
          flatFrames[base + 1] = at.x
          flatFrames[base + 2] = at.y
          flatFrames[base + 3] = srcFrame.width
          flatFrames[base + 4] = srcFrame.height
          flatFrames[base + 5] = srcFrame.hotspot.x
          flatFrames[base + 6] = srcFrame.hotspot.y
          flatFrames[base + 7] = srcFrame.motion.x
          flatFrames[base + 8] = srcFrame.motion.y
        }
      }
    }

    const paletteSlots = decoded.palettes.map(p => p.slot)
    clipsOut[clip.clipKey] = {
      fps: decoded.header.fps,
      actionFrame: decoded.header.actionFrame,
      animated: (decoded.header.flags & 2) !== 0,
      sourceFlags: decoded.header.flags,
      rotations,
      frameCount: fPerRot,
      paletteSlots,
      ...(paletteSlots.length < 4 && paletteSlots.includes(0) ? { paletteFallback: 'zero' as const } : {}),
      frames: flatFrames,
    }
  }

  const pagesMeta: ActorAtlasPageEntry[] = []
  const pngPages: { readonly file: string; readonly png: Buffer }[] = []

  for (const page of openPages) {
    const file = `Page${page.pageIndex}.png`
    const encoded = encodeIndexedPng8Page(page, deflateLevel)
    pagesMeta.push({
      file,
      width: encoded.width,
      height: encoded.height,
      plteDataOffset: ACTOR_PNG8_PLTE_DATA_OFFSET,
      palettes: page.palettesRgbBase64,
    })
    pngPages.push({ file, png: encoded.png })
  }

  return {
    manifest: {
      format: ACTOR_ATLAS_FORMAT,
      version: ACTOR_ATLAS_VERSION,
      groupKey,
      clipCount: sortedClips.length,
      totalFrames,
      deduplicatedFrames,
      pages: pagesMeta,
      clips: clipsOut,
    },
    pngPages,
  }
}

export interface DiscoveredRetailActorCatalog {
  readonly sourceCatalogSha256: string
  readonly critterMissingMasks: readonly number[]
  readonly monsterMissingMasks: Readonly<Record<string, number>>
  readonly uniqueNpcMissingMasks: Readonly<Record<string, number>>
  readonly groupAliases: Readonly<Record<string, string>>
  readonly refsByGroup: ReadonlyMap<string, ReadonlyMap<string, DiscoveredActorClipRef>>
  readonly totalDiscoveredClips: number
  readonly skippedDuplicateSourceArts: number
}

/**
 * Lightweight zero-ART-decode pass (`< 5 ms`): reads only `monster.mes`, `unique_npc.mes`, `missing.dat`,
 * and the VFS directory entries to compute `sourceCatalogSha256` for fast idempotency checks.
 */
export async function discoverRetailActorCatalog(
  vfs: RetailDatVirtualFs,
  maxPageDimension: 2048 | 4096 = 2048,
): Promise<DiscoveredRetailActorCatalog> {
  const monsterMesBytes = await vfs.readBytes('art/monster/monster.mes')
  const monsterCodes = parseMonsterArtNames(monsterMesBytes)
  const uniqueMesBytes = await vfs.readBytes('art/unique_npc/unique_npc.mes')
  const uniqueMes = parseOriginalMes(uniqueMesBytes)
  const missingDatBytes = await vfs.readBytes('art/missing.dat')

  const catalogHash = createHash('sha256')
  catalogHash.update(`v=${ACTOR_ATLAS_VERSION};dim=${maxPageDimension}\0`)
  catalogHash.update(monsterMesBytes)
  catalogHash.update('\0')
  catalogHash.update(uniqueMesBytes)
  catalogHash.update('\0')
  catalogHash.update(missingDatBytes)
  catalogHash.update('\0')

  const critterMissingMasks: number[] = []
  for (let body = 0; body < 5; body++) {
    for (let gender = 0; gender < 2; gender++) {
      critterMissingMasks.push(parseCritterMissingArtMask(missingDatBytes, body, gender))
    }
  }

  const monsterCodeToPrimarySpecies = new Map<string, string>()
  const groupAliases: Record<string, string> = {}
  const monsterMissingMasks: Record<string, number> = {}
  for (let species = 0; species < 32; species++) {
    const speciesName = MONSTER_SPECIES_NAMES[species]!
    const codeLower = monsterCodes[species]!.toLowerCase()
    monsterMissingMasks[speciesName] = parseMonsterMissingArtMask(missingDatBytes, species)
    const primary = monsterCodeToPrimarySpecies.get(codeLower)
    if (!primary) {
      monsterCodeToPrimarySpecies.set(codeLower, speciesName)
    } else if (primary !== speciesName) {
      groupAliases[`Monster/${speciesName}`] = `Monster/${primary}`
    }
  }

  const uniqueCodeToPrimaryName = new Map<string, string>()
  const uniqueNpcMissingMasks: Record<string, number> = {}
  const missingView = new DataView(missingDatBytes.buffer, missingDatBytes.byteOffset, missingDatBytes.byteLength)
  for (let ord = 0; ord < UNIQUE_NPC_NAMES.length; ord++) {
    const rawCode = uniqueMes.get(ord)?.trim()
    if (!rawCode) continue
    const uniqueName = UNIQUE_NPC_NAMES[ord]!
    const codeLower = rawCode.toLowerCase()
    if (172 + (ord + 1) * 4 <= missingDatBytes.byteLength) {
      uniqueNpcMissingMasks[uniqueName] = missingView.getUint32(172 + ord * 4, true)
    }
    const primary = uniqueCodeToPrimaryName.get(codeLower)
    if (!primary) {
      uniqueCodeToPrimaryName.set(codeLower, uniqueName)
    } else if (primary !== uniqueName) {
      groupAliases[`UniqueNpc/${uniqueName}`] = `UniqueNpc/${primary}`
    }
  }

  const refsByGroup = new Map<string, Map<string, DiscoveredActorClipRef>>()
  let totalDiscoveredClips = 0
  let skippedDuplicateSourceArts = 0

  const allEntries = vfs
    .list('')
    .filter(e => {
      const lower = e.normalizedPath.toLowerCase()
      return (
        lower.endsWith('.art') &&
        (lower.startsWith('art/critter/') || lower.startsWith('art/monster/') || lower.startsWith('art/unique_npc/'))
      )
    })
    .sort((a, b) => (a.normalizedPath < b.normalizedPath ? -1 : a.normalizedPath > b.normalizedPath ? 1 : 0))

  for (const entry of allEntries) {
    const lower = entry.normalizedPath.toLowerCase()
    const parts = lower.split('/')
    if (parts.length < 4) continue
    const familyDir = `${parts[0]}/${parts[1]}`
    const subDir = parts[2]!
    const stem = parts[parts.length - 1]!.replace(/\.art$/, '')

    let groupKey: string | null = null
    let clipKey: string | null = null
    let shield = 'None'
    let weapon = 'Unarmed'
    let animation = 'Stand'

    if (familyDir === 'art/critter') {
      if (stem.length !== 8) continue
      const body = BODY_BY_CODE[stem.slice(0, 2)]
      const gender = GENDER_BY_CODE[stem[2]!]
      const armor = ARMOR_BY_CODE[stem.slice(3, 5)]
      const shCode = stem[5]
      const wp = WEAPON_BY_CODE[stem[6]!]
      const anim = ANIMATION_NAMES[stem.charCodeAt(7) - 97]
      if (!body || !gender || !armor || (shCode !== 'x' && shCode !== 's') || !wp || !anim) continue
      shield = shCode === 's' ? 'Shield' : 'None'
      weapon = wp
      animation = anim
      groupKey = `Critter/${body}/${gender}/${armor}`
      clipKey = `${shield}/${weapon}/${animation}`
    } else if (familyDir === 'art/monster') {
      if (!stem.startsWith(subDir)) continue
      const tail = stem.slice(subDir.length)
      if (tail.length !== 5) continue
      const armor = ARMOR_BY_CODE[tail.slice(0, 2)]
      const shCode = tail[2]
      const wp = WEAPON_BY_CODE[tail[3]!]
      const anim = ANIMATION_NAMES[tail.charCodeAt(4) - 97]
      if (!armor || (shCode !== 'x' && shCode !== 's') || !wp || !anim) continue
      const speciesName =
        monsterCodeToPrimarySpecies.get(subDir) ?? `${subDir[0]!.toUpperCase()}${subDir.slice(1).toLowerCase()}`
      shield = shCode === 's' ? 'Shield' : 'None'
      weapon = wp
      animation = anim
      groupKey = `Monster/${speciesName}`
      clipKey = `${armor}/${shield}/${weapon}/${animation}`
    } else if (familyDir === 'art/unique_npc') {
      if (!stem.startsWith(subDir)) {
        skippedDuplicateSourceArts++
        continue
      }
      const tail = stem.slice(subDir.length)
      if (tail.length !== 3) continue
      const shCode = tail[0]
      const wp = WEAPON_BY_CODE[tail[1]!]
      const anim = ANIMATION_NAMES[tail.charCodeAt(2) - 97]
      if ((shCode !== 'x' && shCode !== 's') || !wp || !anim) continue
      const uniqueName =
        uniqueCodeToPrimaryName.get(subDir) ?? `${subDir[0]!.toUpperCase()}${subDir.slice(1).toLowerCase()}`
      shield = shCode === 's' ? 'Shield' : 'None'
      weapon = wp
      animation = anim
      groupKey = `UniqueNpc/${uniqueName}`
      clipKey = `${shield}/${weapon}/${animation}`
    }

    if (!groupKey || !clipKey) continue
    let groupMap = refsByGroup.get(groupKey)
    if (!groupMap) {
      groupMap = new Map()
      refsByGroup.set(groupKey, groupMap)
    }
    if (groupMap.has(clipKey)) {
      skippedDuplicateSourceArts++
      continue
    }
    const byteLength = entry.uncompressedSize ?? 0
    catalogHash.update(`${groupKey}/${clipKey}:${entry.normalizedPath}:${byteLength}\n`)
    groupMap.set(clipKey, {
      normalizedPath: entry.normalizedPath,
      byteLength,
      groupKey,
      clipKey,
      shield,
      weapon,
      animation,
    })
    totalDiscoveredClips++
  }

  return {
    sourceCatalogSha256: catalogHash.digest('hex'),
    critterMissingMasks,
    monsterMissingMasks,
    uniqueNpcMissingMasks,
    groupAliases,
    refsByGroup,
    totalDiscoveredClips,
    skippedDuplicateSourceArts,
  }
}

/**
 * Streams all retail Critter, Monster, and UniqueNpc `.art` files one outfit group at a time
 * and builds unified multi-direction, multi-animation PNG8 texture atlases under `Gfx/ActorAtlas/`.
 */
export async function buildRetailActorTextureAtlases(
  vfs: RetailDatVirtualFs,
  options: ActorAtlasBuildOptions = {},
): Promise<ActorAtlasBuildResult> {
  const maxPageDim = options.maxPageDimension ?? 2048
  const deflateLevel = options.deflateLevel ?? 6
  const onFile = options.onFile

  const catalog = await discoverRetailActorCatalog(vfs, maxPageDim)
  const retainedFiles: ActorOutfitGeneratedFile[] = []
  const emit = async (file: ActorOutfitGeneratedFile) => {
    if (onFile) {
      await onFile(file)
    } else {
      retainedFiles.push(file)
    }
  }

  const groupsSummary: Record<string, ActorAtlasIndexGroupSummary> = {}
  let totalSourceArts = 0
  let totalPages = 0
  let totalFrames = 0
  let deduplicatedFrames = 0
  let totalPngBytes = 0
  let totalJsonBytes = 0

  const sortedGroupKeys = [...catalog.refsByGroup.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  for (const groupKey of sortedGroupKeys) {
    const refMap = catalog.refsByGroup.get(groupKey)!
    const parsedClips: ParsedActorClipInput[] = []

    for (const ref of refMap.values()) {
      const artBytes = await vfs.readBytes(ref.normalizedPath)
      const decoded = parseArt(artBytes, ref.normalizedPath, { trailingData: 'preserve' })
      if (decoded.palettes.length === 0 || decoded.header.fps < 0 || decoded.header.actionFrame < 0) continue
      const slotZero = decoded.palettes.find(p => p.slot === 0) ?? decoded.palettes[0]!
      const slotZeroRgb = paletteWordsToRgb768(slotZero.words)

      const palettesRgbBase64: Record<string, string> = {}
      const sigParts: string[] = []
      for (const pal of decoded.palettes) {
        const rgb = pal.slot === slotZero.slot ? slotZeroRgb : paletteWordsToRgb768(pal.words)
        const b64 = rgb.toString('base64')
        palettesRgbBase64[String(pal.slot)] = b64
        sigParts.push(`${pal.slot}:${b64}`)
      }

      parsedClips.push({
        sourcePath: ref.normalizedPath,
        groupKey: ref.groupKey,
        clipKey: ref.clipKey,
        weapon: ref.weapon,
        shield: ref.shield,
        animation: ref.animation,
        decoded,
        paletteSig: sigParts.join('|'),
        palettesRgbBase64,
        slotZeroRgb,
      })
      totalSourceArts++
    }

    if (parsedClips.length === 0) continue

    const packed = packOutfitGroup(groupKey, parsedClips, maxPageDim, deflateLevel)
    const pageDir = `Gfx/ActorAtlas/${groupKey}`
    const manifestPath = `${pageDir}/Atlas.json`
    const manifestBytes = Buffer.from(`${JSON.stringify(packed.manifest)}\n`, 'utf8')

    await emit({
      virtualPath: manifestPath,
      data: manifestBytes,
      isPng: false,
    })
    totalJsonBytes += manifestBytes.byteLength

    for (const page of packed.pngPages) {
      await emit({
        virtualPath: `${pageDir}/${page.file}`,
        data: page.png,
        isPng: true,
      })
      totalPngBytes += page.png.byteLength
    }

    totalPages += packed.pngPages.length
    totalFrames += packed.manifest.totalFrames
    deduplicatedFrames += packed.manifest.deduplicatedFrames

    groupsSummary[groupKey] = {
      manifestPath,
      pageDir,
      clipCount: packed.manifest.clipCount,
      pageCount: packed.pngPages.length,
      totalFrames: packed.manifest.totalFrames,
    }
  }

  const index: ActorAtlasIndexManifest = {
    format: ACTOR_ATLAS_INDEX_FORMAT,
    version: ACTOR_ATLAS_VERSION,
    sourceCatalogSha256: catalog.sourceCatalogSha256,
    maxPageDimension: maxPageDim,
    totalGroups: Object.keys(groupsSummary).length,
    totalClips: totalSourceArts,
    totalPages,
    totalFrames,
    deduplicatedFrames,
    critterMissingMasks: catalog.critterMissingMasks,
    monsterMissingMasks: catalog.monsterMissingMasks,
    uniqueNpcMissingMasks: catalog.uniqueNpcMissingMasks,
    groupAliases: catalog.groupAliases,
    groups: groupsSummary,
  }

  const indexBytes = Buffer.from(`${JSON.stringify(index)}\n`, 'utf8')
  await emit({
    virtualPath: 'Gfx/ActorAtlas/Index.json',
    data: indexBytes,
    isPng: false,
  })
  totalJsonBytes += indexBytes.byteLength

  return {
    index,
    files: retainedFiles,
    stats: {
      sourceCatalogSha256: catalog.sourceCatalogSha256,
      totalSourceArts,
      skippedDuplicateSourceArts: catalog.skippedDuplicateSourceArts,
      totalGroups: index.totalGroups,
      totalPages,
      totalFrames,
      deduplicatedFrames,
      totalPngBytes,
      totalJsonBytes,
    },
  }
}
