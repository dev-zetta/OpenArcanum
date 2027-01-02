// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { AUTHORITY_PROTOCOL_VERSION } from '../AuthorityProtocol'
import { canonicalJsonStringify } from '../modules/DatabaseOverrideMerger'
import {
  parseModuleManifest,
  resolveModuleLoadOrder,
  type ActiveModDescriptor,
  type ModOverlaySpec,
  type ModuleContentProfile,
  type ModuleManifest,
  type ModuleRulesProfile,
} from '../modules/ModuleManifest'
import { OamodArchiveReader } from '../modules/OamodArchive'

export interface ModLoadOrderEntry {
  readonly id: string
  readonly enabled: boolean
  readonly loadOrder: number
}

export interface ModLoadOrderDocument {
  readonly formatVersion: 1
  readonly activeStudioModId: string | null
  readonly entries: readonly ModLoadOrderEntry[]
}

export interface CreateModWorkspaceOptions {
  readonly id: string
  readonly name: string
  readonly semver?: string
  readonly author?: string
  readonly description?: string
  readonly tags?: readonly string[]
  readonly entryMapId?: string
  readonly maps?: readonly string[]
  readonly contentProfile?: ModuleContentProfile
  readonly rulesProfile?: ModuleRulesProfile
}

export interface ResolvedModStack {
  readonly activeStudioModId: string | null
  readonly activeStudioModDir: string | null
  readonly overlays: readonly ModOverlaySpec[]
  readonly descriptors: readonly ActiveModDescriptor[]
  readonly manifestHash: string
  readonly isMapOnlyStack: boolean
  readonly isolatedProfileDir: string | null
}

const DEFAULT_GITIGNORE = `.fbcache/\nexports/\n*.tmp.*\n.DS_Store\n`
const RESERVED_DIRS = new Set(['.git', '.fbcache', 'exports', 'node_modules'])

function sha256Hex(input: string | Uint8Array): string {
  return crypto.createHash('sha256').update(input).digest('hex')
}

function sanitizeSlugId(rawId: string): string {
  const trimmed = rawId.trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9._-]{1,62}$/.test(trimmed) || trimmed.includes('..')) {
    throw new Error(`Invalid mod workspace id "${rawId}" (use 2-63 lowercase letters, numbers, hyphens, underscores)`)
  }
  return trimmed
}

/**
 * Manages user mod workspaces (`<modsRoot>/<mod-id>/`), packed `.oamod` mods
 * (`<modsRoot>/*.oamod`), load-order configuration (`<modsRoot>/load-order.json`),
 * and isolated checkpoint/save profile directories (`<profilesRoot>/<stackHash>/`).
 */
export class ModWorkspaceHost {
  readonly modsRoot: string
  readonly bundledModsRoots: readonly string[]
  readonly profilesRoot: string
  private readonly baseManifestSupplier?: () => Promise<ModuleManifest | null>

  constructor(options: {
    readonly modsRoot: string
    readonly bundledModsRoots?: readonly string[]
    readonly profilesRoot?: string
    readonly baseManifestSupplier?: () => Promise<ModuleManifest | null>
  }) {
    this.modsRoot = path.resolve(options.modsRoot)
    this.bundledModsRoots = (options.bundledModsRoots ?? []).map(p => path.resolve(p))
    this.profilesRoot = path.resolve(options.profilesRoot ?? path.join(path.dirname(this.modsRoot), 'mod-profiles'))
    this.baseManifestSupplier = options.baseManifestSupplier
  }

  private get loadOrderPath(): string {
    return path.join(this.modsRoot, 'load-order.json')
  }

