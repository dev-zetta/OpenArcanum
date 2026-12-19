// SPDX-License-Identifier: GPL-3.0-or-later
import { randomBytes } from 'node:crypto'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import {
  readMerchantPage,
  type MerchantPage,
  type MerchantItemRow,
  type MerchantOffer,
  type MerchantSaleOffer,
} from '../../shared/trade/Merchant'
import { originalItemWorth, originalPcBuyQuote, originalPcSellQuote } from '../trade/OriginalBarterRules'
import { stageOriginalMerchantPurchase, type OriginalMerchantPurchaseResult } from '../trade/OriginalMerchantPurchase'
import { stageOriginalMerchantSale, type OriginalMerchantSaleResult } from '../trade/OriginalMerchantSale'
import { acceptOriginalMerchantSale } from '../trade/OriginalMerchantSaleEligibility'
import { originalTalkInRange } from '../dialogue/OriginalDialogueRange'
import {
  stageOriginalMerchantOpen,
  stageOriginalMerchantClose,
  type OriginalMerchantLease,
  type OriginalMerchantLeaseHost,
} from '../trade/OriginalMerchantOpen'
import AuthorityScripts from './AuthorityScripts'
import AuthorityGold from './AuthorityGold'
import InventoryOwnership from './InventoryOwnership'
import OriginalMerchantInventoryHost, { type SourceBrowseItem } from './OriginalMerchantInventoryHost'
import {
  assertOriginalMerchantBuyContent,
  originalMerchantBuyList,
  type OriginalMerchantBuyContent,
} from './OriginalMerchantBuyContent'
import type { OriginalInventoryRecipeContent } from './OriginalInventoryRecipeContent'
import AuthorityOriginalStockRefresh from './AuthorityOriginalStockRefresh'
import OriginalConversationState from './OriginalConversationState'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import { position, samePosition, type AuthorityEntity } from './AuthorityTypes'
import { activeAuthorityMap } from './AuthorityWorldScope'

