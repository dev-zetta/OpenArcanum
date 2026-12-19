// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  encodeOriginalObject,
  encodeOriginalObjectId,
  parseOriginalObject,
  ORIGINAL_OBJECT_SCHEMAS,
  type OriginalObjectRecord,
  type OriginalObjectId,
  type OriginalFieldValue,
  type OriginalFieldDefinition,
} from './OriginalObject.cjs'
import { resolveOriginalEntityFields } from './OriginalEntityProjection.cjs'
import { parseMes } from '../scripts/BinaryScript.cjs'

export interface OriginalSocialRegistryEntry {
  readonly sourcePath: string
  readonly mapId: string
  readonly type: string
  readonly prototype: number
  readonly role: 'source' | 'controlled-prototype'
  readonly originalId: OriginalObjectId
}
export interface OriginalSocialActorInput {
  readonly sourcePath: string
  readonly mapId: string
  readonly record: OriginalObjectRecord
  readonly prototype: OriginalObjectRecord
}
export interface OriginalSocialMesSource {
  readonly sourceEntry: string
  readonly bytes: Uint8Array
}
export interface OriginalSocialReference {
  readonly field: string
  readonly slot: number | null
  readonly target: string | null
}
export interface OriginalSocialActor {
  readonly sourcePath: string
  readonly mapId: string
  readonly type: 'Pc' | 'Npc'
  readonly prototype: number
  readonly role: 'source' | 'controlled-prototype'
  readonly source: {
    readonly sourceEntry: string
    readonly sourceSha256: string
    readonly storage: string
    readonly span: { readonly offset: number; readonly length: number }
  }
  readonly prototypeSource: { readonly sourceEntry: string; readonly sourceSha256: string }
  readonly schemaSha256: string
  readonly schema: readonly OriginalFieldDefinition[]
  /** Every original schema field is resolved. Null, empty sparse arrays, holes,
   * raw ObjectIDs, mask words and source field presence remain distinct. */
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly fieldOrigins: Readonly<
    Record<
      string,
      {
        readonly from: 'instance' | 'prototype'
        readonly source: { readonly offset: number; readonly length: number }
        readonly presence?: 0 | 1
      }
    >
  >
  readonly references: readonly OriginalSocialReference[]
}
export interface OriginalSocialCatalog {
  readonly format: 'openarcanum-original-social-catalog'
  readonly version: 1
  readonly sourceProfile: string
  readonly registry: readonly OriginalSocialRegistryEntry[]
  readonly actors: readonly OriginalSocialActor[]
  readonly aiPackets: {
    readonly sourceEntry: string
    readonly sourceSha256: string
    readonly rows: readonly { readonly id: number; readonly text: string; readonly values: readonly number[] }[]
  }
  readonly effectRules: {
    readonly sourceEntry: string
    readonly sourceSha256: string
    readonly rows: readonly { readonly id: number; readonly text: string; readonly textSha256: string }[]
  }
}
export interface OriginalSocialDescriptor {
  readonly format: 'openarcanum-original-social-module'
  readonly version: 1
  readonly catalog: string
  readonly sha256: string
}
export class OriginalSocialCatalogError extends Error {
  constructor(
    detail: string,
    readonly sourcePath?: string,
    readonly field?: string,
  ) {
    super(`Original social catalog${sourcePath ? ` ${sourcePath}` : ''}${field ? ` ${field}` : ''}: ${detail}`)
    this.name = 'OriginalSocialCatalogError'
  }
}
export const ORIGINAL_SOCIAL_CATALOG_LIMITS = Object.freeze({
  maxActors: 65536,
  maxRegistry: 65536,
  maxBytes: 32 * 1024 * 1024,
})
const fail = (detail: string, sourcePath?: string, field?: string): never => {
  throw new OriginalSocialCatalogError(detail, sourcePath, field)
}
const digest = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const own = (object: object, key: string) => Object.hasOwn(object, key)
function path(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => part.length > 0 && part !== '.' && part !== '..')
  )
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
/** Stable key order; source arrays and sparse slot order remain untouched. */
export function canonicalOriginalSocialJson(value: unknown): string {
  const canonical = (item: unknown): unknown => {
    if (
      item === null ||
      typeof item === 'string' ||
      typeof item === 'boolean' ||
      (typeof item === 'number' && Number.isFinite(item))
    )
      return item
    if (Array.isArray(item)) return item.map(canonical)
    if (!item || typeof item !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(item)))
      return fail('Catalog contains a non-JSON value')
    return Object.fromEntries(
      Object.keys(item)
        .sort(compare)
        .map(key => [key, canonical((item as Record<string, unknown>)[key])]),
    )
  }
  return JSON.stringify(canonical(value), null, 2) + '\n'
}
function checkedSource(record: OriginalObjectRecord): void {
  if (!record || !path(record.sourceEntry) || !/^[a-f0-9]{64}$/.test(record.sourceSha256))
    return fail('Invalid original source declaration', record?.sourceEntry)
  const bytes = encodeOriginalObject(record),
    reparsed = parseOriginalObject(bytes, { storage: record.storage, sourceEntry: record.sourceEntry })
  if (
    digest(bytes) !== record.sourceSha256 ||
    record.source.offset !== 0 ||
    record.source.length !== bytes.length ||
    canonicalOriginalSocialJson(record.fields) !== canonicalOriginalSocialJson(reparsed.fields) ||
    canonicalOriginalSocialJson(record.fieldSpans) !== canonicalOriginalSocialJson(reparsed.fieldSpans)
  )
    fail('Parsed original record/spans no longer match its exact source bytes', record.sourceEntry)
}
function ids(value: OriginalFieldValue, field: string, sourcePath: string): readonly { slot: number; value: number }[] {
  if (value === null) return [] // Explicit null retained in fields; no absent field fallback.
  if (typeof value !== 'object' || value.kind !== 'sparse-array' || value.elementSize !== 4)
    return fail('Expected original sparse INT32 array', sourcePath, field)
  return value.entries.map(row => {
    if (typeof row.value !== 'string' || row.bytes !== row.value || !/^[0-9a-f]{8}$/.test(row.bytes))
      return fail('Invalid retained INT32 bytes', sourcePath, field)
    return { slot: row.slot, value: Buffer.from(row.bytes, 'hex').readInt32LE() }
  })
}
function mes(source: OriginalSocialMesSource): Map<number, string> {
  if (
    !source ||
    !path(source.sourceEntry) ||
    !(source.bytes instanceof Uint8Array) ||
    source.bytes.length > ORIGINAL_SOCIAL_CATALOG_LIMITS.maxBytes
  )
    return fail('Invalid source MES declaration')
  const result = new Map<number, string>()
  for (const row of parseMes(source.bytes)) {
    if (!integer(row.id) || row.id < 0 || result.has(row.id))
      return fail('Duplicate or invalid source MES identity', source.sourceEntry)
    result.set(row.id, row.text)
  }
  return result
}
/** Exact source facts only. This converter does not infer effective stats,
 * controllers, training, wait deadlines, display names, or gameplay membership. */
