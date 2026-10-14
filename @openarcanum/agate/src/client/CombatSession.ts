import { readCombatView, type CombatState, type CombatSnapshot } from './ClientCombatTypes'
import { isRecord, isInteger, isCurrentRevision, isSupersededRevision, errorMessage, type RevisionSnapshot } from './SessionTypes'

interface CombatClient {
  stopped: boolean; ready: boolean; player: { id: string }; combatState: CombatState | null
  authorityState: RevisionSnapshot & { combat?: CombatSnapshot; actors: { id: string; lastCommand?: { id: number; type?: string; status: string } | null }[] }
  authority: { nextId: number; combat(actorId: string): Promise<unknown>; attack(actorId: string, targetId: string, revision: number): Promise<unknown>; cancelAttack(actorId: string, revision: number): Promise<unknown> }
  authorityVisualReady?: Promise<unknown>; npcVisualReady?: Promise<unknown>
  events: { emit(name: string, state: CombatState | null): unknown }
  assertAuthorityCommandReady(options?: { allowPaused?: boolean; allowCombatAction?: boolean; allowUnable?: boolean; allowCombatRequest?: boolean }): void
  invalidateConversation(): void; clearContainerInspection(): void
}
interface Request { epoch: number; action: 'read' | 'attack' | 'cancel-attack'; commandId?: number; promise?: Promise<CombatState | null> }
const failure = (message: string, code = 'COMBAT_SUPERSEDED') => Object.assign(new Error(message), { code })

/** Only this session can publish the owner's validated target capabilities.
 * Public actor poses and the server clock remain the source of game effects. */
