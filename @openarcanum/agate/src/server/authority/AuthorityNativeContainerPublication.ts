// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  nativeContainerDocumentText,
  nativeContainerTemplateDocument,
  readNativeContainerTemplateDocument,
  type NativeContainerTemplateDocument,
} from '../../shared/entity/NativeContainerPresentation'
import {
  nativeContainerHash,
  nativeContainerInt32,
  nativeContainerMapId,
  nativeContainerObjectId,
  nativeContainerOffset,
  nativeContainerPosition,
  NATIVE_CONTAINER_OBJECT_LIMIT,
  readNativeContainerSnapshot,
  type NativeContainerObject,
  type NativeContainerSnapshot,
  type NativeContainerTemplateDeclaration,
} from '../../shared/entity/NativeContainerProjection'

/** A connection-local capacity fault. Shared source/projection invariant
 * failures remain ordinary errors and must not retire unrelated audiences. */
export class NativeContainerAudienceLimitError extends Error {
  readonly code = 'NATIVE_CONTAINER_AUDIENCE_LIMIT'
  readonly limit = NATIVE_CONTAINER_OBJECT_LIMIT
  constructor(readonly identities: number) {
    super(
      'Native container audience lifetime identity budget exceeded (' +
        identities +
        ' > ' +
        NATIVE_CONTAINER_OBJECT_LIMIT +
        ')',
    )
    this.name = 'NativeContainerAudienceLimitError'
  }
}

export interface NativeContainerTemplateDefinition {
  readonly prototypeId: number
  readonly type: 'Container'
  readonly document: NativeContainerTemplateDocument
  readonly templateHash?: string
}
/** Private server inputs. Only a source-backed producer may supply these;
 * this service implements disclosure policy, not gameplay/source admission. */
export interface NativeContainerPublicationRecord {
  readonly id: string
  readonly prototypeId: number
  readonly templateHash: string
  readonly active: boolean
  readonly destroyed: boolean
  readonly visible: boolean
  readonly mapId: string
  readonly location: readonly [number, number]
  readonly offset: readonly [number, number]
  readonly wading: boolean
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (
  value: unknown,
  keys: readonly string[],
  optional: readonly string[] = [],
): value is Record<string, unknown> =>
  record(value) &&
  keys.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(
    key =>
      typeof key === 'string' &&
      (keys.includes(key) || optional.includes(key)) &&
      Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'),
  )
const array = (value: unknown, maximum: number): value is unknown[] =>
  Array.isArray(value) &&
  Object.getPrototypeOf(value) === Array.prototype &&
  value.length <= maximum &&
  Reflect.ownKeys(value).length === value.length + 1 &&
  Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, String(index))).every(
    row => !!row && Object.hasOwn(row, 'value'),
  )
