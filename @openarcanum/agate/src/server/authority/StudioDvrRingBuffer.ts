// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  StudioTimelineEventKind,
  StudioTimelineEventPin,
  StudioTimelineKeyframeMeta,
  StudioTimelineSummary,
  StudioWorldClockState,
} from '../../shared/editor/StudioProtocol'
import type { AuthoredStudioEntityRecord } from './EditorAuthorityService'

export const DEFAULT_MAX_DVR_KEYFRAMES = 64
export const DEFAULT_MAX_DVR_BYTES = 16 * 1024 * 1024
export const DEFAULT_MAX_TIMELINE_EVENTS = 256

export interface StudioDvrKeyframe {
  readonly frameSeq: number
  readonly capturedAtMs: number
  readonly elapsedSec: number
  readonly clockLabel: string
  readonly worldClock: StudioWorldClockState
  readonly revision: number
  readonly byteSize: number
  readonly checkpointDoc: unknown | null
  readonly authoredEntities: Map<string, AuthoredStudioEntityRecord>
  readonly deletedStockIds: Set<string>
  readonly hostileIds: Set<string>
}

function safeClonePayload<T>(val: T): T {
  if (val === null || val === undefined || typeof val !== 'object') return val
  try {
    return structuredClone(val)
  } catch {
    return JSON.parse(JSON.stringify(val)) as T
  }
}

function estimatePayloadBytes(
  checkpointDoc: unknown,
  authoredEntities: ReadonlyMap<string, AuthoredStudioEntityRecord>,
): number {
  let bytes = 256
  if (checkpointDoc !== null && checkpointDoc !== undefined) {
    try {
      bytes += Buffer.byteLength(JSON.stringify(checkpointDoc), 'utf8')
    } catch {
      bytes += 32 * 1024
    }
  }
  for (const [, rec] of authoredEntities) {
    try {
      bytes += 128 + Buffer.byteLength(JSON.stringify(rec.doc), 'utf8')
    } catch {
      bytes += 1024
    }
  }
  return bytes
}

/**
 * Strictly in-memory circular DVR ring buffer for WorldEd Playtest & Docked Live-Sim.
 * Enforces both keyframe-count (64) and heap-byte (16 MiB) ceilings with zero disk writes.
 */
export class StudioDvrRingBuffer {
  private readonly maxKeyframes: number
  private readonly maxBytes: number
  private readonly maxEvents: number
  private readonly frames: StudioDvrKeyframe[] = []
  private readonly events: StudioTimelineEventPin[] = []
  private totalBytes = 0
  private originTimestampMs: number | null = null
  private currentIndex = -1
  private nextFrameSeq = 1
  private nextEventSeq = 1

  constructor(options?: {
    readonly maxKeyframes?: number
    readonly maxBytes?: number
    readonly maxEvents?: number
  }) {
    this.maxKeyframes = Math.max(4, Math.min(256, Math.trunc(options?.maxKeyframes ?? DEFAULT_MAX_DVR_KEYFRAMES)))
    this.maxBytes = Math.max(64 * 1024, Math.trunc(options?.maxBytes ?? DEFAULT_MAX_DVR_BYTES))
    this.maxEvents = Math.max(16, Math.min(1024, Math.trunc(options?.maxEvents ?? DEFAULT_MAX_TIMELINE_EVENTS)))
  }

  get length(): number {
    return this.frames.length
  }

  get byteLength(): number {
    return this.totalBytes
  }

  get currentFrameIndex(): number {
    return this.currentIndex
  }

  clear(): void {
    this.frames.length = 0
    this.events.length = 0
    this.totalBytes = 0
    this.originTimestampMs = null
    this.currentIndex = -1
  }

