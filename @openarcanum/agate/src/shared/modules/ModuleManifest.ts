// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'

export const MODULE_MANIFEST_FORMAT = 'openarcanum-module' as const
export const MODULE_MANIFEST_VERSION = 1 as const

export type ModuleContentProfile = 'owned' | 'shrouded-hills-reference-1074-v1' | 'arcanum-1074-full-v1'

export type ModuleRulesProfile = 'owned-workshop-v1' | 'source-native-unified-v1'

export interface ModuleDependency {
  readonly id: string
  readonly semverRange: string
}

export interface ModuleManifest {
  readonly format: typeof MODULE_MANIFEST_FORMAT
  readonly version: typeof MODULE_MANIFEST_VERSION
  readonly id: string
  readonly name: string
  readonly semver: string
  readonly engineProtocol: readonly [number, number]
  readonly contentProfile: ModuleContentProfile
  readonly rulesProfile: ModuleRulesProfile
  readonly entryMapId: string
  readonly maps: readonly string[]
  readonly dependencies: readonly ModuleDependency[]
  readonly conflicts: readonly string[]
  readonly loadOrder: number
  readonly scriptManifest: string | null
  readonly assetsRoot: string | null
  readonly retailCatalog: string | null
  readonly author?: string
  readonly description?: string
  readonly tags?: readonly string[]
  readonly isMapOnly?: boolean
}

export interface ModOverlaySpec {
  readonly id: string
  readonly kind: 'dir' | 'oamod'
  readonly path: string
  readonly writable?: boolean
}

export interface ActiveModDescriptor {
  readonly id: string
  readonly name: string
  readonly semver: string
  readonly author: string
  readonly description: string
  readonly tags: readonly string[]
  readonly kind: 'dir' | 'oamod'
  readonly sourcePath: string
  readonly writable: boolean
  readonly enabled: boolean
  readonly loadOrder: number
  readonly isMapOnly: boolean
  readonly contentHash: string
  readonly maps: readonly string[]
  readonly entryMapId: string
  readonly dependencies: readonly ModuleDependency[]
  readonly conflicts: readonly string[]
}

export interface ResolvedModuleSet {
  readonly ordered: readonly ModuleManifest[]
  readonly manifestHash: string
  readonly contentProfile: ModuleContentProfile
  readonly rulesProfile: ModuleRulesProfile
  readonly entryMapId: string
}

const MODULE_ID_RE = /^[a-z0-9][a-z0-9._:-]{1,63}$/
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/
const RANGE_RE = /^(\^|~|>=|=)?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/
const CONTROL_CHARS = /[\x00-\x1f\x7f]/
const SAFE_REL_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\x00-\x1f\x7f\\]{1,256}$/
const CONTENT_PROFILES = new Set<string>(['owned', 'shrouded-hills-reference-1074-v1', 'arcanum-1074-full-v1'])
const RULES_PROFILES = new Set<string>(['owned-workshop-v1', 'source-native-unified-v1'])

const ALLOWED_KEYS = new Set([
  'format',
  'version',
  'id',
  'name',
  'semver',
  'engineProtocol',
  'contentProfile',
  'rulesProfile',
  'entryMapId',
  'maps',
  'dependencies',
  'conflicts',
  'loadOrder',
  'scriptManifest',
  'assetsRoot',
  'retailCatalog',
  'author',
  'description',
  'tags',
  'isMapOnly',
])

function fail(code: string, message: string): never {
  throw Object.assign(new Error(`Module manifest: ${message}`), { code })
}

export function parseSemver(version: string): readonly [number, number, number, string] {
  const match = SEMVER_RE.exec(version)
  if (!match) fail('INVALID_MODULE_MANIFEST', `invalid semver "${version}"`)
  return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] ?? '']
}

function compareSemver(
  a: readonly [number, number, number, string],
  b: readonly [number, number, number, string],
): number {
  if (a[0] !== b[0]) return a[0] - b[0]
  if (a[1] !== b[1]) return a[1] - b[1]
  if (a[2] !== b[2]) return a[2] - b[2]
  if (a[3] === b[3]) return 0
  if (a[3] === '') return 1
  if (b[3] === '') return -1
  return a[3].localeCompare(b[3])
}

