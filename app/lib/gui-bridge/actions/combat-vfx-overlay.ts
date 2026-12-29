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
import { resolveArchiveSpellSfxCue } from '../data/archive-sound-catalog'
import { computeOracleSightRadius, hasTileLineOfSight, tileKey } from './oracle-trap-los'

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
    layer.style.contain = 'layout style paint'
    layer.setAttribute('aria-hidden', 'true')
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(layer)
  }
  return layer
}

export function disposeCombatVfxLayer(): void {
  if (typeof document === 'undefined') return
  document.getElementById(VFX_LAYER_ID)?.remove()
  document.getElementById(GROUND_DROP_LAYER_ID)?.remove()
  document.getElementById(TRAP_MARKER_LAYER_ID)?.remove()
  document.getElementById(DUNGEON_LOS_LAYER_ID)?.remove()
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

const FLOAT_POOL_SIZE = 24
let floatPoolElements: HTMLDivElement[] = []
let floatPoolTimers: number[] = []
let floatPoolCursor = 0
let floatPoolLayerRef: HTMLElement | null = null
const floatTileCooldown = new Map<number, number>()

function acquirePooledFloatElement(layer: HTMLElement): { el: HTMLDivElement; slot: number } {
  if (floatPoolLayerRef !== layer || floatPoolElements.length !== FLOAT_POOL_SIZE) {
    floatPoolElements = []
    floatPoolTimers = new Array(FLOAT_POOL_SIZE).fill(0)
    floatPoolCursor = 0
    floatPoolLayerRef = layer
    for (let i = 0; i < FLOAT_POOL_SIZE; i++) {
      const el = document.createElement('div')
      el.className = 'oa-combat-float'
      el.style.left = '0px'
      el.style.top = '0px'
      el.style.opacity = '0'
      el.style.animation = 'none'
      el.style.willChange = 'transform, opacity'
      layer.appendChild(el)
      floatPoolElements.push(el)
    }
  }
  const slot = floatPoolCursor
  floatPoolCursor = (floatPoolCursor + 1) % FLOAT_POOL_SIZE
  if (floatPoolTimers[slot]) {
    window.clearTimeout(floatPoolTimers[slot])
    floatPoolTimers[slot] = 0
  }
  return { el: floatPoolElements[slot]!, slot }
}

/** Spawns a floating combat number / callout at a world tile coordinate using a zero-layout GPU-composited 24-node pool. */
export function spawnFloatingCombatText(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
  text: string,
  kind: CombatFloatKind,
  options?: { readonly offsetX?: number; readonly offsetY?: number; readonly delayMs?: number },
): void {
  if (!b.getEffectiveClientPresentation().floatingCombatText) return
  const layer = ensureVfxLayer()
  if (!layer) return
  const delayMs = options?.delayMs ?? 0
  if (delayMs === 0) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const packedKey = ((tileX & 0xffff) << 16) | (tileY & 0xffff)
    const lastAt = floatTileCooldown.get(packedKey) ?? -1e9
    if (now - lastAt < 140) return
    floatTileCooldown.set(packedKey, now)
  }
  const pt = projectTileToScreen(b, tileX, tileY)
  const jitterX = (options?.offsetX ?? 0) + Math.round((Math.random() - 0.5) * 22)
  const jitterY = options?.offsetY ?? 0

  const spawn = () => {
    const currentLayer = ensureVfxLayer()
    if (!currentLayer) return
    const { el, slot } = acquirePooledFloatElement(currentLayer)
    const x = Math.round(pt.x + jitterX)
    const y = Math.round(pt.y + jitterY)
    el.className = `oa-combat-float oa-combat-float--${kind}`
    el.textContent = text
    el.style.transition = 'none'
    el.style.opacity = '1'
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`
    requestAnimationFrame(() => {
      el.style.transition = 'transform 620ms ease-out, opacity 620ms ease-in'
      el.style.transform = `translate3d(${x}px, ${y - 26}px, 0)`
      el.style.opacity = '0'
    })
    floatPoolTimers[slot] = window.setTimeout(() => {
      el.style.opacity = '0'
      floatPoolTimers[slot] = 0
    }, 650)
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

type SceneVfxHandle = {
  spawnBurst: (
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs?: number,
    archetype?: number,
    delayMs?: number,
    gain?: number,
  ) => void
  spawnProjectile: (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    colorA: string | number,
    colorB: string | number,
    durationMs?: number,
    thicknessPx?: number,
    archetype?: number,
  ) => void
  spawnSpellCast?: (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    college: string | undefined,
    spellName: string,
    colorA: string | number,
    colorB: string | number,
    options?: { readonly aoe?: boolean; readonly selfOnly?: boolean },
  ) => unknown
  spawnGroundHazard: (
    id: string,
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs?: number,
    archetype?: number,
  ) => void
  syncAura: (id: string, worldX: number, worldY: number, colorA: string | number, colorB: string | number, radiusPx?: number) => void
  clearAura: (id: string) => void
  getStats?: () => Record<string, unknown>
}

function getGpuVfx(b: AuthoritativeGuiBridge): SceneVfxHandle | null {
  try {
    const scene = (b.client as unknown as { scene?: { ensureVfx?: () => SceneVfxHandle | null } })?.scene
    return scene?.ensureVfx?.() ?? null
  } catch {
    return null
  }
}

function tileToWorldXY(tileX: number, tileY: number, liftY = 0): readonly [number, number] {
  return [(tileX - tileY) * 40, (tileX + tileY) * 20 - liftY]
}

/** Draws a GPU-shader (WebGPU WGSL / WebGL2 GLSL) projectile or spell beam between two world tiles. */
export function spawnProjectileTracer(
  b: AuthoritativeGuiBridge,
  fromTile: readonly [number, number],
  toTile: readonly [number, number],
  style: 'firearm' | 'bow' | 'thrown' | 'arcane' | 'fire',
): void {
  const gpu = getGpuVfx(b)
  if (gpu) {
    const [fx, fy] = tileToWorldXY(fromTile[0], fromTile[1], 32)
    const [tx, ty] = tileToWorldXY(toTile[0], toTile[1], 28)
    const palette: Record<typeof style, readonly [string, string, number]> = {
      firearm: ['#fff4b8', '#ff8822', 26],
      bow: ['#f5dfb0', '#a87c38', 18],
      thrown: ['#e0e8ff', '#7c94c8', 22],
      arcane: ['#a8d8ff', '#4b7bff', 38],
      fire: ['#ffdc6e', '#ff3b14', 42],
    }
    const [cA, cB, thick] = palette[style]
    gpu.spawnProjectile(fx, fy, tx, ty, cA, cB, style === 'firearm' ? 190 : 280, thick)
    if (style === 'firearm' || style === 'fire' || style === 'arcane') {
      const sceneAny = (
        b.client as unknown as {
          scene?: {
            spawnTransientPointLight?: (opts: {
              tileX: number
              tileY: number
              rgb: readonly [number, number, number]
              durationMs?: number
            }) => void
          }
        }
      ).scene
      const flashRgb: readonly [number, number, number] =
        style === 'arcane' ? [120, 195, 255] : style === 'fire' ? [255, 130, 45] : [255, 225, 140]
      sceneAny?.spawnTransientPointLight?.({
        tileX: fromTile[0],
        tileY: fromTile[1],
        rgb: flashRgb,
        durationMs: style === 'firearm' ? 200 : 320,
      })
    }
    return
  }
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

export type HitMaterialArchetype = 'mechanical' | 'stone-bone' | 'spectral' | 'organic'

const activeIsoRecoils = new WeakMap<object, { baseX: number; baseY: number; timerId: number }>()

export function classifyTargetHitMaterial(targetName: string): HitMaterialArchetype {
  const norm = targetName.trim()
  if (/automaton|arachnid|mechanized|clockwork|turret|decoy|steam|engine|medical|tesla|gadget/i.test(norm)) {
    return 'mechanical'
  }
  if (/golem|elemental|ore|rock|stone|skeleton|lich|statue|crystal/i.test(norm)) {
    return 'stone-bone'
  }
  if (/ghost|wraith|spirit|phantom|shade|spectre|demon|void|banshee/i.test(norm)) {
    return 'spectral'
  }
  return 'organic'
}

/** Spawns material-aware directional splatter/sparks (blood vs. Automaton oil & brass gears vs. stone shards) and micro hit-stop recoil. */
export function spawnMaterialHitImpact(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
  options?: { readonly targetName?: string; readonly critical?: boolean },
): void {
  const pres = b.getEffectiveClientPresentation()
  if (!pres.steampunkParticles) return
  const layer = ensureVfxLayer()
  if (!layer) return

  // Resolve target entity at or adjacent to (tileX, tileY) for material classification & micro hit-stop
  let matchedName = options?.targetName ?? ''
  let matchedIso: { position?: { x: number; y: number } } | null = null
  const entities = (
    b.client as unknown as {
      world?: { entityManager?: { entities?: Map<string, Record<string, unknown>> } }
    }
  )?.world?.entityManager?.entities
  if (entities) {
    for (const ent of entities.values()) {
      const loc = (ent.base as { location?: { x?: number; y?: number }; type?: string } | undefined)?.location
      if (!loc) continue
      if (Math.abs(Math.round(loc.x ?? -999) - tileX) <= 1 && Math.abs(Math.round(loc.y ?? -999) - tileY) <= 1) {
        const typ = String((ent.base as { type?: string } | undefined)?.type ?? '')
        if (typ === 'Npc' || typ === 'PC' || typ === 'Critter') {
          if (!matchedName) matchedName = b.resolveEntityDisplayName(ent) || ''
          matchedIso =
            ((ent.visual as { classes?: { current?: { sprite?: { iso?: { position?: { x: number; y: number } } } } } } | undefined)
              ?.classes?.current?.sprite?.iso) ?? null
          break
        }
      }
    }
  }

  // Micro hit-stop / recoil nudge on critical or heavy impacts (drift-safe under rapid overlapping hits)
  if (matchedIso?.position && !(matchedIso as { destroyed?: boolean }).destroyed) {
    const isoRef = matchedIso
    const pos = isoRef.position!
    const existingRecoil = activeIsoRecoils.get(isoRef)
    const baseX = existingRecoil ? existingRecoil.baseX : pos.x
    const baseY = existingRecoil ? existingRecoil.baseY : pos.y
    if (existingRecoil) window.clearTimeout(existingRecoil.timerId)
    const nudge = options?.critical ? 5 : 2.5
    pos.x = baseX + (Math.random() > 0.5 ? nudge : -nudge)
    pos.y = baseY - nudge * 0.6
    const timerId = window.setTimeout(() => {
      activeIsoRecoils.delete(isoRef)
      if ((isoRef as { destroyed?: boolean }).destroyed || !isoRef.position) return
      if (Math.abs(isoRef.position.x - baseX) <= 8) isoRef.position.x = baseX
      if (Math.abs(isoRef.position.y - baseY) <= 8) isoRef.position.y = baseY
    }, 45)
    activeIsoRecoils.set(isoRef, { baseX, baseY, timerId })
  }

  const mat = classifyTargetHitMaterial(matchedName)
  const pt = projectTileToScreen(b, tileX, tileY)
  const shardCount = options?.critical ? 8 : 5
  const palette: Record<HitMaterialArchetype, readonly [string, string, string]> = {
    mechanical: ['#ffd86b', '#ff8c24', '2px'], // Brass gear sparks & hot oil
    'stone-bone': ['#e3ddd0', '#968e7e', '1px'], // Stone / bone chips
    spectral: ['#d8a6ff', '#6a35d4', '50%'], // Ectoplasmic wisps
    organic: ['#e0241e', '#6e0808', '50%'], // Directional crimson droplets
  }
  const [cPrimary, cSecondary, radiusCss] = palette[mat]

  for (let i = 0; i < shardCount; i++) {
    const shard = document.createElement('div')
    const ang = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.55
    const dist = 16 + Math.random() * (options?.critical ? 24 : 15)
    const dx = Math.round(Math.cos(ang) * dist)
    const dy = Math.round(Math.sin(ang) * dist * 0.65 - 8)
    const sz = mat === 'mechanical' ? 5 : 4
    shard.style.cssText = `position:absolute;left:${Math.round(pt.x)}px;top:${Math.round(pt.y + 8)}px;width:${sz}px;height:${sz}px;border-radius:${radiusCss};background:${i % 2 === 0 ? cPrimary : cSecondary};box-shadow:0 0 6px ${cPrimary};pointer-events:none;`
    layer.appendChild(shard)
    if (typeof shard.animate === 'function') {
      shard.animate(
        [
          { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy + 10}px) scale(0.35)`, opacity: 0 },
        ],
        { duration: 310, easing: 'cubic-bezier(0.16, 0.84, 0.44, 1)', fill: 'forwards' },
      )
    }
    window.setTimeout(() => shard.remove(), 330)
  }
}

