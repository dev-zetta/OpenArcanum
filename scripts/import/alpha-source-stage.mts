// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { originalDatPath } from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import { alphaSourceProfile as sourceProfile } from './alpha-source-profile.mts'

const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
export type PinnedFile = { path: string; bytes: number; sha256: string }

export function openAlphaStage(directory: string) {
  const root = realpathSync(directory)
  const filename = path.join(root, 'source-manifest.json')
  const limit = 64 * 1024 * 1024
  if (statSync(filename).size > limit) throw new Error('Alpha source manifest exceeds the supported size')
  const bytes = readFileSync(filename)
  const document = JSON.parse(bytes.toString()) as {
    format: unknown
    version: unknown
    profile: unknown
    files: PinnedFile[]
  }
  if (
    document?.format !== 'openarcanum-alpha-source' ||
    document.version !== 1 ||
    document.profile !== sourceProfile ||
    !Array.isArray(document.files) ||
    document.files.length > 100000
  )
    throw new Error(`Expected a source manifest for ${sourceProfile}`)
  const references = new Map<string, PinnedFile>(),
    consumed = new Set<string>()
  for (const row of document.files) {
    if (
      !row ||
      typeof row.path !== 'string' ||
      originalDatPath(row.path) !== row.path ||
      references.has(row.path) ||
      !Number.isSafeInteger(row.bytes) ||
      row.bytes < 0 ||
      !/^[a-f0-9]{64}$/.test(row.sha256)
    ) {
      throw new Error('Invalid source manifest file entry')
    }
    references.set(row.path, row)
  }
  return {
    root,
    manifestSha256: hash(bytes),
    references,
    consumed,
    read(resource: string) {
      const key = originalDatPath(resource),
        row = references.get(key),
        filename = path.join(root, key)
      if (!row || row.bytes > limit) throw new Error(`Missing or oversized staged resource ${key}`)
      const stat = statSync(filename)
      if (realpathSync(filename) !== filename || !stat.isFile() || stat.size !== row.bytes)
        throw new Error(`Staged resource changed at ${key}`)
      const bytes = readFileSync(filename)
      if (bytes.length !== row.bytes || hash(bytes) !== row.sha256)
        throw new Error(`Staged resource hash differs at ${key}`)
      consumed.add(key)
      return bytes
    },
  }
}
