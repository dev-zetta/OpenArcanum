// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Planar Water / Rain-Puddle Reflections, Wading Ripples & Footprints Layer (Wave M1).
 *
 * Architecture & GPU Budget Invariants:
 *  - Inserted between `map.tileGroup` and `dynamicShadowLayer.container` (zero offscreen RTTs).
 *  - Planar reflections reuse each entity's already-resident GPU `PIXI.Texture` inverted
 *    vertically (`scale.y < 0`) with wave-shimmer horizontal shear on water tiles or
 *    outdoor wet cobblestones during `rain` / `storm`.
 *  - Wading ripple rings and fading mud/water/soot footprints share a single 64x32
 *    procedural 2-frame texture across a fixed 48-slot ring buffer.
 */
import * as PIXI from 'pixi.js'
import type Entity from '../../shared/entity/Entity'
import type GameMap from '../Map'
import type Sprite from '../Sprite'
import type { AtmosphereWeatherKind } from './WeatherAtmosphereShader'

interface ReflectionEntry {
  readonly sprite: PIXI.Sprite
  lastSeenFrame: number
}

interface GroundDecalSlot {
  readonly sprite: PIXI.Sprite
  kind: 'ripple' | 'footprint'
  active: boolean
  ageSec: number
  lifeSec: number
  startScale: number
  endScale: number
  peakAlpha: number
}

interface DecalTextures {
  readonly base: PIXI.Texture
  readonly ripple: PIXI.Texture
  readonly footprint: PIXI.Texture
}

const LAMP_REFLECTION_RE = /StreetLamp|lantern|brazier|torch/i
const DECAL_POOL_SIZE = 48

function createDecalTextures(): DecalTextures | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Left 32x32: isometric 2:1 concentric water ripple ring
  ctx.save()
  ctx.translate(16, 16)
  ctx.scale(1, 0.52)
  ctx.strokeStyle = 'rgba(210, 235, 255, 0.9)'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(180, 218, 250, 0.48)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.arc(0, 0, 7, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Right 32x32: soft isometric boot footprint impression
  ctx.save()
  ctx.translate(48, 16)
  ctx.scale(1, 0.55)
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 7)
  g.addColorStop(0, 'rgba(18, 15, 12, 0.85)')
  g.addColorStop(0.7, 'rgba(26, 22, 18, 0.45)')
  g.addColorStop(1, 'rgba(26, 22, 18, 0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(-2.5, 0, 4.5, 0, Math.PI * 2)
  ctx.arc(3.5, 0, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const base = PIXI.Texture.from(canvas)
  const src = base.source
  return {
    base,
    ripple: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(0, 0, 32, 32) }),
    footprint: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(32, 0, 32, 32) }),
  }
}

const lampSceneryCache = new WeakMap<object, boolean>()

export class WaterReflectionDecalLayer {
  readonly container: PIXI.Container
  private readonly reflections = new Map<string, ReflectionEntry>()
  private readonly lastActorTile = new Map<string, { packedTile: number; lastSeenFrame: number }>()
  private readonly decals: GroundDecalSlot[] = []
  private decalTextures: DecalTextures | null = null
  private decalCursor = 0
  private frameCounter = 0
  private lastTickMs = 0
  private enabled = true
  private activeReflections = 0
  private activeDecals = 0

