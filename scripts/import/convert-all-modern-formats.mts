#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Unified Idempotent Modern-Format Converter for Retail Arcanum 1.0.7.4 Assets:
 *
 *  - `--only=mes` (or default all): Converts 100% of `.mes` tables (`Arcanum*.dat` + `tig.dat`),
 *    `players/` `.mpc` pre-generated characters, and `art/facade/facwalk.*` binary walk masks -> UTF-8 `.json`
 *  - `--only=audio` (or default all): Transcodes 100% of music `.mp3`, ambient/SFX `.wav`, UI `.snd`,
 *    and all 2,657 voiced dialogue/slide `sound/speech/` `.mp3` clips -> `.opus` (`libopus`)
 *  - `--only=townmaps` (or default all): Converts all 115 `townmap/` `.tmi` + 61,544 `.bmp` tiles ->
 *    115 stitched bit-exact lossless `.webp` town charts + `.json` metadata
 *  - `--only=movies`: Runs the Vulkan `ArtCNN_C4F32_DS` 2x AI `.bik` -> AV1 + Opus `.webm` converter
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { convertRetailAudioToOpus } from '../../@openarcanum/asset-converter/dist/src/audio/OriginalAudioConverter.cjs'
import { convertRetailMesAndMetadata } from '../../@openarcanum/asset-converter/dist/src/mes/OriginalMesAndMetadataConverter.cjs'
import { convertRetailBinkMovies } from '../../@openarcanum/asset-converter/dist/src/movies/OriginalMovieConverter.cjs'
import { convertRetailTownmaps } from '../../@openarcanum/asset-converter/dist/src/townmaps/OriginalTownmapConverter.cjs'
import { buildModuleActorAtlasesOnly } from './import-retail-world.mts'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      source: {
        type: 'string',
        default: process.env.OPENARCANUM_RETAIL_SOURCE ?? path.resolve(REPO_ROOT, '..', 'Arcanum'),
      },
      out: {
        type: 'string',
        default: path.join(REPO_ROOT, 'local-data'),
      },
      only: { type: 'string' },
      concurrency: { type: 'string' },
      force: { type: 'boolean', default: false },
    },
  })

  const sourceDir = path.resolve(String(values.source))
  const outDir = path.resolve(String(values.out))
  const only = values.only ? String(values.only).toLowerCase().trim() : 'all'
  const force = Boolean(values.force)
  const concurrency = values.concurrency ? Number.parseInt(String(values.concurrency), 10) : undefined

  const report: Record<string, unknown> = {
    sourceDir,
    outDir,
    only,
  }

  if (only === 'all' || only === 'mes') {
    report.mesAndMetadata = await convertRetailMesAndMetadata({
      sourceDir,
      outDir,
      force,
    })
  }

  if (only === 'all' || only === 'audio' || only === 'speech' || only === 'sfx') {
    report.audio = await convertRetailAudioToOpus({
      sourceDir,
      outDir,
      includeMusic: only !== 'speech' && only !== 'sfx',
      includeSfx: only !== 'speech',
      includeSpeech: only !== 'sfx',
      ...(concurrency !== undefined ? { concurrency } : {}),
      force,
    })
  }

  if (only === 'all' || only === 'townmaps') {
    report.townmaps = await convertRetailTownmaps({
      sourceDir,
      outDir,
      ...(concurrency !== undefined ? { concurrency } : {}),
      force,
    })
  }

  if (only === 'all' || only === 'actors') {
    const moduleOut = path.join(outDir, 'modules', 'arcanum-1074')
    if (fs.existsSync(path.join(moduleOut, 'archives', 'arcanum-gfx.oamod'))) {
      report.actorAtlases = await buildModuleActorAtlasesOnly(sourceDir, moduleOut, { force })
    }
  }

  if (only === 'movies') {
    report.movies = convertRetailBinkMovies({
      sourceDir,
      outDir: path.join(outDir, 'movies'),
      force,
    })
  }

  console.info(JSON.stringify(report, null, 2))
}

main().catch(error => {
  console.error(`Modern asset conversion failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
