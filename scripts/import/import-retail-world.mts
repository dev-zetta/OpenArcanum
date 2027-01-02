// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Unified Offline Arcanum 1.0.7.4 → `.oamod` Converter (`import-retail-world.mts`)
 *
 * Reads the original Arcanum 1.0.7.4 installation (6 pinned `.dat` archives + loose
 * `data/` and `modules/Arcanum/` overrides) strictly offline with zero temporary
 * 30k-file extraction on disk, and converts legacy formats into modern, seekable,
 * searchable, modding-friendly `.oamod` archives:
 *
 *   - `archives/arcanum-core.oamod`
 *       All `.pro` prototypes -> `Prototypes/<Type>/<id>.json` + `Prototypes/Bank.json`
 *       + `16086.json` + parsed `rules/*.json` (`RetailMaps.json`, `RetailJumpPoints.json`,
 *       `RetailSpells.json`, `RetailSchematics.json`, `RetailBackgrounds.json`,
 *       `Description.json`, `ConversionReport.json`)
 *   - `archives/arcanum-dialogue.oamod`
 *       All `.dlg` dialogues -> structured `dialogue/<name>.json` + `dialogue/index.json`
 *   - `archives/arcanum-scripts.oamod`
 *       All `.scr` binary scripts -> editable TypeScript 7 (`scripts/src/*.ts`,
 *       `scripts/symbols/SharedSymbolCatalog.ts`, `scripts/script-index.json`)
 *   - `archives/arcanum-maps.oamod` (configurable via `--maps entry|all|<csv>`)
 *       Converted `<MapName>/Map.json`, `<MapName>/Sector/<x>/<y>/Sector.json`,
 *       and static sector entities
 *   - `archives/arcanum-gfx.oamod` (when `--include-art` is passed)
 *       Referenced `.art` sprites/tiles -> indexed PNG8 atlases (`STORE`, 64-byte aligned)
 *       + `Stage.json` + `Meta.json`
 *   - `archives/arcanum-gui.oamod` (when `--include-gui` is enabled; default true)
 *       All `art/interface/*.art`, `tig.dat` UI sprites, `worldmap/map_zoomed.bmp`,
 *       and `item_inven`/`item_schematic` item icons -> horizontal PNG8 strips
 *       (`gui/sprites/*.png`, `gui/items/*.png`) + `gui/gui-images.json` + `gui/item-icons.json`
 *   - `module.json` (`assetsRoot: "archives"`, `retailCatalog: null`)
 */
import { createHash } from 'node:crypto'
import { constants, createReadStream, type Stats } from 'node:fs'
import { lstat, mkdir, open, readdir, realpath, writeFile, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  applyOriginalVisualArtPresentation,
  resolveOriginalVisualArt,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalDatFooter } from '@openarcanum/original-formats/maps/OriginalDatFooter'
