// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Full-Screen Retail Cutscene & AI-Upscaled Video Player (`Arcanum.exe 1.0.7.4`).
 *
 * Verified via Ghidra against `Arcanum.exe` (`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`):
 *  - `0x00402179` -> `0x00404810` + `0x004014a6`: Startup publisher/developer logos & Main Title Intro (`SierraLogo.bik` -> `TroikaLogo.bik` -> `#8 50000.bik`)
 *  - `0x00544600` / `0x0054460b`: New Game Intro Part 1 & Part 2 (`movies.mes #1 00069.bik` -> `#7 01138.bik`)
 *  - `0x004d34be` / `0x004d34d5`: Main Menu `View Intro` (`#8 50000.bik` -> `#1 00069.bik` -> `#7 01138.bik`)
 *  - `0x00449d48` (`SCR Action 103 fade(time, soundTrack, movieId, flag)`):
 *      - `#2` (`51169.bik`): Kerghan's Citadel Collapse (`02863`, `03061`, `01105`)
 *      - `#3` (`91568.bik`): The Vendigroth Device Firing (`02862`, `01105`)
 *      - `#4` (`02112.bik`, `soundTrack = 0`): Age of Legends / Banishment of Arronax — Nasrudin narration (`01109`)
 *      - `#4` (`02112.bik`, `soundTrack = 1`): Age of Legends / Banishment of Arronax — K'an Hua narration (`01093`)
 *      - `#5` (`G0021.bik`): Good Ending Aftermath (`02862`, `02863`, `03061`)
 *      - `#6` (`A0021.bik`): Dark Alliance / Evil Ending — Extinction of All Life (`01105`)
 *      - `#8` (`50000.bik`): Arcanum Main Title Intro — Magick vs. Technology
 *
 * Streams 2x Vulkan `ArtCNN_C4F32_DS` AI-upscaled AV1 + Opus `.webm` movies (`1600x800`, `1440x692`,
 * `1600x1200`) from `asset://movies/*.webm` with synchronized alternate narration tracks (`.track1.opus`).
 */

export type RetailMovieTriggerKind =
  | 'startup-logos'
  | 'view-intro'
  | 'new-game-intro'
  | 'nasrudin-history'
  | 'kanhua-history'
  | 'endgame-vendigroth-device'
  | 'endgame-falchion'
  | 'endgame-combat'
  | 'endgame-dark-alliance'

export interface RetailMovieQueueItem {
  readonly key: string
  readonly movieId: number | null
  readonly title: string
  readonly audioTrack?: number
}

export interface MovieManifestEntrySummary {
  readonly id: number | null
  readonly key: string
  readonly outputFile: string
  readonly outputWidth: number
  readonly outputHeight: number
  readonly durationSec: number
  readonly upscalerUsed: string
  readonly alternateAudioFiles: readonly string[]
}

export interface LoadedMovieManifest {
  readonly upscaler: string
  readonly scaleFactor: number
  readonly moviesById: Readonly<Record<string, string>>
  readonly entriesByKey: ReadonlyMap<string, MovieManifestEntrySummary>
  readonly entriesById: ReadonlyMap<number, MovieManifestEntrySummary>
}

export interface MovieAudioDuckTarget {
  getMixer?: () => {
    readonly muted?: boolean
    readonly categories?: { readonly music?: number; readonly ambient?: number }
  }
  updateMixer?: (patch: {
    readonly categories?: { readonly music?: number; readonly ambient?: number }
  }) => unknown
  stopVoice?: () => void
}

export interface ActiveMovieStatus {
  readonly playing: boolean
  readonly paused: boolean
  readonly readyState: number
  readonly trigger: RetailMovieTriggerKind | 'custom' | null
  readonly key: string | null
  readonly movieId: number | null
  readonly title: string | null
  readonly audioTrack: number
  readonly src: string | null
  readonly alternateAudioSrc: string | null
  readonly videoWidth: number
  readonly videoHeight: number
  readonly currentTime: number
  readonly duration: number
  readonly upscaler: string | null
  readonly recentMovies: readonly {
    readonly key: string
    readonly movieId: number | null
    readonly title: string
    readonly audioTrack: number
    readonly trigger: string
    readonly skipped: boolean
  }[]
}

export interface PlayMovieQueueResult {
  readonly played: boolean
  readonly skipped: boolean
  readonly keys: readonly string[]
}

const CUTSCENE_OVERLAY_ID = 'oa-cutscene-video-overlay'

