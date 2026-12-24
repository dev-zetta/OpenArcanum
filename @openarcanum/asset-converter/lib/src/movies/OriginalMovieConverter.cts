// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Retail Arcanum 1.0.7.4 Bink (`.bik`) Cutscene Converter & Vulkan AI Neural Upscaler.
 *
 * Pipeline (single-pass in-VRAM streaming — zero intermediate PNG frame writes to SSD):
 *  1. Decodes original RAD Bink video (`binkvideo`, 720x346 / 800x400 / 800x600 @ 15–27.8 fps)
 *     and Bink RDFT/DCT audio (`binkaudio_rdft` / `binkaudio_dct`), including multi-track
 *     narration streams (`02112.bik` Track 0 = Nasrudin, Track 1 = K'an Hua).
 *  2. Applies 8x8 DCT block deblocking (`deblock=filter=weak:block=8`) followed by
 *     `ArtCNN_C4F32_DS` (4-layer, 32-feature-map De-Noise + Sharpen Residual Convolutional
 *     Neural Network) via `ffmpeg` `libplacebo` Vulkan Compute (`2x` super-resolution to
 *     `1440x692` / `1600x800` / `1600x1200`) + GPU debanding.
 *  3. Encodes to modern hardware-accelerated AV1 (`libsvtav1 -preset 8 -crf 24`) + Opus (`96 kbps`)
 *     inside `.webm`, plus companion `.track<N>.opus` files for alternate narration tracks,
 *     and writes an idempotent `movies-manifest.json` keyed by source SHA-256 + upscaler profile.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export type MovieUpscalerMode = 'artcnn-c4f32-ds' | 'lanczos-cas'

export interface ConvertedMovieRecord {
  readonly id: number | null
  readonly key: string
  readonly sourceRelativePath: string
  readonly sourceSha256: string
  readonly sourceBytes: number
  readonly sourceWidth: number
  readonly sourceHeight: number
  readonly outputFile: string
  readonly outputBytes: number
  readonly outputWidth: number
  readonly outputHeight: number
  readonly durationSec: number
  readonly fps: string
  readonly upscalerUsed: MovieUpscalerMode
  readonly alternateAudioFiles: readonly string[]
}

export interface MovieManifestDocument {
  readonly format: 'openarcanum-movies-manifest'
  readonly version: 1
  readonly upscaler: MovieUpscalerMode
  readonly scaleFactor: 2
  readonly moviesById: Readonly<Record<string, string>>
  readonly entries: readonly ConvertedMovieRecord[]
}

export interface ConvertRetailMoviesOptions {
  readonly sourceDir: string
  readonly outDir: string
  readonly shaderPath?: string
  readonly scaleFactor?: 2
  readonly crf?: number
  readonly preset?: number
  readonly force?: boolean
  readonly preferCpuFallback?: boolean
}

export interface ConvertRetailMoviesSummary {
  readonly ok: boolean
  readonly sourceDir: string
  readonly outDir: string
  readonly manifestPath: string
  readonly totalMovies: number
  readonly converted: number
  readonly skipped: number
  readonly writtenMiB: number
  readonly entries: readonly ConvertedMovieRecord[]
}

interface ProbedBinkInfo {
  readonly width: number
  readonly height: number
  readonly fps: string
  readonly durationSec: number
  readonly audioStreamCount: number
}

export function parseMoviesMesCatalog(mesText: string): Record<number, string> {
  const out: Record<number, string> = {}
  for (const rawLine of mesText.split(/\r?\n/)) {
    const clean = rawLine.replace(/\/\/.*$/, '').trim()
    if (!clean) continue
    const m = /^\{(\d+)\}\s*\{([^}]*)\}/.exec(clean)
    if (!m) continue
    const id = Number(m[1])
    const val = m[2]!.trim()
    if (id > 0 && /\.bik$/i.test(val)) {
      out[id] = val
    }
  }
  return out
}

