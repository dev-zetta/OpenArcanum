// Private dialogue pages are capabilities, not client-authored quest state.
// This adapter never retries a reply after an uncertain acknowledgement.
import { readCharacterView } from './CharacterSession'
import {
  errorMessage,
  isInteger,
  isRecord,
  isCurrentRevision,
  isSupersededRevision,
  type CharacterView,
  type ConversationOption,
  type ConversationRequest,
  type ConversationState,
  type ConversationTarget,
  type JournalRequest,
  type JournalState,
  type QuestEntry,
  type SessionActor,
  type SessionClient,
  type SessionSnapshot,
} from './SessionTypes'
export type {
  ConversationOption,
  ConversationState,
  ConversationTarget,
  JournalState,
  QuestEntry,
} from './SessionTypes'

const failure = (message: string, code?: string): Error & { code?: string } =>
  Object.assign(new Error(message), code ? { code } : {})
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= limit && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value)
const id = (value: unknown): value is string => text(value, 128) && !/\s/.test(value)

function journalEntries(rows: unknown): QuestEntry[] {
  const ids = new Set<string>()
  if (!Array.isArray(rows) || rows.length > 64) throw failure('Local server supplied an invalid quest journal')
  return (rows as unknown[]).map(row => {
    if (
      !isRecord(row) ||
      !id(row.id) ||
      ids.has(row.id) ||
      !text(row.title, 128) ||
      (row.status !== 'active' && row.status !== 'completed') ||
      !text(row.text, 2048)
    ) {
      throw failure('Local server supplied an invalid quest journal')
    }
    ids.add(row.id)
    return { id: row.id, title: row.title, status: row.status, text: row.text }
  })
}

type ConversationPage = { entries: QuestEntry[]; character: CharacterView } & (
  | { closed: true }
  | {
      closed: false
      conversationId: string
      nodeId: string
      speaker: string
      text: string
      options: ConversationOption[]
      sourceReplyRevalidation?: true
    }
)

function page(response: unknown, targetId: string): { revision: number; view: ConversationPage } {
  if (
    !isRecord(response) ||
    response.status !== 'completed' ||
    !isInteger(response.revision) ||
    response.revision < 0 ||
    !isRecord(response.result) ||
    response.result.kind !== 'conversation' ||
    response.result.targetId !== targetId ||
    typeof response.result.closed !== 'boolean'
  ) {
    throw failure('Local server supplied an invalid conversation')
  }
  const result = response.result
  if (result.sourceReplyRevalidation !== undefined && (result.sourceReplyRevalidation !== true || result.closed))
    throw failure('Local server supplied an invalid reply revalidation policy')
  const entries = journalEntries(isRecord(result.journal) ? result.journal.entries : undefined)
  const character = readCharacterView(result.character)
  if (result.closed) return { revision: response.revision, view: { closed: true, entries, character } }
  const ids = new Set<string>()
  if (
    !id(result.conversationId) ||
    !id(result.nodeId) ||
    !text(result.speaker, 128) ||
    !text(result.text, 2048) ||
    !Array.isArray(result.options) ||
    result.options.length < 1 ||
    result.options.length > 5
  ) {
    throw failure('Local server supplied an invalid conversation')
  }
  const options = (result.options as unknown[]).map(option => {
    if (!isRecord(option) || !id(option.id) || ids.has(option.id) || !text(option.text, 512))
      throw failure('Local server supplied invalid conversation replies')
    ids.add(option.id)
    return { id: option.id, text: option.text }
  })
  return {
    revision: response.revision,
    view: {
      closed: false,
      entries,
      character,
      conversationId: result.conversationId,
      nodeId: result.nodeId,
      speaker: result.speaker,
      text: result.text,
      options,
      ...(result.sourceReplyRevalidation === true ? { sourceReplyRevalidation: true } : {}),
    },
  }
}

export default class ConversationSession {
  declare client: SessionClient
  epoch = 0
  questRevision = 0
  declare targetSignature?: string
  declare questCommandSignature?: string
  private observedCommandSignature = ''
  /** Retain the last issued private capability even when a mutation makes its
   * replies stale. Close still needs the exact owner/session token. */
  private capability: {
    targetId: string
    conversationId: string
    revision: number
    sourceReplyRevalidation: boolean
    identity: NonNullable<ConversationRequest['identity']>
    player: SessionClient['player']
    authority: SessionClient['authority']
    ownerIdentity: string | null
    commandSignature: string
  } | null = null

