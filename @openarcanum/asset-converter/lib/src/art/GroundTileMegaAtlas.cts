// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { crc32, deflateSync, inflateSync } from 'node:zlib'

export const GROUND_MEGA_ATLAS_FORMAT = 'openarcanum-ground-atlas' as const
export const GROUND_MEGA_ATLAS_VERSION = 1 as const
export const GROUND_MEGA_ATLAS_V2_VERSION = 2 as const

export const GROUND_ATLAS_WIDTH = 4096
export const GROUND_ATLAS_MAX_HEIGHT = 4096
export const GROUND_ATLAS_CELL_W = 80
export const GROUND_ATLAS_CELL_H = 42
export const GROUND_ATLAS_PAD = 1
export const GROUND_ATLAS_FRAME_W = 78
export const GROUND_ATLAS_FRAME_H = 40
export const GROUND_ATLAS_COLS = Math.floor(GROUND_ATLAS_WIDTH / GROUND_ATLAS_CELL_W) // 51
export const GROUND_ATLAS_MAX_ROWS = Math.floor(GROUND_ATLAS_MAX_HEIGHT / GROUND_ATLAS_CELL_H) // 97
export const GROUND_ATLAS_MAX_CELLS_PER_SHEET = GROUND_ATLAS_COLS * GROUND_ATLAS_MAX_ROWS // 4,947
export const MAX_PREBAKED_FACADE_SHEETS = 8

export interface GroundTileMegaAtlasInput {
  readonly resourcePath: string
  readonly width: number
  readonly height: number
  /** Tightly packed row-major RGBA8 pixels (`width * height * 4` bytes). */
  readonly rgba: Uint8Array
}

export interface GroundFacadeSheetMeta {
  readonly file: string
  readonly sheetId: number
  readonly width: number
  readonly height: number
  readonly cellCount: number
}

export interface GroundFacadePackedSheets {
  readonly sheets: readonly {
    readonly meta: GroundFacadeSheetMeta
    readonly png: Uint8Array
  }[]
  readonly facades: Readonly<Record<string, readonly number[]>>
  readonly facadeCount: number
  readonly totalFrames: number
  readonly uniqueCells: number
  readonly facadeSha256: string
}

export interface GroundTileMegaAtlasManifest {
  readonly format: typeof GROUND_MEGA_ATLAS_FORMAT
  readonly version: typeof GROUND_MEGA_ATLAS_VERSION | typeof GROUND_MEGA_ATLAS_V2_VERSION
  readonly width: number
  readonly height: number
  readonly cellW: number
  readonly cellH: number
  readonly pad: number
  readonly frameW: number
  readonly frameH: number
  readonly cols: number
  readonly tileCount: number
  readonly facadeCount?: number
  readonly facadeFrameCount?: number
  readonly facadeUniqueCellCount?: number
  readonly sourceSha256: string
  /** Maps normalized lowercase or canonical `resourcePath` (e.g. `"Original/tile/drtbse0d"`) -> `slotIndex` (`0..tileCount-1`). */
  readonly entries: Readonly<Record<string, number>>
  /** Pre-baked `FacadeTiles0..N.png` sheet descriptors (`sheetId` `1..8`). */
  readonly facadeSheets?: readonly GroundFacadeSheetMeta[]
  /** Maps canonical `resourcePath` (e.g. `"Original/facade/BatesHouse-01"`) -> packed `((sheetId << 16) | slot)` per frame index. */
  readonly facades?: Readonly<Record<string, readonly number[]>>
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function makePngChunk(type: string, data: Uint8Array): Buffer {
  const chunk = Buffer.allocUnsafe(data.byteLength + 12)
  chunk.writeUInt32BE(data.byteLength, 0)
  chunk.write(type, 4, 4, 'ascii')
  chunk.set(data, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, data.byteLength + 8)) >>> 0, data.byteLength + 8)
  return chunk
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

/**
 * Pure TypeScript / `node:zlib` PNG decoder supporting 8-bit Indexed (`colorType = 3` + `PLTE` + `tRNS`)
 * and 8-bit RGBA (`colorType = 6`) / RGB (`colorType = 2`) images across all 5 PNG scanline filters.
 */
