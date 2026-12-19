// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ART and explicit receipt clock. Real Scene/PixiRenderer/WebGL pixels;
// no Source speaker, transport, native pixel oracle or gameplay role is granted.
import { createHash } from 'node:crypto'
import { AUTHORITY_PROTOCOL_VERSION } from '../src/shared/AuthorityProtocol'
import type Scene from '../src/client/Scene'
import PIXI from '../src/client/libs/PIXI'
import ClientOriginalFloatingSpeech from '../src/client/ClientOriginalFloatingSpeech'
import { createOriginalTextBubbleAsciiFont } from '../src/client/ClientOriginalTextBubbleFont'
import type {
  OriginalFloatingSpeechActor,
  OriginalFloatingSpeechEnvelope,
  OriginalFloatingSpeechState,
} from '../src/shared/render/OriginalFloatingSpeech'

const check = (condition: unknown, message: string) => {
  if (!condition) throw new Error('Floating speech WebGL: ' + message)
}
const equal = (actual: readonly number[], expected: readonly number[]) =>
  actual.every((value, index) => Math.abs(value - expected[index]!) <= 1)
function ownedFont() {
  const header = Buffer.alloc(132),
    palette = Buffer.alloc(1024),
    headers: Buffer[] = [],
    payloads: Buffer[] = []
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeUInt32LE(96, 32)
  for (const [index, value] of [
    [1, 0xffffff],
    [2, 0xff0000],
    [3, 0x808080],
    [4, 0x0000ff],
    [5, 0x000000],
  ])
    palette.writeUInt32LE(value!, index! * 4)
  for (let index = 0; index < 96; index++) {
    const space = index === 1,
      width = space ? 2 : 3,
      pixels = space ? Buffer.alloc(6) : Buffer.from([1, 2, 0, 0, 3, 0, 4, 0, 5]),
      row = Buffer.alloc(28)
    row.writeUInt32LE(width, 0)
    row.writeUInt32LE(3, 4)
    row.writeUInt32LE(pixels.length, 8)
    row.writeInt32LE(width, 12)
    row.writeInt32LE(2, 16)
    headers.push(row)
    payloads.push(pixels)
  }
  const raw = Buffer.concat([header, palette, ...headers, ...payloads])
  return createOriginalTextBubbleAsciiFont(raw, {
    sourceEntry: 'owned/RendererFont.ART',
    sourceHash: createHash('sha256').update(raw).digest('hex'),
  })
}
/** Add the real screen layer to the existing actual renderer, and exercise its
 * production pre-render hook. Existing smoke fixtures and resources are kept. */
