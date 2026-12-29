// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Automatic Converted `.ts` Script Triggers (`ModuleScriptHost`).
 *
 * Bridges live world entity events (`Examine`, `Use`, `Unlock`, `Talk`, `FirstHeartbeat`,
 * `CatchThief`, `Dying`, `EnterCombat`, `StartCombat`, `InsertItem`, `Heartbeat`, `Transfer`, `NewSector`)
 * using converted `entity-script-bindings.json` attachments from `arcanum-maps.oamod`
 * and `rules/RetailMaps.json` from `arcanum-core.oamod` to the server-side `ModuleScriptHost`,
 * syncing flags/variables/quests/storyState bidirectionally and applying world effects.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import { spawnFloatingCombatText } from './combat-vfx-overlay'

export type WorldScriptEventKind =
  | 'Examine'
  | 'Use'
  | 'Unlock'
  | 'Talk'
  | 'FirstHeartbeat'
  | 'CatchThief'
  | 'Dying'
  | 'EnterCombat'
  | 'StartCombat'
  | 'InsertItem'
  | 'Heartbeat'
  | 'Transfer'
  | 'NewSector'

export const ARCANUM_SCRIPT_SLOT: Record<WorldScriptEventKind, number> = {
  Examine: 0,
  Use: 1,
  Unlock: 3,
  Talk: 9,
  FirstHeartbeat: 10,
  CatchThief: 11,
  Dying: 12,
  EnterCombat: 13,
  StartCombat: 15,
  InsertItem: 16,
  Heartbeat: 19,
  Transfer: 23,
  NewSector: 27,
}

export interface ScriptSlotAttachment {
  readonly scriptId: number
  readonly flags: number
  readonly counters: readonly [number, number, number, number]
}

export interface ExecutedWorldScriptEntry {
  readonly event: WorldScriptEventKind
  readonly scriptId: number
  readonly entityId: string
  readonly attacheeName: string
  readonly sourceKind: string
  readonly stepsExecuted: number
  readonly effectsCount: number
  readonly flowResult: string
  readonly teleported?: boolean
  readonly timestamp: number
}

type MapScriptBindingsTable = Record<string, Record<string, { scriptId?: string | number; flags?: number; counters?: readonly number[] }>>

interface RetailMapRegistryInfo {
  readonly byRegistryKey: Map<number, string>
  readonly byRuntimeMapId: Map<number, string>
}

const mapScriptBindingsCache = new Map<string, MapScriptBindingsTable>()
const mapScriptBindingsLoading = new Set<string>()
let retailMapsRegistry: RetailMapRegistryInfo | null = null
let retailMapsLoading: Promise<RetailMapRegistryInfo | null> | null = null

export async function ensureRetailMapsRegistryLoaded(): Promise<RetailMapRegistryInfo | null> {
  if (retailMapsRegistry) return retailMapsRegistry
  if (typeof fetch !== 'function') return null
  if (!retailMapsLoading) {
    retailMapsLoading = fetch('asset://rules/RetailMaps.json')
      .then(res => (res.ok ? res.json() : null))
      .then((raw: unknown) => {
        const maps = (raw as { maps?: ReadonlyArray<{ registryKey?: number; runtimeMapId?: number; name?: string }> } | null)?.maps
        if (!Array.isArray(maps)) return null
        const byRegistryKey = new Map<number, string>()
        const byRuntimeMapId = new Map<number, string>()
        for (const m of maps) {
          if (typeof m.name !== 'string' || !m.name) continue
          if (typeof m.registryKey === 'number') byRegistryKey.set(m.registryKey, m.name)
          if (typeof m.runtimeMapId === 'number') byRuntimeMapId.set(m.runtimeMapId, m.name)
        }
        retailMapsRegistry = { byRegistryKey, byRuntimeMapId }
        return retailMapsRegistry
      })
      .catch(() => null)
  }
  return retailMapsLoading
}

export function resolveRetailMapNameByNumericIdSync(mapNum: number, currentMapName: string): string {
  if (!Number.isFinite(mapNum) || mapNum <= 0) return currentMapName || 'Arcanum1-024-fixed'
  if (mapNum === 5000 || mapNum === 1) return 'Arcanum1-024-fixed'
  if (retailMapsRegistry) {
    return (
      retailMapsRegistry.byRegistryKey.get(mapNum) ??
      retailMapsRegistry.byRuntimeMapId.get(mapNum) ??
      currentMapName
    )
  }
  return currentMapName || 'Arcanum1-024-fixed'
}

