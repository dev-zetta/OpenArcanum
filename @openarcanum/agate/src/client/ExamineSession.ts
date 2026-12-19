// SPDX-License-Identifier: GPL-3.0-or-later
import { AUTHORITY_PROTOCOL_VERSION } from '../shared/AuthorityProtocol'
import { examineTargetId, readExamineView, type ExamineState } from './ClientExamineTypes'
interface Frame {
  revision: number
  mutationRevision?: number
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
}
interface Client {
  stopped: boolean
  ready: boolean
  player: { id: string }
  world: object
  authorityState: Frame
  authority: { examine(actorId: string, targetId: string | null): Promise<unknown> }
  examineState: ExamineState | null
  events: { emit(name: string, value: unknown): unknown }
  examineReadReady(): boolean
  /** Capture this allocation, rather than treating a reused source ID as the
   * object selected before an asynchronous reply. No gameplay capability. */
  captureExamineTarget(targetId: string): (() => boolean) | null
}
interface Context {
  actor: object
  actorId: string
  world: object
  mapId: string
  mapEpoch?: number
  scriptEpoch: number
}
const stale = () => Object.assign(new Error('Examine request was superseded'), { code: 'EXAMINE_SUPERSEDED' })
/** One selected target at a time. A stale reply never retries an Examine hook:
 * successful authoritative effects may already have committed. */
export default class ExamineSession {
  private generation = 0
  private disposed = false
  private target: string | null = null
  private context: Context | null = null
  private targetCurrent: (() => boolean) | null = null
  private request: Promise<ExamineState | null> | null = null
  constructor(private readonly client: Client) {}
  private identity(): Context {
    const c = this.client,
      f = c.authorityState
    return {
      actor: c.player,
      actorId: c.player.id,
      world: c.world,
      mapId: f.mapId,
      mapEpoch: f.mapEpoch,
      scriptEpoch: f.scriptEpoch,
    }
  }
  private same(a: Context, b: Context): boolean {
    return (
      a.actor === b.actor &&
      a.actorId === b.actorId &&
      a.world === b.world &&
      a.mapId === b.mapId &&
      a.mapEpoch === b.mapEpoch &&
      a.scriptEpoch === b.scriptEpoch
    )
  }
  private publish(state: ExamineState | null): ExamineState | null {
    this.client.examineState = state
    this.client.events.emit('Player:ExamineUpdated', state)
    return state
  }
  reset(): void {
    this.generation++
    this.target = null
    this.context = null
    this.targetCurrent = null
    this.request = null
    if (!this.disposed) this.publish(null)
  }
  observe(): void {
    if (
      !this.disposed &&
      this.context &&
      (!this.client.examineReadReady() ||
        !this.same(this.context, this.identity()) ||
        (this.targetCurrent && !this.targetCurrent()))
    )
      this.reset()
  }
  select(targetId: string | null, force = false): Promise<ExamineState | null> {
    const c = this.client
    if (targetId !== null && !examineTargetId(targetId)) return Promise.reject(new Error('Invalid Examine target'))
    if (this.disposed || !c.examineReadReady()) return Promise.reject(stale())
    const context = this.identity()
    if (
      !force &&
      this.target === targetId &&
      this.context &&
      this.same(this.context, context) &&
      (!this.targetCurrent || this.targetCurrent())
    )
      return this.request ?? Promise.resolve(c.examineState)
    const targetCurrent = targetId === null ? null : c.captureExamineTarget(targetId)
    if (targetId !== null && (!targetCurrent || !targetCurrent())) {
      this.reset()
      return Promise.reject(
        Object.assign(new Error('Examine target is no longer available'), { code: 'EXAMINE_UNAVAILABLE' }),
      )
    }
    const generation = ++this.generation,
      minimum = c.authorityState.revision
    this.context = context
    this.target = targetId
    this.targetCurrent = targetCurrent
    this.publish(
      targetId === null
        ? null
        : Object.freeze({
            status: 'pending',
            targetId,
            text: '',
            message: 'Examining…',
            supported: false,
            defaultAction: 'run',
          }),
    )
    const request = (async (): Promise<ExamineState | null> => {
      try {
        const response = await c.authority.examine(context.actorId, targetId)
        if (!this.disposed && generation === this.generation && targetCurrent && !targetCurrent()) this.reset()
        if (
          this.disposed ||
          generation !== this.generation ||
          !c.examineReadReady() ||
          !this.same(context, this.identity())
        )
          throw stale()
        const row = response as Record<string, unknown> | null
        if (
          !row ||
          row.ok !== true ||
          row.version !== AUTHORITY_PROTOCOL_VERSION ||
          row.actorId !== context.actorId ||
          row.status !== 'completed' ||
          row.mapId !== context.mapId ||
          row.mapEpoch !== context.mapEpoch ||
          row.scriptEpoch !== context.scriptEpoch ||
          !Number.isSafeInteger(row.revision) ||
          Number(row.revision) < Math.max(minimum, c.authorityState.mutationRevision ?? 0)
        )
          throw stale()
        const view = readExamineView(row.result)
        if (view.targetId !== targetId) throw new Error('Local server examined another target')
        if (targetId === null) return this.publish(null)
        return this.publish(
          Object.freeze({
            status: 'ready',
            targetId,
            text: view.text,
            supported: view.supported,
            defaultAction: view.defaultAction,
            message: !view.supported
              ? 'Original descriptions are unavailable for this object.'
              : view.defaultAction === 'skip'
                ? 'The Examine script prevented the default description.'
                : '',
            revision: Number(row.revision),
            ...(view.details === undefined ? {} : { details: view.details }),
          }),
        )
      } catch (error) {
        if (!this.disposed && generation === this.generation && targetCurrent && !targetCurrent()) this.reset()
        if (
          !this.disposed &&
          generation === this.generation &&
          c.examineReadReady() &&
          this.same(context, this.identity()) &&
          targetId !== null
        )
          this.publish(
            Object.freeze({
              status: 'rejected',
              targetId,
              text: '',
              supported: false,
              defaultAction: 'run',
              message: error instanceof Error ? error.message : 'Examine failed.',
            }),
          )
        throw error
      } finally {
        if (!this.disposed && generation === this.generation) this.request = null
      }
    })()
    this.request = request
    return request
  }
  dispose(): void {
    if (!this.disposed) {
      this.reset()
      this.disposed = true
    }
  }
}
