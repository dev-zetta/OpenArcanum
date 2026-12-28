// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * 2D Raymarched Wall & Closed-Door Light Occlusion Grid (Phase 2 Lighting Overhaul).
 *
 * Builds a fast tile-level occlusion set from active `Wall` and closed `Portal` entities
 * and generates cached `128x128` 2D raymarched radial light masks so street lamps,
 * lanterns, and torches stop cleanly at walls and stream through open doorways.
 */
import * as PIXI from 'pixi.js'
import type Entity from '../../shared/entity/Entity'
import type GameMap from '../Map'

const MASK_SIZE = 128
const HALF_MASK = MASK_SIZE / 2
const RAY_STEPS = 14
const MAX_CACHED_MASKS = 256

function tileHashKey(tx: number, ty: number): number {
  return ((tx & 0xfffff) * 0x100000) + (ty & 0xfffff)
}

export class LightOcclusionGrid {
  private readonly wallTiles = new Set<number>()
  private readonly closedDoorTiles = new Set<number>()
  private readonly maskCache = new Map<string, PIXI.Texture>()
  private generation = 0

  /** Rebuilds the active wall & closed-door tile sets from loaded entities on `map`. */
  rebuild(entities: Iterable<Entity> | undefined, map: GameMap | undefined): boolean {
    const prevWallCount = this.wallTiles.size
    const prevDoorCount = this.closedDoorTiles.size
    this.wallTiles.clear()
    this.closedDoorTiles.clear()
    if (!entities || !map) return false

    for (const ent of entities) {
      if (ent.map !== map) continue
      const t = String(ent.base?.type ?? '')
      if (t !== 'Wall' && t !== 'Portal') continue
      const loc = ent.base?.location
      if (!loc || !Number.isFinite(loc.x) || !Number.isFinite(loc.y)) continue
      const flags = ent.base?.flags as { has?: (f: string) => boolean } | undefined
      if (flags?.has?.('SeeThrough')) continue

      const tx = Math.round(loc.x)
      const ty = Math.round(loc.y)
      if (t === 'Wall') {
        this.wallTiles.add(tileHashKey(tx, ty))
      } else {
        const isOpen =
          (ent as unknown as { portalOpen?: boolean }).portalOpen === true ||
          Boolean(flags?.has?.('NoBlock')) ||
          Boolean(flags?.has?.('Open'))
        if (!isOpen) {
          this.closedDoorTiles.add(tileHashKey(tx, ty))
        }
      }
    }

    const changed = this.wallTiles.size !== prevWallCount || this.closedDoorTiles.size !== prevDoorCount
    if (changed) {
      this.generation++
      this.clearCache()
    }
    return changed
  }

  /** Returns true if tile `(tx, ty)` blocks point-light rays (opaque Wall or closed Portal). */
  isOccluded(tx: number, ty: number): boolean {
    const key = tileHashKey(tx, ty)
    return this.wallTiles.has(key) || this.closedDoorTiles.has(key)
  }

  /**
   * Computes a compact signature of nearby occluders around `(lightTx, lightTy)` so
   * light masks only regenerate when a nearby wall or door state actually changes.
   */
  localSignature(lightTx: number, lightTy: number, radiusTiles = 6): string {
    const cx = Math.round(lightTx)
    const cy = Math.round(lightTy)
    let bits = 0
    let count = 0
    for (let dy = -radiusTiles; dy <= radiusTiles; dy++) {
      for (let dx = -radiusTiles; dx <= radiusTiles; dx++) {
        if (dx === 0 && dy === 0) continue
        if (this.isOccluded(cx + dx, cy + dy)) {
          bits = (bits * 31 + ((dx + 16) << 5) + (dy + 16)) | 0
          count++
        }
      }
    }
    return `${cx},${cy}:${count}:${bits >>> 0}`
  }

