// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Retail Arcanum 1.0.7.4 Townmap (`.tmi` + `61,544` 8-bit paletted `.bmp` cells) Converter
 * -> Modern Stitched Lossless WebP (`.webp`) + Coordinate-Projection JSON (`.json`).
 *
 * Instead of dumping 61,544 tiny `64x32` uncompressed Windows `.bmp` files (205.83 MiB) onto disk,
 * this converter:
 *  1. Parses each town's 48-byte version-2 `.tmi` header (`width`, `height`, `columns`, `rows`,
 *     `center: { x, y }`, `scale`).
 *  2. Decodes all populated `64x32` 8-bit paletted (or 24-bit BGR) `.bmp` cells directly in memory,
 *     computes the tight populated cell bounding box (`minCol..maxCol`, `minRow..maxRow`), and
 *     stitches the entire town chart into a single RGBA image buffer.
 *  3. Encodes one bit-exact **lossless WebP** (`<outDir>/townmaps/<slug>.webp`) + one structured
 *     modding-friendly metadata file (`<outDir>/townmaps/<slug>.json`) per town (`115` charts total,
 *     ~15x smaller and 535x fewer files than raw `.bmp` tiles, editable as a single whole map image!).
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'

export interface DecodedTownmapTmiHeader {
  readonly version: number
  readonly nativeCacheMapId: number
  readonly width: number
  readonly height: number
  readonly columns: number
  readonly rows: number
  readonly cellPixelWidth: number
  readonly cellPixelHeight: number
  readonly center: { readonly x: number; readonly y: number }
  readonly scale: number
}

export interface ConvertedTownmapMetadata {
  readonly format: 'openarcanum-townmap'
  readonly version: 1
  readonly townName: string
  readonly slug: string
  readonly sourceTmiPath: string
  readonly sourceTmiSha256: string
  readonly imageFile: string | null
  readonly imageWidth: number
  readonly imageHeight: number
  readonly header: DecodedTownmapTmiHeader
  readonly cropBounds: {
    readonly minCol: number
    readonly minRow: number
    readonly maxCol: number
    readonly maxRow: number
    readonly cropCols: number
    readonly cropRows: number
  } | null
  readonly populatedCellCount: number
  readonly populatedCells: readonly number[]
}

export interface ConvertRetailTownmapsOptions {
  readonly sourceDir: string
  readonly outDir: string
  readonly concurrency?: number
  readonly force?: boolean
}

export interface ConvertRetailTownmapsSummary {
  readonly ok: boolean
  readonly sourceDir: string
  readonly outDir: string
  readonly totalTowns: number
  readonly convertedTowns: number
  readonly skippedTowns: number
  readonly totalSourceBitmaps: number
  readonly totalSourceMiB: number
  readonly totalOutputMiB: number
  readonly manifestPath: string
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function slugifyTown(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'townmap'
  )
}

