#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Idempotent read-only extractor & Opus transcoder for retail Arcanum 1.0.7.4
 * soundtrack (`Sound/music/*`) and core combat/spell/UI SFX (`Sound/*.wav`).
 *
 * Pipes raw retail DAT audio bytes directly into `ffmpeg -c:a libopus` (zero
 * intermediate `.wav` disk writes), producing `.opus` files (~16x smaller than
 * raw PCM WAV) and pruning superseded `.wav`/`.mp3` duplicates.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { RetailDatVirtualFs } from '../../@openarcanum/original-formats/dist/maps/RetailDatVirtualFs.cjs'

const REPO_ROOT = path.resolve(import.meta.dirname, '../..')

function transcodeToOpus(rawBytes: Uint8Array, destOpusPath: string, bitrateKbps: number): number {
  const tmpPath = `${destOpusPath}.tmp.opus`
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      'pipe:0',
      '-vn',
      '-c:a',
      'libopus',
      '-b:a',
      `${bitrateKbps}k`,
      '-vbr',
      'on',
      '-compression_level',
      '10',
      tmpPath,
    ],
    { input: rawBytes, maxBuffer: 64 * 1024 * 1024 },
  )
  if (res.status !== 0 || !fs.existsSync(tmpPath) || fs.statSync(tmpPath).size === 0) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
    } catch {}
    throw new Error(`ffmpeg libopus failed for ${destOpusPath}: ${res.stderr?.toString('utf8') || res.status}`)
  }
  fs.renameSync(tmpPath, destOpusPath)
  return fs.statSync(destOpusPath).size
}

function toOpusFilename(filename: string): string {
  return filename.replace(/\.(wav|mp3|ogg)$/i, '.opus')
}

const CORE_RETAIL_SFX: readonly string[] = [
  'sound/ailing_wolf_die.wav',
  'sound/bagofcoins.wav',
  'sound/beartrap.wav',
  'sound/book_close.wav',
  'sound/book_open.wav',
  'sound/book_page_turn.wav',
  'sound/box_small_locked.wav',
  'sound/break_gun_small.wav',
  'sound/button_medium.wav',
  'sound/button_metal.wav',
  'sound/campfire.wav',
  'sound/chest_metal_locked.wav',
  'sound/chest_wooden_locked.wav',
  'sound/chest_wooden_open.wav',
  'sound/com_explosive.wav',
  'sound/door_metal_locked.wav',
  'sound/door_wooden_heavy_close.wav',
  'sound/door_wooden_heavy_locked.wav',
  'sound/door_wooden_heavy_open.wav',
  'sound/fg-equip.wav',
  'sound/footstep_armor1.wav',
  'sound/footstep_dirt1.wav',
  'sound/footstep_stone1.wav',
  'sound/footstep_wood1.wav',
  'sound/gun-out-of-ammo.wav',
  'sound/item_drop.wav',
  'sound/item_pick_up.wav',
  'sound/level_up.wav',
  'sound/map_scroll.wav',
  'sound/melee-flesh-flesh1.wav',
  'sound/melee-metal-flesh1.wav',
  'sound/questcomplete.wav',
  'sound/rat_die.wav',
  'sound/shoot_bow.wav',
  'sound/shoot_pistol.wav',
  'sound/shoot_rifle.wav',
  'sound/skeleton_die.wav',
  'sound/spell_conveyance.wav',
  'sound/spell_conveyance_teleport.wav',
  'sound/spell_conveyance_unlock.wav',
  'sound/spell_divination.wav',
  'sound/spell_elemental_air.wav',
  'sound/spell_elemental_earth.wav',
  'sound/spell_elemental_fire.wav',
  'sound/spell_elemental_fire_agility.wav',
  'sound/spell_elemental_fire_fireflash.wav',
  'sound/spell_elemental_water.wav',
  'sound/spell_force.wav',
  'sound/spell_force_disintegrate.wav',
  'sound/spell_force_lightning.wav',
  'sound/spell_mental.wav',
  'sound/spell_meta.wav',
  'sound/spell_morph.wav',
  'sound/spell_nature.wav',
  'sound/spell_necromantic_evil.wav',
  'sound/spell_necromantic_evil_harm.wav',
  'sound/spell_necromantic_evil_quench_life.wav',
  'sound/spell_necromantic_good.wav',
  'sound/spell_necromantic_good_full_healing.wav',
  'sound/spell_necromantic_good_major_healing.wav',
  'sound/spell_necromantic_good_minor_healing.wav',
  'sound/spell_phantasm.wav',
  'sound/spell_summoning.wav',
  'sound/spell_summoning_hellgate.wav',
  'sound/spell_temporal.wav',
  'sound/spell_temporal_hasten.wav',
  'sound/spell_temporal_magelock.wav',
  'sound/spider_die.wav',
  'sound/swish_heavy.wav',
  'sound/swish_medium.wav',
  'sound/swish_thin.wav',
  'sound/zombie_die.wav',
]

/**
 * All 31 ambient day/night & interior loops from retail `sound/schemelist.mes` (#3000..#5900),
 * transcoded at 48 kbps VBR Opus (~2.5 MiB total instead of ~42 MiB PCM WAV).
 */
