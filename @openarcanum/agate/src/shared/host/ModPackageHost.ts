// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import fs from 'node:fs'
import nodeModule from 'node:module'
import path from 'node:path'
import {
  OamodArchiveReader,
  writeOamodArchive,
  type OamodArchiveReceipt,
  type OamodTextCompression,
} from '../modules/OamodArchive'
import { parseModuleManifest, type ActiveModDescriptor, type ModuleManifest } from '../modules/ModuleManifest'

export interface ExportModPackageOptions {
  readonly compression?: OamodTextCompression
}

export interface ExportModPackageResult {
  readonly manifest: ModuleManifest
  readonly outPath: string
  readonly entryCount: number
  readonly byteLength: number
  readonly archiveSha256: string
  readonly receipt: OamodArchiveReceipt
}

export interface ImportModPackageOptions {
  readonly unpackToWorkspace?: boolean
  readonly scratchRoot?: string
  readonly overwrite?: boolean
}

const SKIP_TOP_DIRS = new Set(['.git', '.fbcache', 'exports', 'node_modules'])
const FORBIDDEN_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.msi',
  '.appimage',
  '.node',
])
const MAX_IMPORT_ENTRIES = 25_000
const MAX_SINGLE_ENTRY_BYTES = 64 * 1024 * 1024
const MAX_TOTAL_UNPACKED_BYTES = 512 * 1024 * 1024

function sha256Hex(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex')
}

function isContained(root: string, candidate: string): boolean {
  const rel = path.relative(root, candidate)
  return rel !== '' && !rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel)
}

function assertValidModTypeScriptSyntax(relPath: string, tsSource: string): void {
  const strip = (
    nodeModule as unknown as {
      stripTypeScriptTypes?: (code: string, opts?: { mode?: 'strip' | 'transform' }) => string
    }
  ).stripTypeScriptTypes
  const stripped = typeof strip === 'function' ? strip(tsSource, { mode: 'transform' }) : tsSource
  const cjs = stripped
    .replace(/^\s*import\s+[^;]+;?/gm, '')
    .replace(/^\s*export\s+default\s+/gm, 'return ')
    .replace(/^\s*export\s+/gm, '')
  try {
    // Parse-only validation without executing untrusted code!
    new Function(cjs)
  } catch (err) {
    throw new Error(`Script syntax error in "${relPath}": ${err instanceof Error ? err.message : String(err)}`)
  }
}

function assertSafeArchiveEntryPath(entryPath: string): string {
  if (
    !entryPath ||
    entryPath.length > 512 ||
    entryPath.startsWith('/') ||
    entryPath.includes('\\') ||
    /[\x00-\x1f\x7f]/.test(entryPath)
  ) {
    throw new Error(`Rejected unsafe .oamod entry path: "${entryPath}"`)
  }
  const parts = entryPath.split('/')
  if (parts.some(p => !p || p === '.' || p === '..')) {
    throw new Error(`Rejected path traversal in .oamod entry: "${entryPath}"`)
  }
  if (SKIP_TOP_DIRS.has(parts[0]!.toLowerCase())) {
    throw new Error(`Rejected reserved directory "${parts[0]}" inside .oamod package`)
  }
  const ext = path.posix.extname(entryPath).toLowerCase()
  if (FORBIDDEN_EXTENSIONS.has(ext)) {
    throw new Error(`Rejected forbidden executable file extension "${ext}" in .oamod entry "${entryPath}"`)
  }
  return parts.join('/')
}

/**
 * Security-hardened `.oamod` distribution packager & importer for OpenArcanum mods.
 * - Export validates `module.json`, JSON syntax, and TypeScript script syntax before writing
 *   a 64-byte aligned Zstandard `.oamod` archive (excluding `.git/` and `.fbcache/`).
 * - Import inspects `.oamod` headers and SHA-256 checksums before extraction, enforcing
 *   strict entry/byte caps and routing temporary extraction through disk-backed `local-tmp/`.
 */