function writeJsonIdempotent(destPath: string, payload: unknown, force = false): number {
  const serialized = Buffer.from(`${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  if (!force && fs.existsSync(destPath)) {
    try {
      const cur = fs.readFileSync(destPath)
      if (cur.byteLength === serialized.byteLength && cur.equals(serialized)) return serialized.byteLength
    } catch {}
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  const tmpPath = `${destPath}.${process.pid}.tmp`
  fs.writeFileSync(tmpPath, serialized)
  fs.renameSync(tmpPath, destPath)
  return serialized.byteLength
}

export function decodeTownmapTmiHeader(rawBytes: Uint8Array, sourcePath: string): DecodedTownmapTmiHeader {
  const buf = Buffer.from(rawBytes)
  if (buf.byteLength < 48) {
    throw new Error(`Truncated .tmi header in ${sourcePath} (${buf.byteLength} bytes)`)
  }
  const version = buf.readInt32LE(0)
  // Offset +4 is unused/reserved (always 0 in retail); offsets +28 and +44 are
  // MSVC 8-byte struct alignment padding around int64 center (EXE 0x004BE4E0).
  const nativeCacheMapId = buf.readInt32LE(8)
  const width = buf.readInt32LE(12)
  const height = buf.readInt32LE(16)
  const columns = Math.max(1, buf.readInt32LE(20))
  const rows = Math.max(1, buf.readInt32LE(24))
  const centerX = buf.readUInt32LE(32)
  const centerY = buf.readUInt32LE(36)
  const scale = buf.readFloatLE(40) || 0.25
  const cellPixelWidth = Math.max(1, Math.round((width / columns) * scale))
  const cellPixelHeight = Math.max(1, Math.round((height / rows) * scale))

  return {
    version,
    nativeCacheMapId,
    width,
    height,
    columns,
    rows,
    cellPixelWidth,
    cellPixelHeight,
    center: { x: centerX, y: centerY },
    scale,
  }
}

/**
 * Decodes an uncompressed Windows DIB `.bmp` (`bpp = 8` paletted or `bpp = 24`/`32` BGR(A))
 * directly into a stitched RGBA canvas at `(destX, destY)`.
 */
export function blitBmpTileIntoRgba(
  bmpBytes: Uint8Array,
  canvasRgba: Uint8Array,
  canvasWidth: number,
  canvasHeight: number,
  destX: number,
  destY: number,
): { width: number; height: number } {
  const buf = Buffer.from(bmpBytes)
  if (buf.byteLength < 54 || buf[0] !== 0x42 || buf[1] !== 0x4d) {
    throw new Error('Invalid BMP signature')
  }
  const dataOffset = buf.readUInt32LE(10)
  const dibHeaderSize = buf.readUInt32LE(14)
  const width = buf.readInt32LE(18)
  const rawHeight = buf.readInt32LE(22)
  const topDown = rawHeight < 0
  const height = Math.abs(rawHeight)
  const bpp = buf.readUInt16LE(28)
  const compression = buf.readUInt32LE(30)
  if (compression !== 0 || width <= 0 || height <= 0) {
    throw new Error(`Unsupported BMP compression=${compression} ${width}x${height}`)
  }

  const paletteOffset = 14 + dibHeaderSize
  const paletteEntries = bpp <= 8 ? Math.max(0, Math.floor((dataOffset - paletteOffset) / 4)) : 0
  const rowStride = Math.floor((bpp * width + 31) / 32) * 4

  for (let row = 0; row < height; row++) {
    const srcRow = topDown ? row : height - 1 - row
    const srcRowOff = dataOffset + srcRow * rowStride
    const outY = destY + row
    if (outY < 0 || outY >= canvasHeight) continue
    for (let col = 0; col < width; col++) {
      const outX = destX + col
      if (outX < 0 || outX >= canvasWidth) continue
      const dstOff = (outY * canvasWidth + outX) * 4
      if (bpp === 8) {
        const idx = buf[srcRowOff + col] ?? 0
        if (idx < paletteEntries) {
          const pOff = paletteOffset + idx * 4
          canvasRgba[dstOff] = buf[pOff + 2]!
          canvasRgba[dstOff + 1] = buf[pOff + 1]!
          canvasRgba[dstOff + 2] = buf[pOff]!
          canvasRgba[dstOff + 3] = 255
        } else {
          canvasRgba[dstOff + 3] = 255
        }
      } else if (bpp === 24) {
        const sOff = srcRowOff + col * 3
        canvasRgba[dstOff] = buf[sOff + 2]!
        canvasRgba[dstOff + 1] = buf[sOff + 1]!
        canvasRgba[dstOff + 2] = buf[sOff]!
        canvasRgba[dstOff + 3] = 255
      } else if (bpp === 32) {
        const sOff = srcRowOff + col * 4
        canvasRgba[dstOff] = buf[sOff + 2]!
        canvasRgba[dstOff + 1] = buf[sOff + 1]!
        canvasRgba[dstOff + 2] = buf[sOff]!
        canvasRgba[dstOff + 3] = 255
      }
    }
  }
  return { width, height }
}

function encodeRgbaToLosslessWebpAsync(
  rgba: Uint8Array,
  width: number,
  height: number,
  destWebpPath: string,
): Promise<number> {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destWebpPath), { recursive: true })
    const tmpPath = `${destWebpPath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp.webp`
    const args = [
      '-nostdin',
      '-hide_banner',
      '-loglevel',
      'error',
      '-threads',
      '1',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-lossless',
      '1',
      '-compression_level',
      '4',
      tmpPath,
    ]
    const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] })
    const errChunks: Buffer[] = []
    child.stderr.on('data', (c: Buffer) => errChunks.push(c))
    child.on('error', err => {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
      } catch {}
      reject(err)
    })
    child.stdin.on('error', () => {})
    child.on('close', code => {
      if (code !== 0 || !fs.existsSync(tmpPath)) {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
        } catch {}
        reject(new Error(`ffmpeg libwebp exited ${code} for ${destWebpPath}: ${Buffer.concat(errChunks).toString('utf8')}`))
        return
      }
      const st = fs.statSync(tmpPath)
      fs.renameSync(tmpPath, destWebpPath)
      resolve(st.size)
    })
    child.stdin.end(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength))
  })
}

export async function convertRetailTownmaps(
  options: ConvertRetailTownmapsOptions,
): Promise<ConvertRetailTownmapsSummary> {
  const sourceDir = path.resolve(options.sourceDir)
  const outDir = path.resolve(options.outDir)
  const townmapsDir = path.join(outDir, 'townmaps')
  const concurrency = Math.max(1, Math.min(12, options.concurrency ?? 6))
  const force = Boolean(options.force)

  const vfs = await RetailDatVirtualFs.open(sourceDir)
  try {
    const townEntries = vfs.list('townmap')
    const byFolder = new Map<
      string,
      {
        folderName: string
        tmiEntry: { normalizedPath: string; uncompressedSize?: number } | null
        bmpEntries: { index: number; normalizedPath: string; uncompressedSize: number }[]
      }
    >()

    for (const entry of townEntries) {
      const norm = entry.normalizedPath
      const parts = norm.split('/')
      if (parts.length < 3 || parts[0]!.toLowerCase() !== 'townmap') continue
      const folderName = parts[1]!
      const key = folderName.toLowerCase()
      let group = byFolder.get(key)
      if (!group) {
        group = { folderName, tmiEntry: null, bmpEntries: [] }
        byFolder.set(key, group)
      }
      const lowerFile = parts[parts.length - 1]!.toLowerCase()
      if (lowerFile.endsWith('.tmi')) {
        group.tmiEntry = entry
      } else if (lowerFile.endsWith('.bmp')) {
        const match = lowerFile.match(/(\d{6})\.bmp$/)
        if (match) {
          group.bmpEntries.push({
            index: Number.parseInt(match[1]!, 10),
            normalizedPath: norm,
            uncompressedSize: entry.uncompressedSize ?? 0,
          })
        }
      }
    }

    const groups = [...byFolder.values()]
      .filter(g => g.tmiEntry !== null)
      .sort((a, b) => a.folderName.localeCompare(b.folderName))

    // Disambiguate slugs in case two folders sanitize identically
    const usedSlugs = new Set<string>()
    const townTasks = groups.map(g => {
      let slug = slugifyTown(g.folderName)
      let suffix = 2
      while (usedSlugs.has(slug)) {
        slug = `${slugifyTown(g.folderName)}-${suffix++}`
      }
      usedSlugs.add(slug)
      return { ...g, slug }
    })

    let convertedTowns = 0
    let skippedTowns = 0
    let totalSourceBitmaps = 0
    let totalSourceBytes = 0
    let totalOutputBytes = 0

    const manifestRows: {
      townName: string
      slug: string
      metadataFile: string
      imageFile: string | null
      imageWidth: number
      imageHeight: number
      populatedCellCount: number
      center: { x: number; y: number }
    }[] = new Array(townTasks.length)

    let cursor = 0
    const worker = async () => {
      while (true) {
        const idx = cursor++
        if (idx >= townTasks.length) return
        const task = townTasks[idx]!
        const tmiEntry = task.tmiEntry!
        const tmiBytes = await vfs.readBytes(tmiEntry.normalizedPath)
        const tmiSha = sha256Hex(tmiBytes)
        const header = decodeTownmapTmiHeader(tmiBytes, tmiEntry.normalizedPath)

        task.bmpEntries.sort((a, b) => a.index - b.index)
        totalSourceBitmaps += task.bmpEntries.length
        totalSourceBytes += tmiBytes.byteLength + task.bmpEntries.reduce((acc, b) => acc + b.uncompressedSize, 0)

        const metaPath = path.join(townmapsDir, `${task.slug}.json`)
        const webpFile = task.bmpEntries.length > 0 ? `${task.slug}.webp` : null
        const webpPath = webpFile ? path.join(townmapsDir, webpFile) : null

        // Check idempotent skip if both .json and .webp already exist with matching sourceTmiSha256
        if (!force && fs.existsSync(metaPath) && (!webpPath || (fs.existsSync(webpPath) && fs.statSync(webpPath).size > 32))) {
          try {
            const prev = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<ConvertedTownmapMetadata>
            if (prev.sourceTmiSha256 === tmiSha && prev.populatedCellCount === task.bmpEntries.length) {
              skippedTowns++
              const webpBytes = webpPath ? fs.statSync(webpPath).size : 0
              totalOutputBytes += fs.statSync(metaPath).size + webpBytes
              manifestRows[idx] = {
                townName: task.folderName,
                slug: task.slug,
                metadataFile: `${task.slug}.json`,
                imageFile: webpFile,
                imageWidth: prev.imageWidth ?? 0,
                imageHeight: prev.imageHeight ?? 0,
                populatedCellCount: task.bmpEntries.length,
                center: header.center,
              }
              continue
            }
          } catch {}
        }

        let imageWidth = 0
        let imageHeight = 0
        let cropBounds: ConvertedTownmapMetadata['cropBounds'] = null
        const populatedCells = task.bmpEntries.map(b => b.index)

        if (task.bmpEntries.length > 0 && webpPath) {
          let minCol = header.columns
          let maxCol = 0
          let minRow = header.rows
          let maxRow = 0
          for (const cell of task.bmpEntries) {
            const col = cell.index % header.columns
            const row = Math.floor(cell.index / header.columns)
            if (col < minCol) minCol = col
            if (col > maxCol) maxCol = col
            if (row < minRow) minRow = row
            if (row > maxRow) maxRow = row
          }
          const cropCols = Math.max(1, maxCol - minCol + 1)
          const cropRows = Math.max(1, maxRow - minRow + 1)
          const cellW = header.cellPixelWidth
          const cellH = header.cellPixelHeight
          imageWidth = cropCols * cellW
          imageHeight = cropRows * cellH
          cropBounds = { minCol, minRow, maxCol, maxRow, cropCols, cropRows }

          // Initialize background to Arcanum's townmap parchment-black `#000000` with full alpha
          const rgba = new Uint8Array(imageWidth * imageHeight * 4)
          for (let a = 3; a < rgba.length; a += 4) rgba[a] = 255

          for (const cell of task.bmpEntries) {
            const col = cell.index % header.columns
            const row = Math.floor(cell.index / header.columns)
            const bmpBytes = await vfs.readBytes(cell.normalizedPath)
            blitBmpTileIntoRgba(bmpBytes, rgba, imageWidth, imageHeight, (col - minCol) * cellW, (row - minRow) * cellH)
          }

          const webpSize = await encodeRgbaToLosslessWebpAsync(rgba, imageWidth, imageHeight, webpPath)
          totalOutputBytes += webpSize
        }

        const metaDoc: ConvertedTownmapMetadata = {
          format: 'openarcanum-townmap',
          version: 1,
          townName: task.folderName,
          slug: task.slug,
          sourceTmiPath: tmiEntry.normalizedPath,
          sourceTmiSha256: tmiSha,
          imageFile: webpFile,
          imageWidth,
          imageHeight,
          header,
          cropBounds,
          populatedCellCount: populatedCells.length,
          populatedCells,
        }
        totalOutputBytes += writeJsonIdempotent(metaPath, metaDoc, force)
        convertedTowns++
        manifestRows[idx] = {
          townName: task.folderName,
          slug: task.slug,
          metadataFile: `${task.slug}.json`,
          imageFile: webpFile,
          imageWidth,
          imageHeight,
          populatedCellCount: populatedCells.length,
          center: header.center,
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, townTasks.length)) }, () => worker()))

    const manifestPath = path.join(townmapsDir, 'townmaps-manifest.json')
    totalOutputBytes += writeJsonIdempotent(
      manifestPath,
      {
        format: 'openarcanum-townmaps-manifest',
        version: 1,
        imageCodec: 'webp-lossless',
        totalTowns: townTasks.length,
        totalSourceBitmaps,
        towns: manifestRows.filter(Boolean),
      },
      force,
    )

    return {
      ok: true,
      sourceDir,
      outDir,
      totalTowns: townTasks.length,
      convertedTowns,
      skippedTowns,
      totalSourceBitmaps,
      totalSourceMiB: Number((totalSourceBytes / (1024 * 1024)).toFixed(2)),
      totalOutputMiB: Number((totalOutputBytes / (1024 * 1024)).toFixed(2)),
      manifestPath,
    }
  } finally {
    await (vfs as { close?: () => Promise<void> }).close?.()
  }
}
