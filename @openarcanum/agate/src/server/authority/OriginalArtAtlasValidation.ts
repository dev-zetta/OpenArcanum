// SPDX-License-Identifier: GPL-3.0-or-later
/** Byte proof only: original indexed ART against its converted atlas. This
 * authenticates no actor, world, current word, equipment or mutation. */
import { types } from 'node:util'
import { inflateSync, crc32 } from 'node:zlib'
import type { DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
const get = Object.getOwnPropertyDescriptor,
  ownKeys = Reflect.ownKeys,
  hasOwn = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  define = Object.defineProperty,
  isInteger = Number.isInteger,
  isProxy = types.isProxy,
  nativeString = String,
  bufferFrom = Buffer.from,
  alloc = Buffer.alloc,
  direction = freeze(['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'])
export class OriginalArtAtlasValidationError extends Error {}
function fail(detail: string): never {
  throw new OriginalArtAtlasValidationError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function append<T>(rows: T[], value: T): void {
  define(rows, nativeString(rows.length), {
    __proto__: null,
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  } as PropertyDescriptor)
}
function data(value: unknown, key: PropertyKey): unknown {
  check(value !== null && typeof value === 'object' && !isProxy(value), 'own DATA object required')
  const row = get(value, key)
  check(row && hasOwn(row, 'value'), 'own DATA field required: ' + nativeString(key))
  return row.value
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value !== null &&
      typeof value === 'object' &&
      !isProxy(value) &&
      (prototype(value) === Object.prototype || prototype(value) === null),
    'plain JSON record required',
  )
  const names = ownKeys(value)
  check(names.length === keys.length, 'exact JSON fields required')
  for (let i = 0; i < keys.length; i++) data(value, keys[i]!)
  return value as Record<string, unknown>
}
function int(value: unknown, minimum: number, maximum: number): number {
  check(
    typeof value === 'number' && isInteger(value) && value >= minimum && value <= maximum,
    'bounded integer required',
  )
  return value
}
export function validateOriginalArtAtlasStage(
  value: unknown,
  texture: Uint8Array,
  decoded: DecodedArt,
  resource: string,
  paletteIndex: number,
  rotation: number,
): readonly (readonly [number, number])[] {
  const stage = record(value, ['frames', 'meta']),
    meta = record(stage.meta, ['image', 'size', 'scale']),
    size = record(meta.size, ['w', 'h']),
    width = int(size.w, 1, 8192),
    height = int(size.h, 1, 8192)
  check(
    meta.image === 'Sprite.png' && meta.scale === '1' && (width + 1) * height <= 16 * 1024 * 1024 + 8192,
    'bounded indexed atlas required',
  )
  const png = bufferFrom(texture)
  check(png.subarray(0, 8).equals(bufferFrom([137, 80, 78, 71, 13, 10, 26, 10])), 'indexed PNG signature required')
  let cursor = 8,
    header: Buffer | undefined,
    palette: Buffer | undefined,
    alpha: Buffer | undefined,
    ended = false
  const compressed: Buffer[] = []
  while (cursor < png.length) {
    check(!ended && cursor + 12 <= png.length, 'bounded PNG chunk required')
    const count = png.readUInt32BE(cursor),
      name = png.toString('ascii', cursor + 4, cursor + 8)
    check(count <= 16 * 1024 * 1024 && cursor + count + 12 <= png.length, 'PNG chunk exceeds bound')
    const bytes = png.subarray(cursor + 8, cursor + 8 + count)
    check(
      crc32(png.subarray(cursor + 4, cursor + 8 + count)) === png.readUInt32BE(cursor + 8 + count),
      'PNG CRC differs',
    )
    if (name === 'IHDR') {
      check(!header, 'one PNG header required')
      header = bytes
    } else if (name === 'PLTE') {
      check(!palette, 'one native palette required')
      palette = bytes
    } else if (name === 'tRNS') {
      check(!alpha, 'one native transparency table required')
      alpha = bytes
    } else if (name === 'IDAT') append(compressed, bytes)
    else {
      check(name === 'IEND' && count === 0, 'unexpected PNG chunk')
      ended = true
    }
    cursor += count + 12
  }
  check(
    ended &&
      header &&
      palette &&
      alpha &&
      header.length === 13 &&
      header.readUInt32BE(0) === width &&
      header.readUInt32BE(4) === height &&
      header[8] === 8 &&
      header[9] === 3 &&
      header[10] === 0 &&
      header[11] === 0 &&
      header[12] === 0,
    'native indexed PNG layout differs',
  )
  let original: DecodedArt['palettes'][number] | undefined
  for (let i = 0; i < decoded.palettes.length; i++)
    if (decoded.palettes[i]!.slot === paletteIndex) original = decoded.palettes[i]
  check(original, 'exact native palette slot required')
  const rgb = alloc(768),
    transparency = alloc(256, 255)
  transparency[0] = 0
  for (let i = 0; i < 256; i++) {
    const word = original.words[i]!
    rgb[i * 3] = (word >>> 16) & 255
    rgb[i * 3 + 1] = (word >>> 8) & 255
    rgb[i * 3 + 2] = word & 255
  }
  check(palette.equals(rgb) && alpha.equals(transparency), 'native palette/index0 transparency differs')
  const pixels = inflateSync(Buffer.concat(compressed), { maxOutputLength: 16 * 1024 * 1024 + 8192 })
  check(pixels.length === (width + 1) * height, 'indexed PNG extent differs')
  for (let y = 0; y < height; y++) check(pixels[y * (width + 1)] === 0, 'native indexed filter0 required')
  const frames = record(stage.frames, ownKeys(stage.frames as object) as string[]),
    frameNames = ownKeys(frames),
    motions: (readonly [number, number])[] = []
  check(frameNames.length === decoded.header.framesPerRotation, 'complete native frame keys required')
  for (let index = 0; index < decoded.header.framesPerRotation; index++) {
    const originalFrame = decoded.frames[rotation * decoded.header.framesPerRotation + index]!,
      key = resource + '/' + paletteIndex + '/' + direction[rotation] + '/' + index,
      row = record(data(frames, key), ['frame', 'center', 'delta', 'sourceSize', 'trimmed', 'rotated']),
      rect = record(row.frame, ['x', 'y', 'w', 'h']),
      center = record(row.center, ['x', 'y']),
      delta = record(row.delta, ['x', 'y']),
      sourceSize = record(row.sourceSize, ['w', 'h']),
      x = int(rect.x, 0, width - 1),
      y = int(rect.y, 0, height - 1)
    check(
      row.trimmed === false &&
        row.rotated === false &&
        rect.w === originalFrame.width &&
        rect.h === originalFrame.height &&
        sourceSize.w === originalFrame.width &&
        sourceSize.h === originalFrame.height &&
        x + originalFrame.width <= width &&
        y + originalFrame.height <= height &&
        center.x === originalFrame.hotspot.x &&
        center.y === originalFrame.hotspot.y &&
        delta.x === originalFrame.motion.x &&
        delta.y === originalFrame.motion.y,
      'Stage native frame geometry/delta differs',
    )
    for (let at = 0; at < originalFrame.height; at++) {
      const target = (y + at) * (width + 1) + 1 + x,
        from = at * originalFrame.width
      check(
        pixels
          .subarray(target, target + originalFrame.width)
          .equals(bufferFrom(originalFrame.indices.subarray(from, from + originalFrame.width))),
        'PNG indices differ from original ART',
      )
    }
    append(motions, freeze([originalFrame.motion.x, originalFrame.motion.y]) as readonly [number, number])
  }
  return freeze(motions)
}
