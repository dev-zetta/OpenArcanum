// SPDX-License-Identifier: GPL-3.0-or-later
import type { Container, Rectangle } from 'pixi.js'
import IsoSprite from './isometric/Sprite'
import { canCullOriginalGroundSprite } from './Sprite'

interface PixiInternalNode {
  _position?: { _x: number; _y: number }
  _scale?: { _x: number; _y: number }
  _pivot?: { _x: number; _y: number }
  _skew?: { _x: number; _y: number }
  _rotation?: number
  _didViewChangeTick?: number
  _didContainerChangeTick?: number
  _onRender?: unknown
}

interface Saved {
  readonly sprite: WeakRef<IsoSprite>
  readonly cullable: IsoSprite['cullable']
  readonly culled: IsoSprite['culled']
  visitEpoch: number
  changeTick: number
  wasVisible: boolean
}

interface SectorFloorCache {
  mutationEpoch: number
  containerTick: number
  childCount: number
  readonly sprites: IsoSprite[]
  readonly savedRows: Saved[]
  /** Contiguous parent-space [minX, minY, maxX, maxY] per sprite for L1-cache frustum tests. */
  readonly localBounds: Float32Array
  /** Cached culled bit (0 or 1) per sprite so we only mutate Pixi flags when crossing screen edges. */
  readonly culledState: Uint8Array
  sectorMinX: number
  sectorMinY: number
  sectorMaxX: number
  sectorMaxY: number
  allCulled: boolean
  lastPa: number
  lastPb: number
  lastPc: number
  lastPd: number
  lastPtx: number
  lastPty: number
  lastViewL: number
  lastViewT: number
  lastViewR: number
  lastViewB: number
}

const kCullingState = Symbol('cullingState')
interface CullingInternalState {
  root: WeakRef<Container> | null
  readonly active: Saved[]
  readonly ancestors: Container[]
  sectorCaches: WeakMap<Container, SectorFloorCache>
  readonly activeSectors: Set<SectorFloorCache>
  epoch: number
  lastPa: number
  lastPb: number
  lastPc: number
  lastPd: number
  lastPtx: number
  lastPty: number
  lastViewL: number
  lastViewT: number
  lastViewR: number
  lastViewB: number
}

function boundedNode(node: Container): 0 | 1 | 2 {
  const raw = node as unknown as PixiInternalNode
  if (
    node.destroyed ||
    node.boundsArea != null ||
    ((raw._onRender !== undefined ? raw._onRender !== null : node.onRender !== null) &&
      (!(node instanceof IsoSprite) || !canCullOriginalGroundSprite(node)))
  )
    return 0
  if (raw._position && raw._scale && raw._pivot && raw._skew && typeof raw._rotation === 'number') {
    if (
      !Number.isFinite(
        raw._position._x +
          raw._position._y +
          raw._scale._x +
          raw._scale._y +
          raw._pivot._x +
          raw._pivot._y +
          raw._skew._x +
          raw._skew._y +
          raw._rotation,
      )
    )
      return 0
  } else {
    const x = node.x,
      y = node.y,
      sx = node.scale.x,
      sy = node.scale.y,
      px = node.pivot.x,
      py = node.pivot.y,
      kx = node.skew.x,
      ky = node.skew.y,
      rotation = node.rotation
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(sx) ||
      !Number.isFinite(sy) ||
      !Number.isFinite(px) ||
      !Number.isFinite(py) ||
      !Number.isFinite(kx) ||
      !Number.isFinite(ky) ||
      !Number.isFinite(rotation)
    )
      return 0
  }
  const effects = node.effects
  if (!effects || effects.length === 0) return 1
  for (let i = 0; i < effects.length; i++) {
    const row = effects[i] as {
      pipe?: unknown
      filterArea?: unknown
      filters?: readonly { enabled?: boolean; padding?: unknown }[]
    }
    if (row.pipe !== 'filter' || row.filterArea != null || !Array.isArray(row.filters)) return 0
    for (let j = 0; j < row.filters.length; j++) {
      const filter = row.filters[j]!
      if (filter.enabled !== false && filter.padding !== 0) return 0
    }
  }
  return 2
}

