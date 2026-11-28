// SPDX-License-Identifier: GPL-3.0-or-later
import type {MicroProfilerBridge} from '../types/runtime'
import {bestClockAlignment, type ClockSyncSample} from '../../@openarcanum/agate/src/shared/profiler/clock-sync'
import {mergeProfileCapture} from '../../@openarcanum/agate/src/shared/profiler/capture'
import {connectProfilerWorker, type ProfilerWorkerConnection} from '../../@openarcanum/agate/src/shared/profiler/transport'
import {PROFILE_IPC_VERSION, PROFILE_RETENTION_MS, PROFILE_TIMEOUT_MS, profileNowUs,
  type ProfileRequest, type ProfileResponse} from '../../@openarcanum/agate/src/shared/profiler/runtime'
import type {ProfilerContextSnapshot, ProfilerEvent, ProfilerSnapshot} from '../../@openarcanum/agate/src/shared/profiler/types'

type LaneId = 'renderer' | 'authority' | 'host'
const lanes = ['renderer', 'authority', 'host'] as const

export class MicroProfilerCapture {
  readonly session = crypto.randomUUID()
  #sequence = 0
  #startedUs = profileNowUs()
  #active = true
  #attached = new Set<LaneId>(['renderer'])
  #expected: string[] = [...lanes]
  #fragments = new Map<string, {context: ProfilerContextSnapshot; events: Map<number, ProfilerEvent>; lastUs: number}>()
  #frozen?: ProfilerSnapshot
  #workers = new Map<string, ProfilerWorkerConnection>()
  constructor(readonly desktop: MicroProfilerBridge) {}

  refreshTiming(ms: number) { this.desktop.profileRefreshTiming?.(ms) }