export function floatingSpeechFixture(scene: Scene) {
  const parent = scene.pixi.stage,
    viewport = scene.renderer.viewport,
    renderer = scene.pixi.renderer,
    client = scene.client
  const oldMap = Object.getOwnPropertyDescriptor(client, 'map'),
    oldHook = Object.getOwnPropertyDescriptor(client, 'renderOriginalFloatingSpeech'),
    previous = [viewport.x, viewport.y, viewport.scale.x, viewport.scale.y] as const
  const world = new PIXI.Container(),
    backdrop = new PIXI.Sprite(PIXI.Texture.WHITE)
  viewport.addChild(world)
  world.position.set(32, 112)
  viewport.position.set(0, 0)
  viewport.scale.set(1)
  backdrop.tint = 0x0000ff
  backdrop.width = 64
  backdrop.height = 64
  backdrop.eventMode = 'none'
  parent.addChild(backdrop)
  const sessionId = 'a'.repeat(32),
    stamp = { revision: 1, scriptEpoch: 1, mapEpoch: 1, mapId: 'owned' },
    actors: OriginalFloatingSpeechActor[] = Array.from({ length: 8 }, (_, index) => ({
      id: `owned-${index + 1}`,
      allocationId: `r1:0:${(index + 1).toString(16).padStart(8, '0')}:00000000`,
      type: 'Npc',
      prototypeId: 17106,
      mapId: 'owned',
      location: [0, 0],
      screenOffset: [-24 + index * 6, 0],
      currentArtId: 0x10000000,
    }))
  let controller: ClientOriginalFloatingSpeech | null = null,
    clock = 100,
    hooks = 0,
    live = true
  const make = () => {
    const font = ownedFont(),
      next = new ClientOriginalFloatingSpeech({
        parent,
        font,
        isCurrent: () => live,
        actor: () => ({ isCurrent: () => live }),
      })
    const state = (rows: readonly OriginalFloatingSpeechActor[]): OriginalFloatingSpeechState => ({
      version: 1,
      sessionId,
      font: {
        profile: 'arcanum-font229-ascii-rgba8-v1',
        path: 'owned/RendererFont.ART',
        sha256: font.sourceHash,
        byteLength: 21122,
      },
      actors: rows,
    })
    return { font, next, state }
  }
  const envelope = (
    rows: readonly OriginalFloatingSpeechActor[],
    sequence = 1,
    text = 'A',
  ): OriginalFloatingSpeechEnvelope => ({
    version: AUTHORITY_PROTOCOL_VERSION,
    sessionId,
    ...stamp,
    lines: rows.map((actor, index) => ({
      version: 1,
      kind: 'native-text-bubble',
      sequence: sequence + index,
      actor,
      text,
      style: 0,
      durationSeconds: -1,
      speechId: -1,
      ...stamp,
    })),
  })
  const view = () => ({
    world,
    width: scene.pixi.screen.width,
    height: scene.pixi.screen.height,
    zoomPolicy: 'screen-pixel-fixed' as const,
  })
  const draw = () => {
    scene.renderer.draw(clock, 0)
    const output = renderer.extract.pixels({ target: parent, frame: new PIXI.Rectangle(0, 0, 64, 64), resolution: 1 })
    check(output.width === 64 && output.height === 64, 'actual extraction bounds')
    return {
      at: (x: number, y: number) => Array.from<number>(output.pixels.slice((y * 64 + x) * 4, (y * 64 + x + 1) * 4)),
    }
  }
  try {
    Object.defineProperty(client, 'map', { value: { rootGroup: world }, writable: true, configurable: true })
    Object.defineProperty(client, 'renderOriginalFloatingSpeech', {
      value: (_now: number, input: ReturnType<typeof view>) => {
        hooks++
        check(input.world === world, 'production hook uses actual current map root')
        controller?.frame(clock, input)
      },
      writable: true,
      configurable: true,
    })
    const first = make()
    controller = first.next
    controller.synchronize(first.state(actors), stamp)
    controller.accept(envelope(actors), clock, view())
    const initial = draw(),
      sprites = [...controller.group.children] as import('pixi.js').Sprite[],
      sources = sprites.map(sprite => sprite.texture.source)
    check(hooks === 1, 'actual PixiRenderer invoked the dedicated hook exactly once')
    check(
      controller.group.parent === parent &&
        parent.children.indexOf(controller.group) > parent.children.indexOf(viewport),
      'dedicated screen layer follows the viewport',
    )
    check(
      sprites.length === 8 && new Set(sprites.map(sprite => sprite.texture.source)).size === 8,
      'eight distinct actual buffers',
    )
    for (let index = 0; index < 8; index++) {
      const sprite = sprites[index]!,
        x = 48 - index * 6
      check(sprite.visible && sprite.x === x && sprite.y === 27, 'native LOCATION/OFFSET projected crop position')
      check(
        sprite.texture.source.width === 200 &&
          sprite.texture.source.height === 200 &&
          sprite.texture.frame.width === 4 &&
          sprite.texture.frame.height === 5,
        'actual200buffer and measured4x5crop',
      )
      check(equal(initial.at(x, 27), [255, 255, 255, 255]), 'white glyph pixel')
      check(equal(initial.at(x + 1, 27), [0, 0, 255, 255]), 'nonzero red-key glyph pixel reveals actual blue backdrop')
      check(equal(initial.at(x + 2, 29), [0, 0, 0, 255]), 'nonzero black glyph pixel stays opaque')
    }
    const retained = actors[0]!,
      centered = { ...retained, screenOffset: [0, 0] as const }
    controller.synchronize(first.state([centered]), stamp)
    clock = 101
    draw()
    check(
      controller.state.slots.filter(slot => slot.flags & 1).length === 1,
      'roster retirement clears the other seven buffers',
    )
    viewport.scale.set(2)
    world.position.set(16, 46)
    clock = 102
    const zoomed = draw(),
      sprite = sprites[7]!,
      source = sprite.texture.source
    check(
      sprite.x === 30 &&
        sprite.y === 27 &&
        sprite.width === 4 &&
        sprite.height === 5 &&
        sprite.scale.x === 1 &&
        sprite.scale.y === 1,
      'uniform viewport zoom keeps bitmap pixels fixed at exact projected anchor',
    )
    check(
      equal(zoomed.at(30, 27), [255, 255, 255, 255]) && equal(zoomed.at(31, 27), [0, 0, 255, 255]),
      'zoomed actual glyph/key pixels',
    )
    viewport.position.set(8, 0)
    clock = 103
    const panned = draw()
    check(
      sprite.x === 38 &&
        sprite.y === 27 &&
        sprite.texture.source === source &&
        equal(panned.at(38, 27), [255, 255, 255, 255]),
      'camera pan reuses current buffer at screen-pixel anchor',
    )
    clock = 6100
    draw()
    check(
      controller.state.slots.some(slot => slot.flags & 1),
      'strict native deadline survives equality',
    )
    clock = 6101
    const expired = draw()
    check(
      !controller.state.slots.some(slot => slot.flags & 1) && equal(expired.at(38, 27), [0, 0, 255, 255]),
      'idle presentation clock expires actual pixels without simulation updates',
    )
    controller.dispose()
    controller = null
    check(
      sprites.every(child => child.destroyed) && sources.every(value => value.destroyed),
      'controller releases all eight actual sprites and bitmap sources',
    )
    // Real201 dirty measurement, clipped against actual200 buffer. Compare every
    // visible row with the owned software raster over the opaque blue backdrop.
    viewport.position.set(0, 0)
    viewport.scale.set(1)
    world.position.set(32, 112)
    const last = make()
    controller = last.next
    controller.synchronize(last.state([centered]), stamp)
    clock = 7000
    const text = 'A'.repeat(66) + ' ',
      raster = last.font.rasterize(text, 0)
    controller.accept(envelope([centered], 1, text), clock, view())
    const clipped = draw(),
      crop = controller.group.children[7] as import('pixi.js').Sprite
    check(
      controller.state.slots[7]!.content.width === 201 &&
        crop.texture.frame.width === 200 &&
        crop.texture.source.width === 200,
      '201measurement stays in model and clips only the physical source',
    )
    let checked = 0
    for (let y = 27; y < 32; y++)
      for (let x = 0; x < 64; x++) {
        const sx = x - crop.x,
          sy = y - crop.y,
          offset = (sy * 200 + sx) * 4
        const rgba =
          sx >= 0 && sx < 200 && sy >= 0 && sy < 200 ? raster.pixels.subarray(offset, offset + 4) : new Uint8Array(4)
        const expected = rgba[3] === 0 ? [0, 0, 255, 255] : Array.from(rgba)
        check(equal(clipped.at(x, y), expected), 'physical200 source clipping and translation pixels')
        checked++
      }
    return {
      owned: true,
      sourceAuthority: false,
      slots: 8,
      bufferSize: [200, 200],
      cropSize: [4, 5],
      redKeyOverBlue: true,
      opaqueBlack: true,
      nativeAnchor: true,
      fixedPixelZoom: true,
      idleExpiry: true,
      clipped201: true,
      clipPixelsChecked: checked,
      renderHookCalls: hooks,
    }
  } finally {
    live = false
    controller?.dispose()
    world.destroy({ children: true })
    backdrop.destroy({ texture: false, textureSource: false })
    viewport.position.set(previous[0], previous[1])
    viewport.scale.set(previous[2], previous[3])
    if (oldMap) Object.defineProperty(client, 'map', oldMap)
    else delete (client as unknown as Record<string, unknown>).map
    if (oldHook) Object.defineProperty(client, 'renderOriginalFloatingSpeech', oldHook)
    else delete (client as unknown as Record<string, unknown>).renderOriginalFloatingSpeech
  }
}
