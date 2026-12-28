// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Dynamic 2.5D Isometric Time-of-Day Sprite Cast Shadow Layer (Phase 1 Lighting Overhaul).
 *
 * Renders ground-projected shear shadows for visible Critters (hero, followers, NPCs),
 * Trees, and Street Lamps in a single PixiJS v8 batched container positioned between
 * `map.tileGroup` (ground) and `map.objectGroup` (standing sprites).
 *
 * Key design properties:
 *  - Zero extra GPU textures or offscreen RTT passes: each shadow sprite reuses the
 *    entity's already-decoded GPU `PIXI.Texture` with a dark silhouette tint (`0x090c14`).
 *  - Live sun/moon azimuth & elevation driven directly by `worldClock` (`hour`, `minute`)
 *    and softened smoothly during overcast / rain / storm / fog weather.
 *  - Toggleable cleanly between `'enhanced'` and `'classic'` (1:1 retail) presets.
 */
import * as PIXI from 'pixi.js'
import type Entity from '../../shared/entity/Entity'
import type GameMap from '../Map'
import type Sprite from '../Sprite'
import type { AtmosphereWeatherKind } from './WeatherAtmosphereShader'

interface ShadowEntry {
  readonly sprite: PIXI.Sprite
  lastSeenFrame: number
}

export interface SunShadowParams {
  readonly skewX: number
  readonly scaleY: number
  readonly alpha: number
  readonly offsetX: number
  readonly offsetY: number
}

/**
 * Evaluates isometric ground-shadow shear, vertical squash, and opacity from the
 * authoritative world clock (`hour`, `minute`) and active outdoor weather.
 */
export function evaluateSunShadowParams(
  hour: number,
  minute: number,
  weather: AtmosphereWeatherKind,
  isUnderground: boolean,
): SunShadowParams {
  if (isUnderground) {
    return { skewX: 0.12, scaleY: -0.24, alpha: 0.22, offsetX: 3, offsetY: 2 }
  }
  const frac = (((hour % 24) + 24) % 24) + Math.max(0, Math.min(59, minute)) / 60

  let skewX: number
  let scaleY: number
  let alpha: number

  if (frac >= 5.5 && frac <= 19.5) {
    // Daytime sun arc: isometric southern sun so even noon casts a crisp diagonal ground shadow
    // 06:00 Dawn (long W-NW shadow) -> 12:30 Noon (crisp NE shadow) -> 19:00 Dusk (long E-NE shadow)
    const t = Math.max(0, Math.min(1, (frac - 5.5) / 14.0))
    const sunElevation = Math.sin(t * Math.PI) // 0 at horizon, 1 at noon
    skewX = -1.25 + t * 2.55 // -1.25 at dawn -> +0.03..+0.55 at afternoon -> +1.30 at dusk
    if (Math.abs(skewX) < 0.48) {
      skewX = skewX >= 0 ? 0.48 : -0.48
    }
    scaleY = 0.58 - sunElevation * 0.16 // 0.58 long at dawn/dusk -> 0.42 crisp at noon
    alpha = 0.36 + sunElevation * 0.16 // 0.36 soft at horizon -> 0.52 crisp at noon
  } else {
    // Nighttime soft moonlight shadow
    const nightT = frac > 19.5 ? (frac - 19.5) / 10.0 : (frac + 4.5) / 10.0
    skewX = -0.65 + nightT * 1.3
    scaleY = 0.44
    alpha = 0.28
  }

  // Diffused sky lighting softens cast shadows during overcast/rain/storm/fog
  const weatherMult =
    weather === 'storm'
      ? 0.35
      : weather === 'rain'
        ? 0.45
        : weather === 'fog'
          ? 0.42
          : weather === 'overcast'
            ? 0.58
            : 1.0

  return {
    skewX,
    scaleY,
    alpha: Math.max(0.06, alpha * weatherMult),
    offsetX: skewX * 6,
    offsetY: 2,
  }
}

const SHADOW_CASTER_SCENERY_RE =
  /tree|pine|ftr1|ytree|StreetLamp|Statue|Pillar|Column|Well|Sign|Post|Gallows|Totem|Bush/i

export class DynamicShadowLayer {
  readonly container: PIXI.Container
  private readonly entries = new Map<string, ShadowEntry>()
  private frameCounter = 0
  private enabled = true
  private activeCount = 0