export function decodePngToRgba(pngBytes: Uint8Array): {
  readonly width: number
  readonly height: number
  readonly rgba: Uint8Array
} {
  if (pngBytes.byteLength < 33) throw new Error('PNG too short')
  for (let i = 0; i < 8; i++) {
    if (pngBytes[i] !== PNG_MAGIC[i]) throw new Error('Invalid PNG signature')
  }

  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength)
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  let palette: Uint8Array | null = null
  let trns: Uint8Array | null = null
  const idatChunks: Uint8Array[] = []

  while (offset + 8 <= pngBytes.byteLength) {
    const length = view.getUint32(offset, false)
    const type = String.fromCharCode(
      pngBytes[offset + 4]!,
      pngBytes[offset + 5]!,
      pngBytes[offset + 6]!,
      pngBytes[offset + 7]!,
    )
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (dataEnd + 4 > pngBytes.byteLength) throw new Error(`Truncated PNG chunk: ${type}`)
    const chunkData = pngBytes.subarray(dataStart, dataEnd)

    if (type === 'IHDR') {
      width = view.getUint32(dataStart, false)
      height = view.getUint32(dataStart + 4, false)
      bitDepth = pngBytes[dataStart + 8]!
      colorType = pngBytes[dataStart + 9]!
      interlace = pngBytes[dataStart + 12]!
    } else if (type === 'PLTE') {
      palette = chunkData
    } else if (type === 'tRNS') {
      trns = chunkData
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData)
    } else if (type === 'IEND') {
      break
    }
    offset = dataEnd + 4
  }

  if (width <= 0 || height <= 0) throw new Error('PNG missing valid dimensions')
  if (bitDepth !== 8 || interlace !== 0) {
    throw new Error(`Unsupported PNG bitDepth=${bitDepth} interlace=${interlace}`)
  }
  const bpp = colorType === 3 ? 1 : colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  if (bpp === 0) throw new Error(`Unsupported PNG colorType=${colorType}`)
  if (colorType === 3 && !palette) throw new Error('Indexed PNG8 missing PLTE chunk')

  const compressed = idatChunks.length === 1 ? idatChunks[0]! : Buffer.concat(idatChunks)
  const inflated = inflateSync(compressed)
  const stride = width * bpp
  if (inflated.byteLength < height * (1 + stride)) {
    throw new Error('PNG inflated scanline buffer shorter than expected')
  }

  const recon = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const srcRow = y * (1 + stride)
    const filter = inflated[srcRow]!
    const dstRow = y * stride
    const prevRow = (y - 1) * stride
    for (let x = 0; x < stride; x++) {
      const raw = inflated[srcRow + 1 + x]!
      const a = x >= bpp ? recon[dstRow + x - bpp]! : 0
      const b = y > 0 ? recon[prevRow + x]! : 0
      const c = x >= bpp && y > 0 ? recon[prevRow + x - bpp]! : 0
      let val = raw
      switch (filter) {
        case 0:
          break
        case 1:
          val = (raw + a) & 0xff
          break
        case 2:
          val = (raw + b) & 0xff
          break
        case 3:
          val = (raw + ((a + b) >>> 1)) & 0xff
          break
        case 4:
          val = (raw + paethPredictor(a, b, c)) & 0xff
          break
        default:
          throw new Error(`Unsupported PNG filter=${filter}`)
      }
      recon[dstRow + x] = val
    }
  }

  if (colorType === 6) {
    return { width, height, rgba: recon }
  }

  const rgba = new Uint8Array(width * height * 4)
  if (colorType === 2) {
    for (let i = 0, p = 0, q = 0; i < width * height; i++, p += 3, q += 4) {
      rgba[q] = recon[p]!
      rgba[q + 1] = recon[p + 1]!
      rgba[q + 2] = recon[p + 2]!
      rgba[q + 3] = 255
    }
    return { width, height, rgba }
  }

  // colorType === 3 (Indexed PNG8)
  const pal = palette!
  for (let i = 0, q = 0; i < width * height; i++, q += 4) {
    const idx = recon[i]!
    const alpha = trns && idx < trns.byteLength ? trns[idx]! : 255
    if (alpha === 0) {
      rgba[q] = 0
      rgba[q + 1] = 0
      rgba[q + 2] = 0
      rgba[q + 3] = 0
    } else {
      const pOff = idx * 3
      rgba[q] = pal[pOff] ?? 0
      rgba[q + 1] = pal[pOff + 1] ?? 0
      rgba[q + 2] = pal[pOff + 2] ?? 0
      rgba[q + 3] = alpha
    }
  }
  return { width, height, rgba }
}

