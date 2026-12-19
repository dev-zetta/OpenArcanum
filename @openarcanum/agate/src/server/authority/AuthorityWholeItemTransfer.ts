// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  checkOriginalInventoryInsertion,
  type OriginalInventoryInsertHost,
  type OriginalInventoryInsertResult,
} from '../trade/OriginalInventoryGrid'
import {
  originalWholeItemRemoveCheck,
  transferOriginalWholeItem,
  type OriginalWholeItemTransferResult,
} from '../trade/OriginalWholeItemTransfer'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityAmmoItemTransfers, { assertAuthorityAmmoItemTransfers } from './AuthorityAmmoItemTransfers'
import InventoryOwnership, { type ForcedRemovalToken, type OwnershipItemView } from './InventoryOwnership'
import type AuthorityJunkPileMaintenance from './AuthorityJunkPileMaintenance'

let pileRoutes: typeof import('./AuthorityJunkPileMaintenance') | undefined
const junkPileRoutes = () =>
  (pileRoutes ??= require('./AuthorityJunkPileMaintenance') as typeof import('./AuthorityJunkPileMaintenance'))

export interface AuthorityWholeItemTransferOptions {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  /** Source-reviewed item/recipient grid reads bound to this exact draft.
   * There is no fallback to owned list cells or guessed icon dimensions. */
  insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost
  /** Optional genuine NPC metadata checker; its66510 reads execute within the
   * scoped Input owner. Get4 precedes it; all transfer/equipment writes follow.
   * A selected NPC failure never falls back to a PC/Container grid host. */
  checkNpcInsertion?(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertResult
  /** Native66640 captures45F790 immediately before its actual list link and
   * checks45F820 afterward, before CheckWield/Insert21. Metadata only. */
  reviewNpcInsertion?(
    phase: 'before' | 'after',
    itemId: string,
    recipientId: string,
    location: number,
    draft: ScriptTransactionDraft,
  ): void
  /** Source66640 ->66D60 Queue436FA0 notification. This completion runs
   * AFTER CheckWield and BEFORE Insert21 in the SAME actual draft. */
  completeNpcInsertion?(itemId: string, recipientId: string, location: number, draft: ScriptTransactionDraft): void
  /** Transfer32/Get4 are permission decisions. Insert21 is a notification;
   * false does not undo the insertion. Nested calls use this same draft. */
  invokeHook(
    point: 4 | 21 | 32,
    attacheeId: string,
    triggererId: string,
    extraObjectId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
  /** Native item_insert performs recipient NPC maintenance before Insert21. */
  stageNpcCheckWield(holderId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  /** Reviewed decay capabilities must re-evaluate the item's CURRENT
   * eligibility after Insert21. No implicit timer or no-op policy is supplied. */
  cancelDecay(itemId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  scheduleDecay(
    itemId: string,
    delayMs: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  /** Native466A00 runs after Insert21 using the ORIGINAL recipient. A fixed
   * Key capability must prove the actual candidate Ring lookup is empty;
   * append/consume and Ring ART changes require their own lifecycle service. */
  finalizeKeyInsertion?(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}

const insertResultDescriptor = Object.getOwnPropertyDescriptor,
  insertResultHasOwn = Object.hasOwn,
  insertResultKeys = Reflect.ownKeys,
  insertResultPrototype = Object.getPrototypeOf,
  insertResultFreeze = Object.freeze,
  insertResultInteger = Number.isInteger,
  insertResultIsProxy = types.isProxy,
  insertResultObjectPrototype = Object.prototype,
  insertResultIsPromise = types.isPromise,
  insertResultPromise = Promise,
  insertResultPromisePrototype = Promise.prototype,
  insertResultPromiseThen = Promise.prototype.then,
  insertResultApply = Reflect.apply,
  insertResultSpecies = Symbol.species,
  insertResultPromiseSpecies = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
/** Consume only an ordinary native rejection, with no then/getter/Proxy
 * dispatch. Foreign/subclass/custom-constructor objects remain plain refusals. */
function discardNpcInsertionPromise(value: object): void {
  if (!insertResultIsPromise(value) || insertResultPrototype(value) !== insertResultPromisePrototype) return
  const own = insertResultDescriptor(value, 'constructor'),
    base = insertResultDescriptor(insertResultPromisePrototype, 'constructor'),
    species = insertResultDescriptor(insertResultPromise, insertResultSpecies)
  if (
    (!own || (insertResultHasOwn(own, 'value') && own.value === insertResultPromise)) &&
    base &&
    insertResultHasOwn(base, 'value') &&
    base.value === insertResultPromise &&
    species &&
    insertResultHasOwn(species, 'get') &&
    species.get === insertResultPromiseSpecies
  )
    insertResultApply(insertResultPromiseThen, value, [undefined, () => {}])
}
function npcInsertionResult(value: unknown): OriginalInventoryInsertResult {
  if (!value || typeof value !== 'object' || insertResultIsProxy(value))
    unsupported('NPC insertion checker requires a synchronous own DATA result')
  if (insertResultIsPromise(value)) {
    discardNpcInsertionPromise(value)
    unsupported('NPC insertion checker requires a synchronous own DATA result')
  }
  if (insertResultPrototype(value) !== insertResultObjectPrototype && insertResultPrototype(value) !== null)
    unsupported('NPC insertion checker requires a synchronous own DATA result')
  const codeField = insertResultDescriptor(value, 'code'),
    code = codeField && insertResultHasOwn(codeField, 'value') ? codeField.value : undefined,
    keys = insertResultKeys(value)
  if (code === 0) {
    const field = insertResultDescriptor(value, 'inventoryLocation'),
      location = field && insertResultHasOwn(field, 'value') ? field.value : undefined
    if (
      keys.length !== 2 ||
      !(
        (keys[0] === 'code' && keys[1] === 'inventoryLocation') ||
        (keys[1] === 'code' && keys[0] === 'inventoryLocation')
      ) ||
      typeof location !== 'number' ||
      !insertResultInteger(location) ||
      location < 0 ||
      location >= 120
    )
      unsupported('NPC insertion checker returned an invalid native grid location')
    return insertResultFreeze({ code: 0, inventoryLocation: location })
  }
  if ((code !== 1 && code !== 2 && code !== 15) || keys.length !== 1 || keys[0] !== 'code')
    unsupported('NPC insertion checker returned an invalid native result')
  return insertResultFreeze({ code })
}

const ammoTransfer = AuthorityAmmoItemTransfers.prototype.transfer,
  ammoInsert = AuthorityAmmoItemTransfers.prototype.insertNative

function unsupported(detail: string): never {
  throw Object.assign(new Error(`Authority native item transfer: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
const batchRefusals = new WeakSet<object>()
/** ScriptEngine preserves the defining error as an own DATA cause. Do not
 * classify arbitrary message/code strings as an ordinary batch refusal. */
export function isAuthorityNativeItemBatchRefusal(error: unknown): boolean {
  for (let depth = 0; depth < 8 && error && typeof error === 'object' && !types.isProxy(error); depth++) {
    if (batchRefusals.has(error)) return true
    const cause = Object.getOwnPropertyDescriptor(error, 'cause')
    error = cause && Object.hasOwn(cause, 'value') ? cause.value : undefined
  }
  return false
}
function synchronous(value: unknown, detail: string): void {
  if (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    unsupported(`${detail} must finish synchronously`)
  }
}
function mutation(value: unknown, detail: string): void {
  synchronous(value, detail)
  if (value !== undefined) unsupported(`${detail} must finish without a result`)
}

/** Native Food/Generic/Written, genuine unworn startup clothing and captured
 * held-Key and fixed dagger transfers (00461810/00461CA0).
 * Private ownership source admission, lifecycle notifications, grid checks,
 * decay and all nested script effects share the caller's single transaction.
 * Gold/Ammo merging, worn equipment and other source families remain separate
 * policies. This adapter cannot start, commit or publish a transaction. */
export default class AuthorityWholeItemTransfer {
  static assertCraftingBindings(
    owner: AuthorityWholeItemTransfer,
    ownership: InventoryOwnership,
    lifecycle: AuthorityItemLifecycle,
  ): void {
    if (
      !owner ||
      typeof owner !== 'object' ||
      types.isProxy(owner) ||
      !(#ammunition in owner) ||
      owner.ownership !== ownership ||
      owner.options.ownership !== ownership ||
      owner.options.lifecycle !== lifecycle
    )
      unsupported('actual matching transfer/lifecycle/ownership tuple required')
  }
  readonly ownership: InventoryOwnership
  #ammunition: AuthorityAmmoItemTransfers | undefined
  #junkPiles: AuthorityJunkPileMaintenance | undefined
  bindJunkPiles(owner: AuthorityJunkPileMaintenance): void {
    if (this.#junkPiles) unsupported('junk-pile maintenance owner is already bound')
    junkPileRoutes().assertAuthorityJunkPileBatchBindings(owner, this.ownership, this.options.lifecycle)
    this.#junkPiles = owner
  }
  /** Bound once after the shared Script/Reference/Ammo owners exist. */
  bindAmmunition(ammunition: AuthorityAmmoItemTransfers): void {
    if (this.#ammunition) unsupported('ammunition transfer owner is already bound')
    assertAuthorityAmmoItemTransfers(ammunition, this.ownership, this.options.lifecycle)
    this.#ammunition = ammunition
  }
  constructor(private readonly options: AuthorityWholeItemTransferOptions) {
    if (
      !options ||
      !(options.ownership instanceof InventoryOwnership) ||
      !(options.lifecycle instanceof AuthorityItemLifecycle) ||
      options.lifecycle.ownership !== options.ownership ||
      ['insertionHost', 'invokeHook', 'stageNpcCheckWield', 'cancelDecay', 'scheduleDecay'].some(
        key => typeof (options as unknown as Record<string, unknown>)[key] !== 'function',
      ) ||
      (options.finalizeKeyInsertion !== undefined && typeof options.finalizeKeyInsertion !== 'function') ||
      (options.checkNpcInsertion !== undefined && typeof options.checkNpcInsertion !== 'function') ||
      (options.reviewNpcInsertion !== undefined && typeof options.reviewNpcInsertion !== 'function') ||
      (options.completeNpcInsertion !== undefined && typeof options.completeNpcInsertion !== 'function')
    )
      unsupported('reviewed ownership, lifecycle, grid, hooks, maintenance and decay capabilities are required')
    this.ownership = options.ownership
  }

  private source(itemId: string, draft: ScriptTransactionDraft): OwnershipItemView {
    const view = this.ownership.itemView(itemId, draft)
    if (
      !view ||
      !this.ownership.isNativeItem(itemId, draft) ||
      !(
        ['Food', 'Generic', 'Written', 'Armor'].includes(view.entity.base.type) ||
        (view.entity.base.type === 'Key' && this.options.finalizeKeyInsertion) ||
        this.ownership.hasNativeDaggerSource(itemId, draft)
      )
    ) {
      unsupported(`item has no live privately reviewed ordinary source: ${itemId}`)
    }
    return view
  }

  private objectId(id: string): string {
    return id === this.ownership.actor.sourcePath ? this.ownership.actor.id : id
  }

  private decision(
    point: 4 | 21 | 32,
    attacheeId: string,
    triggererId: string,
    extraObjectId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean {
    const value: unknown = this.options.invokeHook(
      point,
      this.objectId(attacheeId),
      this.objectId(triggererId),
      extraObjectId,
      draft,
      invocation,
    )
    synchronous(value, `hook ${point}`)
    if (typeof value !== 'boolean') unsupported(`hook ${point} must return a synchronous default decision`)
    return value
  }

  /** Owned Take All policy, using the ordinary native transfer for every item.
   * Selection comes from this draft's real Container inventory, never a client
   * list. A refusal poisons the shared draft: earlier transfers and hook effects
   * roll back together. This does not claim the retail UI's bulk semantics.
   * Gold, Ammo, equipment, legacy and potion-specific batches remain separate. */
  takeAll(sourceId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): readonly string[] {
    return draft.guard(() => {
      const source = this.ownership.inventoryOwnerView(sourceId, draft),
        recipient = this.ownership.actor,
        selected = [...source.entries].sort((a, b) => a.slot - b.slot || a.id.localeCompare(b.id))
      if (
        source.entity.base.type !== 'Container' ||
        source.entity.map !== recipient.map ||
        !selected.length ||
        selected.length > 1024 ||
        source.inventoryIndex !== selected.length ||
        new Set(selected.map(row => row.id)).size !== selected.length
      )
        unsupported('Take All requires a nonempty current Container inventory')
      const items = selected.map(row => {
        const view = this.source(row.id, draft)
        if (
          view.parent !== sourceId ||
          view.map !== recipient.map ||
          view.destroyed ||
          !['Food', 'Generic', 'Written'].includes(view.entity.base.type)
        )
          unsupported('Take All requires privately admitted ordinary native items')
        return {
          id: row.id,
          entity: view.entity,
          redrop: this.#junkPiles
            ? junkPileRoutes().captureAuthorityJunkPileRedrop(this.#junkPiles, sourceId, row.id, draft)
            : null,
        }
      })
      for (const item of items) {
        const current = this.source(item.id, draft)
        if (
          current.entity !== item.entity ||
          current.destroyed ||
          this.ownership.inventoryOwnerView(sourceId, draft).entity !== source.entity
        )
          unsupported('Take All inventory changed during a transfer hook')
        if (current.parent !== sourceId) {
          if (!this.#junkPiles || current.parent !== null)
            unsupported('Take All inventory changed during a transfer hook')
          junkPileRoutes().assertAuthorityJunkPileBatchSurvivor(
            this.#junkPiles,
            sourceId,
            item.id,
            item.entity,
            item.redrop,
            draft,
          )
        }
        const result = this.transfer(item.id, recipient.sourcePath, draft, { ...invocation, attacheeId: item.id })
        if (!result.ok) {
          const error = new Error(
            result.reason === 'script-veto'
              ? 'An item script prevented Take All; no items were transferred'
              : `Take All was refused (${result.code}); no items were transferred`,
          )
          batchRefusals.add(error)
          throw error
        }
      }
      return Object.freeze(items.map(item => item.id))
    })
  }

  /** Native66640 after its caller has selected a cell. Direct pile insertion
   * deliberately omits Transfer32/Get4/NoDrop and decay: those belong to the
   * enclosing transfer or466E50 driver. Keep its real removal continuation. */
  insertNative(
    itemId: string,
    recipientId: string,
    location: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    removal?: ForcedRemovalToken,
  ): void {
    draft.guard(() => {
      if (this.#ammunition && this.ownership.itemView(itemId, draft)?.entity.base.type === 'Ammo') {
        assertAuthorityAmmoItemTransfers(this.#ammunition, this.ownership, this.options.lifecycle)
        Reflect.apply(ammoInsert, this.#ammunition, [itemId, recipientId, location, draft, invocation, removal])
        return
      }
      const incoming = this.source(itemId, draft),
        key = incoming.entity.base.type === 'Key',
        owner = this.ownership.inventoryOwnerRecord(recipientId, draft)
      if (!owner) unsupported(`recipient has no retained inventory: ${recipientId}`)
      if (owner.entity.base.type === 'Npc' && this.options.reviewNpcInsertion)
        mutation(
          this.options.reviewNpcInsertion('before', itemId, recipientId, location, draft),
          'NPC native pre-insertion encumbrance',
        )
      this.ownership.stageItemInsertion(itemId, recipientId, location, draft, removal)
      if (owner.entity.base.type === 'Npc' && this.options.reviewNpcInsertion)
        mutation(
          this.options.reviewNpcInsertion('after', itemId, recipientId, location, draft),
          'NPC native post-insertion encumbrance',
        )
      if (owner.entity.base.type === 'Npc')
        mutation(
          this.options.stageNpcCheckWield(this.objectId(recipientId), draft, invocation),
          'NPC insertion maintenance',
        )
      if (owner.entity.base.type === 'Npc' && this.options.completeNpcInsertion)
        mutation(
          this.options.completeNpcInsertion(itemId, recipientId, location, draft),
          'NPC native insertion completion',
        )
      // Insert21 is a notification. Its return does not undo the insertion.
      this.decision(21, itemId, recipientId, null, draft, invocation)
      // Native004669D9 selects this branch using the ORIGINAL recipient;
      // Insert21 reparenting must not change the Container exclusion.
      if (key && owner.entity.base.type !== 'Container')
        mutation(
          this.options.finalizeKeyInsertion!(itemId, recipientId, draft, invocation),
          'Key post-insertion finalizer',
        )
    })
  }

  transfer(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): OriginalWholeItemTransferResult {
    return draft.guard(() => {
      if (this.#ammunition && this.ownership.itemView(itemId, draft)?.entity.base.type === 'Ammo') {
        assertAuthorityAmmoItemTransfers(this.#ammunition, this.ownership, this.options.lifecycle)
        return Reflect.apply(ammoTransfer, this.#ammunition, [
          itemId,
          recipientId,
          draft,
          invocation,
        ]) as OriginalWholeItemTransferResult
      }
      // Reject unminted source lookalikes before allowing their permission hooks.
      const incoming = this.source(itemId, draft),
        key = incoming.entity.base.type === 'Key'
      if (key && incoming.parent === null)
        unsupported('fixed Key ground pickup requires its source presentation and pickup lifecycle')
      let removal: ForcedRemovalToken | undefined
      return transferOriginalWholeItem(
        {
          guard: prepare => draft.guard(prepare),
          parent: id => this.source(id, draft).parent,
          invoke: request =>
            this.decision(
              request.attachmentPoint,
              request.attacheeId,
              request.triggererId,
              request.extraObjectId,
              draft,
              invocation,
            ),
          checkRemove: id => {
            const view = this.source(id, draft)
            if (this.ownership.hasNativeDaggerSource(id, draft) && this.ownership.isEquipped(id))
              unsupported('unequip the dagger before transferring it')
            return originalWholeItemRemoveCheck(view.entity.item.flags.has('NoDrop') ? 0x20 : 0, view.invLocation)
          },
          checkInsert: (id, recipient) => {
            const view = this.source(id, draft),
              owner = this.ownership.inventoryOwnerRecord(recipient, draft)
            if (!owner) unsupported(`recipient has no retained inventory: ${recipient}`)
            if (owner.entity.base.type === 'Npc' && this.options.checkNpcInsertion !== undefined)
              return npcInsertionResult(this.options.checkNpcInsertion(id, recipient, draft))
            const host: unknown = this.options.insertionHost(id, recipient, draft)
            synchronous(host, 'insertion source')
            if (!host || typeof host !== 'object') unsupported('missing reviewed insertion source')
            const source = host as OriginalInventoryInsertHost
            if (
              source.itemId !== id ||
              source.itemType !== view.entity.base.type ||
              source.holderType !== owner.entity.base.type
            )
              unsupported('insertion source identity changed')
            return checkOriginalInventoryInsertion(source)
          },
          remove: id => {
            // Native removal resolves parent again after Transfer32. If that
            // hook already completed a drop, removal is a no-op, followed by
            // insertion using the hook's changed native pose.
            const parent = this.source(id, draft).parent
            if (parent !== null) removal = this.options.lifecycle.forceRemove(id, parent, draft, invocation)
          },
          // Capture the real pickup prefix before insertion/Insert21 can move
          // or destroy this object. Held transfers never call this branch.
          pickup: (id, recipient) => {
            if (this.source(id, draft).parent !== null) unsupported('Get4 left the ground item held')
            this.ownership.stageItemPickup(id, recipient, draft)
          },
          insert: (id, recipient, location) => {
            this.insertNative(id, recipient, location, draft, invocation, removal)
          },
          cancelDecay: id => mutation(this.options.cancelDecay(id, draft, invocation), 'decay cancellation'),
          scheduleDecay: (id, delayMs) =>
            mutation(this.options.scheduleDecay(id, delayMs, draft, invocation), 'decay scheduling'),
        },
        itemId,
        recipientId,
      )
    })
  }
}
