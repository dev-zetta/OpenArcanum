// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Automatic Converted `.ts` Script Triggers (`ModuleScriptHost`).
 *
 * Bridges live world entity events (`Talk`, `Use`, `Dying`, `FirstHeartbeat`, `NewSector`)
 * to the server-side `ModuleScriptHost` (`invoke-script` RPC), which loads and executes
 * the converted Arcanum TypeScript scripts from `local-data/scripts/arcanum/src/scripts/`
 * (hot-reloaded on edit) or `arcanum-scripts.oamod`.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'

export type WorldScriptEventKind = 'Talk' | 'Use' | 'Dying' | 'FirstHeartbeat' | 'NewSector'

export const ARCANUM_SCRIPT_SLOT: Record<WorldScriptEventKind, number> = {
  Talk: 9,
  FirstHeartbeat: 10,
  Dying: 12,
  Use: 15,
  NewSector: 27,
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
  readonly timestamp: number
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

function readScriptIdFromSlot(scriptsContainer: unknown, slotIndex: number): number | null {
  if (!scriptsContainer) return null
  let entry: unknown
  if (Array.isArray(scriptsContainer)) {
    entry = scriptsContainer[slotIndex]
  } else if (typeof scriptsContainer === 'object') {
    const rec = scriptsContainer as Record<string, unknown>
    entry = rec[String(slotIndex)]
  }
  if (typeof entry === 'number' && Number.isFinite(entry) && entry > 0) {
    return Math.trunc(entry)
  }
  if (entry && typeof entry === 'object') {
    const obj = entry as { id?: unknown; scriptId?: unknown; number?: unknown }
    const raw = obj.id ?? obj.scriptId ?? obj.number
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.trunc(raw)
    if (typeof raw === 'string' && /^\d+$/.test(raw)) {
      const n = Number.parseInt(raw, 10)
      return n > 0 ? n : null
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
  const slot = ARCANUM_SCRIPT_SLOT[event]
  if (ent) {
    const base = ent.base as { scripts?: unknown } | undefined
    const instBase = (ent.instanceData as { Base?: { scripts?: unknown }; scripts?: unknown } | undefined)?.Base
    const instScripts = (ent.instanceData as { scripts?: unknown } | undefined)?.scripts
    const fromBase =
      readScriptIdFromSlot(base?.scripts, slot) ??
      readScriptIdFromSlot(instBase?.scripts, slot) ??
      readScriptIdFromSlot(instScripts, slot)
    if (fromBase !== null) return fromBase
  }
  const binding = b.lookupEntityDialogueBinding(sourceId)
  if (binding) {
    if (event === 'Talk' && typeof binding.dialogId === 'number' && binding.dialogId > 0) {
      return binding.dialogId
    }
    if (event === 'FirstHeartbeat' && typeof binding.firstHeartbeatId === 'number' && binding.firstHeartbeatId > 0) {
      return binding.firstHeartbeatId
    }
  }
  return null
}

export async function triggerEntityScript(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown> | null | undefined,
  sourceId: string,
  displayName: string,
  event: WorldScriptEventKind,
  options?: { readonly sectorKey?: string },
): Promise<ExecutedWorldScriptEntry | null> {
  if (b.disposed || !sourceId) return null
  const scriptId = resolveEntityScriptId(b, ent, sourceId, event)
  if (scriptId === null) return null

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
    const res = (await b.dispatchGameplay('invoke-script', {
      scriptId,
      entryLine: 0,
      attacheeName: displayName || 'Object',
    })) as {
      ok?: boolean
      sourceKind?: string
      stepsExecuted?: number
      effects?: readonly unknown[]
      flowResult?: string
    } | null
    if (!res) return null
    const entry: ExecutedWorldScriptEntry = {
      event,
      scriptId,
      entityId: sourceId,
      attacheeName: displayName || 'Object',
      sourceKind: String(res.sourceKind ?? 'oamod-ts'),
      stepsExecuted: typeof res.stepsExecuted === 'number' ? res.stepsExecuted : 0,
      effectsCount: Array.isArray(res.effects) ? res.effects.length : 0,
      flowResult: String(res.flowResult ?? 'run-default'),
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
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  const activeSectors = clientAny.map?.getActiveSectors?.() ?? []
  const activeSectorEntityCount = activeSectors.reduce((sum, sec) => sum + (sec?.entities?.size ?? 0), 0)
  const pLoc = clientAny.player?.base?.location
  const px = pLoc?.x ?? 0
  const py = pLoc?.y ?? 0
  const resolvedSector = sectorKey ?? `${clientAny.map?.id ?? 'map'}:${Math.floor(px / 64)}:${Math.floor(py / 64)}`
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
        st.firedFirstHeartbeat.add(sourceId)
        st.firedNewSector.add(`${resolvedSector}:${sourceId}`)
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