  constructor() {
    this.container = new PIXI.Container()
    this.container.label = 'water-reflections-and-footprints'
    this.container.eventMode = 'none'
    this.container.interactiveChildren = false
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.container.visible = enabled
    if (!enabled) {
      this.activeReflections = 0
      this.activeDecals = 0
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  getTelemetry(): { readonly reflections: number; readonly decals: number } {
    return { reflections: this.activeReflections, decals: this.activeDecals }
  }

  private ensureDecalPool(): boolean {
    if (this.decals.length === DECAL_POOL_SIZE && this.decalTextures) return true
    if (!this.decalTextures) {
      this.decalTextures = createDecalTextures()
      if (!this.decalTextures) return false
    }
    while (this.decals.length < DECAL_POOL_SIZE) {
      const sp = new PIXI.Sprite(this.decalTextures.ripple)
      sp.anchor.set(0.5, 0.5)
      sp.visible = false
      sp.eventMode = 'none'
      this.container.addChild(sp)
      this.decals.push({
        sprite: sp,
        kind: 'ripple',
        active: false,
        ageSec: 0,
        lifeSec: 1,
        startScale: 0.4,
        endScale: 1.2,
        peakAlpha: 0.35,
      })
    }
    return true
  }

  spawnDecal(kind: 'ripple' | 'footprint', worldX: number, worldY: number, tint = 0xffffff): void {
    if (!this.enabled || !this.ensureDecalPool() || !this.decalTextures) return
    const slot = this.decals[this.decalCursor]!
    this.decalCursor = (this.decalCursor + 1) % DECAL_POOL_SIZE
    slot.kind = kind
    slot.active = true
    slot.ageSec = 0
    if (kind === 'ripple') {
      slot.sprite.texture = this.decalTextures.ripple
      slot.sprite.tint = tint
      slot.lifeSec = 1.05
      slot.startScale = 0.32
      slot.endScale = 1.45
      slot.peakAlpha = 0.44
    } else {
      slot.sprite.texture = this.decalTextures.footprint
      slot.sprite.tint = tint
      slot.lifeSec = 3.2
      slot.startScale = 0.72
      slot.endScale = 0.72
      slot.peakAlpha = 0.28
    }
    slot.sprite.position.set(worldX, worldY)
    slot.sprite.scale.set(slot.startScale)
    slot.sprite.alpha = slot.peakAlpha
    slot.sprite.visible = true
    if (this.activeDecals < DECAL_POOL_SIZE) this.activeDecals++
  }

  update(options: {
    readonly timeMs: number
    readonly entities: Iterable<Entity> | undefined
    readonly map: GameMap | undefined
    readonly centerWorldX: number
    readonly centerWorldY: number
    readonly weather: AtmosphereWeatherKind
    readonly isUnderground: boolean
  }): void {
    if (!this.enabled || !options.entities || !options.map || this.container.destroyed) {
      this.container.visible = false
      this.activeReflections = 0
      this.activeDecals = 0
      return
    }
    this.container.visible = true
    const frame = ++this.frameCounter
    const nowMs = Number.isFinite(options.timeMs) && options.timeMs > 0 ? options.timeMs : performance.now()
    const dtSec =
      this.lastTickMs > 0 ? Math.min(0.1, Math.max(0.001, (nowMs - this.lastTickMs) * 0.001)) : 1 / 60
    this.lastTickMs = nowMs
    const tSec = nowMs * 0.001

    const wetWeather = !options.isUnderground && (options.weather === 'rain' || options.weather === 'storm')
    const cullX = 960
    const cullY = 660
    let reflCount = 0

    for (const ent of options.entities) {
      if (reflCount >= 64) break
      if (ent.map !== options.map) continue
      const baseType = ent.base?.type ?? ''
      const isCritter = baseType === 'PC' || baseType === 'Npc' || baseType === 'Critter'
      const cur = ent.visual?.classes?.current as { resourcePath?: string; sprite?: Sprite } | undefined
      let isLamp = false
      if (baseType === 'Scenery' && cur) {
        const cachedLamp = lampSceneryCache.get(cur)
        if (cachedLamp !== undefined) {
          isLamp = cachedLamp
        } else {
          isLamp = LAMP_REFLECTION_RE.test(String(cur.resourcePath ?? ''))
          lampSceneryCache.set(cur, isLamp)
        }
      }
      if (!isCritter && !isLamp) continue

      const iso = cur?.sprite?.iso
      if (!iso || iso.destroyed || !iso.visible || iso.alpha <= 0.05) continue
      const tex = iso.texture
      if (!tex || tex === PIXI.Texture.EMPTY || tex.destroyed) continue

      const wx = iso.position.x
      const wy = iso.position.y
      if (Math.abs(wx - options.centerWorldX) > cullX || Math.abs(wy - options.centerWorldY) > cullY) continue

      const loc = ent.base?.location
      const tx = loc ? Math.round(loc.x) : 0
      const ty = loc ? Math.round(loc.y) : 0
      const tile = loc ? (options.map.getTile(tx, ty) as { water?: boolean; wading?: boolean; outdoor?: boolean } | undefined) : undefined
      const onWater = Boolean(tile?.water || tile?.wading || (ent as unknown as { wading?: boolean }).wading)
      const onWetPavement = wetWeather && tile?.outdoor !== false

      // Spawn wading ripples or wet/mud footprints when critters step onto a new tile (zero string allocation)
      if (isCritter && loc) {
        const key = (typeof ent.id === 'string' && ent.id) || (typeof ent.sourcePath === 'string' && ent.sourcePath) || ''
        if (key) {
          const packedTile = ((tx & 0xffff) << 16) | (ty & 0xffff)
          const prev = this.lastActorTile.get(key)
          if (prev) {
            if (prev.packedTile !== packedTile) {
              if (onWater || (onWetPavement && Math.random() > 0.45)) {
                this.spawnDecal('ripple', wx, wy + 2, onWater ? 0xcbe8ff : 0x9ec4e8)
              } else {
                this.spawnDecal('footprint', wx, wy + 1, options.isUnderground ? 0x1a1714 : 0x261f16)
              }
              prev.packedTile = packedTile
            }
            prev.lastSeenFrame = frame
          } else {
            this.lastActorTile.set(key, { packedTile, lastSeenFrame: frame })
          }
        }
      }

      if (!onWater && !onWetPavement) continue

      const key = (typeof ent.id === 'string' && ent.id) || (typeof ent.sourcePath === 'string' && ent.sourcePath) || ''
      if (!key) continue
      let entry = this.reflections.get(key)
      if (!entry || entry.sprite.destroyed) {
        const sp = new PIXI.Sprite(tex)
        sp.eventMode = 'none'
        this.container.addChild(sp)
        entry = { sprite: sp, lastSeenFrame: frame }
        this.reflections.set(key, entry)
      }

      const sp = entry.sprite
      if (sp.texture !== tex) sp.texture = tex
      sp.anchor.set(iso.anchor?.x ?? 0.5, iso.anchor?.y ?? 1.0)
      const rippleWave = Math.sin(tSec * 3.6 + wx * 0.045 + wy * 0.03) * (onWater ? 0.095 : 0.045)
      sp.position.set(wx, wy + 3)
      sp.scale.set(iso.scale.x, -Math.abs(iso.scale.y) * (onWater ? 0.68 : 0.52))
      sp.skew.set(rippleWave, 0)
      sp.tint = isLamp ? 0xffd584 : onWater ? 0x7aa8cf : 0x8ea4bd
      sp.alpha = (onWater ? 0.28 : isLamp ? 0.22 : 0.14) * Math.min(1, iso.alpha)
      sp.visible = true
      entry.lastSeenFrame = frame
      reflCount++
    }
    this.activeReflections = reflCount

    for (const [key, entry] of this.reflections) {
      if (entry.lastSeenFrame !== frame) {
        if (frame - entry.lastSeenFrame > 120) {
          if (!entry.sprite.destroyed) {
            entry.sprite.removeFromParent()
            entry.sprite.destroy()
          }
          this.reflections.delete(key)
        } else if (!entry.sprite.destroyed) {
          entry.sprite.visible = false
        }
      }
    }

    if (frame % 60 === 0 && this.lastActorTile.size > 0) {
      for (const [key, rec] of this.lastActorTile) {
        if (frame - rec.lastSeenFrame > 120) {
          this.lastActorTile.delete(key)
        }
      }
    }

    // Advance active ripples and footprints (skip loop completely when 0 active decals)
    if (this.activeDecals > 0) {
      let liveDecals = 0
      for (let i = 0; i < this.decals.length; i++) {
        const slot = this.decals[i]!
        if (!slot.active) continue
        slot.ageSec += dtSec
        if (slot.ageSec >= slot.lifeSec) {
          slot.active = false
          slot.sprite.visible = false
          continue
        }
        const t = slot.ageSec / slot.lifeSec
        const sc = slot.startScale + (slot.endScale - slot.startScale) * t
        slot.sprite.scale.set(sc)
        slot.sprite.alpha = Math.max(0.01, slot.peakAlpha * (1 - t))
        liveDecals++
      }
      this.activeDecals = liveDecals
    }
  }

  clear(): void {
    for (const entry of this.reflections.values()) {
      if (!entry.sprite.destroyed) {
        entry.sprite.removeFromParent()
        entry.sprite.destroy()
      }
    }
    this.reflections.clear()
    this.lastActorTile.clear()
    for (const slot of this.decals) {
      slot.active = false
      if (!slot.sprite.destroyed) slot.sprite.visible = false
    }
    this.activeReflections = 0
    this.activeDecals = 0
  }

  destroy(): void {
    this.clear()
    if (!this.container.destroyed) {
      this.container.destroy({ children: true })
    }
    if (this.decalTextures && !this.decalTextures.base.destroyed) {
      this.decalTextures.base.destroy(true)
    }
    this.decalTextures = null
    this.decals.length = 0
  }
}
