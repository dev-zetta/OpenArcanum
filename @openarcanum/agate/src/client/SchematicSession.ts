// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION } from '../shared/AuthorityProtocol'
import { readSchematicsView, type SchematicsView, type SchematicState } from './ClientSchematicTypes'
import { readPrivateItemBatchIds } from './PrivateInventory'
import type { InventoryState } from './PrivateInventoryTypes'
interface Frame {
  revision: number
  mutationRevision: number
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
}
interface Client {
  stopped: boolean
  ready: boolean
  player: { id: string }
  authorityState: Frame
  authority: {
    nextId: number
    schematics(id: string): Promise<unknown>
    craft(id: string, recipe: number, revision: number): Promise<unknown>
  }
  schematicState: SchematicState | null
  events: { emit(name: string, value: unknown): unknown }
  townmapReadReady(): boolean
  captureSchematicContext(): () => boolean
  assertAuthorityCommandReady(): void
  invalidateConversation(): void
  clearContainerInspection(): void
  readPrivateInventory(value: unknown, revision: number, options?: { receiptOnly?: boolean }): InventoryState
  setInventoryState(state: InventoryState): void
  invalidateInventory(message?: string): void
  refreshInventory(): Promise<unknown>
}
interface Identity {
  actor: object
  authority: object
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
  current: () => boolean
}
interface Request {
  identity: Identity
  action: 'read' | 'craft'
  commandId: number
  minimum: number
  cancel(error: Error): void
  cancelled: Promise<never>
  promise?: Promise<SchematicState | null>
}
const superseded = () =>
  Object.assign(Error('Schematics were superseded by a world change; refresh them'), { code: 'SCHEMATICS_SUPERSEDED' })
const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
/** Commands are sent once. Uncertain outcomes trigger private reads, never a
 * repeated Combine. A world change cancels pending work before any late ACK. */
