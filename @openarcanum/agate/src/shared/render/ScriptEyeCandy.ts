// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'

export const SCRIPT_EYE_CANDY_DIRECTIONS = Object.freeze([
  'North',
  'NorthEast',
  'East',
  'SouthEast',
  'South',
  'SouthWest',
  'West',
  'NorthWest',
] as const)
export const HEALING_SCRIPT_EYE_CANDY_IDS = Object.freeze([35, 36, 37, 38, 39, 40, 41, 42, 47] as const)
export interface ScriptEyeCandyStage {
  readonly rotation: number
  readonly palette: number
  readonly stagePath: string
  readonly stageHash: string
  readonly texturePath: string
  readonly textureHash: string
}
export interface ScriptEyeCandyLayer {
  readonly kind: 'fore' | 'back'
  readonly resourcePath: string
  readonly sourceHash: string
  readonly metaPath: string
  readonly metaHash: string
  /** Physical ART rotations and the resolved effective source palette. A
   * single stored rotation0 aliases every captured requested rotation. */
  readonly stages: readonly ScriptEyeCandyStage[]
}
export interface ScriptEyeCandyDefinition {
  readonly id: number
  readonly identity: string
  readonly scalePercent: 50 | 100
  readonly blend: 'add' | 'normal'
  readonly fps: number
  readonly frameCount: number
  /** The admitted animation has a required foreground and optional background.
   * Both share the source-derived tick and stop together. */
  readonly layers: readonly ScriptEyeCandyLayer[]
}
export interface ScriptEyeCandyCatalog {
  readonly version: 1
  readonly identity: string
  readonly definitions: readonly ScriptEyeCandyDefinition[]
}
export interface ScriptEyeCandyActor {
  readonly id: string
  readonly incarnation: string
}
export interface ScriptEyeCandyState {
  readonly version: 1
  readonly catalog: ScriptEyeCandyCatalog | null
  /** Separate pause-gated animation clock. Never the source Script clock. */
  readonly animationMs: number
  readonly actors: readonly ScriptEyeCandyActor[]
}
/** Explicit selected-source presentation proof. The emitter must authenticate
 * actor percentage100 and absence of unsupported Shrunk/Wading geometry; this
 * DTO reader supplies no actor authority. Native code comes from the committed
 * overlay word, independently of the atlas's physical rotation/palette. */
export interface SourceEyeCandyScale {
  readonly profile: 'selected-source-overlay-scale-v1'
  readonly nativeCode: 1 | 3 | 4
  readonly actorPercent: 100
  readonly effectivePercent: 63 | 87 | 100
}
/** Dedicated public lane. Held item IDs, source fields and private outcomes
 * never enter this event. New joins deliberately do not replay old transients. */
export interface ScriptEyeCandyEvent {
  readonly version: 1
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  readonly sequence: number
  readonly revision: number
  readonly effectId: string
  readonly definitionId: number
  readonly catalogIdentity: string
  readonly actorId: string
  readonly actorIncarnation: string
  readonly rotation: number
  readonly beginAnimationMs: number
  /** Shared authority ownership. Legacy standalone events omit this field. */
  readonly overlaySlots?: { readonly fore: number; readonly back: number | null }
}
export type EyeCandyNamespace = 'script' | 'spell'
export interface EyeCandyPlaybackEvent {
  readonly namespace: EyeCandyNamespace
  readonly event: ScriptEyeCandyEvent
}
/** 43ECF0 replaces one actor overlay slot independently of either source
 * catalog. No held source identity or definition is needed to clear a slot. */
export interface EyeCandyRemovalEvent {
  readonly version: 1
  readonly epoch: number
  readonly mapId: string
  readonly mapEpoch?: number
  readonly sequence: number
  readonly revision: number
  readonly actorId: string
  readonly actorIncarnation: string
  readonly kind: 6 | 7
  readonly index: number
  readonly animationMs: number
}
export type EyeCandyPlaybackAction =
  EyeCandyPlaybackEvent | { readonly namespace: 'overlay'; readonly event: EyeCandyRemovalEvent }
