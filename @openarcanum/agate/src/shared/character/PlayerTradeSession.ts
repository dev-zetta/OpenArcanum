// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authoritative Multiplayer Player-to-Player Trade Ledger:
 * - Two connected human players can open an escrow trade session (`proposeTrade`),
 *   stage Gold + Inventory Items (`updateOffer`, including partial stack quantities),
 *   and lock/confirm (`setReady`).
 * - Anti-Scam Invariant: modifying either player's offered gold, items, or stack quantities
 *   immediately resets BOTH `initiatorReady` and `partnerReady` to `false`.
 * - Carry-Capacity Guard: settlement verifies neither recipient exceeds their maximum
 *   carry capacity (`maxCarryWeight` or `strength * 500` stone) after the swap.
 * - Atomic Settlement: once both players lock `ready: true`, `setReady` verifies
 *   both actors are alive and still hold all offered gold and item quantities before
 *   swapping them atomically with zero partial mutation on failure.
 */

export interface TradeableInventoryItem {
  id: string
  name: string
  category: string
  quantity: number
  condition: number
  maxCondition: number
  weight: number
  baseValue: number
  identified: boolean
}

export interface TradeableActorState {
  actorId: string
  name: string
  alive: boolean
  hitPoints: number
  gold: number
  inventory: TradeableInventoryItem[]
  strength?: number
  attributes?: Readonly<Record<string, number>>
  maxCarryWeight?: number
}

export interface PlayerTradeOfferSnapshot {
  readonly actorId: string
  readonly actorName: string
  readonly gold: number
  readonly itemIds: readonly string[]
  readonly itemQuantities: Readonly<Record<string, number>>
  readonly itemLabels: readonly string[]
  readonly totalWeight: number
  readonly ready: boolean
}

export interface PlayerTradeSessionSnapshot {
  readonly tradeId: string
  readonly status: 'open' | 'completed' | 'cancelled'
  readonly initiator: PlayerTradeOfferSnapshot
  readonly partner: PlayerTradeOfferSnapshot
}

interface InternalTradeSession {
  readonly tradeId: string
  status: 'open' | 'completed' | 'cancelled'
  readonly initiatorId: string
  initiatorName: string
  initiatorGold: number
  initiatorItemIds: string[]
  initiatorQuantities: Record<string, number>
  initiatorItemLabels: string[]
  initiatorOfferWeight: number
  initiatorReady: boolean
  readonly partnerId: string
  partnerName: string
  partnerGold: number
  partnerItemIds: string[]
  partnerQuantities: Record<string, number>
  partnerItemLabels: string[]
  partnerOfferWeight: number
  partnerReady: boolean
}

export function computeActorCarriedWeight(inventory: readonly TradeableInventoryItem[]): number {
  let total = 0
  for (const it of inventory) {
    const unitWeight = Number.isFinite(it.weight) ? Math.max(0, it.weight) : 0
    const qty = Number.isFinite(it.quantity) ? Math.max(1, Math.trunc(it.quantity)) : 1
    total += unitWeight * qty
  }
  return total
}

export function resolveActorMaxCarryWeight(actor: TradeableActorState): number {
  if (typeof actor.maxCarryWeight === 'number' && Number.isFinite(actor.maxCarryWeight) && actor.maxCarryWeight > 0) {
    return Math.trunc(actor.maxCarryWeight)
  }
  const st =
    typeof actor.strength === 'number' && Number.isFinite(actor.strength)
      ? actor.strength
      : typeof actor.attributes?.strength === 'number' && Number.isFinite(actor.attributes.strength)
        ? actor.attributes.strength
        : 8
  return Math.max(500, Math.trunc(st) * 500)
}

function canMergeTradeStacks(a: TradeableInventoryItem, b: TradeableInventoryItem): boolean {
  if (a.name !== b.name || a.category !== b.category || a.identified !== b.identified) return false
  if (a.condition !== b.condition || a.maxCondition !== b.maxCondition) return false
  const nonStackCats = new Set(['weapon', 'armor', 'shield', 'helmet', 'gloves', 'boots', 'ring', 'amulet'])
  return !nonStackCats.has(a.category.toLowerCase())
}

export class PlayerTradeLedger {
  #nextSeq = 1
  readonly #sessions = new Map<string, InternalTradeSession>()

