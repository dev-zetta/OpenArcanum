// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  parseOriginalMobile,
  parseOriginalPrototype,
  type OriginalObjectRecord,
} from '@openarcanum/original-formats/maps/OriginalObject'
import {
  projectOriginalEntity,
  resolveOriginalEntityFields,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { OriginalSocialWorldEntry } from '../dialogue/OriginalSocialCatalog'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { AuthorityEntity } from './AuthorityTypes'
import { matchesOriginalGeneratorDocument } from './OriginalGenerators'

interface SourceFile {
  readonly path: string
  readonly sha256: string
}
interface PrototypeSource {
  readonly prototypeId: number
  readonly source: SourceFile
  readonly facts: SourceFile
  readonly runtime: SourceFile
}
export interface OriginalInventorySourcesDocument {
  readonly format: 'openarcanum-original-inventory-sources'
  readonly version: 1
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly owners: readonly {
    readonly sourceId: string
    readonly mapId: string
    readonly inventorySource: number
    readonly source: SourceFile
    readonly facts: SourceFile
    readonly runtime: SourceFile
    readonly prototype: PrototypeSource
  }[]
}
export interface OriginalInventorySourcesReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
  readonly entities: ReadonlyMap<string, AuthorityEntity>
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v))
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> =>
  record(v) && Reflect.ownKeys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k))
const path = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length > 0 &&
  v.length <= 1024 &&
  v.trim() === v &&
  !/[\\:\x00-\x1f\x7f]/.test(v) &&
  v.split('/').every(p => !!p && p !== '.' && p !== '..')
const positive = (v: unknown): v is number =>
  Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 0x7fffffff
const file = (v: unknown): v is SourceFile =>
  exact(v, ['path', 'sha256']) && path(v.path) && typeof v.sha256 === 'string' && /^[a-f0-9]{64}$/.test(v.sha256)
