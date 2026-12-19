// SPDX-License-Identifier: GPL-3.0-or-later
import {
  nativeBloodCurrentArt,
  nativeBloodTemplateIdentityText,
  nativeBloodDocumentText,
  readNativeBloodTemplateDocument,
  type NativeBloodTemplateDocument,
} from './NativeBloodPresentation'

export interface NativeBloodTemplateDeclaration {
  readonly frameCount: number
  readonly prototypeId: number
  readonly type: 'Scenery'
  readonly templateHash: string
  readonly document: NativeBloodTemplateDocument
}
/** Retain every previously disclosed blood identity for this
 * connection's lifetime, including hidden, destroyed and inactive rows. */
export const NATIVE_BLOOD_OBJECT_LIMIT = 4096
export type NativeBloodState = 'visible' | 'hidden' | 'destroyed' | 'inactive'
export interface NativeBloodObject {
  readonly currentAid: number
  readonly id: string
  readonly prototypeId: number
  readonly templateHash: string
  readonly mapId: string
  readonly location: [number, number]
  readonly offset: [number, number]
  readonly wading: boolean
  readonly state: NativeBloodState
}
/** All potential public templates are safe to declare. Objects contain only
 * the audience's retained, previously public identities and last public pose. */
export interface NativeBloodSnapshot {
  readonly version: 2
  readonly templates: readonly NativeBloodTemplateDeclaration[]
  readonly objects: readonly NativeBloodObject[]
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) &&
  Reflect.ownKeys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key) && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'))
const array = (value: unknown, maximum: number): value is unknown[] =>
  Array.isArray(value) &&
  Object.getPrototypeOf(value) === Array.prototype &&
  value.length <= maximum &&
  Reflect.ownKeys(value).length === value.length + 1 &&
  Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
    row => !!row && Object.hasOwn(row, 'value'),
  )
export const nativeBloodObjectId = (value: unknown): value is string =>
  typeof value === 'string' && /^authority:blood:[1-9][0-9]{0,3}$/.test(value) && Number(value.split(':')[2]) <= 4096
export const nativeBloodMapId = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 128 &&
  value.trim() === value &&
  !/[\\/\x00-\x1f\x7f]/.test(value) &&
  value !== '.' &&
  value !== '..'
export const nativeBloodHash = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export const nativeBloodInt32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
export const nativeBloodPosition = (value: unknown): value is [number, number] =>
  array(value, 2) && value.length === 2 && value.every(number => nativeBloodInt32(number) && number >= 0)