const CANONICAL_MOVIES_BY_ID: Readonly<Record<number, { readonly key: string; readonly title: string }>> = Object.freeze({
  1: { key: '00069', title: 'Aboard the I.F.S. Zephyr' },
  2: { key: '51169', title: "The Fall of Kerghan's Citadel" },
  3: { key: '91568', title: 'The Vendigroth Device' },
  4: { key: '02112', title: 'The Age of Legends — Banishment of Arronax' },
  5: { key: 'g0021', title: 'Arcanum Restored' },
  6: { key: 'a0021', title: 'The Silence of Kerghan' },
  7: { key: '01138', title: 'The Crash of the I.F.S. Zephyr' },
  8: { key: '50000', title: 'Arcanum: Of Steamworks & Magick Obscura — Intro' },
})

/**
 * Pure Ghidra-verified mapping from campaign cutscene triggers to the exact `movies.mes` queue.
 */
export function resolveRetailMovieSequence(trigger: RetailMovieTriggerKind): readonly RetailMovieQueueItem[] {
  switch (trigger) {
    case 'startup-logos':
      return [
        { key: 'sierralogo', movieId: null, title: 'Sierra On-Line', audioTrack: 0 },
        { key: 'troikalogo', movieId: null, title: 'Troika Games', audioTrack: 0 },
        { key: '50000', movieId: 8, title: 'Arcanum: Of Steamworks & Magick Obscura — Intro', audioTrack: 0 },
      ]
    case 'view-intro':
      return [
        { key: '50000', movieId: 8, title: 'Arcanum: Of Steamworks & Magick Obscura — Intro', audioTrack: 0 },
        { key: '00069', movieId: 1, title: 'Aboard the I.F.S. Zephyr', audioTrack: 0 },
        { key: '01138', movieId: 7, title: 'The Crash of the I.F.S. Zephyr', audioTrack: 0 },
      ]
    case 'new-game-intro':
      return [
        { key: '00069', movieId: 1, title: 'Aboard the I.F.S. Zephyr', audioTrack: 0 },
        { key: '01138', movieId: 7, title: 'The Crash of the I.F.S. Zephyr', audioTrack: 0 },
      ]
    case 'nasrudin-history':
      return [{ key: '02112', movieId: 4, title: 'The Banishment of Arronax (Nasrudin)', audioTrack: 0 }]
    case 'kanhua-history':
      return [{ key: '02112', movieId: 4, title: "The Banishment of Arronax (K'an Hua)", audioTrack: 1 }]
    case 'endgame-vendigroth-device':
      return [
        { key: '91568', movieId: 3, title: 'The Vendigroth Device', audioTrack: 0 },
        { key: 'g0021', movieId: 5, title: 'Arcanum Restored', audioTrack: 0 },
      ]
    case 'endgame-falchion':
    case 'endgame-combat':
      return [
        { key: '51169', movieId: 2, title: "The Fall of Kerghan's Citadel", audioTrack: 0 },
        { key: 'g0021', movieId: 5, title: 'Arcanum Restored', audioTrack: 0 },
      ]
    case 'endgame-dark-alliance':
      return [{ key: 'a0021', movieId: 6, title: 'The Silence of Kerghan', audioTrack: 0 }]
  }
}

export function resolveMovieItemByKeyOrId(
  keyOrId: string | number,
  audioTrack = 0,
): RetailMovieQueueItem | null {
  if (typeof keyOrId === 'number' || /^\d+$/.test(String(keyOrId).trim())) {
    const num = Number(keyOrId)
    const byId = CANONICAL_MOVIES_BY_ID[num]
    if (byId) {
      return {
        key: byId.key,
        movieId: num,
        title: audioTrack === 1 && num === 4 ? "The Banishment of Arronax (K'an Hua)" : byId.title,
        audioTrack,
      }
    }
  }
  const clean = String(keyOrId)
    .trim()
    .toLowerCase()
    .replace(/\.(?:bik|webm|mp4)$/i, '')
  if (!clean) return null
  for (const [idStr, meta] of Object.entries(CANONICAL_MOVIES_BY_ID)) {
    if (meta.key === clean) {
      return { key: meta.key, movieId: Number(idStr), title: meta.title, audioTrack }
    }
  }
  if (clean === 'sierralogo') return { key: 'sierralogo', movieId: null, title: 'Sierra On-Line', audioTrack: 0 }
  if (clean === 'troikalogo') return { key: 'troikalogo', movieId: null, title: 'Troika Games', audioTrack: 0 }
  return { key: clean, movieId: null, title: clean, audioTrack }
}