function sha256File(filePath: string): string {
  const hash = createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function probeBinkFile(filePath: string): ProbedBinkInfo {
  const res = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=codec_type,width,height,r_frame_rate',
      '-of',
      'json',
      filePath,
    ],
    { encoding: 'utf8' },
  )
  if (res.status !== 0) {
    throw new Error(`ffprobe failed on ${filePath}: ${res.stderr || res.status}`)
  }
  const parsed = JSON.parse(res.stdout || '{}') as {
    streams?: Array<{ codec_type?: string; width?: number; height?: number; r_frame_rate?: string }>
    format?: { duration?: string }
  }
  const streams = Array.isArray(parsed.streams) ? parsed.streams : []
  const vStream = streams.find(s => s.codec_type === 'video')
  const audioStreamCount = streams.filter(s => s.codec_type === 'audio').length
  return {
    width: Math.max(16, Number(vStream?.width ?? 800)),
    height: Math.max(16, Number(vStream?.height ?? 400)),
    fps: vStream?.r_frame_rate || '15/1',
    durationSec: Number(Number(parsed.format?.duration ?? 0).toFixed(3)),
    audioStreamCount,
  }
}

function escapeFfFilterPath(rawPath: string): string {
  return rawPath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")
}

function transcodeSingleMovie(options: {
  readonly srcBik: string
  readonly destWebm: string
  readonly outWidth: number
  readonly outHeight: number
  readonly hasAudio: boolean
  readonly shaderPath: string
  readonly crf: number
  readonly preset: number
  readonly mode: MovieUpscalerMode
}): boolean {
  const tmpWebm = `${options.destWebm}.tmp.webm`
  const vf =
    options.mode === 'artcnn-c4f32-ds' && fs.existsSync(options.shaderPath)
      ? `deblock=filter=weak:block=8,libplacebo=w=${options.outWidth}:h=${options.outHeight}:custom_shader_path='${escapeFfFilterPath(options.shaderPath)}':deband=true:upscaler=ewa_lanczos:format=yuv420p`
      : `deblock=filter=weak:block=8,scale=${options.outWidth}:${options.outHeight}:flags=lanczos,cas=0.45,format=yuv420p`

  const args: string[] = [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-filter_threads',
    '1',
    '-y',
    '-i',
    options.srcBik,
    '-map',
    '0:v:0',
    ...(options.hasAudio ? ['-map', '0:a:0'] : ['-an']),
    '-vf',
    vf,
    '-c:v',
    'libsvtav1',
    '-preset',
    String(options.preset),
    '-crf',
    String(options.crf),
    '-svtav1-params',
    'lp=3',
    ...(options.hasAudio ? ['-c:a', 'libopus', '-b:a', '96k'] : []),
    tmpWebm,
  ]
  const res = spawnSync('ffmpeg', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 240_000,
  })
  if (res.error || res.status !== 0 || !fs.existsSync(tmpWebm) || fs.statSync(tmpWebm).size === 0) {
    try {
      if (fs.existsSync(tmpWebm)) fs.unlinkSync(tmpWebm)
    } catch {}
    return false
  }
  fs.renameSync(tmpWebm, options.destWebm)
  return true
}

function extractAlternateAudioTrack(srcBik: string, audioTrackIndex: number, destOpus: string): number {
  const tmpOpus = `${destOpus}.tmp.opus`
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      srcBik,
      '-map',
      `0:a:${audioTrackIndex}`,
      '-vn',
      '-c:a',
      'libopus',
      '-b:a',
      '96k',
      tmpOpus,
    ],
    { encoding: 'utf8' },
  )
  if (res.status !== 0 || !fs.existsSync(tmpOpus) || fs.statSync(tmpOpus).size === 0) {
    try {
      if (fs.existsSync(tmpOpus)) fs.unlinkSync(tmpOpus)
    } catch {}
    throw new Error(`ffmpeg failed extracting audio track #${audioTrackIndex} from ${srcBik}: ${res.stderr}`)
  }
  fs.renameSync(tmpOpus, destOpus)
  return fs.statSync(destOpus).size
}

