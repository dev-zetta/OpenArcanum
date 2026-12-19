// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type Manager from '../../shared/entity/Manager'
import AuthorityGold, {
  readAuthorityGoldLightTemplate,
  type AuthorityGoldDecayHost,
  type AuthorityGoldGroundHost,
  type AuthorityGoldLightTemplate,
} from './AuthorityGold'
import AuthorityContainerBirths, { assertAuthorityContainerBirths } from './AuthorityContainerBirths'
import AuthorityNativeContainerInventory from './AuthorityNativeContainerInventory'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import AuthorityOriginalItemDecay from './AuthorityOriginalItemDecay'
import AuthorityDraftGroundQueries, { type AuthorityDraftGroundObject } from './AuthorityDraftGroundQueries'
import InventoryOwnership, { type ForcedRemovalToken, type NativeDropTarget } from './InventoryOwnership'
import { dropOriginalDialogueItem } from '../trade/OriginalDialogueItemDrop'
import { assertOriginalItemBirthTerrain, type OriginalItemBirthTerrain } from './OriginalItemBirthTerrain'
import { authorityMapId, authorityMaps } from './AuthorityWorldScope'
import type { AuthorityMap, ItemEntity, Position } from './AuthorityTypes'

export interface AuthorityGoldGroundTransfersOptions {
  readonly ownership: InventoryOwnership
  readonly gold: AuthorityGold
  readonly containers: AuthorityContainerBirths
  readonly inventory: AuthorityNativeContainerInventory
  readonly transfers: AuthorityWholeItemTransfer
  readonly decay: AuthorityOriginalItemDecay
  readonly queries: AuthorityDraftGroundQueries
  readonly maps: ReadonlyMap<string, AuthorityMap>
  /** Explicit host execution policy. This is not a captured DAT0062AC6C.
   * The selected local-authority host supplies zero; deferred execution is
   * refused rather than silently replaced with a local placement. */
  executionFlags(): number
  terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
  assertDraft(draft: ScriptTransactionDraft): void
}
const queryWorld = AuthorityDraftGroundQueries.prototype.assertWorld
const query = AuthorityDraftGroundQueries.prototype.query
const inventoryWorld = AuthorityNativeContainerInventory.prototype.assertWorld
const freeSlot = AuthorityNativeContainerInventory.prototype.freeSlot
const decayWorld = AuthorityOriginalItemDecay.prototype.assertWorld
const cancel = AuthorityOriginalItemDecay.prototype.cancel
const schedule = AuthorityOriginalItemDecay.prototype.schedule
const create = AuthorityContainerBirths.prototype.create
const containerSource = AuthorityContainerBirths.prototype.sourceMember
const containerActive = AuthorityContainerBirths.prototype.isActive
const ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord
const ownerState = InventoryOwnership.prototype.nativeContainerState
const itemView = InventoryOwnership.prototype.itemView
const nativeSource = InventoryOwnership.prototype.hasNativeItemSource
const captureGoldTemplate = AuthorityGold.prototype.captureLightTemplate
const reviewGold = AuthorityGold.prototype.reviewGold
const insertGold = AuthorityGold.prototype.insertNativeGold
const transferGold = AuthorityGold.prototype.transferNativeGold
const transferOrdinary = AuthorityWholeItemTransfer.prototype.transfer
const insertOrdinary = AuthorityWholeItemTransfer.prototype.insertNative
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Gold ground transfers: ${detail}`), { code: 'UNSUPPORTED_GOLD_GROUND_TRANSFER' })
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
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1]
function location(value: readonly number[]): Position {
  check(
    Array.isArray(value) && value.length === 2 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 0x7fffffff),
    'native LOCATION is outside the admitted map domain',
  )
  return Object.freeze([value[0]!, value[1]!]) as unknown as Position
}

/** Genuine host for UI Gold's 00466E50/00466EF0 branch. The pure kernel still
 * owns list/creation/transfer order. This adapter neither starts a transaction
 * nor enumerates a guessed final-state registry in place of native loaded lists.
 * UI Gold insertion and forced pile-survivor insertion retain their separate
 * native prefixes; ordinary collection uses real617F0 and its permission
 * hooks. Unsupported item families and deferral fail the shared
 * draft. Source-family admission is performed when each callback is reached. */
export default class AuthorityGoldGroundTransfers {
  readonly #options: AuthorityGoldGroundTransfersOptions
  readonly #goldTemplate: AuthorityGoldLightTemplate
  constructor(options: AuthorityGoldGroundTransfersOptions) {
    check(
      options &&
        options.ownership instanceof InventoryOwnership &&
        options.gold instanceof AuthorityGold &&
        options.gold.ownership === options.ownership &&
        options.transfers instanceof AuthorityWholeItemTransfer &&
        options.transfers.ownership === options.ownership &&
        options.inventory instanceof AuthorityNativeContainerInventory &&
        options.decay instanceof AuthorityOriginalItemDecay &&
        options.queries instanceof AuthorityDraftGroundQueries &&
        typeof options.executionFlags === 'function' &&
        typeof options.terrainAt === 'function' &&
        typeof options.assertDraft === 'function',
      'genuine same-world Gold, Container, inventory, transfer, query and decay services required',
    )
    this.#options = Object.freeze({ ...options })
    this.#goldTemplate = captureGoldTemplate.call(options.gold)
    this.#live()
  }
  #live(): AuthorityGoldGroundTransfersOptions {
    const options = this.#options
    check(
      options.gold.ownership === options.ownership && options.transfers.ownership === options.ownership,
      'item ownership service was superseded',
    )
    assertAuthorityContainerBirths(options.containers, options.ownership)
    inventoryWorld.call(options.inventory, options.ownership, options.containers)
    queryWorld.call(options.queries, options.ownership)
    decayWorld.call(options.decay, options.ownership)
    readAuthorityGoldLightTemplate(
      this.#goldTemplate,
      options.gold,
      options.ownership.bindingMap.entityManager as unknown as Manager,
    )
    return options
  }
  #within<T>(draft: ScriptTransactionDraft, action: (options: AuthorityGoldGroundTransfersOptions) => T): T {
    const options = this.#live()
    check(sync(options.assertDraft(draft)) === undefined, 'draft authentication returned a result')
    return draft.guard(() => action(options))
  }
  assertWorld(ownership: InventoryOwnership): void {
    check(this.#live().ownership === ownership, 'ground transfers belong to another inventory world')
  }
  #map(mapId: string, expected?: AuthorityMap): AuthorityMap {
    const { ownership, maps } = this.#live(),
      map = maps.get(mapId)
    check(
      map &&
        authorityMapId(map) === mapId &&
        authorityMaps(ownership.bindingMap).includes(map) &&
        (!expected || map === expected) &&
        map.entityManager === ownership.bindingMap.entityManager,
      'canonical ground map changed',
    )
    return map
  }
  #terrain(mapId: string, point: Position, map: AuthorityMap): void {
    this.#map(mapId, map)
    const terrain = sync(this.#options.terrainAt(mapId, point))
    assertOriginalItemBirthTerrain(terrain)
    check(
      terrain.mapId === mapId && same(terrain.location, point),
      'native terrain witness differs from the reached LOCATION',
    )
    this.#map(mapId, map)
  }
  decayHost(draft: ScriptTransactionDraft): AuthorityGoldDecayHost {
    this.#within(draft, () => {})
    return Object.freeze({
      cancelDecay: (id: string) => {
        this.#within(draft, options => {
          cancel.call(options.decay, id, draft)
        })
      },
      scheduleDecay: (id: string, delayMs: number) => {
        this.#within(draft, options => {
          schedule.call(options.decay, id, delayMs, draft)
        })
      },
    })
  }
  groundHost(
    mapId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): AuthorityGoldGroundHost {
    return this.#groundHost(mapId, draft, invocation)
  }
  /** Complete466E50 after463540's survivor466E00. The token is consumed by
   * whichever native66640/4415C0 continuation the real loaded queries select;
   * never pre-drop it, including when pile Destroy2 vetoes destruction. */
  redropRemovedItem(
    itemId: string,
    removal: ForcedRemovalToken,
    target: Readonly<NativeDropTarget>,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    this.#within(draft, options => {
      check(removal.itemId === itemId, 'removed survivor identity changed')
      const mapId = target.mapId,
        point = location(target.location),
        map = this.#map(mapId)
      this.#terrain(mapId, point, map)
      const host = this.#groundHost(mapId, draft, invocation, { itemId, token: removal })
      dropOriginalDialogueItem(
        {
          ...host,
          guard: prepare => draft.guard(prepare),
          ground: (id, value) => {
            check(id === itemId, 'removed survivor continuation changed')
            options.ownership.finishDrop(id, removal, { mapId, location: location(value) }, draft)
          },
        },
        itemId,
        point,
      )
    })
  }
  /** A Drop5 hook can destroy its item before466E00 finds a parent. Reached
   * 4415C0 then returns without writes. Still run the full query/decay driver;
   * a reached destroyed direct-insert branch remains explicitly unsupported. */
  redropDestroyedOrdinaryItem(
    itemId: string,
    target: Readonly<NativeDropTarget>,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    this.#within(draft, options => {
      const view = itemView.call(options.ownership, itemId, draft)
      check(
        view &&
          view.destroyed &&
          nativeSource.call(options.ownership, itemId, draft) &&
          (['Food', 'Generic', 'Written', 'Armor'].includes(view.entity.base.type) ||
            options.ownership.hasNativeDaggerSource(itemId, draft)),
        'destroyed ordinary source required',
      )
      const mapId = target.mapId,
        point = location(target.location),
        map = this.#map(mapId)
      this.#terrain(mapId, point, map)
      const host = this.#groundHost(mapId, draft, invocation, { itemId })
      dropOriginalDialogueItem(
        {
          ...host,
          guard: prepare => draft.guard(prepare),
          ground: id => {
            check(id === itemId && options.ownership.isDestroyed(id, draft), 'destroyed drop continuation changed')
          },
        },
        itemId,
        point,
      )
    })
  }
  #groundHost(
    mapId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
    removal?: Readonly<{ itemId: string; token?: ForcedRemovalToken }>,
  ): AuthorityGoldGroundHost {
    const map = this.#within(draft, () => this.#map(mapId)),
      listedContainers = new Map<string, AuthorityDraftGroundObject>(),
      listedItems = new Map<string, AuthorityDraftGroundObject>(),
      created = new Set<string>(),
      decay = this.decayHost(draft)
    const within = <T>(action: (options: AuthorityGoldGroundTransfersOptions) => T): T =>
      this.#within(draft, options => {
        this.#map(mapId, map)
        return action(options)
      })
    const sourceRow = (row: AuthorityDraftGroundObject, type: 'Container' | 'item') => {
      check(
        row.entity &&
          row.entity.sourcePath === row.id &&
          row.entity.map === map &&
          row.entity.base.prototype === row.prototypeId &&
          (type !== 'Container' || (row.typeId === 2 && row.entity.base.type === 'Container')),
        'native query handle has no current same-world execution allocation',
      )
      return row.entity
    }
    const container = (id: string) => {
      const options = this.#options,
        row = listedContainers.get(id),
        record = ownerRecord.call(options.ownership, id, draft),
        state = ownerState.call(options.ownership, id, draft)
      check(
        (row || created.has(id)) &&
          record &&
          record.entity.base.type === 'Container' &&
          record.entity.base.prototype === 3043 &&
          record.entity.sourcePath === id &&
          record.entity.map === map &&
          state &&
          !state.destroyed &&
          (!row || sourceRow(row, 'Container') === record.entity),
        'junk-pile recipient has no current genuine owner allocation',
      )
      const member = containerSource.call(options.containers, record.entity)
      // The source witness authenticates the retained allocation. A rewind may
      // leave it inactive until this draft replays its birth; activation must
      // come from the draft's genuine factory state, not the live birth map.
      check(
        member &&
          containerActive.call(options.containers, id, draft) === true &&
          member.declaration.id === id &&
          member.declaration.basicPrototypeId === 3023 &&
          member.declaration.prototypeId === 3043,
        'junk-pile recipient has no current basic3023 source',
      )
      member.assertCurrent()
      // Native reads the current recipient LOCATION after earlier collection
      // hooks. Mixed uncommitted travel is not a supported placement branch.
      const pose = draft.stationaryObjectPose(id)
      check(
        pose.mapId === mapId && same(pose.location, [record.entity.base.location.x, record.entity.base.location.y]),
        'junk-pile recipient has pending placement',
      )
      return record.entity
    }
    const readList = (point: readonly number[], mask: 4 | 0x7fe0, retained: Map<string, AuthorityDraftGroundObject>) =>
      within(options => {
        const target = location(point)
        this.#terrain(mapId, target, map)
        const rows = query.call(options.queries, mapId, target, mask, draft),
          ids: string[] = []
        retained.clear()
        for (const row of rows) {
          check(!retained.has(row.id), 'native query returned ambiguous object identities')
          retained.set(row.id, row)
          ids.push(row.id)
        }
        return Object.freeze(ids)
      })
    const host: AuthorityGoldGroundHost = {
      mapId,
      executionFlags: () =>
        within(options => {
          const value = sync(options.executionFlags())
          check(
            Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
            'execution flags are not a DWORD',
          )
          return value
        }),
      defer: () => {
        within(() => {
          check(false, 'deferred native item drop is unavailable in the selected authority profile')
        })
      },
      queryContainers: (point, mask) => {
        check(mask === 4, 'unreviewed Container query mask')
        return readList(point, mask, listedContainers)
      },
      basicPrototype: id =>
        within(() => {
          const row = listedContainers.get(id)
          check(
            row && row.typeId === 2 && Number.isInteger(row.prototypeId) && row.prototypeId >= 20,
            'Container handle was not returned by the native type4 query',
          )
          // Metadata retains its genuine source row identity. It may be skipped,
          // but can never become an executable basic3023 pile by this read.
          if (row.entity) sourceRow(row, 'Container')
          if (row.prototypeId === 3043) container(id)
          return row.prototypeId - 20
        }),
      freeSlot: (itemId, id) =>
        within(options => {
          container(id)
          return freeSlot.call(options.inventory, itemId, id, draft)
        }),
      directInsert: (itemId, id, cell) =>
        within(options => {
          container(id)
          const item = itemView.call(options.ownership, itemId, draft)
          check(
            item && !item.destroyed && (!removal || removal.itemId === itemId),
            'direct junk-pile incoming allocation changed',
          )
          if (item.entity.base.type === 'Gold') {
            check(
              item.entity.base.prototype === 9076 && reviewGold.call(options.gold, item.entity),
              'direct junk-pile Gold source is unsupported',
            )
            insertGold.call(options.gold, itemId, id, cell, draft, invocation, removal?.token)
          } else {
            check(removal, 'UI Gold drop cannot directly insert another item family')
            insertOrdinary.call(options.transfers, itemId, id, cell, draft, invocation, removal.token)
          }
        }),
      groundItems: (point, mask) => {
        check(mask === 0x7fe0, 'unreviewed native item query mask')
        return readList(point, mask, listedItems)
      },
      create: (basic, point) =>
        within(options => {
          check(basic === 3023, 'unreviewed junk-pile prototype')
          const target = location(point)
          this.#terrain(mapId, target, map)
          const id = create.call(options.containers, basic, mapId, target, draft)
          created.add(id)
          const entity = container(id)
          check(
            same([entity.base.location.x, entity.base.location.y], target),
            'created junk pile differs from native LOCATION',
          )
          return Object.freeze({ result: 1, id })
        }),
      transfer: (itemId, recipientId) =>
        within(options => {
          container(recipientId)
          const row = listedItems.get(itemId)
          check(row, 'collection item was not returned by the native item query')
          const entity = sourceRow(row, 'item') as ItemEntity,
            item = itemView.call(options.ownership, itemId, draft)
          check(
            item && item.entity === entity && !item.destroyed && item.map === map,
            'collection item has no current genuine candidate allocation',
          )
          if (entity.base.type === 'Gold') {
            check(
              entity.base.prototype === 9076 && reviewGold.call(options.gold, entity),
              'collection Gold source is unsupported',
            )
            transferGold.call(options.gold, itemId, recipientId, draft, invocation, decay)
          } else transferOrdinary.call(options.transfers, itemId, recipientId, draft, invocation)
          // 617F0 is a void wrapper: an ordinary permission veto is ignored.
        }),
      cancelDecay: decay.cancelDecay,
      scheduleDecay: decay.scheduleDecay,
    }
    return Object.freeze(host)
  }
}
