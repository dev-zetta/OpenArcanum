// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

/** Defined note fields from accepted563D50/563E00/564160 and the250-byte text
 * codec. Native copies304 bytes; uninitialized padding/pointers are not source
 * data. This bounded natural-note model retains no retail raw-memory tail. */
export interface OriginalTownmapNoteRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}
export interface OriginalTownmapNote {
  readonly id: number
  readonly flags: number
  readonly coords: readonly [number, number]
  readonly field10: readonly [number, number]
  readonly rect: OriginalTownmapNoteRect
  readonly type: number
  readonly text: string
}
export type OriginalTownmapNoteDraft = Omit<OriginalTownmapNote, 'id'>
export interface OriginalTownmapNoteProfile {
  readonly maxIconWidth: number
  readonly maxIconHeight: number
  /** Exactly eight current enabled words, supplied by a reviewed host. */
  readonly enabledTypes: readonly boolean[]
}
export interface OriginalTownmapNoteLocation {
  readonly x: number
  readonly y: number
}
export interface OriginalTownmapNoteInfo {
  readonly width: number
  readonly height: number
  readonly center: OriginalTownmapNoteLocation
  readonly scale: Readonly<{ bits: number; value: number }>
}
export interface OriginalTownmapNoteAppendResult<
  Notes extends readonly OriginalTownmapNote[] | null = readonly OriginalTownmapNote[] | null,
> {
  readonly added: boolean
  readonly nextId: number
  readonly notes: Notes
  readonly note: OriginalTownmapNote | null
}
export class OriginalTownmapNotesError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTES'
  constructor(detail: string) {
    super(`Original townmap notes: ${detail}`)
    this.name = 'OriginalTownmapNotesError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalTownmapNotesError(detail)
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
const i32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const u32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
function own(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const property = Object.getOwnPropertyDescriptor(value, key)
        return property && Object.hasOwn(property, 'value')
      }),
    'exact own data fields required',
  )
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Array.prototype &&
      value.length <= maximum &&
      Reflect.ownKeys(value).length === value.length + 1 &&
      Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
        property => property && Object.hasOwn(property, 'value'),
      ),
    'bounded dense data array required',
  )
  return value
}
function point(value: unknown): readonly [number, number] {
  const entries = array(value, 2)
  check(entries.length === 2 && entries.every(i32), 'signed note coordinates required')
  return Object.freeze([entries[0], entries[1]]) as readonly [number, number]
}
function location(value: unknown): OriginalTownmapNoteLocation {
  own(value, ['x', 'y'])
  check(u32(value.x) && u32(value.y), 'original unsigned LOCATION words required')
  return Object.freeze({ x: value.x, y: value.y })
}
function profile(value: OriginalTownmapNoteProfile): OriginalTownmapNoteProfile {
  own(value, ['maxIconWidth', 'maxIconHeight', 'enabledTypes'])
  check(
    i32(value.maxIconWidth) &&
      value.maxIconWidth >= 0 &&
      value.maxIconWidth <= 4096 &&
      i32(value.maxIconHeight) &&
      value.maxIconHeight >= 0 &&
      value.maxIconHeight <= 4096,
    'bounded source frame maxima required',
  )
  const enabled = array(value.enabledTypes, 8)
  check(
    enabled.length === 8 && enabled.every(entry => typeof entry === 'boolean'),
    'eight current note-type enabled words required',
  )
  return value
}
const cp1252 = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018,
  0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
])
function noteText(value: unknown): asserts value is string {
  //5605C0 clears250 bytes before an unchecked length read. The modern profile
  // retains one NUL byte and refuses unsupported source text without truncation.
  check(
    typeof value === 'string' &&
      value.length <= 249 &&
      [...value].every(char => {
        const code = char.codePointAt(0)!
        return code > 0 && (code <= 0x7f || (code >= 0xa0 && code <= 0xff) || cp1252.has(code))
      }),
    'natural text requires at most249 CP1252 bytes without NUL',
  )
}
function rect(value: unknown): OriginalTownmapNoteRect {
  own(value, ['x', 'y', 'width', 'height'])
  check(i32(value.x) && i32(value.y) && i32(value.width) && i32(value.height), 'signed note rectangle required')
  return Object.freeze({ x: value.x, y: value.y, width: value.width, height: value.height })
}
/** Exact563D50 defined rectangle, independent of note type/text. */
export function normalizeOriginalTownmapNote(
  coords: readonly [number, number],
  maxIconWidth: number,
): OriginalTownmapNoteRect {
  const at = point(coords)
  check(i32(maxIconWidth) && maxIconWidth >= 0 && maxIconWidth <= 4096, 'bounded source icon width required')
  return Object.freeze({ x: at[0], y: at[1], width: (maxIconWidth + 203) | 0, height: 50 })
}
/** Exact563E00 mode0/2 source-frame half-extents, mode1 radius20, reverse
 * traversal and inclusive signed comparisons. No note/entity authority. */
