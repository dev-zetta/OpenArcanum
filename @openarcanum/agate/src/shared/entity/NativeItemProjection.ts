// SPDX-License-Identifier: GPL-3.0-or-later
import {
  nativeItemDocumentText,
  readNativeItemTemplateDocument,
  type NativeItemTemplateDocument,
  type NativeItemType,
} from './NativeItemPresentation'

export interface NativeItemTemplateDeclaration {
  readonly prototypeId: number
  readonly type: NativeItemType
  readonly templateHash: string
  readonly document: NativeItemTemplateDocument
}
/** Protocol8 retains every previously disclosed native identity for this
 * connection's lifetime, including hidden, destroyed and inactive rows. */
export const NATIVE_ITEM_OBJECT_LIMIT = 4096
export type NativeItemState = 'ground' | 'hidden' | 'destroyed' | 'inactive'
export interface NativeItemObject {
  readonly id: string
  readonly prototypeId: number
  readonly templateHash: string
  readonly mapId: string
  readonly location: [number, number]
  readonly offset: [number, number]
  readonly wading: boolean
  readonly state: NativeItemState
}
/** All potential public templates are safe to declare. Objects contain only
 * the audience's retained, previously public identities and last public pose. */
export interface NativeItemSnapshot {
  readonly version: 1
  readonly templates: readonly NativeItemTemplateDeclaration[]
  readonly objects: readonly NativeItemObject[]
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
export const nativeItemObjectId = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\x00-\x1f\x7f]/.test(value)
export const nativeItemMapId = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 128 &&
  value.trim() === value &&
  !/[\\/\x00-\x1f\x7f]/.test(value) &&
  value !== '.' &&
  value !== '..'
export const nativeItemHash = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
export const nativeItemInt32 = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
export const nativeItemPosition = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(number => nativeItemInt32(number) && number >= 0)
export const nativeItemOffset = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(nativeItemInt32)
function invalid(detail: string): never {
  throw new Error(`Invalid authoritative native item ${detail}`)
}

/** Pure strict codec. The renderer separately verifies canonical document
 * SHA-256 using WebCrypto before allocating a presentation-only entity. */
export function readNativeItemSnapshot(value: unknown): NativeItemSnapshot {
  if (
    !exact(value, ['version', 'templates', 'objects']) ||
    value.version !== 1 ||
    !Array.isArray(value.templates) ||
    value.templates.length > 4096 ||
    !Array.isArray(value.objects) ||
    value.objects.length > NATIVE_ITEM_OBJECT_LIMIT
  )
    invalid('snapshot')
  const declarations = new Map<string, NativeItemTemplateDeclaration>()
  const templates = value.templates.map(row => {
    if (
      !exact(row, ['prototypeId', 'type', 'templateHash', 'document']) ||
      !nativeItemInt32(row.prototypeId) ||
      row.prototypeId < 1 ||
      !nativeItemHash(row.templateHash) ||
      declarations.has(row.templateHash)
    )
      invalid('template declaration')
    const document = readNativeItemTemplateDocument(row.document)
    if (document.Base.prototype !== row.prototypeId || document.Base.type !== row.type) invalid('template identity')
    const template: NativeItemTemplateDeclaration = {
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
      !nativeItemObjectId(row.id) ||
      ids.has(row.id) ||
      !nativeItemHash(row.templateHash) ||
      !nativeItemInt32(row.prototypeId) ||
      declarations.get(row.templateHash)?.prototypeId !== row.prototypeId ||
      !nativeItemMapId(row.mapId) ||
      !nativeItemPosition(row.location) ||
      !nativeItemOffset(row.offset) ||
      typeof row.wading !== 'boolean' ||
      !['ground', 'hidden', 'destroyed', 'inactive'].includes(row.state as string)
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
      state: row.state as NativeItemState,
    }
  })
  return { version: 1, templates, objects }
}

const samePose = (a: NativeItemObject, b: NativeItemObject): boolean =>
  a.mapId === b.mapId &&
  a.wading === b.wading &&
  a.location.every((value, index) => value === b.location[index]) &&
  a.offset.every((value, index) => value === b.offset[index])
/** Known identities remain present through pickup, destruction and rewind.
 * Hidden state cannot reveal private movement. Epochs authorize checkpoint
 * resurrection; ordered normal revisions can reactivate matching future IDs. */
export function validateNativeItemTimeline(
  nextInput: NativeItemSnapshot,
  previousInput: NativeItemSnapshot | undefined,
  epoch: number,
  previousEpoch?: number,
  revision?: number,
  previousRevision?: number,
): void {
  const next = readNativeItemSnapshot(nextInput),
    previous = previousInput === undefined ? undefined : readNativeItemSnapshot(previousInput)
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
  if (next.objects.some(row => !previousIds.has(row.id) && row.state !== 'ground'))
    invalid('first disclosure requires public ground placement')
  if (!previous) return
  if (previousEpoch === undefined) invalid('missing previous epoch')
  const templateKey = (rows: readonly NativeItemTemplateDeclaration[]) =>
    JSON.stringify(
      rows
        .map(row => [row.prototypeId, row.type, row.templateHash, nativeItemDocumentText(row.document)])
        .sort((a, b) => String(a[2]).localeCompare(String(b[2]))),
    )
  if (templateKey(next.templates) !== templateKey(previous.templates)) invalid('template catalog changed')
  const current = new Map(next.objects.map(row => [row.id, row]))
  for (const old of previous.objects) {
    const row = current.get(old.id)
    if (!row || row.prototypeId !== old.prototypeId || row.templateHash !== old.templateHash)
      invalid('retained identity changed or omitted')
    if (row.state !== 'ground' && !samePose(row, old)) invalid('hidden pose changed')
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