export const nativeBloodOffset = (value: unknown): value is [number, number] =>
  array(value, 2) && value.length === 2 && value.every(nativeBloodInt32)
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native blood ${detail}`)
}

/** Pure strict codec. The renderer separately verifies canonical document
 * SHA-256 using WebCrypto before allocating a presentation-only entity. */
export function readNativeBloodSnapshot(value: unknown): NativeBloodSnapshot {
  if (value === undefined) return { version: 2, templates: [], objects: [] }
  if (
    !exact(value, ['version', 'templates', 'objects']) ||
    value.version !== 2 ||
    !array(value.templates, 4096) ||
    !array(value.objects, NATIVE_BLOOD_OBJECT_LIMIT)
  )
    invalid('snapshot')
  const declarations = new Map<string, NativeBloodTemplateDeclaration>()
  const templates = value.templates.map(row => {
    if (
      !exact(row, ['prototypeId', 'type', 'templateHash', 'document', 'frameCount']) ||
      !nativeBloodInt32(row.prototypeId) ||
      row.prototypeId < 1 ||
      !nativeBloodHash(row.templateHash) ||
      declarations.has(row.templateHash)
    )
      invalid('template declaration')
    const document = readNativeBloodTemplateDocument(row.document)
    nativeBloodTemplateIdentityText(document, row.frameCount as number)
    if (document.Base.prototype !== row.prototypeId || document.Base.type !== row.type) invalid('template identity')
    const template: NativeBloodTemplateDeclaration = {
      frameCount: row.frameCount as number,
      prototypeId: row.prototypeId,
      type: document.Base.type,
      templateHash: row.templateHash,
      document,
    }
    declarations.set(template.templateHash, template)
    return template
  })
  const ids = new Set<string>()
  const objects = value.objects.map(row => {
    if (
      !exact(row, [
        'id',
        'prototypeId',
        'templateHash',
        'mapId',
        'location',
        'offset',
        'wading',
        'state',
        'currentAid',
      ]) ||
      !nativeBloodObjectId(row.id) ||
      ids.has(row.id) ||
      !nativeBloodHash(row.templateHash) ||
      !nativeBloodInt32(row.prototypeId) ||
      declarations.get(row.templateHash)?.prototypeId !== row.prototypeId ||
      !nativeBloodMapId(row.mapId) ||
      !nativeBloodPosition(row.location) ||
      !nativeBloodOffset(row.offset) ||
      typeof row.wading !== 'boolean' ||
      !['visible', 'hidden', 'destroyed', 'inactive'].includes(row.state as string)
    )
      invalid('object declaration')
    nativeBloodCurrentArt(
      declarations.get(row.templateHash)!.document.Visual.classes.current,
      declarations.get(row.templateHash)!.frameCount,
      row.currentAid as number,
    )
    ids.add(row.id)
    return {
      currentAid: row.currentAid as number,
      id: row.id,
      prototypeId: row.prototypeId,
      templateHash: row.templateHash,
      mapId: row.mapId,
      location: [...row.location] as [number, number],
      offset: [...row.offset] as [number, number],
      wading: row.wading,
      state: row.state as NativeBloodState,
    }
  })
  return { version: 2, templates, objects }
}

const samePose = (a: NativeBloodObject, b: NativeBloodObject): boolean =>
  a.currentAid === b.currentAid &&
  a.mapId === b.mapId &&
  a.wading === b.wading &&
  a.location.every((value, index) => value === b.location[index]) &&
  a.offset.every((value, index) => value === b.offset[index])
/** Known identities remain present through pickup, destruction and rewind.
 * Hidden state cannot reveal private movement. Epochs authorize checkpoint
 * resurrection; ordered normal revisions can reactivate matching future IDs. */
export function validateNativeBloodTimeline(
  nextInput: NativeBloodSnapshot,
  previousInput: NativeBloodSnapshot | undefined,
  epoch: number,
  previousEpoch?: number,
  revision?: number,
  previousRevision?: number,
): void {
  const next = readNativeBloodSnapshot(nextInput),
    previous = previousInput === undefined ? undefined : readNativeBloodSnapshot(previousInput)
  if (
    !Number.isSafeInteger(epoch) ||
    epoch < 1 ||
    (previousEpoch !== undefined &&
      (!Number.isSafeInteger(previousEpoch) || previousEpoch < 1 || epoch < previousEpoch)) ||
    (revision === undefined) !== (previousRevision === undefined) ||
    (revision !== undefined &&
      (!Number.isSafeInteger(revision) ||
        revision < 0 ||
        !Number.isSafeInteger(previousRevision) ||
        previousRevision! < 0 ||
        revision < previousRevision!))
  )
    invalid('ordered epoch or revision')
  const previousIds = new Set(previous?.objects.map(row => row.id))
  if (next.objects.some(row => !previousIds.has(row.id) && row.state !== 'visible'))
    invalid('first disclosure requires visible placement')
  if (!previous) return
  if (previousEpoch === undefined) invalid('missing previous epoch')
  const templateKey = (rows: readonly NativeBloodTemplateDeclaration[]) =>
    JSON.stringify(
      rows
        .map(row => [
          row.prototypeId,
          row.type,
          row.templateHash,
          nativeBloodTemplateIdentityText(row.document, row.frameCount),
        ])
        .sort((a, b) => String(a[2]).localeCompare(String(b[2]))),
    )
  if (templateKey(next.templates) !== templateKey(previous.templates)) invalid('template catalog changed')
  const current = new Map(next.objects.map(row => [row.id, row]))
  for (const old of previous.objects) {
    const row = current.get(old.id)
    if (!row || row.prototypeId !== old.prototypeId || row.templateHash !== old.templateHash)
      invalid('retained identity changed or omitted')
    if (row.state !== 'visible' && !samePose(row, old)) invalid('hidden pose changed')
    if (old.state === 'destroyed' && row.state !== 'destroyed' && epoch <= previousEpoch)
      invalid('resurrection outside checkpoint epoch')
    if (row.state === 'inactive' && old.state !== 'inactive' && epoch <= previousEpoch)
      invalid('deactivation outside checkpoint epoch')
    if (
      old.state === 'inactive' &&
      row.state !== 'inactive' &&
      epoch === previousEpoch &&
      (revision === undefined || revision <= previousRevision!)
    )
      invalid('activation requires a later revision')
  }
}
