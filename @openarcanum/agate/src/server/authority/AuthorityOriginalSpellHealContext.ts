// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityResources from './AuthorityResources'
import { readOriginalSpellActorState } from './OriginalSpellActorState'
import InventoryOwnership from './InventoryOwnership'
import OriginalConversationState from './OriginalConversationState'
import {
  assertOriginalSocialCatalog,
  originalSocialActor,
  originalSocialReference,
  type OriginalSocialCatalog,
} from '../dialogue/OriginalSocialCatalog'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

export interface OriginalSpellHealModifiers {
  readonly flags: 0 | 0x4000 | 0xc000
}
export interface OriginalSpellHealContext {
  readonly flags: OriginalSpellHealModifiers['flags']
  readonly weapon: null
  readonly skill: 2
  readonly range: 1
  readonly targetLocation: Readonly<{ low: number; high: number }>
}
export interface AuthorityOriginalSpellHealContextOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly engine: ScriptEngine
  readonly resources: AuthorityResources
  readonly ownership: InventoryOwnership
  readonly catalog: OriginalSocialCatalog
  readonly social: OriginalConversationState
  /** The actual reached45F9D0, then4AF260/4AF470 branches. This mandatory
   * synchronous source reader must stage any genuine draft read guards. */
  readContextModifiers(
    parent: AuthorityEntity,
    target: AuthorityEntity,
    draft: ScriptTransactionDraft,
  ): OriginalSpellHealModifiers
}
const allocation = Manager.prototype.captureEntityAllocation
const assertDraft = ScriptEngine.prototype.assertDraft
const ownerView = InventoryOwnership.prototype.inventoryOwnerView
const itemView = InventoryOwnership.prototype.itemView
const socialDraft = OriginalConversationState.prototype.draft
const leaderId = OriginalConversationState.prototype.leaderId
const pcLeaderId = OriginalConversationState.prototype.pcLeaderId
const scalar = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff
function fail(detail: string): never {
  throw Object.assign(new Error(`Original spell Heal context: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_SPELL_HEAL_CONTEXT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
interface InventoryReading {
  readonly signature: string
  readonly count: number
  readonly rows: readonly { readonly slot: number; readonly inventory: boolean; readonly invLocation: number }[]
  validate(): void
}

/** Genuine current unarmed-PC context for4B2210, with the separately reached
 * living-NPC4B58C0 tail. It does not heal, dispatch components or grant a run.
 * Wielded items, native inventory repair and a nonnull NPC leader remain
 * explicit unsupported branches. No absent component is treated as NULL. */
export default class AuthorityOriginalSpellHealContext {
  #options: AuthorityOriginalSpellHealContextOptions | null
  constructor(options: AuthorityOriginalSpellHealContextOptions) {
    this.#options = Object.freeze({ ...options })
    this.#live()
    check(
      options.engine instanceof ScriptEngine &&
        options.social instanceof OriginalConversationState &&
        options.player.id === '0' &&
        options.player.base.type === 'Pc',
      'actual player/engine/social owner required',
    )
    check(typeof options.readContextModifiers === 'function', 'mandatory context modifier reader required')
    this.#actor(options.player)
  }
  #scope(): AuthorityOriginalSpellHealContextOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #live(): void {
    const o = this.#scope()
    assertOriginalSocialCatalog(o.catalog)
    check(o.map.entityManager === (o.manager as unknown), 'Manager world binding differs')
  }
  #actor(actor: AuthorityEntity): () => void {
    this.#live()
    const o = this.#scope(),
      entity = actor as unknown as Entity,
      lease = allocation.call(o.manager, entity)
    check(lease.isCurrent() && sameAuthorityWorld(o.map, actor.map), 'current same-world actor allocation required')
    readOriginalSpellActorState(o.resources, actor)
    const review = () => {
      this.#live()
      check(lease.isCurrent() && sameAuthorityWorld(o.map, actor.map), 'actor allocation expired')
      readOriginalSpellActorState(o.resources, actor)
    }
    return review
  }
  #inventory(parent: AuthorityEntity, draft?: ScriptTransactionDraft): InventoryReading {
    const o = this.#scope(),
      view = ownerView.call(o.ownership, parent.id, draft)
    check(
      view.entity === parent &&
        scalar(view.inventoryIndex) &&
        view.inventoryIndex >= 0 &&
        view.inventoryIndex <= 4096 &&
        view.entries.length <= 4096,
      'actual bounded owner count/list required',
    )
    const ids = new Set<string>(),
      slots = new Set<number>(),
      reviews: (() => void)[] = [],
      rows: { slot: number; inventory: boolean; invLocation: number }[] = [],
      values: unknown[] = []
    for (const entry of view.entries) {
      check(
        !ids.has(entry.id) && scalar(entry.slot) && entry.slot >= 0 && !slots.has(entry.slot),
        'owner list has duplicate or invalid slots',
      )
      ids.add(entry.id)
      slots.add(entry.slot)
      const item = itemView.call(o.ownership, entry.id, draft),
        entity = item?.entity as unknown as Entity | undefined
      check(
        item && entity && !item.destroyed && item.parent === parent.sourcePath && scalar(item.invLocation),
        'current owner item binding unavailable',
      )
      const base = entity.base,
        component = entity.item,
        prototype = entity.prototype,
        canonical = o.manager.prototypes.get(String(base.prototype)),
        source = entity.sourcePath,
        lease = allocation.call(o.manager, entity),
        basePrototype = Reflect.get(base, '_prototype'),
        itemPrototype = component && Reflect.get(component, '_prototype')
      check(
        component && canonical && lease.isCurrent() && sameAuthorityWorld(o.map, entity.map as unknown as AuthorityMap),
        'current genuine inventory item allocation required',
      )
      reviews.push(() => {
        check(
          lease.isCurrent() &&
            entity.base === base &&
            entity.item === component &&
            entity.prototype === prototype &&
            entity.sourcePath === source &&
            o.manager.prototypes.get(String(base.prototype)) === canonical &&
            Reflect.get(base, '_prototype') === basePrototype &&
            Reflect.get(component, '_prototype') === itemPrototype &&
            sameAuthorityWorld(o.map, entity.map as unknown as AuthorityMap),
          'inventory item allocation or canonical prototype changed',
        )
      })
      const flags = [...base.flags].filter(name => name !== 'Inventory').sort()
      if (item.projectedInventory) flags.push('Inventory')
      values.push([
        entry.id,
        entry.slot,
        item.parent,
        item.invLocation,
        item.projectedInventory,
        item.map.id,
        [...item.location],
        flags,
      ])
      rows.push(Object.freeze({ slot: entry.slot, inventory: item.projectedInventory, invLocation: item.invLocation }))
    }
    return {
      signature: JSON.stringify([view.inventoryIndex, values]),
      count: view.inventoryIndex,
      rows: Object.freeze(rows),
      validate: () => reviews.forEach(review => review()),
    }
  }
  #enlist(draft: ScriptTransactionDraft, before: () => void, installed: () => void, published = installed): void {
    let phase: 'prepared' | 'applied' | 'closed' = 'prepared',
      blocked: Error | null = null
    const guard = (read: () => void) => {
      if (blocked) throw blocked
      this.#live()
      read()
    }
    const undo = () => {
      try {
        guard(installed)
      } catch (error) {
        blocked = error instanceof Error ? error : new Error('Heal context guard failed')
        throw blocked
      }
    }
    draft.enlist(
      Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => {
          check(phase === 'prepared', 'context receipt expired')
          guard(before)
        },
        apply: () => {
          check(phase === 'prepared', 'context receipt replay')
          phase = 'applied'
        },
        preflightRollback: () => {
          if (phase === 'applied') undo()
        },
        rollback: () => {
          if (phase === 'closed') return
          if (phase === 'applied') undo()
          phase = 'closed'
        },
        publish: () => {
          check(phase === 'applied', 'unapplied context publication')
          guard(published)
          phase = 'closed'
        },
        discard: () => {
          check(phase !== 'applied' && !blocked, 'applied/failed context cannot discard')
          phase = 'closed'
        },
      }),
    )
  }
  #unarmed(reading: InventoryReading): void {
    reading.validate()
    check(reading.count === reading.rows.length, 'native NULL list-entry repair is unsupported')
    for (let index = 0; index < reading.count; index++) {
      const row = reading.rows.find(row => row.slot === index)
      check(row, 'native NULL list-entry repair is unsupported')
      check(row.inventory, 'native non-Inventory diagnostic branch is unsupported')
      check(row.invLocation !== 1004, 'equipped weapon context requires its native skill/range readers')
    }
  }
  /** Read-only pre-consumption check. It retains no item/signature receipt:
   * Ownership authenticates the current or already-known draft candidate.
   * Callers authenticate a public draft at entry; phase reviewers may use the
   * captured draft after ScriptEngine has revoked its public capability. */
  assertUnarmedInventory(parent: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    this.#live()
    check(parent === this.#scope().player, 'controlled unarmed parent required')
    this.#actor(parent)
    this.#unarmed(this.#inventory(parent, draft))
  }
  prepare(parent: AuthorityEntity, target: AuthorityEntity, draft: ScriptTransactionDraft): OriginalSpellHealContext {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    return draft.guard(() => {
      check(parent === o.player, 'selected context parent must be the controlled player')
      const parentReview = this.#actor(parent),
        targetReview = this.#actor(target),
        baseline = this.#inventory(parent),
        planned = this.#inventory(parent, draft)
      this.#unarmed(planned)
      const modifiers: unknown = o.readContextModifiers(parent, target, draft)
      check(
        modifiers &&
          typeof modifiers === 'object' &&
          !types.isProxy(modifiers) &&
          [Object.prototype, null].includes(Object.getPrototypeOf(modifiers)) &&
          Reflect.ownKeys(modifiers).length === 1,
        'exact synchronous context modifiers required',
      )
      const flags = Object.getOwnPropertyDescriptor(modifiers, 'flags')
      check(
        flags && Object.hasOwn(flags, 'value') && [0, 0x4000, 0xc000].includes(flags.value),
        'native context modifier flags required',
      )
      const location = readOriginalSpellActorState(o.resources, target, draft).location
      const review = (phase: 'before' | 'rollback' | 'published') => {
        parentReview()
        targetReview()
        baseline.validate()
        planned.validate()
        check(
          this.#inventory(parent, draft).signature === planned.signature,
          'staged current inventory changed after context capture',
        )
        const live = this.#inventory(parent).signature
        check(
          live === (phase === 'before' ? baseline.signature : planned.signature) ||
            (phase === 'rollback' && live === baseline.signature),
          'current inventory differs from the captured transaction prefix',
        )
      }
      this.#enlist(
        draft,
        () => review('before'),
        () => review('rollback'),
        () => review('published'),
      )
      return Object.freeze({
        flags: flags.value as OriginalSpellHealModifiers['flags'],
        weapon: null,
        skill: 2,
        range: 1,
        targetLocation: location,
      })
    })
  }
  /** Call after the HP setter, in the living4B58C0 tail's source order. */
  assertLivingTargetTail(target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    draft.guard(() => {
      const review = this.#actor(target),
        state = readOriginalSpellActorState(o.resources, target, draft)
      check(!state.dead, 'resurrection tail is outside the selected living profile')
      if (state.type === 15) return
      const source = originalSocialActor(o.catalog, target.sourcePath)
      check(
        source.type === 'Npc' &&
          source.prototype === target.base.prototype &&
          originalSocialReference(source, 'NPC_LEADER') === null,
        'source NPC leader chain requires its reached follower callback',
      )
      // Bind this social owner to the actual controlled allocation and engine;
      // its cached draft participant guards current party generations.
      socialDraft.call(o.social, o.player, draft)
      check(
        leaderId.call(o.social, target.sourcePath, draft) === null &&
          pcLeaderId.call(o.social, target.sourcePath, draft) === null,
        'current NPC leader chain requires its reached follower callback',
      )
      const current = () => {
        review()
        assertOriginalSocialCatalog(o.catalog)
        check(
          originalSocialReference(originalSocialActor(o.catalog, target.sourcePath), 'NPC_LEADER') === null &&
            leaderId.call(o.social, target.sourcePath) === null &&
            pcLeaderId.call(o.social, target.sourcePath) === null,
          'NPC leader context changed',
        )
      }
      current()
      this.#enlist(draft, current, current)
    })
  }
  dispose(): void {
    this.#options = null
  }
}
