// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readSourceEyeCandyScale,
  readDamageEyeCandyCatalog,
  type ScriptEyeCandyCatalog,
  type SourceEyeCandyScale,
} from './ScriptEyeCandy'

export interface OriginalOverlayPresentationLane {
  readonly actorId: string
  readonly actorIncarnation: string
  readonly kind: 'fore' | 'back'
  readonly index: number
  readonly effectId: string
  readonly playSequence: number
  readonly beginAnimationMs: number
  readonly rotation: number
  /** The committed native lane frame, independently of its paired lane. */
  readonly frame: number
  readonly sourceScale: SourceEyeCandyScale
  readonly namespace?: 'spell' | 'damage'
  readonly definitionId?: number
  readonly playFlags?: 0 | 1
}
/** An installed source-word image, not a replay of old transient events.
 * A reused slot can be advanced by more than one retained continuation. Its
 * frame and retirement therefore come from authority, never wall-clock age. */
export interface OriginalOverlayPresentationState {
  readonly version: 1 | 2 | 3
  readonly profile:
    | 'selected-source-overlay-presentation-v1'
    | 'source-damage-overlay-presentation-v2'
    | 'source-timed-overlay-presentation-v3'
  readonly damageCatalog?: ScriptEyeCandyCatalog
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  readonly catalogIdentity: string
  readonly animationMs: number
  readonly sequence: number
  readonly lanes: readonly OriginalOverlayPresentationLane[]
}
const target = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
export const ORIGINAL_OVERLAY_TEMPLE_MAP = 'Shrouded Hills-Panarii Temple Lev 1'
export function isOriginalOverlayPresentationMap(value: unknown): value is string {
  return value === 'Arcanum1-024-fixed' || value === ORIGINAL_OVERLAY_TEMPLE_MAP
}
function fail(detail: string): never {
  throw new Error('Original overlay presentation: ' + detail)
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length ||
    keys.some(key => {
      const d = Object.getOwnPropertyDescriptor(value, key)
      return !d || !Object.hasOwn(d, 'value')
    })
  )
    fail('exact plain record required')
}
function integer(value: unknown, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum)
    fail('integer outside bounds')
}
function hash(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) fail('catalog hash required')
}
function token(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !/^[a-f0-9]{32}$/.test(value)) fail('allocation/effect identity required')
}

