// SPDX-License-Identifier: GPL-3.0-or-later
import * as PIXI from 'pixi.js'
import Sector from '../../shared/map/Sector'
import type {
  EditorJumpPointRecord,
  EditorLightRecord,
  EditorMarqueeBox,
  EditorSelection,
  EditorTileScriptRecord,
  EditorToolId,
  EditorViewOptions,
} from './EditorTypes'

export interface OverlayTileProjector {
  tileToWorld(tx: number, ty: number): { x: number; y: number }
}

export interface OverlayGhostPreview {
  readonly texture: PIXI.Texture
  readonly tileX: number
  readonly tileY: number
  readonly flipped?: boolean
  readonly isGroundTile?: boolean
  readonly isRoof?: boolean
}

export interface OverlayRenderInput {
  readonly view: Readonly<EditorViewOptions>
  readonly activeTool: EditorToolId
  readonly cursorTile: readonly [number, number]
  readonly brushSize: 1 | 2 | 3 | 5
  readonly placementRotation: number
  readonly selection: EditorSelection | null
  readonly multiSelectTiles?: ReadonlyArray<readonly [number, number]>
  readonly marquee?: EditorMarqueeBox | null
  readonly activeWaypoints?: ReadonlyArray<readonly [number, number]>
  readonly draggingWaypointIndex?: number | null
  readonly ghostPreview?: OverlayGhostPreview | null
  readonly loadedSectors: Iterable<{
    readonly x: number
    readonly y: number
    readonly tiles?: (({ blocked?: boolean } | null | undefined)[] | undefined)[]
    readonly lights?: readonly Record<string, unknown>[]
  }>
  readonly jumpPoints: readonly EditorJumpPointRecord[]
  readonly tileScripts: readonly EditorTileScriptRecord[]
  readonly extraLights: readonly EditorLightRecord[]
  readonly viewportSize: readonly [number, number]
}

function drawIsoDiamond(g: PIXI.Graphics, cx: number, cy: number, halfW = 40, halfH = 20): void {
  g.moveTo(cx, cy - halfH)
  g.lineTo(cx + halfW, cy)
  g.lineTo(cx, cy + halfH)
  g.lineTo(cx - halfW, cy)
  g.closePath()
}

function drawFacingArrow(g: PIXI.Graphics, cx: number, cy: number, rotation: number, color = 0xfef08a): void {
  const rad = (((rotation % 8) + 8) % 8) * (Math.PI / 4) - Math.PI / 2
  const ex = cx + Math.cos(rad) * 32
  const ey = cy + Math.sin(rad) * 18
  g.moveTo(cx, cy)
  g.lineTo(ex, ey)
  const headL = 8
  g.lineTo(ex - Math.cos(rad - 0.5) * headL, ey - Math.sin(rad - 0.5) * headL)
  g.moveTo(ex, ey)
  g.lineTo(ex - Math.cos(rad + 0.5) * headL, ey - Math.sin(rad + 0.5) * headL)
  g.stroke({ color, width: 2.2, alpha: 0.95 })
}

/**
 * PixiJS v8 overlay layer for WorldEd Studio mode.
 * Renders world-space sector grids, tile grids, 4x4 roof cell grids, tile blockers,
 * lights, jump points, tile scripts, NPC waypoint polylines & handles, brush footprint,
 * multi-selection & facing gizmos, box-select marquee, and 800x600 reference guides.
 */
export class EditorOverlayLayer {
  readonly worldContainer = new PIXI.Container()
  readonly screenContainer = new PIXI.Container()
  private readonly ghostSprite = new PIXI.Sprite(PIXI.Texture.EMPTY)
  private readonly worldGfx = new PIXI.Graphics()
  private readonly screenGfx = new PIXI.Graphics()
  private readonly waypointLabels: PIXI.Text[] = []
  private attachedWorldParent: PIXI.Container | null = null
  private attachedScreenParent: PIXI.Container | null = null