/** Encodes a raw row-major RGBA8 buffer (`width * height * 4`) into a deterministic lossless PNG. */
export function encodeRgbaPng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  if (rgba.byteLength !== width * height * 4) {
    throw new Error(`RGBA buffer size mismatch: got ${rgba.byteLength}, expected ${width * height * 4}`)
  }
  const stride = width * 4
  const rawScanlines = Buffer.allocUnsafe(height * (1 + stride))
  for (let y = 0; y < height; y++) {
    const dstOff = y * (1 + stride)
    rawScanlines[dstOff] = 0 // Filter 0 (None) for fast browser createImageBitmap decode
    const srcOff = y * stride
    rawScanlines.set(rgba.subarray(srcOff, srcOff + stride), dstOff + 1)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA8
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const idat = deflateSync(rawScanlines, { level: 6 })
  return Buffer.concat([
    PNG_MAGIC,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0)),
  ])
}

export interface GroundFacadeStageFrameLike {
  readonly frame?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  readonly spriteSourceSize?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  readonly trimmed?: boolean
}

/**
 * Streaming, memory-bounded (`< 160 MiB` peak RSS) multi-sheet packer for retail `Original/facade/*`
 * `78x40` ground frames. Holds at most ONE `4096x4096x4` RGBA8 page buffer in memory at a time,
 * deduplicates byte-identical `78x40` cells across all facades, and encodes completed pages immediately.
 */
export class GroundFacadeSheetPacker {
  private readonly maxSheets: number
  private readonly closedSheets: { readonly meta: GroundFacadeSheetMeta; readonly png: Uint8Array }[] = []
  private readonly facades: Record<string, number[]> = {}
  private readonly dedupPackedByHash = new Map<string, number>()
  private readonly facadeHash = createHash('sha256')
  private readonly cellScratch = new Uint8Array(GROUND_ATLAS_FRAME_W * GROUND_ATLAS_FRAME_H * 4)

  private openSheetRgba: Uint8Array | null = null
  private openSheetCellCount = 0
  private facadeCount = 0
  private totalFrames = 0
  private uniqueCells = 0

  constructor(maxSheets: number = MAX_PREBAKED_FACADE_SHEETS) {
    this.maxSheets = maxSheets
  }

  addFacadeStageSheet(
    resourcePath: string,
    sheetWidth: number,
    sheetHeight: number,
    sheetRgba: Uint8Array,
    stageDoc: { readonly frames?: Readonly<Record<string, GroundFacadeStageFrameLike>> },
  ): void {
    const rawEntries = stageDoc.frames ? Object.entries(stageDoc.frames) : []
    if (rawEntries.length === 0) return

    // Order strictly by trailing `/<frameIdx>` integer index
    const indexed: { readonly idx: number; readonly data: GroundFacadeStageFrameLike }[] = []
    let maxIdx = -1
    for (let i = 0; i < rawEntries.length; i++) {
      const [key, data] = rawEntries[i]!
      const slash = key.lastIndexOf('/')
      const parsed = slash >= 0 ? Number(key.slice(slash + 1)) : Number.NaN
      const idx = Number.isInteger(parsed) && parsed >= 0 ? parsed : i
      if (idx > maxIdx) maxIdx = idx
      indexed.push({ idx, data })
    }
    if (maxIdx < 0) return

    const packedSlots = new Array<number>(maxIdx + 1).fill(-1)
    this.facadeHash.update(resourcePath)
    this.facadeHash.update('\0')

    for (const { idx, data } of indexed) {
      const rect = data.frame
      this.cellScratch.fill(0)
      if (rect && rect.w > 0 && rect.h > 0) {
        const trimOffX = data.trimmed && data.spriteSourceSize ? Math.max(0, data.spriteSourceSize.x) : 0
        const trimOffY = data.trimmed && data.spriteSourceSize ? Math.max(0, data.spriteSourceSize.y) : 0
        const copyW = Math.min(rect.w, GROUND_ATLAS_FRAME_W - trimOffX, sheetWidth - rect.x)
        const copyH = Math.min(rect.h, GROUND_ATLAS_FRAME_H - trimOffY, sheetHeight - rect.y)
        if (copyW > 0 && copyH > 0) {
          for (let y = 0; y < copyH; y++) {
            const srcOff = ((rect.y + y) * sheetWidth + rect.x) * 4
            const dstOff = ((trimOffY + y) * GROUND_ATLAS_FRAME_W + trimOffX) * 4
            this.cellScratch.set(sheetRgba.subarray(srcOff, srcOff + copyW * 4), dstOff)
          }
        }
      }

      const cellKey = createHash('sha256').update(this.cellScratch).digest('base64url')
      this.facadeHash.update(`${idx}:${cellKey};`)
      let packed = this.dedupPackedByHash.get(cellKey)
      if (packed === undefined) {
        packed = this.placeUniqueCell(this.cellScratch)
        this.dedupPackedByHash.set(cellKey, packed)
        this.uniqueCells++
      }
      packedSlots[idx] = packed
      this.totalFrames++
    }

    this.facades[resourcePath] = packedSlots
    this.facadeCount++
  }

