// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import type Manager from '../../shared/entity/Manager'
import type { StagedEntityAllocation } from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import AuthoritySectorPlacement from './AuthoritySectorPlacement'
import { prepareExactWrites } from './InventoryOwnership'
import type { AuthorityEntity, AuthorityMap, OwnWrite, Position } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'

export interface OriginalCopiedScriptSlot {
  readonly scriptId: string | null
  readonly flags: number
  readonly counters: readonly [number, number, number, number]
}
export interface OriginalNpcCopyMember {
  readonly sourceId: string
  readonly sourceSha256: string
  /** Complete resolved conversion, including independently owned arrays. */
  readonly raw: RawEntityDocument
  /** Explicit empty/removed slots are retained; code is not re-imported. */
  readonly slots: Readonly<Record<string, OriginalCopiedScriptSlot>>
}
export interface OriginalNpcCopySource {
  readonly profile: 'source-gaylin-generator-copy-v1'
  readonly npc: OriginalNpcCopyMember
  /** Dense source list order, not numeric inventory grid locations. */
  readonly children: readonly OriginalNpcCopyMember[]
}
export interface CapturedOriginalNpcCopySource extends OriginalNpcCopySource { readonly identity: string }
export interface OriginalNpcCopyEcsOptions {
  readonly source: CapturedOriginalNpcCopySource
  readonly map: AuthorityMap
  readonly manager: Pick<Manager, 'stageEntity' | 'prepareStagedEntities' | 'entities' | 'dynamicEntities' | 'prototypes'>
  readonly npc: AuthorityEntity
  readonly children: readonly AuthorityEntity[]
  readonly id: string
  /** Source tile metadata bit2, read before copying. Never inferred from the
   * seed's previously authored Base flags. */
  readonly birthTileWading: boolean
  /** The loader must prove source provenance, effective fields and no hooks
   * outside this reviewed initialization branch. It is rechecked at commit. */
  reviewSource(): boolean
}
export interface PreparedOriginalNpcCopy {
  readonly npc: Entity
  readonly children: readonly Entity[]
  /** Exact Manager candidate shared by ownership, scripts and AI validation. */
  readonly entityRegistry: ReadonlyMap<string, Entity>
  readonly sourceCopies: ReadonlyMap<string, string>
  readonly attachments: readonly Readonly<{ objectId: string; slots: Readonly<Record<string, OriginalCopiedScriptSlot>> }>[]
  preflightRollback(): void
  apply(): void
  rollback(): void
  publish(): void
  discard(): void
  assertApplied(): void
}
/** Real reserved ECS objects; registration and spatial candidates belong to
 * the enclosing world transaction, shared with any simultaneous Gold births. */
export interface StagedOriginalNpcCopy {
  readonly allocations: readonly StagedEntityAllocation[]
  readonly objects: readonly Entity[]
  readonly npc: Entity
  readonly children: readonly Entity[]
  readonly sourceCopies: ReadonlyMap<string, string>
  readonly attachments: readonly Readonly<{ objectId: string; slots: Readonly<Record<string, OriginalCopiedScriptSlot>> }>[]
  assertSource(): void
  assertInitial(): void
  /** Stable lineage, permitting later gameplay changes to flags, pose,
   * quantities and ownership. This is not an initial-document assertion. */
  assertLineage(entityRegistry?: ReadonlyMap<string, Entity>): void
  /** Only after the common registration has rolled back, or before apply. */
  discard(): void
}
const kinds = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'] as const
const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058] as const
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)
const point = (value: unknown): value is Position => Array.isArray(value) && value.length === 2 && value.every(number => Number.isSafeInteger(number) && number >= 0)
function fail(detail: string): never { throw new Error(`Original NPC copy: ${detail}`) }
function component(raw: RawEntityDocument, name: string): Record<string, unknown> {
  const value = raw[name]
  return record(value) ? value : fail(`missing ${name} component`)
}
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { for (const child of Object.values(value)) freeze(child); Object.freeze(value) }
  return value
}
function id(value: unknown): value is string { return typeof value === 'string' && value.length > 0 && value.length <= 900 && value.trim() === value && !/[\x00-\x1f\x7f]/.test(value) }
function flags(value: unknown): string[] {
  if (!Array.isArray(value) || value.some(row => typeof row !== 'string') || new Set(value).size !== value.length) fail('invalid source flags')
  return value as string[]
}
/** This does not infer a valid source from hashes alone. A provenance loader
 * still reviews the actual original catalog and complete initialization branch. */
