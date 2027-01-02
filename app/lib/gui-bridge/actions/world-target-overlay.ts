// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * World-Space Target Reticle, Floating Health Bars, `Alt` World Scanner,
 * Live Prowl Stealth Cones, Turn-Based Segmented AP Path & AoE Telegraphs,
 * and Top Initiative Ribbon (Milestone AH + Wave M2).
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import { escapeHtml } from '../dom-helpers'
import { buildTurnBasedApPathPreview, inferAoeBlastRadiusTiles } from '../data/lore-codex-and-tags'
import { getHeroTile } from './combat-vfx-overlay'
import { hasTileLineOfSight, tileKey } from './oracle-trap-los'

const TARGET_LAYER_ID = 'oa-world-target-layer'
const TACTICAL_SUBLAYER_ID = 'oa-world-tactical-sublayer'
const INITIATIVE_RIBBON_ID = 'oa-initiative-ribbon'

interface ProjectedEntity {
  readonly id: string
  readonly name: string
  readonly tileX: number
  readonly tileY: number
  readonly screenX: number
  readonly screenY: number
  readonly feetY: number
  readonly tone: 'hostile' | 'ally' | 'neutral' | 'corpse' | 'interactive'
  readonly hp?: number
  readonly maxHp?: number
  readonly badge?: string
  readonly hitInfo?: string
  readonly selected: boolean
  readonly hovered: boolean
}

let pointerX = -9999
let pointerY = -9999
let altScannerDown = false
let boundCanvas: HTMLCanvasElement | null = null
let boundMoveHandler: ((ev: PointerEvent) => void) | null = null
let boundDownHandler: ((ev: PointerEvent) => void) | null = null
let boundLeaveHandler: (() => void) | null = null
let boundKeyDownHandler: ((ev: KeyboardEvent) => void) | null = null
let boundKeyUpHandler: ((ev: KeyboardEvent) => void) | null = null
let boundBlurHandler: (() => void) | null = null
let refreshTimer: number | null = null

export function isAltWorldScannerActive(): boolean {
  return altScannerDown
}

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

function ensureTacticalSublayer(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  let sub = document.getElementById(TACTICAL_SUBLAYER_ID)
  if (!sub) {
    sub = document.createElement('div')
    sub.id = TACTICAL_SUBLAYER_ID
    sub.className = 'oa-world-tactical-sublayer'
    sub.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:24;'
    sub.setAttribute('aria-hidden', 'true')
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(sub)
  }
  return sub
}

