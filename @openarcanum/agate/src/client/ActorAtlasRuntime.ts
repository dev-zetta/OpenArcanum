// SPDX-License-Identifier: GPL-3.0-or-later
/* global createImageBitmap */
/**
 * Unified Multi-Direction, Multi-Animation Actor Texture Atlas Runtime Loader (`openarcanum-actor-atlas-v1`).
 *
 * Eliminates per-direction `findDirs` directory scans and `8x` per-clip texture/JSON requests by:
 *  1. Resolving `Critter`, `Monster`, and `UniqueNpc` animations through `Gfx/ActorAtlas/Index.json`
 *     and per-outfit `Gfx/ActorAtlas/<GroupKey>/Atlas.json` manifests (with 1:1 Arcanum `missing.dat`
 *     and body/plate/shield/weapon/action normalization).
 *  2. Lazily uploading `<= 2048x2048` indexed PNG8 atlas pages (`Page0.png`, `Page1.png`, ...) as shared
 *     `PIXI.ImageSource` GPU textures so all 8 directions, all animations on that page, and all actors
 *     sharing that outfit batch into a single PixiJS v8 multi-texture draw call.
 *  3. Synthesizing palette variants `1..3` in-memory in `< 0.02 ms` by patching the 768-byte `PLTE`
 *     chunk + 4-byte IEEE CRC32 before hardware `createImageBitmap` decode (zero 4x disk duplication).
 */
import type * as Pixi from 'pixi.js'
import type AssetLoader from '../shared/assets/AssetLoader'
import { assertConstructedAssetLoader } from '../shared/assets/AssetLoader'
import type { VisualClass } from '../shared/entity/components/Visual'
import type { FrameData, SpritesheetData } from './isometric/GeometryTypes'
import Spritesheet from './isometric/Spritesheet'
import PIXI from './libs/PIXI'

const ACTOR_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const

const BODY_INDEX: Readonly<Record<string, number>> = Object.freeze({
  Human: 0,
  Dwarf: 1,
  Gnome: 2,
  HalfOgre: 3,
  Elf: 4,
})

const WEAPON_INDEX: Readonly<Record<string, number>> = Object.freeze({
  Unarmed: 0,
  Default: 1,
  Dagger: 2,
  Sword: 3,
  Axe: 4,
  Mace: 5,
  Pistol: 6,
  Longsword: 7,
  Bow: 8,
  Unknown1: 9,
  TechGun: 10,
  Unknown2: 11,
  Unknown3: 12,
  Staff: 13,
  Unknown4: 14,
})

const WEAPON_NAMES = [
  'Unarmed',
  'Default',
  'Dagger',
  'Sword',
  'Axe',
  'Mace',
  'Pistol',
  'Longsword',
  'Bow',
  'Unknown1',
  'TechGun',
  'Unknown2',
  'Unknown3',
  'Staff',
  'Unknown4',
] as const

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

const ANIMATION_INDEX: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(ANIMATION_NAMES.map((name, idx) => [name, idx])),
)

const MISSING_CHECK_ANIMATIONS = [1, 6, 23, 0, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 17, 18, 19, 24, 3] as const
const MISSING_CHECK_WEAPONS = [1, 1, 1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 13, 1, 1, 1, 1, 0] as const
const MISSING_REPLACEMENT_ANIMATIONS = [1, 1, 0, 0, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 7, 7, 7, 7, 1] as const

export interface ActorAtlasPageEntry {
  readonly file: string
  readonly width: number
  readonly height: number
  readonly plteDataOffset: number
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
  readonly frames: readonly number[]
}

export interface ActorOutfitAtlasManifest {
  readonly format: 'openarcanum-actor-atlas'
  readonly version: 1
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
  readonly format: 'openarcanum-actor-atlas-index'
  readonly version: 1
  readonly critterMissingMasks: readonly number[]
  readonly monsterMissingMasks: Readonly<Record<string, number>>
  readonly uniqueNpcMissingMasks: Readonly<Record<string, number>>
  readonly groupAliases: Readonly<Record<string, string>>
  readonly groups: Readonly<Record<string, ActorAtlasIndexGroupSummary>>
}

