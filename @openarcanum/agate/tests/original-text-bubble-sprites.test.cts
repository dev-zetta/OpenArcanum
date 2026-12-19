const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export * from './@openarcanum/agate/src/client/ClientOriginalTextBubbleSprites';
    export * from './@openarcanum/agate/src/shared/scripting/OriginalTextBubble';
    export {Container,Texture,TextureSource,Rectangle} from 'pixi.js';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'original-text-bubble-sprites.cjs'), module)
  compiled.filename = path.join(__dirname, 'original-text-bubble-sprites.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function buffer() {
  const source = new api.TextureSource({ width: 256, height: 256, resolution: 1 })
  const texture = new api.Texture({
    source,
    frame: new api.Rectangle(17, 23, 200, 200),
    orig: new api.Rectangle(0, 0, 200, 200),
  })
  return {
    source,
    texture,
    dispose() {
      texture.destroy(false)
      source.destroy()
    },
  }
}
const content = () => ({ x: 7, y: 9, width: 31, height: 15 })
const destination = () => ({ x: 450, y: 170, width: 31, height: 15 })
function scalarRect(rect) {
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
}

test('real Pixi copy uses the measured buffer crop and native LOCATION/OFFSET placement without a second camera transform', t => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  t.after(() => {
    layer.dispose()
    parent.destroy()
    f.dispose()
  })
  const view = { projection: 'isometric', origin: [400n, 0n], bounds: { x: 0, y: 0, width: 1000, height: 700 } }
  const placed = api.originalTextBubblePlacement(content(), 0, { location: { low: 3, high: 5 }, offset: [5, -3] }, view)
  layer.setSlot(7, f.texture, content(), placed.rect)
  layer.draw(true, 0)
  const sprite = layer.group.children[7],
    firstView = sprite.texture
  assert.deepEqual(scalarRect(sprite.texture.frame), { x: 24, y: 32, width: 31, height: 15 })
  assert.equal(sprite.texture.source === f.source, true)
  assert.deepEqual(
    [sprite.x, sprite.y, sprite.scale.x, sprite.scale.y, sprite.anchor.x, sprite.anchor.y],
    [placed.rect.x, placed.rect.y, 1, 1, 0, 0],
  )
  assert.deepEqual([layer.group.x, layer.group.y, layer.group.scale.x, layer.group.scale.y], [0, 0, 1, 1])
  const moved = api.originalTextBubblePlacement(
    content(),
    placed.position,
    { location: { low: 4, high: 5 }, offset: [-6, 8] },
    view,
  )
  layer.setSlot(7, f.texture, content(), moved.rect)
  assert.equal(sprite.texture === firstView, true, 'moving the already rasterized buffer keeps its crop view')
  assert.deepEqual([sprite.x, sprite.y], [moved.rect.x, moved.rect.y])
  assert.equal(moved.position, placed.position)
})
test('eight real sprites retain native ascending slot draw order, noninteractive state and exact draw gates', t => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  t.after(() => {
    layer.dispose()
    parent.destroy()
    f.dispose()
  })
  for (let index = 7; index >= 0; index--)
    layer.setSlot(index, f.texture, content(), { ...destination(), x: index * 33 })
  assert.deepEqual(
    layer.group.children.map(sprite => sprite.x),
    [0, 33, 66, 99, 132, 165, 198, 231],
  )
  assert.equal(layer.group.sortableChildren, false)
  assert.equal(layer.group.eventMode, 'none')
  assert.equal(layer.group.interactiveChildren, false)
  assert.equal(
    layer.group.children.every(
      sprite => sprite.eventMode === 'none' && sprite.interactiveChildren === false && sprite.blendMode === 'normal',
    ),
    true,
  )
  layer.draw(false, 0)
  assert.equal(layer.group.visible, false)
  layer.draw(true, 1)
  assert.equal(layer.group.visible, false)
  layer.draw(true, 0)
  assert.equal(layer.group.visible, true)
  layer.setSlot(3, f.texture, content(), { x: 0, y: 0, width: 0, height: 0 })
  assert.equal(layer.group.children[3].visible, false)
  assert.equal(layer.group.children[4].visible, true)
})
test('replacement, clear and repeated disposal destroy only owned crop views and preserve borrowed buffer/source', () => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    a = buffer(),
    b = buffer()
  try {
    layer.setSlot(1, a.texture, content(), destination())
    const first = layer.group.children[1].texture
    layer.setSlot(1, b.texture, content(), destination())
    const second = layer.group.children[1].texture
    assert.equal(first.destroyed, true)
    assert.equal(a.texture.destroyed, false)
    assert.equal(a.source.destroyed, false)
    layer.clear(1)
    assert.equal(second.destroyed, true)
    assert.equal(layer.group.children[1].visible, false)
    layer.setSlot(6, b.texture, content(), destination())
    const last = layer.group.children[6].texture
    layer.dispose()
    layer.dispose()
    assert.equal(last.destroyed, true)
    assert.equal(parent.children.length, 0)
    assert.equal(a.texture.destroyed || a.source.destroyed || b.texture.destroyed || b.source.destroyed, false)
    assert.throws(() => layer.setSlot(0, a.texture, content(), destination()), /retired/)
  } finally {
    layer.dispose()
    parent.destroy()
    a.dispose()
    b.dispose()
  }
})
test('unsupported crop geometry refuses before replacing an existing real sprite, and live buffer drift hides the whole draw', t => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  t.after(() => {
    layer.dispose()
    parent.destroy()
    f.dispose()
  })
  layer.setSlot(0, f.texture, content(), destination())
  const first = layer.group.children[0].texture
  for (const bad of [
    { ...content(), x: 0x7fffffff },
    { ...content(), width: -3 },
    { ...content(), height: -1 },
    { ...content(), height: 0 },
  ]) {
    assert.throws(() => layer.setSlot(0, f.texture, bad, destination()), /bounds/)
    assert.equal(layer.group.children[0].texture === first, true)
  }
  assert.throws(() => layer.setSlot(0, f.texture, content(), { ...destination(), width: 32 }), /bounds/)
  assert.throws(() => layer.setSlot(0, api.Texture.EMPTY, content(), destination()), /200 by 200/)
  layer.draw(true, 0)
  f.texture.frame.x++
  assert.throws(() => layer.draw(true, 0), /crop changed/)
  assert.equal(layer.group.visible, false)
  f.texture.frame.x--
  layer.draw(true, 0)
  assert.equal(layer.group.visible, true)
  f.texture.destroy(false)
  assert.doesNotThrow(() => layer.draw(false, 0), 'the native disabled gate precedes active buffer reads')
  assert.throws(() => layer.draw(true, 0), /live untrimmed/)
  assert.equal(layer.group.visible, false)
})
test('real Pixi parent attachment reentry cannot return a live handle after its layer was destroyed', () => {
  const parent = new api.Container()
  parent.on('childAdded', child => child.destroy({ children: true }))
  assert.throws(() => api.createOriginalTextBubbleSprites(parent), /retired/)
  assert.equal(parent.children.length, 0)
  assert.equal(api.Texture.EMPTY.destroyed, false)
  parent.destroy()
})
test('cleanup attempts every owned view after a real texture destroy observer faults', () => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  try {
    layer.setSlot(0, f.texture, content(), destination())
    layer.setSlot(7, f.texture, content(), destination())
    const first = layer.group.children[0].texture,
      last = layer.group.children[7].texture
    first.on('destroy', () => {
      throw new Error('owned crop cleanup fault')
    })
    assert.throws(() => layer.dispose(), /cleanup failed/)
    assert.equal(last.destroyed, true)
    assert.equal(layer.disposed, true)
    assert.equal(parent.children.length, 0)
    assert.equal(f.texture.destroyed || f.source.destroyed, false)
    layer.dispose()
  } finally {
    layer.dispose()
    parent.destroy()
    f.dispose()
  }
})
test('measured201 pixel shadow extents keep full native placement while the real200 pixel source is cropped', t => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  t.after(() => {
    layer.dispose()
    parent.destroy()
    f.dispose()
  })
  const measured = { x: 0, y: 0, width: 201, height: 201 },
    view = { projection: 'isometric', origin: [400n, 220n], bounds: { x: 0, y: 0, width: 800, height: 600 } },
    placed = api.originalTextBubblePlacement(measured, 0, { location: { low: 0, high: 0 }, offset: [0, 0] }, view)
  assert.deepEqual([placed.rect.width, placed.rect.height], [201, 201])
  layer.setSlot(7, f.texture, measured, placed.rect)
  layer.draw(true, 0)
  const sprite = layer.group.children[7],
    crop = sprite.texture
  assert.deepEqual(scalarRect(crop.frame), { x: 17, y: 23, width: 200, height: 200 })
  assert.deepEqual([sprite.x, sprite.y, sprite.width, sprite.height], [placed.rect.x, placed.rect.y, 200, 200])
  assert.deepEqual(measured, { x: 0, y: 0, width: 201, height: 201 })
  assert.equal(crop.source === f.source, true)
  layer.setSlot(7, f.texture, measured, { ...placed.rect, x: placed.rect.x + 5 })
  assert.equal(sprite.texture === crop, true, 'movement keeps the clipped source view')
  assert.throws(
    () => layer.setSlot(7, f.texture, measured, { ...placed.rect, width: 200 }),
    /bounds/,
    'the destination must match full measurement before clipping',
  )
})
test('left/top source clipping translates destination and an empty intersection owns no zero-size or EMPTY texture', t => {
  const parent = new api.Container(),
    layer = api.createOriginalTextBubbleSprites(parent),
    f = buffer()
  t.after(() => {
    layer.dispose()
    parent.destroy()
    f.dispose()
  })
  const measured = { x: -3, y: -4, width: 204, height: 205 },
    dest = { x: 450, y: 170, width: 204, height: 205 }
  layer.setSlot(0, f.texture, measured, dest)
  layer.draw(true, 0)
  const sprite = layer.group.children[0],
    crop = sprite.texture
  assert.deepEqual(scalarRect(crop.frame), { x: 17, y: 23, width: 200, height: 200 })
  assert.deepEqual([sprite.x, sprite.y, sprite.width, sprite.height], [453, 174, 200, 200])
  for (const empty of [
    { x: 250, y: 300, width: 10, height: 20 },
    { x: -20, y: 0, width: 10, height: 20 },
    { x: 0, y: 200, width: 10, height: 20 },
  ]) {
    layer.setSlot(0, f.texture, empty, { x: 500, y: 600, width: empty.width, height: empty.height })
    layer.draw(true, 0)
    assert.equal(sprite.texture === api.Texture.EMPTY, true)
    assert.equal(sprite.visible, false)
    assert.equal(api.Texture.EMPTY.destroyed || f.texture.destroyed || f.source.destroyed, false)
  }
  assert.equal(crop.destroyed, true)
  layer.clear(0)
  assert.equal(api.Texture.EMPTY.destroyed, false)
  layer.setSlot(0, f.texture, content(), destination())
  const replacement = sprite.texture
  layer.dispose()
  assert.equal(replacement.destroyed, true)
  assert.equal(api.Texture.EMPTY.destroyed || f.texture.destroyed || f.source.destroyed, false)
})
module.exports = {}