  constructor() {
    this.container = new PIXI.Container()
    this.container.label = 'dynamic-cast-shadows'
    this.container.eventMode = 'none'
    this.container.interactiveChildren = false
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.container.visible = enabled
    if (!enabled) {
      this.activeCount = 0
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  getActiveShadowCount(): number {
    return this.activeCount
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      if (!entry.sprite.destroyed) {
        entry.sprite.removeFromParent()
        entry.sprite.destroy()
      }
    }
    this.entries.clear()
    this.activeCount = 0
  }

  destroy(): void {
    this.clear()
    if (!this.container.destroyed) {
      this.container.destroy({ children: true })
    }
  }

  /**
   * Synchronizes ground-projected cast shadow sprites for nearby visible entities.
   */
  update(options: {
    readonly entities: Iterable<Entity> | undefined
    readonly map: GameMap | undefined
    readonly centerWorldX: number
    readonly centerWorldY: number
    readonly hour: number
    readonly minute: number
    readonly weather: AtmosphereWeatherKind
    readonly isUnderground: boolean
    readonly maxShadows?: number
  }): void {
    if (!this.enabled || !options.entities || !options.map || this.container.destroyed) {
      this.container.visible = false
      this.activeCount = 0
      return
    }
    this.container.visible = true
    const frame = ++this.frameCounter
    const params = evaluateSunShadowParams(options.hour, options.minute, options.weather, options.isUnderground)
    const maxShadows = options.maxShadows ?? 200
    const cullRadiusX = 1150
    const cullRadiusY = 780
    let count = 0

    for (const ent of options.entities) {
      if (count >= maxShadows) break
      if (ent.map !== options.map) continue
      const baseType = String(ent.base?.type ?? '')
      const isCritter = baseType === 'PC' || baseType === 'Npc' || baseType === 'Critter'
      const isScenery = baseType === 'Scenery'
      if (!isCritter && !isScenery) continue

      const cur = ent.visual?.classes?.current as { resourcePath?: string; sprite?: Sprite } | undefined
      const iso = cur?.sprite?.iso
      if (!iso || iso.destroyed || !iso.visible || iso.alpha <= 0.05) continue
      const tex = iso.texture
      if (!tex || tex === PIXI.Texture.EMPTY || tex.destroyed) continue

      if (isScenery) {
        const rp = String(cur?.resourcePath ?? '')
        if (!SHADOW_CASTER_SCENERY_RE.test(rp)) continue
      }

      // Viewport proximity culling in world pixels
      const wx = iso.position.x
      const wy = iso.position.y
      if (Math.abs(wx - options.centerWorldX) > cullRadiusX || Math.abs(wy - options.centerWorldY) > cullRadiusY) {
        continue
      }

      // Skip indoor tiles for sunlight shadows (keep soft shadows on critters indoors)
      if (!options.isUnderground && isScenery) {
        const loc = ent.base?.location
        if (loc) {
          const tile = options.map.getTile(Math.round(loc.x), Math.round(loc.y))
          if (tile?.outdoor === false) continue
        }
      }

      const key = String(ent.id ?? ent.sourcePath ?? '')
      if (!key) continue
      let entry = this.entries.get(key)
      if (!entry || entry.sprite.destroyed) {
        const sp = new PIXI.Sprite(tex)
        sp.eventMode = 'none'
        sp.tint = 0x080b14
        this.container.addChild(sp)
        entry = { sprite: sp, lastSeenFrame: frame }
        this.entries.set(key, entry)
      }

      const sp = entry.sprite
      if (sp.texture !== tex) sp.texture = tex
      // Anchor at the sprite's ground foot point (same anchor X/Y as iso sprite)
      const ax = iso.anchor?.x ?? 0.5
      const ay = iso.anchor?.y ?? 1.0
      sp.anchor.set(ax, ay)
      sp.position.set(wx + params.offsetX, wy + params.offsetY)
      const signX = iso.scale.x < 0 ? -1 : 1
      sp.scale.set(signX * Math.abs(iso.scale.x), params.scaleY * Math.abs(iso.scale.y))
      sp.skew.set(params.skewX * signX, 0)
      sp.alpha = params.alpha * Math.min(1, iso.alpha) * (isCritter ? 1.0 : 0.88)
      sp.visible = true
      entry.lastSeenFrame = frame
      count++
    }

    this.activeCount = count

    // Hide or prune stale shadow entries not seen this frame
    for (const [key, entry] of this.entries) {
      if (entry.lastSeenFrame !== frame) {
        if (frame - entry.lastSeenFrame > 180) {
          if (!entry.sprite.destroyed) {
            entry.sprite.removeFromParent()
            entry.sprite.destroy()
          }
          this.entries.delete(key)
        } else if (!entry.sprite.destroyed) {
          entry.sprite.visible = false
        }
      }
    }
  }
}
