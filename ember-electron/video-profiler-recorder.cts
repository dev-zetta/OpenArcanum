// SPDX-License-Identifier: GPL-3.0-or-later
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { BrowserWindow, WebContents } from 'electron'
import {
  analyzeProfileTrace,
  estimateClockAlignment,
  formatTraceAnalysisText,
  mergeProfileCapture,
  PROFILE_IPC_VERSION,
  profileNowUs,
  profilerSnapshotToTrace,
  writeProfilePair,
  type ProfileRequest,
  type ProfileResponse,
  type ProfilerContextSnapshot,
} from '@openarcanum/agate/microprofiler'
import type { HostMicroProfiler } from './microprofiler.cjs'

export interface VideoFrameSample {
  readonly frameIndex: number
  readonly videoTimeMs: number
  readonly wallElapsedMs: number
  readonly hostTimestampUs: number
  readonly width: number
  readonly height: number
  readonly rendererFrameCount: number | null
  readonly activeWindow: string | null
  readonly mapId: string | null
  readonly playerTile: readonly [number, number] | null
}

export interface CorrelatedSpikeEntry {
  readonly rank: number
  readonly metricName: string
  readonly thread: string
  readonly profilerFrameId: unknown
  readonly durationMs: number
  readonly timestampUs: number
  readonly elapsedFromStartMs: number
  readonly nearestVideoFrame: number
  readonly videoTimeMs: number
  readonly videoTimecode: string
  readonly activeWindow: string | null
  readonly mapId: string | null
  readonly playerTile: readonly [number, number] | null
}

export interface VideoProfileRecordingManifest {
  readonly schemaVersion: 1
  readonly name: string
  readonly sessionId: string
  readonly startedAt: string
  readonly stoppedAt: string
  readonly stopReason: 'manual' | 'max-duration' | 'shutdown'
  readonly fps: number
  readonly capturedFrames: number
  readonly droppedCaptures: number
  readonly videoDurationMs: number
  readonly wallDurationMs: number
  readonly recordingStartUs: number
  readonly recordingEndUs: number
  readonly files: {
    readonly directory: string
    readonly videoMp4: string
    readonly traceJson: string
    readonly profileHtml: string
    readonly summaryTxt: string
    readonly manifestJson: string
  }
  readonly lanesCaptured: readonly string[]
  readonly correlatedWorstSpikes: readonly CorrelatedSpikeEntry[]
  readonly dominantTimers: ReadonlyArray<{
    readonly name: string
    readonly category: string
    readonly thread: string
    readonly calls: number
    readonly inclusiveMs: number
    readonly p95Ms: number
    readonly maximumMs: number
  }>
  readonly frames: readonly VideoFrameSample[]
}

export interface VideoProfileStatus {
  readonly active: boolean
  readonly sessionId: string | null
  readonly name: string | null
  readonly outDir: string | null
  readonly fps: number | null
  readonly capturedFrames: number
  readonly elapsedMs: number
  readonly lastCompleted: {
    readonly manifestJson: string
    readonly videoMp4: string
    readonly traceJson: string
    readonly capturedFrames: number
    readonly worstSpikeMs: number
  } | null
}

export interface VideoProfilerRecorderDeps {
  readonly projectRoot: string
  readonly getWindow: () => BrowserWindow | null
  readonly hostProfiler: HostMicroProfiler
  readonly requestAuthorityProfile: (request: ProfileRequest) => Promise<ProfileResponse>
}

function formatVideoTimecode(ms: number): string {
  const clamped = Math.max(0, Math.round(ms))
  const minutes = Math.floor(clamped / 60000)
  const seconds = Math.floor((clamped % 60000) / 1000)
  const millis = clamped % 1000
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || `gameplay-${Date.now()}`
}