export function discoverRetailBinkMovies(sourceDir: string): {
  readonly moviesById: Record<number, string>
  readonly files: readonly { readonly key: string; readonly absPath: string; readonly relPath: string; readonly movieId: number | null }[]
} {
  const candidatesDirs = [
    path.join(sourceDir, 'data', 'movies'),
    path.join(sourceDir, 'modules', 'Arcanum', 'movies'),
    path.join(sourceDir, 'movies'),
  ]
  let moviesById: Record<number, string> = {}
  for (const dir of candidatesDirs) {
    if (!fs.existsSync(dir)) continue
    for (const entry of fs.readdirSync(dir)) {
      if (entry.toLowerCase() === 'movies.mes') {
        moviesById = {
          ...moviesById,
          ...parseMoviesMesCatalog(fs.readFileSync(path.join(dir, entry), 'latin1')),
        }
      }
    }
  }
  const idByFilenameLower = new Map<string, number>()
  for (const [idStr, fname] of Object.entries(moviesById)) {
    idByFilenameLower.set(fname.toLowerCase(), Number(idStr))
  }

  const seenKeys = new Set<string>()
  const files: { key: string; absPath: string; relPath: string; movieId: number | null }[] = []
  for (const dir of candidatesDirs) {
    if (!fs.existsSync(dir)) continue
    for (const entry of fs.readdirSync(dir).sort((a, b) => a.localeCompare(b))) {
      if (!/\.bik$/i.test(entry)) continue
      const stem = entry.replace(/\.bik$/i, '')
      const key = stem.toLowerCase()
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      const absPath = path.join(dir, entry)
      files.push({
        key,
        absPath,
        relPath: path.relative(sourceDir, absPath).replace(/\\/g, '/'),
        movieId: idByFilenameLower.get(entry.toLowerCase()) ?? null,
      })
    }
  }
  return { moviesById, files }
}