function projectEntityFeet(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
): { x: number; y: number; visible: boolean; scale: number } | null {
  const clientAny = b.client as unknown as {
    scene?: {
      renderer?: {
        viewport?: {
          toScreen?: (x: number, y: number) => { x: number; y: number }
          scale?: { x?: number }
        }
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
  const visible = sx >= left - 40 && sx <= left + w + 40 && sy >= top + 24 && sy <= top + h - 96
  return { x: sx, y: sy, visible, scale: viewport.scale?.x ?? 1 }
}

function screenToHoverTile(b: AuthoritativeGuiBridge, sx: number, sy: number): readonly [number, number] | null {
  if (sx < -500 || sy < -500) return null
  const clientAny = b.client as unknown as {
    scene?: {
      renderer?: {
        viewport?: { toWorld?: (x: number, y: number) => { x: number; y: number } }
        canvas?: HTMLCanvasElement
      }
    }
  }
  const viewport = clientAny?.scene?.renderer?.viewport
  const canvas = clientAny?.scene?.renderer?.canvas
  if (!viewport || typeof viewport.toWorld !== 'function') return null
  const rect = canvas?.getBoundingClientRect()
  const localX = sx - (rect?.left ?? 0)
  const localY = sy - (rect?.top ?? 0)
  const wpt = viewport.toWorld(localX, localY)
  if (!wpt || !Number.isFinite(wpt.x) || !Number.isFinite(wpt.y)) return null
  // Inverse of worldX = (tx - ty) * 40, worldY = (tx + ty) * 20
  const tx = Math.round((wpt.x / 40 + wpt.y / 20) * 0.5)
  const ty = Math.round((wpt.y / 20 - wpt.x / 40) * 0.5)
  return [tx, ty]
}

function bindCanvasPointer(b: AuthoritativeGuiBridge): void {
  if (typeof window === 'undefined') return
  if (!boundKeyDownHandler) {
    boundKeyDownHandler = (ev: KeyboardEvent) => {
      if (ev.key === 'Alt') altScannerDown = true
    }
    boundKeyUpHandler = (ev: KeyboardEvent) => {
      if (ev.key === 'Alt') altScannerDown = false
    }
    boundBlurHandler = () => {
      altScannerDown = false
    }
    window.addEventListener('keydown', boundKeyDownHandler, { passive: true })
    window.addEventListener('keyup', boundKeyUpHandler, { passive: true })
    window.addEventListener('blur', boundBlurHandler, { passive: true })
  }
  const canvas = (
    b.client as unknown as { scene?: { renderer?: { canvas?: HTMLCanvasElement } } }
  )?.scene?.renderer?.canvas
  if (!canvas || canvas === boundCanvas) return
  unbindCanvasOnly()
  boundCanvas = canvas
  boundMoveHandler = (ev: PointerEvent) => {
    pointerX = ev.clientX
    pointerY = ev.clientY
    altScannerDown = ev.altKey
  }
  boundDownHandler = (ev: PointerEvent) => {
    if (ev.ctrlKey && ev.button === 0 && b.getEffectiveClientPresentation().tacticalOverlays) {
      const tile = screenToHoverTile(b, ev.clientX, ev.clientY)
      if (tile) {
        ev.preventDefault()
        ev.stopPropagation()
        void b.dispatchGameplay('tactical-ping', {
          kind: ev.shiftKey ? 'attack' : 'move',
          tileX: tile[0],
          tileY: tile[1],
        })
      }
    }
  }
  boundLeaveHandler = () => {
    pointerX = -9999
    pointerY = -9999
  }
  canvas.addEventListener('pointermove', boundMoveHandler, { passive: true })
  canvas.addEventListener('pointerdown', boundDownHandler)
  canvas.addEventListener('pointerleave', boundLeaveHandler, { passive: true })
}

function unbindCanvasOnly(): void {
  if (boundCanvas && boundMoveHandler) {
    boundCanvas.removeEventListener('pointermove', boundMoveHandler)
  }
  if (boundCanvas && boundDownHandler) {
    boundCanvas.removeEventListener('pointerdown', boundDownHandler)
  }
  if (boundCanvas && boundLeaveHandler) {
    boundCanvas.removeEventListener('pointerleave', boundLeaveHandler)
  }
  boundCanvas = null
  boundMoveHandler = null
  boundDownHandler = null
  boundLeaveHandler = null
  pointerX = -9999
  pointerY = -9999
}

function unbindCanvasPointer(): void {
  unbindCanvasOnly()
  if (typeof window !== 'undefined') {
    if (boundKeyDownHandler) window.removeEventListener('keydown', boundKeyDownHandler)
    if (boundKeyUpHandler) window.removeEventListener('keyup', boundKeyUpHandler)
    if (boundBlurHandler) window.removeEventListener('blur', boundBlurHandler)
  }
  boundKeyDownHandler = null
  boundKeyUpHandler = null
  boundBlurHandler = null
  altScannerDown = false
}

const cachedLayerHtml = new WeakMap<HTMLElement, string>()
let lastSeenDmBroadcastId = ''
let lastSeenDmClientMs = 0

function setCachedInnerHtml(el: HTMLElement, nextHtml: string): void {
  if (cachedLayerHtml.get(el) === nextHtml) return
  cachedLayerHtml.set(el, nextHtml)
  el.innerHTML = nextHtml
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
    document.getElementById(TACTICAL_SUBLAYER_ID)?.remove()
    document.getElementById(INITIATIVE_RIBBON_ID)?.remove()
  }
}

export function syncWorldTargetOverlay(b: AuthoritativeGuiBridge): void {
  const layer = ensureTargetLayer()
  const tacticalSub = ensureTacticalSublayer()
  if (!layer) return
  bindCanvasPointer(b)

  const pres = b.getEffectiveClientPresentation()
  const tacticalEnabled = pres.tacticalOverlays

  // Hide world markers when a fullscreen modal (World Map, Character Sheet, etc.) is open
  if (b.activeWindow !== 'none' && b.activeWindow !== 'dialogue') {
    if (layer.childElementCount > 0) layer.replaceChildren()
    if (tacticalSub && tacticalSub.childElementCount > 0) tacticalSub.replaceChildren()
    document.getElementById(INITIATIVE_RIBBON_ID)?.remove()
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
    if (tacticalSub && tacticalSub.childElementCount > 0) tacticalSub.replaceChildren()
    return
  }

  const vm = b.controller.viewModel
  const [heroX, heroY] = getHeroTile(b)
  const selected = vm.selectedTarget
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const toRender = new Map<string, ProjectedEntity>()
  const scanAll = tacticalEnabled && altScannerDown
  const prowling = tacticalEnabled && vm.prowling

  let bestHover: ProjectedEntity | null = null
  let bestHoverDist = 46

  const stealthOverlayHtml: string[] = []
  const initiativeActors: Array<{
    readonly id: string
    readonly name: string
    readonly tone: 'hero' | 'ally' | 'hostile'
    readonly hpPct: number
    readonly active: boolean
  }> = []

  if (tacticalEnabled && vm.inTurnBasedCombat) {
    const heroSnap = vm.snapshot?.actor
    const heroPct = Math.max(0, Math.min(100, Math.round(vm.healthVial.fillPercent)))
    initiativeActors.push({
      id: 'hero',
      name: b.heroIdentity.name,
      tone: 'hero',
      hpPct: heroPct,
      active: !vm.activeTurnActorId || vm.activeTurnActorId === (heroSnap?.actorId ?? '0'),
    })
  }

  const pickLocksRanks = b.getEffectiveSkillState('picklock').ranks
  let blockingTilesCache: Set<string> | null = null
  const getBlockingTiles = (): ReadonlySet<string> => {
    if (!blockingTilesCache) {
      blockingTilesCache = new Set<string>()
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        if (!base?.location) continue
        if (base.type === 'Wall' || (base.type === 'Portal' && !base.flags?.has?.('Open'))) {
          blockingTilesCache.add(tileKey(base.location.x ?? 0, base.location.y ?? 0))
        }
      }
    }
    return blockingTilesCache
  }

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
    const isSceneryLamp =
      prowling &&
      etype === 'Scenery' &&
      /StreetLamp|lantern|brazier|torch/i.test(
        String(
          (rec.visual as { classes?: { current?: { resourcePath?: string } } } | undefined)?.classes?.current
            ?.resourcePath ?? '',
        ),
      )

    if (
      etype !== 'Npc' &&
      etype !== 'Container' &&
      etype !== 'Portal' &&
      !(scanAll && (etype === 'Weapon' || etype === 'Armor' || etype === 'Ammo' || etype === 'Generic' || etype === 'Scroll' || etype === 'Key' || etype === 'Gold')) &&
      !isSceneryLamp
    ) {
      continue
    }
    if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue

    const tx = Math.round(base.location.x ?? 0)
    const ty = Math.round(base.location.y ?? 0)
    const tileDist = Math.hypot(tx - heroX, ty - heroY)
    if (tileDist > 26) continue

    const proj = projectEntityFeet(b, tx, ty)
    if (!proj || !proj.visible) continue

    if (isSceneryLamp) {
      const hour = vm.snapshot?.worldClock.hour ?? 10
      if (hour >= 18 || hour < 7) {
        const rx = Math.round(135 * proj.scale)
        const ry = Math.round(68 * proj.scale)
        stealthOverlayHtml.push(
          `<div class="oa-stealth-lamp-ring" style="left:${Math.round(proj.x)}px;top:${Math.round(proj.y)}px;width:${rx * 2}px;height:${ry * 2}px"></div>`,
        )
      }
      continue
    }

    const sp = String(rec.sourcePath ?? rec.id ?? '')
    if (!sp) continue

    const isSelected = Boolean(selected && (selected.id === sp || sp.includes(selected.id)))
    const stats = b.retailCombatStats.get(sp)
    const isWounded = Boolean(stats && stats.hp > 0 && stats.hp < stats.maxHp)
    const canHover = pointerX > -1000 && pointerY > -1000

    const critter = rec.critter as { deathTime?: number } | undefined
    const isDead =
      etype === 'Npc' &&
      ((critter?.deathTime ?? 0) > 0 || (base.health?.damage ?? 0) >= 1000 || (stats !== undefined && stats.hp <= 0))
    const isFollower = followers.has(rec)
    const name = isSelected && selected?.name ? selected.name : b.resolveEntityDisplayName(rec)
    const isHostile =
      etype === 'Npc' &&
      !isDead &&
      !isFollower &&
      (Boolean(isSelected && selected?.hostile) ||
        Boolean(stats) ||
        /wolf|kite|rat|bear|spider|zombie|skeleton|ghoul|bandit|thief|rogue|beast|stalker|demon|kerghan|warven/i.test(
          name,
        ))

    // Live Prowl Stealth Cone / Detection Aura around living non-ally NPCs
    if (prowling && etype === 'Npc' && !isDead && !isFollower && tileDist <= 15) {
      const alertTone = tileDist <= 5 ? 'danger' : isHostile ? 'hostile' : 'watch'
      const coneW = Math.round((isHostile ? 190 : 150) * proj.scale)
      const coneH = Math.round(coneW * 0.52)
      stealthOverlayHtml.push(
        `<div class="oa-stealth-cone oa-stealth-cone--${alertTone}" style="left:${Math.round(proj.x)}px;top:${Math.round(proj.y)}px;width:${coneW}px;height:${coneH}px"></div>`,
      )
    }

    // Populate Turn-Based Initiative Ribbon participants
    if (tacticalEnabled && vm.inTurnBasedCombat && etype === 'Npc' && !isDead && (isFollower || isHostile) && tileDist <= 18) {
      const curHp = stats?.hp ?? 30
      const mHp = Math.max(1, stats?.maxHp ?? 30)
      if (initiativeActors.length < 9) {
        initiativeActors.push({
          id: sp,
          name,
          tone: isFollower ? 'ally' : 'hostile',
          hpPct: Math.max(0, Math.min(100, Math.round((curHp / mHp) * 100))),
          active: vm.activeTurnActorId === sp,
        })
      }
    }

    if (!scanAll && !isSelected && !isWounded && !canHover) continue

    const tone: ProjectedEntity['tone'] =
      etype !== 'Npc'
        ? 'interactive'
        : isDead
          ? 'corpse'
          : isFollower
            ? 'ally'
            : isHostile
              ? 'hostile'
              : 'neutral'

    let badge: string | undefined
    if (scanAll) {
      if (etype === 'Portal') {
        const portal = (rec.portal ?? (rec as { Portal?: unknown }).Portal) as
          | { lockDifficulty?: number; flags?: { has?: (f: string) => boolean } }
          | undefined
        const locked = Boolean(portal?.flags?.has?.('Locked') || (portal?.lockDifficulty ?? 0) > 0)
        const dc = portal?.lockDifficulty ?? 0
        badge = locked
          ? `🔒 Lock${dc > 0 ? ` DC ${dc}` : ''}${pickLocksRanks * 20 >= dc ? ' (Pickable)' : ''}`
          : '🚪 Open/Unlocked'
      } else if (etype === 'Container') {
        badge = '📦 Container'
      } else if (etype !== 'Npc') {
        badge = '✦ Loot'
      } else if (!isDead) {
        const isTechNpc = /gunsmith|inventor|smith|engineer|mechanized|automaton|bates|guard|constable|doctor/i.test(name)
        const isMageNpc = /mage|wizard|necromancer|shaman|priest|acolyte|wise woman|elf|elven|elemental/i.test(name)
        badge = isTechNpc ? '⚙ Tech' : isMageNpc ? '✦ Magick' : isFollower ? '★ Companion' : undefined
      }
    }

    const hp = isSelected && selected?.hp !== undefined ? selected.hp : stats?.hp
    const maxHp = isSelected && selected?.maxHp !== undefined ? selected.maxHp : stats?.maxHp

    const item: ProjectedEntity = {
      id: sp,
      name,
      tileX: tx,
      tileY: ty,
      screenX: Math.round(proj.x),
      screenY: Math.round(proj.y - (etype === 'Npc' ? 54 : 34)),
      feetY: Math.round(proj.y - 6),
      tone,
      hp,
      maxHp,
      ...(badge ? { badge } : {}),
      selected: isSelected,
      hovered: false,
    }

    if (scanAll || isSelected || isWounded) {
      toRender.set(sp, item)
    }

    if (canHover) {
      const cursorDist = Math.hypot(pointerX - proj.x, pointerY - (proj.y - 26))
      if (cursorDist < bestHoverDist) {
        bestHoverDist = cursorDist
        let hitInfo: string | undefined
        if (tacticalEnabled && isHostile && !isDead) {
          const hasLoS = hasTileLineOfSight([heroX, heroY], [tx, ty], getBlockingTiles())
          const combatRanks = Math.max(
            b.getEffectiveSkillState('melee').ranks,
            b.getEffectiveSkillState('firearms').ranks,
            b.getEffectiveSkillState('bow').ranks,
          )
          const rawChance = Math.max(15, Math.min(95, Math.round(52 + combatRanks * 9 - Math.max(0, tileDist - 2) * 3 - (hasLoS ? 0 : 35))))
          hitInfo = `${rawChance}% Hit · ${Math.round(tileDist)}t · ${hasLoS ? 'Clear LoF' : 'Cover/Blocked'}`
        }
        bestHover = { ...item, hovered: true, ...(hitInfo ? { hitInfo } : {}) }
      }
    }
  }

  if (bestHover) {
    const existing = toRender.get(bestHover.id)
    toRender.set(
      bestHover.id,
      existing ? { ...existing, hovered: true, ...(bestHover.hitInfo ? { hitInfo: bestHover.hitInfo } : {}) } : bestHover,
    )
  }

  // Turn-Based Segmented AP Path Telegraph & AoE Blast Ring
  if (tacticalSub) {
    if (!tacticalEnabled) {
      if (tacticalSub.childElementCount > 0) {
        tacticalSub.replaceChildren()
        cachedLayerHtml.set(tacticalSub, '')
      }
    } else {
      const hoverTile = screenToHoverTile(b, pointerX, pointerY)
      if (vm.inTurnBasedCombat && hoverTile && !bestHover) {
        const steps = buildTurnBasedApPathPreview({
          fromTile: [heroX, heroY],
          toTile: hoverTile,
          remainingAp: vm.remainingAp,
          attackApCost: 4,
        })
        for (let i = 0; i < steps.length; i++) {
          const st = steps[i]!
          const pt = projectEntityFeet(b, st.tileX, st.tileY)
          if (!pt || !pt.visible) continue
          const isLast = i === steps.length - 1
          stealthOverlayHtml.push(
            `<div class="oa-ap-path-pip oa-ap-path-pip--${st.status}${isLast ? ' is-dest' : ''}" style="left:${Math.round(pt.x)}px;top:${Math.round(pt.y)}px">${
              isLast
                ? `<span class="oa-ap-path-label">${st.cumulativeAp} AP · ${
                    st.status === 'can-attack'
                      ? `${vm.remainingAp - st.cumulativeAp} AP left (Attack OK)`
                      : st.status === 'move-only'
                        ? 'Move Only'
                        : 'Out of AP'
                  }</span>`
                : ''
            }</div>`,
          )
        }
      }

      // AoE Blast & Friendly-Fire Ring when an explosive / AoE spell is readied on hotbar slot 0 or equipped weapon
      const activeWeaponLabel = b.localEquippedSlots.get('weapon')?.label ?? ''
      const activeHotbarLabel = vm.hotbar.find(s => s.kind === 'spell' || s.kind === 'item')?.label ?? ''
      const aoeTiles =
        inferAoeBlastRadiusTiles(activeWeaponLabel) || (altScannerDown ? inferAoeBlastRadiusTiles(activeHotbarLabel) : 0)
      if (aoeTiles > 0 && hoverTile) {
        const centerPt = projectEntityFeet(b, hoverTile[0], hoverTile[1])
        if (centerPt && centerPt.visible) {
          const rx = Math.round(aoeTiles * 54 * centerPt.scale)
          const ry = Math.round(rx * 0.5)
          const hitsHeroOrAlly = Math.hypot(hoverTile[0] - heroX, hoverTile[1] - heroY) <= aoeTiles
          stealthOverlayHtml.push(
            `<div class="oa-aoe-blast-ring${hitsHeroOrAlly ? ' is-friendly-fire' : ''}" style="left:${Math.round(centerPt.x)}px;top:${Math.round(centerPt.y)}px;width:${rx * 2}px;height:${ry * 2}px"><span class="oa-aoe-blast-tag">${aoeTiles}t Blast${hitsHeroOrAlly ? ' ⚠ Friendly Fire' : ''}</span></div>`,
          )
        }
      }

      // Wave M5: Spatial Combat Bubbles, Tactical Ground Pings, Clockwork Vendor Stalls & Live DM / Co-op Eavesdrop
      const snapMmo = vm.snapshot
      if (snapMmo?.combatBubbles) {
        for (const bub of snapMmo.combatBubbles) {
          const bPt = projectEntityFeet(b, bub.centerTile[0], bub.centerTile[1])
          if (!bPt || !bPt.visible) continue
          const rx = Math.round(bub.radiusTiles * 38 * bPt.scale)
          const ry = Math.round(rx * 0.5)
          stealthOverlayHtml.push(
            `<div class="oa-combat-bubble-ring" style="left:${Math.round(bPt.x)}px;top:${Math.round(bPt.y)}px;width:${rx * 2}px;height:${ry * 2}px"><span class="oa-aoe-blast-tag">⚔ Combat Bubble (${bub.participantIds.length} · Rd ${bub.round})</span></div>`,
          )
        }
      }
      if (snapMmo?.tacticalPings) {
        for (const ping of snapMmo.tacticalPings) {
          const pPt = projectEntityFeet(b, ping.tile[0], ping.tile[1])
          if (!pPt || !pPt.visible) continue
          const safeKind =
            ping.kind === 'attack' || ping.kind === 'trap' || ping.kind === 'loot' || ping.kind === 'wait'
              ? ping.kind
              : 'move'
          stealthOverlayHtml.push(
            `<div class="oa-tactical-ping oa-tactical-ping--${safeKind}" style="left:${Math.round(pPt.x)}px;top:${Math.round(pPt.y)}px"><span>${escapeHtml(ping.senderName)}: ${escapeHtml(ping.label)}</span></div>`,
          )
        }
      }
      if (snapMmo?.clockworkVendors) {
        const curMapName = String((b.client as unknown as { map?: { id?: string; name?: string } })?.map?.id ?? '')
        for (const vend of snapMmo.clockworkVendors) {
          if (curMapName && vend.mapId && vend.mapId !== curMapName) continue
          const vPt = projectEntityFeet(b, vend.tile[0], vend.tile[1])
          if (!vPt || !vPt.visible) continue
          stealthOverlayHtml.push(
            `<div class="oa-tactical-ping oa-tactical-ping--loot" style="left:${Math.round(vPt.x)}px;top:${Math.round(vPt.y - 38)}px"><span>⚙ ${escapeHtml(vend.stallTitle)} (${vend.listings.length} wares)</span></div>`,
          )
        }
      }
      if (snapMmo?.dmBroadcast) {
        const nowClient = typeof performance !== 'undefined' ? performance.now() : Date.now()
        if (snapMmo.dmBroadcast.id !== lastSeenDmBroadcastId) {
          lastSeenDmBroadcastId = snapMmo.dmBroadcast.id
          lastSeenDmClientMs = nowClient
        }
        if (nowClient - lastSeenDmClientMs < 14000) {
          stealthOverlayHtml.push(
            `<div class="oa-dm-live-banner"><strong>🎭 ${escapeHtml(snapMmo.dmBroadcast.npcName)}:</strong> &ldquo;${escapeHtml(snapMmo.dmBroadcast.text)}&rdquo;</div>`,
          )
        }
      }

      setCachedInnerHtml(tacticalSub, stealthOverlayHtml.join(''))
    }
  }

  // Top-of-Screen Initiative Ribbon during Turn-Based / Fast Turn-Based combat
  if (typeof document !== 'undefined') {
    let ribbon = document.getElementById(INITIATIVE_RIBBON_ID)
    if (tacticalEnabled && vm.inTurnBasedCombat && initiativeActors.length > 0) {
      if (!ribbon) {
        ribbon = document.createElement('div')
        ribbon.id = INITIATIVE_RIBBON_ID
        ribbon.className = 'oa-initiative-ribbon'
        ;(document.getElementById('gui') ?? document.body).appendChild(ribbon)
      }
      setCachedInnerHtml(
        ribbon,
        `<span class="oa-init-hdr">⚔ Turn Order (${vm.remainingAp}/${vm.maxAp} AP)</span>` +
          initiativeActors
            .map(
              a =>
                `<div class="oa-init-card oa-init-card--${a.tone}${a.active ? ' is-active' : ''}" title="${escapeHtml(a.name)} (${a.hpPct}% HP)">
                  <span class="oa-init-name">${escapeHtml(a.name.slice(0, 14))}</span>
                  <span class="oa-init-hp"><span style="width:${a.hpPct}%"></span></span>
                </div>`,
            )
            .join(''),
      )
    } else {
      ribbon?.remove()
    }
  }

  // Reconcile DOM nodes cleanly by entity id
  const activeIds = new Set<string>(toRender.keys())
  for (const child of [...layer.children]) {
    const id = child.getAttribute('data-entity-id') ?? ''
    if (!activeIds.has(id)) child.remove()
  }

  const isDialogueActive = Boolean(
    b.activeRetailDialogue ||
      b.latestConversation?.status === 'ready' ||
      b.controller.viewModel.snapshot?.activeDialogue?.pendingVote,
  )
  for (const [id, item] of toRender) {
    let node = layer.querySelector<HTMLElement>(`[data-entity-id="${CSS.escape(id)}"]`)
    if (!node) {
      node = document.createElement('div')
      node.setAttribute('data-entity-id', id)
      node.innerHTML = `<div class="oa-target-ring"></div><div class="oa-target-plate"><div class="oa-target-name"></div><div class="oa-target-meta"></div><div class="oa-target-hp"><div class="oa-target-hp-fill"></div></div></div>`
      layer.appendChild(node)
    }
    node.className = `oa-target-marker oa-target-marker--${item.tone}${item.selected ? ' is-selected' : ''}${item.hovered ? ' is-hovered' : ''}`
    const ring = node.querySelector<HTMLElement>('.oa-target-ring')
    const plate = node.querySelector<HTMLElement>('.oa-target-plate')
    const nameEl = node.querySelector<HTMLElement>('.oa-target-name')
    const metaEl = node.querySelector<HTMLElement>('.oa-target-meta')
    const hpWrap = node.querySelector<HTMLElement>('.oa-target-hp')
    const hpFill = node.querySelector<HTMLElement>('.oa-target-hp-fill')

    if (ring) {
      ring.style.left = `${item.screenX}px`
      ring.style.top = `${item.feetY}px`
      ring.style.display = item.selected || item.hovered || scanAll ? 'block' : 'none'
    }
    if (plate) {
      plate.style.left = `${item.screenX}px`
      plate.style.top = `${item.screenY}px`
      plate.style.display = isDialogueActive ? 'none' : ''
    }
    if (nameEl) {
      const suffix = item.tone === 'corpse' ? ' (Corpse)' : item.tone === 'ally' ? ' (Ally)' : ''
      nameEl.textContent = `${item.name}${suffix}`
    }
    if (metaEl) {
      const metaText = [item.badge, item.hitInfo].filter(Boolean).join(' · ')
      metaEl.textContent = metaText
      metaEl.style.display = metaText ? 'block' : 'none'
    }
    if (hpWrap && hpFill) {
      if (
        typeof item.hp === 'number' &&
        typeof item.maxHp === 'number' &&
        item.maxHp > 0 &&
        item.tone !== 'corpse' &&
        item.tone !== 'interactive'
      ) {
        const pct = Math.max(0, Math.min(100, Math.round((item.hp / item.maxHp) * 100)))
        hpWrap.style.display = 'block'
        hpFill.style.width = `${pct}%`
      } else {
        hpWrap.style.display = 'none'
      }
    }
  }
}
