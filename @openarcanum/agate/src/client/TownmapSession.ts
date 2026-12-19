// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION } from '../shared/AuthorityProtocol'
import {
  readTownmapView,
  readTownmapInvalidation,
  townmapId,
  type TownmapState,
  type TownmapInvalidation,
} from './ClientTownmapTypes'
interface Frame {
  readonly revision: number
  readonly mapId: string
  readonly mapEpoch?: number
  readonly scriptEpoch: number
  readonly actors?: readonly { readonly id: string; readonly location: readonly number[] }[]
}
interface Client {
  stopped: boolean
  ready: boolean
  player: { id: string }
  authorityState: Frame
  authority: { townmap(actorId: string, townmapId?: number): Promise<unknown> }
  townmapState: TownmapState | null
  events: { emit(name: string, state: unknown): unknown }
  townmapReadReady(): boolean
}
interface Identity {
  actor: object
  actorId: string
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
}
interface Request {
  identity: Identity
  generation: number
  selected?: number
  minimum: number
  promise?: Promise<TownmapState | null>
}
const failure = (message: string) => Object.assign(new Error(message), { code: 'TOWNMAP_SUPERSEDED' })
/** Owner-private reads only. Discovery is never inferred from interpolated
 * movement, visible sprites, loaded sectors, the public frame or raster files. */
