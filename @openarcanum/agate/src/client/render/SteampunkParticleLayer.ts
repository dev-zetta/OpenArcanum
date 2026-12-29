// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * HD-2D Living Steampunk & Arcane Environmental GPU Particle Layer (Wave M1).
 *
 * Architecture & GPU Budget Invariants:
 *  - Single batched `PIXI.Container` (`steampunk-ambient-particles`) with a fixed
 *    144-sprite object pool (zero per-frame allocations or GC churn).
 *  - One shared 64x64 procedural 2x2 sub-atlas texture generated once in memory
 *    (0 extra small GPU textures, 0 B/frame CPU->GPU texture upload on camera pan).
 *  - Automatically discovers visible industrial scenery (chimneys, steam engines,
 *    boilers, locomotives, braziers, streetlamps), ambient dust/leaf/ash motes,
 *    cold breath vapor, and Magick-Tech aptitude interference sparks.
 *  - Instant zero-cost disable (`visible = false`) in `Classic 1:1` mode.
 */
import * as PIXI from 'pixi.js'
import type Entity from '../../shared/entity/Entity'
import type GameMap from '../Map'
import type Sprite from '../Sprite'
import type { AtmosphereWeatherKind } from './WeatherAtmosphereShader'

export type SteampunkParticleKind =
  | 'coal-smoke'
  | 'steam-puff'
  | 'forge-ember'
  | 'dust-mote'
  | 'breath-vapor'
  | 'arcane-wisp'
  | 'tesla-spark'

interface ParticleSlot {
  readonly sprite: PIXI.Sprite
  kind: SteampunkParticleKind
  active: boolean
  x: number
  y: number
  vx: number
  vy: number
  ageSec: number
  lifeSec: number
  startScale: number
  endScale: number
  peakAlpha: number
  spinSpeed: number
  phase: number
}

interface SubAtlasFrames {
  readonly base: PIXI.Texture
  readonly softPuff: PIXI.Texture
  readonly sparkDot: PIXI.Texture
  readonly moteSoft: PIXI.Texture
  readonly arcStreak: PIXI.Texture
}

const INDUSTRIAL_STEAM_SMOKE_RE =
  /chimney|smokestack|steam|engine|boiler|locomotive|furnace|forge|pipe|vent|kiln|factory|machine/i
const FIRE_EMBER_SCENERY_RE = /brazier|torch|campfire|firepit|hearth|lantern|StreetLamp|cauldron|barrel_fire/i

const POOL_CAPACITY = 144

export function classifySceneryEmitterKind(resourcePath: string): 'industrial' | 'fire' | null {
  if (!resourcePath) return null
  if (INDUSTRIAL_STEAM_SMOKE_RE.test(resourcePath)) return 'industrial'
  if (FIRE_EMBER_SCENERY_RE.test(resourcePath)) return 'fire'
  return null
}

function createProceduralAtlasFrames(): SubAtlasFrames | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Quadrant (0,0): Soft billowing smoke / steam puff
  const g0 = ctx.createRadialGradient(16, 16, 1, 16, 16, 15)
  g0.addColorStop(0, 'rgba(255,255,255,0.95)')
  g0.addColorStop(0.55, 'rgba(230,235,245,0.52)')
  g0.addColorStop(1, 'rgba(200,210,225,0)')
  ctx.fillStyle = g0
  ctx.fillRect(0, 0, 32, 32)

  // Quadrant (32,0): Crisp glowing forge ember / arcane spark
  const g1 = ctx.createRadialGradient(48, 16, 0.5, 48, 16, 10)
  g1.addColorStop(0, 'rgba(255,255,255,1)')
  g1.addColorStop(0.35, 'rgba(255,240,200,0.85)')
  g1.addColorStop(1, 'rgba(255,200,120,0)')
  ctx.fillStyle = g1
  ctx.fillRect(32, 0, 32, 32)

  // Quadrant (0,32): Sunbeam dust mote / falling ash flake
  const g2 = ctx.createRadialGradient(16, 48, 0.5, 16, 48, 8)
  g2.addColorStop(0, 'rgba(255,252,240,0.9)')
  g2.addColorStop(0.6, 'rgba(245,235,210,0.4)')
  g2.addColorStop(1, 'rgba(240,230,200,0)')
  ctx.fillStyle = g2
  ctx.fillRect(0, 32, 32, 32)

  // Quadrant (32,32): Sharp diagonal Tesla / arcane interference streak
  ctx.save()
  ctx.translate(48, 48)
  ctx.rotate(-Math.PI / 5)
  const g3 = ctx.createLinearGradient(-12, 0, 12, 0)
  g3.addColorStop(0, 'rgba(255,255,255,0)')
  g3.addColorStop(0.5, 'rgba(255,255,255,1)')
  g3.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g3
  ctx.fillRect(-12, -2.5, 24, 5)
  ctx.restore()

  const base = PIXI.Texture.from(canvas)
  const src = base.source
  return {
    base,
    softPuff: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(0, 0, 32, 32) }),
    sparkDot: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(32, 0, 32, 32) }),
    moteSoft: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(0, 32, 32, 32) }),
    arcStreak: new PIXI.Texture({ source: src, frame: new PIXI.Rectangle(32, 32, 32, 32) }),
  }
}

