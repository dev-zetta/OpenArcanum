// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { dropOriginalWholeItem, type OriginalWholeItemDropResult } from '../trade/OriginalWholeItemDrop'
import { originalWholeItemRemoveCheck } from '../trade/OriginalWholeItemTransfer'
import {
  spillOriginalInventory,
  spillOriginalInvulnerableInventory,
  type OriginalInventorySpillHost,
  type OriginalInvulnerableInventorySpillHost,
  type OriginalInventoryArrayField,
  type OriginalInventoryCountField,
} from '../trade/OriginalInventorySpill'
import InventoryOwnership, { type ForcedRemovalToken, type NativeDropTarget } from './InventoryOwnership'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityGoldGroundTransfers from './AuthorityGoldGroundTransfers'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import AuthorityGold from './AuthorityGold'

interface Options {
  readonly ownership: InventoryOwnership
  readonly lifecycle: AuthorityItemLifecycle
  readonly merchant: OriginalMerchantInventoryHost
  readonly groundTransfers: AuthorityGoldGroundTransfers
  readonly gold?: AuthorityGold
  assertDraft(draft: ScriptTransactionDraft): void
  executionFlags(): number
  removeEquippedDagger?(itemId: string, draft: ScriptTransactionDraft): void
  invokeDrop(
    itemId: string,
    holderId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean
}
const sourceWorld = OriginalMerchantInventoryHost.prototype.assertSourceWorld
const reviewItem = OriginalMerchantInventoryHost.prototype.reviewNativeItem
const groundWorld = AuthorityGoldGroundTransfers.prototype.assertWorld
const redrop = AuthorityGoldGroundTransfers.prototype.redropRemovedItem
const redropDestroyed = AuthorityGoldGroundTransfers.prototype.redropDestroyedOrdinaryItem
const forceRemove = AuthorityItemLifecycle.prototype.forceRemove
const nativeSource = InventoryOwnership.prototype.hasNativeItemSource
const itemView = InventoryOwnership.prototype.itemView
const ownerView = InventoryOwnership.prototype.inventoryOwnerView
const finishDrop = InventoryOwnership.prototype.finishDrop
const destroy = AuthorityItemLifecycle.prototype.destroy
const reviewGold = AuthorityGold.prototype.reviewGold
function check(value: unknown, detail: string): asserts value {
  if (!value) throw Object.assign(new Error(`Native whole-item drop: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    check(false, 'host capability must finish synchronously')
  }
  return value
}

/** Captured ordinary PC UI461A70 ->461AB0(radius0). Gold debit/birth and
 * equipment/NPC drops have different callers. This adapter owns no commit. */
export default class AuthorityWholeItemDrop {
  readonly #options: Options
  constructor(options: Options) {
    check(
      options &&
        options.ownership instanceof InventoryOwnership &&
        options.lifecycle instanceof AuthorityItemLifecycle &&
        options.lifecycle.ownership === options.ownership &&
        options.merchant instanceof OriginalMerchantInventoryHost &&
        (!options.gold || (options.gold instanceof AuthorityGold && options.gold.ownership === options.ownership)) &&
        options.groundTransfers instanceof AuthorityGoldGroundTransfers &&
        ['assertDraft', 'executionFlags', 'invokeDrop'].every(key => typeof Reflect.get(options, key) === 'function'),
      'genuine source, lifecycle, ground and execution capabilities required',
    )
    this.#options = Object.freeze({ ...options })
    this.#live()
  }
  #live(): Options {
    const options = this.#options
    check(options.lifecycle.ownership === options.ownership, 'lifecycle changed worlds')
    check(!options.gold || options.gold.ownership === options.ownership, 'Gold spill owner changed worlds')
    sourceWorld.call(options.merchant, options.ownership)
    groundWorld.call(options.groundTransfers, options.ownership)
    return options
  }
  /** Native463860 for an admitted original holder and reviewed Source items.
   * Unlike UI Drop5 this is forced removal, in reverse native list order.
   * Gold uses its genuine quantity/ownership service; startup clothing needs
   * its actual unworn allocation proof. The selected PC dagger clears its
   * equipment slot in the same draft as native removal and placement.
   * This is a prerequisite for corpse24, not permission to destroy a Critter. */
  spillInventory(
    holderId: string,
    mode: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    this.#spill(holderId, mode, draft, invocation, false)
  }
  /**4639E0 protects only Invulnerable items during holder destruction. It
   * never consumes the ordinary removal-failure latch or destroys an item. */
  spillInvulnerableInventory(
    holderId: string,
    mode: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    this.#spill(holderId, mode, draft, invocation, true)
  }
  #spill(
    holderId: string,
    mode: number,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    protectedOnly: boolean,
  ): void {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    draft.guard(() => {
      check(
        sync(options.executionFlags()) === 0,
        'inventory spill requires the selected local-authority execution policy',
      )
      const owner = ownerView.call(options.ownership, holderId, draft).entity
      holderId = owner.sourcePath
      const currentOwner = () => {
        this.#live()
        const view = ownerView.call(options.ownership, holderId, draft)
        check(view.entity === owner, 'inventory spill holder allocation changed')
        return view
      }
      const source = (id: string) => {
        this.#live()
        const view = itemView.call(options.ownership, id, draft)
        check(
          view &&
            (view.entity.base.type === 'Gold'
              ? options.gold && reviewGold.call(options.gold, view.entity)
              : (['Food', 'Generic', 'Written', 'Armor'].includes(view.entity.base.type) ||
                  options.ownership.hasNativeDaggerSource(id, draft)) &&
                nativeSource.call(options.ownership, id, draft) &&
                reviewItem.call(options.merchant, view.entity)),
          'inventory spill item has no current genuine ordinary or Gold Source',
        )
        return view
      }
      const fields = (count: OriginalInventoryCountField | OriginalInventoryArrayField, array: boolean) => {
        const type = currentOwner().entity.base.type
        check(
          type === 'Container'
            ? count === (array ? 0x3c : 0x3b)
            : (type === 'Pc' || type === 'Npc') && count === (array ? 0xee : 0xed),
          'inventory spill native field differs from its actual holder',
        )
      }
      const removed = new Map<string, ForcedRemovalToken>()
      let removalSucceeded = false,
        target: Readonly<NativeDropTarget> | undefined
      const placement = (id: string, point: readonly number[]) => {
        check(
          target && target.location[0] === point[0] && target.location[1] === point[1],
          'inventory spill captured LOCATION changed',
        )
        const token = removed.get(id)
        check(token, 'inventory spill has no actual forced-removal continuation')
        return { token, target }
      }
      const host: OriginalInventorySpillHost & OriginalInvulnerableInventorySpillHost = {
        guard: body => draft.guard(body),
        basicPrototype: id => {
          check(id === holderId, 'protected inventory holder changed')
          return currentOwner().entity.base.prototype - 20
        },
        objectFlags: id => {
          const view = itemView.call(options.ownership, id, draft)
          check(
            view && view.parent === holderId && !view.destroyed,
            'protected inventory FLAGS requires the actual retained row',
          )
          // Only the selected bit is consumed. Unprotected rows need no item
          // removal permission; a selected row still crosses source() below.
          return view.entity.base.flags.has('Invulnerable') ? 0x400000 : 0
        },
        objectType: id => {
          check(id === holderId, 'inventory spill TYPE holder changed')
          const type = currentOwner().entity.base.type
          check(
            type === 'Container' || type === 'Pc' || type === 'Npc',
            'inventory spill requires its actual inventory holder',
          )
          return type === 'Container' ? 2 : type === 'Pc' ? 15 : 16
        },
        containerFlags: () => {
          const entity = currentOwner().entity
          check(entity.base.type === 'Container' && entity.container, 'actual Container flags required')
          return entity.container.flags.has('InvenSpawnOnce') ? 0x200 : 0
        },
        generateInventory: () => {
          check(false, 'inventory spill generation requires its defining463E20 owner')
        },
        storedCount: (_id, field) => {
          fields(field, false)
          return currentOwner().inventoryIndex
        },
        arrayLength: (_id, field) => {
          fields(field, true)
          return currentOwner().entries.length
        },
        // Ownership admits reciprocal counts before mutation. Native's corrupt
        // array diagnostic is not authority to repair an arbitrary live owner.
        countMismatch: () => {
          check(false, 'inventory spill ownership count mismatch')
        },
        currentLocation: () => {
          const entity = currentOwner().entity,
            pose = draft.stationaryObjectPose(entity === options.ownership.actor ? entity.id : holderId)
          target = Object.freeze({
            mapId: pose.mapId,
            location: Object.freeze([...pose.location]) as unknown as NativeDropTarget['location'],
          })
          return pose.location
        },
        itemAt: (_id, field, index) => {
          fields(field, true)
          const row = currentOwner().entries[index]
          check(row, 'inventory spill native row no longer exists')
          return row.id
        },
        spellFlags: id => (source(id).entity.spell?.flags.has('Summoned') ? 0x4000 : 0),
        itemFlags: id => (source(id).entity.item.flags.has('NoDisplay') ? 0x10 : 0),
        forceRemove: id => {
          const before = source(id)
          check(
            before.parent === holderId && !before.destroyed && !removed.has(id) && !removalSucceeded,
            'inventory spill current parent/removal prefix changed',
          )
          if (owner === options.ownership.actor && options.ownership.hasNativeDaggerSource(id, draft)) {
            check(options.removeEquippedDagger, 'fixed dagger spill requires its equipment owner')
            sync(options.removeEquippedDagger(id, draft))
          }
          const token = forceRemove.call(options.lifecycle, id, holderId, draft, invocation)
          removed.set(id, token)
          removalSucceeded = !protectedOnly
        },
        // Admitted lifecycle removal returns a genuine reciprocal token, or
        // faults and rolls back. Its successful path is the native clear latch;
        // no global failure state is invented or shared between worlds.
        consumeRemovalFailure: () => {
          check(removalSucceeded, 'inventory spill failure read requires its actual removal')
          removalSucceeded = false
          return 0
        },
        ground: (id, point) => {
          const value = placement(id, point)
          finishDrop.call(options.ownership, id, value.token, value.target, draft)
          removed.delete(id)
        },
        fullRedrop: (id, point) => {
          const value = placement(id, point)
          redrop.call(options.groundTransfers, id, value.token, value.target, draft, invocation)
          removed.delete(id)
        },
        destroy: id => {
          source(id)
          destroy.call(options.lifecycle, id, draft, invocation)
        },
      }
      if (protectedOnly) spillOriginalInvulnerableInventory(host, holderId, mode)
      else spillOriginalInventory(host, holderId, mode)
      check(!removed.size && !removalSucceeded, 'inventory spill left unfinished native removals')
      currentOwner()
    })
  }
  drop(
    itemId: string,
    expectedHolderId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): OriginalWholeItemDropResult {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    return draft.guard(() => {
      const source = () => {
        const view = options.ownership.itemView(itemId, draft)
        check(
          view &&
            (['Food', 'Generic', 'Written', 'Armor'].includes(view.entity.base.type) ||
              options.ownership.hasNativeDaggerSource(itemId, draft)) &&
            nativeSource.call(options.ownership, itemId, draft) &&
            reviewItem.call(options.merchant, view.entity),
          'incoming item has no current genuine ordinary source',
        )
        return view
      }
      const actor = options.ownership.actor,
        original = source()
      check(
        !original.destroyed &&
          expectedHolderId === actor.sourcePath &&
          original.parent === actor.sourcePath &&
          actor.base.type === 'Pc',
        'UI drop requires its current controlled PC holding',
      )
      let removal: ForcedRemovalToken | undefined, target: Readonly<NativeDropTarget> | undefined
      return dropOriginalWholeItem(
        {
          guard: prepare => draft.guard(prepare),
          executionFlags: () => sync(options.executionFlags()),
          defer: () => {
            check(false, 'native deferred drop is unavailable in the selected local-authority profile')
          },
          parent: () => source().parent,
          invoke: request => {
            check(
              request.attachmentPoint === 5 &&
                request.attacheeId === itemId &&
                request.triggererId === actor.sourcePath &&
                request.extraObjectId === null,
              'Drop5 must retain the captured original holder',
            )
            return sync(options.invokeDrop(itemId, actor.sourcePath, draft, invocation))
          },
          checkRemove: () => {
            const current = source()
            check(
              !options.ownership.hasNativeDaggerSource(itemId, draft) || !options.ownership.isEquipped(itemId),
              'unequip the dagger before dropping it',
            )
            return originalWholeItemRemoveCheck(current.entity.item.flags.has('NoDrop') ? 0x20 : 0, current.invLocation)
          },
          objectType: id => {
            check(id === actor.sourcePath && actor.base.type === 'Pc', 'only the captured original PC type is admitted')
            return 15
          },
          // Native PC errors are presented by the caller's private rejection ACK;
          // this service neither emits public UI messages nor starts a new draft.
          removalRejected: (id, code) => {
            check(id === actor.sourcePath && Number.isInteger(code), 'private removal rejection identity changed')
          },
          currentLocation: id => {
            check(id === actor.sourcePath, 'drop LOCATION must use the original holder')
            const pose = draft.stationaryObjectPose(actor.id)
            target = Object.freeze({
              mapId: pose.mapId,
              location: Object.freeze([...pose.location]) as unknown as NativeDropTarget['location'],
            })
            return pose.location
          },
          nearbyLocation: () => {
            check(false, 'nearby random drop is a separate native caller')
            return null
          },
          forceRemove: () => {
            // Drop5 can transfer to another holder. Native466E00 resolves that
            // CURRENT parent rather than reusing the holder captured for Drop5.
            const current = source()
            if (current.parent !== null)
              removal = forceRemove.call(options.lifecycle, itemId, current.parent, draft, invocation)
          },
          fullRedrop: (id, point) => {
            check(
              id === itemId && target && target.location[0] === point[0] && target.location[1] === point[1],
              'captured drop LOCATION changed',
            )
            if (removal) redrop.call(options.groundTransfers, itemId, removal, target, draft, invocation)
            else {
              check(
                source().destroyed,
                'live parentless Drop5 continuation requires its native unheld placement lifecycle',
              )
              redropDestroyed.call(options.groundTransfers, itemId, target, draft, invocation)
            }
          },
          critterFlags: () => {
            check(false, 'PC ordinary drop does not reach NPC equipment flags')
            return 0
          },
          writeCritterFlags: () => {
            check(false, 'PC ordinary drop does not write NPC equipment flags')
          },
        },
        itemId,
        0,
      )
    })
  }
}

const spill = AuthorityWholeItemDrop.prototype.spillInventory
/** Defining-method dispatch; an instance shadow cannot substitute a raw drop. */
export function spillAuthorityOriginalInventory(
  owner: AuthorityWholeItemDrop,
  ...args: Parameters<AuthorityWholeItemDrop['spillInventory']>
): void {
  Reflect.apply(spill, owner, args)
}

const protectedSpill = AuthorityWholeItemDrop.prototype.spillInvulnerableInventory
export function spillAuthorityOriginalInvulnerableInventory(
  owner: AuthorityWholeItemDrop,
  ...args: Parameters<AuthorityWholeItemDrop['spillInvulnerableInventory']>
): void {
  Reflect.apply(protectedSpill, owner, args)
}
