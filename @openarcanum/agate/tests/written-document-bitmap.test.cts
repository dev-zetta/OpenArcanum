// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { ownedWrittenFixture } =
  require('./fixtures/written-reader.cts') as import('./fixtures/written-reader.cts').OwnedWrittenFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './shared/written/ReadWrittenDocument'",
          "export * from './shared/written/OriginalWrittenAssets'",
          "export * from './server/authority/OriginalWrittenReading'",
          "export * from './client/ClientWrittenBitmap'",
          "export * from './client/PrivateInventory'",
          "export * from './client/PrivateInventoryTypes'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const document = (kind = 'book', text = 'AAAA '.repeat(350)) =>
  api.readOriginalWritten(
    new Map([
      [1000, '37l ' + text],
      [1001, '37c AAAA'],
    ]),
    kind,
    1000,
  )
test('private written modes retain exact native geometry and detached text across JSON round trips', () => {
  for (const kind of ['book', 'note', 'telegram', 'plaque']) {
    const input = structuredClone(document(kind, '<img src=x onerror=alert(1)>')),
      read = api.readPrivateWrittenDocument(input)
    assert.deepEqual(read, document(kind, '<img src=x onerror=alert(1)>'))
    input.paragraphs[0].text = 'edited'
    assert.notEqual(read.paragraphs[0].text, 'edited')
    assert.ok(Object.isFrozen(read) && Object.isFrozen(read.columns) && Object.isFrozen(read.paragraphs[0]))
    assert.deepEqual(api.readPrivateWrittenDocument(JSON.parse(JSON.stringify(read))), read)
  }
})
test('private written documents reject source identities, geometry, row forgery and executable fields', () => {
  for (const change of [
    (d: any) => (d.kind = 'image'),
    (d: any) => (d.subtype = 2),
    (d: any) => (d.background = 489),
    (d: any) => d.columns[0].x++,
    (d: any) => d.paragraphs[0].rowId++,
    (d: any) => (d.paragraphs[0].font = -1),
    (d: any) => (d.paragraphs[0].text = 'x'.repeat(2000)),
    (d: any) => (d.paragraphs[0].text = 'a\0b'),
    (d: any) => (d.url = 'https://invalid.example/image'),
    (d: any) => d.elements.push({}),
  ]) {
    const d = structuredClone(document())
    change(d)
    assert.throws(() => api.readPrivateWrittenDocument(d))
  }
  const t = structuredClone(document('telegram'))
  t.elements[5].font = 480
  assert.throws(() => api.readPrivateWrittenDocument(t))
  const n = structuredClone(document('note'))
  n.separator = ''
  assert.throws(() => api.readPrivateWrittenDocument(n))
})
test('private document and art intake reject accessors, proxies and sparse arrays before getters run', async () => {
  let reads = 0
  const d = structuredClone(document())
  Object.defineProperty(d.paragraphs[0], 'text', {
    get() {
      reads++
      return 'bad'
    },
  })
  assert.throws(() => api.readPrivateWrittenDocument(d))
  assert.throws(() => api.readPrivateWrittenDocument(new Proxy(document(), {})))
  const sparse = structuredClone(document())
  delete sparse.columns[0]
  assert.throws(() => api.readPrivateWrittenDocument(sparse))
  const f = ownedWrittenFixture()
  Object.defineProperty(f.declaration.fonts[0], 'path', {
    get() {
      reads++
      return 'bad'
    },
  })
  await assert.rejects(api.loadOriginalWrittenAssets(f.declaration, f.reader))
  assert.equal(reads, 0)
})
test('local art declaration captures every source before await and binds full hashes to interface MES', async () => {
  const f = ownedWrittenFixture(),
    expected = structuredClone(f.declaration)
  const assets = await api.loadOriginalWrittenAssets(f.declaration, {
    async readBytes(p: string) {
      f.declaration.fonts[1]!.path = 'unavailable'
      return f.reader.readBytes(p)
    },
  })
  api.assertOriginalWrittenAssets(assets)
  assert.equal(assets.fonts[1].path, expected.fonts[1]!.path)
  assets.validateDocument(document())
  const a = assets.background(477)
  a.pixels.fill(0)
  assert.equal(assets.background(477).pixels[3], 255)
  assets.dispose()
  assert.throws(() => assets.font(37), /disposed/)
  assert.throws(() => api.assertOriginalWrittenAssets(assets), /disposed/)
})
test('changed bytes, wrong MES targets, duplicate IDs and unrelated art cannot become reader assets', async () => {
  for (const kind of ['hash', 'mes', 'duplicate', 'missing-background', 'frame', 'forged'] as const) {
    const f = ownedWrittenFixture()
    if (kind === 'hash') f.declaration.fonts[0]!.sha256 = '0'.repeat(64)
    if (kind === 'mes') f.declaration.fonts[0]!.sourceEntry = 'art/interface/another.ART'
    if (kind === 'duplicate') f.declaration.fonts[1]!.id = f.declaration.fonts[0]!.id
    if (kind === 'missing-background') f.declaration.backgrounds.pop()
    if (kind === 'frame') {
      const b = f.art(667, 400, 1)
      f.files.set('owned/background.ART', b)
      for (const r of f.declaration.backgrounds) r.sha256 = f.hash(b)
    }
    if (kind === 'forged') {
      assert.throws(() => api.prepareWrittenPages({ font() {}, background() {} }, document()), /uncaptured/)
      continue
    }
    await assert.rejects(api.loadOriginalWrittenAssets(f.declaration, f.reader))
  }
})
test('bitmap book spreads retain every byte, original rectangles and independent RGBA pixels', async () => {
  const f = ownedWrittenFixture(),
    assets = await api.loadOriginalWrittenAssets(f.declaration, f.reader),
    doc = document(),
    pages = api.prepareWrittenPages(assets, doc)
  assert.ok(pages.count > 1)
  let reconstructed = ''
  for (let i = 0; i < pages.count; i++) {
    const spread = pages.spread(i)
    assert.equal(spread.bitmap.width, 668)
    assert.equal(spread.bitmap.height, 400)
    assert.equal(spread.bitmap.pixels.length, 668 * 400 * 4)
    reconstructed += spread.text
  }
  assert.equal(
    reconstructed.replace(/\s+/g, ''),
    doc.paragraphs
      .map((p: any) => p.text)
      .join('')
      .replace(/\s+/g, ''),
  )
  const page = pages.spread(0),
    at = (57 * 668 + 95) * 4
  assert.deepEqual(Array.from(page.bitmap.pixels.subarray(at, at + 4)), [0, 0, 0, 255])
  assert.deepEqual(Array.from(page.bitmap.pixels.subarray(0, 4)), [221, 187, 136, 255])
  page.bitmap.pixels.fill(0)
  assert.equal(pages.spread(0).bitmap.pixels[3], 255)
  assert.throws(() => pages.spread(-1))
  assert.throws(() => pages.spread(pages.count))
  assets.dispose()
  assert.throws(() => pages.spread(0), /disposed/)
})
test('literal and plaque presentations use one clipped bitmap with native header/footer content', async () => {
  const f = ownedWrittenFixture(),
    assets = await api.loadOriginalWrittenAssets(f.declaration, f.reader)
  for (const kind of ['note', 'telegram', 'plaque']) {
    const pages = api.prepareWrittenPages(assets, document(kind, 'AAAA'))
    assert.equal(pages.count, 1)
    assert.ok(pages.spread(0).text.includes('AAAA'))
  }
})
test('private written Use metadata grants one owner target only to ordinary Written rows', () => {
  const item = {
    id: 'book',
    slot: 0,
    label: 'Owned book',
    type: 'Written',
    prototypeId: 14090,
    use: { profile: 'original-written-use-v1', targetIds: ['0'] },
  }
  const parsed = api.privateItems([item])[0]
  assert.ok(api.hasPrivateItemUse(parsed))
  assert.ok(api.isPrivateReadingUse(parsed.use))
  assert.equal(api.privateItemUseAllowsTarget(parsed, [{ id: '0', label: 'You' }], '0'), true)
  for (const change of [
    (r: any) => (r.type = 'Food'),
    (r: any) => r.use.targetIds.push('other'),
    (r: any) => (r.quantity = 1),
    (r: any) => (r.use.url = 'bad'),
  ]) {
    const r = structuredClone(item)
    change(r)
    assert.throws(() => api.privateItems([r]))
  }
})
