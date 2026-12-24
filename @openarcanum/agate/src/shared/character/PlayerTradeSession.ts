// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Authoritative Multiplayer Player-to-Player Trade Ledger:
 * - Two connected human players can open an escrow trade session (`proposeTrade`),
 *   stage Gold + Inventory Items (`updateOffer`), and lock/confirm (`setReady`).
 * - Anti-Scam Invariant: modifying either player's offered gold or items immediately
 *   resets BOTH `initiatorReady` and `partnerReady` to `false`.
 * - Atomic Settlement: once both players lock `ready: true`, `settleTrade` verifies
 *   both actors are alive and still hold all offered gold and items before swapping
 *   them atomically with zero partial mutation on failure.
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
}

export interface PlayerTradeOfferSnapshot {
  readonly actorId: string
  readonly actorName: string
  readonly gold: number
  readonly itemIds: readonly string[]
  readonly itemLabels: readonly string[]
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
  initiatorItemLabels: string[]
  initiatorReady: boolean
  readonly partnerId: string
  partnerName: string
  partnerGold: number
  partnerItemIds: string[]
  partnerItemLabels: string[]
  partnerReady: boolean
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
    // Cancel any pre-existing open trade involving either actor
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
      initiatorItemLabels: [],
      initiatorReady: false,
      partnerId: partner.actorId,
      partnerName: partner.name || partner.actorId,
      partnerGold: 0,
      partnerItemIds: [],
      partnerItemLabels: [],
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
    options: { readonly tradeId?: string; readonly gold?: number; readonly itemIds?: readonly string[]; readonly toggleItemId?: string },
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
    if (options.toggleItemId) {
      const tid = options.toggleItemId.trim()
      if (nextItemIds.includes(tid)) {
        nextItemIds = nextItemIds.filter(x => x !== tid)
      } else if (tid) {
        nextItemIds.push(tid)
      }
    }

    const labels: string[] = []
    for (const iid of nextItemIds) {
      const found = actor.inventory.find(it => it.id === iid)
      if (!found) {
        return { ok: false, error: `Item "${iid}" is not in ${actor.name}'s inventory` }
      }
      labels.push(found.quantity > 1 ? `${found.name} x${found.quantity}` : found.name)
    }

    if (isInit) {
      s.initiatorGold = nextGold
      s.initiatorItemIds = nextItemIds
      s.initiatorItemLabels = labels
    } else {
      s.partnerGold = nextGold
      s.partnerItemIds = nextItemIds
      s.partnerItemLabels = labels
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

    const initItems: TradeableInventoryItem[] = []
    for (const iid of s.initiatorItemIds) {
      const it = initiatorActor.inventory.find(row => row.id === iid)
      if (!it) {
        s.initiatorReady = false
        s.partnerReady = false
        return { ok: false, settled: false, error: `Initiator no longer holds item ${iid}` }
      }
      initItems.push({ ...it })
    }

    const partItems: TradeableInventoryItem[] = []
    for (const iid of s.partnerItemIds) {
      const it = partnerActor.inventory.find(row => row.id === iid)
      if (!it) {
        s.initiatorReady = false
        s.partnerReady = false
        return { ok: false, settled: false, error: `Partner no longer holds item ${iid}` }
      }
      partItems.push({ ...it })
    }

    // Atomic swap!
    const initGiveSet = new Set(s.initiatorItemIds)
    const partGiveSet = new Set(s.partnerItemIds)
    initiatorActor.inventory = [
      ...initiatorActor.inventory.filter(row => !initGiveSet.has(row.id)),
      ...partItems,
    ]
    partnerActor.inventory = [
      ...partnerActor.inventory.filter(row => !partGiveSet.has(row.id)),
      ...initItems,
    ]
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
        itemLabels: Object.freeze([...s.initiatorItemLabels]),
        ready: s.initiatorReady,
      }),
      partner: Object.freeze({
        actorId: s.partnerId,
        actorName: s.partnerName,
        gold: s.partnerGold,
        itemIds: Object.freeze([...s.partnerItemIds]),
        itemLabels: Object.freeze([...s.partnerItemLabels]),
        ready: s.partnerReady,
      }),
    })
  }
}