/** GPU submission only. Source visibility, picking, allocation and depth order
 * remain independent. Only exact original-ground floor callbacks and finite leaf-art bounds are admitted. */
export default class ClientViewportCulling {
  private readonly [kCullingState]: CullingInternalState = {
    root: null,
    active: [],
    ancestors: [],
    sectorCaches: new WeakMap(),
    activeSectors: new Set(),
    epoch: 0,
    lastPa: NaN,
    lastPb: NaN,
    lastPc: NaN,
    lastPd: NaN,
    lastPtx: NaN,
    lastPty: NaN,
    lastViewL: NaN,
    lastViewT: NaN,
    lastViewR: NaN,
    lastViewB: NaN,
  }

  private restoreSprite(sprite: IsoSprite, saved: Saved): void {
    if (!sprite.destroyed) {
      sprite.cullable = saved.cullable
      sprite.culled = saved.culled
    }
    IsoSprite._setCullSaved(sprite, this, null)
  }

  clear(): void {
    const st = this[kCullingState],
      active = st.active
    for (let i = 0; i < active.length; i++) {
      const saved = active[i]!,
        sprite = saved.sprite.deref()
      if (sprite) this.restoreSprite(sprite, saved)
    }
    active.length = 0
    st.ancestors.length = 0
    st.activeSectors.clear()
    st.sectorCaches = new WeakMap()
    st.root = null
    st.lastPa = NaN
  }