  private placeUniqueCell(cellRgba: Uint8Array): number {
    if (this.openSheetRgba !== null && this.openSheetCellCount >= GROUND_ATLAS_MAX_CELLS_PER_SHEET) {
      this.flushOpenSheet()
    }
    if (this.openSheetRgba === null) {
      if (this.closedSheets.length >= this.maxSheets) {
        throw new Error(
          `Pre-baked Facade ground atlas overflow: exceeded ${this.maxSheets} x ${GROUND_ATLAS_MAX_CELLS_PER_SHEET} unique 78x40 cells`,
        )
      }
      this.openSheetRgba = new Uint8Array(GROUND_ATLAS_WIDTH * GROUND_ATLAS_MAX_HEIGHT * 4)
      this.openSheetCellCount = 0
    }

    const slot = this.openSheetCellCount++
    const sheetId = this.closedSheets.length + 1 // 1-based (`1..MAX_PREBAKED_FACADE_SHEETS`)
    const col = slot % GROUND_ATLAS_COLS
    const row = Math.floor(slot / GROUND_ATLAS_COLS)
    const dstBaseX = col * GROUND_ATLAS_CELL_W + GROUND_ATLAS_PAD
    const dstBaseY = row * GROUND_ATLAS_CELL_H + GROUND_ATLAS_PAD

    for (let y = 0; y < GROUND_ATLAS_FRAME_H; y++) {
      const srcOff = y * GROUND_ATLAS_FRAME_W * 4
      const dstOff = ((dstBaseY + y) * GROUND_ATLAS_WIDTH + dstBaseX) * 4
      this.openSheetRgba.set(cellRgba.subarray(srcOff, srcOff + GROUND_ATLAS_FRAME_W * 4), dstOff)
    }

    return (sheetId << 16) | slot
  }

  private flushOpenSheet(): void {
    if (!this.openSheetRgba || this.openSheetCellCount === 0) {
      this.openSheetRgba = null
      this.openSheetCellCount = 0
      return
    }
    const sheetIdx = this.closedSheets.length
    const sheetId = sheetIdx + 1
    const rowsUsed = Math.max(1, Math.ceil(this.openSheetCellCount / GROUND_ATLAS_COLS))
    const minHeightPx = rowsUsed * GROUND_ATLAS_CELL_H
    let sheetHeight = 512
    while (sheetHeight < minHeightPx && sheetHeight < GROUND_ATLAS_MAX_HEIGHT) {
      sheetHeight *= 2
    }
    if (sheetHeight < minHeightPx) sheetHeight = GROUND_ATLAS_MAX_HEIGHT

    const croppedRgba =
      sheetHeight === GROUND_ATLAS_MAX_HEIGHT
        ? this.openSheetRgba
        : this.openSheetRgba.subarray(0, GROUND_ATLAS_WIDTH * sheetHeight * 4)
    const png = encodeRgbaPng(GROUND_ATLAS_WIDTH, sheetHeight, croppedRgba)
    const file = `FacadeTiles${sheetIdx}.png`
    this.closedSheets.push({
      meta: {
        file,
        sheetId,
        width: GROUND_ATLAS_WIDTH,
        height: sheetHeight,
        cellCount: this.openSheetCellCount,
      },
      png,
    })
    // Release the 64 MiB raw buffer immediately so peak RSS stays bounded
    this.openSheetRgba = null
    this.openSheetCellCount = 0
  }

  finalize(): GroundFacadePackedSheets {
    this.flushOpenSheet()
    return {
      sheets: this.closedSheets,
      facades: this.facades,
      facadeCount: this.facadeCount,
      totalFrames: this.totalFrames,
      uniqueCells: this.uniqueCells,
      facadeSha256: this.facadeHash.digest('hex'),
    }
  }
}

