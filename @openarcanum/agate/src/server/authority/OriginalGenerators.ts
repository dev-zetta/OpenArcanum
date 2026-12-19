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
  projectOriginalEntity,
  resolveOriginalEntityFields,
  originalEntityLocation,
} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { decodeOriginalGroundArtId, parseOriginalTileNames } from '@openarcanum/original-formats/maps/OriginalGroundArt'
import {
  resolveOriginalVisualArt,
  applyOriginalVisualArtPresentation,
} from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseArt, type ArtFrame } from '@openarcanum/original-formats/art/BinaryArt'
import { generatedNpcTemplateText } from '../../shared/entity/GeneratedNpcPresentation'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { OriginalSocialWorldEntry } from '../dialogue/OriginalSocialCatalog'
import {
  captureOriginalNpcCopySource,
  type CapturedOriginalNpcCopySource,
  type OriginalNpcCopyMember,
} from './OriginalNpcCopyEcs'
import type { OriginalGeneratorDefinition } from './OriginalGenerator'
import type { AuthorityEntity } from './AuthorityTypes'
import { matchesOriginalSourceEntity } from './OriginalSourceEntity'

export interface OriginalGeneratorFile {
  readonly path: string
  readonly sha256: string
}
export interface OriginalGeneratorMemberDocument {
  readonly sourceId: string
  readonly source: OriginalGeneratorFile
  readonly facts: OriginalGeneratorFile
  readonly runtime: OriginalGeneratorFile
}
export interface OriginalGeneratorPrototypeDocument {
  readonly prototypeId: number
  readonly source: OriginalGeneratorFile
  readonly facts: OriginalGeneratorFile
  readonly runtime: OriginalGeneratorFile
}
export interface OriginalGeneratorsDocument {
  readonly format: 'openarcanum-original-generators'
  readonly version: 1
  readonly profile: 'source-gaylin-generator-copy-v1'
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly mapId: string
  readonly seed: OriginalGeneratorMemberDocument
  readonly children: readonly OriginalGeneratorMemberDocument[]
  readonly prototypes: readonly OriginalGeneratorPrototypeDocument[]
  readonly visualSources: {
    readonly missingArt: OriginalGeneratorFile
    readonly itemGround: OriginalGeneratorFile
    readonly itemInventory: OriginalGeneratorFile
    readonly arts: readonly {
      readonly rawId: number
      readonly sourceEntry: string
      readonly file: OriginalGeneratorFile
    }[]
  }
  readonly birthTile: {
    readonly sector: OriginalGeneratorFile
    readonly sourceEntry: string
    readonly tileNames: OriginalGeneratorFile
    readonly location: readonly [number, number]
    readonly rawId: number
    readonly metadata: number
    readonly wading: boolean
    readonly tileScript: null
  }
  readonly reviewedUnlistedItems: readonly (OriginalGeneratorMemberDocument & {
    readonly ownerId: string
    readonly prototype: OriginalGeneratorPrototypeDocument
  })[]
}
export interface OriginalGeneratorsReader {
  readBytes(path: string): Promise<Uint8Array | undefined>
  /** Captures JSON into the authority's complete content identity. */
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
  /** Already loaded source objects; no generated identities are admitted here. */
  readonly entities: ReadonlyMap<string, AuthorityEntity>
}
export interface OriginalGeneratorFrame {
  readonly rotation: number
  readonly frame: number
  readonly width: number
  readonly height: number
  readonly hotspot: readonly [number, number]
}
export interface OriginalGeneratorReviewedUnlistedItem extends OriginalNpcCopyMember {
  readonly ownerId: string
  readonly runtimePath: string
  readonly factsPath: string
}
export interface OriginalGeneratorsContent {
  readonly identity: string
  readonly profile: 'source-gaylin-generator-copy-v1'
  readonly sourceProfile: 'archive-editor-mob-v1'
  readonly mapId: string
  readonly copySource: CapturedOriginalNpcCopySource
  readonly definition: OriginalGeneratorDefinition
  readonly sourceIds: readonly string[]
  readonly runtimePaths: Readonly<Record<string, string>>
  readonly prototypePaths: Readonly<Record<string, string>>
  readonly sourceBindings: Readonly<Record<string, OriginalNpcCopyMember['slots']>>
  readonly effectiveFields: Readonly<Record<string, Readonly<Record<string, OriginalFieldValue>>>>
  readonly templateHash: string
  readonly birthTileWading: boolean
  readonly artFrame: OriginalGeneratorFrame
  /** Retained source quarantine, never part of the copied inventory or normal transfer permissions. */
  readonly reviewedUnlistedItems: readonly OriginalGeneratorReviewedUnlistedItem[]
}
const hash = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex')
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  !!value &&
  value.length <= 1024 &&
  value.trim() === value &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => !!part && part !== '.' && part !== '..')
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const integer = (value: unknown, low = 0, high = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= low && (value as number) <= high
const point = (value: unknown): value is readonly [number, number] =>
  Array.isArray(value) && value.length === 2 && value.every(n => integer(n))
const file = (value: unknown): value is OriginalGeneratorFile =>
  exact(value, ['path', 'sha256']) && path(value.path) && sha(value.sha256)
const member = (value: unknown): value is OriginalGeneratorMemberDocument =>
  exact(value, ['sourceId', 'source', 'facts', 'runtime']) &&
  path(value.sourceId) &&
  file(value.source) &&
  file(value.facts) &&
  file(value.runtime)
const prototype = (value: unknown): value is OriginalGeneratorPrototypeDocument =>
  exact(value, ['prototypeId', 'source', 'facts', 'runtime']) &&
  integer(value.prototypeId, 1) &&
  file(value.source) &&
  file(value.facts) &&
  file(value.runtime)
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original generators: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_GENERATOR' })
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}
function check(condition: unknown, detail: string): asserts condition {
  if (!condition) invalid(detail)
}
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  check(record(value), `missing ${name}`)
  return value
}
function originalInt(fields: Readonly<Record<string, OriginalFieldValue>>, name: string): number {
  const value = fields[name]
  check(integer(value, -0x80000000, 0x7fffffff), `non-integer ${name}`)
  return value
}
function reference(fields: Readonly<Record<string, OriginalFieldValue>>, name: string): string | null {
  const value = fields[name]
  if (value === null || (typeof value === 'object' && value?.kind === 'null')) return null
  check(record(value) && value.kind === 'guid' && typeof value.id === 'string', `unsupported reference ${name}`)
  return value.id
}
function mes(bytes: Uint8Array): ReadonlyMap<number, string> {
  const rows = new Map<number, string>(),
    text = Buffer.from(bytes).toString('latin1')
  for (const row of text.matchAll(/\{\s*(\d+)\s*\}\s*\{([^}]*)\}/g)) {
    const key = Number(row[1])
    check(integer(key) && !rows.has(key), 'invalid/duplicate source MES row')
    rows.set(key, row[2]!)
  }
  check(rows.size > 0 && rows.size <= 65536, 'empty/oversized source MES')
  return rows
}
/** Compare source-facing aliases only; ECS methods, renderer state and private
 * services are never serialized to produce public presentation. */
