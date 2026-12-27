// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import git from 'isomorphic-git'
import { createTwoFilesPatch } from 'diff'

export interface GitAuthorIdentity {
  readonly name: string
  readonly email: string
}

export interface SemanticPropertyChange {
  readonly path: string
  readonly kind: 'added' | 'modified' | 'deleted'
  readonly before?: unknown
  readonly after?: unknown
}

export interface ModGitFileStatus {
  readonly filepath: string
  readonly status: 'added' | 'modified' | 'deleted'
  readonly staged: boolean
  readonly domainLabel: string
  readonly semanticSummary: string
}

export interface ModGitStatusReport {
  readonly initialized: boolean
  readonly currentBranch: string | null
  readonly headOid: string | null
  readonly clean: boolean
  readonly files: readonly ModGitFileStatus[]
}

export interface ModGitFileDiffReport {
  readonly filepath: string
  readonly domainLabel: string
  readonly semanticChanges: readonly SemanticPropertyChange[]
  readonly unifiedDiff: string
}

export interface ModGitCommitEntry {
  readonly oid: string
  readonly shortOid: string
  readonly message: string
  readonly authorName: string
  readonly authorEmail: string
  readonly timestampSec: number
  readonly timestampIso: string
}

export interface ModGitLogReport {
  readonly currentBranch: string | null
  readonly branches: readonly string[]
  readonly tags: readonly string[]
  readonly commits: readonly ModGitCommitEntry[]
}

const DEFAULT_AUTHOR: GitAuthorIdentity = Object.freeze({
  name: 'WorldEd Creator',
  email: 'creator@openarcanum.local',
})

const IGNORED_PREFIXES = ['.git/', '.fbcache/', 'exports/', 'node_modules/']

function isIgnoredModPath(filepath: string): boolean {
  const norm = filepath.replaceAll('\\', '/')
  if (norm === '.DS_Store' || norm.includes('.tmp.')) return true
  return IGNORED_PREFIXES.some(p => norm === p.slice(0, -1) || norm.startsWith(p))
}

export function classifyModFileDomain(filepath: string): string {
  const norm = filepath.replaceAll('\\', '/')
  if (norm === 'module.json') return 'Module Manifest'
  if (norm.startsWith('db-overrides/prototypes/'))
    return `Prototype Override (${norm.slice('db-overrides/prototypes/'.length).replace(/\.json$/i, '')})`
  if (norm.startsWith('db-overrides/'))
    return `DB Override (${norm.slice('db-overrides/'.length).replace(/\.json$/i, '')})`
  if (norm.startsWith('dialogue/')) return `Dialogue (${path.posix.basename(norm, '.json')})`
  if (norm.startsWith('scripts/src/')) return `TypeScript Script (${path.posix.basename(norm)})`
  if (norm.startsWith('Gfx/')) return `2D Artwork (${path.posix.basename(norm)})`
  if (norm.startsWith('Audio/')) return `Audio (${path.posix.basename(norm)})`
  const secMatch = norm.match(/^([^/]+)\/Sector\/(\d+)\/(\d+)\/(.+)$/)
  if (secMatch) {
    const [, mapId, sx, sy, rest] = secMatch
    if (rest === 'Sector.json') return `Map "${mapId}" Sector [${sx},${sy}] Terrain/Roofs/Lights`
    if (rest === '_deletions.json') return `Map "${mapId}" Sector [${sx},${sy}] Entity Tombstones`
    return `Map "${mapId}" Sector [${sx},${sy}] ${rest.replace(/\.json$/i, '')}`
  }
  if (norm.endsWith('/Map.json')) return `Map Header (${norm.slice(0, -'/Map.json'.length)})`
  return norm
}

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v))
}