  constructor() {
    this.worldContainer.label = 'worlded-world-overlay'
    this.worldContainer.zIndex = 999999
    this.worldContainer.eventMode = 'none'
    this.ghostSprite.alpha = 0.58
    this.ghostSprite.eventMode = 'none'
    this.ghostSprite.visible = false
    this.worldContainer.addChild(this.ghostSprite, this.worldGfx)

    this.screenContainer.label = 'worlded-screen-overlay'
    this.screenContainer.zIndex = 999999
    this.screenContainer.eventMode = 'none'
    this.screenContainer.addChild(this.screenGfx)
  }

  attach(worldParent: PIXI.Container, screenParent: PIXI.Container): void {
    if (this.attachedWorldParent !== worldParent) {
      this.detach()
      worldParent.addChild(this.worldContainer)
      screenParent.addChild(this.screenContainer)
      this.attachedWorldParent = worldParent
      this.attachedScreenParent = screenParent
    }
    this.worldContainer.visible = true
    this.screenContainer.visible = true
  }

  detach(): void {
    if (this.attachedWorldParent && this.worldContainer.parent === this.attachedWorldParent) {
      this.attachedWorldParent.removeChild(this.worldContainer)
    }
    if (this.attachedScreenParent && this.screenContainer.parent === this.attachedScreenParent) {
      this.attachedScreenParent.removeChild(this.screenContainer)
    }
    this.attachedWorldParent = null
    this.attachedScreenParent = null
    this.ghostSprite.visible = false
    this.ghostSprite.texture = PIXI.Texture.EMPTY
    for (const lbl of this.waypointLabels) lbl.visible = false
    this.worldGfx.clear()
    this.screenGfx.clear()
  }