export function findOriginalTownmapNote(
  notes: readonly OriginalTownmapNote[] | null,
  coords: readonly [number, number],
  mode: number,
  source: OriginalTownmapNoteProfile,
): OriginalTownmapNote | null {
  check(i32(mode), 'signed note mode required')
  if (mode !== 0 && mode !== 1 && mode !== 2) return null
  profile(source)
  if (notes === null) return null
  const entries = array(notes, 199)
  if (!entries.length) return null
  const at = point(coords),
    dx = mode === 1 ? 20 : Math.trunc(source.maxIconWidth / 2),
    dy = mode === 1 ? 20 : Math.trunc(source.maxIconHeight / 2)
  for (let index = entries.length - 1; index >= 0; index--) {
    const note = entries[index] as OriginalTownmapNote
    own(note, ['id', 'flags', 'coords', 'field10', 'rect', 'type', 'text'])
    check(i32(note.type) && note.type >= 0 && note.type < 8, 'current note type required')
    if (!source.enabledTypes[note.type]) continue
    const center = point(note.coords)
    if (
      ((center[0] - dx) | 0) <= at[0] &&
      at[0] <= ((center[0] + dx) | 0) &&
      ((center[1] - dy) | 0) <= at[1] &&
      at[1] <= ((center[1] + dy) | 0)
    )
      return note
  }
  return null
}
export function appendOriginalTownmapNote(
  state: { readonly nextId: number; readonly notes: readonly OriginalTownmapNote[] },
  draft: OriginalTownmapNoteDraft,
  source: OriginalTownmapNoteProfile,
): OriginalTownmapNoteAppendResult<readonly OriginalTownmapNote[]>
export function appendOriginalTownmapNote(
  state: { readonly nextId: number; readonly notes: null },
  draft: OriginalTownmapNoteDraft,
  source: OriginalTownmapNoteProfile,
): OriginalTownmapNoteAppendResult<null>
export function appendOriginalTownmapNote(
  state: { readonly nextId: number; readonly notes: readonly OriginalTownmapNote[] | null },
  draft: OriginalTownmapNoteDraft,
  source: OriginalTownmapNoteProfile,
): OriginalTownmapNoteAppendResult
/** Detached publication model of564160: capacity<199, signedINC32, clear4,
 * copy fields, then normalize the COPY. Source arrays/drafts stay unchanged. */
export function appendOriginalTownmapNote(
  state: { readonly nextId: number; readonly notes: readonly OriginalTownmapNote[] | null },
  draft: OriginalTownmapNoteDraft,
  source: OriginalTownmapNoteProfile,
): OriginalTownmapNoteAppendResult {
  own(state, ['nextId', 'notes'])
  check(i32(state.nextId), 'signed current next-ID required')
  if (state.notes === null) return Object.freeze({ added: false, nextId: state.nextId, notes: null, note: null })
  const notes = array(state.notes, 199) as readonly OriginalTownmapNote[]
  if (notes.length >= 199) return Object.freeze({ added: false, nextId: state.nextId, notes, note: null })
  profile(source)
  own(draft, ['flags', 'coords', 'field10', 'rect', 'type', 'text'])
  check(u32(draft.flags) && i32(draft.type) && draft.type >= 0 && draft.type < 8, 'note flag/type fields required')
  const at = point(draft.coords),
    auxiliary = array(draft.field10, 2)
  check(auxiliary.length === 2 && auxiliary.every(u32), 'note auxiliary DWORD pair required')
  rect(draft.rect)
  noteText(draft.text)
  const note: OriginalTownmapNote = Object.freeze({
    id: state.nextId,
    flags: (draft.flags & 0xfffffffb) >>> 0,
    coords: at,
    field10: Object.freeze([auxiliary[0], auxiliary[1]]) as readonly [number, number],
    rect: normalizeOriginalTownmapNote(at, source.maxIconWidth),
    type: draft.type,
    text: draft.text,
  })
  return Object.freeze({ added: true, nextId: (state.nextId + 1) | 0, notes: Object.freeze([...notes, note]), note })
}
/** Exact4BE670 after explicit isometric4B8680 admission. Global origins and
 * its -40 shift cancel between center and target, including signed64 wrap.
 * Existing TMI content admits quarter scale; no orthographic/CW parity guess. */
export function projectOriginalTownmapNote(
  info: OriginalTownmapNoteInfo,
  originalLocation: OriginalTownmapNoteLocation,
  admittedProfile: 'native-isometric-townmap-v1',
): readonly [number, number] {
  check(admittedProfile === 'native-isometric-townmap-v1', 'explicit isometric projection profile required')
  check(
    info &&
      typeof info === 'object' &&
      !types.isProxy(info) &&
      i32(info.width) &&
      i32(info.height) &&
      info.width > 0 &&
      info.height > 0 &&
      info.width <= 1000000 &&
      info.height <= 1000000,
    'bounded positive TMI dimensions required',
  )
  const center = location(info.center),
    target = location(originalLocation)
  own(info.scale, ['bits', 'value'])
  check(info.scale.bits === 0x3e800000 && info.scale.value === 0.25, 'source quarter-scale TMI required')
  const dx = BigInt(target.x) - BigInt(center.x),
    dy = BigInt(target.y) - BigInt(center.y),
    x = BigInt.asIntN(64, 40n * (dy - dx) + BigInt(Math.trunc(info.width / 2))),
    y = BigInt.asIntN(64, 20n * (dy + dx) + BigInt(Math.trunc(info.height / 2)))
  if (x < 0n || x >= BigInt(info.width) || y < 0n || y >= BigInt(info.height)) return Object.freeze([0, 0] as const)
  return Object.freeze([Math.trunc(Number(x) * 0.25), Math.trunc(Number(y) * 0.25)]) as readonly [number, number]
}

