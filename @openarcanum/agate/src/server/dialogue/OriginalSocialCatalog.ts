// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import PartyMembership, { type PartySnapshot, type PartyActorDefinition } from '../authority/PartyMembership'
import OriginalReaction, {
  type OriginalReactionSnapshot,
  type OriginalReactionActor,
} from '../authority/OriginalReaction'

export type OriginalSocialObjectId = { readonly raw: string } & (
  | { readonly kind: 'null' | 'blocked' }
  | { readonly kind: 'prototype'; readonly id: number }
  | { readonly kind: 'guid'; readonly id: string }
  | {
      readonly kind: 'position'
      readonly x: number
      readonly y: number
      readonly temporaryId: number
      readonly map: number
    }
)
export interface OriginalSocialSparseArray {
  readonly kind: 'sparse-array'
  readonly elementSize: number
  readonly serializedBitsetId: number
  readonly mask: readonly number[]
  readonly entries: readonly {
    readonly slot: number
    readonly bytes: string
    readonly value: string | OriginalSocialObjectId
  }[]
}
export type OriginalSocialValue =
  | number
  | null
  | OriginalSocialObjectId
  | OriginalSocialSparseArray
  | { readonly kind: 'int64'; readonly low: number; readonly high: number }
  | { readonly kind: 'string'; readonly text: string; readonly bytes: string }
