// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type Manager from '../../shared/entity/Manager'
import type { StagedEntityAllocation, StagedEntityRegistration } from '../../shared/entity/Manager'
import type { RawEntityDocument } from '../../shared/entity/EntityData'
import type { ScriptObject, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import type AuthoritySectorPlacement from './AuthoritySectorPlacement'
import InventoryOwnership, { prepareExactWrites, type GoldOwnershipUniverse, type ItemRecord, type OwnershipSnapshot, type OwnershipTransaction } from './InventoryOwnership'
import { assertOriginalInventoryRecipeContent, assertOriginalInventoryRecipeTemplate, originalInventoryRecipeTemplate,
  type OriginalInventoryRecipeContent, type OriginalInventoryRecipeTemplate } from './OriginalInventoryRecipeContent'
import { authorityMapId, authorityMaps, sameAuthorityWorld } from './AuthorityWorldScope'
import { exactKeys, integer, position, validPosition, type AuthorityEntity, type AuthorityMap, type ItemEntity, type Position } from './AuthorityTypes'

export interface ItemBirth {
  readonly id: string
  readonly sequence: number
  readonly contentIdentity: string
  readonly basicPrototypeId: number
  readonly prototypeId: number
  readonly type: string
  readonly mapId: string
  readonly location: Position
}
export interface ItemBirthSnapshot { readonly version: 1; readonly contentIdentity: string; readonly allocator: number; readonly births: readonly ItemBirth[] }
export interface AuthorityItemBirthOptions {
  readonly ownership: InventoryOwnership
  readonly factory: Pick<Manager, 'stageEntity' | 'prepareStagedEntities'>
  readonly catalog: OriginalInventoryRecipeContent
  readonly transactions: AuthorityItemTransactions
}
/** Source facts only. Callers must separately validate the active ownership,
 * insertion, lifecycle, hooks and geometry capabilities they intend to use. */
export interface OriginalItemBirthSourceMember {
  readonly declaration: ItemBirth
  readonly template: OriginalInventoryRecipeTemplate
  readonly active: boolean
  /** Recheck this exact allocation and activation scope; rejected pooled
   * objects cannot keep a saved source witness after disposal/reuse. */
  assertCurrent(): void
}
export interface PreparedItemBirthRestore {
  readonly universe: GoldOwnershipUniverse
  readonly metadata: OwnershipTransaction
  getObject(id: string): ScriptObject | null | undefined
  discard(): void
}
export interface PreparedItemBirthRestoreResources {
  readonly allocations: readonly StagedEntityAllocation[]
  prepare(registration: StagedEntityRegistration, sectors: AuthoritySectorPlacement, baseUniverse?: GoldOwnershipUniverse): PreparedItemBirthRestore
  discard(): void
}
interface Witness {
  readonly declaration: ItemBirth
  readonly template: OriginalInventoryRecipeTemplate
  readonly entity: ItemEntity
  readonly base: ItemEntity['base']
  readonly item: ItemEntity['item']
  readonly components: Entity['components']
  readonly tokens: readonly Entity['components'][number][]
  readonly componentObjects: readonly unknown[]
  readonly prototype: Entity
  readonly prototypeAlias: unknown
  readonly allocation: StagedEntityAllocation
  record?: ItemRecord
}
interface Scope {
  readonly births: Map<string, Witness>
  readonly retained: Map<string, Witness>
  readonly allocations: StagedEntityAllocation[]
  allocator: number
  registry?: ReadonlyMap<string, Entity>
  registryRows?: readonly (readonly [string, Entity])[]
  universe?: GoldOwnershipUniverse
  state: 'pending' | 'applied' | 'revoked'
  sealed: boolean
}
const MAX_BIRTHS = 65536
const componentKey = (token: Entity['components'][number]): string => { const name = token.componentName || token.name; return name[0]!.toLowerCase() + name.slice(1) }
const copyBirth = (birth: ItemBirth): ItemBirth => Object.freeze({ ...birth, location: Object.freeze([...birth.location]) as unknown as Position })
function fail(detail: string): never { throw Object.assign(new Error(`Original item births: ${detail}`), { code: 'UNSUPPORTED_OPERATION' }) }
const sourceKey = (key: string): boolean => key !== 'entity' && !key.startsWith('_')

/** Compare complete source-facing fields and reject extra inherited serialized
 * data. Engine bookkeeping is excluded explicitly, never captured as source. */
function exactSource(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    if (actual && typeof actual === 'object' && Reflect.get(actual, '_set') instanceof Set) {
      return isDeepStrictEqual([...Reflect.get(actual, '_set') as Set<unknown>], expected)
    }
    if (expected.length === 2 && expected.every(value => typeof value === 'number') && actual && typeof actual === 'object' && 'x' in actual && 'y' in actual) {
      return Reflect.get(actual, 'x') === expected[0] && Reflect.get(actual, 'y') === expected[1] &&
        Object.keys(actual).filter(sourceKey).every(key => ['x', 'y'].includes(key) || key === 'observers' && Reflect.get(actual, key) === undefined)
    }
    return Array.isArray(actual) && actual.length === expected.length && expected.every((value, index) => exactSource(actual[index], value))
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') return false
    const expectedKeys = Object.keys(expected)
    // Every Component has an empty Flags object even if that component's
    // original projection does not serialize flags (for example Visual).
    const extra = Object.keys(actual).filter(sourceKey).filter(key => !expectedKeys.includes(key) && Reflect.get(actual, key) !== undefined)
    if (extra.some(key => key !== 'flags' || !(Reflect.get(Reflect.get(actual, key), '_set') instanceof Set) || Reflect.get(Reflect.get(actual, key), '_set').size !== 0)) return false
    return expectedKeys.every(key => exactSource(Reflect.get(actual, key), Reflect.get(expected, key)))
  }
  return actual === expected
}