export function ensureMapScriptBindingsLoaded(b: AuthoritativeGuiBridge, mapName: string): void {
  if (!mapName || mapScriptBindingsCache.has(mapName) || mapScriptBindingsLoading.has(mapName) || typeof fetch !== 'function') {
    return
  }
  mapScriptBindingsLoading.add(mapName)
  void ensureRetailMapsRegistryLoaded()
  void fetch(`asset://${encodeURIComponent(mapName)}/entity-script-bindings.json`)
    .then(res => (res.ok ? res.json() : null))
    .then((raw: unknown) => {
      const objs = (raw as { objects?: MapScriptBindingsTable } | null)?.objects
      if (objs && typeof objs === 'object') {
        mapScriptBindingsCache.set(mapName, objs)
        if (!b.disposed) triggerLoadedMapEntityScripts(b)
      } else {
        mapScriptBindingsCache.set(mapName, {})
      }
    })
    .catch(() => {
      mapScriptBindingsCache.set(mapName, {})
    })
    .finally(() => {
      mapScriptBindingsLoading.delete(mapName)
    })
}

export function hasEntityUseOrTransferScriptBinding(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown> | null | undefined,
  sourceId: string,
): boolean {
  return (
    resolveEntityScriptAttachment(b, ent, sourceId, 'Use') !== null ||
    resolveEntityScriptAttachment(b, ent, sourceId, 'Transfer') !== null
  )
}

interface TriggerState {
  readonly firedFirstHeartbeat: Set<string>
  readonly firedDying: Set<string>
  readonly firedNewSector: Set<string>
  readonly inFlight: Set<string>
  readonly log: ExecutedWorldScriptEntry[]
  lastScanSector: string
  lastScanEntityCount: number
  lastScanAt: number
}

const triggerStates = new WeakMap<AuthoritativeGuiBridge, TriggerState>()

function getState(b: AuthoritativeGuiBridge): TriggerState {
  let st = triggerStates.get(b)
  if (!st) {
    st = {
      firedFirstHeartbeat: new Set(),
      firedDying: new Set(),
      firedNewSector: new Set(),
      inFlight: new Set(),
      log: [],
      lastScanSector: '',
      lastScanEntityCount: -1,
      lastScanAt: 0,
    }
    triggerStates.set(b, st)
  }
  return st
}

export function getExecutedWorldScripts(b: AuthoritativeGuiBridge): readonly ExecutedWorldScriptEntry[] {
  return getState(b).log
}

function parseNumericScriptId(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.trunc(raw)
  if (typeof raw === 'string') {
    const m = raw.trim().match(/^(?:arcanum:)?0*(\d+)$/i)
    if (m) {
      const n = Number.parseInt(m[1]!, 10)
      return n > 0 ? n : null
    }
  }
  return null
}

function readAttachmentFromSlot(scriptsContainer: unknown, slotIndex: number): ScriptSlotAttachment | null {
  if (!scriptsContainer) return null
  let entry: unknown
  if (Array.isArray(scriptsContainer)) {
    const foundObj = scriptsContainer.find(
      item => item && typeof item === 'object' && (item as { slot?: unknown }).slot === slotIndex,
    )
    entry = foundObj ?? scriptsContainer[slotIndex]
  } else if (typeof scriptsContainer === 'object') {
    const rec = scriptsContainer as Record<string, unknown>
    entry = rec[String(slotIndex)]
  }
  const directNum = parseNumericScriptId(entry)
  if (directNum !== null) {
    return { scriptId: directNum, flags: 0, counters: [0, 0, 0, 0] }
  }
  if (entry && typeof entry === 'object') {
    const obj = entry as { id?: unknown; scriptId?: unknown; number?: unknown; flags?: unknown; counters?: unknown }
    const parsed = parseNumericScriptId(obj.scriptId ?? obj.id ?? obj.number)
    if (parsed !== null) {
      const rawC = Array.isArray(obj.counters) ? obj.counters : []
      return {
        scriptId: parsed,
        flags: typeof obj.flags === 'number' ? obj.flags : 0,
        counters: [
          Number(rawC[0] ?? 0),
          Number(rawC[1] ?? 0),
          Number(rawC[2] ?? 0),
          Number(rawC[3] ?? 0),
        ],
      }
    }
  }
  return null
}

