import { readCombatView, type CombatState, type CombatSnapshot } from './ClientCombatTypes'
import {
  isRecord,
  isInteger,
  isCurrentRevision,
  isSupersededRevision,
  errorMessage,
  isActorMoving,
  isCombatApproach,
  type SessionActor,
  type RevisionSnapshot,
} from './SessionTypes'

interface CombatClient {
  stopped: boolean
  ready: boolean
  player: { id: string }
  combatState: CombatState | null
  world?: { entityManager: unknown }
  map?: unknown
  preparingMovement?: boolean
  movement?: unknown
  authorityState: RevisionSnapshot & { combat?: CombatSnapshot; actors: (SessionActor & { id: string })[] }
  authority: {
    nextId: number
    combat(actorId: string): Promise<unknown>
    attack(actorId: string, targetId: string, revision: number): Promise<unknown>
    cancelAttack(actorId: string, revision: number): Promise<unknown>
  }
  authorityVisualReady?: Promise<unknown>
  npcVisualReady?: Promise<unknown>
  events: { emit(name: string, state: CombatState | null): unknown }
  assertAuthorityCommandReady(options?: {
    allowPaused?: boolean
    allowCombatAction?: boolean
    allowUnable?: boolean
    allowCombatRequest?: boolean
    allowCombatApproach?: boolean
    allowMovementRetarget?: boolean
  }): void
  invalidateConversation(): void
  clearContainerInspection(): void
}
interface Request {
  epoch: number
  action: 'read' | 'attack' | 'cancel-attack'
  commandId?: number
  promise?: Promise<CombatState | null>
  readCurrent?: () => boolean
}
const failure = (message: string, code = 'COMBAT_SUPERSEDED') => Object.assign(new Error(message), { code })

/** Only this session can publish the owner's validated target capabilities.
 * Public actor poses and the server clock remain the source of game effects. */
