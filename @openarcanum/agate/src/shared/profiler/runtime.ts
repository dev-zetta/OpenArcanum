// SPDX-License-Identifier: GPL-3.0-or-later
import {createProfiler, type Profiler} from './profiler'
import {redactProfilerFields} from './logger'
import type {ProfilerContext, ProfilerContextSnapshot, ProfilerLogLevel} from './types'

export const PROFILE_IPC_VERSION = 1
export const PROFILE_RETENTION_MS = 30_000
export const PROFILE_CAPACITY = 65_536
export const PROFILE_TIMEOUT_MS = 500
export const PROFILE_REFRESH_MS = 250
export type ProfileAction = 'clock' | 'start' | 'pause' | 'resume' | 'clear' | 'snapshot' | 'stop'
export interface ProfileRequest {
  version: typeof PROFILE_IPC_VERSION
  action: ProfileAction
  session: string
  requestId: number
  offsetUs?: number
  uncertaintyUs?: number
  fromUs?: number
}
export interface ProfileResponse {
  version: typeof PROFILE_IPC_VERSION
  session: string
  requestId: number
  status: 'ok' | 'unavailable'
  nowUs?: number
  paused?: boolean
  snapshot?: ProfilerContextSnapshot
}
export const profileNowUs = () => (performance.timeOrigin + performance.now()) * 1_000
const actions: readonly string[] = ['clock', 'start', 'pause', 'resume', 'clear', 'snapshot', 'stop']

export function readProfileRequest(value: unknown): ProfileRequest | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const request = value as ProfileRequest
  if (request.version !== PROFILE_IPC_VERSION || !actions.includes(request.action) ||
    typeof request.session !== 'string' || !/^[a-zA-Z0-9-]{1,64}$/.test(request.session) ||
    !Number.isSafeInteger(request.requestId) || request.requestId < 1) return null
  const allowed = ['version', 'action', 'session', 'requestId']
  if (request.action === 'start') {
    allowed.push('offsetUs', 'uncertaintyUs')
    if (request.offsetUs !== undefined && (!Number.isFinite(request.offsetUs) || Math.abs(request.offsetUs) > 60_000_000)) return null
    if (request.uncertaintyUs !== undefined && (!Number.isFinite(request.uncertaintyUs) || request.uncertaintyUs < 0)) return null
  }
  if (request.action === 'snapshot') {
    allowed.push('fromUs')
    if (request.fromUs !== undefined && !Number.isFinite(request.fromUs)) return null
  }
  return Object.keys(request).every(key => allowed.includes(key)) ? request : null
}

type Fields = Readonly<Record<string, number | boolean | string>>
type Span = readonly [Profiler, number]
type Context = Omit<ProfilerContext, 'clockOffsetUs' | 'clockUncertaintyUs'>

/** One recorder belongs to one process or attached worker. Inactive lanes do
 * not allocate rings, take timestamps, or retain gameplay objects. */
export class ProfileLane {
  #recorder?: Profiler
  #recording = false
  #captureBoundary = 0
  #sequence = 0
  #frameId?: number

  constructor(readonly context: Context, readonly capacity = PROFILE_CAPACITY) {}
  get recording(): boolean { return this.#recording }
  get session(): string | undefined { return this.#recorder?.sessionId }

  request(request: ProfileRequest): ProfileResponse {
    const reply: ProfileResponse = {version: PROFILE_IPC_VERSION, requestId: request.requestId, session: request.session, status: 'ok'}
    if (request.action === 'clock') return {...reply, nowUs: profileNowUs()}
    if (request.action === 'start') {
      if (this.session !== request.session) {
        this.#recorder = createProfiler({context: {...this.context, clockOffsetUs: request.offsetUs, clockUncertaintyUs: request.uncertaintyUs},
          sessionId: request.session, capacity: this.capacity, retentionMs: PROFILE_RETENTION_MS})
        this.#sequence = 0
        this.#frameId = undefined
        this.#recording = true
      }
      return reply
    }
    const recorder = this.#recorder
    if (!recorder || recorder.sessionId !== request.session) return {...reply, status: 'unavailable'}
    switch (request.action) {
      case 'pause':
        recorder.pause()
        this.#frameId = undefined
        this.#captureBoundary++
        this.#recording = false
        return {...reply, paused: true, snapshot: recorder.contextSnapshot()}
      case 'resume':
        recorder.resume()
        this.#recording = true
        break
      case 'clear':
        recorder.clear()
        this.#frameId = undefined
        this.#captureBoundary++
        break
      case 'snapshot':
        return {...reply, paused: !this.#recording, snapshot: recorder.contextSnapshot({fromUs: request.fromUs})}
      case 'stop':
        this.#recording = false
        this.#recorder = undefined
        this.#frameId = undefined
        break
    }
    return reply
  }

  begin(category: string, name: string): Span | undefined {
    if (!this.#recording) return
    const recorder = this.#recorder!
    return [recorder, recorder.begin(category, name, undefined, this.#frameId)]
  }

  end(span: Span | undefined): void {
    if (span && this.#recorder === span[0]) span[0].end(span[1])
  }

  startFrame(): number | undefined {
    if (!this.#recording) return
    this.#frameId = ++this.#sequence
    this.#recorder!.markFrame(this.#frameId, 'start')
    return this.#frameId
  }

  endFrame(frameId: number | undefined): void {
    if (frameId === undefined || frameId !== this.#frameId) return
    if (this.#recording) this.#recorder!.markFrame(frameId, 'end')
    this.#frameId = undefined
  }

  isCurrentFrame(frameId: number | undefined): boolean {
    return this.#recording && frameId !== undefined && frameId === this.#frameId
  }

  counter(category: string, name: string, value: number, unit: string): void {
    if (this.#recording && Number.isFinite(value)) this.#recorder!.counter(category, name, value, unit, undefined, this.#frameId)
  }

  startElapsed(): readonly [Profiler, number, number] | undefined {
    if (this.#recording) return [this.#recorder!, performance.now(), this.#captureBoundary]
  }

  endElapsed(start: readonly [Profiler, number, number] | undefined, category: string, name: string): void {
    if (start && this.#recording && start[0] === this.#recorder && start[2] === this.#captureBoundary)
      this.counter(category, name, performance.now() - start[1], 'ms')
  }

  flow(phase: 'start' | 'end', scriptEpoch: number, revision: number): void {
    if (this.#recording && Number.isSafeInteger(scriptEpoch) && Number.isSafeInteger(revision))
      this.#recorder!.flow(phase, `${scriptEpoch}:${revision}`, 'snapshot', 'Authority snapshot', undefined, this.#frameId)
  }

  log(level: ProfilerLogLevel, name: string, fields: Fields = {}): void {
    if (!this.#recording) return
    const bounded = Object.fromEntries(Object.entries(fields).slice(0, 12).map(([key, value]) =>
      [key.slice(0, 48), typeof value === 'string' ? value.slice(0, 160) : value]))
    this.#recorder!.log(level, name, redactProfilerFields(bounded))
  }
}

export const rendererProfile = new ProfileLane({id: 'renderer', processName: 'OpenArcanum Renderer', threadName: 'Renderer', processId: 1, threadId: 1})
export const authorityProfile = new ProfileLane({id: 'authority', processName: 'OpenArcanum Authority', threadName: 'Authority', processId: 2, threadId: 1})
