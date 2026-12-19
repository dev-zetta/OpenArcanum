const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
let api, root: string
before(async () => {
  root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as ClientOriginalFloatingSpeech,loadClientOriginalFloatingSpeechFont} from './@openarcanum/agate/src/client/ClientOriginalFloatingSpeech';
    export * from './@openarcanum/agate/src/client/ClientOriginalTextBubbleFont';export * from './@openarcanum/agate/src/shared/scripting/OriginalTextBubble';
    export {default as AssetLoader} from './@openarcanum/agate/src/shared/assets/AssetLoader';export {AUTHORITY_PROTOCOL_VERSION} from './@openarcanum/agate/src/shared/AuthorityProtocol';export {Container} from 'pixi.js';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'client-original-floating-speech.cjs'), module)
  compiled.filename = path.join(__dirname, 'client-original-floating-speech.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (data: Uint8Array) => crypto.createHash('sha256').update(data).digest('hex')
function ownedFont() {
  const header = Buffer.alloc(132),
    palette = Buffer.alloc(1024),
    frames: Buffer[] = [],
    pixels: Buffer[] = []
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeUInt32LE(96, 32)
  palette.writeUInt32LE(0xffffff, 4)
  for (let index = 0; index < 96; index++) {
    const row = Buffer.alloc(28),
      data = index === 1 ? Buffer.alloc(9) : Buffer.from([1, 0, 1, 0, 1, 0, 1, 0, 1])
    row.writeUInt32LE(3, 0)
    row.writeUInt32LE(3, 4)
    row.writeUInt32LE(9, 8)
    row.writeInt32LE(3, 12)
    row.writeInt32LE(2, 16)
    frames.push(row)
    pixels.push(data)
  }
  const raw = Buffer.concat([header, palette, ...frames, ...pixels])
  return api.createOriginalTextBubbleAsciiFont(raw, { sourceEntry: 'owned/Font.ART', sourceHash: hash(raw) })
}
function actor(index: number, extra = {}) {
  return {
    id: `npc-${index}`,
    allocationId: `r1:0:${index.toString(16).padStart(8, '0')}:00000000`,
    type: 'Npc',
    prototypeId: 17106,
    mapId: 'owned',
    location: [5, 3],
    screenOffset: [5, -3],
    currentArtId: 0x10000000,
    ...extra,
  }
}
const stamp = (revision = 1) => ({ revision, scriptEpoch: 1, mapEpoch: 1, mapId: 'owned' })
const sessionId = 'a'.repeat(32)
function fixture(actors = [actor(1)]) {
  const stage = new api.Container(),
    world = new api.Container(),
    font = ownedFont()
  stage.addChild(world)
  world.position.set(400, 0)
  let current = true
  const leases = new Map(actors.map(row => [row.allocationId, true]))
  const controller = new api.ClientOriginalFloatingSpeech({
    parent: stage,
    font,
    isCurrent: () => current,
    actor: row => ({ isCurrent: () => leases.get(row.allocationId) === true }),
  })
  const state = (rows = actors) => ({
    version: 1,
    sessionId,
    font: {
      profile: 'arcanum-font229-ascii-rgba8-v1',
      path: 'owned/Font.ART',
      sha256: font.sourceHash,
      byteLength: 21122,
    },
    actors: rows,
  })
  controller.synchronize(state(), stamp())
  const view = { world, width: 1000, height: 700, zoomPolicy: 'screen-pixel-fixed' }
  const line = (row, sequence: number, revision = 1, text = 'A') => ({
    version: 1,
    kind: 'native-text-bubble',
    sequence,
    actor: row,
    text,
    style: 0,
    durationSeconds: -1,
    speechId: -1,
    ...stamp(revision),
  })
  const envelope = (lines, revision = 1) => ({
    version: api.AUTHORITY_PROTOCOL_VERSION,
    sessionId,
    ...stamp(revision),
    lines,
  })
  return {
    stage,
    world,
    font,
    controller,
    leases,
    state,
    view,
    line,
    envelope,
    retire() {
      current = false
    },
    dispose() {
      controller.dispose()
      stage.destroy({ children: true })
    },
  }
}
const active = controller =>
  controller.state.slots.map((slot, index) => ({ slot, index })).filter(row => row.slot.flags & 1)
test('empty native follower speech clears only its current allocation without showing an empty replacement', () => {
  const sogg = actor(1, { prototypeId: 17256, currentArtId: 0x2b100800 }),
    other = actor(2),
    f = fixture([sogg, other])
  try {
    f.controller.accept(f.envelope([f.line(sogg, 1), f.line(other, 2)]), 100, f.view)
    f.controller.frame(100, f.view)
    assert.equal(active(f.controller).length, 2)
    f.controller.accept(f.envelope([f.line(sogg, 3, 1, '')]), 110, f.view)
    f.controller.frame(110, f.view)
    assert.deepEqual(
      active(f.controller).map(row => row.slot.object.low),
      [2],
    )
    f.controller.accept(f.envelope([f.line(sogg, 4)]), 120, f.view)
    f.controller.frame(120, f.view)
    assert.equal(active(f.controller).length, 2)
  } finally {
    f.dispose()
  }
})

test('all eight slots use distinct real200px buffers in native ascending draw order and expire strictly after receipt duration', () => {
  const actors = Array.from({ length: 8 }, (_, i) => actor(i + 1)),
    f = fixture(actors)
  try {
    f.controller.accept(f.envelope(actors.map((row, i) => f.line(row, i + 1))), 100, f.view)
    f.controller.frame(100, f.view)
    const sprites = f.controller.group.children
    assert.equal(sprites.length, 8)
    assert.equal(new Set(sprites.map(sprite => sprite.texture.source)).size, 8)
    assert.equal(
      sprites.every(
        sprite =>
          sprite.visible &&
          sprite.texture.source.width === 200 &&
          sprite.texture.source.height === 200 &&
          sprite.scale.x === 1 &&
          sprite.scale.y === 1,
      ),
      true,
    )
    assert.deepEqual(
      active(f.controller).map(row => [row.index, row.slot.object.low, row.slot.timestamp, row.slot.durationMs]),
      Array.from({ length: 8 }, (_, i) => [i, 8 - i, 100, 6000]),
    )
    f.controller.frame(6100, f.view)
    assert.equal(active(f.controller).length, 8)
    f.controller.frame(6101, f.view)
    assert.equal(active(f.controller).length, 0)
    assert.equal(
      sprites.every(sprite => !sprite.visible),
      true,
    )
  } finally {
    f.dispose()
  }
})
test('native clear then show chooses newly free highest slot rather than retaining the sameactor lower slot', () => {
  const a = actor(1),
    b = actor(2),
    f = fixture([a, b])
  try {
    f.controller.accept(f.envelope([f.line(a, 1), f.line(b, 2)]), 1, f.view)
    f.controller.frame(1, f.view)
    assert.equal(f.controller.state.slots[6].object.low, 2)
    f.controller.synchronize(f.state([b]), stamp(2))
    f.controller.frame(2, f.view)
    assert.equal(f.controller.state.slots[7].flags, 0)
    f.controller.accept(f.envelope([f.line(b, 3, 2, 'B')], 2), 3, f.view)
    f.controller.frame(3, f.view)
    assert.equal(f.controller.state.slots[6].flags, 0)
    assert.equal(f.controller.state.slots[7].object.low, 2)
    assert.equal(f.controller.state.slots[7].timestamp, 3)
    assert.equal(f.controller.group.children[7].visible, true)
  } finally {
    f.dispose()
  }
})
test('native LOCATION+OFFSET anchors follow actual map pan and modernuniform zoom while bitmap pixels stay fixed', () => {
  const row = actor(1),
    f = fixture([row])
  try {
    f.controller.accept(f.envelope([f.line(row, 1)]), 10, f.view)
    f.controller.frame(10, f.view)
    const slot = f.controller.state.slots[7],
      sprite = f.controller.group.children[7],
      pose = { location: { low: 3, high: 5 }, offset: [5, -3] }
    const first = api.originalTextBubblePlacement(slot.content, slot.position, pose, {
      projection: 'isometric',
      origin: [400n, 0n],
      bounds: { x: 0, y: 0, width: 1000, height: 700 },
    })
    assert.deepEqual([sprite.x, sprite.y], [first.rect.x, first.rect.y])
    const source = sprite.texture.source,
      measured = [sprite.width, sprite.height]
    f.world.scale.set(2)
    f.world.position.set(400.2, 10.2)
    f.controller.frame(11, f.view)
    const second = api.originalTextBubblePlacement(slot.content, slot.position, pose, {
      projection: 'isometric',
      origin: [485n, 187n],
      bounds: { x: 0, y: 0, width: 1000, height: 700 },
    })
    assert.deepEqual([sprite.x, sprite.y], [second.rect.x, second.rect.y])
    assert.deepEqual([sprite.width, sprite.height], measured)
    assert.equal(sprite.texture.source === source, true)
    assert.deepEqual(
      [sprite.scale.x, sprite.scale.y, f.controller.group.scale.x, f.controller.group.scale.y],
      [1, 1, 1, 1],
    )
    assert.equal(f.controller.state.slots[7].position, slot.position)
  } finally {
    f.dispose()
  }
})
test('allocation retirement and delayed oldlines cannot resurrect a repooled speaker; sourcepose/AID updates keep a current allocation', () => {
  const row = actor(1),
    f = fixture([row])
  try {
    f.controller.accept(f.envelope([f.line(row, 1)]), 10, f.view)
    f.controller.frame(10, f.view)
    const changed = actor(1, { location: [6, 4], screenOffset: [-2, 8], currentArtId: 0x10000001 })
    f.controller.synchronize(f.state([changed]), stamp(2))
    f.controller.frame(11, f.view)
    assert.equal(active(f.controller).length, 1)
    const replacement = actor(1, { allocationId: 'r1:1:00000001:00000000' })
    f.leases.set(replacement.allocationId, true)
    f.controller.synchronize(f.state([replacement]), stamp(3))
    f.controller.frame(12, f.view)
    assert.equal(active(f.controller).length, 0)
    f.controller.accept(f.envelope([f.line(row, 2, 3)], 3), 13, f.view)
    assert.equal(active(f.controller).length, 0)
    f.controller.accept(f.envelope([f.line(replacement, 3, 3)], 3), 14, f.view)
    f.controller.frame(14, f.view)
    assert.equal(active(f.controller).length, 1)
    f.leases.set(replacement.allocationId, false)
    f.controller.frame(15, f.view)
    assert.equal(active(f.controller).length, 0)
  } finally {
    f.dispose()
  }
})
test('DWORD receipt age wraps and retirement tears down cropviews and every ownedbuffer without mutating actors', () => {
  const row = actor(1),
    f = fixture([row])
  f.controller.accept(f.envelope([f.line(row, 1)]), 0xfffffff0, f.view)
  f.controller.frame(0xfffffff0, f.view)
  const crop = f.controller.group.children[7].texture,
    source = crop.source
  f.controller.frame((0xfffffff0 + 6001) >>> 0, f.view)
  assert.equal(active(f.controller).length, 0)
  f.retire()
  assert.throws(() => f.controller.frame(30, f.view), /retired/)
  // A refused call never invokes the update body; explicit owner retirement is
  // idempotent and is the ClientEngine's world/session teardown obligation.
  f.controller.dispose()
  assert.equal(source.destroyed, true)
  assert.equal(crop.destroyed, true)
  assert.equal(Object.hasOwn(row, 'flags'), false)
  assert.equal(f.stage.children.length, 1)
  f.dispose()
})
test('real buffer upload update reentry cannot leave new pixels paired with an earlier native model', () => {
  const row = actor(1),
    f = fixture([row])
  try {
    f.controller.accept(f.envelope([f.line(row, 1)]), 1, f.view)
    f.controller.frame(1, f.view)
    const source = f.controller.group.children[7].texture.source
    source.on('update', () => f.controller.frame(2, f.view))
    assert.throws(() => f.controller.accept(f.envelope([f.line(row, 2, 1, 'B')]), 2, f.view), /already updating/)
    assert.equal(f.controller.disposed, true)
    assert.equal(source.destroyed, true)
    assert.equal(f.stage.children.length, 1)
  } finally {
    f.dispose()
  }
})
test('genuine AssetLoader loads only declared installed rawFont229 bytes with exact hash and no atlas/CSS fallback', async t => {
  const relative = 'local-data/research/lukan-encounter-2026-10-21/font229-installed-attempt2/flare12font.art',
    file = path.join(root, relative)
  if (!fs.existsSync(file)) {
    t.skip('private installed Font229 asset unavailable')
    return
  }
  const previous = (globalThis as any).AGate
  ;(globalThis as any).AGate = { getAppPath: (part: string) => path.join(root, part) }
  let font
  try {
    const loader = new api.AssetLoader(),
      state = {
        version: 1,
        sessionId,
        font: {
          profile: 'arcanum-font229-ascii-rgba8-v1',
          path: relative,
          sha256: api.ORIGINAL_TEXT_BUBBLE_FONT229_SHA256,
          byteLength: 21122,
        },
        actors: [],
      }
    font = await api.loadClientOriginalFloatingSpeechFont(loader, state)
    assert.equal(font.sourceHash, api.ORIGINAL_TEXT_BUBBLE_FONT229_SHA256)
    assert.deepEqual(font.rasterize('A', 0).content, { x: 95, y: 0, width: 11, height: 17 })
    await assert.rejects(
      api.loadClientOriginalFloatingSpeechFont(loader, { ...state, font: { ...state.font, sha256: '0'.repeat(64) } }),
      /declaration/,
    )
    await assert.rejects(
      api.loadClientOriginalFloatingSpeechFont(loader, { ...state, font: { ...state.font, path: '../font.art' } }),
      /declaration/,
    )
    await assert.rejects(api.loadClientOriginalFloatingSpeechFont({}, state), /Genuine/)
  } finally {
    font?.dispose()
    if (previous === undefined) delete (globalThis as any).AGate
    else (globalThis as any).AGate = previous
  }
})

test('committed same-allocation AID octants retain the exact bubble, pixels and receipt age without a new line', () => {
  const originalWord = 672149520,
    row = actor(1, { currentArtId: originalWord }),
    f = fixture([row])
  try {
    f.controller.accept(f.envelope([f.line(row, 1)]), 100, f.view)
    f.controller.frame(100, f.view)
    const first = active(f.controller)[0],
      sprite = f.controller.group.children[first.index],
      source = sprite.texture.source,
      pixels = Buffer.from(source.resource),
      placement = [sprite.x, sprite.y, sprite.width, sprite.height]
    let uploads = 0
    source.on('update', () => uploads++)
    for (const [index, direction] of [7, 0, 1, 2, 3, 4, 5, 6].entries()) {
      const changed = actor(1, { currentArtId: ((originalWord & ~0x3800) | (direction << 11)) >>> 0 })
      f.controller.synchronize(f.state([changed]), stamp(index + 2))
      f.controller.frame(101 + index, f.view)
      const live = active(f.controller)
      assert.equal(live.length, 1)
      assert.equal(live[0].index, first.index)
      assert.equal(live[0].slot.timestamp, 100)
      assert.equal(live[0].slot.durationMs, 6000)
      assert.equal(f.controller.group.children[first.index] === sprite, true)
      assert.equal(sprite.texture.source === source, true)
      assert.deepEqual([sprite.x, sprite.y, sprite.width, sprite.height], placement)
      assert.deepEqual(
        Buffer.from(source.resource),
        pixels,
        'AID-only snapshots must not rerasterize or replace the committed text',
      )
    }
    assert.equal(uploads, 0)
    f.controller.frame(6100, f.view)
    assert.equal(active(f.controller).length, 1)
    f.controller.frame(6101, f.view)
    assert.equal(active(f.controller).length, 0, 'rotation must not refresh receipt-clock expiry')
  } finally {
    f.dispose()
  }
})