export interface OriginalSocialRegistryEntry {
  readonly sourcePath: string
  readonly mapId: string
  readonly type: string
  readonly prototype: number
  readonly role: 'source' | 'controlled-prototype'
  readonly originalId: OriginalSocialObjectId
}
export interface OriginalSocialWorldEntry {
  readonly sourcePath: string
  readonly mapId: string
  readonly type: string
  readonly prototype: number
  readonly role: 'source' | 'controlled-prototype'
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
  readonly schema: readonly { readonly id: number; readonly name: string; readonly storage: string }[]
  readonly fields: Readonly<Record<string, OriginalSocialValue>>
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
export class OriginalSocialError extends Error {
  constructor(
    readonly code: 'INVALID_SOCIAL_CATALOG' | 'INCOMPATIBLE_SOCIAL_CATALOG' | 'UNSUPPORTED_SOCIAL_PROFILE',
    detail: string,
    readonly sourcePath?: string,
    readonly field?: string,
  ) {
    super(`Original social${sourcePath ? ` ${sourcePath}` : ''}${field ? ` ${field}` : ''}: ${detail}`)
    this.name = 'OriginalSocialError'
  }
}
const invalid = (detail: string, sourcePath?: string, field?: string): never => {
  throw new OriginalSocialError('INVALID_SOCIAL_CATALOG', detail, sourcePath, field)
}
const unsupported = (detail: string, sourcePath?: string, field?: string): never => {
  throw new OriginalSocialError('UNSUPPORTED_SOCIAL_PROFILE', detail, sourcePath, field)
}
const i32 = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const u32 = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff
const positive = (value: unknown): value is number => i32(value) && value >= 0
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const span = (value: unknown): boolean =>
  exact(value, ['offset', 'length']) && positive(value.offset) && positive(value.length)
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const freeze = <T>(value: T): T => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
const types = [
  'Wall',
  'Portal',
  'Container',
  'Scenery',
  'Projectile',
  'Weapon',
  'Ammo',
  'Armor',
  'Gold',
  'Food',
  'Scroll',
  'Key',
  'KeyRing',
  'Written',
  'Generic',
  'Pc',
  'Npc',
  'Trap',
]
const capturedCatalogs = new WeakSet<object>()
/** A hash-shaped object or a serialized clone is not a completed source read. */
export function assertOriginalSocialCatalog(value: unknown): asserts value is OriginalSocialCatalog {
  if (!value || typeof value !== 'object' || !capturedCatalogs.has(value)) invalid('Uncaptured original social catalog')
}
/** Fingerprints of the converter's complete version119 field schemas, in
 * original field order. Any reader-schema change needs an explicit contract. */
const schemas = {
  Pc: 'bec4f1e5eb9c941358c95463fb78f263b3e5ac4731e2047851a1ba302fd5f451',
  Npc: 'd97a5007db5bd9e6b63d1cdeec0a1eb8647fe696755425a59113ceb44f947ee6',
} as const
function objectId(value: unknown): asserts value is OriginalSocialObjectId {
  if (!record(value) || typeof value.raw !== 'string' || !/^[a-f0-9]{48}$/.test(value.raw))
    return invalid('Invalid retained ObjectID')
  const bytes = Buffer.from(value.raw, 'hex'),
    type = bytes.readInt16LE()
  const keys = ['kind', 'raw']
  if (type === 0 || type === -1) {
    if (!exact(value, keys) || value.kind !== (type === 0 ? 'null' : 'blocked')) invalid('ObjectID raw/type mismatch')
    return
  }
  if (type === 1) {
    if (!exact(value, [...keys, 'id']) || value.kind !== 'prototype' || value.id !== bytes.readUInt32LE(8))
      invalid('Prototype ObjectID mismatch')
    return
  }
  if (type === 2) {
    const hex = (n: number, width: number) => n.toString(16).padStart(width, '0').toUpperCase()
    const id = `${hex(bytes.readUInt32LE(8), 8)}-${hex(bytes.readUInt16LE(12), 4)}-${hex(bytes.readUInt16LE(14), 4)}-${bytes.subarray(16, 18).toString('hex').toUpperCase()}-${bytes.subarray(18, 24).toString('hex').toUpperCase()}`
    if (
      !exact(value, [...keys, 'id']) ||
      value.kind !== 'guid' ||
      value.id !== id ||
      id === '00000000-0000-0000-0000-000000000000'
    )
      invalid('GUID ObjectID mismatch')
    return
  }
  if (type === 3) {
    if (
      !exact(value, [...keys, 'x', 'y', 'temporaryId', 'map']) ||
      value.kind !== 'position' ||
      value.x !== bytes.readUInt32LE(8) ||
      value.y !== bytes.readUInt32LE(12) ||
      value.temporaryId !== bytes.readInt32LE(16) ||
      value.map !== bytes.readInt32LE(20)
    )
      invalid('Position ObjectID mismatch')
    return
  }
  return invalid('Unreviewed ObjectID type')
}
function array(value: unknown, size: number): asserts value is OriginalSocialSparseArray | null {
  if (value === null) return
  if (
    !exact(value, ['kind', 'elementSize', 'serializedBitsetId', 'mask', 'entries']) ||
    value.kind !== 'sparse-array' ||
    value.elementSize !== size ||
    !u32(value.serializedBitsetId) ||
    !Array.isArray(value.mask) ||
    value.mask.length > 4096 ||
    !value.mask.every(u32) ||
    !Array.isArray(value.entries) ||
    value.entries.length > 65536
  )
    return invalid('Invalid retained sparse array')
  const slots: number[] = []
  for (let word = 0; word < value.mask.length; word++)
    for (let bit = 0; bit < 32; bit++) if ((value.mask[word] & (2 ** bit)) !== 0) slots.push(word * 32 + bit)
  if (slots.length !== value.entries.length) return invalid('Sparse mask/count mismatch')
  for (let index = 0; index < slots.length; index++) {
    const row = value.entries[index]
    if (
      !exact(row, ['slot', 'bytes', 'value']) ||
      row.slot !== slots[index] ||
      typeof row.bytes !== 'string' ||
      row.bytes.length !== size * 2 ||
      !/^[a-f0-9]+$/.test(row.bytes)
    )
      return invalid('Invalid sparse slot/bytes')
    if (size === 24) {
      objectId(row.value)
      if (row.value.raw !== row.bytes) invalid('Sparse ObjectID bytes mismatch')
    } else if (row.value !== row.bytes) invalid('Sparse integer bytes mismatch')
  }
}
function field(value: unknown, storage: string): void {
  if (storage === 'i') {
    if (!i32(value)) invalid('Expected original INT32')
    return
  }
  if (value === null) return
  if (storage === 'h') {
    objectId(value)
    return
  }
  if (storage === 'q') {
    if (!exact(value, ['kind', 'low', 'high']) || value.kind !== 'int64' || !u32(value.low) || !u32(value.high))
      invalid('Invalid retained INT64')
    return
  }
  if (storage === 's') {
    if (
      !exact(value, ['kind', 'text', 'bytes']) ||
      value.kind !== 'string' ||
      typeof value.bytes !== 'string' ||
      !/^(?:[a-f0-9]{2})*$/.test(value.bytes) ||
      value.bytes.length > 2 * 1024 * 1024 ||
      value.text !== new TextDecoder('windows-1252').decode(Buffer.from(value.bytes, 'hex'))
    )
      invalid('Invalid retained original string')
    return
  }
  if (!['a4', 'a8', 'a12', 'a16', 'ah'].includes(storage)) return invalid('Unknown original field storage')
  array(value, storage === 'ah' ? 24 : Number(storage.slice(1)))
}
function registry(value: unknown): asserts value is OriginalSocialRegistryEntry[] {
  if (!Array.isArray(value) || !value.length || value.length > 65536) return invalid('Invalid original world registry')
  const paths = new Set<string>(),
    guids = new Set<string>()
  for (const row of value) {
    if (
      !exact(row, ['sourcePath', 'mapId', 'type', 'prototype', 'role', 'originalId']) ||
      !path(row.sourcePath) ||
      paths.has(row.sourcePath) ||
      !path(row.mapId) ||
      row.mapId.includes('/') ||
      typeof row.type !== 'string' ||
      !types.includes(row.type) ||
      !positive(row.prototype) ||
      !['source', 'controlled-prototype'].includes(row.role as string)
    )
      return invalid('Invalid/duplicate registered source object')
    objectId(row.originalId)
    if (row.role === 'controlled-prototype') {
      if (
        row.type !== 'Pc' ||
        row.originalId.kind !== 'prototype' ||
        row.originalId.id !== row.prototype ||
        row.sourcePath !== `${row.prototype}.json`
      )
        invalid('Controlled source is not its declared PC prototype')
    } else if (row.originalId.kind === 'guid') {
      if (
        guids.has(row.originalId.id) ||
        !row.sourcePath.startsWith(`${row.mapId}/Sector/`) ||
        !row.sourcePath.endsWith(`/${row.type}/${row.originalId.id}.json`)
      )
        invalid('GUID source path mismatch')
      guids.add(row.originalId.id)
    } else if (
      row.originalId.kind !== 'null' ||
      !row.sourcePath.startsWith(`${row.mapId}/Sector/`) ||
      !new RegExp(`/` + row.type + `/static-[a-f0-9]{64}\\.json$`).test(row.sourcePath)
    )
      invalid('Missing preserved original static identity')
    paths.add(row.sourcePath)
  }
}
function refs(
  actor: OriginalSocialActor,
  byGuid: ReadonlyMap<string, OriginalSocialRegistryEntry>,
): OriginalSocialReference[] {
  const result: OriginalSocialReference[] = []
  const add = (name: string, slot: number | null, value: OriginalSocialValue) => {
    if (value === null || (typeof value === 'object' && value.kind === 'null')) {
      result.push({ field: name, slot, target: null })
      return
    }
    if (typeof value !== 'object' || value.kind !== 'guid')
      return invalid('Source handle is not GUID/null', actor.sourcePath, name)
    const target = byGuid.get(value.id)
    if (!target) return invalid('Source reference escapes the registered world', actor.sourcePath, name)
    result.push({ field: name, slot, target: target.sourcePath })
  }
  for (const entry of actor.schema) {
    const value = actor.fields[entry.name]!
    if (entry.storage === 'h') add(entry.name, null, value)
    else if (entry.storage === 'ah' && value !== null)
      for (const row of (value as OriginalSocialSparseArray).entries)
        add(entry.name, row.slot, row.value as OriginalSocialObjectId)
  }
  return result
}
/** A descriptor pins exact catalog bytes; the loaded world independently pins
 * canonical paths, map identities, types and prototypes. Neither hash alone is
 * accepted as proof that arbitrary actor references belong to this world. */
export function readOriginalSocialCatalog(
  input: Uint8Array,
  descriptor: unknown,
  world: readonly OriginalSocialWorldEntry[],
): OriginalSocialCatalog {
  if (
    !(input instanceof Uint8Array) ||
    input.length > 32 * 1024 * 1024 ||
    !exact(descriptor, ['format', 'version', 'catalog', 'sha256']) ||
    descriptor.format !== 'openarcanum-original-social-module' ||
    descriptor.version !== 1 ||
    !path(descriptor.catalog) ||
    !sha(descriptor.sha256)
  )
    return invalid('Invalid social module descriptor/input')
  const bytes = Buffer.from(input)
  if (hash(bytes) !== descriptor.sha256)
    throw new OriginalSocialError(
      'INCOMPATIBLE_SOCIAL_CATALOG',
      'Catalog bytes differ from the declared source identity',
    )
  let parsed: unknown
  try {
    parsed = JSON.parse(bytes.toString('utf8'))
  } catch {
    return invalid('Catalog is not JSON')
  }
  if (
    !exact(parsed, ['format', 'version', 'sourceProfile', 'registry', 'actors', 'aiPackets', 'effectRules']) ||
    parsed.format !== 'openarcanum-original-social-catalog' ||
    parsed.version !== 1 ||
    typeof parsed.sourceProfile !== 'string' ||
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(parsed.sourceProfile)
  )
    return invalid('Invalid source catalog header')
  registry(parsed.registry)
  if (!Array.isArray(world) || world.length !== parsed.registry.length)
    return invalid('Loaded world registry differs from the catalog')
  const byPath = new Map(parsed.registry.map(row => [row.sourcePath, row])),
    byGuid = new Map(
      parsed.registry.flatMap(row => (row.originalId.kind === 'guid' ? [[row.originalId.id, row] as const] : [])),
    ),
    seenWorld = new Set<string>()
  for (const row of world) {
    const original = row && byPath.get(row.sourcePath)
    if (
      !original ||
      seenWorld.has(row.sourcePath) ||
      row.mapId !== original.mapId ||
      row.type !== original.type ||
      row.prototype !== original.prototype ||
      row.role !== original.role
    )
      return invalid('Loaded object differs from its original source registry', row?.sourcePath)
    seenWorld.add(row.sourcePath)
  }
  if (!Array.isArray(parsed.actors) || !parsed.actors.length || parsed.actors.length > 65536)
    return invalid('Invalid original actor catalog')
  const seen = new Set<string>()
  for (const raw of parsed.actors) {
    if (
      !exact(raw, [
        'sourcePath',
        'mapId',
        'type',
        'prototype',
        'role',
        'source',
        'prototypeSource',
        'schemaSha256',
        'schema',
        'fields',
        'fieldOrigins',
        'references',
      ]) ||
      typeof raw.sourcePath !== 'string'
    )
      return invalid('Invalid source actor')
    const known = byPath.get(raw.sourcePath)
    if (
      !known ||
      !['Pc', 'Npc'].includes(known.type) ||
      raw.type !== known.type ||
      raw.mapId !== known.mapId ||
      raw.prototype !== known.prototype ||
      raw.role !== known.role ||
      seen.has(raw.sourcePath)
    )
      return invalid('Source actor registry mismatch', raw.sourcePath)
    if (
      !exact(raw.source, ['sourceEntry', 'sourceSha256', 'storage', 'span']) ||
      !path(raw.source.sourceEntry) ||
      !sha(raw.source.sourceSha256) ||
      !span(raw.source.span) ||
      raw.source.storage !== (raw.role === 'controlled-prototype' ? 'prototype' : 'mobile') ||
      !exact(raw.prototypeSource, ['sourceEntry', 'sourceSha256']) ||
      !path(raw.prototypeSource.sourceEntry) ||
      !sha(raw.prototypeSource.sourceSha256) ||
      (raw.role === 'controlled-prototype' && raw.source.sourceSha256 !== raw.prototypeSource.sourceSha256)
    )
      return invalid('Invalid exact actor/prototype source', raw.sourcePath)
    if (
      !Array.isArray(raw.schema) ||
      raw.schema.length !== 94 ||
      raw.schema.some(
        entry =>
          !exact(entry, ['id', 'name', 'storage']) ||
          !positive(entry.id) ||
          typeof entry.name !== 'string' ||
          typeof entry.storage !== 'string',
      )
    )
      return invalid('Invalid complete original field schema', raw.sourcePath)
    const schema = raw.schema as OriginalSocialActor['schema'],
      fingerprint = hash(
        JSON.stringify(schema.map(entry => ({ id: entry.id, name: entry.name, storage: entry.storage }))),
      )
    if (
      fingerprint !== schemas[known.type as 'Pc' | 'Npc'] ||
      raw.schemaSha256 !== fingerprint ||
      !record(raw.fields) ||
      !record(raw.fieldOrigins) ||
      Object.keys(raw.fields).length !== schema.length ||
      Object.keys(raw.fieldOrigins).length !== schema.length
    )
      return invalid('Source fields do not match the complete version119 schema', raw.sourcePath)
    for (const entry of schema) {
      if (!Object.hasOwn(raw.fields, entry.name) || !Object.hasOwn(raw.fieldOrigins, entry.name))
        return invalid('Missing source field; absence is not zero', raw.sourcePath, entry.name)
      field(raw.fields[entry.name], entry.storage)
      const origin = raw.fieldOrigins[entry.name]
      if (
        !exact(origin, ['from', 'source', ...(entry.storage === 'i' ? [] : ['presence'])]) ||
        !['instance', 'prototype'].includes(origin.from as string) ||
        !span(origin.source) ||
        (entry.storage !== 'i' && origin.presence !== (raw.fields[entry.name] === null ? 0 : 1)) ||
        (raw.role === 'controlled-prototype' && origin.from !== 'prototype')
      )
        return invalid('Invalid original field origin/presence', raw.sourcePath, entry.name)
    }
    const actor = raw as unknown as OriginalSocialActor,
      expectedRefs = refs(actor, byGuid)
    if (
      !Array.isArray(raw.references) ||
      raw.references.length !== expectedRefs.length ||
      raw.references.some(
        (row, index) =>
          !exact(row, ['field', 'slot', 'target']) ||
          row.field !== expectedRefs[index]!.field ||
          row.slot !== expectedRefs[index]!.slot ||
          row.target !== expectedRefs[index]!.target,
      )
    )
      return invalid('Canonical reference projection differs from original IDs', raw.sourcePath)
    seen.add(raw.sourcePath)
  }
  if ([...byPath.values()].some(row => ['Pc', 'Npc'].includes(row.type) && !seen.has(row.sourcePath)))
    return invalid('Registered actor is missing exact source facts')
  const catalog = parsed as unknown as OriginalSocialCatalog
  const wantedAi = new Set(
      catalog.actors.filter(actor => actor.type === 'Npc').map(actor => originalSocialInt(actor, 'NPC_AI_DATA')),
    ),
    wantedEffects = new Set(
      catalog.actors.flatMap(actor => originalSocialIntEntries(actor, 'CRITTER_EFFECTS_IDX').map(row => row.value)),
    )
  for (const [section, wanted] of [
    [catalog.aiPackets, wantedAi],
    [catalog.effectRules, wantedEffects],
  ] as const) {
    if (
      !exact(section, ['sourceEntry', 'sourceSha256', 'rows']) ||
      !path(section.sourceEntry) ||
      !sha(section.sourceSha256) ||
      !Array.isArray(section.rows) ||
      section.rows.length !== wanted.size
    )
      return invalid('Invalid/missing source MES rows')
    const seenRows = new Set<number>()
    for (const row of section.rows) {
      if (!positive(row.id) || !wanted.has(row.id) || seenRows.has(row.id) || typeof row.text !== 'string')
        return invalid('Invalid/duplicate source MES row')
      if (section === catalog.aiPackets) {
        const packet = row as OriginalSocialCatalog['aiPackets']['rows'][number]
        if (
          !exact(packet, ['id', 'text', 'values']) ||
          !/^\s*[+-]?\d+(?:\s+[+-]?\d+){16}\s*$/.test(packet.text) ||
          !Array.isArray(packet.values) ||
          packet.values.length !== 17 ||
          !packet.values.every(i32) ||
          packet.text
            .trim()
            .split(/\s+/)
            .some((word, index) => Number(word) !== packet.values[index])
        )
          return invalid('Incomplete or inconsistent source AI packet')
      } else {
        const effect = row as OriginalSocialCatalog['effectRules']['rows'][number]
        if (!exact(effect, ['id', 'text', 'textSha256']) || effect.textSha256 !== hash(effect.text))
          return invalid('Source effect text/hash mismatch')
      }
      seenRows.add(row.id)
    }
  }
  const result = freeze(catalog)
  capturedCatalogs.add(result)
  return result
}
export function originalSocialActor(catalog: OriginalSocialCatalog, sourcePath: string): OriginalSocialActor {
  return (
    catalog.actors.find(actor => actor.sourcePath === sourcePath) ??
    invalid('Unknown registered source actor', sourcePath)
  )
}
export function originalSocialInt(actor: OriginalSocialActor, name: string): number {
  const value = actor.fields[name]
  if (!Object.hasOwn(actor.fields, name) || !i32(value))
    return invalid('Required original scalar is absent or not INT32', actor.sourcePath, name)
  return value
}
export function originalSocialArray(
  actor: OriginalSocialActor,
  name: string,
  size = 4,
): OriginalSocialSparseArray | null {
  if (!Object.hasOwn(actor.fields, name))
    return invalid('Required original array field is absent', actor.sourcePath, name)
  const value = actor.fields[name]
  array(value, size)
  return value
}
export function originalSocialIntEntries(
  actor: OriginalSocialActor,
  name: string,
): readonly { readonly slot: number; readonly value: number }[] {
  const value = originalSocialArray(actor, name)
  return freeze(
    value === null
      ? []
      : value.entries.map(row => ({ slot: row.slot, value: Buffer.from(row.bytes, 'hex').readInt32LE() })),
  )
}
/** A raw cell view never invents zero for an absent field, explicit null array,
 * empty allocation or unallocated sparse slot. Consumers choose a separately
 * reviewed original accessor rule where that rule is required. */
export function originalSocialIntCell(
  actor: OriginalSocialActor,
  name: string,
  slot: number,
): Readonly<{ kind: 'null-array' | 'empty-array' | 'absent-slot' } | { kind: 'value'; value: number }> {
  if (!positive(slot)) return invalid('Invalid source array slot', actor.sourcePath, name)
  const value = originalSocialArray(actor, name)
  if (value === null) return Object.freeze({ kind: 'null-array' })
  if (!value.entries.length) return Object.freeze({ kind: 'empty-array' })
  const entry = value.entries.find(row => row.slot === slot)
  return Object.freeze(
    entry ? { kind: 'value', value: Buffer.from(entry.bytes, 'hex').readInt32LE() } : { kind: 'absent-slot' },
  )
}
export function originalSocialReference(
  actor: OriginalSocialActor,
  name: string,
  slot: number | null = null,
): string | null {
  const value = actor.references.find(row => row.field === name && row.slot === slot)
  if (!value) return invalid('Reference has no represented original field/slot', actor.sourcePath, name)
  return value.target
}
export function originalSocialActorView(catalog: OriginalSocialCatalog, sourcePath: string) {
  const actor = originalSocialActor(catalog, sourcePath),
    flags = {
      base: originalSocialInt(actor, 'FLAGS') >>> 0,
      spell: originalSocialInt(actor, 'SPELL_FLAGS') >>> 0,
      critter: originalSocialInt(actor, 'CRITTER_FLAGS') >>> 0,
      critter2: originalSocialInt(actor, 'CRITTER_FLAGS2') >>> 0,
    }
  return freeze({
    sourcePath,
    mapId: actor.mapId,
    type: actor.type,
    prototype: actor.prototype,
    nameId: originalSocialInt(actor, 'NAME'),
    descriptionId: originalSocialInt(actor, 'DESCRIPTION'),
    currentArtId: originalSocialInt(actor, 'CURRENT_AID') >>> 0,
    flags: {
      ...flags,
      ...(actor.type === 'Npc'
        ? { npc: originalSocialInt(actor, 'NPC_FLAGS') >>> 0 }
        : { pc: originalSocialInt(actor, 'PC_FLAGS') >>> 0, fate: originalSocialInt(actor, 'PC_FLAGS_FATE') >>> 0 }),
    },
    stats: originalSocialArray(actor, 'CRITTER_STAT_BASE_IDX'),
    basicSkills: originalSocialArray(actor, 'CRITTER_BASIC_SKILL_IDX'),
    techSkills: originalSocialArray(actor, 'CRITTER_TECH_SKILL_IDX'),
    spellTech: originalSocialArray(actor, 'CRITTER_SPELL_TECH_IDX'),
    effects: originalSocialArray(actor, 'CRITTER_EFFECTS_IDX'),
    effectCauses: originalSocialArray(actor, 'CRITTER_EFFECT_CAUSE_IDX'),
    controller: {
      kind:
        (flags.spell & 0x08000000) === 0 ? ('not-mind-controlled' as const) : ('requires-effect-resolution' as const),
    },
    followers: actor.references.filter(row => row.field === 'CRITTER_FOLLOWER_IDX'),
    ...(actor.type === 'Npc'
      ? {
          leaderId: originalSocialReference(actor, 'NPC_LEADER'),
          aiPacket: catalog.aiPackets.rows.find(row => row.id === originalSocialInt(actor, 'NPC_AI_DATA'))!,
          reactionBase: originalSocialInt(actor, 'NPC_REACTION_BASE'),
          socialClass: originalSocialInt(actor, 'NPC_SOCIAL_CLASS'),
          waitIndex: originalSocialInt(actor, 'NPC_WAIT'),
          reactionPc: originalSocialArray(actor, 'NPC_REACTION_PC_IDX', 24),
          reactionLevels: originalSocialArray(actor, 'NPC_REACTION_LEVEL_IDX'),
          reactionTimes: originalSocialArray(actor, 'NPC_REACTION_TIME_IDX'),
          hostility: originalSocialArray(actor, 'NPC_SHIT_LIST_IDX', 24),
        }
      : {
          background: originalSocialInt(actor, 'PC_BACKGROUND'),
          reputations: originalSocialArray(actor, 'PC_REPUTATION_IDX'),
          reputationTimes: originalSocialArray(actor, 'PC_REPUTATION_TS_IDX', 8),
        }),
  })
}

const reviewedEffects = {
  64: { sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', changes: {} },
  // Selected primary stats only. Haggle, bad-reaction adjustment and Age
  // retain their original source operations but need their separate services.
  68: { sha256: '7c1f74b9d2be7e1c5581f8dadcc280ece96ce7d6f07c6734e74e922049a886c7', changes: { 6: 2, 2: -2 } },
  71: { sha256: '7648fdb09d9d73ef8cc5f88db4c45b2f1b5c46576c27be2c8e8abf55dbc82ca6', changes: { 0: 4, 3: -1, 4: -4 } },
  82: { sha256: 'f4837a5e489c9a68df64d2376a91ead1d3caaec4625c798e257ff460032af7b7', changes: { 0: 1, 4: -1 } },
  84: { sha256: '4c699019aa2986863d37cecb1984febb1d6b6cd1fabcbad9a614361c6b1ed24f', changes: { 1: 2, 4: 1, 5: 2 } },
  85: {
    sha256: 'a7ad57b0149503ead1dda9b242e81cfa6a0646e9dc5a20ecf6ad45ab67790fef',
    changes: { 0: 2, 1: 1, 2: 2, 7: -1, 3: -2 },
  },
  // This helper returns selected social/primary stats, not native Speed11.
  158: { sha256: '4bdc2a5a0544c0011dc05f43c6cf6ab4dee105e98719d33ddf7b44b4975d2a95', changes: {} },
} as const
/** Bounded source profiles only: original Human male PC16086/effect64,
 * Sogg17256/class82 + HalfOgre71, Lukan17106/class84 + Human64,
 * initial henchman17262/class85 + HalfOgre71, Human NPC17102/82+158+64,
 * and the original Gnome NPC17190/class82 + Gnome68.
 * The other effects in71 (resistance/prowling)
 * and158's Speed term remain retained and are not computed by this helper.
 * Original4B0490 applies additive effects then clamps;4B0FD0 caps Ogre ST24. */
export function deriveReviewedOriginalOrdinaryStats(
  catalog: OriginalSocialCatalog,
  sourcePath: string,
): Readonly<{
  profile:
    | 'source-human-pc64'
    | 'source-sogg82-71'
    | 'source-human-lukan84-64'
    | 'source-halfogre-hench85-71'
    | 'source-human-npc17102-82-158-64'
    | 'source-gnome-npc17190-82-68'
  stats: Readonly<Record<number, number>>
  effectIds: readonly number[]
}> {
  const actor = originalSocialActor(catalog, sourcePath),
    effects = originalSocialIntEntries(actor, 'CRITTER_EFFECTS_IDX'),
    causes = originalSocialIntEntries(actor, 'CRITTER_EFFECT_CAUSE_IDX')
  const pc = actor.type === 'Pc' && actor.prototype === 16086,
    sogg = actor.type === 'Npc' && actor.prototype === 17256,
    lukan = actor.type === 'Npc' && actor.prototype === 17106,
    henchman = actor.type === 'Npc' && actor.prototype === 17262,
    healer = actor.type === 'Npc' && actor.prototype === 17102,
    gnome = actor.type === 'Npc' && actor.prototype === 17190
  if (
    (!pc && !sogg && !lukan && !henchman && !healer && !gnome) ||
    originalSocialInt(actor, 'SPELL_FLAGS') !== 0 ||
    originalSocialInt(actor, 'CRITTER_FLAGS') !== (sogg ? 0x08000000 : 0) ||
    originalSocialInt(actor, 'CRITTER_FLAGS2') !== 0 ||
    (pc && originalSocialInt(actor, 'PC_BACKGROUND') !== 0) ||
    (sogg && originalSocialInt(actor, 'NPC_FLAGS') !== 2) ||
    ((lukan || henchman || healer) && originalSocialInt(actor, 'NPC_FLAGS') !== 66) ||
    (gnome && originalSocialInt(actor, 'NPC_FLAGS') !== 0x20002)
  )
    return unsupported('Actor is outside the reviewed ordinary source profiles', sourcePath)
  const expected = pc
    ? [[0, 64, 0]]
    : sogg
      ? [
          [0, 82, 2],
          [1, 71, 0],
        ]
      : lukan
        ? [
            [0, 84, 2],
            [1, 64, 0],
          ]
        : healer
          ? [
              [0, 82, 2],
              [1, 158, 5],
              [2, 64, 0],
            ]
          : gnome
            ? [
                [0, 82, 2],
                [1, 68, 0],
              ]
            : [
                [0, 85, 2],
                [1, 71, 0],
              ]
  if (
    effects.length !== expected.length ||
    causes.length !== expected.length ||
    expected.some(
      ([slot, id, cause], index) =>
        effects[index]!.slot !== slot ||
        effects[index]!.value !== id ||
        causes[index]!.slot !== slot ||
        causes[index]!.value !== cause,
    )
  )
    return unsupported('Source effect/cause identity changed', sourcePath)
  const stats: Record<number, number> = {}
  for (const slot of [0, 1, 2, 3, 4, 5, 6, 7, 17, 19, 26, 27]) {
    const value = originalSocialIntCell(actor, 'CRITTER_STAT_BASE_IDX', slot)
    if (value.kind !== 'value')
      return unsupported('Required source stat slot is not explicitly stored', sourcePath, `stat${slot}`)
    stats[slot] = value.value
  }
  if (stats[26] !== 1 || stats[27] !== (sogg || henchman ? 7 : gnome ? 4 : 0))
    return unsupported('Source race/gender profile changed', sourcePath)
  for (const effect of effects) {
    const reviewed = reviewedEffects[effect.value as keyof typeof reviewedEffects],
      row = catalog.effectRules.rows.find(row => row.id === effect.value)
    if (!reviewed || !row || row.textSha256 !== reviewed.sha256 || hash(row.text) !== reviewed.sha256)
      return unsupported('Source effect row differs from the reviewed operation set', sourcePath)
    for (const [slot, delta] of Object.entries(reviewed.changes))
      stats[Number(slot)] = (stats[Number(slot)]! + delta) | 0
  }
  for (let slot = 0; slot < 8; slot++)
    stats[slot] = Math.max(1, Math.min((sogg || henchman) && slot === 0 ? 24 : 20, stats[slot]!))
  stats[17] = Math.max(0, Math.min(51, stats[17]!))
  stats[19] = Math.max(-1000, Math.min(1000, stats[19]!))
  // Derived ordinary stats are not the zero placeholders in the raw PRO array.
  const beauty = stats[3]!,
    beautyTable = [-65, -52, -42, -33, -25, -18, -12, -7, -3, 0, 3, 7, 12, 18, 25, 33, 42, 52, 65]
  if (beauty >= 20) return unsupported('Extraordinary Beauty requires a broader reviewed stat profile', sourcePath)
  stats[14] = beautyTable[beauty - 1]!
  stats[15] = Math.max(1, Math.min(7, Math.trunc(stats[7]! / 4)))
  return freeze({
    profile: pc
      ? 'source-human-pc64'
      : sogg
        ? 'source-sogg82-71'
        : lukan
          ? 'source-human-lukan84-64'
          : healer
            ? 'source-human-npc17102-82-158-64'
            : gnome
              ? 'source-gnome-npc17190-82-68'
              : 'source-halfogre-hench85-71',
    stats,
    effectIds: effects.map(row => row.value),
  })
}
/** Persuasion's ordinary packed training is separately primary-verified at
 * original4C60C0: source field0xDD slot11, arithmetic shift6, mask3. No general
 * skill-level/default accessor is claimed by this explicit-present-cell view. */
export function originalSourcePersuasionTraining(actor: OriginalSocialActor): number {
  const value = originalSocialIntCell(actor, 'CRITTER_BASIC_SKILL_IDX', 11)
  if (value.kind !== 'value')
    return unsupported(
      'Persuasion packed source slot is not explicitly stored',
      actor.sourcePath,
      'CRITTER_BASIC_SKILL_IDX',
    )
  return (value.value >> 6) & 3
}
/** Explicit identity bindings keep bootstrap source16086.json distinct from
 * runtime PC0. Source wait deadlines cannot be reconstructed from NPC_WAIT's
 * duration index: any already-waiting source NPC needs a supplied event record. */
export function initialOriginalSocialState(
  catalog: OriginalSocialCatalog,
  bindings: readonly { readonly sourcePath: string; readonly id: string }[],
  sourceWaits: readonly { readonly sourcePath: string; readonly deadlineGameMs: number | null }[] = [],
): {
  readonly partyActors: readonly PartyActorDefinition[]
  readonly party: PartySnapshot
  readonly reactionActors: readonly OriginalReactionActor[]
  readonly reaction: OriginalReactionSnapshot
} {
  if (!Array.isArray(bindings) || bindings.length !== catalog.actors.length || !Array.isArray(sourceWaits))
    return invalid('Initial ledgers require complete explicit actor identity bindings')
  const bySource = new Map<string, string>(),
    ids = new Set<string>(),
    waits = new Map<string, number | null>()
  for (const row of bindings) {
    if (
      !row ||
      !catalog.actors.some(actor => actor.sourcePath === row.sourcePath) ||
      bySource.has(row.sourcePath) ||
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 256 ||
      /[\x00-\x1f\x7f]/.test(row.id) ||
      ids.has(row.id)
    )
      return invalid('Duplicate/invalid source identity binding')
    bySource.set(row.sourcePath, row.id)
    ids.add(row.id)
  }
  for (const row of sourceWaits) {
    if (
      !row ||
      waits.has(row.sourcePath) ||
      (row.deadlineGameMs !== null && (!Number.isSafeInteger(row.deadlineGameMs) || row.deadlineGameMs < 0))
    )
      return invalid('Invalid source waiting event')
    waits.set(row.sourcePath, row.deadlineGameMs)
  }
  const bound = (path: string): string =>
    bySource.get(path) ?? invalid('Reference is not a registered source critter', path)
  const partyActors: PartyActorDefinition[] = catalog.actors.map(actor => ({
    id: bound(actor.sourcePath),
    type: actor.type,
  }))
  const leaders = catalog.actors.map(actor => {
    const followers = actor.references.filter(row => row.field === 'CRITTER_FOLLOWER_IDX')
    if (followers.some((row, index) => row.slot !== index))
      return unsupported(
        'Sparse active follower slots need original enumeration review',
        actor.sourcePath,
        'CRITTER_FOLLOWER_IDX',
      )
    return {
      id: bound(actor.sourcePath),
      followers: followers.map(row =>
        row.target === null ? invalid('Null active follower array member', actor.sourcePath) : bound(row.target),
      ),
    }
  })
  const npcs = catalog.actors.filter(actor => actor.type === 'Npc')
  const members = npcs.map(actor => {
    const flags = originalSocialInt(actor, 'NPC_FLAGS') >>> 0,
      leader = originalSocialReference(actor, 'NPC_LEADER'),
      waiting = (flags & 8) !== 0
    if (waiting && !waits.has(actor.sourcePath))
      return unsupported('Already-waiting NPC requires its original wait event/deadline', actor.sourcePath)
    if (!waiting && waits.has(actor.sourcePath))
      return invalid('Wait event has no waiting source NPC', actor.sourcePath)
    return {
      id: bound(actor.sourcePath),
      leaderId: leader === null ? null : bound(leader),
      state: waiting ? ('waiting' as const) : leader === null ? ('unaffiliated' as const) : ('following' as const),
      forcedFollower: (flags & 1024) !== 0,
      jilted: (flags & 32) !== 0,
      waitDeadlineGameMs: waiting ? waits.get(actor.sourcePath)! : null,
    }
  })
  if (waits.size !== members.filter(row => row.state === 'waiting').length)
    return invalid('Wait events reference absent source NPCs')
  const reactionActors: OriginalReactionActor[] = catalog.actors.map(actor =>
    actor.type === 'Pc'
      ? { id: bound(actor.sourcePath), type: 'Pc' }
      : { id: bound(actor.sourcePath), type: 'Npc', baseReaction: originalSocialInt(actor, 'NPC_REACTION_BASE') },
  )
  const reaction = {
    version: 1 as const,
    npcs: npcs.map(actor => {
      const pcs = originalSocialArray(actor, 'NPC_REACTION_PC_IDX', 24),
        levels = originalSocialIntEntries(actor, 'NPC_REACTION_LEVEL_IDX'),
        times = originalSocialIntEntries(actor, 'NPC_REACTION_TIME_IDX')
      if ([...(pcs?.entries ?? []), ...levels, ...times].some(row => row.slot > 9))
        return unsupported('Reaction source arrays exceed the original ten slots', actor.sourcePath)
      // Original array fetch returns zero/null for an explicitly null allocation
      // or an unallocated sparse slot. Missing schema fields were rejected above;
      // the original null/empty/hole representation remains in catalog.fields.
      return {
        id: bound(actor.sourcePath),
        slots: Array.from({ length: 10 }, (_, slot) => {
          const pc =
            actor.references.find(row => row.field === 'NPC_REACTION_PC_IDX' && row.slot === slot)?.target ?? null
          return {
            pcId: pc === null ? null : bound(pc),
            level: levels.find(row => row.slot === slot)?.value ?? 0,
            time: times.find(row => row.slot === slot)?.value ?? 0,
          }
        }),
      }
    }),
  }
  const party: PartySnapshot = { version: 1, leaders, members }
  return freeze({
    partyActors,
    party: new PartyMembership(partyActors, party).snapshot(),
    reactionActors,
    reaction: new OriginalReaction(reactionActors, reaction).snapshot(),
  })
}
