// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Complete Retail Arcanum 1.0.7.4 Audio & Voiced Speech Converter -> Modern Opus (`.opus`).
 *
 * Converts 100% of legacy audio formats inside `Arcanum*.dat` & `modules/Arcanum.dat`:
 *  - All `sound/music/` `.mp3` & `.wav` (`29` soundtrack tracks -> `96 kbps` VBR Opus)
 *  - All `sound/` & `module template/sound/` `.wav` (`731` ambient loops, combat, spell,
 *    creature, footstep, and UI sound effects -> `48–64 kbps` VBR Opus)
 *  - All `sound/` `.snd` (`4` raw 8-bit unsigned 22050 Hz PCM UI interaction clips -> `48 kbps` Opus)
 *  - All `sound/speech/` & `module template/sound/speech/` `.mp3` (`2,657` voiced NPC
 *    dialogue lines & narrated epilogue/death slide clips -> `32 kbps` VoIP-tuned VBR Opus)
 *
 * SSD conservation guarantees:
 *  - Zero intermediate `.wav`/`.mp3` temp writes (streams DAT bytes straight to `ffmpeg pipe:0`).
 *  - Idempotent disk checks: existing non-empty `.opus` files are reused without re-encoding.
 *  - Bounded parallel worker pool (`concurrency`, default 12 single-thread `libopus` pipes) so
 *    all ~3,400 clips finish rapidly within `with-local-tmp.mts` memory limits.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'

export interface ConvertRetailAudioOptions {
  readonly sourceDir: string
  readonly outDir: string
  readonly includeMusic?: boolean
  readonly includeSfx?: boolean
  readonly includeSpeech?: boolean
  readonly concurrency?: number
  readonly force?: boolean
}

export interface AudioCategoryStats {
  readonly total: number
  readonly converted: number
  readonly skipped: number
  readonly sourceBytes: number
  readonly outputBytes: number
}

export interface ConvertRetailAudioSummary {
  readonly ok: boolean
  readonly sourceDir: string
  readonly outDir: string
  readonly music: AudioCategoryStats
  readonly sfx: AudioCategoryStats
  readonly speech: AudioCategoryStats
  readonly totalSourceMiB: number
  readonly totalOutputMiB: number
  readonly speechManifestPath: string
  readonly audioManifestPath: string
}

interface AudioTranscodeJob {
  readonly category: 'music' | 'sfx' | 'speech'
  readonly vfsPath: string
  readonly canonicalRelOpus: string
  readonly destPath: string
  readonly bitrateKbps: number
  readonly rawFormat: 'auto' | 'snd-u8-22050'
  readonly voipSpeech: boolean
}

const AMBIENT_LOOP_STEMS = new Set([
  'village_day',
  'village_night',
  'elf_village_day',
  'elf_village_night',
  'city_day',
  'city_night',
  'pub_slow',
  'pub_busy',
  'mine_active',
  'mine_deserted',
  'forest_day',
  'forest_night',
  'highlands',
  'dark_forest_day',
  'dark_forest_night',
  'wasteland_day',
  'wasteland_night',
  'grasslands_day',
  'grasslands_night',
  'swamp_day',
  'swamp_night',
  'jungle-loop',
  'lakeside_day',
  'lakeside_night',
  'seashore_day',
  'seashore_night',
  'blacksmith_shop',
  'factory',
  'dockambient_loop',
  'pitfight_loop',
  'ambient-loop-crickets',
])