export function resolveEntityScriptAttachment(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown> | null | undefined,
  sourceId: string,
  event: WorldScriptEventKind,
): ScriptSlotAttachment | null {
  const slot = ARCANUM_SCRIPT_SLOT[event]
  const clientAny = b.client as unknown as { map?: { id?: string } }
  const mapName = String(clientAny.map?.id ?? sourceId.split('/')[0] ?? '')
  if (mapName) {
    ensureMapScriptBindingsLoaded(b, mapName)
    const mapBindings = mapScriptBindingsCache.get(mapName)
    if (mapBindings) {
      let objSlots = mapBindings[sourceId] ?? mapBindings[`${sourceId}.json`]
      if (!objSlots) {
        const cleanUuid = sourceId.split('/').pop()?.replace(/\.json$/i, '').toLowerCase()
        if (cleanUuid && cleanUuid.length >= 8) {
          for (const [k, v] of Object.entries(mapBindings)) {
            if (k.toLowerCase().includes(cleanUuid)) {
              objSlots = v
              break
            }
          }
        }
      }
      const fromBinding = readAttachmentFromSlot(objSlots, slot)
      if (fromBinding !== null) return fromBinding
    }
  }
  if (ent) {
    const base = ent.base as { scripts?: unknown } | undefined
    const instBase = (ent.instanceData as { Base?: { scripts?: unknown }; scripts?: unknown } | undefined)?.Base
    const instScripts = (ent.instanceData as { scripts?: unknown } | undefined)?.scripts
    const fromBase =
      readAttachmentFromSlot(ent.scripts, slot) ??
      readAttachmentFromSlot(base?.scripts, slot) ??
      readAttachmentFromSlot(instBase?.scripts, slot) ??
      readAttachmentFromSlot(instScripts, slot)
    if (fromBase !== null) return fromBase
  }
  const binding = b.lookupEntityDialogueBinding(sourceId)
  if (binding) {
    if (event === 'Talk' && typeof binding.dialogId === 'number' && binding.dialogId > 0) {
      return { scriptId: binding.dialogId, flags: 0, counters: [0, 0, 0, 0] }
    }
    if (event === 'FirstHeartbeat' && typeof binding.firstHeartbeatId === 'number' && binding.firstHeartbeatId > 0) {
      return { scriptId: binding.firstHeartbeatId, flags: 0, counters: [0, 0, 0, 0] }
    }
  }
  return null
}

export function resolveEntityScriptId(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown> | null | undefined,
  sourceId: string,
  event: WorldScriptEventKind,
): number | null {
  return resolveEntityScriptAttachment(b, ent, sourceId, event)?.scriptId ?? null
}

