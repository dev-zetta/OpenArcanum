// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { parseArt, ART_DECODE_LIMITS } =
  require('../../@openarcanum/asset-converter/dist/src/art/BinaryArt.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/BinaryArt.cjs')
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')

/** Inspect a complete ART without overwriting the source or exporting retail
 * pixels/palettes. The JSON keeps structural and source-identity evidence. */
export async function inspectArt(options: {
  file?: string
  archive?: string
  entry?: string
  json?: string
  trailingData?: 'reject' | 'preserve'
}) {
  if (options.file ? options.archive || options.entry : !options.archive || !options.entry) {
    throw new Error('Choose exactly --file ART or --archive ZIP --entry ART_MEMBER')
  }
  const filename = path.resolve(options.file || options.archive!),
    before = await fs.stat(filename)
  if (!before.isFile()) throw new Error('The ART source must be a regular file')
  if (options.json && path.resolve(options.json) === filename) throw new Error('Report must not replace the source')
  let bytes: Buffer,
    entry = options.entry || path.basename(filename)
  if (options.file) {
    if (before.size > ART_DECODE_LIMITS.maxFileBytes) throw new Error('ART exceeds decoder file bound')
    bytes = await fs.readFile(filename)
  } else {
    const zip = new StreamZip.async({ file: filename })
    try {
      const entries = await zip.entries(),
        source = entries[entry]
      if (!source || source.isDirectory || source.size > ART_DECODE_LIMITS.maxFileBytes)
        throw new Error('Missing or oversized ART member')
      bytes = await zip.entryData(entry)
    } finally {
      await zip.close()
    }
  }
  const after = await fs.stat(filename)
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino)
    throw new Error('ART source changed during inspection')
  const decoded = parseArt(bytes, entry, { trailingData: options.trailingData })
  const report = {
    format: 'openarcanum-art-inspection',
    version: 1,
    source: {
      filename,
      entry,
      sha256: decoded.sha256,
      byteLength: decoded.byteLength,
      ...(decoded.trailer
        ? {
            trailingData: {
              policy: 'preserve' as const,
              sourceOffset: decoded.trailer.sourceOffset,
              byteLength: decoded.trailer.byteLength,
              sha256: decoded.trailer.sha256,
            },
          }
        : {}),
    },
    header: decoded.header,
    storedRotations: decoded.storedRotations,
    decodedBytes: decoded.decodedBytes,
    palettes: decoded.palettes.map(palette => ({
      slot: palette.slot,
      sourceOffset: palette.sourceOffset,
      colors: palette.words.length,
      sha256: hash(palette.bytes),
    })),
    frames: decoded.frames.map(frame => ({
      rotation: frame.rotation,
      frame: frame.frame,
      width: frame.width,
      height: frame.height,
      sourceHeaderOffset: frame.sourceHeaderOffset,
      sourcePayloadOffset: frame.sourcePayloadOffset,
      storedSize: frame.storedSize,
      encoding: frame.encoding,
      hotspot: frame.hotspot,
      motion: frame.motion,
      encodedSha256: hash(frame.encodedPixels),
      indicesSha256: hash(frame.indices),
    })),
  }
  if (options.json) {
    const requestedTarget = path.resolve(options.json)
    await fs.mkdir(path.dirname(requestedTarget), { recursive: true })
    // Resolve the directory, not the final entry: publication must replace an
    // output symlink, while directory aliases must never hide the source path.
    const target = path.join(await fs.realpath(path.dirname(requestedTarget)), path.basename(requestedTarget))
    if (target === (await fs.realpath(filename))) throw new Error('Report must not replace the source')
    const temporary = `${target}.${randomUUID()}.tmp`
    try {
      await fs.writeFile(temporary, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
      await fs.rename(temporary, target)
    } finally {
      await fs.rm(temporary, { force: true })
    }
  }
  return report
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    options: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (
      !key ||
      !['file', 'archive', 'entry', 'json', 'trailing-data'].includes(key) ||
      !args[index + 1] ||
      options[key]
    ) {
      throw new Error(
        'Usage: node scripts/import/inspect-art.mts (--file ART | --archive ZIP --entry ART_MEMBER) [--json REPORT] [--trailing-data reject|preserve]',
      )
    }
    options[key] = args[index + 1]
  }
  const report = await inspectArt({
    ...options,
    ...(options['trailing-data'] ? { trailingData: options['trailing-data'] } : {}),
  } as Parameters<typeof inspectArt>[0])
  console.log(
    JSON.stringify(
      {
        source: report.source,
        flags: report.header.flags,
        bitsPerPixel: report.header.bitsPerPixel,
        fps: report.header.fps,
        actionFrame: report.header.actionFrame,
        storedRotations: report.storedRotations,
        frames: report.frames.length,
        paletteSlots: report.palettes.map(palette => palette.slot),
        decodedBytes: report.decodedBytes,
        trailingData: report.source.trailingData || null,
        report: options.json || null,
      },
      null,
      2,
    ),
  )
}
