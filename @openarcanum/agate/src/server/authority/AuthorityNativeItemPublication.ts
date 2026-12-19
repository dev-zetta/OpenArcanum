// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  nativeItemDocumentText,
  nativeItemTemplateDocument,
  readNativeItemTemplateDocument,
  type NativeItemTemplateDocument,
  type NativeItemType,
} from '../../shared/entity/NativeItemPresentation'
import {
  nativeItemHash,
  nativeItemInt32,
  nativeItemMapId,
  nativeItemObjectId,
  nativeItemOffset,
  nativeItemPosition,
  NATIVE_ITEM_OBJECT_LIMIT,
  readNativeItemSnapshot,
  type NativeItemObject,
  type NativeItemSnapshot,
  type NativeItemTemplateDeclaration,
} from '../../shared/entity/NativeItemProjection'

/** A connection-local capacity fault. Shared source/projection invariant
 * failures remain ordinary errors and must not retire unrelated audiences. */
export class NativeItemAudienceLimitError extends Error {
  readonly code = 'NATIVE_ITEM_AUDIENCE_LIMIT'
  readonly limit = NATIVE_ITEM_OBJECT_LIMIT
  constructor(readonly identities: number) {
    super(
      'Native item audience lifetime identity budget exceeded (' + identities + ' > ' + NATIVE_ITEM_OBJECT_LIMIT + ')',
    )
    this.name = 'NativeItemAudienceLimitError'
  }
}

export interface NativeItemTemplateDefinition {
  readonly prototypeId: number
  readonly type: NativeItemType
  readonly document: NativeItemTemplateDocument
  readonly templateHash?: string
}
/** Private server inputs. Only a source-backed producer may supply these;
 * this service implements disclosure policy, not gameplay/source admission. */
export interface NativeItemPublicationRecord {
  readonly id: string
  readonly prototypeId: number
  readonly templateHash: string
  readonly active: boolean
  readonly destroyed: boolean
  readonly ground: boolean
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
  Reflect.ownKeys(value).every(key => typeof key === 'string' && (keys.includes(key) || optional.includes(key)))
function invalid(detail: string): never {
  throw new Error(`Authority native item publication: ${detail}`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function copyObject(value: NativeItemObject): NativeItemObject {
  return { ...value, location: [...value.location], offset: [...value.offset] }
}

/** Hash only deterministic public presentation. Native PRO/MOB source hashes,
 * source filenames, recipes and the full raw object remain server-private. */
export function nativeItemTemplateDeclaration(sourceRaw: unknown): NativeItemTemplateDeclaration {
  const document = nativeItemTemplateDocument(sourceRaw),
    templateHash = createHash('sha256').update(nativeItemDocumentText(document)).digest('hex')
  return { prototypeId: document.Base.prototype, type: document.Base.type, templateHash, document }
}

/** One audience/connection owns one instance. Only committed snapshots call
 * project(). It caches disclosure history, never authoritative gameplay or
 * checkpoint state. Reconnecting creates a fresh audience and learns nothing
 * about items which are now held privately by another player or stock holder. */
export default class AuthorityNativeItemPublication {
  readonly templates: readonly NativeItemTemplateDeclaration[]
  private readonly byHash = new Map<string, NativeItemTemplateDeclaration>()
  private known = new Map<string, NativeItemObject>()
  constructor(definitions: readonly NativeItemTemplateDefinition[]) {
    if (!Array.isArray(definitions) || definitions.length > 4096) invalid('invalid public template definitions')
    for (const definition of definitions) {
      if (!exact(definition, ['prototypeId', 'type', 'document'], ['templateHash']))
        invalid('invalid public template definition')
      const document = readNativeItemTemplateDocument(definition.document),
        templateHash = createHash('sha256').update(nativeItemDocumentText(document)).digest('hex')
      if (
        document.Base.prototype !== definition.prototypeId ||
        document.Base.type !== definition.type ||
        (definition.templateHash !== undefined &&
          (!nativeItemHash(definition.templateHash) || definition.templateHash !== templateHash))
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
          nativeItemDocumentText(previous.document) !== nativeItemDocumentText(document))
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

  project(records: readonly NativeItemPublicationRecord[], activeMapId: string): NativeItemSnapshot {
    // Private birth services each retain up to 65,536 identities. The public
    // roster remains separately bounded by the wire codec; a large never-seen
    // stock population must not expire an otherwise small audience snapshot.
    if (!nativeItemMapId(activeMapId) || !Array.isArray(records) || records.length > 262144)
      invalid('invalid committed publication input')
    const sources = new Map<string, NativeItemPublicationRecord>()
    for (const source of records) {
      if (
        !exact(source, [
          'id',
          'prototypeId',
          'templateHash',
          'active',
          'destroyed',
          'ground',
          'mapId',
          'location',
          'offset',
          'wading',
        ]) ||
        !nativeItemObjectId(source.id) ||
        sources.has(source.id) ||
        !nativeItemInt32(source.prototypeId) ||
        !nativeItemHash(source.templateHash) ||
        this.byHash.get(source.templateHash)?.prototypeId !== source.prototypeId ||
        typeof source.active !== 'boolean' ||
        typeof source.destroyed !== 'boolean' ||
        typeof source.ground !== 'boolean' ||
        (source.destroyed && source.ground) ||
        (!source.active && (source.destroyed || source.ground)) ||
        !nativeItemMapId(source.mapId) ||
        !nativeItemPosition(source.location) ||
        !nativeItemOffset(source.offset) ||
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
        ground: source.ground,
        mapId: source.mapId,
        location: [...source.location],
        offset: [...source.offset],
        wading: source.wading,
      })
    }
    if ([...this.known.keys()].some(id => !sources.has(id))) invalid('known retained source omitted')
    const next = new Map<string, NativeItemObject>()
    for (const source of sources.values()) {
      const previous = this.known.get(source.id),
        visible = source.active && !source.destroyed && source.ground && source.mapId === activeMapId
      if (visible)
        next.set(source.id, {
          id: source.id,
          prototypeId: source.prototypeId,
          templateHash: source.templateHash,
          mapId: source.mapId,
          location: [...source.location],
          offset: [...source.offset],
          wading: source.wading,
          state: 'ground',
        })
      else if (previous)
        next.set(source.id, {
          ...copyObject(previous),
          state: !source.active ? 'inactive' : source.destroyed ? 'destroyed' : 'hidden',
        })
    }
    // Hidden/destroyed/inactive known rows still consume the protocol8
    // connection lifetime budget. Never-public private rows consume none.
    // Check only after all shared source records and retained IDs validate.
    if (next.size > NATIVE_ITEM_OBJECT_LIMIT) throw new NativeItemAudienceLimitError(next.size)
    // Decode the complete candidate before replacing the disclosure cache.
    // Failed later rows must not announce earlier valid rows accidentally.
    const snapshot = readNativeItemSnapshot({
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