export function captureOriginalNpcCopySource(input: OriginalNpcCopySource): CapturedOriginalNpcCopySource {
  if (!record(input) || input.profile !== 'source-gaylin-generator-copy-v1' || !Array.isArray(input.children) || input.children.length !== 7) fail('unsupported source closure')
  const copy = structuredClone({ profile: input.profile, npc: input.npc, children: input.children }), members = [copy.npc, ...copy.children], ids = new Set<string>()
  for (const member of members) {
    if (!record(member) || !id(member.sourceId) || ids.has(member.sourceId) || !sha(member.sourceSha256) || !record(member.raw) || !record(member.slots)) fail('invalid source member')
    ids.add(member.sourceId)
    const base = component(member.raw, 'Base')
    if (!point(base.location) || !Array.isArray(base.offset) || base.offset.length !== 2 ||
      base.offset.some(value => !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)) fail('unsupported source location/offset')
    flags(base.flags)
    for (const [slot, state] of Object.entries(member.slots)) if (!/^(?:[0-9]|[12][0-9]|3[0-5])$/.test(slot) || !record(state) ||
      Object.keys(state).length !== 3 || !Object.hasOwn(state, 'scriptId') || !Object.hasOwn(state, 'flags') || !Object.hasOwn(state, 'counters') ||
      state.scriptId !== null && (typeof state.scriptId !== 'string' || !/^[A-Za-z][A-Za-z0-9_-]*:[0-9]+$/.test(state.scriptId)) ||
      typeof state.flags !== 'number' || !Number.isInteger(state.flags) || state.flags < 0 || state.flags > 0xffffffff || !Array.isArray(state.counters) || state.counters.length !== 4 ||
      state.counters.some(value => !Number.isInteger(value) || value < 0 || value > 255)) fail('invalid copied attachment state')
  }
  const base = component(copy.npc.raw, 'Base'), critter = component(copy.npc.raw, 'Critter'), npc = component(copy.npc.raw, 'Npc')
  if (base.type !== 'Npc' || base.prototype !== 17139 || !same(base.offset, [0, 0]) || !same([...flags(base.flags)].sort(), ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'].sort()) ||
    !same([...flags(npc.flags)].sort(), ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'].sort()) || npc.generatorData !== -1200603008 ||
    critter.inventoryIndex !== 7 || critter.inventorySource !== 0 || critter.goldId !== null || !id(npc.substituteInventoryId) ||
    critter.arrowsId !== copy.children[6]!.sourceId || !same(critter.inventory, copy.children.map((member, slot) => ({ id: member.sourceId, slot })))) fail('source generator inventory/cache identity')
  for (let slot = 0; slot < 7; slot++) {
    const member = copy.children[slot]!, child = component(member.raw, 'Base'), item = component(member.raw, 'Item')
    if (child.type !== kinds[slot] || child.prototype !== prototypes[slot] || !flags(child.flags).includes('Inventory') || item.parent !== copy.npc.sourceId ||
      !Number.isInteger(item.invLocation) || (item.invLocation as number) < 0 || component(member.raw, kinds[slot]).inventory !== undefined) fail('source child identity/parent')
  }
  return freeze({ ...copy, identity: createHash('sha256').update(JSON.stringify(copy)).digest('hex') })
}
/** Compare source-facing projected properties without serializing components,
 * their prototype proxies, renderer instances or private runtime services. */
function matches(actual: unknown, expected: unknown): boolean {
  if (actual && typeof actual === 'object' && typeof Reflect.get(actual, 'toPlainObject') === 'function') {
    actual = Reflect.apply(Reflect.get(actual, 'toPlainObject'), actual, [])
  }
  if (Array.isArray(expected) && expected.length === 2 && record(actual) && Object.keys(actual).length === 2 &&
    Object.hasOwn(actual, 'x') && Object.hasOwn(actual, 'y')) actual = [actual.x, actual.y]
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length && expected.every((value, index) => matches(actual[index], value))
  if (record(expected)) return !!actual && typeof actual === 'object' && Object.entries(expected).every(([key, value]) => matches(Reflect.get(actual, key), value))
  return actual === expected
}
function matchesDocument(entity: Entity | AuthorityEntity, raw: RawEntityDocument): boolean {
  const components = (entity as unknown as Entity).components
  if (!Array.isArray(components) || !same(components.map(token => token.componentName || token.name).sort(), Object.keys(raw).sort())) return false
  if (!matchesCapabilities(entity, raw)) return false
  return Object.entries(raw).every(([name, value]) => matches(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), value))
}
function matchesCapabilities(entity: Entity | AuthorityEntity, raw: RawEntityDocument): boolean {
  for (const [name, keys] of Object.entries({ Critter: ['progressionSupported', 'equipmentSupported', 'combatSupported'],
    Npc: ['aiProfile', 'conversationSupported', 'conversationId'], Item: ['groundTransferSupported'] })) {
    const target = Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), expected = raw[name]
    if (target && keys.some(key => Reflect.get(target, key) !== undefined && (!record(expected) || !Object.hasOwn(expected, key)))) return false
  }
  return true
}
/** A resolved document cannot silently acquire prototype-only capabilities.
 * Runtime methods/transient fields are outside _originalData and stay valid. */
