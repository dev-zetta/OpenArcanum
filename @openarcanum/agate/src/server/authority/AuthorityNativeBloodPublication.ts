// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  nativeBloodCurrentArt,
  nativeBloodTemplateIdentityText,
  nativeBloodDocumentText,
  nativeBloodTemplateDocument,
  readNativeBloodTemplateDocument,
  type NativeBloodTemplateDocument,
} from '../../shared/entity/NativeBloodPresentation'
import {
  nativeBloodHash,
  nativeBloodInt32,
  nativeBloodMapId,
  nativeBloodObjectId,
  nativeBloodOffset,
  nativeBloodPosition,
  NATIVE_BLOOD_OBJECT_LIMIT,
  readNativeBloodSnapshot,
  type NativeBloodObject,
  type NativeBloodSnapshot,
  type NativeBloodTemplateDeclaration,
} from '../../shared/entity/NativeBloodProjection'

/** A connection-local capacity fault. Shared source/projection invariant
 * failures remain ordinary errors and must not retire unrelated audiences. */
export class NativeBloodAudienceLimitError extends Error {
  readonly code = 'NATIVE_BLOOD_AUDIENCE_LIMIT'
  readonly limit = NATIVE_BLOOD_OBJECT_LIMIT
  constructor(readonly identities: number) {
    super(
      'Native blood audience lifetime identity budget exceeded (' +
        identities +
        ' > ' +
        NATIVE_BLOOD_OBJECT_LIMIT +
        ')',
    )
    this.name = 'NativeBloodAudienceLimitError'
  }
}

export interface NativeBloodTemplateDefinition {
  readonly frameCount: number
  readonly prototypeId: number
  readonly type: 'Scenery'
  readonly document: NativeBloodTemplateDocument
  readonly templateHash?: string
}
/** Private server inputs. Only a source-backed producer may supply these;
 * this service implements disclosure policy, not gameplay/source admission. */
export interface NativeBloodPublicationRecord {
  readonly currentAid: number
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
  throw new Error(`Authority native blood publication: ${detail}`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function copyObject(value: NativeBloodObject): NativeBloodObject {
  return { ...value, location: [...value.location], offset: [...value.offset] }
}

/** Hash only deterministic public presentation. Native PRO/MOB source hashes,
 * source filenames, recipes and the full raw object remain server-private. */
export function nativeBloodTemplateDeclaration(sourceRaw: unknown, frameCount = 1): NativeBloodTemplateDeclaration {
  const document = nativeBloodTemplateDocument(sourceRaw),
    templateHash = createHash('sha256').update(nativeBloodTemplateIdentityText(document, frameCount)).digest('hex')
  return { frameCount, prototypeId: document.Base.prototype, type: document.Base.type, templateHash, document }
}

/** One audience/connection owns one instance. Only committed snapshots call
 * project(). It caches disclosure history, never authoritative gameplay or
 * checkpoint state. Reconnecting creates a fresh audience and learns nothing
 * about blood objects which have never been visible to that connection. */
export default class AuthorityNativeBloodPublication {
  readonly templates: readonly NativeBloodTemplateDeclaration[]
  private readonly byHash = new Map<string, NativeBloodTemplateDeclaration>()
  private known = new Map<string, NativeBloodObject>()
  constructor(definitions: readonly NativeBloodTemplateDefinition[]) {
    if (!array(definitions, 4096)) invalid('invalid public template definitions')
    for (const definition of definitions) {
      if (!exact(definition, ['prototypeId', 'type', 'document', 'frameCount'], ['templateHash']))
        invalid('invalid public template definition')
      const document = readNativeBloodTemplateDocument(definition.document),
        templateHash = createHash('sha256')
          .update(nativeBloodTemplateIdentityText(document, definition.frameCount))
          .digest('hex')
      if (
        document.Base.prototype !== definition.prototypeId ||
        document.Base.type !== definition.type ||
        (definition.templateHash !== undefined &&
          (!nativeBloodHash(definition.templateHash) || definition.templateHash !== templateHash))
      )
        invalid('template identity or hash changed')
      const declaration = freeze({
          frameCount: definition.frameCount,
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
          nativeBloodDocumentText(previous.document) !== nativeBloodDocumentText(document))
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

  project(records: readonly NativeBloodPublicationRecord[], activeMapId: string): NativeBloodSnapshot {
    // Private source records and audience disclosure have separate budgets.
    if (!nativeBloodMapId(activeMapId) || !array(records, 262144)) invalid('invalid committed publication input')
    const sources = new Map<string, NativeBloodPublicationRecord>()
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
          'currentAid',
        ]) ||
        !nativeBloodObjectId(source.id) ||
        sources.has(source.id) ||
        !nativeBloodInt32(source.prototypeId) ||
        !nativeBloodHash(source.templateHash) ||
        this.byHash.get(source.templateHash)?.prototypeId !== source.prototypeId ||
        typeof source.active !== 'boolean' ||
        typeof source.destroyed !== 'boolean' ||
        typeof source.visible !== 'boolean' ||
        (source.destroyed && source.visible) ||
        (!source.active && (source.destroyed || source.visible)) ||
        !nativeBloodMapId(source.mapId) ||
        !nativeBloodPosition(source.location) ||
        !nativeBloodOffset(source.offset) ||
        typeof source.wading !== 'boolean'
      )
        invalid('invalid or duplicate retained source record')
      nativeBloodCurrentArt(
        this.byHash.get(source.templateHash)!.document.Visual.classes.current,
        this.byHash.get(source.templateHash)!.frameCount,
        source.currentAid,
      )
      const previous = this.known.get(source.id)
      if (previous && (source.prototypeId !== previous.prototypeId || source.templateHash !== previous.templateHash))
        invalid('retained source identity changed')
      sources.set(source.id, {
        currentAid: source.currentAid,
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
    const next = new Map<string, NativeBloodObject>()
    for (const source of sources.values()) {
      const previous = this.known.get(source.id),
        visible = source.active && !source.destroyed && source.visible && source.mapId === activeMapId
      if (visible)
        next.set(source.id, {
          currentAid: source.currentAid,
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
    if (next.size > NATIVE_BLOOD_OBJECT_LIMIT) throw new NativeBloodAudienceLimitError(next.size)
    // Decode the complete candidate before replacing the disclosure cache.
    // Failed later rows must not announce earlier valid rows accidentally.
    const snapshot = readNativeBloodSnapshot({
      version: 2,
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