  async readLoadOrder(): Promise<ModLoadOrderDocument> {
    try {
      if (!fs.existsSync(this.loadOrderPath)) {
        return { formatVersion: 1, activeStudioModId: null, entries: [] }
      }
      const raw = JSON.parse(await fs.promises.readFile(this.loadOrderPath, 'utf8')) as Partial<ModLoadOrderDocument>
      const entries: ModLoadOrderEntry[] = Array.isArray(raw.entries)
        ? raw.entries
            .filter((e): e is ModLoadOrderEntry =>
              Boolean(e && typeof e === 'object' && typeof e.id === 'string' && typeof e.enabled === 'boolean'),
            )
            .map((e, idx) => ({
              id: e.id,
              enabled: e.enabled,
              loadOrder:
                typeof e.loadOrder === 'number' && Number.isSafeInteger(e.loadOrder) ? e.loadOrder : (idx + 1) * 10,
            }))
        : []
      return {
        formatVersion: 1,
        activeStudioModId: typeof raw.activeStudioModId === 'string' ? raw.activeStudioModId : null,
        entries,
      }
    } catch {
      return { formatVersion: 1, activeStudioModId: null, entries: [] }
    }
  }

  private async writeLoadOrderAtomic(doc: ModLoadOrderDocument): Promise<void> {
    await fs.promises.mkdir(this.modsRoot, { recursive: true })
    const serialized = canonicalJsonStringify(doc)
    const bytes = Buffer.from(serialized, 'utf8')
    if (fs.existsSync(this.loadOrderPath)) {
      const existing = await fs.promises.readFile(this.loadOrderPath)
      if (existing.length === bytes.length && sha256Hex(existing) === sha256Hex(bytes)) {
        return
      }
    }
    const tmp = `${this.loadOrderPath}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`
    try {
      await fs.promises.writeFile(tmp, bytes, { mode: 0o600 })
      await fs.promises.rename(tmp, this.loadOrderPath)
    } catch (err) {
      await fs.promises.rm(tmp, { force: true }).catch(() => {})
      throw err
    }
  }