function invalid(detail: string): never {
  throw new Error(`Authority native container publication: ${detail}`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function copyObject(value: NativeContainerObject): NativeContainerObject {
  return { ...value, location: [...value.location], offset: [...value.offset] }
}

/** Hash only deterministic public presentation. Native PRO/MOB source hashes,
 * source filenames, recipes and the full raw object remain server-private. */
export function nativeContainerTemplateDeclaration(sourceRaw: unknown): NativeContainerTemplateDeclaration {
  const document = nativeContainerTemplateDocument(sourceRaw),
    templateHash = createHash('sha256').update(nativeContainerDocumentText(document)).digest('hex')
  return { prototypeId: document.Base.prototype, type: document.Base.type, templateHash, document }
}

/** One audience/connection owns one instance. Only committed snapshots call
 * project(). It caches disclosure history, never authoritative gameplay or
 * checkpoint state. Reconnecting creates a fresh audience and learns nothing
 * about Containers which have never been visible to that connection. */
export default class AuthorityNativeContainerPublication {
  readonly templates: readonly NativeContainerTemplateDeclaration[]
  private readonly byHash = new Map<string, NativeContainerTemplateDeclaration>()
  private known = new Map<string, NativeContainerObject>()
  constructor(definitions: readonly NativeContainerTemplateDefinition[]) {
    if (!array(definitions, 4096)) invalid('invalid public template definitions')
    for (const definition of definitions) {
      if (!exact(definition, ['prototypeId', 'type', 'document'], ['templateHash']))
        invalid('invalid public template definition')
      const document = readNativeContainerTemplateDocument(definition.document),
        templateHash = createHash('sha256').update(nativeContainerDocumentText(document)).digest('hex')
      if (
        document.Base.prototype !== definition.prototypeId ||
        document.Base.type !== definition.type ||
        (definition.templateHash !== undefined &&
          (!nativeContainerHash(definition.templateHash) || definition.templateHash !== templateHash))
      )
        invalid('template identity or hash changed')
      const declaration = freeze({
          prototypeId: document.Base.prototype,
          type: document.Base.type,
          templateHash,
          document,
        }),
        previous = this.byHash.get(templateHash)
      if (
        previous &&
        (previous.prototypeId !== declaration.prototypeId ||
          previous.type !== declaration.type ||
          nativeContainerDocumentText(previous.document) !== nativeContainerDocumentText(document))
      )
        invalid('template hash collision')
      this.byHash.set(templateHash, previous ?? declaration)
    }
    this.templates = Object.freeze(
      [...this.byHash.values()].sort(
        (a, b) =>
          a.prototypeId - b.prototypeId ||
          (a.templateHash < b.templateHash ? -1 : a.templateHash > b.templateHash ? 1 : 0),
      ),
    )
  }

  project(records: readonly NativeContainerPublicationRecord[], activeMapId: string): NativeContainerSnapshot {
    // Private source records and audience disclosure have separate budgets.
    if (!nativeContainerMapId(activeMapId) || !array(records, 262144)) invalid('invalid committed publication input')
    const sources = new Map<string, NativeContainerPublicationRecord>()
    for (const source of records) {
      if (
        !exact(source, [
          'id',
          'prototypeId',
          'templateHash',
          'active',
          'destroyed',
          'visible',
          'mapId',
          'location',
          'offset',
          'wading',
        ]) ||
        !nativeContainerObjectId(source.id) ||
        sources.has(source.id) ||
        !nativeContainerInt32(source.prototypeId) ||
        !nativeContainerHash(source.templateHash) ||
        this.byHash.get(source.templateHash)?.prototypeId !== source.prototypeId ||
        typeof source.active !== 'boolean' ||
        typeof source.destroyed !== 'boolean' ||
        typeof source.visible !== 'boolean' ||
        (source.destroyed && source.visible) ||
        (!source.active && (source.destroyed || source.visible)) ||
        !nativeContainerMapId(source.mapId) ||
        !nativeContainerPosition(source.location) ||
        !nativeContainerOffset(source.offset) ||
        typeof source.wading !== 'boolean'
      )
        invalid('invalid or duplicate retained source record')
      const previous = this.known.get(source.id)
      if (previous && (source.prototypeId !== previous.prototypeId || source.templateHash !== previous.templateHash))
        invalid('retained source identity changed')
      sources.set(source.id, {
        id: source.id,
        prototypeId: source.prototypeId,
        templateHash: source.templateHash,
        active: source.active,
        destroyed: source.destroyed,
        visible: source.visible,
        mapId: source.mapId,
        location: [...source.location],
        offset: [...source.offset],
        wading: source.wading,
      })
    }
    if ([...this.known.keys()].some(id => !sources.has(id))) invalid('known retained source omitted')
    const next = new Map<string, NativeContainerObject>()
    for (const source of sources.values()) {
      const previous = this.known.get(source.id),
        visible = source.active && !source.destroyed && source.visible && source.mapId === activeMapId
      if (visible)
        next.set(source.id, {
          id: source.id,
          prototypeId: source.prototypeId,
          templateHash: source.templateHash,
          mapId: source.mapId,
          location: [...source.location],
          offset: [...source.offset],
          wading: source.wading,
          state: 'visible',
        })
      else if (previous)
        next.set(source.id, {
          ...copyObject(previous),
          state: !source.active ? 'inactive' : source.destroyed ? 'destroyed' : 'hidden',
        })
    }
    // Hidden/destroyed/inactive known rows still consume the connection's
    // connection lifetime budget. Never-public private rows consume none.
    // Check only after all shared source records and retained IDs validate.
    if (next.size > NATIVE_CONTAINER_OBJECT_LIMIT) throw new NativeContainerAudienceLimitError(next.size)
    // Decode the complete candidate before replacing the disclosure cache.
    // Failed later rows must not announce earlier valid rows accidentally.
    const snapshot = readNativeContainerSnapshot({
      version: 1,
      templates: this.templates,
      objects: [...next.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    })
    this.known = new Map(snapshot.objects.map(row => [row.id, freeze(copyObject(row))]))
    return snapshot
  }
  /** Use only when retiring the connection, never to reset a live timeline. */
  clear(): void {
    this.known = new Map()
  }
}