export default class TownmapSession {
  private generation = 0
  private request: Request | null = null
  private context?: Identity
  private selected?: number
  private minimum = 0
  private open = false
  private dirty = true
  private disposed = false
  private contentIdentity?: string | null
  private observedPosition?: string
  constructor(private readonly client: Client) {}
  private identity(): Identity {
    const c = this.client,
      frame = c.authorityState
    return {
      actor: c.player,
      actorId: c.player.id,
      mapId: frame.mapId,
      mapEpoch: frame.mapEpoch,
      scriptEpoch: frame.scriptEpoch,
    }
  }
  private same(a: Identity, b: Identity): boolean {
    return (
      a.actor === b.actor &&
      a.actorId === b.actorId &&
      a.mapId === b.mapId &&
      a.mapEpoch === b.mapEpoch &&
      a.scriptEpoch === b.scriptEpoch
    )
  }
  private withoutMarker(view: TownmapState['view']): TownmapState['view'] {
    const selected = view?.selected
    if (!view || !selected || selected.currentCell === undefined) return view
    const { currentCell, ...retained } = selected
    void currentCell
    return Object.freeze({ ...view, selected: Object.freeze(retained) })
  }
  private publish(
    status: TownmapState['status'],
    message: string,
    view: TownmapState['view'] = null,
    revision?: number,
  ): TownmapState {
    const state = Object.freeze({
      open: this.open,
      status,
      message,
      view,
      ...(revision === undefined ? {} : { revision }),
    })
    this.client.townmapState = state
    this.client.events.emit('Player:TownmapUpdated', state)
    return state
  }
  private clear(message: string): void {
    this.generation++
    this.request = null
    this.minimum = 0
    this.dirty = true
    this.selected = undefined
    this.contentIdentity = undefined
    this.observedPosition = undefined
    this.publish('stale', message)
  }
  setOpen(open: boolean): Promise<TownmapState | null> {
    if (this.disposed || this.client.stopped) return Promise.reject(failure('Client stopped during townmap request'))
    this.open = open
    if (!open) {
      this.generation++
      this.request = null
      this.publish('stale', 'Townmap closed.')
      return Promise.resolve(this.client.townmapState)
    }
    return this.refresh(this.selected)
  }
  reset(): void {
    if (!this.disposed) {
      this.context = undefined
      this.clear('World changed. Refresh the townmap.')
    }
  }
  observe(): void {
    if (this.disposed || !this.client.ready || !this.client.player) return
    const context = this.identity()
    if (this.context && !this.same(this.context, context)) this.clear('World changed. Refresh the townmap.')
    this.context = context
    const pose = this.position()
    if (this.observedPosition !== undefined && pose !== this.observedPosition) {
      this.minimum = Math.max(this.minimum, this.client.authorityState.revision)
      this.dirty = true
      const state = this.client.townmapState
      this.publish(
        'stale',
        'Position updated. Refreshing townmap.',
        this.withoutMarker(state?.view ?? null),
        state?.revision,
      )
    }
    this.observedPosition = pose
    this.resume()
  }
  private position(): string | undefined {
    const row = this.client.authorityState.actors?.find(actor => actor.id === this.client.player.id)
    return row ? JSON.stringify(row.location) : undefined
  }
  resume(): void {
    if (!this.disposed && this.open && this.dirty && !this.request && this.client.townmapReadReady())
      void this.refresh(this.selected).catch(() => {})
  }
  receiveInvalidation(input: TownmapInvalidation): void {
    const event = readTownmapInvalidation(input),
      c = this.client,
      frame = c.authorityState
    if (
      this.disposed ||
      !c.ready ||
      !c.player ||
      event.actorId !== c.player.id ||
      event.epoch !== frame.scriptEpoch ||
      event.mapId !== frame.mapId ||
      (frame.mapEpoch !== undefined && event.mapEpoch !== frame.mapEpoch)
    )
      return
    if (event.revision <= this.minimum) return
    // Keep an outstanding read until its reply arrives. A reply older than this
    // minimum is rejected, then its finally block sends one latest followup.
    this.minimum = event.revision
    this.dirty = true
    const state = this.open && this.context && this.same(this.context, this.identity()) ? c.townmapState : null
    this.publish(
      'stale',
      'Exploration updated. Refreshing townmap.',
      this.withoutMarker(state?.view ?? null),
      state?.revision,
    )
    this.resume()
  }
  refresh(selected?: number): Promise<TownmapState | null> {
    const c = this.client
    if (selected !== undefined && !townmapId(selected)) return Promise.reject(new Error('Invalid townmap selection'))
    if (this.disposed || !c.townmapReadReady())
      return Promise.reject(failure('Townmap is unavailable while the client or checkpoint is changing'))
    const identity = this.identity()
    const retained =
      this.context && this.same(this.context, identity) && this.selected === selected ? c.townmapState : null
    this.observedPosition ??= this.position()
    if (this.context && !this.same(this.context, identity)) {
      this.clear('World changed. Refresh the townmap.')
      selected = undefined
    }
    this.context = identity
    if (this.request && this.request.selected === selected && this.same(this.request.identity, identity))
      return this.request.promise!
    if (this.selected !== selected) this.generation++
    this.selected = selected
    const request: Request = {
      identity,
      generation: this.generation,
      selected,
      minimum: Math.max(this.minimum, c.authorityState.revision),
    }
    this.request = request
    this.dirty = false
    this.publish('pending', 'Loading townmap…', retained?.view ?? null, retained?.revision)
    request.promise = (async () => {
      try {
        const response = await c.authority.townmap(identity.actorId, selected)
        if (
          this.disposed ||
          c.stopped ||
          !c.ready ||
          this.request !== request ||
          request.generation !== this.generation ||
          !this.same(identity, this.identity())
        )
          throw failure('Townmap request was superseded')
        const row = response as Record<string, unknown> | null
        if (
          !row ||
          row.ok !== true ||
          row.version !== AUTHORITY_PROTOCOL_VERSION ||
          row.actorId !== identity.actorId ||
          row.status !== 'completed' ||
          row.mapId !== identity.mapId ||
          row.scriptEpoch !== identity.scriptEpoch ||
          !Number.isSafeInteger(row.mapEpoch) ||
          (row.mapEpoch as number) < 1 ||
          (identity.mapEpoch !== undefined && row.mapEpoch !== identity.mapEpoch) ||
          !Number.isSafeInteger(row.revision) ||
          (row.revision as number) < Math.max(request.minimum, this.minimum)
        )
          throw failure('Local server supplied a stale townmap')
        const view = readTownmapView(row.result)
        if (this.contentIdentity !== undefined && this.contentIdentity !== view.identity)
          throw new Error('Townmap content changed within the same world')
        if (selected !== undefined && view.supported && view.selected?.id !== selected)
          throw new Error('Local server selected a different townmap')
        this.contentIdentity = view.identity
        this.minimum = row.revision as number
        this.dirty = false
        return this.publish(
          'ready',
          !view.supported
            ? 'Townmaps are unavailable in this world.'
            : view.selected
              ? view.selected.label
              : 'No places mapped yet.',
          view,
          row.revision as number,
        )
      } catch (error) {
        if (
          !this.disposed &&
          !c.stopped &&
          this.request === request &&
          request.generation === this.generation &&
          this.same(identity, this.identity())
        ) {
          // A newer position/discovery already made this response obsolete.
          // Its followup still uses the previously approved same-world cells.
          const retained =
            this.dirty && (error as { code?: unknown })?.code === 'TOWNMAP_SUPERSEDED' ? c.townmapState : null
          this.publish(
            'rejected',
            error instanceof Error ? error.message : 'Townmap could not be read.',
            retained?.view ?? null,
            retained?.revision,
          )
        }
        throw error
      } finally {
        if (this.request === request) {
          this.request = null
          this.resume()
        }
      }
    })()
    return request.promise
  }
  dispose(): void {
    this.disposed = true
    this.generation++
    this.request = null
    this.context = undefined
    this.client.townmapState = null
  }
}
