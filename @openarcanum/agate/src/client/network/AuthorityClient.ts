import type { AuthorityPresentation, AuthorityInventoryInvalidation } from '../ClientScriptTypes'
import type { Socket } from 'socket.io-client'
import type { AuthoritySession, AuthoritySnapshot, CommandAck, MovementAck, JoinAck } from '../ClientTypes'
import { isRecord, isInteger, errorMessage } from '../SessionTypes'
import { snapshotNpcs } from '../ClientNpcTypes'
import { readManagedNpcSnapshot } from '../ClientManagedNpcs'
import { readGeneratedNpcSnapshot, validateGeneratedNpcTimeline } from '../ClientGeneratedNpcs'
import { readItemLifecycleSnapshot } from '../ClientItemLifecycle'
import type { CompanionOrder } from '../ClientCompanionTypes'
import type { CreationBuild } from '../ClientCreationTypes'
import type { EquipmentSlot } from '../PrivateInventoryTypes'
import { readActorAppearance } from '../PrivateInventory'
import { readCombatSnapshot } from '../ClientCombatTypes'
import { readTravelSnapshot, readScriptUseTargets, travelMapId } from '../ClientTravelTypes'
import { io } from 'socket.io-client'

// This connection carries intentions and server state. Rendering never writes
// through it directly to the simulation's entities or clock.
export default class AuthorityClient {
  declare session: AuthoritySession
  declare onSnapshot: (snapshot: AuthoritySnapshot) => void
  declare onPresentation?: (event: AuthorityPresentation) => void
  declare onInventoryInvalidated?: (event: AuthorityInventoryInvalidation) => void
  presentationQueue: AuthorityPresentation[] = []
  presentationSequence = 0
  private inventoryInvalidation: AuthorityInventoryInvalidation | null = null
  private inventoryInvalidationRevision = -1
  declare onError: (error: Error) => void
  declare socketFactory: typeof io
  declare nextId: number
  declare closed: boolean
  declare snapshot: AuthoritySnapshot | null
  declare pending: Set<{ reject(reason: unknown): void }>
  declare startPromise: Promise<JoinAck> | undefined
  declare socket: Socket
  declare actorId: string
  declare closeError: InstanceType<typeof Error>

  constructor(session: AuthoritySession, { onSnapshot, onError, onPresentation, onInventoryInvalidated, socketFactory = io }: { onSnapshot: (snapshot: AuthoritySnapshot) => void; onError: (error: Error) => void; onPresentation?: (event: AuthorityPresentation) => void; onInventoryInvalidated?: (event: AuthorityInventoryInvalidation) => void; socketFactory?: typeof io }) {
    this.session = session
    this.onSnapshot = onSnapshot
    this.onError = onError
    this.onPresentation = onPresentation
    this.onInventoryInvalidated = onInventoryInvalidated
    this.socketFactory = socketFactory
    this.nextId = 1
    this.closed = false
    this.snapshot = null
    this.pending = new Set()
  }

  start() {
    if (this.closed) return Promise.reject(this.closeError)
    if (!this.startPromise) this.startPromise = this.connectAndJoin()
    return this.startPromise
  }

  async connectAndJoin(): Promise<JoinAck> {
    if (this.session.protocolVersion !== 7) throw new Error('Unsupported local server protocol')
    this.socket = this.socketFactory(this.session.url, {
      auth: { version: 7, token: this.session.token },
      transports: ['websocket'], autoConnect: false, reconnection: false, timeout: 10000
    })
    this.socket.on('authority:snapshot', snapshot => this.receiveSnapshot(snapshot))
    this.socket.on('authority:presentation', event => this.receivePresentation(event))
    this.socket.on('authority:inventory-invalidated', event => this.receiveInventoryInvalidated(event))
    this.socket.on('disconnect', reason => {
      if (!this.closed) this.fail(new Error(`Local server disconnected: ${reason}`))
    })
    try {
      await this.wait(() => new Promise<void>((resolve, reject) => {
        const connected = () => { this.socket.off('connect_error', failed); resolve() }
        const failed = (error: Error) => { this.socket.off('connect', connected); reject(error) }
        this.socket.once('connect', connected)
        this.socket.once('connect_error', failed)
        this.socket.connect()
      }))
      const joined: unknown = await this.wait(() => this.socket.timeout(10000).emitWithAck('authority:join', { version: 7 }))
      if (!isRecord(joined) || !joined.ok || joined.version !== 7 || joined.role !== 'owner') {
        throw new Error(isRecord(joined) && typeof joined.message === 'string' ? joined.message : 'Local server did not grant player ownership')
      }
      if (typeof joined.actorId !== 'string' || !joined.actorId ||
          !isInteger(joined.nextCommandId) || joined.nextCommandId < 1) {
        throw new Error('Local server supplied invalid player ownership information')
      }
      this.actorId = joined.actorId
      this.nextId = joined.nextCommandId
      this.receiveSnapshot(joined.snapshot)
      if (this.closed) throw this.closeError
      return joined as unknown as JoinAck
    } catch (error) {
      this.close()
      throw error
    }
  }

