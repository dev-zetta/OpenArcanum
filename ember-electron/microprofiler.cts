// SPDX-License-Identifier: GPL-3.0-or-later
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { Worker } from 'node:worker_threads'
import { ProfileLane, PROFILE_CAPACITY, type ProfilerSnapshot, type ProfileRequest } from '@openarcanum/agate/microprofiler'

export class HostMicroProfiler {
  readonly #lane = new ProfileLane({id: 'host', processName: 'OpenArcanum Electron', threadName: 'Electron host', processId: 3, threadId: 1}, 2048)
  #interval?: ReturnType<typeof setInterval>
  #stopSampling?: () => void

  request(request: ProfileRequest) {
    const reply = this.#lane.request(request)
    if (this.#lane.recording && !this.#interval) this.#sample()
    if (!this.#lane.recording) this.#stopSampling?.()
    return reply
  }

  stop() {
    const session = this.#lane.session
    if (session) this.request({version: 1, session, requestId: 1, action: 'stop'})
  }

  fault() { this.#lane.log('error', 'Desktop runtime fault') }

  #sample() {
    const delay = monitorEventLoopDelay({resolution: 20})
    const lane = this.#lane
    let cpu = process.cpuUsage(), time = performance.now()
    delay.enable()
    this.#interval = setInterval(() => {
      const nextCpu = process.cpuUsage(), now = performance.now(), memory = process.memoryUsage()
      const cpuMs = (nextCpu.user + nextCpu.system - cpu.user - cpu.system) / 1000
      lane.counter('host', 'Electron CPU', 100 * cpuMs / Math.max(1, now - time), '%')
      lane.counter('host', 'Electron RSS', memory.rss, 'bytes')
      lane.counter('host', 'Electron heap used', memory.heapUsed, 'bytes')
      if (delay.count > 0) lane.counter('host', 'Event loop delay p95', delay.percentile(95) / 1_000_000, 'ms')
      cpu = nextCpu
      time = now
      delay.reset()
    }, 1000)
    this.#interval.unref()
    this.#stopSampling = () => {
      clearInterval(this.#interval)
      this.#interval = undefined
      this.#stopSampling = undefined
      delay.disable()
    }
  }
}

export function isProfileExport(value: unknown): value is ProfilerSnapshot {
  const snapshot = value as ProfilerSnapshot | null
  return !!snapshot && snapshot.schemaVersion === 1 && snapshot.paused === true &&
    typeof snapshot.sessionId === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(snapshot.sessionId) &&
    Number.isFinite(snapshot.captureStartUs) && Number.isFinite(snapshot.captureEndUs) &&
    Array.isArray(snapshot.contexts) && snapshot.contexts.length <= 8 &&
    Array.isArray(snapshot.incompleteContexts) && snapshot.incompleteContexts.length <= 8 &&
    snapshot.contexts.every(context => context && Array.isArray(context.events) && context.events.length <= PROFILE_CAPACITY)
}

export type ProfileExportReply = {ok: true; files: {html: string; trace: string}} | {ok: false; message: string}
export function saveDesktopProfile(entry: string, directory: string, snapshot: ProfilerSnapshot): Promise<ProfileExportReply> {
  return new Promise(resolve => {
    const worker = new Worker(entry, {resourceLimits: {codeRangeSizeMb: 32, maxOldGenerationSizeMb: 192, maxYoungGenerationSizeMb: 8}})
    const finish = (result: ProfileExportReply) => {
      clearTimeout(timer)
      resolve(result)
      void worker.terminate().catch(() => {})
    }
    const unavailable = () => finish({ok: false, message: 'The profile export worker could not complete.'})
    const timer = setTimeout(unavailable, 15_000)
    worker.once('message', finish)
    worker.once('error', unavailable)
    worker.once('exit', unavailable)
    try { worker.postMessage({directory, snapshot}) }
    catch { unavailable() }
  })
}