export class VideoProfilerRecorder {
  readonly #deps: VideoProfilerRecorderDeps
  #active: {
    readonly sessionId: string
    readonly name: string
    readonly targetDir: string
    readonly videoPath: string
    readonly fps: number
    readonly maxDurationMs: number
    readonly startedAtIso: string
    readonly startWallMs: number
    readonly startHostUs: number
    readonly ffmpeg: ChildProcessWithoutNullStreams | null
    readonly ffmpegExit: Promise<{ code: number | null; stderr: string }> | null
    readonly frames: VideoFrameSample[]
    requestId: number
    droppedCaptures: number
    capturingFrame: boolean
    stopping: Promise<VideoProfileRecordingManifest> | null
    timer: ReturnType<typeof setInterval> | null
    maxTimer: ReturnType<typeof setTimeout> | null
  } | null = null
  #lastCompleted: VideoProfileStatus['lastCompleted'] = null

  constructor(deps: VideoProfilerRecorderDeps) {
    this.#deps = deps
  }

  getStatus(): VideoProfileStatus {
    if (!this.#active) {
      return {
        active: false,
        sessionId: null,
        name: null,
        outDir: null,
        fps: null,
        capturedFrames: 0,
        elapsedMs: 0,
        lastCompleted: this.#lastCompleted,
      }
    }
    return {
      active: true,
      sessionId: this.#active.sessionId,
      name: this.#active.name,
      outDir: this.#active.targetDir,
      fps: this.#active.fps,
      capturedFrames: this.#active.frames.length,
      elapsedMs: Date.now() - this.#active.startWallMs,
      lastCompleted: this.#lastCompleted,
    }
  }

  private async requestRendererProfile(contents: WebContents, request: ProfileRequest): Promise<ProfileResponse> {
    if (contents.isDestroyed()) {
      return {
        version: PROFILE_IPC_VERSION,
        session: request.session,
        requestId: request.requestId,
        status: 'unavailable',
      }
    }
    try {
      const res = (await contents.executeJavaScript(
        `(() => {
          const lane = globalThis.__oaRendererProfile;
          if (!lane || typeof lane.request !== 'function') return null;
          return lane.request(${JSON.stringify(request)});
        })()`,
      )) as ProfileResponse | null
      return (
        res ?? {
          version: PROFILE_IPC_VERSION,
          session: request.session,
          requestId: request.requestId,
          status: 'unavailable',
        }
      )
    } catch {
      return {
        version: PROFILE_IPC_VERSION,
        session: request.session,
        requestId: request.requestId,
        status: 'unavailable',
      }
    }
  }

  async start(options?: {
    readonly outDir?: string
    readonly name?: string
    readonly fps?: number
    readonly maxDurationSec?: number
    readonly captureVideo?: boolean
  }): Promise<{
    ok: true
    sessionId: string
    name: string
    outDir: string
    videoMp4: string
    fps: number
    maxDurationSec: number
    captureVideo: boolean
  }> {
    if (this.#active) {
      throw new Error(`Video+MicroProfiler recording "${this.#active.name}" is already active`)
    }
    const win = this.#deps.getWindow()
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) {
      throw new Error('BrowserWindow is not ready for recording')
    }
    const contents = win.webContents
    const fps = Math.max(2, Math.min(30, Math.round(options?.fps ?? 10)))
    const maxDurationSec = Math.max(2, Math.min(120, Math.round(options?.maxDurationSec ?? 30)))
    const researchRoot = path.resolve(this.#deps.projectRoot, 'local-data', 'research')
    const rawSubDir = options?.outDir?.trim() || 'recordings'
    const subDir = rawSubDir.replace(/^(?:\.\/)?local-data\/research\/+/, '') || 'recordings'
    const targetDir = path.resolve(researchRoot, subDir)
    const rel = path.relative(researchRoot, targetDir)
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error(`Recording output directory must stay under ${researchRoot}`)
    }
    fs.mkdirSync(targetDir, { recursive: true })

    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const name = sanitizeSlug(options?.name ?? `openarcanum-${stamp}`)
    const sessionId = `vp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const captureVideo = options?.captureVideo !== false
    const videoPath = path.join(targetDir, `${name}.mp4`)

    // Stream JPEG buffers straight into ffmpeg stdin with wallclock timestamps
    // so zero intermediate frames hit the SSD and output plays at exact 1.0x real time.
    // When captureVideo === false (--no-video), skip ffmpeg & capturePage() so uncapped
    // GPU benchmarks suffer zero readback perturbation.
    let ffmpeg: ChildProcessWithoutNullStreams | null = null
    let ffmpegExit: Promise<{ code: number | null; stderr: string }> | null = null
    if (captureVideo) {
      const proc = spawn(
        'ffmpeg',
        [
          '-y',
          '-loglevel',
          'error',
          '-use_wallclock_as_timestamps',
          '1',
          '-f',
          'image2pipe',
          '-vcodec',
          'mjpeg',
          '-i',
          '-',
          '-fps_mode',
          'cfr',
          '-r',
          String(fps),
          '-vf',
          'pad=ceil(iw/2)*2:ceil(ih/2)*2',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          videoPath,
        ],
        { stdio: ['pipe', 'pipe', 'pipe'] },
      )
      ffmpeg = proc
      let stderrBuf = ''
      proc.stderr.on('data', (chunk: Buffer) => {
        if (stderrBuf.length < 4096) stderrBuf += chunk.toString('utf8')
      })
      ffmpegExit = new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
        proc.once('error', err => reject(err))
        proc.once('close', code => resolve({ code, stderr: stderrBuf }))
      })
    }

    let reqId = 0
    const nextReq = () => ++reqId

    // Synchronize renderer & authority clocks against host profileNowUs()
    const alignRemote = async (askClock: (r: ProfileRequest) => Promise<ProfileResponse>) => {
      const clientSendUs = profileNowUs()
      const reply = await askClock({
        version: PROFILE_IPC_VERSION,
        session: sessionId,
        requestId: nextReq(),
        action: 'clock',
      })
      const clientReceiveUs = profileNowUs()
      if (reply.status !== 'ok' || typeof reply.nowUs !== 'number') {
        return { offsetUs: 0, uncertaintyUs: 0 }
      }
      const aligned = estimateClockAlignment({
        clientSendUs,
        remoteReceiveUs: reply.nowUs,
        remoteSendUs: reply.nowUs,
        clientReceiveUs,
      })
      return { offsetUs: aligned.offsetUs, uncertaintyUs: aligned.uncertaintyUs }
    }

    const [rendererAlign, authorityAlign] = await Promise.all([
      alignRemote(r => this.requestRendererProfile(contents, r)),
      alignRemote(r => this.#deps.requestAuthorityProfile(r)),
    ])

    const startHostUs = profileNowUs()
    const startWallMs = Date.now()
    const startedAtIso = new Date(startWallMs).toISOString()

    await Promise.all([
      Promise.resolve(
        this.#deps.hostProfiler.request({
          version: PROFILE_IPC_VERSION,
          session: sessionId,
          requestId: nextReq(),
          action: 'start',
          offsetUs: 0,
          uncertaintyUs: 0,
        }),
      ),
      this.requestRendererProfile(contents, {
        version: PROFILE_IPC_VERSION,
        session: sessionId,
        requestId: nextReq(),
        action: 'start',
        offsetUs: rendererAlign.offsetUs,
        uncertaintyUs: rendererAlign.uncertaintyUs,
      }),
      this.#deps.requestAuthorityProfile({
        version: PROFILE_IPC_VERSION,
        session: sessionId,
        requestId: nextReq(),
        action: 'start',
        offsetUs: authorityAlign.offsetUs,
        uncertaintyUs: authorityAlign.uncertaintyUs,
      }),
    ])

    const state = {
      sessionId,
      name,
      targetDir,
      videoPath,
      fps,
      maxDurationMs: maxDurationSec * 1000,
      startedAtIso,
      startWallMs,
      startHostUs,
      ffmpeg,
      ffmpegExit,
      frames: [] as VideoFrameSample[],
      requestId: reqId,
      droppedCaptures: 0,
      capturingFrame: false,
      stopping: null as Promise<VideoProfileRecordingManifest> | null,
      timer: null as ReturnType<typeof setInterval> | null,
      maxTimer: null as ReturnType<typeof setTimeout> | null,
    }
    this.#active = state

    const captureOneFrame = async () => {
      if (this.#active !== state || state.stopping || state.capturingFrame) {
        if (state.capturingFrame) state.droppedCaptures++
        return
      }
      const curWin = this.#deps.getWindow()
      if (!curWin || curWin.isDestroyed() || curWin.webContents.isDestroyed()) return
      state.capturingFrame = true
      try {
        const hostTimestampUs = profileNowUs()
        const wallElapsedMs = Date.now() - state.startWallMs
        const [image, telemetry] = await Promise.all([
          curWin.webContents.capturePage(),
          curWin.webContents
            .executeJavaScript(
              `(() => {
                const c = globalThis.AGate?._engine?.client;
                const b = globalThis.__oaGuiBridge;
                const loc = c?.player?.base?.location;
                return {
                  frameCount: typeof c?.scene?.frameCount === 'number' ? c.scene.frameCount : null,
                  activeWindow: typeof b?.activeWindow === 'string' ? b.activeWindow : null,
                  mapId: c?.map?.id ?? c?.map?.name ?? null,
                  tile: loc ? [Math.round(loc.x), Math.round(loc.y)] : null,
                };
              })()`,
            )
            .catch(() => ({ frameCount: null, activeWindow: null, mapId: null, tile: null })) as Promise<{
            frameCount: number | null
            activeWindow: string | null
            mapId: string | null
            tile: readonly [number, number] | null
          }>,
        ])
        if (this.#active !== state || state.stopping || !state.ffmpeg || !state.ffmpeg.stdin.writable) return
        const ffmpegProc = state.ffmpeg
        const jpeg = image.toJPEG(88)
        const size = image.getSize()
        if (jpeg.byteLength === 0 || size.width <= 0 || size.height <= 0) return
        const frameIndex = state.frames.length
        const videoTimeMs = wallElapsedMs
        state.frames.push({
          frameIndex,
          videoTimeMs,
          wallElapsedMs,
          hostTimestampUs,
          width: size.width,
          height: size.height,
          rendererFrameCount: telemetry.frameCount,
          activeWindow: telemetry.activeWindow,
          mapId: telemetry.mapId,
          playerTile: telemetry.tile,
        })
        await new Promise<void>((resolve, reject) => {
          const ok = ffmpegProc.stdin.write(jpeg, err => {
            if (err) reject(err)
          })
          if (ok) resolve()
          else ffmpegProc.stdin.once('drain', resolve)
        })
      } catch {
        state.droppedCaptures++
      } finally {
        state.capturingFrame = false
      }
    }

    if (captureVideo) {
      // Capture frame 0 immediately so even short recordings have an initial keyframe
      await captureOneFrame()

      const intervalMs = Math.max(33, Math.round(1000 / fps))
      state.timer = setInterval(() => {
        void captureOneFrame()
      }, intervalMs)
    }
    state.maxTimer = setTimeout(() => {
      if (this.#active === state && !state.stopping) {
        void this.stop('max-duration').catch(() => {})
      }
    }, state.maxDurationMs)
    state.maxTimer.unref?.()

    return {
      ok: true,
      sessionId,
      name,
      outDir: targetDir,
      videoMp4: videoPath,
      fps,
      maxDurationSec,
      captureVideo,
    }
  }

  async stop(reason: 'manual' | 'max-duration' | 'shutdown' = 'manual'): Promise<VideoProfileRecordingManifest> {
    const state = this.#active
    if (!state) {
      throw new Error('No Video+MicroProfiler recording is currently active')
    }
    if (state.stopping) return state.stopping

    state.stopping = (async () => {
      if (state.timer) clearInterval(state.timer)
      if (state.maxTimer) clearTimeout(state.maxTimer)
      state.timer = null
      state.maxTimer = null

      // Wait briefly if an in-flight frame capture is finishing
      const waitDeadline = Date.now() + 1500
      while (state.capturingFrame && Date.now() < waitDeadline) {
        await new Promise(r => setTimeout(r, 25))
      }

      const recordingEndUs = profileNowUs()
      const stoppedAtIso = new Date().toISOString()
      const wallDurationMs = Date.now() - state.startWallMs

      const win = this.#deps.getWindow()
      const contents = win && !win.isDestroyed() ? win.webContents : null
      const nextReq = () => ++state.requestId

      const [hostSnapRes, rendererSnapRes, authoritySnapRes] = await Promise.all([
        Promise.resolve(
          this.#deps.hostProfiler.request({
            version: PROFILE_IPC_VERSION,
            session: state.sessionId,
            requestId: nextReq(),
            action: 'snapshot',
            fromUs: state.startHostUs,
          }),
        ),
        contents
          ? this.requestRendererProfile(contents, {
              version: PROFILE_IPC_VERSION,
              session: state.sessionId,
              requestId: nextReq(),
              action: 'snapshot',
              fromUs: state.startHostUs,
            })
          : Promise.resolve({
              version: PROFILE_IPC_VERSION,
              session: state.sessionId,
              requestId: nextReq(),
              status: 'unavailable' as const,
            }),
        this.#deps.requestAuthorityProfile({
          version: PROFILE_IPC_VERSION,
          session: state.sessionId,
          requestId: nextReq(),
          action: 'snapshot',
          fromUs: state.startHostUs,
        }),
      ])

      // Stop all 3 lanes so ring buffers go back to zero-overhead idle state
      await Promise.all([
        Promise.resolve(
          this.#deps.hostProfiler.request({
            version: PROFILE_IPC_VERSION,
            session: state.sessionId,
            requestId: nextReq(),
            action: 'stop',
          }),
        ),
        contents
          ? this.requestRendererProfile(contents, {
              version: PROFILE_IPC_VERSION,
              session: state.sessionId,
              requestId: nextReq(),
              action: 'stop',
            })
          : Promise.resolve(null),
        this.#deps.requestAuthorityProfile({
          version: PROFILE_IPC_VERSION,
          session: state.sessionId,
          requestId: nextReq(),
          action: 'stop',
        }),
      ]).catch(() => {})

      if (state.ffmpeg && state.ffmpegExit) {
        try {
          if (state.ffmpeg.stdin.writable) state.ffmpeg.stdin.end()
        } catch {}
        const ffRes = await state.ffmpegExit
        if (ffRes.code !== 0 && state.frames.length > 0) {
          throw new Error(`ffmpeg exited with code ${ffRes.code}: ${ffRes.stderr}`)
        }
      }

      const contexts: ProfilerContextSnapshot[] = []
      if (rendererSnapRes.status === 'ok' && rendererSnapRes.snapshot) contexts.push(rendererSnapRes.snapshot)
      if (authoritySnapRes.status === 'ok' && authoritySnapRes.snapshot) contexts.push(authoritySnapRes.snapshot)
      if (hostSnapRes.status === 'ok' && hostSnapRes.snapshot) contexts.push(hostSnapRes.snapshot)

      const merged = mergeProfileCapture(
        state.sessionId,
        state.startHostUs,
        true,
        contexts,
        ['renderer', 'authority', 'host'],
        `video-profile:${reason}`,
      )

      const writtenPair = await writeProfilePair(state.targetDir, merged)
      const tracePath = path.join(state.targetDir, `${state.name}.trace.json`)
      const htmlPath = path.join(state.targetDir, `${state.name}.profile.html`)
      if (writtenPair.trace !== tracePath && fs.existsSync(writtenPair.trace)) {
        fs.renameSync(writtenPair.trace, tracePath)
      }
      if (writtenPair.html !== htmlPath && fs.existsSync(writtenPair.html)) {
        fs.renameSync(writtenPair.html, htmlPath)
      }
      const pairSubdir = path.dirname(writtenPair.trace)
      if (pairSubdir !== state.targetDir) {
        try {
          if (fs.readdirSync(pairSubdir).length === 0) fs.rmdirSync(pairSubdir)
        } catch {}
      }

      const traceDoc = profilerSnapshotToTrace(merged)
      const report = analyzeProfileTrace(traceDoc, {
        frameCounterNames: ['Frame interval', 'Tick wall time'],
        frameSpanNames: [],
        maxWorstFrames: 15,
        maxDominantTimers: 15,
      })

      const findNearestFrame = (tsUs: number): VideoFrameSample | null => {
        if (state.frames.length === 0) return null
        let best = state.frames[0]!
        let bestDiff = Math.abs(best.hostTimestampUs - tsUs)
        for (let i = 1; i < state.frames.length; i++) {
          const cand = state.frames[i]!
          const diff = Math.abs(cand.hostTimestampUs - tsUs)
          if (diff < bestDiff) {
            best = cand
            bestDiff = diff
          }
        }
        return best
      }

      const correlatedWorstSpikes: CorrelatedSpikeEntry[] = report.worstFrames.map((wf, idx) => {
        const nearest = findNearestFrame(wf.timestampUs)
        const elapsedFromStartMs = Math.max(0, Number(((wf.timestampUs - state.startHostUs) / 1000).toFixed(2)))
        const videoTimeMs = nearest ? nearest.videoTimeMs : Math.round(elapsedFromStartMs)
        return {
          rank: idx + 1,
          metricName: wf.name,
          thread: wf.thread,
          profilerFrameId: wf.frameId,
          durationMs: Number(wf.durationMs.toFixed(3)),
          timestampUs: wf.timestampUs,
          elapsedFromStartMs,
          nearestVideoFrame: nearest ? nearest.frameIndex : 0,
          videoTimeMs,
          videoTimecode: formatVideoTimecode(videoTimeMs),
          activeWindow: nearest?.activeWindow ?? null,
          mapId: nearest?.mapId ?? null,
          playerTile: nearest?.playerTile ?? null,
        }
      })

      const summaryTxtPath = path.join(state.targetDir, `${state.name}.summary.txt`)
      const manifestPath = path.join(state.targetDir, `${state.name}.recording.json`)
      const videoDurationMs = Math.round((state.frames.length / state.fps) * 1000)

      const manifest: VideoProfileRecordingManifest = {
        schemaVersion: 1,
        name: state.name,
        sessionId: state.sessionId,
        startedAt: state.startedAtIso,
        stoppedAt: stoppedAtIso,
        stopReason: reason,
        fps: state.fps,
        capturedFrames: state.frames.length,
        droppedCaptures: state.droppedCaptures,
        videoDurationMs,
        wallDurationMs,
        recordingStartUs: state.startHostUs,
        recordingEndUs,
        files: {
          directory: state.targetDir,
          videoMp4: state.videoPath,
          traceJson: tracePath,
          profileHtml: htmlPath,
          summaryTxt: summaryTxtPath,
          manifestJson: manifestPath,
        },
        lanesCaptured: contexts.map(c => c.context.id),
        correlatedWorstSpikes,
        dominantTimers: report.dominantTimers.map(dt => ({
          name: dt.name,
          category: dt.category,
          thread: dt.thread,
          calls: dt.calls,
          inclusiveMs: Number(dt.inclusiveMs.toFixed(3)),
          p95Ms: Number(dt.p95Ms.toFixed(3)),
          maximumMs: Number(dt.maximumMs.toFixed(3)),
        })),
        frames: state.frames,
      }

      const correlationLines = [
        formatTraceAnalysisText(report, {
          label: `OpenArcanum Video+MicroProfiler (${state.name})`,
          worstFramesTitle: 'Worst renderer frames and authority ticks',
        }),
        '',
        `=== Synchronized Gameplay Video Correlation (${path.basename(state.videoPath)}, ${state.frames.length} frames @ ${state.fps} fps) ===`,
        ...correlatedWorstSpikes.map(
          s =>
            `  #${s.rank} [${s.videoTimecode} · video frame ${s.nearestVideoFrame}] ${s.metricName} (${s.thread}) = ${s.durationMs} ms | window=${s.activeWindow ?? 'none'} map=${s.mapId ?? 'n/a'} tile=${s.playerTile ? `[${s.playerTile[0]},${s.playerTile[1]}]` : 'n/a'}`,
        ),
        '',
      ]
      fs.writeFileSync(summaryTxtPath, correlationLines.join('\n'), 'utf8')
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')

      this.#lastCompleted = {
        manifestJson: manifestPath,
        videoMp4: state.videoPath,
        traceJson: tracePath,
        capturedFrames: state.frames.length,
        worstSpikeMs: correlatedWorstSpikes[0]?.durationMs ?? 0,
      }
      this.#active = null
      return manifest
    })()

    try {
      return await state.stopping
    } finally {
      if (this.#active === state) this.#active = null
    }
  }
}