let cachedManifestPromise: Promise<LoadedMovieManifest | null> | null = null
let cachedManifestSync: LoadedMovieManifest | null = null

export async function loadRetailMovieManifest(): Promise<LoadedMovieManifest | null> {
  if (cachedManifestPromise) return cachedManifestPromise
  if (typeof fetch !== 'function') return null
  cachedManifestPromise = (async () => {
    try {
      const res = await fetch('asset://movies/movies-manifest.json')
      if (!res.ok) return null
      const doc = (await res.json()) as {
        upscaler?: string
        scaleFactor?: number
        moviesById?: Record<string, string>
        entries?: Array<Record<string, unknown>>
      }
      const entriesByKey = new Map<string, MovieManifestEntrySummary>()
      const entriesById = new Map<number, MovieManifestEntrySummary>()
      for (const raw of doc.entries ?? []) {
        const key = typeof raw.key === 'string' ? raw.key.toLowerCase() : ''
        const outputFile = typeof raw.outputFile === 'string' ? raw.outputFile : `${key}.webm`
        if (!key) continue
        const id = typeof raw.id === 'number' && Number.isFinite(raw.id) ? raw.id : null
        const entry: MovieManifestEntrySummary = {
          id,
          key,
          outputFile,
          outputWidth: typeof raw.outputWidth === 'number' ? raw.outputWidth : 1600,
          outputHeight: typeof raw.outputHeight === 'number' ? raw.outputHeight : 800,
          durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : 0,
          upscalerUsed: typeof raw.upscalerUsed === 'string' ? raw.upscalerUsed : (doc.upscaler ?? 'artcnn-c4f32-ds'),
          alternateAudioFiles: Array.isArray(raw.alternateAudioFiles)
            ? raw.alternateAudioFiles.filter((f): f is string => typeof f === 'string')
            : [],
        }
        entriesByKey.set(key, entry)
        if (id !== null) entriesById.set(id, entry)
      }
      if (entriesByKey.size === 0) return null
      cachedManifestSync = {
        upscaler: typeof doc.upscaler === 'string' ? doc.upscaler : 'artcnn-c4f32-ds',
        scaleFactor: typeof doc.scaleFactor === 'number' ? doc.scaleFactor : 2,
        moviesById: doc.moviesById ?? {},
        entriesByKey,
        entriesById,
      }
      return cachedManifestSync
    } catch {
      return null
    }
  })()
  return cachedManifestPromise
}

interface ActivePlaybackControl {
  readonly videoEl: HTMLVideoElement
  readonly altAudioEl: HTMLAudioElement | null
  readonly item: RetailMovieQueueItem
  readonly trigger: RetailMovieTriggerKind | 'custom'
  readonly src: string
  readonly alternateAudioSrc: string | null
  readonly upscaler: string | null
  skipCurrent: () => void
  skipEntireQueue: () => void
}

let activeControl: ActivePlaybackControl | null = null
const recentMoviesLog: {
  key: string
  movieId: number | null
  title: string
  audioTrack: number
  trigger: string
  skipped: boolean
}[] = []

export function getActiveRetailMovieState(): ActiveMovieStatus {
  const ctl = activeControl
  const v = ctl?.videoEl ?? null
  return {
    playing: Boolean(ctl && v && !v.ended),
    paused: Boolean(v?.paused),
    readyState: v?.readyState ?? 0,
    trigger: ctl?.trigger ?? null,
    key: ctl?.item.key ?? null,
    movieId: ctl?.item.movieId ?? null,
    title: ctl?.item.title ?? null,
    audioTrack: ctl?.item.audioTrack ?? 0,
    src: ctl?.src ?? null,
    alternateAudioSrc: ctl?.alternateAudioSrc ?? null,
    videoWidth: v?.videoWidth ?? 0,
    videoHeight: v?.videoHeight ?? 0,
    currentTime: v ? Number(v.currentTime.toFixed(3)) : 0,
    duration: v && Number.isFinite(v.duration) ? Number(v.duration.toFixed(3)) : 0,
    upscaler: ctl?.upscaler ?? cachedManifestSync?.upscaler ?? null,
    recentMovies: [...recentMoviesLog],
  }
}

export function skipActiveRetailMovie(entireQueue = false): boolean {
  if (!activeControl) return false
  if (entireQueue) activeControl.skipEntireQueue()
  else activeControl.skipCurrent()
  return true
}

