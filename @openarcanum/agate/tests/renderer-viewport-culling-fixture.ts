// SPDX-License-Identifier: GPL-3.0-or-later
// Owned Tile/ART fixtures and real Pixi/WebGL; no Source authority is granted.
import type Scene from '../src/client/Scene'
import type { Container } from 'pixi.js'
import PIXI from '../src/client/libs/PIXI'
import Sprite, { canCullOriginalGroundSprite } from '../src/client/Sprite'
import Location from '../src/shared/Location'

const check = (value: unknown, message: string) => {
  if (!value) throw new Error('Viewport culling WebGL: ' + message)
}
/** Exercise the production pre-light/pre-render hook with actual floor Sprite
 * owners. Batch-pipe observations prove discarded leaf GPU submissions, while
 * whole-frame equality ensures the optimization did not change visible art. */
export function viewportCullingFixture(scene: Scene) {
  const renderer = scene.pixi.renderer,
    viewport = scene.renderer.viewport,
    client = scene.client,
    parent = scene.pixi.stage,
    oldMap = Object.getOwnPropertyDescriptor(client, 'map'),
    size = { width: renderer.screen.width, height: renderer.screen.height },
    previous = [viewport.x, viewport.y, viewport.scale.x, viewport.scale.y] as const
  const world = new PIXI.Container(),
    background = new PIXI.Sprite(PIXI.Texture.WHITE),
    ui = new PIXI.Sprite(PIXI.Texture.WHITE),
    marker = new PIXI.Container()
  world.eventMode = 'passive'
  viewport.addChild(world)
  viewport.position.set(0, 0)
  viewport.scale.set(1)
  background.tint = 0x0000ff
  background.width = 512
  background.height = 256
  background.position.set(-256, -128)
  background.eventMode = 'none'
  world.addChild(background)
  ui.tint = 0xffffff
  ui.position.set(2, 2)
  ui.width = 2
  ui.height = 2
  ui.eventMode = 'none'
  parent.addChild(ui)
  const owners: Sprite[] = [],
    known = new Set<Container>(),
    submissions: Container[] = [],
    filters: InstanceType<typeof PIXI.AlphaFilter>[] = []
  let now = 1000
  const make = (name: string, x: number, y: number, width: number, height: number, color: number) => {
    const owner = new Sprite(scene, 'original-ground')
    owner.meta = { type: 'Tile' }
    owner.setData({ type: 'Tile', blocked: false, outdoor: true, location: new Location([0, 0]) })
    const iso = owner.iso
    iso.label = name
    iso.texture = PIXI.Texture.WHITE
    iso.tint = color
    iso.position.set(x, y)
    iso.width = width
    iso.height = height
    iso.eventMode = 'static'
    world.addChild(iso)
    owners.push(owner)
    known.add(iso)
    return owner
  }
  const visible = make('visible', 8, 8, 8, 8, 0xff0000),
    offscreen = make('offscreen', 120, 8, 8, 8, 0xffff00),
    overhang = make('overhang', 70, 26, 16, 8, 0x00ff00),
    rotated = make('rotated', 66, 42, 4, 12, 0xff00ff),
    tangent = make('tangent', 64, 52, 8, 8, 0x00ffff)
  overhang.iso.anchor.set(1, 0)
  rotated.iso.rotation = Math.PI / 2
  for (let index = 0; index < 24; index++) make('far-' + index, 180 + index * 10, 80, 8, 8, 0x808080)
  const foreign = make('preexisting-cull', 200, 100, 8, 8, 0xffffff)
  foreign.iso.cullable = true
  foreign.iso.culled = true
  const sourceOrder = world.children.slice(),
    sourceData = owners.map(owner => owner.data),
    initialUi = [ui.cullable, ui.culled, ui.visible, ui.renderable]
  const pipe = Reflect.get(renderer.renderPipes, 'sprite') as { addRenderable: (...args: unknown[]) => unknown },
    oldPipe = Object.getOwnPropertyDescriptor(pipe, 'addRenderable'),
    add = pipe.addRenderable
  check(typeof add === 'function', 'actual sprite batch pipe unavailable')
  const restoreMap = () => {
    if (oldMap) Object.defineProperty(client, 'map', oldMap)
    else Reflect.deleteProperty(client, 'map')
  }
  const draw = (enabled: boolean) => {
    Object.defineProperty(client, 'map', {
      value: enabled ? { rootGroup: world } : undefined,
      writable: true,
      configurable: true,
    })
    // Force an actual new instruction build in both arms, without changing any
    // artwork, source ordering or render state in the retained display tree.
    world.addChild(marker)
    world.removeChild(marker)
    submissions.length = 0
    scene.renderer.draw(++now, 0)
    const submitted = submissions.slice(),
      output = renderer.extract.pixels({ target: parent, frame: new PIXI.Rectangle(0, 0, 64, 64), resolution: 1 })
    check(output.width === 64 && output.height === 64, 'actual framebuffer dimensions')
    // Match the existing roof fixture: real EventBoundary recursion rooted
    // at the exact rendered stage, without changing EventSystem's lazy root.
    check(renderer.lastObjectRendered === parent, 'actual rendered picking root unavailable')
    const boundary = new PIXI.EventBoundary(renderer.lastObjectRendered),
      visiblePick = boundary.hitTest(12, 12),
      offscreenPick = boundary.hitTest(124, 12),
      reentryPick = boundary.hitTest(24, 12),
      area = viewport.hitArea as { x?: number; y?: number; width?: number; height?: number } | null
    const describe = (hit: Container | null | undefined) =>
        hit
          ? {
              label: hit.label?.slice(0, 64) || null,
              type: hit.constructor.name.slice(0, 64),
              culled: hit.culled,
              visible: hit.visible,
              renderable: hit.renderable,
            }
          : null,
      scalar = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
    const picking = {
      visible: visiblePick,
      offscreen: offscreenPick,
      reentry: reentryPick,
      diagnostics: {
        visible: describe(visiblePick),
        offscreen: describe(offscreenPick),
        reentry: describe(reentryPick),
        stageMode: parent.eventMode,
        viewportMode: viewport.eventMode,
        viewportHitArea: area
          ? { x: scalar(area.x), y: scalar(area.y), width: scalar(area.width), height: scalar(area.height) }
          : null,
      },
    }
    return {
      submitted,
      picking,
      pixels: output.pixels,
      at: (x: number, y: number) => Array.from<number>(output.pixels.slice((y * 64 + x) * 4, (y * 64 + x + 1) * 4)),
    }
  }
  const samePixels = (a: ReturnType<typeof draw>, b: ReturnType<typeof draw>, label: string) =>
    check(
      a.pixels.length === b.pixels.length && a.pixels.every((value, index) => Math.abs(value - b.pixels[index]!) <= 1),
      label + ' changed framebuffer',
    )
  const pair = (label: string, prepare?: () => void) => {
    prepare?.()
    const before = draw(false)
    prepare?.()
    const after = draw(true)
    samePixels(before, after, label)
    return { before, after }
  }
  try {
    renderer.resize(64, 64)
    Object.defineProperty(pipe, 'addRenderable', {
      configurable: true,
      writable: true,
      value: function (this: unknown, sprite: unknown, ...rest: unknown[]) {
        if (known.has(sprite as Container)) submissions.push(sprite as Container)
        return Reflect.apply(add, this, [sprite, ...rest])
      },
    })
    const first = pair('initial visible/offscreen pass')
    check(
      first.before.submitted.includes(offscreen.iso) &&
        !first.after.submitted.includes(offscreen.iso) &&
        first.after.submitted.length < first.before.submitted.length,
      'actual offscreen Tile vertices still reached the sprite batch pipe',
    )
    check(
      offscreen.iso.culled && !visible.iso.culled && !overhang.iso.culled && !rotated.iso.culled && !tangent.iso.culled,
      'artwork overhang/rotation/tangent was culled by ground point',
    )
    check(
      first.after.at(56, 28)[1] === 255 && first.after.at(60, 43)[0] === 255,
      'overhanging/rotated on-screen art disappeared',
    )
    const pickDetails = JSON.stringify({
      baseline: first.before.picking.diagnostics,
      culled: first.after.picking.diagnostics,
    })
    check(
      first.before.picking.visible === visible.iso && first.after.picking.visible === visible.iso,
      'actual on-screen Tile picking failed: ' + pickDetails,
    )
    // The real viewport may already clip this coordinate. Compare its actual
    // baseline result instead of inventing an offscreen picking permission.
    check(
      first.after.picking.offscreen === first.before.picking.offscreen,
      'actual offscreen baseline picking changed: ' + pickDetails,
    )
    check(
      owners.every(owner => owner.iso.visible && owner.iso.renderable),
      'culling changed gameplay visibility/renderability',
    )
    viewport.position.set(-100, 0)
    const pan = pair('pan into a previously offscreen Tile')
    check(
      !offscreen.iso.culled && visible.iso.culled && pan.after.submitted.includes(offscreen.iso),
      'pan did not re-enter the actual Tile batch',
    )
    check(
      pan.before.picking.reentry === offscreen.iso && pan.after.picking.reentry === offscreen.iso,
      're-entered on-screen Tile picking failed: ' +
        JSON.stringify({ baseline: pan.before.picking.diagnostics, culled: pan.after.picking.diagnostics }),
    )
    viewport.position.set(-220, 0)
    viewport.scale.set(2)
    const zoom = pair('zoom and pan')
    check(!offscreen.iso.culled && zoom.after.at(22, 20)[0] === 255, 'zoom culling used stale transforms')
    viewport.position.set(0, 0)
    viewport.scale.set(1)
    pair('return to initial camera')
    check(!visible.iso.culled && offscreen.iso.culled, 'camera re-entry retained obsolete culled state')
    const padded = new PIXI.AlphaFilter({ alpha: 1 })
    padded.padding = 50
    filters.push(padded)
    offscreen.iso.filters = [padded]
    draw(true)
    check(!offscreen.iso.culled && !offscreen.iso.cullable, 'new expanded filter did not retire earlier culling')
    pair('expanded filter conservative fallback')
    offscreen.iso.filters = []
    const ordinaryHook = offscreen.iso.onRender
    let ownCalls = 0
    offscreen.iso.onRender = () => {
      ownCalls++
      offscreen.iso.position.set(10, 50)
    }
    offscreen.iso.position.set(120, 8)
    const own = pair('unknown own render callback', () => offscreen.iso.position.set(120, 8))
    check(
      ownCalls > 0 && !offscreen.iso.culled && !offscreen.iso.cullable && own.after.at(12, 52)[0] === 255,
      'late custom render geometry was culled before callback',
    )
    offscreen.iso.onRender = ordinaryHook
    offscreen.iso.position.set(120, 8)
    let parentCalls = 0
    world.onRender = () => {
      parentCalls++
      offscreen.iso.position.set(10, 50)
    }
    const inherited = pair('unknown ancestor render callback', () => offscreen.iso.position.set(120, 8))
    check(
      parentCalls > 0 &&
        owners.every(owner => owner === foreign || !owner.iso.cullable) &&
        inherited.after.at(12, 52)[0] === 255,
      'unknown ancestor hook was admitted',
    )
    world.onRender = null
    offscreen.iso.position.set(120, 8)
    pair('restore known callbacks')
    check(offscreen.iso.culled, 'restored ordinary floor did not resume bounded culling')
    const originalData = visible.data
    visible.data = Object.assign(
      Object.create({
        get base() {
          throw new Error('unsupported inherited Base getter')
        },
      }),
      { type: 'Tile' },
    )
    // This certificate is read before onRender. Do not execute the deliberately
    // throwing custom-data callback: inspect fresh floor eligibility directly.
    check(!canCullOriginalGroundSprite(visible.iso), 'inherited Base getter was admitted to a floor certificate')
    visible.data = originalData
    check(
      sourceOrder.every((node, index) => world.children[index] === node) &&
        sourceData.every((data, index) => owners[index]!.data === data),
      'culling mutated source order/data',
    )
    check(
      initialUi.every((value, index) => [ui.cullable, ui.culled, ui.visible, ui.renderable][index] === value),
      'current-map culling changed screen UI',
    )
    scene.renderer.clearViewportCulling()
    check(
      owners.every(owner =>
        owner === foreign ? owner.iso.cullable && owner.iso.culled : !owner.iso.cullable && !owner.iso.culled,
      ),
      'clear did not restore pre-existing flags',
    )
    draw(true)
    scene.retireMap({ rootGroup: world } as Parameters<Scene['retireMap']>[0])
    check(
      world.parent === null &&
        owners.every(owner =>
          owner === foreign ? owner.iso.cullable && owner.iso.culled : !owner.iso.cullable && !owner.iso.culled,
        ),
      'actual Scene map retirement retained culling flags',
    )
    return {
      pixelsUnchanged: true,
      offscreenBatchSubmissionsRemoved: true,
      panZoomReentry: true,
      anchorRotationOverhang: true,
      tangentRetained: true,
      expandedFilterFallback: true,
      unknownRenderHookFallback: true,
      inheritedBaseRefused: true,
      pickingUnchanged: true,
      sourceOrderUnchanged: true,
      uiUntouched: true,
      mapRetirementRestoresFlags: true,
      submitted: { baseline: first.before.submitted.length, culled: first.after.submitted.length },
    }
  } finally {
    scene.renderer.clearViewportCulling()
    if (oldPipe) Object.defineProperty(pipe, 'addRenderable', oldPipe)
    else Reflect.deleteProperty(pipe, 'addRenderable')
    restoreMap()
    viewport.position.set(previous[0], previous[1])
    viewport.scale.set(previous[2], previous[3])
    renderer.resize(size.width, size.height)
    world.onRender = null
    world.destroy({ children: true })
    ui.destroy()
    marker.destroy()
    for (const filter of filters) filter.destroy()
  }
}
