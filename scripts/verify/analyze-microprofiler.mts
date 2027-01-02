#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  analyzeProfileTrace as analyzeBaseProfileTrace,
  type ChromeTraceDocument,
  formatTraceAnalysisText,
  type TraceAnalysisOptions,
} from '@zetta-app/microprofiler'

function parseNumericFlag(argv: readonly string[], prefix: string): number | undefined {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!
    if (arg.startsWith(`${prefix}=`)) {
      const parsed = Number(arg.slice(prefix.length + 1))
      if (Number.isFinite(parsed)) return parsed
    } else if (arg === prefix && i + 1 < argv.length) {
      const parsed = Number(argv[i + 1])
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return undefined
}

const FLAGS_WITH_VALUE = new Set([
  '--max-gpu-upload-mbps',
  '--max-gpu-upload-kb-per-frame',
  '--max-disabled-nodes',
  '--max-active-nodes',
  '--max-render-passes',
  '--max-bind-groups',
  '--max-small-textures',
  '--frame-budget-ms',
])

export function analyzeProfileTrace(trace: ChromeTraceDocument, extraOptions: TraceAnalysisOptions = {}) {
  return analyzeBaseProfileTrace(trace, {
    frameCounterNames: ['Frame interval', 'Tick wall time'],
    frameSpanNames: [],
    ...extraOptions,
  })
}

async function main() {
  const args = process.argv.slice(2)
  const json = args.includes('--json')
  const failOnFindings = args.includes('--fail-on-findings')
  const failOnCritical = args.includes('--fail-on-critical')
  const requireUncapped = args.includes('--require-uncapped')

  let filename: string | undefined
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!
    if (FLAGS_WITH_VALUE.has(arg)) {
      i += 1
      continue
    }
    if (!arg.startsWith('--')) {
      filename = arg
      break
    }
  }

  if (!filename) {
    throw new Error(
      'usage: npm run analyze:profile -- <trace.json> [--json] [--require-uncapped] [--fail-on-findings|--fail-on-critical] [--max-gpu-upload-mbps=<n>] [--max-gpu-upload-kb-per-frame=<n>] [--max-render-passes=<n>] [--max-bind-groups=<n>] [--max-small-textures=<n>] [--max-active-nodes=<n>] [--max-disabled-nodes=<n>] [--frame-budget-ms=<n>]',
    )
  }

  const maxUploadMbps = parseNumericFlag(args, '--max-gpu-upload-mbps')
  const maxUploadKbPerFrame = parseNumericFlag(args, '--max-gpu-upload-kb-per-frame')
  const maxDisabledNodes = parseNumericFlag(args, '--max-disabled-nodes')
  const maxActiveNodes = parseNumericFlag(args, '--max-active-nodes')
  const maxRenderPasses = parseNumericFlag(args, '--max-render-passes')
  const maxBindGroups = parseNumericFlag(args, '--max-bind-groups')
  const maxSmallTextures = parseNumericFlag(args, '--max-small-textures')
  const frameBudgetMs = parseNumericFlag(args, '--frame-budget-ms')

  const options: TraceAnalysisOptions = {
    ...(requireUncapped ? { requireUncapped: true } : {}),
    ...(maxUploadMbps !== undefined
      ? { warnGpuUploadMbps: maxUploadMbps, criticalGpuUploadMbps: maxUploadMbps * 2 }
      : {}),
    ...(maxUploadKbPerFrame !== undefined
      ? {
          warnGpuUploadBytesPerFrame: maxUploadKbPerFrame * 1024,
          criticalGpuUploadBytesPerFrame: maxUploadKbPerFrame * 2048,
        }
      : {}),
    ...(maxDisabledNodes !== undefined ? { warnDisabledNodeCount: maxDisabledNodes } : {}),
    ...(maxActiveNodes !== undefined
      ? { warnActiveNodeCount: maxActiveNodes, criticalActiveNodeCount: maxActiveNodes * 3 }
      : {}),
    ...(maxRenderPasses !== undefined
      ? { warnRenderPassesPerFrame: maxRenderPasses, criticalRenderPassesPerFrame: maxRenderPasses * 2 }
      : {}),
    ...(maxBindGroups !== undefined
      ? { warnBindGroupsPerFrame: maxBindGroups, criticalBindGroupsPerFrame: maxBindGroups * 3 }
      : {}),
    ...(maxSmallTextures !== undefined
      ? { warnSmallTextureCount: maxSmallTextures, criticalSmallTextureCount: maxSmallTextures * 4 }
      : {}),
    ...(frameBudgetMs !== undefined ? { frameBudgetMs } : {}),
  }

  const trace = JSON.parse(await readFile(path.resolve(filename), 'utf8')) as ChromeTraceDocument
  const report = analyzeProfileTrace(trace, options)
  if (json) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(
      formatTraceAnalysisText(report, {
        label: 'OpenArcanum profile',
        worstFramesTitle: 'Worst renderer frames and authority ticks',
      }),
    )
  }

  if (failOnCritical && report.bottleneckFindings.some(f => f.severity === 'critical')) {
    process.exitCode = 2
  } else if (
    failOnFindings &&
    report.bottleneckFindings.some(f => f.severity === 'warn' || f.severity === 'critical')
  ) {
    process.exitCode = 2
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
