// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { checkOriginalInventoryInsertion, type OriginalInventoryInsertHost } from '../trade/OriginalInventoryGrid'
import { originalWholeItemRemoveCheck, transferOriginalWholeItem, type OriginalWholeItemTransferResult } from '../trade/OriginalWholeItemTransfer'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import InventoryOwnership, { type ForcedRemovalToken, type OwnershipItemView } from './InventoryOwnership'

export interface AuthorityWholeItemTransferOptions {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  /** Source-reviewed item/recipient grid reads bound to this exact draft.
   * There is no fallback to owned list cells or guessed icon dimensions. */
  insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost
  /** Transfer32/Get4 are permission decisions. Insert21 is a notification;
   * false does not undo the insertion. Nested calls use this same draft. */
  invokeHook(point: 4 | 21 | 32, attacheeId: string, triggererId: string, extraObjectId: string | null,
    draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): boolean
  /** Native item_insert performs recipient NPC maintenance before Insert21. */
  stageNpcCheckWield(holderId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  /** Reviewed decay capabilities must re-evaluate the item's CURRENT
   * eligibility after Insert21. No implicit timer or no-op policy is supplied. */
  cancelDecay(itemId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  scheduleDecay(itemId: string, delayMs: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
}

function unsupported(detail: string): never {
  throw Object.assign(new Error(`Authority native item transfer: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function synchronous(value: unknown, detail: string): void {
  if (value !== null && (typeof value === 'object' || typeof value === 'function') && typeof Reflect.get(value, 'then') === 'function') {
    void Promise.resolve(value).catch(() => {})
    unsupported(`${detail} must finish synchronously`)
  }
}
function mutation(value: unknown, detail: string): void {
  synchronous(value, detail)
  if (value !== undefined) unsupported(`${detail} must finish without a result`)
}

/** Ordinary native Food/Generic/Written transfers (00461810/00461CA0).
 * Private ownership source admission, lifecycle notifications, grid checks,
 * decay and all nested script effects share the caller's single transaction.
 * Gold/Ammo merging, worn equipment and other source families remain separate
 * policies. This adapter cannot start, commit or publish a transaction. */
export default class AuthorityWholeItemTransfer {
  readonly ownership: InventoryOwnership
  constructor(private readonly options: AuthorityWholeItemTransferOptions) {
    if (!options || !(options.ownership instanceof InventoryOwnership) || !(options.lifecycle instanceof AuthorityItemLifecycle) ||
      options.lifecycle.ownership !== options.ownership || ['insertionHost', 'invokeHook', 'stageNpcCheckWield', 'cancelDecay', 'scheduleDecay']
        .some(key => typeof (options as unknown as Record<string, unknown>)[key] !== 'function')) unsupported('reviewed ownership, lifecycle, grid, hooks, maintenance and decay capabilities are required')
    this.ownership = options.ownership
  }

  private source(itemId: string, draft: ScriptTransactionDraft): OwnershipItemView {
    const view = this.ownership.itemView(itemId, draft)
    if (!view || !this.ownership.isNativeItem(itemId, draft) || !['Food', 'Generic', 'Written'].includes(view.entity.base.type)) {
      unsupported(`item has no live privately reviewed ordinary source: ${itemId}`)
    }
    return view
  }

  private objectId(id: string): string {
    return id === this.ownership.actor.sourcePath ? this.ownership.actor.id : id
  }

  private decision(point: 4 | 21 | 32, attacheeId: string, triggererId: string, extraObjectId: string | null,
    draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): boolean {
    const value: unknown = this.options.invokeHook(point, this.objectId(attacheeId), this.objectId(triggererId), extraObjectId, draft, invocation)
    synchronous(value, `hook ${point}`)
    if (typeof value !== 'boolean') unsupported(`hook ${point} must return a synchronous default decision`)
    return value
  }

  transfer(itemId: string, recipientId: string, draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>): OriginalWholeItemTransferResult {
    return draft.guard(() => {
      // Reject unminted source lookalikes before allowing their permission hooks.
      this.source(itemId, draft)
      let removal: ForcedRemovalToken | undefined
      return transferOriginalWholeItem({
        guard: prepare => draft.guard(prepare),
        parent: id => this.source(id, draft).parent,
        invoke: request => this.decision(request.attachmentPoint, request.attacheeId, request.triggererId, request.extraObjectId, draft, invocation),
        checkRemove: id => {
          const view = this.source(id, draft)
          return originalWholeItemRemoveCheck(view.entity.item.flags.has('NoDrop') ? 0x20 : 0, view.invLocation)
        },
        checkInsert: (id, recipient) => {
          const view = this.source(id, draft), owner = this.ownership.owners.get(recipient === this.ownership.actor.id ? this.ownership.actor.sourcePath : recipient)
          if (!owner) unsupported(`recipient has no retained inventory: ${recipient}`)
          const host: unknown = this.options.insertionHost(id, recipient, draft)
          synchronous(host, 'insertion source')
          if (!host || typeof host !== 'object') unsupported('missing reviewed insertion source')
          const source = host as OriginalInventoryInsertHost
          if (source.itemId !== id || source.itemType !== view.entity.base.type || source.holderType !== owner.entity.base.type) unsupported('insertion source identity changed')
          return checkOriginalInventoryInsertion(source)
        },
        remove: id => {
          // Native removal resolves parent again after Transfer32. If that
          // hook already completed a drop, removal is a no-op, followed by
          // insertion using the hook's changed native pose.
          const parent = this.source(id, draft).parent
          if (parent !== null) removal = this.options.lifecycle.forceRemove(id, parent, draft, invocation)
        },
        // No hook runs between native pickup and insertion. The ownership
        // writer stages both as one reciprocal ledger/world-placement change;
        // its finalizer handles the actual Inventory flag and tile membership.
        pickup: id => { if (this.source(id, draft).parent !== null) unsupported('Get4 left the ground item held') },
        insert: (id, recipient, location) => {
          this.source(id, draft)
          this.ownership.stageItemInsertion(id, recipient, location, draft, removal)
          const owner = this.ownership.owners.get(recipient === this.ownership.actor.id ? this.ownership.actor.sourcePath : recipient)!
          if (owner.entity.base.type === 'Npc') mutation(this.options.stageNpcCheckWield(this.objectId(recipient), draft, invocation), 'NPC insertion maintenance')
          // Insert21's false result is a notification, not a transfer veto.
          this.decision(21, id, recipient, null, draft, invocation)
        },
        cancelDecay: id => mutation(this.options.cancelDecay(id, draft, invocation), 'decay cancellation'),
        scheduleDecay: (id, delayMs) => mutation(this.options.scheduleDecay(id, delayMs, draft, invocation), 'decay scheduling'),
      }, itemId, recipientId)
    })
  }
}
