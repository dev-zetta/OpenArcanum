// SPDX-License-Identifier: GPL-3.0-or-later
import {
  MAX_POSITION_PRESENTATIONS,
  PositionPresentationError,
  readPositionPresentationAcknowledgement,
  readPositionPresentationContext,
  readPositionPresentationEvent,
  samePositionPresentationSession,
  type PositionPresentationContext,
  type PositionPresentationEvent,
} from '../shared/render/PositionPresentation'

export interface ClientPositionPresentationHost {
  /** Currently active canonical renderer context; null while unbound. */
  context(): PositionPresentationContext | null
  ready(context: PositionPresentationContext): boolean
  roof(event: PositionPresentationEvent): void
  wall(event: PositionPresentationEvent): void
  camera(event: PositionPresentationEvent): void
}
function fail(detail: string): never {
  throw new PositionPresentationError(detail)
}
function finish(value: unknown): void {
  if (value !== undefined) {
    if (
      value &&
      (typeof value === 'object' || typeof value === 'function') &&
      typeof Reflect.get(value, 'then') === 'function'
    )
      void Promise.resolve(value).catch(() => {})
    fail('stage callback must finish synchronously without a return value')
  }
}
const fingerprint = (event: PositionPresentationEvent): string => JSON.stringify(event)
/** Ordered private presentation, not an ECS mutation channel. Captured rows
 * run immediately when their renderer context is ready, without waiting for a
 * newer actor snapshot/revision or replacing earlier rows with latest pose. */
export default class ClientPositionPresentation {
  private host: ClientPositionPresentationHost | null
  private scope: PositionPresentationContext
  private pending = new Map<number, PositionPresentationEvent>()
  private history = new Map<number, string>()
  private nextSequence = 1
  private completed = 0
  private draining = false
  private generation = 0
  private fault: string | null = null
  constructor(host: ClientPositionPresentationHost, context: PositionPresentationContext, firstSequence = 1) {
    this.host = host
    this.scope = readPositionPresentationContext(context)
    this.startSequence(firstSequence)
  }
  private startSequence(value: number): void {
    if (!Number.isSafeInteger(value) || value < 1 || value >= Number.MAX_SAFE_INTEGER)
      return fail('invalid initial sequence')
    this.nextSequence = value
    this.completed = value - 1
  }
  private live(): ClientPositionPresentationHost {
    if (!this.host) return fail('client journal disposed')
    if (this.fault) return fail(`client journal halted: ${this.fault}`)
    return this.host
  }
  receive(input: unknown): boolean {
    this.live()
    const event = readPositionPresentationEvent(input)
    if (event.worldId !== this.scope.worldId || event.positionEpoch < this.scope.positionEpoch) return false
    if (event.positionEpoch !== this.scope.positionEpoch)
      return fail('new presentation session requires an explicit reset')
    if (event.sequence < this.nextSequence) {
      const previous = this.history.get(event.sequence)
      if (previous !== undefined && previous !== fingerprint(event))
        return fail('conflicting replay of a consumed stage')
      return false
    }
    const previous = this.pending.get(event.sequence)
    if (previous) {
      if (fingerprint(previous) !== fingerprint(event)) return fail('conflicting pending sequence')
      return false
    }
    if (
      this.pending.size >= MAX_POSITION_PRESENTATIONS ||
      event.sequence - this.nextSequence >= MAX_POSITION_PRESENTATIONS
    )
      return fail('pending sequence window exhausted')
    this.pending.set(event.sequence, event)
    this.drain()
    return true
  }
  drain(): void {
    const host = this.live()
    if (this.draining) return
    const generation = this.generation
    this.draining = true
    try {
      while (this.host === host && generation === this.generation) {
        const event = this.pending.get(this.nextSequence)
        if (!event) break
        const raw = host.context(),
          current = raw && readPositionPresentationContext(raw)
        if (!current || !samePositionPresentationSession(current, this.scope)) return
        if (event.mapEpoch > current.mapEpoch) return
        if (event.mapEpoch < current.mapEpoch || event.mapId !== current.mapId)
          return fail('source stage was not drained before map activation')
        const ready = host.ready(current)
        if (ready !== true && ready !== false) return fail('renderer readiness must be synchronous boolean')
        if (!ready) return
        // Readiness can synchronously change the local lifetime/context.
        if (generation !== this.generation || this.host !== host) return
        const checkedRaw = host.context(),
          checked = checkedRaw && readPositionPresentationContext(checkedRaw)
        if (generation !== this.generation || this.host !== host) return
        if (
          !checked ||
          !samePositionPresentationSession(checked, current) ||
          checked.mapEpoch !== current.mapEpoch ||
          checked.mapId !== current.mapId
        )
          return fail('renderer context changed during stage admission')
        this.pending.delete(event.sequence)
        this.nextSequence++
        this.history.set(event.sequence, fingerprint(event))
        while (this.history.size > MAX_POSITION_PRESENTATIONS) this.history.delete(this.history.keys().next().value!)
        finish(host[event.stage](event))
        if (this.host !== host || generation !== this.generation) return
        this.completed = event.sequence
      }
    } catch (error) {
      if (this.host === host && generation === this.generation)
        this.fault = (error instanceof Error ? error.message : String(error)).slice(0, 512)
      throw error
    } finally {
      this.draining = false
    }
  }
  /** Must run before the old renderer/kernel retires. Future-map rows may wait
   * for resources, but no old-map row or sequence hole may be skipped. */
  beforeMapChange(nextContext: PositionPresentationContext): void {
    this.live()
    const next = readPositionPresentationContext(nextContext)
    if (!samePositionPresentationSession(next, this.scope)) return fail('session replacement requires reset')
    this.drain()
    if (this.pending.size && !this.pending.has(this.nextSequence)) return fail('sequence hole before map activation')
    if (
      [...this.pending.values()].some(
        event => event.mapEpoch < next.mapEpoch || (event.mapEpoch === next.mapEpoch && event.mapId !== next.mapId),
      )
    )
      return fail('undrained source stages before map activation')
  }
  /** Call only after checkpoint/world admission and before accepting its new
   * private channel. An older asynchronous callback cannot resume this scope. */
  reset(context: PositionPresentationContext, firstSequence = 1): void {
    if (!this.host) return fail('client journal disposed')
    const next = readPositionPresentationContext(context)
    if (!Number.isSafeInteger(firstSequence) || firstSequence < 1 || firstSequence >= Number.MAX_SAFE_INTEGER)
      return fail('invalid initial sequence')
    if (next.worldId === this.scope.worldId && next.positionEpoch <= this.scope.positionEpoch)
      return fail('reset requires a new authority session')
    this.generation++
    this.scope = next
    this.pending.clear()
    this.history.clear()
    this.startSequence(firstSequence)
    this.fault = null
  }
  acknowledgement() {
    if (!this.host) return fail('client journal disposed')
    return readPositionPresentationAcknowledgement({
      version: 2,
      worldId: this.scope.worldId,
      positionEpoch: this.scope.positionEpoch,
      sequence: this.completed,
    })
  }
  snapshot() {
    return Object.freeze({
      context: this.scope,
      nextSequence: this.nextSequence,
      completedSequence: this.completed,
      pending: Object.freeze([...this.pending.values()].sort((a, b) => a.sequence - b.sequence)),
      fault: this.fault,
      disposed: !this.host,
    })
  }
  dispose(): void {
    this.generation++
    this.host = null
    this.pending.clear()
    this.history.clear()
    this.fault = null
  }
}
