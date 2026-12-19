// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Entity from '../../shared/entity/Entity'
import Manager, {
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
} from '../../shared/entity/Manager'
import { readOwnedRegistryProperty, registryMapGet } from '../../shared/entity/OwnedRegistryGeneration'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityResources from './AuthorityResources'
import AuthorityGold, { assertOriginalGoldBirthSourceMember, type OriginalGoldBirthSourceMember } from './AuthorityGold'
import { readOriginalSpellActorState } from './OriginalSpellActorState'
import InventoryOwnership, { assertInventoryOwnershipBindings } from './InventoryOwnership'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialIntCell,
} from '../dialogue/OriginalSocialCatalog'
import { parseOriginalEffectRule } from '../../shared/character/OriginalEffectRules'
import { assertOriginalNpcEquipmentContent, readOriginalNpcEquipmentItem } from './OriginalNpcEquipmentContent'
import {
  captureOriginalNpcHealingInputs,
  disposeOriginalNpcHealingInputs,
  assertOriginalNpcHealingInputBindings,
  readOriginalNpcHealingSkill,
  type OriginalNpcHealingBindings,
  type OriginalNpcHealingInputs,
} from './OriginalNpcHealingInputs'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  readAuthorityRawPlanningPoint,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from './AuthorityRawPlanningData'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import type { OriginalSpellHealContext } from './AuthorityOriginalSpellHealContext'

export interface AuthorityOriginalNpcHealingContextOptions extends OriginalNpcHealingBindings {
  readonly resources: AuthorityResources
  readonly gold?: AuthorityGold
}
interface InventoryReceipt {
  readonly signature: string
  readonly stamps: readonly [Entity, EntitySpatialAllocationStamp][]
  readonly raw: AuthorityRawPlanningData
  readonly gold: readonly { readonly entity: ItemEntity; readonly member: OriginalGoldBirthSourceMember }[]
}
interface Scope {
  readonly options: AuthorityOriginalNpcHealingContextOptions
  readonly inputs: OriginalNpcHealingInputs
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  weakGet = WeakMap.prototype.get,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  validateInventory = InventoryOwnership.prototype.validateCurrent,
  beginItemLifecycle = InventoryOwnership.prototype.beginItemLifecycle,
  assertDraft = ScriptEngine.prototype.assertDraft,
  goldReview = AuthorityGold.prototype.reviewGold,
  goldSourceMember = AuthorityGold.prototype.sourceMember,
  baseNames = freeze(projectOriginalFlags('FLAGS', 0x7fffffff))
const goldMemberAssert: typeof assertOriginalGoldBirthSourceMember = assertOriginalGoldBirthSourceMember
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing context: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_CONTEXT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0x7fffffff
}
function own(value: object, key: PropertyKey): unknown {
  const d = descriptor(value, key)
  check(d && hasOwn(d, 'value'), 'own DATA binding required')
  return d.value
}
function observe<T>(raw: AuthorityRawPlanningData, body: () => T): T {
  assertAuthorityRawPlanningData(raw)
  let result: T | undefined,
    fault: unknown,
    failed = false
  try {
    result = body()
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    if (failed) throw new AggregateError([fault, error], 'NPC context provider and DATA close failed')
    throw error
  }
  if (failed) throw fault
  return result as T
}

/** The native4B2210 initialization branch for genuine SourceNPC17102 and its
 * actual controlled-PC64 target. This reads no kit uses, grants no run/effect,
 * and does not heal. It refuses a current1004 weapon until that reached native
 * skill/range branch is implemented; pending CheckWield is never rewritten. */
