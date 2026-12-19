// SPDX-License-Identifier: GPL-3.0-or-later
import { readMerchantPage } from '../shared/trade/Merchant'
import {
  isActorMoving,
  errorMessage,
  isInteger,
  isRecord,
  isSupersededRevision,
  type MerchantState,
  type RevisionSnapshot,
  type SessionActor,
} from './SessionTypes'

interface MerchantClient {
  stopped: boolean
  ready: boolean
  player: { id: string }
  authorityState: RevisionSnapshot & { conversationTargets?: unknown }
  merchantState: MerchantState | null
  authority: {
    nextId: number
    closeMerchant(actorId: string, targetId: string, sessionId: string): Promise<unknown>
    buyMerchant?(
      actorId: string,
      targetId: string,
      sessionId: string,
      offerId: string,
      expectedRevision: number,
    ): Promise<unknown>
    sellMerchant?(
      actorId: string,
      targetId: string,
      sessionId: string,
      offerId: string,
      expectedRevision: number,
    ): Promise<unknown>
  }
  events: { emit(name: string, value: unknown): unknown }
  assertAuthorityCommandReady(options?: {
    allowPaused?: boolean
    allowCombatAction?: boolean
    allowUnable?: boolean
  }): void
}
interface Lease {
  targetId: string
  sessionId: string
  actorId: string
  revision: number
  mapId?: string
  mapEpoch?: number
  scriptEpoch?: number
}
interface Request {
  epoch: number
  commandId: number
  lease: Lease
  revision: number
  kind: 'close' | 'buy' | 'sell'
  ownMutationRevision?: number
}
const failure = (message: string, code = 'MERCHANT_SUPERSEDED') => Object.assign(new Error(message), { code })

/** The only opening path is a validated private ACK from an offered dialogue B
 * reply. There is no open/inspect request and no automatic close retry. */
