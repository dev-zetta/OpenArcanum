// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from './AuthorityServer'
import type { AuthorityNpcCorpseServices } from './AuthorityOriginalNpcCorpse'
import type AuthorityOriginalNpcCorpse from './AuthorityOriginalNpcCorpse'
import AuthorityGold from './AuthorityGold'
import InventoryOwnership, { type InventoryItem } from './InventoryOwnership'
import { readAuthorityResourceOriginalNpcDeath } from './AuthorityResources'
import { readAuthorityOriginalNpcDeathStatus } from './AuthorityOriginalSpellWorld'
import {
  type AuthorityEntity,
  type PendingUse,
  type Outcome,
  type PreparedUse,
  type UseResult,
  position,
  near,
  samePosition,
  failure,
} from './AuthorityTypes'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import Location from '../../shared/Location'
import type { OriginalNativeNpcGoldGrid } from './OriginalNativeNpcGoldGrid'

export interface CorpseInteractionServices extends AuthorityNpcCorpseServices {
  readonly corpse: AuthorityOriginalNpcCorpse
  readonly gold: AuthorityGold
  readonly nativeInventory: OriginalNativeNpcGoldGrid
}
const apply = Reflect.apply,
  ownerView = InventoryOwnership.prototype.inventoryOwnerView,
  itemView = InventoryOwnership.prototype.itemView,
  reviewGold = AuthorityGold.prototype.reviewGold,
  amount = AuthorityGold.prototype.amount
/** Modern owner-private corpse pane, distinct from Container admission. The
 * Source cohort supports Gold and reviewed unworn ordinary goods. No type/HP/Flat DTO
 * supplies death or inventory authority, and this never writes placement. */