/**
 * Packs all base ground `Tile` frames (`78x40`) into a single deterministic power-of-two
 * RGBA8 mega-atlas (`4096 x 1024` for standard Arcanum's 1,161 base tiles, auto-growing
 * height to `2048` or `4096` if a mod adds thousands more) with a 1-pixel transparent
 * guard border around every `78x40` cell (`80x42` stride).
 *
 * When `prepackedFacades` is provided, emits a `version: 2` manifest linking all pre-baked
 * `FacadeTiles0..N.png` sheets so runtime `InstancedGroundFloor` renders 100% of retail
 * `Tile` and `Facade` ground cells with zero individual PNG/JSON reads and zero overflow usage.
 */
export function buildGroundTileMegaAtlas(
  inputs: readonly GroundTileMegaAtlasInput[],
  prepackedFacades?: GroundFacadePackedSheets,
): {
  readonly png: Uint8Array
  readonly manifest: GroundTileMegaAtlasManifest
} {
  const sorted = [...inputs].sort((a, b) =>
    a.resourcePath < b.resourcePath ? -1 : a.resourcePath > b.resourcePath ? 1 : 0,
  )
  const rowsNeeded = Math.max(1, Math.ceil(sorted.length / GROUND_ATLAS_COLS))
  const minHeightPx = rowsNeeded * GROUND_ATLAS_CELL_H
  let atlasHeight = 1024
  while (atlasHeight < minHeightPx && atlasHeight < 4096) {
    atlasHeight *= 2
  }
  if (minHeightPx > atlasHeight) {
    throw new Error(`Ground mega-atlas overflow: ${sorted.length} tiles exceed 4096x4096 sheet capacity`)
  }

  const atlasRgba = new Uint8Array(GROUND_ATLAS_WIDTH * atlasHeight * 4)
  const entries: Record<string, number> = {}
  const hash = createHash('sha256')

  for (let slot = 0; slot < sorted.length; slot++) {
    const item = sorted[slot]!
    entries[item.resourcePath] = slot
    hash.update(item.resourcePath)
    hash.update('\0')
    hash.update(item.rgba)

    const col = slot % GROUND_ATLAS_COLS
    const row = Math.floor(slot / GROUND_ATLAS_COLS)
    const dstBaseX = col * GROUND_ATLAS_CELL_W + GROUND_ATLAS_PAD
    const dstBaseY = row * GROUND_ATLAS_CELL_H + GROUND_ATLAS_PAD
    const copyW = Math.min(GROUND_ATLAS_FRAME_W, item.width)
    const copyH = Math.min(GROUND_ATLAS_FRAME_H, item.height)

    for (let y = 0; y < copyH; y++) {
      const srcOff = y * item.width * 4
      const dstOff = ((dstBaseY + y) * GROUND_ATLAS_WIDTH + dstBaseX) * 4
      atlasRgba.set(item.rgba.subarray(srcOff, srcOff + copyW * 4), dstOff)
    }
  }

  if (prepackedFacades && prepackedFacades.facadeCount > 0) {
    hash.update('\0facades-v2:')
    hash.update(prepackedFacades.facadeSha256)
  }

  const png = encodeRgbaPng(GROUND_ATLAS_WIDTH, atlasHeight, atlasRgba)
  const hasFacades = Boolean(prepackedFacades && prepackedFacades.facadeCount > 0)
  const manifest: GroundTileMegaAtlasManifest = {
    format: GROUND_MEGA_ATLAS_FORMAT,
    version: hasFacades ? GROUND_MEGA_ATLAS_V2_VERSION : GROUND_MEGA_ATLAS_VERSION,
    width: GROUND_ATLAS_WIDTH,
    height: atlasHeight,
    cellW: GROUND_ATLAS_CELL_W,
    cellH: GROUND_ATLAS_CELL_H,
    pad: GROUND_ATLAS_PAD,
    frameW: GROUND_ATLAS_FRAME_W,
    frameH: GROUND_ATLAS_FRAME_H,
    cols: GROUND_ATLAS_COLS,
    tileCount: sorted.length,
    ...(hasFacades
      ? {
          facadeCount: prepackedFacades!.facadeCount,
          facadeFrameCount: prepackedFacades!.totalFrames,
          facadeUniqueCellCount: prepackedFacades!.uniqueCells,
          facadeSheets: prepackedFacades!.sheets.map(s => s.meta),
          facades: prepackedFacades!.facades,
        }
      : {}),
    sourceSha256: hash.digest('hex'),
    entries,
  }
  return { png, manifest }
}