  receiveSnapshot(snapshot: unknown) {
    if (this.closed) return
    try {
      if (!isRecord(snapshot) || snapshot.version !== 7 || !isInteger(snapshot.revision) ||
          snapshot.revision < 0 || !isInteger(snapshot.mutationRevision) || snapshot.mutationRevision < 0 || snapshot.mutationRevision > snapshot.revision ||
          !Array.isArray(snapshot.actors) || !isInteger(snapshot.scriptEpoch) || snapshot.scriptEpoch < 1 ||
          !Array.isArray(snapshot.scriptObjects) || snapshot.scriptObjects.length > 4096 ||
          snapshot.scriptObjects.some((row: unknown) => !isRecord(row) || Object.keys(row).length !== 2 ||
            typeof row.id !== 'string' || !row.id || row.id.length > 1024 || typeof row.off !== 'boolean') ||
          new Set(snapshot.scriptObjects.map(row => row.id)).size !== snapshot.scriptObjects.length) {
        throw new Error('Invalid authoritative world snapshot')
      }
      if (this.snapshot && snapshot.revision <= this.snapshot.revision) return
      if (this.snapshot && snapshot.mutationRevision < this.snapshot.mutationRevision) throw new Error('Authoritative mutation revision regressed')
      if (snapshot.creationRequired !== undefined && typeof snapshot.creationRequired !== 'boolean' || this.snapshot?.creationRequired !== undefined && snapshot.creationRequired === undefined) throw new Error('Invalid authoritative creation phase')
      const managedNpcs = readManagedNpcSnapshot(snapshot.managedNpcs)
      const generatedNpcs = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
      validateGeneratedNpcTimeline(generatedNpcs, this.snapshot?.generatedNpcs)
      if (generatedNpcs.objects.some(row => managedNpcs.objects.some(other => other.id === row.id))) throw new Error('Generated NPC also appeared in the static roster')
      const itemLifecycle = readItemLifecycleSnapshot(snapshot.itemLifecycle)
      const npcs = snapshotNpcs(snapshot.npcs)
      const travel = readTravelSnapshot(snapshot.travel, typeof snapshot.mapId === 'string' ? snapshot.mapId : '', snapshot.mapEpoch)
      const scriptTargets = readScriptUseTargets(snapshot.scriptTargets)
      const previousEpoch = this.snapshot?.mapEpoch
      if (previousEpoch !== undefined && (!isInteger(snapshot.mapEpoch) || snapshot.mapEpoch < previousEpoch ||
          snapshot.mapEpoch === previousEpoch && snapshot.mapId !== this.snapshot?.mapId)) throw new Error('Authoritative map timeline regressed')
      if (this.snapshot?.travel && travel && JSON.stringify(this.snapshot.travel.mapIds) !== JSON.stringify(travel.mapIds)) throw new Error('Authoritative world registry changed')
      const combat = readCombatSnapshot(snapshot.combat)
      const previousCombat = this.snapshot?.combat
      if (previousCombat && snapshot.mapEpoch === previousEpoch && (!combat || combat.epoch < previousCombat.epoch ||
          combat.epoch === previousCombat.epoch && combat.clockMs < previousCombat.clockMs)) throw new Error('Authoritative combat timeline regressed')
      for (const actor of snapshot.actors) {
        if (!isRecord(actor)) throw new Error('Invalid authoritative actor')
        readActorAppearance(actor.appearance)
      }
      if (this.snapshot && snapshot.scriptEpoch < this.snapshot.scriptEpoch) throw new Error('Authoritative script epoch regressed')
      if (!this.snapshot || snapshot.scriptEpoch > this.snapshot.scriptEpoch) {
        this.presentationQueue.length = 0
        this.presentationSequence = 0
        this.inventoryInvalidation = null
        this.inventoryInvalidationRevision = -1
      }
      this.snapshot = { ...snapshot, managedNpcs, generatedNpcs, itemLifecycle, npcs, scriptTargets, ...(combat ? { combat } : {}), ...(travel ? { travel } : {}) } as unknown as AuthoritySnapshot
      this.onSnapshot(this.snapshot)
      this.flushInventoryInvalidation()
      this.flushPresentation()
    } catch (error) { this.fail(error instanceof Error ? error : new Error(errorMessage(error))) }
  }

