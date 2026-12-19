// SPDX-License-Identifier: GPL-3.0-or-later
import {
  nativeContainerDocumentText,
  readNativeContainerTemplateDocument,
  type NativeContainerTemplateDocument,
} from './NativeContainerPresentation'

export interface NativeContainerTemplateDeclaration {
  readonly prototypeId: number
  readonly type: 'Container'
  readonly templateHash: string
  readonly document: NativeContainerTemplateDocument
}
/** Retain every previously disclosed Container identity for this
 * connection's lifetime, including hidden, destroyed and inactive rows. */
export const NATIVE_CONTAINER_OBJECT_LIMIT = 4096
export type NativeContainerState = 'visible' | 'hidden' | 'destroyed' | 'inactive'
export interface NativeContainerObject {
  readonly id: string
  readonly prototypeId: number
  readonly templateHash: string
  readonly mapId: string
  readonly location: [number, number]
  readonly offset: [number, number]
  readonly wading: boolean
  readonly state: NativeContainerState
}
/** All potential public templates are safe to declare. Objects contain only
 * the audience's retained, previously public identities and last public pose. */
export interface NativeContainerSnapshot {
  readonly version: 1
  readonly templates: readonly NativeContainerTemplateDeclaration[]
  readonly objects: readonly NativeContainerObject[]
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
export const nativeContainerObjectId = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\x00-\x1f\x7f]/.test(value)
export const nativeContainerMapId = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 128 &&
  value.trim() === value &&
  !/[\\/\x00-\x1f\x7f]/.test(value) &&
  value !== '.' &&
  value !== '..'
export const nativeContainerHash = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export const nativeContainerInt32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
export const nativeContainerPosition = (value: unknown): value is [number, number] =>
  array(value, 2) && value.length === 2 && value.every(number => nativeContainerInt32(number) && number >= 0)
export const nativeContainerOffset = (value: unknown): value is [number, number] =>
  array(value, 2) && value.length === 2 && value.every(nativeContainerInt32)
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native container ${detail}`)
}

/** Pure strict codec. The renderer separately verifies canonical document
 * SHA-256 using WebCrypto before allocating a presentation-only entity. */
export function readNativeContainerSnapshot(value: unknown): NativeContainerSnapshot {
  if (
    !exact(value, ['version', 'templates', 'objects']) ||
    value.version !== 1 ||
    !array(value.templates, 4096) ||
    !array(value.objects, NATIVE_CONTAINER_OBJECT_LIMIT)
  )
    invalid('snapshot')
  const declarations = new Map<string, NativeContainerTemplateDeclaration>()
  const templates = value.templates.map(row => {
    if (
      !exact(row, ['prototypeId', 'type', 'templateHash', 'document']) ||
      !nativeContainerInt32(row.prototypeId) ||
      row.prototypeId < 1 ||
      !nativeContainerHash(row.templateHash) ||
      declarations.has(row.templateHash)
    )
      invalid('template declaration')
    const document = readNativeContainerTemplateDocument(row.document)
    if (document.Base.prototype !== row.prototypeId || document.Base.type !== row.type) invalid('template identity')
    const template: NativeContainerTemplateDeclaration = {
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
      !exact(row, ['id', 'prototypeId', 'templateHash', 'mapId', 'location', 'offset', 'wading', 'state']) ||
      !nativeContainerObjectId(row.id) ||
      ids.has(row.id) ||
      !nativeContainerHash(row.templateHash) ||
      !nativeContainerInt32(row.prototypeId) ||
      declarations.get(row.templateHash)?.prototypeId !== row.prototypeId ||
      !nativeContainerMapId(row.mapId) ||
      !nativeContainerPosition(row.location) ||
      !nativeContainerOffset(row.offset) ||
      typeof row.wading !== 'boolean' ||
      !['visible', 'hidden', 'destroyed', 'inactive'].includes(row.state as string)
    )
      invalid('object declaration')
    ids.add(row.id)
    return {
      id: row.id,
      prototypeId: row.prototypeId,
      templateHash: row.templateHash,
      mapId: row.mapId,
      location: [...row.location] as [number, number],
      offset: [...row.offset] as [number, number],
      wading: row.wading,
      state: row.state as NativeContainerState,
    }
  })
  return { version: 1, templates, objects }
}

const samePose = (a: NativeContainerObject, b: NativeContainerObject): boolean =>
  a.mapId === b.mapId &&
  a.wading === b.wading &&
  a.location.every((value, index) => value === b.location[index]) &&
  a.offset.every((value, index) => value === b.offset[index])
/** Known identities remain present through pickup, destruction and rewind.
 * Hidden state cannot reveal private movement. Epochs authorize checkpoint
 * resurrection; ordered normal revisions can reactivate matching future IDs. */
export function validateNativeContainerTimeline(
  nextInput: NativeContainerSnapshot,
  previousInput: NativeContainerSnapshot | undefined,
  epoch: number,
  previousEpoch?: number,
  revision?: number,
  previousRevision?: number,
): void {
  const next = readNativeContainerSnapshot(nextInput),
    previous = previousInput === undefined ? undefined : readNativeContainerSnapshot(previousInput)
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
  const templateKey = (rows: readonly NativeContainerTemplateDeclaration[]) =>
    JSON.stringify(
      rows
        .map(row => [row.prototypeId, row.type, row.templateHash, nativeContainerDocumentText(row.document)])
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
