// SPDX-License-Identifier: GPL-3.0-or-later
import { crc32, deflateSync } from 'node:zlib'
import { ArtDecodeError, parseArt, type ArtDecodeOptions, type ArtFrame, type ArtTrailer } from './BinaryArt.cjs'

export const ART_ATLAS_VERSION = 1
export const ART_ATLAS_DIRECTIONS = [
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const
export type ArtAtlasDirection = (typeof ART_ATLAS_DIRECTIONS)[number]
export interface ArtAtlasOptions extends ArtDecodeOptions {
  /** Explicit compatibility projection: an absent requested palette uses stored
   * slot 0. Physical palette identities and PNG inventories remain unchanged. */
  missingPalette?: 'reject' | 'fallback-zero'
}
export const ART_ATLAS_LIMITS = Object.freeze({
  maxCanvasDimension: 4096,
  maxCanvasPixels: 16 * 1024 * 1024,
  /** Includes every palette copy even though its index pixels are shared. */
  maxTotalAtlasPixels: 64 * 1024 * 1024,
})
export type ArtAtlasErrorCode = 'ART_ATLAS_PATH' | 'ART_ATLAS_LIMIT' | 'ART_ATLAS_UNSUPPORTED'
export class ArtAtlasError extends Error {
  readonly code: ArtAtlasErrorCode
  readonly context: { sourceEntry: string; resourcePath: string; rotation?: number }
  constructor(
    code: ArtAtlasErrorCode,
    detail: string,
    context: { sourceEntry: string; resourcePath: string; rotation?: number },
  ) {
    super(`${context.sourceEntry}${context.rotation === undefined ? '' : ` rotation ${context.rotation}`}: ${detail}`)
    this.name = 'ArtAtlasError'
    this.code = code
    this.context = { ...context }
  }
}
export interface ArtAtlasFrame {
  frame: { x: number; y: number; w: number; h: number }
  center: { x: number; y: number }
  delta: { x: number; y: number }
  sourceSize: { w: number; h: number }
  trimmed: false
  rotated: false
}
export interface ArtAtlasStage {
  frames: Record<string, ArtAtlasFrame>
  meta: { image: 'Sprite.png'; size: { w: number; h: number }; scale: '1' }
}
export interface ArtAtlasSheet {
  paletteSlot: number
  direction: ArtAtlasDirection
  stage: ArtAtlasStage
  /** PNG8: source palette indices, a complete PLTE, index0 transparent. */
  png: Uint8Array
}
export interface ArtAtlasExport {
  source: {
    sourceEntry: string
    sha256: string
    byteLength: number
    flags: number
    bitsPerPixel: 8
    storedRotations: 1 | 8
    framesPerRotation: number
    trailingData?: { policy: 'preserve'; sourceOffset: number; byteLength: number; sha256: string }
  }
  resourcePath: string
  meta: {
    frameRate: number
    triggerFrame: number
    animated: boolean
    imageExtension: 'png'
    paletteSlots: number[]
    frameCount: number
    stageCount: number
    sourceFlags: number
    paletteFallback?: 'zero'
  }
  sheets: ArtAtlasSheet[]
  trailer: ArtTrailer | null
}
interface Placement {
  x: number
  y: number
}
interface Layout {
  width: number
  height: number
  placements: Placement[]
  frames: ArtFrame[]
}

function pngChunk(name: string, data: Uint8Array): Buffer {
  const result = Buffer.alloc(data.byteLength + 12)
  result.writeUInt32BE(data.byteLength, 0)
  result.write(name, 4, 4, 'ascii')
  result.set(data, 8)
  result.writeUInt32BE(crc32(result.subarray(4, data.byteLength + 8)), data.byteLength + 8)
  return result
}

/** Pure deterministic indexed-PNG atlas generation. This is an explicit
 * presentation projection: source index0 is transparent; other entries are
 * opaque BGR words, regardless of the preserved source word's fourth byte.
 * Supplemental evidence: TIG art.c:1191,3283 and color.c:102-112; legacy
 * art_png_convert.cpp:98-102. Dynamic palette blending is not implemented. */
export function buildArtAtlases(
  input: Uint8Array,
  sourceEntry: string,
  resourcePath: string,
  options: ArtAtlasOptions = {},
): ArtAtlasExport {
  const fail = (code: ArtAtlasErrorCode, detail: string, rotation?: number): never => {
    throw new ArtAtlasError(code, detail, {
      sourceEntry,
      resourcePath,
      ...(rotation === undefined ? {} : { rotation }),
    })
  }
  if (
    typeof resourcePath !== 'string' ||
    !resourcePath ||
    resourcePath.length > 1024 ||
    /[\\:\x00-\x1f\x7f]/.test(resourcePath) ||
    resourcePath.split('/').some(part => !part || part === '.' || part === '..')
  ) {
    fail('ART_ATLAS_PATH', 'Resource path must be a bounded relative POSIX path')
  }
  // Atlas policy is separate from binary decoding. Validate every option before
  // forwarding only the decoder's own recognized policy.
  const invalidOptions = (detail: string): never => {
    throw new ArtDecodeError('ART_INVALID', detail, { sourceEntry, offset: 0, operation: 'atlas options' })
  }
  if (
    options === null ||
    typeof options !== 'object' ||
    Array.isArray(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options)) ||
    Reflect.ownKeys(options).some(key => key !== 'trailingData' && key !== 'missingPalette')
  ) {
    invalidOptions('Expected ART atlas options with only trailingData and missingPalette policies')
  }
  const missingPalette = options.missingPalette
  if (missingPalette !== undefined && missingPalette !== 'reject' && missingPalette !== 'fallback-zero') {
    invalidOptions('Unknown missingPalette policy')
  }
  const decoded = parseArt(input, sourceEntry, { trailingData: options.trailingData })
  const paletteFallback = missingPalette === 'fallback-zero' && decoded.palettes.length < 4
  if (paletteFallback && !decoded.palettes.some(palette => palette.slot === 0)) {
    fail('ART_ATLAS_UNSUPPORTED', 'Palette fallback requires stored palette slot 0')
  }
  if (decoded.header.fps < 0 || decoded.header.actionFrame < 0) {
    fail('ART_ATLAS_UNSUPPORTED', 'Negative playback metadata cannot be exported to the current sprite format')
  }

  function pack(frames: ArtFrame[], rotation: number): Layout {
    if (
      frames.some(
        frame =>
          frame.width > ART_ATLAS_LIMITS.maxCanvasDimension || frame.height > ART_ATLAS_LIMITS.maxCanvasDimension,
      )
    ) {
      fail('ART_ATLAS_LIMIT', 'Frame exceeds atlas canvas dimension limit', rotation)
    }
    // Stable height-first shelf placement uses real rectangle sizes, not one
    // max-width/max-height cell per frame. Try three bounded widths and choose
    // the least canvas area; source frame numbers remain unchanged.
    const order = frames
      .map((frame, index) => ({ frame, index }))
      .sort((a, b) => b.frame.height - a.frame.height || b.frame.width - a.frame.width || a.index - b.index)
    const maxWidth = Math.max(...frames.map(frame => frame.width))
    const paddedArea = frames.reduce((sum, frame) => sum + (frame.width + 1) * (frame.height + 1), 0)
    const nearSquare = Math.min(
      ART_ATLAS_LIMITS.maxCanvasDimension,
      Math.max(maxWidth, Math.ceil(Math.sqrt(paddedArea))),
    )
    const widths = [...new Set([maxWidth, nearSquare, ART_ATLAS_LIMITS.maxCanvasDimension])]
    let best: Layout | null = null
    for (const shelfWidth of widths) {
      const placements: Placement[] = []
      let x = 0,
        y = 0,
        rowHeight = 0,
        width = 0,
        valid = true
      for (const { frame, index } of order) {
        if (x !== 0 && x + frame.width > shelfWidth) {
          x = 0
          y += rowHeight + 1
          rowHeight = 0
        }
        if (y + frame.height > ART_ATLAS_LIMITS.maxCanvasDimension) {
          valid = false
          break
        }
        placements[index] = { x, y }
        width = Math.max(width, x + frame.width)
        x += frame.width + 1
        rowHeight = Math.max(rowHeight, frame.height)
      }
      if (!valid) continue
      const height = y + rowHeight,
        pixels = width * height
      if (pixels > ART_ATLAS_LIMITS.maxCanvasPixels) continue
      if (!best || pixels < best.width * best.height || (pixels === best.width * best.height && width < best.width)) {
        best = { width, height, placements, frames }
      }
    }
    if (!best) return fail('ART_ATLAS_LIMIT', 'Frames cannot fit the bounded atlas layout', rotation)
    return best
  }

  // Validate every layout and the entire palette-expanded budget before any
  // pixel canvas or compression buffer is allocated.
  const layouts = Array.from({ length: decoded.storedRotations }, (_, rotation) =>
    pack(
      decoded.frames.slice(
        rotation * decoded.header.framesPerRotation,
        (rotation + 1) * decoded.header.framesPerRotation,
      ),
      rotation,
    ),
  )
  const totalAtlasPixels =
    layouts.reduce((sum, layout) => sum + layout.width * layout.height, 0) * decoded.palettes.length
  if (totalAtlasPixels > ART_ATLAS_LIMITS.maxTotalAtlasPixels)
    fail('ART_ATLAS_LIMIT', 'Aggregate palette atlas pixels exceed export limit')

  const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    end = pngChunk('IEND', Buffer.alloc(0))
  const transparency = Buffer.alloc(256, 255)
  transparency[0] = 0
  const transparencyChunk = pngChunk('tRNS', transparency)
  const paletteChunks = decoded.palettes.map(palette => {
    const rgb = Buffer.alloc(256 * 3)
    for (let index = 0; index < 256; index++) {
      const word = palette.words[index]
      rgb[index * 3] = (word >>> 16) & 255
      rgb[index * 3 + 1] = (word >>> 8) & 255
      rgb[index * 3 + 2] = word & 255
    }
    return { slot: palette.slot, chunk: pngChunk('PLTE', rgb) }
  })
  const byPalette = new Map<number, ArtAtlasSheet[]>(decoded.palettes.map(palette => [palette.slot, []]))
  for (const [rotation, layout] of layouts.entries()) {
    const direction = ART_ATLAS_DIRECTIONS[rotation],
      { width, height } = layout
    // PNG filter0 rows are also the indexed canvas, avoiding a separate RGBA or
    // index image allocation. Compression is performed once per rotation.
    const stride = width + 1,
      rows = Buffer.alloc(stride * height)
    for (const [index, frame] of layout.frames.entries()) {
      const at = layout.placements[index]
      for (let y = 0; y < frame.height; y++)
        rows.set(frame.indices.subarray(y * frame.width, (y + 1) * frame.width), (at.y + y) * stride + 1 + at.x)
    }
    const ihdr = Buffer.alloc(13)
    ihdr.writeUInt32BE(width, 0)
    ihdr.writeUInt32BE(height, 4)
    ihdr[8] = 8
    ihdr[9] = 3
    const ihdrChunk = pngChunk('IHDR', ihdr),
      idat = pngChunk('IDAT', deflateSync(rows, { level: 9 }))
    for (const palette of paletteChunks) {
      const frames: Record<string, ArtAtlasFrame> = {}
      for (const [index, frame] of layout.frames.entries()) {
        const at = layout.placements[index]
        frames[`${resourcePath}/${palette.slot}/${direction}/${frame.frame}`] = {
          frame: { x: at.x, y: at.y, w: frame.width, h: frame.height },
          center: { ...frame.hotspot },
          delta: { ...frame.motion },
          sourceSize: { w: frame.width, h: frame.height },
          trimmed: false,
          rotated: false,
        }
      }
      byPalette.get(palette.slot)!.push({
        paletteSlot: palette.slot,
        direction,
        stage: { frames, meta: { image: 'Sprite.png', size: { w: width, h: height }, scale: '1' } },
        png: Buffer.concat([pngHeader, ihdrChunk, palette.chunk, transparencyChunk, idat, end]),
      })
    }
  }
  return {
    source: {
      sourceEntry,
      sha256: decoded.sha256,
      byteLength: decoded.byteLength,
      flags: decoded.header.flags,
      bitsPerPixel: 8,
      storedRotations: decoded.storedRotations,
      framesPerRotation: decoded.header.framesPerRotation,
      ...(decoded.trailer === null
        ? {}
        : {
            trailingData: {
              policy: 'preserve' as const,
              sourceOffset: decoded.trailer.sourceOffset,
              byteLength: decoded.trailer.byteLength,
              sha256: decoded.trailer.sha256,
            },
          }),
    },
    resourcePath,
    meta: {
      frameRate: decoded.header.fps,
      triggerFrame: decoded.header.actionFrame,
      animated: (decoded.header.flags & 2) !== 0,
      imageExtension: 'png',
      paletteSlots: decoded.palettes.map(palette => palette.slot),
      frameCount: decoded.header.framesPerRotation,
      stageCount: decoded.storedRotations,
      sourceFlags: decoded.header.flags,
      ...(paletteFallback ? { paletteFallback: 'zero' as const } : {}),
    },
    sheets: decoded.palettes.flatMap(palette => byPalette.get(palette.slot)!),
    trailer: decoded.trailer,
  }
}
