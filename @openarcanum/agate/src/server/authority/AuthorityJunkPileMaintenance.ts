// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { maintainOriginalJunkPile } from '../trade/OriginalJunkPileMaintenance'
import InventoryOwnership, { type ForcedRemovalToken, type NativeDropTarget } from './InventoryOwnership'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from './AuthorityContainerBirths'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityOriginalItemDecay from './AuthorityOriginalItemDecay'
import AuthorityGoldGroundTransfers from './AuthorityGoldGroundTransfers'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

interface SingletonRedrop {
  readonly pileId: string
  readonly itemId: string
  readonly entity: AuthorityEntity
  readonly map: AuthorityMap
  readonly location: readonly [number, number]
}

export interface AuthorityJunkPileMaintenanceOptions {
  readonly ownership: InventoryOwnership
  readonly containers: AuthorityContainerBirths
  readonly lifecycle: AuthorityItemLifecycle
  readonly decay: AuthorityOriginalItemDecay
  /** Optional only for worlds without loaded native ground queries. Reaching
   * singleton redrop in such a world faults the enclosing transaction. */
  readonly groundTransfers?: AuthorityGoldGroundTransfers
  executionFlags(): number
  assertDraft(draft: ScriptTransactionDraft): void
  /** Current Destroy2 attachment, with the pile as attachee and triggerer. */
  invokeDestroyHook(pileId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): boolean
}
const decayWorld = AuthorityOriginalItemDecay.prototype.assertWorld
const processingEnabled = AuthorityOriginalItemDecay.prototype.processingEnabled
const groundWorld = AuthorityGoldGroundTransfers.prototype.assertWorld
const redrop = AuthorityGoldGroundTransfers.prototype.redropRemovedItem
const forceRemove = AuthorityItemLifecycle.prototype.forceRemove
function check(value: unknown, detail: string): asserts value {
  if (!value) throw Object.assign(new Error(`Junk-pile maintenance: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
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

/** Native467860's enabled Container callback and463540. The draft-wide latch
 * spans survivor Remove28, pile Destroy2 and the FULL466E50 redrop, including
 * callbacks on other piles. Every physical effect stays in the caller's draft. */
export default class AuthorityJunkPileMaintenance {
  readonly #options: AuthorityJunkPileMaintenanceOptions
  readonly #active = new WeakSet<ScriptTransactionDraft>()
  readonly #redrops = new WeakMap<ScriptTransactionDraft, Map<string, SingletonRedrop>>()
  constructor(options: AuthorityJunkPileMaintenanceOptions) {
    check(
      options &&
        options.ownership instanceof InventoryOwnership &&
        options.lifecycle instanceof AuthorityItemLifecycle &&
        options.lifecycle.ownership === options.ownership &&
        options.decay instanceof AuthorityOriginalItemDecay &&
        (!options.groundTransfers || options.groundTransfers instanceof AuthorityGoldGroundTransfers) &&
        ['executionFlags', 'assertDraft', 'invokeDestroyHook'].every(
          key => typeof Reflect.get(options, key) === 'function',
        ),
      'genuine same-world ownership, lifecycle, decay and execution capabilities required',
    )
    this.#options = Object.freeze({ ...options })
    this.#live()
  }
  #live(): AuthorityJunkPileMaintenanceOptions {
    const options = this.#options
    check(options.lifecycle.ownership === options.ownership, 'item lifecycle changed worlds')
    assertAuthorityContainerBirths(options.containers, options.ownership)
    decayWorld.call(options.decay, options.ownership)
    if (options.groundTransfers) groundWorld.call(options.groundTransfers, options.ownership)
    return options
  }
  assertBindings(ownership: InventoryOwnership, lifecycle: AuthorityItemLifecycle): void {
    const options = this.#live()
    check(options.ownership === ownership && options.lifecycle === lifecycle, 'foreign Take All services')
  }
  /** Identity of the latest actual full466E50 completion in this draft, even
   * if later hooks changed the item. Capturing it grants no pickup permission. */
  singletonRedropStamp(pileId: string, itemId: string, draft: ScriptTransactionDraft): object | null {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    const row = this.#redrops.get(draft)?.get(itemId)
    return row?.pileId === pileId ? row : null
  }
  /** A batch may follow only a NEW genuine singleton redrop, still at that
   * exact ground pose and allocation. A Destroyed pile flag alone is no grant. */
  assertBatchSurvivor(
    pileId: string,
    itemId: string,
    entity: AuthorityEntity,
    previous: object | null,
    draft: ScriptTransactionDraft,
  ): void {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    const row = this.#redrops.get(draft)?.get(itemId),
      current = options.ownership.itemView(itemId, draft)
    check(
      row &&
        row !== previous &&
        row.pileId === pileId &&
        row.entity === entity &&
        current?.entity === entity &&
        !current.destroyed &&
        current.parent === null &&
        !current.projectedInventory &&
        current.map === row.map &&
        current.location[0] === row.location[0] &&
        current.location[1] === row.location[1],
      'Take All survivor has no current same-draft singleton redrop',
    )
    const pose = draft.stationaryObjectPose(itemId)
    check(
      pose.mapId === row.map.id && pose.location[0] === row.location[0] && pose.location[1] === row.location[1],
      'Take All survivor moved after singleton redrop',
    )
  }
  maintain(pileId: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    draft.guard(() => {
      // These are467860's caller gates, separate from463540's recursion and
      // native network gate. Decay owns the saved process-count/editor policy.
      if (!processingEnabled.call(options.decay, draft)) return
      const owner = options.ownership.inventoryOwnerRecord(pileId, draft)
      if (!owner || owner.entity.base.prototype !== 3043) return
      const source = () => {
        const member = options.containers.sourceMember(owner.entity)
        check(
          member &&
            member.active &&
            member.declaration.id === pileId &&
            member.declaration.basicPrototypeId === 3023 &&
            member.declaration.prototypeId === 3043 &&
            options.containers.reviewContainer(owner.entity) &&
            options.ownership.nativeContainerState(pileId, draft),
          'pile has no genuine current basic3023 owner',
        )
        member.assertCurrent()
      }
      let removal: ForcedRemovalToken | undefined, target: Readonly<NativeDropTarget> | undefined
      maintainOriginalJunkPile(
        {
          guard: prepare => draft.guard(prepare),
          maintenanceActive: () => this.#active.has(draft),
          setMaintenanceActive: value => {
            if (value) this.#active.add(draft)
            else this.#active.delete(draft)
          },
          executionFlags: () => sync(options.executionFlags()),
          networkMaintenanceCheck: () => {
            check(false, 'native network maintenance is unavailable in the selected authority profile')
            return 0
          },
          basicPrototype: () => {
            source()
            return 3023
          },
          storedInventoryCount: () => {
            source()
            const view = options.ownership.inventoryOwnerView(pileId, draft)
            check(
              view.inventoryIndex === view.entries.length,
              'stored pile inventory count differs from its retained list',
            )
            return view.inventoryIndex
          },
          orderedInventoryItem: (_id, index) => {
            const entries = options.ownership.inventoryOwnerView(pileId, draft).entries
            check(index === 0 && entries.length === 1, 'singleton inventory changed before survivor selection')
            return entries[0]!.id
          },
          forceRemove: itemId => {
            removal = forceRemove.call(options.lifecycle, itemId, pileId, draft, invocation)
          },
          currentLocation: () => {
            // Remove28 can move the pile. Read after that notification; refuse
            // unsupported pending travel instead of using a stale entity pose.
            source()
            const pose = draft.stationaryObjectPose(pileId)
            target = Object.freeze({
              mapId: pose.mapId,
              location: Object.freeze([...pose.location]) as unknown as NativeDropTarget['location'],
            })
            return pose.location
          },
          destroy: () => {
            source()
            // High43CCA0 returns before Destroy2 for an already-Destroyed pile.
            if (options.ownership.nativeContainerState(pileId, draft)!.destroyed) return
            const allowed = sync(options.invokeDestroyHook(pileId, draft, invocation))
            check(typeof allowed === 'boolean', 'Destroy2 must return a synchronous default decision')
            if (allowed && !options.ownership.nativeContainerState(pileId, draft)!.destroyed)
              options.ownership.stageOwnerDestruction(pileId, draft)
          },
          fullRedrop: (itemId, point) => {
            check(
              options.groundTransfers &&
                removal &&
                removal.itemId === itemId &&
                target &&
                target.location[0] === point[0] &&
                target.location[1] === point[1],
              'singleton redrop requires genuine removal and loaded ground services',
            )
            this.#redrops.get(draft)?.delete(itemId)
            redrop.call(options.groundTransfers, itemId, removal, target, draft, invocation)
            const current = options.ownership.itemView(itemId, draft)
            // Hooks can retain/consume/reparent the survivor. Those outcomes are
            // valid redrops, but do not grant this owned batch a ground pickup.
            if (
              current &&
              !current.destroyed &&
              current.parent === null &&
              !current.projectedInventory &&
              current.map.id === target.mapId &&
              current.location[0] === target.location[0] &&
              current.location[1] === target.location[1]
            ) {
              let rows = this.#redrops.get(draft)
              if (!rows) {
                rows = new Map()
                this.#redrops.set(draft, rows)
              }
              rows.set(
                itemId,
                Object.freeze({
                  pileId,
                  itemId,
                  entity: current.entity,
                  map: current.map,
                  location: Object.freeze([...current.location]) as readonly [number, number],
                }),
              )
            }
          },
        },
        pileId,
      )
    })
  }
}

const bindings = AuthorityJunkPileMaintenance.prototype.assertBindings,
  stamp = AuthorityJunkPileMaintenance.prototype.singletonRedropStamp,
  survivor = AuthorityJunkPileMaintenance.prototype.assertBatchSurvivor
export function assertAuthorityJunkPileBatchBindings(
  owner: AuthorityJunkPileMaintenance,
  ownership: InventoryOwnership,
  lifecycle: AuthorityItemLifecycle,
): void {
  bindings.call(owner, ownership, lifecycle)
}
export function captureAuthorityJunkPileRedrop(
  owner: AuthorityJunkPileMaintenance,
  pileId: string,
  itemId: string,
  draft: ScriptTransactionDraft,
): object | null {
  return stamp.call(owner, pileId, itemId, draft)
}
export function assertAuthorityJunkPileBatchSurvivor(
  owner: AuthorityJunkPileMaintenance,
  pileId: string,
  itemId: string,
  entity: AuthorityEntity,
  previous: object | null,
  draft: ScriptTransactionDraft,
): void {
  survivor.call(owner, pileId, itemId, entity, previous, draft)
}