import {
  ORIGINAL_DAT_DIRECTORY_MAX_BYTES,
  originalDatPath,
  parseOriginalDatDirectory,
  type OriginalDatMember,
} from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import {
  projectOriginalEntity,
  projectOriginalNativeEntity,
  type OriginalScriptSlot,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {
  parseOriginalFacadeNames,
  parseOriginalTileNames,
  resolveOriginalGroundArt,
} from '@openarcanum/original-formats/maps/OriginalGroundArt'
import {
  parseOriginalJumpPoints,
  parseOriginalMapInfo,
  parseOriginalMapList,
  parseOriginalMapProperties,
  parseOriginalSectorBlockingFile,
  parseOriginalTerrainDefinition,
  type OriginalMapInfo,
  type OriginalSectorBlockingFile,
  type OriginalTerrainDefinition,
} from '@openarcanum/original-formats/maps/OriginalMap'
import {
  originalMobileAggregateBasename,
  parseOriginalMobileAggregate,
} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'
import {
  parseOriginalObject,
  parseOriginalPrototype,
  type OriginalObjectRecord,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseOriginalSchematics } from '@openarcanum/original-formats/mes/OriginalSchematic'
import { parseOriginalSpellList } from '@openarcanum/original-formats/mes/OriginalSpellList'
import {
  indexDialogue,
  parseMes,
  parseScript,
  type OriginalScript,
} from '@openarcanum/original-formats/scripts/BinaryScript'
import { buildArtAtlases } from '../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs'
import { applyUiSpriteTextBlanking } from '../../@openarcanum/asset-converter/dist/src/art/UiSpriteTextBlanking.cjs'
import {
  GroundFacadeSheetPacker,
  buildGroundTileMegaAtlas,
  decodePngToRgba,
  type GroundFacadeStageFrameLike,
  type GroundTileMegaAtlasInput,
  type GroundTileMegaAtlasManifest,
} from '../../@openarcanum/asset-converter/dist/src/art/GroundTileMegaAtlas.cjs'
import {
  WorldPropAtlasPacker,
  WORLD_ATLAS_CATEGORIES,
  classifyWorldAtlasCategory,
  type WorldAtlasCategory,
  type WorldAtlasIndexManifest,
  type WorldPropClipMetaInput,
  type WorldPropStageFrameInput,
  type WorldPropStageInput,
} from '../../@openarcanum/asset-converter/dist/src/art/WorldTextureAtlas.cjs'
import {
  buildRetailActorTextureAtlases,
  discoverRetailActorCatalog,
  type ActorAtlasIndexManifest,
} from '../../@openarcanum/asset-converter/dist/src/art/ActorTextureAtlas.cjs'
import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'
import { parseOriginalDialogue } from '../../@openarcanum/asset-converter/dist/src/scripts/OriginalDialogue.cjs'
import {
  createSharedSymbolCatalog,
  emitSharedSymbols,
} from '../../@openarcanum/asset-converter/dist/src/scripts/SharedSymbolCatalog.cjs'
import { emitScript } from '../../@openarcanum/asset-converter/dist/src/scripts/TypeScriptGenerator.cjs'
import {
  convertRetailBinkMovies,
  type ConvertRetailMoviesSummary,
} from '../../@openarcanum/asset-converter/dist/src/movies/OriginalMovieConverter.cjs'
import {
  convertRetailMesAndMetadata,
  type ConvertMesAndMetadataSummary,
} from '../../@openarcanum/asset-converter/dist/src/mes/OriginalMesAndMetadataConverter.cjs'
import {
  convertRetailAudioToOpus,
  type ConvertRetailAudioSummary,
} from '../../@openarcanum/asset-converter/dist/src/audio/OriginalAudioConverter.cjs'
import {
  convertRetailTownmaps,
  type ConvertRetailTownmapsSummary,
} from '../../@openarcanum/asset-converter/dist/src/townmaps/OriginalTownmapConverter.cjs'
import { AUTHORITY_PROTOCOL_VERSION } from '../../@openarcanum/agate/src/shared/AuthorityProtocol.ts'
import {
  computeModuleManifestHash,
  parseModuleManifest,
} from '../../@openarcanum/agate/src/shared/modules/ModuleManifest.ts'
import {
  OamodArchiveReader,
  OamodArchiveWriter,
  type OamodArchiveReceipt,
  type OamodTextCompression,
} from '../../@openarcanum/agate/src/shared/modules/OamodArchive.ts'

export const RETAIL_FULL_PROFILE = 'arcanum-1074-full-v1' as const

const EXECUTABLE = ['Arcanum.exe', 'a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99'] as const
const BASE_ARCHIVES = [
  ['tig.dat', 'c9b48eb6396c514eba3805fb4847df67db3c67ef9f13a79ea21bbf7dd329a09b'],
  ['arcanum1.dat', '7a3ce000b1765f5c11d5af7c3b0126ae5e2ba5f0693dd82dd1d3e3e687f4ca31'],
  ['arcanum2.dat', '3f7e9faa639e83b235b6dda13b303b324043850bead6ee1e0d43be4a0e0e6ce7'],
  ['arcanum3.dat', '3759a19a70c56b98bc393d245984749363ecbb633c04ab439c4b16a5af551370'],
] as const
const MODULE_ARCHIVES = [
  ['modules/Arcanum.dat', '534cee358d41868a68f3468da4417b0269335757452a5f0dcc32a98be3b50c99'],
  ['modules/arcanum.patch0', '52ee07f97388ea465c83a83a34730699c1d8890fb615e4c5dee90429698e983f'],
] as const

const ART_MES_TABLES = [
  'wall/structure',
  'wall/wallname',
  'portal/portal',
  'scenery/scenery',
  'container/container',
  'item/item_ground',
  'item/item_inven',
  'item/item_paper',
  'item/item_schematic',
  'light/light',
  'roof/roofname',
  'monster/monster',
  'unique_npc/unique_npc',
] as const

type Archive = { handle: FileHandle; source: string; sha256: string; stat: Stats }
type Supplier = { archive: Archive; member: OriginalDatMember } | { loose: string }

export interface ImportRetailOptions {
  /**
   * Which maps to materialize into `archives/arcanum-maps.oamod`:
   *  - `'entry'` (default): converts the campaign entry map (`entryMapId`) for fast imports
   *  - `'all'`: converts all maps with `.sec` geometry
   *  - `'none'`: skips `arcanum-maps.oamod`
   *  - `readonly string[]`: converts the named maps (case-insensitive)
   */
  readonly maps?: 'entry' | 'all' | 'none' | readonly string[]
  /** When true, converts referenced `.art` sprites/tiles into PNG8 atlases inside `archives/arcanum-gfx.oamod`. */
  readonly includeArt?: boolean
  /** When true (default), converts `art/interface/*.art`, `tig.dat` UI sprites, `worldmap`, and inventory item icons into `archives/arcanum-gui.oamod`. */
  readonly includeGui?: boolean
  /** When true, also converts & 2x AI-upscales (`ArtCNN_C4F32_DS`) all retail `.bik` movies into `moviesOutDir` (defaults to `<outDir>/movies`). */
  readonly includeMovies?: boolean
  /** Destination directory for AI-upscaled `.webm` movies when `includeMovies` is true. */
  readonly moviesOutDir?: string
  /** When true, converts all 238+ `.mes` tables, `players/*.mpc` pregen heroes, and `facwalk.*` walk masks into UTF-8 JSON. */
  readonly includeMesCatalog?: boolean
  /** When true, transcodes 100% of retail music `.mp3`, SFX/ambient `.wav`, UI `.snd`, and 2,657 speech `.mp3` clips to `.opus`. */
  readonly includeAudio?: boolean
  /** When true, converts all 115 `.tmi` + 61,544 `.bmp` townmap grids into stitched lossless `.webp` charts + `.json` metadata. */
  readonly includeTownmaps?: boolean
  /** Shared destination directory for `mes-catalog/`, `players/`, `facades/`, `sound/`, and `townmaps/` (defaults to `<outDir>`). */
  readonly modernAssetsOutDir?: string
  /** Text/JSON compression inside `.oamod` archives (`'zstd'` default, or `'deflate'`). */
  readonly compression?: OamodTextCompression
  /** Verify pinned retail 1.0.7.4 SHA-256 hashes (true by default; set false for synthetic test fixtures). */
  readonly verifyRetailHashes?: boolean
  /** Character encoding of retail `.dlg` and `.mes` source files (`windows-1252` default; use `windows-1250`, `windows-1251`, `windows-1253`, `windows-1257`, or `utf-8` for localized EU installs). */
  readonly sourceEncoding?: 'windows-1252' | 'windows-1250' | 'windows-1251' | 'windows-1253' | 'windows-1257' | 'utf-8'
}

export interface GuiSpriteFrameEntry {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export interface GuiSpriteAtlasEntry {
  readonly url: string
  readonly frames: readonly GuiSpriteFrameEntry[]
}

export interface GuiItemIconEntry {
  readonly index: number
  readonly source: string
  readonly url: string
  readonly width: number
  readonly height: number
}

function normalizeGuiSpriteKey(raw: string): string {
  return raw.replace(/[-_\s]/g, '').toLowerCase()
}

function writePngChunk(name: string, data: Uint8Array): Buffer {
  const result = Buffer.alloc(data.byteLength + 12)
  result.writeUInt32BE(data.byteLength, 0)
  result.write(name, 4, 4, 'ascii')
  result.set(data, 8)
  result.writeUInt32BE(crc32(result.subarray(4, data.byteLength + 8)), data.byteLength + 8)
  return result
}

const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const PNG_IEND = writePngChunk('IEND', Buffer.alloc(0))

function encodeHorizontalArtStripPng8(
  artBytes: Uint8Array,
  sourceEntry: string,
  normSpriteKey?: string,
): {
  readonly png: Buffer
  readonly frames: readonly GuiSpriteFrameEntry[]
  readonly width: number
  readonly height: number
} | null {
  const decoded = parseArt(artBytes, sourceEntry, { trailingData: 'preserve' })
  const palette = decoded.palettes.find(p => p.slot === 0) ?? decoded.palettes[0]
  if (!palette || decoded.frames.length === 0) return null
  const frames: GuiSpriteFrameEntry[] = []
  let totalWidth = 0
  let maxHeight = 0
  for (const frame of decoded.frames) {
    if (frame.width <= 0 || frame.height <= 0) continue
    frames.push({ left: totalWidth, top: 0, width: frame.width, height: frame.height })
    totalWidth += frame.width
    if (frame.height > maxHeight) maxHeight = frame.height
  }
  if (totalWidth <= 0 || maxHeight <= 0 || totalWidth > 16384 || maxHeight > 4096) return null

  const stride = totalWidth + 1
  const rows = Buffer.alloc(stride * maxHeight)
  let offsetX = 0
  let frameIndex = 0
  for (const frame of decoded.frames) {
    if (frame.width <= 0 || frame.height <= 0) continue
    const framePixels = normSpriteKey ? Uint8Array.from(frame.indices) : frame.indices
    if (normSpriteKey) {
      applyUiSpriteTextBlanking(normSpriteKey, frameIndex, framePixels, frame.width, frame.height)
    }
    for (let y = 0; y < frame.height; y++) {
      rows.set(framePixels.subarray(y * frame.width, (y + 1) * frame.width), y * stride + 1 + offsetX)
    }
    offsetX += frame.width
    frameIndex++
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(totalWidth, 0)
  ihdr.writeUInt32BE(maxHeight, 4)
  ihdr[8] = 8
  ihdr[9] = 3

  const rgb = Buffer.alloc(256 * 3)
  for (let i = 0; i < 256; i++) {
    const word = palette.words[i] ?? 0
    rgb[i * 3] = (word >>> 16) & 255
    rgb[i * 3 + 1] = (word >>> 8) & 255
    rgb[i * 3 + 2] = word & 255
  }

  const trns = Buffer.alloc(256, 255)
  trns[0] = 0

  const png = Buffer.concat([
    PNG_MAGIC,
    writePngChunk('IHDR', ihdr),
    writePngChunk('PLTE', rgb),
    writePngChunk('tRNS', trns),
    writePngChunk('IDAT', deflateSync(rows, { level: 9 })),
    PNG_IEND,
  ])
  return { png, frames, width: totalWidth, height: maxHeight }
}

function encodeBmp8ToPng8(
  bmpBytes: Uint8Array,
): { readonly png: Buffer; readonly width: number; readonly height: number } | null {
  if (bmpBytes.byteLength < 54 || bmpBytes[0] !== 0x42 || bmpBytes[1] !== 0x4d) return null
  const view = new DataView(bmpBytes.buffer, bmpBytes.byteOffset, bmpBytes.byteLength)
  const dataOffset = view.getUint32(10, true)
  const dibHeaderSize = view.getUint32(14, true)
  const width = view.getInt32(18, true)
  const rawHeight = view.getInt32(22, true)
  const bpp = view.getUint16(28, true)
  const compression = view.getUint32(30, true)
  if (bpp !== 8 || compression !== 0 || width <= 0 || rawHeight === 0) return null
  const topDown = rawHeight < 0
  const height = Math.abs(rawHeight)
  const paletteOffset = 14 + dibHeaderSize
  const paletteColors = Math.min(256, Math.floor((dataOffset - paletteOffset) / 4))
  if (paletteColors <= 0) return null

  const rgb = Buffer.alloc(256 * 3)
  for (let i = 0; i < paletteColors; i++) {
    const base = paletteOffset + i * 4
    rgb[i * 3] = bmpBytes[base + 2] ?? 0
    rgb[i * 3 + 1] = bmpBytes[base + 1] ?? 0
    rgb[i * 3 + 2] = bmpBytes[base] ?? 0
  }

  const bmpRowStride = (width + 3) & ~3
  if (dataOffset + bmpRowStride * height > bmpBytes.byteLength) return null

  const pngStride = width + 1
  const rows = Buffer.alloc(pngStride * height)
  for (let y = 0; y < height; y++) {
    const srcRow = topDown ? y : height - 1 - y
    const srcStart = dataOffset + srcRow * bmpRowStride
    rows.set(bmpBytes.subarray(srcStart, srcStart + width), y * pngStride + 1)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 3

  const png = Buffer.concat([
    PNG_MAGIC,
    writePngChunk('IHDR', ihdr),
    writePngChunk('PLTE', rgb),
    writePngChunk('IDAT', deflateSync(rows, { level: 9 })),
    PNG_IEND,
  ])
  return { png, width, height }
}

async function writeGuiOamodArchive(
  game: string,
  archivesOutDir: string,
  resources: ReadonlyMap<string, Supplier>,
  artMesMap: ReadonlyMap<string, ReadonlyMap<number, string>>,
  compression: OamodTextCompression,
): Promise<OamodArchiveReceipt | null> {
  const guiWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-gui.oamod'), {
    defaultTextCompression: compression,
  })
  try {
    const guiImages: Record<string, GuiSpriteAtlasEntry> = {}
    const candidates: { normKey: string; resourceKey: string; priority: number }[] = []

    for (const key of resources.keys()) {
      const lower = key.toLowerCase()
      if (lower.startsWith('art/interface/') && lower.endsWith('.art')) {
        const base = lower.slice('art/interface/'.length, -4)
        if (!base.includes('/')) {
          candidates.push({ normKey: normalizeGuiSpriteKey(base), resourceKey: key, priority: 2 })
        }
      } else if (lower.startsWith('art/') && lower.endsWith('.art') && !lower.slice(4).includes('/')) {
        const base = lower.slice(4, -4)
        candidates.push({ normKey: normalizeGuiSpriteKey(base), resourceKey: key, priority: 1 })
      }
    }

    // Prefer art/interface/*.art (priority 2) over tig.dat art/*.art (priority 1)
    candidates.sort((a, b) => b.priority - a.priority || (a.normKey < b.normKey ? -1 : a.normKey > b.normKey ? 1 : 0))
    const seenKeys = new Set<string>()

    for (const item of candidates) {
      if (!item.normKey || seenKeys.has(item.normKey)) continue
      const sup = resources.get(item.resourceKey)
      if (!sup) continue
      try {
        const bytes = await readSupplierBytes(game, sup)
        const strip = encodeHorizontalArtStripPng8(bytes, item.resourceKey, item.normKey)
        if (!strip) continue
        const spritePath = `gui/sprites/${item.normKey}.png`
        guiWriter.addEntry({ path: spritePath, data: strip.png, compression: 'store' })
        guiImages[item.normKey] = {
          url: spritePath,
          frames: strip.frames,
        }
        seenKeys.add(item.normKey)
      } catch {
        // Skip corrupt or unsupported optional interface art entry cleanly
      }
    }

    // Worldmap: stitch 64 `smallmapchunks001..064.bmp` (8x8 x 250x250 = 2000x2000) into `worldmap`
    // and export `worldmap/map_zoomed.bmp` (365x365) as `worldmapwhole`
    const worldmapWholeSup = resources.get('worldmap/map_zoomed.bmp')
    if (worldmapWholeSup && !seenKeys.has('worldmapwhole')) {
      try {
        const bmpBytes = await readSupplierBytes(game, worldmapWholeSup)
        const encoded = encodeBmp8ToPng8(bmpBytes)
        if (encoded) {
          const spritePath = 'gui/sprites/worldmapwhole.png'
          guiWriter.addEntry({ path: spritePath, data: encoded.png, compression: 'store' })
          guiImages.worldmapwhole = {
            url: spritePath,
            frames: [{ left: 0, top: 0, width: encoded.width, height: encoded.height }],
          }
          seenKeys.add('worldmapwhole')
        }
      } catch {
        // Optional overview worldmap bitmap
      }
    }

    if (!seenKeys.has('worldmap')) {
      try {
        const gridCols = 8
        const gridRows = 8
        const tileW = 250
        const tileH = 250
        const fullW = gridCols * tileW
        const fullH = gridRows * tileH
        const pngStride = fullW * 3 + 1
        const rgbRows = Buffer.alloc(pngStride * fullH)
        let stitchedChunks = 0
        for (let idx = 1; idx <= 64; idx++) {
          const chunkName = `worldmap/smallmapchunks${String(idx).padStart(3, '0')}.bmp`
          const sup = resources.get(chunkName)
          if (!sup) continue
          const bmp = await readSupplierBytes(game, sup)
          if (bmp.byteLength < 54 || bmp[0] !== 0x42 || bmp[1] !== 0x4d) continue
          const view = new DataView(bmp.buffer, bmp.byteOffset, bmp.byteLength)
          const dataOff = view.getUint32(10, true)
          const dibSize = view.getUint32(14, true)
          const w = view.getInt32(18, true)
          const rawH = view.getInt32(22, true)
          const bpp = view.getUint16(28, true)
          if (bpp !== 8 || w !== tileW || Math.abs(rawH) !== tileH) continue
          const topDown = rawH < 0
          const palOff = 14 + dibSize
          const bmpStride = (w + 3) & ~3
          const tileCol = (idx - 1) % gridCols
          const tileRow = Math.floor((idx - 1) / gridCols)
          const destX0 = tileCol * tileW
          const destY0 = tileRow * tileH
          for (let y = 0; y < tileH; y++) {
            const srcRow = topDown ? y : tileH - 1 - y
            const srcBase = dataOff + srcRow * bmpStride
            const dstBase = (destY0 + y) * pngStride + 1 + destX0 * 3
            for (let x = 0; x < tileW; x++) {
              const cIdx = bmp[srcBase + x] ?? 0
              const pBase = palOff + cIdx * 4
              rgbRows[dstBase + x * 3] = bmp[pBase + 2] ?? 0
              rgbRows[dstBase + x * 3 + 1] = bmp[pBase + 1] ?? 0
              rgbRows[dstBase + x * 3 + 2] = bmp[pBase] ?? 0
            }
          }
          stitchedChunks++
        }
        if (stitchedChunks === 64) {
          const ihdr = Buffer.alloc(13)
          ihdr.writeUInt32BE(fullW, 0)
          ihdr.writeUInt32BE(fullH, 4)
          ihdr[8] = 8
          ihdr[9] = 2 // 24-bit RGB
          const fullPng = Buffer.concat([
            PNG_MAGIC,
            writePngChunk('IHDR', ihdr),
            writePngChunk('IDAT', deflateSync(rgbRows, { level: 6 })),
            PNG_IEND,
          ])
          const spritePath = 'gui/sprites/worldmap.png'
          guiWriter.addEntry({ path: spritePath, data: fullPng, compression: 'store' })
          guiImages.worldmap = {
            url: spritePath,
            frames: [{ left: 0, top: 0, width: fullW, height: fullH }],
          }
          seenKeys.add('worldmap')
        } else if (guiImages.worldmapwhole) {
          guiImages.worldmap = guiImages.worldmapwhole
          seenKeys.add('worldmap')
        }
      } catch {
        if (guiImages.worldmapwhole) {
          guiImages.worldmap = guiImages.worldmapwhole
          seenKeys.add('worldmap')
        }
      }
    }

    // PC & NPC Portraits (`portrait/*.bmp`)
    const portraits: Record<
      string,
      {
        readonly id: string
        readonly url: string
        readonly width: number
        readonly height: number
        readonly big: boolean
      }
    > = {}
    for (const key of [...resources.keys()].sort()) {
      const lower = key.toLowerCase()
      if (!lower.startsWith('portrait/') || !lower.endsWith('.bmp')) continue
      const base = lower.slice('portrait/'.length, -4)
      if (!base || base.includes('/')) continue
      const sup = resources.get(key)
      if (!sup) continue
      try {
        const bmpBytes = await readSupplierBytes(game, sup)
        const encoded = encodeBmp8ToPng8(bmpBytes)
        if (!encoded) continue
        const portPath = `gui/portraits/${base}.png`
        guiWriter.addEntry({ path: portPath, data: encoded.png, compression: 'store' })
        const big = base.endsWith('_b')
        portraits[base] = {
          id: base,
          url: portPath,
          width: encoded.width,
          height: encoded.height,
          big,
        }
        const spriteKey = `portrait${normalizeGuiSpriteKey(base)}`
        if (!seenKeys.has(spriteKey)) {
          guiImages[spriteKey] = {
            url: portPath,
            frames: [{ left: 0, top: 0, width: encoded.width, height: encoded.height }],
          }
          seenKeys.add(spriteKey)
        }
      } catch {
        // Skip corrupt optional portrait bitmap
      }
    }

    // Inventory & schematic item icons (`art/item/item_inven.mes` + `art/item/item_schematic.mes`)
    const itemIcons: Record<string, GuiItemIconEntry> = {}
    const schematicIcons: Record<string, GuiItemIconEntry> = {}
    for (const [tableName, target] of [
      ['item/item_inven', itemIcons],
      ['item/item_schematic', schematicIcons],
    ] as const) {
      let table = artMesMap.get(tableName)
      if (!table) {
        const sup = resources.get(`art/${tableName}.mes`)
        if (sup) {
          try {
            table = parseOriginalMes(await readSupplierBytes(game, sup))
          } catch {
            table = undefined
          }
        }
      }
      if (!table) continue
      const prefix = tableName === 'item/item_inven' ? 'gui/items' : 'gui/schematics'
      for (const [index, rawFile] of [...table.entries()].sort(([a], [b]) => a - b)) {
        const cleanFile = rawFile.trim().replaceAll('\\', '/')
        if (!cleanFile) continue
        const resourceKey = originalDatPath(`art/item/${cleanFile}`)
        const sup = resources.get(resourceKey)
        if (!sup) continue
        try {
          const bytes = await readSupplierBytes(game, sup)
          const strip = encodeHorizontalArtStripPng8(bytes, resourceKey)
          if (!strip || strip.frames.length === 0) continue
          const first = strip.frames[0]!
          const iconPath = `${prefix}/${index}.png`
          guiWriter.addEntry({ path: iconPath, data: strip.png, compression: 'store' })
          target[String(index)] = {
            index,
            source: cleanFile,
            url: iconPath,
            width: first.width,
            height: first.height,
          }
          const baseName = cleanFile.toLowerCase().endsWith('.art') ? cleanFile.slice(0, -4) : cleanFile
          const normItemKey = normalizeGuiSpriteKey(baseName)
          if (normItemKey && !seenKeys.has(normItemKey)) {
            guiImages[normItemKey] = {
              url: iconPath,
              frames: strip.frames,
            }
            seenKeys.add(normItemKey)
          }
        } catch {
          // Optional missing item art skipped cleanly
        }
      }
    }

    if (Object.keys(guiImages).length === 0) {
      await guiWriter.abort()
      return null
    }

    guiWriter.addEntry({ path: 'gui/gui-images.json', data: jsonBytes(guiImages) })
    guiWriter.addEntry({
      path: 'gui/item-icons.json',
      data: jsonBytes({ inventory: itemIcons, schematics: schematicIcons }),
    })
    guiWriter.addEntry({ path: 'gui/portraits.json', data: jsonBytes(portraits) })
    return await guiWriter.finalize()
  } catch (err) {
    await guiWriter.abort()
    throw err
  }
}

const jsonBytes = (value: unknown): Buffer => Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')

async function readSlice(handle: FileHandle, offset: number, length: number): Promise<Buffer> {
  const bytes = Buffer.alloc(length)
  let filled = 0
  while (filled < length) {
    const { bytesRead } = await handle.read(bytes, filled, length - filled, offset + filled)
    if (bytesRead === 0) throw new Error('Archive ended unexpectedly during read')
    filled += bytesRead
  }
  return bytes
}

async function openInput(root: string, rel: string): Promise<FileHandle> {
  const filename = path.join(root, rel)
  if ((await realpath(filename)) !== filename) throw new Error(`Symlink input rejected: ${rel}`)
  return open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
}

async function verifyFileHash(
  handle: FileHandle,
  source: string,
  expected: string | null,
): Promise<{ stat: Stats; sha256: string }> {
  const before = await handle.stat()
  if (!before.isFile()) throw new Error(`Expected regular file at ${source}`)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(source, { fd: handle.fd, start: 0, autoClose: false })) hash.update(chunk)
  const digest = hash.digest('hex')
  const after = await handle.stat()
  if (before.size !== after.size || before.ino !== after.ino || (expected !== null && digest !== expected)) {
    throw new Error(`Unsupported or modified retail input ${source} (expected ${expected} for ${RETAIL_FULL_PROFILE})`)
  }
  return { stat: before, sha256: digest }
}

async function readSupplierBytes(game: string, supplier: Supplier): Promise<Buffer> {
  if ('loose' in supplier) {
    const handle = await openInput(game, supplier.loose)
    try {
      const st = await handle.stat()
      return await readSlice(handle, 0, st.size)
    } finally {
      await handle.close()
    }
  }
  const { archive, member } = supplier
  if (member.packedByteLength === 0) return Buffer.alloc(0)
  const raw = await readSlice(archive.handle, member.dataOffset, member.packedByteLength)
  return member.storage === 'zlib' ? inflateSync(raw) : raw
}

async function indexArchive(
  game: string,
  source: string,
  expectedSha: string | null,
  required: boolean,
  archives: Archive[],
  resources: Map<string, Supplier>,
): Promise<void> {
  const candidate = path.join(game, source)
  if (!required) {
    try {
      const st = await lstat(candidate)
      if (!st.isFile()) return
    } catch {
      return
    }
  }
  const handle = await openInput(game, source)
  let archive: Archive
  try {
    const verified = await verifyFileHash(handle, source, expectedSha)
    archive = { handle, source, sha256: verified.sha256, stat: verified.stat }
  } catch (error) {
    await handle.close()
    throw error
  }
  archives.push(archive)
  const size = archive.stat.size
  const footer = parseOriginalDatFooter(await readSlice(handle, size - 24, 24), size, source)
  const dirLen = size - footer.directoryTableOffset - (footer.variant === 'DAT1' ? 28 : 12)
  if (dirLen < 8 || dirLen > ORIGINAL_DAT_DIRECTORY_MAX_BYTES) {
    throw new Error(`DAT directory out of bounds in ${source}`)
  }
  const directory = await readSlice(handle, footer.directoryTableOffset, dirLen)
  for (const member of parseOriginalDatDirectory(directory, footer)) {
    resources.set(member.path, { archive, member })
  }
}

async function indexLoose(game: string, root: string, resources: Map<string, Supplier>): Promise<void> {
  const base = path.join(game, root)
  try {
    if (!(await lstat(base)).isDirectory()) return
  } catch {
    return
  }
  async function visit(rel: string): Promise<void> {
    for (const entry of await readdir(path.join(base, rel), { withFileTypes: true })) {
      const joined = path.posix.join(rel, entry.name)
      if (entry.isSymbolicLink()) throw new Error(`Symlink rejected in loose retail directory: ${root}/${joined}`)
      if (entry.isDirectory()) {
        await visit(joined)
      } else if (entry.isFile()) {
        resources.set(originalDatPath(joined), { loose: `${root}/${joined}` })
      }
    }
  }
  await visit('')
}

function fallbackVisualForRawArtId(rawId: number): Readonly<Record<string, unknown>> {
  const kind = rawId >>> 28
  const names: Record<number, string> = {
    0: 'Tile',
    1: 'Critter',
    2: 'Critter',
    3: 'Interface',
    4: 'Item',
    5: 'Scenery',
    6: 'Wall',
    7: 'Facade',
    8: 'Portal',
    9: 'Light',
    10: 'Roof',
  }
  return Object.freeze({
    type: names[kind] ?? 'Scenery',
    resource: `OriginalArt/${kind}/${(rawId >>> 0).toString(16).padStart(8, '0')}`,
    originalArtId: rawId >>> 0,
  })
}

/** Original custom-creation race -> art body table, Arcanum.exe 0x5C5170.
 * Mirrors ORIGINAL_CREATION_BODY_TABLE in agate CharacterCreation.ts (kept
 * local because Node's native .mts loader cannot resolve that module's
 * extensionless imports); a unit test asserts both tables are identical. */
export const ORIGINAL_CREATION_BODY_TABLE = Object.freeze([0, 1, 4, 4, 2, 2, 0, 3] as const)

/** Player body animations carried over for a chosen hero: Stand, Walk, Run. */
export const HERO_BODY_ANIMATIONS = Object.freeze([0, 1, 6] as const)

/**
 * Distinct Critter ART body/gender selectors (bits 24..26 / 27) of the twelve
 * legal original race/gender combinations. Bodies come from the original
 * custom-creation table (Arcanum.exe 0x5C5170); a female Elf/Half-Elf body 4
 * is normalized to the Human female body exactly as TIG name_normalize_aid
 * does, so it is not requested separately.
 */
export function originalHeroBodySelectors(): readonly { readonly body: number; readonly gender: 0 | 1 }[] {
  const femaleRaces = new Set([0, 2, 3, 6])
  const seen = new Set<string>(),
    out: { body: number; gender: 0 | 1 }[] = []
  for (let race = 0; race < ORIGINAL_CREATION_BODY_TABLE.length; race++) {
    for (const gender of [1, 0] as const) {
      if (gender === 0 && !femaleRaces.has(race)) continue
      const table = ORIGINAL_CREATION_BODY_TABLE[race]!
      const body = table === 4 && gender === 0 ? 0 : table
      const key = `${body}:${gender}`
      if (!seen.has(key)) {
        seen.add(key)
        out.push({ body, gender })
      }
    }
  }
  return out
}

/** Packed AIDs of the PC's current outfit for each hero body and animation. */
export function originalHeroBodyAnimationAids(
  currentAid: number,
  animations: readonly number[] = HERO_BODY_ANIMATIONS,
): readonly number[] {
  if (!Number.isSafeInteger(currentAid) || currentAid >>> 28 !== 2)
    throw new Error('Hero body art requires a Critter PC AID')
  const out: number[] = []
  for (const { body, gender } of originalHeroBodySelectors()) {
    const base = ((currentAid & ~((7 << 24) | (1 << 27))) | (body << 24) | (gender << 27)) >>> 0
    for (const animation of animations) out.push(((base & ~0x7c0) | (animation << 6)) >>> 0)
  }
  return out
}

export async function importFullRetailWorld(
  gameDir: string,
  outDir: string,
  options?: ImportRetailOptions,
): Promise<{
  readonly profile: typeof RETAIL_FULL_PROFILE
  readonly totalResources: number
  readonly mapCount: number
  readonly convertedMapCount: number
  readonly sectorCount: number
  readonly convertedSectorCount: number
  readonly convertedMobileCount: number
  readonly prototypeCount: number
  readonly jumpPointCount: number
  readonly scriptCount: number
  readonly dialogueCount: number
  readonly spellCount: number
  readonly schematicCount: number
  readonly backgroundCount: number
  readonly archives: readonly {
    readonly name: string
    readonly entryCount: number
    readonly byteLength: number
    readonly sha256: string
  }[]
  readonly manifestHash: string
}> {
  const verifyHashes = options?.verifyRetailHashes ?? true
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const mapSelection = options?.maps ?? 'entry'
  const includeArt = options?.includeArt ?? false
  const includeGui = options?.includeGui ?? true
  const sourceEncoding = options?.sourceEncoding ?? 'windows-1252'

  const game = await realpath(gameDir)
  await mkdir(path.dirname(path.resolve(outDir)), { recursive: true })
  const parent = await realpath(path.dirname(path.resolve(outDir)))
  const output = path.join(parent, path.basename(path.resolve(outDir)))
  const rel = path.relative(game, output)
  if (rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel))) {
    throw new Error('Output directory must be outside the original Arcanum installation')
  }

  if (verifyHashes) {
    const exe = await openInput(game, EXECUTABLE[0])
    try {
      await verifyFileHash(exe, EXECUTABLE[0], EXECUTABLE[1])
    } finally {
      await exe.close()
    }
  }

  const archives: Archive[] = []
  const resources = new Map<string, Supplier>()

  try {
    for (const [source, expected] of BASE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'data', resources)
    for (const [source, expected] of MODULE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'modules/Arcanum', resources)

    const mapListSupplier = resources.get('rules/maplist.mes')
    if (!mapListSupplier) throw new Error('Missing rules/maplist.mes in retail installation')
    const mapList = parseOriginalMapList(await readSupplierBytes(game, mapListSupplier), 'rules/maplist.mes')

    const sectorsByMap = new Map<string, string[]>()
    const mobsByMap = new Map<string, string[]>()
    const scriptKeys: string[] = []
    const dialogueKeys: string[] = []
    const prototypeKeys: string[] = []

    for (const key of resources.keys()) {
      if (key.startsWith('maps/') && key.endsWith('.sec')) {
        const parts = key.split('/')
        if (parts.length >= 3) {
          const mapKey = parts[1]!
          const list = sectorsByMap.get(mapKey) ?? []
          list.push(key)
          sectorsByMap.set(mapKey, list)
        }
      } else if (key.startsWith('maps/') && key.endsWith('.mob')) {
        const parts = key.split('/')
        if (parts.length >= 3) {
          const mapKey = parts[1]!
          const list = mobsByMap.get(mapKey) ?? []
          list.push(key)
          mobsByMap.set(mapKey, list)
        }
      } else if (key.startsWith('scr/') && key.endsWith('.scr')) scriptKeys.push(key)
      else if (key.startsWith('dlg/') && key.endsWith('.dlg')) dialogueKeys.push(key)
      else if (key.startsWith('proto/') && key.endsWith('.pro')) prototypeKeys.push(key)
    }
    scriptKeys.sort()
    dialogueKeys.sort()
    prototypeKeys.sort()

    // Prepare optional visual ART resolver if art MES tables exist in source
    const artMesMap = new Map<string, ReadonlyMap<number, string>>()
    let hasAllArtMes = true
    for (const name of ART_MES_TABLES) {
      const key = `art/${name}.mes`
      const sup = resources.get(key)
      if (!sup) {
        hasAllArtMes = false
        break
      }
      artMesMap.set(key, parseOriginalMes(await readSupplierBytes(game, sup)))
    }
    const missingArtSup = resources.get('art/missing.dat')
    const missingArtBytes = missingArtSup ? await readSupplierBytes(game, missingArtSup) : null
    const canResolveVisualArt = hasAllArtMes && missingArtBytes !== null

    const resolvedArtCache = new Map<
      number,
      { sourceEntry: string; resourcePath: string; visual: Readonly<Record<string, unknown>> }
    >()
    const referencedArtSources = new Map<string, string>() // resourcePath -> sourceEntry (only arts needed by PC + converted maps)

    const resolveArt = async (
      rawId: number,
      markForAtlasExport = false,
    ): Promise<{ sourceEntry: string; resourcePath: string; visual: Readonly<Record<string, unknown>> }> => {
      const cached = resolvedArtCache.get(rawId)
      if (cached) {
        if (markForAtlasExport && cached.sourceEntry) {
          referencedArtSources.set(cached.resourcePath, cached.sourceEntry)
        }
        return cached
      }
      if (canResolveVisualArt && missingArtBytes) {
        try {
          const identity = resolveOriginalVisualArt(rawId, { mes: artMesMap, missingArt: missingArtBytes })
          const artSup = resources.get(originalDatPath(identity.sourceEntry))
          if (artSup) {
            const artBytes = await readSupplierBytes(game, artSup)
            const parsed = parseArt(artBytes, identity.sourceEntry, { trailingData: 'preserve' })
            const presented = applyOriginalVisualArtPresentation(identity, {
              sourceFlags: parsed.header.flags,
              storedRotations: parsed.storedRotations,
              framesPerRotation: parsed.header.framesPerRotation,
              paletteSlots: parsed.palettes.map(p => p.slot),
              sourceSha256: parsed.sha256,
            })
            const entry = {
              sourceEntry: originalDatPath(presented.sourceEntry),
              resourcePath: presented.resourcePath,
              visual: presented.visual,
            }
            resolvedArtCache.set(rawId, entry)
            if (markForAtlasExport) {
              referencedArtSources.set(entry.resourcePath, entry.sourceEntry)
            }
            return entry
          }
        } catch {
          // Fall back to deterministic metadata descriptor if an optional ART member is absent
        }
      }
      const fallback = {
        sourceEntry: '',
        resourcePath: `OriginalArt/${rawId >>> 28}/${(rawId >>> 0).toString(16).padStart(8, '0')}`,
        visual: fallbackVisualForRawArtId(rawId),
      }
      resolvedArtCache.set(rawId, fallback)
      return fallback
    }

    // Pre-warm art cache helper for synchronous projectOriginalEntity callback
    const prewarmRecordArt = async (record: OriginalObjectRecord, markForAtlasExport = false): Promise<void> => {
      for (const [key, val] of Object.entries(record.fields)) {
        if (typeof val === 'number' && val !== 0 && (key.includes('AID') || (val > 0 && val >>> 28 <= 10))) {
          const u32 = val >>> 0
          if (u32 >>> 28 <= 14) {
            await resolveArt(u32, markForAtlasExport)
          }
        }
      }
    }

    const startMapDef = mapList.maps.find(m => m.type === 'START_MAP') ?? mapList.maps[0]!
    const startMap = startMapDef.name
    const archivesOutDir = path.join(output, 'archives')
    await mkdir(archivesOutDir, { recursive: true, mode: 0o700 })
    const archiveReceipts: OamodArchiveReceipt[] = []

    // ========================================================================
    // 1. Convert Prototypes + Rules -> archives/arcanum-core.oamod
    // ========================================================================
    const prototypesById = new Map<number, OriginalObjectRecord>()
    const prototypeBank: Record<string, unknown> = {}
    const coreWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-core.oamod'), {
      defaultTextCompression: compression,
    })
    let convertedPrototypeCount = 0
    const prototypeDiagnostics: { prototype: number; sourceEntry: string; fallbackReason: string }[] = []

    try {
      for (const protoKey of prototypeKeys) {
        const sup = resources.get(protoKey)
        if (!sup) continue
        const bytes = await readSupplierBytes(game, sup)
        const record = parseOriginalPrototype(bytes, protoKey)
        prototypesById.set(record.prototype, record)
        await prewarmRecordArt(record)
        let relProtoPath: string
        let protoDoc: Record<string, Record<string, unknown>>
        try {
          const projected = projectOriginalEntity(record, record, {
            mapName: startMap,
            prototype: true,
            resolveArt: rawId => resolvedArtCache.get(rawId >>> 0)?.visual ?? fallbackVisualForRawArtId(rawId >>> 0),
          })
          relProtoPath = projected.relativePath
          protoDoc = projected.document
        } catch (err) {
          relProtoPath = `Prototypes/${record.type}/${record.prototype}.json`
          const currentAid = typeof record.fields.CURRENT_AID === 'number' ? record.fields.CURRENT_AID >>> 0 : 0
          protoDoc = {
            Base: {
              id: String(record.prototype),
              type: record.type,
              prototype: record.prototype,
              ...(typeof record.fields.NAME === 'number' ? { nameIndex: record.fields.NAME } : {}),
              ...(currentAid > 0
                ? { resource: resolvedArtCache.get(currentAid)?.visual ?? fallbackVisualForRawArtId(currentAid) }
                : {}),
            },
            ...(record.type === 'Generic' ? { Generic: {} } : {}),
          }
          prototypeDiagnostics.push({
            prototype: record.prototype,
            sourceEntry: protoKey,
            fallbackReason: err instanceof Error ? err.message : String(err),
          })
        }
        coreWriter.addEntry({ path: relProtoPath, data: jsonBytes(protoDoc) })
        prototypeBank[String(record.prototype)] = protoDoc
        convertedPrototypeCount++

        if (record.prototype === 16086 && record.type === 'Pc') {
          const currentAid = typeof record.fields.CURRENT_AID === 'number' ? record.fields.CURRENT_AID >>> 0 : 0
          if (currentAid > 0 && currentAid >>> 28 === 2) {
            // Ensure Stand (0), Walk (1), and Run (6) animations for PC 16086 are exported to arcanum-gfx.oamod,
            // for its own body and for every body a chosen original hero can wear.
            for (const animAid of originalHeroBodyAnimationAids(currentAid)) {
              await resolveArt(animAid, true)
            }
          }
          const playerDoc = structuredClone(protoDoc)
          if (playerDoc.Base) playerDoc.Base.location = [...startMapDef.location]
          if (playerDoc.Critter) {
            playerDoc.Critter = { ...playerDoc.Critter, inventory: [], inventoryIndex: 0, inventorySource: 0 }
          }
          coreWriter.addEntry({ path: '16086.json', data: jsonBytes(playerDoc) })
        }
      }

      coreWriter.addEntry({ path: 'Prototypes/Bank.json', data: jsonBytes(prototypeBank) })

      let totalSectors = 0
      let totalJumpPoints = 0
      const parsedMaps: Record<string, unknown>[] = []
      const parsedJumpPoints: Record<string, unknown>[] = []
      const mapPropertiesByKey = new Map<string, ReturnType<typeof parseOriginalMapProperties>>()
      const mapInfoByKey = new Map<string, OriginalMapInfo>()
      const terrainDefByKey = new Map<string, OriginalTerrainDefinition>()
      const sectorBlockingByKey = new Map<string, OriginalSectorBlockingFile>()

      for (const mapDef of mapList.maps) {
        const mapKey = mapDef.name.toLowerCase()
        const mapSectors = (sectorsByMap.get(mapKey) ?? []).sort()
        totalSectors += mapSectors.length
        const prpSupplier = resources.get(`maps/${mapKey}/map.prp`)
        let properties: ReturnType<typeof parseOriginalMapProperties> | null = null
        if (prpSupplier) {
          try {
            properties = parseOriginalMapProperties(
              await readSupplierBytes(game, prpSupplier),
              `maps/${mapKey}/map.prp`,
            )
            mapPropertiesByKey.set(mapKey, properties)
          } catch {
            properties = null
          }
        }
        const mapInfoSupplier = resources.get(`maps/${mapKey}/mapinfo.txt`)
        let mapInfo: OriginalMapInfo | null = null
        if (mapInfoSupplier) {
          try {
            mapInfo = parseOriginalMapInfo(
              await readSupplierBytes(game, mapInfoSupplier),
              `maps/${mapKey}/mapinfo.txt`,
            )
            mapInfoByKey.set(mapKey, mapInfo)
          } catch {
            mapInfo = null
          }
        }
        const tdfSupplier = resources.get(`maps/${mapKey}/terrain.tdf`)
        let terrainDef: OriginalTerrainDefinition | null = null
        if (tdfSupplier) {
          try {
            terrainDef = parseOriginalTerrainDefinition(
              await readSupplierBytes(game, tdfSupplier),
              `maps/${mapKey}/terrain.tdf`,
            )
            terrainDefByKey.set(mapKey, terrainDef)
          } catch {
            terrainDef = null
          }
        }
        const sbfSupplier = resources.get(`maps/${mapKey}/map.sbf`)
        let sectorBlocking: OriginalSectorBlockingFile | null = null
        if (sbfSupplier) {
          try {
            sectorBlocking = parseOriginalSectorBlockingFile(
              await readSupplierBytes(game, sbfSupplier),
              `maps/${mapKey}/map.sbf`,
            )
            sectorBlockingByKey.set(mapKey, sectorBlocking)
          } catch {
            sectorBlocking = null
          }
        }
        const jmpSupplier = resources.get(`maps/${mapKey}/map.jmp`)
        if (jmpSupplier) {
          try {
            const jp = parseOriginalJumpPoints(await readSupplierBytes(game, jmpSupplier), `maps/${mapKey}/map.jmp`)
            totalJumpPoints += jp.points.length
            parsedJumpPoints.push({
              mapId: mapDef.name,
              runtimeMapId: mapDef.runtimeMapId,
              points: jp.points,
            })
          } catch {
            /* retain valid maps */
          }
        }
        parsedMaps.push({
          registryKey: mapDef.registryKey,
          runtimeMapId: mapDef.runtimeMapId,
          name: mapDef.name,
          type: mapDef.type,
          start: mapDef.location,
          worldMap: mapDef.worldMap,
          area: mapDef.area,
          sectorCount: mapSectors.length,
          properties: properties
            ? { width: properties.width, height: properties.height, terrain: properties.terrain }
            : null,
          ...(mapInfo ? { mapInfo: { lightScheme: mapInfo.lightScheme, soundScheme: mapInfo.soundScheme } } : {}),
          ...(terrainDef
            ? {
                terrainDefinition: {
                  version: terrainDef.version,
                  flags: terrainDef.flags,
                  compressed: terrainDef.compressed,
                  widthSectors: terrainDef.widthSectors,
                  heightSectors: terrainDef.heightSectors,
                  baseTerrain: terrainDef.baseTerrain,
                  payloadByteLength: terrainDef.payloadByteLength,
                },
              }
            : {}),
          ...(sectorBlocking ? { blockedSectorCount: sectorBlocking.sectors.length } : {}),
        })
      }

      const spellSupplier = resources.get('rules/spelllist.mes')
      const spells = spellSupplier ? parseOriginalSpellList(await readSupplierBytes(game, spellSupplier)) : null

      const schematicSupplier = resources.get('rules/schematic.mes')
      const schematics = schematicSupplier
        ? parseOriginalSchematics(await readSupplierBytes(game, schematicSupplier))
        : null

      const bgSupplier = resources.get('rules/backgrnd.mes')
      const backgroundsMap = bgSupplier ? parseOriginalMes(await readSupplierBytes(game, bgSupplier)) : null
      const backgrounds = backgroundsMap ? [...backgroundsMap.entries()].map(([id, text]) => ({ id, text })) : []

      const descriptions: Record<string, string> = {}
      for (const descKey of ['oemes/oname.mes', 'mes/description.mes', 'rules/description.mes', 'mes/gamedesc.mes']) {
        const sup = resources.get(descKey)
        if (!sup) continue
        const parsedMes = parseOriginalMes(await readSupplierBytes(game, sup))
        for (const [id, text] of parsedMes.entries()) descriptions[String(id)] = text
      }

      const invenSourceSup = resources.get('rules/invensource.mes')
      const invenSourceMap = invenSourceSup ? parseOriginalMes(await readSupplierBytes(game, invenSourceSup)) : null
      const invenSources: Record<
        string,
        {
          readonly name: string
          readonly gold: readonly [number, number]
          readonly items: readonly { readonly chance: number; readonly prototype: number }[]
        }
      > = {}
      if (invenSourceMap) {
        for (const [id, rawLine] of invenSourceMap.entries()) {
          const colonIdx = rawLine.indexOf(':')
          if (colonIdx < 0) continue
          const name = rawLine.slice(0, colonIdx).trim()
          const tokens = rawLine
            .slice(colonIdx + 1)
            .trim()
            .split(/\s+/)
            .filter(Boolean)
          let gold: readonly [number, number] = [0, 0]
          const items: { readonly chance: number; readonly prototype: number }[] = []
          for (let ti = 0; ti < tokens.length; ti++) {
            const parts = tokens[ti]!.split(',')
            if (parts.length !== 2) continue
            const a = Number.parseInt(parts[0]!, 10)
            const b = Number.parseInt(parts[1]!, 10)
            if (!Number.isFinite(a) || !Number.isFinite(b)) continue
            if (ti === 0 && (b < 1000 || (a >= 50 && b < 6000))) {
              gold = [Math.max(0, Math.min(a, b)), Math.max(0, Math.max(a, b))]
            } else if (b >= 1000) {
              items.push({ chance: a, prototype: b })
            }
          }
          invenSources[String(id)] = { name, gold, items }
        }
      }

      const notesSup = resources.get('mes/gamenote.mes')
      const notesMap = notesSup ? parseOriginalMes(await readSupplierBytes(game, notesSup)) : null
      const gameNotes: Record<string, string> = {}
      if (notesMap) {
        for (const [id, text] of notesMap.entries()) gameNotes[String(id)] = text
      }

      const areaSup = resources.get('mes/gamearea.mes')
      const areaMap = areaSup ? parseOriginalMes(await readSupplierBytes(game, areaSup)) : null
      const gameAreas: Record<
        string,
        {
          readonly id: number
          readonly name: string
          readonly description: string
          readonly tile: readonly [number, number]
          readonly labelOffset: readonly [number, number]
        }
      > = {}
      if (areaMap) {
        for (const [id, rawLine] of areaMap.entries()) {
          if (id <= 0) continue
          // Format: "90226, 84176, 0, 0 /Shrouded Hills/A small mining town." (note: raw coords are Y, X -> runtime tile [X, Y])
          const slashParts = rawLine.split('/')
          const coordNums = (slashParts[0] ?? '').split(',').map(s => Number.parseInt(s.trim(), 10))
          if (coordNums.length < 2 || !Number.isFinite(coordNums[0]) || !Number.isFinite(coordNums[1])) continue
          const rawY = coordNums[0]!
          const rawX = coordNums[1]!
          const offX = Number.isFinite(coordNums[2]) ? coordNums[2]! : 0
          const offY = Number.isFinite(coordNums[3]) ? coordNums[3]! : 0
          const name = (slashParts[1] ?? `Area #${id}`).trim()
          const description = (slashParts[2] ?? '').trim()
          if (rawX > 0 && rawY > 0) {
            gameAreas[String(id)] = {
              id,
              name,
              description,
              tile: [rawX, rawY],
              labelOffset: [offX, offY],
            }
          }
        }
      }

      const questLogSup = resources.get('mes/gamequestlog.mes')
      const questLogMap = questLogSup ? parseOriginalMes(await readSupplierBytes(game, questLogSup)) : null
      const questsByCode: Record<string, string> = {}
      if (questLogMap) {
        for (const [id, text] of questLogMap.entries()) {
          if (text.trim()) questsByCode[String(id)] = text.trim()
        }
      }

      const rumorsSup = resources.get('mes/game_rd_npc_m2m.mes')
      const rumorsMap = rumorsSup ? parseOriginalMes(await readSupplierBytes(game, rumorsSup)) : null
      const rumorsByCode: Record<string, string> = {}
      if (rumorsMap) {
        for (const [id, text] of rumorsMap.entries()) {
          const clean = text.trim()
          if (!clean) continue
          rumorsByCode[String(id)] = clean
          if (id % 10 === 0) rumorsByCode[String(Math.trunc(id / 10))] = clean
          if (id % 10 === 1 && !rumorsByCode[String(Math.trunc(id / 10))])
            rumorsByCode[String(Math.trunc(id / 10))] = clean
        }
      }

      const repLogSup = resources.get('mes/gamereplog.mes')
      const repLogMap = repLogSup ? parseOriginalMes(await readSupplierBytes(game, repLogSup)) : null
      const reputationsByCode: Record<string, string> = {}
      if (repLogMap) {
        for (const [id, text] of repLogMap.entries()) {
          if (text.trim()) reputationsByCode[String(id)] = text.trim()
        }
      }

      const storySup = resources.get('mes/storystate.mes')
      const storyMap = storySup ? parseOriginalMes(await readSupplierBytes(game, storySup)) : null
      const storyStates: Record<string, string> = {}
      if (storyMap) {
        for (const [id, text] of storyMap.entries()) {
          if (text.trim()) storyStates[String(id)] = text.trim()
        }
      }

      coreWriter.addEntry({
        path: 'rules/RetailMaps.json',
        data: jsonBytes({
          format: 'openarcanum-retail-maps',
          version: 1,
          profile: RETAIL_FULL_PROFILE,
          mapListSha256: mapList.sha256,
          maps: parsedMaps,
        }),
      })
      coreWriter.addEntry({
        path: 'rules/RetailJumpPoints.json',
        data: jsonBytes({
          format: 'openarcanum-retail-jump-points',
          version: 1,
          totalPoints: totalJumpPoints,
          maps: parsedJumpPoints,
        }),
      })
      coreWriter.addEntry({
        path: 'rules/RetailSpells.json',
        data: jsonBytes({ format: 'openarcanum-retail-spells', version: 1, source: spells }),
      })
      coreWriter.addEntry({
        path: 'rules/RetailSchematics.json',
        data: jsonBytes({
          format: 'openarcanum-retail-schematics',
          version: 1,
          count: schematics?.length ?? 0,
          schematics: schematics ?? [],
        }),
      })
      coreWriter.addEntry({
        path: 'rules/RetailBackgrounds.json',
        data: jsonBytes({
          format: 'openarcanum-retail-backgrounds',
          version: 1,
          count: backgrounds.length,
          records: backgrounds,
        }),
      })
      coreWriter.addEntry({
        path: 'rules/Description.json',
        data: jsonBytes(descriptions),
      })
      coreWriter.addEntry({
        path: 'rules/InvenSource.json',
        data: jsonBytes(invenSources),
      })
      coreWriter.addEntry({
        path: 'rules/GameNotes.json',
        data: jsonBytes(gameNotes),
      })
      coreWriter.addEntry({
        path: 'rules/GameAreas.json',
        data: jsonBytes(gameAreas),
      })
      coreWriter.addEntry({
        path: 'rules/GameQuestLog.json',
        data: jsonBytes({
          quests: questsByCode,
          rumors: rumorsByCode,
          reputations: reputationsByCode,
          storyStates,
        }),
      })
      coreWriter.addEntry({
        path: 'rules/ConversionReport.json',
        data: jsonBytes({
          format: 'openarcanum-conversion-report',
          version: 1,
          profile: RETAIL_FULL_PROFILE,
          sourceArchives: archives.map(a => ({ path: a.source, bytes: a.stat.size, sha256: a.sha256 })),
          counts: {
            totalIndexedSourceEntries: resources.size,
            prototypes: convertedPrototypeCount,
            maps: parsedMaps.length,
            sectors: totalSectors,
            jumpPoints: totalJumpPoints,
            scripts: scriptKeys.length,
            dialogues: dialogueKeys.length,
            spells: spells?.definitions.length ?? 0,
            schematics: schematics?.length ?? 0,
            backgrounds: backgrounds.length,
            prototypeProjectionFallbacks: prototypeDiagnostics.length,
          },
          prototypeDiagnostics,
        }),
      })

      archiveReceipts.push(await coreWriter.finalize())

      // ======================================================================
      // 2. Convert Dialogues (.dlg -> JSON) -> archives/arcanum-dialogue.oamod
      // ======================================================================
      let convertedDialogueCount = 0
      const dialoguePathById = new Map<number, string>()
      if (dialogueKeys.length > 0) {
        const dlgWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-dialogue.oamod'), {
          defaultTextCompression: compression,
        })
        try {
          const dialogueIndex: Record<string, unknown>[] = []
          for (const dlgKey of dialogueKeys) {
            const sup = resources.get(dlgKey)
            if (!sup) continue
            const bytes = await readSupplierBytes(game, sup)
            const stem = path.posix.basename(dlgKey, '.dlg')
            const outPath = `dialogue/${stem}.json`
            try {
              const parsed = parseOriginalDialogue(bytes, {
                sourceEntry: dlgKey,
                sourceProfile: RETAIL_FULL_PROFILE,
                encoding: sourceEncoding,
              })
              dlgWriter.addEntry({ path: outPath, data: jsonBytes(parsed) })
              dialoguePathById.set(parsed.id, outPath)
              dialogueIndex.push({
                id: parsed.id,
                path: outPath,
                sourceEntry: dlgKey,
                lineCount: parsed.records.length,
                strict: true,
              })
            } catch {
              const indexed = indexDialogue(bytes, dlgKey, sourceEncoding)
              dlgWriter.addEntry({
                path: outPath,
                data: jsonBytes({ format: 'openarcanum-dialogue-indexed', version: 1, ...indexed }),
              })
              if (indexed.id !== null) dialoguePathById.set(indexed.id, outPath)
              dialogueIndex.push({
                id: indexed.id,
                path: outPath,
                sourceEntry: dlgKey,
                lineCount: indexed.rows,
                strict: false,
              })
            }
            convertedDialogueCount++
          }
          dlgWriter.addEntry({ path: 'dialogue/index.json', data: jsonBytes(dialogueIndex) })
          archiveReceipts.push(await dlgWriter.finalize())
        } catch (err) {
          await dlgWriter.abort()
          throw err
        }
      }

      // ======================================================================
      // 3. Convert Scripts (.scr -> TypeScript 7) -> archives/arcanum-scripts.oamod
      // ======================================================================
      let convertedScriptCount = 0
      if (scriptKeys.length > 0) {
        const scrWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-scripts.oamod'), {
          defaultTextCompression: compression,
        })
        try {
          const parsedScriptsById = new Map<number, OriginalScript>()
          for (const scrKey of scriptKeys) {
            const sup = resources.get(scrKey)
            if (!sup) continue
            try {
              const parsed = parseScript(await readSupplierBytes(game, sup), scrKey)
              parsedScriptsById.set(parsed.id, parsed)
            } catch {
              // Malformed unused retail stub script skipped cleanly
            }
          }
          const uniqueScripts = [...parsedScriptsById.values()].sort((a, b) => a.id - b.id)
          const flagSup = resources.get('mes/gameflag.mes') ?? resources.get('rules/gameflag.mes')
          const varSup = resources.get('mes/gamevar.mes') ?? resources.get('rules/gamevar.mes')
          const flagRecords = flagSup ? parseMes(await readSupplierBytes(game, flagSup)) : []
          const varRecords = varSup ? parseMes(await readSupplierBytes(game, varSup)) : []
          const symbolCatalog = createSharedSymbolCatalog(flagRecords, varRecords, uniqueScripts)

          scrWriter.addEntry({
            path: 'scripts/symbols/SharedSymbolCatalog.ts',
            data: Buffer.from(emitSharedSymbols(symbolCatalog), 'utf8'),
          })
          scrWriter.addEntry({
            path: 'scripts/symbol-catalog.json',
            data: jsonBytes(symbolCatalog),
          })

          const usedScriptPaths = new Set<string>()
          const scriptIndex: Record<string, unknown>[] = []
          for (const script of uniqueScripts) {
            const generated = emitScript(script, symbolCatalog)
            let relTsPath = `scripts/src/${generated.filename}`
            if (usedScriptPaths.has(relTsPath.toLowerCase())) {
              relTsPath = `scripts/src/${script.id}-${generated.filename}`
            }
            usedScriptPaths.add(relTsPath.toLowerCase())
            scrWriter.addEntry({
              path: relTsPath,
              data: Buffer.from(generated.text, 'utf8'),
            })
            scriptIndex.push({
              id: `arcanum:${script.id}`,
              originalId: script.id,
              sourceEntry: script.sourceEntry,
              sourceSha256: script.sha256,
              editableSource: relTsPath,
              entryLines: script.rows.map(r => r.line),
              operations: generated.operations,
            })
            convertedScriptCount++
          }
          scrWriter.addEntry({ path: 'scripts/script-index.json', data: jsonBytes(scriptIndex) })
          archiveReceipts.push(await scrWriter.finalize())
        } catch (err) {
          await scrWriter.abort()
          throw err
        }
      }

      // ======================================================================
      // 4. Convert Selected Maps (.prp + .sec -> Map.json + Sector.json) -> archives/arcanum-maps.oamod
      // ======================================================================
      let convertedMapCount = 0
      let convertedSectorCount = 0
      let convertedMobileCount = 0
      const targetMaps =
        mapSelection === 'none'
          ? []
          : mapSelection === 'all'
            ? mapList.maps
            : mapSelection === 'entry'
              ? mapList.maps.filter(m => m.name === startMap)
              : mapList.maps.filter(m => mapSelection.some(sel => sel.toLowerCase() === m.name.toLowerCase()))

      if (targetMaps.length > 0) {
        const tileNamesSup = resources.get('art/tile/tilename.mes')
        const facadeNamesSup = resources.get('art/facade/facadename.mes')
        const tileNames = tileNamesSup ? parseOriginalTileNames(await readSupplierBytes(game, tileNamesSup)) : null
        const facadeNames = facadeNamesSup
          ? parseOriginalFacadeNames(await readSupplierBytes(game, facadeNamesSup))
          : null

        const mapsWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-maps.oamod'), {
          defaultTextCompression: compression,
        })
        try {
          const convertedMapNames = new Set<string>()
          for (const mapDef of targetMaps) {
            if (convertedMapNames.has(mapDef.name.toLowerCase())) continue
            const mapKey = mapDef.name.toLowerCase()
            const mapSectorKeys = (sectorsByMap.get(mapKey) ?? []).sort()
            const props = mapPropertiesByKey.get(mapKey)
            if (!props || mapSectorKeys.length === 0) continue

            const presentSectors = new Set<string>()
            const walkableInStartSector = new Set<string>()
            const blockedByObjectInStartSector = new Set<string>()
            const entityScriptBindings: Record<string, Readonly<Record<string, OriginalScriptSlot>>> = {}
            const desiredStart: readonly [number, number] = [mapDef.location[0], mapDef.location[1]]
            const desiredSectorX = Math.floor(desiredStart[0] / 64)
            const desiredSectorY = Math.floor(desiredStart[1] / 64)

            for (const secKey of mapSectorKeys) {
              const secSup = resources.get(secKey)
              if (!secSup) continue
              const secBytes = await readSupplierBytes(game, secSup)
              const sector = parseOriginalSector(secBytes, secKey)
              const runtimeX = sector.sector.y
              const runtimeY = sector.sector.x
              presentSectors.add(`${runtimeX},${runtimeY}`)
              const isStartSector = runtimeX === desiredSectorX && runtimeY === desiredSectorY

              const tiles = Array.from({ length: 64 }, (_, y) =>
                Array.from({ length: 64 }, (_, x) => {
                  const ordinal = y * 64 + x
                  const rawId = sector.groundAids[ordinal]!
                  const sectorBlocked = !!(sector.blockMask && sector.blockMask[ordinal >>> 5]! & (1 << (ordinal & 31)))
                  if (tileNames && facadeNames) {
                    const cell = resolveOriginalGroundArt(rawId, {
                      tileNames,
                      facadeNames,
                      sectorBlocked,
                      source: {
                        entry: sector.sourceEntry,
                        offset: (sector.spans.ground?.offset ?? 0) + ordinal * 4,
                        ordinal,
                      },
                    })
                    referencedArtSources.set(cell.resourcePath, originalDatPath(cell.sourceEntry))
                    if (isStartSector && !cell.blocking.grounded) {
                      walkableInStartSector.add(`${runtimeX * 64 + y},${runtimeY * 64 + x}`)
                    }
                    return {
                      ...cell.visual,
                      outdoor: cell.decoded.fields.outdoor === 1,
                      blocked: cell.blocking.grounded,
                      originalArtId: cell.rawId,
                    }
                  }
                  if (isStartSector && !sectorBlocked) {
                    walkableInStartSector.add(`${runtimeX * 64 + y},${runtimeY * 64 + x}`)
                  }
                  return {
                    ...fallbackVisualForRawArtId(rawId),
                    outdoor: true,
                    blocked: sectorBlocked,
                    originalArtId: rawId,
                  }
                }),
              )

              const roofs = await Promise.all(
                Array.from({ length: 16 }, async (_, y) =>
                  Promise.all(
                    Array.from({ length: 16 }, async (_, x) => {
                      const rawId = sector.roof.aids?.[y * 16 + x]
                      if (rawId === undefined || rawId === 0xffffffff) return null
                      const roofArt = await resolveArt(rawId, true)
                      const frame = (rawId >>> 14) & 31
                      const flipped = !!(rawId & 1)
                      return {
                        rawId,
                        resource: roofArt.visual,
                        fill: !!(rawId & 0x2000),
                        fade: !!(rawId & 0x1000),
                        piece: frame + (flipped ? 9 : 0),
                      }
                    }),
                  ),
                ),
              )

              const lights = []
              for (const light of sector.lights) {
                const art = await resolveArt(light.artId, true)
                lights.push({
                  resource: art.visual,
                  rawId: light.artId,
                  location: [light.location.y, light.location.x],
                  offset: [light.offset.x, light.offset.y],
                  flags: light.flags,
                  rgb: [light.color.red, light.color.green, light.color.blue],
                  color: `rgba(${light.color.red}, ${light.color.green}, ${light.color.blue}, 1)`,
                  objectId: ((BigInt(light.objectHandle.high) << 32n) | BigInt(light.objectHandle.low)).toString(),
                })
              }

              const tileScripts = sector.tileScripts.map(ts => ({
                ordinal: ts.ordinal,
                location: ts.location,
                x: ts.x,
                y: ts.y,
                flags: ts.flags,
                counters: ts.counters,
                scriptId: ts.scriptId,
              }))

              mapsWriter.addEntry({
                path: `${mapDef.name}/Sector/${runtimeX}/${runtimeY}/Sector.json`,
                data: jsonBytes({
                  tiles,
                  roofs,
                  lights,
                  tileScripts,
                  sectorScript: sector.sectorScript,
                  metadata: sector.metadata,
                }),
              })

              // Project static sector objects against converted prototypes
              for (const obj of sector.objects) {
                const proto = prototypesById.get(obj.prototype)
                if (!proto) continue
                try {
                  await prewarmRecordArt(proto, true)
                  await prewarmRecordArt(obj, true)
                  const projected = projectOriginalEntity(obj, proto, {
                    mapName: mapDef.name,
                    staticContext: { sector: sector.sector, ordinal: obj.ordinal },
                    resolveArt: rawId => {
                      const found = resolvedArtCache.get(rawId >>> 0)
                      if (found && found.sourceEntry) referencedArtSources.set(found.resourcePath, found.sourceEntry)
                      return found?.visual ?? fallbackVisualForRawArtId(rawId >>> 0)
                    },
                  })
                  if (Object.keys(projected.scriptSlots).length > 0) {
                    entityScriptBindings[projected.relativePath] = projected.scriptSlots
                  }
                  if (isStartSector) {
                    const loc = projected.document.Base?.location
                    const flags = Array.isArray(projected.document.Base?.flags)
                      ? (projected.document.Base?.flags as string[])
                      : []
                    if (
                      Array.isArray(loc) &&
                      loc.length === 2 &&
                      !flags.includes('NoBlock') &&
                      !flags.includes('Off')
                    ) {
                      blockedByObjectInStartSector.add(`${String(loc[0])},${String(loc[1])}`)
                    }
                  }
                  mapsWriter.addEntry({
                    path: projected.relativePath,
                    data: jsonBytes(projected.document),
                  })
                } catch {
                  // Unsupported experimental static subtype skipped without aborting sector
                }
              }

              convertedSectorCount++
            }

            // Project dynamic mobile entities from the map's native mobile aggregate (e.g. qrmvs-420-1zjcnpgN)
            // plus any loose maps/<map>/*.mob overrides.
            const mobileRecords: OriginalObjectRecord[] = []
            try {
              const aggKey = `maps/${originalMobileAggregateBasename(mapDef.name).toLowerCase()}`
              const aggSup = resources.get(aggKey)
              if (aggSup) {
                const aggBytes = await readSupplierBytes(game, aggSup)
                const aggregate = parseOriginalMobileAggregate(aggBytes, aggKey)
                for (const obj of aggregate.objects) mobileRecords.push(obj)
              }
            } catch {
              // Map has no valid native mobile aggregate
            }
            const looseMobKeys = (mobsByMap.get(mapKey) ?? []).sort()
            for (const mobKey of looseMobKeys) {
              const mobSup = resources.get(mobKey)
              if (!mobSup) continue
              try {
                const mobBytes = await readSupplierBytes(game, mobSup)
                mobileRecords.push(parseOriginalObject(mobBytes, { storage: 'mobile', sourceEntry: mobKey }))
              } catch {
                // Skip unreadable loose .mob entry
              }
            }

            if (mobileRecords.length > 0) {
              const projectedMobilesByGuid = new Map<
                string,
                {
                  readonly record: OriginalObjectRecord
                  readonly proto: OriginalObjectRecord
                  readonly projected: ReturnType<typeof projectOriginalEntity>
                }
              >()
              const writtenMobilePaths = new Set<string>()
              const ITEM_TYPES = new Set([
                'Weapon',
                'Ammo',
                'Armor',
                'Gold',
                'Food',
                'Scroll',
                'Key',
                'KeyRing',
                'Written',
                'Generic',
              ])

              for (const mob of mobileRecords) {
                const proto = prototypesById.get(mob.prototype)
                if (!proto) continue
                try {
                  await prewarmRecordArt(proto, true)
                  await prewarmRecordArt(mob, true)
                  // Prewarm idle (0), walk (1), and attack (6) animation ART clips for Critters (NPCs/PCs)
                  if (mob.type === 'Npc' || mob.type === 'Pc') {
                    const currentAid =
                      typeof mob.fields.CURRENT_AID === 'number'
                        ? mob.fields.CURRENT_AID >>> 0
                        : typeof proto.fields.CURRENT_AID === 'number'
                          ? proto.fields.CURRENT_AID >>> 0
                          : 0
                    const aidType = currentAid >>> 28
                    if (currentAid > 0 && (aidType === 2 || aidType === 12 || aidType === 13)) {
                      for (const anim of [0, 1, 6]) {
                        const variant = ((currentAid & ~0x7c0) | (anim << 6)) >>> 0
                        await resolveArt(variant, true)
                      }
                    }
                  }
                  const projected = projectOriginalNativeEntity(mob, proto, {
                    mapName: mapDef.name,
                    resolveArt: rawId => {
                      const found = resolvedArtCache.get(rawId >>> 0)
                      if (found && found.sourceEntry) referencedArtSources.set(found.resourcePath, found.sourceEntry)
                      return found?.visual ?? fallbackVisualForRawArtId(rawId >>> 0)
                    },
                  })
                  if (Object.keys(projected.scriptSlots).length > 0) {
                    entityScriptBindings[projected.relativePath] = projected.scriptSlots
                  }
                  projectedMobilesByGuid.set(projected.id, { record: mob, proto, projected })
                } catch {
                  // Unsupported experimental mobile subtype skipped without aborting map
                }
              }

              // Wire reciprocal Critter/Container inventory, Critter goldId, and Item parent links
              const parseSlotScriptId = (slot: { readonly scriptId?: string | null } | undefined): number | null => {
                if (!slot?.scriptId) return null
                const m = /(\d+)$/.exec(slot.scriptId)
                if (!m) return null
                const n = Number(m[1])
                return Number.isFinite(n) && n > 0 ? n : null
              }
              const entityDialogueBindings: Record<
                string,
                {
                  readonly dialogId: number | null
                  readonly dialoguePath: string | null
                  readonly firstHeartbeatId: number | null
                  readonly nameIndex: number | null
                  readonly descIndex: number | null
                }
              > = {}
              for (const { record, proto, projected } of projectedMobilesByGuid.values()) {
                const slots = projected.scriptSlots
                const dialogId = parseSlotScriptId(slots['9'])
                const firstHeartbeatId = parseSlotScriptId(slots['10'])
                let dialoguePath =
                  (dialogId !== null ? dialoguePathById.get(dialogId) : undefined) ??
                  (firstHeartbeatId !== null ? dialoguePathById.get(firstHeartbeatId) : undefined) ??
                  null
                if (!dialoguePath) {
                  for (const slot of Object.values(slots)) {
                    const id = parseSlotScriptId(slot)
                    if (id !== null && dialoguePathById.has(id)) {
                      dialoguePath = dialoguePathById.get(id)!
                      break
                    }
                  }
                }
                if (dialogId !== null || dialoguePath !== null || firstHeartbeatId !== null) {
                  const base = projected.document.Base as Record<string, unknown> | undefined
                  entityDialogueBindings[projected.relativePath] = {
                    dialogId,
                    dialoguePath,
                    firstHeartbeatId,
                    nameIndex: typeof base?.nameIndex === 'number' ? base.nameIndex : null,
                    descIndex: typeof base?.descIndex === 'number' ? base.descIndex : null,
                  }
                }
                const effective = { ...proto.fields, ...record.fields }
                if (record.type === 'Npc' || record.type === 'Pc' || record.type === 'Container') {
                  const listField =
                    record.type === 'Container' ? 'CONTAINER_INVENTORY_LIST_IDX' : 'CRITTER_INVENTORY_LIST_IDX'
                  const rawVal = effective[listField]
                  const maybeEntries = (rawVal as unknown as { entries?: unknown } | null | undefined)?.entries
                  const rawList = Array.isArray(rawVal) ? rawVal : Array.isArray(maybeEntries) ? maybeEntries : null
                  if (rawList) {
                    const invEntries: { id: string; slot: number }[] = []
                    for (const row of rawList) {
                      const r = row as { slot?: number; value?: { kind?: string; id?: string } }
                      if (typeof r?.slot === 'number' && r?.value?.kind === 'guid' && typeof r.value.id === 'string') {
                        const target = projectedMobilesByGuid.get(r.value.id)
                        if (target) invEntries.push({ id: target.projected.relativePath, slot: r.slot })
                      }
                    }
                    const compName = record.type === 'Container' ? 'Container' : 'Critter'
                    const comp = (projected.document[compName] ??= {}) as Record<string, unknown>
                    comp.inventory = invEntries
                  }
                }
                if (record.type === 'Npc' || record.type === 'Pc') {
                  const goldRef = effective.CRITTER_GOLD as { kind?: string; id?: string } | null | undefined
                  if (
                    goldRef &&
                    typeof goldRef === 'object' &&
                    goldRef.kind === 'guid' &&
                    typeof goldRef.id === 'string'
                  ) {
                    const target = projectedMobilesByGuid.get(goldRef.id)
                    if (target) {
                      const comp = (projected.document.Critter ??= {}) as Record<string, unknown>
                      comp.goldId = target.projected.relativePath
                    }
                  }
                }
                if (ITEM_TYPES.has(record.type)) {
                  const parentRef = effective.ITEM_PARENT as { kind?: string; id?: string } | null | undefined
                  if (
                    parentRef &&
                    typeof parentRef === 'object' &&
                    parentRef.kind === 'guid' &&
                    typeof parentRef.id === 'string'
                  ) {
                    const target = projectedMobilesByGuid.get(parentRef.id)
                    if (target) {
                      const comp = (projected.document.Item ??= {}) as Record<string, unknown>
                      comp.parent = target.projected.relativePath
                    }
                  }
                }

                if (!writtenMobilePaths.has(projected.relativePath)) {
                  writtenMobilePaths.add(projected.relativePath)
                  mapsWriter.addEntry({
                    path: projected.relativePath,
                    data: jsonBytes(projected.document),
                  })
                  convertedMobileCount++
                }
              }
              if (Object.keys(entityDialogueBindings).length > 0) {
                mapsWriter.addEntry({
                  path: `${mapDef.name}/entity-dialogue-bindings.json`,
                  data: jsonBytes(entityDialogueBindings),
                })
              }
            }

            if (presentSectors.size > 0) {
              // Find dense rectangle of converted sectors around start sector (bounded by MAX_LOADED_SECTORS = 4096)
              let seedX = desiredSectorX
              let seedY = desiredSectorY
              if (!presentSectors.has(`${seedX},${seedY}`)) {
                let bestDist = Number.POSITIVE_INFINITY
                for (const coord of presentSectors) {
                  const [cx, cy] = coord.split(',').map(Number) as [number, number]
                  const d = Math.hypot(cx - desiredSectorX, cy - desiredSectorY)
                  if (d < bestDist) {
                    bestDist = d
                    seedX = cx
                    seedY = cy
                  }
                }
              }
              let rx0 = seedX
              let rx1 = seedX
              let ry0 = seedY
              let ry1 = seedY
              const hasRect = (x0: number, y0: number, x1: number, y1: number): boolean => {
                if ((x1 - x0 + 1) * (y1 - y0 + 1) > 4096) return false
                for (let y = y0; y <= y1; y++) {
                  for (let x = x0; x <= x1; x++) {
                    if (!presentSectors.has(`${x},${y}`)) return false
                  }
                }
                return true
              }
              let grew = true
              while (grew) {
                grew = false
                if (rx0 > 0 && hasRect(rx0 - 1, ry0, rx1, ry1)) {
                  rx0--
                  grew = true
                }
                if (rx1 + 1 < props.height && hasRect(rx0, ry0, rx1 + 1, ry1)) {
                  rx1++
                  grew = true
                }
                if (ry0 > 0 && hasRect(rx0, ry0 - 1, rx1, ry1)) {
                  ry0--
                  grew = true
                }
                if (ry1 + 1 < props.width && hasRect(rx0, ry0, rx1, ry1 + 1)) {
                  ry1++
                  grew = true
                }
              }

              // Ensure startLocation lands on an unblocked walkable tile inside the dense loadedSectorRegion
              let finalStart: [number, number] = [
                seedX === desiredSectorX ? desiredStart[0] : seedX * 64 + 32,
                seedY === desiredSectorY ? desiredStart[1] : seedY * 64 + 32,
              ]
              if (seedX === desiredSectorX && seedY === desiredSectorY) {
                const isClear = (tx: number, ty: number) =>
                  walkableInStartSector.has(`${tx},${ty}`) && !blockedByObjectInStartSector.has(`${tx},${ty}`)
                if (!isClear(finalStart[0], finalStart[1])) {
                  let foundClear = false
                  for (let r = 1; r <= 30 && !foundClear; r++) {
                    for (let dy = -r; dy <= r && !foundClear; dy++) {
                      for (let dx = -r; dx <= r && !foundClear; dx++) {
                        const cx = finalStart[0] + dx
                        const cy = finalStart[1] + dy
                        if (Math.floor(cx / 64) === seedX && Math.floor(cy / 64) === seedY && isClear(cx, cy)) {
                          finalStart = [cx, cy]
                          foundClear = true
                        }
                      }
                    }
                  }
                }
              }

              if (Object.keys(entityScriptBindings).length > 0) {
                mapsWriter.addEntry({
                  path: `${mapDef.name}/entity-script-bindings.json`,
                  data: jsonBytes({
                    format: 'openarcanum-script-bindings',
                    version: 1,
                    objects: entityScriptBindings,
                  }),
                })
              }

              const mapInfo = mapInfoByKey.get(mapKey) ?? null
              const terrainDef = terrainDefByKey.get(mapKey) ?? null
              const sectorBlocking = sectorBlockingByKey.get(mapKey) ?? null
              let terrainTdfPath: string | null = null
              if (terrainDef) {
                const tdfSup = resources.get(`maps/${mapKey}/terrain.tdf`)
                if (tdfSup) {
                  terrainTdfPath = `${mapDef.name}/terrain.tdf`
                  mapsWriter.addEntry({
                    path: terrainTdfPath,
                    data: await readSupplierBytes(game, tdfSup),
                  })
                }
              }
              mapsWriter.addEntry({
                path: `${mapDef.name}/Map.json`,
                data: jsonBytes({
                  width: props.height,
                  height: props.width,
                  startLocation: finalStart,
                  loadedSectorRegion: {
                    x: rx0,
                    y: ry0,
                    width: rx1 - rx0 + 1,
                    height: ry1 - ry0 + 1,
                  },
                  nonSpatialEntities: [],
                  ...(mapInfo ? { mapInfo: { lightScheme: mapInfo.lightScheme, soundScheme: mapInfo.soundScheme } } : {}),
                  ...(terrainDef
                    ? {
                        terrainDefinition: {
                          version: terrainDef.version,
                          flags: terrainDef.flags,
                          compressed: terrainDef.compressed,
                          widthSectors: terrainDef.widthSectors,
                          heightSectors: terrainDef.heightSectors,
                          baseTerrain: terrainDef.baseTerrain,
                          payloadByteLength: terrainDef.payloadByteLength,
                          ...(terrainTdfPath ? { file: terrainTdfPath } : {}),
                        },
                      }
                    : {}),
                  ...(sectorBlocking ? { blockedSectors: sectorBlocking.sectors.map(s => s.sector) } : {}),
                }),
              })
              convertedMapNames.add(mapDef.name.toLowerCase())
              convertedMapCount++
            }
          }

          // Convert all retail terrain/**/*.sec template sectors for procedural wilderness fallback
          const terrainSecKeys = [...resources.keys()]
            .filter(key => key.startsWith('terrain/') && key.endsWith('.sec'))
            .sort()
          if (terrainSecKeys.length > 0) {
            const terrainIndex: { sourceEntry: string; path: string; packedId: string }[] = []
            for (const tSecKey of terrainSecKeys) {
              const tSup = resources.get(tSecKey)
              if (!tSup) continue
              const tSector = parseOriginalSector(await readSupplierBytes(game, tSup), tSecKey)
              const tTiles = Array.from({ length: 64 }, (_, y) =>
                Array.from({ length: 64 }, (_, x) => {
                  const ordinal = y * 64 + x
                  const rawId = tSector.groundAids[ordinal]!
                  const sectorBlocked = !!(tSector.blockMask && tSector.blockMask[ordinal >>> 5]! & (1 << (ordinal & 31)))
                  if (tileNames && facadeNames) {
                    const cell = resolveOriginalGroundArt(rawId, {
                      tileNames,
                      facadeNames,
                      sectorBlocked,
                      source: {
                        entry: tSector.sourceEntry,
                        offset: (tSector.spans.ground?.offset ?? 0) + ordinal * 4,
                        ordinal,
                      },
                    })
                    referencedArtSources.set(cell.resourcePath, originalDatPath(cell.sourceEntry))
                    return {
                      ...cell.visual,
                      outdoor: cell.decoded.fields.outdoor === 1,
                      blocked: cell.blocking.grounded,
                      originalArtId: cell.rawId,
                    }
                  }
                  return {
                    ...fallbackVisualForRawArtId(rawId),
                    outdoor: true,
                    blocked: sectorBlocked,
                    originalArtId: rawId,
                  }
                }),
              )
              const outPath = `Terrain/${tSecKey.slice('terrain/'.length).replace(/\.sec$/i, '.json')}`
              mapsWriter.addEntry({
                path: outPath,
                data: jsonBytes({
                  tiles: tTiles,
                  roofs: [],
                  lights: [],
                  tileScripts: [],
                  sectorScript: tSector.sectorScript,
                  metadata: tSector.metadata,
                }),
              })
              terrainIndex.push({ sourceEntry: tSecKey, path: outPath, packedId: tSector.packedId })
            }
            mapsWriter.addEntry({
              path: 'Terrain/index.json',
              data: jsonBytes({
                format: 'openarcanum-terrain-templates',
                version: 1,
                count: terrainIndex.length,
                templates: terrainIndex,
              }),
            })
          }

          if (mapsWriter.entryCount > 0) {
            archiveReceipts.push(await mapsWriter.finalize())
          } else {
            await mapsWriter.abort()
          }
        } catch (err) {
          await mapsWriter.abort()
          throw err
        }
      }

      // ======================================================================
      // 5. Optional Referenced ART -> PNG8 Atlases -> archives/arcanum-gfx.oamod
      // ======================================================================
      if (includeArt && referencedArtSources.size > 0) {
        const gfxWriter = await OamodArchiveWriter.open(path.join(archivesOutDir, 'arcanum-gfx.oamod'), {
          defaultTextCompression: compression,
        })
        try {
          const groundTileInputs: GroundTileMegaAtlasInput[] = []
          const facadePacker = new GroundFacadeSheetPacker()
          for (const [resourcePath, sourceEntry] of [...referencedArtSources.entries()].sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          )) {
            if (!sourceEntry) continue
            // Critter, Monster, and UniqueNpc sprites are packed into unified multi-direction,
            // multi-animation texture atlases under `Gfx/ActorAtlas/` below.
            if (/^(?:Critter|Monster|UniqueNpc)\//.test(resourcePath)) continue
            const sup = resources.get(sourceEntry)
            if (!sup) continue
            let atlas: ReturnType<typeof buildArtAtlases> | null = null
            try {
              const artBytes = await readSupplierBytes(game, sup)
              atlas = buildArtAtlases(artBytes, sourceEntry, resourcePath, {
                trailingData: 'preserve',
                missingPalette: 'fallback-zero',
              })
            } catch {
              // Skip unsupported art edge case cleanly
            }
            if (atlas) {
              const prefix = `Gfx/2D/${resourcePath}`
              gfxWriter.addEntry({ path: `${prefix}/Meta.json`, data: jsonBytes(atlas.meta) })
              for (const sheet of atlas.sheets) {
                const stem = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`
                gfxWriter.addEntry({ path: `${stem}/Stage.json`, data: jsonBytes(sheet.stage) })
                gfxWriter.addEntry({ path: `${stem}/Sprite.png`, data: sheet.png, compression: 'store' })
                if (/^Original\/tile\//i.test(resourcePath) && sheet.paletteSlot === 0 && sheet.direction === 'North') {
                  const decoded = decodePngToRgba(sheet.png)
                  groundTileInputs.push({
                    resourcePath,
                    width: decoded.width,
                    height: decoded.height,
                    rgba: decoded.rgba,
                  })
                } else if (
                  /^Original\/facade\//i.test(resourcePath) &&
                  sheet.paletteSlot === 0 &&
                  sheet.direction === 'North'
                ) {
                  const decoded = decodePngToRgba(sheet.png)
                  facadePacker.addFacadeStageSheet(
                    resourcePath,
                    decoded.width,
                    decoded.height,
                    decoded.rgba,
                    sheet.stage as { readonly frames?: Readonly<Record<string, GroundFacadeStageFrameLike>> },
                  )
                }
              }
            }
          }
          if (groundTileInputs.length > 0) {
            const packedFacades = facadePacker.finalize()
            const mega = buildGroundTileMegaAtlas(groundTileInputs, packedFacades)
            gfxWriter.addEntry({
              path: 'Gfx/GroundAtlas/BaseTiles.json',
              data: jsonBytes(mega.manifest),
            })
            gfxWriter.addEntry({
              path: 'Gfx/GroundAtlas/BaseTiles.png',
              data: mega.png,
              compression: 'store',
            })
            for (const fs of packedFacades.sheets) {
              gfxWriter.addEntry({
                path: `Gfx/GroundAtlas/${fs.meta.file}`,
                data: fs.png,
                compression: 'store',
              })
            }
          }
          // Stream 100% of retail Critter, Monster, and UniqueNpc `.art` animations into unified PNG8 atlases
          const actorVfs = await RetailDatVirtualFs.open(game)
          try {
            await buildRetailActorTextureAtlases(actorVfs, {
              maxPageDimension: 2048,
              onFile: file => {
                gfxWriter.addEntry({
                  path: file.virtualPath,
                  data: file.data,
                  ...(file.isPng ? { compression: 'store' as const } : {}),
                })
              },
            })
          } finally {
            await actorVfs.close()
          }
          if (gfxWriter.entryCount > 0) {
            archiveReceipts.push(await gfxWriter.finalize())
            await buildModuleWorldAtlasesOnly(output)
          } else {
            await gfxWriter.abort()
          }
        } catch (err) {
          await gfxWriter.abort()
          throw err
        }
      }

      // ======================================================================
      // 6. Interface Sprites, Worldmap & Item Icons -> archives/arcanum-gui.oamod
      // ======================================================================
      if (includeGui) {
        const guiReceipt = await writeGuiOamodArchive(game, archivesOutDir, resources, artMesMap, compression)
        if (guiReceipt) archiveReceipts.push(guiReceipt)
      }

      const uniqueMapNames = [...new Set(mapList.maps.map(m => m.name))]
      const manifest = parseModuleManifest({
        format: 'openarcanum-module',
        version: 1,
        id: 'openarcanum:arcanum-1074',
        name: 'Arcanum: Of Steamworks and Magick Obscura (1.0.7.4)',
        semver: '1.0.7-oamod.1',
        engineProtocol: [AUTHORITY_PROTOCOL_VERSION, AUTHORITY_PROTOCOL_VERSION],
        contentProfile: RETAIL_FULL_PROFILE,
        rulesProfile: 'source-native-unified-v1',
        entryMapId: startMap,
        maps: uniqueMapNames,
        dependencies: [],
        conflicts: [],
        loadOrder: 0,
        scriptManifest: convertedScriptCount > 0 ? 'scripts/script-index.json' : null,
        assetsRoot: 'archives',
        retailCatalog: null,
      })
      await writeFile(path.join(output, 'module.json'), jsonBytes(manifest), { mode: 0o600 })
      const manifestHash = computeModuleManifestHash([manifest])
      const modernOut = options?.modernAssetsOutDir ? path.resolve(options.modernAssetsOutDir) : output
      const mesAndMetadataSummary: ConvertMesAndMetadataSummary | null = options?.includeMesCatalog
        ? await convertRetailMesAndMetadata({ sourceDir: game, outDir: modernOut })
        : null
      const audioSummary: ConvertRetailAudioSummary | null = options?.includeAudio
        ? await convertRetailAudioToOpus({ sourceDir: game, outDir: modernOut })
        : null
      const townmapsSummary: ConvertRetailTownmapsSummary | null = options?.includeTownmaps
        ? await convertRetailTownmaps({ sourceDir: game, outDir: modernOut })
        : null
      const moviesSummary: ConvertRetailMoviesSummary | null = options?.includeMovies
        ? convertRetailBinkMovies({
            sourceDir: game,
            outDir: options.moviesOutDir ? path.resolve(options.moviesOutDir) : path.join(modernOut, 'movies'),
          })
        : null

      return {
        profile: RETAIL_FULL_PROFILE,
        totalResources: resources.size,
        mapCount: parsedMaps.length,
        convertedMapCount,
        sectorCount: totalSectors,
        convertedSectorCount,
        convertedMobileCount,
        prototypeCount: convertedPrototypeCount,
        jumpPointCount: totalJumpPoints,
        scriptCount: convertedScriptCount,
        dialogueCount: convertedDialogueCount,
        spellCount: spells?.definitions.length ?? 0,
        schematicCount: schematics?.length ?? 0,
        backgroundCount: backgrounds.length,
        ...(mesAndMetadataSummary ? { mesAndMetadata: mesAndMetadataSummary } : {}),
        ...(audioSummary ? { audio: audioSummary } : {}),
        ...(townmapsSummary ? { townmaps: townmapsSummary } : {}),
        ...(moviesSummary
          ? {
              movies: {
                totalMovies: moviesSummary.totalMovies,
                converted: moviesSummary.converted,
                skipped: moviesSummary.skipped,
                writtenMiB: moviesSummary.writtenMiB,
                manifestPath: moviesSummary.manifestPath,
              },
            }
          : {}),
        archives: archiveReceipts.map(r => ({
          name: path.basename(r.archivePath),
          entryCount: r.entryCount,
          byteLength: r.byteLength,
          sha256: r.sha256,
        })),
        manifestHash,
      }
    } catch (err) {
      await coreWriter.abort()
      throw err
    }
  } finally {
    for (const archive of archives) await archive.handle.close().catch(() => {})
  }
}

export async function importRetailGuiOnly(
  gameDir: string,
  outDir: string,
  options?: { readonly compression?: OamodTextCompression; readonly verifyRetailHashes?: boolean },
): Promise<{
  readonly archive: {
    readonly name: string
    readonly entryCount: number
    readonly byteLength: number
    readonly sha256: string
  }
}> {
  const verifyHashes = options?.verifyRetailHashes ?? true
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const game = await realpath(gameDir)
  await mkdir(path.join(path.resolve(outDir), 'archives'), { recursive: true, mode: 0o700 })
  const archivesOutDir = path.join(await realpath(path.resolve(outDir)), 'archives')
  if (verifyHashes) {
    const exe = await openInput(game, EXECUTABLE[0])
    try {
      await verifyFileHash(exe, EXECUTABLE[0], EXECUTABLE[1])
    } finally {
      await exe.close()
    }
  }
  const archives: Archive[] = []
  const resources = new Map<string, Supplier>()
  try {
    for (const [source, expected] of BASE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'data', resources)
    for (const [source, expected] of MODULE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'modules/Arcanum', resources)
    const receipt = await writeGuiOamodArchive(game, archivesOutDir, resources, new Map(), compression)
    if (!receipt) throw new Error('No interface art entries found in retail installation')
    return {
      archive: {
        name: path.basename(receipt.archivePath),
        entryCount: receipt.entryCount,
        byteLength: receipt.byteLength,
        sha256: receipt.sha256,
      },
    }
  } finally {
    for (const archive of archives) await archive.handle.close().catch(() => {})
  }
}

export interface HeroBodyArtReceipt {
  readonly archive: string
  readonly status: 'unchanged' | 'updated' | 'dry-run'
  readonly addedEntries: number
  readonly replacedEntries: number
  readonly totalEntries: number
  readonly sha256: string | null
  readonly clips: readonly {
    readonly requestedAid: string
    readonly sourceEntry: string
    readonly resourcePath: string
    readonly expectedResourcePath: string
    readonly fallback: boolean
    readonly sourceSha256: string
    readonly entries: number
  }[]
}

/**
 * Adds (or verifies) the player hero body animations in an existing module's
 * `archives/arcanum-gfx.oamod` without re-importing maps or other art. Source
 * bytes come only from the read-only retail installation. The archive is
 * rewritten atomically, and only when an entry is missing or differs.
 */
export async function importRetailHeroBodiesOnly(
  gameDir: string,
  outDir: string,
  options?: {
    readonly compression?: OamodTextCompression
    readonly verifyRetailHashes?: boolean
    readonly dryRun?: boolean
  },
): Promise<HeroBodyArtReceipt> {
  const verifyHashes = options?.verifyRetailHashes ?? true
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const game = await realpath(gameDir)
  const gfxPath = path.join(await realpath(path.resolve(outDir)), 'archives', 'arcanum-gfx.oamod')
  const relOut = path.relative(game, gfxPath)
  if (!relOut.startsWith(`..${path.sep}`) && !path.isAbsolute(relOut))
    throw new Error('Output module must be outside the original Arcanum installation')
  if (verifyHashes) {
    const exe = await openInput(game, EXECUTABLE[0])
    try {
      await verifyFileHash(exe, EXECUTABLE[0], EXECUTABLE[1])
    } finally {
      await exe.close()
    }
  }
  const archives: Archive[] = []
  const resources = new Map<string, Supplier>()
  try {
    for (const [source, expected] of BASE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'data', resources)
    for (const [source, expected] of MODULE_ARCHIVES) {
      await indexArchive(game, source, verifyHashes ? expected : null, verifyHashes, archives, resources)
    }
    await indexLoose(game, 'modules/Arcanum', resources)
    const artMesMap = new Map<string, ReadonlyMap<number, string>>()
    for (const name of ART_MES_TABLES) {
      const sup = resources.get(`art/${name}.mes`)
      if (!sup) throw new Error(`Missing art/${name}.mes in retail installation`)
      artMesMap.set(`art/${name}.mes`, parseOriginalMes(await readSupplierBytes(game, sup)))
    }
    const missingSup = resources.get('art/missing.dat')
    if (!missingSup) throw new Error('Missing art/missing.dat in retail installation')
    const missingArt = await readSupplierBytes(game, missingSup)
    let currentAid = 0
    for (const [key, sup] of resources) {
      if (!key.startsWith('proto/') || !key.endsWith('.pro')) continue
      const bytes = await readSupplierBytes(game, sup)
      try {
        const record = parseOriginalPrototype(bytes, key)
        if (record.type === 'Pc' && record.prototype === 16086) {
          currentAid = typeof record.fields.CURRENT_AID === 'number' ? record.fields.CURRENT_AID >>> 0 : 0
          break
        }
      } catch {
        /* not a parseable prototype; keep scanning */
      }
    }
    if (currentAid >>> 28 !== 2) throw new Error('Original PC prototype 16086 with a Critter CURRENT_AID was not found')
    const additions = new Map<string, { data: Buffer; compression?: 'store' }>()
    const clips: HeroBodyArtReceipt['clips'][number][] = []
    const animationNames = ['Stand', 'Walk', '', '', '', '', 'Run'] as const
    const bodyNames = ['Human', 'Dwarf', 'Gnome', 'HalfOgre', 'Elf'] as const
    for (const aid of originalHeroBodyAnimationAids(currentAid)) {
      const identity = resolveOriginalVisualArt(aid, { mes: artMesMap, missingArt })
      const sourceEntry = originalDatPath(identity.sourceEntry)
      const sup = resources.get(sourceEntry)
      if (!sup) throw new Error(`Original hero body ART is missing from the retail installation: ${sourceEntry}`)
      const artBytes = await readSupplierBytes(game, sup)
      const parsed = parseArt(artBytes, identity.sourceEntry, { trailingData: 'preserve' })
      const presented = applyOriginalVisualArtPresentation(identity, {
        sourceFlags: parsed.header.flags,
        storedRotations: parsed.storedRotations,
        framesPerRotation: parsed.header.framesPerRotation,
        paletteSlots: parsed.palettes.map(p => p.slot),
        sourceSha256: parsed.sha256,
      })
      const atlas = buildArtAtlases(artBytes, presented.sourceEntry, presented.resourcePath, {
        trailingData: 'preserve',
        missingPalette: 'fallback-zero',
      })
      const body = (aid >>> 24) & 7,
        gender = (aid >>> 27) & 1
      const expectedResourcePath = `Critter/${bodyNames[body]}/${gender ? 'Male' : 'Female'}/Underwear/None/Unarmed/${animationNames[(aid >>> 6) & 31]}`
      const prefix = `Gfx/2D/${presented.resourcePath}`
      let entries = 1
      additions.set(`${prefix}/Meta.json`, { data: jsonBytes(atlas.meta) })
      for (const sheet of atlas.sheets) {
        const stem = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`
        additions.set(`${stem}/Stage.json`, { data: jsonBytes(sheet.stage) })
        additions.set(`${stem}/Sprite.png`, { data: Buffer.from(sheet.png), compression: 'store' })
        entries += 2
      }
      clips.push({
        requestedAid: `0x${aid.toString(16).padStart(8, '0')}`,
        sourceEntry: presented.sourceEntry,
        resourcePath: presented.resourcePath,
        expectedResourcePath,
        fallback: presented.resourcePath !== expectedResourcePath,
        sourceSha256: parsed.sha256,
        entries,
      })
    }
    const reader = await OamodArchiveReader.open(gfxPath)
    let added = 0,
      replaced = 0
    const records = reader.searchPrefix('')
    try {
      for (const [entryPath, value] of additions) {
        const record = reader.getRecord(entryPath)
        if (!record) added++
        else if (!reader.readRecordBytesSync(record.index).equals(value.data)) replaced++
      }
      // Idempotent: never rewrite a multi-MB archive whose entries already match.
      if (added === 0 && replaced === 0) {
        return {
          archive: gfxPath,
          status: 'unchanged',
          addedEntries: 0,
          replacedEntries: 0,
          totalEntries: records.length,
          sha256: null,
          clips,
        }
      }
      if (options?.dryRun) {
        return {
          archive: gfxPath,
          status: 'dry-run',
          addedEntries: added,
          replacedEntries: replaced,
          totalEntries: records.length + added,
          sha256: null,
          clips,
        }
      }
      const writer = await OamodArchiveWriter.open(gfxPath, { defaultTextCompression: compression })
      try {
        for (const record of records) {
          if (additions.has(record.path)) continue
          writer.addEntry({
            path: record.path,
            data: reader.readRecordBytesSync(record.index),
            compression: record.compression,
          })
        }
        for (const [entryPath, value] of [...additions].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
          writer.addEntry({
            path: entryPath,
            data: value.data,
            ...(value.compression ? { compression: value.compression } : {}),
          })
        }
        const receipt = await writer.finalize()
        return {
          archive: gfxPath,
          status: 'updated',
          addedEntries: added,
          replacedEntries: replaced,
          totalEntries: receipt.entryCount,
          sha256: receipt.sha256,
          clips,
        }
      } catch (error) {
        await writer.abort()
        throw error
      }
    } finally {
      reader.close()
    }
  } finally {
    for (const archive of archives) await archive.handle.close().catch(() => {})
  }
}

export interface GroundAtlasOnlyReceipt {
  readonly archive: string
  readonly status: 'unchanged' | 'updated' | 'dry-run'
  readonly tileCount: number
  readonly facadeCount: number
  readonly facadeFrameCount: number
  readonly facadeUniqueCellCount: number
  readonly facadeSheetCount: number
  readonly atlasDimensions: readonly [number, number]
  readonly pngBytes: number
  readonly facadePngBytes: number
  readonly sourceSha256: string
  readonly archiveSha256: string | null
}

/**
 * Incrementally bakes `Gfx/GroundAtlas/BaseTiles.png` + `FacadeTiles0..N.png` + `BaseTiles.json` (v2)
 * inside an existing `archives/arcanum-gfx.oamod` from its already-converted `Gfx/2D/Original/{tile,facade}/*`
 * entries. Strictly idempotent: skips disk writes when `sourceSha256` and all sheet files already match.
 */
/**
 * Scans `archives/arcanum-maps.oamod` (when present alongside `arcanum-gfx.oamod`) in coarse 8x8
 * spatial sector-block order so co-located town facades, walls, roofs, portals, and scenery props
 * pack contiguously onto the same atlas pages instead of scattering alphabetically across all pages.
 */
function discoverSpatialArtFirstSeenRank(moduleRootDir: string): ReadonlyMap<string, number> {
  const rank = new Map<string, number>()
  const mapsPath = path.join(moduleRootDir, 'archives', 'arcanum-maps.oamod')
  let mapsReader: OamodArchiveReader | null = null
  try {
    mapsReader = OamodArchiveReader.openSync(mapsPath)
  } catch {
    return rank
  }
  try {
    const sectorRecs = mapsReader
      .searchPrefix('', { limit: 1000000 })
      .filter(r => r.path.endsWith('/Sector.json'))
      .sort((a, b) => {
        const ma = a.path.match(/^([^/]+)\/Sector\/(\d+)\/(\d+)\//)
        const mb = b.path.match(/^([^/]+)\/Sector\/(\d+)\/(\d+)\//)
        if (!ma || !mb) return a.path < b.path ? -1 : a.path > b.path ? 1 : 0
        // Prioritize main Arcanum overland map first so major towns pack tightly
        const aOverland = ma[1]!.startsWith('Arcanum1') ? 0 : 1
        const bOverland = mb[1]!.startsWith('Arcanum1') ? 0 : 1
        if (aOverland !== bOverland) return aOverland - bOverland
        if (ma[1] !== mb[1]) return ma[1]! < mb[1]! ? -1 : 1
        const ba = (Number(ma[2]) >> 3) * 1024 + (Number(ma[3]) >> 3)
        const bb = (Number(mb[2]) >> 3) * 1024 + (Number(mb[3]) >> 3)
        if (ba !== bb) return ba - bb
        return Number(ma[2]) * 4096 + Number(ma[3]) - (Number(mb[2]) * 4096 + Number(mb[3]))
      })

    const re = /"(Original\/(?:facade|wall|scenery|roof|portal|item|container)\/[^"]+)"/g
    let nextRank = 0
    for (const rec of sectorRecs) {
      const txt = mapsReader.readRecordBytesSync(rec.index).toString('utf8')
      let m: RegExpExecArray | null
      while ((m = re.exec(txt)) !== null) {
        const lower = m[1]!.toLowerCase()
        if (!rank.has(lower)) {
          rank.set(lower, nextRank++)
        }
      }
    }
  } finally {
    mapsReader.close()
  }
  return rank
}

export async function buildModuleGroundAtlasOnly(
  outDir: string,
  options?: { readonly compression?: OamodTextCompression; readonly dryRun?: boolean; readonly force?: boolean },
): Promise<GroundAtlasOnlyReceipt> {
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const moduleRoot = await realpath(path.resolve(outDir))
  const spatialRank = discoverSpatialArtFirstSeenRank(moduleRoot)
  const gfxPath = path.join(moduleRoot, 'archives', 'arcanum-gfx.oamod')
  const reader = OamodArchiveReader.openSync(gfxPath)
  try {
    const tileEntries = reader
      .searchPrefix('Gfx/2D/Original/tile/', { limit: 50000 })
      .filter(rec => /\/0\/North\/Sprite\.png$/i.test(rec.path))

    const inputs: GroundTileMegaAtlasInput[] = []
    for (const rec of tileEntries) {
      const m = rec.path.match(/^Gfx\/2D\/(Original\/tile\/[^/]+)\/0\/North\/Sprite\.png$/i)
      if (!m) continue
      const pngBytes = reader.readRecordBytesSync(rec.index)
      const decoded = decodePngToRgba(pngBytes)
      inputs.push({
        resourcePath: m[1]!,
        width: decoded.width,
        height: decoded.height,
        rgba: decoded.rgba,
      })
    }

    const facadeStageEntries = reader
      .searchPrefix('Gfx/2D/Original/facade/', { limit: 100000 })
      .filter(rec => /\/0\/North\/Stage\.json$/i.test(rec.path))
      .sort((a, b) => {
        const ma = a.path.match(/^Gfx\/2D\/(Original\/facade\/[^/]+)\//i)?.[1]?.toLowerCase() ?? ''
        const mb = b.path.match(/^Gfx\/2D\/(Original\/facade\/[^/]+)\//i)?.[1]?.toLowerCase() ?? ''
        const ra = spatialRank.get(ma) ?? Number.MAX_SAFE_INTEGER
        const rb = spatialRank.get(mb) ?? Number.MAX_SAFE_INTEGER
        if (ra !== rb) return ra - rb
        return a.path < b.path ? -1 : a.path > b.path ? 1 : 0
      })

    const facadePacker = new GroundFacadeSheetPacker()
    for (const stageRec of facadeStageEntries) {
      const m = stageRec.path.match(/^Gfx\/2D\/(Original\/facade\/[^/]+)\/0\/North\/Stage\.json$/i)
      if (!m) continue
      const pngRec = reader.getRecord(stageRec.path.replace(/Stage\.json$/i, 'Sprite.png'))
      if (!pngRec) continue
      const stageDoc = JSON.parse(reader.readRecordBytesSync(stageRec.index).toString('utf8')) as {
        readonly frames?: Readonly<Record<string, GroundFacadeStageFrameLike>>
      }
      const decoded = decodePngToRgba(reader.readRecordBytesSync(pngRec.index))
      facadePacker.addFacadeStageSheet(m[1]!, decoded.width, decoded.height, decoded.rgba, stageDoc)
    }
    const packedFacades = facadePacker.finalize()
    const mega = buildGroundTileMegaAtlas(inputs, packedFacades)
    const facadePngBytes = packedFacades.sheets.reduce((acc, s) => acc + s.png.byteLength, 0)

    const manifestRec = reader.getRecord('Gfx/GroundAtlas/BaseTiles.json')
    const pngRec = reader.getRecord('Gfx/GroundAtlas/BaseTiles.png')
    if (!options?.force && manifestRec && pngRec) {
      try {
        const prev = JSON.parse(
          reader.readRecordBytesSync(manifestRec.index).toString('utf8'),
        ) as Partial<GroundTileMegaAtlasManifest>
        const allFacadeSheetsExist = packedFacades.sheets.every(
          s => reader.getRecord(`Gfx/GroundAtlas/${s.meta.file}`) !== null,
        )
        if (
          prev.version === mega.manifest.version &&
          prev.sourceSha256 === mega.manifest.sourceSha256 &&
          prev.tileCount === mega.manifest.tileCount &&
          allFacadeSheetsExist
        ) {
          return {
            archive: gfxPath,
            status: 'unchanged',
            tileCount: mega.manifest.tileCount,
            facadeCount: packedFacades.facadeCount,
            facadeFrameCount: packedFacades.totalFrames,
            facadeUniqueCellCount: packedFacades.uniqueCells,
            facadeSheetCount: packedFacades.sheets.length,
            atlasDimensions: [mega.manifest.width, mega.manifest.height],
            pngBytes: mega.png.byteLength,
            facadePngBytes,
            sourceSha256: mega.manifest.sourceSha256,
            archiveSha256: null,
          }
        }
      } catch {
        /* rebuild if previous manifest malformed */
      }
    }

    if (options?.dryRun) {
      return {
        archive: gfxPath,
        status: 'dry-run',
        tileCount: mega.manifest.tileCount,
        facadeCount: packedFacades.facadeCount,
        facadeFrameCount: packedFacades.totalFrames,
        facadeUniqueCellCount: packedFacades.uniqueCells,
        facadeSheetCount: packedFacades.sheets.length,
        atlasDimensions: [mega.manifest.width, mega.manifest.height],
        pngBytes: mega.png.byteLength,
        facadePngBytes,
        sourceSha256: mega.manifest.sourceSha256,
        archiveSha256: null,
      }
    }

    const manifestBytes = jsonBytes(mega.manifest)
    const additions = new Map<string, { data: Uint8Array; compression?: 'store' }>([
      ['Gfx/GroundAtlas/BaseTiles.json', { data: manifestBytes }],
      ['Gfx/GroundAtlas/BaseTiles.png', { data: mega.png, compression: 'store' }],
    ])
    for (const fs of packedFacades.sheets) {
      additions.set(`Gfx/GroundAtlas/${fs.meta.file}`, { data: fs.png, compression: 'store' })
    }
    const records = reader.searchPrefix('')
    const writer = await OamodArchiveWriter.open(gfxPath, { defaultTextCompression: compression })
    try {
      for (const record of records) {
        if (additions.has(record.path) || record.path.startsWith('Gfx/GroundAtlas/')) continue
        writer.addEntry({
          path: record.path,
          data: reader.readRecordBytesSync(record.index),
          compression: record.compression,
        })
      }
      for (const [entryPath, val] of [...additions].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        writer.addEntry({
          path: entryPath,
          data: val.data,
          ...(val.compression ? { compression: val.compression } : {}),
        })
      }
      const receipt = await writer.finalize()
      return {
        archive: gfxPath,
        status: 'updated',
        tileCount: mega.manifest.tileCount,
        facadeCount: packedFacades.facadeCount,
        facadeFrameCount: packedFacades.totalFrames,
        facadeUniqueCellCount: packedFacades.uniqueCells,
        facadeSheetCount: packedFacades.sheets.length,
        atlasDimensions: [mega.manifest.width, mega.manifest.height],
        pngBytes: mega.png.byteLength,
        facadePngBytes,
        sourceSha256: mega.manifest.sourceSha256,
        archiveSha256: receipt.sha256,
      }
    } catch (err) {
      await writer.abort()
      throw err
    }
  } finally {
    reader.close()
  }
}

export interface WorldAtlasesOnlyReceipt {
  readonly archive: string
  readonly status: 'unchanged' | 'updated' | 'dry-run'
  readonly totalClips: number
  readonly totalStages: number
  readonly totalPages: number
  readonly totalFrames: number
  readonly deduplicatedFrames: number
  readonly totalPngBytes: number
  readonly totalJsonBytes: number
  readonly sourceSha256: string
  readonly archiveSha256: string | null
}

/**
 * Incrementally builds unified `<= 2048x2048` RGBA8 static world prop & roof texture mega-atlases
 * (`Gfx/WorldAtlas/*`) inside `archives/arcanum-gfx.oamod` from its converted
 * `Gfx/2D/Original/{wall,scenery,roof,portal,item,container}/*` entries.
 * Strictly idempotent: skips disk writes when `sourceSha256` and all page files already match.
 */
export async function buildModuleWorldAtlasesOnly(
  outDir: string,
  options?: { readonly compression?: OamodTextCompression; readonly dryRun?: boolean; readonly force?: boolean },
): Promise<WorldAtlasesOnlyReceipt> {
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const moduleRoot = await realpath(path.resolve(outDir))
  const spatialRank = discoverSpatialArtFirstSeenRank(moduleRoot)
  const gfxPath = path.join(moduleRoot, 'archives', 'arcanum-gfx.oamod')
  const reader = OamodArchiveReader.openSync(gfxPath)
  try {
    const allRecords = reader.searchPrefix('', { limit: 1000000 })

    // Discover all Meta.json clips belonging to static world categories, grouped by category
    const clipsByCat = new Map<WorldAtlasCategory, { resourcePath: string; metaIndex: number }[]>()
    for (const cat of WORLD_ATLAS_CATEGORIES) clipsByCat.set(cat, [])
    const recordByPath = new Map<string, (typeof allRecords)[number]>()
    const stagePathsByClipPrefix = new Map<string, string[]>()

    for (const rec of allRecords) {
      recordByPath.set(rec.path, rec)
      if (!rec.path.startsWith('Gfx/2D/')) continue
      if (rec.path.endsWith('/Meta.json')) {
        const resourcePath = rec.path.slice('Gfx/2D/'.length, -'/Meta.json'.length)
        const cat = classifyWorldAtlasCategory(resourcePath)
        if (cat) {
          clipsByCat.get(cat)!.push({ resourcePath, metaIndex: rec.index })
        }
      } else if (rec.path.endsWith('/Stage.json')) {
        // `Gfx/2D/<resourcePath>/<palette>/<direction>/Stage.json`
        const parts = rec.path.split('/')
        if (parts.length >= 6) {
          const clipPrefix = parts.slice(0, -3).join('/')
          let list = stagePathsByClipPrefix.get(clipPrefix)
          if (!list) {
            list = []
            stagePathsByClipPrefix.set(clipPrefix, list)
          }
          list.push(rec.path)
        }
      }
    }

    const generatedFiles = new Map<string, { data: Uint8Array; compression?: 'store' }>()
    const packer = new WorldPropAtlasPacker({
      maxPageDimension: 2048,
      maxOpenPagesPerCategory: 2,
      onFile: file => {
        generatedFiles.set(file.virtualPath, {
          data: file.data,
          ...(file.isPng ? { compression: 'store' as const } : {}),
        })
      },
    })

    for (const cat of WORLD_ATLAS_CATEGORIES) {
      const catClips = clipsByCat.get(cat)!.sort((a, b) => {
        const ra = spatialRank.get(a.resourcePath.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
        const rb = spatialRank.get(b.resourcePath.toLowerCase()) ?? Number.MAX_SAFE_INTEGER
        if (ra !== rb) return ra - rb
        return a.resourcePath < b.resourcePath ? -1 : a.resourcePath > b.resourcePath ? 1 : 0
      })

      for (const { resourcePath, metaIndex } of catClips) {
        const meta = JSON.parse(reader.readRecordBytesSync(metaIndex).toString('utf8')) as WorldPropClipMetaInput
        const clipPrefix = `Gfx/2D/${resourcePath}`
        const stagePaths = (stagePathsByClipPrefix.get(clipPrefix) ?? []).sort()
        const stages: WorldPropStageInput[] = []

        for (const stagePath of stagePaths) {
          const tail = stagePath.slice(clipPrefix.length + 1) // `<palette>/<direction>/Stage.json`
          const m = tail.match(/^(\d+)\/([^/]+)\/Stage\.json$/)
          if (!m) continue
          const paletteSlot = Number(m[1])
          const direction = m[2]!
          const stageRec = recordByPath.get(stagePath)
          const pngRec = recordByPath.get(stagePath.replace(/Stage\.json$/, 'Sprite.png'))
          if (!stageRec || !pngRec) continue

          const stageDoc = JSON.parse(reader.readRecordBytesSync(stageRec.index).toString('utf8')) as {
            readonly frames?: Readonly<
              Record<
                string,
                {
                  readonly frame?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
                  readonly center?: { readonly x: number; readonly y: number }
                  readonly delta?: { readonly x: number; readonly y: number }
                  readonly spriteSourceSize?: {
                    readonly x: number
                    readonly y: number
                    readonly w: number
                    readonly h: number
                  }
                  readonly sourceSize?: { readonly w: number; readonly h: number }
                  readonly trimmed?: boolean
                }
              >
            >
          }
          const decoded = decodePngToRgba(reader.readRecordBytesSync(pngRec.index))
          const frames: WorldPropStageFrameInput[] = []
          const entries = Object.entries(stageDoc.frames ?? {})
          for (let i = 0; i < entries.length; i++) {
            const [key, fd] = entries[i]!
            if (!fd.frame || fd.frame.w <= 0 || fd.frame.h <= 0) continue
            const slash = key.lastIndexOf('/')
            const parsedIdx = slash >= 0 ? Number(key.slice(slash + 1)) : Number.NaN
            const index = Number.isInteger(parsedIdx) && parsedIdx >= 0 ? parsedIdx : i
            frames.push({
              index,
              x: fd.frame.x,
              y: fd.frame.y,
              w: fd.frame.w,
              h: fd.frame.h,
              cx: fd.center?.x ?? 0,
              cy: fd.center?.y ?? 0,
              dx: fd.delta?.x ?? 0,
              dy: fd.delta?.y ?? 0,
              ...(fd.trimmed && fd.spriteSourceSize
                ? { trimX: fd.spriteSourceSize.x, trimY: fd.spriteSourceSize.y }
                : {}),
              ...(fd.sourceSize ? { origW: fd.sourceSize.w, origH: fd.sourceSize.h } : {}),
            })
          }
          if (frames.length > 0) {
            stages.push({
              paletteSlot,
              direction,
              sheetWidth: decoded.width,
              sheetHeight: decoded.height,
              sheetRgba: decoded.rgba,
              frames,
            })
          }
        }

        if (stages.length > 0) {
          packer.addClip({
            resourcePath,
            category: cat,
            meta,
            stages,
          })
        }
      }
    }

    const built = packer.finalize()
    const prevIndexRec = reader.getRecord('Gfx/WorldAtlas/Index.json')
    if (!options?.force && prevIndexRec) {
      try {
        const prev = JSON.parse(
          reader.readRecordBytesSync(prevIndexRec.index).toString('utf8'),
        ) as Partial<WorldAtlasIndexManifest>
        const allPagesExist = built.index.pages.every(p => reader.getRecord(`Gfx/WorldAtlas/${p.file}`) !== null)
        if (
          prev.version === built.index.version &&
          prev.sourceSha256 === built.index.sourceSha256 &&
          prev.totalClips === built.index.totalClips &&
          allPagesExist
        ) {
          return {
            archive: gfxPath,
            status: 'unchanged',
            totalClips: built.index.totalClips,
            totalStages: built.index.totalStages,
            totalPages: built.index.totalPages,
            totalFrames: built.index.totalFrames,
            deduplicatedFrames: built.index.deduplicatedFrames,
            totalPngBytes: built.totalPngBytes,
            totalJsonBytes: built.totalJsonBytes,
            sourceSha256: built.index.sourceSha256,
            archiveSha256: null,
          }
        }
      } catch {
        /* rebuild if malformed */
      }
    }

    if (options?.dryRun) {
      return {
        archive: gfxPath,
        status: 'dry-run',
        totalClips: built.index.totalClips,
        totalStages: built.index.totalStages,
        totalPages: built.index.totalPages,
        totalFrames: built.index.totalFrames,
        deduplicatedFrames: built.index.deduplicatedFrames,
        totalPngBytes: built.totalPngBytes,
        totalJsonBytes: built.totalJsonBytes,
        sourceSha256: built.index.sourceSha256,
        archiveSha256: null,
      }
    }

    const writer = await OamodArchiveWriter.open(gfxPath, { defaultTextCompression: compression })
    try {
      for (const record of allRecords) {
        if (generatedFiles.has(record.path) || record.path.startsWith('Gfx/WorldAtlas/')) continue
        writer.addEntry({
          path: record.path,
          data: reader.readRecordBytesSync(record.index),
          compression: record.compression,
        })
      }
      for (const [entryPath, val] of [...generatedFiles].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        writer.addEntry({
          path: entryPath,
          data: val.data,
          ...(val.compression ? { compression: val.compression } : {}),
        })
      }
      const receipt = await writer.finalize()
      return {
        archive: gfxPath,
        status: 'updated',
        totalClips: built.index.totalClips,
        totalStages: built.index.totalStages,
        totalPages: built.index.totalPages,
        totalFrames: built.index.totalFrames,
        deduplicatedFrames: built.index.deduplicatedFrames,
        totalPngBytes: built.totalPngBytes,
        totalJsonBytes: built.totalJsonBytes,
        sourceSha256: built.index.sourceSha256,
        archiveSha256: receipt.sha256,
      }
    } catch (err) {
      await writer.abort()
      throw err
    }
  } finally {
    reader.close()
  }
}

export interface ActorAtlasesOnlyReceipt {
  readonly archive: string
  readonly status: 'unchanged' | 'updated' | 'dry-run'
  readonly totalGroups: number
  readonly totalClips: number
  readonly totalPages: number
  readonly totalFrames: number
  readonly deduplicatedFrames: number
  readonly totalPngBytes: number
  readonly totalJsonBytes: number
  readonly prunedLegacyEntries: number
  readonly sourceCatalogSha256: string
  readonly archiveSha256: string | null
}

/**
 * Incrementally builds 100% of retail Critter, Monster, and UniqueNpc multi-direction,
 * multi-animation PNG8 texture atlases (`Gfx/ActorAtlas/*`) inside `archives/arcanum-gfx.oamod`,
 * and prunes obsolete fragmented `Gfx/2D/{Critter,Monster,UniqueNpc}/*` entries.
 * Strictly idempotent: skips disk writes when `sourceCatalogSha256` already matches and zero legacy actor entries remain.
 */
export async function buildModuleActorAtlasesOnly(
  gameDir: string,
  outDir: string,
  options?: { readonly compression?: OamodTextCompression; readonly dryRun?: boolean; readonly force?: boolean },
): Promise<ActorAtlasesOnlyReceipt> {
  const compression: OamodTextCompression = options?.compression ?? 'zstd'
  const gfxPath = path.join(await realpath(path.resolve(outDir)), 'archives', 'arcanum-gfx.oamod')
  const vfs = await RetailDatVirtualFs.open(path.resolve(gameDir))
  try {
    const catalog = await discoverRetailActorCatalog(vfs, 2048)
    const reader = OamodArchiveReader.openSync(gfxPath)
    try {
      const allRecords = reader.searchPrefix('')
      const isLegacyOrOldActorEntry = (entryPath: string): boolean =>
        entryPath.startsWith('Gfx/2D/Critter/') ||
        entryPath.startsWith('Gfx/2D/Monster/') ||
        entryPath.startsWith('Gfx/2D/UniqueNpc/') ||
        entryPath.startsWith('Gfx/ActorAtlas/')

      const legacyActorCount = allRecords.filter(
        r =>
          r.path.startsWith('Gfx/2D/Critter/') ||
          r.path.startsWith('Gfx/2D/Monster/') ||
          r.path.startsWith('Gfx/2D/UniqueNpc/'),
      ).length

      if (!options?.force && legacyActorCount === 0) {
        const indexRec = reader.getRecord('Gfx/ActorAtlas/Index.json')
        if (indexRec) {
          try {
            const prev = JSON.parse(
              reader.readRecordBytesSync(indexRec.index).toString('utf8'),
            ) as Partial<ActorAtlasIndexManifest>
            if (
              prev.sourceCatalogSha256 === catalog.sourceCatalogSha256 &&
              prev.totalClips === catalog.totalDiscoveredClips
            ) {
              return {
                archive: gfxPath,
                status: 'unchanged',
                totalGroups: prev.totalGroups ?? 0,
                totalClips: prev.totalClips ?? 0,
                totalPages: prev.totalPages ?? 0,
                totalFrames: prev.totalFrames ?? 0,
                deduplicatedFrames: prev.deduplicatedFrames ?? 0,
                totalPngBytes: 0,
                totalJsonBytes: 0,
                prunedLegacyEntries: 0,
                sourceCatalogSha256: catalog.sourceCatalogSha256,
                archiveSha256: null,
              }
            }
          } catch {
            /* rebuild if malformed */
          }
        }
      }

      if (options?.dryRun) {
        return {
          archive: gfxPath,
          status: 'dry-run',
          totalGroups: catalog.refsByGroup.size,
          totalClips: catalog.totalDiscoveredClips,
          totalPages: 0,
          totalFrames: 0,
          deduplicatedFrames: 0,
          totalPngBytes: 0,
          totalJsonBytes: 0,
          prunedLegacyEntries: legacyActorCount,
          sourceCatalogSha256: catalog.sourceCatalogSha256,
          archiveSha256: null,
        }
      }

      const writer = await OamodArchiveWriter.open(gfxPath, { defaultTextCompression: compression })
      try {
        for (const record of allRecords) {
          if (isLegacyOrOldActorEntry(record.path)) continue
          writer.addEntry({
            path: record.path,
            data: reader.readRecordBytesSync(record.index),
            compression: record.compression,
          })
        }

        const built = await buildRetailActorTextureAtlases(vfs, {
          maxPageDimension: 2048,
          onFile: file => {
            writer.addEntry({
              path: file.virtualPath,
              data: file.data,
              ...(file.isPng ? { compression: 'store' as const } : {}),
            })
          },
        })

        const receipt = await writer.finalize()
        return {
          archive: gfxPath,
          status: 'updated',
          totalGroups: built.stats.totalGroups,
          totalClips: built.stats.totalSourceArts,
          totalPages: built.stats.totalPages,
          totalFrames: built.stats.totalFrames,
          deduplicatedFrames: built.stats.deduplicatedFrames,
          totalPngBytes: built.stats.totalPngBytes,
          totalJsonBytes: built.stats.totalJsonBytes,
          prunedLegacyEntries: legacyActorCount,
          sourceCatalogSha256: built.stats.sourceCatalogSha256,
          archiveSha256: receipt.sha256,
        }
      } catch (err) {
        await writer.abort()
        throw err
      }
    } finally {
      reader.close()
    }
  } finally {
    await vfs.close()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      game: { type: 'string' },
      out: { type: 'string' },
      maps: { type: 'string', default: 'entry' },
      'include-art': { type: 'boolean', default: false },
      'include-movies': { type: 'boolean', default: false },
      'include-mes': { type: 'boolean', default: false },
      'include-audio': { type: 'boolean', default: false },
      'include-townmaps': { type: 'boolean', default: false },
      'convert-all-modern': { type: 'boolean', default: false },
      'modern-out': { type: 'string' },
      'movies-out': { type: 'string' },
      'no-gui': { type: 'boolean', default: false },
      'gui-only': { type: 'boolean', default: false },
      'hero-bodies-only': { type: 'boolean', default: false },
      'ground-atlas-only': { type: 'boolean', default: false },
      'world-atlases-only': { type: 'boolean', default: false },
      'actor-atlases-only': { type: 'boolean', default: false },
      'source-encoding': { type: 'string', default: 'windows-1252' },
      force: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      compression: { type: 'string', default: 'zstd' },
      help: { type: 'boolean' },
    },
  })
  if (values.help || !values.out || (!values['ground-atlas-only'] && !values['world-atlases-only'] && !values.game)) {
    console.info(
      'Usage: npm run import:retail -- --game <Arcanum 1.0.7.4 dir> --out <output module dir> [--maps entry|all|none|<csv>] [--include-art] [--gui-only] [--hero-bodies-only [--dry-run]] [--ground-atlas-only [--dry-run] [--force]] [--world-atlases-only [--dry-run] [--force]] [--actor-atlases-only [--dry-run] [--force]] [--no-gui] [--compression zstd|deflate]',
    )
    process.exit(values.help ? 0 : 1)
  }
  const comp = values.compression === 'deflate' ? 'deflate' : 'zstd'
  if (values['ground-atlas-only']) {
    buildModuleGroundAtlasOnly(values.out, {
      compression: comp,
      dryRun: Boolean(values['dry-run']),
      force: Boolean(values.force),
    })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(
          `Retail ground mega-atlas build failed: ${error instanceof Error ? error.message : String(error)}`,
        )
        process.exitCode = 1
      })
  } else if (values['world-atlases-only']) {
    buildModuleWorldAtlasesOnly(values.out, {
      compression: comp,
      dryRun: Boolean(values['dry-run']),
      force: Boolean(values.force),
    })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(
          `Retail world prop texture-atlas build failed: ${error instanceof Error ? error.message : String(error)}`,
        )
        process.exitCode = 1
      })
  } else if (!values.game) {
    process.exit(1)
  } else if (values['actor-atlases-only']) {
    buildModuleActorAtlasesOnly(values.game, values.out, {
      compression: comp,
      dryRun: Boolean(values['dry-run']),
      force: Boolean(values.force),
    })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(
          `Retail actor texture-atlas build failed: ${error instanceof Error ? error.message : String(error)}`,
        )
        process.exitCode = 1
      })
  } else if (values['hero-bodies-only']) {
    importRetailHeroBodiesOnly(values.game, values.out, { compression: comp, dryRun: Boolean(values['dry-run']) })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(
          `Retail hero body .oamod conversion failed: ${error instanceof Error ? error.message : String(error)}`,
        )
        process.exitCode = 1
      })
  } else if (values['gui-only']) {
    importRetailGuiOnly(values.game, values.out, { compression: comp })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(`Retail GUI .oamod conversion failed: ${error instanceof Error ? error.message : String(error)}`)
        process.exitCode = 1
      })
  } else {
    const rawMaps = values.maps ?? 'entry'
    const mapsOpt: ImportRetailOptions['maps'] =
      rawMaps === 'entry' || rawMaps === 'all' || rawMaps === 'none'
        ? rawMaps
        : rawMaps
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)

    const allModern = Boolean(values['convert-all-modern'])
    importFullRetailWorld(values.game, values.out, {
      maps: mapsOpt,
      includeArt: Boolean(values['include-art']),
      includeGui: !values['no-gui'],
      includeMovies: allModern || Boolean(values['include-movies']),
      includeMesCatalog: allModern || Boolean(values['include-mes']),
      includeAudio: allModern || Boolean(values['include-audio']),
      includeTownmaps: allModern || Boolean(values['include-townmaps']),
      ...(values['modern-out'] ? { modernAssetsOutDir: String(values['modern-out']) } : {}),
      ...(values['movies-out'] ? { moviesOutDir: String(values['movies-out']) } : {}),
      sourceEncoding: (values['source-encoding'] as ImportRetailOptions['sourceEncoding']) ?? 'windows-1252',
      compression: comp,
    })
      .then(summary => console.info(JSON.stringify(summary, null, 2)))
      .catch(error => {
        console.error(`Retail .oamod conversion failed: ${error instanceof Error ? error.message : String(error)}`)
        process.exitCode = 1
      })
  }
}