function coversPrototype(expected: unknown, inherited: unknown): boolean {
  if (!record(inherited)) return true
  if (Array.isArray(expected) && expected.length === 2 && expected.every(value => typeof value === 'number') &&
    Object.keys(inherited).length === 2 && Object.hasOwn(inherited, 'x') && Object.hasOwn(inherited, 'y')) return true
  if (!record(expected)) return false
  return Object.entries(inherited).every(([key, value]) => Object.hasOwn(expected, key) && coversPrototype(expected[key], value))
}

/** Copy only. Native406010 copies the inventory list and parents directly;
 * no registration, tile/sector planning, equipment or insert hooks occur. */
export function stageOriginalNpcCopyEcs(options: OriginalNpcCopyEcsOptions): StagedOriginalNpcCopy {
  const { map, manager } = options
  if (!id(options.id) || !sha(options.source.identity) || options.children.length !== 7 || typeof options.reviewSource !== 'function' || typeof options.birthTileWading !== 'boolean') fail('invalid copy request')
  const source = captureOriginalNpcCopySource(options.source), copyId = options.id, wading = options.birthTileWading, review = options.reviewSource
  if (source.identity !== options.source.identity) fail('captured source identity changed')
  const originals = [options.npc, ...options.children], members = [source.npc, ...source.children]
  const sourceCopies = new Map(members.map((member, index) => [member.sourceId, index ? `${copyId}#child:${index - 1}` : copyId]))
  const sourceGuards = originals.map((entity, index) => ({ entity, id: entity.id, base: entity.base, map: entity.map,
    prototype: manager.prototypes.get(String(component(members[index]!.raw, 'Base').prototype)),
    components: Object.keys(members[index]!.raw).map(name => [name, Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1))] as const) }))
  const checkSourceClosure = () => {
    for (const [index, guard] of sourceGuards.entries()) {
      const member = members[index]!, entity = guard.entity
      const prototype = manager.prototypes.get(String(component(member.raw, 'Base').prototype))
      if (entity.id !== guard.id || manager.entities.get(entity.id) !== entity as unknown || entity.map !== map || entity.map !== guard.map || entity.base !== guard.base ||
        !prototype || prototype !== guard.prototype || prototype.components.some(token => !Object.hasOwn(member.raw, token.componentName || token.name)) ||
        Object.keys(member.raw).some(name => !coversPrototype(member.raw[name], Reflect.get(Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)) || {}, '_originalData'))) ||
        entity.sourcePath !== member.sourceId || guard.components.some(([name, component]) => Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)) !== component) ||
        !matchesDocument(entity, member.raw)) fail('source closure was superseded')
    }
  }
  const checkSource = () => {
    checkSourceClosure()
    const verdict: unknown = review()
    if (verdict && (typeof verdict === 'object' || typeof verdict === 'function') && typeof (verdict as { then?: unknown }).then === 'function') void Promise.resolve(verdict).catch(() => {})
    if (verdict !== true) fail('source initialization review failed')
    checkSourceClosure()
  }
  checkSource()
  const allocations: StagedEntityAllocation[] = []
  let discarded = false
  try {
    const documents = members.map((member, index) => {
      const raw = structuredClone(member.raw), base = component(raw, 'Base')
      base.flags = [...new Set([...flags(base.flags).filter(flag => index !== 0 || !['Off', 'Invulnerable', 'Wading'].includes(flag)), 'Dynamic',
        ...(index === 0 && wading ? ['Wading'] : [])])]
      if (index === 0) {
        const npc = component(raw, 'Npc'), critter = component(raw, 'Critter')
        npc.flags = [...flags(npc.flags).filter(flag => flag !== 'Generator'), 'Generated']
        npc.standpointDay = [...base.location as Position]; npc.standpointNight = [...base.location as Position]
        critter.inventory = source.children.map((child, slot) => ({ id: sourceCopies.get(child.sourceId)!, slot }))
      } else component(raw, 'Item').parent = copyId
      return raw
    })
    for (const [index, raw] of documents.entries()) {
      const allocation = manager.stageEntity(sourceCopies.get(members[index]!.sourceId)!, raw), entity = allocation.entity
      allocations.push(allocation); entity.sourcePath = entity.id; entity.map = map as unknown as Entity['map']
      if (!matchesDocument(entity, raw)) fail('staged copy differs from its source projection')
    }
    const objects = allocations.map(row => row.entity), identities = objects.map((entity, index) => ({ entity,
      id: sourceCopies.get(members[index]!.sourceId)!, base: entity.base, type: entity.base.type, prototypeId: entity.base.prototype,
      prototype: manager.prototypes.get(String(entity.base.prototype)), tokens: [...entity.components],
      components: Object.keys(documents[index]!).map(name => [name, Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1))] as const) }))
    const initial = () => {
      if (discarded) fail('staged graph was disposed')
      checkSource()
      for (let index = 0; index < objects.length; index++) if (objects[index]!.id !== identities[index]!.id || objects[index]!.map !== map as unknown ||
        objects[index]!.sourcePath !== identities[index]!.id || !matchesDocument(objects[index]!, documents[index]!)) fail('copy graph was superseded')
    }
    initial()
    return Object.freeze({ allocations: Object.freeze([...allocations]), objects: Object.freeze(objects), npc: objects[0]!, children: Object.freeze(objects.slice(1)),
      sourceCopies: new Map(sourceCopies), attachments: freeze(members.map(member => ({ objectId: sourceCopies.get(member.sourceId)!, slots: structuredClone(member.slots) }))),
      assertSource: checkSource, assertInitial: initial,
      assertLineage(registry: ReadonlyMap<string, Entity> = manager.entities) {
        if (discarded || !(registry instanceof Map)) fail('invalid retained graph registry')
        for (const [index, guard] of identities.entries()) {
          const { entity } = guard, raw = documents[index]!, prototype = manager.prototypes.get(String(guard.prototypeId))
          if (registry.get(guard.id) !== entity || entity.id !== guard.id || entity.sourcePath !== guard.id || entity.base !== guard.base ||
            entity.base.type !== guard.type || entity.base.prototype !== guard.prototypeId || !sameAuthorityWorld(map, entity.map as unknown as AuthorityMap) ||
            prototype !== guard.prototype || !prototype || !matchesCapabilities(entity, raw) || entity.components.length !== guard.tokens.length ||
            prototype.components.some(token => !Object.hasOwn(raw, token.componentName || token.name)) ||
            entity.components.some((token, index) => token !== guard.tokens[index]) ||
            guard.components.some(([name, component]) => Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)) !== component) ||
            Object.keys(raw).some(name => !coversPrototype(raw[name], Reflect.get(Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1)) || {}, '_originalData')))) fail('retained graph lineage was superseded')
        }
      },
      discard() {
        if (discarded) return
        if (objects.some(entity => manager.entities.get(entity.id) === entity)) fail('registered copies must roll back before disposal')
        const errors: unknown[] = []
        for (const allocation of [...allocations].reverse()) try { allocation.dispose() } catch (error) { errors.push(error) }
        if (errors.length) throw new AggregateError(errors, 'Original NPC copy disposal failed')
        discarded = true
      },
    })
  } catch (error) {
    for (const allocation of [...allocations].reverse()) allocation.dispose()
    throw error
  }
}

