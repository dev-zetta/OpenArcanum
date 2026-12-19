import type { CompanionOrder, CompanionState, CompanionView } from './ClientCompanionTypes'
import {
  isRecord,
  isInteger,
  isCurrentRevision,
  isSupersededRevision,
  errorMessage,
  type RevisionSnapshot,
} from './SessionTypes'

const orders: readonly CompanionOrder[] = ['follow', 'wait', 'patrol']
const order = (value: unknown): value is CompanionOrder => orders.some(candidate => candidate === value)
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && !!value.trim() && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value)
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  isRecord(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const failure = (message: string, code = 'COMPANIONS_SUPERSEDED') => Object.assign(new Error(message), { code })
const invalid = () => failure('Local server supplied invalid companion capabilities', 'INVALID_COMPANIONS')

export function readCompanions(value: unknown, ownerId: string): CompanionView[] {
  if (
    !exact(value, ['kind', 'companions']) ||
    value.kind !== 'companions' ||
    !Array.isArray(value.companions) ||
    value.companions.length > 128
  )
    throw invalid()
  const ids = new Set<string>()
  return value.companions.map(row => {
    if (
      !exact(row, ['id', 'label', 'ownerId', 'order', 'actions']) ||
      !text(row.id, 1024) ||
      ids.has(row.id) ||
      !text(row.label, 128) ||
      row.ownerId !== ownerId ||
      !order(row.order) ||
      !Array.isArray(row.actions) ||
      row.actions.length !== 3
    )
      throw invalid()
    ids.add(row.id)
    const seen = new Set<CompanionOrder>()
    const actions = row.actions.map(action => {
      if (
        !exact(action, ['order', 'available', 'reason']) ||
        !order(action.order) ||
        seen.has(action.order) ||
        typeof action.available !== 'boolean' ||
        (action.available ? action.reason !== null : !text(action.reason, 256)) ||
        (action.order === row.order && action.available)
      )
        throw invalid()
      seen.add(action.order)
      return { order: action.order, available: action.available, reason: action.reason as string | null }
    })
    return { id: row.id, label: row.label, ownerId, order: row.order, actions }
  })
}

interface CompanionClient {
  stopped: boolean
  ready: boolean
  player: { id: string }
  authorityState: RevisionSnapshot
  companionState: CompanionState | null
  world?: { entityManager: unknown }
  map?: unknown
  authority: {
    companions(actorId: string): Promise<unknown>
    companionOrder(actorId: string, targetId: string, order: CompanionOrder, expectedRevision: number): Promise<unknown>
  }
  events: { emit(name: string, state: CompanionState | null): unknown }
  assertAuthorityCommandReady(options?: {
    allowPaused?: boolean
    allowCombatAction?: boolean
    allowUnable?: boolean
  }): void
}
interface Request {
  epoch: number
  action: 'read' | 'order'
  current: () => boolean
  promise?: Promise<CompanionState | null>
}

export default class CompanionSession {
  private epoch = 0
  private pending: Request | null = null
  constructor(private readonly client: CompanionClient) {}
  get busy(): boolean {
    return this.pending !== null
  }
  /** Readonly projection acquisition does not lock player intentions. */
  get commandBusy(): boolean {
    return this.pending?.action === 'order'
  }
  private capture() {
    const client = this.client,
      player = client.player,
      actorId = player.id,
      authority = client.authority,
      world = client.world,
      manager = world?.entityManager,
      map = client.map,
      { mapId, mapEpoch, scriptEpoch } = client.authorityState
    return {
      actorId,
      authority,
      current: () =>
        client.player === player &&
        player.id === actorId &&
        client.authority === authority &&
        client.world === world &&
        client.world?.entityManager === manager &&
        client.map === map &&
        client.authorityState.mapId === mapId &&
        client.authorityState.mapEpoch === mapEpoch &&
        client.authorityState.scriptEpoch === scriptEpoch,
    }
  }
  private current(request: Request): boolean {
    return (
      !this.client.stopped &&
      this.client.ready &&
      request.epoch === this.epoch &&
      this.pending === request &&
      request.current()
    )
  }
  private set(state: CompanionState): void {
    if (this.client.stopped) return
    this.client.companionState = state
    this.client.events.emit('Player:CompanionsUpdated', state)
  }
  invalidate(): void {
    this.epoch++
    this.pending = null
    this.set({ status: 'stale', companions: [], message: 'Refresh companions to see current orders.' })
  }
  observe(snapshot: RevisionSnapshot): void {
    const state = this.client.companionState
    if (!this.pending && state?.status === 'ready' && (state.revision ?? -1) < snapshot.mutationRevision) {
      this.set({ ...state, status: 'stale', message: 'Refresh companions before giving another order.' })
    }
  }
  private active(request: Request): void {
    if (!this.current(request)) throw failure('Companion request was superseded')
  }
  private accept(
    request: Request,
    response: unknown,
    minimum: number,
    expected?: { id: string; order: CompanionOrder },
  ): CompanionState | null {
    if (!isRecord(response) || response.status !== 'completed')
      throw failure('Companion capabilities changed; refresh them')
    const revision = response.revision
    if (!isInteger(revision) || revision < minimum || isSupersededRevision(this.client.authorityState, revision))
      throw failure('Companion capabilities changed; refresh them')
    const companions = readCompanions(response.result, this.client.player.id)
    if (expected && companions.find(value => value.id === expected.id)?.order !== expected.order) throw invalid()
    this.active(request)
    if (isSupersededRevision(this.client.authorityState, revision))
      throw failure('Companion capabilities changed; refresh them')
    this.set({
      status: 'ready',
      companions,
      revision,
      message: companions.length ? 'Choose an order for your companion.' : 'No companions available.',
    })
    this.active(request)
    // Ready listeners may advance the same-world mutation floor while observe
    // defers to this pending request. Do not return the now-stale projection.
    if (isSupersededRevision(this.client.authorityState, revision))
      throw failure('Companion capabilities changed; refresh them')
    return this.client.companionState
  }
  refresh(): Promise<CompanionState | null> {
    if (this.pending?.action === 'read') return this.pending.promise!
    this.client.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true })
    return this.fetch()
  }
  /** Used after a completed load while its outer checkpoint action is settling. */
  fetch(): Promise<CompanionState | null> {
    if (this.pending) return Promise.reject(failure('A companion action is already in progress', 'BUSY'))
    const captured = this.capture(),
      request: Request = { epoch: this.epoch, action: 'read', current: captured.current },
      prior = this.client.companionState
    let resolve!: (value: CompanionState | null) => void, reject!: (error: unknown) => void
    request.promise = new Promise((yes, no) => {
      resolve = yes
      reject = no
    })
    this.pending = request
    // Publish the coalescing Promise before any state event or provider can
    // reenter. A synchronous publication fault still releases this request.
    const run = async () => {
      try {
        this.active(request)
        this.set({
          status: 'pending',
          pendingAction: 'read',
          companions: prior?.companions || [],
          message: 'Refreshing companions…',
        })
        this.active(request)
        const response = await captured.authority.companions(captured.actorId)
        this.active(request)
        return this.accept(request, response, 0)
      } catch (error) {
        if (!this.current(request)) throw Object.assign(failure('Companion request was superseded'), { cause: error })
        this.set({ status: 'rejected', companions: prior?.companions || [], message: errorMessage(error) })
        throw error
      } finally {
        if (this.pending === request) this.pending = null
      }
    }
    run().then(resolve, reject)
    return request.promise
  }
  async order(targetId: string, requested: CompanionOrder): Promise<CompanionState | null> {
    this.client.assertAuthorityCommandReady()
    if (this.pending) throw failure('A companion action is already in progress', 'BUSY')
    const state = this.client.companionState
    if (state?.status !== 'ready' || !isCurrentRevision(this.client.authorityState, state.revision))
      throw failure('Refresh companions before giving an order', 'STALE_REVISION')
    const companion = state.companions.find(value => value.id === targetId),
      capability = companion?.actions.find(value => value.order === requested)
    if (!order(requested) || !capability?.available)
      throw failure(capability?.reason || 'This companion order is unavailable', 'COMPANION_ORDER_UNAVAILABLE')
    const captured = this.capture(),
      request: Request = { epoch: this.epoch, action: 'order', current: captured.current }
    this.pending = request
    try {
      this.set({ ...state, status: 'pending', pendingAction: 'order', message: 'Giving companion order…' })
      this.active(request)
      const response = await captured.authority.companionOrder(captured.actorId, targetId, requested, state.revision)
      this.active(request)
      return this.accept(request, response, state.revision, { id: targetId, order: requested })
    } catch (error) {
      if (!this.current(request)) throw Object.assign(failure('Companion request was superseded'), { cause: error })
      this.set({
        ...state,
        status: 'rejected',
        message: `${errorMessage(error)} Refresh companions before trying again.`,
      })
      throw error
    } finally {
      if (this.pending === request) this.pending = null
    }
  }
  dispose(): void {
    this.epoch++
    this.pending = null
    this.client.companionState = null
  }
}
