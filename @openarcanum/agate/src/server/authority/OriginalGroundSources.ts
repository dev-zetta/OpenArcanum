// SPDX-License-Identifier: GPL-3.0-or-later
import { callbackFreeMetadataWeakSet } from './AuthorityCallbackFreeMetadata'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual, types } from 'node:util'
import {
  readOriginalGroundCensus,
  verifyOriginalGroundCensusSourceBundle,
  assertOriginalGroundCensusProof,
  type OriginalGroundCensusProof,
} from '@openarcanum/original-formats/maps/OriginalGroundCensus'
import {
  readOriginalNativeGroundCensus,
  verifyOriginalNativeGroundCensusSourceBundle,
  assertOriginalNativeGroundCensusProof,
  type OriginalNativeGroundCensusProof,
} from '@openarcanum/original-formats/maps/OriginalNativeGroundCensus'
import {
  readOriginalOverlayGroundCensus,
  verifyOriginalOverlayGroundCensusSourceBundle,
  assertOriginalOverlayGroundCensusProof,
  type OriginalOverlayGroundCensusProof,
} from '@openarcanum/original-formats/maps/OriginalOverlayGroundCensus'
import { ORIGINAL_MOBILE_AGGREGATE_LIMITS } from '@openarcanum/original-formats/maps/OriginalMobileAggregate'
import {
  parseOriginalSector,
  type OriginalTileScript,
  type OriginalSectorScript,
  type OriginalSectorMetadata,
} from '@openarcanum/original-formats/maps/OriginalSector'
import type { OriginalSourceSpan } from '@openarcanum/original-formats/maps/OriginalObject'
import type { OriginalObjectRecord } from '@openarcanum/original-formats/maps/OriginalObject'
import type {
  OriginalEntityRegion,
  OriginalEntitySource,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import Entity from '../../shared/entity/Entity'
import { entitySourceDocumentIdentity } from '../../shared/entity/EntitySourceDocument'
import type { AuthorityEntity } from './AuthorityTypes'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'

interface File {
  readonly path: string
  readonly sha256: string
}
interface SourceFile extends File {
  readonly sourceEntry: string
}
interface MapDeclaration {
  readonly mapId: string
  /** A flat copy of the complete original map's MOB files. Discovery here is
   * independent of the descriptor, so an omitted hidden/held MOB cannot pass.
   * Native aggregate declarations omit this editor-only field. */
  readonly sourceDirectory?: string
  readonly census: File
  readonly sources: readonly SourceFile[]
}
export interface OriginalGroundSourcesDocument {
  readonly format: 'openarcanum-original-ground-sources'
  readonly version: 1 | 2 | 3
  readonly maps: readonly MapDeclaration[]
}
export interface OriginalGroundSourceWorldEntry {
  readonly entity: AuthorityEntity
  readonly role: 'source' | 'controlled-prototype'
}
export interface OriginalGroundSourcesReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  /** Also enters each JSON supplier into the authority's content identity. */
  readJson(path: string): Promise<unknown>
  /** Logical module paths, including loose and archived files. */
  listFiles?(directory: string, extension: '.mob'): Promise<readonly string[]>
  world(): readonly OriginalGroundSourceWorldEntry[]
  region(mapId: string): OriginalEntityRegion | null
}
export type OriginalGroundSourceProof =
  OriginalGroundCensusProof | OriginalNativeGroundCensusProof | OriginalOverlayGroundCensusProof
/** Compact original SEC metadata only; no ground/object graph or script grant. */
export interface OriginalGroundScriptSector {
  readonly sourceEntry: string
  readonly sourceSha256: string
  /** Original axes, before the runtime [y,x] transposition. */
  readonly sector: { readonly x: number; readonly y: number }
  readonly sectionMarker: number
  readonly tileScripts: readonly OriginalTileScript[]
  readonly sectorScript: (OriginalSectorScript & { readonly source: OriginalSourceSpan }) | null
  /** Null preserves absence in SEC versions before 0xAA0003, distinct from an
   * explicitly serialized all-zero metadata block. No presentation grant. */
  readonly metadata: (OriginalSectorMetadata & { readonly source: OriginalSourceSpan }) | null
}
export interface OriginalGroundSourceMap {
  readonly mapId: string
  readonly proof: OriginalGroundSourceProof
  readonly scriptSectors: readonly OriginalGroundScriptSector[]
}
/** Compact input-file and structural loader identities, not a raw PRO/JSON
 * graph, live actor capability or an inherited ART provider. */
