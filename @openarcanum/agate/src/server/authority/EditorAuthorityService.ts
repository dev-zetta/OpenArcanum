// SPDX-License-Identifier: GPL-3.0-or-later
import crypto from 'node:crypto'
import nodeModule from 'node:module'
import { performance } from 'node:perf_hooks'
import Location from '../../shared/Location'
import Sector from '../../shared/map/Sector'
import {
  buildMergedAiPacketCatalog,
  evaluateWorldClockPhase,
  explainNpcAiDecision,
  probeAStarAndLineOfSight,
  type ArcanumAiPacketRecord,
  type ProbeTileState,
} from '../../shared/editor/AiPacketCatalog'
import {
  SPARSE_OVERRIDE_DOMAINS,
  applySparseOverridePatch,
  type SparseOverrideDomain,
} from '../../shared/modules/DatabaseOverrideMerger'
import {
  setActiveExtendedRules,
  type ExtendedModdableSparseOverlays,
} from '../../shared/editor/ExtendedModdableRulesCatalog'
import {
  getActiveModdableRules,
  setActiveModdableRules,
  type ModdableRulesSparseOverlays,
} from '../../shared/editor/QuestEncounterCatalog'
import type {
  StudioAuthorityReply,
  StudioAuthorityRequest,
  StudioLiveActorTelemetry,
  StudioQuestStateTransitionReport,
  StudioScriptDiagnostic,
  StudioSimMode,
  StudioStatusSnapshot,
  StudioWorldClockState,
} from '../../shared/editor/StudioProtocol'
import type { AuthorityServer } from './AuthorityServer'
import { ModuleScriptHost } from './ModuleScriptHost'
import { StudioDvrRingBuffer } from './StudioDvrRingBuffer'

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
  private readonly liveAiPacketOverrides = new Map<number, Record<string, unknown>>()
  private readonly provokedEntityIds = new Set<string>()
  private readonly previousActorHp = new Map<string, number>()
  private readonly previousActorFleeing = new Set<string>()
  private readonly liveMapSettings = new Map<string, Record<string, unknown>>()
  private readonly studioQuestStates = new Map<number, number>()
  private readonly dvr = new StudioDvrRingBuffer()
  private dvrCaptureTimer: ReturnType<typeof setInterval> | null = null
  private studioClock: { day: number; hour: number; minute: number; timeScale: number } = {
    day: 1,
    hour: 12,
    minute: 0,
    timeScale: 1,
  }
  private hasClockOverride = false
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

  dispose(): void {
    this.stopDvrAutoCapture()
    this.dvr.clear()
  }

  getDvrBuffer(): StudioDvrRingBuffer {
    return this.dvr
  }

  getWorldClockState(): StudioWorldClockState {
    let day = this.studioClock.day
    let hour = this.studioClock.hour
    let minute = this.studioClock.minute
    if (!this.hasClockOverride) {
      const cal = (
        this.server as unknown as {
          calendar?: { hour?: () => number; snapshot?: () => { days?: number; milliseconds?: number } }
        }
      ).calendar
      if (cal && typeof cal.hour === 'function') {
        try {
          hour = cal.hour()
          const snap = cal.snapshot?.()
          if (snap && typeof snap.days === 'number') day = snap.days + 1
          if (snap && typeof snap.milliseconds === 'number') {
            minute = Math.floor((snap.milliseconds % 3_600_000) / 60_000)
          }
        } catch {
          // Keep default studioClock on uninitialized test fixtures
        }
      }
    }
    const phaseInfo = evaluateWorldClockPhase(hour, minute)
    return {
      day,
      hour: ((Math.trunc(hour) % 24) + 24) % 24,
      minute: Math.max(0, Math.min(59, Math.trunc(minute))),
      timeScale: this.studioClock.timeScale,
      clockLabel: phaseInfo.clockLabel,
      phase: phaseInfo.phase,
      shopsOpen: phaseInfo.shopsOpen,
      lightFactor: phaseInfo.lightFactor,
      outdoorAmbientRgb: phaseInfo.outdoorAmbientRgb,
      indoorAmbientRgb: phaseInfo.indoorAmbientRgb,
    }
  }

  getStatusSnapshot(): StudioStatusSnapshot {
    const activeSim: StudioSimMode = this.server.paused
      ? 'paused'
      : this.simMode === 'live-docked'
        ? 'live-docked'
        : this.simMode === 'playtest'
          ? 'playtest'
          : 'paused'
    return {
      studioMode: true,
      simMode: activeSim,
      paused: Boolean(this.server.paused),
      mapId: this.server.map?.id ?? this.server.mapId ?? 'Untitled',
      hasBaseline: this.baseline !== null,
      baselineSavedAt: this.baseline?.savedAt ?? null,
      authoredEntityCount: this.authoredEntities.size,
      revision: this.server.revision ?? 0,
      worldClock: this.getWorldClockState(),
      dvrKeyframeCount: this.dvr.length,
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

        case 'studio:poll-live-telemetry':
          return this.pollLiveTelemetry(request)

        case 'studio:set-world-clock':
          return this.setWorldClock(request)

        case 'studio:get-timeline':
          return {
            ok: true,
            timeline: this.dvr.getSummary(),
            worldClock: this.getWorldClockState(),
            status: this.getStatusSnapshot(),
          }

        case 'studio:scrub-timeline':
          return await this.scrubTimeline(request.frameIndex)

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

        case 'editor:tune-ai-packet':
          return this.tuneAiPacket(request.packetId, request.patch)

        case 'editor:ai-sandbox':
          return this.runAiSandboxAction(request)

        case 'editor:probe-path-los':
          return this.probePathAndLos(request.from, request.to, request.canOpenDoors ?? true)

        case 'editor:reload-script':
          return this.reloadScript(request.scriptId, request.tsSource, request.dryRun)

        case 'editor:reload-dialogue':
          return this.reloadDialogue(request.dialogueId, request.doc)

        case 'editor:update-map-settings':
          return this.updateLiveMapSettings(request.mapId, request.settings)

        case 'editor:reload-moddable-rules':
          return this.reloadModdableRules(request.sparseOverrides)

        case 'editor:set-quest-state':
          return this.setStudioQuestState(request.questId, request.state, request.heroLevel, request.forceRedeem)

        case 'editor:spawn-encounter-preview':
          return this.spawnEncounterPreview(request.encounterId, request.tile, request.provoke ?? true)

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

  private clockMinuteCarry = 0

  private reloadDialogue(dialogueId: unknown, doc: unknown): StudioAuthorityReply {
    if (
      typeof dialogueId !== 'string' ||
      !dialogueId.trim() ||
      dialogueId.length > 128 ||
      dialogueId.includes('..') ||
      /[\x00-\x1f\x7f/\\]/.test(dialogueId)
    ) {
      return { ok: false, code: 'INVALID_DIALOGUE_ID', error: 'Invalid dialogueId' }
    }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
      return { ok: false, code: 'INVALID_DIALOGUE_DOC', error: 'Dialogue doc must be a plain object' }
    }
    const cleanId = dialogueId.trim()
    if (!this.liveDialogueOverrides.has(cleanId) && this.liveDialogueOverrides.size >= 256) {
      return { ok: false, code: 'DIALOGUE_CAP_EXCEEDED', error: 'Exceeded 256 live dialogue overrides' }
    }
    this.liveDialogueOverrides.set(cleanId, structuredClone(doc as Record<string, unknown>))
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private rebuildAuthorityModdableRulesFromLiveMap(
    externalSparse?: Readonly<Record<string, Readonly<Record<string, Record<string, unknown>>>>>,
  ): number {
    const collectDomain = (domain: SparseOverrideDomain): Map<string, Record<string, unknown>> => {
      const m = new Map<string, Record<string, unknown>>()
      const ext = externalSparse?.[domain]
      if (ext && typeof ext === 'object' && !Array.isArray(ext)) {
        let count = 0
        for (const [k, v] of Object.entries(ext)) {
          if (count >= 2048) break
          const ck = k.replaceAll(':', '__')
          if (ck === '__proto__' || ck === 'constructor' || ck === 'prototype') continue
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            m.set(ck, structuredClone(v))
            count += 1
          }
        }
      }
      const prefix = `${domain}:`
      for (const [compKey, patch] of this.liveDbOverrides.entries()) {
        if (compKey.startsWith(prefix)) {
          const recKey = compKey.slice(prefix.length).replaceAll(':', '__')
          if (recKey === '__proto__' || recKey === 'constructor' || recKey === 'prototype') continue
          m.set(recKey, structuredClone(patch))
        }
      }
      return m
    }
    const sparse: ModdableRulesSparseOverlays = {
      quests: collectDomain('quests'),
      questTemplates: collectDomain('quest-templates'),
      overlandLocations: collectDomain('overland-locations'),
      encounters: collectDomain('encounters'),
      followerMorality: collectDomain('follower-morality'),
    }
    const extSparse: ExtendedModdableSparseOverlays = {
      backgrounds: collectDomain('backgrounds'),
      startingShop: collectDomain('starting-shop'),
      autoSchemes: collectDomain('auto-schemes'),
      trainers: collectDomain('trainers'),
      altars: collectDomain('altars'),
      companions: collectDomain('companions'),
      spells: collectDomain('spells'),
      schematics: collectDomain('schematics'),
      weaponProfiles: collectDomain('weapon-profiles'),
      craftedDevices: collectDomain('crafted-devices'),
      consumables: collectDomain('consumables'),
      transitions: collectDomain('transitions'),
      fastTravel: collectDomain('fast-travel'),
      storyGates: collectDomain('story-gates'),
    }
    setActiveExtendedRules(undefined, extSparse, true)
    return setActiveModdableRules(undefined, sparse, true).versionEpoch
  }

  private reloadModdableRules(
    sparseOverrides?: Readonly<Record<string, Readonly<Record<string, Record<string, unknown>>>>>,
  ): StudioAuthorityReply {
    const epoch = this.rebuildAuthorityModdableRulesFromLiveMap(sparseOverrides)
    return {
      ok: true,
      rulesVersionEpoch: epoch,
      status: this.getStatusSnapshot(),
    }
  }

  private setStudioQuestState(
    questId: number,
    nextRawState: number,
    heroLevel?: number,
    forceRedeem = true,
  ): StudioAuthorityReply {
    if (!Number.isInteger(questId) || questId < 1 || questId > 999999) {
      return { ok: false, code: 'INVALID_QUEST_ID', error: 'questId must be a positive integer' }
    }
    const state = Math.max(0, Math.min(6, Math.trunc(Number(nextRawState) || 0)))
    const prevState = this.studioQuestStates.get(questId) ?? 0
    const prevTerminal = prevState === 4 || prevState === 5 || prevState === 6
    if (!forceRedeem && (prevTerminal || state <= prevState)) {
      return {
        ok: false,
        code: 'QUEST_NON_ADVANCING',
        error: `Quest #${questId} is already at state ${prevState}`,
      }
    }
    this.studioQuestStates.set(questId, state)
    const rules = getActiveModdableRules()
    const meta = rules.questsById[questId]
    const status: StudioQuestStateTransitionReport['status'] =
      state <= 0
        ? 'unknown'
        : state === 1
          ? 'mentioned'
          : state === 2
            ? 'accepted'
            : state === 3
              ? 'achieved'
              : state === 4
                ? 'completed'
                : 'botched'
    const effLevel = meta?.level ?? Math.max(1, Math.min(50, Math.trunc(heroLevel ?? 5)))
    const xpAwarded =
      state === 4
        ? typeof meta?.xpOverride === 'number' && meta.xpOverride >= 0
          ? meta.xpOverride
          : (rules.questXp.xpByLevel[effLevel] ?? 1000)
        : 0
    const alignmentDelta = state === 4 ? (meta?.alignmentDelta ?? 0) : 0
    const beforeAlign = Math.max(-100, Math.min(100, Math.round(this.getPlayerPose()?.alignment ?? 0)))
    const afterAlign = Math.max(-100, Math.min(100, beforeAlign + alignmentDelta))
    const followerWarnings: string[] = []
    if (alignmentDelta !== 0) {
      for (const rule of rules.followerMorality) {
        if (rule.ethos === 'good' && alignmentDelta < 0) {
          if (afterAlign <= rule.departAt) followerWarnings.push(rule.departureLine)
          else if (afterAlign <= rule.warnAt) followerWarnings.push(rule.warningLine)
        } else if (rule.ethos === 'evil' && alignmentDelta > 0) {
          if (afterAlign >= rule.departAt) followerWarnings.push(rule.departureLine)
          else if (afterAlign >= rule.warnAt) followerWarnings.push(rule.warningLine)
        }
      }
    }
    const newspaperHeadline =
      state === 4 ? (meta?.newspaperHeadline ?? null) : status === 'botched' ? (meta?.botchedHeadline ?? null) : null
    const title = meta?.title ?? `Quest #${questId}`
    const clock = this.getWorldClockState()
    this.dvr.recordEvent({
      kind: 'quest',
      label: `Quest #${questId} (${title}) → ${status.toUpperCase()}${xpAwarded > 0 ? ` (+${xpAwarded} XP)` : ''}`,
      clockLabel: clock.clockLabel,
    })
    const report: StudioQuestStateTransitionReport = {
      questId,
      prevState,
      state,
      status,
      title,
      xpAwarded,
      alignmentDelta,
      followerWarnings,
      newspaperHeadline,
    }
    return {
      ok: true,
      questStateReport: report,
      timeline: this.dvr.getSummary(),
      status: this.getStatusSnapshot(),
    }
  }

  private spawnEncounterPreview(
    encounterId: string,
    rawTile?: readonly [number, number],
    provoke = true,
  ): StudioAuthorityReply {
    const cleanId = typeof encounterId === 'string' ? encounterId.trim() : ''
    if (!cleanId) {
      return { ok: false, code: 'INVALID_ENCOUNTER_ID', error: 'encounterId is required' }
    }
    const rules = getActiveModdableRules()
    const enc = rules.encountersById[cleanId]
    if (!enc) {
      return {
        ok: false,
        code: 'ENCOUNTER_NOT_FOUND',
        error: `Overland encounter "${cleanId}" not found in moddable rules registry`,
      }
    }
    const playerPose = this.getPlayerPose()
    const baseTile: readonly [number, number] = rawTile
      ? [Math.max(0, Math.trunc(rawTile[0])), Math.max(0, Math.trunc(rawTile[1]))]
      : playerPose
        ? [playerPose.tile[0] + 3, playerPose.tile[1]]
        : [12, 12]

    const spawnedIds: string[] = []
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [0, 0],
      [1, 1],
      [-1, 1],
      [2, 0],
      [0, 2],
      [-1, -1],
      [2, 2],
      [1, -1],
    ]
    let slotIdx = 0
    for (const member of enc.squad) {
      const count = Math.max(1, Math.min(4, member.countMin))
      for (let i = 0; i < count && spawnedIds.length < 8; i++) {
        const off = offsets[slotIdx % offsets.length]!
        slotIdx += 1
        const tile: readonly [number, number] = [Math.max(0, baseTile[0] + off[0]), Math.max(0, baseTile[1] + off[1])]
        const entId = `ENC-${enc.id.slice(0, 10).toUpperCase()}-${makeEntityUuid().slice(0, 6)}`
        const hp = Math.max(18, member.level * 12)
        this.spawnEntity({
          type: 'editor:spawn-entity',
          entityId: entId,
          subType: 'Npc',
          prototypeId: member.prototypeId,
          tile,
          rotation: 4,
          doc: {
            Base: {
              id: entId,
              type: 'Npc',
              prototype: member.prototypeId,
              location: [tile[0], tile[1]],
              offset: [0, 0],
              rotation: 4,
              health: { points: hp, damage: 0 },
              flags: [],
            },
            Critter: {
              level: member.level,
              fatigue: { points: 45, damage: 0 },
              attributes: { st: 9, cn: 9, dx: 9, be: 8, in: 8, wp: 8, pe: 10, ch: 7 },
              alignment: -20,
              flags: [],
            },
            Npc: {
              aiPacket: member.aiPacketId,
              faction: 0,
              reactionBase: provoke ? 5 : 45,
              standpointDay: [tile[0], tile[1]],
              standpointNight: [tile[0], tile[1]],
              waypoints: [],
            },
          },
        })
        if (provoke) this.provokedEntityIds.add(entId)
        spawnedIds.push(entId)
      }
    }
    const clock = this.getWorldClockState()
    this.dvr.recordEvent({
      kind: 'combat',
      label: `Spawned encounter "${enc.title}" (${spawnedIds.length} units) at (${baseTile[0]}, ${baseTile[1]})`,
      tile: baseTile,
      clockLabel: clock.clockLabel,
    })
    return {
      ok: true,
      spawnedEncounterEntityIds: spawnedIds,
      liveActors: this.collectLiveActors(baseTile, 40),
      timeline: this.dvr.getSummary(),
      status: this.getStatusSnapshot(),
    }
  }

  private startDvrAutoCapture(): void {
    if (this.dvrCaptureTimer) return
    this.captureDvrTick()
    this.dvrCaptureTimer = setInterval(() => {
      try {
        if (this.server.stopped || this.server.paused) return
        if (this.simMode !== 'live-docked' && this.simMode !== 'playtest') return
        if (this.studioClock.timeScale > 0 && this.hasClockOverride) {
          this.clockMinuteCarry += this.studioClock.timeScale / 60
          const wholeMinutes = Math.floor(this.clockMinuteCarry)
          if (wholeMinutes >= 1) {
            this.clockMinuteCarry -= wholeMinutes
            const totalMin = this.studioClock.hour * 60 + this.studioClock.minute + wholeMinutes
            const extraDays = Math.floor(totalMin / 1440)
            const rem = ((totalMin % 1440) + 1440) % 1440
            this.studioClock = {
              ...this.studioClock,
              day: this.studioClock.day + extraDays,
              hour: Math.floor(rem / 60),
              minute: rem % 60,
            }
          }
        }
        this.captureDvrTick()
      } catch {
        /* guard periodic DVR timer against unexpected world state serialization errors */
      }
    }, 1000)
    this.dvrCaptureTimer.unref?.()
  }

  private stopDvrAutoCapture(): void {
    if (this.dvrCaptureTimer) {
      clearInterval(this.dvrCaptureTimer)
      this.dvrCaptureTimer = null
    }
  }

  captureDvrTick(nowMs = Date.now()): void {
    let checkpointDoc: unknown | null = null
    try {
      const serverWithCkpt = this.server as unknown as { createCheckpoint?: () => unknown }
      if (typeof serverWithCkpt.createCheckpoint === 'function') {
        checkpointDoc = serverWithCkpt.createCheckpoint()
      }
    } catch {
      checkpointDoc = null
    }
    const worldClock = this.getWorldClockState()
    this.dvr.captureKeyframe({
      nowMs,
      worldClock,
      revision: this.server.revision ?? 0,
      checkpointDoc,
      authoredEntities: this.authoredEntities,
      deletedStockIds: this.deletedStockEntityIds,
      hostileIds: this.provokedEntityIds,
    })

    // Detect discrete AI/combat events across active actors for DVR event pins
    const actors = this.collectLiveActors(undefined, 48)
    for (const actor of actors) {
      const prevHp = this.previousActorHp.get(actor.entityId)
      if (prevHp !== undefined && actor.hp < prevHp) {
        this.dvr.recordEvent({
          kind: 'combat',
          actorId: actor.entityId,
          label: `${actor.label} took ${prevHp - actor.hp} dmg (${actor.hp}/${actor.maxHp} HP)`,
          clockLabel: worldClock.clockLabel,
          tile: actor.tile,
          nowMs,
        })
      }
      this.previousActorHp.set(actor.entityId, actor.hp)

      const isFleeing = actor.aiIntent.startsWith('Fleeing')
      if (isFleeing && !this.previousActorFleeing.has(actor.entityId)) {
        this.previousActorFleeing.add(actor.entityId)
        this.dvr.recordEvent({
          kind: 'flee',
          actorId: actor.entityId,
          label: `${actor.label} began fleeing`,
          clockLabel: worldClock.clockLabel,
          tile: actor.tile,
          nowMs,
        })
      } else if (!isFleeing) {
        this.previousActorFleeing.delete(actor.entityId)
      }
    }
  }

  private async setSimMode(mode: StudioSimMode): Promise<StudioAuthorityReply> {
    if (mode === 'paused') {
      this.stopDvrAutoCapture()
      if (!this.server.paused) {
        await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
      }
      this.simMode = 'paused'
      return { ok: true, status: this.getStatusSnapshot() }
    }

    if (mode === 'step') {
      this.stopDvrAutoCapture()
      if (!this.baseline) {
        await this.snapshotBaseline()
      }
      if (this.server.paused) {
        await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'resume' } as never)
      }
      const nextNow = Math.max(performance.now(), (this.server.scriptTickAt ?? 0) + (this.server.options.tickMs ?? 50))
      await this.server.advanceSimulationAsync(nextNow)
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
      this.simMode = 'paused'
      this.captureDvrTick()
      return { ok: true, timeline: this.dvr.getSummary(), status: this.getStatusSnapshot() }
    }

    // Both 'live-docked' and 'playtest' snapshot the authored baseline first and capture 1 Hz DVR frames!
    if (!this.baseline) {
      await this.snapshotBaseline()
    }
    if (this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'resume' } as never)
    }
    this.simMode = mode === 'live-docked' ? 'live-docked' : 'playtest'
    this.startDvrAutoCapture()
    return { ok: true, timeline: this.dvr.getSummary(), status: this.getStatusSnapshot() }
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
    this.stopDvrAutoCapture()
    if (!this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
    }
    this.simMode = 'paused'
    this.provokedEntityIds.clear()
    this.previousActorFleeing.clear()
    this.previousActorHp.clear()
    this.dvr.clear()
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
    this.studioQuestStates.clear()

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
      this.provokedEntityIds.clear()
      this.previousActorHp.clear()
      this.previousActorFleeing.clear()
      this.hasClockOverride = false
      this.clockMinuteCarry = 0
      this.dvr.clear()
      this.stopDvrAutoCapture()
      this.dvr.clear()
      this.provokedEntityIds.clear()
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
      this.provokedEntityIds.delete(id)
      this.previousActorHp.delete(id)
      this.previousActorFleeing.delete(id)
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
    if (!SPARSE_OVERRIDE_DOMAINS.includes(domain as SparseOverrideDomain)) {
      return { ok: false, code: 'INVALID_DB_DOMAIN', error: `Unsupported sparse override domain: ${domain}` }
    }
    if (
      typeof recordKey !== 'string' ||
      !recordKey.trim() ||
      recordKey.length > 128 ||
      recordKey.includes('..') ||
      /[\x00-\x1f\x7f\\]/.test(recordKey)
    ) {
      return { ok: false, code: 'INVALID_RECORD_KEY', error: 'Invalid sparse override recordKey' }
    }
    const cleanKey = recordKey.trim().replaceAll(':', '__')
    const compositeKey = `${domain}:${cleanKey}`
    if (patch === null) {
      this.liveDbOverrides.delete(compositeKey)
    } else {
      if (!this.liveDbOverrides.has(compositeKey) && this.liveDbOverrides.size >= 512) {
        return { ok: false, code: 'DB_OVERRIDE_CAP_EXCEEDED', error: 'Exceeded 512 live database overrides' }
      }
      this.liveDbOverrides.set(compositeKey, structuredClone(patch))
    }
    if (domain === 'ai-packets') {
      const pid = Number(cleanKey)
      if (Number.isInteger(pid) && pid >= 0) {
        return this.tuneAiPacket(pid, patch)
      }
    }
    if (
      domain !== 'prototypes' &&
      domain !== 'descriptions' &&
      domain !== 'inven-source' &&
      domain !== 'areas' &&
      domain !== 'sound-schemes' &&
      domain !== 'ai-packets'
    ) {
      this.rebuildAuthorityModdableRulesFromLiveMap()
    }
    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private resolveEffectiveAiPacket(packetId: number): ArcanumAiPacketRecord {
    const catalog = buildMergedAiPacketCatalog(undefined, this.liveAiPacketOverrides)
    return catalog.find(p => p.id === packetId) ?? catalog[0]!
  }

  private getPlayerPose(): { tile: readonly [number, number]; alignment: number } | null {
    const srv = this.server as unknown as {
      actorStates?: { actors?: Map<string, { location?: readonly [number, number]; alignment?: number }> }
    }
    const firstActor = srv.actorStates?.actors?.values().next().value
    if (firstActor && Array.isArray(firstActor.location) && firstActor.location.length >= 2) {
      return {
        tile: [Number(firstActor.location[0]), Number(firstActor.location[1])],
        alignment: typeof firstActor.alignment === 'number' ? firstActor.alignment : 0,
      }
    }
    return null
  }

  private collectLiveActors(centerTile?: readonly [number, number], radiusTiles = 36): StudioLiveActorTelemetry[] {
    const out: StudioLiveActorTelemetry[] = []
    const seen = new Set<string>()
    const clock = this.getWorldClockState()
    const playerPose = this.getPlayerPose()

    const pushActorFromRecord = (
      entityId: string,
      subType: string,
      protoId: number,
      tile: readonly [number, number],
      rotation: number,
      doc: Record<string, unknown> | undefined,
      liveEnt?: Record<string, unknown>,
    ) => {
      if (seen.has(entityId) || this.deletedStockEntityIds.has(entityId)) return
      if (subType !== 'Npc' && subType !== 'Pc' && subType !== 'Critter') return
      if (centerTile) {
        const dist = Math.hypot(tile[0] - centerTile[0], tile[1] - centerTile[1])
        if (dist > radiusTiles) return
      }
      seen.add(entityId)

      const baseObj = (doc?.Base ?? {}) as {
        health?: { points?: number; damage?: number }
      }
      const critterObj = (doc?.Critter ?? {}) as {
        fatigue?: { points?: number; damage?: number }
        attributes?: { pe?: number }
        alignment?: number
      }
      const npcObj = (doc?.Npc ?? {}) as {
        aiPacket?: number
        reactionBase?: number
        standpointDay?: [number, number]
        standpointNight?: [number, number]
        waypoints?: Array<[number, number]>
      }
      const liveBase = (liveEnt?.base ?? {}) as {
        health?: { points?: number; damage?: number }
      }
      const maxHp = Math.max(1, Number(baseObj.health?.points ?? liveBase.health?.points ?? 30))
      const hpDmg = Math.max(0, Number(baseObj.health?.damage ?? liveBase.health?.damage ?? 0))
      const hp = Math.max(0, maxHp - hpDmg)

      const maxFatigue = Math.max(1, Number(critterObj.fatigue?.points ?? 30))
      const fatDmg = Math.max(0, Number(critterObj.fatigue?.damage ?? 0))
      const fatigue = Math.max(0, maxFatigue - fatDmg)

      const perception = Math.max(1, Math.min(20, Number(critterObj.attributes?.pe ?? 8)))
      const reaction = Number(npcObj.reactionBase ?? 50)
      const alignment = Number(critterObj.alignment ?? 0)
      const aiPacketId = Math.max(0, Math.trunc(Number(npcObj.aiPacket ?? 0)))
      const packet = this.resolveEffectiveAiPacket(aiPacketId)
      const hostile = this.provokedEntityIds.has(entityId) || reaction < packet.killOnSightWhenHeroReactionBelow
      const targetDist = playerPose ? Math.hypot(tile[0] - playerPose.tile[0], tile[1] - playerPose.tile[1]) : null
      const waypointCount = Array.isArray(npcObj.waypoints) ? npcObj.waypoints.length : 0

      const explained = explainNpcAiDecision({
        packet,
        hp,
        maxHp,
        perception,
        reaction,
        alignment,
        heroAlignment: playerPose?.alignment ?? 0,
        hostile,
        hour: clock.hour,
        minute: clock.minute,
        tile,
        standpointDay: Array.isArray(npcObj.standpointDay) ? npcObj.standpointDay : null,
        standpointNight: Array.isArray(npcObj.standpointNight) ? npcObj.standpointNight : null,
        waypointCount,
        targetDistanceTiles: targetDist,
      })

      out.push({
        entityId,
        label: `${subType} #${protoId || entityId.slice(0, 6)}`,
        subType,
        prototypeId: protoId,
        tile: [tile[0], tile[1]],
        rotation,
        hp,
        maxHp,
        fatigue,
        maxFatigue,
        perception,
        reaction,
        alignment,
        aiPacketId,
        aiIntent: explained.headlineIntent,
        schedulePhase: explained.schedulePhase,
        targetId: hostile ? 'player-1' : null,
        hostile: explained.kosTriggered,
        ...(Array.isArray(npcObj.standpointDay) && npcObj.standpointDay.length >= 2
          ? { standpointDay: [Number(npcObj.standpointDay[0]), Number(npcObj.standpointDay[1])] }
          : {}),
        ...(Array.isArray(npcObj.standpointNight) && npcObj.standpointNight.length >= 2
          ? { standpointNight: [Number(npcObj.standpointNight[0]), Number(npcObj.standpointNight[1])] }
          : {}),
        waypointCount,
      })
    }

    const activeMapId = this.server.map?.id ?? this.server.mapId
    for (const rec of this.authoredEntities.values()) {
      if (out.length >= 64) break
      if (rec.mapId !== activeMapId) continue
      pushActorFromRecord(rec.entityId, rec.subType, rec.prototypeId, rec.tile, rec.rotation, rec.doc)
    }

    const entityMap = (this.server.map as unknown as StudioMutableMap | undefined)?.entityManager?.entities
    if (entityMap) {
      for (const [id, ent] of entityMap) {
        if (seen.has(id) || out.length >= 64) continue
        const typed = ent as {
          instanceData?: Record<string, unknown>
          base?: { type?: string; prototype?: number; location?: { x: number; y: number }; rotation?: number }
        }
        const subType = String(typed.base?.type ?? '')
        if (subType !== 'Npc' && subType !== 'Pc') continue
        const tx = Math.round(typed.base?.location?.x ?? 0)
        const ty = Math.round(typed.base?.location?.y ?? 0)
        pushActorFromRecord(
          id,
          subType,
          Number(typed.base?.prototype ?? 0),
          [tx, ty],
          Number(typed.base?.rotation ?? 0),
          typed.instanceData,
          ent,
        )
      }
    }
    return out
  }

  private pollLiveTelemetry(
    req: Extract<StudioAuthorityRequest, { readonly type: 'studio:poll-live-telemetry' }>,
  ): StudioAuthorityReply {
    const radius =
      typeof req.radiusTiles === 'number' && Number.isFinite(req.radiusTiles)
        ? Math.max(4, Math.min(96, Math.trunc(req.radiusTiles)))
        : 40
    const liveActors = this.collectLiveActors(req.centerTile, radius)
    const clock = this.getWorldClockState()
    let selectedAiExplanation = null

    if (req.selectedEntityId) {
      let target = liveActors.find(a => a.entityId === req.selectedEntityId)
      if (!target) {
        const authored = this.authoredEntities.get(req.selectedEntityId)
        if (authored) {
          target = this.collectLiveActors(authored.tile, 2).find(a => a.entityId === req.selectedEntityId)
        } else {
          const ent = (this.server.map as unknown as StudioMutableMap | undefined)?.entityManager?.entities?.get(
            req.selectedEntityId,
          ) as { base?: { location?: { x: number; y: number } } } | undefined
          if (ent?.base?.location) {
            target = this.collectLiveActors([Math.round(ent.base.location.x), Math.round(ent.base.location.y)], 2).find(
              a => a.entityId === req.selectedEntityId,
            )
          }
        }
      }
      if (target) {
        const packet = this.resolveEffectiveAiPacket(target.aiPacketId)
        const playerPose = this.getPlayerPose()
        const dist = playerPose
          ? Math.hypot(target.tile[0] - playerPose.tile[0], target.tile[1] - playerPose.tile[1])
          : null
        selectedAiExplanation = explainNpcAiDecision({
          packet,
          hp: target.hp,
          maxHp: target.maxHp,
          perception: target.perception,
          reaction: target.reaction,
          alignment: target.alignment,
          heroAlignment: playerPose?.alignment ?? 0,
          hostile: target.hostile,
          hour: clock.hour,
          minute: clock.minute,
          tile: target.tile,
          standpointDay: target.standpointDay ?? null,
          standpointNight: target.standpointNight ?? null,
          waypointCount: target.waypointCount,
          targetDistanceTiles: dist,
        })
      }
    }

    return {
      ok: true,
      worldClock: clock,
      liveActors,
      selectedAiExplanation,
      timeline: this.dvr.getSummary(req.sinceEventSeq ?? 0),
      status: this.getStatusSnapshot(),
    }
  }

  private setWorldClock(
    req: Extract<StudioAuthorityRequest, { readonly type: 'studio:set-world-clock' }>,
  ): StudioAuthorityReply {
    if (typeof req.hour !== 'number' || !Number.isFinite(req.hour)) {
      return { ok: false, code: 'INVALID_CLOCK_HOUR', error: 'hour must be a finite integer in 0..23' }
    }
    const prevPhase = this.getWorldClockState().phase
    const hour = ((Math.trunc(req.hour) % 24) + 24) % 24
    const minute =
      typeof req.minute === 'number' && Number.isFinite(req.minute)
        ? Math.max(0, Math.min(59, Math.trunc(req.minute)))
        : 0
    const day =
      typeof req.day === 'number' && Number.isFinite(req.day) && req.day >= 1
        ? Math.trunc(req.day)
        : this.studioClock.day
    const timeScale =
      typeof req.timeScale === 'number' && Number.isFinite(req.timeScale)
        ? Math.max(0.25, Math.min(120, req.timeScale))
        : this.studioClock.timeScale

    this.studioClock = { day, hour, minute, timeScale }
    this.hasClockOverride = true
    const worldClock = this.getWorldClockState()
    if (worldClock.phase !== prevPhase && this.dvr.length > 0) {
      this.dvr.recordEvent({
        kind: 'schedule',
        label: `World clock scrubbed to ${worldClock.clockLabel} (${worldClock.phase}, shops ${worldClock.shopsOpen ? 'open' : 'closed'})`,
        clockLabel: worldClock.clockLabel,
      })
    }
    return {
      ok: true,
      worldClock,
      liveActors: this.collectLiveActors(undefined, 48),
      status: this.getStatusSnapshot(),
    }
  }

  private async scrubTimeline(frameIndex: number): Promise<StudioAuthorityReply> {
    const t0 = performance.now()
    const frame = this.dvr.peekKeyframe(frameIndex)
    if (!frame) {
      return {
        ok: false,
        code: 'KEYFRAME_OUT_OF_RANGE',
        error: `DVR keyframe ${frameIndex} is out of range (0..${Math.max(0, this.dvr.length - 1)})`,
      }
    }

    this.stopDvrAutoCapture()
    if (!this.server.paused) {
      await this.server.setPausedAsync({ id: this.nextCmdId(), type: 'pause' } as never)
    }
    this.simMode = 'paused'

    const serverWithCkpt = this.server as unknown as {
      validateCheckpoint?: (doc: unknown) => unknown
      applyCheckpoint?: (candidate: unknown) => void
    }
    if (
      frame.checkpointDoc &&
      typeof serverWithCkpt.validateCheckpoint === 'function' &&
      typeof serverWithCkpt.applyCheckpoint === 'function'
    ) {
      const candidate = serverWithCkpt.validateCheckpoint(frame.checkpointDoc)
      serverWithCkpt.applyCheckpoint(candidate)
    }
    this.dvr.commitScrubIndex(frameIndex)

    this.authoredEntities.clear()
    for (const [k, v] of frame.authoredEntities) {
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
    for (const id of frame.deletedStockIds) {
      this.deletedStockEntityIds.add(id)
      this.removeEntityFromWorld(id)
    }
    this.provokedEntityIds.clear()
    for (const id of frame.hostileIds) this.provokedEntityIds.add(id)
    this.previousActorHp.clear()
    this.previousActorFleeing.clear()

    this.studioClock = {
      day: frame.worldClock.day,
      hour: frame.worldClock.hour,
      minute: frame.worldClock.minute,
      timeScale: frame.worldClock.timeScale,
    }
    this.hasClockOverride = true
    this.clockMinuteCarry = 0

    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    const resetDurationMs = Math.round((performance.now() - t0) * 100) / 100
    return {
      ok: true,
      resetDurationMs,
      worldClock: this.getWorldClockState(),
      liveActors: this.collectLiveActors(undefined, 48),
      timeline: this.dvr.getSummary(),
      status: this.getStatusSnapshot(),
    }
  }

  private tuneAiPacket(packetId: number, patch: Record<string, unknown> | null): StudioAuthorityReply {
    if (!Number.isInteger(packetId) || packetId < 0 || packetId > 4096) {
      return { ok: false, code: 'INVALID_AI_PACKET_ID', error: 'packetId must be an integer in 0..4096' }
    }
    if (patch === null) {
      this.liveAiPacketOverrides.delete(packetId)
      this.liveDbOverrides.delete(`ai-packets:${packetId}`)
    } else {
      const existing = this.liveAiPacketOverrides.get(packetId) ?? null
      const merged = applySparseOverridePatch(existing, patch)
      if (merged) {
        this.liveAiPacketOverrides.set(packetId, merged)
        this.liveDbOverrides.set(`ai-packets:${packetId}`, structuredClone(merged))
      } else {
        this.liveAiPacketOverrides.delete(packetId)
        this.liveDbOverrides.delete(`ai-packets:${packetId}`)
      }
    }

    const effective = this.resolveEffectiveAiPacket(packetId)
    // Hot-patch D17 door permission map on AuthorityServer when exposed as a mutable Map
    const srvDoors = (this.server as unknown as { aiDoorPermissions?: Map<number, boolean> }).aiDoorPermissions
    if (srvDoors instanceof Map) {
      srvDoors.set(packetId, effective.canOpenDoors)
    }

    this.server.mutationRevision = (this.server.mutationRevision ?? 0) + 1
    this.server.publish(true)
    return { ok: true, status: this.getStatusSnapshot() }
  }

  private runAiSandboxAction(
    req: Extract<StudioAuthorityRequest, { readonly type: 'editor:ai-sandbox' }>,
  ): StudioAuthorityReply {
    const clock = this.getWorldClockState()
    if (req.action === 'spawn-dummy') {
      const playerPose = this.getPlayerPose()
      const tile: readonly [number, number] = req.tile
        ? [Math.max(0, Math.trunc(req.tile[0])), Math.max(0, Math.trunc(req.tile[1]))]
        : playerPose
          ? [playerPose.tile[0] + 2, playerPose.tile[1]]
          : [10, 10]
      const dummyId = `DUMMY-${makeEntityUuid().slice(0, 8)}`
      return this.spawnEntity({
        type: 'editor:spawn-entity',
        entityId: dummyId,
        subType: 'Npc',
        prototypeId: 17087,
        tile,
        rotation: 4,
        doc: {
          Base: {
            id: dummyId,
            type: 'Npc',
            prototype: 17087,
            location: [tile[0], tile[1]],
            offset: [0, 0],
            rotation: 4,
            health: { points: 50, damage: 0 },
            flags: [],
          },
          Critter: {
            level: 3,
            fatigue: { points: 40, damage: 0 },
            attributes: { st: 8, cn: 8, dx: 8, be: 8, in: 8, wp: 8, pe: 9, ch: 8 },
            alignment: 0,
            flags: [],
          },
          Npc: {
            aiPacket: 1,
            faction: 0,
            reactionBase: 50,
            standpointDay: [tile[0], tile[1]],
            standpointNight: [tile[0], tile[1]],
            waypoints: [],
          },
        },
      })
    }

    if (!req.entityId || !req.entityId.trim()) {
      return { ok: false, code: 'MISSING_ENTITY_ID', error: `${req.action} requires entityId` }
    }
    const id = req.entityId.trim()
    if (req.action === 'provoke') {
      this.provokedEntityIds.add(id)
      this.dvr.recordEvent({
        kind: 'spotted',
        actorId: id,
        label: `Provoked ${id.slice(0, 10)} into combat aggro`,
        clockLabel: clock.clockLabel,
      })
    } else if (req.action === 'calm') {
      this.provokedEntityIds.delete(id)
      this.dvr.recordEvent({
        kind: 'schedule',
        actorId: id,
        label: `Cleared aggro on ${id.slice(0, 10)}`,
        clockLabel: clock.clockLabel,
      })
    }
    return {
      ok: true,
      liveActors: this.collectLiveActors(undefined, 48),
      status: this.getStatusSnapshot(),
    }
  }

  private probePathAndLos(
    from: readonly [number, number],
    to: readonly [number, number],
    canOpenDoors: boolean,
  ): StudioAuthorityReply {
    const rawMap = this.server.map as unknown as StudioMutableMap | undefined
    const checkEnt = (doc: Record<string, unknown> | undefined, subType: string): ProbeTileState | null => {
      if (subType === 'Wall') return 'blocked'
      if (subType === 'Portal') {
        const portalComp = doc?.Portal as { flags?: unknown } | undefined
        const baseComp = doc?.Base as { flags?: unknown } | undefined
        const pFlags = Array.isArray(portalComp?.flags) ? (portalComp.flags as string[]) : []
        const bFlags = Array.isArray(baseComp?.flags) ? (baseComp.flags as string[]) : []
        if (pFlags.includes('Open') || bFlags.includes('NoBlock')) return 'walkable'
        if (pFlags.includes('Locked') || pFlags.includes('Jammed') || pFlags.includes('MagicLocked')) {
          return 'locked-door'
        }
        return 'unlocked-door'
      }
      return null
    }

    const authoredByTile = new Map<string, AuthoredStudioEntityRecord[]>()
    for (const rec of this.authoredEntities.values()) {
      const k = `${rec.tile[0]},${rec.tile[1]}`
      const bucket = authoredByTile.get(k)
      if (bucket) bucket.push(rec)
      else authoredByTile.set(k, [rec])
    }

    const classifyTile = (tx: number, ty: number): ProbeTileState => {
      if (tx < 0 || ty < 0) return 'blocked'
      const authoredBucket = authoredByTile.get(`${tx},${ty}`)
      if (authoredBucket) {
        for (const rec of authoredBucket) {
          const st = checkEnt(rec.doc, rec.subType)
          if (st) return st
        }
      }
      if (!rawMap) return 'walkable'
      const sx = Math.floor(tx / Sector.Width)
      const sy = Math.floor(ty / Sector.Height)
      const sec = lookupMutableSector(rawMap, sx, sy)
      if (!sec) return 'walkable'
      const lx = tx % Sector.Width
      const ly = ty % Sector.Height
      const tile = sec.tiles?.[ly]?.[lx] as Record<string, unknown> | null | undefined
      if (tile?.blocked === true) return 'blocked'

      if (sec.entities) {
        for (const [id, ent] of sec.entities) {
          if (this.deletedStockEntityIds.has(id)) continue
          const typed = ent as {
            instanceData?: Record<string, unknown>
            base?: { type?: string; location?: { x: number; y: number } }
          }
          if (Math.round(typed.base?.location?.x ?? -1) === tx && Math.round(typed.base?.location?.y ?? -1) === ty) {
            const st = checkEnt(typed.instanceData, String(typed.base?.type ?? ''))
            if (st) return st
          }
        }
      }
      return 'walkable'
    }

    const isOpaqueTile = (tx: number, ty: number): boolean => {
      const state = classifyTile(tx, ty)
      return state === 'blocked' || state === 'locked-door' || state === 'unlocked-door'
    }

    const probeReport = probeAStarAndLineOfSight({
      from,
      to,
      canOpenDoors,
      classifyTile,
      isOpaqueTile,
    })

    return {
      ok: true,
      probeReport,
      status: this.getStatusSnapshot(),
    }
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
