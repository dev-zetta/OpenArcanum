// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * World-Space Combat Visual FX & Floating Feedback Overlay (Milestone AG).
 *
 * Renders non-blocking, GPU-animated combat juice in screen space projected
 * from isometric tile coordinates:
 *  - Floating damage, critical hit, miss, heal, status, and XP numbers
 *  - PixiJS actor sprite hit-flash / arcane-flash / heal-flash tint pulse
 *  - Ranged projectile tracers (firearm / bow / thrown / arcane bolt)
 *  - Impact burst rings (melee slash, arcane shockwave, heal aura)
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'

export type CombatFloatKind = 'damage' | 'crit' | 'miss' | 'spell' | 'heal' | 'xp' | 'status' | 'follower' | 'enemy-hit'

export type CombatBurstKind = 'melee' | 'ranged' | 'arcane' | 'fire' | 'heal'

interface ScreenPoint {
  readonly x: number
  readonly y: number
}

const VFX_LAYER_ID = 'oa-combat-vfx-layer'

function ensureVfxLayer(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  let layer = document.getElementById(VFX_LAYER_ID)
  if (!layer) {
    layer = document.createElement('div')
    layer.id = VFX_LAYER_ID
    layer.className = 'oa-combat-vfx-layer'
    layer.setAttribute('aria-hidden', 'true')
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(layer)
  }
  return layer
}

export function disposeCombatVfxLayer(): void {
  if (typeof document === 'undefined') return
  document.getElementById(VFX_LAYER_ID)?.remove()
}

/** Projects an isometric tile `(tileX, tileY)` to viewport screen coordinates. */
export function projectTileToScreen(b: AuthoritativeGuiBridge, tileX: number, tileY: number): ScreenPoint {
  const clientAny = b.client as unknown as {
    scene?: {
      renderer?: {
        viewport?: {
          toScreen?: (x: number, y: number) => { x: number; y: number }
        }
        canvas?: HTMLCanvasElement
      }
    }
  }
  const viewport = clientAny?.scene?.renderer?.viewport
  const canvas = clientAny?.scene?.renderer?.canvas
  if (viewport && typeof viewport.toScreen === 'function') {
    const worldX = (tileX - tileY) * 40
    const worldY = (tileX + tileY) * 20
    const pt = viewport.toScreen(worldX, worldY)
    if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
      const rect = canvas?.getBoundingClientRect()
      const left = rect?.left ?? 0
      const top = rect?.top ?? 0
      const w = rect?.width ?? window.innerWidth
      const h = rect?.height ?? window.innerHeight
      return {
        x: Math.max(48, Math.min(left + w - 48, left + pt.x)),
        y: Math.max(64, Math.min(top + h - 140, top + pt.y - 44)),
      }
    }
  }
  return {
    x: Math.round((typeof window !== 'undefined' ? window.innerWidth : 1280) * 0.5),
    y: Math.round((typeof window !== 'undefined' ? window.innerHeight : 900) * 0.44),
  }
}

export function getHeroTile(b: AuthoritativeGuiBridge): readonly [number, number] {
  const loc = (b.client as unknown as { player?: { base?: { location?: { x?: number; y?: number } } } })?.player?.base
    ?.location
  return [Math.round(loc?.x ?? 0), Math.round(loc?.y ?? 0)]
}

/** Spawns a floating combat number / callout at a world tile coordinate. */
export function spawnFloatingCombatText(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
  text: string,
  kind: CombatFloatKind,
  options?: { readonly offsetX?: number; readonly offsetY?: number; readonly delayMs?: number },
): void {
  const layer = ensureVfxLayer()
  if (!layer) return
  const pt = projectTileToScreen(b, tileX, tileY)
  const jitterX = (options?.offsetX ?? 0) + Math.round((Math.random() - 0.5) * 22)
  const jitterY = options?.offsetY ?? 0
  const delayMs = options?.delayMs ?? 0

  const spawn = () => {
    const el = document.createElement('div')
    el.className = `oa-combat-float oa-combat-float--${kind}`
    el.textContent = text
    el.style.left = `${Math.round(pt.x + jitterX)}px`
    el.style.top = `${Math.round(pt.y + jitterY)}px`
    layer.appendChild(el)
    window.setTimeout(() => el.remove(), 1150)
  }

  if (delayMs > 0) {
    window.setTimeout(spawn, delayMs)
  } else {
    spawn()
  }
}

