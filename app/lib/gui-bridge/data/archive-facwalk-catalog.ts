// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Runtime Building Facade Walkability Catalog (`asset://facades/facwalk-masks.json`).
 *
 * Loads all 370 converted `"FacWalk V101"` per-subtile walkability footprints (`00..171` hex)
 * for multi-tile building facade stamps, making them available to client pathing checks,
 * navigation inspection, and WorldEd facade placement (`globalThis.__oaFacWalkCatalog`).
 */

export interface FacWalkCellEntry {
  readonly x: number
  readonly y: number
  readonly walkable: boolean
  readonly rawFlag: number
}

export interface FacWalkMaskRecord {
  readonly idHex: string
  readonly id: number
  readonly terrain: number
  readonly outdoor: number
  readonly flippable: number
  readonly width: number
  readonly height: number
  readonly cells: readonly FacWalkCellEntry[]
}

export interface LoadedFacWalkCatalog {
  readonly loaded: boolean
  readonly totalMasks: number
  readonly byHex: ReadonlyMap<string, FacWalkMaskRecord>
  readonly byId: ReadonlyMap<number, FacWalkMaskRecord>
}

const EMPTY_FACWALK: LoadedFacWalkCatalog = Object.freeze({
  loaded: false,
  totalMasks: 0,
  byHex: new Map(),
  byId: new Map(),
})

let cachedPromise: Promise<LoadedFacWalkCatalog> | null = null
let cachedSync: LoadedFacWalkCatalog = EMPTY_FACWALK

export function getLoadedFacWalkCatalogSync(): LoadedFacWalkCatalog {
  return cachedSync
}

export function loadArchiveFacWalkCatalog(): Promise<LoadedFacWalkCatalog> {
  if (cachedPromise) return cachedPromise
  if (typeof fetch !== 'function') {
    cachedPromise = Promise.resolve(EMPTY_FACWALK)
    return cachedPromise
  }
  cachedPromise = (async () => {
    try {
      const res = await fetch('asset://facades/facwalk-masks.json')
      if (!res.ok) return EMPTY_FACWALK
      const doc = (await res.json()) as {
        totalMasks?: number
        masks?: Record<string, FacWalkMaskRecord>
      }
      const byHex = new Map<string, FacWalkMaskRecord>()
      const byId = new Map<number, FacWalkMaskRecord>()
      for (const [hexKey, mask] of Object.entries(doc.masks ?? {})) {
        const cleanHex = hexKey.trim().toLowerCase()
        byHex.set(cleanHex, mask)
        if (typeof mask.id === 'number' && mask.id >= 0) {
          byId.set(mask.id, mask)
        }
      }
      const built: LoadedFacWalkCatalog = Object.freeze({
        loaded: byHex.size > 0,
        totalMasks: byHex.size,
        byHex,
        byId,
      })
      cachedSync = built
      if (typeof globalThis !== 'undefined') {
        ;(globalThis as Record<string, unknown>).__oaFacWalkCatalog = {
          getCatalog: () => cachedSync,
          getMask: (idOrHex: number | string) => getLoadedFacWalkMask(idOrHex),
          isCellWalkable: (idOrHex: number | string, x: number, y: number) => isFacadeCellWalkable(idOrHex, x, y),
        }
      }
      return built
    } catch {
      return EMPTY_FACWALK
    }
  })()
  return cachedPromise
}

export function getLoadedFacWalkMask(
  idOrHex: number | string,
  catalog: LoadedFacWalkCatalog = cachedSync,
): FacWalkMaskRecord | null {
  if (typeof idOrHex === 'number') {
    return catalog.byId.get(Math.trunc(idOrHex)) ?? catalog.byHex.get(Math.trunc(idOrHex).toString(16)) ?? null
  }
  const clean = idOrHex.trim().toLowerCase().replace(/^0x/, '').replace(/^facwalk\./, '')
  const direct = catalog.byHex.get(clean)
  if (direct) return direct
  const asNum = Number.parseInt(clean, 16)
  return Number.isFinite(asNum) ? (catalog.byId.get(asNum) ?? null) : null
}

/**
 * Evaluates whether local cell `(x, y)` inside a multi-tile facade stamp is walkable.
 * Returns `true` if outside the mask bounds or not explicitly blocked by a `walkable: false` cell.
 */
export function isFacadeCellWalkable(
  idOrHex: number | string,
  x: number,
  y: number,
  catalog: LoadedFacWalkCatalog = cachedSync,
): boolean {
  const mask = getLoadedFacWalkMask(idOrHex, catalog)
  if (!mask) return true
  const hit = mask.cells.find(c => c.x === x && c.y === y)
  return hit ? hit.walkable : true
}