const sceneryEmitterKindCache = new WeakMap<object, 'industrial' | 'fire' | 'none'>()

export class SteampunkParticleLayer {
  readonly container: PIXI.Container
  private frames: SubAtlasFrames | null = null
  private readonly pool: ParticleSlot[] = []
  private cursor = 0
  private enabled = true
  private activeCount = 0
  private emitAccumSec = 0
  private lastTickMs = 0

  constructor() {
    this.container = new PIXI.Container()
    this.container.label = 'steampunk-ambient-particles'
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

  getActiveParticleCount(): number {
    return this.activeCount
  }

  private ensurePool(): boolean {
    if (this.pool.length === POOL_CAPACITY && this.frames) return true
    if (!this.frames) {
      this.frames = createProceduralAtlasFrames()
      if (!this.frames) return false
    }
    while (this.pool.length < POOL_CAPACITY) {
      const sp = new PIXI.Sprite(this.frames.softPuff)
      sp.anchor.set(0.5, 0.5)
      sp.visible = false
      sp.eventMode = 'none'
      this.container.addChild(sp)
      this.pool.push({
        sprite: sp,
        kind: 'steam-puff',
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        ageSec: 0,
        lifeSec: 1,
        startScale: 0.5,
        endScale: 1,
        peakAlpha: 0.4,
        spinSpeed: 0,
        phase: this.pool.length * 0.73,
      })
    }
    return true
  }

  spawnParticle(opts: {
    readonly kind: SteampunkParticleKind
    readonly x: number
    readonly y: number
    readonly vx?: number
    readonly vy?: number
    readonly lifeSec?: number
    readonly startScale?: number
    readonly endScale?: number
    readonly peakAlpha?: number
  }): void {
    if (!this.enabled || !this.ensurePool() || !this.frames) return
    const slot = this.pool[this.cursor]!
    this.cursor = (this.cursor + 1) % POOL_CAPACITY

    slot.kind = opts.kind
    slot.active = true
    slot.x = opts.x
    slot.y = opts.y
    slot.ageSec = 0

    const sp = slot.sprite
    if (opts.kind === 'coal-smoke') {
      sp.texture = this.frames.softPuff
      sp.tint = 0x3b3835
      sp.blendMode = 'normal'
      slot.vx = opts.vx ?? 11 + (Math.random() - 0.3) * 8
      slot.vy = opts.vy ?? -(22 + Math.random() * 14)
      slot.lifeSec = opts.lifeSec ?? 2.3
      slot.startScale = opts.startScale ?? 0.42
      slot.endScale = opts.endScale ?? 1.55
      slot.peakAlpha = opts.peakAlpha ?? 0.34
      slot.spinSpeed = (Math.random() - 0.5) * 0.9
    } else if (opts.kind === 'steam-puff') {
      sp.texture = this.frames.softPuff
      sp.tint = 0xe8eff8
      sp.blendMode = 'normal'
      slot.vx = opts.vx ?? 14 + (Math.random() - 0.5) * 10
      slot.vy = opts.vy ?? -(28 + Math.random() * 16)
      slot.lifeSec = opts.lifeSec ?? 1.45
      slot.startScale = opts.startScale ?? 0.3
      slot.endScale = opts.endScale ?? 1.25
      slot.peakAlpha = opts.peakAlpha ?? 0.42
      slot.spinSpeed = (Math.random() - 0.5) * 1.3
    } else if (opts.kind === 'forge-ember') {
      sp.texture = this.frames.sparkDot
      sp.tint = Math.random() > 0.35 ? 0xff9d3b : 0xffe27a
      sp.blendMode = 'add'
      slot.vx = opts.vx ?? (Math.random() - 0.5) * 18
      slot.vy = opts.vy ?? -(30 + Math.random() * 24)
      slot.lifeSec = opts.lifeSec ?? 1.05
      slot.startScale = opts.startScale ?? 0.28
      slot.endScale = opts.endScale ?? 0.1
      slot.peakAlpha = opts.peakAlpha ?? 0.85
      slot.spinSpeed = 0
    } else if (opts.kind === 'breath-vapor') {
      sp.texture = this.frames.softPuff
      sp.tint = 0xdbe8f6
      sp.blendMode = 'normal'
      slot.vx = opts.vx ?? (Math.random() - 0.5) * 7
      slot.vy = opts.vy ?? -(10 + Math.random() * 6)
      slot.lifeSec = opts.lifeSec ?? 0.85
      slot.startScale = opts.startScale ?? 0.16
      slot.endScale = opts.endScale ?? 0.48
      slot.peakAlpha = opts.peakAlpha ?? 0.24
      slot.spinSpeed = 0.4
    } else if (opts.kind === 'arcane-wisp') {
      sp.texture = this.frames.sparkDot
      sp.tint = 0xb978ff
      sp.blendMode = 'add'
      slot.vx = opts.vx ?? (Math.random() - 0.5) * 20
      slot.vy = opts.vy ?? -(16 + Math.random() * 14)
      slot.lifeSec = opts.lifeSec ?? 0.9
      slot.startScale = opts.startScale ?? 0.34
      slot.endScale = opts.endScale ?? 0.12
      slot.peakAlpha = opts.peakAlpha ?? 0.78
      slot.spinSpeed = 1.8
    } else if (opts.kind === 'tesla-spark') {
      sp.texture = this.frames.arcStreak
      sp.tint = 0x6ce6ff
      sp.blendMode = 'add'
      slot.vx = opts.vx ?? (Math.random() - 0.5) * 38
      slot.vy = opts.vy ?? (Math.random() - 0.5) * 32 - 8
      slot.lifeSec = opts.lifeSec ?? 0.32
      slot.startScale = opts.startScale ?? 0.48
      slot.endScale = opts.endScale ?? 0.18
      slot.peakAlpha = opts.peakAlpha ?? 0.92
      slot.spinSpeed = (Math.random() - 0.5) * 9
    } else {
      // 'dust-mote'
      sp.texture = this.frames.moteSoft
      sp.tint = 0xf4e4b8
      sp.blendMode = 'add'
      slot.vx = opts.vx ?? 5 + (Math.random() - 0.5) * 8
      slot.vy = opts.vy ?? (Math.random() - 0.45) * 7
      slot.lifeSec = opts.lifeSec ?? 2.8
      slot.startScale = opts.startScale ?? 0.22
      slot.endScale = opts.endScale ?? 0.28
      slot.peakAlpha = opts.peakAlpha ?? 0.32
      slot.spinSpeed = 0
    }

    sp.position.set(slot.x, slot.y)
    sp.scale.set(slot.startScale)
    sp.alpha = 0.01
    sp.visible = true
    if (this.activeCount < POOL_CAPACITY) this.activeCount++
  }

  update(options: {
    readonly timeMs: number
    readonly entities: Iterable<Entity> | undefined
    readonly map: GameMap | undefined
    readonly centerWorldX: number
    readonly centerWorldY: number
    readonly hour: number
    readonly weather: AtmosphereWeatherKind
    readonly isUnderground: boolean
    readonly heroAptitude?: number
  }): void {
    if (!this.enabled || !options.map || this.container.destroyed || !this.ensurePool()) {
      this.container.visible = false
      this.activeCount = 0
      return
    }
    this.container.visible = true
    const nowMs = Number.isFinite(options.timeMs) && options.timeMs > 0 ? options.timeMs : performance.now()
    const dtSec =
      this.lastTickMs > 0 ? Math.min(0.1, Math.max(0.001, (nowMs - this.lastTickMs) * 0.001)) : 1 / 60
    this.lastTickMs = nowMs

    // 1. Emit environmental & steampunk particles at ~12 Hz cadence
    this.emitAccumSec += dtSec
    if (this.emitAccumSec >= 0.085 && options.entities) {
      this.emitAccumSec = 0
      const cullX = 820
      const cullY = 560
      let emitted = 0
      const nightOrCold = !options.isUnderground && (options.hour < 7 || options.hour >= 19 || options.weather !== 'clear')

      for (const ent of options.entities) {
        if (emitted >= 6) break
        if (ent.map !== options.map) continue
        const cur = ent.visual?.classes?.current as { resourcePath?: string; sprite?: Sprite } | undefined
        const iso = cur?.sprite?.iso
        if (!iso || iso.destroyed || !iso.visible) continue
        const wx = iso.position.x
        const wy = iso.position.y
        if (Math.abs(wx - options.centerWorldX) > cullX || Math.abs(wy - options.centerWorldY) > cullY) continue

        const baseType = ent.base?.type ?? ''
        if (baseType === 'Scenery' && cur) {
          let cachedKind = sceneryEmitterKindCache.get(cur)
          if (cachedKind === undefined) {
            cachedKind = classifySceneryEmitterKind(String(cur.resourcePath ?? '')) ?? 'none'
            sceneryEmitterKindCache.set(cur, cachedKind)
          }
          const kind = cachedKind === 'none' ? null : cachedKind
          if (kind === 'industrial') {
            const topY = wy - Math.max(36, Math.min(130, (iso.height || 64) * 0.82))
            this.spawnParticle({
              kind: Math.random() > 0.45 ? 'steam-puff' : 'coal-smoke',
              x: wx + (Math.random() - 0.5) * 10,
              y: topY,
            })
            if (Math.random() > 0.65) {
              this.spawnParticle({ kind: 'forge-ember', x: wx + (Math.random() - 0.5) * 8, y: topY + 6 })
            }
            emitted++
          } else if (kind === 'fire' && (options.isUnderground || options.hour >= 18 || options.hour < 7)) {
            const topY = wy - Math.max(24, Math.min(96, (iso.height || 48) * 0.78))
            if (Math.random() > 0.45) {
              this.spawnParticle({ kind: 'forge-ember', x: wx + (Math.random() - 0.5) * 8, y: topY })
              emitted++
            }
          }
        } else if ((baseType === 'PC' || baseType === 'Npc') && nightOrCold && Math.random() > 0.91) {
          this.spawnParticle({
            kind: 'breath-vapor',
            x: wx + (Math.random() - 0.5) * 6,
            y: wy - 52,
          })
          emitted++
        }
      }

      // Ambient sunbeam / dungeon dust motes around the camera
      if (options.weather !== 'rain' && options.weather !== 'storm' && Math.random() > 0.35) {
        this.spawnParticle({
          kind: 'dust-mote',
          x: options.centerWorldX + (Math.random() - 0.5) * 760,
          y: options.centerWorldY + (Math.random() - 0.5) * 480,
        })
      }

      // Magick vs. Tech extreme aptitude aura resonance around hero
      const apt = options.heroAptitude ?? 0
      if (Math.abs(apt) >= 55 && Math.random() > 0.58) {
        this.spawnParticle({
          kind: apt > 0 ? 'arcane-wisp' : 'tesla-spark',
          x: options.centerWorldX + (Math.random() - 0.5) * 28,
          y: options.centerWorldY - 26 + (Math.random() - 0.5) * 24,
        })
      }
    }

    // 2. Integrate active particle slots in-place (skip loop when 0 live particles)
    if (this.activeCount > 0) {
      let live = 0
      for (let i = 0; i < this.pool.length; i++) {
        const slot = this.pool[i]!
        if (!slot.active) continue
        slot.ageSec += dtSec
        if (slot.ageSec >= slot.lifeSec) {
          slot.active = false
          slot.sprite.visible = false
          continue
        }
        const t = slot.ageSec / slot.lifeSec
        const sway = Math.sin(slot.ageSec * 3.1 + slot.phase) * 6 * dtSec
        slot.x += slot.vx * dtSec + sway
        slot.y += slot.vy * dtSec
        const scale = slot.startScale + (slot.endScale - slot.startScale) * t
        const fadeIn = Math.min(1, t * 4.2)
        const fadeOut = 1 - t * t
        slot.sprite.position.set(slot.x, slot.y)
        slot.sprite.scale.set(scale)
        slot.sprite.rotation += slot.spinSpeed * dtSec
        slot.sprite.alpha = Math.max(0.01, slot.peakAlpha * fadeIn * fadeOut)
        live++
      }
      this.activeCount = live
    }
  }

  clear(): void {
    for (const slot of this.pool) {
      slot.active = false
      if (!slot.sprite.destroyed) slot.sprite.visible = false
    }
    this.activeCount = 0
  }

  destroy(): void {
    this.clear()
    if (!this.container.destroyed) {
      this.container.destroy({ children: true })
    }
    if (this.frames && !this.frames.base.destroyed) {
      this.frames.base.destroy(true)
    }
    this.frames = null
    this.pool.length = 0
  }
}