export interface LoadedActorAtlasClip {
  readonly resolvedPath: string
  readonly variant: number
  readonly singleSourceRotation: boolean
  readonly metadata: {
    readonly frameRate: number
    readonly triggerFrame: number
    readonly animated: boolean
    readonly imageExtension: 'png'
    readonly paletteSlots: readonly number[]
    readonly stageCount: 1 | 8
    readonly sourceFlags: number
    readonly paletteFallback?: 'zero'
  }
  readonly stages: Record<string, { name: string; spritesheet: Spritesheet }>
}

// Precomputed IEEE 802.3 CRC32 table for browser-safe in-memory PNG8 PLTE chunk patching
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.byteLength; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function decodeBase64Bytes(b64: string): Uint8Array {
  if (typeof Buffer === 'function' && typeof Buffer.from === 'function') {
    const buf = Buffer.from(b64, 'base64')
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  }
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/**
 * Replaces the 768-byte RGB `PLTE` payload + 4-byte CRC32 of an indexed PNG8 buffer in-memory (`< 0.02 ms`).
 */
export function patchIndexedPngPalette(pngBytes: Uint8Array, plteDataOffset: number, rgb768: Uint8Array): Uint8Array {
  if (rgb768.byteLength !== 768) {
    throw new Error(`Invalid PNG8 PLTE table length: ${rgb768.byteLength}`)
  }
  const typeOffset = plteDataOffset - 4
  if (
    typeOffset < 8 ||
    plteDataOffset + 768 + 4 > pngBytes.byteLength ||
    pngBytes[typeOffset] !== 0x50 || // 'P'
    pngBytes[typeOffset + 1] !== 0x4c || // 'L'
    pngBytes[typeOffset + 2] !== 0x54 || // 'T'
    pngBytes[typeOffset + 3] !== 0x45 // 'E'
  ) {
    throw new Error(`PNG8 PLTE chunk header not found at offset ${typeOffset}`)
  }
  const patched = new Uint8Array(pngBytes.byteLength)
  patched.set(pngBytes)
  patched.set(rgb768, plteDataOffset)
  const crc = computeCrc32(patched.subarray(typeOffset, plteDataOffset + 768))
  const crcOffset = plteDataOffset + 768
  patched[crcOffset] = (crc >>> 24) & 0xff
  patched[crcOffset + 1] = (crc >>> 16) & 0xff
  patched[crcOffset + 2] = (crc >>> 8) & 0xff
  patched[crcOffset + 3] = crc & 0xff
  return patched
}

interface LoaderActorAtlasState {
  indexPromise: Promise<ActorAtlasIndexManifest | null> | null
  readonly outfitManifests: Map<string, Promise<ActorOutfitAtlasManifest | null>>
  readonly rawPageBytes: Map<string, Promise<Uint8Array>>
  readonly pageTextureSources: Map<string, Promise<Pixi.TextureSource>>
  readonly clipStagesCache: Map<string, LoadedActorAtlasClip>
}

const loaderStates = new WeakMap<AssetLoader, LoaderActorAtlasState>()

function getLoaderState(loader: AssetLoader): LoaderActorAtlasState {
  let state = loaderStates.get(loader)
  if (!state) {
    state = {
      indexPromise: null,
      outfitManifests: new Map(),
      rawPageBytes: new Map(),
      pageTextureSources: new Map(),
      clipStagesCache: new Map(),
    }
    loaderStates.set(loader, state)
  }
  return state
}

function dataRootPrefix(): string {
  const agate = (globalThis as { AGate?: { getDataPath?: (sub: string) => string } }).AGate
  if (agate && typeof agate.getDataPath === 'function') {
    return agate.getDataPath('Gfx/ActorAtlas')
  }
  return 'Gfx/ActorAtlas'
}

function toLoaderRelPath(virtualFromGfxActorAtlas: string): string {
  const prefix = dataRootPrefix()
  const sub = virtualFromGfxActorAtlas.replace(/^Gfx\/ActorAtlas\/?/i, '')
  return sub ? `${prefix}/${sub}` : prefix
}

async function loadActorAtlasIndex(loader: AssetLoader): Promise<ActorAtlasIndexManifest | null> {
  const state = getLoaderState(loader)
  if (!state.indexPromise) {
    const indexPath = toLoaderRelPath('Gfx/ActorAtlas/Index.json')
    state.indexPromise = (loader.loadJsonFile(indexPath) as Promise<ActorAtlasIndexManifest | null>).then(
      doc => (doc && doc.format === 'openarcanum-actor-atlas-index' ? doc : null),
      () => null,
    )
  }
  return state.indexPromise
}

async function loadOutfitManifest(
  loader: AssetLoader,
  groupSummary: ActorAtlasIndexGroupSummary,
): Promise<ActorOutfitAtlasManifest | null> {
  const state = getLoaderState(loader)
  let pending = state.outfitManifests.get(groupSummary.manifestPath)
  if (!pending) {
    const relPath = toLoaderRelPath(groupSummary.manifestPath)
    pending = (loader.loadJsonFile(relPath) as Promise<ActorOutfitAtlasManifest | null>).then(
      doc => {
        if (!doc || doc.format !== 'openarcanum-actor-atlas') {
          state.outfitManifests.delete(groupSummary.manifestPath)
          return null
        }
        return doc
      },
      err => {
        state.outfitManifests.delete(groupSummary.manifestPath)
        throw err
      },
    )
    state.outfitManifests.set(groupSummary.manifestPath, pending)
  }
  return pending
}

async function loadRawPagePngBytes(loader: AssetLoader, pageVirtualPath: string): Promise<Uint8Array> {
  const state = getLoaderState(loader)
  let pending = state.rawPageBytes.get(pageVirtualPath)
  if (!pending) {
    const relPath = toLoaderRelPath(pageVirtualPath)
    pending = loader
      .loadFile(relPath)
      .then(raw => {
        if (!raw) throw new Error(`Missing actor atlas page: ${relPath}`)
        if (typeof raw === 'string') {
          const buf = Buffer.from(raw, 'binary')
          return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
        }
        return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength)
      })
      .catch(err => {
        state.rawPageBytes.delete(pageVirtualPath)
        throw err
      })
    state.rawPageBytes.set(pageVirtualPath, pending)
  }
  return pending
}

