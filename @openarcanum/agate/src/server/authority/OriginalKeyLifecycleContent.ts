// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  parseOriginalMobile,
  parseOriginalPrototype,
  type OriginalFieldValue,
  type OriginalObjectRecord,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  projectOriginalEntity,
  resolveOriginalEntityFields,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { originalInventoryFootprint, type OriginalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import InventoryOwnership from './InventoryOwnership'
import { captureOriginalItemIdentification } from './OriginalItemIdentification'
import { matchesOriginalGeneratorDocument } from './OriginalGenerators'
import {
  assertOriginalKeyContent,
  assertOriginalKeyContentWorld,
  captureOriginalKeyItems,
  loadOriginalKeyContent,
  type OriginalKeyContent,
  type OriginalKeyDocument,
  type OriginalKeyFile,
  type OriginalKeyReader,
} from './OriginalKeyContent'

export interface OriginalKeyLifecycleDocument {
  readonly format: 'openarcanum-original-key-lifecycle'
  readonly version: 1
  readonly profile: 'fixed-source-key-lifecycle-v1'
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly keys: OriginalKeyFile
  readonly visualSources: {
    readonly itemGround: OriginalKeyFile
    readonly itemInventory: OriginalKeyFile
    readonly arts: readonly { readonly rawId: number; readonly sourceEntry: string; readonly file: OriginalKeyFile }[]
  }
}
export interface OriginalKeyLifecycleReader extends OriginalKeyReader {
  readonly keys: OriginalKeyContent
}
export interface OriginalKeyLifecycleArt {
  readonly rawId: number
  readonly sourceEntry: string
  readonly sha256: string
  readonly rotation: number
  readonly frame: number
  readonly palette: number
  readonly width: number
  readonly height: number
  readonly hotspot: readonly [number, number]
}
/** Metadata only: this does not enroll a key, grant barter access, or authorize a gift. */
export interface OriginalKeyLifecycleItem {
  readonly sourceId: string
  readonly mapId: string
  readonly ownerId: string | null
  readonly prototypeId: number
  readonly type: 'Key'
  readonly sourceSha256: string
  readonly prototypeSha256: string
  readonly fields: Readonly<Record<string, OriginalFieldValue>>
  readonly sourceRaw: RawEntityDocument
  readonly slots: Readonly<Record<string, never>>
  readonly sourceFlags: readonly string[]
  readonly inventoryLocation: number
  readonly groundArt: OriginalKeyLifecycleArt
  readonly inventoryArt: OriginalKeyLifecycleArt
  readonly footprint: OriginalInventoryFootprint
  readonly weight: Readonly<{ base: number; magicAdjustment: number }>
}
export interface OriginalKeyLifecycleContent {
  readonly profile: 'fixed-source-key-lifecycle-v1'
  readonly identity: string
  readonly keyContentIdentity: string
  readonly items: readonly OriginalKeyLifecycleItem[]
  readonly sourceHashes: Readonly<Record<string, string>>
}
export interface CapturedOriginalKeyLifecycle {
  readonly contentIdentity: string
  source(entity: ItemEntity, universe?: ReadonlyMap<string, AuthorityEntity>): OriginalKeyLifecycleItem | null
  assertCurrent(id: string): void
  review(id: string): PreparedScriptParticipant
}
interface PrototypeProof {
  readonly raw: RawEntityDocument
  readonly nullLocation: boolean
  readonly nullParent: boolean
}
interface LifecycleProof {
  readonly keys: OriginalKeyContent
  readonly prototypes: ReadonlyMap<number, PrototypeProof>
}
const bindings = new WeakMap<OriginalKeyLifecycleContent, LifecycleProof>()
const capturedBindings = new WeakMap<CapturedOriginalKeyLifecycle, InventoryOwnership>()
/** A structural callback/provider is not a native source capability. */
export function assertCapturedOriginalKeyLifecycle(
  value: CapturedOriginalKeyLifecycle,
  ownership: InventoryOwnership,
): void {
  check(
    !!value && typeof value === 'object' && capturedBindings.get(value) === ownership,
    'uncaptured or foreign-world Key lifecycle capability',
  )
}
const hash = (v: string | Uint8Array): string => createHash('sha256').update(v).digest('hex')
const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
const integer = (v: unknown, lo = -0x80000000, hi = 0x7fffffff): v is number =>
  Number.isSafeInteger(v) && (v as number) >= lo && (v as number) <= hi
const path = (v: unknown): v is string =>
  typeof v === 'string' &&
  !!v &&
  v.length <= 1024 &&
  v.trim() === v &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(p => !!p && p !== '.' && p !== '..')
function fail(detail: string): never {
  throw Object.assign(new Error(`Original key lifecycle: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_KEY_LIFECYCLE' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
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
function array(v: unknown, maximum: number): v is unknown[] {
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
function frozen<T>(v: T): T {
  if (v && typeof v === 'object') {
    for (const child of Object.values(v)) frozen(child)
    Object.freeze(v)
  }
  return v
}
function int(fields: Readonly<Record<string, OriginalFieldValue>>, name: string): number {
  const v = fields[name]
  check(integer(v), `explicit native ${name} required`)
  return v
}
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const v = raw[name]
  check(record(v), `missing source ${name}`)
  return v
}
function mes(bytes: Uint8Array): ReadonlyMap<number, string> {
  const rows = new Map<number, string>()
  for (const row of Buffer.from(bytes)
    .toString('latin1')
    .matchAll(/\{\s*(\d+)\s*\}\s*\{([^}]*)\}/g)) {
    const id = Number(row[1])
    check(integer(id, 0) && !rows.has(id), 'duplicate or invalid ART MES row')
    rows.set(id, row[2]!)
  }
  check(rows.size > 0 && rows.size <= 65536, 'empty or oversized ART MES')
  return rows
}
export function assertOriginalKeyLifecycleContent(
  value: unknown,
  keys?: OriginalKeyContent,
): asserts value is OriginalKeyLifecycleContent {
  check(
    !!value && typeof value === 'object' && bindings.has(value as OriginalKeyLifecycleContent),
    'uncaptured lifecycle content',
  )
  if (keys !== undefined) {
    assertOriginalKeyContent(keys)
    check(bindings.get(value as OriginalKeyLifecycleContent)!.keys === keys, 'different fixed key content binding')
  }
}

/** The complete fixed-Key census is composed with the separate key-value proof.
 * No KeyRing, dynamic item, prototype-only admission, or runtime JSON repair is
 * supported. Source Item/Spell/Visual fields and native held pose stay intact. */
export async function loadOriginalKeyLifecycleContent(
  value: unknown,
  reader: OriginalKeyLifecycleReader,
): Promise<OriginalKeyLifecycleContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, ['format', 'version', 'profile', 'sourceProfile', 'keys', 'visualSources']) &&
      value.format === 'openarcanum-original-key-lifecycle' &&
      value.version === 1 &&
      value.profile === 'fixed-source-key-lifecycle-v1' &&
      value.sourceProfile === 'archive-editor-mob-v1' &&
      file(value.keys) &&
      exact(value.visualSources, ['itemGround', 'itemInventory', 'arts']) &&
      file(value.visualSources.itemGround) &&
      file(value.visualSources.itemInventory) &&
      array(value.visualSources.arts, 128) &&
      value.visualSources.arts.every(
        row =>
          exact(row, ['rawId', 'sourceEntry', 'file']) &&
          integer(row.rawId, 0, 0xffffffff) &&
          path(row.sourceEntry) &&
          file(row.file),
      ),
    'invalid descriptor',
  )
  const d = structuredClone(value) as unknown as OriginalKeyLifecycleDocument,
    keys = reader.keys
  assertOriginalKeyContent(keys)
  assertOriginalKeyContentWorld(keys, reader.world)
  const world = structuredClone(reader.world)
  check(
    keys.items.length > 0 && keys.items.every(row => row.type === 'Key'),
    'complete fixed Key census without KeyRings required',
  )
  const inputs = new Map<string, { sha256: string; bytes: Buffer }>()
  let totalBytes = 0
  const retain = (filename: string, input: Uint8Array, sha256: string): Buffer => {
    // Per-file limits alone permit the ART census to retain gigabytes. Count
    // each path once, including reads delegated to the independent key proof.
    check(
      !inputs.has(filename) && totalBytes + input.length <= 64 * 1024 * 1024,
      'complete source byte budget exceeded',
    )
    const copy = Buffer.from(input)
    totalBytes += copy.length
    inputs.set(filename, { sha256, bytes: copy })
    return copy
  }
  const bytes = async (ref: OriginalKeyFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const old = inputs.get(ref.path)
    if (old) {
      check(old.sha256 === ref.sha256 && old.bytes.length <= maximum, 'conflicting source declaration')
      return old.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= maximum, `missing or oversized ${ref.path}`)
    check(hash(input) === ref.sha256, `changed ${ref.path}`)
    return retain(ref.path, input, ref.sha256)
  }
  const json = async (ref: OriginalKeyFile): Promise<unknown> => {
    const input = await bytes(ref)
    let v: unknown
    try {
      v = JSON.parse(input.toString('utf8'))
    } catch {
      return fail(`invalid JSON ${ref.path}`)
    }
    check(isDeepStrictEqual(v, await reader.readJson(ref.path)), `JSON changed during capture ${ref.path}`)
    return v
  }
  const keyDocument = (await json(d.keys)) as OriginalKeyDocument
  const delegated = {
    world,
    readBytes: async (filename: string) => {
      const old = inputs.get(filename)
      if (old) return Buffer.from(old.bytes)
      const input = await reader.readBytes(filename)
      if (!(input instanceof Uint8Array)) return undefined
      check(input.length <= 4 * 1024 * 1024, `oversized delegated source ${filename}`)
      return Buffer.from(retain(filename, input, hash(input)))
    },
    readJson: (filename: string) => reader.readJson(filename),
  }
  const verified = await loadOriginalKeyContent(keyDocument, delegated)
  check(
    verified && verified.identity === keys.identity && isDeepStrictEqual(verified, keys),
    'complete loaded key proof differs from hashed declaration',
  )
  const arts = new Map<number, { visual: Record<string, unknown>; proof: OriginalKeyLifecycleArt }>(),
    usedArts = new Set<number>()
  const artOptions = {
    mes: new Map([
      ['art/item/item_ground.mes', mes(await bytes(d.visualSources.itemGround))],
      ['art/item/item_inven.mes', mes(await bytes(d.visualSources.itemInventory))],
    ]),
  }
  for (const row of d.visualSources.arts) {
    check(!arts.has(row.rawId) && row.rawId >>> 28 === 6, 'duplicate or non-item ART identity')
    const resolved = resolveOriginalVisualArt(row.rawId, artOptions)
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'source ART filename differs from selectors/MES',
    )
    const art = parseArt(await bytes(row.file, 64 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' })
    const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: art.header.flags,
      storedRotations: art.storedRotations,
      framesPerRotation: art.header.framesPerRotation,
      paletteSlots: art.palettes.map(p => p.slot),
      sourceSha256: art.sha256,
    })
    const rotation = presented.visual.rotation,
      frame = presented.visual.frame,
      palette = presented.visual.palette
    check(integer(rotation, 0, 7) && integer(frame, 0, 4095) && integer(palette, 0, 3), 'invalid ART frame selection')
    const selected = art.frames.find(row => row.rotation === rotation && row.frame === frame)
    check(selected, 'missing selected ART frame')
    arts.set(row.rawId, {
      visual: presented.visual as Record<string, unknown>,
      proof: {
        rawId: row.rawId,
        sourceEntry: row.sourceEntry,
        sha256: art.sha256,
        rotation,
        frame,
        palette,
        width: selected.width,
        height: selected.height,
        hotspot: [selected.hotspot.x, selected.hotspot.y],
      },
    })
  }
  const resolveArt = (id: number): Record<string, unknown> => {
    const aid = id >>> 0,
      art = arts.get(aid)
    check(art, 'undeclared source ART')
    usedArts.add(aid)
    return art.visual
  }
  const prototypes = new Map<number, OriginalObjectRecord>(),
    prototypeProofs = new Map<number, PrototypeProof>()
  for (const row of keyDocument.prototypes) {
    const facts = await json(row.facts)
    check(record(facts) && path(facts.sourceEntry), 'invalid complete prototype facts')
    const prototype = parseOriginalPrototype(await bytes(row.source), facts.sourceEntry)
    check(
      prototype.type === 'Key' && prototype.prototype === row.prototypeId && isDeepStrictEqual(prototype, facts),
      'prototype bytes/facts differ',
    )
    prototypes.set(row.prototypeId, prototype)
    const parent = prototype.fields.ITEM_PARENT
    prototypeProofs.set(
      row.prototypeId,
      frozen({
        raw: projectOriginalEntity(prototype, prototype, {
          mapName: keys.items.find(item => item.prototypeId === row.prototypeId)!.mapId,
          prototype: true,
          resolveArt,
        }).document,
        nullLocation: prototype.fields.LOCATION === null,
        nullParent: parent === null || (record(parent) && parent.kind === 'null'),
      }),
    )
  }
  const byGuid = new Map<string, (typeof world)[number]>()
  for (const row of world) {
    const guid = row.sourcePath.match(/\/([A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12})\.json$/)?.[1]
    if (guid) {
      check(!byGuid.has(guid), 'ambiguous source GUID')
      byGuid.set(guid, row)
    }
  }
  const items: OriginalKeyLifecycleItem[] = []
  for (const row of keyDocument.items) {
    const fixed = keys.items.find(item => item.sourceId === row.sourceId),
      facts = await json(row.facts)
    check(
      fixed && fixed.type === 'Key' && record(facts) && record(facts.mobile) && path(facts.mobile.sourceEntry),
      'unadmitted source Key',
    )
    const source = parseOriginalMobile(await bytes(row.source), facts.mobile.sourceEntry),
      prototype = prototypes.get(source.prototype)
    check(prototype && isDeepStrictEqual(source, facts.mobile), 'mobile bytes/facts differ')
    const fields = resolveOriginalEntityFields(source, prototype)
    check(
      isDeepStrictEqual(fields, fixed.fields) &&
        source.sourceSha256 === fixed.sourceSha256 &&
        prototype.sourceSha256 === fixed.prototypeSha256 &&
        fields.SCRIPTS_IDX === null &&
        int(fields, 'SPELL_FLAGS') === 0 &&
        int(fields, 'ITEM_MANA_STORE') === 0 &&
        int(fields, 'ITEM_SPELL_MANA_STORE') === 0 &&
        int(fields, 'ITEM_AI_ACTION') === 0 &&
        int(fields, 'ITEM_DISCIPLINE') === 0 &&
        int(fields, 'ITEM_MAGIC_TECH_COMPLEXITY') === 0 &&
        [1, 2, 3, 4, 5].every(slot => int(fields, `ITEM_SPELL_${slot}`) === 10000),
      'unreviewed Key source hooks, effects or fields',
    )
    const current = int(fields, 'CURRENT_AID') >>> 0,
      inventory = int(fields, 'ITEM_INV_AID') >>> 0
    check(
      current >>> 28 === 6 && ((current >>> 12) & 3) === 0 && inventory >>> 28 === 6 && ((inventory >>> 12) & 3) === 1,
      'native ground/inventory ART selectors required',
    )
    const groundArt = arts.get(current),
      inventoryArt = arts.get(inventory)
    check(groundArt && inventoryArt, 'missing complete Key ART proof')
    usedArts.add(inventory)
    const projected = projectOriginalEntity(source, prototype, { mapName: fixed.mapId, resolveArt }),
      raw = projected.document
    check(
      projected.relativePath === row.sourceId && Object.keys(projected.scriptSlots).length === 0,
      'source Key path or empty attachments differ',
    )
    const parent = fields.ITEM_PARENT
    let ownerId: string | null = null
    if (!(parent === null || (record(parent) && parent.kind === 'null'))) {
      check(record(parent) && parent.kind === 'guid' && typeof parent.id === 'string', 'unsupported native Key parent')
      const owner = byGuid.get(parent.id)
      check(
        owner?.role === 'source' && owner.mapId === fixed.mapId && ['Pc', 'Npc', 'Container'].includes(owner.type),
        'unresolved fixed Key owner',
      )
      ownerId = owner.sourcePath
    }
    component(raw, 'Item').parent = ownerId
    const sourceFlags = captureOriginalItemIdentification(component(raw, 'Item').flags as string[]).sourceFlags
    check(
      (component(raw, 'Base').flags as string[]).includes('Inventory') === (ownerId !== null),
      'native Key parent/Inventory mismatch',
    )
    items.push({
      sourceId: row.sourceId,
      mapId: fixed.mapId,
      ownerId,
      prototypeId: source.prototype,
      type: 'Key',
      sourceSha256: source.sourceSha256,
      prototypeSha256: prototype.sourceSha256,
      fields,
      sourceRaw: raw,
      slots: {},
      sourceFlags,
      inventoryLocation: int(fields, 'ITEM_INV_LOCATION'),
      groundArt: groundArt.proof,
      inventoryArt: inventoryArt.proof,
      footprint: originalInventoryFootprint(inventoryArt.proof),
      weight: { base: int(fields, 'ITEM_WEIGHT'), magicAdjustment: int(fields, 'ITEM_MAGIC_WEIGHT_ADJ') },
    })
  }
  check(usedArts.size === arts.size, 'unused ART declaration')
  assertOriginalKeyContentWorld(keys, reader.world)
  check(
    reader.keys === keys && isDeepStrictEqual(reader.world, world),
    'source services changed during lifecycle capture',
  )
  items.sort((a, b) => order(a.sourceId, b.sourceId))
  const sourceHashes = Object.fromEntries(
    [...inputs].sort(([a], [b]) => order(a, b)).map(([path, row]) => [path, row.sha256]),
  )
  const content = frozen<OriginalKeyLifecycleContent>({
    profile: d.profile,
    identity: hash(JSON.stringify([d.profile, d.sourceProfile, keys.identity, sourceHashes, items])),
    keyContentIdentity: keys.identity,
    items,
    sourceHashes,
  })
  bindings.set(content, { keys, prototypes: prototypeProofs })
  return content
}

const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')
function exactSerialized(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (expected.length === 2 && expected.every(value => typeof value === 'number') && exact(actual, ['x', 'y']))
      return actual.x === expected[0] && actual.y === expected[1]
    return (
      array(actual, 4096) &&
      actual.length === expected.length &&
      expected.every((value, index) => exactSerialized(actual[index], value))
    )
  }
  if (expected && typeof expected === 'object') {
    const keys = Object.keys(expected)
    return exact(actual, keys) && keys.every(key => exactSerialized(actual[key], Reflect.get(expected, key)))
  }
  return actual === expected
}
/** Include inherited serialized keys: expected-key-only matching would allow
 * additional source-facing state through a component's prototype proxy. */
function exactSource(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (actual && typeof actual === 'object' && Reflect.get(actual, '_set') instanceof Set)
      return isDeepStrictEqual([...(Reflect.get(actual, '_set') as Set<unknown>)], expected)
    if (
      expected.length === 2 &&
      expected.every(value => typeof value === 'number') &&
      actual &&
      typeof actual === 'object' &&
      'x' in actual &&
      'y' in actual
    )
      return (
        Reflect.get(actual, 'x') === expected[0] &&
        Reflect.get(actual, 'y') === expected[1] &&
        Object.keys(actual)
          .filter(sourceKey)
          .every(key => ['x', 'y'].includes(key) || (key === 'observers' && Reflect.get(actual, key) === undefined))
      )
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((value, index) => exactSource(actual[index], value))
    )
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false
    const expectedKeys = Object.keys(expected),
      inherited = Reflect.get(actual, '_prototype'),
      data = inherited && typeof inherited === 'object' ? Reflect.get(inherited, '_originalData') : undefined
    const keys = new Set([...Object.keys(actual), ...(data && typeof data === 'object' ? Object.keys(data) : [])])
    const extra = [...keys]
      .filter(sourceKey)
      .filter(
        key =>
          !expectedKeys.includes(key) &&
          (Reflect.get(actual, key) !== undefined || (data && typeof data === 'object' && Object.hasOwn(data, key))),
      )
    if (
      extra.some(
        key =>
          key !== 'flags' ||
          !(Reflect.get(Reflect.get(actual, key), '_set') instanceof Set) ||
          Reflect.get(Reflect.get(actual, key), '_set').size !== 0,
      )
    )
      return false
    return expectedKeys.every(key => exactSource(Reflect.get(actual, key), Reflect.get(expected, key)))
  }
  return actual === expected
}
function serializedGuard(value: unknown, checks: (() => boolean)[], seen = new Set<object>(), depth = 0): void {
  if (!value || typeof value !== 'object') return
  check(depth < 16 && !seen.has(value) && (array(value, 4096) || record(value)), 'unsupported source serialized data')
  seen.add(value)
  const prototype = Object.getPrototypeOf(value),
    descriptors = Object.getOwnPropertyDescriptors(value),
    keys = Reflect.ownKeys(descriptors)
  checks.push(() => {
    const current = Object.getOwnPropertyDescriptors(value),
      now = Reflect.ownKeys(current)
    return (
      Object.getPrototypeOf(value) === prototype &&
      now.length === keys.length &&
      keys.every(
        (key, index) =>
          key === now[index] &&
          isDeepStrictEqual(
            { ...current[key as string], value: undefined },
            { ...descriptors[key as string], value: undefined },
          ) &&
          current[key as string]?.value === descriptors[key as string]?.value,
      )
    )
  })
  for (const child of Object.values(value)) serializedGuard(child, checks, seen, depth + 1)
}

/** Fixed allocation source proof only. The real ownership service is the sole
 * authority for later parent, original grid, native held pose and lifecycle flags. */
export function captureOriginalKeyLifecycle(
  content: OriginalKeyLifecycleContent,
  options: {
    readonly keys: OriginalKeyContent
    readonly entities: ReadonlyMap<string, AuthorityEntity>
    readonly ownership: InventoryOwnership
  },
): CapturedOriginalKeyLifecycle {
  assertOriginalKeyLifecycleContent(content, options.keys)
  check(
    options.entities instanceof Map && options.ownership instanceof InventoryOwnership,
    'real source registry and ownership required',
  )
  const registry = options.entities,
    ownership = options.ownership
  const keys = captureOriginalKeyItems(options.keys, registry),
    captures = new Map<string, { entity: ItemEntity; assert: () => void }>()
  const sourceProof = bindings.get(content)!
  for (const source of content.items) {
    const entity = registry.get(source.sourceId) as ItemEntity | undefined
    check(
      entity?.item && ownership.items.get(source.sourceId)?.entity === entity,
      'source Key is not the exact ownership allocation',
    )
    const allocation = entity as unknown as Entity,
      base = entity.base,
      item = entity.item,
      manager = entity.map.entityManager,
      runtimeId = entity.id
    // Manager.newEntity binds component proxies to its prototype registry; the
    // declared Entity.prototype alias is not assigned on that path. Pin both.
    const factory = allocation.manager
    check(
      factory && factory.prototypes instanceof Map && factory === manager,
      'loaded Key Manager prototype registry unavailable',
    )
    const prototype = factory.prototypes.get(String(source.prototypeId)),
      prototypeAlias = Reflect.get(entity, 'prototype')
    const prototypeSource = sourceProof.prototypes.get(source.prototypeId)!
    const assertPrototype = (): void => {
      check(
        allocation.manager === factory &&
          factory === manager &&
          factory.prototypes.get(String(source.prototypeId)) === prototype &&
          prototype &&
          Reflect.get(entity, 'prototype') === prototypeAlias &&
          Array.isArray(prototype.components) &&
          prototype.components.length === Object.keys(prototypeSource.raw).length &&
          prototype.components.every((token: Entity['components'][number]) =>
            Object.hasOwn(prototypeSource.raw, token.componentName || token.name),
          ),
        'loaded Key prototype component closure changed',
      )
      for (const [name, shape] of Object.entries(prototypeSource.raw)) {
        const actual = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)),
          data = actual && Reflect.get(actual, '_originalData'),
          serialized = structuredClone(shape) as Record<string, unknown>,
          expected = structuredClone(shape) as Record<string, unknown>
        // Only the independently native-null aliases may be present or absent
        // in older converted PRO JSON. Every other serialized field is exact.
        if (name === 'Base' && prototypeSource.nullLocation) {
          if (data && Object.hasOwn(data, 'location')) serialized.location = [0, 0]
          expected.location = [0, 0]
        }
        if (name === 'Item' && prototypeSource.nullParent) {
          if (data && Object.hasOwn(data, 'parent')) serialized.parent = null
          if (actual && Reflect.get(actual, 'parent') !== undefined) expected.parent = null
        }
        check(
          exactSerialized(data, serialized) && exactSource(actual, expected),
          'loaded Key prototype fields differ from native source',
        )
      }
    }
    const components = allocation.components,
      tokens = [...components],
      componentObjects = Object.keys(source.sourceRaw).map(name => ({
        name,
        key: name[0]!.toLowerCase() + name.slice(1),
        value: Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)),
      }))
    const serializedChecks: (() => boolean)[] = []
    for (const component of componentObjects) {
      const seen = new Set<object>()
      for (let node = component.value; node && typeof node === 'object'; node = Reflect.get(node, '_prototype')) {
        check(!seen.has(node) && seen.size < 16, 'cyclic or unsupported source component prototype')
        seen.add(node)
        const capturedNode = node,
          next = Reflect.get(node, '_prototype'),
          data = Reflect.get(node, '_originalData')
        serializedChecks.push(
          () => Reflect.get(capturedNode, '_prototype') === next && Reflect.get(capturedNode, '_originalData') === data,
        )
        serializedGuard(data, serializedChecks)
      }
    }
    let enrolled = false
    const assert = (): void => {
      keys.assertCurrent(source.sourceId)
      assertPrototype()
      check(
        registry.get(source.sourceId) === entity &&
          ownership.items.get(source.sourceId)?.entity === entity &&
          entity.id === runtimeId &&
          entity.base === base &&
          entity.item === item &&
          sameAuthorityWorld(ownership.bindingMap, entity.map) &&
          entity.map.entityManager === manager &&
          manager.entities.get(runtimeId) === entity &&
          Reflect.get(entity, 'prototype') === prototypeAlias &&
          allocation.components === components &&
          components.length === tokens.length &&
          tokens.length === componentObjects.length &&
          components.every((token, index) => token === tokens[index]) &&
          tokens.every(token => Object.hasOwn(source.sourceRaw, token.componentName || token.name)) &&
          componentObjects.every(row => Reflect.get(entity, row.key) === row.value) &&
          serializedChecks.every(test => test()),
        'captured Key allocation/component identity changed',
      )
      const expected = structuredClone(source.sourceRaw),
        projected = ownership.nativeItemSourceProjection(entity)
      if (projected) {
        enrolled = true
        expected.Base!.location = [...projected.location]
        expected.Base!.offset = [...projected.offset]
        expected.Base!.flags = [...projected.flags]
        const expectedItem = component(expected, 'Item')
        expectedItem.parent = projected.parent
        expectedItem.invLocation = projected.inventoryLocation
      } else check(!enrolled, 'native Key lifecycle projection was revoked')
      check(
        isDeepStrictEqual(ownership.itemFlagsForIdentity(entity), source.sourceFlags) &&
          ownership.itemInventoryLocationForIdentity(entity) === source.inventoryLocation,
        'Key identification or original grid source changed',
      )
      component(expected, 'Item').flags = [...entity.item.flags]
      check(
        matchesOriginalGeneratorDocument(entity, expected) &&
          componentObjects.every(row => exactSource(Reflect.get(entity, row.key), expected[row.name])),
        'Key fields differ from source and private lifecycle projection',
      )
    }
    assert()
    captures.set(source.sourceId, { entity, assert })
  }
  const assertCurrent = (id: string): void => {
    const capture = captures.get(id)
    check(capture, 'unadmitted fixed Key (dynamic Keys unsupported)')
    capture.assert()
  }
  const captured = Object.freeze({
    contentIdentity: content.identity,
    source(entity: ItemEntity, _universe?: ReadonlyMap<string, AuthorityEntity>): OriginalKeyLifecycleItem | null {
      const capture = captures.get(entity.sourcePath)
      if (!capture) return null
      check(capture.entity === entity, 'fixed Key allocation was substituted')
      capture.assert()
      return content.items.find(row => row.sourceId === entity.sourcePath)!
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
  capturedBindings.set(captured, ownership)
  return captured
}