/** Briefly flashes a PixiJS actor sprite with a hit/spell/heal tint. */
export function flashActorSprite(entity: Record<string, unknown> | null | undefined, tintHex: number, durationMs = 150): void {
  if (!entity) return
  const sprite = (
    entity.visual as
      | { classes?: { current?: { sprite?: { iso?: { tint?: number } } } } }
      | undefined
  )?.classes?.current?.sprite?.iso
  if (!sprite || typeof sprite.tint !== 'number') return
  const prevTint = sprite.tint
  sprite.tint = tintHex
  window.setTimeout(() => {
    if (sprite.tint === tintHex) sprite.tint = prevTint
  }, durationMs)
}

/** Draws a fast directional projectile / spell beam tracer between two world tiles. */
export function spawnProjectileTracer(
  b: AuthoritativeGuiBridge,
  fromTile: readonly [number, number],
  toTile: readonly [number, number],
  style: 'firearm' | 'bow' | 'thrown' | 'arcane' | 'fire',
): void {
  const layer = ensureVfxLayer()
  if (!layer) return
  const a = projectTileToScreen(b, fromTile[0], fromTile[1])
  const c = projectTileToScreen(b, toTile[0], toTile[1])
  const dx = c.x - a.x
  const dy = c.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 6) return
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI

  const beam = document.createElement('div')
  beam.className = `oa-combat-tracer oa-combat-tracer--${style}`
  beam.style.left = `${Math.round(a.x)}px`
  beam.style.top = `${Math.round(a.y)}px`
  beam.style.width = `${Math.round(len)}px`
  beam.style.transform = `rotate(${angleDeg.toFixed(2)}deg)`
  layer.appendChild(beam)
  window.setTimeout(() => beam.remove(), 260)

  // Travelling GPU-animated projectile orb/bolt along the exact trajectory
  const durationMs = Math.max(120, Math.min(260, Math.round(len * 0.45)))
  const bolt = document.createElement('div')
  const boltColor =
    style === 'firearm'
      ? '#ffd866'
      : style === 'bow'
        ? '#e8d29c'
        : style === 'fire'
          ? '#ff6b2b'
          : style === 'arcane'
            ? '#74d0ff'
            : '#d8dee9'
  const boltSize = style === 'fire' ? 10 : style === 'bow' ? 12 : 7
  bolt.style.position = 'absolute'
  bolt.style.left = `${Math.round(a.x - boltSize / 2)}px`
  bolt.style.top = `${Math.round(a.y - boltSize / 2)}px`
  bolt.style.width = `${style === 'bow' ? 14 : boltSize}px`
  bolt.style.height = `${style === 'bow' ? 3 : boltSize}px`
  bolt.style.borderRadius = style === 'bow' ? '2px' : '50%'
  bolt.style.background = boltColor
  bolt.style.boxShadow = `0 0 10px ${boltColor}, 0 0 4px #ffffff`
  bolt.style.pointerEvents = 'none'
  bolt.style.transformOrigin = 'center'
  layer.appendChild(bolt)
  if (typeof bolt.animate === 'function') {
    bolt.animate(
      [
        { transform: `translate(0px, 0px) rotate(${angleDeg.toFixed(1)}deg) scale(1)` },
        { transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px) rotate(${angleDeg.toFixed(1)}deg) scale(1.15)` },
      ],
      { duration: durationMs, easing: 'linear', fill: 'forwards' },
    )
  }
  window.setTimeout(() => bolt.remove(), durationMs + 40)

  // Muzzle flash for firearms & fire weapons
  if (style === 'firearm' || style === 'fire') {
    const flash = document.createElement('div')
    flash.style.position = 'absolute'
    flash.style.left = `${Math.round(a.x - 10)}px`
    flash.style.top = `${Math.round(a.y - 10)}px`
    flash.style.width = '20px'
    flash.style.height = '20px'
    flash.style.borderRadius = '50%'
    flash.style.background = 'radial-gradient(circle, #ffffff 0%, #ffbb33 55%, transparent 100%)'
    flash.style.pointerEvents = 'none'
    layer.appendChild(flash)
    window.setTimeout(() => flash.remove(), 110)
  }
}

/** Spawns an expanding radial impact ring at a target tile. */
export function spawnImpactBurst(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
  kind: CombatBurstKind,
): void {
  const layer = ensureVfxLayer()
  if (!layer) return
  const pt = projectTileToScreen(b, tileX, tileY)
  const burst = document.createElement('div')
  burst.className = `oa-combat-burst oa-combat-burst--${kind}`
  burst.style.left = `${Math.round(pt.x)}px`
  burst.style.top = `${Math.round(pt.y)}px`
  layer.appendChild(burst)
  window.setTimeout(() => burst.remove(), 420)
}