async function decodePngBytesToImage(pngBytes: Uint8Array): Promise<ImageBitmap | HTMLImageElement> {
  const copy = new Uint8Array(pngBytes.byteLength)
  copy.set(pngBytes)
  const blob = new Blob([copy], { type: 'image/png' })
  if (typeof createImageBitmap === 'function') {
    return await createImageBitmap(blob)
  }
  if (typeof Image === 'function' && typeof URL?.createObjectURL === 'function') {
    const url = URL.createObjectURL(blob)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  throw new Error('No ImageBitmap or HTMLImageElement decoder available in this environment')
}

async function loadPageTextureSource(
  loader: AssetLoader,
  groupKey: string,
  pageDir: string,
  pageIndex: number,
  pageMeta: ActorAtlasPageEntry,
  paletteSlot: number,
): Promise<Pixi.TextureSource> {
  const state = getLoaderState(loader)
  const cacheKey = `${groupKey}#p${pageIndex}#pal${paletteSlot}`
  const pixiCacheKey = `agate:actor-atlas:${cacheKey}`

  if (PIXI.Cache.has(pixiCacheKey)) {
    const existing = PIXI.Cache.get<Pixi.TextureSource>(pixiCacheKey)
    if (existing && !existing.destroyed) return existing
    PIXI.Cache.remove(pixiCacheKey)
    state.pageTextureSources.delete(cacheKey)
  }

  let pending = state.pageTextureSources.get(cacheKey)
  if (!pending) {
    const pageVirtualPath = `${pageDir}/${pageMeta.file}`
    pending = (async () => {
      if (paletteSlot === 0) {
        // Fast path for slot 0: let AssetLoader decode directly via protocol/blob
        const relPath = toLoaderRelPath(pageVirtualPath)
        const image = (await loader.createAndLoadImage(relPath)) as ImageBitmap | HTMLImageElement
        const source = new PIXI.ImageSource({
          resource: image,
          scaleMode: 'nearest',
          autoGarbageCollect: true,
        })
        PIXI.Cache.set(pixiCacheKey, source)
        return source
      }

      const rawPng = await loadRawPagePngBytes(loader, pageVirtualPath)
      const b64 = pageMeta.palettes[String(paletteSlot)] ?? pageMeta.palettes['0']
      const patchedBytes = b64
        ? patchIndexedPngPalette(rawPng, pageMeta.plteDataOffset, decodeBase64Bytes(b64))
        : rawPng
      const image = await decodePngBytesToImage(patchedBytes)
      const source = new PIXI.ImageSource({
        resource: image,
        scaleMode: 'nearest',
        autoGarbageCollect: true,
      })
      PIXI.Cache.set(pixiCacheKey, source)
      return source
    })().catch(err => {
      state.pageTextureSources.delete(cacheKey)
      throw err
    })
    state.pageTextureSources.set(cacheKey, pending)
  }
  return pending
}

function applyMissingArtAndActionNormalization(
  missingArtMask: number | undefined,
  weaponName: string,
  shieldName: string,
  animationName: string,
  isCritter: boolean,
  armorName: string,
  genderName: string,
): { armor: string; gender: string; shield: string; weapon: string; animation: string } {
  let weapon = WEAPON_INDEX[weaponName] ?? 0
  let shield = shieldName === 'Shield' ? 1 : 0
  let animation = ANIMATION_INDEX[animationName] ?? 0
  let armor = armorName
  let gender = genderName

  if (missingArtMask !== undefined) {
    for (let i = 0; i < 19; i++) {
      if (
        (missingArtMask & (1 << i)) !== 0 &&
        animation === MISSING_CHECK_ANIMATIONS[i] &&
        (animation !== 21 || weapon === MISSING_CHECK_WEAPONS[i])
      ) {
        animation = MISSING_REPLACEMENT_ANIMATIONS[i]!
        if (animation === 1) {
          if ((missingArtMask & 1) !== 0) weapon = 0
        } else if (animation === 0 && weapon === 0 && (missingArtMask & 8) !== 0) {
          weapon = 1
        }
      }
    }
  }

  if (animation === 24) {
    armor = 'NoArmor'
    shield = 0
    weapon = 0
    if (isCritter) gender = 'Both'
  } else if (animation === 23) {
    weapon = 1
    shield = 0
  } else if (weapon === 1 && (animation === 3 || animation === 5)) {
    weapon = 0
  } else if (animation >= 6 && animation <= 19) {
    weapon = 0
    shield = 0
  } else if (animation === 1) {
    shield = 0
  }

  if (isCritter && (armor === 'PlateMail' || armor === 'PlateClassic')) {
    gender = 'Both'
  }
  if (weapon === 7 && shield === 1) {
    weapon = 3
  }

  return {
    armor,
    gender,
    shield: shield ? 'Shield' : 'None',
    weapon: WEAPON_NAMES[weapon] ?? 'Unarmed',
    animation: ANIMATION_NAMES[animation] ?? 'Stand',
  }
}

function buildCandidateClipSpecs(
  index: ActorAtlasIndexManifest,
  gfxPath: string,
): readonly { readonly groupKey: string; readonly clipKey: string }[] {
  const parts = gfxPath.split('/')
  const family = parts[0]
  const candidates: { groupKey: string; clipKey: string }[] = []
  const seen = new Set<string>()
  const push = (g: string, c: string) => {
    const resolvedGroup = index.groupAliases[g] ?? g
    const key = `${resolvedGroup}|${c}`
    if (!seen.has(key) && index.groups[resolvedGroup]) {
      seen.add(key)
      candidates.push({ groupKey: resolvedGroup, clipKey: c })
    }
  }

  if (family === 'Critter' && parts.length === 7) {
    const [, rawRace, rawGender, rawArmor, rawShield, rawWeapon, rawAnim] = parts as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ]
    // 1. Direct exact path
    push(`Critter/${rawRace}/${rawGender}/${rawArmor}`, `${rawShield}/${rawWeapon}/${rawAnim}`)

    // 2. Authentic Arcanum CritterArtId body/plate/missing.dat/action normalization
    let body = BODY_INDEX[rawRace] ?? 0
    let genderBit = rawGender === 'Female' ? 0 : 1
    if (body === 4 && genderBit === 0) body = 0 // elf-female-uses-human-body
    if (rawArmor === 'PlateMail' || rawArmor === 'PlateClassic') {
      genderBit = 1
      if (body === 4) body = 0
      else if (body === 2) body = 1
    }
    const bodyNames = ['Human', 'Dwarf', 'Gnome', 'HalfOgre', 'Elf'] as const
    const normRace = bodyNames[body] ?? 'Human'
    const mask = index.critterMissingMasks[genderBit + 2 * body]
    const norm = applyMissingArtAndActionNormalization(
      mask,
      rawWeapon,
      rawShield,
      rawAnim,
      true,
      rawArmor,
      genderBit === 0 ? 'Female' : 'Male',
    )
    push(`Critter/${normRace}/${norm.gender}/${norm.armor}`, `${norm.shield}/${norm.weapon}/${norm.animation}`)

    // 3. Defensive weapon/animation fallbacks so custom equipment combos never fail
    for (const wp of [norm.weapon, 'Default', 'Unarmed']) {
      for (const an of [norm.animation, ...(norm.animation === 'AttackLow' ? ['Attack'] : []), 'Stand']) {
        push(`Critter/${normRace}/${norm.gender}/${norm.armor}`, `None/${wp}/${an}`)
      }
    }
    for (const an of [norm.animation, 'Stand']) {
      push(`Critter/${normRace}/${genderBit === 0 ? 'Female' : 'Male'}/Underwear`, `None/Unarmed/${an}`)
    }
  } else if (family === 'Monster' && parts.length === 6) {
    const [, species, rawArmor, rawShield, rawWeapon, rawAnim] = parts as [
      string,
      string,
      string,
      string,
      string,
      string,
    ]
    push(`Monster/${species}`, `${rawArmor}/${rawShield}/${rawWeapon}/${rawAnim}`)

    const mask = index.monsterMissingMasks[species]
    const norm = applyMissingArtAndActionNormalization(mask, rawWeapon, rawShield, rawAnim, false, rawArmor, 'Male')
    push(`Monster/${species}`, `${norm.armor}/${norm.shield}/${norm.weapon}/${norm.animation}`)

    for (const ar of [norm.armor, 'Underwear']) {
      for (const wp of [norm.weapon, 'Default', 'Unarmed']) {
        for (const an of [norm.animation, ...(norm.animation === 'AttackLow' ? ['Attack'] : []), 'Stand']) {
          push(`Monster/${species}`, `${ar}/None/${wp}/${an}`)
        }
      }
    }
  } else if (family === 'UniqueNpc' && parts.length === 5) {
    const [, uniqueName, rawShield, rawWeapon, rawAnim] = parts as [string, string, string, string, string]
    push(`UniqueNpc/${uniqueName}`, `${rawShield}/${rawWeapon}/${rawAnim}`)

    const mask = index.uniqueNpcMissingMasks[uniqueName]
    const norm = applyMissingArtAndActionNormalization(mask, rawWeapon, rawShield, rawAnim, false, 'Underwear', 'Male')
    push(`UniqueNpc/${uniqueName}`, `${norm.shield}/${norm.weapon}/${norm.animation}`)

    for (const wp of [norm.weapon, 'Default', 'Unarmed']) {
      for (const an of [norm.animation, ...(norm.animation === 'AttackLow' ? ['Attack'] : []), 'Stand']) {
        push(`UniqueNpc/${uniqueName}`, `None/${wp}/${an}`)
      }
    }
  }

  return candidates
}

