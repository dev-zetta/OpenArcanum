// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { canonicalJsonStringify } from '../modules/DatabaseOverrideMerger'

export type CustomArtCategory = 'tile' | 'roof' | 'scenery' | 'critter' | 'item' | 'light'

export interface ImportSpriteAtlasOptions {
  readonly category: CustomArtCategory
  readonly name: string
  readonly direction?: string
  readonly pngBytes?: Uint8Array
  readonly sourcePngPath?: string
  readonly centerX?: number
  readonly centerY?: number
  readonly deltaX?: number
  readonly deltaY?: number
  readonly frameCount?: number
  readonly frameRate?: number
}

export interface ImportSpriteAtlasResult {
  readonly resourcePath: string
  readonly pngRelPath: string
  readonly stageRelPath: string
  readonly metaRelPath: string
  readonly width: number
  readonly height: number
  readonly frameCount: number
  readonly sha256: string
}

export interface ImportPortraitOptions {
  readonly portraitId: string
  readonly pngBytes?: Uint8Array
  readonly sourcePngPath?: string
  readonly bigPngBytes?: Uint8Array
}

export interface ImportPortraitResult {
  readonly portraitId: string
  readonly smallRelPath: string
  readonly bigRelPath: string
  readonly width: number
  readonly height: number
}

export interface ImportAudioOptions {
  readonly soundId: string
  readonly format: 'ogg' | 'wav'
  readonly audioBytes?: Uint8Array
  readonly sourceAudioPath?: string
  readonly category?: 'sfx' | 'ambient' | 'music' | 'voice'
  readonly volume?: number
}

export interface ImportAudioResult {
  readonly soundId: string
  readonly audioRelPath: string
  readonly schemeOverrideRelPath: string
  readonly byteLength: number
  readonly sha256: string
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const MAX_ASSET_BYTES = 32 * 1024 * 1024

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function assertSafeAssetName(name: string, label: string): string {
  const clean = name.trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(clean)) {
    throw new Error(`Invalid ${label} "${name}" (use 1-63 letters, digits, hyphens, underscores)`)
  }
  return clean
}

function isContained(root: string, target: string): boolean {
  const rel = path.relative(root, target)
  return rel !== '' && !rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel)
}

export function inspectPngHeader(bytes: Uint8Array): { readonly width: number; readonly height: number } {
  if (bytes.byteLength < 24 || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new Error('Invalid PNG size (expected 24 B .. 32 MiB)')
  }
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (!buf.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error('Invalid PNG signature')
  }
  const chunkType = buf.subarray(12, 16).toString('ascii')
  if (chunkType !== 'IHDR') {
    throw new Error('PNG file missing initial IHDR chunk')
  }
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  if (width < 1 || height < 1 || width > 4096 || height > 4096) {
    throw new Error(`PNG dimensions ${width}x${height} out of allowed 1..4096 atlas bounds`)
  }
  return { width, height }
}

export function validateAudioHeader(bytes: Uint8Array, format: 'ogg' | 'wav'): void {
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new Error('Invalid audio file size (expected 12 B .. 32 MiB)')
  }
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (format === 'ogg') {
    if (buf.subarray(0, 4).toString('ascii') !== 'OggS') {
      throw new Error('Invalid OGG Vorbis/Opus magic header (expected "OggS")')
    }
  } else {
    if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WAVE') {
      throw new Error('Invalid WAV header (expected "RIFF....WAVE")')
    }
  }
}

async function writeBinaryIdempotent(
  modDir: string,
  relPosixPath: string,
  bytes: Uint8Array,
  sourceDiskPath?: string,
): Promise<{ readonly written: boolean; readonly sha256: string }> {
  const root = path.resolve(modDir)
  const absTarget = path.resolve(root, ...relPosixPath.split('/'))
  if (!isContained(root, absTarget)) {
    throw new Error(`Asset target escapes mod workspace: ${relPosixPath}`)
  }
  const digest = sha256Hex(bytes)
  if (fs.existsSync(absTarget)) {
    const lstat = await fs.promises.lstat(absTarget)
    if (lstat.isSymbolicLink()) throw new Error(`Refusing to overwrite symlink: ${relPosixPath}`)
    const existing = await fs.promises.readFile(absTarget)
    if (existing.length === bytes.byteLength && sha256Hex(existing) === digest) {
      return { written: false, sha256: digest }
    }
  }
  await fs.promises.mkdir(path.dirname(absTarget), { recursive: true })

  // Prefer copy-on-write reflink on Btrfs/XFS/APFS when importing from a local disk file!
  if (sourceDiskPath && fs.existsSync(sourceDiskPath)) {
    const tmpClone = `${absTarget}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`
    try {
      await fs.promises.copyFile(sourceDiskPath, tmpClone, fs.constants.COPYFILE_FICLONE)
      await fs.promises.rename(tmpClone, absTarget)
      return { written: true, sha256: digest }
    } catch {
      await fs.promises.rm(tmpClone, { force: true }).catch(() => {})
      // Fall back to atomic buffer write across filesystems
    }
  }

  const tmp = `${absTarget}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`
  try {
    await fs.promises.writeFile(tmp, bytes)
    await fs.promises.rename(tmp, absTarget)
  } catch (err) {
    await fs.promises.rm(tmp, { force: true }).catch(() => {})
    throw err
  }
  return { written: true, sha256: digest }
}

/**
 * Confined custom visual & audio asset importer for WorldEd Studio mod workspaces.
 * Validates PNG / OGG / WAV binary headers, writes idempotent / CoW-reflinked assets,
 * and emits `Stage.json` + `Meta.json` / `sound-schemes` descriptors ready for `MainAssetHost`.
 */
