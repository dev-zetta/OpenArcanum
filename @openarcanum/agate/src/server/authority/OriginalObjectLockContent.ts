// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { VerifiedOriginalGroundObject } from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import type { OriginalSourceSpan } from '@openarcanum/original-formats/maps/OriginalObject'
import Entity from '../../shared/entity/Entity'
import Prototype from '../../shared/entity/Prototype'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import {
  readOwnedRegistryProperty,
  readOwnedRegistryGenerationMetadata,
  registryMapGet,
  registryMapValues,
} from '../../shared/entity/OwnedRegistryGeneration'
import { originalCanonicalPrototypeSourceDocumentIdentity } from './OriginalInventoryRecipePrototypes'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningArray,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'

export interface OriginalObjectLockField {
  /** Signed serialized DWORD, not a merged runtime component value. */
  readonly value: number
  readonly origin: 'instance' | 'prototype'
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly span: Readonly<OriginalSourceSpan & { presence?: 0 | 1 }>
}
export interface OriginalObjectLockSource {
  readonly id: string
  readonly mapId: string
  readonly type: 'Portal' | 'Container'
  readonly typeId: 1 | 2
  readonly prototypeId: number
  /**49B290: low payload DWORD of the canonical PRO ObjectID minus20. */
  readonly basicPrototype: number
  readonly lockable: boolean
  readonly rawObjectId: string
  readonly source: Readonly<{ entry: string; sha256: string; storage: string }>
  readonly prototype: Readonly<{ entry: string; sha256: string }>
  readonly fields: Readonly<{
    flags: OriginalObjectLockField
    difficulty: OriginalObjectLockField
    keyId: OriginalObjectLockField
    notifyNpc: OriginalObjectLockField
    currentAid: OriginalObjectLockField
  }>
}
/** Initial metadata only. It cannot grant a current flag/art write, native
 * reference, object visibility, timer, skill execution or checkpoint restore. */
export interface OriginalObjectLockContent {
  readonly profile: 'source-object-lock-content-v1'
  readonly version: 1
  readonly identity: string
  readonly objects: readonly OriginalObjectLockSource[]
  dispose(): void
}
export interface OriginalObjectLockContentBindings {
  readonly sources: OriginalGroundSources
  readonly manager: Manager
}
interface Member {
  readonly entity: WeakRef<Entity>
  readonly prototype: WeakRef<Prototype>
  readonly map: WeakRef<AuthorityMap>
  readonly lease: EntityAllocationLease
  readonly shape: AuthorityRawPlanningData
  readonly runtimeId: string
  readonly document: string
  readonly prototypeDocument: string
  readonly source: OriginalObjectLockSource
}
interface Binding {
  readonly sources: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<Manager>
  readonly members: ReadonlyMap<string, Member>
  readonly byEntity: WeakMap<object, Member>
}
const bindings = new WeakMap<object, Binding>()
const mapGet = Map.prototype.get,
  mapValues = Map.prototype.values
const allocation = Manager.prototype.captureEntityAllocation,
  leasePure = Manager.prototype.isEntityAllocationLeaseCallbackFree,
  documentIdentity = Manager.prototype.sourceDocumentIdentity