function choosePaletteSlot(
  visual: VisualClass,
  clip: ActorAtlasClipEntry,
  originalResource: boolean,
): number {
  const explicit =
    typeof visual.palette === 'number' && Number.isInteger(visual.palette) && visual.palette >= 0 && visual.palette <= 3
      ? visual.palette
      : undefined
  const hint =
    typeof visual.variant === 'number' && Number.isInteger(visual.variant) && visual.variant >= 0 && visual.variant <= 3
      ? visual.variant
      : 0
  const requested = explicit ?? hint
  if (clip.paletteSlots.includes(requested)) return requested
  if (clip.paletteFallback === 'zero' && !originalResource && clip.paletteSlots.includes(0)) return 0
  if (clip.paletteSlots.includes(0)) return 0
  return clip.paletteSlots[0] ?? 0
}

function isGenuineAssetLoader(loader: AssetLoader): boolean {
  try {
    assertConstructedAssetLoader(loader)
    return typeof loader.loadFile === 'function' && loader.loadedAssets instanceof Map
  } catch {
    return false
  }
}

/**
 * Attempts to resolve and load a `Critter`, `Monster`, or `UniqueNpc` animation clip from
 * the unified `Gfx/ActorAtlas/` multi-direction, multi-animation texture atlases.
 * Returns `null` when `Gfx/ActorAtlas/Index.json` is absent or does not contain the requested actor
 * (preserving 100% fallback compatibility with Workshop fixtures and loose `Gfx/2D/.../Meta.json` mods).
 */