/** Computes bounded structured JSON property diffs for WorldEd's Semantic RPG Diff view. */
export function computeSemanticJsonDiff(
  beforeJson: string | null,
  afterJson: string | null,
  maxChanges = 40,
): readonly SemanticPropertyChange[] {
  let beforeObj: unknown = null
  let afterObj: unknown = null
  try {
    beforeObj = beforeJson ? JSON.parse(beforeJson) : null
  } catch {
    return []
  }
  try {
    afterObj = afterJson ? JSON.parse(afterJson) : null
  } catch {
    return []
  }
  if (!isPlainObj(beforeObj) && !isPlainObj(afterObj)) return []

  const changes: SemanticPropertyChange[] = []

  function walk(prefix: string, a: unknown, b: unknown, depth: number): void {
    if (changes.length >= maxChanges) return
    if (Object.is(a, b)) return
    if (depth < 4 && isPlainObj(a) && isPlainObj(b)) {
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()
      for (const k of keys) {
        if (changes.length >= maxChanges) break
        const nextPath = prefix ? `${prefix}.${k}` : k
        const hasA = Object.hasOwn(a, k)
        const hasB = Object.hasOwn(b, k)
        if (!hasA && hasB) {
          changes.push({ path: nextPath, kind: 'added', after: b[k] })
        } else if (hasA && !hasB) {
          changes.push({ path: nextPath, kind: 'deleted', before: a[k] })
        } else {
          walk(nextPath, a[k], b[k], depth + 1)
        }
      }
      return
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      if (a === null || a === undefined) {
        changes.push({ path: prefix || '(root)', kind: 'added', after: b })
      } else if (b === null || b === undefined) {
        changes.push({ path: prefix || '(root)', kind: 'deleted', before: a })
      } else {
        changes.push({
          path: prefix || '(root)',
          kind: 'modified',
          before: Array.isArray(a) && a.length > 6 ? `[Array(${a.length})]` : a,
          after: Array.isArray(b) && b.length > 6 ? `[Array(${b.length})]` : b,
        })
      }
    }
  }

  walk('', beforeObj, afterObj, 0)
  return changes
}

function summarizeSemanticChanges(
  filepath: string,
  status: 'added' | 'modified' | 'deleted',
  beforeText: string | null,
  afterText: string | null,
): string {
  const domain = classifyModFileDomain(filepath)
  if (!filepath.toLowerCase().endsWith('.json')) {
    const lines = afterText ? afterText.split('\n').length : beforeText ? beforeText.split('\n').length : 0
    return `${domain} — ${status} (${lines} line${lines === 1 ? '' : 's'})`
  }
  if (status === 'deleted') return `${domain} — removed`
  const changes = computeSemanticJsonDiff(beforeText, afterText, 6)
  if (changes.length === 0) return `${domain} — ${status}`
  const snippet = changes
    .slice(0, 3)
    .map(c => {
      if (c.kind === 'added') return `+${c.path}`
      if (c.kind === 'deleted') return `-${c.path}`
      return `${c.path}: ${JSON.stringify(c.before)} → ${JSON.stringify(c.after)}`
    })
    .join(', ')
  return `${domain}: ${snippet}${changes.length > 3 ? ` (+${changes.length - 3} more)` : ''}`
}

/**
 * Embedded Git host (`isomorphic-git`) for OpenArcanum WorldEd Studio mod workspaces.
 * Requires zero external `git` CLI installation while producing 100% standard `.git`
 * repositories compatible with Git CLI, GitHub, and GitLab.
 */
