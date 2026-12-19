// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './shared/written/ReadNewspaperDocument'; export * from './server/authority/OriginalNewspaperReading'; export * from './client/ClientNewspaperGlyphs'",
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
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const document = () =>
  api.readOriginalNewspaper(
    new Map([
      [0, 'Extra'],
      [1, 'Owned paper'],
      [2, '2 coins'],
      [3, 'Owned motto'],
      [10, '483l Filler'],
      [1000, '490c <img src=x onerror=alert(1)>'],
      [1001, '483l Plain text\r\n\tpadding'],
    ]),
    1000,
    'tarantian',
  )
test('private newspaper documents round-trip as detached frozen plain text, not executable markup', () => {
  const input = structuredClone(document()),
    doc = api.readPrivateNewspaperDocument(input)
  input.headline.text = 'Changed'
  input.paragraphs[0].text = 'Changed'
  assert.equal(doc.headline.text, '<img src=x onerror=alert(1)>')
  assert.equal(doc.paragraphs[0].text, 'Plain text\r\n\tpadding')
  const frozen = (v: any): void => {
    if (v && typeof v === 'object') {
      assert.ok(Object.isFrozen(v))
      for (const child of Object.values(v)) frozen(child)
    }
  }
  frozen(doc)
  assert.deepEqual(api.readPrivateNewspaperDocument(JSON.parse(JSON.stringify(doc))), doc)
})
test('private reader rejects extra fields, unknown versions, forged identities and unsupported geometry', () => {
  const changes = [
    (d: any) => (d.url = 'https://invalid.example/asset'),
    (d: any) => (d.profile = 'unknown'),
    (d: any) => (d.edition = 'unknown'),
    (d: any) => (d.articleId = 1.5),
    (d: any) => d.headline.rowId++,
    (d: any) => d.paragraphs[0].rowId++,
    (d: any) => d.columns.pop(),
    (d: any) => (d.headlineRect.width = Infinity),
    (d: any) => d.elements.push(d.elements[0]),
    (d: any) => (d.paragraphs[0].text = 'a\0b'),
    (d: any) => (d.filler.repeatFrom = 9),
    (d: any) => d.filler.rows.push(d.filler.rows[0]),
    (d: any) => (d.paragraphs[0].text = 'x'.repeat(1024 * 1024 + 1)),
  ]
  for (const change of changes) {
    const d = structuredClone(document())
    change(d)
    assert.throws(() => api.readPrivateNewspaperDocument(d), /newspaper document/)
  }
})
test('accessors, proxies and sparse rows are rejected before any getter runs', () => {
  let reads = 0
  for (const target of ['root', 'paragraph', 'array']) {
    const d = structuredClone(document())
    if (target === 'root')
      Object.defineProperty(d, 'headline', {
        get() {
          reads++
          return null
        },
      })
    if (target === 'paragraph')
      Object.defineProperty(d.paragraphs[0], 'text', {
        get() {
          reads++
          return 'bad'
        },
      })
    if (target === 'array') delete d.columns[0]
    assert.throws(() => api.readPrivateNewspaperDocument(d))
  }
  assert.throws(() => api.readPrivateNewspaperDocument(new Proxy(document(), {})))
  assert.equal(reads, 0)
})
test('filler cycle rows must remain consecutive and close at their declared repeat point', () => {
  const d = structuredClone(document())
  d.filler.rows[0].rowId = 11
  assert.throws(() => api.readPrivateNewspaperDocument(d))
  const e = structuredClone(document())
  e.filler.repeatFrom = -1
  assert.throws(() => api.readPrivateNewspaperDocument(e))
})
test('ordinary text needs no illustration loader, and unrelated ART bytes cannot become font488', async () => {
  let reads = 0
  assert.deepEqual(
    await api.loadClientNewspaperGlyphs(
      {
        loadFile: async () => {
          reads++
          throw Error('should not load')
        },
      },
      document(),
    ),
    [],
  )
  assert.equal(reads, 0)
  assert.throws(() => api.rasterizeNewspaperGlyphs(new Uint8Array(132), document()))
})