  redraw(projector: OverlayTileProjector, input: OverlayRenderInput): void {
    const g = this.worldGfx
    const sg = this.screenGfx
    g.clear()
    sg.clear()

    const { view, activeTool, cursorTile, brushSize, selection } = input
    const sectors = [...input.loadedSectors]

    // 1. 64x64 Sector Boundaries (WorldEd bright yellow lines)
    if (view.sectorGrid) {
      for (const sec of sectors) {
        const x0 = sec.x * Sector.Width
        const y0 = sec.y * Sector.Height
        const x1 = x0 + Sector.Width
        const y1 = y0 + Sector.Height
        const p00 = projector.tileToWorld(x0, y0)
        const p10 = projector.tileToWorld(x1, y0)
        const p11 = projector.tileToWorld(x1, y1)
        const p01 = projector.tileToWorld(x0, y1)
        g.moveTo(p00.x, p00.y)
        g.lineTo(p10.x, p10.y)
        g.lineTo(p11.x, p11.y)
        g.lineTo(p01.x, p01.y)
        g.closePath()
        g.stroke({ color: 0xfacc15, width: 2, alpha: 0.78 })
      }
    }

    // 2. Local Tile Grid around cursor (bounded 24x24 window for crisp 60fps rendering)
    if (view.tileGrid) {
      const [cx, cy] = cursorTile
      const rad = 12
      for (let ty = cy - rad; ty <= cy + rad; ty++) {
        for (let tx = cx - rad; tx <= cx + rad; tx++) {
          if (tx < 0 || ty < 0) continue
          const pt = projector.tileToWorld(tx, ty)
          drawIsoDiamond(g, pt.x, pt.y)
        }
      }
      g.stroke({ color: 0x94a3b8, width: 1, alpha: 0.28 })
    }

    // 2b. 4x4 Roof Cell Grid (shown when roofGrid is toggled OR roof-paint tool is active)
    if (view.roofGrid || activeTool === 'roof-paint') {
      const rcx = Math.floor(cursorTile[0] / 4)
      const rcy = Math.floor(cursorTile[1] / 4)
      for (let ry = rcy - 4; ry <= rcy + 4; ry++) {
        for (let rx = rcx - 4; rx <= rcx + 4; rx++) {
          if (rx < 0 || ry < 0) continue
          const x0 = rx * 4
          const y0 = ry * 4
          const p00 = projector.tileToWorld(x0, y0)
          const p10 = projector.tileToWorld(x0 + 4, y0)
          const p11 = projector.tileToWorld(x0 + 4, y0 + 4)
          const p01 = projector.tileToWorld(x0, y0 + 4)
          g.moveTo(p00.x, p00.y)
          g.lineTo(p10.x, p10.y)
          g.lineTo(p11.x, p11.y)
          g.lineTo(p01.x, p01.y)
          g.closePath()
        }
      }
      g.stroke({ color: 0xf97316, width: 1.5, alpha: 0.55 })
    }

    // 3. Tile Blockers
    if (view.tileBlockers) {
      const [cx, cy] = cursorTile
      for (const sec of sectors) {
        if (!sec.tiles) continue
        const baseX = sec.x * Sector.Width
        const baseY = sec.y * Sector.Height
        for (let ly = 0; ly < sec.tiles.length; ly++) {
          const row = sec.tiles[ly]
          if (!row) continue
          const ty = baseY + ly
          if (Math.abs(ty - cy) > 40) continue
          for (let lx = 0; lx < row.length; lx++) {
            const tile = row[lx]
            if (!tile?.blocked) continue
            const tx = baseX + lx
            if (Math.abs(tx - cx) > 40) continue
            const pt = projector.tileToWorld(tx, ty)
            drawIsoDiamond(g, pt.x, pt.y, 34, 17)
            g.fill({ color: 0xef4444, alpha: 0.28 })
            g.stroke({ color: 0xf87171, width: 1.2, alpha: 0.75 })
          }
        }
      }
    }

    // 4. Lights Gizmos
    if (view.lights) {
      for (const sec of sectors) {
        if (!Array.isArray(sec.lights)) continue
        for (const light of sec.lights) {
          const loc = light.location as readonly [number, number] | undefined
          if (!Array.isArray(loc) || loc.length < 2) continue
          const pt = projector.tileToWorld(Number(loc[0]), Number(loc[1]))
          const rgb = light.rgb as readonly [number, number, number] | undefined
          const color =
            Array.isArray(rgb) && rgb.length >= 3
              ? ((Number(rgb[0]) & 0xff) << 16) | ((Number(rgb[1]) & 0xff) << 8) | (Number(rgb[2]) & 0xff)
              : 0xfbbf24
          g.circle(pt.x, pt.y, 10)
          g.fill({ color, alpha: 0.65 })
          g.stroke({ color: 0xfef08a, width: 1.5, alpha: 0.9 })
          g.circle(pt.x, pt.y, 38)
          g.stroke({ color: 0xfde047, width: 1, alpha: 0.3 })
        }
      }
      for (const light of input.extraLights) {
        const pt = projector.tileToWorld(light.location[0], light.location[1])
        const color = ((light.rgb[0] & 0xff) << 16) | ((light.rgb[1] & 0xff) << 8) | (light.rgb[2] & 0xff)
        g.circle(pt.x, pt.y, 11)
        g.fill({ color, alpha: 0.75 })
        g.stroke({ color: 0xffffff, width: 1.5, alpha: 0.95 })
      }
    }

    // 5. Jump Points (with destination link indicator if same-map)
    if (view.jumpPoints) {
      for (const jp of input.jumpPoints) {
        const pt = projector.tileToWorld(jp.source[0], jp.source[1])
        drawIsoDiamond(g, pt.x, pt.y, 30, 15)
        g.fill({ color: 0x06b6d4, alpha: 0.35 })
        g.stroke({ color: 0x22d3ee, width: 2, alpha: 0.95 })
        if (jp.dest[0] !== jp.source[0] || jp.dest[1] !== jp.source[1]) {
          const dst = projector.tileToWorld(jp.dest[0], jp.dest[1])
          g.moveTo(pt.x, pt.y)
          g.lineTo(dst.x, dst.y)
          g.stroke({ color: 0x22d3ee, width: 1.2, alpha: 0.45 })
        }
      }
    }

    // 6. Tile Scripts
    if (view.tileScripts) {
      for (const ts of input.tileScripts) {
        const pt = projector.tileToWorld(ts.tile[0], ts.tile[1])
        drawIsoDiamond(g, pt.x, pt.y, 26, 13)
        g.fill({ color: 0xd946ef, alpha: 0.35 })
        g.stroke({ color: 0xf0abfc, width: 2, alpha: 0.95 })
      }
    }

    // 6b. Selected NPC Patrol Waypoints Graph (with numbered draggable vertex handles)
    for (const lbl of this.waypointLabels) lbl.visible = false
    if (view.waypoints && input.activeWaypoints && input.activeWaypoints.length > 0) {
      const pts = input.activeWaypoints.map(([wx, wy]) => projector.tileToWorld(wx, wy))
      if (selection) {
        const start = projector.tileToWorld(selection.tileX, selection.tileY)
        g.moveTo(start.x, start.y)
        g.lineTo(pts[0]!.x, pts[0]!.y)
        g.stroke({ color: 0x34d399, width: 2, alpha: 0.7 })
      }
      for (let i = 0; i < pts.length - 1; i++) {
        g.moveTo(pts[i]!.x, pts[i]!.y)
        g.lineTo(pts[i + 1]!.x, pts[i + 1]!.y)
        g.stroke({ color: 0x10b981, width: 2.2, alpha: 0.9 })
      }
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i]!
        const isDragging = input.draggingWaypointIndex === i
        if (isDragging) {
          g.circle(pt.x, pt.y, 15)
          g.stroke({ color: 0xfef08a, width: 2.4, alpha: 0.98 })
        }
        g.circle(pt.x, pt.y, 10)
        g.fill({ color: isDragging ? 0xf59e0b : 0x10b981, alpha: 0.9 })
        g.stroke({ color: 0xecfdf5, width: 1.8, alpha: 1 })
        let lbl = this.waypointLabels[i]
        if (!lbl) {
          lbl = new PIXI.Text({
            text: String(i + 1),
            style: { fontFamily: 'monospace', fontSize: 10, fontWeight: 'bold', fill: 0xffffff },
          })
          lbl.anchor.set(0.5, 0.5)
          lbl.eventMode = 'none'
          this.worldContainer.addChild(lbl)
          this.waypointLabels[i] = lbl
        }
        lbl.text = String(i + 1)
        lbl.position.set(pt.x, pt.y)
        lbl.visible = true
      }
    }

    // 7a. Translucent Artwork Ghost Brush Preview Under Cursor
    const ghost = input.ghostPreview
    if (ghost && ghost.texture && ghost.texture !== PIXI.Texture.EMPTY && !ghost.texture.destroyed) {
      const gx = ghost.isRoof ? Math.floor(ghost.tileX / 4) * 4 : ghost.tileX
      const gy = ghost.isRoof ? Math.floor(ghost.tileY / 4) * 4 : ghost.tileY
      const pt = projector.tileToWorld(gx, gy)
      this.ghostSprite.texture = ghost.texture
      if (ghost.isGroundTile) {
        const origH = ghost.texture.orig.height > 0 ? ghost.texture.orig.height : 40
        this.ghostSprite.anchor.set(39 / 78, 39 / origH)
      } else if (ghost.texture.defaultAnchor) {
        this.ghostSprite.anchor.set(ghost.texture.defaultAnchor.x, ghost.texture.defaultAnchor.y)
      } else {
        this.ghostSprite.anchor.set(0.5, 0.85)
      }
      this.ghostSprite.scale.set(ghost.flipped ? -1 : 1, 1)
      this.ghostSprite.position.set(pt.x, pt.y)
      this.ghostSprite.visible = true
    } else {
      this.ghostSprite.visible = false
      if (this.ghostSprite.texture !== PIXI.Texture.EMPTY) {
        this.ghostSprite.texture = PIXI.Texture.EMPTY
      }
    }

    // 7. Hover Brush Footprint (or 4x4 roof cell highlight + placement facing preview)
    if (activeTool === 'roof-paint') {
      const rx0 = Math.floor(cursorTile[0] / 4) * 4
      const ry0 = Math.floor(cursorTile[1] / 4) * 4
      const p00 = projector.tileToWorld(rx0, ry0)
      const p10 = projector.tileToWorld(rx0 + 4, ry0)
      const p11 = projector.tileToWorld(rx0 + 4, ry0 + 4)
      const p01 = projector.tileToWorld(rx0, ry0 + 4)
      g.moveTo(p00.x, p00.y)
      g.lineTo(p10.x, p10.y)
      g.lineTo(p11.x, p11.y)
      g.lineTo(p01.x, p01.y)
      g.closePath()
      g.fill({ color: 0xf97316, alpha: 0.22 })
      g.stroke({ color: 0xfdba74, width: 2.2, alpha: 0.95 })
    } else {
      const halfBrush = Math.floor(brushSize / 2)
      for (let dy = -halfBrush; dy <= halfBrush; dy++) {
        for (let dx = -halfBrush; dx <= halfBrush; dx++) {
          const tx = cursorTile[0] + dx
          const ty = cursorTile[1] + dy
          if (tx < 0 || ty < 0) continue
          const pt = projector.tileToWorld(tx, ty)
          drawIsoDiamond(g, pt.x, pt.y, 40, 20)
          g.fill({ color: 0x38bdf8, alpha: 0.16 })
          g.stroke({ color: 0x7dd3fc, width: 1.5, alpha: 0.85 })
        }
      }
      if (activeTool === 'entity-place' || activeTool === 'wall-place') {
        const pt = projector.tileToWorld(cursorTile[0], cursorTile[1])
        drawFacingArrow(g, pt.x, pt.y, input.placementRotation, 0x7dd3fc)
      }
    }

    // 8. Selection & Multi-Selection Highlights + Rotation Gizmo
    if (input.multiSelectTiles && input.multiSelectTiles.length > 1) {
      for (const [mtx, mty] of input.multiSelectTiles) {
        const pt = projector.tileToWorld(mtx, mty)
        drawIsoDiamond(g, pt.x, pt.y, 42, 21)
        g.fill({ color: 0xf59e0b, alpha: 0.16 })
        g.stroke({ color: 0xfbbf24, width: 2, alpha: 0.9 })
      }
    }
    if (selection) {
      const pt = projector.tileToWorld(selection.tileX, selection.tileY)
      drawIsoDiamond(g, pt.x, pt.y, 44, 22)
      g.stroke({ color: 0xf59e0b, width: 2.5, alpha: 1 })
      g.moveTo(pt.x - 10, pt.y)
      g.lineTo(pt.x + 10, pt.y)
      g.moveTo(pt.x, pt.y - 10)
      g.lineTo(pt.x, pt.y + 10)
      g.stroke({ color: 0xfef08a, width: 1.5, alpha: 0.9 })
      if (selection.kind === 'entity' && typeof selection.rotation === 'number') {
        drawFacingArrow(g, pt.x, pt.y, selection.rotation, 0xf59e0b)
      }
    }

    // 9. Screen-Space Marquee Box, 800x600 Game Window Reference Frame & Center Crosshair
    if (input.marquee) {
      const x = Math.min(input.marquee.startScreen[0], input.marquee.endScreen[0])
      const y = Math.min(input.marquee.startScreen[1], input.marquee.endScreen[1])
      const w = Math.abs(input.marquee.endScreen[0] - input.marquee.startScreen[0])
      const h = Math.abs(input.marquee.endScreen[1] - input.marquee.startScreen[1])
      if (w > 2 || h > 2) {
        sg.rect(x, y, w, h)
        sg.fill({ color: 0x38bdf8, alpha: 0.14 })
        sg.stroke({ color: 0x38bdf8, width: 1.5, alpha: 0.9 })
      }
    }

    const [vw, vh] = input.viewportSize
    if (view.gameWindowFrame && vw > 0 && vh > 0) {
      const fx = Math.round((vw - 800) / 2)
      const fy = Math.round((vh - 600) / 2)
      sg.rect(fx, fy, 800, 600)
      sg.stroke({ color: 0x22c55e, width: 2, alpha: 0.8 })
    }
    if (view.centerCrosshair && vw > 0 && vh > 0) {
      const cx = Math.round(vw / 2)
      const cy = Math.round(vh / 2)
      sg.moveTo(cx - 24, cy)
      sg.lineTo(cx + 24, cy)
      sg.moveTo(cx, cy - 24)
      sg.lineTo(cx, cy + 24)
      sg.stroke({ color: 0xfacc15, width: 1.5, alpha: 0.85 })
    }
  }

  dispose(): void {
    this.detach()
    for (const lbl of this.waypointLabels) {
      if (!lbl.destroyed) lbl.destroy()
    }
    this.waypointLabels.length = 0
    this.ghostSprite.destroy()
    this.worldGfx.destroy()
    this.screenGfx.destroy()
    this.worldContainer.destroy()
    this.screenContainer.destroy()
  }
}