  private tryBuildSectorCache(group: Container, mutationEpoch: number, visitEpoch: number): SectorFloorCache | null {
    const children = group.children,
      count = children.length
    if (count === 0) return null
    for (let i = 0; i < count; i++) {
      const ch = children[i]!
      if (ch.children.length !== 0 || !(ch instanceof IsoSprite)) return null
      if (boundedNode(ch) !== 1 || ch.cullArea != null || !canCullOriginalGroundSprite(ch)) return null
      if (!ch.visible || !ch.measurable || !ch.includeInBuild) return null
      const existing = IsoSprite._getCullSaved(ch, this) as Saved | null
      if (!existing && (ch.cullable || ch.culled)) return null
    }
    const sprites = new Array<IsoSprite>(count)
    const savedRows = new Array<Saved>(count)
    const localBounds = new Float32Array(count * 4)
    const culledState = new Uint8Array(count)
    const active = this[kCullingState].active
    let sMinX = Infinity,
      sMinY = Infinity,
      sMaxX = -Infinity,
      sMaxY = -Infinity
    for (let i = 0; i < count; i++) {
      const iso = children[i] as IsoSprite
      const raw = iso as unknown as PixiInternalNode
      const tick = (((raw._didViewChangeTick ?? 0) & 0xffff) << 16) | ((raw._didContainerChangeTick ?? 0) & 0xffff)
      let saved = IsoSprite._getCullSaved(iso, this) as Saved | null
      if (!saved) {
        saved = {
          sprite: new WeakRef(iso),
          cullable: iso.cullable,
          culled: iso.culled,
          visitEpoch,
          changeTick: tick,
          wasVisible: true,
        }
        IsoSprite._setCullSaved(iso, this, saved)
        active.push(saved)
      } else {
        saved.visitEpoch = visitEpoch
        saved.changeTick = tick
        saved.wasVisible = true
      }
      iso.cullable = true
      iso.updateLocalTransform()
      const lt = iso.localTransform,
        rb = iso.bounds
      let minX = 0,
        minY = 0,
        maxX = 0,
        maxY = 0
      if (rb && rb.minX <= rb.maxX && rb.minY <= rb.maxY) {
        const x0 = rb.minX,
          y0 = rb.minY,
          x1 = rb.maxX,
          y1 = rb.maxY
        if (lt.b === 0 && lt.c === 0) {
          const ax0 = lt.a * x0 + lt.tx,
            ax1 = lt.a * x1 + lt.tx,
            dy0 = lt.d * y0 + lt.ty,
            dy1 = lt.d * y1 + lt.ty
          minX = ax0 < ax1 ? ax0 : ax1
          maxX = ax0 > ax1 ? ax0 : ax1
          minY = dy0 < dy1 ? dy0 : dy1
          maxY = dy0 > dy1 ? dy0 : dy1
        } else {
          let x = lt.a * x0 + lt.c * y0 + lt.tx,
            y = lt.b * x0 + lt.d * y0 + lt.ty
          minX = maxX = x
          minY = maxY = y
          x = lt.a * x1 + lt.c * y0 + lt.tx
          y = lt.b * x1 + lt.d * y0 + lt.ty
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
          x = lt.a * x0 + lt.c * y1 + lt.tx
          y = lt.b * x0 + lt.d * y1 + lt.ty
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
          x = lt.a * x1 + lt.c * y1 + lt.tx
          y = lt.b * x1 + lt.d * y1 + lt.ty
          if (x < minX) minX = x
          if (y < minY) minY = y
          if (x > maxX) maxX = x
          if (y > maxY) maxY = y
        }
      }
      const base = i * 4
      localBounds[base] = minX
      localBounds[base + 1] = minY
      localBounds[base + 2] = maxX
      localBounds[base + 3] = maxY
      if (minX < sMinX) sMinX = minX
      if (minY < sMinY) sMinY = minY
      if (maxX > sMaxX) sMaxX = maxX
      if (maxY > sMaxY) sMaxY = maxY
      sprites[i] = iso
      savedRows[i] = saved
      culledState[i] = iso.culled ? 1 : 0
    }
    const rawGroup = group as unknown as PixiInternalNode
    const containerTick = rawGroup._didContainerChangeTick ?? 0
    const cache: SectorFloorCache = {
      mutationEpoch,
      containerTick,
      childCount: count,
      sprites,
      savedRows,
      localBounds,
      culledState,
      sectorMinX: sMinX,
      sectorMinY: sMinY,
      sectorMaxX: sMaxX,
      sectorMaxY: sMaxY,
      allCulled: false,
      lastPa: NaN,
      lastPb: NaN,
      lastPc: NaN,
      lastPd: NaN,
      lastPtx: NaN,
      lastPty: NaN,
      lastViewL: NaN,
      lastViewT: NaN,
      lastViewR: NaN,
      lastViewB: NaN,
    }
    this[kCullingState].sectorCaches.set(group, cache)
    this[kCullingState].activeSectors.add(cache)
    return cache
  }

