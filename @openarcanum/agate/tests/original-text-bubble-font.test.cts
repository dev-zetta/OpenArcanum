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
      contents: `export * from './@openarcanum/agate/src/client/ClientOriginalTextBubbleFont'; export {parseArt} from '@openarcanum/original-formats/art/BinaryArt';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'original-text-bubble-font.cjs'), module)
  compiled.filename = path.join(__dirname, 'original-text-bubble-font.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => crypto.createHash('sha256').update(bytes).digest('hex')
function ownedArt() {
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
  for (let frame = 0; frame < 96; frame++) {
    const space = frame === 1,
      width = space ? 2 : 3,
      pixels = space ? Buffer.alloc(6) : Buffer.from([1, 2, 0, 0, 3, 0, 4, 0, 5])
    const row = Buffer.alloc(28)
    row.writeUInt32LE(width, 0)
    row.writeUInt32LE(3, 4)
    row.writeUInt32LE(pixels.length, 8)
    row.writeInt32LE(width, 12)
    row.writeInt32LE(2, 16)
    headers.push(row)
    payloads.push(pixels)
  }
  return Buffer.concat([header, palette, ...headers, ...payloads])
}
function owned() {
  const raw = ownedArt()
  return {
    raw,
    font: api.createOriginalTextBubbleAsciiFont(raw, { sourceEntry: 'owned/Bitmap.ART', sourceHash: hash(raw) }),
  }
}
const pixel = (result, x: number, y: number) =>
  Array.from(result.pixels.subarray((y * 200 + x) * 4, (y * 200 + x + 1) * 4))

test('canonical owned ART renders exact native98 center/shadow/product and final color-key overwrite semantics', () => {
  const { font } = owned()
  try {
    const result = font.rasterize('A', 0)
    assert.deepEqual(result.content, { x: 98, y: 0, width: 4, height: 5 })
    assert.equal(result.pixels.byteLength, 160000)
    assert.deepEqual(pixel(result, 98, 0), [255, 255, 255, 255])
    assert.deepEqual(pixel(result, 99, 0), [0, 0, 0, 0], 'a nonzero source index with final red-key RGB is transparent')
    assert.deepEqual(pixel(result, 99, 1), [128, 128, 128, 255], 'foreground overwrites prior shadow')
    assert.deepEqual(pixel(result, 100, 1), [10, 0, 0, 255], 'shadowRGB10 is multiplied through the source palette')
    assert.deepEqual(pixel(result, 100, 2), [0, 0, 0, 255], 'nonzero black palette entry stays opaque')
    const red = font.rasterize('A', 1)
    assert.deepEqual(pixel(red, 98, 0), [0, 0, 0, 0])
    assert.deepEqual(pixel(red, 99, 1), [128, 0, 0, 255])
  } finally {
    font.dispose()
  }
})
test('native space/hyphen break rules center each new line and keep the true shadow-inclusive content rectangle', () => {
  const { font } = owned()
  try {
    assert.deepEqual(font.rasterize('A'.repeat(66) + ' B', 0).content, { x: 1, y: 0, width: 199, height: 8 })
    assert.deepEqual(font.rasterize('A'.repeat(65) + '-B', 0).content, { x: 1, y: 0, width: 199, height: 8 })
    assert.deepEqual(
      font.rasterize('A'.repeat(66) + ' ', 0).content,
      { x: 0, y: 0, width: 201, height: 5 },
      'native dirty width can exceed the physical200buffer',
    )
    const full = font.rasterize('A\n'.repeat(100), 0)
    assert.equal(full.content.height, 200)
    assert.equal(full.pixels.byteLength, 160000)
    assert.throws(() => font.rasterize('A'.repeat(67), 0), /unbreakable/)
  } finally {
    font.dispose()
  }
})
test('ASCII intake rejects missing hashes, unsupported text/control encodings and fake resource owners', () => {
  const { raw, font } = owned()
  try {
    assert.throws(
      () => api.createOriginalTextBubbleAsciiFont(raw, { sourceEntry: 'owned', sourceHash: '0'.repeat(64) }),
      /hash/,
    )
    assert.throws(() => api.createOriginalTextBubbleFont229(raw), /hash/)
    for (const text of ['', 'A\0B', 'A\tB', 'é', '\u007f', '😀'])
      assert.throws(() => font.rasterize(text, 0), /ASCII|unsupported/)
    assert.throws(() => font.rasterize('A', 4), /unsupported/)
    assert.throws(
      () =>
        api.createOriginalTextBubbleBitmapBuffer({
          rasterize() {
            assert.fail('fake font callback')
          },
        }),
      /genuine/,
    )
  } finally {
    font.dispose()
  }
})
test('font and raster storage detach input/output mutations and retire independently from completed buffers', () => {
  const { raw, font } = owned(),
    before = font.rasterize('A', 0),
    signature = hash(before.pixels)
  raw.fill(255)
  before.pixels.fill(255)
  assert.equal(hash(font.rasterize('A', 0).pixels), signature)
  const buffer = api.createOriginalTextBubbleBitmapBuffer(font)
  try {
    buffer.write('A', 0)
    const retained = hash(buffer.texture.source.resource)
    font.dispose()
    font.dispose()
    assert.equal(hash(buffer.texture.source.resource), retained)
    assert.throws(() => font.rasterize('A', 0), /retired/)
    assert.throws(() => buffer.write('B', 0), /retired/)
  } finally {
    buffer.dispose()
  }
})
test('real Pixi200buffer uploads exact RGBA and refuses bad text before changing its completed content', () => {
  const { font } = owned(),
    buffer = api.createOriginalTextBubbleBitmapBuffer(font)
  try {
    const content = buffer.write('A', 0),
      first = buffer.texture.source.resource
    assert.deepEqual(content, { x: 98, y: 0, width: 4, height: 5 })
    assert.deepEqual(
      [
        buffer.texture.frame.x,
        buffer.texture.frame.y,
        buffer.texture.width,
        buffer.texture.height,
        buffer.texture.source.resolution,
      ],
      [0, 0, 200, 200, 1],
    )
    assert.equal(hash(first), hash(font.rasterize('A', 0).pixels))
    assert.equal(buffer.texture.source.format, 'rgba8unorm')
    assert.throws(() => buffer.write('A\tB', 0), /ASCII/)
    assert.equal(buffer.texture.source.resource === first, true)
    assert.equal(buffer.content === content, true)
    buffer.dispose()
    buffer.dispose()
    assert.equal(buffer.texture.destroyed, true)
    assert.throws(() => buffer.write('A', 0), /retired/)
  } finally {
    buffer.dispose()
    font.dispose()
  }
})
test('real texture source update reentry cannot return a completed handle after upload retirement', () => {
  const { font } = owned(),
    buffer = api.createOriginalTextBubbleBitmapBuffer(font)
  try {
    buffer.texture.source.on('update', () => buffer.dispose())
    assert.throws(() => buffer.write('A', 0), /superseded/)
    assert.equal(buffer.disposed, true)
    assert.equal(buffer.texture.destroyed, true)
  } finally {
    buffer.dispose()
    font.dispose()
  }
})
test('installed font229 uses its exact private ART bytes and canonical frame metrics', t => {
  const file = path.join(
    root,
    'local-data/research/lukan-encounter-2026-10-21/font229-installed-attempt2/flare12font.art',
  )
  if (!fs.existsSync(file)) {
    t.skip('private installed font229 fixture is unavailable')
    return
  }
  const raw = fs.readFileSync(file)
  assert.equal(raw.length, 21122)
  assert.equal(hash(raw), api.ORIGINAL_TEXT_BUBBLE_FONT229_SHA256)
  const font = api.createOriginalTextBubbleFont229(raw)
  try {
    const decoded = api.parseArt(raw, 'art/interface/flare12font.art'),
      frame = decoded.frames[34],
      palette = decoded.palettes[0].words
    assert.deepEqual(
      [palette[1], palette[2], frame.width, frame.height, frame.hotspot.x, frame.hotspot.y],
      [0xff0000, 0, 10, 15, 10, 12],
    )
    const result = font.rasterize('AA', 0)
    assert.deepEqual(result.content, { x: 90, y: 0, width: 21, height: 17 })
    assert.equal(
      decoded.frames[0].indices.includes(1),
      true,
      'actual nonprintable frame0 retains the paletteindex1 red-key evidence',
    )
    assert.equal(frame.indices.includes(1), false, 'actual printable A does not contain that nonprintable key cell')
    const ink = frame.indices.findIndex(value => value !== 0),
      word = palette[frame.indices[ink]]
    assert.equal(ink >= 0, true)
    assert.deepEqual(
      pixel(result, 90 + (ink % 10), Math.floor(ink / 10)),
      [(word >>> 16) & 255, (word >>> 8) & 255, word & 255, 255],
      'actual foreground ink remains exact opaque palette color',
    )
    assert.equal(
      result.pixels.some((value, index) => index % 4 === 3 && value === 255),
      true,
    )
    assert.throws(() => font.rasterize('A\tB', 0), /ASCII/)
  } finally {
    font.dispose()
  }
})
test('real one-shot upload reentry cannot publish A measurement with B pixels, and changed/faulted uploads retire their owner', () => {
  for (const mode of ['caught-nested', 'uncaught-nested', 'direct-resource'] as const) {
    const { font } = owned(),
      buffer = api.createOriginalTextBubbleBitmapBuffer(font)
    let nested: unknown = null
    try {
      buffer.texture.source.once('update', () => {
        if (mode === 'direct-resource') {
          buffer.texture.source.resource = new Uint8Array(160000)
          return
        }
        if (mode === 'uncaught-nested') {
          buffer.write('BB', 0)
          return
        }
        try {
          buffer.write('BB', 0)
        } catch (error) {
          nested = error
        }
      })
      if (mode === 'caught-nested') {
        const content = buffer.write('A', 0)
        assert.equal(nested instanceof Error && nested.message.includes('reentrant'), true)
        assert.deepEqual(content, { x: 98, y: 0, width: 4, height: 5 })
        assert.equal(buffer.content === content, true)
        assert.equal(buffer.disposed, false)
        assert.equal(hash(buffer.texture.source.resource), hash(font.rasterize('A', 0).pixels))
      } else {
        assert.throws(() => buffer.write('A', 0), /reentrant|content changed/)
        assert.equal(buffer.disposed, true)
        assert.equal(buffer.texture.destroyed, true)
        assert.equal(buffer.content, null)
      }
    } finally {
      buffer.dispose()
      font.dispose()
    }
  }
})
module.exports = {}
