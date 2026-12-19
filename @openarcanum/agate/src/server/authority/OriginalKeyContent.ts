// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  parseOriginalMobile,
  parseOriginalPrototype,
  type OriginalObjectRecord,
  type OriginalFieldValue,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  resolveOriginalEntityFields,
  projectOriginalFlags,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type { OriginalSocialWorldEntry } from '../dialogue/OriginalSocialCatalog'
import type { AuthorityEntity } from './AuthorityTypes'
import type { OriginalKeyItem } from './OriginalKeyAccess'

export interface OriginalKeyFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalKeyDocument {
  readonly format: 'openarcanum-original-keys'
  readonly version: 1
  readonly profile: 'fixed-source-keys-v1'
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly prototypes: readonly {
    readonly prototypeId: number
    readonly source: OriginalKeyFile
    readonly facts: OriginalKeyFile
  }[]
  readonly items: readonly {
    readonly sourceId: string
    readonly source: OriginalKeyFile
    readonly facts: OriginalKeyFile
  }[]
}
export interface OriginalKeyReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
}
export interface OriginalKeySourceItem {
  readonly sourceId: string
  readonly mapId: string
  readonly prototypeId: number
  readonly type: 'Key' | 'KeyRing'
  readonly sourceSha256: string
  readonly prototypeSha256: string
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly item: Exclude<OriginalKeyItem, { readonly type: 'Other' }>
}
export interface OriginalKeyContent {
  readonly profile: 'fixed-source-keys-v1'
  readonly identity: string
  readonly items: readonly OriginalKeySourceItem[]
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface CapturedOriginalKeyItems {
  readonly contentIdentity: string
  item(id: string): Exclude<OriginalKeyItem, { readonly type: 'Other' }>
  assertCurrent(id: string): void
  /** No writes or key access authority: enlist this source guard with the real
   * candidate ownership/party participants for every reached key object. */
  review(id: string): PreparedScriptParticipant
}
interface SourceProof {
  readonly source: OriginalObjectRecord
  readonly prototype: OriginalObjectRecord
  readonly flags: readonly string[]
}
interface ContentProof {
  readonly world: readonly (readonly (string | number)[])[]
  readonly items: ReadonlyMap<string, SourceProof>
}
const captured = new WeakMap<OriginalKeyContent, ContentProof>()
const MAX_ITEMS = 4096,
  MAX_BYTES = 4 * 1024 * 1024
const hash = (v: string | Uint8Array): string => createHash('sha256').update(v).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error(`Original keys: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_KEYS' })
}
function check(v: unknown, detail: string): asserts v {
  if (!v) fail(detail)
}
const path = (v: unknown): v is string =>
  typeof v === 'string' &&
  !!v &&
  v.length <= 1024 &&
  v.trim() === v &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(p => !!p && p !== '.' && p !== '..')
const integer = (v: unknown, lo = -0x80000000, hi = 0x7fffffff): v is number =>
  Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi
function record(v: unknown): v is Record<string, unknown> {
  return (
    !!v &&
    typeof v === 'object' &&
    !Array.isArray(v) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
    Reflect.ownKeys(v).every(
      k => typeof k === 'string' && Object.hasOwn(Object.getOwnPropertyDescriptor(v, k)!, 'value'),
    )
  )
}
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  record(v) && Reflect.ownKeys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k))
function array(v: unknown, maximum = MAX_ITEMS): v is unknown[] {
  if (!Array.isArray(v) || Object.getPrototypeOf(v) !== Array.prototype || !integer(v.length, 0, maximum)) return false
  const ds = Object.getOwnPropertyDescriptors(v),
    keys = Reflect.ownKeys(ds)
  return (
    keys.length === v.length + 1 &&
    keys.every(
      k =>
        typeof k === 'string' &&
        (k === 'length' || (/^(0|[1-9][0-9]*)$/.test(k) && Number(k) < v.length)) &&
        Object.hasOwn(ds[k]!, 'value'),
    )
  )
}
const file = (v: unknown): v is OriginalKeyFile =>
  exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
function frozen<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const child of Object.values(v)) frozen(child)
    Object.freeze(v)
  }
  return v
}
function worldRows(value: readonly OriginalSocialWorldEntry[]): readonly (readonly (string | number)[])[] {
  check(array(value, 65536), 'bounded complete source world required')
  const seen = new Set<string>()
  return value
    .map(row => {
      check(
        record(row) &&
          path(row.sourcePath) &&
          path(row.mapId) &&
          !row.mapId.includes('/') &&
          typeof row.type === 'string' &&
          !!row.type &&
          integer(row.prototype, 1) &&
          ['source', 'controlled-prototype'].includes(row.role) &&
          !seen.has(row.sourcePath),
        'invalid complete source world identity',
      )
      check(row.type !== 'Keyring', 'unreviewed Keyring type alias')
      seen.add(row.sourcePath)
      return [row.sourcePath, row.mapId, row.type, row.prototype, row.role]
    })
    .sort((a, b) => order(a[0] as string, b[0] as string))
}
function sourceItem(
  source: OriginalObjectRecord,
  prototype: OriginalObjectRecord,
): {
  fields: Readonly<Record<string, OriginalFieldValue>>
  item: OriginalKeySourceItem['item']
  flags: readonly string[]
} {
  const fields = resolveOriginalEntityFields(source, prototype)
  if (source.type === 'Key') {
    // The native Key section begins with KEY_KEY_ID and has no KEY_FLAGS
    // field. Empty runtime Component.flags is a constructor alias, not an
    // invented native scalar or a permission to accept arbitrary flags.
    check(integer(fields.KEY_KEY_ID), 'explicit signed native Key ID required')
    return { fields, item: { type: 'Key', keyId: fields.KEY_KEY_ID }, flags: [] }
  }
  check(source.type === 'KeyRing' && integer(fields.KEY_RING_FLAGS), 'explicit native KeyRing fields required')
  const native = fields.KEY_RING_LIST_IDX
  check(
    native === null ||
      (record(native) && native.kind === 'sparse-array' && native.elementSize === 4 && array(native.entries)),
    'explicit native sparse KeyRing required',
  )
  const entries = native === null ? [] : native.entries
  check(array(entries), 'explicit bounded native KeyRing entries required')
  const keys = entries.map(row => {
    check(
      record(row) &&
        integer(row.slot, 0, 0x1ffff) &&
        typeof row.bytes === 'string' &&
        /^[a-f0-9]{8}$/.test(row.bytes) &&
        row.value === row.bytes,
      'invalid native KeyRing entry',
    )
    return { slot: row.slot, keyId: Buffer.from(row.bytes, 'hex').readInt32LE() }
  })
  return {
    fields,
    item: { type: 'KeyRing', keys },
    flags: projectOriginalFlags('KEY_RING_FLAGS', fields.KEY_RING_FLAGS),
  }
}
export function assertOriginalKeyContent(value: unknown): asserts value is OriginalKeyContent {
  check(
    !!value && typeof value === 'object' && captured.has(value as OriginalKeyContent),
    'uncaptured fixed key content',
  )
}
export function assertOriginalKeyContentWorld(
  content: OriginalKeyContent,
  world: readonly OriginalSocialWorldEntry[],
): void {
  assertOriginalKeyContent(content)
  check(isDeepStrictEqual(captured.get(content)!.world, worldRows(world)), 'complete source world differs')
}
/** Optional, complete fixed-object census. No prototype-only or script-slot
 * admission. The reviewed Shrouded Hills world has six fixed Keys and no KeyRings;
 * a different census needs its own exact byte-backed declaration. */
export async function loadOriginalKeyContent(
  value: unknown,
  reader: OriginalKeyReader,
): Promise<OriginalKeyContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'sourceProfile', 'prototypes', 'items']) &&
      value.format === 'openarcanum-original-keys' &&
      value.version === 1 &&
      value.profile === 'fixed-source-keys-v1' &&
      value.sourceProfile === 'archive-editor-mob-v1' &&
      array(value.prototypes) &&
      array(value.items) &&
      value.prototypes.every(
        v =>
          exact(v, ['prototypeId', 'source', 'facts']) && integer(v.prototypeId, 1) && file(v.source) && file(v.facts),
      ) &&
      value.items.every(
        v => exact(v, ['sourceId', 'source', 'facts']) && path(v.sourceId) && file(v.source) && file(v.facts),
      ),
    'invalid descriptor',
  )
  const d = structuredClone(value) as unknown as OriginalKeyDocument,
    world = worldRows(reader.world),
    census = world.filter(row => row[2] === 'Key' || row[2] === 'KeyRing')
  check(
    census.length <= MAX_ITEMS && census.every(row => row[4] === 'source'),
    'only fixed source Key/KeyRing objects are admitted',
  )
  const inputs = new Map<string, { sha256: string; bytes: Buffer }>()
  const bytes = async (ref: OriginalKeyFile): Promise<Buffer> => {
    const old = inputs.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256, 'conflicting source reference')
      return old.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= MAX_BYTES, `missing or oversized ${ref.path}`)
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    inputs.set(ref.path, { sha256: ref.sha256, bytes: copy })
    return copy
  }
  const json = async (ref: OriginalKeyFile): Promise<unknown> => {
    let value: unknown
    try {
      value = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail(`invalid JSON ${ref.path}`)
    }
    check(isDeepStrictEqual(value, await reader.readJson(ref.path)), `JSON changed during capture ${ref.path}`)
    return value
  }
  const prototypes = new Map<number, OriginalObjectRecord>()
  for (const row of d.prototypes) {
    check(!prototypes.has(row.prototypeId), 'duplicate prototype')
    const facts = await json(row.facts)
    check(record(facts) && path(facts.sourceEntry), 'invalid complete prototype facts')
    const source = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry)
    check(
      source.prototype === row.prototypeId &&
        ['Key', 'KeyRing'].includes(source.type) &&
        isDeepStrictEqual(source, facts),
      'native prototype bytes/facts differ',
    )
    prototypes.set(row.prototypeId, source)
  }
  const declared = new Set<string>(),
    usedPrototypes = new Set<number>(),
    proofs = new Map<string, SourceProof>(),
    items: OriginalKeySourceItem[] = []
  for (const row of d.items) {
    const registered = census.find(entry => entry[0] === row.sourceId)
    check(registered && !declared.has(row.sourceId), 'missing, duplicate or unregistered fixed key')
    declared.add(row.sourceId)
    const facts = await json(row.facts)
    check(
      exact(facts, [
        'format',
        'version',
        'sourcePath',
        'type',
        'prototypeId',
        'mobile',
        'prototype',
        'effectiveFields',
      ]) &&
        facts.format === 'openarcanum-original-key-object-facts' &&
        facts.version === 1 &&
        facts.sourcePath === row.sourceId &&
        facts.type === registered[2] &&
        facts.prototypeId === registered[3] &&
        record(facts.mobile) &&
        path(facts.mobile.sourceEntry),
      'invalid complete fixed key facts',
    )
    const source = parseOriginalMobile(await bytes(row.source), facts.mobile.sourceEntry),
      prototype = prototypes.get(source.prototype)
    check(
      prototype &&
        source.type === registered[2] &&
        source.prototype === registered[3] &&
        source.serializedId.kind === 'guid' &&
        row.sourceId.endsWith(`/${source.type}/${source.serializedId.id}.json`) &&
        row.sourceId.startsWith(`${registered[1]}/Sector/`) &&
        isDeepStrictEqual(source, facts.mobile) &&
        isDeepStrictEqual(prototype, facts.prototype),
      'native fixed key identity/bytes/facts differ',
    )
    const derived = sourceItem(source, prototype)
    check(isDeepStrictEqual(derived.fields, facts.effectiveFields), 'complete inherited fixed key fields differ')
    usedPrototypes.add(source.prototype)
    proofs.set(row.sourceId, frozen({ source, prototype, flags: derived.flags }))
    items.push(
      frozen({
        sourceId: row.sourceId,
        mapId: registered[1] as string,
        prototypeId: source.prototype,
        type: source.type as 'Key' | 'KeyRing',
        sourceSha256: source.sourceSha256,
        prototypeSha256: prototype.sourceSha256,
        fields: derived.fields,
        item: derived.item,
      }),
    )
  }
  check(
    declared.size === census.length &&
      census.every(row => declared.has(row[0] as string)) &&
      usedPrototypes.size === prototypes.size,
    'complete fixed key census/prototype closure required',
  )
  check(isDeepStrictEqual(world, worldRows(reader.world)), 'complete source world changed during capture')
  items.sort((a, b) => order(a.sourceId, b.sourceId))
  const sourceHashes = Object.fromEntries(
    [...inputs].sort(([a], [b]) => order(a, b)).map(([path, row]) => [path, row.sha256]),
  )
  const content: OriginalKeyContent = frozen({
    profile: 'fixed-source-keys-v1',
    identity: hash(JSON.stringify({ profile: d.profile, sourceProfile: d.sourceProfile, world, items, sourceHashes })),
    items,
    sourceHashes,
  })
  captured.set(content, { world: frozen(world), items: proofs })
  return content
}
function descriptorGuard(object: object): () => boolean {
  const keys = Reflect.ownKeys(object),
    values = keys.map(key => Object.getOwnPropertyDescriptor(object, key)!),
    prototype = Object.getPrototypeOf(object)
  return () => {
    const current = Reflect.ownKeys(object)
    return (
      Object.getPrototypeOf(object) === prototype &&
      current.length === keys.length &&
      current.every((key, i) => {
        const a = Object.getOwnPropertyDescriptor(object, key),
          b = values[i]!
        return (
          key === keys[i] &&
          !!a &&
          a.value === b.value &&
          a.get === b.get &&
          a.set === b.set &&
          a.writable === b.writable &&
          a.enumerable === b.enumerable &&
          a.configurable === b.configurable
        )
      })
    )
  }
}
/** Lifetime capture of key data only. Ownership, destruction, map placement and
 * candidate inventories remain the real ownership service's responsibility. */
export function captureOriginalKeyItems(
  content: OriginalKeyContent,
  entities: ReadonlyMap<string, AuthorityEntity>,
): CapturedOriginalKeyItems {
  assertOriginalKeyContent(content)
  check(entities instanceof Map, 'exact loaded entity registry required')
  const guards = new Map<string, () => void>(),
    proof = captured.get(content)!
  for (const row of content.items) {
    const entity = entities.get(row.sourceId),
      base = entity?.base,
      item = entity?.item
    check(
      entity &&
        base &&
        item &&
        entity.sourcePath === row.sourceId &&
        base.type === row.type &&
        base.prototype === row.prototypeId &&
        entity.map?.id === row.mapId,
      'loaded fixed key identity differs',
    )
    const component = Reflect.get(entity, row.type === 'Key' ? 'key' : 'keyRing') as unknown
    check(
      component &&
        typeof component === 'object' &&
        Reflect.get(entity, row.type === 'Key' ? 'keyRing' : 'key') === undefined,
      'missing or mixed fixed key component',
    )
    const checks: (() => boolean)[] = [],
      seen = new Set<object>()
    const data = (value: unknown, depth = 0): void => {
      if (!value || typeof value !== 'object') return
      check(depth < 16 && (array(value) || record(value)), 'unsupported fixed key serialized data')
      checks.push(descriptorGuard(value))
      for (const child of Object.values(value)) data(child, depth + 1)
    }
    for (let node: unknown = component; node && typeof node === 'object'; node = Reflect.get(node, '_prototype')) {
      check(!seen.has(node) && seen.size < 16, 'cyclic or unsupported fixed key prototype chain')
      seen.add(node)
      checks.push(descriptorGuard(node))
      data(Reflect.get(node, '_originalData'))
    }
    const flags = Reflect.get(component, 'flags'),
      set = flags && typeof flags === 'object' ? Reflect.get(flags, '_set') : undefined
    check(set instanceof Set, 'fixed key flags unavailable')
    checks.push(descriptorGuard(flags), descriptorGuard(set))
    const keys = row.type === 'KeyRing' ? Reflect.get(component, 'keys') : null
    if (keys !== null) {
      check(array(keys), 'bounded plain fixed KeyRing array required')
      checks.push(descriptorGuard(keys))
      for (const key of keys) {
        check(exact(key, ['slot', 'keyId']), 'plain fixed KeyRing rows required')
        checks.push(descriptorGuard(key))
      }
    }
    const assert = (): void => {
      check(
        entities.get(row.sourceId) === entity &&
          entity.base === base &&
          entity.item === item &&
          entity.sourcePath === row.sourceId &&
          base.type === row.type &&
          base.prototype === row.prototypeId &&
          typeof entity.id === 'string' &&
          entity.map?.entityManager?.entities.get(entity.id) === entity &&
          Reflect.get(entity, row.type === 'Key' ? 'key' : 'keyRing') === component &&
          Reflect.get(entity, row.type === 'Key' ? 'keyRing' : 'key') === undefined &&
          checks.every(test => test()),
        'captured fixed key identity/descriptors changed',
      )
      const source = proof.items.get(row.sourceId)!,
        derived = sourceItem(source.source, source.prototype)
      check(
        isDeepStrictEqual(derived.fields, row.fields) &&
          isDeepStrictEqual(derived.item, row.item) &&
          Reflect.get(component, 'flags') === flags &&
          Reflect.get(flags, '_set') === set &&
          isDeepStrictEqual([...Set.prototype.values.call(set)], derived.flags),
        'captured native key fields/flags changed',
      )
      if (row.type === 'Key')
        check(
          Reflect.get(component, 'keyId') === (derived.item as { keyId: number }).keyId,
          'captured native Key ID changed',
        )
      else
        check(
          Reflect.get(component, 'keys') === keys &&
            isDeepStrictEqual(keys, (derived.item as { keys: readonly unknown[] }).keys),
          'captured native sparse KeyRing changed',
        )
    }
    assert()
    guards.set(row.sourceId, assert)
  }
  const assertCurrent = (id: string): void => {
    const guard = guards.get(id)
    check(guard, 'unadmitted fixed Key/KeyRing identity (dynamic keys unsupported)')
    guard()
  }
  return Object.freeze({
    contentIdentity: content.identity,
    item(id: string) {
      assertCurrent(id)
      return content.items.find(row => row.sourceId === id)!.item
    },
    assertCurrent,
    review(id: string): PreparedScriptParticipant {
      assertCurrent(id)
      return Object.freeze({
        apply: () => assertCurrent(id),
        rollback: () => assertCurrent(id),
        preflightRollback: () => assertCurrent(id),
      })
    },
  })
}
