// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { checkOriginalInventoryInsertion, type OriginalInventoryInsertHost } from '../trade/OriginalInventoryGrid'
import { insertOriginalAmmo, type OriginalAmmoInsertionResult } from '../trade/OriginalAmmoInsertion'
import {
  originalWholeItemRemoveCheck,
  transferOriginalWholeItem,
  type OriginalWholeItemTransferResult,
} from '../trade/OriginalWholeItemTransfer'
import type AuthorityAmmo from './AuthorityAmmo'
import {
  readAuthorityAmmoOwnerIdentity,
  readAuthorityAmmoTransferItem,
  stageAuthorityAmmoQuantity,
  stageAuthorityAmmoInsertionCache,
} from './AuthorityAmmo'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import InventoryOwnership, {
  type ForcedRemovalToken,
  type OwnershipItemView,
  type OwnerRecord,
} from './InventoryOwnership'
import { authorityMapId } from './AuthorityWorldScope'
import { position, type Position } from './AuthorityTypes'

export interface AuthorityAmmoItemTransfersOptions {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  readonly ammo: AuthorityAmmo
  /** Genuine Source item/recipient geometry and carrying providers, same draft. */
  insertionHost(itemId: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost
  invokeHook(
    point: 4 | 21 | 32,
    attacheeId: string,
    triggererId: string,
    extraObjectId: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
  encumbrance(recipientId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): number
  checkEncumbrance(
    recipientId: string,
    before: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  markCheckWield(recipientId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  /** Actual466D60 completion, distinct from the selected Ammo cache write. */
  inventoryChanged(recipientId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  /** Complete native4CBAA0 after actual list/parent linking, before encumbrance. */
  pickupNotification(
    itemId: string,
    recipientId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  /** Real4CCC00/4CC520 recipient-derived cache invalidation/disposal, followed
   * by its declared local-PC presentation. A UI-only/no-op callback is insufficient.
   * Uses ORIGINAL recipient after Insert21; merge never invokes this tail. */
  finishAppend(
    itemId: string,
    recipientId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
  cancelDecay(itemId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void
  scheduleDecay(
    itemId: string,
    delayMs: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void
}
const ammoOwnerIdentity = readAuthorityAmmoOwnerIdentity,
  ammoItem = readAuthorityAmmoTransferItem,
  ammoQuantity = stageAuthorityAmmoQuantity,
  ammoCache = stageAuthorityAmmoInsertionCache,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  speciesKey = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  descriptor = Object.getOwnPropertyDescriptor,
  prototype = Object.getPrototypeOf,
  own = Object.hasOwn,
  apply = Reflect.apply,
  isPromise = types.isPromise,
  isProxy = types.isProxy
function unsupported(detail: string): never {
  throw Object.assign(new Error('Authority native Ammo transfer: ' + detail), { code: 'UNSUPPORTED_OPERATION' })
}
function identity(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !id || id.length > 2048 || /[\x00-\x1f\x7f]/.test(id))
    unsupported('invalid retained identity')
}
/** Never assimilate an unknown thenable after the same draft has failed. */
function discardNativePromise(value: unknown): void {
  if (
    !value ||
    typeof value !== 'object' ||
    isProxy(value) ||
    !isPromise(value) ||
    prototype(value) !== promisePrototype
  )
    return
  const field = descriptor(value, 'constructor'),
    base = descriptor(promisePrototype, 'constructor'),
    species = descriptor(NativePromise, speciesKey)
  if (
    (!field || (own(field, 'value') && field.value === NativePromise)) &&
    base &&
    own(base, 'value') &&
    base.value === NativePromise &&
    species &&
    own(species, 'get') &&
    species.get === speciesGetter
  )
    apply(promiseThen, value, [undefined, () => {}])
}
function scalar(value: unknown, operation: string): void {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    discardNativePromise(value)
    unsupported(operation + ' must finish synchronously with a scalar result')
  }
}
function mutation(value: unknown, operation: string): void {
  if (value !== undefined) {
    discardNativePromise(value)
    unsupported(operation + ' must finish synchronously without a result')
  }
}

/** Narrow normal617F0 + Ammo66640 adapter. Actual Ammo/Ownership/Source owners
 * retain every permission, quantity, cache, incarnation and physical-write proof.
 * This service starts/commits/publishes no transaction and supplies no fallbacks. */
export default class AuthorityAmmoItemTransfers {
  readonly ownership: InventoryOwnership
  readonly #options: Readonly<AuthorityAmmoItemTransfersOptions>
  constructor(options: AuthorityAmmoItemTransfersOptions) {
    if (
      !options ||
      !(options.ownership instanceof InventoryOwnership) ||
      !(options.lifecycle instanceof AuthorityItemLifecycle) ||
      options.lifecycle.ownership !== options.ownership
    )
      unsupported('genuine same-world Ownership and lifecycle required')
    ammoOwnerIdentity(options.ammo, options.ownership)
    for (const key of [
      'insertionHost',
      'invokeHook',
      'encumbrance',
      'checkEncumbrance',
      'markCheckWield',
      'inventoryChanged',
      'pickupNotification',
      'finishAppend',
      'cancelDecay',
      'scheduleDecay',
    ] as const)
      if (typeof options[key] !== 'function') unsupported('complete native capability required: ' + key)
    this.ownership = options.ownership
    Object.defineProperty(this, 'ownership', {
      value: options.ownership,
      writable: false,
      configurable: false,
      enumerable: true,
    })
    // Capture exact configured functions and their original receiver once.
    this.#options = Object.freeze({
      ownership: options.ownership,
      lifecycle: options.lifecycle,
      ammo: options.ammo,
      insertionHost: options.insertionHost.bind(options),
      invokeHook: options.invokeHook.bind(options),
      encumbrance: options.encumbrance.bind(options),
      checkEncumbrance: options.checkEncumbrance.bind(options),
      markCheckWield: options.markCheckWield.bind(options),
      inventoryChanged: options.inventoryChanged.bind(options),
      pickupNotification: options.pickupNotification.bind(options),
      finishAppend: options.finishAppend.bind(options),
      cancelDecay: options.cancelDecay.bind(options),
      scheduleDecay: options.scheduleDecay.bind(options),
    })
  }
  static assert(value: unknown, ownership: InventoryOwnership, lifecycle: AuthorityItemLifecycle): void {
    if (
      !value ||
      typeof value !== 'object' ||
      isProxy(value) ||
      !(#options in value) ||
      value.#options.ownership !== ownership ||
      value.#options.lifecycle !== lifecycle ||
      value.ownership !== ownership ||
      lifecycle.ownership !== ownership
    )
      unsupported('actual same-world Ammo transfer service required')
    ammoOwnerIdentity(value.#options.ammo, ownership)
  }
  #ownerId(id: string): string {
    identity(id)
    return id === this.ownership.actor.id ? this.ownership.actor.sourcePath : id
  }
  #objectId(id: string): string {
    return id === this.ownership.actor.sourcePath ? this.ownership.actor.id : id
  }
  #recipient(id: string, draft: ScriptTransactionDraft): { id: string; record: OwnerRecord } {
    id = this.#ownerId(id)
    const record = this.ownership.inventoryOwnerRecord(id, draft)
    if (!record || !['Pc', 'Npc', 'Container'].includes(record.entity.base.type))
      unsupported('recipient has no actual native inventory: ' + id)
    return { id, record }
  }
  #source(id: string, draft: ScriptTransactionDraft): OwnershipItemView {
    identity(id)
    const source = ammoItem(this.#options.ammo, id, draft),
      view = this.ownership.itemView(id, draft)
    if (!view || view.destroyed || view.entity !== source.entity || source.entity.base.type !== 'Ammo')
      unsupported('live Ammo allocation/ownership changed: ' + id)
    return view
  }
  #decision(
    point: 4 | 21 | 32,
    attachee: string,
    triggerer: string,
    extra: string | null,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean {
    const result: unknown = this.#options.invokeHook(
      point,
      this.#objectId(attachee),
      this.#objectId(triggerer),
      extra,
      draft,
      invocation,
    )
    scalar(result, 'hook' + point)
    if (typeof result !== 'boolean') unsupported('hook' + point + ' must return an explicit default decision')
    return result
  }
  #insertionHost(id: string, recipientId: string, draft: ScriptTransactionDraft): OriginalInventoryInsertHost {
    const incoming = this.#source(id, draft),
      owner = this.#recipient(recipientId, draft),
      value: unknown = this.#options.insertionHost(id, owner.id, draft)
    if (!value || typeof value !== 'object' || isProxy(value) || isPromise(value)) {
      discardNativePromise(value)
      unsupported('actual synchronous Source insertion host required')
    }
    const host = value as OriginalInventoryInsertHost
    if (
      host.itemId !== id ||
      host.itemType !== 'Ammo' ||
      host.holderType !== owner.record.entity.base.type ||
      incoming.entity.item === undefined
    )
      unsupported('Ammo insertion Source/recipient identity changed')
    return host
  }
  /** Read the ACTUAL current dense list after room/removal/encumbrance providers.
   * Only the first matching exact prototype is dereferenced as an Ammo pile;
   * unrelated Source fields are not eagerly interpreted as ammunition. */
  #matching(id: string, recipientId: string, draft: ScriptTransactionDraft): string | null {
    const incoming = ammoItem(this.#options.ammo, id, draft),
      recipient = this.#recipient(recipientId, draft),
      owner = this.ownership.inventoryOwnerView(recipient.id, draft)
    if (
      owner.entity !== recipient.record.entity ||
      !Number.isInteger(owner.inventoryIndex) ||
      owner.inventoryIndex !== owner.entries.length ||
      owner.entries.some((entry, index) => entry.slot !== index)
    )
      unsupported('native matching requires the exact dense current inventory')
    for (const entry of owner.entries) {
      const view = this.ownership.itemView(entry.id, draft)
      if (!view || view.destroyed || view.parent !== recipient.id)
        unsupported('native inventory entry is not reciprocal')
      if (view.entity.base.prototype !== incoming.entity.base.prototype) continue
      const selected = ammoItem(this.#options.ammo, entry.id, draft)
      if (
        selected.entity !== view.entity ||
        selected.type !== incoming.type ||
        selected.entity.base.prototype !== incoming.entity.base.prototype
      )
        unsupported('matching Ammo pile has different genuine Source identity')
      return entry.id
    }
    return null
  }
  #holderPose(recipientId: string, draft: ScriptTransactionDraft): Readonly<{ mapId: string; location: Position }> {
    const { record } = this.#recipient(recipientId, draft),
      entity = record.entity,
      id = entity.base.type === 'Pc' ? entity.id : entity.sourcePath,
      pose = draft.stationaryObjectPose(id),
      mapId = authorityMapId(entity.map),
      location = position(entity)
    if (!mapId || pose.mapId !== mapId || pose.location[0] !== location[0] || pose.location[1] !== location[1])
      unsupported('recipient has unsupported pending placement')
    return Object.freeze({ mapId, location: Object.freeze([...location]) as unknown as Position })
  }
  insertNative(
    itemId: string,
    recipientId: string,
    inventoryLocation: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    removal?: ForcedRemovalToken,
  ): OriginalAmmoInsertionResult {
    return draft.guard(() => {
      this.#source(itemId, draft)
      recipientId = this.#recipient(recipientId, draft).id
      return insertOriginalAmmo(
        {
          guard: body => draft.guard(body),
          holderType: id => this.#recipient(id, draft).record.entity.base.type as 'Pc' | 'Npc' | 'Container',
          encumbrance: id => {
            const value: unknown = this.#options.encumbrance(id, draft, invocation)
            scalar(value, 'encumbrance')
            return value as number
          },
          findMatchingStack: (id, to) => this.#matching(id, to, draft),
          quantity: id => ammoItem(this.#options.ammo, id, draft).quantity,
          setQuantity: (id, value) => ammoQuantity(this.#options.ammo, id, value, draft),
          groundIncomingAtRecipient: (id, to) => {
            const view = this.#source(id, draft),
              target = this.#holderPose(to, draft)
            if (removal) this.ownership.finishDrop(id, removal, target, draft)
            else if (view.parent !== null) this.ownership.finishPickedItemDrop(id, view.parent, target, draft)
            else unsupported('merge requires the actual removal/pickup prefix')
          },
          cacheIncoming: (id, to) => ammoCache(this.#options.ammo, to, id, draft),
          append: (id, to, location) => {
            this.ownership.stageItemInsertion(id, to, location, draft, removal)
            mutation(this.#options.pickupNotification(id, to, draft, invocation), 'native4CBAA0 pickup notification')
          },
          checkEncumbrance: (id, before) =>
            mutation(this.#options.checkEncumbrance(id, before, draft, invocation), 'encumbrance completion'),
          markCheckWield: id => mutation(this.#options.markCheckWield(id, draft, invocation), 'NPC CheckWield'),
          inventoryChanged: id =>
            mutation(this.#options.inventoryChanged(id, draft, invocation), 'native466D60 inventory completion'),
          notifyInsert: (id, to) => this.#decision(21, id, to, null, draft, invocation),
          destroy: id => this.#options.lifecycle.destroy(id, draft, invocation),
          finishAppend: (id, to, location) =>
            mutation(
              this.#options.finishAppend(id, to, location, draft, invocation),
              'native4CCC00 cache invalidation and append tail',
            ),
        },
        itemId,
        recipientId,
        inventoryLocation,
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
      this.#source(itemId, draft)
      recipientId = this.#recipient(recipientId, draft).id
      let removal: ForcedRemovalToken | undefined
      return transferOriginalWholeItem(
        {
          guard: body => draft.guard(body),
          parent: id => this.#source(id, draft).parent,
          invoke: request =>
            this.#decision(
              request.attachmentPoint,
              request.attacheeId,
              request.triggererId,
              request.extraObjectId,
              draft,
              invocation,
            ),
          checkRemove: id => {
            const view = this.#source(id, draft)
            return originalWholeItemRemoveCheck(view.entity.item.flags.has('NoDrop') ? 0x20 : 0, view.invLocation)
          },
          checkInsert: (id, to) => checkOriginalInventoryInsertion(this.#insertionHost(id, to, draft)),
          remove: id => {
            const parent = this.#source(id, draft).parent
            if (parent !== null) removal = this.#options.lifecycle.forceRemove(id, parent, draft, invocation)
          },
          pickup: (id, to) => {
            if (this.#source(id, draft).parent !== null) unsupported('Get4 left the incoming Ammo held')
            this.ownership.stageItemPickup(id, to, draft)
          },
          insert: (id, to, location) => {
            this.insertNative(id, to, location, draft, invocation, removal)
          },
          cancelDecay: id => mutation(this.#options.cancelDecay(id, draft, invocation), 'decay cancellation'),
          scheduleDecay: (id, delay) =>
            mutation(this.#options.scheduleDecay(id, delay, draft, invocation), 'decay scheduling'),
        },
        itemId,
        recipientId,
      )
    })
  }
}
const genuineAmmoTransfers = AuthorityAmmoItemTransfers.assert
/** Defining private brand plus exact immutable owner/Ownership/lifecycle join. */
export function assertAuthorityAmmoItemTransfers(
  value: unknown,
  ownership: InventoryOwnership,
  lifecycle: AuthorityItemLifecycle,
): asserts value is AuthorityAmmoItemTransfers {
  apply(genuineAmmoTransfers, undefined, [value, ownership, lifecycle])
}
