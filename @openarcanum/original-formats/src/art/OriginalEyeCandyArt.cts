// SPDX-License-Identifier: GPL-3.0-or-later

/** Pure family14 words, not ART/file existence, object storage or permission.
 * Supplied EXE00504AE0/00504BC0/00504C90/00502930 and00502B50/BC0/C40;
 * Art.h identifies fore0/back1/underlay2. Constructor also packs reserved3.
 * This selected data API rejects negative/coercing selectors. Layer writes
 * normalize nonnegative int32 values>=3 to0 as the native setter does, without
 * reproducing its diagnostic log. Scale/rotation writes admit0..7 only.
 * Metadata-bound frame writes require an already verified count1..128. Their
 * explicit modern negative contract admits only-1 (last); other negatives
 * reject, although the original int32 branch treats every negative as last.
 * Native metadata failure/file lookup and animation scheduling are not modeled.
 */
export interface OriginalEyeCandyArtFields {
  readonly number: number
  readonly frame: number
  readonly rotation: number
  readonly translucent: number
  readonly layer: number
  readonly palette: number
  readonly scale: number
}
export interface DecodedOriginalEyeCandyArt extends OriginalEyeCandyArtFields {
  readonly type: 14
}
export class OriginalEyeCandyArtError extends Error {
  constructor(detail: string) {
    super('Original EyeCandy ART: ' + detail)
    this.name = 'OriginalEyeCandyArtError'
  }
}
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new OriginalEyeCandyArtError(detail)
}
function integer(value: unknown, low: number, high: number, name: string): asserts value is number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= low && value <= high,
    `bounded ${name} required`,
  )
}
function word(value: unknown): asserts value is number {
  integer(value, 0, 0xffffffff, 'unsigned32 word')
  check(value >>> 28 === 14, 'family14 word required')
}
export function createOriginalEyeCandyArtId(fields: OriginalEyeCandyArtFields): number {
  integer(fields.number, 0, 511, 'number')
  integer(fields.frame, 0, 127, 'frame')
  integer(fields.rotation, 0, 7, 'rotation')
  integer(fields.translucent, 0, 1, 'translucent')
  integer(fields.layer, 0, 3, 'constructor layer')
  integer(fields.palette, 0, 3, 'palette')
  integer(fields.scale, 0, 7, 'scale')
  return (
    (0xe0000000 |
      (fields.number << 19) |
      (fields.frame << 12) |
      (fields.rotation << 9) |
      (fields.translucent << 8) |
      (fields.layer << 6) |
      (fields.palette << 4) |
      (fields.scale << 1)) >>>
    0
  )
}
export function decodeOriginalEyeCandyArtId(value: number): DecodedOriginalEyeCandyArt {
  word(value)
  return Object.freeze({
    type: 14,
    number: (value >>> 19) & 511,
    frame: (value >>> 12) & 127,
    rotation: (value >>> 9) & 7,
    translucent: (value >>> 8) & 1,
    layer: (value >>> 6) & 3,
    palette: (value >>> 4) & 3,
    scale: (value >>> 1) & 7,
  })
}
export function setOriginalEyeCandyArtLayer(value: number, layer: number): number {
  word(value)
  integer(layer, 0, 0x7fffffff, 'layer request')
  return ((value & 0xffffff3f) | ((layer < 3 ? layer : 0) << 6)) >>> 0
}
export function setOriginalEyeCandyArtScale(value: number, scale: number): number {
  word(value)
  integer(scale, 0, 7, 'scale')
  return ((value & 0xfffffff1) | (scale << 1)) >>> 0
}
export function setOriginalEyeCandyArtRotation(value: number, rotation: number): number {
  word(value)
  integer(rotation, 0, 7, 'rotation')
  return ((value & 0xfffff1ff) | (rotation << 9)) >>> 0
}
export function originalEyeCandyArtFrame(value: number): number {
  word(value)
  return (value >>> 12) & 127
}
export function setOriginalEyeCandyArtFrame(value: number, frame: number, frameCount: number): number {
  word(value)
  integer(frame, -1, 0x7fffffff, 'frame request')
  integer(frameCount, 1, 128, 'verified frame count')
  const selected = frame === -1 ? frameCount - 1 : frame >= frameCount ? 0 : frame
  return ((value & 0xfff80fff) | (selected << 12)) >>> 0
}
export function advanceOriginalEyeCandyArtFrame(value: number, frameCount: number): number {
  return setOriginalEyeCandyArtFrame(value, originalEyeCandyArtFrame(value) + 1, frameCount)
}