function fail(detail: string): never {
  throw new Error(`Original inventory sources: ${detail}`)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const hash = (value: Uint8Array): string => createHash('sha256').update(value).digest('hex')

/** Admit immutable recipe IDs, not their execution or any transfer capability.
 * Reparse source MOB/PRO and check all native Base/Container aliases and the
 * forward inventory list. Visual/ART admission remains the converter's separate
 * source pipeline; this loader cannot authorize appearance or script hooks. */
export async function loadOriginalInventorySources(
  value: unknown,
  reader: OriginalInventorySourcesReader,
): Promise<ReadonlyMap<string, number>> {
  if (value === null || value === undefined) return new Map()
  check(
    exact(value, ['format', 'version', 'sourceProfile', 'owners']) &&
      value.format === 'openarcanum-original-inventory-sources' &&
      value.version === 1 &&
      value.sourceProfile === 'archive-editor-mob-v1' &&
      Array.isArray(value.owners) &&
      value.owners.length > 0 &&
      value.owners.length <= 1024,
    'invalid descriptor',
  )
  const d = structuredClone(value) as unknown as OriginalInventorySourcesDocument
  check(reader.entities instanceof Map && Array.isArray(reader.world), 'loaded source registry is unavailable')
  const entities = reader.entities,
    world = structuredClone(reader.world),
    byPath = new Map<string, OriginalSocialWorldEntry>(),
    byGuid = new Map<string, OriginalSocialWorldEntry>()
  const worldInput = reader.world,
    registryRows = [...entities],
    reviewed: (() => boolean)[] = []
  for (const row of world) {
    check(!byPath.has(row.sourcePath), 'duplicate loaded source identity')
    byPath.set(row.sourcePath, row)
    const guid = row.sourcePath.match(/\/([A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12})\.json$/)?.[1]
    if (guid) {
      check(!byGuid.has(guid), 'ambiguous loaded source GUID')
      byGuid.set(guid, row)
    }
  }
  const captured = new Map<string, { readonly hash: string; readonly bytes: Buffer }>()
  const bytes = async (ref: SourceFile): Promise<Buffer> => {
    const old = captured.get(ref.path)
    if (old) {
      check(old.hash === ref.sha256, 'conflicting source declaration')
      return old.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(input instanceof Uint8Array && input.length <= 4 * 1024 * 1024, `missing or oversized ${ref.path}`)
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `changed ${ref.path}`)
    captured.set(ref.path, { hash: ref.sha256, bytes: copy })
    return copy
  }
  const json = async (ref: SourceFile): Promise<unknown> => {
    let parsed: unknown
    try {
      parsed = JSON.parse((await bytes(ref)).toString('utf8'))
    } catch {
      return fail(`invalid JSON ${ref.path}`)
    }
    check(isDeepStrictEqual(parsed, await reader.readJson(ref.path)), `JSON changed during capture ${ref.path}`)
    return parsed
  }
  const canonicalInventory = (source: OriginalObjectRecord, prototype: OriginalObjectRecord, mapId: string) => {
    const fields = resolveOriginalEntityFields(source, prototype),
      list = fields.CONTAINER_INVENTORY_LIST_IDX,
      count = fields.CONTAINER_INVENTORY_NUM
    check(
      Number.isSafeInteger(count) && (count as number) >= 0 && (count as number) <= 1024,
      'invalid native inventory count',
    )
    if (list === null) {
      check(count === 0, 'native inventory count/list differ')
      return []
    }
    check(
      record(list) && list.kind === 'sparse-array' && Array.isArray(list.entries),
      'invalid native container inventory',
    )
    check(list.entries.length === count, 'native inventory count/list differ')
    const used = new Set<string>()
    return list.entries.map((row: unknown, index: number) => {
      check(
        record(row) &&
          row.slot === index &&
          record(row.value) &&
          row.value.kind === 'guid' &&
          typeof row.value.id === 'string' &&
          !used.has(row.value.id),
        'invalid or duplicate native inventory entry',
      )
      used.add(row.value.id)
      const child = byGuid.get(row.value.id)
      check(child && child.role === 'source' && child.mapId === mapId, 'unresolved native inventory item')
      return { id: child.sourcePath, slot: row.slot }
    })
  }
  const nativeAliases = (
    source: OriginalObjectRecord,
    prototype: OriginalObjectRecord,
    raw: unknown,
    mapId: string,
    isPrototype = false,
  ) => {
    check(
      record(raw) && record(raw.Base) && record(raw.Container) && record(raw.Visual) && record(raw.Visual.classes),
      'missing runtime container aliases',
    )
    const current = raw.Visual.classes.current
    const projected = projectOriginalEntity(source, prototype, {
      mapName: mapId,
      prototype: isPrototype,
      resolveArt: rawId => {
        check(record(current) && current.rawId === rawId >>> 0, 'runtime current ART identity differs')
        return current
      },
    })
    const container = {
      ...projected.document.Container,
      ...(!isPrototype ? { inventory: canonicalInventory(source, prototype, mapId) } : {}),
    }
    check(
      isDeepStrictEqual(raw.Base, projected.document.Base) && isDeepStrictEqual(raw.Container, container),
      'native Base/Container aliases differ',
    )
    return projected.relativePath
  }
  const prototypes = new Map<number, { readonly signature: string; readonly record: OriginalObjectRecord }>(),
    result = new Map<string, number>()
  for (const row of d.owners) {
    check(
      exact(row, ['sourceId', 'mapId', 'inventorySource', 'source', 'facts', 'runtime', 'prototype']) &&
        path(row.sourceId) &&
        path(row.mapId) &&
        !row.mapId.includes('/') &&
        positive(row.inventorySource) &&
        file(row.source) &&
        file(row.facts) &&
        file(row.runtime) &&
        exact(row.prototype, ['prototypeId', 'source', 'facts', 'runtime']) &&
        positive(row.prototype.prototypeId) &&
        file(row.prototype.source) &&
        file(row.prototype.facts) &&
        file(row.prototype.runtime),
      'invalid owner declaration',
    )
    check(!result.has(row.sourceId) && row.runtime.path === row.sourceId, 'duplicate or noncanonical owner')
    const signature = JSON.stringify(row.prototype),
      old = prototypes.get(row.prototype.prototypeId)
    let prototype = old?.record
    if (old) check(old.signature === signature, 'conflicting prototype declaration')
    else {
      const facts = await json(row.prototype.facts)
      check(record(facts) && typeof facts.sourceEntry === 'string', 'invalid complete prototype facts')
      prototype = parseOriginalPrototype(await bytes(row.prototype.source), facts.sourceEntry)
      check(
        prototype.type === 'Container' &&
          prototype.prototype === row.prototype.prototypeId &&
          isDeepStrictEqual(prototype, facts),
        'prototype bytes/facts differ',
      )
      const runtime = await json(row.prototype.runtime)
      check(
        nativeAliases(prototype, prototype, runtime, row.mapId, true) === row.prototype.runtime.path,
        'noncanonical prototype runtime',
      )
      prototypes.set(row.prototype.prototypeId, { signature, record: prototype })
    }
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
        facts.format === 'openarcanum-original-inventory-source-facts' &&
        facts.version === 1 &&
        facts.sourcePath === row.sourceId &&
        facts.type === 'Container' &&
        facts.prototypeId === row.prototype.prototypeId &&
        record(facts.mobile) &&
        typeof facts.mobile.sourceEntry === 'string',
      'invalid complete owner facts',
    )
    const mobile = parseOriginalMobile(await bytes(row.source), facts.mobile.sourceEntry),
      effective = resolveOriginalEntityFields(mobile, prototype!)
    check(
      mobile.type === 'Container' &&
        isDeepStrictEqual(mobile, facts.mobile) &&
        isDeepStrictEqual(prototype, facts.prototype) &&
        isDeepStrictEqual(effective, facts.effectiveFields) &&
        effective.CONTAINER_INVENTORY_SOURCE === row.inventorySource,
      'native recipe identity/facts differ',
    )
    const runtime = await json(row.runtime),
      worldRow = byPath.get(row.sourceId),
      entity = entities.get(row.sourceId)
    check(
      nativeAliases(mobile, prototype!, runtime, row.mapId) === row.sourceId &&
        worldRow?.role === 'source' &&
        worldRow.mapId === row.mapId &&
        worldRow.type === 'Container' &&
        worldRow.prototype === mobile.prototype &&
        entity &&
        entity.sourcePath === row.sourceId &&
        entity.map.id === row.mapId &&
        matchesOriginalGeneratorDocument(entity, runtime as RawEntityDocument),
      'loaded source container differs',
    )
    const base = entity.base,
      container = entity.container,
      map = entity.map,
      registry = map.entityManager.entities,
      id = entity.id,
      raw = structuredClone(runtime) as RawEntityDocument
    reviewed.push(
      () =>
        entities.get(row.sourceId) === entity &&
        entity.id === id &&
        entity.sourcePath === row.sourceId &&
        entity.map === map &&
        map.id === row.mapId &&
        entity.base === base &&
        entity.container === container &&
        map.entityManager.entities === registry &&
        registry.get(id) === entity &&
        matchesOriginalGeneratorDocument(entity, raw),
    )
    result.set(row.sourceId, row.inventorySource)
  }
  check(
    reader.entities === entities &&
      entities.size === registryRows.length &&
      registryRows.every(([id, entity], index) => [...entities][index]?.[0] === id && entities.get(id) === entity) &&
      reader.world === worldInput &&
      isDeepStrictEqual(reader.world, world) &&
      reviewed.every(check => check()),
    'source registry or owner aliases changed during capture',
  )
  const actual = world.filter(
    row =>
      row.role === 'source' &&
      row.type === 'Container' &&
      (entities.get(row.sourcePath)?.container as unknown as { inventorySource?: number })?.inventorySource !== 0,
  )
  check(
    actual.length === result.size && actual.every(row => result.has(row.sourcePath)),
    'nonzero source owner catalogue is incomplete',
  )
  return result
}