export async function triggerEntityScript(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown> | null | undefined,
  sourceId: string,
  displayName: string,
  event: WorldScriptEventKind,
  options?: { readonly sectorKey?: string; readonly entryLine?: number },
): Promise<ExecutedWorldScriptEntry | null> {
  if (b.disposed || !sourceId) return null
  const attachment = resolveEntityScriptAttachment(b, ent, sourceId, event)
  if (!attachment) return null
  const { scriptId, counters } = attachment

  const st = getState(b)
  if (event === 'FirstHeartbeat') {
    if (st.firedFirstHeartbeat.has(sourceId)) return null
    st.firedFirstHeartbeat.add(sourceId)
  } else if (event === 'Dying') {
    if (st.firedDying.has(sourceId)) return null
    st.firedDying.add(sourceId)
  } else if (event === 'NewSector') {
    const key = `${options?.sectorKey ?? 'map'}:${sourceId}`
    if (st.firedNewSector.has(key)) return null
    st.firedNewSector.add(key)
  }

  const flightKey = `${event}:${sourceId}:${scriptId}`
  if (st.inFlight.has(flightKey)) return null
  st.inFlight.add(flightKey)

  try {
    const syncFlags = Object.fromEntries([...b.dialogueGlobalFlags.entries()].map(([k, v]) => [String(k), v]))
    const syncVars = Object.fromEntries([...b.dialogueGlobalVariables.entries()].map(([k, v]) => [String(k), v]))
    const syncQuests = Object.fromEntries([...b.retailQuestStates.entries()].map(([k, v]) => [String(k), v]))

    const res = (await b.dispatchGameplay('invoke-script', {
      scriptId,
      entryLine: options?.entryLine ?? 0,
      attacheeName: displayName || 'Object',
      entityId: sourceId,
      counters: [...counters],
      syncFlags,
      syncVars,
      syncQuests,
      storyState: b.retailStoryState,
    })) as {
      ok?: boolean
      sourceKind?: string
      stepsExecuted?: number
      effects?: ReadonlyArray<{ readonly action?: string; readonly args?: readonly unknown[] }>
      flowResult?: string
      mutatedFlags?: Readonly<Record<string, number>>
      mutatedVars?: Readonly<Record<string, number>>
      mutatedQuests?: Readonly<Record<string, number>>
      storyState?: number
      queuedEndSlides?: readonly number[]
    } | null
    if (!res) return null

    if (res.mutatedFlags && typeof res.mutatedFlags === 'object') {
      for (const [k, v] of Object.entries(res.mutatedFlags)) {
        const fid = Number(k)
        if (Number.isSafeInteger(fid)) b.dialogueGlobalFlags.set(fid, v ? 1 : 0)
      }
    }
    if (res.mutatedVars && typeof res.mutatedVars === 'object') {
      for (const [k, v] of Object.entries(res.mutatedVars)) {
        const vid = Number(k)
        if (Number.isSafeInteger(vid) && typeof v === 'number') b.dialogueGlobalVariables.set(vid, Math.trunc(v))
      }
    }
    if (res.mutatedQuests && typeof res.mutatedQuests === 'object') {
      for (const [k, v] of Object.entries(res.mutatedQuests)) {
        const qid = Number(k)
        if (Number.isSafeInteger(qid) && typeof v === 'number') {
          b.advanceRetailQuest(qid, Math.trunc(v))
        }
      }
    }
    if (typeof res.storyState === 'number' && res.storyState > b.retailStoryState) {
      b.retailStoryState = res.storyState
    }

    let teleported = false
    const clientAny = b.client as unknown as {
      map?: { id?: string }
      player?: { base?: { location?: { x?: number; y?: number } } }
      world?: { entityManager?: { prototypes?: Map<string, { readonly base?: { readonly type?: string } }> } }
    }
    const curMapName = String(clientAny.map?.id ?? 'Arcanum1-024-fixed')
    const entLoc = (ent?.base as { location?: { x?: number; y?: number } } | undefined)?.location
    const fx = Math.round(entLoc?.x ?? clientAny.player?.base?.location?.x ?? 0)
    const fy = Math.round(entLoc?.y ?? clientAny.player?.base?.location?.y ?? 0)

    if (Array.isArray(res.effects)) {
      for (const eff of res.effects) {
        const act = eff?.action
        const args = eff?.args ?? []
        if (act === 'teleport' || act === 'fadeAndTeleport') {
          await ensureRetailMapsRegistryLoaded()
          const mapNum = Number(args[0] ?? 0)
          const tx = Math.trunc(Number(args[1] ?? fx))
          const ty = Math.trunc(Number(args[2] ?? fy))
          if (tx > 0 && ty > 0) {
            const targetMapName = resolveRetailMapNameByNumericIdSync(mapNum, curMapName)
            teleported = true
            await b.transitionToSubMap(targetMapName, tx, ty, targetMapName)
          }
        } else if (act === 'createItem') {
          const protoId = Math.trunc(Number(args[0] ?? 0))
          if (protoId > 0) {
            const protoType = clientAny.world?.entityManager?.prototypes?.get(String(protoId))?.base?.type ?? 'Generic'
            const itemLabel = b.enrichItemLabel(protoType, protoId)
            b.lootedRetailItems.push({
              id: `scr-item-${protoId}-${Date.now()}`,
              label: itemLabel,
              quantity: 1,
              type: protoType,
              prototypeId: protoId,
            })
            b.pushLog(`Received ${itemLabel}.`)
          }
        } else if (act === 'destroyItemNamed') {
          const protoId = Math.trunc(Number(args[0] ?? 0))
          if (protoId > 0) {
            const match = b.getUnifiedInventoryItems().find(it => it.prototypeId === protoId)
            if (match) b.consumeHeroInventoryUnit(match.id)
          }
        } else if (act === 'toggleOpenClosed') {
          await b.toggleWorldPortal(sourceId).catch(() => {})
        } else if (act === 'setLockState') {
          const lockState = Number(args[1] ?? 0)
          if (lockState === 0) {
            b.unlockedWorldLockIds.add(sourceId)
            b.jammedWorldLockIds.delete(sourceId)
          } else if (lockState === 2) {
            b.jammedWorldLockIds.add(sourceId)
          }
        } else if (act === 'floatLine') {
          const lineNum = Number(args[0] ?? 0)
          if (lineNum > 0) {
            spawnFloatingCombatText(b, fx, fy, `${displayName}: [#${lineNum}]`, 'status')
          }
        } else if (act === 'dialog') {
          const nodeId = Math.trunc(Number(args[0] ?? 1))
          if (nodeId > 0) {
            if (b.activeRetailDialogue) {
              b.activeRetailDialogue.nodeId = nodeId
            } else {
              const binding = b.lookupEntityDialogueBinding(sourceId)
              const dlgPath = binding?.dialoguePath ?? b.resolveNpcDialoguePath(curMapName, sourceId, displayName)
              if (dlgPath) {
                await b.openRetailDialogue(dlgPath, displayName, 63, 1, sourceId, binding?.nameIndex ?? null)
                const openedDlg = b.activeRetailDialogue as { nodeId: number } | null
                if (openedDlg) openedDlg.nodeId = nodeId
              }
            }
          }
        } else if (act === 'endGameAndPlaySlides') {
          b.triggerRetailEndgameEpilogue('combat', res.queuedEndSlides)
        }
      }
    }
    b.syncStoryDrivenWorldEntities()
    b.scheduleSync(0)

    const entry: ExecutedWorldScriptEntry = {
      event,
      scriptId,
      entityId: sourceId,
      attacheeName: displayName || 'Object',
      sourceKind: String(res.sourceKind ?? 'oamod-ts'),
      stepsExecuted: typeof res.stepsExecuted === 'number' ? res.stepsExecuted : 0,
      effectsCount: Array.isArray(res.effects) ? res.effects.length : 0,
      flowResult: String(res.flowResult ?? 'run-default'),
      teleported,
      timestamp: Date.now(),
    }
    st.log.push(entry)
    if (st.log.length > 100) st.log.shift()
    return entry
  } catch {
    return null
  } finally {
    st.inFlight.delete(flightKey)
  }
}