export class ModPackageHost {
  async exportModPackage(
    modDir: string,
    outArchivePath?: string,
    options?: ExportModPackageOptions,
  ): Promise<ExportModPackageResult> {
    const resolvedModDir = path.resolve(modDir)
    const manifestPath = path.join(resolvedModDir, 'module.json')
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Cannot export mod: missing module.json in ${resolvedModDir}`)
    }
    const manifest = parseModuleManifest(JSON.parse(await fs.promises.readFile(manifestPath, 'utf8')))

    const entries: Array<{ path: string; data: Uint8Array }> = []
    const walk = async (rel: string): Promise<void> => {
      const absDir = rel ? path.join(resolvedModDir, ...rel.split('/')) : resolvedModDir
      const items = (await fs.promises.readdir(absDir, { withFileTypes: true })).sort((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
      )
      for (const item of items) {
        if (item.isSymbolicLink()) {
          throw new Error(`Symlink rejected in mod workspace: ${rel ? `${rel}/${item.name}` : item.name}`)
        }
        if (item.name === '.DS_Store' || item.name.includes('.tmp.')) continue
        const nextRel = rel ? `${rel}/${item.name}` : item.name
        const top = nextRel.split('/')[0]!.toLowerCase()
        if (SKIP_TOP_DIRS.has(top)) continue

        if (item.isDirectory()) {
          await walk(nextRel)
        } else if (item.isFile()) {
          assertSafeArchiveEntryPath(nextRel)
          const bytes = await fs.promises.readFile(path.join(resolvedModDir, ...nextRel.split('/')))
          if (nextRel.toLowerCase().endsWith('.json')) {
            try {
              JSON.parse(bytes.toString('utf8'))
            } catch (err) {
              throw new Error(`Invalid JSON in "${nextRel}": ${err instanceof Error ? err.message : String(err)}`)
            }
          } else if (nextRel.startsWith('scripts/src/') && nextRel.toLowerCase().endsWith('.ts')) {
            assertValidModTypeScriptSyntax(nextRel, bytes.toString('utf8'))
          }
          entries.push({ path: nextRel, data: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) })
        }
      }
    }

    await walk('')
    const slug = manifest.id.replace(/^mod:/i, '').replace(/[^A-Za-z0-9._-]/g, '-')
    const finalOutPath = outArchivePath
      ? path.resolve(outArchivePath)
      : path.join(resolvedModDir, 'exports', `${slug}-${manifest.semver}.oamod`)
    await fs.promises.mkdir(path.dirname(finalOutPath), { recursive: true })

    const receipt = await writeOamodArchive(finalOutPath, entries, {
      defaultTextCompression: options?.compression ?? 'zstd',
    })
    const archiveBytes = await fs.promises.readFile(finalOutPath)

    return {
      manifest,
      outPath: finalOutPath,
      entryCount: receipt.entryCount,
      byteLength: receipt.byteLength,
      archiveSha256: sha256Hex(archiveBytes),
      receipt,
    }
  }

  async importModPackage(
    archivePath: string,
    modsRoot: string,
    options?: ImportModPackageOptions,
  ): Promise<ActiveModDescriptor> {
    const resolvedArchive = path.resolve(archivePath)
    const resolvedModsRoot = path.resolve(modsRoot)
    if (!fs.existsSync(resolvedArchive) || !(await fs.promises.lstat(resolvedArchive)).isFile()) {
      throw new Error(`.oamod package not found: ${archivePath}`)
    }

    const reader = OamodArchiveReader.openSync(resolvedArchive)
    let manifest: ModuleManifest
    let isMapOnly = true
    try {
      if (reader.entryCount < 1 || reader.entryCount > MAX_IMPORT_ENTRIES) {
        throw new Error(`.oamod entry count ${reader.entryCount} out of allowed 1..${MAX_IMPORT_ENTRIES} bounds`)
      }
      const records = reader.searchPrefix('', { limit: reader.entryCount + 1 })
      let totalUnpacked = 0
      for (const rec of records) {
        assertSafeArchiveEntryPath(rec.path)
        if (rec.unpackedBytes < 0 || rec.unpackedBytes > MAX_SINGLE_ENTRY_BYTES) {
          throw new Error(`Entry "${rec.path}" exceeds 64 MiB single-file cap`)
        }
        totalUnpacked += rec.unpackedBytes
        if (totalUnpacked > MAX_TOTAL_UNPACKED_BYTES) {
          throw new Error(`.oamod total unpacked size exceeds 512 MiB cap`)
        }
        const top = rec.path.split('/')[0]!.toLowerCase()
        if (
          top === 'db-overrides' ||
          top === 'prototypes' ||
          top === 'gfx' ||
          top === 'audio' ||
          top === 'dialogue' ||
          top === 'scripts'
        ) {
          isMapOnly = false
        }
      }

      if (!reader.has('module.json')) {
        throw new Error('Rejected .oamod package: missing root module.json manifest')
      }
      const manifestBytes = reader.readBytesSync('module.json')
      manifest = parseModuleManifest(JSON.parse(manifestBytes.toString('utf8')))

      await fs.promises.mkdir(resolvedModsRoot, { recursive: true })
      const slug = manifest.id
        .replace(/^[a-z0-9]+:/i, '')
        .replace(/[^a-z0-9._-]/gi, '-')
        .toLowerCase()

      if (options?.unpackToWorkspace) {
        const targetDir = path.resolve(resolvedModsRoot, slug)
        if (!isContained(resolvedModsRoot, targetDir)) {
          throw new Error('Import destination escapes modsRoot')
        }
        if (fs.existsSync(targetDir) && !options.overwrite) {
          throw new Error(`Mod workspace "${slug}" already exists`)
        }

        const scratchBase = path.resolve(options.scratchRoot ?? path.join(resolvedModsRoot, '.import-scratch'))
        await fs.promises.mkdir(scratchBase, { recursive: true })
        const stageDir = await fs.promises.mkdtemp(path.join(scratchBase, `oamod-unpack-${slug}-`))
        try {
          for (const rec of records) {
            const safeRel = assertSafeArchiveEntryPath(rec.path)
            const dst = path.resolve(stageDir, ...safeRel.split('/'))
            if (!isContained(stageDir, dst)) {
              throw new Error(`Archive entry escaped staging directory: ${rec.path}`)
            }
            const bytes = reader.readRecordBytesSync(rec.index)
            if (sha256Hex(bytes) !== rec.sha256) {
              throw new Error(`SHA-256 integrity mismatch on "${rec.path}"`)
            }
            if (safeRel.startsWith('scripts/src/') && safeRel.toLowerCase().endsWith('.ts')) {
              assertValidModTypeScriptSyntax(safeRel, Buffer.from(bytes).toString('utf8'))
            }
            await fs.promises.mkdir(path.dirname(dst), { recursive: true })
            await fs.promises.writeFile(dst, bytes, { mode: 0o600 })
          }

          if (fs.existsSync(targetDir)) {
            await fs.promises.rm(targetDir, { recursive: true, force: true })
          }
          await fs.promises.cp(stageDir, targetDir, { recursive: true })
        } finally {
          await fs.promises.rm(stageDir, { recursive: true, force: true }).catch(() => {})
        }

        const archiveHash = sha256Hex(await fs.promises.readFile(resolvedArchive))
        return {
          id: manifest.id,
          name: manifest.name,
          semver: manifest.semver,
          author: manifest.author ?? '',
          description: manifest.description ?? '',
          tags: manifest.tags ?? [],
          kind: 'dir',
          sourcePath: targetDir,
          writable: true,
          enabled: true,
          loadOrder: manifest.loadOrder,
          isMapOnly: manifest.isMapOnly ?? isMapOnly,
          contentHash: archiveHash,
          maps: manifest.maps,
          entryMapId: manifest.entryMapId,
          dependencies: manifest.dependencies,
          conflicts: manifest.conflicts,
        }
      }

      // Mount directly as a read-only .oamod file inside modsRoot (zero extraction bloat!)
      const destArchive = path.resolve(resolvedModsRoot, `${slug}.oamod`)
      if (!isContained(resolvedModsRoot, destArchive)) {
        throw new Error('Import archive destination escapes modsRoot')
      }
      if (resolvedArchive !== destArchive) {
        if (fs.existsSync(destArchive) && !options?.overwrite) {
          throw new Error(`Packed mod "${slug}.oamod" already exists`)
        }
        try {
          await fs.promises.copyFile(resolvedArchive, destArchive, fs.constants.COPYFILE_FICLONE)
        } catch {
          await fs.promises.copyFile(resolvedArchive, destArchive)
        }
      }
      const archiveHash = sha256Hex(await fs.promises.readFile(destArchive))
      return {
        id: manifest.id,
        name: manifest.name,
        semver: manifest.semver,
        author: manifest.author ?? '',
        description: manifest.description ?? '',
        tags: manifest.tags ?? [],
        kind: 'oamod',
        sourcePath: destArchive,
        writable: false,
        enabled: true,
        loadOrder: manifest.loadOrder,
        isMapOnly: manifest.isMapOnly ?? isMapOnly,
        contentHash: archiveHash,
        maps: manifest.maps,
        entryMapId: manifest.entryMapId,
        dependencies: manifest.dependencies,
        conflicts: manifest.conflicts,
      }
    } finally {
      reader.close()
    }
  }
}