export interface EyeCandyPlaybackState {
  readonly script: ScriptEyeCandyState
  readonly spell: ScriptEyeCandyState
}
export class ScriptEyeCandyError extends Error {
  readonly code = 'INVALID_SCRIPT_EYE_CANDY'
  constructor(detail: string) {
    super(`Invalid script EyeCandy: ${detail}`)
    this.name = 'ScriptEyeCandyError'
  }
}
const fail = (detail: string): never => {
  throw new ScriptEyeCandyError(detail)
}
const integer = (value: unknown, maximum = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum
const text = (value: unknown, maximum = 1024): value is string =>
  typeof value === 'string' && !!value && value.length <= maximum && !/[\x00-\x1f\x7f]/.test(value)
const hash = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
function data(value: unknown, required: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    return fail('own plain data required')
  const keys = Reflect.ownKeys(value)
  if (
    !required.every(key => Object.hasOwn(value, key)) ||
    keys.some(key => typeof key !== 'string' || (!required.includes(key) && !optional.includes(key)))
  )
    return fail('missing or unknown fields')
  const result: Record<string, unknown> = {}
  for (const key of keys as string[]) {
    const field = Object.getOwnPropertyDescriptor(value, key)!
    if (!Object.hasOwn(field, 'value')) return fail('accessors unsupported')
    result[key] = field.value
  }
  return result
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
  return Array.from({ length: value.length }, (_, index) => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    return field && Object.hasOwn(field, 'value') ? field.value : fail('own array data required')
  })
}
/** 443620/005A548C drawing percentages; not the different MES parser table. */
const sourceDrawingPercentages = Object.freeze([50, 63, 75, 87, 100, 130, 160, 200] as const)
export function sourceEyeCandyDrawingPercent(nativeCode: number): number {
  if (!integer(nativeCode, 7)) return fail('native drawing scale code')
  return sourceDrawingPercentages[nativeCode]!
}
export function readSourceEyeCandyScale(value: unknown): SourceEyeCandyScale {
  const row = data(value, ['profile', 'nativeCode', 'actorPercent', 'effectivePercent'])
  if (
    row.profile !== 'selected-source-overlay-scale-v1' ||
    (row.nativeCode !== 1 && row.nativeCode !== 3 && row.nativeCode !== 4) ||
    row.actorPercent !== 100 ||
    row.effectivePercent !== Math.trunc((row.actorPercent * sourceEyeCandyDrawingPercent(row.nativeCode)) / 100)
  )
    return fail('selected source drawing scale proof')
  return Object.freeze({
    profile: 'selected-source-overlay-scale-v1',
    nativeCode: row.nativeCode,
    actorPercent: 100,
    effectivePercent: row.effectivePercent as 63 | 87 | 100,
  })
}
function resourcePath(value: unknown): string {
  if (
    !text(value) ||
    !value.startsWith('Original/') ||
    /[\\:\x00-\x1f\x7f?#%]/.test(value) ||
    value.split('/').some(part => !part || part !== part.trim() || part === '.' || part === '..')
  )
    return fail('unsafe original resource path')
  return value
}
function layer(value: unknown): ScriptEyeCandyLayer {
  const row = data(value, ['kind', 'resourcePath', 'sourceHash', 'metaPath', 'metaHash', 'stages']),
    path = resourcePath(row.resourcePath),
    base = `Gfx/2D/${path}`
  if (
    !['fore', 'back'].includes(row.kind as string) ||
    !hash(row.sourceHash) ||
    !hash(row.metaHash) ||
    row.metaPath !== `${base}/Meta.json`
  )
    return fail('layer identity')
  const rawStages = array(row.stages, 8)
  if (rawStages.length !== 1 && rawStages.length !== 8) return fail('physical rotations')
  let palette: number | undefined
  const stages = rawStages.map((value, index): ScriptEyeCandyStage => {
    const stage = data(value, ['rotation', 'palette', 'stagePath', 'stageHash', 'texturePath', 'textureHash'])
    if (
      stage.rotation !== index ||
      !integer(stage.palette, 3) ||
      (palette !== undefined && stage.palette !== palette) ||
      !hash(stage.stageHash) ||
      !hash(stage.textureHash)
    )
      return fail('physical stage selectors')
    palette = stage.palette
    const prefix = `${base}/${stage.palette}/${SCRIPT_EYE_CANDY_DIRECTIONS[index]}`
    if (stage.stagePath !== `${prefix}/Stage.json` || stage.texturePath !== `${prefix}/Sprite.png`)
      return fail('stage resource association')
    return Object.freeze({
      rotation: index,
      palette: stage.palette,
      stagePath: stage.stagePath as string,
      stageHash: stage.stageHash,
      texturePath: stage.texturePath as string,
      textureHash: stage.textureHash,
    })
  })
  return Object.freeze({
    kind: row.kind as 'fore' | 'back',
    resourcePath: path,
    sourceHash: row.sourceHash as string,
    metaPath: row.metaPath as string,
    metaHash: row.metaHash as string,
    stages: Object.freeze(stages),
  })
}
function readEyeCandyCatalog(value: unknown, admittedIds: readonly number[]): ScriptEyeCandyCatalog {
  const row = data(value, ['version', 'identity', 'definitions'])
  if (row.version !== 1 || !hash(row.identity)) return fail('catalog identity')
  const ids = new Set<number>(),
    definitions = array(row.definitions, admittedIds.length).map((value): ScriptEyeCandyDefinition => {
      const definition = data(value, ['id', 'identity', 'scalePercent', 'blend', 'fps', 'frameCount', 'layers'])
      if (
        !integer(definition.id) ||
        !admittedIds.includes(definition.id) ||
        ids.has(definition.id) ||
        !hash(definition.identity) ||
        ![50, 100].includes(definition.scalePercent as number) ||
        !['add', 'normal'].includes(definition.blend as string) ||
        !integer(definition.fps, 1000) ||
        !definition.fps ||
        !integer(definition.frameCount, 4096) ||
        !definition.frameCount
      )
        return fail('definition selectors or timing')
      ids.add(definition.id)
      const layers = array(definition.layers, 2).map(layer)
      if (!layers.length || layers[0]!.kind !== 'fore' || (layers.length === 2 && layers[1]!.kind !== 'back'))
        return fail('foreground/background order')
      return Object.freeze({
        id: definition.id,
        identity: definition.identity,
        scalePercent: definition.scalePercent as 50 | 100,
        blend: definition.blend as 'add' | 'normal',
        fps: definition.fps,
        frameCount: definition.frameCount,
        layers: Object.freeze(layers),
      })
    })
  if (!definitions.length) return fail('empty catalog')
  return Object.freeze({ version: 1, identity: row.identity as string, definitions: Object.freeze(definitions) })
}
export function readScriptEyeCandyCatalog(value: unknown): ScriptEyeCandyCatalog {
  return readEyeCandyCatalog(value, HEALING_SCRIPT_EYE_CANDY_IDS)
}
/** Static destination-resource catalog only. This reader does not admit spell
 * events into the ScriptEyeCandy lane or define a queued run's lifetime. */
export function readSpellEyeCandyCatalog(value: unknown): ScriptEyeCandyCatalog {
  return readEyeCandyCatalog(value, [902, 1136])
}
/** Native damage catalog only; these IDs never enter SCR or spell selectors. */
export function readDamageEyeCandyCatalog(value: unknown): ScriptEyeCandyCatalog {
  const catalog = readEyeCandyCatalog(value, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  if (
    catalog.definitions.length !== 11 ||
    catalog.definitions.some(
      row =>
        row.scalePercent !== 100 || row.frameCount > 128 || row.layers.length !== 1 || row.layers[0]!.kind !== 'fore',
    )
  )
    return fail('complete native damage foreground catalog required')
  return catalog
}
function readEyeCandyState(
  value: unknown,
  readCatalog: (value: unknown) => ScriptEyeCandyCatalog,
): ScriptEyeCandyState {
  const row = data(value, ['version', 'catalog', 'animationMs', 'actors'])
  if (row.version !== 1 || !integer(row.animationMs)) return fail('animation clock')
  const catalog = row.catalog === null ? null : readCatalog(row.catalog),
    ids = new Set<string>(),
    incarnations = new Set<string>()
  const actors = array(row.actors, 4096).map((value): ScriptEyeCandyActor => {
    const actor = data(value, ['id', 'incarnation'])
    if (!text(actor.id) || !text(actor.incarnation, 256) || ids.has(actor.id) || incarnations.has(actor.incarnation))
      return fail('actor binding')
    ids.add(actor.id)
    incarnations.add(actor.incarnation)
    return Object.freeze({ id: actor.id, incarnation: actor.incarnation })
  })
  if (!catalog && actors.length) return fail('actors without an admitted catalog')
  return Object.freeze({ version: 1, catalog, animationMs: row.animationMs as number, actors: Object.freeze(actors) })
}
function readEyeCandyEvent(value: unknown, admittedIds: readonly number[]): ScriptEyeCandyEvent {
  const row = data(
    value,
    [
      'version',
      'epoch',
      'mapId',
      'sequence',
      'revision',
      'effectId',
      'definitionId',
      'catalogIdentity',
      'actorId',
      'actorIncarnation',
      'rotation',
      'beginAnimationMs',
    ],
    ['mapEpoch', 'overlaySlots'],
  )
  if (
    row.version !== 1 ||
    !integer(row.epoch) ||
    !row.epoch ||
    !integer(row.sequence) ||
    !row.sequence ||
    !integer(row.revision) ||
    !text(row.mapId, 256) ||
    row.mapId !== row.mapId.trim() ||
    /[\\/]/.test(row.mapId) ||
    (Object.hasOwn(row, 'mapEpoch') && (!integer(row.mapEpoch) || !row.mapEpoch)) ||
    !text(row.effectId, 256) ||
    !integer(row.definitionId) ||
    !admittedIds.includes(row.definitionId) ||
    !hash(row.catalogIdentity) ||
    !text(row.actorId) ||
    !text(row.actorIncarnation, 256) ||
    !integer(row.rotation, 7) ||
    !integer(row.beginAnimationMs)
  )
    return fail('event context or selectors')
  let overlaySlots: ScriptEyeCandyEvent['overlaySlots']
  if (Object.hasOwn(row, 'overlaySlots')) {
    const slots = data(row.overlaySlots, ['fore', 'back'])
    if (!integer(slots.fore, 6) || (slots.back !== null && !integer(slots.back, 6))) return fail('shared overlay slots')
    overlaySlots = Object.freeze({ fore: slots.fore, back: slots.back as number | null })
  }
  return Object.freeze({
    version: 1,
    epoch: row.epoch as number,
    mapId: row.mapId as string,
    ...(row.mapEpoch === undefined ? {} : { mapEpoch: row.mapEpoch as number }),
    sequence: row.sequence as number,
    revision: row.revision as number,
    effectId: row.effectId as string,
    definitionId: row.definitionId as number,
    catalogIdentity: row.catalogIdentity as string,
    actorId: row.actorId as string,
    actorIncarnation: row.actorIncarnation as string,
    rotation: row.rotation as number,
    beginAnimationMs: row.beginAnimationMs as number,
    ...(overlaySlots ? { overlaySlots } : {}),
  })
}

/** Channel admission stays distinct even when both channels share slots. */
export function readEyeCandyPlaybackEvent(value: unknown): EyeCandyPlaybackEvent {
  const row = data(value, ['namespace', 'event'])
  if (row.namespace !== 'script' && row.namespace !== 'spell') return fail('playback namespace')
  const event = row.namespace === 'script' ? readScriptEyeCandyEvent(row.event) : readSpellEyeCandyEvent(row.event)
  if (!event.overlaySlots) return fail('shared event requires authority overlay slots')
  return Object.freeze({ namespace: row.namespace, event })
}
export function readEyeCandyRemovalEvent(value: unknown): EyeCandyRemovalEvent {
  const row = data(
    value,
    [
      'version',
      'epoch',
      'mapId',
      'sequence',
      'revision',
      'actorId',
      'actorIncarnation',
      'kind',
      'index',
      'animationMs',
    ],
    ['mapEpoch'],
  )
  if (
    row.version !== 1 ||
    !integer(row.epoch) ||
    !row.epoch ||
    !integer(row.sequence) ||
    !row.sequence ||
    !integer(row.revision) ||
    !text(row.mapId, 256) ||
    row.mapId !== row.mapId.trim() ||
    /[\\/]/.test(row.mapId) ||
    (Object.hasOwn(row, 'mapEpoch') && (!integer(row.mapEpoch) || !row.mapEpoch)) ||
    !text(row.actorId) ||
    !text(row.actorIncarnation, 256) ||
    (row.kind !== 6 && row.kind !== 7) ||
    !integer(row.index, 6) ||
    !integer(row.animationMs)
  )
    return fail('overlay removal context or slot')
  return Object.freeze({
    version: 1,
    epoch: row.epoch as number,
    mapId: row.mapId as string,
    ...(row.mapEpoch === undefined ? {} : { mapEpoch: row.mapEpoch as number }),
    sequence: row.sequence as number,
    revision: row.revision as number,
    actorId: row.actorId as string,
    actorIncarnation: row.actorIncarnation as string,
    kind: row.kind as 6 | 7,
    index: row.index as number,
    animationMs: row.animationMs as number,
  })
}
export function readEyeCandyPlaybackAction(value: unknown): EyeCandyPlaybackAction {
  const row = data(value, ['namespace', 'event'])
  return row.namespace === 'overlay'
    ? Object.freeze({ namespace: 'overlay', event: readEyeCandyRemovalEvent(row.event) })
    : readEyeCandyPlaybackEvent(value)
}
export function readEyeCandyPlaybackState(value: unknown): EyeCandyPlaybackState {
  const row = data(value, ['script', 'spell']),
    script = readScriptEyeCandyState(row.script),
    spell = readSpellEyeCandyState(row.spell)
  if (script.animationMs !== spell.animationMs) return fail('shared animation clock differs')
  if (script.catalog && spell.catalog && JSON.stringify(script.actors) !== JSON.stringify(spell.actors))
    return fail('shared actor incarnations differ')
  return Object.freeze({ script, spell })
}

/** The wire channels select their namespace before reading any event. */
export function readScriptEyeCandyState(value: unknown): ScriptEyeCandyState {
  return readEyeCandyState(value, readScriptEyeCandyCatalog)
}
export function readScriptEyeCandyEvent(value: unknown): ScriptEyeCandyEvent {
  return readEyeCandyEvent(value, HEALING_SCRIPT_EYE_CANDY_IDS)
}
export function readSpellEyeCandyState(value: unknown): ScriptEyeCandyState {
  return readEyeCandyState(value, readSpellEyeCandyCatalog)
}
export function readSpellEyeCandyEvent(value: unknown): ScriptEyeCandyEvent {
  return readEyeCandyEvent(value, [902, 1136])
}