  /**
   * Renders (or returns cached) a `128x128` 2D raymarched radial light mask for a light
   * at `(lightTx, lightTy)`. Returns `null` if no occluders exist within radius (caller
   * should use the shared unoccluded radial texture for zero extra GPU memory).
   */
  getRaymarchedMask(lightTx: number, lightTy: number, radiusPx = 128): PIXI.Texture | null {
    if (typeof document === 'undefined') return null
    const cx = Math.round(lightTx)
    const cy = Math.round(lightTy)

    // Fast check: if there are no walls/closed doors within 6 tiles, reuse unoccluded radial texture
    let hasNearbyOccluder = false
    for (let dy = -6; dy <= 6 && !hasNearbyOccluder; dy++) {
      for (let dx = -6; dx <= 6; dx++) {
        if ((dx !== 0 || dy !== 0) && this.isOccluded(cx + dx, cy + dy)) {
          hasNearbyOccluder = true
          break
        }
      }
    }
    if (!hasNearbyOccluder) return null

    const sig = this.localSignature(cx, cy, 6)
    const cached = this.maskCache.get(sig)
    if (cached && !cached.destroyed) return cached

    // Never destroy a live cached texture while LightLayer may still reference it;
    // fall back to the shared unoccluded radial texture once the cache budget is full.
    if (this.maskCache.size >= MAX_CACHED_MASKS) {
      return null
    }

    const canvas = document.createElement('canvas')
    canvas.width = MASK_SIZE
    canvas.height = MASK_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const img = ctx.createImageData(MASK_SIZE, MASK_SIZE)
    const data = img.data

    // Isometric inverse scale: worldX = 40*(tx - ty), worldY = 20*(tx + ty)
    // => dtx = dx/80 + dy/40, dty = dy/40 - dx/80
    const worldScale = (radiusPx * 2) / MASK_SIZE

    for (let py = 0; py < MASK_SIZE; py++) {
      const ny = (py + 0.5 - HALF_MASK) / HALF_MASK
      const wy = ny * HALF_MASK * worldScale
      for (let px = 0; px < MASK_SIZE; px++) {
        const nx = (px + 0.5 - HALF_MASK) / HALF_MASK
        const dist = Math.hypot(nx, ny)
        if (dist >= 1.0) continue

        // Smooth radial falloff matching Arcanum's warm light pools
        const radial = Math.pow(1.0 - dist, 1.85)
        const wx = nx * HALF_MASK * worldScale
        const dtx = wx / 80 + wy / 40
        const dty = wy / 40 - wx / 80

        // 2D raymarch from light origin to target pixel in tile space
        let visibility = 1.0
        for (let s = 1; s <= RAY_STEPS; s++) {
          const frac = s / RAY_STEPS
          const rx = Math.round(lightTx + dtx * frac)
          const ry = Math.round(lightTy + dty * frac)
          if (rx === cx && ry === cy) continue
          if (this.isOccluded(rx, ry)) {
            // Soft penumbra: attenuate strongly behind opaque walls/closed doors
            visibility *= 0.22
            if (visibility < 0.08) {
              visibility = 0.06
              break
            }
          }
        }

        const intensity = Math.max(0, Math.min(255, Math.round(radial * visibility * 255)))
        const idx = (py * MASK_SIZE + px) * 4
        data[idx] = intensity
        data[idx + 1] = intensity
        data[idx + 2] = intensity
        data[idx + 3] = intensity
      }
    }

    ctx.putImageData(img, 0, 0)
    const tex = PIXI.Texture.from(canvas)
    this.maskCache.set(sig, tex)
    return tex
  }

  getOccluderStats(): { readonly walls: number; readonly closedDoors: number; readonly cachedMasks: number } {
    return {
      walls: this.wallTiles.size,
      closedDoors: this.closedDoorTiles.size,
      cachedMasks: this.maskCache.size,
    }
  }

  clearCache(): void {
    for (const tex of this.maskCache.values()) {
      if (!tex.destroyed) tex.destroy(true)
    }
    this.maskCache.clear()
  }

  destroy(): void {
    this.clearCache()
    this.wallTiles.clear()
    this.closedDoorTiles.clear()
  }
}