const AMBIENT_RETAIL_LOOPS: readonly string[] = [
  'sound/ambient-loop-crickets.wav',
  'sound/blacksmith_shop.wav',
  'sound/city_day.wav',
  'sound/city_night.wav',
  'sound/dark_forest_day.wav',
  'sound/dark_forest_night.wav',
  'sound/DockAmbient_Loop.wav',
  'sound/elf_village_day.wav',
  'sound/elf_village_night.wav',
  'sound/factory.wav',
  'sound/forest_day.wav',
  'sound/forest_night.wav',
  'sound/grasslands_day.wav',
  'sound/grasslands_night.wav',
  'sound/highlands.wav',
  'sound/Jungle-loop.wav',
  'sound/lakeside_day.wav',
  'sound/lakeside_night.wav',
  'sound/mine_active.wav',
  'sound/mine_deserted.wav',
  'sound/PitFight_Loop.wav',
  'sound/pub_busy.wav',
  'sound/pub_slow.wav',
  'sound/seashore_day.wav',
  'sound/seashore_night.wav',
  'sound/swamp_day.wav',
  'sound/swamp_night.wav',
  'sound/village_day.wav',
  'sound/village_night.wav',
  'sound/wasteland_day.wav',
  'sound/wasteland_night.wav',
]

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      source: { type: 'string', default: path.resolve(REPO_ROOT, '..', 'Arcanum') },
      out: { type: 'string', default: path.join(REPO_ROOT, 'local-data', 'sound', 'music') },
      'sfx-out': { type: 'string', default: path.join(REPO_ROOT, 'local-data', 'sound', 'sfx') },
      'ambient-out': { type: 'string', default: path.join(REPO_ROOT, 'local-data', 'sound', 'ambient') },
    },
    strict: false,
  })
  const sourceDir = path.resolve(String(values.source))
  const outDir = path.resolve(String(values.out))
  const sfxOutDir = path.resolve(String(values['sfx-out']))
  const ambientOutDir = path.resolve(String(values['ambient-out']))
  fs.mkdirSync(outDir, { recursive: true })
  fs.mkdirSync(sfxOutDir, { recursive: true })
  fs.mkdirSync(ambientOutDir, { recursive: true })

  const vfs = await RetailDatVirtualFs.open(sourceDir)
  let extracted = 0
  let skipped = 0
  let sfxExtracted = 0
  let sfxSkipped = 0
  let ambientExtracted = 0
  let ambientSkipped = 0
  let prunedLegacy = 0
  let totalBytes = 0
  try {
    const entries = vfs.list('sound/music')
    for (const entry of entries) {
      const filename = path.posix.basename(entry.displayPath)
      if (!/\.(wav|mp3|ogg)$/i.test(filename)) continue
      const destOpus = path.join(outDir, toOpusFilename(filename))
      const legacyPath = path.join(outDir, filename)
      if (fs.existsSync(destOpus) && fs.statSync(destOpus).size > 0) {
        skipped += 1
      } else {
        const bytes = await vfs.readBytes(entry.normalizedPath)
        const written = transcodeToOpus(bytes, destOpus, 96)
        extracted += 1
        totalBytes += written
      }
      if (legacyPath !== destOpus && fs.existsSync(legacyPath) && fs.existsSync(destOpus)) {
        fs.unlinkSync(legacyPath)
        prunedLegacy += 1
      }
    }

    for (const sfxPath of CORE_RETAIL_SFX) {
      const entry = vfs.getEntry(sfxPath)
      if (!entry) continue
      const filename = path.posix.basename(entry.displayPath)
      const destOpus = path.join(sfxOutDir, toOpusFilename(filename))
      const legacyPath = path.join(sfxOutDir, filename)
      if (fs.existsSync(destOpus) && fs.statSync(destOpus).size > 0) {
        sfxSkipped += 1
      } else {
        const bytes = await vfs.readBytes(entry.normalizedPath)
        const written = transcodeToOpus(bytes, destOpus, 64)
        sfxExtracted += 1
        totalBytes += written
      }
      if (legacyPath !== destOpus && fs.existsSync(legacyPath) && fs.existsSync(destOpus)) {
        fs.unlinkSync(legacyPath)
        prunedLegacy += 1
      }
    }

    for (const ambPath of AMBIENT_RETAIL_LOOPS) {
      const entry = vfs.getEntry(ambPath)
      if (!entry) continue
      const filename = path.posix.basename(entry.displayPath).toLowerCase()
      const destOpus = path.join(ambientOutDir, toOpusFilename(filename))
      const legacyPath = path.join(ambientOutDir, filename)
      if (fs.existsSync(destOpus) && fs.statSync(destOpus).size > 0) {
        ambientSkipped += 1
      } else {
        const bytes = await vfs.readBytes(entry.normalizedPath)
        const written = transcodeToOpus(bytes, destOpus, 48)
        ambientExtracted += 1
        totalBytes += written
      }
      if (legacyPath !== destOpus && fs.existsSync(legacyPath) && fs.existsSync(destOpus)) {
        fs.unlinkSync(legacyPath)
        prunedLegacy += 1
      }
    }
  } finally {
    await vfs.close()
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        codec: 'opus',
        sourceDir,
        outDir,
        sfxOutDir,
        ambientOutDir,
        extracted,
        skipped,
        sfxExtracted,
        sfxSkipped,
        ambientExtracted,
        ambientSkipped,
        prunedLegacy,
        writtenMiB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      },
      null,
      2,
    ),
  )
}

main().catch(err => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err))
  process.exitCode = 1
})