/** Convenience wrapper for a standalone birth. Coordinated restores instead
 * stage graphs first and share one Manager batch and spatial candidate. */
export function prepareOriginalNpcCopyEcs(options: OriginalNpcCopyEcsOptions): PreparedOriginalNpcCopy {
  const { map, manager } = options, staged = stageOriginalNpcCopyEcs(options)
  const entities = staged.objects, sectors = new AuthoritySectorPlacement(), buckets = new Map<object, Map<string, Record<string, AuthorityEntity>>>()
  const geometry: (() => boolean)[] = []
  let state: 'prepared' | 'applied' | 'finished' | 'published' = 'prepared', discarded = false
  try {
    for (const entity of entities) {
      const point: Position = [entity.base.location.x, entity.base.location.y], lookup = map.getTile, tile = lookup.call(map, ...point)
      if (!tile) fail('copied source location has no loaded tile')
      geometry.push(() => map.getTile === lookup && lookup.call(map, ...point) === tile)
      const sector = sectors.at(map, point)
      if (sector.next.has(entity.id)) fail('copied identity already belongs to a sector')
      sector.next.set(entity.id, entity as unknown as AuthorityEntity)
      let types = buckets.get(tile)
      if (!types) { types = new Map(); buckets.set(tile, types) }
      if (!types.has(entity.base.type)) {
        const current = tile[entity.base.type]
        if (current !== undefined && !record(current)) fail('invalid source tile bucket')
        types.set(entity.base.type, { ...current as Record<string, AuthorityEntity> | undefined })
      }
      const bucket = types.get(entity.base.type)!
      if (Object.hasOwn(bucket, entity.id)) fail('copied identity already belongs to a tile')
      Object.defineProperty(bucket, entity.id, { value: entity as unknown as AuthorityEntity, writable: true, configurable: true, enumerable: true })
    }
    const registration = manager.prepareStagedEntities(staged.allocations), placement = sectors.prepare()
    const checkCopies = () => {
      staged.assertInitial()
      if (geometry.some(check => !check())) fail('copied source tile geometry was superseded')
    }
    const values: OwnWrite[] = []
    for (const [tile, types] of buckets) for (const [type, value] of types) values.push([tile, type, value])
    const writes = prepareExactWrites(values, checkCopies, checkCopies)
    const preflight = () => { registration.preflight(); placement.preflight(state === 'applied'); writes.preflight(state === 'applied'); checkCopies() }
    const discard = () => {
      if (discarded) return
      if (state === 'applied' || state === 'published') fail('registered copies must roll back before disposal')
      staged.discard()
      discarded = true
    }
    return { npc: staged.npc, children: staged.children, entityRegistry: registration.entityRegistry, sourceCopies: staged.sourceCopies,
      attachments: staged.attachments,
      preflightRollback() { if (state !== 'applied') fail('copy is not reversible'); preflight() },
      apply() {
        if (state !== 'prepared' || discarded) fail('copy transaction was already consumed')
        let registered = false, located = false
        try { preflight(); registration.apply(); registered = true; placement.apply(); located = true; writes.apply(); state = 'applied' }
        catch (error) { if (located) placement.rollback(); if (registered) registration.rollback(); state = 'finished'; discard(); throw error }
      },
      rollback() {
        if (state === 'published') fail('published copy cannot roll back')
        if (state === 'applied') { preflight(); writes.rollback(); placement.rollback(); registration.rollback() }
        state = 'finished'
      },
      publish() { if (state !== 'applied') fail('only a committed copy may publish'); preflight(); state = 'published'; registration.publish() },
      discard,
      assertApplied() {
        if (state !== 'applied' && state !== 'published') fail('copy is not applied')
        checkCopies()
        for (const entity of entities) if (manager.entities.get(entity.id) !== entity ||
          (map as AuthorityMap & { getSectorFromLocation(location: Entity['base']['location']): { entities: Map<string, Entity> } }).getSectorFromLocation(entity.base.location)?.entities.get(entity.id) !== entity ||
          (map.getTile(entity.base.location.x, entity.base.location.y)?.[entity.base.type] as Record<string, unknown> | undefined)?.[entity.id] !== entity) fail('committed copy registration/placement mismatch')
      } }
  } catch (error) {
    if (state === 'prepared') staged.discard()
    throw error
  }
}
