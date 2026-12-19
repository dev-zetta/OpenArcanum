// SPDX-License-Identifier: GPL-3.0-or-later
import { isDeepStrictEqual } from 'node:util'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import OriginalStockRefresh, {
  type OriginalStockRefreshHost,
  type OriginalStockLocation,
} from '../trade/OriginalStockRefresh'
import AuthorityGold from './AuthorityGold'
import AuthorityItemBirths from './AuthorityItemBirths'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import InventoryOwnership, { type ForcedRemovalToken } from './InventoryOwnership'
import OriginalMerchantInventoryHost from './OriginalMerchantInventoryHost'
import {
  assertOriginalMerchantInventoryContent,
  type OriginalMerchantInventoryContent,
} from './OriginalMerchantInventoryContent'
import {
  assertOriginalInventoryRecipeContent,
  originalInventoryRecipe,
  type OriginalInventoryRecipeContent,
} from './OriginalInventoryRecipeContent'
import {
  assertOriginalItemBirthTerrain,
  originalItemBirthBaseFlags,
  type OriginalItemBirthTerrain,
} from './OriginalItemBirthTerrain'
import { authorityMapId } from './AuthorityWorldScope'
import { position, type AuthorityEntity, type ItemEntity, type Position } from './AuthorityTypes'

export interface AuthorityOriginalStockGenerationOptions {
  readonly content: OriginalMerchantInventoryContent
  readonly catalog: OriginalInventoryRecipeContent
  readonly host: OriginalMerchantInventoryHost
  readonly ownership: InventoryOwnership
  readonly gold: AuthorityGold
  readonly itemBirths: AuthorityItemBirths
  readonly lifecycle: AuthorityItemLifecycle
  readonly nativeTransfers: AuthorityWholeItemTransfer
  terrainAt(mapId: string, location: Position): OriginalItemBirthTerrain
}
interface Context {
  readonly invocation: Readonly<ScriptInvocation>
  readonly removed: Map<string, ForcedRemovalToken>
}
const containerFlagNames =
  'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky InvenSpawnOnce InvenSpawnIndependent'.split(
    ' ',
  )