  constructor(client: SessionClient) {
    this.client = client
  }
  /** The transport already authenticated connection/World epochs and ordered
   * this owner-only page after its snapshot. It consumes no command ID. */
  receiveScripted(result: Record<string, unknown> & { targetId: string }, revision: number): ConversationState | null {
    if (this.client.stopped || !this.client.ready || !this.client.player)
      throw failure('Local player is not ready for scripted dialogue')
    this.client.invalidateMerchant?.()
    this.invalidate()
    this.client.conversationRequest = null
    this.client.journalRequest = null
    this.client.characterRequest = null
    this.client.clearContainerInspection()
    return this.accept({ status: 'completed', revision, result }, result.targetId, revision)
  }

  setConversation(state: ConversationState): void {
    if (this.client.stopped) return
    this.client.conversationState = state
    this.client.events.emit('Player:ConversationUpdated', state)
  }

  setJournal(state: JournalState): void {
    if (this.client.stopped) return
    this.client.journalState = state
    this.client.events.emit('Player:JournalUpdated', state)
  }

  invalidate(message = 'Conversation ended. Talk again to see current replies.'): void {
    this.epoch++
    if (this.client.conversationState && !['closed', 'stale'].includes(this.client.conversationState.status)) {
      const { targetId, speaker } = this.client.conversationState
      this.setConversation({ status: 'stale', targetId, speaker, message, options: [] })
    }
  }

  /** Map retirement clears the presentation list separately from a dialogue.
   * Even an identical roster must be published again after that boundary. */
  resetTargets(): void {
    delete this.targetSignature
  }