  receivePresentation(value: unknown): void {
    if (this.closed) return
    try {
      const allowed = ['version', 'epoch', 'sequence', 'revision', 'type', 'text', ...(isRecord(value) && Object.hasOwn(value, 'targetId') ? ['targetId'] : [])]
      if (!isRecord(value) || Object.keys(value).length !== allowed.length || !allowed.every(key => Object.hasOwn(value, key)) ||
          value.version !== 7 || value.type !== 'message' || !isInteger(value.epoch) || value.epoch < 1 ||
          !isInteger(value.sequence) || value.sequence < 1 || !isInteger(value.revision) || value.revision < 0 ||
          typeof value.text !== 'string' || !value.text.trim() || value.text.length > 4096 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value.text) ||
          (Object.hasOwn(value, 'targetId') && (typeof value.targetId !== 'string' || !value.targetId || value.targetId.length > 1024))) {
        throw new Error('Invalid authoritative script presentation')
      }
      if (!this.snapshot || value.epoch !== this.snapshot.scriptEpoch || value.sequence <= this.presentationSequence) return
      this.presentationSequence = value.sequence
      this.presentationQueue.push(value as unknown as AuthorityPresentation)
      if (this.presentationQueue.length > 64) throw new Error('Too many pending script presentations')
      this.flushPresentation()
    } catch (error) { this.fail(error instanceof Error ? error : new Error(errorMessage(error))) }
  }

  private flushPresentation(): void {
    while (!this.closed && this.snapshot && this.presentationQueue.length) {
      const next = this.presentationQueue[0]
      if (next.revision > this.snapshot.revision) return
      this.presentationQueue.shift()
      if (next.epoch === this.snapshot.scriptEpoch) this.onPresentation?.(next)
    }
  }

  receiveInventoryInvalidated(value: unknown): void {
    if (this.closed) return
    try {
      const keys = ['version', 'epoch', 'revision']
      if (!isRecord(value) || Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key)) ||
          value.version !== 7 || !isInteger(value.epoch) || value.epoch < 1 || !isInteger(value.revision) || value.revision < 0) {
        throw new Error('Invalid authoritative inventory invalidation')
      }
      if (!this.snapshot || value.epoch !== this.snapshot.scriptEpoch || value.revision <= this.inventoryInvalidationRevision) return
      this.inventoryInvalidationRevision = value.revision
      // Only the newest invalidation is needed. Defer it until its committed
      // snapshot is accepted, and never retain caller-owned packet objects.
      this.inventoryInvalidation = { version: 7, epoch: value.epoch, revision: value.revision }
      this.flushInventoryInvalidation()
    } catch (error) { this.fail(error instanceof Error ? error : new Error(errorMessage(error))) }
  }

  private flushInventoryInvalidation(): void {
    const event = this.inventoryInvalidation
    if (this.closed || !this.snapshot || !event || event.revision > this.snapshot.revision) return
    this.inventoryInvalidation = null
    if (event.epoch === this.snapshot.scriptEpoch) this.onInventoryInvalidated?.(event)
  }

  async move(actorId: string, target: number[]) {
    return this.command(actorId, 'move', { target }) as Promise<MovementAck>
  }

  async use(actorId: string, targetId: string) {
    return this.command(actorId, 'use', { targetId }) as Promise<MovementAck>
  }

  async inspect(actorId: string, targetId: string) {
    return this.command(actorId, 'inspect', { targetId })
  }

  async inventory(actorId: string) { return this.command(actorId, 'inventory', {}) }
  async travel(actorId: string, targetId: string, expectedRevision: number) { return this.command(actorId, 'travel', { targetId, expectedRevision }) }
  async combat(actorId: string) { return this.command(actorId, 'combat', {}) }
  async attack(actorId: string, targetId: string, expectedRevision: number) { return this.command(actorId, 'attack', { targetId, expectedRevision }) }
  async cancelAttack(actorId: string, expectedRevision: number) { return this.command(actorId, 'cancel-attack', { expectedRevision }) }

  async equip(actorId: string, itemId: string, slot: EquipmentSlot, expectedRevision: number) {
    return this.command(actorId, 'equip', { itemId, slot, expectedRevision })
  }
  async unequip(actorId: string, slot: EquipmentSlot, expectedRevision: number) {
    return this.command(actorId, 'unequip', { slot, expectedRevision })
  }
  async combatMode(actorId: string, enabled: boolean, expectedRevision: number) {
    return this.command(actorId, 'combat-mode', { enabled, expectedRevision })
  }

  async take(actorId: string, targetId: string, itemId: string, expectedRevision: number) {
    return this.command(actorId, 'take', { targetId, itemId, expectedRevision })
  }

  async takeAll(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'take-all', { targetId, expectedRevision })
  }

  async put(actorId: string, targetId: string, itemId: string, expectedRevision: number) {
    return this.command(actorId, 'put', { targetId, itemId, expectedRevision })
  }

  async pickup(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'pickup', { targetId, expectedRevision })
  }

  async drop(actorId: string, itemId: string, expectedRevision: number) {
    return this.command(actorId, 'drop', { itemId, expectedRevision })
  }

  async talk(actorId: string, targetId: string) { return this.command(actorId, 'talk', { targetId }) }

  async reply(actorId: string, targetId: string, conversationId: string, optionId: string, expectedRevision: number) {
    return this.command(actorId, 'reply', { targetId, conversationId, optionId, expectedRevision })
  }

  async closeConversation(actorId: string, targetId: string, conversationId: string) {
    return this.command(actorId, 'close-conversation', { targetId, conversationId })
  }

  async journal(actorId: string) { return this.command(actorId, 'journal', {}) }
  async companions(actorId: string) { return this.command(actorId, 'companions', {}) }
  async companionOrder(actorId: string, targetId: string, order: CompanionOrder, expectedRevision: number) {
    return this.command(actorId, 'companion-order', { targetId, order, expectedRevision })
  }

  async creation(actorId: string) { return this.command(actorId, 'creation', {}) }
  async previewCharacter(actorId: string, build: CreationBuild) { return this.command(actorId, 'preview-character', { build }) }
  async createCharacter(actorId: string, build: CreationBuild, expectedRevision: number) { return this.command(actorId, 'create-character', { build, expectedRevision }) }

  async character(actorId: string) { return this.command(actorId, 'character', {}) }

  async buyAttribute(actorId: string, statId: string, expectedRevision: number) {
    return this.command(actorId, 'buy-attribute', { statId, expectedRevision })
  }

  async save(actorId: string) { return this.command(actorId, 'save', {}) }

  async load(actorId: string) { return this.command(actorId, 'load', {}) }

  async pause(actorId: string) { return this.command(actorId, 'pause', {}) }

  async resume(actorId: string) { return this.command(actorId, 'resume', {}) }

  async command(actorId: string, type: string, intention: Record<string, unknown>): Promise<CommandAck> {
    if (this.closed || !this.socket?.connected) throw new Error('Local server is not connected')
    const id = this.nextId++
    const mapEpoch = this.snapshot?.mapEpoch, mapId = this.snapshot?.mapId
    const result: unknown = await this.wait(() => this.socket.timeout(10000).emitWithAck('authority:command', {
      version: 7, id, actorId, type, ...intention, ...(mapEpoch === undefined ? {} : { mapEpoch })
    }))
    if (!isRecord(result) || !result.ok) {
      const message = isRecord(result) ? result.message || result.reason : undefined
      const error = Object.assign(new Error(typeof message === 'string' ? message : 'The server rejected the action'), { code: isRecord(result) ? result.code : undefined })
      throw error
    }
    if (result.version !== 7 || result.id !== id) throw new Error('Local server acknowledged a different command or protocol')
    if (mapEpoch !== undefined && (!isInteger(result.mapEpoch) || result.mapEpoch < mapEpoch || !travelMapId(result.mapId) ||
        result.mapEpoch === mapEpoch && result.mapId !== mapId)) throw new Error('Local server supplied invalid command map identity')
    if (mapEpoch !== undefined && (this.snapshot?.mapEpoch ?? mapEpoch) > mapEpoch && !['travel', 'load', 'move', 'use'].includes(type)) {
      throw Object.assign(new Error('Command response belongs to a departed map'), { code: 'STALE_MAP' })
    }
    return result as unknown as CommandAck
  }

  // Socket.IO acknowledgement timeouts are independent of component teardown.
  // Cancel every outstanding await immediately, including a connection that has
  // not emitted connect/connect_error yet, and consume any late acknowledgement.
  wait<T>(operation: () => Promise<T>): Promise<T> {
    if (this.closed) return Promise.reject(this.closeError)
    return new Promise<T>((resolve, reject) => {
      const pending = { reject }
      this.pending.add(pending)
      try {
        Promise.resolve(operation()).then(value => {
          if (!this.pending.delete(pending)) return
          if (this.closed) reject(this.closeError)
          else resolve(value)
        }, error => {
          if (this.pending.delete(pending)) reject(error)
        })
      } catch (error) {
        this.pending.delete(pending)
        reject(error)
      }
    })
  }

  fail(error: Error) {
    if (this.closed) return
    this.close(error)
    this.onError(error)
  }

  close(error = new Error('Local authority client closed')) {
    if (this.closed) return
    this.closed = true
    this.presentationQueue.length = 0
    this.inventoryInvalidation = null
    this.closeError = error
    for (const pending of this.pending) pending.reject(error)
    this.pending.clear()
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
  }
}
