#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Live WebGPU Multi-Bot Archmage Spell Combat VFX Benchmark + Synchronized `.mp4` Video
 * + 3-Lane MicroProfiler + Google Perfetto (`trace_processor_shell`) Spike & Latency Analyzer.
 *
 * Usage:
 *   node scripts/with-local-tmp.mts node scripts/playtest/vfx-spell-benchmark.mts [--headless] [--bots 8] [--duration-ms 10000]
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { analyzeVideoProfileBundle } from '../verify/analyze-video-profile.mts'
import {
  REPO_ROOT,
  callPlaytestApi,
  launchPlaytestSession,
  runPerfettoQuery,
  stopPlaytestSession,
} from './playtest.mts'

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      headless: { type: 'boolean', default: false },
      bots: { type: 'string', default: '8' },
      'duration-ms': { type: 'string', default: '10000' },
      'volley-ms': { type: 'string', default: '70' },
      'out-dir': { type: 'string', default: '2026-12-24-vfx-bot-benchmark' },
    },
  })

  const botCount = Math.max(2, Math.min(16, Number(values.bots) || 8))
  const durationMs = Math.max(3000, Math.min(30000, Number(values['duration-ms']) || 10000))
  const volleyIntervalMs = Math.max(35, Math.min(300, Number(values['volley-ms']) || 70))
  const outSubDir = values['out-dir'] ?? '2026-12-24-vfx-bot-benchmark'
  const outAbsDir = path.join(REPO_ROOT, 'local-data/research', outSubDir)
  fs.mkdirSync(outAbsDir, { recursive: true })

  await stopPlaytestSession().catch(() => {})
  const launched = await launchPlaytestSession({ show: !values.headless, timeoutMs: 30000 })
  try {
    // Enter live retail campaign at Crash Site
    await callPlaytestApi('POST', '/start-game', { mode: 'pregen', pregenIndex: 0 })
    await sleep(1600)

    // Verify Quest Logbook + Reactive Tarantian screenshot quickly before clearing HUD modals for the arena benchmark
    for (let step = 0; step < 11; step++) {
      const dlg = (await callPlaytestApi('POST', '/dialogue', { optionIndex: 0 }).catch(() => null)) as {
        dialogueOpen?: boolean
      } | null
      if (!dlg?.dialogueOpen) break
      await sleep(120)
    }
    await callPlaytestApi('POST', '/ui', { window: 'records', bookTab: 'Quest' })
    await sleep(350)
    await callPlaytestApi('POST', '/screenshot', {
      outDir: outSubDir,
      filename: '00-quest-logbook-verified.png',
    })
    await callPlaytestApi('POST', '/ui', { window: 'none' })
    await sleep(350)

    // Start Google Perfetto contentTracing (WebGPU/Dawn/Viz/V8/Blink)
    await callPlaytestApi('POST', '/perfetto/start', {})

    // Start synchronized Gameplay Video (.mp4) + 3-lane MicroProfiler recording
    const recordStarted = (await callPlaytestApi('POST', '/record/start', {
      outDir: `${outSubDir}/video-profile`,
      name: 'vfx-8bot-16college-arena',
      fps: 30,
      maxDurationSec: Math.ceil(durationMs / 1000) + 10,
    })) as Record<string, unknown>

    // Launch the 8-Bot Archmage Spell Arena across all 16 colleges & 10 GPU shader archetypes
    const arenaStart = await callPlaytestApi('POST', '/vfx-benchmark', {
      action: 'start',
      botCount,
      volleyIntervalMs,
      botsPerVolley: 3,
      enableAudio: true,
    })

    // Run uninterrupted profiling window (zero synchronous capturePage/toPNG stalls inside the measured trace!)
    await sleep(durationMs)

    // Stop synchronized .mp4 + 3-lane MicroProfiler capture & Google Perfetto trace FIRST while battle still rages
    const recordStopped = (await callPlaytestApi('POST', '/record/stop', {})) as {
      manifest?: { bundleDir?: string; videoPath?: string; profilePath?: string; files?: { directory?: string } }
    }
    const perfettoStopped = (await callPlaytestApi('POST', '/perfetto/stop', {
      outDir: `${outSubDir}/perfetto`,
      name: 'vfx-8bot-16college-arena',
    })) as { tracePath: string; bytes: number }

    // Now capture 3 crisp live WebGPU battle screenshots while the 8 Archmage bots continue dueling
    await callPlaytestApi('POST', '/screenshot', {
      outDir: outSubDir,
      filename: '01-vfx-arena-opening-volley.png',
    })
    await sleep(450)
    await callPlaytestApi('POST', '/screenshot', {
      outDir: outSubDir,
      filename: '02-vfx-arena-peak-16colleges.png',
    })
    await sleep(450)
    await callPlaytestApi('POST', '/screenshot', {
      outDir: outSubDir,
      filename: '03-vfx-arena-lightning-hazards-pillars.png',
    })

    // Stop arena benchmark & collect in-engine rAF + GPU batch report
    const arenaStop = (await callPlaytestApi('POST', '/vfx-benchmark', {
      action: 'stop',
    })) as { ok: boolean; report: Record<string, unknown> }

    // Correlate & analyze 3-lane MicroProfiler + .mp4 video spikes
    const bundleDir = recordStopped.manifest?.bundleDir ?? path.join(outAbsDir, 'video-profile')
    const microprofilerAnalysis = await analyzeVideoProfileBundle({
      recordingOrDirPath: bundleDir,
      extractSpikes: true,
    })

    // Query Google Perfetto trace via trace_processor_shell across all 4 diagnostic presets
    const [topSlices, longSlices, webgpuGpu, v8Js] = await Promise.all([
      runPerfettoQuery({ tracePath: perfettoStopped.tracePath, preset: 'top_slices' }),
      runPerfettoQuery({ tracePath: perfettoStopped.tracePath, preset: 'long_slices' }),
      runPerfettoQuery({ tracePath: perfettoStopped.tracePath, preset: 'webgpu_gpu' }),
      runPerfettoQuery({ tracePath: perfettoStopped.tracePath, preset: 'v8_js' }),
    ])

    const summary = {
      ok: true,
      timestamp: new Date().toISOString(),
      launched,
      recordStarted,
      arenaStart,
      arenaReport: arenaStop.report,
      videoManifest: recordStopped.manifest ?? null,
      microprofilerAnalysis,
      perfetto: {
        tracePath: perfettoStopped.tracePath,
        bytes: perfettoStopped.bytes,
        topSlices: (topSlices as { output?: string }).output ?? '',
        longSlices: (longSlices as { output?: string }).output ?? '',
        webgpuGpu: (webgpuGpu as { output?: string }).output ?? '',
        v8Js: (v8Js as { output?: string }).output ?? '',
      },
    }

    const reportPath = path.join(outAbsDir, 'vfx-benchmark-report.json')
    fs.writeFileSync(reportPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
    process.stdout.write(`${JSON.stringify({ ok: true, reportPath, arenaReport: arenaStop.report, videoManifest: recordStopped.manifest, perfettoTrace: perfettoStopped.tracePath }, null, 2)}\n`)
  } finally {
    await stopPlaytestSession().catch(() => {})
  }
}

main().catch(err => {
  process.stderr.write(`VFX benchmark failed: ${err instanceof Error ? err.stack || err.message : String(err)}\n`)
  process.exit(1)
})