export function satisfiesSemverRange(version: string, range: string): boolean {
  const parsed = parseSemver(version)
  const match = RANGE_RE.exec(range)
  if (!match) fail('INVALID_MODULE_MANIFEST', `invalid semverRange "${range}"`)
  const op = match[1] ?? '='
  const target: readonly [number, number, number, string] = [
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    match[5] ?? '',
  ]
  const cmp = compareSemver(parsed, target)
  if (op === '=') return cmp === 0
  if (op === '>=') return cmp >= 0
  if (op === '^') {
    if (cmp < 0) return false
    if (target[0] > 0) return parsed[0] === target[0]
    if (target[1] > 0) return parsed[0] === 0 && parsed[1] === target[1]
    return parsed[0] === 0 && parsed[1] === 0 && parsed[2] === target[2]
  }
  // '~'
  return cmp >= 0 && parsed[0] === target[0] && parsed[1] === target[1]
}

export function parseModuleManifest(raw: unknown): ModuleManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    fail('INVALID_MODULE_MANIFEST', 'manifest must be a plain object')
  }
  const obj = raw as Record<string, unknown>
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) fail('INVALID_MODULE_MANIFEST', `unexpected field "${key}"`)
  }
  if (obj.format !== MODULE_MANIFEST_FORMAT || obj.version !== MODULE_MANIFEST_VERSION) {
    fail('INVALID_MODULE_MANIFEST', `expected format "${MODULE_MANIFEST_FORMAT}" v${MODULE_MANIFEST_VERSION}`)
  }
  if (typeof obj.id !== 'string' || !MODULE_ID_RE.test(obj.id)) {
    fail('INVALID_MODULE_MANIFEST', 'invalid module id')
  }
  if (
    typeof obj.name !== 'string' ||
    obj.name.trim().length < 1 ||
    obj.name.length > 100 ||
    CONTROL_CHARS.test(obj.name)
  ) {
    fail('INVALID_MODULE_MANIFEST', 'invalid module name')
  }
  if (typeof obj.semver !== 'string') fail('INVALID_MODULE_MANIFEST', 'semver must be a string')
  parseSemver(obj.semver)

  let engineProtocol: readonly [number, number]
  if (typeof obj.engineProtocol === 'number' && Number.isSafeInteger(obj.engineProtocol) && obj.engineProtocol >= 1) {
    engineProtocol = Object.freeze([obj.engineProtocol, obj.engineProtocol] as const)
  } else if (
    Array.isArray(obj.engineProtocol) &&
    obj.engineProtocol.length === 2 &&
    obj.engineProtocol.every(v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 1) &&
    (obj.engineProtocol[0] as number) <= (obj.engineProtocol[1] as number)
  ) {
    engineProtocol = Object.freeze([obj.engineProtocol[0] as number, obj.engineProtocol[1] as number] as const)
  } else {
    fail('INVALID_MODULE_MANIFEST', 'engineProtocol must be a positive integer or [min, max] pair')
  }

  if (typeof obj.contentProfile !== 'string' || !CONTENT_PROFILES.has(obj.contentProfile)) {
    fail('INVALID_MODULE_MANIFEST', 'unsupported contentProfile')
  }
  if (typeof obj.rulesProfile !== 'string' || !RULES_PROFILES.has(obj.rulesProfile)) {
    fail('INVALID_MODULE_MANIFEST', 'unsupported rulesProfile')
  }
  if (
    typeof obj.entryMapId !== 'string' ||
    obj.entryMapId.trim().length < 1 ||
    obj.entryMapId.length > 128 ||
    CONTROL_CHARS.test(obj.entryMapId)
  ) {
    fail('INVALID_MODULE_MANIFEST', 'invalid entryMapId')
  }
  if (!Array.isArray(obj.maps) || obj.maps.length < 1 || obj.maps.length > 512) {
    fail('INVALID_MODULE_MANIFEST', 'maps must contain 1..512 map names')
  }
  const mapSet = new Set<string>()
  const maps: string[] = []
  for (const mapName of obj.maps) {
    if (
      typeof mapName !== 'string' ||
      mapName.trim().length < 1 ||
      mapName.length > 128 ||
      CONTROL_CHARS.test(mapName) ||
      mapSet.has(mapName)
    ) {
      fail('INVALID_MODULE_MANIFEST', `invalid or duplicate map "${String(mapName)}"`)
    }
    mapSet.add(mapName)
    maps.push(mapName)
  }
  if (!mapSet.has(obj.entryMapId)) {
    fail('INVALID_MODULE_MANIFEST', 'entryMapId must be listed in maps')
  }

  const dependencies: ModuleDependency[] = []
  const depSeen = new Set<string>()
  if (obj.dependencies !== undefined) {
    if (!Array.isArray(obj.dependencies) || obj.dependencies.length > 64) {
      fail('INVALID_MODULE_MANIFEST', 'dependencies must be an array of at most 64 entries')
    }
    for (const dep of obj.dependencies) {
      if (!dep || typeof dep !== 'object' || Array.isArray(dep))
        fail('INVALID_MODULE_MANIFEST', 'invalid dependency entry')
      const depObj = dep as Record<string, unknown>
      if (
        typeof depObj.id !== 'string' ||
        !MODULE_ID_RE.test(depObj.id) ||
        depObj.id === obj.id ||
        depSeen.has(depObj.id)
      ) {
        fail('INVALID_MODULE_MANIFEST', `invalid or duplicate dependency id "${String(depObj.id)}"`)
      }
      if (typeof depObj.semverRange !== 'string' || !RANGE_RE.test(depObj.semverRange)) {
        fail('INVALID_MODULE_MANIFEST', `invalid dependency semverRange "${String(depObj.semverRange)}"`)
      }
      depSeen.add(depObj.id)
      dependencies.push(Object.freeze({ id: depObj.id, semverRange: depObj.semverRange }))
    }
  }

  const conflicts: string[] = []
  const conflictSeen = new Set<string>()
  if (obj.conflicts !== undefined) {
    if (!Array.isArray(obj.conflicts) || obj.conflicts.length > 64) {
      fail('INVALID_MODULE_MANIFEST', 'conflicts must be an array of at most 64 module IDs')
    }
    for (const c of obj.conflicts) {
      if (typeof c !== 'string' || !MODULE_ID_RE.test(c) || c === obj.id || conflictSeen.has(c)) {
        fail('INVALID_MODULE_MANIFEST', `invalid conflict id "${String(c)}"`)
      }
      conflictSeen.add(c)
      conflicts.push(c)
    }
  }

  const loadOrder = obj.loadOrder ?? 0
  if (typeof loadOrder !== 'number' || !Number.isSafeInteger(loadOrder) || loadOrder < -10000 || loadOrder > 10000) {
    fail('INVALID_MODULE_MANIFEST', 'loadOrder must be an integer between -10000 and 10000')
  }

  const readOptPath = (field: string): string | null => {
    const val = obj[field]
    if (val === undefined || val === null) return null
    if (typeof val !== 'string' || !SAFE_REL_PATH.test(val)) {
      fail('INVALID_MODULE_MANIFEST', `invalid relative path in ${field}`)
    }
    return val
  }

  const author =
    obj.author === undefined
      ? undefined
      : typeof obj.author === 'string' && obj.author.length <= 120 && !CONTROL_CHARS.test(obj.author)
        ? obj.author.trim()
        : fail('INVALID_MODULE_MANIFEST', 'invalid author')

  const description =
    obj.description === undefined
      ? undefined
      : typeof obj.description === 'string' &&
          obj.description.length <= 2000 &&
          !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(obj.description)
        ? obj.description.trim()
        : fail('INVALID_MODULE_MANIFEST', 'invalid description')

  let tags: readonly string[] | undefined
  if (obj.tags !== undefined) {
    if (!Array.isArray(obj.tags) || obj.tags.length > 32) {
      fail('INVALID_MODULE_MANIFEST', 'tags must be an array of at most 32 strings')
    }
    const cleanTags: string[] = []
    for (const tag of obj.tags) {
      if (typeof tag !== 'string' || !tag.trim() || tag.length > 48 || CONTROL_CHARS.test(tag)) {
        fail('INVALID_MODULE_MANIFEST', `invalid tag "${String(tag)}"`)
      }
      cleanTags.push(tag.trim())
    }
    tags = Object.freeze(cleanTags)
  }

  let isMapOnly: boolean | undefined
  if (obj.isMapOnly !== undefined) {
    if (typeof obj.isMapOnly !== 'boolean') fail('INVALID_MODULE_MANIFEST', 'isMapOnly must be a boolean')
    isMapOnly = obj.isMapOnly
  }

  return Object.freeze({
    format: MODULE_MANIFEST_FORMAT,
    version: MODULE_MANIFEST_VERSION,
    id: obj.id,
    name: obj.name.trim(),
    semver: obj.semver,
    engineProtocol,
    contentProfile: obj.contentProfile as ModuleContentProfile,
    rulesProfile: obj.rulesProfile as ModuleRulesProfile,
    entryMapId: obj.entryMapId,
    maps: Object.freeze(maps),
    dependencies: Object.freeze(dependencies),
    conflicts: Object.freeze(conflicts),
    loadOrder,
    scriptManifest: readOptPath('scriptManifest'),
    assetsRoot: readOptPath('assetsRoot'),
    retailCatalog: readOptPath('retailCatalog'),
    ...(author !== undefined ? { author } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(tags !== undefined ? { tags } : {}),
    ...(isMapOnly !== undefined ? { isMapOnly } : {}),
  })
}

