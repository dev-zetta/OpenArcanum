// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * World-Space Target Reticle, Floating Hostile/Ally Health Bars & Hover Nameplates
 * (Milestone AH).
 *
 * Projects the active `selectedTarget`, hovered entity under the pointer, and
 * wounded hostiles in combat to viewport screen space using the PixiJS viewport
 * transform, rendering Victorian brass-and-crimson nameplates, HP bars, and
 * isometric ground selection rings without blocking pointer input.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import { getHeroTile } from './combat-vfx-overlay'

const TARGET_LAYER_ID = 'oa-world-target-layer'

interface ProjectedEntity {
  readonly id: string
  readonly name: string
  readonly screenX: number
  readonly screenY: number
  readonly feetY: number
  readonly tone: 'hostile' | 'ally' | 'neutral' | 'corpse'
  readonly hp?: number
  readonly maxHp?: number
  readonly selected: boolean
  readonly hovered: boolean
}

let pointerX = -9999
let pointerY = -9999
let boundCanvas: HTMLCanvasElement | null = null
let boundMoveHandler: ((ev: PointerEvent) => void) | null = null
let boundLeaveHandler: (() => void) | null = null
let refreshTimer: number | null = null

function ensureTargetLayer(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  let layer = document.getElementById(TARGET_LAYER_ID)
  if (!layer) {
    layer = document.createElement('div')
    layer.id = TARGET_LAYER_ID
    layer.className = 'oa-world-target-layer'
    layer.setAttribute('aria-hidden', 'true')
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(layer)
  }
  return layer
}

function projectEntityFeet(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
): { x: number; y: number; visible: boolean } | null {
  const clientAny = b.client as unknown as {
    scene?: {
      renderer?: {
        viewport?: { toScreen?: (x: number, y: number) => { x: number; y: number } }
        canvas?: HTMLCanvasElement
      }
    }
  }
  const viewport = clientAny?.scene?.renderer?.viewport
  const canvas = clientAny?.scene?.renderer?.canvas
  if (!viewport || typeof viewport.toScreen !== 'function') return null
  const worldX = (tileX - tileY) * 40
  const worldY = (tileX + tileY) * 20
  const pt = viewport.toScreen(worldX, worldY)
  if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return null
  const rect = canvas?.getBoundingClientRect()
  const left = rect?.left ?? 0
  const top = rect?.top ?? 0
  const w = rect?.width ?? window.innerWidth
  const h = rect?.height ?? window.innerHeight
  const sx = left + pt.x
  const sy = top + pt.y
  const visible = sx >= left + 24 && sx <= left + w - 24 && sy >= top + 40 && sy <= top + h - 115
  return { x: sx, y: sy, visible }
}

function bindCanvasPointer(b: AuthoritativeGuiBridge): void {
  if (typeof window === 'undefined') return
  const canvas = (
    b.client as unknown as { scene?: { renderer?: { canvas?: HTMLCanvasElement } } }
  )?.scene?.renderer?.canvas
  if (!canvas || canvas === boundCanvas) return
  unbindCanvasPointer()
  boundCanvas = canvas
  boundMoveHandler = (ev: PointerEvent) => {
    pointerX = ev.clientX
    pointerY = ev.clientY
  }
  boundLeaveHandler = () => {
    pointerX = -9999
    pointerY = -9999
  }
  canvas.addEventListener('pointermove', boundMoveHandler, { passive: true })
  canvas.addEventListener('pointerleave', boundLeaveHandler, { passive: true })
}

function unbindCanvasPointer(): void {
  if (boundCanvas && boundMoveHandler) {
    boundCanvas.removeEventListener('pointermove', boundMoveHandler)
  }
  if (boundCanvas && boundLeaveHandler) {
    boundCanvas.removeEventListener('pointerleave', boundLeaveHandler)
  }
  boundCanvas = null
  boundMoveHandler = null
  boundLeaveHandler = null
  pointerX = -9999
  pointerY = -9999
}

export function startWorldTargetOverlay(b: AuthoritativeGuiBridge): void {
  if (typeof window === 'undefined') return
  bindCanvasPointer(b)
  if (refreshTimer !== null) return
  refreshTimer = window.setInterval(() => {
    if (b.disposed) {
      disposeWorldTargetOverlay()
      return
    }
    syncWorldTargetOverlay(b)
  }, 110)
}

export function disposeWorldTargetOverlay(): void {
  if (refreshTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(refreshTimer)
    refreshTimer = null
  }
  unbindCanvasPointer()
  if (typeof document !== 'undefined') {
    document.getElementById(TARGET_LAYER_ID)?.remove()
  }
}

