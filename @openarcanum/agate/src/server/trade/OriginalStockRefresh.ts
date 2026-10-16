// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalInventorySourceRecipe } from '@openarcanum/original-formats'
import type { ScriptHostEvent, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'

export type OriginalStockHolderType = 'Container' | 'Npc' | 'Pc' | 'Other' | null
export interface OriginalStockRectangle { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
export interface OriginalStockLocation { readonly mapId: string; readonly x: number; readonly y: number }
export interface OriginalStockItem { readonly id: string; readonly persistent: boolean }

/** Every capability observes this same draft. Writes stage real authoritative
 * objects, attachments, lists, cached handles and publication participants;
 * none may commit independently. The service supplies no geometry, prototype,
 * transfer, lifecycle or equipment fallback. */
export interface OriginalStockRefreshHost {
  readonly multiplayer: 'singleplayer' | 'host' | 'client'
  readonly editor: boolean
  holderType(id: string, draft: ScriptTransactionDraft): OriginalStockHolderType
  inventorySource(id: string, draft: ScriptTransactionDraft): number
  /** Native32-bit word; signed or unsigned JS representations are accepted. */
  containerFlags(id: string, draft: ScriptTransactionDraft): number
  isDead(id: string, draft: ScriptTransactionDraft): boolean
  pcAncestor(id: string, draft: ScriptTransactionDraft): string | null
  /** Original RECT8: current ART frame/offset/scale, viewport clipping and
   * current-target union, not a tile or modern client camera AABB. */
  objectRect8(id: string, draft: ScriptTransactionDraft): OriginalStockRectangle
  itemViewport(draft: ScriptTransactionDraft): OriginalStockRectangle
  /** Original00440FF0/00440B40 sector-row/find-list encounter order and filters.
   * No distance or ID sorting; no death/leader/substitute filtering here. */
  nearbyNpcsOrdered(id: string, draft: ScriptTransactionDraft): readonly string[]
  /** Original0045F650 accessor: NPC, no immediate leader, nonnull substitute,
   * native Chebyshev tile distance<=20. Raw npc_substitute_inventory is insufficient. */
  substituteInventory(npcId: string, draft: ScriptTransactionDraft): string | null
  location(id: string, draft: ScriptTransactionDraft): OriginalStockLocation
  inventory(id: string, draft: ScriptTransactionDraft): readonly OriginalStockItem[]
  /** Force remove from the captured holder, bypassing NoDrop/Transfer32/Get4.
   * Compact the native list/cache and perform NPC CheckWield then RemoveItem28.
   * Remove28 is a notification, not a veto. */
  forceRemove(itemId: string, holderId: string, draft: ScriptTransactionDraft): void
  /** Clear Inventory, zero offsets and drop at the captured reset location.
   * Native overlap is permitted; a subsequent Destroy2 veto leaves this real
   * item alive on the ground. Skip an already-destroyed item, as004415C0 does.
   * Do not create a tombstone at removal time. */
  drop(itemId: string, location: OriginalStockLocation, draft: ScriptTransactionDraft): void
  /** Normal high-level Destroy2 veto, re-resolving any current parent after the
   * hook; preserve retained identity even when destruction succeeds. */
  destroy(itemId: string, draft: ScriptTransactionDraft): void
  recipe(sourceId: number, draft: ScriptTransactionDraft): OriginalInventorySourceRecipe
  /** Native signed32 SpawnOnce seed from captured location plus the selected
   * PC's attributes, money and original name bytes; no process-global RNG. */
  spawnOnceSeed(id: string, location: OriginalStockLocation, draft: ScriptTransactionDraft): number
  clearInventorySource(id: string, draft: ScriptTransactionDraft): void
  setContainerFlags(id: string, flags: number, draft: ScriptTransactionDraft): void
  grantGold(id: string, amount: number, draft: ScriptTransactionDraft): void
  /** Normal basic-prototype creation: retained allocation, all00442260 hooks,
   * and host replication staging before return. Null means native create failed.
   * Never allocate a bare ECS row or silently skip unavailable prototypes. */
  createBasicPrototype(prototype: number, location: OriginalStockLocation, draft: ScriptTransactionDraft): string | null
  transfer(itemId: string, holderId: string, draft: ScriptTransactionDraft): boolean
  bestEquipment(npcId: string, draft: ScriptTransactionDraft): void
  requestHostRefresh(id: string, draft: ScriptTransactionDraft): void
}

function fail(detail: string): never {
  throw Object.assign(new Error(`Original stock refresh: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function check(value: unknown, detail: string): asserts value { if (!value) fail(detail) }
const signed32 = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= -0x80000000 && (value as number) <= 0x7fffffff
const identity = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
function sync<T>(value: T): T {
  if (value !== null && (typeof value === 'object' || typeof value === 'function') && typeof Reflect.get(value, 'then') === 'function') {
    void Promise.resolve(value).catch(() => {})
    fail('host capabilities must complete synchronously')
  }
  return value
}
function effect(value: void): void { check(sync(value) === undefined, 'host mutation returned a value') }
function boolean(value: boolean): boolean { check(typeof sync(value) === 'boolean', 'invalid native boolean'); return value }
function reference(value: string | null): string | null { check(sync(value) === null || identity(value), 'invalid object identity'); return value }

/** Four strict signed32 native comparisons. Touching edges do not intersect;
 * the source does not add a positive-width/height prerequisite. */
export function originalStockRectanglesOverlap(first: OriginalStockRectangle, second: OriginalStockRectangle): boolean {
  for (const rect of [first, second]) check(rect && [rect.x, rect.y, rect.width, rect.height].every(signed32), 'invalid native rectangle')
  return first.x < ((second.x + second.width) | 0) && first.y < ((second.y + second.height) | 0) &&
    second.x < ((first.x + first.width) | 0) && second.y < ((first.y + first.height) | 0)
}

/** Original641A0/640C0/64180/63C60/63E20/63B30 orchestration. Real-world admission
 * remains the authority adapter's responsibility; having recipe IDs or a saved
 * timer does not authorize a fabricated generation, viewport or lifecycle. */
export default class OriginalStockRefresh {
  private readonly active = new WeakMap<ScriptTransactionDraft, { depth: number; steps: number }>()
  constructor(private readonly host: OriginalStockRefreshHost) {
    check(['singleplayer', 'host', 'client'].includes(host.multiplayer) && typeof host.editor === 'boolean', 'invalid execution mode')
  }
  private within<T>(draft: ScriptTransactionDraft, action: () => T): T {
    return draft.guard(() => {
      check(draft.randomProfile() === 'original-lcg15-v1', 'native services require the original saved RNG')
      const previous = this.active.get(draft), current = previous ?? { depth: 0, steps: 0 }
      if (!previous) this.active.set(draft, current)
      current.depth++
      try { this.step(draft); check(current.depth <= 128, 'recursive inventory generation limit'); return action() }
      finally { current.depth--; if (!previous) this.active.delete(draft) }
    })
  }
  private step(draft: ScriptTransactionDraft): void {
    const current = this.active.get(draft)
    check(current && ++current.steps <= 4096, 'inventory generation work limit')
  }
  private type(id: string, draft: ScriptTransactionDraft): OriginalStockHolderType {
    check(identity(id), 'invalid holder identity')
    const type = sync(this.host.holderType(id, draft))
    check([null, 'Container', 'Npc', 'Pc', 'Other'].includes(type), 'invalid holder type'); return type
  }
  private source(id: string, draft: ScriptTransactionDraft): number {
    const value = sync(this.host.inventorySource(id, draft)); check(signed32(value), 'invalid inventory source'); return value
  }
  private flags(id: string, draft: ScriptTransactionDraft): number {
    const value = sync(this.host.containerFlags(id, draft))
    check(Number.isSafeInteger(value) && value >= -0x80000000 && value <= 0xffffffff, 'invalid container flags'); return value >>> 0
  }
  private pose(id: string, draft: ScriptTransactionDraft): OriginalStockLocation {
    const value = sync(this.host.location(id, draft))
    check(value && identity(value.mapId) && signed32(value.x) && signed32(value.y), 'invalid holder location')
    return Object.freeze({ mapId: value.mapId, x: value.x, y: value.y })
  }
  /** False native641A0 gate changes neither the old queue nor RNG. */
  schedule(id: string | null, draft: ScriptTransactionDraft): string | null {
    return this.within(draft, () => {
      if (id === null) return null
      const type = this.type(id, draft)
      if (type !== 'Container' && type !== 'Npc' || this.source(id, draft) === 0) return null
      draft.cancelHostEvents('original-stock-refresh', id)
      const drawn = draft.random(43200000, 86400000)
      const delay = this.host.multiplayer === 'singleplayer' ? drawn : drawn >> 2
      return draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: id }, delay)
    })
  }
  dispatch(event: Readonly<ScriptHostEvent>, draft: ScriptTransactionDraft): void {
    this.within(draft, () => {
      check(event.kind === 'original-stock-refresh' && event.nativeType === 22, 'invalid native host event')
      this.due(event.holderId, draft)
    })
  }
  due(id: string | null, draft: ScriptTransactionDraft): void {
    this.within(draft, () => {
      if (id === null) return
      const type = this.type(id, draft)
      if (type !== 'Container' && type !== 'Npc' || this.source(id, draft) === 0) return
      if (type === 'Npc') {
        if (boolean(this.host.isDead(id, draft)) || reference(this.host.pcAncestor(id, draft)) !== null) return
      } else if ((this.flags(id, draft) & 0x400) === 0) {
        if (originalStockRectanglesOverlap(sync(this.host.objectRect8(id, draft)), sync(this.host.itemViewport(draft)))) {
          this.schedule(id, draft); return
        }
        const nearby = sync(this.host.nearbyNpcsOrdered(id, draft))
        check(Array.isArray(nearby) && nearby.length <= 4096 && nearby.every(identity), 'invalid native vicinity list')
        // Snapshot the encounter order before hooks can change host arrays.
        for (const npc of [...nearby]) {
          this.step(draft)
          if (reference(this.host.substituteInventory(npc, draft)) !== id) continue
          if (!boolean(this.host.isDead(npc, draft)) && reference(this.host.pcAncestor(npc, draft)) === null) {
            this.due(npc, draft)
            this.generate(id, draft)
          }
          return // The FIRST match consumes the scan, including a dead match.
        }
        return
      }
      this.generate(id, draft)
    })
  }
  /** Separate from ordinary high-level destruction: removal/drop precede
   * Destroy2 here, and the captured location survives movement in Remove28. */
  reset(id: string, preservePersistent: boolean, draft: ScriptTransactionDraft): void {
    this.within(draft, () => {
      check(typeof preservePersistent === 'boolean', 'invalid reset policy')
      const type = this.type(id, draft)
      if (type !== 'Container' && type !== 'Pc' && type !== 'Npc') return
      const location = this.pose(id, draft)
      let index = 0
      while (true) {
        this.step(draft)
        const items = sync(this.host.inventory(id, draft))
        check(Array.isArray(items) && items.length <= 4096 && items.every(item => item && identity(item.id) && typeof item.persistent === 'boolean') &&
          new Set(items.map(item => item.id)).size === items.length, 'invalid current inventory list')
        const item = items[index]
        if (!item) return
        if (preservePersistent && item.persistent) { index++; continue }
        const itemId = item.id
        effect(this.host.forceRemove(itemId, id, draft))
        effect(this.host.drop(itemId, location, draft))
        effect(this.host.destroy(itemId, draft))
        // Count and list are re-read. Hooks may have changed either, and removal
        // normally compacted the next entry into this same index.
      }
    })
  }
  generate(id: string, draft: ScriptTransactionDraft): void {
    this.within(draft, () => {
      if (this.host.multiplayer === 'client') { effect(this.host.requestHostRefresh(id, draft)); return }
      const type = this.type(id, draft)
      if (type !== 'Container' && type !== 'Npc' && type !== 'Pc') return
      const spawnOnce = type === 'Container' && (this.flags(id, draft) & 0x200) !== 0
      if (spawnOnce && this.host.editor) return
      const sourceId = this.source(id, draft) // Capture BEFORE reset hooks.
      this.reset(id, true, draft)
      if (sourceId === 0) return // Direct generation still reset the inventory.
      const location = this.pose(id, draft) // Generation uses the post-reset location.
      const recipe = sync(this.host.recipe(sourceId, draft))
      check(recipe && recipe.id === sourceId && signed32(recipe.gold?.minimum) && signed32(recipe.gold.maximum) &&
        Array.isArray(recipe.entries) && recipe.entries.length <= 300 && recipe.entries.every((entry, index) =>
          entry.index === index && signed32(entry.chance) && signed32(entry.prototype) && entry.prototype > 0), 'invalid admitted inventory recipe')
      const gold = { ...recipe.gold }, entries = recipe.entries.map(entry => ({ ...entry }))
      if (spawnOnce) {
        const seed = sync(this.host.spawnOnceSeed(id, location, draft)); check(signed32(seed), 'invalid native SpawnOnce seed')
        draft.seedOriginalRandom(seed >>> 0)
      }
      const amount = draft.random(gold.minimum, gold.maximum)
      if (amount > 0) effect(this.host.grantGold(id, amount, draft))
      for (const entry of entries) {
        this.step(draft)
        if (draft.random(1, 100) > entry.chance) continue
        const itemId = reference(this.host.createBasicPrototype(entry.prototype, location, draft))
        if (itemId !== null && !boolean(this.host.transfer(itemId, id, draft))) effect(this.host.destroy(itemId, draft))
      }
      if (type === 'Npc') effect(this.host.bestEquipment(id, draft))
      if (spawnOnce) {
        effect(this.host.clearInventorySource(id, draft))
        effect(this.host.setContainerFlags(id, (this.flags(id, draft) & ~0x200) >>> 0, draft))
      }
    })
  }
}