export function triggerLoadedMapEntityScripts(b: AuthoritativeGuiBridge, sectorKey?: string): void {
  if (b.disposed) return
  const clientAny = b.client as unknown as {
    map?: { id?: string; getActiveSectors?: () => ReadonlyArray<{ entities?: Map<string, unknown> }> }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    player?: { base?: { location?: { x?: number; y?: number } } }
  }
  const mapName = String(clientAny.map?.id ?? '')
  if (mapName) ensureMapScriptBindingsLoaded(b, mapName)
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  const activeSectors = clientAny.map?.getActiveSectors?.() ?? []
  const activeSectorEntityCount = activeSectors.reduce((sum, sec) => sum + (sec?.entities?.size ?? 0), 0)
  const pLoc = clientAny.player?.base?.location
  const px = pLoc?.x ?? 0
  const py = pLoc?.y ?? 0
  const resolvedSector = sectorKey ?? `${mapName || 'map'}:${Math.floor(px / 64)}:${Math.floor(py / 64)}`
  const st = getState(b)
  const now = performance.now()
  const scanCount = activeSectorEntityCount > 0 ? activeSectorEntityCount : entities.size
  if (
    resolvedSector === st.lastScanSector &&
    scanCount === st.lastScanEntityCount &&
    now - st.lastScanAt < 1000
  ) {
    return
  }
  st.lastScanSector = resolvedSector
  st.lastScanEntityCount = scanCount
  st.lastScanAt = now

  const candidateIterables: Iterable<unknown>[] =
    activeSectorEntityCount > 0
      ? activeSectors.filter(sec => sec?.entities).map(sec => sec.entities!.values())
      : [entities.values()]

  let dispatched = 0
  for (const group of candidateIterables) {
    if (dispatched >= 12) break
    for (const ent of group) {
      if (dispatched >= 12) break
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } } | undefined
      if (!base || base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      if (base.type === 'Tile' || base.type === 'Wall' || base.type === 'Facade') continue
      if (pLoc && base.location) {
        const dist = Math.hypot((base.location.x ?? 0) - px, (base.location.y ?? 0) - py)
        if (dist > 48) continue
      }
      const sourceId = String(rec.sourcePath ?? rec.id ?? '')
      if (!sourceId) continue
      const needHb = !st.firedFirstHeartbeat.has(sourceId)
      const needSec = !st.firedNewSector.has(`${resolvedSector}:${sourceId}`)
      if (!needHb && !needSec) continue
      const hbId = needHb ? resolveEntityScriptId(b, rec, sourceId, 'FirstHeartbeat') : null
      const secId = needSec ? resolveEntityScriptId(b, rec, sourceId, 'NewSector') : null
      if (hbId === null && secId === null) {
        if (mapName && mapScriptBindingsCache.has(mapName)) {
          st.firedFirstHeartbeat.add(sourceId)
          st.firedNewSector.add(`${resolvedSector}:${sourceId}`)
        }
        continue
      }
      const disp = b.resolveEntityDisplayName(rec)
      if (hbId !== null) {
        void triggerEntityScript(b, rec, sourceId, disp, 'FirstHeartbeat')
        dispatched++
      }
      if (secId !== null) {
        void triggerEntityScript(b, rec, sourceId, disp, 'NewSector', { sectorKey: resolvedSector })
        dispatched++
      }
    }
  }
}
