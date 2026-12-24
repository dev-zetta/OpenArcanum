// SPDX-License-Identifier: GPL-3.0-or-later
import type GuiWidget from '../../pods/components/gui-widget/component'
import type { PlacedGridItem, ResolvedItemVisual } from './types'

export function packSpatialGrid<T>(
  entries: readonly { readonly item: T; readonly visual: ResolvedItemVisual }[],
  gridCols: number,
  gridRows: number,
): PlacedGridItem<T>[] {
  const occupied = new Uint8Array(gridCols * gridRows)
  const placed: PlacedGridItem<T>[] = []
  for (const entry of entries) {
    const w = Math.min(gridCols, Math.max(1, entry.visual.cols))
    const h = Math.min(gridRows, Math.max(1, entry.visual.rows))
    let placedHere = false
    for (let r = 0; r <= gridRows - h && !placedHere; r++) {
      for (let c = 0; c <= gridCols - w; c++) {
        let fits = true
        for (let dy = 0; dy < h && fits; dy++) {
          for (let dx = 0; dx < w; dx++) {
            if (occupied[(r + dy) * gridCols + (c + dx)] !== 0) {
              fits = false
              break
            }
          }
        }
        if (fits) {
          for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) {
              occupied[(r + dy) * gridCols + (c + dx)] = 1
            }
          }
          placed.push({ item: entry.item, visual: entry.visual, col: c, row: r })
          placedHere = true
          break
        }
      }
    }
  }
  return placed
}

const RETAIL_XP_LEVEL_THRESHOLDS: readonly number[] = [
  0, 0, 2100, 4600, 7700, 11400, 15500, 20300, 25600, 31600, 38300, 45600, 53600, 62400, 71900, 82200, 93300, 105300,
  118200, 132000, 146700, 162500, 179300, 197200, 216300, 236500, 257900, 280600, 304600, 330000, 356800, 385100,
  414900, 446300, 479500, 514300, 551000, 589500, 630000, 672500, 717100, 764000, 813100, 864600, 918500, 975000,
  1034200, 1096200, 1161100, 1229000, 1300000, 1380000,
]

export function arcanumLevelThreshold(level: number): number {
  const lv = Math.trunc(level)
  if (lv <= 1) return 0
  if (lv < RETAIL_XP_LEVEL_THRESHOLDS.length) return RETAIL_XP_LEVEL_THRESHOLDS[lv]!
  return RETAIL_XP_LEVEL_THRESHOLDS[RETAIL_XP_LEVEL_THRESHOLDS.length - 1]! + (lv - 51) * 80000
}

export function arcanumXpProgress(xp: number, level: number): { readonly percent: number; readonly nextThreshold: number } {
  const safeLv = Math.max(1, level)
  const floorXp = arcanumLevelThreshold(safeLv)
  const ceilXp = arcanumLevelThreshold(safeLv + 1)
  const span = Math.max(1, ceilXp - floorXp)
  const into = Math.max(0, xp - floorXp)
  return {
    percent: Math.min(100, Math.max(0, Math.round((into / span) * 100))),
    nextThreshold: ceilXp,
  }
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function isSpellKnownInSet(
  known: ReadonlySet<string>,
  sp: { readonly spellId: number; readonly name: string },
): boolean {
  return known.has(sp.name) || known.has(String(sp.spellId))
}

const overlayHtmlCache = new WeakMap<HTMLElement, string>()

export function setOverlayHtml(host: HTMLElement, html: string, onUpdated?: () => void): boolean {
  if (overlayHtmlCache.get(host) === html) return false
  overlayHtmlCache.set(host, html)
  host.innerHTML = html
  onUpdated?.()
  return true
}

export function ensureOverlayHost(
  widget: GuiWidget | undefined,
  overlayId: string,
  rect: { left: number; top: number; width: number; height: number },
): HTMLElement | null {
  const root = widget?.element
  if (!(root instanceof HTMLElement)) return null
  let host = root.querySelector<HTMLElement>(`[data-oa-gui-overlay="${overlayId}"]`)
  if (!host) {
    host = document.createElement('div')
    host.setAttribute('data-oa-gui-overlay', overlayId)
    host.className = `oa-sprite-overlay oa-sprite-overlay--${overlayId}`
    root.appendChild(host)
  }
  host.style.position = 'absolute'
  host.style.left = `${rect.left}px`
  host.style.top = `${rect.top}px`
  host.style.width = `${rect.width}px`
  host.style.height = `${rect.height}px`
  host.style.zIndex = '1010'
  host.style.pointerEvents = 'auto'
  return host
}