function writeJsonIdempotent(destPath: string, payload: unknown, force = false): void {
  const serialized = Buffer.from(`${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  if (!force && fs.existsSync(destPath)) {
    try {
      const cur = fs.readFileSync(destPath)
      if (cur.byteLength === serialized.byteLength && cur.equals(serialized)) return
    } catch {}
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  const tmpPath = `${destPath}.${process.pid}.tmp`
  fs.writeFileSync(tmpPath, serialized)
  fs.renameSync(tmpPath, destPath)
}

function transcodeBytesToOpusAsync(
  inputBytes: Uint8Array,
  destPath: string,
  bitrateKbps: number,
  rawFormat: 'auto' | 'snd-u8-22050',
  voipSpeech: boolean,
): Promise<number> {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destPath), { recursive: true })
    const tmpPath = `${destPath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp.opus`
    const payload =
      rawFormat === 'snd-u8-22050' && inputBytes.byteLength > 4 ? inputBytes.subarray(4) : inputBytes

    const args: string[] = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-threads', '1', '-y']
    if (rawFormat === 'snd-u8-22050') {
      args.push('-f', 'u8', '-ar', '22050', '-ac', '1')
    }
    args.push(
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
      voipSpeech ? '8' : '10',
    )
    if (voipSpeech) {
      args.push('-application', 'voip')
    }
    args.push(tmpPath)

    const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
    const errChunks: Buffer[] = []
    child.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk))
    child.on('error', err => {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
      } catch {}
      reject(err)
    })
    child.stdin.on('error', () => {
      // Handled by exit code check below if ffmpeg rejects truncated input
    })
    child.on('close', code => {
      if (code !== 0 || !fs.existsSync(tmpPath)) {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
        } catch {}
        const msg = Buffer.concat(errChunks).toString('utf8').trim()
        reject(new Error(`ffmpeg libopus exited ${code} for ${destPath}: ${msg}`))
        return
      }
      const stat = fs.statSync(tmpPath)
      if (stat.size === 0) {
        try {
          fs.unlinkSync(tmpPath)
        } catch {}
        reject(new Error(`ffmpeg produced empty .opus for ${destPath}`))
        return
      }
      fs.renameSync(tmpPath, destPath)
      resolve(stat.size)
    })
    child.stdin.end(Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength))
  })
}

function normalizeAudioRelativePath(vfsPath: string): string {
  // Strip `module template/` prefix when present so `module template/sound/...` maps cleanly under `sound/...`
  return vfsPath.replace(/^module template\//i, '')
}

export async function convertRetailAudioToOpus(
  options: ConvertRetailAudioOptions,
): Promise<ConvertRetailAudioSummary> {
  const sourceDir = path.resolve(options.sourceDir)
  const outDir = path.resolve(options.outDir)
  const soundRoot = path.join(outDir, 'sound')
  const includeMusic = options.includeMusic !== false
  const includeSfx = options.includeSfx !== false
  const includeSpeech = options.includeSpeech !== false
  const concurrency = Math.max(1, Math.min(24, options.concurrency ?? 12))
  const force = Boolean(options.force)

  const vfs = await RetailDatVirtualFs.open(sourceDir)
  try {
    const allEntries = vfs.list('')
    // Deduplicate canonical destination paths (preferring direct `sound/...` over `module template/sound/...`)
    const chosenByDest = new Map<string, AudioTranscodeJob & { readonly uncompressedSize: number }>()

    for (const entry of allEntries) {
      const lower = entry.normalizedPath.toLowerCase()
      const ext = path.posix.extname(lower)
      if (ext !== '.mp3' && ext !== '.wav' && ext !== '.snd') continue
      const norm = normalizeAudioRelativePath(entry.normalizedPath)
      const normLower = norm.toLowerCase()
      if (!normLower.startsWith('sound/')) continue

      const isFromTemplate = lower.startsWith('module template/')
      const subAfterSound = norm.slice('sound/'.length)
      const subLower = subAfterSound.toLowerCase()

      if (subLower.startsWith('speech/')) {
        if (!includeSpeech) continue
        const speechRel = subLower.slice('speech/'.length).replace(/\.(mp3|wav|snd)$/i, '.opus')
        const canonicalRelOpus = `speech/${speechRel}`
        const destPath = path.join(soundRoot, 'speech', speechRel)
        if (chosenByDest.has(canonicalRelOpus) && isFromTemplate) continue
        chosenByDest.set(canonicalRelOpus, {
          category: 'speech',
          vfsPath: entry.normalizedPath,
          canonicalRelOpus,
          destPath,
          bitrateKbps: 32,
          rawFormat: ext === '.snd' ? 'snd-u8-22050' : 'auto',
          voipSpeech: true,
          uncompressedSize: entry.uncompressedSize ?? 0,
        })
      } else if (subLower.startsWith('music/')) {
        if (!includeMusic) continue
        const baseOpus = path.posix.basename(subAfterSound).replace(/\.(mp3|wav|snd)$/i, '.opus')
        const canonicalRelOpus = `music/${baseOpus}`
        const destPath = path.join(soundRoot, 'music', baseOpus)
        if (chosenByDest.has(canonicalRelOpus) && isFromTemplate) continue
        chosenByDest.set(canonicalRelOpus, {
          category: 'music',
          vfsPath: entry.normalizedPath,
          canonicalRelOpus,
          destPath,
          bitrateKbps: 96,
          rawFormat: 'auto',
          voipSpeech: false,
          uncompressedSize: entry.uncompressedSize ?? 0,
        })
      } else {
        if (!includeSfx) continue
        const stemLower = path.posix.basename(subLower, ext)
        const isAmbient = AMBIENT_LOOP_STEMS.has(stemLower)
        // Preserve subdirectory hierarchy under `sfx/` when nested (e.g. `sound/critter/...`),
        // while keeping top-level ambient loops in `ambient/<stem>.opus` and top-level SFX in `sfx/<stem>.opus`
        const relNoExt = subLower.replace(/\.(mp3|wav|snd)$/i, '.opus')
        const canonicalRelOpus = isAmbient && !relNoExt.includes('/') ? `ambient/${relNoExt}` : `sfx/${relNoExt}`
        const destPath = path.join(soundRoot, canonicalRelOpus)
        if (chosenByDest.has(canonicalRelOpus) && isFromTemplate) continue
        chosenByDest.set(canonicalRelOpus, {
          category: 'sfx',
          vfsPath: entry.normalizedPath,
          canonicalRelOpus,
          destPath,
          bitrateKbps: isAmbient ? 48 : 64,
          rawFormat: ext === '.snd' ? 'snd-u8-22050' : 'auto',
          voipSpeech: false,
          uncompressedSize: entry.uncompressedSize ?? 0,
        })
      }
    }

    // Also inspect loose `Sound/music/*` in retail install if any exist outside DATs
    if (includeMusic) {
      for (const musicDirName of ['Sound/music', 'sound/music', 'modules/Arcanum/sound/music']) {
        const dirFull = path.join(sourceDir, musicDirName)
        if (!fs.existsSync(dirFull)) continue
        for (const fn of fs.readdirSync(dirFull)) {
          if (!/\.(mp3|wav)$/i.test(fn)) continue
          const baseOpus = fn.replace(/\.(mp3|wav)$/i, '.opus')
          const canonicalRelOpus = `music/${baseOpus}`
          if (chosenByDest.has(canonicalRelOpus)) continue
          const fullLoose = path.join(dirFull, fn)
          const st = fs.statSync(fullLoose)
          chosenByDest.set(canonicalRelOpus, {
            category: 'music',
            vfsPath: `loose:${fullLoose}`,
            canonicalRelOpus,
            destPath: path.join(soundRoot, 'music', baseOpus),
            bitrateKbps: 96,
            rawFormat: 'auto',
            voipSpeech: false,
            uncompressedSize: st.size,
          })
        }
      }
    }

    const jobs = [...chosenByDest.values()].sort((a, b) => a.canonicalRelOpus.localeCompare(b.canonicalRelOpus))
    const counters: Record<'music' | 'sfx' | 'speech', { total: number; converted: number; skipped: number; sourceBytes: number; outputBytes: number }> = {
      music: { total: 0, converted: 0, skipped: 0, sourceBytes: 0, outputBytes: 0 },
      sfx: { total: 0, converted: 0, skipped: 0, sourceBytes: 0, outputBytes: 0 },
      speech: { total: 0, converted: 0, skipped: 0, sourceBytes: 0, outputBytes: 0 },
    }

    const manifestEntries: {
      category: 'music' | 'sfx' | 'speech'
      sourcePath: string
      outputFile: string
      outputBytes: number
    }[] = new Array(jobs.length)

    let cursor = 0
    const worker = async () => {
      while (true) {
        const idx = cursor++
        if (idx >= jobs.length) return
        const job = jobs[idx]!
        const bucket = counters[job.category]
        bucket.total++

        if (!force && fs.existsSync(job.destPath)) {
          try {
            const st = fs.statSync(job.destPath)
            if (st.size > 64) {
              bucket.skipped++
              bucket.sourceBytes += job.uncompressedSize
              bucket.outputBytes += st.size
              manifestEntries[idx] = {
                category: job.category,
                sourcePath: job.vfsPath,
                outputFile: job.canonicalRelOpus,
                outputBytes: st.size,
              }
              continue
            }
          } catch {}
        }

        const rawBytes = job.vfsPath.startsWith('loose:')
          ? fs.readFileSync(job.vfsPath.slice('loose:'.length))
          : await vfs.readBytes(job.vfsPath)
        bucket.sourceBytes += rawBytes.byteLength
        const outSize = await transcodeBytesToOpusAsync(
          rawBytes,
          job.destPath,
          job.bitrateKbps,
          job.rawFormat,
          job.voipSpeech,
        )
        bucket.converted++
        bucket.outputBytes += outSize
        manifestEntries[idx] = {
          category: job.category,
          sourcePath: job.vfsPath,
          outputFile: job.canonicalRelOpus,
          outputBytes: outSize,
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, jobs.length)) }, () => worker()))

    // Emit speech manifest (`sound/speech/manifest.json`) listing all converted `.opus` speech clips
    const speechAvailable = manifestEntries
      .filter(e => e && e.category === 'speech')
      .map(e => e.outputFile.replace(/^speech\//, '').toLowerCase())
      .sort()

    const speechManifestPath = path.join(soundRoot, 'speech', 'manifest.json')
    writeJsonIdempotent(
      speechManifestPath,
      {
        format: 'openarcanum-speech-manifest',
        version: 1,
        codec: 'opus',
        totalClips: speechAvailable.length,
        available: speechAvailable,
      },
      force,
    )

    const audioManifestPath = path.join(soundRoot, 'audio-manifest.json')
    writeJsonIdempotent(
      audioManifestPath,
      {
        format: 'openarcanum-audio-manifest',
        version: 1,
        codec: 'opus',
        summary: counters,
        entries: manifestEntries.filter(Boolean),
      },
      force,
    )

    const totalSrc = counters.music.sourceBytes + counters.sfx.sourceBytes + counters.speech.sourceBytes
    const totalOut = counters.music.outputBytes + counters.sfx.outputBytes + counters.speech.outputBytes

    return {
      ok: true,
      sourceDir,
      outDir,
      music: counters.music,
      sfx: counters.sfx,
      speech: counters.speech,
      totalSourceMiB: Number((totalSrc / (1024 * 1024)).toFixed(2)),
      totalOutputMiB: Number((totalOut / (1024 * 1024)).toFixed(2)),
      speechManifestPath,
      audioManifestPath,
    }
  } finally {
    await (vfs as { close?: () => Promise<void> }).close?.()
  }
}
