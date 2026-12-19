// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'

/**421B00 supplies an initial11 after CDB30's start0/fields1/step1 defaults.
 * CDCD0 replaces that count with the contiguous present-row prefix before
 * allocation.256 is this intake's ceiling, not a native allocation limit. */
export const ORIGINAL_ANIM_EYE_CANDY_LAYOUT = Object.freeze({
  start: 0,
  fields: 1,
  step: 1,
  initialCapacity: 11,
  maximumEntries: 256,
})
export interface OriginalAnimEyeCandyEntry {
  readonly id: number
  readonly row: number
  readonly text: string | null
}
export interface OriginalAnimEyeCandyIndex {
  readonly profile: 'original-anim-eye-candy-index-v1'
  readonly sha256: string
  readonly byteLength: number
  readonly loadedEntries: number
  readonly stoppedAtRow: number
  readonly entries: readonly OriginalAnimEyeCandyEntry[]
  readonly unaddressedRows: readonly Readonly<{ row: number; text: string }>[]
}
export interface OriginalDamageEyeCandyVisual {
  readonly id: number
  readonly number: number
  readonly palette: 1
  readonly scale: 100
  readonly blend: 'normal' | 'add'
  readonly soundId: number
  readonly nativeFlags: 0xa1 | 0xa9
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original AnimEyeCandy: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ANIM_EYE_CANDY' })
}
const byteLength = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!.get!,
  copy = Uint8Array.prototype.set
export function parseOriginalAnimEyeCandy(input: Uint8Array): OriginalAnimEyeCandyIndex {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(copy, bytes, [input])
  const rows = parseOriginalMes(bytes),
    entries: OriginalAnimEyeCandyEntry[] = []
  while (rows.has(entries.length)) {
    if (entries.length === ORIGINAL_ANIM_EYE_CANDY_LAYOUT.maximumEntries) fail('contiguous prefix exceeds256 entries')
    const id = entries.length
    entries.push(Object.freeze({ id, row: id, text: rows.get(id)! }))
  }
  return Object.freeze({
    profile: 'original-anim-eye-candy-index-v1',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: length,
    loadedEntries: entries.length,
    stoppedAtRow: entries.length,
    entries: Object.freeze(entries),
    unaddressedRows: Object.freeze(
      [...rows]
        .filter(([row]) => row < 0 || row >= entries.length)
        .sort(([a], [b]) => a - b)
        .map(([row, text]) => Object.freeze({ row, text })),
    ),
  })
}
/** The eleven retail damage records use this explicit CDDf0 command profile.
 * Missing/empty records retain their native initializer and grant no visual.
 * Other command combinations fail rather than inventing parser semantics. */
export function originalDamageEyeCandyVisual(entry: OriginalAnimEyeCandyEntry): OriginalDamageEyeCandyVisual | null {
  if (!Number.isSafeInteger(entry.id) || entry.id < 0 || entry.id >= 11 || entry.row !== entry.id)
    fail('damage row outside reviewed0..10 profile')
  if (entry.text === null || entry.text === '') return null
  const match =
    /^Art: (\d+), Palette: 1, Scale: 100%, Blend: (None|Add), (?:Sound: (\d+), )?Flags: overlay_f \| animates$/.exec(
      entry.text,
    )
  if (!match) fail('unsupported damage command profile at row' + entry.row)
  const number = Number(match[1]),
    soundId = match[3] === undefined ? -1 : Number(match[3])
  if (!Number.isSafeInteger(number) || number > 511 || !Number.isSafeInteger(soundId) || soundId > 0x7fffffff)
    fail('damage art/sound outside native bounds')
  const blend = match[2] === 'None' ? 'normal' : 'add'
  return Object.freeze({
    id: entry.id,
    number,
    palette: 1,
    scale: 100,
    blend,
    soundId,
    nativeFlags: blend === 'normal' ? 0xa1 : 0xa9,
  })
}