function fail(detail: string): never {
  throw Object.assign(new Error(`Original stock generation adapter: ${detail}`), {
    code: 'UNSUPPORTED_ORIGINAL_STOCK_GENERATION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function synchronous<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('source capability must finish synchronously')
  }
  return value
}
/** Direct generation for the exact captured Gaylin source5 Container. This
 * adapter owns no clock, due event, viewport/vicinity, NPC equipment or
 * SpawnOnce policy. Admission requires the separately verified dry terrain,
 * prototype, empty-hook and native creation gates of this source profile. */
export default class AuthorityOriginalStockGeneration {
  readonly stockId: string
  private readonly stock: AuthorityEntity
  private readonly mapId: string
  private readonly terrain: OriginalItemBirthTerrain
  private readonly flags: number
  private readonly kernel: OriginalStockRefresh
  private readonly contexts = new WeakMap<ScriptTransactionDraft, Context>()
  private readonly enlisted = new WeakSet<ScriptTransactionDraft>()
  assertBindings(content: OriginalMerchantInventoryContent, ownership: InventoryOwnership): void {
    check(
      this.options.content === content && this.options.ownership === ownership,
      'generation belongs to another source/ownership world',
    )
    this.assertStock(this.stockId)
  }
  constructor(private readonly options: AuthorityOriginalStockGenerationOptions) {
    assertOriginalMerchantInventoryContent(options.content)
    assertOriginalInventoryRecipeContent(options.catalog)
    check(
      Object.getPrototypeOf(options.host) === OriginalMerchantInventoryHost.prototype &&
        options.host.reviewStockContainer === OriginalMerchantInventoryHost.prototype.reviewStockContainer &&
        Object.getPrototypeOf(options.ownership) === InventoryOwnership.prototype &&
        Object.getPrototypeOf(options.gold) === AuthorityGold.prototype &&
        Object.getPrototypeOf(options.itemBirths) === AuthorityItemBirths.prototype &&
        Object.getPrototypeOf(options.lifecycle) === AuthorityItemLifecycle.prototype &&
        Object.getPrototypeOf(options.nativeTransfers) === AuthorityWholeItemTransfer.prototype &&
        options.gold.ownership === options.ownership &&
        options.lifecycle.ownership === options.ownership &&
        options.nativeTransfers.ownership === options.ownership &&
        typeof options.terrainAt === 'function',
      'exact bound authoritative services are required',
    )
    options.itemBirths.assertBindings(options.ownership, options.gold.transactions, options.catalog)
    check(
      options.content.stockRecipe === 5 && originalInventoryRecipe(options.catalog, 5).id === 5,
      'captured recipe5 closure differs',
    )
    this.stockId = options.content.stockId
    const owner = options.ownership.owners.get(this.stockId)
    check(
      owner &&
        owner.entity.base.type === 'Container' &&
        owner.entity.container &&
        owner.inventorySource === 5 &&
        synchronous(options.host.reviewStockContainer(owner.entity)) === true,
      'exact captured stock Container is required',
    )
    this.stock = owner.entity
    const mapId = authorityMapId(this.stock.map)
    check(typeof mapId === 'string', 'captured stock map identity is unavailable')
    this.mapId = mapId
    const source = options.content.stockRaw.Container as Record<string, unknown>,
      flags = source.flags
    check(
      Array.isArray(flags) && flags.every(flag => typeof flag === 'string' && containerFlagNames.includes(flag)),
      'unresolved native Container flags',
    )
    this.flags = flags.reduce((word: number, flag: string) => word | (1 << containerFlagNames.indexOf(flag)), 0) >>> 0
    check((this.flags & 0x200) === 0, 'SpawnOnce stock is outside this source profile')
    this.terrain = this.readTerrain()
    for (const template of options.catalog.templates)
      check(
        !originalItemBirthBaseFlags(template.sourceRaw.Base!.flags as readonly string[], this.terrain).includes(
          'Wading',
        ),
        'wet prototype creation is outside the dry stock closure',
      )
    this.options = Object.freeze({ ...options })
    options = this.options
    const reject = (): never => fail('due, NPC, SpawnOnce, client and editor capabilities are not admitted')
    const host: OriginalStockRefreshHost = {
      multiplayer: 'singleplayer',
      editor: false,
      holderType: id => {
        this.assertStock(id)
        return 'Container'
      },
      inventorySource: id => {
        this.assertStock(id)
        return 5
      },
      containerFlags: id => {
        this.assertStock(id)
        return this.flags
      },
      location: id => {
        this.assertStock(id)
        const [x, y] = position(this.stock)
        return { mapId: this.mapId, x, y }
      },
      inventory: (id, draft) => {
        this.assertStock(id)
        return options.ownership.ownedEntries(id, draft).map(entry => {
          const entity = this.item(entry.id, draft)
          check(options.ownership.itemView(entry.id, draft)!.parent === id, 'stock candidate list is not reciprocal')
          return Object.freeze({ id: entry.id, persistent: entity.item.flags.has('Persistent') })
        })
      },
      forceRemove: (id, holder, draft) => {
        this.assertStock(holder)
        this.item(id, draft)
        const context = this.context(draft)
        check(!context.removed.has(id), 'duplicate reset removal')
        context.removed.set(id, options.lifecycle.forceRemove(id, holder, draft, context.invocation))
      },
      drop: (id, location, draft) => {
        const context = this.context(draft),
          token = context.removed.get(id)
        check(token, 'reset drop has no exact removal continuation')
        this.assertLocation(location)
        options.ownership.finishDrop(id, token, { mapId: location.mapId, location: [location.x, location.y] }, draft)
        context.removed.delete(id)
      },
      destroy: (id, draft) => {
        this.context(draft)
        options.lifecycle.destroy(id, draft, this.context(draft).invocation)
      },
      recipe: id => {
        this.assertStock(this.stockId)
        check(id === 5, 'recipe outside exact source5 closure')
        return originalInventoryRecipe(options.catalog, id)
      },
      grantGold: (id, amount, draft) => {
        this.assertStock(id)
        options.gold.adjust(id, amount, draft, this.context(draft).invocation)
      },
      createBasicPrototype: (basic, location, draft) => {
        this.assertLocation(location)
        this.context(draft)
        const id = options.itemBirths.create(basic, location.mapId, [location.x, location.y], draft),
          entity = this.item(id, draft),
          member = options.itemBirths.sourceMember(entity)
        check(
          member &&
            options.itemBirths.isActive(id, draft) === true &&
            member.declaration.contentIdentity === options.catalog.identity &&
            member.declaration.basicPrototypeId === basic &&
            member.declaration.terrainIdentity === this.terrain.identity,
          'created item lacks the exact source/terrain lineage',
        )
        member.assertCurrent()
        return id
      },
      transfer: (id, holder, draft) => {
        this.assertStock(holder)
        this.item(id, draft)
        return options.nativeTransfers.transfer(id, holder, draft, this.context(draft).invocation).ok
      },
      visibility: { profile: 'original-item-viewport-v1', objectRect8: reject, itemViewport: reject },
      isDead: reject,
      pcAncestor: reject,
      nearbyNpcsOrdered: reject,
      substituteInventory: reject,
      spawnOnceSeed: reject,
      clearInventorySource: reject,
      setContainerFlags: reject,
      bestEquipment: reject,
      requestHostRefresh: reject,
    }
    this.kernel = new OriginalStockRefresh(host)
    this.assertStock(this.stockId)
  }
  private readTerrain(): OriginalItemBirthTerrain {
    const mapId = this.mapId,
      location = position(this.stock),
      value = synchronous(this.options.terrainAt(mapId, location))
    assertOriginalItemBirthTerrain(value)
    check(
      value.mapId === mapId &&
        isDeepStrictEqual(value.location, location) &&
        !value.wading &&
        (value.metadata & 2) === 0,
      'stock tile requires byte-backed dry terrain',
    )
    return value
  }
  private assertStock(id: string): void {
    for (const [service, prototype, names] of [
      [this.options.host, OriginalMerchantInventoryHost.prototype, ['reviewStockContainer', 'reviewNativeItem']],
      [this.options.gold, AuthorityGold.prototype, ['adjust', 'reviewGold']],
      [
        this.options.itemBirths,
        AuthorityItemBirths.prototype,
        ['assertBindings', 'create', 'sourceMember', 'isActive'],
      ],
      [this.options.lifecycle, AuthorityItemLifecycle.prototype, ['forceRemove', 'destroy']],
      [this.options.nativeTransfers, AuthorityWholeItemTransfer.prototype, ['transfer']],
      [this.options.ownership, InventoryOwnership.prototype, ['itemView', 'ownedEntries', 'finishDrop']],
    ] as const)
      check(
        Object.getPrototypeOf(service) === prototype &&
          names.every(name => Reflect.get(service, name) === Reflect.get(prototype, name)),
        'authoritative source service was superseded',
      )
    check(
      id === this.stockId &&
        this.options.ownership.owners.get(id)?.entity === this.stock &&
        synchronous(this.options.host.reviewStockContainer(this.stock)) === true,
      'stock source allocation changed',
    )
    this.options.itemBirths.assertBindings(this.options.ownership, this.options.gold.transactions, this.options.catalog)
    check(this.readTerrain().identity === this.terrain.identity, 'captured stock terrain identity changed')
  }
  private assertLocation(location: OriginalStockLocation): void {
    this.assertStock(this.stockId)
    check(
      location.mapId === authorityMapId(this.stock.map) &&
        isDeepStrictEqual([location.x, location.y], position(this.stock)),
      'generation location left the captured stock tile',
    )
  }
  private context(draft: ScriptTransactionDraft): Context {
    const value = this.contexts.get(draft)
    check(value, 'callback has no direct generation draft')
    return value
  }
  private item(id: string, draft: ScriptTransactionDraft): ItemEntity {
    const view = this.options.ownership.itemView(id, draft)
    check(
      view &&
        !view.destroyed &&
        !view.entity.base.flags.has('Wading') &&
        (view.entity.base.type === 'Gold'
          ? this.options.gold.reviewGold(view.entity)
          : this.options.host.reviewNativeItem(view.entity)),
      'item is outside the exact dry source lifecycle',
    )
    return view.entity
  }
  private within(draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>, action: () => void): void {
    draft.guard(() => {
      this.assertStock(this.stockId)
      check(!this.contexts.has(draft), 'reentrant direct generation is outside the empty-hook profile')
      check(
        invocation &&
          typeof invocation.scriptId === 'string' &&
          typeof invocation.playerId === 'string' &&
          typeof invocation.triggererId === 'string',
        'missing caller invocation',
      )
      const context: Context = { invocation: Object.freeze({ ...invocation }), removed: new Map() }
      if (!this.enlisted.has(draft)) {
        this.enlisted.add(draft)
        draft.enlist({
          apply: () => this.assertStock(this.stockId),
          rollback() {},
          preflightRollback: () => this.assertStock(this.stockId),
        })
      }
      this.contexts.set(draft, context)
      try {
        action()
        check(context.removed.size === 0, 'unfinished reset removal continuation')
        this.assertStock(this.stockId)
      } finally {
        this.contexts.delete(draft)
      }
    })
  }
  generate(draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    this.within(draft, invocation, () => this.kernel.generate(this.stockId, draft))
  }
  reset(preservePersistent: boolean, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    this.within(draft, invocation, () => this.kernel.reset(this.stockId, preservePersistent, draft))
  }
}
