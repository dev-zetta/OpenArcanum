// SPDX-License-Identifier: GPL-3.0-or-later
import {
  MAX_POSITION_PRESENTATIONS,
  PositionPresentationError,
  readPositionPresentationAcknowledgement,
  readPositionPresentationContext,
  readPositionPresentationEvent,
  readPositionPresentationLocation,
  samePositionPresentationSession,
  type PositionPresentationContext,
  type PositionPresentationEvent,
  type PositionPresentationStage,
} from '../../shared/render/PositionPresentation'

export interface AuthorityPositionPresentationHost {
  /** Read at each reached stage, not once before callbacks can change maps. */
  context(): PositionPresentationContext
  revision(): number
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
    fail('delivery must finish synchronously without a return value')
  }
}
/** Ephemeral private owner journal. Saved queue/registry state is independent;
 * restoring it renews positionEpoch and resets this delivery session. Ordinary
 * travel can renew scriptEpoch while retaining this journal and its rows. */
export default class AuthorityPositionPresentation {
  private host: AuthorityPositionPresentationHost | null
  private scope: PositionPresentationContext
  private rows: PositionPresentationEvent[] = []
  private nextSequence = 1
  private delivered = 0
  private acknowledged = 0
  private generation = 0
  private draining = false
  private fault: string | null = null
  constructor(host: AuthorityPositionPresentationHost) {
    this.host = host
    this.scope = readPositionPresentationContext(host.context())
  }
  private live(): AuthorityPositionPresentationHost {
    if (!this.host) return fail('authority journal disposed')
    if (this.fault) return fail(`authority journal halted: ${this.fault}`)
    return this.host
  }
  append(stage: PositionPresentationStage, location: readonly [number, number]): PositionPresentationEvent {
    const host = this.live(),
      generation = this.generation,
      point = readPositionPresentationLocation(location),
      current = readPositionPresentationContext(host.context())
    if (!samePositionPresentationSession(current, this.scope)) return fail('authority session changed without reset')
    if (
      current.mapEpoch < this.scope.mapEpoch ||
      (current.mapEpoch === this.scope.mapEpoch && current.mapId !== this.scope.mapId)
    )
      return fail('authority map timeline regressed')
    if (this.rows.length >= MAX_POSITION_PRESENTATIONS || this.nextSequence >= Number.MAX_SAFE_INTEGER)
      return fail('unacknowledged journal capacity exhausted')
    const event = readPositionPresentationEvent({
      version: 2,
      ...current,
      sequence: this.nextSequence,
      revision: host.revision(),
      stage,
      location: point,
    })
    if (!this.host || generation !== this.generation) return fail('authority journal changed while capturing a stage')
    this.scope = current
    this.nextSequence++
    this.rows.push(event)
    return event
  }
  /** Called synchronously before the next native stage/jump. A thrown delivery
   * has unknown external effects, so consume it and halt rather than retry it. */
  drain(deliver: (event: PositionPresentationEvent) => void): void {
    this.live()
    if (this.draining) return fail('reentrant authority journal drain')
    const generation = this.generation
    this.draining = true
    try {
      while (this.host && generation === this.generation) {
        const event = this.rows.find(row => row.sequence === this.delivered + 1)
        if (!event) break
        this.delivered = event.sequence
        finish(deliver(event))
      }
    } catch (error) {
      if (this.host && generation === this.generation)
        this.fault = (error instanceof Error ? error.message : String(error)).slice(0, 512)
      throw error
    } finally {
      this.draining = false
    }
  }
  acknowledge(input: unknown): void {
    this.live()
    const acknowledgement = readPositionPresentationAcknowledgement(input),
      sequence = acknowledgement.sequence
    if (!samePositionPresentationSession(acknowledgement, this.scope))
      return fail('acknowledgement belongs to another authority session')
    if (!Number.isSafeInteger(sequence) || sequence < this.acknowledged || sequence > this.delivered)
      return fail('acknowledgement outside delivered range')
    this.acknowledged = sequence
    this.rows = this.rows.filter(row => row.sequence > sequence)
  }
  replay(input: unknown): readonly PositionPresentationEvent[] {
    this.live()
    const acknowledgement = readPositionPresentationAcknowledgement(input),
      afterSequence = acknowledgement.sequence
    if (!samePositionPresentationSession(acknowledgement, this.scope))
      return fail('replay belongs to another authority session')
    if (!Number.isSafeInteger(afterSequence) || afterSequence < this.acknowledged || afterSequence > this.delivered)
      return fail('replay outside retained delivered range')
    return Object.freeze(this.rows.filter(row => row.sequence > afterSequence && row.sequence <= this.delivered))
  }
  reset(context: PositionPresentationContext): void {
    if (!this.host) return fail('authority journal disposed')
    const next = readPositionPresentationContext(context)
    if (this.draining) return fail('cannot reset during stage delivery')
    if (next.worldId === this.scope.worldId && next.positionEpoch <= this.scope.positionEpoch)
      return fail('reset requires a new authority session')
    this.generation++
    this.scope = next
    this.rows = []
    this.nextSequence = 1
    this.delivered = 0
    this.acknowledged = 0
    this.fault = null
  }
  snapshot() {
    return Object.freeze({
      context: this.scope,
      nextSequence: this.nextSequence,
      deliveredSequence: this.delivered,
      acknowledgedSequence: this.acknowledged,
      rows: Object.freeze([...this.rows]),
      fault: this.fault,
      disposed: !this.host,
    })
  }
  dispose(): void {
    this.generation++
    this.host = null
    this.rows = []
    this.fault = null
  }
}