const flagNames = Object.freeze([
  'Locked',
  'Jammed',
  'MagicallyHeld',
  'NeverLocked',
  'AlwaysLocked',
  'LockedDay',
  'LockedNight',
  'Busted',
  'Sticky',
])
const containerFlagNames = Object.freeze([...flagNames, 'InvenSpawnOnce', 'InvenSpawnIndependent'])
function fail(detail: string): never {
  throw Object.assign(new Error(`Original object lock content: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_OBJECT_LOCK_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'nonproxy DATA required')
  const field = Object.getOwnPropertyDescriptor(value, key)
  check(field && Object.hasOwn(field, 'value'), `own DATA required: ${String(key)}`)
  return field.value
}
function tuple(value: OriginalObjectLockContentBindings): OriginalObjectLockContentBindings {
  check(
    value && typeof value === 'object' && !types.isProxy(value) && Reflect.ownKeys(value).length === 2,
    'exact Source bindings required',
  )
  const sources = own(value, 'sources') as OriginalGroundSources,
    manager = own(value, 'manager') as Manager
  assertOriginalGroundSources(sources)
  check(manager instanceof Manager && !types.isProxy(manager), 'genuine Source Manager required')
  return { sources, manager }
}
function registry(manager: Manager): ReadonlyMap<string, Entity> {
  const owned = readOwnedRegistryProperty<string, Entity>(manager, 'entities')
  if (owned) return owned
  const value = own(manager, 'entities')
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Object.getPrototypeOf(value) === Map.prototype &&
      Object.getOwnPropertyDescriptor(value, 'get') === undefined &&
      Object.getOwnPropertyDescriptor(Map.prototype, 'get')?.value === mapGet,
    'native Manager registry required',
  )
  return value as Map<string, Entity>
}
function get(registry: ReadonlyMap<string, Entity>, id: string): Entity | undefined {
  return readOwnedRegistryGenerationMetadata(registry) ? registryMapGet(registry, id) : mapGet.call(registry, id)
}
function values(registry: ReadonlyMap<string, Entity>): MapIterator<Entity> {
  return readOwnedRegistryGenerationMetadata(registry) ? registryMapValues(registry) : mapValues.call(registry)
}
function field(row: VerifiedOriginalGroundObject, name: string): OriginalObjectLockField {
  const record = Object.hasOwn(row.record.fields, name) ? row.record : row.prototype,
    value = own(record.fields, name),
    span = own(record.fieldSpans, name) as OriginalSourceSpan & { presence?: 0 | 1 }
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    `complete signed native field required: ${name}`,
  )
  check(
    span &&
      Number.isSafeInteger(span.offset) &&
      span.offset >= 0 &&
      span.length === 4 &&
      (span.presence === undefined || span.presence === 0 || span.presence === 1),
    `native DWORD source span required: ${name}`,
  )
  check(row.effectiveFields[name] === value, `effective native field differs: ${name}`)
  return Object.freeze({
    value,
    origin: record === row.record ? 'instance' : 'prototype',
    sourceEntry: record.sourceEntry,
    sourceSha256: record.sourceSha256,
    span: Object.freeze({ ...span }),
  })
}
function metadata(row: VerifiedOriginalGroundObject, mapId: string): OriginalObjectLockSource {
  check(
    (row.census.typeId === 1 || row.census.typeId === 2) &&
      row.census.type === (row.census.typeId === 1 ? 'Portal' : 'Container') &&
      row.prototype.serializedId.kind === 'prototype' &&
      row.prototype.serializedId.id === row.census.prototypeId,
    'exact Portal/Container canonical PRO identity required',
  )
  const prefix = row.census.typeId === 1 ? 'PORTAL_' : 'CONTAINER_',
    basicPrototype = (row.prototype.serializedId.id - 20) | 0
  return Object.freeze({
    id: row.census.relativePath,
    mapId,
    type: row.census.typeId === 1 ? 'Portal' : 'Container',
    typeId: row.census.typeId,
    prototypeId: row.census.prototypeId,
    basicPrototype,
    lockable: basicPrototype !== 0xbcf,
    rawObjectId: row.record.serializedId.raw,
    source: Object.freeze({
      entry: row.record.sourceEntry,
      sha256: row.record.sourceSha256,
      storage: row.record.storage,
    }),
    prototype: Object.freeze({ entry: row.prototype.sourceEntry, sha256: row.prototype.sourceSha256 }),
    fields: Object.freeze({
      flags: field(row, prefix + 'FLAGS'),
      difficulty: field(row, prefix + 'LOCK_DIFFICULTY'),
      keyId: field(row, prefix + 'KEY_ID'),
      notifyNpc: field(row, prefix + 'NOTIFY_NPC'),
      currentAid: field(row, 'CURRENT_AID'),
    }),
  })
}
function observe<T>(shape: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(shape)
  try {
    return body()
  } finally {
    assertAuthorityRawPlanningData(shape)
  }
}
function captureMember(
  sources: OriginalGroundSources,
  manager: Manager,
  entity: Entity,
  row: VerifiedOriginalGroundObject,
  source: OriginalObjectLockSource,
): Member {
  const shape = createAuthorityRawPlanningData(),
    read = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(shape, value, key)
  try {
    check(entity instanceof Entity && !types.isProxy(entity), 'genuine lockable Source allocation required')
    const runtimeId = read(entity, 'id'),
      map = read(entity, 'map') as AuthorityMap,
      base = read(entity, 'base'),
      part = read(entity, source.type === 'Portal' ? 'portal' : 'container')
    check(
      typeof runtimeId === 'string' &&
        read(entity, 'manager') === manager &&
        read(entity, 'sourcePath') === source.id &&
        read(map, 'id') === source.mapId &&
        read(base, 'type') === source.type &&
        read(base, 'prototype') === source.prototypeId &&
        part &&
        typeof part === 'object' &&
        get(registry(manager), runtimeId) === entity,
      'exact Source object/map/type required',
    )
    readAuthorityRawPlanningArray(shape, read(entity, 'components'))
    const flags = read(part, 'flags'),
      bits = readAuthorityRawPlanningFlags(shape, flags, source.type === 'Portal' ? flagNames : containerFlagNames)
    check(
      bits === source.fields.flags.value >>> 0 &&
        read(part, 'lockDifficulty') === source.fields.difficulty.value &&
        read(part, source.type === 'Portal' ? 'keyID' : 'keyId') === source.fields.keyId.value &&
        read(part, source.type === 'Portal' ? 'notifyNPC' : 'notifyNpc') === source.fields.notifyNpc.value,
      'initial converted lock fields differ from native bytes',
    )
    for (const name of ['has', 'hasAny', Symbol.iterator]) read(flags, name)
    const visual = read(entity, 'visual'),
      current = read(read(visual, 'classes'), 'current')
    check(
      read(current, 'rawId') === source.fields.currentAid.value >>> 0,
      'initial converted current ART differs from native bytes',
    )
    const prototypes = read(manager, 'prototypes'),
      canonical = mapGet.call(prototypes, String(source.prototypeId)) as Prototype,
      witness = sources.prototypeDocument(source.mapId, source.prototypeId)
    check(
      canonical instanceof Prototype &&
        !types.isProxy(canonical) &&
        read(canonical, 'manager') === manager &&
        read(read(canonical, 'base'), 'prototype') === source.prototypeId &&
        read(prototypes, 'get') === mapGet &&
        witness,
      'genuine canonical PRO witness required',
    )
    const document = entitySourceDocumentIdentity(row.projectedDocument)
    check(
      observe(shape, () => documentIdentity.call(manager, entity)) === document &&
        observe(shape, () => originalCanonicalPrototypeSourceDocumentIdentity(manager, canonical)) ===
          witness.sourceDocumentIdentity,
      'loader Source MOB/SEC or canonical PRO document differs',
    )
    const lease = observe(shape, () => allocation.call(manager, entity))
    return {
      entity: new WeakRef(entity),
      prototype: new WeakRef(canonical),
      map: new WeakRef(map),
      lease,
      shape,
      runtimeId,
      document,
      prototypeDocument: witness.sourceDocumentIdentity,
      source,
    }
  } catch (error) {
    disposeAuthorityRawPlanningData(shape)
    throw error
  }
}
function scope(content: OriginalObjectLockContent): {
  binding: Binding
  sources: OriginalGroundSources
  manager: Manager
} {
  const binding = content && typeof content === 'object' && !types.isProxy(content) ? bindings.get(content) : undefined
  check(binding, 'uncaptured or disposed lock content')
  const sources = binding.sources.deref(),
    manager = binding.manager.deref()
  check(sources && manager, 'Source lock owners expired')
  assertOriginalGroundSources(sources)
  return { binding, sources, manager }
}
function review(manager: Manager, member: Member): Entity {
  const entity = member.entity.deref(),
    prototype = member.prototype.deref(),
    map = member.map.deref()
  check(
    entity && prototype && map && leasePure.call(manager, entity, member.lease),
    'Source lock allocation lease expired',
  )
  assertAuthorityRawPlanningData(member.shape)
  check(
    observe(member.shape, () => member.lease.isCurrent()) &&
      get(registry(manager), member.runtimeId) === entity &&
      entity.map === map &&
      map.id === member.source.mapId &&
      entity.sourcePath === member.source.id &&
      mapGet.call(manager.prototypes, String(member.source.prototypeId)) === prototype,
    'Source lock allocation/map/canonical PRO changed',
  )
  check(
    observe(member.shape, () => documentIdentity.call(manager, entity)) === member.document &&
      observe(member.shape, () => originalCanonicalPrototypeSourceDocumentIdentity(manager, prototype)) ===
        member.prototypeDocument,
    'Source lock loader documents changed',
  )
  return entity
}
function dispose(this: OriginalObjectLockContent): void {
  const binding = bindings.get(this)
  if (!binding) return
  bindings.delete(this)
  for (const member of binding.members.values()) disposeAuthorityRawPlanningData(member.shape)
}
export function assertOriginalObjectLockContent(
  content: OriginalObjectLockContent,
  expected: OriginalObjectLockContentBindings,
): void {
  const actual = tuple(expected),
    current = scope(content)
  check(current.sources === actual.sources && current.manager === actual.manager, 'foreign Source lock world')
}
/** Fresh selected field/lease read. Identical IDs, prototypes and JSON in a
 * second Manager are not members of this content's captured allocation. */
export function readOriginalObjectLockSource(
  content: OriginalObjectLockContent,
  entity: AuthorityEntity,
): OriginalObjectLockSource | null {
  const { binding, manager } = scope(content)
  if (!entity || typeof entity !== 'object' || types.isProxy(entity)) return null
  const member = binding.byEntity.get(entity)
  if (!member) return null
  check(review(manager, member) === (entity as unknown), 'Source lock allocation differs')
  return member.source
}
/** Passive source/allocation fence, valid after a script draft is revoked.
 * This is a read participant; undo never mutates or reinstates a source row. */
export function prepareOriginalObjectLockSourceReview(
  content: OriginalObjectLockContent,
  entity: AuthorityEntity,
): PreparedScriptParticipant {
  const current = scope(content),
    member = current.binding.byEntity.get(entity)
  check(
    member && review(current.manager, member) === (entity as unknown),
    'actual captured Source lock member required',
  )
  const weak = new WeakRef(content),
    expected = current.binding,
    manager = new WeakRef(current.manager),
    validate = () => {
      const held = weak.deref()
      check(held, 'Source lock content expired')
      const live = scope(held)
      check(live.binding === expected && live.manager === manager.deref(), 'Source lock owner changed')
      review(live.manager, member)
    }
  return { preflightApply: validate, apply: validate, rollback() {} }
}
/** Capture every loaded SEC/MOB Portal and Container after any trusted fixed
 * allocation protection, and before startup gameplay changes.
 * Ground supplies the already independently parsed, hash-verified bytes; the
 * actual loader documents, inherited fields and allocation are joined here. */
export function captureOriginalObjectLockContent(
  expected: OriginalObjectLockContentBindings,
): OriginalObjectLockContent {
  const { sources, manager } = tuple(expected)
  assertOriginalGroundSourcesInitialManager(sources, manager)
  const byPath = new Map<string, Entity>()
  for (const entity of values(registry(manager))) {
    check(entity instanceof Entity && !types.isProxy(entity), 'genuine Source registry allocation required')
    if (entity.base.type !== 'Portal' && entity.base.type !== 'Container') continue
    check(!byPath.has(entity.sourcePath), 'duplicate Source lock path')
    byPath.set(entity.sourcePath, entity)
  }
  const members = new Map<string, Member>(),
    byEntity = new WeakMap<object, Member>()
  try {
    for (const map of sources.maps)
      for (const row of map.proof.objects) {
        if (row.census.typeId !== 1 && row.census.typeId !== 2) continue
        const source = metadata(row, map.mapId),
          entity = byPath.get(source.id)
        check(entity && !members.has(source.id), 'loaded Source lock object absent or ambiguous')
        const member = captureMember(sources, manager, entity, row, source)
        members.set(source.id, member)
        byEntity.set(entity, member)
      }
    check(members.size === byPath.size, 'loaded lock object has no genuine native Source row')
    assertOriginalGroundSourcesInitialManager(sources, manager)
    for (const member of members.values()) review(manager, member)
    const objects = Object.freeze(
        [...members.values()].map(member => member.source).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
      ),
      content: OriginalObjectLockContent = Object.freeze({
        profile: 'source-object-lock-content-v1',
        version: 1,
        identity: createHash('sha256')
          .update(JSON.stringify([sources.identity, objects]))
          .digest('hex'),
        objects,
        dispose,
      })
    bindings.set(content, { sources: new WeakRef(sources), manager: new WeakRef(manager), members, byEntity })
    return content
  } catch (error) {
    for (const member of members.values()) disposeAuthorityRawPlanningData(member.shape)
    throw error
  }
}