export default class AuthorityOriginalNpcHealingContext {
  #scopeValue: Scope | null
  #busy = false
  constructor(options: AuthorityOriginalNpcHealingContextOptions) {
    check(options && typeof options === 'object' && !types.isProxy(options), 'actual source bindings required')
    const names = [
      'sources',
      'manager',
      'map',
      'actor',
      'player',
      'scripts',
      'ownership',
      'catalog',
      'metadata',
      'resources',
    ] as const
    const optionKeys = Reflect.ownKeys(options),
      hasGold = hasOwn(options, 'gold')
    check(optionKeys.length === names.length + (hasGold ? 1 : 0), 'exact source bindings required')
    const copy = Object.fromEntries([
      ...names.map(name => [name, own(options, name)]),
      ...(hasGold ? [['gold', own(options, 'gold')]] : []),
    ]) as unknown as AuthorityOriginalNpcHealingContextOptions
    check(
      !types.isProxy(copy.manager) &&
        copy.manager instanceof Manager &&
        !types.isProxy(copy.scripts) &&
        copy.scripts instanceof ScriptEngine &&
        !types.isProxy(copy.ownership) &&
        copy.ownership instanceof InventoryOwnership &&
        !types.isProxy(copy.resources) &&
        copy.resources instanceof AuthorityResources,
      'actual defining owners required',
    )
    if (copy.gold !== undefined) this.#goldBinding(copy.gold, copy.ownership)
    const { resources, gold, ...bindings } = copy,
      inputs = captureOriginalNpcHealingInputs(bindings)
    this.#scopeValue = freeze({ options: freeze(copy), inputs })
    try {
      this.#profile()
    } catch (error) {
      this.dispose()
      throw error
    }
  }
  #scope(): Scope {
    check(this.#scopeValue, 'world owner disposed')
    return this.#scopeValue
  }
  #profile(readInputs = true): Scope {
    const scope = this.#scope(),
      o = scope.options
    if (readInputs) assertOriginalNpcHealingInputBindings(scope.inputs, o.scripts, o.ownership)
    assertOriginalNpcEquipmentContent(o.metadata, {
      sources: o.sources,
      manager: o.manager,
      map: o.map,
      actor: o.actor,
    })
    assertInventoryOwnershipBindings(o.ownership, o.map, o.player)
    assertOriginalSocialCatalog(o.catalog)
    check(
      o.actor !== o.player &&
        o.player.id === '0' &&
        o.player.sourcePath === '16086.json' &&
        o.player.base.type === 'Pc',
      'actual Source PC target required',
    )
    const source = originalSocialActor(o.catalog, o.actor.sourcePath),
      packed = originalSocialIntCell(source, 'CRITTER_BASIC_SKILL_IDX', 4)
    check(
      source.type === 'Npc' &&
        source.role === 'source' &&
        source.prototype === 17102 &&
        packed.kind === 'value' &&
        packed.value === 0,
      'source NPC17102 zero packed Backstab required',
    )
    // The genuine healing-input owner already pins the ordered82/158/64 rows
    // and exact text hashes. Their skill4 fold has no changes, so4C5EB0 is0
    // and45F9D0 returns before facing/relation/follower providers are reached.
    if (readInputs) readOriginalNpcHealingSkill(scope.inputs)
    for (const id of [82, 158, 64]) {
      const row = o.catalog.effectRules.rows.find(row => row.id === id)
      check(
        row && parseOriginalEffectRule(row.text).basicSkills.every(change => change.id !== 4),
        'effective NPC Backstab requires reached native modifier readers',
      )
    }
    return scope
  }
  #goldBinding(gold: AuthorityGold, ownership: InventoryOwnership): void {
    check(
      gold && !types.isProxy(gold) && Object.getPrototypeOf(gold) === AuthorityGold.prototype,
      'actual Gold source owner required',
    )
    check(
      own(gold, 'ownership') === ownership &&
        !descriptor(gold, 'reviewGold') &&
        !descriptor(gold, 'sourceMember') &&
        descriptor(AuthorityGold.prototype, 'reviewGold')?.value === goldReview &&
        descriptor(AuthorityGold.prototype, 'sourceMember')?.value === goldSourceMember,
      'Gold source owner/dispatch differs',
    )
  }
  /** Born currency is a separate native lineage, never an equipment Source
   * row. Only current, registered original-grid Gold from this same Ownership
   * service can occupy the non-weapon tail of the actual counted list. */
  #goldMember(item: ItemEntity, previous?: OriginalGoldBirthSourceMember): OriginalGoldBirthSourceMember {
    const o = this.#scope().options,
      gold = o.gold
    check(gold, 'current Gold inventory needs its actual currency source owner')
    this.#goldBinding(gold, o.ownership)
    check(apply(goldReview, gold, [item]) === true, 'current Gold allocation/source differs')
    const member = previous ?? (apply(goldSourceMember, gold, [item]) as OriginalGoldBirthSourceMember | null)
    goldMemberAssert(member, item)
    check(
      member.active === true &&
        member.declaration.id === item.sourcePath &&
        item.base.type === 'Gold' &&
        item.base.prototype === 9076,
      'current native Gold source member required',
    )
    this.#goldBinding(gold, o.ownership)
    return member
  }
  #registry(raw: AuthorityRawPlanningData): ReadonlyMap<string, Entity> {
    const manager = this.#scope().options.manager
    return (
      readOwnedRegistryProperty<string, Entity>(manager, 'entities') ??
      (readAuthorityRawPlanningOwn(raw, manager, 'entities') as ReadonlyMap<string, Entity>)
    )
  }
  #inventory(draft?: ScriptTransactionDraft): InventoryReceipt {
    const { options: o } = this.#profile(),
      raw = createAuthorityRawPlanningData(),
      stamps: [Entity, EntitySpatialAllocationStamp][] = [],
      gold: { entity: ItemEntity; member: OriginalGoldBirthSourceMember }[] = [],
      field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key),
      ownField = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningOwn(raw, value, key)
    try {
      const candidates = ownField(o.ownership, 'candidates'),
        candidate = draft ? (apply(weakGet, candidates, [draft]) as object | undefined) : undefined,
        owners = readAuthorityRawPlanningMap(raw, ownField(o.ownership, 'owners')),
        ownerId = field(o.actor, 'sourcePath'),
        owner = owners.find(([id]) => id === ownerId)?.[1]
      check(
        owner && ownField(owner, 'entity') === o.actor && ownField(owner, 'component') === field(o.actor, 'critter'),
        'actual selected NPC owner required',
      )
      const component = ownField(owner, 'component')
      let expectedCount = field(component, 'inventoryIndex'),
        expectedEntries = readAuthorityRawPlanningArray(raw, field(component, 'inventory'))
      for (const entry of expectedEntries) {
        ownField(entry, 'id')
        ownField(entry, 'slot')
      }
      for (const key of ['items', 'destroyed']) readAuthorityRawPlanningMap(raw, ownField(o.ownership, key))
      if (candidate) {
        const snapshot = ownField(candidate, 'snapshot')
        for (const key of ['owners', 'items', 'destroyed']) {
          const rows = readAuthorityRawPlanningArray(raw, ownField(snapshot, key))
          for (const row of rows) {
            const id = ownField(row, 'id')
            check(typeof id === 'string', 'actual candidate row identity required')
            if (key === 'owners') {
              const entries = readAuthorityRawPlanningArray(raw, ownField(row, 'items')),
                count = ownField(row, 'inventoryIndex')
              for (const entry of entries) {
                ownField(entry, 'id')
                ownField(entry, 'slot')
              }
              if (id === ownerId) {
                expectedCount = count
                expectedEntries = entries
              }
            } else
              for (const name of key === 'items'
                ? ['parent', 'groundLocation', 'groundMapId', 'inventoryLocation', 'nativePose']
                : ['mapId', 'location'])
                ownField(row, name)
          }
        }
        for (const key of ['owners', 'records', 'removed', 'forced'])
          readAuthorityRawPlanningMap(raw, ownField(candidate, key))
      }
      observe(raw, () => apply(validateInventory, o.ownership, []))
      const selected = observe(raw, () => apply(ownerView, o.ownership, [ownerId, draft])) as ReturnType<
          InventoryOwnership['inventoryOwnerView']
        >,
        count = ownField(selected, 'inventoryIndex'),
        entries = readAuthorityRawPlanningArray(raw, ownField(selected, 'entries'))
      check(
        ownField(selected, 'entity') === o.actor &&
          integer(count) &&
          count <= 1024 &&
          entries.length === count &&
          count === expectedCount &&
          entries.length === expectedEntries.length,
        'native NULL list-entry repair is unsupported',
      )
      const seen = new Set<string>(),
        parts: unknown[] = []
      for (let index = 0; index < count; index++) {
        const entry = entries[index],
          id = ownField(entry, 'id')
        check(
          typeof id === 'string' &&
            !seen.has(id) &&
            ownField(entry, 'slot') === index &&
            id === ownField(expectedEntries[index], 'id') &&
            index === ownField(expectedEntries[index], 'slot'),
          'dense native NPC inventory required',
        )
        seen.add(id)
        const view = observe(raw, () => apply(itemView, o.ownership, [id, draft])) as ReturnType<
          InventoryOwnership['itemView']
        >
        check(view, 'actual current inventory item required')
        const item = ownField(view, 'entity') as ItemEntity,
          base = field(item, 'base'),
          itemComponent = field(item, 'item'),
          runtimeId = field(item, 'id'),
          point = readAuthorityRawPlanningPoint(raw, field(base, 'location')),
          flags = readAuthorityRawPlanningFlags(raw, field(base, 'flags'), baseNames),
          invLocation = ownField(view, 'invLocation')
        check(
          !types.isProxy(item) &&
            item instanceof Entity &&
            typeof runtimeId === 'string' &&
            field(item, 'sourcePath') === id &&
            field(item, 'manager') === o.manager &&
            field(item, 'map') === o.map &&
            registryMapGet(this.#registry(raw), runtimeId) === item,
          'actual current source inventory allocation required',
        )
        field(itemComponent, 'invLocation')
        const stamp = observe(raw, () => captureManagerSpatialAllocation(o.manager, item as unknown as Entity))
        stamps.push([item as unknown as Entity, stamp])
        const source = observe(raw, () => readOriginalNpcEquipmentItem(o.metadata, item))
        const currency =
          source === null && field(base, 'type') === 'Gold' && field(base, 'prototype') === 9076
            ? observe(raw, () => this.#goldMember(item))
            : null
        if (currency) gold.push({ entity: item, member: currency })
        check(
          (source?.sourcePath === id || currency) &&
            field(itemComponent, 'parent') === o.actor.sourcePath &&
            ownField(view, 'parent') === o.actor.sourcePath &&
            ownField(view, 'map') === o.map &&
            ownField(view, 'destroyed') === false &&
            ownField(view, 'projectedInventory') === true &&
            integer(invLocation),
          'native non-Inventory diagnostic/foreign item branch is unsupported',
        )
        check(invLocation !== 1004, 'current equipped weapon requires native skill/range readers')
        const location = readAuthorityRawPlanningArray(raw, ownField(view, 'location'))
        parts.push([id, index, invLocation, point, flags, location])
      }
      observe(raw, () => apply(validateInventory, o.ownership, []))
      this.#profile()
      check(
        (draft ? apply(weakGet, candidates, [draft]) : undefined) === candidate,
        'selected Ownership draft changed during context',
      )
      for (const entry of gold) observe(raw, () => this.#goldMember(entry.entity, entry.member))
      for (const [entity, stamp] of stamps) assertManagerSpatialAllocation(o.manager, stamp, entity)
      assertAuthorityRawPlanningData(raw)
      return { signature: JSON.stringify([count, parts]), stamps, raw, gold }
    } catch (error) {
      for (const [, stamp] of stamps) disposeManagerSpatialAllocation(o.manager, stamp)
      disposeAuthorityRawPlanningData(raw)
      throw error
    }
  }
  #target(draft?: ScriptTransactionDraft): Readonly<{ low: number; high: number }> {
    const { options: o } = this.#profile(false),
      state = readOriginalSpellActorState(o.resources, o.player, draft)
    check(state.type === 15, 'actual source PC64 target required')
    return state.location
  }
  #enlist(draft: ScriptTransactionDraft, actors: readonly [Entity, EntitySpatialAllocationStamp][]): void {
    // Ownership owns the one real same-draft baseline/final inventory journal.
    // These context phases guard actor/source lifetime only. They deliberately
    // do not preserve a prefix inventory image across legitimate kit Destroy2.
    let work: { manager: Manager; actors: readonly [Entity, EntitySpatialAllocationStamp][] } | undefined = {
        manager: this.#scope().options.manager,
        actors,
      },
      phase: 'prepared' | 'applied' | 'closed' = 'prepared',
      blocked: unknown,
      failed = false
    const dispose = () => {
      const before = work
      work = undefined
      if (before) for (const [, stamp] of before.actors) disposeManagerSpatialAllocation(before.manager, stamp)
    }
    const review = () => {
      check(work, 'context receipt expired')
      const saved = work,
        { options: o } = this.#profile(false),
        raw = createAuthorityRawPlanningData(),
        field = (value: unknown, key: PropertyKey) => readAuthorityRawPlanningField(raw, value, key)
      try {
        for (const actor of [o.actor, o.player]) {
          check(field(actor, 'manager') === o.manager && field(actor, 'map') === o.map, 'context actor world changed')
          for (const key of ['id', 'sourcePath', 'base', 'critter', 'components']) field(actor, key)
          const base = field(actor, 'base')
          field(base, 'type')
          field(base, 'prototype')
        }
        // Resource authentication can invoke its genuine progression provider.
        // Keep both actors' DATA observations open across that callback.
        observe(raw, () => this.#target())
        observe(raw, () => this.#profile(false))
        for (const [entity, stamp] of saved.actors) {
          assertManagerSpatialAllocation(saved.manager, stamp, entity)
          check(registryMapGet(this.#registry(raw), entity.id) === entity, 'context actor allocation changed')
        }
        check(work === saved, 'context operation ended during review')
        assertAuthorityRawPlanningData(raw)
      } finally {
        disposeAuthorityRawPlanningData(raw)
      }
    }
    const guard = () => {
      if (failed) throw blocked
      try {
        review()
      } catch (error) {
        failed = true
        blocked = error
        throw error
      }
    }
    draft.enlist(
      freeze({
        rollbackBarrier: true,
        preflightApply() {
          check(phase === 'prepared', 'context receipt expired')
          guard()
        },
        apply() {
          check(phase === 'prepared', 'context replay')
          guard()
          phase = 'applied'
        },
        preflightRollback() {
          if (phase === 'applied') guard()
        },
        rollback() {
          if (phase === 'closed') return
          try {
            if (phase === 'applied') guard()
          } finally {
            phase = 'closed'
            dispose()
          }
        },
        publish() {
          check(phase === 'applied', 'unapplied context publication')
          try {
            guard()
          } finally {
            phase = 'closed'
            dispose()
          }
        },
        discard() {
          check(phase !== 'applied' && !failed, 'applied or failed context cannot discard')
          phase = 'closed'
          dispose()
        },
      }),
    )
  }
  prepare(draft: ScriptTransactionDraft): OriginalSpellHealContext {
    const { options: o } = this.#profile()
    apply(assertDraft, o.scripts, [draft])
    return draft.guard(() => {
      check(!this.#busy, 'NPC context is nonreentrant')
      this.#busy = true
      let planned: InventoryReceipt | undefined,
        enlisted = false
      const actors: [Entity, EntitySpatialAllocationStamp][] = []
      try {
        for (const actor of [o.actor, o.player])
          actors.push([
            actor as unknown as Entity,
            captureManagerSpatialAllocation(o.manager, actor as unknown as Entity),
          ])
        // The sole Ownership owner records/checks its actual current native
        // baseline, and later finalizes any legitimate kit mutation itself.
        apply(beginItemLifecycle, o.ownership, [draft])
        this.#profile()
        planned = this.#inventory(draft)
        const target = observe(planned.raw, () => this.#target(draft))
        this.#profile()
        for (const entry of planned.gold) observe(planned.raw, () => this.#goldMember(entry.entity, entry.member))
        for (const [entity, stamp] of [...actors, ...planned.stamps])
          assertManagerSpatialAllocation(o.manager, stamp, entity)
        assertAuthorityRawPlanningData(planned.raw)
        this.#enlist(draft, actors)
        enlisted = true
        return freeze({
          flags: 0,
          weapon: null,
          skill: 2,
          range: 1,
          targetLocation: freeze({ low: target.low, high: target.high }),
        })
      } finally {
        if (planned) {
          disposeAuthorityRawPlanningData(planned.raw)
          for (const [, stamp] of planned.stamps) disposeManagerSpatialAllocation(o.manager, stamp)
        }
        if (!enlisted) for (const [, stamp] of actors) disposeManagerSpatialAllocation(o.manager, stamp)
        this.#busy = false
      }
    })
  }
  dispose(): void {
    const scope = this.#scopeValue
    if (scope) {
      this.#scopeValue = null
      disposeOriginalNpcHealingInputs(scope.inputs)
    }
  }
}