  private cullSectorFast(
    cache: SectorFloorCache,
    visitEpoch: number,
    pa: number,
    pb: number,
    pc: number,
    pd: number,
    ptx: number,
    pty: number,
    viewLeft: number,
    viewTop: number,
    viewRight: number,
    viewBottom: number,
    markVisitEpochs: boolean,
  ): number {
    const count = cache.childCount
    if (markVisitEpochs) {
      const rows = cache.savedRows
      for (let i = 0; i < count; i++) rows[i]!.visitEpoch = visitEpoch
    }
    if (
      pa === cache.lastPa &&
      pb === cache.lastPb &&
      pc === cache.lastPc &&
      pd === cache.lastPd &&
      ptx === cache.lastPtx &&
      pty === cache.lastPty &&
      viewLeft === cache.lastViewL &&
      viewTop === cache.lastViewT &&
      viewRight === cache.lastViewR &&
      viewBottom === cache.lastViewB
    ) {
      return count
    }
    cache.lastPa = pa
    cache.lastPb = pb
    cache.lastPc = pc
    cache.lastPd = pd
    cache.lastPtx = ptx
    cache.lastPty = pty
    cache.lastViewL = viewLeft
    cache.lastViewT = viewTop
    cache.lastViewR = viewRight
    cache.lastViewB = viewBottom

    // Sector-level frustum check in O(1)
    let sMinX: number, sMinY: number, sMaxX: number, sMaxY: number
    const x0 = cache.sectorMinX,
      y0 = cache.sectorMinY,
      x1 = cache.sectorMaxX,
      y1 = cache.sectorMaxY
    if (pb === 0 && pc === 0) {
      const ax0 = pa * x0 + ptx,
        ax1 = pa * x1 + ptx,
        dy0 = pd * y0 + pty,
        dy1 = pd * y1 + pty
      sMinX = ax0 < ax1 ? ax0 : ax1
      sMaxX = ax0 > ax1 ? ax0 : ax1
      sMinY = dy0 < dy1 ? dy0 : dy1
      sMaxY = dy0 > dy1 ? dy0 : dy1
    } else {
      let x = pa * x0 + pc * y0 + ptx,
        y = pb * x0 + pd * y0 + pty
      sMinX = sMaxX = x
      sMinY = sMaxY = y
      x = pa * x1 + pc * y0 + ptx
      y = pb * x1 + pd * y0 + pty
      if (x < sMinX) sMinX = x
      if (y < sMinY) sMinY = y
      if (x > sMaxX) sMaxX = x
      if (y > sMaxY) sMaxY = y
      x = pa * x0 + pc * y1 + ptx
      y = pb * x0 + pd * y1 + pty
      if (x < sMinX) sMinX = x
      if (y < sMinY) sMinY = y
      if (x > sMaxX) sMaxX = x
      if (y > sMaxY) sMaxY = y
      x = pa * x1 + pc * y1 + ptx
      y = pb * x1 + pd * y1 + pty
      if (x < sMinX) sMinX = x
      if (y < sMinY) sMinY = y
      if (x > sMaxX) sMaxX = x
      if (y > sMaxY) sMaxY = y
    }

    const sectorOutside = sMinX >= viewRight || sMinY >= viewBottom || sMaxX <= viewLeft || sMaxY <= viewTop
    if (sectorOutside) {
      if (!cache.allCulled) {
        const sprites = cache.sprites,
          state = cache.culledState
        for (let i = 0; i < count; i++) {
          if (state[i] === 0) {
            state[i] = 1
            sprites[i]!.culled = true
          }
        }
        cache.allCulled = true
      }
      return count
    }

    cache.allCulled = false
    const bounds = cache.localBounds,
      state = cache.culledState,
      sprites = cache.sprites
    if (pb === 0 && pc === 0) {
      for (let i = 0; i < count; i++) {
        const base = i * 4
        const ax0 = pa * bounds[base]! + ptx,
          ax1 = pa * bounds[base + 2]! + ptx
        const dy0 = pd * bounds[base + 1]! + pty,
          dy1 = pd * bounds[base + 3]! + pty
        const minX = ax0 < ax1 ? ax0 : ax1,
          maxX = ax0 > ax1 ? ax0 : ax1
        const minY = dy0 < dy1 ? dy0 : dy1,
          maxY = dy0 > dy1 ? dy0 : dy1
        const culledBit = minX >= viewRight || minY >= viewBottom || maxX <= viewLeft || maxY <= viewTop ? 1 : 0
        if (state[i] !== culledBit) {
          state[i] = culledBit
          sprites[i]!.culled = culledBit === 1
        }
      }
    } else {
      for (let i = 0; i < count; i++) {
        const base = i * 4
        const lx0 = bounds[base]!,
          ly0 = bounds[base + 1]!,
          lx1 = bounds[base + 2]!,
          ly1 = bounds[base + 3]!
        let x = pa * lx0 + pc * ly0 + ptx,
          y = pb * lx0 + pd * ly0 + pty
        let minX = x,
          maxX = x,
          minY = y,
          maxY = y
        x = pa * lx1 + pc * ly0 + ptx
        y = pb * lx1 + pd * ly0 + pty
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
        x = pa * lx0 + pc * ly1 + ptx
        y = pb * lx0 + pd * ly1 + pty
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
        x = pa * lx1 + pc * ly1 + ptx
        y = pb * lx1 + pd * ly1 + pty
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
        const culledBit = minX >= viewRight || minY >= viewBottom || maxX <= viewLeft || maxY <= viewTop ? 1 : 0
        if (state[i] !== culledBit) {
          state[i] = culledBit
          sprites[i]!.culled = culledBit === 1
        }
      }
    }
    return count
  }

