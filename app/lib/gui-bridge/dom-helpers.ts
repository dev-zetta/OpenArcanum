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

export function arcanumLevelThreshold(level: number): number {
  if (level <= 1) return 0
  let total = 0
  for (let lv = 1; lv < level; lv++) {
    total += 1000 + Math.max(0, lv - 1) * 100
  }
  return total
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