  proposeTrade(initiator: TradeableActorState, partner: TradeableActorState): {
    readonly ok: boolean
    readonly session?: PlayerTradeSessionSnapshot
    readonly error?: string
  } {
    if (initiator.actorId === partner.actorId) {
      return { ok: false, error: 'Cannot open a player trade with yourself' }
    }
    if (!initiator.alive || initiator.hitPoints <= 0 || !partner.alive || partner.hitPoints <= 0) {
      return { ok: false, error: 'Both players must be alive to trade' }
    }
    for (const s of this.#sessions.values()) {
      if (
        s.status === 'open' &&
        (s.initiatorId === initiator.actorId ||
          s.partnerId === initiator.actorId ||
          s.initiatorId === partner.actorId ||
          s.partnerId === partner.actorId)
      ) {
        s.status = 'cancelled'
      }
    }
    const tradeId = `trade-${this.#nextSeq++}`
    const session: InternalTradeSession = {
      tradeId,
      status: 'open',
      initiatorId: initiator.actorId,
      initiatorName: initiator.name || initiator.actorId,
      initiatorGold: 0,
      initiatorItemIds: [],
      initiatorQuantities: {},
      initiatorItemLabels: [],
      initiatorOfferWeight: 0,
      initiatorReady: false,
      partnerId: partner.actorId,
      partnerName: partner.name || partner.actorId,
      partnerGold: 0,
      partnerItemIds: [],
      partnerQuantities: {},
      partnerItemLabels: [],
      partnerOfferWeight: 0,
      partnerReady: false,
    }
    this.#sessions.set(tradeId, session)
    return { ok: true, session: this.#toSnapshot(session) }
  }

  activeTradeForActor(actorId: string): PlayerTradeSessionSnapshot | null {
    for (const s of this.#sessions.values()) {
      if (s.status === 'open' && (s.initiatorId === actorId || s.partnerId === actorId)) {
        return this.#toSnapshot(s)
      }
    }
    return null
  }

  updateOffer(
    actor: TradeableActorState,
    options: {
      readonly tradeId?: string
      readonly gold?: number
      readonly itemIds?: readonly string[]
      readonly toggleItemId?: string
      readonly itemQuantities?: Readonly<Record<string, number>>
      readonly setItemQuantity?: { readonly itemId: string; readonly quantity: number }
    },
  ): { readonly ok: boolean; readonly session?: PlayerTradeSessionSnapshot; readonly error?: string } {
    const s = this.#resolveOpenSession(actor.actorId, options.tradeId)
    if (!s) return { ok: false, error: 'No active player trade session' }

    const isInit = s.initiatorId === actor.actorId
    const nextGold =
      typeof options.gold === 'number' && Number.isFinite(options.gold)
        ? Math.max(0, Math.trunc(options.gold))
        : isInit
          ? s.initiatorGold
          : s.partnerGold
    if (nextGold > actor.gold) {
      return { ok: false, error: `Insufficient gold for trade offer (have ${actor.gold}g)` }
    }

    let nextItemIds = options.itemIds
      ? [...new Set(options.itemIds.filter(Boolean))]
      : [...(isInit ? s.initiatorItemIds : s.partnerItemIds)]
    const nextQuantities: Record<string, number> = {
      ...(isInit ? s.initiatorQuantities : s.partnerQuantities),
      ...(options.itemQuantities ?? {}),
    }

    if (options.toggleItemId) {
      const tid = options.toggleItemId.trim()
      if (nextItemIds.includes(tid)) {
        nextItemIds = nextItemIds.filter(x => x !== tid)
        delete nextQuantities[tid]
      } else if (tid) {
        nextItemIds.push(tid)
      }
    }

    if (options.setItemQuantity) {
      const qid = options.setItemQuantity.itemId.trim()
      const qVal = Math.trunc(options.setItemQuantity.quantity)
      if (qid) {
        if (qVal <= 0) {
          nextItemIds = nextItemIds.filter(x => x !== qid)
          delete nextQuantities[qid]
        } else {
          if (!nextItemIds.includes(qid)) nextItemIds.push(qid)
          nextQuantities[qid] = qVal
        }
      }
    }

    const sanitizedQuantities: Record<string, number> = {}
    const labels: string[] = []
    let offerWeight = 0
    for (const iid of nextItemIds) {
      const found = actor.inventory.find(it => it.id === iid)
      if (!found) {
        return { ok: false, error: `Item "${iid}" is not in ${actor.name}'s inventory` }
      }
      const availQty = Math.max(1, Math.trunc(found.quantity || 1))
      const requestedQty =
        typeof nextQuantities[iid] === 'number' && Number.isFinite(nextQuantities[iid])
          ? Math.trunc(nextQuantities[iid]!)
          : availQty
      if (requestedQty < 1 || requestedQty > availQty) {
        return {
          ok: false,
          error: `Invalid quantity ${requestedQty} for ${found.name} (available: ${availQty})`,
        }
      }
      sanitizedQuantities[iid] = requestedQty
      offerWeight += Math.max(0, found.weight || 0) * requestedQty
      labels.push(requestedQty > 1 ? `${found.name} x${requestedQty}` : found.name)
    }

    if (isInit) {
      s.initiatorGold = nextGold
      s.initiatorItemIds = nextItemIds
      s.initiatorQuantities = sanitizedQuantities
      s.initiatorItemLabels = labels
      s.initiatorOfferWeight = offerWeight
    } else {
      s.partnerGold = nextGold
      s.partnerItemIds = nextItemIds
      s.partnerQuantities = sanitizedQuantities
      s.partnerItemLabels = labels
      s.partnerOfferWeight = offerWeight
    }

    // Anti-scam invariant: any offer mutation resets BOTH players' ready locks!
    s.initiatorReady = false
    s.partnerReady = false
    return { ok: true, session: this.#toSnapshot(s) }
  }

  setReady(
    actorId: string,
    ready: boolean,
    initiatorActor: TradeableActorState,
    partnerActor: TradeableActorState,
    tradeId?: string,
  ): {
    readonly ok: boolean
    readonly settled: boolean
    readonly session?: PlayerTradeSessionSnapshot
    readonly error?: string
  } {
    const s = this.#resolveOpenSession(actorId, tradeId)
    if (!s) return { ok: false, error: 'No active player trade session', settled: false }

    if (s.initiatorId === actorId) s.initiatorReady = ready
    else s.partnerReady = ready

    if (!s.initiatorReady || !s.partnerReady) {
      return { ok: true, settled: false, session: this.#toSnapshot(s) }
    }

    // Both players locked ready -> validate and settle atomically!
    if (!initiatorActor.alive || initiatorActor.hitPoints <= 0 || !partnerActor.alive || partnerActor.hitPoints <= 0) {
      s.initiatorReady = false
      s.partnerReady = false
      return { ok: false, settled: false, error: 'Cannot settle trade while a participant is fallen' }
    }
    if (initiatorActor.gold < s.initiatorGold || partnerActor.gold < s.partnerGold) {
      s.initiatorReady = false
      s.partnerReady = false
      return { ok: false, settled: false, error: 'Trade settlement failed: insufficient gold' }
    }

    const initTransfer: Array<{ readonly sourceId: string; readonly qty: number; readonly item: TradeableInventoryItem }> = []
    let initOutWeight = 0
    for (const iid of s.initiatorItemIds) {
      const it = initiatorActor.inventory.find(row => row.id === iid)
      const avail = it ? Math.max(1, Math.trunc(it.quantity || 1)) : 0
      const qty = s.initiatorQuantities[iid] ?? avail
      if (!it || qty < 1 || qty > avail) {
        s.initiatorReady = false
        s.partnerReady = false
        return { ok: false, settled: false, error: `Initiator no longer holds required quantity of ${iid}` }
      }
      initOutWeight += Math.max(0, it.weight || 0) * qty
      initTransfer.push({ sourceId: iid, qty, item: { ...it, quantity: qty } })
    }

    const partTransfer: Array<{ readonly sourceId: string; readonly qty: number; readonly item: TradeableInventoryItem }> = []
    let partOutWeight = 0
    for (const iid of s.partnerItemIds) {
      const it = partnerActor.inventory.find(row => row.id === iid)
      const avail = it ? Math.max(1, Math.trunc(it.quantity || 1)) : 0
      const qty = s.partnerQuantities[iid] ?? avail
      if (!it || qty < 1 || qty > avail) {
        s.initiatorReady = false
        s.partnerReady = false
        return { ok: false, settled: false, error: `Partner no longer holds required quantity of ${iid}` }
      }
      partOutWeight += Math.max(0, it.weight || 0) * qty
      partTransfer.push({ sourceId: iid, qty, item: { ...it, quantity: qty } })
    }

    // Carry-weight / overload validation before mutating either inventory
    const initNextWeight = computeActorCarriedWeight(initiatorActor.inventory) - initOutWeight + partOutWeight
    const initMaxCap = resolveActorMaxCarryWeight(initiatorActor)
    if (initNextWeight > initMaxCap) {
      s.initiatorReady = false
      s.partnerReady = false
      return {
        ok: false,
        settled: false,
        error: `${initiatorActor.name} cannot carry ${initNextWeight} stone (max capacity ${initMaxCap} stone)`,
      }
    }
    const partNextWeight = computeActorCarriedWeight(partnerActor.inventory) - partOutWeight + initOutWeight
    const partMaxCap = resolveActorMaxCarryWeight(partnerActor)
    if (partNextWeight > partMaxCap) {
      s.initiatorReady = false
      s.partnerReady = false
      return {
        ok: false,
        settled: false,
        error: `${partnerActor.name} cannot carry ${partNextWeight} stone (max capacity ${partMaxCap} stone)`,
      }
    }

    // Atomic deduction & stack-aware insertion!
    const deductOffers = (
      inv: readonly TradeableInventoryItem[],
      transfers: ReadonlyArray<{ readonly sourceId: string; readonly qty: number }>,
    ): TradeableInventoryItem[] => {
      const byId = new Map(transfers.map(t => [t.sourceId, t.qty]))
      const next: TradeableInventoryItem[] = []
      for (const row of inv) {
        const take = byId.get(row.id)
        if (!take) {
          next.push(row)
          continue
        }
        const rem = Math.max(1, Math.trunc(row.quantity || 1)) - take
        if (rem > 0) {
          next.push({ ...row, quantity: rem })
        }
      }
      return next
    }

    const receiveOffers = (
      baseInv: TradeableInventoryItem[],
      incoming: ReadonlyArray<{ readonly sourceId: string; readonly qty: number; readonly item: TradeableInventoryItem }>,
      tradeTag: string,
    ): TradeableInventoryItem[] => {
      const next = [...baseInv]
      for (const inc of incoming) {
        const mergeIdx = next.findIndex(existing => canMergeTradeStacks(existing, inc.item))
        if (mergeIdx >= 0) {
          const cur = next[mergeIdx]!
          next[mergeIdx] = { ...cur, quantity: Math.max(1, cur.quantity) + inc.qty }
        } else {
          const collision = next.some(existing => existing.id === inc.item.id)
          next.push({
            ...inc.item,
            id: collision ? `${inc.item.id}:${tradeTag}` : inc.item.id,
            quantity: inc.qty,
          })
        }
      }
      return next
    }

    initiatorActor.inventory = receiveOffers(
      deductOffers(initiatorActor.inventory, initTransfer),
      partTransfer,
      s.tradeId,
    )
    partnerActor.inventory = receiveOffers(
      deductOffers(partnerActor.inventory, partTransfer),
      initTransfer,
      s.tradeId,
    )
    initiatorActor.gold = initiatorActor.gold - s.initiatorGold + s.partnerGold
    partnerActor.gold = partnerActor.gold - s.partnerGold + s.initiatorGold

    s.status = 'completed'
    return { ok: true, settled: true, session: this.#toSnapshot(s) }
  }

  cancelTrade(actorId: string, tradeId?: string): { readonly ok: boolean; readonly cancelledId?: string } {
    const s = this.#resolveOpenSession(actorId, tradeId)
    if (!s) return { ok: false }
    s.status = 'cancelled'
    return { ok: true, cancelledId: s.tradeId }
  }

  #resolveOpenSession(actorId: string, tradeId?: string): InternalTradeSession | null {
    if (tradeId) {
      const byId = this.#sessions.get(tradeId)
      if (byId && byId.status === 'open' && (byId.initiatorId === actorId || byId.partnerId === actorId)) {
        return byId
      }
    }
    for (const s of this.#sessions.values()) {
      if (s.status === 'open' && (s.initiatorId === actorId || s.partnerId === actorId)) {
        return s
      }
    }
    return null
  }

  #toSnapshot(s: InternalTradeSession): PlayerTradeSessionSnapshot {
    return Object.freeze({
      tradeId: s.tradeId,
      status: s.status,
      initiator: Object.freeze({
        actorId: s.initiatorId,
        actorName: s.initiatorName,
        gold: s.initiatorGold,
        itemIds: Object.freeze([...s.initiatorItemIds]),
        itemQuantities: Object.freeze({ ...s.initiatorQuantities }),
        itemLabels: Object.freeze([...s.initiatorItemLabels]),
        totalWeight: s.initiatorOfferWeight,
        ready: s.initiatorReady,
      }),
      partner: Object.freeze({
        actorId: s.partnerId,
        actorName: s.partnerName,
        gold: s.partnerGold,
        itemIds: Object.freeze([...s.partnerItemIds]),
        itemQuantities: Object.freeze({ ...s.partnerQuantities }),
        itemLabels: Object.freeze([...s.partnerItemLabels]),
        totalWeight: s.partnerOfferWeight,
        ready: s.partnerReady,
      }),
    })
  }
}