export const matchesOriginalGeneratorDocument = matchesOriginalSourceEntity

/** Explicit archive-source admission. Packed native census differs in one
 * description and allocator identities; this profile never claims byte parity
 * with that other source. Reparse every MOB/PRO, then recompute inheritance and
 * complete projected documents before binding the already loaded objects. */
export async function loadOriginalGenerators(
  value: unknown,
  reader: OriginalGeneratorsReader,
): Promise<OriginalGeneratorsContent | null> {
  if (value === null || value === undefined) return null
  check(
    exact(value, [
      'format',
      'version',
      'profile',
      'sourceProfile',
      'mapId',
      'seed',
      'children',
      'prototypes',
      'visualSources',
      'birthTile',
      'reviewedUnlistedItems',
    ]) &&
      value.format === 'openarcanum-original-generators' &&
      value.version === 1 &&
      value.profile === 'source-gaylin-generator-copy-v1' &&
      value.sourceProfile === 'archive-editor-mob-v1' &&
      path(value.mapId) &&
      !value.mapId.includes('/') &&
      member(value.seed) &&
      Array.isArray(value.children) &&
      value.children.length === 7 &&
      value.children.every(member) &&
      Array.isArray(value.prototypes) &&
      value.prototypes.length === 7 &&
      value.prototypes.every(prototype) &&
      exact(value.visualSources, ['missingArt', 'itemGround', 'itemInventory', 'arts']) &&
      file(value.visualSources.missingArt) &&
      file(value.visualSources.itemGround) &&
      file(value.visualSources.itemInventory) &&
      Array.isArray(value.visualSources.arts) &&
      value.visualSources.arts.length > 0 &&
      value.visualSources.arts.length <= 64 &&
      value.visualSources.arts.every(
        row =>
          exact(row, ['rawId', 'sourceEntry', 'file']) &&
          integer(row.rawId, 0, 0xffffffff) &&
          path(row.sourceEntry) &&
          file(row.file),
      ) &&
      exact(value.birthTile, [
        'sector',
        'sourceEntry',
        'tileNames',
        'location',
        'rawId',
        'metadata',
        'wading',
        'tileScript',
      ]) &&
      file(value.birthTile.sector) &&
      path(value.birthTile.sourceEntry) &&
      file(value.birthTile.tileNames) &&
      point(value.birthTile.location) &&
      integer(value.birthTile.rawId, 0, 0xffffffff) &&
      integer(value.birthTile.metadata, 0, 63) &&
      typeof value.birthTile.wading === 'boolean' &&
      value.birthTile.tileScript === null &&
      Array.isArray(value.reviewedUnlistedItems) &&
      value.reviewedUnlistedItems.length <= 1 &&
      value.reviewedUnlistedItems.every(
        row =>
          exact(row, ['sourceId', 'source', 'facts', 'runtime', 'ownerId', 'prototype']) &&
          path(row.sourceId) &&
          path(row.ownerId) &&
          file(row.source) &&
          file(row.facts) &&
          file(row.runtime) &&
          prototype(row.prototype),
      ),
    'invalid explicit source descriptor',
  )
  const d = structuredClone(value) as unknown as OriginalGeneratorsDocument
  check(reader.entities instanceof Map && Array.isArray(reader.world), 'loaded source registry unavailable')
  const entityRegistry = reader.entities,
    worldMetadata = structuredClone(reader.world)
  const captured = new Map<string, { sha256: string; bytes: Buffer }>()
  const bytes = async (source: OriginalGeneratorFile, maximum = 4 * 1024 * 1024): Promise<Buffer> => {
    const previous = captured.get(source.path)
    if (previous) {
      check(previous.sha256 === source.sha256 && previous.bytes.length <= maximum, 'conflicting input declaration')
      return previous.bytes
    }
    const input = await reader.readBytes(source.path)
    check(input instanceof Uint8Array && input.length <= maximum, `missing/bounded input ${source.path}`)
    const owned = Buffer.from(input)
    check(hash(owned) === source.sha256, `changed input ${source.path}`)
    captured.set(source.path, { sha256: source.sha256, bytes: owned })
    return owned
  }
  const json = async (source: OriginalGeneratorFile): Promise<unknown> => {
    const input = await bytes(source)
    let parsed: unknown
    try {
      parsed = JSON.parse(input.toString('utf8'))
    } catch {
      return invalid(`non-JSON input ${source.path}`)
    }
    const current = await reader.readJson(source.path)
    check(isDeepStrictEqual(current, parsed), `JSON changed during capture ${source.path}`)
    return parsed
  }
  const visualDeclarations = d.visualSources.arts,
    visuals = new Map<number, Record<string, unknown>>(),
    artFrames = new Map<number, ArtFrame>(),
    usedArts = new Set<number>()
  check(
    new Set(visualDeclarations.map(row => row.rawId)).size === visualDeclarations.length,
    'duplicate ART identities',
  )
  const artOptions = {
    missingArt: await bytes(d.visualSources.missingArt, 1024 * 1024),
    mes: new Map([
      ['art/item/item_ground.mes', mes(await bytes(d.visualSources.itemGround))],
      ['art/item/item_inven.mes', mes(await bytes(d.visualSources.itemInventory))],
    ]),
  }
  for (const row of visualDeclarations) {
    check([2, 6].includes(row.rawId >>> 28), 'unreviewed ART family')
    const resolved = resolveOriginalVisualArt(row.rawId, artOptions)
    check(
      resolved.sourceEntry.toLowerCase() === row.sourceEntry.toLowerCase(),
      'ART source filename differs from selectors/MES',
    )
    const art = parseArt(await bytes(row.file, 64 * 1024 * 1024), row.sourceEntry, { trailingData: 'preserve' })
    const presented = applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: art.header.flags,
      storedRotations: art.storedRotations,
      framesPerRotation: art.header.framesPerRotation,
      paletteSlots: art.palettes.map(p => p.slot),
      sourceSha256: art.sha256,
    })
    visuals.set(row.rawId, presented.visual as Record<string, unknown>)
    const rotation = art.storedRotations === 1 ? 0 : row.rawId >>> 28 === 6 ? 0 : (row.rawId >>> 11) & 7,
      frame = presented.visual.frame
    const selected = art.frames.find(value => value.rotation === rotation && value.frame === frame)
    check(selected, 'missing selected ART frame')
    artFrames.set(row.rawId, selected)
  }
  const resolveArt = (id: number): Record<string, unknown> => {
    const raw = id >>> 0,
      visual = visuals.get(raw)
    check(visual, 'undeclared source ART')
    usedArts.add(raw)
    return visual
  }
  const prototypes = new Map<number, { record: OriginalObjectRecord; raw: RawEntityDocument; path: string }>()
  const loadPrototype = async (entry: OriginalGeneratorPrototypeDocument) => {
    check(!prototypes.has(entry.prototypeId), 'duplicate prototype')
    const facts = await json(entry.facts)
    check(record(facts) && typeof facts.sourceEntry === 'string', 'invalid PRO facts')
    const source = parseOriginalPrototype(await bytes(entry.source), facts.sourceEntry)
    check(
      source.prototype === entry.prototypeId && isDeepStrictEqual(facts, source),
      'complete PRO facts differ from native source',
    )
    const projected = projectOriginalEntity(source, source, { mapName: d.mapId, prototype: true, resolveArt }),
      runtime = await json(entry.runtime)
    check(isDeepStrictEqual(runtime, projected.document), 'complete prototype projection differs from source')
    prototypes.set(entry.prototypeId, { record: source, raw: projected.document, path: entry.runtime.path })
  }
  for (const entry of d.prototypes) await loadPrototype(entry)
  check(
    isDeepStrictEqual(
      [...prototypes.keys()].sort((a, b) => a - b),
      [6117, 7058, 8159, 10079, 11079, 11106, 17139],
    ),
    'unreviewed copy prototypes',
  )
  const declarations = [d.seed, ...d.children],
    paths = new Map<string, OriginalSocialWorldEntry>()
  for (const entry of worldMetadata) {
    check(!paths.has(entry.sourcePath), 'duplicate loaded source metadata')
    paths.set(entry.sourcePath, entry)
  }
  const byGuid = new Map<string, OriginalSocialWorldEntry>()
  for (const row of worldMetadata) {
    const guid = row.sourcePath.match(/\/([A-F0-9]{8}(?:-[A-F0-9]{4}){3}-[A-F0-9]{12})\.json$/)?.[1]
    if (guid) {
      check(!byGuid.has(guid), 'ambiguous original GUID')
      byGuid.set(guid, row)
    }
  }
  const fieldsById: Record<string, Readonly<Record<string, OriginalFieldValue>>> = Object.create(null),
    loadedIds = new Set<string>()
  const loadMember = async (entry: OriginalGeneratorMemberDocument): Promise<OriginalNpcCopyMember> => {
    check(!loadedIds.has(entry.sourceId), 'duplicate source member')
    loadedIds.add(entry.sourceId)
    const facts = await json(entry.facts)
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
        facts.format === 'openarcanum-original-generator-object-facts' &&
        facts.version === 1 &&
        facts.sourcePath === entry.sourceId &&
        record(facts.mobile) &&
        typeof facts.mobile.sourceEntry === 'string',
      'invalid complete MOB facts',
    )
    const source = parseOriginalMobile(await bytes(entry.source), facts.mobile.sourceEntry),
      proto = prototypes.get(source.prototype)
    check(
      proto &&
        isDeepStrictEqual(facts.mobile, source) &&
        isDeepStrictEqual(facts.prototype, proto.record) &&
        facts.type === source.type &&
        facts.prototypeId === source.prototype,
      'complete MOB/PRO facts differ from native source',
    )
    const effective = resolveOriginalEntityFields(source, proto.record)
    check(isDeepStrictEqual(facts.effectiveFields, effective), 'effective fields differ from native inheritance')
    const projected = projectOriginalEntity(source, proto.record, { mapName: d.mapId, resolveArt }),
      world = paths.get(entry.sourceId)
    check(
      projected.relativePath === entry.sourceId &&
        world &&
        world.role === 'source' &&
        world.mapId === d.mapId &&
        world.type === source.type &&
        world.prototype === source.prototype,
      'loaded source registry differs from MOB identity/location',
    )
    const raw = projected.document
    const canonical = (name: string, type: string): string | null => {
      const guid = reference(effective, name)
      if (guid === null) return null
      const target = byGuid.get(guid)
      check(
        target && target.mapId === d.mapId && target.type === type && target.role === 'source',
        `unresolved/wrong-type native ${name}`,
      )
      return target.sourcePath
    }
    if (source.type === 'Npc') {
      const list = effective.CRITTER_INVENTORY_LIST_IDX
      check(
        record(list) && list.kind === 'sparse-array' && Array.isArray(list.entries),
        'missing complete native child list',
      )
      component(raw, 'Critter').inventory = list.entries.map((row: unknown, index: number) => {
        check(
          record(row) &&
            row.slot === index &&
            record(row.value) &&
            row.value.kind === 'guid' &&
            typeof row.value.id === 'string',
          'non-dense native child list',
        )
        const target = byGuid.get(row.value.id)
        check(target && target.mapId === d.mapId, 'unresolved native child')
        return { id: target.sourcePath, slot: index }
      })
      for (const [name, key] of [
        ['CRITTER_GOLD', 'goldId'],
        ['CRITTER_ARROWS', 'arrowsId'],
        ['CRITTER_BULLETS', 'bulletsId'],
        ['CRITTER_POWER_CELLS', 'powerCellsId'],
        ['CRITTER_FUEL', 'fuelId'],
      ] as const)
        component(raw, 'Critter')[key] = canonical(name, name === 'CRITTER_GOLD' ? 'Gold' : 'Ammo')
      component(raw, 'Npc').substituteInventoryId = canonical('NPC_SUBSTITUTE_INVENTORY', 'Container')
      for (const name of ['NPC_LEADER', 'NPC_COMBAT_FOCUS', 'NPC_WHO_HIT_ME_LAST', 'CRITTER_FLEEING_FROM'])
        check(reference(effective, name) === null, `unreviewed native ${name}`)
      check(
        effective.CRITTER_FOLLOWER_IDX === null &&
          effective.NPC_WAYPOINTS_IDX === null &&
          effective.NPC_DAMAGE_IDX === null &&
          effective.NPC_SHIT_LIST_IDX === null &&
          originalInt(effective, 'CRITTER_AUTO_LEVEL_SCHEME') === 92,
        'unreviewed source initialization branch',
      )
    } else component(raw, 'Item').parent = canonical('ITEM_PARENT', 'Npc')
    if (Object.hasOwn(effective, 'ITEM_INV_AID')) resolveArt(originalInt(effective, 'ITEM_INV_AID'))
    const runtime = await json(entry.runtime)
    check(isDeepStrictEqual(runtime, raw), 'complete runtime projection differs from native fields/aliases')
    const activeSlots = Object.entries(projected.scriptSlots).filter(([, slot]) => slot.scriptId !== null)
    check(
      source.type === 'Npc'
        ? activeSlots.length === 1 && activeSlots[0]![0] === '9' && activeSlots[0]![1].scriptId === 'arcanum:2816'
        : activeSlots.length === 0,
      'unreviewed source script attachment',
    )
    const actual = entityRegistry.get(entry.sourceId)
    check(
      actual && actual.sourcePath === entry.sourceId && matchesOriginalGeneratorDocument(actual, raw),
      'loaded ECS differs from captured runtime aliases',
    )
    fieldsById[entry.sourceId] = effective
    return { sourceId: entry.sourceId, sourceSha256: source.sourceSha256, raw, slots: projected.scriptSlots }
  }
  const members: OriginalNpcCopyMember[] = []
  for (const entry of declarations) members.push(await loadMember(entry))
  const copySource = captureOriginalNpcCopySource({ profile: d.profile, npc: members[0]!, children: members.slice(1) })
  const sourceFields = fieldsById[d.seed.sourceId]!,
    location = originalEntityLocation(sourceFields)
  check(location && isDeepStrictEqual(location, d.birthTile.location), 'birth tile differs from native location')
  const sector = parseOriginalSector(await bytes(d.birthTile.sector, 8 * 1024 * 1024), d.birthTile.sourceEntry)
  check(
    sector.sector.x === Math.floor(location[1] / 64) && sector.sector.y === Math.floor(location[0] / 64),
    'birth SEC identity differs from native axes',
  )
  const index = (location[0] % 64) * 64 + (location[1] % 64),
    rawTile = sector.groundAids[index]
  check(
    rawTile === d.birthTile.rawId && !sector.tileScripts.some(row => row.location === index),
    'birth tile source/absence of callback differs',
  )
  const terrain = parseOriginalTileNames(await bytes(d.birthTile.tileNames)),
    decoded = decodeOriginalGroundArtId(rawTile!),
    f = decoded.fields
  const group =
    f.type === 0
      ? f.outdoor
        ? f.flippableBase
          ? terrain.outdoorFlippable
          : terrain.outdoorNonFlippable
        : f.flippableBase
          ? terrain.indoorFlippable
          : terrain.indoorNonFlippable
      : f.outdoor
        ? f.flippable
          ? terrain.outdoorFlippable
          : terrain.outdoorNonFlippable
        : f.flippable
          ? terrain.indoorFlippable
          : terrain.indoorNonFlippable
  const metadata = group[f.type === 0 ? f.base : f.tile]?.flags
  check(
    metadata !== undefined && metadata === d.birthTile.metadata && Boolean(metadata & 2) === d.birthTile.wading,
    'birth terrain metadata differs from source MES',
  )
  const quarantined: OriginalGeneratorReviewedUnlistedItem[] = []
  for (const entry of d.reviewedUnlistedItems) {
    check(
      entry.ownerId === d.seed.sourceId &&
        entry.sourceId.endsWith('/Weapon/4F2B970C-22D7-40A8-B803-339469D4B8B6.json') &&
        entry.prototype.prototypeId === 6049,
      'unreviewed unlisted inventory profile',
    )
    await loadPrototype(entry.prototype)
    const item = await loadMember(entry),
      child = component(item.raw, 'Item')
    check(
      component(item.raw, 'Base').type === 'Weapon' &&
        component(item.raw, 'Base').prototype === 6049 &&
        child.parent === entry.ownerId &&
        child.invLocation === 1004 &&
        (component(item.raw, 'Base').flags as string[]).includes('Inventory') &&
        !copySource.children.some(member => member.sourceId === entry.sourceId) &&
        Object.keys(item.slots).length === 0,
      'unlisted source item was repaired or expanded',
    )
    quarantined.push({ ...item, ownerId: entry.ownerId, runtimePath: entry.runtime.path, factsPath: entry.facts.path })
  }
  check(usedArts.size === visualDeclarations.length, 'unused or incomplete ART declaration')
  check(
    reader.entities === entityRegistry && isDeepStrictEqual(reader.world, worldMetadata),
    'loaded source registry changed during capture',
  )
  for (const member of [...members, ...quarantined]) {
    const actual = entityRegistry.get(member.sourceId)
    check(
      actual && actual.sourcePath === member.sourceId && matchesOriginalGeneratorDocument(actual, member.raw),
      'loaded ECS changed during capture',
    )
  }
  const current = originalInt(sourceFields, 'CURRENT_AID') >>> 0,
    selected = artFrames.get(current)
  check(selected && visuals.get(current)?.animation === 'Stand', 'unreviewed generator presentation/ART bounds')
  const seed = entityRegistry.get(d.seed.sourceId)!,
    templateHash = hash(generatedNpcTemplateText(seed as unknown as Entity))
  const identity = hash(
    JSON.stringify([d, copySource.identity, templateHash, [...captured].map(([path, row]) => [path, row.sha256])]),
  )
  const definition: OriginalGeneratorDefinition = {
    contentIdentity: identity,
    sourceId: d.seed.sourceId,
    mapId: d.mapId,
    location,
    packedData: originalInt(sourceFields, 'NPC_GENERATOR_DATA'),
    npcFlags: originalInt(sourceFields, 'NPC_FLAGS'),
  }
  return freeze({
    identity,
    profile: d.profile,
    sourceProfile: d.sourceProfile,
    mapId: d.mapId,
    copySource,
    definition,
    sourceIds: declarations.map(entry => entry.sourceId),
    runtimePaths: Object.fromEntries(declarations.map(entry => [entry.sourceId, entry.runtime.path])),
    prototypePaths: Object.fromEntries([...prototypes].map(([id, row]) => [id, row.path])),
    sourceBindings: Object.fromEntries(members.map(member => [member.sourceId, member.slots])),
    effectiveFields: fieldsById,
    templateHash,
    birthTileWading: d.birthTile.wading,
    artFrame: {
      rotation: selected.rotation,
      frame: selected.frame,
      width: selected.width,
      height: selected.height,
      hotspot: [selected.hotspot.x, selected.hotspot.y] as const,
    },
    reviewedUnlistedItems: quarantined,
  })
}