  private async computeDirectoryContentHash(modDir: string): Promise<{ hash: string; isMapOnly: boolean }> {
    const hash = crypto.createHash('sha256')
    let hasNonMapOverrides = false

    const walk = async (rel: string): Promise<void> => {
      const abs = rel ? path.join(modDir, ...rel.split('/')) : modDir
      const items = (await fs.promises.readdir(abs, { withFileTypes: true })).sort((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
      )
      for (const item of items) {
        if (RESERVED_DIRS.has(item.name) || item.name.includes('.tmp.') || item.name === '.DS_Store') continue
        if (item.isSymbolicLink()) continue
        const nextRel = rel ? `${rel}/${item.name}` : item.name
        if (item.isDirectory()) {
          await walk(nextRel)
        } else if (item.isFile()) {
          const top = nextRel.split('/')[0]?.toLowerCase() ?? ''
          if (
            top === 'db-overrides' ||
            top === 'prototypes' ||
            top === 'gfx' ||
            top === 'audio' ||
            top === 'dialogue' ||
            top === 'scripts'
          ) {
            hasNonMapOverrides = true
          }
          const data = await fs.promises.readFile(path.join(modDir, ...nextRel.split('/')))
          hash.update(nextRel)
          hash.update('\0')
          hash.update(data)
          hash.update('\0')
        }
      }
    }

    await walk('')
    return { hash: hash.digest('hex'), isMapOnly: !hasNonMapOverrides }
  }

  async createMod(options: CreateModWorkspaceOptions): Promise<ActiveModDescriptor> {
    const slug = sanitizeSlugId(options.id)
    const modDir = path.join(this.modsRoot, slug)
    const rel = path.relative(this.modsRoot, modDir)
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new Error('Mod directory escapes modsRoot')
    }
    if (fs.existsSync(modDir)) {
      throw new Error(`Mod workspace "${slug}" already exists`)
    }

    await fs.promises.mkdir(modDir, { recursive: true })
    for (const sub of ['db-overrides', 'scripts/src', 'dialogue', 'Gfx/2D', 'Audio']) {
      await fs.promises.mkdir(path.join(modDir, ...sub.split('/')), { recursive: true })
    }
    await fs.promises.writeFile(path.join(modDir, '.gitignore'), DEFAULT_GITIGNORE, 'utf8')

    const entryMap = options.entryMapId?.trim() || 'Arcanum1-024-fixed'
    const maps = options.maps && options.maps.length > 0 ? [...new Set([entryMap, ...options.maps])] : [entryMap]
    const loadDoc = await this.readLoadOrder()
    const nextOrder = (loadDoc.entries.reduce((max, e) => Math.max(max, e.loadOrder), 0) || 0) + 10

    const manifestRaw = {
      format: 'openarcanum-module' as const,
      version: 1 as const,
      id: `mod:${slug}`,
      name: options.name.trim() || slug,
      semver: options.semver?.trim() || '0.1.0',
      author: options.author?.trim() || 'WorldEd Creator',
      description: options.description?.trim() || '',
      tags: options.tags ? [...options.tags] : ['worlded'],
      engineProtocol: [AUTHORITY_PROTOCOL_VERSION, AUTHORITY_PROTOCOL_VERSION] as const,
      contentProfile: options.contentProfile ?? 'arcanum-1074-full-v1',
      rulesProfile: options.rulesProfile ?? 'source-native-unified-v1',
      entryMapId: entryMap,
      maps,
      dependencies: [],
      conflicts: [],
      loadOrder: nextOrder,
    }
    const manifest = parseModuleManifest(manifestRaw)
    await fs.promises.writeFile(path.join(modDir, 'module.json'), canonicalJsonStringify(manifestRaw), 'utf8')

    const updatedOrder: ModLoadOrderDocument = {
      formatVersion: 1,
      activeStudioModId: manifest.id,
      entries: [
        ...loadDoc.entries.filter(e => e.id !== manifest.id),
        { id: manifest.id, enabled: true, loadOrder: nextOrder },
      ],
    }
    await this.writeLoadOrderAtomic(updatedOrder)

    const { hash, isMapOnly } = await this.computeDirectoryContentHash(modDir)
    return {
      id: manifest.id,
      name: manifest.name,
      semver: manifest.semver,
      author: manifest.author ?? '',
      description: manifest.description ?? '',
      tags: manifest.tags ?? [],
      kind: 'dir',
      sourcePath: modDir,
      writable: true,
      enabled: true,
      loadOrder: nextOrder,
      isMapOnly: manifest.isMapOnly ?? isMapOnly,
      contentHash: hash,
      maps: manifest.maps,
      entryMapId: manifest.entryMapId,
      dependencies: manifest.dependencies,
      conflicts: manifest.conflicts,
    }
  }