export function readOriginalOverlayPresentation(value: unknown): OriginalOverlayPresentationState {
  if (!value || typeof value !== 'object' || types.isProxy(value)) fail('plain source image required')
  const hasMapEpoch = Object.hasOwn(value, 'mapEpoch'),
    version = Object.getOwnPropertyDescriptor(value, 'version')?.value,
    timed = version === 3,
    damage = version === 2 || (timed && Object.hasOwn(value, 'damageCatalog')),
    explicit = damage || timed
  exact(value, [
    'version',
    'profile',
    'epoch',
    'mapId',
    ...(hasMapEpoch ? ['mapEpoch'] : []),
    'catalogIdentity',
    'animationMs',
    'sequence',
    'lanes',
    ...(damage ? ['damageCatalog'] : []),
  ])
  if (
    timed
      ? value.profile !== 'source-timed-overlay-presentation-v3'
      : damage
        ? value.profile !== 'source-damage-overlay-presentation-v2'
        : value.version !== 1 || value.profile !== 'selected-source-overlay-presentation-v1'
  )
    fail('unsupported source profile')
  if (!isOriginalOverlayPresentationMap(value.mapId)) fail('unsupported source map')
  const damageCatalog = damage ? readDamageEyeCandyCatalog(value.damageCatalog) : undefined
  integer(value.epoch, 1)
  if (hasMapEpoch) integer(value.mapEpoch, 1)
  integer(value.animationMs)
  integer(value.sequence)
  hash(value.catalogIdentity)
  if (
    !Array.isArray(value.lanes) ||
    types.isProxy(value.lanes) ||
    Object.getPrototypeOf(value.lanes) !== Array.prototype ||
    value.lanes.length > 4096 * 14 ||
    Reflect.ownKeys(value.lanes).length !== value.lanes.length + 1
  )
    fail('bounded dense lane array required')
  const rawLanes: unknown[] = []
  for (let i = 0; i < value.lanes.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value.lanes, String(i))
    if (!d || !Object.hasOwn(d, 'value')) fail('dense data lanes required')
    rawLanes.push(d.value)
  }
  const slots = new Set<string>(),
    plays = new Map<string, { signature: string; kinds: Set<string> }>(),
    sequences = new Map<number, string>()
  const lanes = rawLanes.map((raw: unknown): OriginalOverlayPresentationLane => {
    exact(raw, [
      'actorId',
      'actorIncarnation',
      'kind',
      'index',
      'effectId',
      'playSequence',
      'beginAnimationMs',
      'rotation',
      'frame',
      'sourceScale',
      ...(explicit ? ['namespace', 'definitionId'] : []),
      ...(timed ? ['playFlags'] : []),
    ])
    if (typeof raw.actorId !== 'string') fail('source actor identity required')
    if (value.mapId === ORIGINAL_OVERLAY_TEMPLE_MAP && raw.actorId !== '0')
      fail('temple overlay actor belongs to another map')
    const nativeActor =
      damage &&
      raw.namespace === 'damage' &&
      /^Arcanum1-024-fixed\/Sector\/\d+\/\d+\/Npc\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.json$/.test(
        raw.actorId,
      )
    if ((raw.actorId !== '0' && raw.actorId !== target && !nativeActor) || (raw.kind !== 'fore' && raw.kind !== 'back'))
      fail('selected actor/layer required')
    if (explicit) {
      if (raw.namespace === 'spell') {
        if (raw.definitionId !== 902 && (!timed || raw.definitionId !== 1136))
          fail('selected spell definition required')
      } else if (raw.namespace === 'damage') {
        integer(raw.definitionId, 0, 10)
        const definition = damageCatalog?.definitions.find(row => row.id === raw.definitionId)
        if (
          (raw.actorId !== '0' && !nativeActor) ||
          raw.kind !== 'fore' ||
          raw.rotation !== 0 ||
          !definition ||
          typeof raw.frame !== 'number' ||
          raw.frame >= definition.frameCount
        )
          fail('native damage actor/layer/frame required')
      } else fail('explicit overlay catalog namespace required')
    }
    if (
      timed &&
      ((raw.playFlags !== 0 && raw.playFlags !== 1) ||
        (raw.playFlags === 1 && (raw.namespace !== 'spell' || raw.definitionId !== 1136)))
    )
      fail('selected spell playback direction required')
    token(raw.actorIncarnation)
    token(raw.effectId)
    integer(raw.index, 0, 6)
    integer(raw.playSequence, 1, value.sequence as number)
    if (sequences.has(raw.playSequence) && sequences.get(raw.playSequence) !== raw.effectId)
      fail('play sequence reused with another identity')
    sequences.set(raw.playSequence, raw.effectId)
    integer(raw.beginAnimationMs, 0, value.animationMs as number)
    integer(raw.rotation, 0, 7)
    integer(raw.frame, 0, 127)
    const sourceScale = readSourceEyeCandyScale(raw.sourceScale)
    if ((raw.actorId === '0' || raw.actorId === target) && sourceScale.nativeCode !== (raw.actorId === '0' ? 3 : 4))
      fail('source actor scale selector differs')
    const key = raw.actorId + '\x00' + raw.actorIncarnation + '\x00' + raw.kind + '\x00' + raw.index
    if (slots.has(key)) fail('duplicate visible slot')
    slots.add(key)
    const signature = JSON.stringify([
      raw.actorId,
      raw.actorIncarnation,
      raw.playSequence,
      raw.beginAnimationMs,
      raw.rotation,
      sourceScale,
      ...(explicit ? [raw.namespace, raw.definitionId] : []),
      ...(timed ? [raw.playFlags] : []),
    ])
    const play = plays.get(raw.effectId)
    if (play && (play.signature !== signature || play.kinds.has(raw.kind))) fail('conflicting play metadata')
    if (play) play.kinds.add(raw.kind)
    else plays.set(raw.effectId, { signature, kinds: new Set([raw.kind]) })
    return Object.freeze({
      actorId: raw.actorId,
      actorIncarnation: raw.actorIncarnation,
      kind: raw.kind,
      index: raw.index,
      effectId: raw.effectId,
      playSequence: raw.playSequence,
      beginAnimationMs: raw.beginAnimationMs,
      rotation: raw.rotation,
      frame: raw.frame,
      sourceScale,
      ...(explicit ? { namespace: raw.namespace as 'spell' | 'damage', definitionId: raw.definitionId as number } : {}),
      ...(timed ? { playFlags: raw.playFlags as 0 | 1 } : {}),
    })
  })
  return Object.freeze({
    version: timed ? 3 : damage ? 2 : 1,
    profile: timed
      ? 'source-timed-overlay-presentation-v3'
      : damage
        ? 'source-damage-overlay-presentation-v2'
        : 'selected-source-overlay-presentation-v1',
    ...(damage ? { damageCatalog } : {}),
    epoch: value.epoch,
    mapId: value.mapId,
    ...(hasMapEpoch ? { mapEpoch: value.mapEpoch as number } : {}),
    catalogIdentity: value.catalogIdentity,
    animationMs: value.animationMs,
    sequence: value.sequence,
    lanes: Object.freeze(lanes),
  })
}