export function prepareOriginalSocialCatalog(options: {
  readonly sourceProfile: string
  readonly registry: readonly OriginalSocialRegistryEntry[]
  readonly actors: readonly OriginalSocialActorInput[]
  readonly aiPackets: OriginalSocialMesSource
  readonly effectRules: OriginalSocialMesSource
  readonly catalogPath?: string
}): { readonly catalog: OriginalSocialCatalog; readonly descriptor: OriginalSocialDescriptor; readonly bytes: Buffer } {
  if (
    !options ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(options.sourceProfile) ||
    !Array.isArray(options.registry) ||
    options.registry.length < 1 ||
    options.registry.length > ORIGINAL_SOCIAL_CATALOG_LIMITS.maxRegistry ||
    !Array.isArray(options.actors) ||
    options.actors.length < 1 ||
    options.actors.length > ORIGINAL_SOCIAL_CATALOG_LIMITS.maxActors ||
    !path(options.catalogPath ?? 'rules/OriginalSocialCatalog.json')
  )
    fail('Invalid catalog declaration')
  const byPath = new Map<string, OriginalSocialRegistryEntry>(),
    byGuid = new Map<string, OriginalSocialRegistryEntry>()
  for (const row of options.registry) {
    if (
      !row ||
      !path(row.sourcePath) ||
      !path(row.mapId) ||
      row.mapId.includes('/') ||
      !integer(row.prototype) ||
      row.prototype < 0 ||
      !ORIGINAL_OBJECT_SCHEMAS.some(schema => schema.name === row.type) ||
      byPath.has(row.sourcePath) ||
      !['source', 'controlled-prototype'].includes(row.role)
    )
      fail('Invalid/duplicate registered original object', row?.sourcePath)
    // Also checks that normalized identity agrees with all retained raw bytes.
    if (encodeOriginalObjectId(row.originalId).toString('hex') !== row.originalId.raw)
      return fail('Normalized ObjectID differs from retained source bytes', row.sourcePath)
    if (row.role === 'controlled-prototype') {
      if (
        row.type !== 'Pc' ||
        row.originalId.kind !== 'prototype' ||
        row.originalId.id !== row.prototype ||
        row.sourcePath !== `${row.prototype}.json`
      )
        fail('Controlled prototype requires an explicit original PC template identity', row.sourcePath)
    } else if (row.originalId.kind === 'guid') {
      if (
        byGuid.has(row.originalId.id) ||
        !row.sourcePath.endsWith(`/${row.type}/${row.originalId.id}.json`) ||
        !row.sourcePath.startsWith(`${row.mapId}/Sector/`)
      )
        fail('Duplicate GUID or noncanonical registered source path', row.sourcePath)
      byGuid.set(row.originalId.id, row)
    } else if (
      row.originalId.kind !== 'null' ||
      !new RegExp(`/` + row.type + `/static-[a-f0-9]{64}\\.json$`).test(row.sourcePath) ||
      !row.sourcePath.startsWith(`${row.mapId}/Sector/`)
    )
      fail('Registered source object lacks a preserved GUID/static identity', row.sourcePath)
    byPath.set(row.sourcePath, row)
  }
  const selected = new Set<string>(),
    usedAi = new Set<number>(),
    usedEffects = new Set<number>()
  const actors = [...options.actors]
    .sort((a, b) => compare(a.sourcePath, b.sourcePath))
    .map((input): OriginalSocialActor => {
      const registered = byPath.get(input.sourcePath)
      if (!registered) return fail('Actor is absent from the registered world', input.sourcePath)
      if (
        !['Pc', 'Npc'].includes(registered.type) ||
        selected.has(input.sourcePath) ||
        input.mapId !== registered.mapId ||
        input.record.type !== registered.type ||
        input.record.prototype !== registered.prototype ||
        (registered.role === 'controlled-prototype'
          ? input.record.storage !== 'prototype'
          : input.record.storage !== 'mobile') ||
        encodeOriginalObjectId(input.record.serializedId).toString('hex') !==
          encodeOriginalObjectId(registered.originalId).toString('hex')
      )
        fail('Actor does not match its registered source identity', input.sourcePath)
      checkedSource(input.record)
      checkedSource(input.prototype)
      selected.add(input.sourcePath)
      if (registered.role === 'controlled-prototype' && input.record.sourceSha256 !== input.prototype.sourceSha256)
        return fail('Controlled PC source must be its exact original prototype', input.sourcePath)
      const fields = resolveOriginalEntityFields(input.record, input.prototype),
        schema = ORIGINAL_OBJECT_SCHEMAS[input.record.typeId]!.sections.flatMap(section => section.fields)
      if (
        Object.keys(fields).length !== schema.length ||
        schema.some(field => !own(input.prototype.fields, field.name) || !own(fields, field.name))
      )
        fail('Prototype/instance resolution is incomplete; absent is not zero', input.sourcePath)
      const fieldOrigins: Record<
        string,
        { from: 'instance' | 'prototype'; source: { offset: number; length: number }; presence?: 0 | 1 }
      > = {}
      const references: OriginalSocialReference[] = []
      const reference = (field: string, slot: number | null, value: OriginalFieldValue): void => {
        if (value === null || (typeof value === 'object' && value.kind === 'null')) {
          references.push({ field, slot, target: null })
          return
        }
        if (typeof value !== 'object' || value.kind !== 'guid')
          return fail('Reference is not a resolved source GUID/null', input.sourcePath, field)
        const target = byGuid.get(value.id)
        if (!target) return fail(`Reference ${value.id} is outside the registered world`, input.sourcePath, field)
        references.push({ field, slot, target: target.sourcePath })
      }
      for (const field of schema) {
        const from =
            input.record.storage !== 'prototype' && own(input.record.fields, field.name) ? 'instance' : 'prototype',
          origin = (from === 'instance' ? input.record : input.prototype).fieldSpans[field.name]
        if (!origin) fail('Missing original source field span', input.sourcePath, field.name)
        fieldOrigins[field.name] = {
          from,
          source: { offset: origin.offset, length: origin.length },
          ...(origin.presence === undefined ? {} : { presence: origin.presence }),
        }
        const value = fields[field.name]!
        if (field.storage === 'h') reference(field.name, null, value)
        if (field.storage === 'ah' && value !== null) {
          if (typeof value !== 'object' || value.kind !== 'sparse-array' || value.elementSize !== 24)
            return fail('Invalid source reference array', input.sourcePath, field.name)
          for (const entry of value.entries) {
            if (typeof entry.value === 'string')
              return fail('Invalid source ObjectID array value', input.sourcePath, field.name)
            reference(field.name, entry.slot, entry.value)
          }
        }
      }
      for (const row of ids(fields.CRITTER_EFFECTS_IDX!, 'CRITTER_EFFECTS_IDX', input.sourcePath)) {
        if (row.value < 0) fail('Negative source effect identity', input.sourcePath)
        usedEffects.add(row.value)
      }
      if (registered.type === 'Npc') {
        const value = fields.NPC_AI_DATA
        if (!integer(value) || value < 0) return fail('Invalid source AI packet identity', input.sourcePath)
        usedAi.add(value)
      }
      return {
        sourcePath: input.sourcePath,
        mapId: input.mapId,
        type: registered.type as 'Pc' | 'Npc',
        prototype: input.record.prototype,
        role: registered.role,
        source: {
          sourceEntry: input.record.sourceEntry,
          sourceSha256: input.record.sourceSha256,
          storage: input.record.storage,
          span: { ...input.record.source },
        },
        prototypeSource: { sourceEntry: input.prototype.sourceEntry, sourceSha256: input.prototype.sourceSha256 },
        schemaSha256: digest(JSON.stringify(schema)),
        schema: structuredClone(schema),
        fields,
        fieldOrigins,
        references,
      }
    })
  if ([...byPath.values()].some(row => ['Pc', 'Npc'].includes(row.type) && !selected.has(row.sourcePath)))
    fail('Every registered original PC/NPC must have resolved source facts')
  const ai = mes(options.aiPackets),
    effects = mes(options.effectRules)
  const aiRows = [...usedAi]
    .sort((a, b) => a - b)
    .map(id => {
      const text = ai.get(id)
      if (text === undefined || !/^\s*[+-]?\d+(?:\s+[+-]?\d+){16}\s*$/.test(text))
        return fail(`AI packet${id} requires all17 original INT32 values`, options.aiPackets.sourceEntry)
      const values = text.trim().split(/\s+/).map(Number)
      if (!values.every(integer)) return fail(`AI packet${id} exceeds INT32`, options.aiPackets.sourceEntry)
      return { id, text, values }
    })
  const effectRows = [...usedEffects]
    .sort((a, b) => a - b)
    .map(id => {
      const text = effects.get(id)
      if (text === undefined) return fail(`Missing source effect row${id}`, options.effectRules.sourceEntry)
      return { id, text, textSha256: digest(text) }
    })
  const catalog: OriginalSocialCatalog = freeze({
    format: 'openarcanum-original-social-catalog',
    version: 1,
    sourceProfile: options.sourceProfile,
    registry: structuredClone([...byPath.values()].sort((a, b) => compare(a.sourcePath, b.sourcePath))),
    actors,
    aiPackets: {
      sourceEntry: options.aiPackets.sourceEntry,
      sourceSha256: digest(options.aiPackets.bytes),
      rows: aiRows,
    },
    effectRules: {
      sourceEntry: options.effectRules.sourceEntry,
      sourceSha256: digest(options.effectRules.bytes),
      rows: effectRows,
    },
  })
  const bytes = Buffer.from(canonicalOriginalSocialJson(catalog))
  if (bytes.length > ORIGINAL_SOCIAL_CATALOG_LIMITS.maxBytes) fail('Catalog exceeds byte budget')
  const descriptor: OriginalSocialDescriptor = freeze({
    format: 'openarcanum-original-social-module',
    version: 1,
    catalog: options.catalogPath ?? 'rules/OriginalSocialCatalog.json',
    sha256: digest(bytes),
  })
  return Object.freeze({ catalog, bytes, descriptor })
}