export async function controlActiveRetailMovie(command: {
  readonly action: 'pause' | 'resume' | 'seek' | 'skip' | 'skip-queue'
  readonly seekSec?: number
}): Promise<ActiveMovieStatus> {
  const ctl = activeControl
  if (ctl) {
    if (command.action === 'pause') {
      ctl.videoEl.pause()
      ctl.altAudioEl?.pause()
    } else if (command.action === 'resume') {
      await ctl.videoEl.play().catch(() => {})
      await ctl.altAudioEl?.play().catch(() => {})
    } else if (command.action === 'seek' && typeof command.seekSec === 'number' && Number.isFinite(command.seekSec)) {
      const target = Math.max(0, command.seekSec)
      // Ensure local asset:// stream has buffered up to `target` so non-Range file:// responses can seek anywhere
      if (
        ctl.videoEl.readyState < 4 &&
        (ctl.videoEl.seekable.length === 0 || ctl.videoEl.seekable.end(ctl.videoEl.seekable.length - 1) < target)
      ) {
        await new Promise<void>(resolve => {
          let settledBuf = false
          const doneBuf = () => {
            if (settledBuf) return
            settledBuf = true
            ctl.videoEl.removeEventListener('canplaythrough', doneBuf)
            resolve()
          }
          ctl.videoEl.addEventListener('canplaythrough', doneBuf, { once: true })
          setTimeout(doneBuf, 1800)
        })
      }
      await new Promise<void>(resolve => {
        let done = false
        const finish = () => {
          if (done) return
          done = true
          ctl.videoEl.removeEventListener('seeked', onSeeked)
          resolve()
        }
        const onSeeked = () => {
          const rvfc = (ctl.videoEl as HTMLVideoElement & {
            requestVideoFrameCallback?: (cb: () => void) => number
          }).requestVideoFrameCallback
          if (typeof rvfc === 'function' && !ctl.videoEl.paused) {
            rvfc.call(ctl.videoEl, () => finish())
            setTimeout(finish, 180)
          } else if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => requestAnimationFrame(() => finish()))
          } else {
            finish()
          }
        }
        ctl.videoEl.addEventListener('seeked', onSeeked, { once: true })
        setTimeout(finish, 1800)
        try {
          ctl.videoEl.currentTime = target
          if (ctl.altAudioEl) ctl.altAudioEl.currentTime = target
        } catch {
          finish()
        }
      })
    } else if (command.action === 'skip') {
      ctl.skipCurrent()
    } else if (command.action === 'skip-queue') {
      ctl.skipEntireQueue()
    }
  }
  return getActiveRetailMovieState()
}

function attachGlobalMovieApi(): void {
  if (typeof globalThis === 'undefined') return
  const g = globalThis as Record<string, unknown>
  if (g.__oaMoviePlayer) return
  g.__oaMoviePlayer = {
    getState: () => getActiveRetailMovieState(),
    skip: () => skipActiveRetailMovie(false),
    skipQueue: () => skipActiveRetailMovie(true),
    control: (cmd: Parameters<typeof controlActiveRetailMovie>[0]) => controlActiveRetailMovie(cmd),
    playTrigger: (trigger: RetailMovieTriggerKind, opts?: { autoSkipMs?: number }) =>
      playRetailMovieTrigger(trigger, opts),
    playMovie: (keyOrId: string | number, opts?: { audioTrack?: number; autoSkipMs?: number; startPausedAtSec?: number }) => {
      const item = resolveMovieItemByKeyOrId(keyOrId, opts?.audioTrack ?? 0)
      if (!item) return Promise.resolve({ played: false, skipped: false, keys: [] })
      return playRetailMovieQueue([item], {
        trigger: 'custom',
        ...(opts?.autoSkipMs !== undefined ? { autoSkipMs: opts.autoSkipMs } : {}),
        ...(opts?.startPausedAtSec !== undefined ? { startPausedAtSec: opts.startPausedAtSec } : {}),
      })
    },
  }
}

attachGlobalMovieApi()

export async function playRetailMovieTrigger(
  trigger: RetailMovieTriggerKind,
  options?: {
    readonly audioEngine?: MovieAudioDuckTarget
    readonly autoSkipMs?: number
  },
): Promise<PlayMovieQueueResult> {
  const queue = resolveRetailMovieSequence(trigger)
  return playRetailMovieQueue(queue, {
    trigger,
    ...(options?.audioEngine ? { audioEngine: options.audioEngine } : {}),
    ...(options?.autoSkipMs !== undefined ? { autoSkipMs: options.autoSkipMs } : {}),
  })
}