  async listMods(): Promise<readonly ActiveModDescriptor[]> {
    const loadDoc = await this.readLoadOrder()
    const orderById = new Map(loadDoc.entries.map(e => [e.id, e]))
    const discovered: ActiveModDescriptor[] = []
    const seenIds = new Set<string>()

    const scanRoot = async (rootDir: string, writableDirs: boolean): Promise<void> => {
      if (!fs.existsSync(rootDir)) return
      const entries = await fs.promises.readdir(rootDir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue
        const fullPath = path.join(rootDir, entry.name)
        if (entry.isDirectory()) {
          const manifestFile = path.join(fullPath, 'module.json')
          if (!fs.existsSync(manifestFile)) continue
          try {
            const manifest = parseModuleManifest(JSON.parse(await fs.promises.readFile(manifestFile, 'utf8')))
            if (seenIds.has(manifest.id)) continue
            seenIds.add(manifest.id)
            const saved = orderById.get(manifest.id)
            const { hash, isMapOnly } = await this.computeDirectoryContentHash(fullPath)
            discovered.push({
              id: manifest.id,
              name: manifest.name,
              semver: manifest.semver,
              author: manifest.author ?? '',
              description: manifest.description ?? '',
              tags: manifest.tags ?? [],
              kind: 'dir',
              sourcePath: fullPath,
              writable: writableDirs,
              enabled: saved ? saved.enabled : true,
              loadOrder: saved ? saved.loadOrder : manifest.loadOrder,
              isMapOnly: manifest.isMapOnly ?? isMapOnly,
              contentHash: hash,
              maps: manifest.maps,
              entryMapId: manifest.entryMapId,
              dependencies: manifest.dependencies,
              conflicts: manifest.conflicts,
            })
          } catch {
            /* skip malformed directory */
          }
        } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.oamod')) {
          let reader: OamodArchiveReader | null = null
          try {
            reader = OamodArchiveReader.openSync(fullPath)
            if (!reader.has('module.json')) continue
            const manifestBytes = reader.readBytesSync('module.json')
            if (!manifestBytes) continue
            const manifest = parseModuleManifest(JSON.parse(manifestBytes.toString('utf8')))
            if (seenIds.has(manifest.id)) continue
            seenIds.add(manifest.id)
            const saved = orderById.get(manifest.id)
            const nonMapCount =
              reader.searchPrefix('db-overrides/', { limit: 1 }).length +
              reader.searchPrefix('Prototypes/', { limit: 1 }).length +
              reader.searchPrefix('Gfx/', { limit: 1 }).length +
              reader.searchPrefix('Audio/', { limit: 1 }).length +
              reader.searchPrefix('dialogue/', { limit: 1 }).length +
              reader.searchPrefix('scripts/', { limit: 1 }).length
            const stat = await fs.promises.stat(fullPath)
            const archiveBytes = await fs.promises.readFile(fullPath)
            const hash =
              stat.size <= 64 * 1024 * 1024
                ? sha256Hex(archiveBytes)
                : sha256Hex(`${entry.name}:${stat.size}:${stat.mtimeMs}`)
            discovered.push({
              id: manifest.id,
              name: manifest.name,
              semver: manifest.semver,
              author: manifest.author ?? '',
              description: manifest.description ?? '',
              tags: manifest.tags ?? [],
              kind: 'oamod',
              sourcePath: fullPath,
              writable: false,
              enabled: saved ? saved.enabled : true,
              loadOrder: saved ? saved.loadOrder : manifest.loadOrder,
              isMapOnly: manifest.isMapOnly ?? nonMapCount === 0,
              contentHash: hash,
              maps: manifest.maps,
              entryMapId: manifest.entryMapId,
              dependencies: manifest.dependencies,
              conflicts: manifest.conflicts,
            })
          } catch {
            /* skip unreadable .oamod */
          } finally {
            reader?.close()
          }
        }
      }
    }

    await scanRoot(this.modsRoot, true)
    for (const bundledRoot of this.bundledModsRoots) {
      await scanRoot(bundledRoot, false)
    }

