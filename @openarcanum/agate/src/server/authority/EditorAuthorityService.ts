// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import nodeModule from 'node:module'
import { performance } from 'node:perf_hooks'
import Location from '../../shared/Location'
import Sector from '../../shared/map/Sector'
import { applySparseOverridePatch } from '../../shared/modules/DatabaseOverrideMerger'
import type {
  StudioAuthorityReply,
  StudioAuthorityRequest,
  StudioScriptDiagnostic,
  StudioSimMode,
  StudioStatusSnapshot,
} from '../../shared/editor/StudioProtocol'
import type { AuthorityServer } from './AuthorityServer'
import { ModuleScriptHost } from './ModuleScriptHost'

export interface AuthoredStudioEntityRecord {
  readonly entityId: string
  readonly subType: string
  readonly prototypeId: number
  readonly mapId: string
  tile: [number, number]
  offset: [number, number]
  rotation: number
  doc: Record<string, unknown>
}

interface StudioBaselineSnapshot {
  readonly savedAt: string
  readonly mapId: string
  readonly checkpointDoc: unknown | null
  readonly authoredEntities: Map<string, AuthoredStudioEntityRecord>
  readonly deletedStockIds: Set<string>
}

interface StudioMutableSector {
  tiles?: Array<Array<Record<string, unknown> | null | undefined> | undefined>
  roofs?: unknown[]
  lights?: Record<string, unknown>[]
  entities?: Map<string, unknown>
  flatBufferView?: unknown
}

interface StudioMutableMap {
  id?: string
  sectors?: {
    get?: (...args: unknown[]) => StudioMutableSector | null | undefined
    values?: () => Iterable<StudioMutableSector>
    sectorsInGrid?: StudioMutableSector[]
  }
  loadedSectors?: Map<string, StudioMutableSector>
  entityManager?: {
    entities?: Map<string, Record<string, unknown>>
  }
}

function lookupMutableSector(
  map: StudioMutableMap | null | undefined,
  sx: number,
  sy: number,
): StudioMutableSector | null {
  if (!map) return null
  if (map.loadedSectors?.has(Sector.makeId(sx, sy))) {
    return map.loadedSectors.get(Sector.makeId(sx, sy)) ?? null
  }
  const getter = map.sectors?.get
  if (typeof getter === 'function') {
    if (getter.length >= 2) {
      return (getter.call(map.sectors, sx, sy) as StudioMutableSector | null | undefined) ?? null
    }
    return (
      (getter.call(map.sectors, Sector.makeId(sx, sy)) as StudioMutableSector | null | undefined) ??
      (getter.call(map.sectors, sx, sy) as StudioMutableSector | null | undefined) ??
      null
    )
  }
  return null
}

function iterateMutableSectors(map: StudioMutableMap | null | undefined): Iterable<StudioMutableSector> {
  if (!map) return []
  if (map.loadedSectors) return map.loadedSectors.values()
  if (Array.isArray(map.sectors?.sectorsInGrid)) return map.sectors!.sectorsInGrid
  if (typeof map.sectors?.values === 'function') return map.sectors.values()
  return []
}

function isLoopbackHost(bindHost: string | undefined): boolean {
  if (!bindHost) return true
  const norm = bindHost
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
  return norm === '127.0.0.1' || norm === 'localhost' || norm === '::1'
}

function makeEntityUuid(): string {
  return crypto.randomUUID().toUpperCase()
}