export async function playRetailMovieQueue(
  items: readonly RetailMovieQueueItem[],
  options?: {
    readonly trigger?: RetailMovieTriggerKind | 'custom'
    readonly audioEngine?: MovieAudioDuckTarget
    readonly autoSkipMs?: number
    readonly startPausedAtSec?: number
  },
): Promise<PlayMovieQueueResult> {
  attachGlobalMovieApi()
  if (typeof document === 'undefined' || items.length === 0) {
    return { played: false, skipped: false, keys: [] }
  }
  const manifest = await loadRetailMovieManifest()
  if (!manifest) {
    return { played: false, skipped: false, keys: [] }
  }

  // Cancel any preexisting movie overlay cleanly first
  if (activeControl) {
    activeControl.skipEntireQueue()
  }
  document.querySelectorAll(`#${CUTSCENE_OVERLAY_ID}`).forEach(el => el.remove())

  const triggerName = options?.trigger ?? 'custom'
  const resolvedQueue: {
    readonly item: RetailMovieQueueItem
    readonly entry: MovieManifestEntrySummary
    readonly src: string
    readonly alternateAudioSrc: string | null
  }[] = []
  for (const item of items) {
    const entry =
      (item.movieId !== null ? manifest.entriesById.get(item.movieId) : undefined) ??
      manifest.entriesByKey.get(item.key.toLowerCase())
    if (!entry) continue
    const trackIdx = item.audioTrack ?? 0
    const altFile =
      trackIdx > 0
        ? (entry.alternateAudioFiles.find(f => f.includes(`.track${trackIdx}.`)) ?? entry.alternateAudioFiles[0] ?? null)
        : null
    resolvedQueue.push({
      item,
      entry,
      src: `asset://movies/${entry.outputFile}`,
      alternateAudioSrc: altFile ? `asset://movies/${altFile}` : null,
    })
  }
  if (resolvedQueue.length === 0) {
    return { played: false, skipped: false, keys: [] }
  }

  // Duck background music & ambient loops while cutscene plays
  const audio = options?.audioEngine
  const prevMixer = audio?.getMixer?.()
  const savedMusic = prevMixer?.categories?.music
  const savedAmbient = prevMixer?.categories?.ambient
  audio?.stopVoice?.()
  if (audio?.updateMixer && (savedMusic !== undefined || savedAmbient !== undefined)) {
    audio.updateMixer({ categories: { music: 0, ambient: 0 } })
  }

  let abortQueue = false
  let anySkipped = false
  const playedKeys: string[] = []

  const overlay = document.createElement('div')
  overlay.id = CUTSCENE_OVERLAY_ID
  overlay.setAttribute('data-arcanum-cutscene', triggerName)
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:9600',
    'background:#000',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'overflow:hidden',
    'user-select:none',
    'cursor:pointer',
  ].join(';')

  const videoEl = document.createElement('video')
  videoEl.setAttribute('data-cutscene-video', '1')
  videoEl.playsInline = true
  videoEl.preload = 'auto'
  videoEl.style.cssText = [
    'width:100%',
    'height:100%',
    'max-width:100vw',
    'max-height:100vh',
    'object-fit:contain',
    'background:#000',
    'display:block',
  ].join(';')

  const captionBadge = document.createElement('div')
  captionBadge.setAttribute('data-cutscene-hint', '1')
  captionBadge.style.cssText = [
    'position:absolute',
    'right:20px',
    'bottom:16px',
    'padding:5px 12px',
    'background:rgba(14,10,7,0.72)',
    'border:1px solid rgba(181,141,70,0.55)',
    'border-radius:3px',
    'color:#d8c7a0',
    'font:600 12px/1.3 Georgia,serif',
    'letter-spacing:0.4px',
    'pointer-events:auto',
    'opacity:0.78',
  ].join(';')
  captionBadge.textContent = 'Esc / Space / Click to Skip'

  overlay.appendChild(videoEl)
  overlay.appendChild(captionBadge)
  document.body.appendChild(overlay)

  let ownedControl: ActivePlaybackControl | null = null
  try {
    for (const q of resolvedQueue) {
      if (abortQueue) break
      overlay.setAttribute('data-cutscene-key', q.item.key)
      if (q.item.movieId !== null) overlay.setAttribute('data-cutscene-id', String(q.item.movieId))
      else overlay.removeAttribute('data-cutscene-id')

      const altAudio = q.alternateAudioSrc ? new Audio(q.alternateAudioSrc) : null
      if (altAudio) {
        altAudio.preload = 'auto'
        videoEl.muted = true
      } else {
        videoEl.muted = false
      }
      videoEl.src = q.src

      await new Promise<void>(resolve => {
        let settled = false
        let skipTimer: ReturnType<typeof setTimeout> | undefined

        const cleanupSingle = (wasSkipped: boolean) => {
          if (settled) return
          settled = true
          if (skipTimer !== undefined) clearTimeout(skipTimer)
          window.removeEventListener('keydown', onKeyDown, true)
          overlay.removeEventListener('click', onClick)
          videoEl.removeEventListener('ended', onEnded)
          videoEl.removeEventListener('error', onError)
          try {
            videoEl.pause()
          } catch {}
          if (altAudio) {
            try {
              altAudio.pause()
              altAudio.src = ''
            } catch {}
          }
          if (wasSkipped) anySkipped = true
          playedKeys.push(q.item.key)
          recentMoviesLog.push({
            key: q.item.key,
            movieId: q.item.movieId,
            title: q.item.title,
            audioTrack: q.item.audioTrack ?? 0,
            trigger: triggerName,
            skipped: wasSkipped,
          })
          if (recentMoviesLog.length > 24) recentMoviesLog.shift()
          resolve()
        }

        const onEnded = () => cleanupSingle(false)
        const onError = () => cleanupSingle(false)
        const onClick = (ev: MouseEvent) => {
          ev.preventDefault()
          ev.stopPropagation()
          cleanupSingle(true)
        }
        const onKeyDown = (ev: KeyboardEvent) => {
          if (ev.key === 'Escape' || ev.key === ' ' || ev.key === 'Enter') {
            ev.preventDefault()
            ev.stopPropagation()
            if (ev.key === 'Escape') abortQueue = true
            cleanupSingle(true)
          }
        }

        const thisControl: ActivePlaybackControl = {
          videoEl,
          altAudioEl: altAudio,
          item: q.item,
          trigger: triggerName,
          src: q.src,
          alternateAudioSrc: q.alternateAudioSrc,
          upscaler: q.entry.upscalerUsed,
          skipCurrent: () => cleanupSingle(true),
          skipEntireQueue: () => {
            abortQueue = true
            cleanupSingle(true)
          },
        }
        ownedControl = thisControl
        activeControl = thisControl

        window.addEventListener('keydown', onKeyDown, true)
        overlay.addEventListener('click', onClick)
        videoEl.addEventListener('ended', onEnded, { once: true })
        videoEl.addEventListener('error', onError, { once: true })

        if (typeof options?.autoSkipMs === 'number' && options.autoSkipMs > 0) {
          skipTimer = setTimeout(() => {
            abortQueue = true
            cleanupSingle(true)
          }, options.autoSkipMs)
        }

        void (async () => {
          try {
            await videoEl.play()
            if (altAudio) {
              altAudio.currentTime = videoEl.currentTime
              await altAudio.play().catch(() => {})
            }
            if (typeof options?.startPausedAtSec === 'number' && Number.isFinite(options.startPausedAtSec)) {
              await controlActiveRetailMovie({ action: 'seek', seekSec: options.startPausedAtSec })
              videoEl.pause()
              altAudio?.pause()
            }
          } catch {
            // If autoplay with audio is blocked before user gesture, retry muted rather than failing
            if (!settled && !videoEl.muted) {
              try {
                videoEl.muted = true
                await videoEl.play()
              } catch {
                cleanupSingle(false)
              }
            }
          }
        })()
      })
    }
  } finally {
    if (ownedControl && activeControl === ownedControl) {
      activeControl = null
    }
    try {
      videoEl.pause()
      videoEl.removeAttribute('src')
      videoEl.load()
    } catch {}
    overlay.remove()
    if (audio?.updateMixer && (savedMusic !== undefined || savedAmbient !== undefined)) {
      audio.updateMixer({
        categories: {
          ...(savedMusic !== undefined ? { music: savedMusic } : {}),
          ...(savedAmbient !== undefined ? { ambient: savedAmbient } : {}),
        },
      })
    }
  }

  return {
    played: playedKeys.length > 0,
    skipped: anySkipped,
    keys: playedKeys,
  }
}