  frame(root: Container | undefined, screen: Pick<Rectangle, 'x' | 'y' | 'width' | 'height'>): void {
    if (
      !root ||
      root.destroyed ||
      !root.visible ||
      !Number.isFinite(screen.x) ||
      !Number.isFinite(screen.y) ||
      !Number.isFinite(screen.width) ||
      !Number.isFinite(screen.height) ||
      screen.width <= 0 ||
      screen.height <= 0
    ) {
      this.clear()
      return
    }
    const st = this[kCullingState]
    if (st.root?.deref() !== root) {
      this.clear()
      st.root = new WeakRef(root)
    }

    let ancestry = true
    const ancestors = st.ancestors
    ancestors.length = 0
    for (let node: Container | null = root.parent; node; node = node.parent) {
      if (ancestors.length >= 128 || boundedNode(node) === 0) {
        ancestry = false
        break
      }
      ancestors.push(node)
    }

    let rootPa = 1,
      rootPb = 0,
      rootPc = 0,
      rootPd = 1,
      rootPtx = 0,
      rootPty = 0
    if (ancestry) {
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const anc = ancestors[i]!
        anc.updateLocalTransform()
        const lt = anc.localTransform
        const na = rootPa * lt.a + rootPc * lt.b
        const nb = rootPb * lt.a + rootPd * lt.b
        const nc = rootPa * lt.c + rootPc * lt.d
        const nd = rootPb * lt.c + rootPd * lt.d
        const ntx = rootPa * lt.tx + rootPc * lt.ty + rootPtx
        const nty = rootPb * lt.tx + rootPd * lt.ty + rootPty
        rootPa = na
        rootPb = nb
        rootPc = nc
        rootPd = nd
        rootPtx = ntx
        rootPty = nty
      }
    }
    ancestors.length = 0

    const visitEpoch = ++st.epoch
    const mutationEpoch = IsoSprite._getGroundCullingEpoch()
    let retainedCount = 0
    let restoredAny = false
    const viewLeft = screen.x - 1,
      viewTop = screen.y - 1,
      viewRight = viewLeft + (screen.width + 2),
      viewBottom = viewTop + (screen.height + 2)
    const sameRootView =
      ancestry &&
      rootPa === st.lastPa &&
      rootPb === st.lastPb &&
      rootPc === st.lastPc &&
      rootPd === st.lastPd &&
      rootPtx === st.lastPtx &&
      rootPty === st.lastPty &&
      viewLeft === st.lastViewL &&
      viewTop === st.lastViewT &&
      viewRight === st.lastViewR &&
      viewBottom === st.lastViewB
    const self = this
    const active = st.active
    const visitedSectors: SectorFloorCache[] = []