export function computeModuleManifestHash(ordered: readonly ModuleManifest[]): string {
  const canonical = ordered.map(m => ({
    format: m.format,
    version: m.version,
    id: m.id,
    semver: m.semver,
    engineProtocol: m.engineProtocol,
    contentProfile: m.contentProfile,
    rulesProfile: m.rulesProfile,
    entryMapId: m.entryMapId,
    maps: m.maps,
    dependencies: m.dependencies,
    conflicts: m.conflicts,
    loadOrder: m.loadOrder,
    scriptManifest: m.scriptManifest,
    assetsRoot: m.assetsRoot,
    retailCatalog: m.retailCatalog,
  }))
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex')
}

/**
 * Validates protocol compatibility, dependencies, conflicts, and cycles, then
 * produces a deterministic topological load order independent of filesystem
 * listing order. Computes the exact composite manifestHash for handshake checks.
 */
export function resolveModuleLoadOrder(
  manifests: readonly ModuleManifest[],
  protocolVersion: number,
): ResolvedModuleSet {
  if (!manifests.length) fail('EMPTY_MODULE_SET', 'at least one module manifest is required')
  const byId = new Map<string, ModuleManifest>()
  for (const m of manifests) {
    if (byId.has(m.id)) fail('DUPLICATE_MODULE', `duplicate module id "${m.id}"`)
    if (protocolVersion < m.engineProtocol[0] || protocolVersion > m.engineProtocol[1]) {
      fail(
        'INCOMPATIBLE_ENGINE_PROTOCOL',
        `module "${m.id}" requires protocol ${m.engineProtocol[0]}..${m.engineProtocol[1]} (current ${protocolVersion})`,
      )
    }
    byId.set(m.id, m)
  }

  for (const m of manifests) {
    for (const conflictId of m.conflicts) {
      if (byId.has(conflictId)) {
        fail('MODULE_CONFLICT', `module "${m.id}" conflicts with "${conflictId}"`)
      }
    }
    for (const dep of m.dependencies) {
      const target = byId.get(dep.id)
      if (!target)
        fail('MISSING_DEPENDENCY', `module "${m.id}" requires missing dependency "${dep.id}" (${dep.semverRange})`)
      if (!satisfiesSemverRange(target.semver, dep.semverRange)) {
        fail(
          'DEPENDENCY_VERSION_MISMATCH',
          `module "${m.id}" requires "${dep.id}" ${dep.semverRange}, found ${target.semver}`,
        )
      }
    }
  }

  // Kahn's topological sort with deterministic (loadOrder, id) priority queue.
  const inDegree = new Map<string, number>()
  const dependents = new Map<string, string[]>()
  for (const m of manifests) {
    inDegree.set(m.id, m.dependencies.length)
    for (const dep of m.dependencies) {
      const list = dependents.get(dep.id) ?? []
      list.push(m.id)
      dependents.set(dep.id, list)
    }
  }
  const ready: ModuleManifest[] = manifests.filter(m => (inDegree.get(m.id) ?? 0) === 0)
  const sortReady = () => ready.sort((a, b) => a.loadOrder - b.loadOrder || a.id.localeCompare(b.id))
  sortReady()

  const ordered: ModuleManifest[] = []
  while (ready.length) {
    const current = ready.shift()!
    ordered.push(current)
    for (const nextId of dependents.get(current.id) ?? []) {
      const remaining = (inDegree.get(nextId) ?? 1) - 1
      inDegree.set(nextId, remaining)
      if (remaining === 0) {
        ready.push(byId.get(nextId)!)
        sortReady()
      }
    }
  }

  if (ordered.length !== manifests.length) {
    fail('DEPENDENCY_CYCLE', 'circular module dependency detected')
  }

  const base = ordered[0]!
  return Object.freeze({
    ordered: Object.freeze(ordered),
    manifestHash: computeModuleManifestHash(ordered),
    contentProfile: base.contentProfile,
    rulesProfile: base.rulesProfile,
    entryMapId: base.entryMapId,
  })
}