  captureKeyframe(input: {
    readonly nowMs: number
    readonly worldClock: StudioWorldClockState
    readonly revision: number
    readonly checkpointDoc: unknown | null
    readonly authoredEntities: ReadonlyMap<string, AuthoredStudioEntityRecord>
    readonly deletedStockIds: ReadonlySet<string>
    readonly hostileIds: ReadonlySet<string>
  }): StudioDvrKeyframe | null {
    // If the user scrubbed backward and then resumed simulation, truncate future redo frames
    if (this.currentIndex >= 0 && this.currentIndex < this.frames.length - 1) {
      const removed = this.frames.splice(this.currentIndex + 1)
      for (const f of removed) this.totalBytes = Math.max(0, this.totalBytes - f.byteSize)
      const maxKeptElapsed = this.frames[this.frames.length - 1]?.elapsedSec ?? 0
      while (this.events.length > 0 && (this.events[this.events.length - 1]?.elapsedSec ?? 0) > maxKeptElapsed) {
        this.events.pop()
      }
    }

    const byteSize = estimatePayloadBytes(input.checkpointDoc, input.authoredEntities)
    if (byteSize > this.maxBytes) {
      return null
    }

    if (this.originTimestampMs === null || this.frames.length === 0) {
      this.originTimestampMs = input.nowMs
    }
    const elapsedSec = Math.max(0, Math.round(((input.nowMs - this.originTimestampMs) / 1000) * 10) / 10)

    const clonedAuthored = new Map<string, AuthoredStudioEntityRecord>()
    for (const [k, v] of input.authoredEntities) {
      clonedAuthored.set(k, {
        ...v,
        tile: [v.tile[0], v.tile[1]],
        offset: [v.offset[0], v.offset[1]],
        doc: safeClonePayload(v.doc),
      })
    }

    const frame: StudioDvrKeyframe = {
      frameSeq: this.nextFrameSeq++,
      capturedAtMs: input.nowMs,
      elapsedSec,
      clockLabel: input.worldClock.clockLabel,
      worldClock: { ...input.worldClock },
      revision: input.revision,
      byteSize,
      checkpointDoc: input.checkpointDoc ? safeClonePayload(input.checkpointDoc) : null,
      authoredEntities: clonedAuthored,
      deletedStockIds: new Set(input.deletedStockIds),
      hostileIds: new Set(input.hostileIds),
    }

    while (
      this.frames.length >= this.maxKeyframes ||
      (this.frames.length > 0 && this.totalBytes + byteSize > this.maxBytes)
    ) {
      const evicted = this.frames.shift()
      if (evicted) {
        this.totalBytes = Math.max(0, this.totalBytes - evicted.byteSize)
      }
    }

    this.frames.push(frame)
    this.totalBytes += byteSize
    this.currentIndex = this.frames.length - 1
    this.pruneOrphanEvents()
    return frame
  }

  recordEvent(input: {
    readonly kind: StudioTimelineEventKind
    readonly label: string
    readonly clockLabel: string
    readonly actorId?: string
    readonly tile?: readonly [number, number]
    readonly nowMs?: number
  }): StudioTimelineEventPin {
    const latestFrame = this.frames[this.frames.length - 1]
    const elapsedSec =
      latestFrame?.elapsedSec ??
      (this.originTimestampMs !== null && input.nowMs !== undefined
        ? Math.max(0, Math.round(((input.nowMs - this.originTimestampMs) / 1000) * 10) / 10)
        : 0)
    const pin: StudioTimelineEventPin = {
      seq: this.nextEventSeq++,
      frameIndex: Math.max(0, this.frames.length - 1),
      elapsedSec,
      clockLabel: input.clockLabel,
      kind: input.kind,
      ...(input.actorId ? { actorId: input.actorId } : {}),
      label: input.label,
      ...(input.tile ? { tile: [input.tile[0], input.tile[1]] } : {}),
    }
    if (this.events.length >= this.maxEvents) {
      this.events.shift()
    }
    this.events.push(pin)
    return pin
  }

  peekKeyframe(index: number): StudioDvrKeyframe | null {
    if (!Number.isInteger(index) || index < 0 || index >= this.frames.length) return null
    return this.frames[index] ?? null
  }

  commitScrubIndex(index: number): void {
    if (Number.isInteger(index) && index >= 0 && index < this.frames.length) {
      this.currentIndex = index
    }
  }

  getKeyframe(index: number): StudioDvrKeyframe | null {
    const frame = this.peekKeyframe(index)
    if (!frame) return null
    this.currentIndex = index
    return frame
  }

  getSummary(sinceEventSeq = 0): StudioTimelineSummary {
    const minElapsed = this.frames[0]?.elapsedSec ?? 0
    const maxElapsed = this.frames[this.frames.length - 1]?.elapsedSec ?? 0
    const keyframes: StudioTimelineKeyframeMeta[] = this.frames.map((f, idx) => ({
      index: idx,
      elapsedSec: f.elapsedSec,
      clockLabel: f.clockLabel,
      revision: f.revision,
      byteSize: f.byteSize,
    }))
    const filteredEvents = sinceEventSeq > 0 ? this.events.filter(e => e.seq > sinceEventSeq) : [...this.events]
    return {
      keyframeCount: this.frames.length,
      maxKeyframes: this.maxKeyframes,
      currentFrameIndex: this.currentIndex,
      totalBytes: this.totalBytes,
      maxBytes: this.maxBytes,
      durationSec: Math.max(0, Math.round((maxElapsed - minElapsed) * 10) / 10),
      keyframes,
      events: filteredEvents,
    }
  }

  private pruneOrphanEvents(): void {
    if (this.frames.length === 0) {
      this.events.length = 0
      return
    }
    const earliestElapsed = this.frames[0]!.elapsedSec
    while (this.events.length > 0 && this.events[0]!.elapsedSec < earliestElapsed) {
      this.events.shift()
    }
    // Re-index frameIndex pointers cleanly onto current array bounds
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i]!
      let bestIdx = 0
      for (let f = 0; f < this.frames.length; f++) {
        if (this.frames[f]!.elapsedSec <= ev.elapsedSec) bestIdx = f
        else break
      }
      if (ev.frameIndex !== bestIdx) {
        this.events[i] = { ...ev, frameIndex: bestIdx }
      }
    }
  }
}
