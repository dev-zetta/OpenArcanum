#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { analyzeProfileTrace, formatTraceAnalysisText, type ChromeTraceDocument } from '@zetta-app/microprofiler'

const execFileAsync = promisify(execFile)

export interface RecordingAnalysisResult {
  readonly manifestPath: string
  readonly videoMp4: string
  readonly videoBytes: number
  readonly traceJson: string
  readonly capturedFrames: number
  readonly fps: number
  readonly videoDurationMs: number
  readonly lanesCaptured: readonly string[]
  readonly correlatedWorstSpikes: ReadonlyArray<{
    readonly rank: number
    readonly videoTimecode: string
    readonly videoTimeMs: number
    readonly nearestVideoFrame: number
    readonly metricName: string
    readonly thread: string
    readonly durationMs: number
    readonly activeWindow: string | null
    readonly mapId: string | null
    readonly playerTile: readonly [number, number] | null
    readonly extractedKeyframePng?: string
  }>
  readonly dominantTimers: ReadonlyArray<{
    readonly name: string
    readonly category: string
    readonly thread: string
    readonly calls: number
    readonly inclusiveMs: number
    readonly p95Ms: number
    readonly maximumMs: number
  }>
  readonly formattedSummary: string
}

export async function analyzeVideoProfileBundle(options: {
  readonly recordingOrDirPath: string
  readonly extractSpikes?: boolean
  readonly maxExtractedSpikes?: number
}): Promise<RecordingAnalysisResult> {
  let target = path.resolve(options.recordingOrDirPath)
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    const entries = fs
      .readdirSync(target)
      .filter(f => f.endsWith('.recording.json'))
      .sort()
    if (entries.length === 0) {
      throw new Error(`No *.recording.json manifest found in ${target}`)
    }
    target = path.join(target, entries[entries.length - 1]!)
  }
  if (!fs.existsSync(target)) {
    throw new Error(`Recording manifest not found: ${target}`)
  }

  const raw = JSON.parse(fs.readFileSync(target, 'utf8')) as {
    name: string
    fps: number
    capturedFrames: number
    videoDurationMs: number
    lanesCaptured: string[]
    files: { videoMp4: string; traceJson: string; directory: string }
    correlatedWorstSpikes: Array<{
      rank: number
      videoTimecode: string
      videoTimeMs: number
      nearestVideoFrame: number
      metricName: string
      thread: string
      durationMs: number
      activeWindow: string | null
      mapId: string | null
      playerTile: [number, number] | null
    }>
    dominantTimers?: Array<{
      name: string
      category: string
      thread: string
      calls: number
      inclusiveMs: number
      p95Ms: number
      maximumMs: number
    }>
  }

  const videoMp4 = raw.files.videoMp4
  const traceJson = raw.files.traceJson
  const videoBytes = fs.existsSync(videoMp4) ? fs.statSync(videoMp4).size : 0

  let traceSummaryText = ''
  let dominantTimers = raw.dominantTimers ?? []
  if (fs.existsSync(traceJson)) {
    const traceDoc = JSON.parse(fs.readFileSync(traceJson, 'utf8')) as ChromeTraceDocument
    const report = analyzeProfileTrace(traceDoc, {
      frameCounterNames: ['Frame interval', 'Tick wall time'],
      frameSpanNames: [],
    })
    traceSummaryText = formatTraceAnalysisText(report, {
      label: `OpenArcanum Video+MicroProfiler (${raw.name})`,
      worstFramesTitle: 'Worst renderer frames and authority ticks',
    })
    if (dominantTimers.length === 0) {
      dominantTimers = report.dominantTimers.map(dt => ({
        name: dt.name,
        category: dt.category,
        thread: dt.thread,
        calls: dt.calls,
        inclusiveMs: Number(dt.inclusiveMs.toFixed(3)),
        p95Ms: Number(dt.p95Ms.toFixed(3)),
        maximumMs: Number(dt.maximumMs.toFixed(3)),
      }))
    }
  }

  const maxSpikes = Math.max(1, Math.min(8, options.maxExtractedSpikes ?? 3))
  const enrichedSpikes: Array<RecordingAnalysisResult['correlatedWorstSpikes'][number]> = []
  for (const sp of raw.correlatedWorstSpikes) {
    let extractedKeyframePng: string | undefined
    if (options.extractSpikes && sp.rank <= maxSpikes && fs.existsSync(videoMp4)) {
      const spikesDir = path.join(path.dirname(target), `${raw.name}-spikes`)
      fs.mkdirSync(spikesDir, { recursive: true })
      const outPng = path.join(
        spikesDir,
        `spike-${String(sp.rank).padStart(2, '0')}-frame-${sp.nearestVideoFrame}-${Math.round(sp.durationMs)}ms.png`,
      )
      const seekSec = Math.max(0, sp.videoTimeMs / 1000).toFixed(3)
      await execFileAsync('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-ss',
        seekSec,
        '-i',
        videoMp4,
        '-frames:v',
        '1',
        outPng,
      ])
      if (fs.existsSync(outPng)) extractedKeyframePng = outPng
    }
    enrichedSpikes.push({
      ...sp,
      ...(extractedKeyframePng ? { extractedKeyframePng } : {}),
    })
  }

  const formattedLines = [
    traceSummaryText,
    '',
    `Video file: ${videoMp4} (${(videoBytes / 1024).toFixed(1)} KiB, ${raw.capturedFrames} frames @ ${raw.fps} fps, ${raw.videoDurationMs} ms)`,
    `Lanes captured: ${raw.lanesCaptured.join(', ')}`,
    'Correlated worst spikes (MicroProfiler <-> Gameplay Video):',
    ...enrichedSpikes.map(
      s =>
        `  #${s.rank} [${s.videoTimecode} / frame ${s.nearestVideoFrame}] ${s.metricName} (${s.thread}): ${s.durationMs} ms — window=${s.activeWindow ?? 'none'}, map=${s.mapId ?? 'n/a'}, tile=${s.playerTile ? `[${s.playerTile[0]},${s.playerTile[1]}]` : 'n/a'}${s.extractedKeyframePng ? ` -> ${s.extractedKeyframePng}` : ''}`,
    ),
  ]

  return {
    manifestPath: target,
    videoMp4,
    videoBytes,
    traceJson,
    capturedFrames: raw.capturedFrames,
    fps: raw.fps,
    videoDurationMs: raw.videoDurationMs,
    lanesCaptured: raw.lanesCaptured,
    correlatedWorstSpikes: enrichedSpikes,
    dominantTimers,
    formattedSummary: formattedLines.join('\n'),
  }
}

async function cliMain() {
  const args = process.argv.slice(2)
  const json = args.includes('--json')
  const extractSpikes = args.includes('--extract-spikes')
  const target = args.find(a => !a.startsWith('--'))
  if (!target) {
    throw new Error(
      'Usage: node scripts/with-local-tmp.mts node scripts/verify/analyze-video-profile.mts <path/to/name.recording.json|dir> [--extract-spikes] [--json]',
    )
  }
  const result = await analyzeVideoProfileBundle({
    recordingOrDirPath: target,
    extractSpikes,
  })
  if (json) {
    console.info(JSON.stringify(result, null, 2))
  } else {
    console.info(result.formattedSummary)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cliMain().catch(err => {
    console.error(err instanceof Error ? err.message : String(err))
    process.exitCode = 1
  })
}
