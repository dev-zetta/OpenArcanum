// SPDX-License-Identifier: GPL-3.0-or-later
import Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import AuthorityCombat from './AuthorityCombat'
import AuthorityResources from './AuthorityResources'
import CharacterProgression from './CharacterProgression'
import InventoryOwnership from './InventoryOwnership'
import AuthoritySpellActorFacts, {
  OWNED_SPELL_FACTS_POLICY,
  assertAuthoritySpellActorFacts,
  readAuthoritySpellActorFacts,
  readAuthorityOwnedSpellUseState,
  type OwnedSpellStorage,
} from './AuthoritySpellActorFacts'
import AuthoritySpellHealModifiers, {
  assertAuthoritySpellHealModifiers,
  readAuthoritySpellHealModifiers,
  readAuthoritySpellHealModifiersCurrent,
} from './AuthoritySpellHealModifiers'
import type { OriginalSpellHealContext } from './AuthorityOriginalSpellHealContext'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { sameAuthorityWorld } from './AuthorityWorldScope'

export interface AuthorityOwnedSpellHealContextOptions {
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly engine: ScriptEngine
  readonly resources: AuthorityResources
  readonly combat: AuthorityCombat
  readonly progression: CharacterProgression
  readonly ownership: InventoryOwnership
  readonly actorFacts: AuthoritySpellActorFacts
  readonly modifiers: AuthoritySpellHealModifiers
  readonly policy: typeof OWNED_SPELL_FACTS_POLICY
  readonly spellStorage?: OwnedSpellStorage
}
export type AuthorityOwnedSpellUseEligibility =
  Readonly<{ ready: true }> | Readonly<{ ready: false; code: 'UNSUPPORTED_OWNED_SPELL_USE'; reason: string }>
const assertDraft = ScriptEngine.prototype.assertDraft,
  allocation = Manager.prototype.captureEntityAllocation,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  progressionReview = CharacterProgression.prototype.validateCurrent