export default class CorpseInteractions {
  #server: WeakRef<AuthorityServer> | null
  readonly #bindings: CorpseInteractionServices
  readonly targetId: string
  constructor(server: AuthorityServer, token: object) {
    this.#server = new WeakRef(server)
    this.#bindings = (
      require('./AuthorityServer') as typeof import('./AuthorityServer')
    ).readAuthorityCorpseInteractionFactory(server, token)
    this.targetId = this.#bindings.actor.sourcePath
  }
  #live(): CorpseInteractionServices {
    const server = this.#server?.deref()
    if (!server) throw Error('Corpse interaction owner retired')
    const actual = (
      require('./AuthorityServer') as typeof import('./AuthorityServer')
    ).readAuthorityCorpseInteractionServices(server, this)
    for (const key of Object.keys(this.#bindings) as (keyof CorpseInteractionServices)[])
      if (actual[key] !== this.#bindings[key]) throw Error('Corpse interaction services changed: ' + key)
    return actual
  }
  #available(s: CorpseInteractionServices): boolean {
    const r = readAuthorityResourceOriginalNpcDeath(s.resources, s.actor),
      status = readAuthorityOriginalNpcDeathStatus(s.world, s.native)
    return (
      !!r &&
      !!status &&
      r.result === status.result &&
      status.corpseApplied &&
      !s.corpse.destroyed() &&
      !s.actor.base.flags.hasAny(['Destroyed', 'Off', 'DontDraw', 'Inventory']) &&
      s.actor.scriptOff !== true &&
      s.actor.map === s.map &&
      s.manager.entities.get(s.actor.id) === (s.actor as unknown) &&
      !!s.references.handleFor(s.actor)
    )
  }
  has(id: string): boolean {
    return id === this.targetId && this.#available(this.#live())
  }
  #contents(s: CorpseInteractionServices, draft?: ScriptTransactionDraft): InventoryItem[] {
    if (draft) s.scripts.engine.assertDraft(draft)
    const owner = apply(ownerView, s.ownership, [this.targetId, draft]) as ReturnType<
      InventoryOwnership['inventoryOwnerView']
    >
    if (owner.entity !== s.actor || owner.inventoryIndex !== owner.entries.length || owner.entries.length > 1024)
      throw Error('Corpse requires its real dense inventory')
    const seen = new Set<string>()
    return owner.entries.map((entry, index) => {
      const view = apply(itemView, s.ownership, [entry.id, draft]) as ReturnType<InventoryOwnership['itemView']>
      if (
        entry.slot !== index ||
        seen.has(entry.id) ||
        !view ||
        view.destroyed ||
        view.parent !== this.targetId ||
        !view.projectedInventory ||
        view.map !== s.map ||
        !Number.isInteger(view.invLocation) ||
        view.invLocation < 0 ||
        view.invLocation >= 1000
      )
        throw Error('Corpse inventory requires its genuine unworn item source')
      seen.add(entry.id)
      if (['Food', 'Generic', 'Written'].includes(view.entity.base.type)) {
        const weight = s.nativeInventory.ordinaryHeldWeight(view.entity, draft)
        return {
          id: entry.id,
          slot: index,
          label: view.entity.base.type,
          type: view.entity.base.type,
          prototypeId: view.entity.base.prototype,
          weight,
        }
      }
      if (
        view.entity.base.type !== 'Gold' ||
        view.entity.base.prototype !== 9076 ||
        !apply(reviewGold, s.gold, [view.entity])
      )
        throw Error('Corpse item source is not supported')
      const quantity = apply(amount, s.gold, [entry.id, draft]) as number
      if (!Number.isInteger(quantity) || quantity < 1) throw Error('Corpse Gold quantity is unavailable')
      return { id: entry.id, slot: index, label: 'Gold', type: 'Gold', prototypeId: 9076, quantity, weight: 0 }
    })
  }
  #access(
    actor: AuthorityEntity,
  ): Outcome<{ services: CorpseInteractionServices; items: InventoryItem[]; signature: string }> {
    const s = this.#live()
    if (actor !== s.player || actor.map !== s.map || !this.#available(s))
      return failure('UNKNOWN_TARGET', 'This corpse is no longer available')
    // Corpse Use hooks need their own full default/skip transaction. Never
    // silently ignore a newly attached hook while exposing a default pane.
    if (s.scripts.hasUseHook(this.targetId))
      return failure('UNSUPPORTED_CORPSE', 'This corpse has an unsupported Use hook')
    try {
      const items = this.#contents(s)
      return { services: s, items, signature: JSON.stringify(items) }
    } catch {
      return failure('UNSUPPORTED_CORPSE_INVENTORY', 'This corpse inventory is not supported yet')
    }
  }
  snapshots() {
    const s = this.#live()
    if (!this.#available(s)) return []
    const access = this.#access(s.player)
    return [
      {
        id: this.targetId,
        kind: 'corpse',
        label: 'Corpse',
        location: position(s.actor),
        usable: access.code === undefined,
        ...(access.code === undefined ? {} : { reason: access.message }),
      },
    ]
  }
  prepare(id: string, actor: AuthorityEntity): Outcome<PreparedUse> {
    if (id !== this.targetId) return failure('UNKNOWN_TARGET', 'Unknown corpse')
    const access = this.#access(actor)
    if (access.code !== undefined) return access
    const target = access.services.actor,
      location = position(target),
      origin = position(actor)
    let path: ReturnType<typeof position>[] | undefined
    if (near(origin, location)) path = [origin]
    else
      for (const point of [
        [location[0] - 1, location[1]],
        [location[0], location[1] - 1],
        [location[0], location[1] + 1],
        [location[0] + 1, location[1]],
      ]) {
        const route = access.services.map.pathFind
          .findPath(actor.base.location, new Location(point as [number, number]))
          .map(p => [p.x, p.y] as [number, number])
        if (route.length && (!path || route.length < path.length)) path = route
      }
    if (!path) return failure('NO_PATH', 'No walkable path reaches this corpse')
    return { path, pending: { targetId: id, entity: target, location, signature: access.signature } }
  }
  apply(pending: PendingUse, actor: AuthorityEntity): Outcome<UseResult> {
    const access = this.#access(actor)
    if (access.code !== undefined) return access
    if (
      pending.targetId !== this.targetId ||
      pending.entity !== access.services.actor ||
      !samePosition(position(pending.entity), pending.location) ||
      pending.signature !== access.signature
    )
      return failure('TARGET_CHANGED', 'The corpse or its contents changed during the approach')
    if (!near(position(actor), pending.location)) return failure('OUT_OF_RANGE', 'Reach this corpse before looting')
    return { result: { kind: 'corpse', targetId: this.targetId } }
  }
  inspect(
    id: string,
    actor: AuthorityEntity,
  ): Outcome<{ result: { kind: string; targetId: string; items: InventoryItem[] } }> {
    if (id !== this.targetId) return failure('UNKNOWN_TARGET', 'Unknown corpse')
    const access = this.#access(actor)
    if (access.code !== undefined) return access
    if (!near(position(actor), position(access.services.actor)))
      return failure('OUT_OF_RANGE', 'Reach this corpse before looting')
    return { result: { kind: 'corpse', targetId: id, items: access.items } }
  }
  canTakeGold(id: string): boolean {
    const s = this.#live()
    if (!this.#available(s) || !near(position(s.player), position(s.actor))) return false
    return this.#contents(s).some(item => item.id === id && item.type === 'Gold')
  }
  assertTakeGold(id: string, draft: ScriptTransactionDraft): void {
    const s = this.#live()
    s.scripts.engine.assertDraft(draft)
    if (
      !this.#available(s) ||
      !near(position(s.player), position(s.actor)) ||
      !this.#contents(s, draft).some(item => item.id === id && item.type === 'Gold')
    )
      throw Error('Corpse loot source or range changed before transfer')
  }
  canTakeOrdinary(id: string): boolean {
    const s = this.#live()
    if (!this.#available(s) || !near(position(s.player), position(s.actor))) return false
    return this.#contents(s).some(item => item.id === id && ['Food', 'Generic', 'Written'].includes(item.type))
  }
  assertTakeOrdinary(id: string, draft: ScriptTransactionDraft): void {
    const s = this.#live()
    s.scripts.engine.assertDraft(draft)
    if (
      !this.#available(s) ||
      !near(position(s.player), position(s.actor)) ||
      !this.#contents(s, draft).some(item => item.id === id && ['Food', 'Generic', 'Written'].includes(item.type))
    )
      throw Error('Ordinary corpse item source or range changed before transfer')
  }
  clear(): void {
    this.#server = null
  }
}
