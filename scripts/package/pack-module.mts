// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * OpenArcanum Modding Archive Tool (`pack-module.mts`)
 *
 * Packs a loose module directory into a fast-seek, searchable `.oamod` archive
 * (standard ZIP-compatible container with 64-byte aligned `STORE` media payloads,
 * Zstandard/Deflate text entries, and embedded `OAMD` v1 O(1)/O(log N) binary index),
 * or inspects/unpacks an existing `.oamod` archive.
 *
 * Usage:
 *   npm run pack:module -- --in <loose-dir> --out <archive.oamod> [--compression zstd|deflate|store]
 *   npm run pack:module -- --inspect <archive.oamod> [--prefix <prefix>] [--extension <.json>]
 *   npm run pack:module -- --unpack <archive.oamod> --out <target-dir>
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  OamodArchiveReader,
  OamodArchiveWriter,
  type OamodArchiveReceipt,
  type OamodTextCompression,
} from '../../@openarcanum/agate/src/shared/modules/OamodArchive.ts'

async function streamLooseEntriesToWriter(rootDir: string, writer: OamodArchiveWriter): Promise<number> {
  const realRoot = await fs.promises.realpath(rootDir)
  let count = 0

  async function walk(relPosix: string): Promise<void> {
    const absDir = relPosix ? path.join(realRoot, ...relPosix.split('/')) : realRoot
    const children = (await fs.promises.readdir(absDir, { withFileTypes: true })).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )

    for (const child of children) {
      if (child.name === '.fbcache' || child.name === '.DS_Store') continue
      const nextRel = relPosix ? `${relPosix}/${child.name}` : child.name
      if (child.isSymbolicLink()) {
        throw new Error(`Symlink rejected in module source tree: ${nextRel}`)
      }
      if (child.isDirectory()) {
        await walk(nextRel)
      } else if (child.isFile()) {
        if (nextRel.toLowerCase().endsWith('.oamod') && nextRel.startsWith('archives/')) continue
        const data = await fs.promises.readFile(path.join(realRoot, ...nextRel.split('/')))
        writer.addEntry({ path: nextRel, data })
        count++
      }
    }
  }

  await walk('')
  return count
}

export async function packModuleDirectory(
  inputDir: string,
  outputFile: string,
  options?: { readonly textCompression?: OamodTextCompression },
): Promise<OamodArchiveReceipt> {
  const writer = await OamodArchiveWriter.open(outputFile, {
    defaultTextCompression: options?.textCompression ?? 'zstd',
  })
  try {
    const count = await streamLooseEntriesToWriter(inputDir, writer)
    if (count === 0) {
      throw new Error(`No packable files found in ${inputDir}`)
    }
    return await writer.finalize()
  } catch (err) {
    await writer.abort()
    throw err
  }
}

export async function unpackModuleArchive(archiveFile: string, outputDir: string): Promise<number> {
  const resolvedOut = path.resolve(outputDir)
  await fs.promises.mkdir(resolvedOut, { recursive: true })
  const realOut = await fs.promises.realpath(resolvedOut)
  const reader = OamodArchiveReader.openSync(archiveFile)
  try {
    const records = reader.searchPrefix('', { limit: reader.entryCount + 1 })
    for (const rec of records) {
      const target = path.resolve(realOut, ...rec.path.split('/'))
      const rel = path.relative(realOut, target)
      if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
        throw new Error(`Archive entry escaped unpack target: ${rec.path}`)
      }
      await fs.promises.mkdir(path.dirname(target), { recursive: true })
      const bytes = reader.readRecordBytesSync(rec.index)
      await fs.promises.writeFile(target, bytes, { mode: 0o600 })
    }
    return records.length
  } finally {
    reader.close()
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      in: { type: 'string' },
      out: { type: 'string' },
      inspect: { type: 'string' },
      unpack: { type: 'string' },
      compression: { type: 'string', default: 'zstd' },
      prefix: { type: 'string', default: '' },
      extension: { type: 'string' },
    },
  })

  if (values.inspect) {
    const reader = OamodArchiveReader.openSync(values.inspect)
    try {
      const matches = reader.searchPrefix(values.prefix ?? '', {
        extension: values.extension,
        limit: 50,
      })
      console.log(
        JSON.stringify(
          {
            file: path.resolve(values.inspect),
            entryCount: reader.entryCount,
            prefix: values.prefix ?? '',
            shownMatches: matches.length,
            entries: matches.map(m => ({
              path: m.path,
              compression: m.compression === 'store' ? 'store-aligned64' : m.compression,
              packedBytes: m.packedBytes,
              unpackedBytes: m.unpackedBytes,
              dataOffset: m.dataOffset,
              aligned64: m.compression === 'store' ? m.dataOffset % 64 === 0 : null,
              sha256: m.sha256,
            })),
          },
          null,
          2,
        ),
      )
    } finally {
      reader.close()
    }
    return
  }

  if (values.unpack) {
    if (!values.out) throw new Error('Usage: pack-module.mts --unpack <archive.oamod> --out <dir>')
    const count = await unpackModuleArchive(values.unpack, values.out)
    console.log(JSON.stringify({ unpackedEntries: count, outDir: path.resolve(values.out) }, null, 2))
    return
  }

  if (!values.in || !values.out) {
    throw new Error('Usage: pack-module.mts --in <loose-dir> --out <archive.oamod> [--compression zstd|deflate|store]')
  }
  const compression = values.compression
  if (compression !== 'zstd' && compression !== 'deflate' && compression !== 'store') {
    throw new Error(`Unsupported --compression "${String(compression)}" (expected zstd, deflate, or store)`)
  }
  const result = await packModuleDirectory(values.in, values.out, { textCompression: compression })
  console.log(
    JSON.stringify(
      {
        inDir: path.resolve(values.in),
        outArchive: path.resolve(values.out),
        compression,
        ...result,
      },
      null,
      2,
    ),
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main()
}