export function syncWorldTargetOverlay(b: AuthoritativeGuiBridge): void {
  const layer = ensureTargetLayer()
  if (!layer) return
  bindCanvasPointer(b)

  // Hide world markers when a fullscreen modal (World Map, Character Sheet, etc.) is open
  if (b.activeWindow !== 'none' && b.activeWindow !== 'dialogue') {
    if (layer.childElementCount > 0) layer.replaceChildren()
    return
  }

  const clientAny = b.client as unknown as {
    player?: unknown
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') {
    if (layer.childElementCount > 0) layer.replaceChildren()
    return
  }

  const [heroX, heroY] = getHeroTile(b)
  const selected = b.controller.viewModel.selectedTarget
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const toRender = new Map<string, ProjectedEntity>()

  let bestHover: ProjectedEntity | null = null
  let bestHoverDist = 46

  for (const ent of entities.values()) {
    if (!ent || ent === clientAny.player) continue
    const rec = ent as Record<string, unknown>
    if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
    const base = rec.base as
      | {
          type?: string
          location?: { x?: number; y?: number }
          health?: { damage?: number }
          flags?: { has?: (f: string) => boolean }
        }
      | undefined
    if (!base || !base.location) continue
    const etype = base.type ?? ''
    if (etype !== 'Npc' && etype !== 'Container' && etype !== 'Portal') continue
    if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue

    const tx = base.location.x ?? 0
    const ty = base.location.y ?? 0
    const tileDist = Math.hypot(tx - heroX, ty - heroY)
    if (tileDist > 26) continue

    const sp = String(rec.sourcePath ?? rec.id ?? '')
    if (!sp) continue

    const isSelected = Boolean(selected && (selected.id === sp || sp.includes(selected.id)))
    const stats = b.retailCombatStats.get(sp)
    const isWounded = Boolean(stats && stats.hp > 0 && stats.hp < stats.maxHp)
    const canHover = pointerX > -1000 && pointerY > -1000

    if (!isSelected && !isWounded && !canHover) continue

    const proj = projectEntityFeet(b, tx, ty)
    if (!proj || !proj.visible) continue

    const critter = rec.critter as { deathTime?: number } | undefined
    const isDead = (critter?.deathTime ?? 0) > 0 || (base.health?.damage ?? 0) >= 1000 || (stats !== undefined && stats.hp <= 0)
    const isFollower = followers.has(rec)
    const name = isSelected && selected?.name ? selected.name : b.resolveEntityDisplayName(rec)
    const isHostile =
      !isDead &&
      !isFollower &&
      (Boolean(isSelected && selected?.hostile) ||
        Boolean(stats) ||
        /wolf|kite|rat|bear|spider|zombie|skeleton|ghoul|bandit|thief|rogue|beast|stalker|demon|kerghan|warven/i.test(name))

    const tone: ProjectedEntity['tone'] = isDead
      ? 'corpse'
      : isFollower
        ? 'ally'
        : isHostile
          ? 'hostile'
          : 'neutral'

    const hp = isSelected && selected?.hp !== undefined ? selected.hp : stats?.hp
    const maxHp = isSelected && selected?.maxHp !== undefined ? selected.maxHp : stats?.maxHp

    const item: ProjectedEntity = {
      id: sp,
      name,
      screenX: Math.round(proj.x),
      screenY: Math.round(proj.y - 54),
      feetY: Math.round(proj.y - 6),
      tone,
      hp,
      maxHp,
      selected: isSelected,
      hovered: false,
    }

    if (isSelected || isWounded) {
      toRender.set(sp, item)
    }

    if (canHover) {
      const cursorDist = Math.hypot(pointerX - proj.x, pointerY - (proj.y - 26))
      if (cursorDist < bestHoverDist) {
        bestHoverDist = cursorDist
        bestHover = { ...item, hovered: true }
      }
    }
  }

  if (bestHover) {
    const existing = toRender.get(bestHover.id)
    toRender.set(bestHover.id, existing ? { ...existing, hovered: true } : bestHover)
  }

  // Reconcile DOM nodes cleanly by entity id
  const activeIds = new Set<string>(toRender.keys())
  for (const child of [...layer.children]) {
    const id = child.getAttribute('data-entity-id') ?? ''
    if (!activeIds.has(id)) child.remove()
  }

  for (const [id, item] of toRender) {
    let node = layer.querySelector<HTMLElement>(`[data-entity-id="${CSS.escape(id)}"]`)
    if (!node) {
      node = document.createElement('div')
      node.setAttribute('data-entity-id', id)
      node.innerHTML = `<div class="oa-target-ring"></div><div class="oa-target-plate"><div class="oa-target-name"></div><div class="oa-target-hp"><div class="oa-target-hp-fill"></div></div></div>`
      layer.appendChild(node)
    }
    node.className = `oa-target-marker oa-target-marker--${item.tone}${item.selected ? ' is-selected' : ''}${item.hovered ? ' is-hovered' : ''}`
    const ring = node.querySelector<HTMLElement>('.oa-target-ring')
    const plate = node.querySelector<HTMLElement>('.oa-target-plate')
    const nameEl = node.querySelector<HTMLElement>('.oa-target-name')
    const hpWrap = node.querySelector<HTMLElement>('.oa-target-hp')
    const hpFill = node.querySelector<HTMLElement>('.oa-target-hp-fill')

    if (ring) {
      ring.style.left = `${item.screenX}px`
      ring.style.top = `${item.feetY}px`
      ring.style.display = item.selected || item.hovered ? 'block' : 'none'
    }
    if (plate) {
      plate.style.left = `${item.screenX}px`
      plate.style.top = `${item.screenY}px`
    }
    if (nameEl) {
      const suffix = item.tone === 'corpse' ? ' (Corpse)' : item.tone === 'ally' ? ' (Ally)' : ''
      nameEl.textContent = `${item.name}${suffix}`
    }
    if (hpWrap && hpFill) {
      if (typeof item.hp === 'number' && typeof item.maxHp === 'number' && item.maxHp > 0 && item.tone !== 'corpse') {
        const pct = Math.max(0, Math.min(100, Math.round((item.hp / item.maxHp) * 100)))
        hpWrap.style.display = 'block'
        hpFill.style.width = `${pct}%`
      } else {
        hpWrap.style.display = 'none'
      }
    }
  }
}
