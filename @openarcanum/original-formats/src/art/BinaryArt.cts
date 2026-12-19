// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'

/** Bounded palette-indexed ART decoding. Disk layout is established by the
 * sampled original records and supplemental TIG art.c:5724-5984, not by dumping
 * Art.h's runtime API structures. No color/transparency or atlas policy lives
 * here. Historical pointer-like words are preserved, never dereferenced. */
export const ART_HEADER_BYTES = 132
export const ART_FRAME_HEADER_BYTES = 28
export const ART_PALETTE_BYTES = 1024
const KNOWN_ANIMATION_FLAGS = 0x3f
const SINGLE_ROTATION = 1

/** Hard bounds are deliberately independent of encoded lengths. A tiny RLE
 * stream must not be able to request an unbounded decoded allocation. */
export const ART_DECODE_LIMITS = Object.freeze({
  maxFileBytes: 64 * 1024 * 1024,
  maxFramesPerRotation: 4096,
  maxTotalFrames: 32768,
  maxDimension: 16384,
  maxFramePixels: 16 * 1024 * 1024,
  maxDecodedBytes: 64 * 1024 * 1024,
})

export type ArtDecodeErrorCode = 'ART_TRUNCATED' | 'ART_INVALID' | 'ART_LIMIT' | 'ART_UNSUPPORTED'
export interface ArtErrorContext {
  sourceEntry: string
  offset: number
  operation: string
  rotation?: number
  frame?: number
  flags?: number
}
export class ArtDecodeError extends Error {
  readonly code: ArtDecodeErrorCode
  readonly context: ArtErrorContext
  constructor(code: ArtDecodeErrorCode, detail: string, context: ArtErrorContext) {
    const frame = context.rotation === undefined ? '' : ` rotation ${context.rotation}, frame ${context.frame}`
    super(`${context.sourceEntry}${frame} at byte ${context.offset} (${context.operation}): ${detail}`)
    this.name = 'ArtDecodeError'
    this.code = code
    this.context = { ...context }
  }
}

export interface ArtPalette {
  /** Original slot 0..3; sparse palette identities are never renumbered. */
  slot: number
  sourceOffset: number
  /** All 256 little-endian 32-bit words, including their fourth byte. */
  words: Uint32Array
  /** Exact palette bytes; no alpha or color-space interpretation is implied. */
  bytes: Uint8Array
}
export interface ArtHeader {
  /** All 33 serialized words, including unknown/pointer-like metadata. */
  rawWords: readonly number[]
  flags: number
  /** Signed disk metadata in supplemental TIG; retained without playback policy. */
  fps: number
  /** Offset 8 is bpp in TIG; legacy C++ named it rotationCount. */
  bitsPerPixel: 8
  palettePresenceWords: readonly number[]
  /** May be outside the stored frame range, including a negative sentinel. */
  actionFrame: number
  framesPerRotation: number
  frameInfoWords: readonly number[]
  rotationSizeWords: readonly number[]
  frameDataWords: readonly number[]
}
export interface ArtFrame {
  rotation: number
  frame: number
  sourceHeaderOffset: number
  sourcePayloadOffset: number
  rawHeaderWords: readonly number[]
  width: number
  height: number
  storedSize: number
  hotspot: { x: number; y: number }
  motion: { x: number; y: number }
  encoding: 'raw' | 'rle'
  /** Original encoded bytes, retained for lossless source preservation. */
  encodedPixels: Uint8Array
  /** Exactly width*height palette indices; palette selection is separate. */
  indices: Uint8Array
}
export interface ArtDecodeOptions {
  /** Keep unclassified bytes after the declared frame payload without assigning
   * a meaning to them. Complete-record validation remains the default. */
  trailingData?: 'reject' | 'preserve'
}
export interface ArtTrailer {
  sourceOffset: number
  byteLength: number
  sha256: string
  /** Exact opaque bytes in an owned copy; no format interpretation is implied. */
  bytes: Uint8Array
}
export interface DecodedArt {
  sourceEntry: string
  sha256: string
  byteLength: number
  header: ArtHeader
  storedRotations: 1 | 8
  palettes: ArtPalette[]
  /** Rotation-major, then frame order; only physically stored rotations. */
  frames: ArtFrame[]
  decodedBytes: number
  trailer: ArtTrailer | null
}
interface Descriptor extends Omit<ArtFrame, 'sourcePayloadOffset' | 'encoding' | 'encodedPixels' | 'indices'> {
  pixelCount: number
}

/** Decode a complete, 8-bpp ART record, retaining every palette and raw word.
 * Output owns a bounded copy of the input. Modifying the caller's input later
 * cannot mutate decoded data. Unknown format flags/bpp fail explicitly. */