export class ModGitHost {
  private resolveDir(modDir: string): string {
    const resolved = path.resolve(modDir)
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`Mod workspace directory does not exist: ${modDir}`)
    }
    return fs.realpathSync(resolved)
  }

  private validateGitRef(ref: string): string {
    const clean = ref.trim()
    if (!clean || !/^[A-Za-z0-9._/-]{1,80}$/.test(clean) || clean.includes('..') || clean.startsWith('-')) {
      throw new Error(`Invalid Git reference: "${ref}"`)
    }
    return clean
  }

  private resolveConfinedModFile(dir: string, filepath: string): { normPath: string; absPath: string } {
    const normPath = filepath.replaceAll('\\', '/').replace(/^\/+/, '').trim()
    const segments = normPath.split('/')
    if (
      !normPath ||
      segments.some(seg => !seg || seg === '.' || seg === '..') ||
      segments[0]?.toLowerCase() === '.git'
    ) {
      throw new Error(`Invalid or forbidden mod filepath: "${filepath}"`)
    }
    const absPath = path.resolve(dir, ...segments)
    const rel = path.relative(dir, absPath)
    if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      throw new Error(`Mod filepath escapes workspace: "${filepath}"`)
    }
    // Reject symlinks along any existing ancestor or target file
    let probe = dir
    for (const seg of segments) {
      probe = path.join(probe, seg)
      if (fs.existsSync(probe)) {
        const lst = fs.lstatSync(probe)
        if (lst.isSymbolicLink()) {
          throw new Error(`Refusing symlink inside mod workspace: "${filepath}"`)
        }
      }
    }
    return { normPath, absPath }
  }

  private async readBlobUtf8(dir: string, oid: string | null, filepath: string): Promise<string | null> {
    if (!oid) return null
    try {
      const { blob } = await git.readBlob({ fs, dir, oid, filepath })
      // Skip binary blobs
      if (blob.includes(0)) return `[Binary asset: ${blob.byteLength} bytes]`
      return Buffer.from(blob).toString('utf8')
    } catch {
      return null
    }
  }

  private async resolveHeadOid(dir: string): Promise<string | null> {
    try {
      return await git.resolveRef({ fs, dir, ref: 'HEAD' })
    } catch {
      return null
    }
  }

  async ensureRepo(
    modDir: string,
    author: GitAuthorIdentity = DEFAULT_AUTHOR,
  ): Promise<{ initialized: boolean; headOid: string | null }> {
    const dir = this.resolveDir(modDir)
    const gitDir = path.join(dir, '.git')
    let freshlyCreated = false
    if (!fs.existsSync(gitDir)) {
      await git.init({ fs, dir, defaultBranch: 'main' })
      freshlyCreated = true
    }
    let headOid = await this.resolveHeadOid(dir)
    if (!headOid && freshlyCreated) {
      const status = await this.getStatus(dir)
      if (status.files.length > 0) {
        headOid = await this.commit(dir, 'Initial mod workspace commit', author)
      }
    }
    return { initialized: true, headOid }
  }

  async getStatus(modDir: string): Promise<ModGitStatusReport> {
    const dir = this.resolveDir(modDir)
    if (!fs.existsSync(path.join(dir, '.git'))) {
      return { initialized: false, currentBranch: null, headOid: null, clean: true, files: [] }
    }
    const currentBranch = (await git.currentBranch({ fs, dir, fullname: false }).catch(() => null)) ?? null
    const headOid = await this.resolveHeadOid(dir)
    const matrix = await git.statusMatrix({
      fs,
      dir,
      filter: f => !isIgnoredModPath(f),
    })

    const files: ModGitFileStatus[] = []
    for (const [filepath, head, workdir, stage] of matrix) {
      if (isIgnoredModPath(filepath)) continue
      // Unchanged: head=1, workdir=1, stage=1
      if (head === 1 && workdir === 1 && stage === 1) continue

      let status: 'added' | 'modified' | 'deleted'
      if (head === 0 && workdir === 2) status = 'added'
      else if (head === 1 && workdir === 0) status = 'deleted'
      else if (head === 0 && workdir === 0) continue
      else status = 'modified'

      const staged = stage === workdir && stage !== head
      const beforeText = head === 1 ? await this.readBlobUtf8(dir, headOid, filepath) : null
      let afterText: string | null = null
      if (workdir !== 0) {
        const diskPath = path.join(dir, ...filepath.split('/'))
        if (fs.existsSync(diskPath)) {
          const raw = await fs.promises.readFile(diskPath)
          afterText = raw.includes(0) ? `[Binary asset: ${raw.byteLength} bytes]` : raw.toString('utf8')
        }
      }

      files.push({
        filepath,
        status,
        staged,
        domainLabel: classifyModFileDomain(filepath),
        semanticSummary: summarizeSemanticChanges(filepath, status, beforeText, afterText),
      })
    }

    return {
      initialized: true,
      currentBranch,
      headOid,
      clean: files.length === 0,
      files,
    }
  }

  async getFileDiff(modDir: string, filepath: string, refA = 'HEAD', refB?: string): Promise<ModGitFileDiffReport> {
    const dir = this.resolveDir(modDir)
    const { normPath, absPath } = this.resolveConfinedModFile(dir, filepath)
    const cleanRefA = this.validateGitRef(refA)
    const cleanRefB = refB !== undefined ? this.validateGitRef(refB) : undefined
    const oidA = await git.resolveRef({ fs, dir, ref: cleanRefA }).catch(() => null)
    const beforeText = await this.readBlobUtf8(dir, oidA, normPath)

    let afterText: string | null = null
    if (cleanRefB) {
      const oidB = await git.resolveRef({ fs, dir, ref: cleanRefB }).catch(() => null)
      afterText = await this.readBlobUtf8(dir, oidB, normPath)
    } else {
      if (fs.existsSync(absPath) && fs.lstatSync(absPath).isFile()) {
        const raw = await fs.promises.readFile(absPath)
        afterText = raw.includes(0) ? `[Binary asset: ${raw.byteLength} bytes]` : raw.toString('utf8')
      }
    }

    const semanticChanges = normPath.toLowerCase().endsWith('.json')
      ? computeSemanticJsonDiff(beforeText, afterText, 80)
      : []

    const unifiedDiff = createTwoFilesPatch(
      `a/${normPath}`,
      `b/${normPath}`,
      beforeText ?? '',
      afterText ?? '',
      cleanRefA,
      cleanRefB ?? 'Working Tree',
      { context: 3 },
    )

    return {
      filepath: normPath,
      domainLabel: classifyModFileDomain(normPath),
      semanticChanges,
      unifiedDiff,
    }
  }

  async commit(
    modDir: string,
    message: string,
    author: GitAuthorIdentity = DEFAULT_AUTHOR,
    selectedPaths?: readonly string[],
  ): Promise<string> {
    const dir = this.resolveDir(modDir)
    const cleanMsg = message.trim()
    if (!cleanMsg) throw new Error('Commit message cannot be empty')
    if (!fs.existsSync(path.join(dir, '.git'))) {
      await git.init({ fs, dir, defaultBranch: 'main' })
    }

    const status = await this.getStatus(dir)
    const allowSet = selectedPaths ? new Set(selectedPaths.map(p => p.replaceAll('\\', '/'))) : null
    const targets = status.files.filter(f => !allowSet || allowSet.has(f.filepath))
    if (targets.length === 0) {
      throw new Error('No modified, added, or deleted files to commit')
    }

    for (const file of targets) {
      if (file.status === 'deleted') {
        await git.remove({ fs, dir, filepath: file.filepath })
      } else {
        await git.add({ fs, dir, filepath: file.filepath })
      }
    }

    return git.commit({
      fs,
      dir,
      message: cleanMsg,
      author: {
        name: author.name.trim() || DEFAULT_AUTHOR.name,
        email: author.email.trim() || DEFAULT_AUTHOR.email,
      },
    })
  }

  async getLog(modDir: string, depth = 50): Promise<ModGitLogReport> {
    const dir = this.resolveDir(modDir)
    if (!fs.existsSync(path.join(dir, '.git'))) {
      return { currentBranch: null, branches: [], tags: [], commits: [] }
    }
    const currentBranch = (await git.currentBranch({ fs, dir, fullname: false }).catch(() => null)) ?? null
    const branches = await git.listBranches({ fs, dir }).catch(() => [])
    const tags = await git.listTags({ fs, dir }).catch(() => [])
    const rawCommits = await git.log({ fs, dir, depth: Math.max(1, Math.min(500, depth)) }).catch(() => [])

    const commits: ModGitCommitEntry[] = rawCommits.map(c => ({
      oid: c.oid,
      shortOid: c.oid.slice(0, 7),
      message: c.commit.message.trim(),
      authorName: c.commit.author.name,
      authorEmail: c.commit.author.email,
      timestampSec: c.commit.author.timestamp,
      timestampIso: new Date(c.commit.author.timestamp * 1000).toISOString(),
    }))

    return { currentBranch, branches, tags, commits }
  }

  async createBranch(modDir: string, branchName: string, checkout = true): Promise<void> {
    const dir = this.resolveDir(modDir)
    const clean = branchName.trim()
    if (!/^[A-Za-z0-9._/-]{1,64}$/.test(clean) || clean.includes('..')) {
      throw new Error(`Invalid Git branch name: "${branchName}"`)
    }
    await this.ensureRepo(dir)
    await git.branch({ fs, dir, ref: clean, checkout })
  }

  async switchBranch(modDir: string, branchName: string): Promise<void> {
    const dir = this.resolveDir(modDir)
    const clean = this.validateGitRef(branchName)
    await git.checkout({ fs, dir, ref: clean, force: true })
  }

  async createTag(modDir: string, tagName: string): Promise<void> {
    const dir = this.resolveDir(modDir)
    const clean = tagName.trim()
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(clean)) {
      throw new Error(`Invalid Git tag name: "${tagName}"`)
    }
    await git.tag({ fs, dir, ref: clean })
  }

  async restoreFile(modDir: string, filepath: string, ref = 'HEAD'): Promise<void> {
    const dir = this.resolveDir(modDir)
    const { normPath, absPath } = this.resolveConfinedModFile(dir, filepath)
    const cleanRef = this.validateGitRef(ref)
    const oid = await git.resolveRef({ fs, dir, ref: cleanRef }).catch(() => null)
    if (!oid) {
      await fs.promises.rm(absPath, { force: true })
      return
    }
    try {
      const { blob } = await git.readBlob({ fs, dir, oid, filepath: normPath })
      await fs.promises.mkdir(path.dirname(absPath), { recursive: true })
      await fs.promises.writeFile(absPath, blob)
    } catch {
      // File did not exist in `ref` -> remove untracked/added working tree file
      await fs.promises.rm(absPath, { force: true })
    }
  }

  async checkoutCommit(modDir: string, refOrOid: string): Promise<void> {
    const dir = this.resolveDir(modDir)
    const clean = this.validateGitRef(refOrOid)
    await git.checkout({ fs, dir, ref: clean, force: true })
  }
}
