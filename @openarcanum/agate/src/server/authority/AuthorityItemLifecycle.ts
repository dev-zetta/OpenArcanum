// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptItemLifecycle, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { AuthorityEntity, ItemEntity } from './AuthorityTypes'
import InventoryOwnership, { type ForcedRemovalToken, type NativeDropTarget } from './InventoryOwnership'
import type AuthorityItemTransactions from './AuthorityItemTransactions'
import {
  assertAuthorityItemLifecycleTransactions,
  coordinateAuthorityItemLifecycleDraft,
} from './AuthorityItemTransactions'

export interface AuthorityItemLifecycleOptions {
  readonly ownership: InventoryOwnership
  /** Actual retained coordinator; omitted by isolated legacy fixtures. */
  readonly transactions?: AuthorityItemTransactions
  /** Additional reviewed ordinary items, such as the original unworn wine.
   * This predicate must recheck immutable component/effect evidence. */
  readonly reviewItem?: (entity: ItemEntity) => boolean
  /** Resolve the live attachment in this same draft; absent slots allow the
   * default. Destroy2 is a veto, RemoveItem28 is a notification. */
  invokeHook(
    point: 2 | 28,
    itemId: string,
    triggererId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
  stageNpcCheckWield?(holderId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  /** Native467860 invokes463540 after compaction and before Remove28. The
   * source world supplies genuine pile maintenance; authored worlds omit it. */
  maintainRemovedContainer?(
    holderId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}

function unsupported(id: string): never {
  throw Object.assign(new Error(`Item destruction has no reviewed ordinary lifecycle: ${id}`), {
    code: 'UNSUPPORTED_OPERATION',
  })
}

function synchronous(value: unknown, message: string): void {
  if (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    throw new Error(message)
  }
}

/** Native high-level item destruction retains the object identity. Ownership,
 * hooks, dialogue effects and tombstones participate in the enclosing draft;
 * this service never starts or commits a separate script transaction. */
export default class AuthorityItemLifecycle implements ScriptItemLifecycle {
  static assertCraftingBindings(owner: AuthorityItemLifecycle, ownership: InventoryOwnership): void {
    if (
      !owner ||
      typeof owner !== 'object' ||
      !(#npcDestruction in owner) ||
      owner.ownership !== ownership ||
      owner.options.ownership !== ownership
    )
      throw new Error('Actual matching lifecycle/ownership tuple required')
  }
  #npcDestruction: import('./AuthorityOriginalNpcDestruction').default | null = null
  #npcCorpse: Readonly<{ actorId: string; isDestroyed(draft?: ScriptTransactionDraft): boolean }> | null = null
  private readonly active = new WeakMap<ScriptTransactionDraft, Set<string>>()
  readonly ownership: InventoryOwnership
  constructor(private readonly options: AuthorityItemLifecycleOptions) {
    this.ownership = options.ownership
    if (options.transactions) assertAuthorityItemLifecycleTransactions(options.transactions, this.ownership)
    const authored = new Map(
      [...this.ownership.items.values()].map(record => [
        record.entity,
        {
          base: record.entity.base,
          item: record.entity.item,
          spell: record.entity.spell,
          itemFlags: record.entity.item.flags,
          flags: JSON.stringify([...record.entity.item.flags]),
          weight: record.entity.item.weight,
          magicWeightAdj: record.entity.item.magicWeightAdj,
          complexity: record.entity.item.magicTechComplexity,
          scalarEffects: JSON.stringify(
            ['manaStore', 'spellManaStore', 'aiAction', 'discipline'].map(
              key => (record.entity.item as unknown as Record<string, unknown>)[key],
            ),
          ),
          invLocation: record.invLocation,
        },
      ]),
    )
    this.ownership.bindDestructionProfile(entity => {
      const initial = authored.get(entity)
      const mundane =
        !!initial &&
        entity.base === initial.base &&
        entity.item === initial.item &&
        entity.spell === initial.spell &&
        entity.base.type === 'Generic' &&
        entity.item.groundTransferSupported === true &&
        initial.invLocation >= 0 &&
        initial.invLocation < 1000 &&
        entity.item.flags === initial.itemFlags &&
        JSON.stringify([...entity.item.flags]) === initial.flags &&
        initial.flags === '[]' &&
        entity.item.weight === initial.weight &&
        entity.item.magicWeightAdj === initial.magicWeightAdj &&
        entity.item.magicTechComplexity === initial.complexity &&
        JSON.stringify(
          ['manaStore', 'spellManaStore', 'aiAction', 'discipline'].map(
            key => (entity.item as unknown as Record<string, unknown>)[key],
          ),
        ) === initial.scalarEffects &&
        ['manaStore', 'spellManaStore', 'aiAction', 'discipline'].every(key => {
          const value = (entity.item as unknown as Record<string, unknown>)[key]
          return value === undefined || value === 0
        }) &&
        (entity.item.magicWeightAdj === undefined || entity.item.magicWeightAdj === 0) &&
        (entity.item.magicTechComplexity === undefined || entity.item.magicTechComplexity === 0) &&
        (!entity.spell || [...entity.spell.flags].length === 0) &&
        !this.ownership.isEquipped(entity.sourcePath)
      return mundane || options.reviewItem?.(entity) === true
    })
  }

  bindNpcCorpse(owner: import('./AuthorityOriginalNpcCorpse').default): void {
    if (this.#npcCorpse) throw Error('NPC corpse lifecycle is already bound')
    this.#npcCorpse = (
      require('./AuthorityOriginalNpcCorpse') as typeof import('./AuthorityOriginalNpcCorpse')
    ).readAuthorityNpcCorpseItemLifecycleBinding(owner, this)
  }
  bindNpcDestruction(owner: import('./AuthorityOriginalNpcDestruction').default): void {
    if (this.#npcDestruction) throw Error('NPC direct destruction is already bound')
    ;(
      require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction')
    ).assertAuthorityNpcDestructionItems(owner, this)
    this.#npcDestruction = owner
  }
  isDestroyed(id: string, draft?: ScriptTransactionDraft): boolean {
    // Scheduled callbacks see the same transaction's staged corpse flag, even
    // before the physical Source bit commits. The role supplies no item write.
    const api = require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction'),
      owner = this.#npcDestruction
    return (
      this.ownership.isDestroyed(id, draft) ||
      (this.#npcCorpse?.actorId === id ? this.#npcCorpse.isDestroyed(draft) : false) ||
      (owner && api.ownsAuthorityNpcDestruction(owner, id) ? api.readAuthorityNpcDestroyed(owner, id, draft) : false)
    )
  }

  destroyNamed(
    nameId: number,
    ownerId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    const id = this.ownership.findNamedOwnedItem(ownerId, nameId, draft)
    if (id !== null) this.destroy(id, draft, invocation)
  }
  hasNamed(ownerId: string | null, nameId: number, draft: ScriptTransactionDraft): boolean {
    return this.ownership.findNamedOwnedItem(ownerId, nameId, draft) !== null
  }

  /** Native forced removal is independent of Destroy2 and bypasses ordinary
   * transfer/NoDrop permissions. Remove28 sees the compacted owner list, the
   * old effective parent and Inventory flag, and inventory location -1. */
  forceRemove(
    id: string,
    expectedHolderId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): ForcedRemovalToken {
    return draft.guard(() => {
      if (this.options.transactions)
        coordinateAuthorityItemLifecycleDraft(this.options.transactions, this.ownership, draft)
      const token = this.ownership.stageForcedRemoval(id, expectedHolderId, draft)
      // Do not enter the destruction reentrancy set: Remove28 can destroy this
      // item before the outer reset drops it. Its second removal sees the
      // already-compacted owner list and emits no second Remove28.
      this.notifyRemoval(id, token.holderId, token.holder, draft, invocation)
      return token
    })
  }

  /** Original63B30 resets by Remove28 -> drop -> high-level Destroy2. Capture
   * the supplied native holder location before either hook can move it. */
  resetDropDestroy(
    id: string,
    expectedHolderId: string,
    target: NativeDropTarget,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    draft.guard(() => {
      const captured: NativeDropTarget = { mapId: target.mapId, location: [...target.location] }
      Object.freeze(captured.location)
      Object.freeze(captured)
      const token = this.forceRemove(id, expectedHolderId, draft, invocation)
      // Ownership consumes the token without moving an item already destroyed
      // by Remove28. A later Destroy2 veto instead retains the staged ground item.
      this.ownership.finishDrop(id, token, captured, draft)
      this.destroy(id, draft, invocation)
    })
  }

  private decision(
    point: 2 | 28,
    id: string,
    triggererId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean {
    const result: unknown = this.options.invokeHook(point, id, triggererId, draft, invocation)
    const message = `Item ${point === 2 ? 'destruction' : 'removal'} hooks must complete synchronously with a default decision`
    synchronous(result, message)
    if (typeof result !== 'boolean') throw new Error(message)
    return result
  }

  private notifyRemoval(
    id: string,
    holderId: string,
    holder: AuthorityEntity,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    if (holder.base.type === 'Npc') {
      if (!this.options.stageNpcCheckWield) unsupported(id)
      const maintained: unknown = this.options.stageNpcCheckWield(holderId, draft, invocation)
      const message = 'NPC removal maintenance must complete synchronously without a result'
      synchronous(maintained, message)
      if (maintained !== undefined) throw new Error(message)
    }
    if (holder.base.type === 'Container' && this.options.maintainRemovedContainer) {
      const maintained: unknown = this.options.maintainRemovedContainer(holderId, draft, invocation)
      const message = 'Container removal maintenance must complete synchronously without a result'
      synchronous(maintained, message)
      if (maintained !== undefined) throw new Error(message)
    }
    // Notification return values never veto the removal or later drop.
    this.decision(28, id, holderId, draft, invocation)
  }

  destroy(id: string | null, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    const api = require('./AuthorityOriginalNpcDestruction') as typeof import('./AuthorityOriginalNpcDestruction'),
      owner = this.#npcDestruction
    if (id !== null && owner && api.ownsAuthorityNpcDestruction(owner, id)) {
      api.destroyAuthorityOriginalNpc(owner, id, draft, invocation)
      return
    }
    if (id === null || this.ownership.isDestroyed(id, draft)) return
    const view = this.ownership.itemView(id, draft)
    if (!view || (this.ownership.hasNativeDaggerSource(id, draft) && this.ownership.isEquipped(id))) unsupported(id)
    let active = this.active.get(draft)
    if (!active) this.active.set(draft, (active = new Set()))
    if (active.has(id))
      throw Object.assign(new Error(`Reentrant destruction of an unfinished item is unsupported: ${id}`), {
        code: 'UNSUPPORTED_OPERATION',
      })
    this.ownership.beginItemLifecycle(draft)
    active.add(id)
    try {
      const allowed = this.decision(2, id, id, draft, invocation)
      if (!allowed) return
      if (!this.ownership.canDestroy(id, draft)) unsupported(id)
      // A nested permitted hook can destroy another item. Resolve the current
      // candidate parent only after the veto point, exactly as the source does.
      if (this.ownership.isDestroyed(id, draft)) return
      // Veto/already-destroyed no-ops keep their old path. Adopt any genuine
      // earlier Ownership prefix only when this removal will really mutate it.
      if (this.options.transactions)
        coordinateAuthorityItemLifecycleDraft(this.options.transactions, this.ownership, draft)
      const drop = this.ownership.removeForDestruction(id, draft)
      if (drop.notifyRemoval && drop.holder) {
        this.notifyRemoval(id, drop.holderId!, drop.holder, draft, invocation)
      }
      this.ownership.finishDestruction(id, drop, draft)
    } finally {
      active.delete(id)
    }
  }
}