export function tryLoadUnifiedActorAtlasClip(
  loader: AssetLoader,
  gfxPath: string,
  visual: VisualClass,
  originalResource: boolean,
): Promise<LoadedActorAtlasClip | null> | null {
  if (!isGenuineAssetLoader(loader)) return null
  if (
    !gfxPath.startsWith('Critter/') &&
    !gfxPath.startsWith('Monster/') &&
    !gfxPath.startsWith('UniqueNpc/')
  ) {
    return null
  }
  return loadUnifiedActorAtlasClipInternal(loader, gfxPath, visual, originalResource)
}

async function loadUnifiedActorAtlasClipInternal(
  loader: AssetLoader,
  gfxPath: string,
  visual: VisualClass,
  originalResource: boolean,
): Promise<LoadedActorAtlasClip | null> {

  const index = await loadActorAtlasIndex(loader)
  if (!index) return null

  const candidates = buildCandidateClipSpecs(index, gfxPath)
  if (candidates.length === 0) return null

  let matchedGroupKey: string | null = null
  let matchedSummary: ActorAtlasIndexGroupSummary | null = null
  let matchedManifest: ActorOutfitAtlasManifest | null = null
  let matchedClipKey: string | null = null
  let matchedClip: ActorAtlasClipEntry | null = null

  for (const cand of candidates) {
    const summary = index.groups[cand.groupKey]
    if (!summary) continue
    const manifest = await loadOutfitManifest(loader, summary)
    if (!manifest) continue
    const clip = manifest.clips[cand.clipKey]
    if (clip) {
      matchedGroupKey = cand.groupKey
      matchedSummary = summary
      matchedManifest = manifest
      matchedClipKey = cand.clipKey
      matchedClip = clip
      break
    }
  }

  if (!matchedGroupKey || !matchedSummary || !matchedManifest || !matchedClipKey || !matchedClip) {
    return null
  }

  const variant = choosePaletteSlot(visual, matchedClip, originalResource)
  const resolvedPath = `${matchedGroupKey}/${matchedClipKey}`
  const degradedArmor =
    !/\/Underwear\//.test(gfxPath) && /\/Underwear\//.test(resolvedPath)
  const degradedMotion =
    /\/(Walk|Run)$/.test(gfxPath) && /\/Stand$/.test(resolvedPath)
  if (degradedArmor || degradedMotion) {
    const g = globalThis as {
      __oaFallbackTelemetry?: {
        actorAtlasFallbacks: number
        actorAtlasRecent: string[]
        missingWorldPropClips: number
        missingWorldPropRecent: string[]
        heuristicItemIconFallbacks: number
        heuristicItemIconRecent: string[]
      }
    }
    const t = (g.__oaFallbackTelemetry ??= {
      actorAtlasFallbacks: 0,
      actorAtlasRecent: [],
      missingWorldPropClips: 0,
      missingWorldPropRecent: [],
      heuristicItemIconFallbacks: 0,
      heuristicItemIconRecent: [],
    })
    t.actorAtlasFallbacks++
    const entry = `${gfxPath} -> ${resolvedPath}`
    if (t.actorAtlasRecent.length < 32 && !t.actorAtlasRecent.includes(entry)) {
      t.actorAtlasRecent.push(entry)
    }
  }
  const state = getLoaderState(loader)
  const clipCacheKey = `${resolvedPath}#pal${variant}`
  const cachedClip = state.clipStagesCache.get(clipCacheKey)
  if (cachedClip) {
    const stillValid = Object.values(cachedClip.stages).every(
      st => !st.spritesheet.baseTexture.destroyed && Object.values(st.spritesheet.textures).every(t => !t.destroyed),
    )
    if (stillValid) return cachedClip
    state.clipStagesCache.delete(clipCacheKey)
  }

  const rotations = matchedClip.rotations
  const frameCount = matchedClip.frameCount
  const neededPages = new Set<number>()
  for (let rot = 0; rot < rotations; rot++) {
    const pageIdx = matchedClip.frames[rot * frameCount * 9]!
    neededPages.add(pageIdx)
  }

  const pageSources = new Map<number, Pixi.TextureSource>()
  await Promise.all(
    [...neededPages].map(async pageIdx => {
      const pageMeta = matchedManifest!.pages[pageIdx]
      if (!pageMeta) throw new Error(`Missing actor atlas page metadata: ${matchedGroupKey} page ${pageIdx}`)
      const src = await loadPageTextureSource(
        loader,
        matchedGroupKey!,
        matchedSummary!.pageDir,
        pageIdx,
        pageMeta,
        variant,
      )
      pageSources.set(pageIdx, src)
    }),
  )

  const stages: Record<string, { name: string; spritesheet: Spritesheet }> = {}
  for (let rot = 0; rot < rotations; rot++) {
    const direction = ACTOR_DIRECTIONS[rot]!
    const firstBase = rot * frameCount * 9
    const pageIdx = matchedClip.frames[firstBase]!
    const pageMeta = matchedManifest.pages[pageIdx]!
    const baseTexture = pageSources.get(pageIdx)!

    const framesRecord: Record<string, FrameData> = {}
    for (let f = 0; f < frameCount; f++) {
      const base = (rot * frameCount + f) * 9
      const x = matchedClip.frames[base + 1]!
      const y = matchedClip.frames[base + 2]!
      const w = matchedClip.frames[base + 3]!
      const h = matchedClip.frames[base + 4]!
      const cx = matchedClip.frames[base + 5]!
      const cy = matchedClip.frames[base + 6]!
      const dx = matchedClip.frames[base + 7]!
      const dy = matchedClip.frames[base + 8]!

      framesRecord[`${gfxPath}/${variant}/${direction}/${f}`] = {
        frame: { x, y, w, h },
        center: { x: cx, y: cy },
        delta: { x: dx, y: dy },
        sourceSize: { w, h },
        trimmed: false,
        rotated: false,
      }
    }

    const stageData: SpritesheetData = {
      frames: framesRecord,
      meta: {
        image: pageMeta.file,
        size: { w: pageMeta.width, h: pageMeta.height },
        scale: '1',
      },
    }

    const spritesheet = new Spritesheet(baseTexture, stageData)
    // Also populate AssetLoader's descriptor cache under `${gfxPath}/${variant}/${direction}`
    // so `Sprite.getSpritesheetByKey(...)` and `preparedClipCurrent(...)` remain 100% satisfied.
    const assetKey = `${gfxPath}/${variant}/${direction}`
    loader.loadedAssets.set(assetKey, {
      key: assetKey,
      type: 'atlas',
      spritesheet,
    } as unknown as Parameters<AssetLoader['loadedAssets']['set']>[1])

    stages[direction] = { name: direction, spritesheet }
  }

  const loaded: LoadedActorAtlasClip = {
    resolvedPath,
    variant,
    singleSourceRotation: rotations === 1,
    metadata: {
      frameRate: matchedClip.fps,
      triggerFrame: matchedClip.actionFrame,
      animated: matchedClip.animated,
      imageExtension: 'png',
      paletteSlots: matchedClip.paletteSlots,
      stageCount: rotations,
      sourceFlags: matchedClip.sourceFlags,
      ...(matchedClip.paletteFallback ? { paletteFallback: matchedClip.paletteFallback } : {}),
    },
    stages,
  }

  state.clipStagesCache.set(clipCacheKey, loaded)
  return loaded
}