export default class CombatSession {
  private epoch = 0
  private pending: Request | null = null
  private publicState?: CombatSnapshot
  private refreshTimer?: ReturnType<typeof setTimeout>
  constructor(private readonly client: CombatClient) {}
  get busy(): boolean {
    return this.pending !== null
  }
  /** Private status reads retain their UI pending state without locking intentions. */
  get commandBusy(): boolean {
    return !!this.pending && this.pending.action !== 'read'
  }
  private set(state: CombatState): void {
    if (this.client.stopped) return
    this.client.combatState = state
    this.client.events.emit('Player:CombatUpdated', state)
  }
  private current(request: Request): boolean {
    return (
      !this.client.stopped &&
      this.client.ready &&
      request.epoch === this.epoch &&
      this.pending === request &&
      (!request.readCurrent || request.readCurrent())
    )
  }
  private active(request: Request): void {
    if (!this.current(request)) throw failure('Combat request was superseded')
  }
  /** Retire pre-move target capabilities before the movement RPC can yield. */
  invalidateForMovement(): void {
    if (this.commandBusy) throw failure('A combat request is already in progress', 'BUSY')
    this.epoch++
    this.pending = null
    clearTimeout(this.refreshTimer)
    this.refreshTimer = undefined
    this.set({
      kind: 'combat',
      supported: false,
      status: 'stale',
      message: 'Refreshing combat actions after movement…',
    })
    // Also recovers a rejected move in a quiet world with no subsequent snapshot.
    this.scheduleRefresh()
  }
  invalidate(): void {
    this.epoch++
    this.pending = null
    clearTimeout(this.refreshTimer)
    this.refreshTimer = undefined
    this.set({ kind: 'combat', supported: false, status: 'stale', message: 'Refreshing restored combat state…' })
  }
  observe(snapshot: CombatSnapshot | undefined, revision: RevisionSnapshot): void {
    const native = this.client.combatState
    if (native?.supported && native.backend === 'source-native') {
      if (!this.pending && !isCurrentRevision(revision, native.revision)) this.scheduleRefresh()
      return
    }
    if (!snapshot) {
      const actor = this.client.authorityState.actors.find(row => row.id === this.client.player.id)
      // Arrival can wake a stale Source view after the movement retry window.
      if (native?.status === 'stale' && !this.pending && actor?.sourcePose && !isActorMoving(actor))
        this.scheduleRefresh()
      return
    }
    if (this.publicState && this.publicState.epoch !== snapshot.epoch) this.invalidate()
    this.publicState = snapshot
    const state = this.client.combatState,
      own = snapshot.actors.find(row => row.id === this.client.player.id),
      command = this.client.authorityState.actors.find(row => row.id === this.client.player.id)?.lastCommand,
      interruption = command?.type === 'attack' && command.status === 'interrupted' ? command.message : undefined
    if (state?.supported && own) {
      const stale = !this.pending && !isCurrentRevision(revision, state.revision)
      const approaching = isCombatApproach(
        this.client.authorityState.actors.find(row => row.id === this.client.player.id),
      )
      this.set({
        ...state,
        actor: own,
        busy: approaching || own.action !== null,
        canCancel:
          own.life === 'conscious' &&
          (approaching || (!!own.action && !own.action.resolved && snapshot.clockMs < own.action.impactAtMs)),
        ...(stale ? { status: 'stale' as const, message: 'Refreshing available combat actions…' } : {}),
        ...(interruption ? { message: interruption } : {}),
      })
    }
    if (!this.pending && (!state || !state.supported || !isCurrentRevision(revision, state.revision)))
      this.scheduleRefresh()
  }
  private scheduleRefresh(attempt = 0): void {
    if (this.refreshTimer || this.client.stopped || attempt >= 200) return
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined
      if (this.client.stopped || this.pending) return
      try {
        this.refresh().catch(() => {})
      } catch (error) {
        if (isRecord(error) && error.code === 'BUSY') this.scheduleRefresh(attempt + 1)
      }
    }, 50)
  }
  refresh(options?: { forAttack?: boolean }): Promise<CombatState | null> {
    if (this.pending?.action === 'read') return this.pending.promise!
    const actor = this.client.authorityState?.actors?.find(row => row.id === this.client.player?.id)
    const hasSourcePose = Boolean(actor?.sourcePose)
    const allowMoveInterrupt = Boolean(options?.forAttack) && !hasSourcePose && !this.client.preparingMovement
    this.client.assertAuthorityCommandReady({
      allowPaused: true,
      allowCombatAction: true,
      allowUnable: true,
      allowCombatApproach: true,
      ...(allowMoveInterrupt ? { allowMovementRetarget: true } : {}),
    })
    return this.fetch(allowMoveInterrupt)
  }
  /** A load refreshes the private view while its outer checkpoint is settling. */
  fetch(allowMoveInterrupt = false): Promise<CombatState | null> {
    if (this.pending) return Promise.reject(failure('A combat request is already in progress', 'BUSY'))
    clearTimeout(this.refreshTimer)
    this.refreshTimer = undefined
    const client = this.client,
      player = client.player,
      actorId = player.id,
      authority = client.authority,
      world = client.world,
      manager = world?.entityManager,
      map = client.map,
      { mapId, mapEpoch, scriptEpoch } = client.authorityState,
      combatEpoch = client.authorityState.combat?.epoch,
      approachActor = client.authorityState.actors.find(row => row.id === actorId),
      approachId = isCombatApproach(approachActor) ? approachActor!.lastCommand!.id : undefined,
      initialClientMove = client.movement,
      initialMoveId = (approachActor?.movement as { commandId?: number } | null | undefined)?.commandId
    const readCurrent = () =>
      client.player === player &&
      player.id === actorId &&
      client.authority === authority &&
      client.world === world &&
      client.world?.entityManager === manager &&
      client.map === map &&
      client.authorityState.mapId === mapId &&
      client.authorityState.mapEpoch === mapEpoch &&
      client.authorityState.scriptEpoch === scriptEpoch &&
      client.authorityState.combat?.epoch === combatEpoch &&
      !client.preparingMovement &&
      (allowMoveInterrupt
        ? client.movement === initialClientMove &&
          (
            client.authorityState.actors.find(row => row.id === actorId)?.movement as
              | { commandId?: number }
              | null
              | undefined
          )?.commandId === initialMoveId
        : !client.movement &&
          (approachId === undefined
            ? !isActorMoving(client.authorityState.actors.find(row => row.id === actorId))
            : isCombatApproach(client.authorityState.actors.find(row => row.id === actorId)) &&
              client.authorityState.actors.find(row => row.id === actorId)!.lastCommand!.id === approachId))
    const request: Request = { epoch: this.epoch, action: 'read', readCurrent },
      previous = this.client.combatState
    this.pending = request
    this.set({
      ...(previous || { kind: 'combat', supported: false }),
      status: 'pending',
      message: 'Refreshing combat actions…',
    })
    request.promise = (async () => {
      try {
        this.active(request)
        const response = await authority.combat(actorId)
        this.active(request)
        if (
          !isRecord(response) ||
          response.status !== 'completed' ||
          !isInteger(response.revision) ||
          response.revision < 0 ||
          isSupersededRevision(this.client.authorityState, response.revision)
        )
          throw failure('Combat view was superseded')
        const view = readCombatView(response.result, actorId, approachId !== undefined)
        const command = client.authorityState.actors.find(row => row.id === actorId)?.lastCommand,
          interruption = command?.type === 'attack' && command.status === 'interrupted' ? command.message : undefined
        this.set({
          ...view,
          status: 'ready',
          revision: response.revision,
          message: view.supported
            ? interruption ||
              (view.outcome === 'victory'
                ? 'Encounter won.'
                : view.outcome === 'defeat'
                  ? view.actor.life === 'unconscious'
                    ? 'You are unconscious. Waiting for fatigue recovery…'
                    : 'You have died. Load a checkpoint to continue.'
                  : view.backend === 'source-native'
                    ? 'Choose a nearby opponent to attack.'
                    : 'Choose an opponent to approach and attack.')
            : 'Combat is unavailable in this module.',
        })
        return this.client.combatState
      } catch (error) {
        if (this.current(request))
          this.set({
            ...(this.client.combatState || { kind: 'combat', supported: false }),
            status: 'rejected',
            message: errorMessage(error),
          })
        throw error
      } finally {
        if (this.pending === request) {
          this.pending = null
          if (!readCurrent()) this.scheduleRefresh()
        }
      }
    })()
    return request.promise
  }
  attack(targetId: string): Promise<CombatState | null> {
    return this.command('attack', targetId)
  }
  cancel(): Promise<CombatState | null> {
    return this.command('cancel-attack')
  }
  private async command(action: 'attack' | 'cancel-attack', targetId?: string): Promise<CombatState | null> {
    const ownActor = () => this.client.authorityState?.actors?.find(row => row.id === this.client.player?.id)
    const hasSourcePose = () => Boolean(ownActor()?.sourcePose)
    const hasUncommittedSnapshotWindup = () => {
      const snap = this.client.authorityState?.combat
      const own = snap?.actors.find(row => row.id === this.client.player?.id)
      return Boolean(own?.action && !own.action.resolved && snap && snap.clockMs < own.action.impactAtMs)
    }
    const canInterruptAttack = () =>
      action === 'cancel-attack' ||
      (!hasSourcePose() &&
        (hasUncommittedSnapshotWindup() ||
          Boolean(
            this.client.combatState?.supported &&
              this.client.combatState.backend !== 'source-native' &&
              this.client.combatState.canCancel,
          )))
    this.client.assertAuthorityCommandReady({
      allowCombatAction: canInterruptAttack(),
      allowCombatApproach: action === 'cancel-attack' || !hasSourcePose(),
      allowMovementRetarget: action === 'attack' && !hasSourcePose() && !this.client.preparingMovement,
    })
    const maySubmit = (view: CombatState | null): view is Extract<CombatState, { supported: true }> => {
      if (!view?.supported) return false
      // Source combat authenticates the map and script epoch and rechecks the
      // selected opponent when the queued intention runs. An intervening tick
      // must not turn a click on an advertised target into another status read.
      if (
        action === 'attack' &&
        view.backend === 'source-native' &&
        isInteger(view.revision) &&
        view.revision >= 0 &&
        view.revision <= this.client.authorityState.revision
      ) {
        return view.status === 'ready' || (view.status === 'pending' && this.pending?.action === 'read')
      }
      return view.status === 'ready' && isCurrentRevision(this.client.authorityState, view.revision)
    }
    let state = this.client.combatState
    if (!maySubmit(state)) {
      await this.refresh({ forAttack: action === 'attack' })
      this.client.assertAuthorityCommandReady({
        allowCombatAction: canInterruptAttack(),
        allowCombatApproach: action === 'cancel-attack' || !hasSourcePose(),
        allowMovementRetarget: action === 'attack' && !hasSourcePose() && !this.client.preparingMovement,
      })
      state = this.client.combatState
    }
    if (!maySubmit(state)) throw failure('Combat is unavailable', 'COMBAT_UNAVAILABLE')
    if (action === 'attack') {
      const target = state.targets.find(row => row.id === targetId)
      if (!target?.attackable)
        throw failure(target?.reason || 'Choose an advertised nearby opponent', 'ATTACK_UNAVAILABLE')
    } else if (!state.canCancel) throw failure('The current attack can no longer be cancelled', 'CANNOT_CANCEL_ATTACK')
    const request: Request = { epoch: this.epoch, action, commandId: this.client.authority.nextId },
      revision = this.client.authorityState.revision
    this.pending = request
    clearTimeout(this.refreshTimer)
    this.refreshTimer = undefined
    this.client.invalidateConversation()
    this.client.clearContainerInspection()
    this.set({
      ...state,
      status: 'pending',
      message: action === 'attack' ? 'Requesting attack…' : 'Cancelling attack…',
    })
    try {
      const response = await (action === 'attack'
        ? this.client.authority.attack(this.client.player.id, targetId!, revision)
        : this.client.authority.cancelAttack(this.client.player.id, revision))
      this.active(request)
      if (
        !isRecord(response) ||
        !['accepted', 'completed'].includes(String(response.status)) ||
        response.id !== request.commandId ||
        !isInteger(response.revision) ||
        response.revision < revision
      )
        throw failure('Invalid combat acknowledgement', 'INVALID_COMBAT')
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
      if (!summary || summary.id !== request.commandId || summary.type !== action)
        throw failure('Combat snapshot did not confirm its intention')
      const approaching = isCombatApproach(
          this.client.authorityState.actors.find(actor => actor.id === this.client.player.id),
        ),
        view = readCombatView(response.result, this.client.player.id, approaching)
      if (!view.supported) throw failure('Combat is unavailable', 'COMBAT_UNAVAILABLE')
      if (action === 'cancel-attack' && view.backend === 'source-native') {
        // The prepared cancellation ACK intentionally withholds next-attack
        // admission until its original pose cleanup has committed.
        this.pending = null
        return this.fetch()
      }
      this.set({
        ...view,
        status: 'ready',
        revision: response.revision,
        message:
          action === 'attack' ? (approaching ? 'Approaching opponent…' : 'Attack requested.') : 'Attack cancelled.',
      })
      return this.client.combatState
    } catch (error) {
      if (!this.client.stopped && request.epoch === this.epoch && this.pending === request) {
        this.pending = null
        try {
          await this.fetch()
        } catch {
          /* the independent read publishes its own error */
        }
        const current = this.client.combatState
        if (current) this.set({ ...current, message: `${errorMessage(error)} ${current.message}` })
      }
      throw error
    } finally {
      if (this.pending === request) this.pending = null
    }
  }
  dispose(): void {
    this.epoch++
    this.pending = null
    clearTimeout(this.refreshTimer)
    this.refreshTimer = undefined
    this.publicState = undefined
    this.client.combatState = null
  }
}