    const visit = (
      node: Container,
      allowed: boolean,
      level: number,
      pa: number,
      pb: number,
      pc: number,
      pd: number,
      ptx: number,
      pty: number,
      parentStatic: boolean,
    ): void => {
      const children = node.children,
        childCount = children.length
      if (childCount === 0 && node instanceof IsoSprite) {
        let saved = IsoSprite._getCullSaved(node, self) as Saved | null
        const boundedState = allowed && level <= 128 ? boundedNode(node) : 0
        const certOk = boundedState !== 0 && node.cullArea == null && canCullOriginalGroundSprite(node)
        if (!certOk) {
          if (saved) {
            self.restoreSprite(node, saved)
            saved.visitEpoch = -1
            restoredAny = true
          }
          return
        }
        const raw = node as unknown as PixiInternalNode
        const tick = (((raw._didViewChangeTick ?? 0) & 0xffff) << 16) | ((raw._didContainerChangeTick ?? 0) & 0xffff)
        if (saved) {
          saved.visitEpoch = visitEpoch
          retainedCount++
          if (
            parentStatic &&
            saved.changeTick === tick &&
            saved.wasVisible === node.visible &&
            node.cullable &&
            node.measurable &&
            node.includeInBuild
          ) {
            return
          }
          saved.changeTick = tick
          saved.wasVisible = node.visible
        } else {
          if (node.cullable || node.culled) return
          saved = {
            sprite: new WeakRef(node),
            cullable: node.cullable,
            culled: node.culled,
            visitEpoch,
            changeTick: tick,
            wasVisible: node.visible,
          }
          IsoSprite._setCullSaved(node, self, saved)
          active.push(saved)
          retainedCount++
        }
        node.cullable = true
        if (!node.measurable || !node.includeInBuild) {
          node.culled = false
          return
        }
        let minX = 0,
          minY = 0,
          maxX = 0,
          maxY = 0
        if (node.visible) {
          node.updateLocalTransform()
          const lt = node.localTransform
          const a = pa * lt.a + pc * lt.b,
            b = pb * lt.a + pd * lt.b
          const c = pa * lt.c + pc * lt.d,
            d = pb * lt.c + pd * lt.d
          const tx = pa * lt.tx + pc * lt.ty + ptx,
            ty = pb * lt.tx + pd * lt.ty + pty
          const rb = node.bounds
          if (rb && rb.minX <= rb.maxX && rb.minY <= rb.maxY) {
            const x0 = rb.minX,
              y0 = rb.minY,
              x1 = rb.maxX,
              y1 = rb.maxY
            if (b === 0 && c === 0) {
              const ax0 = a * x0 + tx,
                ax1 = a * x1 + tx,
                dy0 = d * y0 + ty,
                dy1 = d * y1 + ty
              minX = ax0 < ax1 ? ax0 : ax1
              maxX = ax0 > ax1 ? ax0 : ax1
              minY = dy0 < dy1 ? dy0 : dy1
              maxY = dy0 > dy1 ? dy0 : dy1
            } else {
              let x = a * x0 + c * y0 + tx,
                y = b * x0 + d * y0 + ty
              minX = maxX = x
              minY = maxY = y
              x = a * x1 + c * y0 + tx
              y = b * x1 + d * y0 + ty
              if (x < minX) minX = x
              if (y < minY) minY = y
              if (x > maxX) maxX = x
              if (y > maxY) maxY = y
              x = a * x0 + c * y1 + tx
              y = b * x0 + d * y1 + ty
              if (x < minX) minX = x
              if (y < minY) minY = y
              if (x > maxX) maxX = x
              if (y > maxY) maxY = y
              x = a * x1 + c * y1 + tx
              y = b * x1 + d * y1 + ty
              if (x < minX) minX = x
              if (y < minY) minY = y
              if (x > maxX) maxX = x
              if (y > maxY) maxY = y
            }
          }
        }
        const bw = maxX - minX,
          bh = maxY - minY
        node.culled = minX >= viewRight || minY >= viewBottom || minX + bw <= viewLeft || minY + bh <= viewTop
      } else if (level <= 128 && childCount > 0) {
        const boundedState = allowed ? boundedNode(node) : 0
        const nodeAllowed = boundedState !== 0
        let na = pa,
          nb = pb,
          nc = pc,
          nd = pd,
          ntx = ptx,
          nty = pty
        let subStatic = parentStatic
        if (nodeAllowed && node.visible && node.measurable) {
          const ltBefore = node.localTransform
          const oa = ltBefore.a,
            ob = ltBefore.b,
            oc = ltBefore.c,
            od = ltBefore.d,
            otx = ltBefore.tx,
            oty = ltBefore.ty
          node.updateLocalTransform()
          if (
            ltBefore.a !== oa ||
            ltBefore.b !== ob ||
            ltBefore.c !== oc ||
            ltBefore.d !== od ||
            ltBefore.tx !== otx ||
            ltBefore.ty !== oty
          )
            subStatic = false
          na = pa * ltBefore.a + pc * ltBefore.b
          nb = pb * ltBefore.a + pd * ltBefore.b
          nc = pa * ltBefore.c + pc * ltBefore.d
          nd = pb * ltBefore.c + pd * ltBefore.d
          ntx = pa * ltBefore.tx + pc * ltBefore.ty + ptx
          nty = pb * ltBefore.tx + pd * ltBefore.ty + pty

          if (boundedState === 1 && IsoSprite._isStaticSectorFloorGroup(node)) {
            const rawGroup = node as unknown as PixiInternalNode
            const groupTick = rawGroup._didContainerChangeTick ?? 0
            let cache = st.sectorCaches.get(node) ?? null
            if (
              !cache ||
              cache.mutationEpoch !== mutationEpoch ||
              cache.containerTick !== groupTick ||
              cache.childCount !== childCount
            ) {
              if (cache) {
                st.activeSectors.delete(cache)
                st.sectorCaches.delete(node)
              }
              cache = self.tryBuildSectorCache(node, mutationEpoch, visitEpoch)
            }
            if (cache) {
              visitedSectors.push(cache)
              retainedCount += self.cullSectorFast(
                cache,
                visitEpoch,
                na,
                nb,
                nc,
                nd,
                ntx,
                nty,
                viewLeft,
                viewTop,
                viewRight,
                viewBottom,
                false,
              )
              return
            }
          }
        } else if (!node.visible || !node.measurable) {
          na = 0
          nb = 0
          nc = 0
          nd = 0
          ntx = 0
          nty = 0
          subStatic = false
        }
        for (let index = 0; index < childCount; index++) {
          visit(children[index]!, nodeAllowed, level + 1, na, nb, nc, nd, ntx, nty, subStatic)
        }
      }
    }