export default class CombatSession {
  private epoch = 0
  private pending: Request | null = null
  private publicState?: CombatSnapshot
  private refreshTimer?: ReturnType<typeof setTimeout>
  constructor(private readonly client: CombatClient) {}
  get busy(): boolean { return this.pending !== null }
  private set(state: CombatState): void {
    if (this.client.stopped) return
    this.client.combatState = state
    this.client.events.emit('Player:CombatUpdated', state)
  }
  private active(request: Request): void {
    if (this.client.stopped || !this.client.ready || request.epoch !== this.epoch || this.pending !== request) throw failure('Combat request was superseded')
  }
  invalidate(): void {
    this.epoch++; this.pending = null; clearTimeout(this.refreshTimer); this.refreshTimer = undefined
    this.set({ kind: 'combat', supported: false, status: 'stale', message: 'Refreshing restored combat state…' })
  }
  observe(snapshot: CombatSnapshot | undefined, revision: RevisionSnapshot): void {
    if (!snapshot) return
    if (this.publicState && this.publicState.epoch !== snapshot.epoch) this.invalidate()
    this.publicState = snapshot
    const state = this.client.combatState, own = snapshot.actors.find(row => row.id === this.client.player.id)
    if (state?.supported && own) {
      const stale = !this.pending && !isCurrentRevision(revision, state.revision)
      this.set({ ...state, actor: own, busy: own.action !== null,
        canCancel: own.life === 'conscious' && !!own.action && !own.action.resolved && snapshot.clockMs < own.action.impactAtMs,
        ...(stale ? { status: 'stale' as const, message: 'Refreshing available combat actions…' } : {}) })
    }
    if (!this.pending && (!state || !state.supported || !isCurrentRevision(revision, state.revision))) this.scheduleRefresh()
  }
  private scheduleRefresh(attempt = 0): void {
    if (this.refreshTimer || this.client.stopped || attempt >= 200) return
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined
      if (this.client.stopped || this.pending) return
      try { this.refresh().catch(() => {}) }
      catch (error) { if (isRecord(error) && error.code === 'BUSY') this.scheduleRefresh(attempt + 1) }
    }, 50)
  }
  refresh(): Promise<CombatState | null> {
    if (this.pending?.action === 'read') return this.pending.promise!
    this.client.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true })
    return this.fetch()
  }
  /** A load refreshes the private view while its outer checkpoint is settling. */
  fetch(): Promise<CombatState | null> {
    if (this.pending) return Promise.reject(failure('A combat request is already in progress', 'BUSY'))
    clearTimeout(this.refreshTimer); this.refreshTimer = undefined
    const request: Request = { epoch: this.epoch, action: 'read' }, previous = this.client.combatState
    this.pending = request
    this.set({ ...(previous || { kind: 'combat', supported: false }), status: 'pending', message: 'Refreshing combat actions…' })
    request.promise = (async () => {
      try {
        const response = await this.client.authority.combat(this.client.player.id)
        this.active(request)
        if (!isRecord(response) || response.status !== 'completed' || !isInteger(response.revision) || response.revision < 0 ||
            isSupersededRevision(this.client.authorityState, response.revision)) throw failure('Combat view was superseded')
        const view = readCombatView(response.result, this.client.player.id)
        this.set({ ...view, status: 'ready', revision: response.revision,
          message: view.supported ? view.outcome === 'victory' ? 'Encounter won.' : view.outcome === 'defeat' ?
            view.actor.life === 'unconscious' ? 'You are unconscious. Waiting for fatigue recovery…' : 'You have died. Load a checkpoint to continue.' :
            'Choose a nearby opponent to attack.' : 'Combat is unavailable in this module.' })
        return this.client.combatState
      } catch (error) {
        if (!this.client.stopped && request.epoch === this.epoch) this.set({ ...(this.client.combatState || { kind: 'combat', supported: false }),
          status: 'rejected', message: errorMessage(error) })
        throw error
      } finally { if (this.pending === request) this.pending = null }
    })()
    return request.promise
  }
  attack(targetId: string): Promise<CombatState | null> { return this.command('attack', targetId) }
  cancel(): Promise<CombatState | null> { return this.command('cancel-attack') }
  private async command(action: 'attack' | 'cancel-attack', targetId?: string): Promise<CombatState | null> {
    this.client.assertAuthorityCommandReady({ allowCombatAction: action === 'cancel-attack' })
    let state = this.client.combatState
    if (!state?.supported || state.status !== 'ready' || !isCurrentRevision(this.client.authorityState, state.revision)) {
      await this.refresh()
      this.client.assertAuthorityCommandReady({ allowCombatAction: action === 'cancel-attack' })
      state = this.client.combatState
    }
    if (!state?.supported || state.status !== 'ready' || !isCurrentRevision(this.client.authorityState, state.revision)) throw failure('Combat is unavailable', 'COMBAT_UNAVAILABLE')
    if (action === 'attack') {
      const target = state.targets.find(row => row.id === targetId)
      if (!target?.attackable) throw failure(target?.reason || 'Choose an advertised nearby opponent', 'ATTACK_UNAVAILABLE')
    } else if (!state.canCancel) throw failure('The current attack can no longer be cancelled', 'CANNOT_CANCEL_ATTACK')
    const request: Request = { epoch: this.epoch, action, commandId: this.client.authority.nextId }, revision = this.client.authorityState.revision
    this.pending = request; clearTimeout(this.refreshTimer); this.refreshTimer = undefined
    this.client.invalidateConversation(); this.client.clearContainerInspection()
    this.set({ ...state, status: 'pending', message: action === 'attack' ? 'Requesting attack…' : 'Cancelling attack…' })
    try {
      const response = await (action === 'attack' ? this.client.authority.attack(this.client.player.id, targetId!, revision) :
        this.client.authority.cancelAttack(this.client.player.id, revision))
      this.active(request)
      if (!isRecord(response) || !['accepted', 'completed'].includes(String(response.status)) || response.id !== request.commandId ||
          !isInteger(response.revision) || response.revision < revision) throw failure('Invalid combat acknowledgement', 'INVALID_COMBAT')
      const view = readCombatView(response.result, this.client.player.id)
      if (!view.supported) throw failure('Combat is unavailable', 'COMBAT_UNAVAILABLE')
      const deadline = performance.now() + 10000
      while (this.client.authorityState.revision < response.revision) {
        this.active(request)
        if (performance.now() >= deadline) throw failure('Combat snapshot did not arrive')
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      this.active(request)
      await Promise.all([this.client.authorityVisualReady, this.client.npcVisualReady])
      this.active(request)
      // Damage or a counterattack may legitimately supersede the initial ACK
      // while its atlas loads. Read the current private view; never retry it.
      if (isSupersededRevision(this.client.authorityState, response.revision)) {
        this.pending = null
        return this.fetch()
      }
      const summary = this.client.authorityState.actors.find(actor => actor.id === this.client.player.id)?.lastCommand
      if (!summary || summary.id !== request.commandId || summary.type !== action) throw failure('Combat snapshot did not confirm its intention')
      this.set({ ...view, status: 'ready', revision: response.revision, message: action === 'attack' ? 'Attack requested.' : 'Attack cancelled.' })
      return this.client.combatState
    } catch (error) {
      if (!this.client.stopped && request.epoch === this.epoch && this.pending === request) {
        this.pending = null
        try { await this.fetch() } catch { /* the independent read publishes its own error */ }
        const current = this.client.combatState
        if (current) this.set({ ...current, message: `${errorMessage(error)} ${current.message}` })
      }
      throw error
    } finally { if (this.pending === request) this.pending = null }
  }
  dispose(): void {
    this.epoch++; this.pending = null; clearTimeout(this.refreshTimer); this.refreshTimer = undefined
    this.publicState = undefined; this.client.combatState = null
  }
}
