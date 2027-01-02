#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Idempotent CLI converter & Vulkan AI super-resolution upscaler (`ArtCNN_C4F32_DS`, 2x)
 * for all 10 retail Arcanum 1.0.7.4 Bink (`.bik`) cutscenes.
 */
import path from 'node:path'
import { parseArgs } from 'node:util'

import { convertRetailBinkMovies } from '../../@openarcanum/asset-converter/dist/src/movies/OriginalMovieConverter.cjs'

const REPO_ROOT = path.resolve(import.meta.dirname, '../..')

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      source: { type: 'string', default: path.resolve(REPO_ROOT, '..', 'Arcanum') },
      out: { type: 'string', default: path.join(REPO_ROOT, 'local-data', 'movies') },
      crf: { type: 'string', default: '24' },
      preset: { type: 'string', default: '8' },
      force: { type: 'boolean', default: false },
      cpu: { type: 'boolean', default: false },
    },
    strict: false,
  })

  const summary = convertRetailBinkMovies({
    sourceDir: String(values.source),
    outDir: String(values.out),
    crf: Number(values.crf ?? '24'),
    preset: Number(values.preset ?? '8'),
    force: Boolean(values.force),
    preferCpuFallback: Boolean(values.cpu),
  })
  console.log(JSON.stringify(summary, null, 2))
}

main().catch(err => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err))
  process.exitCode = 1
})