export function parseArt(input: Uint8Array, sourceEntry: string, options: ArtDecodeOptions = {}): DecodedArt {
  const fail = (
    code: ArtDecodeErrorCode,
    detail: string,
    offset: number,
    operation: string,
    extra: Partial<ArtErrorContext> = {},
  ): never => {
    throw new ArtDecodeError(code, detail, { sourceEntry, offset, operation, ...extra })
  }
  if (
    options === null ||
    typeof options !== 'object' ||
    Array.isArray(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options)) ||
    Reflect.ownKeys(options).some(key => key !== 'trailingData')
  ) {
    fail('ART_INVALID', 'Expected ART decode options with only a trailingData policy', 0, 'decode options')
  }
  const trailingData = options.trailingData
  if (trailingData !== undefined && trailingData !== 'reject' && trailingData !== 'preserve') {
    fail('ART_INVALID', 'Unknown trailingData policy', 0, 'decode options')
  }
  if (!(input instanceof Uint8Array)) fail('ART_INVALID', 'Expected byte input', 0, 'input')
  if (input.byteLength > ART_DECODE_LIMITS.maxFileBytes) fail('ART_LIMIT', 'Encoded ART exceeds file limit', 0, 'input')
  if (input.byteLength < ART_HEADER_BYTES) fail('ART_TRUNCATED', 'Truncated ART header', input.byteLength, 'header')
  // Validate length before copying or constructing output allocations.
  const bytes = Buffer.from(input)
  const rawWords = Array.from({ length: 33 }, (_, index) => bytes.readUInt32LE(index * 4))
  const flags = rawWords[0],
    bitsPerPixel = rawWords[2]
  if ((flags & ~KNOWN_ANIMATION_FLAGS) !== 0)
    fail('ART_UNSUPPORTED', 'Unknown animation format flags', 0, 'header flags', { flags })
  if (bitsPerPixel !== 8) fail('ART_UNSUPPORTED', `Unsupported ${bitsPerPixel}-bpp ART`, 8, 'header bpp', { flags })
  const storedRotations = (flags & SINGLE_ROTATION) !== 0 ? 1 : 8
  const framesPerRotation = bytes.readInt32LE(32),
    frameCount = framesPerRotation * storedRotations
  if (framesPerRotation <= 0) fail('ART_INVALID', 'Frame count must be positive', 32, 'frame count')
  if (framesPerRotation > ART_DECODE_LIMITS.maxFramesPerRotation || frameCount > ART_DECODE_LIMITS.maxTotalFrames) {
    fail('ART_LIMIT', 'Frame count exceeds decode limit', 32, 'frame count')
  }
  const slots = [0, 1, 2, 3].filter(slot => rawWords[3 + slot] !== 0)
  if (!slots.length) fail('ART_INVALID', 'No palettes are stored', 12, 'palette table')
  const frameTableOffset = ART_HEADER_BYTES + slots.length * ART_PALETTE_BYTES
  const payloadOffset = frameTableOffset + frameCount * ART_FRAME_HEADER_BYTES
  if (frameTableOffset > bytes.length) fail('ART_TRUNCATED', 'Truncated ART palettes', bytes.length, 'palette table')
  if (payloadOffset > bytes.length) fail('ART_TRUNCATED', 'Truncated ART frame table', bytes.length, 'frame table')

  let decodedBytes = 0,
    storedBytes = 0
  const descriptors: Descriptor[] = []
  for (let index = 0; index < frameCount; index++) {
    const sourceHeaderOffset = frameTableOffset + index * ART_FRAME_HEADER_BYTES
    const rotation = Math.floor(index / framesPerRotation),
      frame = index % framesPerRotation
    const context = { rotation, frame }
    const words = Array.from({ length: 7 }, (_, word) => bytes.readUInt32LE(sourceHeaderOffset + word * 4))
    const [width, height, storedSize] = words
    if (!width || !height)
      fail('ART_INVALID', 'Frame dimensions must be positive', sourceHeaderOffset, 'frame dimensions', context)
    if (width > ART_DECODE_LIMITS.maxDimension || height > ART_DECODE_LIMITS.maxDimension) {
      fail('ART_LIMIT', 'Frame dimension exceeds decode limit', sourceHeaderOffset, 'frame dimensions', context)
    }
    const pixelCount = width * height
    if (pixelCount > ART_DECODE_LIMITS.maxFramePixels)
      fail('ART_LIMIT', 'Frame pixel count exceeds decode limit', sourceHeaderOffset, 'frame dimensions', context)
    decodedBytes += pixelCount
    if (decodedBytes > ART_DECODE_LIMITS.maxDecodedBytes)
      fail('ART_LIMIT', 'Aggregate decoded bytes exceed decode limit', sourceHeaderOffset, 'frame dimensions', context)
    if (!storedSize)
      fail('ART_INVALID', 'Positive frame has no encoded pixels', sourceHeaderOffset + 8, 'frame stored size', context)
    storedBytes += storedSize
    if (storedBytes > bytes.length - payloadOffset)
      fail(
        'ART_TRUNCATED',
        'Truncated ART frame payload',
        payloadOffset + storedBytes - storedSize,
        'frame stored size',
        context,
      )
    descriptors.push({
      rotation,
      frame,
      sourceHeaderOffset,
      rawHeaderWords: words,
      width,
      height,
      storedSize,
      hotspot: { x: bytes.readInt32LE(sourceHeaderOffset + 12), y: bytes.readInt32LE(sourceHeaderOffset + 16) },
      motion: { x: bytes.readInt32LE(sourceHeaderOffset + 20), y: bytes.readInt32LE(sourceHeaderOffset + 24) },
      pixelCount,
    })
  }
  const trailerOffset = payloadOffset + storedBytes
  if (trailerOffset !== bytes.length && trailingData !== 'preserve') {
    fail('ART_UNSUPPORTED', 'Unclassified trailing ART bytes', trailerOffset, 'record boundary')
  }

  const palettes = slots.map((slot, ordinal): ArtPalette => {
    const sourceOffset = ART_HEADER_BYTES + ordinal * ART_PALETTE_BYTES
    return {
      slot,
      sourceOffset,
      words: Uint32Array.from({ length: 256 }, (_, index) => bytes.readUInt32LE(sourceOffset + index * 4)),
      bytes: bytes.subarray(sourceOffset, sourceOffset + ART_PALETTE_BYTES),
    }
  })
  let position = payloadOffset
  const frames = descriptors.map(({ pixelCount, ...descriptor }): ArtFrame => {
    const { rotation, frame, storedSize } = descriptor
    const sourcePayloadOffset = position,
      encodedPixels = bytes.subarray(position, position + storedSize)
    position += storedSize
    if (storedSize === pixelCount)
      return { ...descriptor, sourcePayloadOffset, encoding: 'raw', encodedPixels, indices: encodedPixels }
    const indices = new Uint8Array(pixelCount)
    let cursor = 0,
      written = 0
    const error = (code: ArtDecodeErrorCode, detail: string, at: number) =>
      fail(code, detail, sourcePayloadOffset + at, 'RLE pixels', { rotation, frame })
    while (cursor < encodedPixels.length) {
      const controlOffset = cursor,
        control = encodedPixels[cursor++],
        count = control & 0x7f
      if (count === 0) error('ART_INVALID', 'Zero-length RLE run', controlOffset)
      if (count > pixelCount - written) error('ART_INVALID', 'RLE output exceeds frame pixel count', controlOffset)
      if (control & 0x80) {
        if (count > encodedPixels.length - cursor) error('ART_TRUNCATED', 'Truncated RLE literal', controlOffset)
        indices.set(encodedPixels.subarray(cursor, cursor + count), written)
        cursor += count
      } else {
        if (cursor >= encodedPixels.length) error('ART_TRUNCATED', 'Truncated RLE repeat', controlOffset)
        indices.fill(encodedPixels[cursor++], written, written + count)
      }
      written += count
    }
    if (written !== pixelCount) error('ART_INVALID', 'RLE output does not fill frame pixel count', cursor)
    return { ...descriptor, sourcePayloadOffset, encoding: 'rle', encodedPixels, indices }
  })
  // This opt-in records opaque data only after every declared frame has passed
  // the normal decoder. It does not recognize a new ART extension or relax
  // header, size, pixel, or RLE validation.
  const trailerBytes = trailerOffset < bytes.length ? Buffer.from(bytes.subarray(trailerOffset)) : null
  const trailer =
    trailerBytes === null
      ? null
      : {
          sourceOffset: trailerOffset,
          byteLength: trailerBytes.length,
          sha256: createHash('sha256').update(trailerBytes).digest('hex'),
          bytes: trailerBytes,
        }
  return {
    sourceEntry,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: bytes.length,
    storedRotations,
    palettes,
    frames,
    decodedBytes,
    trailer,
    header: {
      rawWords,
      flags,
      fps: bytes.readInt32LE(4),
      bitsPerPixel: 8,
      palettePresenceWords: rawWords.slice(3, 7),
      actionFrame: bytes.readInt32LE(28),
      framesPerRotation,
      frameInfoWords: rawWords.slice(9, 17),
      rotationSizeWords: rawWords.slice(17, 25),
      frameDataWords: rawWords.slice(25, 33),
    },
  }
}
