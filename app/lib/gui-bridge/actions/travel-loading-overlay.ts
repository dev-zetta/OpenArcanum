// SPDX-License-Identifier: GPL-3.0-or-later
import { escapeHtml } from '../dom-helpers'

const OVERLAY_ID = 'oa-travel-loading-overlay'

export interface TravelLoadingSpec {
  readonly mode: 'overland' | 'submap' | 'transit'
  readonly originName?: string
  readonly destName: string
  readonly subtitle?: string
  readonly coordsLabel?: string
  readonly statusText: string
  readonly progressPct: number
}

function getOrCreateOverlay(): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null
  let el = document.getElementById(OVERLAY_ID)
  if (!el) {
    el = document.createElement('div')
    el.id = OVERLAY_ID
    el.className = 'oa-travel-loading-overlay'
    el.setAttribute('data-oa-travel-loading', 'true')
    document.body.appendChild(el)
  }
  return el
}

export async function showTravelLoadingOverlay(spec: TravelLoadingSpec): Promise<void> {
  const el = getOrCreateOverlay()
  if (!el) return
  const badge =
    spec.mode === 'transit'
      ? 'CHARTERED TRANSIT'
      : spec.mode === 'submap'
        ? 'ENTERING LOCATION'
        : 'OVERLAND TRAVEL'
  const routeTitle = spec.originName
    ? `${escapeHtml(spec.originName)} <span class="oa-travel-loading-arrow">→</span> ${escapeHtml(spec.destName)}`
    : escapeHtml(spec.destName)
  const pct = Math.max(4, Math.min(100, Math.round(spec.progressPct)))
  el.innerHTML = `
    <div class="oa-travel-loading-card">
      <div class="oa-travel-loading-badge">${badge}</div>
      <div class="oa-travel-loading-title">${routeTitle}</div>
      ${spec.subtitle ? `<div class="oa-travel-loading-subtitle">${escapeHtml(spec.subtitle)}</div>` : ''}
      ${spec.coordsLabel ? `<div class="oa-travel-loading-coords">${escapeHtml(spec.coordsLabel)}</div>` : ''}
      <div class="oa-travel-loading-bar">
        <div class="oa-travel-loading-bar-fill" style="width:${pct}%"></div>
      </div>
      <div class="oa-travel-loading-status">
        <span class="oa-travel-loading-gear" aria-hidden="true">⚙</span>
        <span>${escapeHtml(spec.statusText)}</span>
      </div>
    </div>`
  el.style.display = 'flex'
  // Yield one animation frame so WebGPU/DOM paints the loading card before sector streaming starts.
  if (typeof requestAnimationFrame === 'function') {
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  }
}

export function updateTravelLoadingOverlay(statusText: string, progressPct: number): void {
  const el = typeof document !== 'undefined' ? document.getElementById(OVERLAY_ID) : null
  if (!el) return
  const fill = el.querySelector<HTMLElement>('.oa-travel-loading-bar-fill')
  if (fill) fill.style.width = `${Math.max(4, Math.min(100, Math.round(progressPct)))}%`
  const statusSpans = el.querySelectorAll<HTMLElement>('.oa-travel-loading-status span')
  const labelSpan = statusSpans[statusSpans.length - 1]
  if (labelSpan) labelSpan.textContent = statusText
}

export function hideTravelLoadingOverlay(): void {
  const el = typeof document !== 'undefined' ? document.getElementById(OVERLAY_ID) : null
  if (el) el.remove()
}
