// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { AUTHORITY_PROTOCOL_VERSION } from '../AuthorityProtocol'

/** Private retail content; the descriptor, rather than a bundled font, crosses
 * the wire. No executable script or native object handle is sent to clients. */
export const ORIGINAL_TEXT_BUBBLE_FONT229_SHA256 = 'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8'
export interface OriginalFloatingSpeechFont {
  readonly profile: 'arcanum-font229-ascii-rgba8-v1'
  readonly path: string
  readonly sha256: string
  readonly byteLength: 21122
}
export interface OriginalFloatingSpeechConfig {
  readonly version: 1
  readonly profile: 'source-lukan-literal-bubbles-v1' | 'source-sogg-follower-bubbles-v1'
  readonly font: OriginalFloatingSpeechFont
  readonly identity: string
}
export interface OriginalFloatingSpeechActor {
  readonly id: string
  readonly allocationId: string
  readonly type: 'Npc'
  readonly prototypeId: number
  readonly mapId: string
  /** Runtime [native high, native low]. These are not sprite/head anchors. */
  readonly location: readonly [number, number]
  readonly screenOffset: readonly [number, number]
  readonly currentArtId: number
}
export interface OriginalFloatingSpeechState {
  readonly version: 1
  /** Fresh presentation lifetime; never imported from a checkpoint. */
  readonly sessionId: string
  readonly font: OriginalFloatingSpeechFont
  readonly actors: readonly OriginalFloatingSpeechActor[]
}
export interface OriginalFloatingSpeechLine {
  readonly version: 1
  readonly kind: 'native-text-bubble'
  readonly sequence: number
  readonly actor: OriginalFloatingSpeechActor
  /** Empty native speech clears this allocation's existing bubble. */
  readonly text: string
  readonly style: 0
  readonly durationSeconds: -1
  readonly speechId: -1
  readonly revision: number
  readonly scriptEpoch: number
  readonly mapEpoch: number
  readonly mapId: string
}
export interface OriginalFloatingSpeechEnvelope {
  readonly version: typeof AUTHORITY_PROTOCOL_VERSION
  readonly sessionId: string
  readonly revision: number
  readonly scriptEpoch: number
  readonly mapEpoch: number
  readonly mapId: string
  readonly lines: readonly OriginalFloatingSpeechLine[]
}
export class OriginalFloatingSpeechError extends Error {
  readonly code = 'INVALID_ORIGINAL_FLOATING_SPEECH'
  constructor(detail: string) {
    super('Original floating speech: ' + detail)
    this.name = 'OriginalFloatingSpeechError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalFloatingSpeechError(detail)
}
const uint = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail('exact own data fields required')
  const copy: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) return fail('accessors or missing fields')
    copy[key] = field.value
  }
  return copy
}
function array(value: unknown, maximum: number): readonly unknown[] {
  if (
    types.isProxy(value) ||
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > maximum ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    return fail('bounded dense array required')
  const result: unknown[] = []
  for (let i = 0; i < value.length; i++) {
    const field = Object.getOwnPropertyDescriptor(value, String(i))
    if (!field || !Object.hasOwn(field, 'value')) return fail('array accessors or holes')
    result.push(field.value)
  }
  return result
}
function mapId(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 256 ||
    value.trim() !== value ||
    /[\\/\x00-\x1f\x7f]/.test(value) ||
    value === '.' ||
    value === '..'
  )
    return fail('map identity')
  return value
}
function sessionId(value: unknown): string {
  return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value) ? value : fail('session identity')
}
function assetPath(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length > 512 ||
    !/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)+$/.test(value) ||
    value.split('/').some(part => part === '.' || part === '..')
  )
    return fail('safe relative font asset path')
  return value
}
function font(value: unknown, raw: boolean): OriginalFloatingSpeechFont {
  const row = data(value, raw ? ['path', 'sha256', 'byteLength'] : ['profile', 'path', 'sha256', 'byteLength'])
  if (
    (!raw && row.profile !== 'arcanum-font229-ascii-rgba8-v1') ||
    row.sha256 !== ORIGINAL_TEXT_BUBBLE_FONT229_SHA256 ||
    row.byteLength !== 21122
  )
    return fail('font229 profile or identity')
  return Object.freeze({
    profile: 'arcanum-font229-ascii-rgba8-v1',
    path: assetPath(row.path),
    sha256: ORIGINAL_TEXT_BUBBLE_FONT229_SHA256,
    byteLength: 21122,
  })
}
export function readOriginalFloatingSpeechConfig(value: unknown): OriginalFloatingSpeechConfig | null {
  if (value === undefined || value === null) return null
  const row = data(value, ['version', 'profile', 'font'])
  if (
    row.version !== 1 ||
    (row.profile !== 'source-lukan-literal-bubbles-v1' && row.profile !== 'source-sogg-follower-bubbles-v1')
  )
    return fail('unsupported source profile')
  const selected = font(row.font, true),
    canonical = { version: 1, profile: row.profile, font: selected } as const
  return Object.freeze({ ...canonical, identity: createHash('sha256').update(JSON.stringify(canonical)).digest('hex') })
}
function pair(value: unknown, signed: boolean): readonly [number, number] {
  const values = array(value, 2)
  if (values.length !== 2 || values.some(v => !uint(v, signed ? -0x80000000 : 0, signed ? 0x7fffffff : 0xffffffff)))
    return fail('LOCATION or signed screen-offset pair')
  return Object.freeze([values[0] as number, values[1] as number])
}
function actor(value: unknown): OriginalFloatingSpeechActor {
  const row = data(value, [
    'id',
    'allocationId',
    'type',
    'prototypeId',
    'mapId',
    'location',
    'screenOffset',
    'currentArtId',
  ])
  if (
    typeof row.id !== 'string' ||
    !row.id ||
    row.id.length > 1024 ||
    /[\x00-\x1f\x7f]/.test(row.id) ||
    typeof row.allocationId !== 'string' ||
    row.allocationId.length > 128 ||
    !/^r1:(?:0|[1-9][0-9]*):[0-9a-f]{8}:[0-9a-f]{8}$/.test(row.allocationId) ||
    !uint(Number(row.allocationId.split(':')[1])) ||
    row.type !== 'Npc' ||
    !uint(row.prototypeId, 1, 0xffffffff) ||
    !uint(row.currentArtId, 0, 0xffffffff)
  )
    return fail('actor allocation or native profile')
  return Object.freeze({
    id: row.id,
    allocationId: row.allocationId,
    type: 'Npc',
    prototypeId: row.prototypeId,
    mapId: mapId(row.mapId),
    location: pair(row.location, false),
    screenOffset: pair(row.screenOffset, true),
    currentArtId: row.currentArtId,
  })
}
export function readOriginalFloatingSpeechState(value: unknown): OriginalFloatingSpeechState {
  const row = data(value, ['version', 'sessionId', 'font', 'actors'])
  if (row.version !== 1) return fail('state version')
  const actors = array(row.actors, 128).map(actor)
  if (
    new Set(actors.map(row => row.id)).size !== actors.length ||
    new Set(actors.map(row => row.allocationId)).size !== actors.length
  )
    return fail('duplicate actor identity')
  return Object.freeze({
    version: 1,
    sessionId: sessionId(row.sessionId),
    font: font(row.font, false),
    actors: Object.freeze(actors),
  })
}
function timeline(row: Record<string, unknown>) {
  if (!uint(row.revision) || !uint(row.scriptEpoch, 1) || !uint(row.mapEpoch, 1)) return fail('revision or epoch')
  return { revision: row.revision, scriptEpoch: row.scriptEpoch, mapEpoch: row.mapEpoch, mapId: mapId(row.mapId) }
}
export function readOriginalFloatingSpeechEnvelope(value: unknown): OriginalFloatingSpeechEnvelope {
  const row = data(value, ['version', 'sessionId', 'revision', 'scriptEpoch', 'mapEpoch', 'mapId', 'lines']),
    stamp = timeline(row)
  if (row.version !== AUTHORITY_PROTOCOL_VERSION) return fail('wire version')
  let sequence = 0
  const lines = array(row.lines, 256).map(value => {
    const line = data(value, [
        'version',
        'kind',
        'sequence',
        'actor',
        'text',
        'style',
        'durationSeconds',
        'speechId',
        'revision',
        'scriptEpoch',
        'mapEpoch',
        'mapId',
      ]),
      scope = timeline(line)
    if (
      line.version !== 1 ||
      line.kind !== 'native-text-bubble' ||
      !uint(line.sequence, 1, Number.MAX_SAFE_INTEGER - 1) ||
      line.sequence <= sequence ||
      typeof line.text !== 'string' ||
      line.text.length > 999 ||
      /[^\x20-\x7e\n]/.test(line.text) ||
      line.style !== 0 ||
      line.durationSeconds !== -1 ||
      line.speechId !== -1 ||
      scope.revision !== stamp.revision ||
      scope.scriptEpoch !== stamp.scriptEpoch ||
      scope.mapEpoch !== stamp.mapEpoch ||
      scope.mapId !== stamp.mapId
    )
      return fail('ordered literal line or snapshot stamp')
    const speaker = actor(line.actor)
    if (speaker.mapId !== stamp.mapId) return fail('speaker map differs')
    sequence = line.sequence
    return Object.freeze({
      version: 1 as const,
      kind: 'native-text-bubble' as const,
      sequence,
      actor: speaker,
      text: line.text,
      style: 0 as const,
      durationSeconds: -1 as const,
      speechId: -1 as const,
      ...scope,
    })
  })
  if (!lines.length) return fail('empty delivery')
  return Object.freeze({
    version: AUTHORITY_PROTOCOL_VERSION,
    sessionId: sessionId(row.sessionId),
    ...stamp,
    lines: Object.freeze(lines),
  })
}