  /** Reuse SBGame's worker transport for any actual game worker. */
  async attachWorker(id: string, worker: Worker): Promise<void> {
    if (!this.#active || this.#workers.has(id) || this.#expected.includes(id) || this.#workers.size >= 5) throw Error('Invalid profiler worker lane')
    const connection = connectProfilerWorker(id, worker, this.session)
    this.#workers.set(id, connection)
    this.#expected.push(id)
    try {
      await connection.synchronize()
      if (this.#active) await connection.control('live')
    } catch {
      connection.close()
      this.#workers.delete(id)
    }
  }

  async #bounded<T>(result: Promise<T>): Promise<T | undefined> {
    let timer: number | undefined
    try {
      return await Promise.race([result.catch(() => undefined),
        new Promise<undefined>(resolve => { timer = window.setTimeout(resolve, PROFILE_TIMEOUT_MS) })])
    } finally { window.clearTimeout(timer) }
  }

  async #request(lane: LaneId, action: ProfileRequest['action'],
    fields: Pick<ProfileRequest, 'fromUs' | 'offsetUs' | 'uncertaintyUs'> = {}): Promise<ProfileResponse | undefined> {
    const request: ProfileRequest = {version: PROFILE_IPC_VERSION, session: this.session, requestId: ++this.#sequence, action, ...fields}
    const reply = lane === 'renderer' ? this.desktop.profileLocal(request) : await this.#bounded(this.desktop.profileRemote(lane, request))
    return reply?.status === 'ok' && reply.session === this.session && reply.requestId === request.requestId ? reply : undefined
  }

  async #attach(lane: 'host' | 'authority'): Promise<void> {
    const samples: ClockSyncSample[] = []
    for (let i = 0; i < 3 && this.#active; i++) {
      const clientSendUs = profileNowUs(), reply = await this.#request(lane, 'clock')
      if (!reply || reply.nowUs === undefined) break
      samples.push({clientSendUs, clientReceiveUs: profileNowUs(), remoteReceiveUs: reply.nowUs, remoteSendUs: reply.nowUs})
    }
    const clock = bestClockAlignment(samples)
    if (!this.#active || !clock) return
    if (await this.#request(lane, 'start', {offsetUs: clock.offsetUs, uncertaintyUs: clock.uncertaintyUs})) this.#attached.add(lane)
  }

  async start(): Promise<void> {
    await Promise.all([this.#request('renderer', 'start'), this.#attach('host'), this.#attach('authority')])
  }

  async clear(): Promise<void> {
    this.#fragments.clear()
    this.#frozen = undefined
    this.#startedUs = profileNowUs()
    await Promise.all([...lanes.map(lane => this.#request(lane, 'clear')),
      ...[...this.#workers.values()].map(connection => this.#bounded(connection.control('clear')))])
  }

  async resume(): Promise<void> {
    this.#frozen = undefined
    await Promise.all([...lanes.map(lane => this.#request(lane, 'resume')),
      ...[...this.#workers.values()].map(connection => this.#bounded(connection.control('resume')))])
  }

  async close(): Promise<void> {
    this.#active = false
    this.#fragments.clear()
    this.#frozen = undefined
    for (const worker of this.#workers.values()) worker.close()
    this.#workers.clear()
    await Promise.all(lanes.map(lane => this.#request(lane, 'stop')))
  }

  async snapshot(freeze = false, reason = 'manual'): Promise<ProfilerSnapshot> {
    if (this.#frozen) return this.#frozen
    const nowUs = profileNowUs()
    if (!freeze && !this.#attached.has('authority')) await this.#attach('authority')
    const read = (lane: string) => {
      const cached = this.#fragments.get(lane)
      return !freeze && cached && cached.lastUs >= nowUs - PROFILE_RETENTION_MS * 1000 ?
        {fromUs: cached.lastUs - 250_000} : {}
    }
    const replies = await Promise.all([
      ...lanes.map(async lane => {
        const fragment = (await this.#request(lane, freeze ? 'pause' : 'snapshot', read(lane)))?.snapshot
        return fragment ? [fragment] : []
      }),
      ...[...this.#workers].map(async ([id, worker]) => await this.#bounded((async () => {
        if (freeze) await worker.control('pause')
        return worker.snapshot(read(id))
      })()) ?? []),
    ])
    const contexts = replies.flat().map(context => {
      if (freeze) return context
      const id = context.context.id
      const events = this.#fragments.get(id)?.events ?? new Map<number, ProfilerEvent>()
      for (const event of context.events) events.set(event.sequence, event)
      const oldestUs = nowUs - PROFILE_RETENTION_MS * 1000
      for (const [sequence, event] of events) {
        if (event.timestampUs + (event.kind === 'span' ? event.durationUs : 0) < oldestUs) events.delete(sequence)
      }
      while (events.size > context.retainedCapacity) events.delete(events.keys().next().value!)
      const lastUs = Math.max(context.captureEndUs ?? 0, this.#fragments.get(id)?.lastUs ?? 0)
      this.#fragments.set(id, {context, events, lastUs})
      return {...context, events: [...events.values()], captureStartUs: undefined, captureEndUs: undefined}
    })
    const snapshot = mergeProfileCapture(this.session, this.#startedUs, freeze, contexts, this.#expected, freeze ? reason : 'live')
    if (freeze) this.#frozen = snapshot
    return snapshot
  }

  async exportSnapshot(): Promise<ProfilerSnapshot> {
    const frozen = await this.snapshot(true, 'export')
    const missing = lanes.filter(lane => frozen.incompleteContexts.includes(lane))
    if (!missing.length) return frozen
    // The authority processes controls between committed steps. A delayed
    // pause can take effect after the initial request times out. Accept
    // only a frozen snapshot from this same capture and process.
    const recovered = await Promise.all(missing.map(async lane => {
      const deadline = performance.now() + 2000
      do {
        const reply = await this.#request(lane, 'snapshot')
        if (reply?.paused === true && reply.snapshot) return [reply.snapshot]
        if (lane !== 'authority') break
        await new Promise(resolve => window.setTimeout(resolve, 100))
      } while (this.#active && performance.now() < deadline)
      return []
    }))
    if (!recovered.some(rows => rows.length)) return frozen
    return this.#frozen = mergeProfileCapture(this.session, this.#startedUs, true,
      [...frozen.contexts, ...recovered.flat()], this.#expected, String(frozen.metadata.captureReason))
  }
}