/** Retained normal basic-prototype allocations. Catalog provenance is required
 * before allocation; a caller-provided flag or prototype number grants no
 * admission. Gold stays in AuthorityGold and shares the same coordinator. */
export default class AuthorityItemBirths {
  private readonly proofs = new Map<ItemEntity, Witness>()
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Scope>()
  private readonly pending = new Set<Scope>()
  private readonly universes = new WeakMap<object, Scope>()
  private births = new Map<string, Witness>()
  private retained = new Map<string, Witness>()
  private allocator = 1
  private closed = false
  constructor(private readonly options: AuthorityItemBirthOptions) {
    assertOriginalInventoryRecipeContent(options.catalog)
    if (!options.ownership || !options.transactions || typeof options.factory?.stageEntity !== 'function' || typeof options.factory.prepareStagedEntities !== 'function' ||
      options.transactions.ownership !== options.ownership || options.transactions.factory !== options.factory) fail('missing or mismatched authoritative services')
    this.options = Object.freeze({ ...options })
  }

  private map(mapId: string, location: Position): AuthorityMap {
    const map = authorityMaps(this.options.ownership.bindingMap).find(map => authorityMapId(map) === mapId)
    if (!map || !validPosition(location) || location.some(value => value < 0 || value > 0x7fffffff) ||
      location[0] >= map.width * 64 || location[1] >= map.height * 64 || !map.getTile(...location)?.type) fail('birth map or native location unavailable')
    return map
  }
  private template(basicPrototypeId: number): OriginalInventoryRecipeTemplate {
    const template = originalInventoryRecipeTemplate(this.options.catalog, basicPrototypeId)
    assertOriginalInventoryRecipeTemplate(template)
    if (template.contentIdentity !== this.options.catalog.identity || template.type === 'Gold' ||
      !Object.values(template.slots).every(slot => slot.scriptId === null && slot.flags === 0 && slot.counters.every(value => value === 0))) fail('prototype has no reviewed empty-hook item birth profile')
    return template
  }
  private assertPrototype(witness: Witness): void {
    const prototype = witness.prototype, raw = witness.template.sourceRaw
    if (!prototype || Reflect.get(witness.entity, 'prototype') !== witness.prototypeAlias ||
      (witness.entity as unknown as Entity).manager.prototypes.get(String(witness.declaration.prototypeId)) !== prototype ||
      !Array.isArray(prototype.components) || prototype.components.length !== Object.keys(raw).length ||
      !prototype.components.every(token => Object.hasOwn(raw, token.componentName || token.name))) fail('loaded prototype identity or component closure changed')
    for (const [name, shape] of Object.entries(raw)) {
      const component = Reflect.get(prototype, name[0]!.toLowerCase() + name.slice(1))
      if (!component || !exactSource(Reflect.get(component, '_originalData'), shape) || !exactSource(component, shape)) fail('loaded prototype serialized fields differ from captured native source')
    }
  }
  private assertWitness(witness: Witness): void {
    if (this.closed || this.proofs.get(witness.entity) !== witness) fail('revoked item allocation witness')
    assertOriginalInventoryRecipeTemplate(witness.template)
    const entity = witness.entity as unknown as Entity, declaration = witness.declaration
    if (entity.id !== declaration.id || entity.sourcePath !== declaration.id || entity.base !== witness.base || entity.item !== witness.item ||
      entity.base.prototype !== declaration.prototypeId || entity.base.type !== declaration.type || !sameAuthorityWorld(this.options.ownership.bindingMap, witness.entity.map) ||
      entity.components !== witness.components || entity.components.length !== witness.tokens.length || entity.components.some((token, index) =>
        token !== witness.tokens[index] || Reflect.get(entity, componentKey(token)) !== witness.componentObjects[index])) fail('item allocation/component identity changed')
    this.assertPrototype(witness)
    const raw = structuredClone(witness.template.sourceRaw), base = raw.Base!, item = raw.Item! as Record<string, unknown>
    // Ownership alone projects native lifecycle fields. Before the private
    // record mint, this exact allocation must expose its source birth state.
    const lifecycle = witness.record ? this.options.ownership.nativeItemSourceProjection(witness.entity) : null
    if (witness.record && !lifecycle) fail('native item lifecycle projection was revoked')
    base.location = lifecycle ? [...lifecycle.location] : [...declaration.location]
    base.offset = lifecycle ? [...lifecycle.offset] : base.offset
    base.flags = lifecycle ? [...lifecycle.flags] : [...new Set([...(base.flags as readonly string[]), 'Dynamic'])]
    item.parent = lifecycle?.parent ?? null
    item.invLocation = lifecycle ? lifecycle.inventoryLocation : item.invLocation
    // The explicit record mint enrolls identification after this initial
    // source review. A rejected pooled Entity may still have an old, revoked
    // identification capture; never consult that previous allocation here.
    const sourceFlags = witness.record ? this.options.ownership.itemFlagsForIdentity(witness.entity) : [...witness.entity.item.flags]
    if (!isDeepStrictEqual(sourceFlags, witness.template.sourceFlags)) fail('item identification source differs from captured prototype')
    // itemFlagsForIdentity has checked the physical Identified bit against the
    // private ledger. Preserve that validated projection in the full comparison.
    item.flags = [...witness.entity.item.flags]
    if (!Object.entries(raw).every(([name, shape]) =>
      exactSource(Reflect.get(entity, name[0]!.toLowerCase() + name.slice(1)), shape))) fail('item fields differ from captured prototype and ownership projections')
  }
  private assertScope(scope: Scope): void {
    if (scope.state === 'revoked') fail('item birth scope was revoked')
    if (scope.registry) {
      const rows = [...scope.registry]
      if (!scope.registryRows || rows.length !== scope.registryRows.length || rows.some(([id, entity], index) => id !== scope.registryRows![index]![0] || entity !== scope.registryRows![index]![1])) fail('candidate item registry was superseded')
    }
    for (const [id, witness] of scope.retained) {
      if (witness.declaration.id !== id || scope.registry && scope.registry.get(id) !== witness.entity as unknown) fail('candidate item membership changed')
      this.assertWitness(witness)
    }
    // Host effects use the ownership draft. Before the common registry is
    // applied, a new allocation must still expose its exact source birth pose
    // and parent/grid baseline; direct edits cannot masquerade as staged writes.
    if (scope.state === 'pending' && (!scope.registry || this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity> !== scope.registry)) {
      for (const allocation of scope.allocations) {
        const witness = this.proofs.get(allocation.entity as unknown as ItemEntity)
        if (!witness || !isDeepStrictEqual(position(witness.entity), witness.declaration.location) ||
          authorityMapId(witness.entity.map) !== witness.declaration.mapId || witness.entity.item.parent !== null ||
          witness.entity.item.invLocation !== (witness.template.sourceRaw.Item! as Record<string, unknown>).invLocation ||
          !exactSource(witness.entity.base.offset, witness.template.sourceRaw.Base!.offset) ||
          !isDeepStrictEqual([...witness.entity.base.flags], [...new Set([...(witness.template.sourceRaw.Base!.flags as readonly string[]), 'Dynamic'])])) fail('uncommitted item birth baseline changed')
      }
    }
  }
  reviewItem(entity: ItemEntity): boolean {
    const witness = this.proofs.get(entity)
    if (!witness || this.closed) return false
    const known = this.retained.get(entity.sourcePath) === witness || [...this.pending].some(scope => scope.state !== 'revoked' && scope.retained.get(entity.sourcePath) === witness)
    if (!known) return false
    if (this.retained.get(entity.sourcePath) === witness && entity.map.entityManager.entities.get(entity.id) !== entity) return false
    try { this.assertWitness(witness); return true } catch { return false }
  }
  private member(witness: Witness, active: boolean, universe?: GoldOwnershipUniverse): OriginalItemBirthSourceMember {
    return Object.freeze({ declaration: witness.declaration, template: witness.template, active, assertCurrent: () => {
      const current = this.sourceMember(witness.entity, universe)
      if (!current || current.declaration !== witness.declaration || current.template !== witness.template || current.active !== active) fail('saved source member witness was superseded')
    } })
  }
  private sourceScope(universe: GoldOwnershipUniverse): Scope {
    const scope = universe.nativeItems && this.universes.get(universe.nativeItems)
    if (!scope || scope.universe?.nativeItems !== universe.nativeItems || scope.state === 'revoked' ||
      scope.state === 'pending' && !this.pending.has(scope) ||
      scope.state === 'applied' && (this.births !== scope.births || this.retained !== scope.retained ||
        this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity> !== scope.registry)) fail('unreviewed or expired item source universe')
    this.assertScope(scope)
    return scope
  }
  /** Attest the exact common registry; an equal-content Map alias cannot
   * substitute for the private native ownership/restore registration. */
  assertSourceRegistry(universe: GoldOwnershipUniverse, registry: ReadonlyMap<string, Entity>): void {
    if (this.closed || this.sourceScope(universe).registry !== registry) fail('unreviewed item source registry')
  }
  sourceMember(entity: AuthorityEntity, universe?: GoldOwnershipUniverse): OriginalItemBirthSourceMember | null {
    const witness = this.proofs.get(entity as ItemEntity)
    if (!witness || this.closed) return null
    this.assertWitness(witness)
    if (universe !== undefined) {
      const scope = this.sourceScope(universe)
      if (scope.retained.get(entity.sourcePath) !== witness) fail('unreviewed item source member')
      if (universe.retained.get(entity.sourcePath) !== witness.record || (scope.births.has(entity.sourcePath) ? universe.records.get(entity.sourcePath) !== witness.record : universe.records.has(entity.sourcePath))) fail('item source universe membership changed')
      return this.member(witness, scope.births.has(entity.sourcePath), universe)
    }
    if (this.retained.get(entity.sourcePath) === witness) {
      if (entity.map.entityManager.entities.get(entity.id) !== entity) fail('retained item registration changed')
      return this.member(witness, this.births.has(entity.sourcePath))
    }
    const scope = [...this.pending].find(scope => scope.state === 'pending' && scope.retained.get(entity.sourcePath) === witness)
    if (!scope) return null
    this.assertScope(scope)
    return this.member(witness, scope.births.has(entity.sourcePath))
  }
  isActive(id: string, draft?: ScriptTransactionDraft): boolean | undefined {
    const scope = draft ? this.candidates.get(draft) : undefined
    if ((scope?.retained ?? this.retained).has(id)) return (scope?.births ?? this.births).has(id)
    return undefined
  }
  private newScope(): Scope { return { births: new Map(this.births), retained: new Map(this.retained), allocator: this.allocator, allocations: [], state: 'pending', sealed: false } }
  private candidate(draft: ScriptTransactionDraft): Scope {
    let scope = this.candidates.get(draft)
    if (scope) { if (scope.sealed || scope.state !== 'pending') fail('item birth draft sealed'); return scope }
    this.validateCurrent(); scope = this.newScope(); this.pending.add(scope); this.candidates.set(draft, scope)
    const candidate = scope
    this.options.transactions.contribute(draft, { allocations: () => candidate.allocations,
      seal: registration => { candidate.registry = registration.entityRegistry; candidate.registryRows = [...registration.entityRegistry]; candidate.sealed = true; this.assertScope(candidate); return this.metadata(candidate) },
      preflight: () => this.assertScope(candidate), discard: () => this.discard(candidate), validateCurrent: () => this.validateCurrent() })
    return candidate
  }
  private allocate(declaration: ItemBirth, template: OriginalInventoryRecipeTemplate, scope: Scope): Witness {
    const map = this.map(declaration.mapId, declaration.location), raw: RawEntityDocument = structuredClone(template.sourceRaw)
    raw.Base = { ...raw.Base!, prototype: declaration.prototypeId, location: [...declaration.location],
      flags: [...new Set([...(raw.Base!.flags as readonly string[]), 'Dynamic'])] }
    raw.Item = { ...raw.Item!, parent: null }
    const allocation = this.options.factory.stageEntity(declaration.id, raw), entity = allocation.entity as unknown as ItemEntity
    Object.defineProperty(entity, 'sourcePath', { value: declaration.id, writable: true, configurable: true, enumerable: true })
    Object.defineProperty(entity, 'map', { value: map, writable: true, configurable: true, enumerable: true })
    const actual = allocation.entity, prototype = actual.manager.prototypes.get(String(declaration.prototypeId))!
    const witness: Witness = { declaration: copyBirth(declaration), template, entity, allocation, prototype, prototypeAlias: Reflect.get(actual, 'prototype'), base: entity.base, item: entity.item,
      components: actual.components, tokens: [...actual.components], componentObjects: actual.components.map(token => Reflect.get(actual, componentKey(token))) }
    this.proofs.set(entity, witness); scope.births.set(declaration.id, witness); scope.retained.set(declaration.id, witness); scope.allocations.push(allocation)
    try { this.assertWitness(witness); witness.record = this.options.ownership.nativeItemRecord(entity); return witness }
    catch (error) { scope.births.delete(declaration.id); scope.retained.delete(declaration.id); scope.allocations.pop(); this.proofs.delete(entity)
      if (witness.record) this.options.ownership.releaseNativeItemRecord(witness.record)
      allocation.dispose(); throw error }
  }
  create(basicPrototypeId: number, mapId: string, location: Position, draft: ScriptTransactionDraft): string {
    return draft.guard(() => {
      const template = this.template(basicPrototypeId); this.map(mapId, location)
      const scope = this.candidate(draft)
      while (scope.retained.has(`authority:item:${scope.allocator}`)) {
        const id = `authority:item:${scope.allocator}`, witness = scope.retained.get(id)!, birth = witness.declaration
        if (!scope.births.has(id) && birth.basicPrototypeId === basicPrototypeId && birth.contentIdentity === this.options.catalog.identity && birth.mapId === mapId && isDeepStrictEqual(birth.location, location)) {
          this.assertWitness(witness); scope.allocator++; scope.births.set(id, witness); this.options.ownership.stageItemBirth(witness.record!, draft); return id
        }
        scope.allocator++
      }
      if (scope.allocator > MAX_BIRTHS || scope.births.size >= MAX_BIRTHS) fail('retained identity limit reached')
      const sequence = scope.allocator++, id = `authority:item:${sequence}`
      const witness = this.allocate({ id, sequence, contentIdentity: this.options.catalog.identity, basicPrototypeId, prototypeId: template.prototypeId, type: template.type, mapId, location }, template, scope)
      this.options.ownership.stageItemBirth(witness.record!, draft); return id
    })
  }
  private metadata(scope: Scope): OwnershipTransaction {
    let applied = false
    const transaction = prepareExactWrites([[this, 'births', scope.births], [this, 'retained', scope.retained], [this, 'allocator', scope.allocator]],
      () => { this.assertScope(scope); if (this.options.ownership.bindingMap.entityManager.entities as unknown as ReadonlyMap<string, Entity> !== scope.registry) fail('common item registry is not committed') }, () => this.assertScope(scope))
    return { preflight: after => transaction.preflight(after), apply: () => { transaction.apply(); applied = true; scope.state = 'applied'; this.pending.delete(scope) },
      rollback: () => { transaction.rollback(); if (applied) { applied = false; scope.state = 'pending'; this.pending.add(scope) } } }
  }
  private discard(scope: Scope): void {
    if (scope.state === 'revoked') return
    if (scope.state === 'applied') fail('roll back item births before discarding resources')
    scope.state = 'revoked'; this.pending.delete(scope)
    for (const allocation of [...scope.allocations].reverse()) if (this.options.ownership.bindingMap.entityManager.entities.get(allocation.entity.id) !== allocation.entity as unknown) {
      const witness = this.proofs.get(allocation.entity as unknown as ItemEntity)
      this.proofs.delete(allocation.entity as unknown as ItemEntity)
      if (witness?.record) this.options.ownership.releaseNativeItemRecord(witness.record)
      allocation.dispose()
    }
  }
  validateCurrent(): void {
    if (this.closed) fail('service is closed')
    this.options.ownership.validateCurrent()
    for (const [id, witness] of this.retained) {
      this.assertWitness(witness)
      if (witness.entity.map.entityManager.entities.get(id) !== witness.entity) fail('retained item registration changed')
      const active = this.births.has(id)
      if (active ? this.options.ownership.items.get(id) !== witness.record : this.options.ownership.items.has(id) || Reflect.get(witness.entity, 'authorityItemActive') !== false || witness.entity.item.parent !== null) fail('retained item activation partition changed')
    }
    if ([...this.births].some(([id, witness]) => this.retained.get(id) !== witness)) fail('active item birth lacks its retained allocation')
  }
  checkpoint(): ItemBirthSnapshot {
    this.validateCurrent()
    return { version: 1, contentIdentity: this.options.catalog.identity, allocator: this.allocator,
      births: [...this.births.values()].map(witness => copyBirth(witness.declaration)).sort((a, b) => a.sequence - b.sequence) }
  }
  stageRestore(value: unknown, ownershipValue: unknown): PreparedItemBirthRestoreResources {
    this.validateCurrent()
    if (!exactKeys(value, ['version', 'contentIdentity', 'allocator', 'births']) || value.version !== 1 || value.contentIdentity !== this.options.catalog.identity ||
      !integer(value.allocator) || value.allocator < 1 || value.allocator > MAX_BIRTHS + 1 || !Array.isArray(value.births) || value.births.length > MAX_BIRTHS ||
      !exactKeys(ownershipValue, ['owners', 'items', 'destroyed']) || !Array.isArray(ownershipValue.owners) || !Array.isArray(ownershipValue.items) || !Array.isArray(ownershipValue.destroyed)) fail('invalid item birth checkpoint')
    const savedOwnership = ownershipValue as unknown as OwnershipSnapshot, scope = this.newScope(); scope.births.clear(); scope.allocator = value.allocator; this.pending.add(scope)
    try {
      for (const row of value.births) {
        if (!exactKeys(row, ['id', 'sequence', 'contentIdentity', 'basicPrototypeId', 'prototypeId', 'type', 'mapId', 'location']) || !integer(row.sequence) || row.sequence < 1 || row.sequence >= scope.allocator ||
          row.id !== `authority:item:${row.sequence}` || row.contentIdentity !== this.options.catalog.identity || !integer(row.basicPrototypeId) || !validPosition(row.location) || typeof row.mapId !== 'string' || scope.births.has(row.id)) fail('invalid item birth declaration')
        const template = this.template(row.basicPrototypeId)
        if (row.prototypeId !== template.prototypeId || row.type !== template.type) fail('saved basic/serialized prototype identity changed')
        this.map(row.mapId, row.location)
        const declaration = copyBirth(row as unknown as ItemBirth), previous = scope.retained.get(row.id)
        if (previous) { if (!isDeepStrictEqual(previous.declaration, declaration)) fail('retained item birth identity changed'); scope.births.set(row.id, previous) }
        else this.allocate(declaration, template, scope)
        if (savedOwnership.items.filter(item => item?.id === row.id).length !== 1) fail('born item omitted from ownership')
      }
      let consumed = false
      return { allocations: Object.freeze([...scope.allocations]), discard: () => { consumed = true; this.discard(scope) },
        prepare: (registration, _sectors, baseUniverse) => {
          if (consumed || scope.state !== 'pending') fail('restore resources already consumed')
          consumed = true
          try {
            scope.registry = registration.entityRegistry; scope.registryRows = [...registration.entityRegistry]; scope.sealed = true; this.assertScope(scope)
            scope.universe = this.options.ownership.prepareNativeItemUniverse([...scope.births.values()].map(witness => witness.record!), [...scope.retained.values()].map(witness => witness.record!), baseUniverse, registration.entityRegistry)
            if (!scope.universe.nativeItems) fail('missing private native item universe proof')
            this.universes.set(scope.universe.nativeItems, scope)
            const metadata = this.metadata(scope)
            return { universe: scope.universe, metadata, discard: () => this.discard(scope), getObject: id => {
              const witness = scope.births.get(id)
              if (!witness) return scope.retained.has(id) ? null : undefined
              const item = savedOwnership.items.find(item => item.id === id)!, destroyed = savedOwnership.destroyed.find(item => item.id === id)
              return Object.freeze({ id, type: witness.declaration.type, prototype: witness.declaration.prototypeId,
                location: [...(destroyed?.location ?? item.nativePose?.location ?? item.groundLocation ?? witness.declaration.location)] as Position,
                mapId: destroyed?.mapId ?? item.nativePose?.mapId ?? item.groundMapId ?? witness.declaration.mapId })
            } }
          } catch (error) { this.discard(scope); throw error }
        } }
    } catch (error) { this.discard(scope); throw error }
  }
  clear(): void {
    for (const scope of [...this.pending]) this.discard(scope)
    this.closed = true; this.proofs.clear(); this.births.clear(); this.retained.clear()
  }
}