/** Spawns a GPU-shader (WGSL/GLSL) elemental burst & shockwave ring at `(tileX, tileY)`. */
export function spawnImpactBurst(
  b: AuthoritativeGuiBridge,
  tileX: number,
  tileY: number,
  kind: CombatBurstKind,
): void {
  if (kind !== 'heal') {
    spawnMaterialHitImpact(b, tileX, tileY, { critical: kind === 'fire' })
  }
  const gpu = getGpuVfx(b)
  if (gpu) {
    const [wx, wy] = tileToWorldXY(tileX, tileY, 24)
    const colors: Record<CombatBurstKind, readonly [string, string, number, number]> = {
      melee: ['#ffe2a8', '#ff5522', 44, 0],
      ranged: ['#fff0b8', '#ff9933', 48, 0],
      arcane: ['#a8e0ff', '#5c6eff', 66, 9],
      fire: ['#ffdf66', '#ff3300', 84, 0],
      heal: ['#c8ffde', '#28e070', 68, 6],
    }
    const [cA, cB, rad, arch] = colors[kind]
    gpu.spawnBurst(wx, wy, rad, cA, cB, kind === 'fire' ? 620 : 480, arch)
    const sceneAny = (
      b.client as unknown as {
        scene?: {
          spawnTransientPointLight?: (opts: {
            tileX: number
            tileY: number
            rgb: readonly [number, number, number]
            durationMs?: number
          }) => void
        }
      }
    ).scene
    const lightRgb: readonly [number, number, number] =
      kind === 'fire'
        ? [255, 128, 38]
        : kind === 'arcane'
          ? [110, 195, 255]
          : kind === 'heal'
            ? [120, 255, 175]
            : [255, 210, 130]
    sceneAny?.spawnTransientPointLight?.({
      tileX,
      tileY,
      rgb: lightRgb,
      durationMs: kind === 'fire' ? 540 : 420,
    })
    return
  }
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

export interface CollegeVfxPalette {
  readonly primary: string
  readonly glow: string
  readonly tintHex: number
}

const COLLEGE_VFX_PALETTES: Record<string, CollegeVfxPalette> = {
  fire: { primary: '#ff6b2b', glow: '#ffbb33', tintHex: 0xff7733 },
  air: { primary: '#7be8ff', glow: '#d4f7ff', tintHex: 0x77ddff },
  force: { primary: '#66d0ff', glow: '#b8ecff', tintHex: 0x66ccff },
  water: { primary: '#48a8ff', glow: '#a8dcff', tintHex: 0x44aaff },
  earth: { primary: '#c89b54', glow: '#ebd09a', tintHex: 0xc89b54 },
  'black-necromantic': { primary: '#b84dff', glow: '#e0a6ff', tintHex: 0xb84dff },
  'white-necromantic': { primary: '#ffe680', glow: '#ffffff', tintHex: 0xffe680 },
  temporal: { primary: '#7ef2d4', glow: '#d2fff2', tintHex: 0x7ef2d4 },
  phantasm: { primary: '#ff7be5', glow: '#ffc8f5', tintHex: 0xff7be5 },
  mental: { primary: '#e07bff', glow: '#f3c8ff', tintHex: 0xe07bff },
  nature: { primary: '#5ce07a', glow: '#bdf7ca', tintHex: 0x5ce07a },
  morph: { primary: '#76e05c', glow: '#c8f7bd', tintHex: 0x76e05c },
  conveyance: { primary: '#7fa6ff', glow: '#d2e2ff', tintHex: 0x7fa6ff },
  divination: { primary: '#a8b8ff', glow: '#e8eeff', tintHex: 0xa8b8ff },
  meta: { primary: '#b599ff', glow: '#e6dcff', tintHex: 0xb599ff },
  summoning: { primary: '#9a7bff', glow: '#dccfff', tintHex: 0x9a7bff },
}

export function getCollegeVfxPalette(college?: string | null, spellName?: string | null): CollegeVfxPalette {
  const key = (college ?? '').toLowerCase().trim()
  if (COLLEGE_VFX_PALETTES[key]) return COLLEGE_VFX_PALETTES[key]!
  const name = (spellName ?? '').toLowerCase()
  if (/fire|flame|molten|hell|burn|inferno/i.test(name)) return COLLEGE_VFX_PALETTES.fire!
  if (/lightning|bolt|shock|jolt|wind|air/i.test(name)) return COLLEGE_VFX_PALETTES.force!
  if (/heal|resurrect|purify|sanctuary|light/i.test(name)) return COLLEGE_VFX_PALETTES['white-necromantic']!
  if (/harm|quench|necrom|death|drain|poison/i.test(name)) return COLLEGE_VFX_PALETTES['black-necromantic']!
  if (/stone|earth|quake|wall of stone/i.test(name)) return COLLEGE_VFX_PALETTES.earth!
  if (/ice|frost|water|cold/i.test(name)) return COLLEGE_VFX_PALETTES.water!
  return COLLEGE_VFX_PALETTES.conveyance!
}

/** Spawns college-colored GPU shader (WGSL/GLSL) caster flash, travelling bolt, and impact shockwave. */
export function spawnCollegeSpellVfx(
  b: AuthoritativeGuiBridge,
  fromTile: readonly [number, number],
  toTile: readonly [number, number],
  college: string | undefined,
  spellName: string,
  options?: { readonly aoe?: boolean; readonly selfOnly?: boolean },
): CollegeVfxPalette {
  const pal = getCollegeVfxPalette(college, spellName)
  const gpu = getGpuVfx(b)
  if (gpu) {
    const [fx, fy] = tileToWorldXY(fromTile[0], fromTile[1], 28)
    const [tx, ty] = tileToWorldXY(toTile[0], toTile[1], 24)
    if (typeof gpu.spawnSpellCast === 'function') {
      gpu.spawnSpellCast(fx, fy, tx, ty, college, spellName, pal.glow, pal.primary, options)
      return pal
    }
    gpu.spawnBurst(fx, fy, 42, pal.glow, pal.primary, 380)
    if (!options?.selfOnly && Math.hypot(tx - fx, ty - fy) >= 16) {
      gpu.spawnProjectile(fx, fy, tx, ty, pal.glow, pal.primary, 300, options?.aoe ? 48 : 38)
    }
    gpu.spawnBurst(tx, ty, options?.aoe ? 120 : 66, pal.glow, pal.primary, options?.aoe ? 680 : 480)
    return pal
  }
  const layer = ensureVfxLayer()
  if (!layer) return pal

  const fromPt = projectTileToScreen(b, fromTile[0], fromTile[1])
  const toPt = projectTileToScreen(b, toTile[0], toTile[1])

  // Caster rune ring flash
  const casterRing = document.createElement('div')
  casterRing.style.position = 'absolute'
  casterRing.style.left = `${Math.round(fromPt.x - 18)}px`
  casterRing.style.top = `${Math.round(fromPt.y - 18)}px`
  casterRing.style.width = '36px'
  casterRing.style.height = '36px'
  casterRing.style.borderRadius = '50%'
  casterRing.style.border = `2px solid ${pal.primary}`
  casterRing.style.boxShadow = `0 0 14px ${pal.primary}, inset 0 0 10px ${pal.glow}`
  casterRing.style.pointerEvents = 'none'
  layer.appendChild(casterRing)
  if (typeof casterRing.animate === 'function') {
    casterRing.animate(
      [
        { transform: 'scale(0.5)', opacity: 0.95 },
        { transform: 'scale(1.6)', opacity: 0 },
      ],
      { duration: 360, easing: 'ease-out', fill: 'forwards' },
    )
  }
  window.setTimeout(() => casterRing.remove(), 380)

  // Travelling elemental bolt/beam if target differs from caster
  const dx = toPt.x - fromPt.x
  const dy = toPt.y - fromPt.y
  const len = Math.hypot(dx, dy)
  if (!options?.selfOnly && len >= 10) {
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
    const beam = document.createElement('div')
    beam.style.position = 'absolute'
    beam.style.left = `${Math.round(fromPt.x)}px`
    beam.style.top = `${Math.round(fromPt.y - 2)}px`
    beam.style.width = `${Math.round(len)}px`
    beam.style.height = '4px'
    beam.style.transformOrigin = '0 50%'
    beam.style.transform = `rotate(${angleDeg.toFixed(2)}deg)`
    beam.style.background = `linear-gradient(90deg, ${pal.glow}, ${pal.primary})`
    beam.style.boxShadow = `0 0 12px ${pal.primary}`
    beam.style.borderRadius = '2px'
    beam.style.pointerEvents = 'none'
    layer.appendChild(beam)
    window.setTimeout(() => beam.remove(), 260)

    const durationMs = Math.max(130, Math.min(280, Math.round(len * 0.45)))
    const orb = document.createElement('div')
    orb.style.position = 'absolute'
    orb.style.left = `${Math.round(fromPt.x - 6)}px`
    orb.style.top = `${Math.round(fromPt.y - 6)}px`
    orb.style.width = '12px'
    orb.style.height = '12px'
    orb.style.borderRadius = '50%'
    orb.style.background = `radial-gradient(circle, ${pal.glow} 0%, ${pal.primary} 65%, transparent 100%)`
    orb.style.boxShadow = `0 0 14px ${pal.primary}`
    orb.style.pointerEvents = 'none'
    layer.appendChild(orb)
    if (typeof orb.animate === 'function') {
      orb.animate(
        [
          { transform: 'translate(0px, 0px) scale(0.9)' },
          { transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(1.3)` },
        ],
        { duration: durationMs, easing: 'ease-out', fill: 'forwards' },
      )
    }
    window.setTimeout(() => orb.remove(), durationMs + 40)
  }

  // Target shockwave / impact burst
  const ringSize = options?.aoe ? 88 : 48
  const ring = document.createElement('div')
  ring.style.position = 'absolute'
  ring.style.left = `${Math.round(toPt.x - ringSize / 2)}px`
  ring.style.top = `${Math.round(toPt.y - ringSize / 2)}px`
  ring.style.width = `${ringSize}px`
  ring.style.height = `${ringSize}px`
  ring.style.borderRadius = '50%'
  ring.style.border = `3px solid ${pal.primary}`
  ring.style.background = `radial-gradient(circle, ${pal.glow}44 0%, ${pal.primary}22 55%, transparent 100%)`
  ring.style.boxShadow = `0 0 20px ${pal.primary}`
  ring.style.pointerEvents = 'none'
  layer.appendChild(ring)
  if (typeof ring.animate === 'function') {
    ring.animate(
      [
        { transform: 'scale(0.35)', opacity: 0.95 },
        { transform: options?.aoe ? 'scale(1.9)' : 'scale(1.45)', opacity: 0 },
      ],
      { duration: options?.aoe ? 520 : 400, easing: 'ease-out', fill: 'forwards' },
    )
  }
  window.setTimeout(() => ring.remove(), options?.aoe ? 540 : 420)
  return pal
}

const MAINTAINED_AURA_ID = 'oa-maintained-spell-aura'

/** Spawns a persistent GPU-shader ground hazard (Wall of Fire, Wall of Force, Entangle). */
export function spawnSpellGroundHazard(
  b: AuthoritativeGuiBridge,
  id: string,
  tile: readonly [number, number],
  college: string | undefined,
  spellName: string,
  durationMs = 8000,
  radiusPx = 68,
): CollegeVfxPalette {
  const pal = getCollegeVfxPalette(college, spellName)
  const gpu = getGpuVfx(b)
  if (gpu) {
    const [wx, wy] = tileToWorldXY(tile[0], tile[1], 0)
    const arch = /entangle|stone|spike|earth/i.test(spellName)
      ? 8
      : /force|shield/i.test(spellName)
        ? 9
        : /ice|frost/i.test(spellName)
          ? 7
          : 3
    gpu.spawnGroundHazard(id, wx, wy, radiusPx, pal.glow, pal.primary, durationMs, arch)
  }
  return pal
}

/** Renders a GPU-shader pulsing college-tinted aura ellipse under the hero while maintaining spells. */
export function syncMaintainedSpellAura(
  b: AuthoritativeGuiBridge,
  maintainedSpells: ReadonlyArray<{ readonly spellId?: number | string; readonly name?: string; readonly college?: string }>,
): void {
  const gpu = getGpuVfx(b)
  if (gpu) {
    if (typeof document !== 'undefined') document.getElementById(MAINTAINED_AURA_ID)?.remove()
    if (!maintainedSpells || maintainedSpells.length === 0) {
      gpu.clearAura('hero-maintained-aura')
      return
    }
    const primary = maintainedSpells[0]!
    const catalogDef = primary.spellId !== undefined ? b.resolveSpellCatalogEntry(primary.spellId) : null
    const pal = getCollegeVfxPalette(primary.college ?? catalogDef?.college, primary.name ?? catalogDef?.name)
    const [hx, hy] = getHeroTile(b)
    const [wx, wy] = tileToWorldXY(hx, hy, -4)
    gpu.syncAura('hero-maintained-aura', wx, wy, pal.glow, pal.primary, 52)
    return
  }
  if (typeof document === 'undefined') return
  const existing = document.getElementById(MAINTAINED_AURA_ID)
  if (!maintainedSpells || maintainedSpells.length === 0) {
    existing?.remove()
    return
  }
  const layer = ensureVfxLayer()
  if (!layer) return
  const primary = maintainedSpells[0]!
  const catalogDef = primary.spellId !== undefined ? b.resolveSpellCatalogEntry(primary.spellId) : null
  const pal = getCollegeVfxPalette(primary.college ?? catalogDef?.college, primary.name ?? catalogDef?.name)
  const [hx, hy] = getHeroTile(b)
  const pt = projectTileToScreen(b, hx, hy)

  let aura = existing
  if (!aura) {
    aura = document.createElement('div')
    aura.id = MAINTAINED_AURA_ID
    aura.style.position = 'absolute'
    aura.style.width = '56px'
    aura.style.height = '28px'
    aura.style.borderRadius = '50%'
    aura.style.pointerEvents = 'none'
    aura.style.transition = 'left 80ms linear, top 80ms linear'
    layer.appendChild(aura)
  }
  aura.style.left = `${Math.round(pt.x - 28)}px`
  aura.style.top = `${Math.round(pt.y + 18)}px`
  aura.style.border = `2px solid ${pal.primary}`
  aura.style.boxShadow = `0 0 14px ${pal.primary}, inset 0 0 10px ${pal.glow}66`
  aura.style.background = `radial-gradient(ellipse at center, ${pal.primary}26 0%, transparent 72%)`
  aura.setAttribute('data-maintained-count', String(maintainedSpells.length))
}

const sfxCooldownMap = new Map<string, number>()

/** Fires a localized retail Arcanum SFX cue with stereo panning, distance attenuation, and 110ms burst debounce. */
export function playWorldSfx(
  b: AuthoritativeGuiBridge,
  soundId: string,
  sourceTile?: readonly [number, number],
): void {
  if (!soundId || b.disposed) return
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const prev = sfxCooldownMap.get(soundId) ?? -1e9
  if (now - prev < 110) return
  sfxCooldownMap.set(soundId, now)
  try {
    const heroTile = getHeroTile(b)
    b.controller.audio.setListenerTile(heroTile)
    void b.controller.audio
      .handleCue({
        version: 53,
        category: 'sfx',
        soundId,
        ...(sourceTile ? { sourceTile } : {}),
      })
      .catch(() => {})
  } catch {
    // Audio backend may be uninitialized in headless unit tests
  }
}

const SPELL_SLUG_TO_ID_ONE_BASED: Readonly<Record<string, number>> = Object.freeze({
  disarm: 1,
  'unlocking-cantrip': 2,
  'unseen-force': 3,
  'spatial-distortion': 4,
  teleportation: 5,
  teleport: 5,
  'sense-alignment': 6,
  'see-contents': 7,
  'read-aura': 8,
  'sense-invisible': 9,
  'divine-magick': 10,
  'vitality-of-air': 11,
  'poison-vapors': 12,
  'call-winds': 13,
  'body-of-air': 14,
  'call-air-elemental': 15,
  'strength-of-earth': 16,
  'stone-throw': 17,
  'wall-of-stone': 18,
  'body-of-earth': 19,
  'call-earth-elemental': 20,
  'agility-of-fire': 21,
  'wall-of-fire': 22,
  fireflash: 23,
  'body-of-fire': 24,
  'call-fire-elemental': 25,
  'purity-of-water': 26,
  'call-fog': 27,
  'squall-of-ice': 28,
  'body-of-water': 29,
  'call-water-elemental': 30,
  'shield-of-protection': 31,
  'jolt': 32,
  'wall-of-force': 33,
  'bolt-of-lightning': 34,
  lightning: 34,
  disintegrate: 35,
  'charm-person': 36,
  stun: 37,
  'drain-will': 38,
  nightmare: 39,
  'dominate-will': 40,
  'resist-magick': 41,
  'disperse-magick': 42,
  'dweomer-shield': 43,
  'bonds-of-magick': 44,
  'reflection-shield': 45,
  'hardened-hands': 46,
  'weaken': 47,
  'shrink': 48,
  'flesh-to-stone': 49,
  'polymorph': 50,
  'charm-beast': 51,
  'entangle': 52,
  'control-beast': 53,
  'succour-beast': 54,
  'regenerate': 55,
  harm: 56,
  'conjure-spirit': 57,
  'summon-undead': 58,
  'create-undead': 59,
  'quench-life': 60,
  'minor-healing': 61,
  'halt-poison': 62,
  'major-healing': 63,
  sanctuary: 64,
  resurrect: 65,
  'illuminate': 66,
  'flash': 67,
  'blur-sight': 68,
  'phantasmal-fiend': 69,
  'invisibility': 70,
  'plague-of-insects': 71,
  'orcish-champion': 72,
  'guardian-ogre': 73,
  hellgate: 74,
  familiar: 75,
  magelock: 76,
  'congeal-time': 77,
  hasten: 78,
  stasis: 79,
  'tempus-fugit': 80,
})

export function resolveSpellSfxCue(spellName: string, college?: string, phase: 'cast' | 'projectile' | 'impact' = 'cast'): string {
  const slug = spellName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const spellId = SPELL_SLUG_TO_ID_ONE_BASED[slug]
  if (spellId) {
    const dynamic = resolveArchiveSpellSfxCue(spellId, phase)
    if (dynamic) return dynamic
  }
  const exactSlugs = new Set([
    'fireflash',
    'agility-of-fire',
    'lightning',
    'bolt-of-lightning',
    'disintegrate',
    'harm',
    'quench-life',
    'minor-healing',
    'major-healing',
    'teleport',
    'unlocking-cantrip',
    'hellgate',
    'hasten',
  ])
  if (exactSlugs.has(slug)) return `sfx:spell:${slug}`
  const col = (college ?? '').trim().toLowerCase()
  return col ? `sfx:spell:${col}` : 'sfx:spell:conveyance'
}

const GROUND_DROP_LAYER_ID = 'oa-ground-drop-layer'

/** Renders clickable isometric ground-tile pickup markers for dropped items on the world map. */
export function syncDroppedWorldItemMarkers(b: AuthoritativeGuiBridge): void {
  if (typeof document === 'undefined') return
  const existing = document.getElementById(GROUND_DROP_LAYER_ID)
  if (b.droppedWorldItems.size === 0 || b.activeWindow !== 'none') {
    if (existing) existing.innerHTML = ''
    return
  }
  let layer = existing
  if (!layer) {
    layer = document.createElement('div')
    layer.id = GROUND_DROP_LAYER_ID
    layer.style.position = 'fixed'
    layer.style.inset = '0'
    layer.style.pointerEvents = 'none'
    layer.style.zIndex = '18'
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(layer)
  }

  const fragment = document.createDocumentFragment()
  let idx = 0
  for (const entry of b.droppedWorldItems.values()) {
    const pt = projectTileToScreen(b, entry.tile[0], entry.tile[1])
    const vis = b.resolveItemVisual(entry.item)
    const offsetX = (idx % 3) * 18 - 18
    const offsetY = Math.floor(idx / 3) * 12
    idx++

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('data-world-ground-drop', entry.id)
    btn.title = `Pick up ${entry.item.label}`
    btn.style.position = 'absolute'
    btn.style.left = `${Math.round(pt.x - 16 + offsetX)}px`
    btn.style.top = `${Math.round(pt.y + 12 + offsetY)}px`
    btn.style.width = '32px'
    btn.style.height = '32px'
    btn.style.padding = '2px'
    btn.style.borderRadius = '6px'
    btn.style.border = '1px solid rgba(235, 196, 102, 0.85)'
    btn.style.background = 'rgba(20, 16, 12, 0.72)'
    btn.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.75), 0 0 8px rgba(235, 196, 102, 0.35)'
    btn.style.cursor = 'pointer'
    btn.style.pointerEvents = 'auto'
    btn.style.display = 'flex'
    btn.style.alignItems = 'center'
    btn.style.justifyContent = 'center'
    if (vis.url) {
      const img = document.createElement('img')
      img.src = vis.url
      img.alt = entry.item.label
      img.style.maxWidth = '26px'
      img.style.maxHeight = '26px'
      img.style.pointerEvents = 'none'
      btn.appendChild(img)
    } else {
      btn.textContent = entry.item.label.slice(0, 3)
      btn.style.color = '#f0d89a'
      btn.style.fontSize = '10px'
    }
    btn.onclick = e => {
      e.stopPropagation()
      void b.pickupDroppedWorldItem(entry.id)
    }
    fragment.appendChild(btn)
  }
  layer.innerHTML = ''
  layer.appendChild(fragment)
}

const TRAP_MARKER_LAYER_ID = 'oa-world-trap-marker-layer'
const DUNGEON_LOS_LAYER_ID = 'oa-dungeon-los-vignette'

/**
 * Renders clickable isometric warning markers for spotted traps and enforces
 * Line-of-Sight Fog of War (hiding NPCs behind walls/closed doors + radial
 * torchlight vignette) on dungeon and interior maps.
 */
export function syncSpottedTrapMarkersAndDungeonLos(b: AuthoritativeGuiBridge): void {
  if (typeof document === 'undefined') return
  const clientAny = b.client as unknown as {
    map?: { id?: string; entities?: Array<Record<string, unknown>>; objects?: Array<Record<string, unknown>> }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const mapId = String(clientAny.map?.id ?? '')
  const isDungeonOrInterior = Boolean(mapId && !/^Arcanum1-024/i.test(mapId))
  const losElExisting = document.getElementById(DUNGEON_LOS_LAYER_ID)
  // Fast O(1) exit on overland maps when no traps have been spotted and no dungeon LoS layer is mounted
  if (!isDungeonOrInterior && !losElExisting && b.spottedWorldTrapIds.size === 0) {
    return
  }
  const heroTile = getHeroTile(b)
  const pActor = b.controller.viewModel.snapshot?.actor
  const sightRadius = computeOracleSightRadius({
    perception: pActor?.attributes.perception ?? 8,
    isInteriorOrDungeon: isDungeonOrInterior,
    worldHour: b.controller.viewModel.snapshot?.worldClock?.hour ?? 12,
  })

  // 1. Collect current map entities for LoS blocking & spotted trap markers
  const allEntities: Array<Record<string, unknown>> = []
  const em = clientAny.world?.entityManager?.entities
  if (em && typeof em.values === 'function') {
    for (const ent of em.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      allEntities.push(rec)
    }
  } else {
    for (const ent of clientAny.map?.entities ?? clientAny.map?.objects ?? []) {
      allEntities.push(ent)
    }
  }

  // 2. Line-of-Sight Fog of War on dungeon/interior maps
  if (isDungeonOrInterior && b.activeWindow === 'none') {
    const blockingTiles = new Set<string>()
    for (const rec of allEntities) {
      const base = rec.base as
        | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
        | undefined
      if (!base?.location) continue
      const tx = Math.round(base.location.x ?? 0)
      const ty = Math.round(base.location.y ?? 0)
      if (Math.hypot(tx - heroTile[0], ty - heroTile[1]) > sightRadius + 4) continue
      if (base.type === 'Wall') {
        blockingTiles.add(tileKey(tx, ty))
      } else if (base.type === 'Portal') {
        const isOpen =
          Boolean((rec as { portalOpen?: boolean }).portalOpen) ||
          Boolean(base.flags?.has?.('NoBlock')) ||
          Boolean(base.flags?.has?.('Open'))
        if (!isOpen) blockingTiles.add(tileKey(tx, ty))
      }
    }

    const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
    for (const rec of allEntities) {
      if (followers.has(rec)) continue
      const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
      if (!base || base.type !== 'Npc' || !base.location) continue
      const iso = (
        rec.visual as { classes?: { current?: { sprite?: { iso?: { alpha?: number } } } } } | undefined
      )?.classes?.current?.sprite?.iso
      if (!iso || typeof iso.alpha !== 'number') continue
      const tx = Math.round(base.location.x ?? 0)
      const ty = Math.round(base.location.y ?? 0)
      const dist = Math.hypot(tx - heroTile[0], ty - heroTile[1])
      const visible = dist <= sightRadius && hasTileLineOfSight(heroTile, [tx, ty], blockingTiles)
      iso.alpha = visible ? 1 : 0
    }

    let losEl = losElExisting
    if (!losEl) {
      losEl = document.createElement('div')
      losEl.id = DUNGEON_LOS_LAYER_ID
      losEl.setAttribute('aria-hidden', 'true')
      losEl.style.position = 'fixed'
      losEl.style.inset = '0'
      losEl.style.pointerEvents = 'none'
      losEl.style.zIndex = '12'
      const host = document.getElementById('gui') ?? document.body
      host.appendChild(losEl)
    }
    const heroPt = projectTileToScreen(b, heroTile[0], heroTile[1])
    const innerPx = Math.round(Math.max(210, sightRadius * 28))
    const outerPx = Math.round(innerPx * 1.95)
    losEl.style.background = `radial-gradient(circle at ${Math.round(heroPt.x)}px ${Math.round(heroPt.y)}px, rgba(0,0,0,0) ${innerPx}px, rgba(6,5,4,0.46) ${outerPx}px, rgba(4,3,2,0.72) 100%)`
  } else if (losElExisting) {
    losElExisting.remove()
  }

  // 3. Clickable Isometric Spotted Trap Warning Markers
  const trapLayerExisting = document.getElementById(TRAP_MARKER_LAYER_ID)
  if (b.spottedWorldTrapIds.size === 0 || b.activeWindow !== 'none') {
    if (trapLayerExisting) trapLayerExisting.innerHTML = ''
    return
  }

  let trapLayer = trapLayerExisting
  if (!trapLayer) {
    trapLayer = document.createElement('div')
    trapLayer.id = TRAP_MARKER_LAYER_ID
    trapLayer.style.position = 'fixed'
    trapLayer.style.inset = '0'
    trapLayer.style.pointerEvents = 'none'
    trapLayer.style.zIndex = '19'
    const host = document.getElementById('gui') ?? document.body
    host.appendChild(trapLayer)
  }

  const frag = document.createDocumentFragment()
  for (const rec of allEntities) {
    const sp = String(rec.sourcePath ?? rec.id ?? '')
    if (!sp || !b.spottedWorldTrapIds.has(sp) || b.disarmedWorldTrapIds.has(sp)) continue
    const loc = (rec.base as { location?: { x?: number; y?: number } } | undefined)?.location
    if (!loc) continue
    const tx = Math.round(loc.x ?? 0)
    const ty = Math.round(loc.y ?? 0)
    if (Math.hypot(tx - heroTile[0], ty - heroTile[1]) > 18) continue
    const pt = projectTileToScreen(b, tx, ty)
    const name = b.resolveEntityDisplayName(rec)

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('data-world-trap-marker', sp)
    btn.title = `Disarm spotted trap on ${name}`
    btn.textContent = '⚠'
    btn.style.position = 'absolute'
    btn.style.left = `${Math.round(pt.x - 14)}px`
    btn.style.top = `${Math.round(pt.y - 6)}px`
    btn.style.width = '28px'
    btn.style.height = '28px'
    btn.style.borderRadius = '50%'
    btn.style.border = '2px solid #ff4d3d'
    btn.style.background = 'rgba(42, 10, 8, 0.88)'
    btn.style.color = '#ffd25a'
    btn.style.fontSize = '15px'
    btn.style.fontWeight = '700'
    btn.style.lineHeight = '1'
    btn.style.boxShadow = '0 0 12px rgba(255, 68, 48, 0.78)'
    btn.style.cursor = 'pointer'
    btn.style.pointerEvents = 'auto'
    btn.style.display = 'flex'
    btn.style.alignItems = 'center'
    btn.style.justifyContent = 'center'
    btn.onclick = e => {
      e.stopPropagation()
      void b.spotAndDisarmWorldTraps('disarm', sp)
    }
    frag.appendChild(btn)
  }
  trapLayer.innerHTML = ''
  trapLayer.appendChild(frag)
}