    return discovered.sort((a, b) => a.loadOrder - b.loadOrder || a.id.localeCompare(b.id))
  }

  async setActiveStudioMod(modId: string | null): Promise<ModLoadOrderDocument> {
    const loadDoc = await this.readLoadOrder()
    if (modId !== null) {
      const mods = await this.listMods()
      const target = mods.find(m => m.id === modId)
      if (!target) throw new Error(`Mod "${modId}" not found`)
      if (!target.writable) throw new Error(`Packed .oamod "${modId}" is read-only; unpack it to edit in Studio`)
    }
    const entries = loadDoc.entries.map(e => (e.id === modId ? { ...e, enabled: true } : e))
    const hasEntry = modId === null || entries.some(e => e.id === modId)
    const nextDoc: ModLoadOrderDocument = {
      formatVersion: 1,
      activeStudioModId: modId,
      entries:
        hasEntry || !modId ? entries : [...entries, { id: modId, enabled: true, loadOrder: (entries.length + 1) * 10 }],
    }
    await this.writeLoadOrderAtomic(nextDoc)
    return nextDoc
  }

  async setModEnabled(modId: string, enabled: boolean): Promise<readonly ActiveModDescriptor[]> {
    const mods = await this.listMods()
    if (!mods.some(m => m.id === modId)) throw new Error(`Mod "${modId}" not found`)
    const loadDoc = await this.readLoadOrder()
    const byId = new Map(loadDoc.entries.map(e => [e.id, e]))
    const nextEntries: ModLoadOrderEntry[] = mods.map((m, i) => ({
      id: m.id,
      enabled: m.id === modId ? enabled : (byId.get(m.id)?.enabled ?? m.enabled),
      loadOrder: byId.get(m.id)?.loadOrder ?? (i + 1) * 10,
    }))
    const nextActive = !enabled && loadDoc.activeStudioModId === modId ? null : loadDoc.activeStudioModId
    await this.writeLoadOrderAtomic({ formatVersion: 1, activeStudioModId: nextActive, entries: nextEntries })
    return this.listMods()
  }

  async reorderMods(orderedIds: readonly string[]): Promise<readonly ActiveModDescriptor[]> {
    const mods = await this.listMods()
    const loadDoc = await this.readLoadOrder()
    const rank = new Map<string, number>()
    orderedIds.forEach((id, idx) => rank.set(id, (idx + 1) * 10))
    let tail = (orderedIds.length + 1) * 10
    const nextEntries: ModLoadOrderEntry[] = mods.map(m => ({
      id: m.id,
      enabled: m.enabled,
      loadOrder: rank.get(m.id) ?? tail++,
    }))
    await this.writeLoadOrderAtomic({
      formatVersion: 1,
      activeStudioModId: loadDoc.activeStudioModId,
      entries: nextEntries,
    })
    return this.listMods()
  }

  async deleteMod(modId: string): Promise<readonly ActiveModDescriptor[]> {
    const mods = await this.listMods()
    const target = mods.find(m => m.id === modId)
    if (!target) throw new Error(`Mod "${modId}" not found`)
    const resolvedTarget = path.resolve(target.sourcePath)
    const rel = path.relative(this.modsRoot, resolvedTarget)
    if (!rel || rel === '.' || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      throw new Error(`Refused to delete path outside modsRoot: ${target.sourcePath}`)
    }
    const stat = await fs.promises.lstat(resolvedTarget)
    if (stat.isSymbolicLink()) {
      throw new Error(`Refused to delete symlink inside modsRoot: ${target.sourcePath}`)
    }
    if (stat.isDirectory()) {
      await fs.promises.rm(resolvedTarget, { recursive: true, force: true })
    } else {
      await fs.promises.rm(resolvedTarget, { force: true })
    }
    const loadDoc = await this.readLoadOrder()
    const nextEntries = loadDoc.entries.filter(e => e.id !== modId)
    const nextActive = loadDoc.activeStudioModId === modId ? null : loadDoc.activeStudioModId
    await this.writeLoadOrderAtomic({
      formatVersion: 1,
      activeStudioModId: nextActive,
      entries: nextEntries,
    })
    return this.listMods()
  }

  /**
   * Ensures a default writable Studio workspace exists when the creator enters
   * WorldEd Studio with zero existing writable mods, so base `dataPath` is never mutated.
   */
  async ensureWritableStudioMod(): Promise<ActiveModDescriptor> {
    const mods = await this.listMods()
    const loadDoc = await this.readLoadOrder()
    if (loadDoc.activeStudioModId) {
      const active = mods.find(m => m.id === loadDoc.activeStudioModId && m.writable)
      if (active) return active
    }
    const firstWritable = mods.find(m => m.writable)
    if (firstWritable) {
      await this.setActiveStudioMod(firstWritable.id)
      return { ...firstWritable, enabled: true }
    }
    return this.createMod({
      id: 'studio-workspace',
      name: 'Studio Workspace',
      author: 'Local Creator',
      description: 'Default local WorldEd Studio mod workspace',
    })
  }

  /**
   * Validates protocol compatibility, dependencies, conflicts, and topological
   * load order across enabled mods (+ optional base manifest), returning the
   * exact `ModOverlaySpec[]` stack and isolated save profile directory.
   */
  async resolveActiveStack(
    protocolVersion: number = AUTHORITY_PROTOCOL_VERSION,
    options?: { readonly forceIsolatedSaveProfile?: boolean },
  ): Promise<ResolvedModStack> {
    const mods = await this.listMods()
    const loadDoc = await this.readLoadOrder()
    const enabled = mods.filter(m => m.enabled)
    const baseManifest = this.baseManifestSupplier ? await this.baseManifestSupplier().catch(() => null) : null

    if (enabled.length === 0 && !options?.forceIsolatedSaveProfile) {
      const baseHash = baseManifest
        ? resolveModuleLoadOrder([baseManifest], protocolVersion).manifestHash
        : sha256Hex('vanilla')
      return {
        activeStudioModId: null,
        activeStudioModDir: null,
        overlays: [],
        descriptors: [],
        manifestHash: baseHash,
        isMapOnlyStack: true,
        isolatedProfileDir: null,
      }
    }

    const manifestsToResolve: ModuleManifest[] = []
    if (baseManifest && !enabled.some(d => d.id === baseManifest.id)) {
      manifestsToResolve.push(baseManifest)
    }
    const descriptorById = new Map<string, ActiveModDescriptor>()

    for (const desc of enabled) {
      descriptorById.set(desc.id, desc)
      let manifest: ModuleManifest
      if (desc.kind === 'dir') {
        const raw = JSON.parse(await fs.promises.readFile(path.join(desc.sourcePath, 'module.json'), 'utf8')) as Record<
          string,
          unknown
        >
        manifest = parseModuleManifest({ ...raw, loadOrder: desc.loadOrder })
      } else {
        const reader = OamodArchiveReader.openSync(desc.sourcePath)
        try {
          const bytes = reader.readBytesSync('module.json')
          const raw = JSON.parse(bytes.toString('utf8')) as Record<string, unknown>
          manifest = parseModuleManifest({ ...raw, loadOrder: desc.loadOrder })
        } finally {
          reader.close()
        }
      }
      manifestsToResolve.push(manifest)
    }

    let orderedDescriptors: ActiveModDescriptor[] = enabled
    let compositeHash: string
    if (manifestsToResolve.length > 0) {
      const resolved = resolveModuleLoadOrder(manifestsToResolve, protocolVersion)
      orderedDescriptors = resolved.ordered.filter(m => descriptorById.has(m.id)).map(m => descriptorById.get(m.id)!)
      const contentSalt = orderedDescriptors.map(d => `${d.id}@${d.semver}:${d.contentHash}`).join('|')
      compositeHash = sha256Hex(`${resolved.manifestHash}|${contentSalt}`)
    } else {
      compositeHash = sha256Hex('studio-empty')
    }

    const activeStudio =
      (loadDoc.activeStudioModId
        ? orderedDescriptors.find(d => d.id === loadDoc.activeStudioModId && d.writable)
        : undefined) ?? null

    // If an active writable Studio mod is selected, ensure it sits at the top of the overlay stack
    const overlays: ModOverlaySpec[] = orderedDescriptors
      .filter(d => !activeStudio || d.id !== activeStudio.id)
      .map(d => ({
        id: d.id,
        kind: d.kind,
        path: d.sourcePath,
        writable: d.writable,
      }))
    if (activeStudio) {
      overlays.push({
        id: activeStudio.id,
        kind: 'dir',
        path: activeStudio.sourcePath,
        writable: true,
      })
    }

    const profileSlug = compositeHash.slice(0, 16)
    const isolatedProfileDir = path.join(this.profilesRoot, profileSlug)
    await fs.promises.mkdir(isolatedProfileDir, { recursive: true })

    return {
      activeStudioModId: activeStudio?.id ?? null,
      activeStudioModDir: activeStudio?.sourcePath ?? null,
      overlays,
      descriptors: orderedDescriptors,
      manifestHash: compositeHash,
      isMapOnlyStack: orderedDescriptors.every(d => d.isMapOnly),
      isolatedProfileDir,
    }
  }
}
