#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Fast-Travel Cold & Warm Sector Streaming Benchmark + 3-Lane MicroProfiler Attribution.
 *
 * Measures wall-clock fast-travel duration (ms) across major Arcanum city/town hubs
 * (both first-visit cold sector hydration and return-visit warm cache hits) alongside
 * 3-lane MicroProfiler (`renderer`, `authority`, `host`) timers.
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { analyzeVideoProfileBundle } from '../verify/analyze-video-profile.mts'
import { REPO_ROOT, callPlaytestApi, launchPlaytestSession, stopPlaytestSession } from './playtest.mts'

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      headless: { type: 'boolean', default: false },
      label: { type: 'string', default: 'baseline' },
      'out-dir': { type: 'string', default: '2026-12-24-fast-travel-bench' },
    },
  })

  const label = (values.label ?? 'baseline').replace(/[^A-Za-z0-9._-]+/g, '-')
  const outSubDir = `${values['out-dir'] ?? '2026-12-24-fast-travel-bench'}/${label}`
  const outAbsDir = path.join(REPO_ROOT, 'local-data/research', outSubDir)
  fs.mkdirSync(outAbsDir, { recursive: true })

  const route: ReadonlyArray<{ readonly destination: string; readonly kind: 'cold' | 'warm' }> = [
    { destination: 'Shrouded Hills', kind: 'cold' },
    { destination: 'Tarant', kind: 'cold' },
    { destination: 'Caladon', kind: 'cold' },
    { destination: 'Ashbury', kind: 'cold' },
    { destination: 'Tarant', kind: 'warm' },
    { destination: 'Shrouded Hills', kind: 'warm' },
  ]

  await stopPlaytestSession().catch(() => {})
  await launchPlaytestSession({ show: !values.headless, timeoutMs: 30000 })
  try {
    await callPlaytestApi('POST', '/start-game', { mode: 'pregen', pregenIndex: 0 })
    await sleep(1200)
    await callPlaytestApi('POST', '/ui', { window: 'none' })
    await sleep(250)

    await callPlaytestApi('POST', '/record/start', {
      outDir: `${outSubDir}/video-profile`,
      name: `fast-travel-${label}`,
      fps: 15,
      maxDurationSec: 120,
    })

    const hops: Array<{
      readonly step: number
      readonly destination: string
      readonly kind: 'cold' | 'warm'
      readonly durationMs: number
      readonly ok: boolean
      readonly tile: unknown
    }> = []

    for (let i = 0; i < route.length; i++) {
      const leg = route[i]!
      const t0 = performance.now()
      const res = (await callPlaytestApi('POST', '/travel', { destination: leg.destination })) as {
        travelResult?: { ok?: boolean; destinationTile?: unknown }
      }
      const durationMs = Number((performance.now() - t0).toFixed(1))
      hops.push({
        step: i + 1,
        destination: leg.destination,
        kind: leg.kind,
        durationMs,
        ok: Boolean(res?.travelResult?.ok),
        tile: res?.travelResult?.destinationTile ?? null,
      })
    }

    const recStopped = (await callPlaytestApi('POST', '/record/stop', {})) as {
      manifest?: { bundleDir?: string; files?: { directory?: string } }
    }

    await callPlaytestApi('POST', '/screenshot', {
      outDir: outSubDir,
      filename: `final-arrival-${label}.png`,
    })

    const bundleDir =
      recStopped.manifest?.bundleDir ??
      recStopped.manifest?.files?.directory ??
      path.join(outAbsDir, 'video-profile')
    const microprofiler = await analyzeVideoProfileBundle({
      recordingOrDirPath: bundleDir,
      extractSpikes: false,
    })

    const coldHops = hops.filter(h => h.kind === 'cold')
    const warmHops = hops.filter(h => h.kind === 'warm')
    const totalMs = Number(hops.reduce((s, h) => s + h.durationMs, 0).toFixed(1))
    const avgColdMs = Number((coldHops.reduce((s, h) => s + h.durationMs, 0) / Math.max(1, coldHops.length)).toFixed(1))
    const avgWarmMs = Number((warmHops.reduce((s, h) => s + h.durationMs, 0) / Math.max(1, warmHops.length)).toFixed(1))

    const summary = {
      label,
      totalMs,
      avgColdMs,
      avgWarmMs,
      hops,
      microprofiler,
    }
    const reportPath = path.join(outAbsDir, 'fast-travel-report.json')
    fs.writeFileSync(reportPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
    process.stdout.write(`${JSON.stringify({ label, reportPath, totalMs, avgColdMs, avgWarmMs, hops }, null, 2)}\n`)
  } finally {
    await stopPlaytestSession().catch(() => {})
  }
}

main().catch(err => {
  process.stderr.write(`Fast-travel benchmark failed: ${err instanceof Error ? err.stack || err.message : String(err)}\n`)
  process.exit(1)
})