export default class SchematicSession {
  private client: Client | null
  private request: Request | null = null
  private context?: Identity
  constructor(client: Client) {
    this.client = client
  }
  get busy(): boolean {
    return this.request !== null
  }
  get commandId(): number | undefined {
    return this.request?.action === 'craft' ? this.request.commandId : undefined
  }
  private owns(request: Request): boolean {
    return this.request === request
  }
  private identity(c: Client): Identity {
    return {
      actor: c.player,
      authority: c.authority,
      mapId: c.authorityState.mapId,
      mapEpoch: c.authorityState.mapEpoch,
      scriptEpoch: c.authorityState.scriptEpoch,
      current: c.captureSchematicContext(),
    }
  }
  private current(i: Identity): boolean {
    const c = this.client,
      s = c?.authorityState
    return !!(
      c &&
      !c.stopped &&
      c.ready &&
      i.current() &&
      c.player === i.actor &&
      c.authority === i.authority &&
      s &&
      s.mapId === i.mapId &&
      s.mapEpoch === i.mapEpoch &&
      s.scriptEpoch === i.scriptEpoch
    )
  }
  private set(
    status: SchematicState['status'],
    message: string,
    view: SchematicsView | null = null,
    revision?: number,
  ): SchematicState | null {
    const c = this.client
    if (!c || c.stopped) return null
    const state = Object.freeze({ status, message, view, ...(revision === undefined ? {} : { revision }) })
    c.schematicState = state
    c.events.emit('Player:SchematicsUpdated', state)
    return state
  }
  reset(): void {
    this.request?.cancel(superseded())
    this.request = null
    this.context = undefined
    this.set('stale', 'World changed. Refresh schematics.')
  }
  observe(): void {
    const c = this.client
    if (!c || c.stopped || !c.ready) return
    if (this.context && !this.current(this.context)) {
      this.reset()
      return
    }
    const state = c.schematicState
    if (!this.request && state?.status === 'ready' && (state.revision ?? -1) < c.authorityState.mutationRevision)
      this.set('stale', 'Inventory or expertise changed. Refresh schematics.')
  }
  private start(c: Client, action: Request['action']): Request {
    let cancel!: (error: Error) => void
    const cancelled = new Promise<never>((_resolve, reject) => {
      cancel = reject
    })
    void cancelled.catch(() => {})
    const request: Request = {
      identity: this.identity(c),
      action,
      commandId: c.authority.nextId,
      minimum: c.authorityState.revision,
      cancel,
      cancelled,
    }
    this.context = request.identity
    this.request = request
    this.set('pending', action === 'read' ? 'Loading schematics…' : 'Combining components…')
    return request
  }
  private response(c: Client, r: Request, value: unknown): Record<string, any> {
    if (this.request !== r || !this.current(r.identity)) throw superseded()
    const v = value as Record<string, any> | null
    if (
      !v ||
      v.ok !== true ||
      v.version !== AUTHORITY_PROTOCOL_VERSION ||
      v.actorId !== c.player.id ||
      v.id !== r.commandId ||
      v.status !== 'completed' ||
      !Number.isSafeInteger(v.revision) ||
      v.revision < Math.max(r.minimum, c.authorityState.mutationRevision)
    )
      throw Error('Local server supplied an invalid or stale schematic acknowledgement')
    return v
  }
  apply(view: unknown, revision: number): SchematicState | null {
    const c = this.client
    if (!c || !c.ready || c.stopped) return null
    const parsed = readSchematicsView(view)
    if (!Number.isSafeInteger(revision) || revision < c.authorityState.mutationRevision) throw superseded()
    this.context = this.identity(c)
    return this.set(
      parsed.supported ? 'ready' : 'unavailable',
      parsed.supported ? 'Schematics loaded.' : 'Schematic crafting is unavailable for this character.',
      parsed,
      revision,
    )
  }
  refresh(): Promise<SchematicState | null> {
    const c = this.client
    if (!c || !c.townmapReadReady()) return Promise.reject(superseded())
    if (this.request)
      return this.request.action === 'read'
        ? this.request.promise!
        : Promise.reject(Object.assign(Error('Combine is pending'), { code: 'BUSY' }))
    const r = this.start(c, 'read')
    r.promise = (async () => {
      try {
        const v = this.response(c, r, await Promise.race([c.authority.schematics(c.player.id), r.cancelled]))
        return this.apply(v.result, v.revision)
      } catch (error) {
        if (this.request === r && this.current(r.identity)) this.set('rejected', message(error))
        throw error
      } finally {
        if (this.request === r) this.request = null
      }
    })()
    return r.promise
  }
  async craft(id: number): Promise<SchematicState | null> {
    const c = this.client
    if (!c) throw superseded()
    c.assertAuthorityCommandReady()
    if (this.request) throw Object.assign(Error('Schematics are busy'), { code: 'BUSY' })
    const before = c.schematicState,
      view = before?.view,
      row = view?.supported ? view.rows.find(row => row.id === id) : undefined
    if (before?.status !== 'ready' || !row?.canCraft || (before.revision ?? -1) < c.authorityState.mutationRevision)
      throw Object.assign(Error('Refresh a ready schematic before combining components'), {
        code: 'SCHEMATICS_UNAVAILABLE',
      })
    const r = this.start(c, 'craft')
    c.invalidateConversation()
    c.clearContainerInspection()
    let sent = false
    try {
      sent = true
      const v = this.response(c, r, await Promise.race([c.authority.craft(c.player.id, id, r.minimum), r.cancelled])),
        result = v.result
      if (
        !result ||
        Reflect.ownKeys(result).length !== 5 ||
        !['kind', 'schematicId', 'outputs', 'inventory', 'schematics'].every(k => Object.hasOwn(result, k)) ||
        result.kind !== 'craft' ||
        result.schematicId !== id
      )
        throw Error('Local server supplied invalid Combine result')
      const outputs = readPrivateItemBatchIds(result.outputs),
        schematics = readSchematicsView(result.schematics),
        inventory = c.readPrivateInventory(result.inventory, v.revision, { receiptOnly: true })
      if (
        outputs.length !== row.quantity ||
        !schematics.supported ||
        !schematics.rows.some(r => r.id === id) ||
        inventory.status !== 'ready' ||
        !inventory.known
      )
        throw Error('Local server supplied inconsistent Combine result')
      if (!this.owns(r) || !this.current(r.identity)) throw superseded()
      c.setInventoryState(inventory)
      return this.set(
        'ready',
        `Created ${row.product}${row.quantity > 1 ? ' × ' + row.quantity : ''}.`,
        schematics,
        v.revision,
      )
    } catch (error) {
      if (this.owns(r) && this.current(r.identity)) {
        this.request = null
        if (sent) {
          c.invalidateInventory('Checking Combine result…')
          await Promise.allSettled([c.refreshInventory(), this.refresh()])
        }
        if (this.current(r.identity)) {
          const state = c.schematicState
          this.set(
            state?.status === 'ready' ? 'ready' : 'rejected',
            message(error),
            state?.view ?? null,
            state?.revision,
          )
        }
      }
      throw error
    } finally {
      if (this.owns(r)) this.request = null
    }
  }
  dispose(): void {
    this.reset()
    if (this.client) this.client.schematicState = null
    this.client = null
  }
}