export default class MerchantSession {
  private epoch = 0
  private lease: Lease | null = null
  private pending: Request | null = null
  constructor(private readonly client: MerchantClient) {}
  get busy(): boolean {
    return this.pending !== null
  }
  private set(state: MerchantState): void {
    if (this.client.stopped) return
    this.client.merchantState = state
    this.client.events.emit('Player:MerchantUpdated', state)
  }
  private sameWorld(lease: Lease): boolean {
    const c = this.client,
      world = c.authorityState
    return (
      lease.actorId === c.player.id &&
      lease.mapId === world.mapId &&
      lease.mapEpoch === world.mapEpoch &&
      lease.scriptEpoch === world.scriptEpoch
    )
  }
  invalidate(message = 'Merchant session ended. Talk again to browse current stock.'): void {
    this.epoch++
    if (!this.client.merchantState || this.client.merchantState.status === 'closed') return
    // Keep only the opaque close capability. Old stock, Gold and ART metadata
    // are discarded immediately when the authoritative view becomes stale.
    this.set({
      status: 'stale',
      targetId: this.lease?.targetId ?? this.client.merchantState.targetId,
      sessionId: this.lease?.sessionId,
      message,
      items: [],
    })
  }
  revoke(message = 'Merchant session ended.'): void {
    this.lease = null
    this.invalidate(message)
  }
  observe(snapshot: RevisionSnapshot & { conversationTargets?: unknown }, actor: SessionActor): void {
    const lease = this.lease
    if (!lease) return
    if (!this.sameWorld(lease)) {
      this.revoke('You changed worlds. Talk to a merchant in this area.')
      return
    }
    if (
      isActorMoving(actor) ||
      (Array.isArray(snapshot.conversationTargets) &&
        !snapshot.conversationTargets.some(value => isRecord(value) && value.id === lease.targetId))
    ) {
      this.revoke('The merchant is no longer available. Talk again when nearby.')
      return
    }
    const pending = this.pending,
      ownCommand =
        pending &&
        actor.lastCommand?.id === pending.commandId &&
        actor.lastCommand.type === `${pending.kind}-merchant` &&
        actor.lastCommand.status === 'completed'
    if (ownCommand && pending.ownMutationRevision === undefined) pending.ownMutationRevision = snapshot.mutationRevision
    const floor = pending?.ownMutationRevision ?? pending?.revision ?? lease.revision
    // Only the first exact own publication may advance the observation floor.
    // A later idle mutation can retain lastCommand and must still retire it.
    if (snapshot.mutationRevision > floor && this.client.merchantState?.status !== 'stale') this.invalidate()
  }
  acceptOpen(response: unknown, targetId: string, minimumRevision: number): MerchantState | null {
    const c = this.client
    if (c.stopped || !c.ready || this.pending) throw failure('Merchant reply was superseded')
    if (
      !isRecord(response) ||
      response.status !== 'completed' ||
      !isInteger(response.revision) ||
      response.revision < minimumRevision ||
      isSupersededRevision(c.authorityState, response.revision)
    )
      throw failure('Merchant reply was superseded')
    const page = readMerchantPage(response.result)
    if (page.closed || page.targetId !== targetId)
      throw failure('Local server supplied an invalid merchant opening', 'INVALID_MERCHANT')
    if (
      Array.isArray(c.authorityState.conversationTargets) &&
      !c.authorityState.conversationTargets.some(value => isRecord(value) && value.id === targetId)
    ) {
      throw failure('The merchant became unavailable before its reply arrived')
    }
    this.epoch++
    this.lease = {
      targetId,
      sessionId: page.sessionId,
      actorId: c.player.id,
      revision: response.revision,
      mapId: c.authorityState.mapId,
      mapEpoch: c.authorityState.mapEpoch,
      scriptEpoch: c.authorityState.scriptEpoch,
    }
    this.set({
      ...page,
      status: 'ready',
      revision: response.revision,
      message: 'Browse stock. Close to return to the world.',
    })
    return c.merchantState
  }
  close(): Promise<MerchantState | null> {
    const c = this.client
    if (this.pending) throw failure('A merchant action is already in progress', 'BUSY')
    const lease = this.lease
    if (!lease) {
      this.epoch++
      this.set({ status: 'closed', message: 'Merchant closed.', items: [] })
      return Promise.resolve(c.merchantState)
    }
    c.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true })
    if (!this.sameWorld(lease)) {
      this.revoke()
      return Promise.reject(failure('Merchant belongs to a departed world'))
    }
    const request: Request = {
      epoch: this.epoch,
      commandId: c.authority.nextId,
      lease,
      kind: 'close',
      revision: Math.max(lease.revision, c.authorityState.mutationRevision),
    }
    this.pending = request
    this.set({
      status: 'pending',
      targetId: lease.targetId,
      sessionId: lease.sessionId,
      message: 'Closing merchant…',
      items: [],
    })
    return (async () => {
      try {
        const response = await c.authority.closeMerchant(c.player.id, lease.targetId, lease.sessionId)
        this.active(request)
        if (
          !isRecord(response) ||
          response.status !== 'completed' ||
          !isInteger(response.revision) ||
          response.revision < lease.revision ||
          isSupersededRevision(c.authorityState, response.revision)
        )
          throw failure('Merchant closure was superseded')
        const page = readMerchantPage(response.result)
        if (!page.closed || page.targetId !== lease.targetId || page.sessionId !== lease.sessionId)
          throw failure('Local server did not confirm this merchant closure', 'INVALID_MERCHANT')
        this.lease = null
        this.epoch++
        this.set({ status: 'closed', targetId: lease.targetId, message: 'Merchant closed.', items: [] })
        return c.merchantState
      } catch (error) {
        if (!c.stopped && request.epoch === this.epoch && this.pending === request && this.lease === lease) {
          if (isRecord(error) && error.code === 'MERCHANT_EXPIRED' && this.sameWorld(lease)) {
            this.lease = null
            this.epoch++
            this.set({ status: 'closed', targetId: lease.targetId, message: 'Merchant closed.', items: [] })
            return c.merchantState
          }
          this.invalidate()
          this.set({
            status: 'rejected',
            targetId: lease.targetId,
            sessionId: lease.sessionId,
            message: `${errorMessage(error)} Merchant closure was not confirmed.`,
            items: [],
          })
        }
        throw error
      } finally {
        if (this.pending === request) this.pending = null
      }
    })()
  }
  buy(offerId: string): Promise<MerchantState | null> {
    return this.trade('buy', offerId)
  }
  sell(offerId: string): Promise<MerchantState | null> {
    return this.trade('sell', offerId)
  }
  private trade(kind: 'buy' | 'sell', offerId: string): Promise<MerchantState | null> {
    const c = this.client,
      lease = this.lease,
      before = c.merchantState
    if (this.pending) throw failure('A merchant action is already in progress', 'BUSY')
    if (
      !lease ||
      before?.status !== 'ready' ||
      !before.offers ||
      before.pcGold === undefined ||
      !this.sameWorld(lease) ||
      c.authorityState.mutationRevision > lease.revision ||
      (kind === 'sell' && (!before.pcItems || !before.sellOffers))
    ) {
      if (lease) this.invalidate()
      throw failure('This merchant offer is no longer current')
    }
    const offer = (kind === 'buy' ? before.offers : before.sellOffers)?.find(value => value.offerId === offerId)
    const send = kind === 'buy' ? c.authority.buyMerchant : c.authority.sellMerchant
    if (!offer || typeof send !== 'function') throw failure('Choose a current server offer', 'INVALID_MERCHANT_OFFER')
    c.assertAuthorityCommandReady()
    const request: Request = {
      epoch: this.epoch,
      commandId: c.authority.nextId,
      lease,
      kind,
      revision: c.authorityState.revision,
    }
    this.pending = request
    this.set({
      status: 'pending',
      targetId: lease.targetId,
      sessionId: lease.sessionId,
      items: [],
      message: kind === 'buy' ? 'Buying item…' : 'Selling item…',
    })
    return (async () => {
      try {
        const response = await send.call(
          c.authority,
          c.player.id,
          lease.targetId,
          lease.sessionId,
          offer.offerId,
          request.revision,
        )
        this.active(request)
        if (
          !isRecord(response) ||
          response.status !== 'completed' ||
          !isInteger(response.revision) ||
          response.revision < request.revision ||
          isSupersededRevision(c.authorityState, response.revision)
        )
          throw failure('Merchant trade was superseded')
        const page = readMerchantPage(response.result)
        if (
          page.closed ||
          page.targetId !== lease.targetId ||
          page.stockId !== before.stockId ||
          page.sessionId === lease.sessionId ||
          !page.offers ||
          page.pcGold === undefined ||
          (before.pcItems && (!page.pcItems || !page.sellOffers)) ||
          (kind === 'buy' ? page.items : (page.pcItems ?? [])).some(item => item.id === offer.itemId) ||
          page.offers.some(value => value.offerId === offer.offerId) ||
          page.sellOffers?.some(value => value.offerId === offer.offerId)
        ) {
          throw failure('Local server did not confirm this merchant trade', 'INVALID_MERCHANT')
        }
        this.epoch++
        this.lease = { ...lease, sessionId: page.sessionId, revision: response.revision }
        this.set({
          ...page,
          status: 'ready',
          revision: response.revision,
          message: kind === 'buy' ? 'Purchase complete. Browse current stock.' : 'Sale complete. Browse current stock.',
        })
        return c.merchantState
      } catch (error) {
        if (!c.stopped && request.epoch === this.epoch && this.pending === request && this.lease === lease) {
          if (
            isRecord(error) &&
            error.merchantUnchanged === true &&
            isInteger(error.revision) &&
            error.revision >= request.revision &&
            !isSupersededRevision(c.authorityState, error.revision) &&
            this.sameWorld(lease)
          ) {
            this.set({ ...before, message: errorMessage(error) })
          } else {
            this.invalidate()
            this.set({
              status: 'rejected',
              targetId: lease.targetId,
              sessionId: lease.sessionId,
              items: [],
              message: `${errorMessage(error)} ${kind === 'buy' ? 'Purchase' : 'Sale'} was not confirmed. Close and talk again before trading.`,
            })
          }
        }
        throw error
      } finally {
        if (this.pending === request) this.pending = null
      }
    })()
  }
  private active(request: Request): void {
    if (
      this.client.stopped ||
      !this.client.ready ||
      this.pending !== request ||
      this.epoch !== request.epoch ||
      this.lease !== request.lease ||
      !this.sameWorld(request.lease)
    )
      throw failure('Merchant request was superseded')
  }
  dispose(): void {
    this.epoch++
    this.lease = null
    this.pending = null
    this.client.merchantState = null
  }
}