  close(): Promise<ConversationState | null> {
    const c = this.client
    if (c.conversationRequest) throw failure('A conversation action is already in progress', 'BUSY')
    const capability = c.conversationState ? this.capability : null
    if (!capability) {
      this.capability = null
      this.epoch++
      this.setConversation({ status: 'closed', message: 'Conversation closed.', options: [] })
      return Promise.resolve(c.conversationState)
    }
    c.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true })
    const minimumRevision = Math.max(capability.revision, c.authorityState.mutationRevision)
    const request: ConversationRequest = {
      action: 'close',
      phase: 'command',
      epoch: this.epoch,
      revision: minimumRevision,
      commandId: c.authority.nextId,
      identity: this.identity(),
    }
    c.conversationRequest = request
    this.setConversation({
      status: 'pending',
      targetId: capability.targetId,
      speaker: c.conversationState?.speaker,
      message: 'Closing conversation…',
      options: [],
    })
    return (async () => {
      try {
        const response = await c.authority.closeConversation(
          c.player.id,
          capability.targetId,
          capability.conversationId,
        )
        this.active(request)
        if (c.conversationRequest !== request || this.capability !== capability)
          throw failure('Conversation was superseded; talk again', 'CONVERSATION_SUPERSEDED')
        const { view, revision } = page(response, capability.targetId)
        if (!view.closed) throw failure('Local server did not confirm conversation closure')
        if (revision < minimumRevision)
          throw failure('Conversation was superseded; talk again', 'CONVERSATION_SUPERSEDED')
        if (isSupersededRevision(c.authorityState, revision)) {
          // This exact capability was authoritatively consumed. Later same-world
          // simulation updates cannot reopen it, but its older private journal
          // and character projections must not replace current client views.
          this.capability = null
          this.epoch++
          this.setConversation({
            status: 'closed',
            targetId: capability.targetId,
            message: 'Conversation closed.',
            options: [],
          })
          return c.conversationState
        }
        return this.accept(response, capability.targetId, minimumRevision)
      } catch (error: unknown) {
        if (
          !c.stopped &&
          c.conversationRequest === request &&
          this.capability === capability &&
          isRecord(error) &&
          error.code === 'CONVERSATION_EXPIRED'
        ) {
          this.active(request)
          // The authority has consumed this exact turn already. Dismiss only
          // its local panel; an expiry supplies no journal or character data.
          this.capability = null
          this.epoch++
          this.setConversation({
            status: 'closed',
            targetId: capability.targetId,
            message: 'Conversation closed.',
            options: [],
          })
          return c.conversationState
        }
        if (
          !c.stopped &&
          c.conversationRequest === request &&
          this.capability === capability &&
          request.epoch === this.epoch
        ) {
          this.invalidate()
          this.setConversation({
            status: 'rejected',
            targetId: capability.targetId,
            message: `${errorMessage(error)} Conversation closure was not confirmed.`,
            options: [],
          })
        }
        // An uncertain close may already have committed meeting memory. Never
        // replay it automatically or present an optimistic completed state.
        throw error
      } finally {
        if (c.conversationRequest === request) c.conversationRequest = null
      }
    })()
  }

  targets(snapshot: SessionSnapshot): ConversationTarget[] {
    const rows = snapshot.conversationTargets || [],
      ids = new Set<string>()
    if (!Array.isArray(rows) || rows.length > 64) throw failure('Local server supplied invalid conversation targets')
    const targets: ConversationTarget[] = (rows as unknown[]).map(row => {
      if (
        !isRecord(row) ||
        !text(row.id, 1024) ||
        ids.has(row.id) ||
        row.kind !== 'conversation' ||
        !text(row.label, 128) ||
        !Array.isArray(row.location) ||
        row.location.length !== 2 ||
        !isInteger(row.location[0]) ||
        !isInteger(row.location[1])
      ) {
        throw failure('Local server supplied invalid conversation targets')
      }
      ids.add(row.id)
      return { id: row.id, kind: 'conversation', label: row.label, location: [row.location[0], row.location[1]] }
    })
    const signature = JSON.stringify(targets)
    if (signature !== this.targetSignature) {
      this.targetSignature = signature
      this.client.events.emit('World:ConversationTargetsUpdated', targets)
    }
    return targets
  }

  observe(snapshot: SessionSnapshot, actor: SessionActor): void {
    this.targets(snapshot)
    const c = this.client,
      request = c.conversationRequest,
      command = actor.lastCommand
    const commandSignature = command ? JSON.stringify([command.id, command.type, command.status]) : ''
    this.observedCommandSignature = commandSignature
    const commandType = request?.action === 'close' ? 'close-conversation' : request?.action
    const ownCommand =
      request?.phase === 'command' && request.commandId === command?.id && command?.type === commandType
    // Talk reads current authoritative state when processed. A simulation
    // mutation can arrive first while the preceding Use remains public. Its
    // strictly older command cannot supersede Talk; accept still requires a
    // fresh private ACK, and active still checks world/player/session identity.
    const precedingTalkCommand =
      request?.action === 'talk' &&
      request.phase === 'command' &&
      isInteger(request.commandId) &&
      !!command &&
      isInteger(command.id) &&
      command.id >= 1 &&
      command.id < request.commandId
    // A talk first uses ordinary authoritative movement. That approach's
    // revisions belong to the pending request rather than to an open page.
    // Close carries an exact retained capability, not revision-sensitive reply
    // options. Only its private ACK/expiry can confirm consumption; active()
    // still rejects player/world/session replacement while it is pending.
    const pendingClose = request?.action === 'close' && request.phase === 'command'
    const capability = this.capability,
      sourcePolicy = capability?.sourceReplyRevalidation === true,
      sourceScope =
        sourcePolicy &&
        this.sourceCapabilityCurrent() &&
        snapshot.pause?.paused !== true &&
        snapshot.checkpoint?.busy !== true &&
        snapshot.creationRequired !== true
    if (sourcePolicy && !sourceScope && !pendingClose) this.invalidate()
    const state = c.conversationState,
      retainedSource =
        sourceScope &&
        !request &&
        state?.status === 'ready' &&
        state.targetId === capability!.targetId &&
        state.conversationId === capability!.conversationId &&
        commandSignature === capability!.commandSignature
    if (retainedSource && state.revision !== snapshot.revision) {
      // This is the next command's publication revision, not a claim that old
      // text is still valid. Only the server can revalidate that source page.
      this.setConversation({ ...state, revision: snapshot.revision })
    }
    const pendingSourceReply =
      sourceScope &&
      request?.phase === 'command' &&
      request.action === 'reply' &&
      isInteger(request.commandId) &&
      (!command ||
        (isInteger(command.id) &&
          (command.id < request.commandId || (command.id === request.commandId && command.type === 'reply'))))
    if (
      request?.phase !== 'approach' &&
      !ownCommand &&
      !precedingTalkCommand &&
      !pendingClose &&
      !retainedSource &&
      !pendingSourceReply &&
      snapshot.mutationRevision > (request?.revision ?? c.conversationState?.revision ?? Infinity)
    )
      this.invalidate()
    if (
      command?.status === 'completed' &&
      ['load', 'talk', 'reply', 'close-conversation'].includes(command.type || '')
    ) {
      const signature = `${command.type}:${command.id}`
      if (signature !== this.questCommandSignature) {
        this.questCommandSignature = signature
        this.questRevision = Math.max(this.questRevision, snapshot.mutationRevision)
        if (!ownCommand && c.journalState)
          this.setJournal({ status: 'stale', message: 'Refresh the journal to see current quest state.', entries: [] })
      }
    }
  }

  active(request: ConversationRequest): void {
    if (this.client.stopped || !this.client.ready) throw failure('Client stopped during conversation')
    if (request.epoch !== this.epoch)
      throw failure('Conversation was superseded; talk again', 'CONVERSATION_SUPERSEDED')
    const identity = request.identity,
      world = this.client.authorityState
    if (
      identity &&
      (identity.actorId !== this.client.player.id ||
        identity.mapId !== world.mapId ||
        identity.mapEpoch !== world.mapEpoch ||
        identity.scriptEpoch !== world.scriptEpoch)
    ) {
      throw failure('Conversation belongs to a replaced world or player', 'CONVERSATION_SUPERSEDED')
    }
  }

  private identity(): NonNullable<ConversationRequest['identity']> {
    const c = this.client,
      world = c.authorityState
    return { actorId: c.player.id, mapId: world.mapId, mapEpoch: world.mapEpoch, scriptEpoch: world.scriptEpoch }
  }
  private sourceCapabilityCurrent(): boolean {
    const c = this.client,
      capability = this.capability
    if (
      !capability?.sourceReplyRevalidation ||
      c.stopped ||
      !c.ready ||
      c.player !== capability.player ||
      c.authority !== capability.authority ||
      (c.authority.conversationOwnerIdentity?.() ?? null) !== capability.ownerIdentity
    )
      return false
    const expected = capability.identity,
      current = this.identity()
    return (
      expected.actorId === current.actorId &&
      expected.mapId === current.mapId &&
      expected.mapEpoch === current.mapEpoch &&
      expected.scriptEpoch === current.scriptEpoch
    )
  }

  async begin(targetId: string): Promise<ConversationState | null> {
    const c = this.client
    const ownActor = c.authorityState?.actors?.find(row => row.id === c.player?.id)
    const canInterruptMove = !ownActor?.sourcePose && !c.preparingMovement
    const combatSnap = c.authorityState?.combat
    const combatOwn = combatSnap?.actors.find(row => row.id === c.player?.id)
    const canInterruptCombatWindup =
      canInterruptMove &&
      Boolean(
        combatOwn?.action && !combatOwn.action.resolved && combatSnap && combatSnap.clockMs < combatOwn.action.impactAtMs,
      )
    c.assertAuthorityCommandReady({
      allowMovementRetarget: canInterruptMove,
      allowCombatApproach: canInterruptMove,
      allowCombatAction: canInterruptCombatWindup,
    })
    if (!c.authorityState?.conversationTargets?.some(target => target.id === targetId))
      throw failure('This object has no supported conversation', 'UNKNOWN_TARGET')
    c.invalidateMerchant?.()
    this.invalidate()
    const request: ConversationRequest = {
      action: 'talk',
      phase: 'approach',
      epoch: this.epoch,
      identity: this.identity(),
    }
    c.conversationRequest = request
    c.clearContainerInspection()
    this.setConversation({ status: 'pending', targetId, message: 'Approaching speaker…', options: [] })
    try {
      await c.useTarget(targetId, { conversationAction: true })
      this.active(request)
      const revision = c.authorityState.revision
      request.phase = 'command'
      request.revision = revision
      request.commandId = c.authority.nextId
      const response = await c.authority.talk(c.player.id, targetId)
      this.active(request)
      return this.accept(response, targetId, revision)
    } catch (error: unknown) {
      if (!c.stopped && request.epoch === this.epoch)
        this.setConversation({ status: 'rejected', targetId, message: errorMessage(error), options: [] })
      throw error
    } finally {
      if (c.conversationRequest === request) c.conversationRequest = null
    }
  }

  accept(response: unknown, targetId: string, minimumRevision: number): ConversationState | null {
    const c = this.client,
      { view, revision } = page(response, targetId)
    if (revision < minimumRevision || isSupersededRevision(c.authorityState, revision)) {
      throw failure('Conversation was superseded; talk again', 'CONVERSATION_SUPERSEDED')
    }
    this.questRevision = Math.max(this.questRevision, revision)
    this.capability = view.closed
      ? null
      : {
          targetId,
          conversationId: view.conversationId,
          revision,
          sourceReplyRevalidation: view.sourceReplyRevalidation === true,
          identity: this.identity(),
          player: c.player,
          authority: c.authority,
          ownerIdentity: c.authority.conversationOwnerIdentity?.() ?? null,
          commandSignature: this.observedCommandSignature,
        }
    c.getCharacterSession().apply(view.character, revision)
    this.setJournal({
      status: 'ready',
      entries: view.entries,
      revision,
      message: view.entries.length ? 'Journal loaded.' : 'No quests recorded.',
    })
    this.setConversation(
      view.closed
        ? { status: 'closed', targetId, message: 'Conversation closed.', options: [] }
        : {
            status: 'ready',
            targetId,
            revision,
            conversationId: view.conversationId,
            nodeId: view.nodeId,
            speaker: view.speaker,
            text: view.text,
            options: view.options,
            message: 'Choose a reply.',
          },
    )
    return c.conversationState
  }

  async reply(optionId: string): Promise<ConversationState | null> {
    const c = this.client
    c.assertAuthorityCommandReady()
    const state = c.conversationState
    if (
      state?.status !== 'ready' ||
      (this.capability?.sourceReplyRevalidation && !this.sourceCapabilityCurrent()) ||
      !isCurrentRevision(c.authorityState, state.revision) ||
      !state.options.some(option => option.id === optionId)
    ) {
      throw failure('Choose a current reply after talking to the speaker', 'STALE_CONVERSATION')
    }
    const request: ConversationRequest = {
      action: 'reply',
      phase: 'command',
      epoch: this.epoch,
      revision: state.revision,
      commandId: c.authority.nextId,
      identity: this.identity(),
    }
    c.conversationRequest = request
    this.setConversation({
      status: 'pending',
      targetId: state.targetId,
      speaker: state.speaker,
      message: 'Sending reply…',
      options: [],
    })
    try {
      const response = await c.authority.reply(
        c.player.id,
        state.targetId,
        state.conversationId,
        optionId,
        state.revision,
      )
      this.active(request)
      if (isRecord(response) && isRecord(response.result) && response.result.kind === 'merchant') {
        if (!c.getMerchantSession) throw failure('Merchant presentation is unavailable', 'INVALID_MERCHANT')
        // B consumes this exact offered dialogue turn. No Close command or
        // continuation 82 is synthesized when control passes to the shop.
        c.getMerchantSession().acceptOpen(response, state.targetId, state.revision)
        this.capability = null
        this.epoch++
        this.setConversation({
          status: 'closed',
          targetId: state.targetId,
          message: 'Browsing merchant stock.',
          options: [],
        })
        return c.conversationState
      }
      return this.accept(response, state.targetId, state.revision)
    } catch (error: unknown) {
      if (!c.stopped && request.epoch === this.epoch) {
        this.invalidate()
        this.setConversation({
          status: 'rejected',
          targetId: state.targetId,
          message: `${errorMessage(error)} Talk again before replying.`,
          options: [],
        })
        // The reply may have committed. Read the resulting journal once;
        // resending the choice would risk replaying its future side effects.
        await this.fetchJournal().catch(() => {})
      }
      throw error
    } finally {
      if (c.conversationRequest === request) c.conversationRequest = null
    }
  }

  async refreshJournal(): Promise<JournalState | null | undefined> {
    const c = this.client
    if (c.journalRequest) return c.journalRequest.promise
    c.assertAuthorityCommandReady({ allowPaused: true, allowCombatAction: true, allowUnable: true })
    return this.fetchJournal()
  }

  async fetchJournal(): Promise<JournalState | null> {
    const c = this.client,
      request: JournalRequest = { revision: this.questRevision }
    c.journalRequest = request
    this.setJournal({ status: 'pending', message: 'Refreshing journal…', entries: [] })
    request.promise = (async () => {
      try {
        const response = await c.authority.journal(c.player.id)
        if (c.stopped || !c.ready) throw failure('Client stopped during journal request')
        if (
          c.journalRequest !== request ||
          (isRecord(response) &&
            isInteger(response.revision) &&
            (response.revision < this.questRevision || isSupersededRevision(c.authorityState, response.revision)))
        ) {
          throw failure('Journal request was superseded', 'JOURNAL_SUPERSEDED')
        }
        if (
          !isRecord(response) ||
          response.status !== 'completed' ||
          !isInteger(response.revision) ||
          response.revision < 0 ||
          !isRecord(response.result) ||
          response.result.kind !== 'journal'
        ) {
          throw failure('Local server supplied an invalid quest journal')
        }
        const entries = journalEntries(response.result.entries)
        const character = readCharacterView(response.result.character)
        c.getCharacterSession().apply(character, response.revision)
        this.setJournal({
          status: 'ready',
          entries,
          revision: response.revision,
          message: entries.length ? 'Journal loaded.' : 'No quests recorded.',
        })
        return c.journalState
      } catch (error: unknown) {
        if (!c.stopped && c.journalRequest === request)
          this.setJournal({ status: 'rejected', message: errorMessage(error), entries: [] })
        throw error
      } finally {
        if (c.journalRequest === request) c.journalRequest = null
      }
    })()
    return request.promise
  }
}