function compileCheckTypeScript(
  scriptId: string,
  tsSource: string,
): {
  readonly diagnostics: readonly StudioScriptDiagnostic[]
  readonly entryPoints: readonly number[]
} {
  const diagnostics: StudioScriptDiagnostic[] = []
  const entryPoints: number[] = []
  try {
    const strip = (
      nodeModule as unknown as {
        stripTypeScriptTypes?: (code: string, opts?: { mode?: 'strip' | 'transform' }) => string
      }
    ).stripTypeScriptTypes
    const stripped = typeof strip === 'function' ? strip(tsSource, { mode: 'transform' }) : tsSource
    const cjs = stripped
      .replace(/^\s*import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm, (_m, names: string, spec: string) => {
        const destructured = names
          .split(',')
          .map(s => s.trim())
          .filter(Boolean)
          .map(s => s.replace(/\s+as\s+/g, ': '))
          .join(', ')
        return `const { ${destructured} } = require(${JSON.stringify(spec)});`
      })
      .replace(
        /^\s*import\s+([A-Za-z_$][A-Za-z0-9_$]*)\s+from\s*['"]([^'"]+)['"]\s*;?/gm,
        (_m, name: string, spec: string) => `const ${name} = require(${JSON.stringify(spec)});`,
      )
      .replace(/^\s*export\s+default\s+/gm, 'module.exports.default = ')
      .replace(/^\s*export\s+(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/gm, '$1 $2 = exports.$2 =')
      .replace(/^\s*export\s+function\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm, 'exports.$1 = function $1')

    const exportsObj: Record<string, unknown> = {}
    const moduleObj: { exports: Record<string, unknown> } = { exports: exportsObj }
    const proxySym = new Proxy<Record<string, number>>({}, { get: (_t, p) => (typeof p === 'string' ? 0 : 0) })
    const customRequire = (spec: string): unknown => {
      if (spec === '@openarcanum/agate/script-api') {
        return {
          defineScript: (d: unknown) => d,
          flow: {
            jump: (target: unknown) => ({ kind: 'jump', target }),
            runDefault: () => ({ kind: 'run-default' }),
            skipDefault: () => ({ kind: 'skip-default' }),
            yield: () => ({ kind: 'yield' }),
          },
        }
      }
      if (spec.includes('SharedSymbolCatalog')) {
        return { symbols: { flags: proxySym, variables: proxySym } }
      }
      throw new Error(
        `Unsupported script import "${spec}" (only @openarcanum/agate/script-api & SharedSymbolCatalog are allowed)`,
      )
    }
    const fn = new Function('require', 'exports', 'module', cjs)
    fn(customRequire, exportsObj, moduleObj)
    const def = (moduleObj.exports.default ?? moduleObj.exports) as {
      entryPoints?: Record<string, unknown>
    } | null
    if (!def || typeof def !== 'object' || !def.entryPoints || typeof def.entryPoints !== 'object') {
      diagnostics.push({
        severity: 'error',
        message: `Script "${scriptId}" must export a defineScript({ id, name, entryPoints }) object.`,
        line: 1,
      })
    } else {
      for (const k of Object.keys(def.entryPoints)) {
        const num = Number(k)
        if (Number.isInteger(num)) entryPoints.push(num)
      }
      entryPoints.sort((a, b) => a - b)
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const lineMatch = msg.match(/:(\d+)(?::(\d+))?/)
    diagnostics.push({
      severity: 'error',
      message: msg,
      line: lineMatch ? Number(lineMatch[1]) : undefined,
      column: lineMatch && lineMatch[2] ? Number(lineMatch[2]) : undefined,
    })
  }
  return { diagnostics, entryPoints }
}

/**
 * Loopback-only authoritative Studio service attached to `AuthorityServer`.
 * Executes live entity, component, sector tile/roof/blocker, navigation, database,
 * TypeScript script, and dialogue mutations, plus `<50 ms` Playtest -> Reset restoration.
 */
export class EditorAuthorityService {
  private readonly server: AuthorityServer
  private simMode: StudioSimMode = 'paused'
  private commandCounter = 900_000
  private baseline: StudioBaselineSnapshot | null = null
  private readonly authoredEntities = new Map<string, AuthoredStudioEntityRecord>()
  private readonly deletedStockEntityIds = new Set<string>()
  private readonly liveDialogueOverrides = new Map<string, Record<string, unknown>>()
  private readonly liveDbOverrides = new Map<string, Record<string, unknown>>()
  private readonly liveMapSettings = new Map<string, Record<string, unknown>>()
  private scriptHost: ModuleScriptHost | null = null

  constructor(server: AuthorityServer) {
    const bindHost = server.hostPolicy?.bindHost ?? server.options?.host ?? '127.0.0.1'
    if (!isLoopbackHost(bindHost)) {
      throw new Error(`EditorAuthorityService refuses non-loopback bind host "${bindHost}"`)
    }
    this.server = server
  }

  private nextCmdId(): number {
    return ++this.commandCounter
  }

  private async awaitFrameBoundary(): Promise<void> {
    while (this.server._p_cooperativeFrame?.busy) {
      await this.server._p_cooperativeFrame.whenIdle()
    }
  }

  getStatusSnapshot(): StudioStatusSnapshot {
    return {
      studioMode: true,
      simMode: this.server.paused ? 'paused' : this.simMode === 'playtest' ? 'playtest' : 'paused',
      paused: Boolean(this.server.paused),
      mapId: this.server.map?.id ?? this.server.mapId ?? 'Untitled',
      hasBaseline: this.baseline !== null,
      baselineSavedAt: this.baseline?.savedAt ?? null,
      authoredEntityCount: this.authoredEntities.size,
      revision: this.server.revision ?? 0,
    }
  }

  async handleRequest(request: StudioAuthorityRequest): Promise<StudioAuthorityReply> {
    if (this.server.stopped) {
      return { ok: false, code: 'SERVER_STOPPED', error: 'Authority server has stopped' }
    }
    await this.awaitFrameBoundary()

    try {
      switch (request.type) {
        case 'studio:get-status':
          return { ok: true, status: this.getStatusSnapshot() }

        case 'studio:set-sim-mode':
          return await this.setSimMode(request.mode)

        case 'studio:snapshot-baseline':
          return await this.snapshotBaseline()

        case 'studio:reset-baseline':
          return await this.resetBaseline()

        case 'studio:switch-map':
          return await this.switchMap(request.mapId, request.location)

        case 'studio:set-mod-overlays': {
          const overlayDirs = request.overlays.filter(o => o.kind === 'dir').map(o => `${o.path}/scripts/src`)
          const overlayOamods = request.overlays.filter(o => o.kind === 'oamod').map(o => o.path)
          this.scriptHost = new ModuleScriptHost({ looseDirs: overlayDirs, oamodPaths: overlayOamods })
          return { ok: true, status: this.getStatusSnapshot() }
        }

        case 'editor:inspect-entity':
          return this.inspectEntity(request.entityId)

        case 'editor:spawn-entity':
          return this.spawnEntity(request)

        case 'editor:transform-entities':
          return this.transformEntities(request.moves)

        case 'editor:update-entity-components':
          return this.updateEntityComponents(request.entityId, request.patch)

        case 'editor:delete-entities':
          return this.deleteEntities(request.entityIds)

        case 'editor:patch-sector':
          return this.patchSector(request)

        case 'editor:update-navigation':
          return this.updateNavigation(request)

        case 'editor:apply-db-override':
          return this.applyDbOverride(request.domain, request.recordKey, request.patch)

        case 'editor:reload-script':
          return this.reloadScript(request.scriptId, request.tsSource, request.dryRun)

        case 'editor:reload-dialogue':
          this.liveDialogueOverrides.set(request.dialogueId, structuredClone(request.doc))
          return { ok: true, status: this.getStatusSnapshot() }

        case 'editor:update-map-settings':
          return this.updateLiveMapSettings(request.mapId, request.settings)

        default:
          return { ok: false, code: 'UNKNOWN_STUDIO_REQUEST', error: 'Unsupported Studio authority request' }
      }
    } catch (err) {
      return {
        ok: false,
        code: 'STUDIO_MUTATION_ERROR',
        error: err instanceof Error ? err.message : String(err),
        status: this.getStatusSnapshot(),
      }
    }
  }

  getLiveMapSettings(mapId: string): Record<string, unknown> | undefined {
    const found = this.liveMapSettings.get(mapId)
    return found ? structuredClone(found) : undefined
  }

  private updateLiveMapSettings(mapId: unknown, rawSettings: unknown): StudioAuthorityReply {
    if (
      typeof mapId !== 'string' ||
      mapId.trim().length < 1 ||
      mapId.length > 128 ||
      mapId.includes('..') ||
      /[\x00-\x1f\x7f]/.test(mapId)
    ) {
      return { ok: false, code: 'INVALID_MAP_ID', error: 'Invalid mapId for editor:update-map-settings' }
    }
    const cleanMapId = mapId.trim()
    if (!rawSettings || typeof rawSettings !== 'object' || Array.isArray(rawSettings)) {
      return { ok: false, code: 'INVALID_MAP_SETTINGS', error: 'settings must be a plain object' }
    }
    if (!this.liveMapSettings.has(cleanMapId) && this.liveMapSettings.size >= 128) {
      return { ok: false, code: 'MAP_SETTINGS_CAP_EXCEEDED', error: 'Exceeded 128 live map settings entries' }
    }
    const s = rawSettings as Record<string, unknown>
    const clampByte = (v: unknown, def: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(255, Math.round(v))) : def
    const parseRgb = (v: unknown, def: readonly [number, number, number]): [number, number, number] =>
      Array.isArray(v) && v.length >= 3
        ? [clampByte(v[0], def[0]), clampByte(v[1], def[1]), clampByte(v[2], def[2])]
        : [def[0], def[1], def[2]]
    const validPhases = new Set(['dawn', 'day', 'dusk', 'night', 'dungeon'])
    const validWeather = new Set(['clear', 'overcast', 'rain', 'storm', 'fog'])
    const startLoc = Array.isArray(s.startLocation) ? s.startLocation : [0, 0]
    const cleanDisplayName =
      typeof s.displayName === 'string' && s.displayName.trim().length > 0 && !/[\x00-\x1f\x7f]/.test(s.displayName)
        ? s.displayName.trim().slice(0, 128)
        : cleanMapId
    const cleanAreaId =
      typeof s.areaId === 'number' && Number.isFinite(s.areaId) ? Math.max(0, Math.min(99999, Math.trunc(s.areaId))) : 0
    const validated: Record<string, unknown> = {
      displayName: cleanDisplayName,
      areaId: cleanAreaId,
      startLocation: [
        Math.max(0, Math.min(65535, Math.trunc(Number(startLoc[0]) || 0))),
        Math.max(0, Math.min(65535, Math.trunc(Number(startLoc[1]) || 0))),
      ],
      outdoorAmbientRgb: parseRgb(s.outdoorAmbientRgb, [255, 255, 255]),
      indoorAmbientRgb: parseRgb(s.indoorAmbientRgb, [200, 192, 180]),
      dayPhase: typeof s.dayPhase === 'string' && validPhases.has(s.dayPhase) ? s.dayPhase : 'day',
      weather: typeof s.weather === 'string' && validWeather.has(s.weather) ? s.weather : 'clear',
      torchLightPreview: Boolean(s.torchLightPreview),
      dayNightCycle: s.dayNightCycle === undefined ? true : Boolean(s.dayNightCycle),
    }
    this.liveMapSettings.set(cleanMapId, validated)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private async setSimMode(mode: StudioSimMode): Promise<StudioAuthorityReply> {
    if (mode === 'paused') {
      if (!this.server.paused) {
        await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
      }
      this.simMode = 'paused'
      return { ok: true, status: this.getStatusSnapshot() }
    }

    if (mode === 'step') {
      if (this.server.paused) {
        await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'resume' } as never)
      }
      const nextNow = Math.max(performance.now(), (this.server.scriptTickAt ?? 0) + (this.server.options.tickMs ?? 50))
      await this.server.advanceSimulationAsync(nextNow)
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
      this.simMode = 'paused'
      return { ok: true, status: this.getStatusSnapshot() }
    }

    // Playtest mode: ensure we have an authored baseline before unpausing!
    if (!this.baseline) {
      await this.snapshotBaseline()
    }
    if (this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'resume' } as never)
    }
    this.simMode = 'playtest'
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private async snapshotBaseline(): Promise<StudioAuthorityReply> {
    if (!this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
    }
    let checkpointDoc: unknown | null = null
    try {
      const serverWithCkpt = this.server as unknown as { createCheckpoint?: () => unknown }
      if (typeof serverWithCkpt.createCheckpoint === 'function') {
        checkpointDoc = structuredClone(serverWithCkpt.createCheckpoint())
      }
    } catch {
      checkpointDoc = null
    }
    const clonedEntities = new Map<string, AuthoredStudioEntityRecord>()
    for (const [k, v] of this.authoredEntities) {
      clonedEntities.set(k, {
        ...v,
        tile: [v.tile[0], v.tile[1]],
        offset: [v.offset[0], v.offset[1]],
        doc: structuredClone(v.doc),
      })
    }
    this.baseline = {
      savedAt: new Date().toISOString(),
      mapId: this.server.map?.id ?? this.server.mapId,
      checkpointDoc,
      authoredEntities: clonedEntities,
      deletedStockIds: new Set(this.deletedStockEntityIds),
    }
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private async resetBaseline(): Promise<StudioAuthorityReply> {
    const t0 = performance.now()
    if (!this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
    }
    this.simMode = 'paused'
    if (!this.baseline) {
      return { ok: true, resetDurationMs: 0, status: this.getStatusSnapshot() }
    }

    const serverWithCkpt = this.server as unknown as {
      validateCheckpoint?: (doc: unknown) => unknown
      applyCheckpoint?: (candidate: unknown) => void
    }
    if (
      this.baseline.checkpointDoc &&
      typeof serverWithCkpt.validateCheckpoint === 'function' &&
      typeof serverWithCkpt.applyCheckpoint === 'function'
    ) {
      const candidate = serverWithCkpt.validateCheckpoint(this.baseline.checkpointDoc)
      serverWithCkpt.applyCheckpoint(candidate)
    }

    this.authoredEntities.clear()
    for (const [k, v] of this.baseline.authoredEntities) {
      const copy: AuthoredStudioEntityRecord = {
        ...v,
        tile: [v.tile[0], v.tile[1]],
        offset: [v.offset[0], v.offset[1]],
        doc: structuredClone(v.doc),
      }
      this.authoredEntities.set(k, copy)
      this.syncAuthoredEntityIntoWorld(copy)
    }
    this.deletedStockEntityIds.clear()
    for (const id of this.baseline.deletedStockIds) {
      this.deletedStockEntityIds.add(id)
      this.removeEntityFromWorld(id)
    }

    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    const resetDurationMs = Math.round((performance.now() - t0) * 100) / 100
    return { ok: true, resetDurationMs, status: this.getStatusSnapshot() }
  }

  private async switchMap(mapId: string, location?: readonly [number, number]): Promise<StudioAuthorityReply> {
    const trimmed = mapId.trim()
    if (!trimmed) return { ok: false, code: 'INVALID_MAP_ID', error: 'Map ID cannot be empty' }
    const existing = this.server.maps?.get(trimmed)
    if (existing) {
      this.server.map = existing
      this.server.mapId = trimmed
      this.server.mapEpoch = (this.server.mapEpoch ?? 1) + 1
      if (location) {
        const actorStore = this.server.actorStates as unknown as {
          ensureActor?: (id: string) => { location?: [number, number] }
        }
        const actor = actorStore?.ensureActor?.('player-1')
        if (actor && Array.isArray(actor.location)) {
          actor.location = [location[0], location[1]]
        }
      }
      this.baseline = null
      this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
      this.server.publish(true)
      return { ok: true, status: this.getStatusSnapshot() }
    }
    return {
      ok: false,
      code: 'MAP_NOT_PRELOADED',
      error: `Map "${trimmed}" is not currently mounted in this authority session`,
      status: this.getStatusSnapshot(),
    }
  }

  private inspectEntity(entityId: string): StudioAuthorityReply {
    const authored = this.authoredEntities.get(entityId)
    if (authored) {
      return {
        ok: true,
        entity: {
          entityId: authored.entityId,
          subType: authored.subType,
          prototypeId: authored.prototypeId,
          mapId: authored.mapId,
          tile: [authored.tile[0], authored.tile[1]],
          offset: [authored.offset[0], authored.offset[1]],
          rotation: authored.rotation,
          doc: structuredClone(authored.doc),
        },
        status: this.getStatusSnapshot(),
      }
    }

    const live = this.server.map?.entityManager?.entities?.get(entityId) as
      | {
          id: string
          instanceData?: Record<string, unknown>
          base?: {
            type?: string
            prototype?: number
            location?: { x: number; y: number }
            offset?: { x: number; y: number }
            rotation?: number
            flags?: { toArray?: () => string[] } | Iterable<string>
          }
        }
      | undefined
    if (!live) {
      return { ok: false, code: 'ENTITY_NOT_FOUND', error: `Entity "${entityId}" not found on active map` }
    }

    const tx = live.base?.location?.x ?? 0
    const ty = live.base?.location?.y ?? 0
    const ox = live.base?.offset?.x ?? 0
    const oy = live.base?.offset?.y ?? 0
    const rot = live.base?.rotation ?? 0
    const subType = String(live.base?.type ?? 'Scenery')
    const protoId = Number(live.base?.prototype ?? 0)
    const flags =
      live.base?.flags && typeof (live.base.flags as { toArray?: () => string[] }).toArray === 'function'
        ? (live.base.flags as { toArray: () => string[] }).toArray()
        : Array.isArray(live.base?.flags)
          ? [...(live.base.flags as string[])]
          : []
    const doc = live.instanceData
      ? structuredClone(live.instanceData)
      : {
          Base: {
            id: entityId,
            type: subType,
            prototype: protoId,
            location: [tx, ty],
            offset: [ox, oy],
            rotation: rot,
            flags,
          },
        }
    return {
      ok: true,
      entity: {
        entityId,
        subType,
        prototypeId: protoId,
        mapId: this.server.map?.id ?? this.server.mapId,
        tile: [tx, ty],
        offset: [ox, oy],
        rotation: rot,
        doc,
      },
      status: this.getStatusSnapshot(),
    }
  }

  private syncAuthoredEntityIntoWorld(record: AuthoredStudioEntityRecord): void {
    const rawMap = this.server.map as unknown as StudioMutableMap | undefined
    if (!rawMap || (rawMap.id ?? this.server.mapId) !== record.mapId) return
    const [tx, ty] = record.tile
    const sx = Math.floor(tx / Sector.Width)
    const sy = Math.floor(ty / Sector.Height)
    const sec = lookupMutableSector(rawMap, sx, sy)
    const entityMap = rawMap.entityManager?.entities
    const existing = entityMap?.get(record.entityId) as
      | {
          instanceData?: Record<string, unknown>
          base?: {
            location?: { x: number; y: number }
            offset?: { x: number; y: number }
            rotation?: number
          }
        }
      | undefined
    if (existing?.base?.location) {
      const oldSx = Math.floor(existing.base.location.x / Sector.Width)
      const oldSy = Math.floor(existing.base.location.y / Sector.Height)
      if (oldSx !== sx || oldSy !== sy) {
        lookupMutableSector(rawMap, oldSx, oldSy)?.entities?.delete(record.entityId)
      }
      existing.base.location.x = tx
      existing.base.location.y = ty
      if (existing.base.offset) {
        existing.base.offset.x = record.offset[0]
        existing.base.offset.y = record.offset[1]
      }
      existing.base.rotation = record.rotation
      existing.instanceData = structuredClone(record.doc)
      sec?.entities?.set(record.entityId, existing)
      return
    }

    const synthetic: Record<string, unknown> = {
      id: record.entityId,
      map: this.server.map,
      ground: true,
      groundInitialLocation: [tx, ty] as [number, number],
      instanceData: structuredClone(record.doc),
      base: {
        id: record.entityId,
        type: record.subType,
        prototype: record.prototypeId,
        location: new Location(tx, ty),
        offset: { x: record.offset[0], y: record.offset[1] },
        rotation: record.rotation,
        flags: new Set<string>(
          Array.isArray((record.doc.Base as { flags?: unknown } | undefined)?.flags)
            ? ((record.doc.Base as { flags: string[] }).flags ?? [])
            : [],
        ),
      },
    }
    if (entityMap && typeof entityMap.set === 'function') {
      entityMap.set(record.entityId, synthetic)
    }
    sec?.entities?.set(record.entityId, synthetic)
  }

  private removeEntityFromWorld(entityId: string): void {
    const rawMap = this.server.map as unknown as StudioMutableMap | undefined
    if (!rawMap) return
    const entityMap = rawMap.entityManager?.entities
    const existing = entityMap?.get(entityId) as { base?: { location?: { x: number; y: number } } } | undefined
    if (existing?.base?.location) {
      const sx = Math.floor(existing.base.location.x / Sector.Width)
      const sy = Math.floor(existing.base.location.y / Sector.Height)
      lookupMutableSector(rawMap, sx, sy)?.entities?.delete(entityId)
    }
    for (const sec of iterateMutableSectors(rawMap)) {
      sec.entities?.delete(entityId)
    }
    if (entityMap && typeof entityMap.delete === 'function') {
      entityMap.delete(entityId)
    }
  }

  private spawnEntity(
    req: Extract<StudioAuthorityRequest, { readonly type: 'editor:spawn-entity' }>,
  ): StudioAuthorityReply {
    const entityId = req.entityId?.trim() || makeEntityUuid()
    const tx = Math.max(0, Math.floor(req.tile[0]))
    const ty = Math.max(0, Math.floor(req.tile[1]))
    const ox = Math.trunc(req.offset?.[0] ?? 0)
    const oy = Math.trunc(req.offset?.[1] ?? 0)
    const rotation = ((Math.trunc(req.rotation ?? 0) % 8) + 8) % 8
    const mapId = this.server.map?.id ?? this.server.mapId
    const baseDoc: Record<string, unknown> = req.doc
      ? structuredClone(req.doc)
      : {
          Base: {
            id: entityId,
            type: req.subType,
            prototype: req.prototypeId,
            location: [tx, ty],
            offset: [ox, oy],
            rotation,
            flags: [],
          },
        }
    if (!baseDoc.Base || typeof baseDoc.Base !== 'object') baseDoc.Base = {}
    Object.assign(baseDoc.Base as Record<string, unknown>, {
      id: entityId,
      type: req.subType,
      prototype: req.prototypeId,
      location: [tx, ty],
      offset: [ox, oy],
      rotation,
    })

    const record: AuthoredStudioEntityRecord = {
      entityId,
      subType: req.subType,
      prototypeId: req.prototypeId,
      mapId,
      tile: [tx, ty],
      offset: [ox, oy],
      rotation,
      doc: baseDoc,
    }
    this.authoredEntities.set(entityId, record)
    this.deletedStockEntityIds.delete(entityId)
    this.syncAuthoredEntityIntoWorld(record)
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)

    return {
      ok: true,
      entity: {
        entityId,
        subType: record.subType,
        prototypeId: record.prototypeId,
        mapId,
        tile: [tx, ty],
        offset: [ox, oy],
        rotation,
        doc: structuredClone(baseDoc),
      },
      status: this.getStatusSnapshot(),
    }
  }

  private transformEntities(
    moves: StudioAuthorityRequest extends never
      ? never
      : readonly {
          entityId: string
          tile: readonly [number, number]
          offset?: readonly [number, number]
          rotation?: number
        }[],
  ): StudioAuthorityReply {
    for (const move of moves) {
      const tx = Math.max(0, Math.floor(move.tile[0]))
      const ty = Math.max(0, Math.floor(move.tile[1]))
      let rec = this.authoredEntities.get(move.entityId)
      if (!rec) {
        const inspected = this.inspectEntity(move.entityId)
        if (!inspected.ok || !inspected.entity) continue
        rec = {
          entityId: inspected.entity.entityId,
          subType: inspected.entity.subType,
          prototypeId: inspected.entity.prototypeId,
          mapId: inspected.entity.mapId,
          tile: [inspected.entity.tile[0], inspected.entity.tile[1]],
          offset: [inspected.entity.offset[0], inspected.entity.offset[1]],
          rotation: inspected.entity.rotation,
          doc: structuredClone(inspected.entity.doc),
        }
        this.authoredEntities.set(rec.entityId, rec)
      }
      rec.tile = [tx, ty]
      if (move.offset) rec.offset = [Math.trunc(move.offset[0]), Math.trunc(move.offset[1])]
      if (move.rotation !== undefined) rec.rotation = ((Math.trunc(move.rotation) % 8) + 8) % 8
      if (!rec.doc.Base || typeof rec.doc.Base !== 'object') rec.doc.Base = {}
      Object.assign(rec.doc.Base as Record<string, unknown>, {
        location: [rec.tile[0], rec.tile[1]],
        offset: [rec.offset[0], rec.offset[1]],
        rotation: rec.rotation,
      })
      this.syncAuthoredEntityIntoWorld(rec)
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private updateEntityComponents(entityId: string, patch: Record<string, unknown>): StudioAuthorityReply {
    let rec = this.authoredEntities.get(entityId)
    if (!rec) {
      const inspected = this.inspectEntity(entityId)
      if (!inspected.ok || !inspected.entity) {
        return { ok: false, code: 'ENTITY_NOT_FOUND', error: `Entity "${entityId}" not found` }
      }
      rec = {
        entityId: inspected.entity.entityId,
        subType: inspected.entity.subType,
        prototypeId: inspected.entity.prototypeId,
        mapId: inspected.entity.mapId,
        tile: [inspected.entity.tile[0], inspected.entity.tile[1]],
        offset: [inspected.entity.offset[0], inspected.entity.offset[1]],
        rotation: inspected.entity.rotation,
        doc: structuredClone(inspected.entity.doc),
      }
      this.authoredEntities.set(entityId, rec)
    }
    const merged = applySparseOverridePatch(rec.doc, patch) ?? rec.doc
    rec.doc = merged
    const base = merged.Base as
      | { location?: [number, number]; offset?: [number, number]; rotation?: number }
      | undefined
    if (Array.isArray(base?.location) && base.location.length >= 2) {
      rec.tile = [Math.max(0, Math.floor(Number(base.location[0]))), Math.max(0, Math.floor(Number(base.location[1])))]
    }
    if (Array.isArray(base?.offset) && base.offset.length >= 2) {
      rec.offset = [Math.trunc(Number(base.offset[0])), Math.trunc(Number(base.offset[1]))]
    }
    if (typeof base?.rotation === 'number') {
      rec.rotation = ((Math.trunc(base.rotation) % 8) + 8) % 8
    }
    this.syncAuthoredEntityIntoWorld(rec)
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return this.inspectEntity(entityId)
  }

  private deleteEntities(entityIds: readonly string[]): StudioAuthorityReply {
    for (const id of entityIds) {
      if (!this.authoredEntities.delete(id)) {
        this.deletedStockEntityIds.add(id)
      }
      this.removeEntityFromWorld(id)
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private patchSector(
    req: Extract<StudioAuthorityRequest, { readonly type: 'editor:patch-sector' }>,
  ): StudioAuthorityReply {
    const map = (this.server.maps?.get(req.mapId) ??
      (this.server.map?.id === req.mapId ? this.server.map : null)) as unknown as StudioMutableMap | null
    const sec = lookupMutableSector(map, req.sectorX, req.sectorY)
    if (sec) {
      if (req.tiles && sec.tiles) {
        for (const tp of req.tiles) {
          if (tp.ly >= 0 && tp.ly < Sector.Height && tp.lx >= 0 && tp.lx < Sector.Width) {
            sec.tiles[tp.ly] ??= []
            sec.tiles[tp.ly]![tp.lx] = { ...sec.tiles[tp.ly]?.[tp.lx], ...tp.tile }
          }
        }
        // Invalidate precomputed FlatBuffer walkability view so server pathfinding observes new blockers immediately
        sec.flatBufferView = null
      }
      if (req.roofs) {
        const roofGrid = (
          Array.isArray(sec.roofs) ? sec.roofs : Array.from({ length: 16 }, () => Array(16).fill(null))
        ) as unknown[][]
        for (const rp of req.roofs) {
          if (rp.ry >= 0 && rp.ry < 16 && rp.rx >= 0 && rp.rx < 16) {
            roofGrid[rp.ry] ??= Array(16).fill(null)
            roofGrid[rp.ry]![rp.rx] = rp.roof ? { ...rp.roof } : null
          }
        }
        sec.roofs = roofGrid
      }
      if (req.lights) {
        sec.lights = req.lights.map(l => ({ ...l }))
      }
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private updateNavigation(
    req: Extract<StudioAuthorityRequest, { readonly type: 'editor:update-navigation' }>,
  ): StudioAuthorityReply {
    if (req.waypoints) {
      const { entityId, points } = req.waypoints
      this.updateEntityComponents(entityId, {
        Npc: {
          waypoints: points.map(pt => [Math.max(0, Math.floor(pt[0])), Math.max(0, Math.floor(pt[1]))]),
        },
      })
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private applyDbOverride(
    domain: string,
    recordKey: string,
    patch: Record<string, unknown> | null,
  ): StudioAuthorityReply {
    const compositeKey = `${domain}:${recordKey}`
    if (patch === null) {
      this.liveDbOverrides.delete(compositeKey)
    } else {
      this.liveDbOverrides.set(compositeKey, structuredClone(patch))
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private reloadScript(scriptId: string, tsSource: string, dryRun = false): StudioAuthorityReply {
    const { diagnostics, entryPoints } = compileCheckTypeScript(scriptId, tsSource)
    const hasError = diagnostics.some(d => d.severity === 'error')
    if (hasError) {
      return {
        ok: false,
        code: 'SCRIPT_COMPILE_ERROR',
        error: diagnostics[0]?.message ?? 'Script failed validation',
        scriptDiagnostics: diagnostics,
        entryPoints,
        status: this.getStatusSnapshot(),
      }
    }
    if (!dryRun && this.scriptHost) {
      // Force mtime/size reload on next execution by resolving after disk write
      try {
        this.scriptHost.resolveScript(scriptId)
      } catch {
        /* script may be brand-new in memory before save */
      }
    }
    return {
      ok: true,
      scriptDiagnostics: diagnostics,
      entryPoints,
      status: this.getStatusSnapshot(),
    }
  }
}