interface Session {
  readonly socket: object
  readonly actor: AuthorityEntity
  readonly merchant: AuthorityEntity
  readonly lease: OriginalMerchantLease
  readonly mapEpoch: number
  readonly actorLocation: readonly [number, number]
  readonly merchantLocation: readonly [number, number]
  readonly speaker: string
  readonly offers: readonly MerchantOffer[]
  readonly sellOffers: readonly MerchantSaleOffer[]
  readonly viewSignature: string | null
}
interface Candidate {
  next: Session | null
}
interface Options {
  readonly player: AuthorityEntity
  readonly stockId: string
  readonly ownership: InventoryOwnership
  readonly gold: AuthorityGold
  readonly inventory: OriginalMerchantInventoryHost
  readonly refresh: AuthorityOriginalStockRefresh
  readonly social: OriginalConversationState
  readonly scripts: AuthorityScripts
  readonly nativeTransfers?: AuthorityWholeItemTransfer
  readonly buyContent?: OriginalMerchantBuyContent
  readonly buyRecipes?: OriginalInventoryRecipeContent
  mapEpoch(): number
  leaderId(id: string, draft: ScriptTransactionDraft): string | null
  pcLeaderId(id: string, draft: ScriptTransactionDraft): string | null
  itemLabel(id: string): string
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original merchant session: ${detail}`), { code: 'ORIGINAL_MERCHANT_FAULT' })
}

/** Private owner lease and one-use offers. Container Use and ordinary Take
 * remain independent permissions; a stock or prototype ID authorizes no trade. */
export default class AuthorityOriginalMerchants {
  private session: Session | null = null
  private readonly candidates = new WeakMap<ScriptTransactionDraft, Candidate>()
  private readonly saleHookPins = new WeakMap<ScriptTransactionDraft, Set<string>>()
  private readonly prefix = randomBytes(16).toString('hex')
  private generation = 0
  private disposed = false
  private boundRevision: number | null = null
  constructor(private readonly options: Options) {
    if (
      Object.getPrototypeOf(options.ownership) !== InventoryOwnership.prototype ||
      Object.getPrototypeOf(options.gold) !== AuthorityGold.prototype ||
      Object.getPrototypeOf(options.inventory) !== OriginalMerchantInventoryHost.prototype ||
      options.gold.ownership !== options.ownership ||
      Object.getPrototypeOf(options.refresh) !== AuthorityOriginalStockRefresh.prototype ||
      Object.getPrototypeOf(options.social) !== OriginalConversationState.prototype ||
      Object.getPrototypeOf(options.scripts) !== AuthorityScripts.prototype ||
      options.ownership.actor !== options.player
    )
      fail('exact authoritative owner/inventory/currency services are required')
    options.refresh.assertBindings(options.ownership, options.inventory, options.social, options.player)
    options.inventory.assertBindings(options.ownership, options.gold)
    options.scripts.assertBindings(options.ownership.bindingMap, options.player)
    if (
      options.nativeTransfers &&
      (Object.getPrototypeOf(options.nativeTransfers) !== AuthorityWholeItemTransfer.prototype ||
        options.nativeTransfers.ownership !== options.ownership)
    )
      fail('purchase transfer service belongs to another world')
    if (!!options.buyContent !== !!options.buyRecipes || (options.buyContent && !options.nativeTransfers))
      fail('sale source services are incomplete')
    if (options.buyContent) assertOriginalMerchantBuyContent(options.buyContent, options.buyRecipes!)
    if (options.refresh.stockId !== options.stockId) fail('captured stock binding differs')
    this.options = Object.freeze({ ...options })
  }
  get active(): Readonly<{ targetId: string; pcId: string; socket: object }> | null {
    return this.session
      ? Object.freeze({
          targetId: this.session.lease.merchantId,
          pcId: this.session.lease.pcId,
          socket: this.session.socket,
        })
      : null
  }
  private candidate(draft: ScriptTransactionDraft): Candidate {
    let candidate = this.candidates.get(draft)
    if (candidate) return candidate
    const before = this.session,
      beforeRevision = this.boundRevision
    candidate = { next: before }
    this.candidates.set(draft, candidate)
    const value = candidate
    let applied = false
    draft.enlist({
      apply: () => {
        if (applied || this.disposed || this.session !== before) fail('lease preparation was superseded')
        this.session = value.next
        this.boundRevision = null
        applied = true
      },
      preflightRollback: () => {
        if (applied && this.session !== value.next) fail('lease rollback was superseded')
      },
      rollback: () => {
        if (!applied) return
        if (this.session !== value.next) fail('lease rollback was superseded')
        this.session = before
        this.boundRevision = beforeRevision
        applied = false
      },
    })
    return candidate
  }
  private leaseHost(draft: ScriptTransactionDraft): OriginalMerchantLeaseHost {
    const candidate = this.candidate(draft)
    return {
      guard: action => draft.guard(action),
      readLease: pc => {
        if (pc !== this.options.player.id) fail('lease PC differs')
        return candidate.next?.lease ?? null
      },
      stageReleaseLease: lease => {
        const current = candidate.next?.lease
        if (
          !current ||
          current.sessionId !== lease.sessionId ||
          current.ownerGeneration !== lease.ownerGeneration ||
          current.pcId !== lease.pcId ||
          current.merchantId !== lease.merchantId ||
          current.stockId !== lease.stockId
        )
          fail('release requires the exact retained lease')
        candidate.next = null
      },
      assertNoDraggedItem: pc => {
        if (pc !== this.options.player.id) fail('drag owner differs')
        // No drag command/state exists in this read-only merchant protocol.
      },
    }
  }
  open(
    socket: object,
    actor: AuthorityEntity,
    merchant: AuthorityEntity,
    speaker: string,
    draft: ScriptTransactionDraft,
    closeDialogue: () => void,
  ): MerchantPage {
    return draft.guard(() => {
      const options = this.options
      options.scripts.engine.assertDraft(draft)
      const candidate = this.candidate(draft),
        leaseHost = this.leaseHost(draft)
      const assertPlayer = () => {
        if (
          draft.objectIsOff(actor.id) ||
          actor.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
          (actor.combatLife !== undefined && actor.combatLife !== 'conscious')
        )
          fail('player is unavailable')
        const pose = draft.stationaryObjectPose(actor.id)
        if (pose.mapId !== actor.map.id || !samePosition([...pose.location], position(actor)))
          fail('player pending placement is unsupported')
      }
      options.refresh.assertBindings(options.ownership, options.inventory, options.social, options.player)
      options.inventory.assertBindings(options.ownership, options.gold)
      options.scripts.assertBindings(options.ownership.bindingMap, options.player)
      if (
        this.disposed ||
        candidate.next ||
        actor !== options.player ||
        actor.map !== activeAuthorityMap(options.ownership.bindingMap) ||
        merchant.map !== actor.map ||
        !originalTalkInRange('Pc', position(actor), position(merchant))
      )
        fail('owner or merchant is unavailable')
      options.refresh.assertMerchant(merchant.sourcePath, draft)
      assertPlayer()
      options.social.assertPcItemStolenNoop()
      const actorPose = draft.stationaryObjectPose(actor.id),
        merchantPose = draft.stationaryObjectPose(merchant.sourcePath)
      if (
        actorPose.mapId !== actor.map.id ||
        merchantPose.mapId !== merchant.map.id ||
        !samePosition([...actorPose.location], position(actor)) ||
        !samePosition([...merchantPose.location], position(merchant))
      )
        fail('pending placement is unsupported')
      const generation = ++this.generation,
        sessionId = `${this.prefix}:${generation}`,
        request = { sessionId, ownerGeneration: generation, pcId: actor.id, merchantId: merchant.sourcePath }
      const map = actor.map,
        base = actor.base,
        location = base.location,
        epoch = options.mapEpoch()
      const checkPc = () => {
        options.social.assertPcItemStolenNoop()
        if (
          this.disposed ||
          actor !== options.player ||
          actor.base !== base ||
          actor.map !== map ||
          map.entityManager.entities.get(actor.id) !== actor ||
          base.location !== location ||
          !samePosition(position(actor), [...actorPose.location]) ||
          options.mapEpoch() !== epoch ||
          (actor.scriptOff ?? base.flags.has('Off')) ||
          base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
          (actor.combatLife !== undefined && actor.combatLife !== 'conscious')
        )
          fail('owner source/pose changed before commit')
      }
      options.gold.transactions.contribute(draft, {
        allocations: () => [],
        preflight: checkPc,
        seal: () => ({ preflight() {}, apply() {}, rollback() {} }),
        discard() {},
      })
      const invocation = {
        scriptId: 'engine:merchant-open',
        line: 0,
        attacheeId: merchant.sourcePath,
        triggererId: actor.id,
        playerId: actor.id,
      }
      options.gold.stageRecipient(merchant.sourcePath, draft)
      const lease = stageOriginalMerchantOpen(
        {
          ...leaseHost,
          assertCanOpen: value => {
            if (
              value.sessionId !== sessionId ||
              value.ownerGeneration !== generation ||
              value.pcId !== actor.id ||
              value.merchantId !== merchant.sourcePath
            )
              fail('opening identity differs')
          },
          stageDialogueClose: () => closeDialogue(),
          readHolderType: id => {
            if (id === actor.id) return 'Pc'
            if (id === merchant.sourcePath) return 'Npc'
            if (id === options.stockId) return 'Container'
            return fail('unreviewed inventory holder')
          },
          resolveSubstitute: id => {
            if (id !== merchant.sourcePath || merchant.npc?.substituteInventoryId !== options.stockId)
              fail('stock substitution differs')
            const stock = options.ownership.owners.get(options.stockId)?.entity,
              at = draft.stationaryObjectPose(options.stockId)
            if (
              !stock ||
              stock.map !== merchant.map ||
              at.mapId !== merchantPose.mapId ||
              Math.max(
                Math.abs(at.location[0] - merchantPose.location[0]),
                Math.abs(at.location[1] - merchantPose.location[1]),
              ) > 20
            )
              fail('stock substitute is outside original distance20')
            return options.stockId
          },
          readFirstGold: id => {
            if (id !== options.stockId) fail('Gold scan requires captured stock')
            const entry = options.ownership
              .ownedEntries(id, draft)
              .find(row => options.ownership.itemView(row.id, draft)?.entity.base.type === 'Gold')
            if (!entry) return null
            const view = options.ownership.itemView(entry.id, draft)!
            if (view.parent !== id || view.destroyed || view.entity.base.prototype !== 9076)
              fail('stock Gold scan differs')
            return { id: entry.id, ownerId: id, quantity: options.gold.amount(entry.id, draft) }
          },
          stageGoldTransfer: transfer => {
            if (transfer.fromId !== options.stockId || transfer.toId !== merchant.sourcePath)
              fail('Gold transfer owners differ')
            options.gold.transfer(transfer.fromId, transfer.toId, transfer.amount, draft, invocation)
          },
          readImmediateLeader: id => options.leaderId(id, draft),
          readPcLeader: id => options.pcLeaderId(id, draft),
          readInventory: id => options.ownership.ownedEntries(id, draft).map(row => row.id),
          stageIdentify: id => options.ownership.identifyItems([id], draft),
          stageLease: lease => {
            candidate.next = Object.freeze({
              socket,
              actor,
              merchant,
              lease,
              mapEpoch: options.mapEpoch(),
              actorLocation: actorPose.location,
              merchantLocation: merchantPose.location,
              speaker,
              offers: Object.freeze([]),
              sellOffers: Object.freeze([]),
              viewSignature: null,
            })
          },
          readUiOwnerCount: id => (candidate.next?.lease.stockId === id ? 1 : 0),
          stageRepairInventory: id => options.inventory.assertInventoryRepairNoop(id, draft),
          stageArrangeInventory: id => options.inventory.stageStockArrangement(id, draft),
          stageStockRefresh: id => {
            options.refresh.schedule(id, draft)
          },
          stageClearItemStolen: id => {
            if (id !== actor.id) fail('PC flag owner differs')
            options.social.assertPcItemStolenNoop()
          },
        },
        request,
      )
      options.refresh.assertMerchant(merchant.sourcePath, draft)
      assertPlayer()
      if (
        options.leaderId(merchant.sourcePath, draft) !== null ||
        options.pcLeaderId(merchant.sourcePath, draft) !== null
      )
        fail('merchant joined a party during opening')
      if (lease.sessionId !== sessionId || lease.ownerGeneration !== generation) fail('prepared opening lease differs')
      return this.page(candidate, draft)
    })
  }
  private rows(values: readonly SourceBrowseItem[]): MerchantItemRow[] {
    return values.map(row => {
      const art = row.inventoryArt
      const inventoryArt =
        'sourceSha256' in art
          ? { rawId: art.rawId, sourceSha256: art.sourceSha256, width: art.width, height: art.height }
          : {
              rawId: art.rawId,
              sourceEntry: art.sourceEntry,
              sha256: art.sha256,
              rotation: art.rotation,
              frame: art.frame,
              width: art.width,
              height: art.height,
            }
      return { ...row, label: this.options.itemLabel(row.id), footprint: { ...row.footprint }, inventoryArt }
    })
  }
  /** The reviewed NPC's native BuyObject17 slot is absent. Both the eligibility
   * hook and the extra positive-quote UI hook therefore return default1. A live
   * replacement is rejected explicitly; source emptiness never hides a script. */
  private assertSaleHooksNoop(current: Session, draft: ScriptTransactionDraft): void {
    const o = this.options,
      id = current.merchant.sourcePath,
      attachmentId = `${id}#17`,
      bindings = o.scripts.bindings,
      slots = bindings.get(id),
      initial = slots?.get(17)
    if (!slots) fail('merchant script partition is unavailable')
    const check = () => {
      if (
        o.scripts.bindings !== bindings ||
        bindings.get(id) !== slots ||
        slots.get(17) !== initial ||
        (initial &&
          (initial.scriptId !== null ||
            initial.flags !== 0 ||
            initial.counters.length !== 4 ||
            initial.counters.some(value => value !== 0))) ||
        o.scripts.engine.peekBinding(attachmentId) != null
      )
        fail('BuyObject17 requires its reviewed empty native attachment')
    }
    check()
    if (draft.attachmentBinding(attachmentId) !== null) fail('pending BuyObject17 replacement is unsupported')
    let pinned = this.saleHookPins.get(draft)
    if (!pinned) {
      pinned = new Set()
      this.saleHookPins.set(draft, pinned)
    }
    if (!pinned.has(id)) {
      pinned.add(id)
      o.gold.transactions.contribute(draft, {
        allocations: () => [],
        preflight: check,
        seal: () => ({ preflight() {}, apply() {}, rollback() {} }),
        discard() {},
      })
    }
  }
  private saleQuote(current: Session, itemId: string, draft: ScriptTransactionDraft): number | null {
    const o = this.options
    if (!o.buyContent || !o.buyRecipes) fail('source buy-list capability is unavailable')
    assertOriginalMerchantBuyContent(o.buyContent, o.buyRecipes)
    // Native00461F80 captures worth before eligibility hooks. This profile's
    // hook is proved empty, but retain that ordering in the source adapter.
    const captured = o.inventory.saleItemFacts(itemId, draft)
    if (!captured) return null
    const accepted = acceptOriginalMerchantSale(
      {
        guard: action => draft.guard(action),
        readRawWorth: () => captured.worth,
        readCurrentAid: () => captured.currentAid,
        readSellerHaggleTraining: () => o.social.barterFacts(current.lease.merchantId, draft).buyerHaggleTraining,
        invokeBuyObject: request => {
          if (
            request.attacheeId !== current.merchant.sourcePath ||
            request.triggererId !== current.actor.id ||
            request.extraObjectId !== itemId
          )
            fail('BuyObject17 context differs')
          this.assertSaleHooksNoop(current, draft)
          return 1
        },
        acceptsInventorySource: () => {
          const stock = o.ownership.owners.get(o.stockId),
            merchant = o.ownership.owners.get(current.merchant.sourcePath)
          // Source004641A0/00464200 checks the NPC's0, then its exact substitute5.
          if (merchant?.inventorySource !== 0 || stock?.inventorySource !== 5)
            fail('merchant buy-source/substitute differs')
          const list = originalMerchantBuyList(o.buyContent!, 5)
          return list.all || list.prototypes.includes(captured.basicPrototypeId)
        },
        readNpcFlags: () => o.social.readFlags(current.merchant.sourcePath, draft).npcFlags,
        readItemFlags: () =>
          (o.inventory.barterItemFacts(itemId, draft) ?? fail('sale item source disappeared')).itemFlags,
      },
      { itemId, merchantId: current.merchant.sourcePath, sellerId: current.actor.id },
    )
    if (!accepted) return null
    const after = o.inventory.saleItemFacts(itemId, draft) ?? fail('sale condition source disappeared'),
      social = o.social.barterFacts(current.lease.merchantId, draft)
    const price = originalPcSellQuote({
      item: captured,
      sellerHaggleEffectiveness: social.buyerHaggleEffectiveness,
      retailPriceMultiplier: social.retailPriceMultiplier,
      currentHp: after.hpCurrent,
      maxHp: after.hpMaximum,
    })
    if (price <= 0) return null
    // Native00578330's additional BuyObject call also runs for Expert Haggle.
    this.assertSaleHooksNoop(current, draft)
    return price
  }
  private page(candidate: Candidate, draft: ScriptTransactionDraft): MerchantPage {
    const current = candidate.next ?? fail('missing prepared merchant'),
      options = this.options
    const items = this.rows(options.inventory.browseStock(current.lease.stockId, draft))
    const offers: MerchantOffer[] = []
    if (options.nativeTransfers)
      for (const row of items) {
        const item = options.inventory.barterItemFacts(row.id, draft)
        if (!item) continue
        const price = originalPcBuyQuote({ item, ...options.social.barterFacts(current.lease.merchantId, draft) })
        if (price > 0) offers.push(Object.freeze({ offerId: randomBytes(16).toString('hex'), itemId: row.id, price }))
      }
    const pcItems = options.buyContent ? this.rows(options.inventory.pcSaleRows(draft)) : undefined,
      sellOffers: MerchantSaleOffer[] = [],
      merchantGold = options.gold.amount(current.lease.merchantId, draft)
    if (pcItems)
      for (const row of pcItems) {
        const quote = this.saleQuote(current, row.id, draft)
        if (quote !== null)
          sellOffers.push(
            Object.freeze({
              offerId: randomBytes(16).toString('hex'),
              itemId: row.id,
              price: Math.min(quote, merchantGold),
            }),
          )
      }
    const page = readMerchantPage({
      kind: 'merchant',
      closed: false,
      targetId: current.lease.merchantId,
      sessionId: current.lease.sessionId,
      stockId: current.lease.stockId,
      speaker: current.speaker,
      items,
      merchantGold,
      ...(options.nativeTransfers ? { offers, pcGold: options.gold.amount(current.actor.id, draft) } : {}),
      ...(pcItems ? { pcItems, sellOffers } : {}),
    })
    if (page.closed) fail('prepared browse unexpectedly closed')
    candidate.next = Object.freeze({
      ...current,
      offers: Object.freeze(offers),
      sellOffers: Object.freeze(sellOffers),
      viewSignature: JSON.stringify({
        items: page.items,
        pcItems: page.pcItems,
        merchantGold: page.merchantGold,
        pcGold: page.pcGold,
        offers: offers.map(({ itemId, price }) => ({ itemId, price })),
        sellOffers: sellOffers.map(({ itemId, price }) => ({ itemId, price })),
      }),
    })
    return page
  }
  private selected(
    socket: object,
    actor: AuthorityEntity,
    targetId: string,
    sessionId: string,
    offerId: string,
    direction: 'buy' | 'sell' = 'buy',
  ): { session: Session; offer: MerchantOffer | MerchantSaleOffer } {
    const session = this.session,
      offer = (direction === 'sell' ? session?.sellOffers : session?.offers)?.find(row => row.offerId === offerId)
    if (
      !session ||
      session.socket !== socket ||
      session.actor !== actor ||
      session.lease.merchantId !== targetId ||
      session.lease.sessionId !== sessionId ||
      !offer
    ) {
      throw Object.assign(new Error('Original merchant offer expired'), { code: 'MERCHANT_EXPIRED' })
    }
    return { session, offer }
  }
  private validatePurchase(session: Session, draft: ScriptTransactionDraft): void {
    const o = this.options,
      { actor, merchant } = session
    o.scripts.engine.assertDraft(draft)
    o.refresh.assertBindings(o.ownership, o.inventory, o.social, o.player)
    o.inventory.assertBindings(o.ownership, o.gold)
    o.scripts.assertBindings(o.ownership.bindingMap, o.player)
    o.social.assertPcItemStolenNoop()
    if (
      this.disposed ||
      this.session !== session ||
      actor !== o.player ||
      actor.map !== activeAuthorityMap(o.ownership.bindingMap) ||
      merchant.map !== actor.map ||
      o.mapEpoch() !== session.mapEpoch ||
      !samePosition(position(actor), [...session.actorLocation]) ||
      !samePosition(position(merchant), [...session.merchantLocation]) ||
      !originalTalkInRange('Pc', position(actor), position(merchant)) ||
      draft.objectIsOff(actor.id) ||
      actor.base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
      (actor.combatLife !== undefined && actor.combatLife !== 'conscious')
    )
      fail('purchase owner or pose changed')
    for (const [id, entity] of [
      [actor.id, actor],
      [merchant.sourcePath, merchant],
    ] as const) {
      const pose = draft.stationaryObjectPose(id)
      if (pose.mapId !== entity.map.id || !samePosition([...pose.location], position(entity)))
        fail('purchase has pending placement')
    }
    o.refresh.assertMerchant(merchant.sourcePath, draft)
    if (o.leaderId(merchant.sourcePath, draft) !== null || o.pcLeaderId(merchant.sourcePath, draft) !== null)
      fail('purchase merchant joined a party')
    const stock = o.ownership.owners.get(o.stockId)?.entity,
      pose = draft.stationaryObjectPose(o.stockId)
    if (
      !stock ||
      merchant.npc?.substituteInventoryId !== o.stockId ||
      stock.map !== merchant.map ||
      pose.mapId !== merchant.map.id ||
      Math.max(
        Math.abs(pose.location[0] - session.merchantLocation[0]),
        Math.abs(pose.location[1] - session.merchantLocation[1]),
      ) > 20
    )
      fail('purchase stock binding changed')
  }
  /** Positive marker only after a fresh no-hook validation of the exact old
   * lease/offer. Callers must also prove their rejected command is current. */
  offerUnchanged(
    socket: object,
    actor: AuthorityEntity,
    targetId: string,
    sessionId: string,
    offerId: string,
    direction: 'buy' | 'sell' = 'buy',
  ): boolean {
    let transaction
    try {
      const { session, offer } = this.selected(socket, actor, targetId, sessionId, offerId, direction)
      transaction = this.options.scripts.engine.prepareDraft(
        draft => {
          this.validatePurchase(session, draft)
          const item = this.options.ownership.itemView(offer.itemId, draft)
          if (direction === 'sell') {
            const quote = this.saleQuote(session, offer.itemId, draft)
            if (
              !item ||
              item.destroyed ||
              item.parent !== actor.sourcePath ||
              quote === null ||
              Math.min(quote, this.options.gold.amount(targetId, draft)) !== offer.price
            )
              fail('old sale quote is no longer current')
          } else {
            const facts = this.options.inventory.barterItemFacts(offer.itemId, draft)
            if (
              !item ||
              item.destroyed ||
              item.parent !== this.options.stockId ||
              !facts ||
              originalPcBuyQuote({ item: facts, ...this.options.social.barterFacts(targetId, draft) }) !== offer.price
            )
              fail('old quote is no longer current')
          }
          const candidate = this.candidate(draft),
            refreshed = this.page(candidate, draft)
          if (refreshed.closed || candidate.next?.viewSignature !== session.viewSignature)
            fail('old private view is no longer current')
        },
        { scriptId: 'engine:merchant-offer-validation', line: 0 },
      )
      transaction.rollback()
      return true
    } catch {
      try {
        transaction?.rollback()
      } catch {
        /* A failed rollback cannot certify an unchanged view. */
      }
      return false
    }
  }
  buy(
    socket: object,
    actor: AuthorityEntity,
    targetId: string,
    sessionId: string,
    offerId: string,
  ): { outcome: OriginalMerchantPurchaseResult; page?: MerchantPage; publicationFault?: string } {
    const { session, offer } = this.selected(socket, actor, targetId, sessionId, offerId),
      o = this.options
    if (!o.nativeTransfers) fail('native purchase transfer is unavailable')
    let outcome!: OriginalMerchantPurchaseResult, page: MerchantPage | undefined
    const invocation = {
      scriptId: 'engine:merchant-buy',
      line: 0,
      attacheeId: session.merchant.sourcePath,
      triggererId: actor.id,
      playerId: actor.id,
    }
    const transaction = o.scripts.engine.prepareDraft(
      draft => {
        const candidate = this.candidate(draft),
          original = o.ownership.itemView(offer.itemId, draft)?.entity
        const base = actor.base,
          map = actor.map,
          location = base.location,
          merchantBase = session.merchant.base
        const preflight = () => {
          if (
            this.disposed ||
            actor !== o.player ||
            actor.base !== base ||
            actor.map !== map ||
            base.location !== location ||
            map.entityManager.entities.get(actor.id) !== actor ||
            o.mapEpoch() !== session.mapEpoch ||
            !samePosition(position(actor), [...session.actorLocation]) ||
            session.merchant.base !== merchantBase ||
            session.merchant.map !== map ||
            !samePosition(position(session.merchant), [...session.merchantLocation]) ||
            (actor.scriptOff ?? base.flags.has('Off')) ||
            base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
            (actor.combatLife !== undefined && actor.combatLife !== 'conscious')
          )
            fail('purchase owner/source changed before commit')
          o.social.assertPcItemStolenNoop()
        }
        o.gold.transactions.contribute(draft, {
          allocations: () => [],
          preflight,
          seal: () => ({ preflight, apply: preflight, rollback() {} }),
          discard() {},
        })
        const assertDelivery = () => {
          this.validatePurchase(session, draft)
          const delivered = o.ownership.itemView(offer.itemId, draft)
          if (
            !original ||
            !delivered ||
            delivered.entity !== original ||
            delivered.destroyed ||
            delivered.parent !== actor.sourcePath ||
            !delivered.projectedInventory
          )
            fail('purchase delivery was redirected or destroyed')
        }
        outcome = stageOriginalMerchantPurchase({
          guard: action => draft.guard(action),
          validateOffer: () => {
            this.validatePurchase(session, draft)
            const selected = o.ownership.itemView(offer.itemId, draft),
              item = o.inventory.barterItemFacts(offer.itemId, draft)
            if (
              !selected ||
              selected.destroyed ||
              selected.parent !== o.stockId ||
              !item ||
              originalPcBuyQuote({ item, ...o.social.barterFacts(targetId, draft) }) !== offer.price
            )
              fail('purchase offer is stale')
          },
          quote: () => {
            const item = o.inventory.barterItemFacts(offer.itemId, draft) ?? fail('purchase item lacks source pricing')
            return {
              price: originalPcBuyQuote({ item, ...o.social.barterFacts(targetId, draft) }),
              worth: originalItemWorth(item),
            }
          },
          worth: () =>
            originalItemWorth(
              o.inventory.barterItemFacts(offer.itemId, draft) ?? fail('purchase item lacks source worth'),
            ),
          funds: () => o.gold.amount(actor.id, draft),
          transferGoods: () => o.nativeTransfers!.transfer(offer.itemId, actor.id, draft, invocation),
          transferPayment: amount => o.gold.transfer(actor.id, targetId, amount, draft, invocation),
          tradeReaction: profit => {
            o.social.stageTradeReaction(targetId, actor.id, profit, draft)
          },
          assertDelivery,
        })
        if (outcome.ok) {
          o.inventory.assertInventoryRepairNoop(actor.id, draft)
          const inventory = o.ownership.actorInventory(draft)
          if (inventory.code !== undefined) fail('final private PC inventory cannot be projected')
          const generation = ++this.generation,
            lease = Object.freeze({
              ...session.lease,
              sessionId: `${this.prefix}:${generation}`,
              ownerGeneration: generation,
            })
          candidate.next = Object.freeze({
            ...session,
            lease,
            offers: Object.freeze([]),
            sellOffers: Object.freeze([]),
            viewSignature: null,
          })
          page = this.page(candidate, draft)
        } else if (outcome.hooksRan) {
          // A legitimate native veto retains preceding hook effects. Expire the
          // old price view in that same transaction rather than erase the hooks.
          candidate.next = null
        }
      },
      { scriptId: invocation.scriptId, line: invocation.line },
    )
    if (!outcome.ok && !outcome.hooksRan) {
      transaction.rollback()
      return { outcome }
    }
    transaction.commit()
    let publicationFault: string | undefined
    try {
      transaction.flushEffects()
    } catch (error) {
      publicationFault =
        error instanceof Error ? error.message.slice(0, 500) : 'Purchase publication failed after commit'
    }
    if (transaction.publicationErrors.length)
      publicationFault ??= `${transaction.publicationErrors.length} script notifications failed after purchase commit`
    return { outcome, ...(page ? { page } : {}), ...(publicationFault ? { publicationFault } : {}) }
  }
  sell(
    socket: object,
    actor: AuthorityEntity,
    targetId: string,
    sessionId: string,
    offerId: string,
  ): { outcome: OriginalMerchantSaleResult; page?: MerchantPage; publicationFault?: string } {
    const { session, offer } = this.selected(socket, actor, targetId, sessionId, offerId, 'sell'),
      o = this.options
    if (!o.nativeTransfers || !o.buyContent || !o.buyRecipes) fail('native sale services are unavailable')
    let outcome!: OriginalMerchantSaleResult, page: MerchantPage | undefined
    const invocation = {
      scriptId: 'engine:merchant-sell',
      line: 0,
      attacheeId: targetId,
      triggererId: actor.id,
      playerId: actor.id,
    }
    const transaction = o.scripts.engine.prepareDraft(
      draft => {
        const candidate = this.candidate(draft),
          original = o.ownership.itemView(offer.itemId, draft)?.entity,
          base = actor.base,
          map = actor.map,
          location = base.location,
          merchantBase = session.merchant.base
        const preflight = () => {
          if (
            this.disposed ||
            actor !== o.player ||
            actor.base !== base ||
            actor.map !== map ||
            base.location !== location ||
            map.entityManager.entities.get(actor.id) !== actor ||
            o.mapEpoch() !== session.mapEpoch ||
            !samePosition(position(actor), [...session.actorLocation]) ||
            session.merchant.base !== merchantBase ||
            session.merchant.map !== map ||
            !samePosition(position(session.merchant), [...session.merchantLocation]) ||
            (actor.scriptOff ?? base.flags.has('Off')) ||
            base.flags.hasAny(['Destroyed', 'Inventory', 'DontDraw']) ||
            (actor.combatLife !== undefined && actor.combatLife !== 'conscious')
          )
            fail('sale owner/source changed before commit')
          o.social.assertPcItemStolenNoop()
          assertOriginalMerchantBuyContent(o.buyContent!, o.buyRecipes!)
        }
        o.gold.transactions.contribute(draft, {
          allocations: () => [],
          preflight,
          seal: () => ({ preflight, apply: preflight, rollback() {} }),
          discard() {},
        })
        const assertDelivery = () => {
          this.validatePurchase(session, draft)
          this.assertSaleHooksNoop(session, draft)
          const delivered = o.ownership.itemView(offer.itemId, draft)
          if (
            !original ||
            !delivered ||
            delivered.entity !== original ||
            delivered.destroyed ||
            delivered.parent !== o.stockId ||
            !delivered.projectedInventory
          )
            fail('sale delivery was redirected or destroyed')
        }
        outcome = stageOriginalMerchantSale({
          guard: action => draft.guard(action),
          validateOffer: () => {
            this.validatePurchase(session, draft)
            const item = o.ownership.itemView(offer.itemId, draft)
            if (
              !item ||
              item.destroyed ||
              item.parent !== actor.sourcePath ||
              !o.inventory.saleItemFacts(offer.itemId, draft)
            )
              fail('sale source changed')
          },
          quote: () => {
            const price = this.saleQuote(session, offer.itemId, draft)
            if (price === null || Math.min(price, o.gold.amount(targetId, draft)) !== offer.price)
              fail('sale offer is stale')
            return { quotedPrice: price, price: offer.price }
          },
          funds: () => o.gold.amount(targetId, draft),
          transferGoods: () => o.nativeTransfers!.transfer(offer.itemId, o.stockId, draft, invocation),
          worth: () =>
            originalItemWorth(
              o.inventory.barterItemFacts(offer.itemId, draft) ?? fail('sold item source worth disappeared'),
            ),
          transferPayment: amount => o.gold.transfer(targetId, actor.id, amount, draft, invocation),
          tradeReaction: profit => {
            o.social.stageTradeReaction(targetId, actor.id, profit, draft)
          },
          identifySoldItem: () => {
            o.ownership.identifyItems([offer.itemId], draft)
          },
          assertDelivery,
        })
        if (outcome.ok) {
          o.inventory.assertInventoryRepairNoop(actor.id, draft)
          o.inventory.assertInventoryRepairNoop(o.stockId, draft)
          const inventory = o.ownership.actorInventory(draft)
          if (inventory.code !== undefined) fail('final private PC inventory cannot be projected after sale')
          const generation = ++this.generation,
            lease = Object.freeze({
              ...session.lease,
              sessionId: `${this.prefix}:${generation}`,
              ownerGeneration: generation,
            })
          candidate.next = Object.freeze({
            ...session,
            lease,
            offers: Object.freeze([]),
            sellOffers: Object.freeze([]),
            viewSignature: null,
          })
          page = this.page(candidate, draft)
        } else candidate.next = null
      },
      { scriptId: invocation.scriptId, line: 0 },
    )
    transaction.commit()
    let publicationFault: string | undefined
    try {
      transaction.flushEffects()
    } catch (error) {
      publicationFault = error instanceof Error ? error.message.slice(0, 500) : 'Sale publication failed after commit'
    }
    if (transaction.publicationErrors.length)
      publicationFault ??= `${transaction.publicationErrors.length} script notifications failed after sale commit`
    return { outcome, ...(page ? { page } : {}), ...(publicationFault ? { publicationFault } : {}) }
  }
  close(socket: object, actor: AuthorityEntity, targetId: string, sessionId: string): MerchantPage {
    const current = this.session
    if (
      !current ||
      current.socket !== socket ||
      current.actor !== actor ||
      current.lease.merchantId !== targetId ||
      current.lease.sessionId !== sessionId
    ) {
      throw Object.assign(new Error('Original merchant session expired'), { code: 'MERCHANT_EXPIRED' })
    }
    const transaction = this.options.scripts.engine.prepareDraft(
      draft => {
        stageOriginalMerchantClose(this.leaseHost(draft), current.lease)
      },
      { scriptId: 'engine:merchant-close', line: 0 },
    )
    transaction.commit()
    transaction.flushEffects()
    return { kind: 'merchant', closed: true, targetId, sessionId }
  }
  invalidate(socket?: object): boolean {
    const current = this.session
    if (!current || (socket && current.socket !== socket)) return false
    this.close(current.socket, current.actor, current.lease.merchantId, current.lease.sessionId)
    return true
  }
  recordRevision(revision: number): void {
    if (this.session) this.boundRevision = revision
  }
  invalidateOnMutation(): void {
    if (this.session && this.boundRevision !== null) this.invalidate()
  }
  /** Connection teardown revokes private UI authority even when a gameplay
   * transaction cannot run. It cannot alter stock, currency or drag state. */
  retire(socket: object): void {
    if (this.session?.socket === socket) {
      this.session = null
      this.boundRevision = null
      this.generation++
    }
  }
  dispose(): void {
    this.session = null
    this.boundRevision = null
    this.disposed = true
  }
}