    try {
      visit(root, ancestry, 0, rootPa, rootPb, rootPc, rootPd, rootPtx, rootPty, sameRootView)
      st.lastPa = rootPa
      st.lastPb = rootPb
      st.lastPc = rootPc
      st.lastPd = rootPd
      st.lastPtx = rootPtx
      st.lastPty = rootPty
      st.lastViewL = viewLeft
      st.lastViewT = viewTop
      st.lastViewR = viewRight
      st.lastViewB = viewBottom
    } catch (error) {
      this.clear()
      throw error
    }

    let sectorsChanged = visitedSectors.length !== st.activeSectors.size
    if (!sectorsChanged) {
      for (let s = 0; s < visitedSectors.length; s++) {
        if (!st.activeSectors.has(visitedSectors[s]!)) {
          sectorsChanged = true
          break
        }
      }
    }
    if (restoredAny || sectorsChanged || retainedCount !== active.length) {
      for (let s = 0; s < visitedSectors.length; s++) {
        const rows = visitedSectors[s]!.savedRows
        for (let i = 0; i < rows.length; i++) rows[i]!.visitEpoch = visitEpoch
      }
      if (sectorsChanged) {
        st.activeSectors.clear()
        for (let s = 0; s < visitedSectors.length; s++) st.activeSectors.add(visitedSectors[s]!)
      }
      let write = 0
      for (let i = 0; i < active.length; i++) {
        const saved = active[i]!
        if (saved.visitEpoch === visitEpoch) {
          active[write++] = saved
        } else if (saved.visitEpoch !== -1) {
          const sprite = saved.sprite.deref()
          if (sprite) this.restoreSprite(sprite, saved)
        }
      }
      active.length = write
    }
  }
}