export interface OriginalGroundPrototypeDocumentWitness {
  readonly prototypeId: number
  readonly typeId: number
  readonly converted: Readonly<{ path: string; sha256: string }>
  readonly sourceDocumentIdentity: string
}
export interface OriginalGroundSources {
  readonly identity: string
  readonly maps: readonly OriginalGroundSourceMap[]
  /** Source provenance only. No native sequence, raw membership or permission. */
  map(mapId: string): OriginalGroundSourceProof | null
  prototypeDocument(mapId: string, prototypeId: number): OriginalGroundPrototypeDocumentWitness | null
}
const captured = new WeakSet<object>()
const admittedWorlds = new WeakMap<object, readonly WorldCapture[]>()
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const safePath = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part.trim() === part && part !== '.' && part !== '..')
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
function fail(detail: string): never {
  throw Object.assign(new Error(`Original ground sources: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_GROUND_SOURCES' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: object, key: PropertyKey): unknown {
  const d = Object.getOwnPropertyDescriptor(value, key)
  check(d && Object.hasOwn(d, 'value'), 'own data fields required')
  return d.value
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain declaration required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)),
    'exact declaration fields required',
  )
  for (const key of keys) data(value, key)
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    !types.isProxy(value) && Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype,
    'plain array required',
  )
  const length = data(value, 'length')
  check(typeof length === 'number' && length <= maximum, 'array exceeds bound')
  check(Reflect.ownKeys(value).length === length + 1, 'dense array required')
  const result: unknown[] = []
  for (let i = 0; i < length; i++) result.push(data(value, String(i)))
  return result
}
function file(value: unknown): File {
  exact(value, ['path', 'sha256'])
  check(safePath(value.path) && digest(value.sha256), 'invalid file reference')
  return Object.freeze({ path: value.path, sha256: value.sha256 })
}
function declaration(value: unknown): OriginalGroundSourcesDocument {
  exact(value, ['format', 'version', 'maps'])
  check(
    value.format === 'openarcanum-original-ground-sources' &&
      (value.version === 1 || value.version === 2 || value.version === 3),
    'invalid document identity',
  )
  const version = value.version
  const ids = new Set<string>(),
    maps = array(value.maps, 32).map(row => {
      exact(row, version === 1 ? ['mapId', 'sourceDirectory', 'census', 'sources'] : ['mapId', 'census', 'sources'])
      check(
        safePath(row.mapId) &&
          !row.mapId.includes('/') &&
          !ids.has(row.mapId) &&
          (version !== 1 || safePath(row.sourceDirectory)),
        'invalid or duplicate map',
      )
      ids.add(row.mapId)
      const entries = new Set<string>(),
        paths = new Set<string>(),
        sources = array(row.sources, 204096).map(source => {
          exact(source, ['path', 'sha256', 'sourceEntry'])
          check(
            safePath(source.path) &&
              digest(source.sha256) &&
              safePath(source.sourceEntry) &&
              !entries.has(source.sourceEntry) &&
              !paths.has(source.path),
            'invalid, duplicate or aliased source',
          )
          entries.add(source.sourceEntry)
          paths.add(source.path)
          return Object.freeze({ path: source.path, sha256: source.sha256, sourceEntry: source.sourceEntry })
        })
      return Object.freeze({
        mapId: row.mapId,
        ...(version === 1 ? { sourceDirectory: row.sourceDirectory as string } : {}),
        census: file(row.census),
        sources: Object.freeze(sources),
      })
    })
  check(maps.length > 0, 'empty declaration')
  return Object.freeze({ format: 'openarcanum-original-ground-sources', version, maps: Object.freeze(maps) })
}
/** Only selects the bounded geometry to load. Bytes and live allocations are
 * independently admitted below before any source metadata is trusted. */
export function originalGroundSourceMapIds(input: unknown): readonly string[] {
  return Object.freeze(input === undefined || input === null ? [] : declaration(input).maps.map(row => row.mapId))
}
interface WorldCapture extends OriginalGroundSourceWorldEntry {
  readonly id: string
  readonly sourcePath: string
  readonly map: AuthorityEntity['map']
  readonly mapId: string
  readonly base: AuthorityEntity['base']
  readonly type: string
  readonly prototypeId: number
  readonly manager: AuthorityEntity['map']['entityManager']
  readonly registry: Map<string, AuthorityEntity>
  readonly identity: () => boolean
}
function allocationIdentity(entity: AuthorityEntity): () => boolean {
  const ecs = entity as unknown as Entity,
    manager = ecs.manager,
    list = ecs.components
  check(list === undefined || (Array.isArray(list) && list.length <= 64), 'bounded source component list required')
  const tokens = [...(list ?? [])],
    componentRows = tokens.map(token => {
      const name = Entity.componentToName(token),
        component: unknown = Reflect.get(entity, name)
      return {
        name,
        component,
        prototype: component && typeof component === 'object' ? Reflect.get(component, '_prototype') : undefined,
      }
    })
  const prototypes = manager?.prototypes,
    prototypeId = String(entity.base.prototype),
    prototype = prototypes?.get(prototypeId)
  return () =>
    ecs.manager === manager &&
    ecs.components === list &&
    (list === undefined || (list.length === tokens.length && list.every((token, index) => token === tokens[index]))) &&
    componentRows.every(row => {
      const current: unknown = Reflect.get(entity, row.name)
      return (
        current === row.component &&
        (!current || typeof current !== 'object' || Reflect.get(current, '_prototype') === row.prototype)
      )
    }) &&
    manager?.prototypes === prototypes &&
    prototypes?.get(prototypeId) === prototype
}
function world(rows: readonly OriginalGroundSourceWorldEntry[]): readonly WorldCapture[] {
  check(Array.isArray(rows) && rows.length <= 200000, 'bounded complete world required')
  const ids = new Set<string>()
  for (const row of rows) {
    const entity = row?.entity
    check(
      entity &&
        entity.base &&
        typeof entity.base.type === 'string' &&
        Number.isSafeInteger(entity.base.prototype) &&
        entity.base.prototype > 0 &&
        safePath(entity.sourcePath) &&
        !ids.has(entity.sourcePath) &&
        safePath(entity.map?.id) &&
        !entity.map.id.includes('/') &&
        ['source', 'controlled-prototype'].includes(row.role) &&
        entity.map.entityManager.entities.get(entity.id) === entity,
      'invalid or incomplete world registry',
    )
    ids.add(entity.sourcePath)
  }
  return rows.map(row =>
    Object.freeze({
      entity: row.entity,
      role: row.role,
      id: row.entity.id,
      sourcePath: row.entity.sourcePath,
      map: row.entity.map,
      mapId: row.entity.map.id!,
      base: row.entity.base,
      type: row.entity.base.type,
      prototypeId: row.entity.base.prototype,
      manager: row.entity.map.entityManager,
      registry: row.entity.map.entityManager.entities,
      identity: allocationIdentity(row.entity),
    }),
  )
}
function sameWorld(before: readonly WorldCapture[], after: readonly WorldCapture[]): boolean {
  const ids = new Map(after.map(row => [row.sourcePath, row]))
  return (
    before.length === after.length &&
    before.every(row => {
      const now = ids.get(row.sourcePath)
      return (
        row.identity() &&
        now?.entity === row.entity &&
        now.role === row.role &&
        now.id === row.id &&
        now.map === row.map &&
        now.mapId === row.mapId &&
        now.base === row.base &&
        now.type === row.type &&
        now.prototypeId === row.prototypeId &&
        now.manager === row.manager &&
        now.registry === row.registry
      )
    })
  )
}
function artDocument(document: unknown): Readonly<Record<string, unknown>> {
  check(document && typeof document === 'object' && !Array.isArray(document), 'missing converted ART supplier')
  const visual = Reflect.get(document, 'Visual'),
    classes = visual && typeof visual === 'object' ? Reflect.get(visual, 'classes') : null,
    current = classes && typeof classes === 'object' ? Reflect.get(classes, 'current') : null
  check(
    current &&
      typeof current === 'object' &&
      !Array.isArray(current) &&
      typeof Reflect.get(current, 'type') === 'string',
    'missing current ART projection',
  )
  return current as Readonly<Record<string, unknown>>
}
function discoveredMobiles(value: unknown, directory: string): readonly string[] {
  const files = array(value, 100000).map(entry => {
    check(
      safePath(entry) &&
        entry.startsWith(directory + '/') &&
        !entry.slice(directory.length + 1).includes('/') &&
        /\.mob$/i.test(entry),
      'invalid complete MOB discovery',
    )
    return entry
  })
  check(new Set(files).size === files.length, 'duplicate discovered MOB')
  return Object.freeze(files.sort(compare))
}

export function assertOriginalGroundSources(value: unknown): asserts value is OriginalGroundSources {
  check(value && typeof value === 'object' && captured.has(value), 'uncaptured source content')
}

/** Initial baseline consumers must use the allocations this content admitted,
 * rather than rebinding identical projected JSON to another world. Later game
 * transactions use their own instance checks and may replace registry maps. */
export function assertOriginalGroundSourcesWorld(
  value: OriginalGroundSources,
  entities: readonly AuthorityEntity[],
): void {
  assertOriginalGroundSources(value)
  const before = admittedWorlds.get(value)
  check(before && Array.isArray(entities) && !types.isProxy(entities), 'admitted source world is unavailable')
  const roles = new Map(before.map(row => [row.entity, row.role]))
  const after = world(entities.map(entity => ({ entity, role: roles.get(entity) ?? 'source' })))
  check(sameWorld(before, after), 'source world allocations changed before baseline capture')
}

/** Review the private admitted initial allocations without returning their
 * Entity graph. Source-history consumers still verify their own exact source
 * row aliases and projected baseline; this helper grants no link chronology. */
export function assertOriginalGroundSourcesInitialManager(value: OriginalGroundSources, manager: object): void {
  assertOriginalGroundSources(value)
  const before = admittedWorlds.get(value)
  check(before && before.every(row => row.manager === manager), 'source content belongs to another initial Manager')
  assertOriginalGroundSourcesWorld(
    value,
    before.map(row => row.entity),
  )
}

/** Initial complete source admission. This deliberately does not infer an
 * insertion sequence from MOB paths or install a native ground-query grant. */
export async function loadOriginalGroundSources(
  value: unknown,
  reader: OriginalGroundSourcesReader,
): Promise<OriginalGroundSources | null> {
  if (value === undefined || value === null) return null
  const document = declaration(value),
    initial = world(reader.world()),
    maps: OriginalGroundSourceMap[] = [],
    suppliers = new Map<string, { sha256: string; bytes: Buffer }>()
  const inventories: { readonly directory: string; readonly files: readonly string[] }[] = []
  const prototypeWitnesses = new Map<string, OriginalGroundPrototypeDocumentWitness>()
  const prototypeKey = (mapId: string, prototypeId: number) => JSON.stringify([mapId, prototypeId])
  let totalBytes = 0
  const bytes = async (ref: File, maximum: number): Promise<Buffer> => {
    const cached = suppliers.get(ref.path)
    if (cached) {
      check(cached.sha256 === ref.sha256 && cached.bytes.length <= maximum, 'conflicting source reference')
      return cached.bytes
    }
    const input = await reader.readBytes(ref.path)
    check(
      !types.isProxy(input) && input instanceof Uint8Array && input.byteLength <= maximum,
      `missing or oversized supplier ${ref.path}`,
    )
    totalBytes += input.byteLength
    check(totalBytes <= 256 * 1024 * 1024, 'source closure exceeds byte bound')
    const copy = Buffer.from(input)
    check(hash(copy) === ref.sha256, `supplier hash differs: ${ref.path}`)
    suppliers.set(ref.path, { sha256: ref.sha256, bytes: copy })
    return copy
  }
  const json = async (
    filename: string,
    expectedSha?: string,
    maximum = 2 * 1024 * 1024,
    prototype?: { mapId: string; prototypeId: number; typeId: number; type: string },
  ): Promise<unknown> => {
    const input = await reader.readBytes(filename)
    check(
      !types.isProxy(input) && input instanceof Uint8Array && input.byteLength <= maximum,
      `missing bounded JSON ${filename}`,
    )
    totalBytes += input.byteLength
    check(totalBytes <= 256 * 1024 * 1024, 'source and JSON closure exceeds byte bound')
    const copy = Buffer.from(input)
    if (expectedSha) check(hash(copy) === expectedSha, `JSON hash differs: ${filename}`)
    let parsed: unknown
    try {
      parsed = JSON.parse(copy.toString('utf8'))
    } catch {
      return fail(`invalid JSON ${filename}`)
    }
    check(isDeepStrictEqual(parsed, await reader.readJson(filename)), `JSON changed during intake: ${filename}`)
    if (prototype) {
      check(parsed && typeof parsed === 'object' && !Array.isArray(parsed), 'converted PRO document required')
      const base = data(parsed, 'Base')
      check(
        base && typeof base === 'object' && !Array.isArray(base) && Object.getPrototypeOf(base) === Object.prototype,
        'converted PRO Base required',
      )
      check(
        data(base, 'type') === prototype.type && data(base, 'prototype') === prototype.prototypeId,
        'converted PRO Base differs from native canonical type/id',
      )
      const key = prototypeKey(prototype.mapId, prototype.prototypeId)
      check(!prototypeWitnesses.has(key), 'duplicate converted PRO witness')
      prototypeWitnesses.set(
        key,
        Object.freeze({
          prototypeId: prototype.prototypeId,
          typeId: prototype.typeId,
          converted: Object.freeze({ path: filename, sha256: hash(copy) }),
          sourceDocumentIdentity: entitySourceDocumentIdentity(parsed),
        }),
      )
    }
    return parsed
  }
  for (const row of document.maps) {
    const mapDocument = await json(`${row.mapId}/Map.json`)
    check(
      mapDocument &&
        typeof mapDocument === 'object' &&
        !Array.isArray(mapDocument) &&
        Reflect.get(mapDocument, 'originalGroundCensus') === row.census.path,
      'converted map must reference this exact ground census',
    )
    const descriptor = await json(row.census.path, row.census.sha256, 32 * 1024 * 1024)
    const census =
        document.version === 3
          ? readOriginalOverlayGroundCensus(descriptor)
          : document.version === 2
            ? readOriginalNativeGroundCensus(descriptor)
            : readOriginalGroundCensus(descriptor),
      currentRegion = reader.region(row.mapId)
    check(
      census.mapName === row.mapId && currentRegion && isDeepStrictEqual(census.loadedSectorRegion, currentRegion),
      'map/loaded geometry differs from census',
    )
    const refs = new Map(row.sources.map(ref => [ref.sourceEntry, ref])),
      used = new Set<string>()
    const read = async (
      source: { readonly sourceEntry: string; readonly sha256: string; readonly byteLength: number },
      maximum = 16 * 1024 * 1024,
    ) => {
      const ref = refs.get(source.sourceEntry)
      check(
        ref && ref.sha256 === source.sha256 && !used.has(source.sourceEntry),
        'missing, repeated or changed source mapping',
      )
      used.add(source.sourceEntry)
      const input = await bytes(ref, maximum)
      check(input.byteLength === source.byteLength, 'source length differs')
      return { sourceEntry: source.sourceEntry, bytes: input }
    }
    let expectedMobileEntries: readonly string[] = []
    if (census.version === 1) {
      const directory = row.sourceDirectory
      check(
        directory && typeof reader.listFiles === 'function',
        'editor source profile requires complete MOB discovery',
      )
      const discovered = discoveredMobiles(await reader.listFiles(directory, '.mob'), directory)
      inventories.push({ directory, files: discovered })
      const declaredMobiles = census.mobiles
        .map(source => {
          const ref = refs.get(source.sourceEntry),
            basename = source.sourceEntry.slice(census.sourceMapDirectory.length)
          check(ref && ref.path === `${directory}/${basename}`, 'MOB source mapping must preserve flat original names')
          return ref.path
        })
        .sort(compare)
      check(isDeepStrictEqual(discovered, declaredMobiles), 'complete discovered MOB census differs')
      expectedMobileEntries = discovered.map(
        filename => census.sourceMapDirectory + filename.slice(directory.length + 1),
      )
    }
    const sectorSources = [],
      mobileSources = [],
      prototypeSources = []
    let aggregateSource: OriginalEntitySource | undefined
    let mobileDifferences: OriginalEntitySource | null = null,
      mobileDeletions: OriginalEntitySource | null = null,
      dynamicMobiles: OriginalEntitySource | null = null
    for (const source of census.sectors) sectorSources.push(await read(source))
    if (census.version === 2)
      aggregateSource = await read(census.mobileAggregate, ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes)
    else if (census.version === 3) {
      aggregateSource = await read(census.mobileState.aggregate, ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes)
      if (census.mobileState.mobileDifferences)
        mobileDifferences = await read(census.mobileState.mobileDifferences, ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes)
      if (census.mobileState.mobileDeletions)
        mobileDeletions = await read(census.mobileState.mobileDeletions, ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes)
      if (census.mobileState.dynamicMobiles)
        dynamicMobiles = await read(census.mobileState.dynamicMobiles, ORIGINAL_MOBILE_AGGREGATE_LIMITS.maxBytes)
    } else for (const source of census.mobiles) mobileSources.push(await read(source))
    for (const source of census.prototypes) prototypeSources.push(await read(source))
    check(used.size === refs.size, 'unused source mapping')
    const documents = new Map<string, unknown>(),
      prototypeDocuments = new Map<number, unknown>()
    for (const object of census.objects) documents.set(object.relativePath, await json(object.relativePath))
    const typeNames =
      'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
        ' ',
      )
    const usedPrototypes = new Set(census.objects.map(object => object.prototypeId))
    for (const source of census.prototypes)
      if (usedPrototypes.has(source.prototypeId))
        prototypeDocuments.set(
          source.prototypeId,
          await json(`Prototypes/${typeNames[source.typeId]}/${source.prototypeId}.json`, undefined, 2 * 1024 * 1024, {
            mapId: row.mapId,
            prototypeId: source.prototypeId,
            typeId: source.typeId,
            type: typeNames[source.typeId],
          }),
        )
    const byRecord = new Map(
      census.objects.map(object => [
        JSON.stringify([object.sourceEntry, object.source.offset, object.source.length]),
        object.relativePath,
      ]),
    )
    const resolveArt = (
      _raw: number,
      _field: string,
      source: OriginalObjectRecord,
    ): Readonly<Record<string, unknown>> => {
      // The source bundle independently reads raw CURRENT_AID and all ordering
      // facts. Rendering selectors are bound to the exact converted supplier;
      // they do not become a gameplay or raw ART compatibility capability.
      if (source.storage === 'prototype') return artDocument(prototypeDocuments.get(source.prototype))
      const path = byRecord.get(JSON.stringify([source.sourceEntry, source.source.offset, source.source.length]))
      check(path, 'ART resolver requested an undeclared source record')
      return artDocument(documents.get(path))
    }
    let proof: OriginalGroundSourceProof
    if (census.version === 3) {
      check(aggregateSource, 'overlay aggregate supplier is absent')
      proof = verifyOriginalOverlayGroundCensusSourceBundle(census, {
        sectorSources,
        aggregateSource,
        mobileDifferences,
        mobileDeletions,
        dynamicMobiles,
        prototypeSources,
        resolveArt,
        projectedDocuments: documents,
      })
      assertOriginalOverlayGroundCensusProof(proof)
    } else if (census.version === 2) {
      check(aggregateSource, 'native aggregate supplier is absent')
      proof = verifyOriginalNativeGroundCensusSourceBundle(census, {
        sectorSources,
        aggregateSource,
        prototypeSources,
        resolveArt,
        projectedDocuments: documents,
      })
      assertOriginalNativeGroundCensusProof(proof)
    } else {
      proof = verifyOriginalGroundCensusSourceBundle(census, {
        sectorSources,
        mobileSources,
        expectedMobileEntries,
        prototypeSources,
        resolveArt,
        projectedDocuments: documents,
      })
      assertOriginalGroundCensusProof(proof)
    }
    const actual = initial.filter(entry => entry.role === 'source' && entry.mapId === row.mapId),
      byPath = new Map(actual.map(entry => [entry.sourcePath, entry.entity]))
    check(actual.length === proof.objects.length, 'complete runtime source census differs')
    for (const object of proof.objects) {
      const entity = byPath.get(object.census.relativePath)
      check(
        entity &&
          entity.base.type === object.census.type &&
          entity.base.prototype === object.census.prototypeId &&
          matchesOriginalSourceEntity(entity, object.projectedDocument as unknown as RawEntityDocument),
        'loaded source object differs from byte-backed projection',
      )
    }
    // The bundle has already checked every source hash and complete SEC parse.
    // Reparse one supplier at a time and retain only compact script/metadata records;
    // tile/roof/object graphs remain owned by the independent source proof.
    const scriptSectors = sectorSources.map(source => {
      const sector = parseOriginalSector(source.bytes, source.sourceEntry)
      return Object.freeze({
        sourceEntry: sector.sourceEntry,
        sourceSha256: sector.sourceSha256,
        sector: sector.sector,
        sectionMarker: sector.sectionMarker,
        tileScripts: sector.tileScripts,
        sectorScript:
          sector.sectorScript === null
            ? null
            : Object.freeze({ ...sector.sectorScript, source: sector.spans.sectorScript! }),
        metadata:
          sector.metadata === null ? null : Object.freeze({ ...sector.metadata, source: sector.spans.metadata! }),
      })
    })
    maps.push(Object.freeze({ mapId: row.mapId, proof, scriptSectors: Object.freeze(scriptSectors) }))
  }
  // Later source/JSON awaits must not hide a new or removed unselected MOB.
  // Finish all discovery awaits before checking the live allocation and fields.
  for (const inventory of inventories)
    check(
      isDeepStrictEqual(
        discoveredMobiles(await reader.listFiles!(inventory.directory, '.mob'), inventory.directory),
        inventory.files,
      ),
      'complete MOB discovery changed during source admission',
    )
  check(sameWorld(initial, world(reader.world())), 'world registry changed during source admission')
  for (const row of maps) {
    check(
      isDeepStrictEqual(reader.region(row.mapId), row.proof.census.loadedSectorRegion),
      'loaded geometry changed during source admission',
    )
    const current = new Map(
      world(reader.world())
        .filter(entry => entry.role === 'source' && entry.entity.map.id === row.mapId)
        .map(entry => [entry.entity.sourcePath, entry.entity]),
    )
    check(current.size === row.proof.objects.length, 'runtime source census changed during admission')
    for (const object of row.proof.objects) {
      const entity = current.get(object.census.relativePath)
      check(
        entity && matchesOriginalSourceEntity(entity, object.projectedDocument as unknown as RawEntityDocument),
        'runtime source fields changed during admission',
      )
    }
  }
  maps.sort((a, b) => compare(a.mapId, b.mapId))
  const byMap = new Map(maps.map(row => [row.mapId, row.proof])),
    witnessTuples = [...prototypeWitnesses]
      .sort(([a], [b]) => compare(a, b))
      .map(([key, row]) => [
        key,
        row.prototypeId,
        row.typeId,
        row.converted.path,
        row.converted.sha256,
        row.sourceDocumentIdentity,
      ]),
    identity = hash(
      JSON.stringify([
        `original-ground-sources-v${document.version}`,
        maps.map(row => [row.mapId, row.proof.identity]),
        witnessTuples,
      ]),
    )
  const content: OriginalGroundSources = Object.freeze({
    identity,
    maps: Object.freeze(maps),
    map: (mapId: string) => byMap.get(mapId) ?? null,
    prototypeDocument(mapId: string, prototypeId: number) {
      check(this === content && captured.has(this), 'converted PRO lookup requires its genuine source receiver')
      check(
        safePath(mapId) && !mapId.includes('/') && Number.isSafeInteger(prototypeId) && prototypeId > 0,
        'bounded converted PRO lookup required',
      )
      return prototypeWitnesses.get(prototypeKey(mapId, prototypeId)) ?? null
    },
  })
  captured.add(content)
  admittedWorlds.set(content, initial)
  suppliers.clear()
  return content
}

/** Permanent loader brand/private admitted tuple only; no allocation callback. */
export interface OriginalGroundSourcesPlanningLifetime {
  readonly profile: 'original-ground-sources-planning-lifetime-v1'
  readonly version: 1
}
interface SourcesPlanningLifetime {
  readonly source: WeakRef<OriginalGroundSources>
  readonly manager: WeakRef<object>
  readonly world: WeakRef<readonly WorldCapture[]>
}
const sourcePlanningLifetimes = new WeakMap<object, SourcesPlanningLifetime>(),
  sourcePlanningGet = WeakMap.prototype.get,
  sourcePlanningSet = WeakMap.prototype.set,
  sourcePlanningDelete = WeakMap.prototype.delete,
  sourcePlanningHas = WeakSet.prototype.has,
  sourcePlanningDeref = WeakRef.prototype.deref
const sourcePlanningApply = Reflect.apply
export function captureOriginalGroundSourcesPlanningLifetime(
  value: OriginalGroundSources,
  manager: object,
): OriginalGroundSourcesPlanningLifetime {
  const rows =
    value && typeof value === 'object' && sourcePlanningHas.call(captured, value)
      ? (sourcePlanningGet.call(admittedWorlds, value) as readonly WorldCapture[] | undefined)
      : undefined
  check(rows, 'planning Source loader brand is foreign')
  for (let i = 0; i < rows.length; i++) check(rows[i]!.manager === manager, 'planning Source initial Manager differs')
  const cap: OriginalGroundSourcesPlanningLifetime = Object.freeze({
    profile: 'original-ground-sources-planning-lifetime-v1',
    version: 1,
  })
  sourcePlanningSet.call(sourcePlanningLifetimes, cap, {
    source: new WeakRef(value),
    manager: new WeakRef(manager),
    world: new WeakRef(rows),
  })
  return cap
}
export function assertOriginalGroundSourcesPlanningLifetime(
  stamp: OriginalGroundSourcesPlanningLifetime,
  value: OriginalGroundSources,
  manager: object,
): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (sourcePlanningApply(sourcePlanningGet, sourcePlanningLifetimes, [stamp]) as
          | SourcesPlanningLifetime
          | undefined)
      : undefined
  check(
    saved &&
      sourcePlanningApply(sourcePlanningDeref, saved.source, []) === value &&
      sourcePlanningApply(sourcePlanningDeref, saved.manager, []) === manager &&
      sourcePlanningApply(sourcePlanningHas, captured, [value]) &&
      sourcePlanningApply(sourcePlanningGet, admittedWorlds, [value]) ===
        sourcePlanningApply(sourcePlanningDeref, saved.world, []),
    'planning Source loader brand or admitted tuple changed',
  )
}
export function disposeOriginalGroundSourcesPlanningLifetime(stamp: OriginalGroundSourcesPlanningLifetime): void {
  sourcePlanningDelete.call(sourcePlanningLifetimes, stamp)
}

/** Successful-call topology only; the original brand assertion still runs. */
export function isOriginalGroundSourcesMetadataCallbackFree(value: unknown): boolean {
  return value !== null && typeof value === 'object' && callbackFreeMetadataWeakSet(captured, value)
}