function fail(detail: string): never {
  throw Object.assign(new Error(`Owned spell Heal context: ${detail}`), {
    code: 'UNSUPPORTED_OWNED_SPELL_HEAL_CONTEXT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const i32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
interface InventoryReading {
  readonly signature: string
  readonly count: number
  readonly rows: readonly { slot: number; inventory: boolean; invLocation: number }[]
  validate(): void
}

/** The unarmed native context scan is shared in meaning with the source path,
 * while the actor policy is explicitly authored: no follower or sleep system
 * and no native spell-effect ledger. It neither fabricates source NPC_LEADER
 * data nor grants retail actor admission. Actual owned damage/status and
 * canonical purchased/racial skills remain authoritative. */
export default class AuthorityOwnedSpellHealContext {
  #options: AuthorityOwnedSpellHealContextOptions | null
  constructor(options: AuthorityOwnedSpellHealContextOptions) {
    this.#options = Object.freeze({ ...options })
    this.#live()
    this.#actor(options.player)
  }
  #scope(): AuthorityOwnedSpellHealContextOptions {
    check(this.#options, 'world owner disposed')
    return this.#options
  }
  #live(): void {
    const o = this.#scope()
    check(
      o.policy === OWNED_SPELL_FACTS_POLICY &&
        o.engine instanceof ScriptEngine &&
        o.map.entityManager === (o.manager as unknown) &&
        o.player.id === '0' &&
        o.player.base.type === 'Pc' &&
        o.combat.resources === o.resources &&
        o.progression.actor === o.player,
      'explicit matching authored world policy required',
    )
    assertAuthoritySpellActorFacts(o.actorFacts, o.resources, o.spellStorage ?? 'absent')
    assertAuthoritySpellHealModifiers(o.modifiers, o.resources)
    progressionReview.call(o.progression)
  }
  #actor(actor: AuthorityEntity, draft?: ScriptTransactionDraft): () => void {
    this.#live()
    const o = this.#scope(),
      lease = allocation.call(o.manager, actor as unknown as Entity)
    check(
      lease.isCurrent() &&
        sameAuthorityWorld(o.map, actor.map) &&
        readAuthoritySpellActorFacts(o.actorFacts, actor, draft).profile === 'owned-combat',
      'genuine current authored combat actor required',
    )
    return () => {
      this.#live()
      check(
        lease.isCurrent() &&
          sameAuthorityWorld(o.map, actor.map) &&
          readAuthoritySpellActorFacts(o.actorFacts, actor).profile === 'owned-combat',
        'authored actor allocation expired',
      )
    }
  }
  #inventory(parent: AuthorityEntity, draft?: ScriptTransactionDraft): InventoryReading {
    const o = this.#scope(),
      view = ownerView.call(o.ownership, parent.id, draft),
      rows: { slot: number; inventory: boolean; invLocation: number }[] = [],
      values: unknown[] = [],
      reviews: (() => void)[] = []
    check(
      view.entity === parent &&
        i32(view.inventoryIndex) &&
        view.inventoryIndex >= 0 &&
        view.inventoryIndex <= 4096 &&
        view.entries.length <= 4096,
      'actual bounded native owner count/list required',
    )
    const ids = new Set<string>(),
      slots = new Set<number>()
    for (const entry of view.entries) {
      check(
        !ids.has(entry.id) && i32(entry.slot) && entry.slot >= 0 && !slots.has(entry.slot),
        'duplicate or invalid owner list slot',
      )
      ids.add(entry.id)
      slots.add(entry.slot)
      const item = itemView.call(o.ownership, entry.id, draft),
        entity = item?.entity as unknown as Entity | undefined
      check(
        item && entity && !item.destroyed && item.parent === parent.sourcePath && i32(item.invLocation),
        'current owner item binding unavailable',
      )
      const lease = allocation.call(o.manager, entity),
        base = entity.base,
        component = entity.item,
        prototype = entity.prototype,
        canonical = o.manager.prototypes.get(String(base.prototype)),
        baseProto = Reflect.get(base, '_prototype'),
        itemProto = component && Reflect.get(component, '_prototype'),
        source = entity.sourcePath
      check(
        component && canonical && lease.isCurrent() && sameAuthorityWorld(o.map, entity.map as unknown as AuthorityMap),
        'genuine current inventory allocation required',
      )
      reviews.push(() => {
        check(
          lease.isCurrent() &&
            entity.base === base &&
            entity.item === component &&
            entity.prototype === prototype &&
            entity.sourcePath === source &&
            o.manager.prototypes.get(String(base.prototype)) === canonical &&
            Reflect.get(base, '_prototype') === baseProto &&
            Reflect.get(component, '_prototype') === itemProto &&
            sameAuthorityWorld(o.map, entity.map as unknown as AuthorityMap),
          'inventory allocation or canonical prototype changed',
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
  #enlist(draft: ScriptTransactionDraft, before: () => void, rollback: () => void, publish = rollback): void {
    let phase: 'prepared' | 'applied' | 'closed' = 'prepared',
      blocked: Error | null = null
    const guard = (review: () => void) => {
      if (blocked) throw blocked
      this.#live()
      review()
    }
    const undo = () => {
      try {
        guard(rollback)
      } catch (error) {
        blocked = error instanceof Error ? error : new Error('Owned Heal context barrier failed')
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
          check(phase === 'prepared', 'context replay')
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
          check(phase === 'applied', 'unapplied publication')
          guard(publish)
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
    check(reading.count === reading.rows.length, 'native NULL inventory entry repair is unsupported')
    for (let index = 0; index < reading.count; index++) {
      const row = reading.rows.find(row => row.slot === index)
      check(row && row.inventory, 'native inventory repair/diagnostic branch is unsupported')
      check(row.invLocation !== 1004, 'wielded native weapon context is unsupported')
    }
  }
  #useReady(target: AuthorityEntity, draft?: ScriptTransactionDraft): void {
    this.#live()
    const o = this.#scope()
    this.#actor(o.player, draft)
    this.#actor(target, draft)
    const parent = readAuthorityOwnedSpellUseState(o.actorFacts, o.player, draft),
      recipient = readAuthorityOwnedSpellUseState(o.actorFacts, target, draft)
    check(
      parent.life === 'conscious' && !parent.status.stunned && !parent.status.prone && !parent.status.action,
      'current parent must be conscious, standing and idle',
    )
    check(
      (parent.facts.objectFlags & 0x10001103) === 0 && (parent.facts.critterFlags & 0x1060) === 0,
      'current parent flags do not support the owned use policy',
    )
    check(target.map === o.player.map, 'current same-map use target required')
    // The reached native queued predicate rejects these states. The owned
    // preflight admits HP injury only; cripple-only treatment is not claimed.
    check(
      recipient.life !== 'dead' &&
        (recipient.facts.objectFlags & 0x401903) === 0 &&
        (recipient.facts.critterFlags & 0x20000000) === 0 &&
        recipient.facts.hitPointDamage > 0,
      'current living wounded target required',
    )
    this.#unarmed(this.#inventory(o.player, draft))
    if (!draft) readAuthoritySpellHealModifiersCurrent(o.modifiers, o.player, target)
  }
  /** Private capability display only; no item/source grant and no optimistic
   * reservation. The exact checks are repeated in the real ScriptDraft. */
  readUseEligibility(target: AuthorityEntity): AuthorityOwnedSpellUseEligibility {
    this.#live()
    try {
      this.#useReady(target)
      return Object.freeze({ ready: true })
    } catch (error) {
      return Object.freeze({
        ready: false,
        code: 'UNSUPPORTED_OWNED_SPELL_USE',
        reason: error instanceof Error ? error.message : 'Current owned spell use is unavailable',
      })
    }
  }
  /** Before ItemUsed/ConsumeFood. Retain no soon-retired item lease or old
   * inventory signature: genuine Ownership guards the exact removal prefix.
   * Review the final candidate's actual raw count/unarmed condition instead. */
  assertUseReady(target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    draft.guard(() => {
      this.#useReady(target, draft)
      readAuthoritySpellHealModifiers(o.modifiers, o.player, target, draft)
      const current = () => this.#useReady(target)
      this.#enlist(
        draft,
        () => {
          current()
          this.#unarmed(this.#inventory(o.player, draft))
        },
        current,
        current,
      )
    })
  }
  prepare(parent: AuthorityEntity, target: AuthorityEntity, draft: ScriptTransactionDraft): OriginalSpellHealContext {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    return draft.guard(() => {
      check(parent === o.player, 'controlled player parent required')
      const parentReview = this.#actor(parent, draft),
        targetReview = this.#actor(target, draft),
        baseline = this.#inventory(parent),
        planned = this.#inventory(parent, draft)
      this.#unarmed(planned)
      const modifiers = readAuthoritySpellHealModifiers(o.modifiers, parent, target, draft),
        location = readAuthoritySpellActorFacts(o.actorFacts, target, draft).location
      const review = (phase: 'before' | 'rollback' | 'published') => {
        parentReview()
        targetReview()
        baseline.validate()
        planned.validate()
        check(
          this.#inventory(parent, draft).signature === planned.signature,
          'staged inventory changed after context capture',
        )
        const live = this.#inventory(parent).signature
        check(
          live === (phase === 'before' ? baseline.signature : planned.signature) ||
            (phase === 'rollback' && live === baseline.signature),
          'current inventory differs from captured transaction prefix',
        )
      }
      this.#enlist(
        draft,
        () => review('before'),
        () => review('rollback'),
        () => review('published'),
      )
      return Object.freeze({ flags: modifiers.flags, weapon: null, skill: 2, range: 1, targetLocation: location })
    })
  }
  /** This policy has no followers or native follower UI callback. It admits
   * only the genuine owned profile; source NPCs keep their separate tail. */
  assertLivingTargetTail(target: AuthorityEntity, draft: ScriptTransactionDraft): void {
    this.#live()
    const o = this.#scope()
    assertDraft.call(o.engine, draft)
    draft.guard(() => {
      const review = this.#actor(target, draft)
      check(!readAuthoritySpellActorFacts(o.actorFacts, target, draft).dead, 'living target required')
      this.#enlist(draft, review, review)
    })
  }
  dispose(): void {
    this.#options = null
  }
}