export function convertRetailBinkMovies(options: ConvertRetailMoviesOptions): ConvertRetailMoviesSummary {
  const sourceDir = path.resolve(options.sourceDir)
  const outDir = path.resolve(options.outDir)
  const defaultShader = path.resolve(__dirname, '..', '..', '..', 'shaders', 'ArtCNN_C4F32_DS.glsl')
  const fallbackDistShader = path.resolve(__dirname, '..', '..', '..', '..', 'shaders', 'ArtCNN_C4F32_DS.glsl')
  const shaderPath =
    options.shaderPath ??
    (fs.existsSync(defaultShader) ? defaultShader : fallbackDistShader)
  const crf = options.crf ?? 24
  const preset = options.preset ?? 8
  fs.mkdirSync(outDir, { recursive: true })

  const manifestPath = path.join(outDir, 'movies-manifest.json')
  const prevByKey = new Map<string, ConvertedMovieRecord>()
  if (!options.force && fs.existsSync(manifestPath)) {
    try {
      const prevDoc = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Partial<MovieManifestDocument>
      for (const row of prevDoc.entries ?? []) {
        if (row && typeof row.key === 'string') prevByKey.set(row.key, row)
      }
    } catch {}
  }

  const { moviesById, files } = discoverRetailBinkMovies(sourceDir)
  const entries: ConvertedMovieRecord[] = []
  let converted = 0
  let skipped = 0
  let totalWrittenBytes = 0

  for (const item of files) {
    const srcStat = fs.statSync(item.absPath)
    const srcSha = sha256File(item.absPath)
    const outFilename = `${item.key}.webm`
    const destWebm = path.join(outDir, outFilename)
    const prev = prevByKey.get(item.key)

    const altExistOk = (prev?.alternateAudioFiles ?? []).every(f => {
      const p = path.join(outDir, f)
      return fs.existsSync(p) && fs.statSync(p).size > 0
    })

    if (
      !options.force &&
      prev &&
      prev.sourceSha256 === srcSha &&
      fs.existsSync(destWebm) &&
      fs.statSync(destWebm).size > 0 &&
      altExistOk
    ) {
      entries.push({
        ...prev,
        outputBytes: fs.statSync(destWebm).size,
      })
      skipped += 1
      continue
    }

    const probe = probeBinkFile(item.absPath)
    // Ensure even dimensions for YUV420p AV1 encoding
    const outWidth = probe.width * 2 - ((probe.width * 2) % 2)
    const outHeight = probe.height * 2 - ((probe.height * 2) % 2)
    const preferredMode: MovieUpscalerMode = options.preferCpuFallback ? 'lanczos-cas' : 'artcnn-c4f32-ds'

    // Reuse already-valid output on disk (e.g. from an interrupted run) to avoid SSD rewrites
    if (!options.force && !prev && fs.existsSync(destWebm) && fs.statSync(destWebm).size > 0) {
      try {
        const existingProbe = probeBinkFile(destWebm)
        const expectedAltFiles: string[] = []
        let allAltPresent = true
        for (let aIdx = 1; aIdx < probe.audioStreamCount; aIdx++) {
          const altName = `${item.key}.track${aIdx}.opus`
          expectedAltFiles.push(altName)
          const altPath = path.join(outDir, altName)
          if (!fs.existsSync(altPath) || fs.statSync(altPath).size === 0) allAltPresent = false
        }
        if (
          allAltPresent &&
          existingProbe.width === outWidth &&
          existingProbe.height === outHeight &&
          Math.abs(existingProbe.durationSec - probe.durationSec) <= 1.0
        ) {
          entries.push({
            id: item.movieId,
            key: item.key,
            sourceRelativePath: item.relPath,
            sourceSha256: srcSha,
            sourceBytes: srcStat.size,
            sourceWidth: probe.width,
            sourceHeight: probe.height,
            outputFile: outFilename,
            outputBytes: fs.statSync(destWebm).size,
            outputWidth: outWidth,
            outputHeight: outHeight,
            durationSec: probe.durationSec,
            fps: probe.fps,
            upscalerUsed: fs.existsSync(shaderPath) && !options.preferCpuFallback ? 'artcnn-c4f32-ds' : 'lanczos-cas',
            alternateAudioFiles: expectedAltFiles,
          })
          skipped += 1
          continue
        }
      } catch {
        // Re-encode invalid or incomplete output file
      }
    }

    let usedMode: MovieUpscalerMode = preferredMode
    let ok = transcodeSingleMovie({
      srcBik: item.absPath,
      destWebm,
      outWidth,
      outHeight,
      hasAudio: probe.audioStreamCount > 0,
      shaderPath,
      crf,
      preset,
      mode: preferredMode,
    })
    if (!ok && preferredMode === 'artcnn-c4f32-ds') {
      usedMode = 'lanczos-cas'
      ok = transcodeSingleMovie({
        srcBik: item.absPath,
        destWebm,
        outWidth,
        outHeight,
        hasAudio: probe.audioStreamCount > 0,
        shaderPath,
        crf,
        preset,
        mode: 'lanczos-cas',
      })
    }
    if (!ok) {
      throw new Error(`Failed to convert & upscale retail movie ${item.absPath}`)
    }

    const outSize = fs.statSync(destWebm).size
    totalWrittenBytes += outSize

    const alternateAudioFiles: string[] = []
    for (let aIdx = 1; aIdx < probe.audioStreamCount; aIdx++) {
      const altName = `${item.key}.track${aIdx}.opus`
      const altDest = path.join(outDir, altName)
      totalWrittenBytes += extractAlternateAudioTrack(item.absPath, aIdx, altDest)
      alternateAudioFiles.push(altName)
    }

    converted += 1
    entries.push({
      id: item.movieId,
      key: item.key,
      sourceRelativePath: item.relPath,
      sourceSha256: srcSha,
      sourceBytes: srcStat.size,
      sourceWidth: probe.width,
      sourceHeight: probe.height,
      outputFile: outFilename,
      outputBytes: outSize,
      outputWidth: outWidth,
      outputHeight: outHeight,
      durationSec: probe.durationSec,
      fps: probe.fps,
      upscalerUsed: usedMode,
      alternateAudioFiles,
    })
  }

  const mappedMoviesById: Record<string, string> = {}
  for (const [idStr, bikName] of Object.entries(moviesById)) {
    mappedMoviesById[idStr] = `${bikName.replace(/\.bik$/i, '').toLowerCase()}.webm`
  }

  const manifestDoc: MovieManifestDocument = {
    format: 'openarcanum-movies-manifest',
    version: 1,
    upscaler: entries.some(e => e.upscalerUsed === 'artcnn-c4f32-ds') ? 'artcnn-c4f32-ds' : 'lanczos-cas',
    scaleFactor: 2,
    moviesById: mappedMoviesById,
    entries,
  }
  const nextJson = `${JSON.stringify(manifestDoc, null, 2)}\n`
  if (!fs.existsSync(manifestPath) || fs.readFileSync(manifestPath, 'utf8') !== nextJson) {
    const tmpManifest = `${manifestPath}.tmp`
    fs.writeFileSync(tmpManifest, nextJson, 'utf8')
    fs.renameSync(tmpManifest, manifestPath)
  }

  return {
    ok: true,
    sourceDir,
    outDir,
    manifestPath,
    totalMovies: entries.length,
    converted,
    skipped,
    writtenMiB: Number((totalWrittenBytes / (1024 * 1024)).toFixed(2)),
    entries,
  }
}