export class ModAssetImporter {
  async importSpriteAtlas(modDir: string, options: ImportSpriteAtlasOptions): Promise<ImportSpriteAtlasResult> {
    const name = assertSafeAssetName(options.name, 'sprite name')
    const direction = assertSafeAssetName(options.direction ?? 'North', 'direction')
    const bytes = options.pngBytes
      ? options.pngBytes
      : options.sourcePngPath
        ? new Uint8Array(await fs.promises.readFile(options.sourcePngPath))
        : null
    if (!bytes) throw new Error('Either pngBytes or sourcePngPath is required')

    const { width, height } = inspectPngHeader(bytes)
    const frameCount = Math.max(1, Math.min(64, Math.trunc(options.frameCount ?? 1)))
    const frameW = Math.max(1, Math.floor(width / frameCount))
    const centerX = Math.trunc(options.centerX ?? Math.floor(frameW / 2))
    const centerY = Math.trunc(options.centerY ?? Math.floor(height / 2))
    const deltaX = Math.trunc(options.deltaX ?? 0)
    const deltaY = Math.trunc(options.deltaY ?? 0)

    const resourcePath = `Custom/${options.category}/${name}`
    const baseRel = `Gfx/2D/${resourcePath}`
    const pngRelPath = `${baseRel}/${direction}/Sprite.png`
    const stageRelPath = `${baseRel}/${direction}/Stage.json`
    const metaRelPath = `${baseRel}/Meta.json`

    const { sha256 } = await writeBinaryIdempotent(modDir, pngRelPath, bytes, options.sourcePngPath)

    const frames: Record<string, unknown> = {}
    for (let i = 0; i < frameCount; i++) {
      frames[String(i)] = {
        frame: { x: i * frameW, y: 0, w: frameW, h: height },
        center: { x: centerX, y: centerY },
        delta: { x: deltaX, y: deltaY },
        sourceSize: { w: frameW, h: height },
        trimmed: false,
        rotated: false,
      }
    }
    const stageDoc = {
      frames,
      meta: {
        image: 'Sprite.png',
        size: { w: width, h: height },
        scale: '1',
      },
    }
    const metaDoc = {
      resourcePath,
      category: options.category,
      frameRate: Math.max(1, Math.min(60, Math.trunc(options.frameRate ?? 10))),
      animated: frameCount > 1,
      imageExtension: 'png',
      frameCount,
      directions: [direction],
    }

    await writeBinaryIdempotent(modDir, stageRelPath, Buffer.from(canonicalJsonStringify(stageDoc), 'utf8'))
    await writeBinaryIdempotent(modDir, metaRelPath, Buffer.from(canonicalJsonStringify(metaDoc), 'utf8'))

    return {
      resourcePath,
      pngRelPath,
      stageRelPath,
      metaRelPath,
      width,
      height,
      frameCount,
      sha256,
    }
  }

  async importPortrait(modDir: string, options: ImportPortraitOptions): Promise<ImportPortraitResult> {
    const portraitId = assertSafeAssetName(options.portraitId, 'portrait ID')
    const bytes = options.pngBytes
      ? options.pngBytes
      : options.sourcePngPath
        ? new Uint8Array(await fs.promises.readFile(options.sourcePngPath))
        : null
    if (!bytes) throw new Error('Either pngBytes or sourcePngPath is required')

    const { width, height } = inspectPngHeader(bytes)
    const bigBytes = options.bigPngBytes ?? bytes
    if (options.bigPngBytes) inspectPngHeader(options.bigPngBytes)

    const smallRelPath = `Gfx/2D/gui/portraits/${portraitId}.png`
    const bigRelPath = `Gfx/2D/gui/portraits/${portraitId}_b.png`

    await writeBinaryIdempotent(modDir, smallRelPath, bytes, options.sourcePngPath)
    await writeBinaryIdempotent(modDir, bigRelPath, bigBytes, options.bigPngBytes ? undefined : options.sourcePngPath)

    return {
      portraitId,
      smallRelPath,
      bigRelPath,
      width,
      height,
    }
  }

  async importAudio(modDir: string, options: ImportAudioOptions): Promise<ImportAudioResult> {
    const soundId = assertSafeAssetName(options.soundId, 'sound ID')
    const ext = options.format === 'wav' ? 'wav' : 'ogg'
    const bytes = options.audioBytes
      ? options.audioBytes
      : options.sourceAudioPath
        ? new Uint8Array(await fs.promises.readFile(options.sourceAudioPath))
        : null
    if (!bytes) throw new Error('Either audioBytes or sourceAudioPath is required')

    validateAudioHeader(bytes, ext)

    const audioRelPath = `Audio/${soundId}.${ext}`
    const schemeOverrideRelPath = `db-overrides/sound-schemes/${soundId}.json`
    const { sha256 } = await writeBinaryIdempotent(modDir, audioRelPath, bytes, options.sourceAudioPath)

    const schemePatch = {
      $mode: 'create',
      id: soundId,
      file: audioRelPath,
      category: options.category ?? 'sfx',
      volume: Math.max(0, Math.min(100, Math.trunc(options.volume ?? 85))),
    }
    await writeBinaryIdempotent(modDir, schemeOverrideRelPath, Buffer.from(canonicalJsonStringify(schemePatch), 'utf8'))

    return {
      soundId,
      audioRelPath,
      schemeOverrideRelPath,
      byteLength: bytes.byteLength,
      sha256,
    }
  }
}