export interface OriginalTownmapNoteHost<Object> {
  localPlayer(): Object
  location(object: Object): OriginalTownmapNoteLocation
  townmapAt(location: OriginalTownmapNoteLocation): number
  townmapInfo(id: number): OriginalTownmapNoteInfo | null
  project(info: OriginalTownmapNoteInfo, location: OriginalTownmapNoteLocation): readonly [number, number]
  findNote(coords: readonly [number, number], mode: 2): boolean
  describe(target: Object, observer: null): string
  normalize(coords: readonly [number, number]): OriginalTownmapNoteRect
  setCachedTownmapId(id: number): void
  addNote(note: OriginalTownmapNoteDraft, mode: 2): boolean
  warn(kind: 'no-townmap' | 'add-failed'): void
}
export type OriginalTownmapNoteOutcome =
  'different-townmap' | 'no-townmap' | 'missing-info' | 'duplicate' | 'added' | 'add-failed'
function synchronous(value: unknown): unknown {
  if (value && (typeof value === 'object' || typeof value === 'function')) {
    if (types.isPromise(value)) {
      if (Object.getPrototypeOf(value) === Promise.prototype && !Object.hasOwn(value, 'constructor'))
        void Promise.prototype.then.call(value, undefined, () => {})
      return fail('synchronous note host required')
    }
    check(!types.isProxy(value), 'note host returned a proxy')
    for (let current: object | null = value; current; current = Object.getPrototypeOf(current))
      check(!Object.getOwnPropertyDescriptor(current, 'then'), 'synchronous note host required')
  }
  return value
}
function call<Object, Key extends keyof OriginalTownmapNoteHost<Object>>(
  host: OriginalTownmapNoteHost<Object>,
  key: Key,
  args: readonly unknown[],
): unknown {
  check(host && typeof host === 'object' && !types.isProxy(host), 'explicit note host required')
  const property = Object.getOwnPropertyDescriptor(host, key),
    fn: unknown = property && Object.hasOwn(property, 'value') ? property.value : null
  check(
    typeof fn === 'function' && !types.isProxy(fn) && !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn),
    `synchronous own ${key} service required`,
  )
  return synchronous(Reflect.apply(fn, host, args))
}
function effect(value: unknown): void {
  check(value === undefined, 'note effect must return no value')
}
/** Ordered564AF0. It captures target LOCATION before TMI/lookup/description,
 * describes only on a miss using NULL observer, normalizes before flags/type
 * creation, then writes cachedID BEFORE add. Host effects already completed
 * remain committed if a later service faults; this function owns no rollback. */
export function markOriginalTownmapScenery<Object>(
  target: Object,
  host: OriginalTownmapNoteHost<Object>,
): OriginalTownmapNoteOutcome {
  const player = call(host, 'localPlayer', []) as Object,
    playerLocation = location(call(host, 'location', [player])),
    playerTownmap = call(host, 'townmapAt', [playerLocation])
  check(i32(playerTownmap), 'current player townmap ID required')
  const at = location(call(host, 'location', [target])),
    targetTownmap = call(host, 'townmapAt', [at])
  check(i32(targetTownmap), 'current target townmap ID required')
  if (playerTownmap !== targetTownmap) return 'different-townmap'
  if (playerTownmap === 0) {
    effect(call(host, 'warn', ['no-townmap']))
    return 'no-townmap'
  }
  const info = call(host, 'townmapInfo', [playerTownmap]) as OriginalTownmapNoteInfo | null
  if (info === null) return 'missing-info'
  check(info && typeof info === 'object', 'current townmap info or null required')
  const coords = point(call(host, 'project', [info, at])),
    found = call(host, 'findNote', [coords, 2])
  check(typeof found === 'boolean', 'current note lookup Boolean required')
  if (found) return 'duplicate'
  const text = call(host, 'describe', [target, null])
  noteText(text)
  const bounds = rect(call(host, 'normalize', [coords])),
    draft: OriginalTownmapNoteDraft = Object.freeze({
      flags: 2,
      coords,
      field10: Object.freeze([0, 0]) as readonly [number, number],
      rect: bounds,
      type: 3,
      text,
    })
  effect(call(host, 'setCachedTownmapId', [playerTownmap]))
  const added = call(host, 'addNote', [draft, 2])
  check(typeof added === 'boolean', 'note add Boolean required')
  if (added) return 'added'
  effect(call(host, 'warn', ['add-failed']))
  return 'add-failed'
}
