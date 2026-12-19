// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { createTownmapNoteIconFixture } =
  require('./fixtures/original-townmap-note-icons.cts') as import('./fixtures/original-townmap-note-icons.cts').OriginalTownmapNoteIconFixtures
const { createSelectedIconFixture } =
  require('./fixtures/original-selected-icons.cts') as import('./fixtures/original-selected-icons.cts').OriginalSelectedIconFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalTownmapNoteIconContent';
    export * from './server/authority/OriginalSelectedIconContent';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-note-icons.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const indexes = [142, 144, 141, 143, 204, 205, 206, 814]
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

test('all eight enabled note types use exact source frame0 maxima rather than larger atlas or animation frames', async () => {
  const f = createTownmapNoteIconFixture(),
    content = await api.loadOriginalTownmapNoteIconContent(f.document, f.reader)
  api.assertOriginalTownmapNoteIconContent(content)
  assert.deepEqual(
    content.types,
    indexes.map((index, type) => ({ type, index, enabled: true })),
  )
  assert.deepEqual(content.maximumFrameDimensions, { width: 7, height: 5 })
  assert.equal(api.getOriginalTownmapNoteIconDimensions(content) === content.maximumFrameDimensions, true)
  assert.equal(content.icon(142).frame.width, 7)
  assert.equal(content.icon(142).frame.height, 3)
  assert.equal(content.icon(144).frame.width, 3)
  assert.equal(content.icon(144).frame.height, 5)
  assert.equal(content.icon(142).imageHeight > 5, true, 'the independent later frame affects atlas extent only')
  assert.equal(content.icon(144).frame.x > 0 || content.icon(144).frame.y > 0, true, 'a real nonzero crop is retained')
  assert.equal(content.icon(142).assetPath, 'asset://Gfx/2D/TownmapNoteIcons/142/Sprite.png')
  assert.equal(content.sources.length, 9)
  assert.equal(content.icon(435), null)
  assert.equal(
    Object.isFrozen(content) &&
      Object.isFrozen(content.types) &&
      content.types.every(Object.isFrozen) &&
      Object.isFrozen(content.maximumFrameDimensions),
    true,
  )
})
test('missing duplicate extra or foreign indexes cannot mint a partial eight-type profile before reads', async () => {
  for (const kind of ['missing', 'duplicate', 'foreign', 'extra'] as const) {
    const f = createTownmapNoteIconFixture()
    if (kind === 'missing') f.document.icons.pop()
    if (kind === 'duplicate') f.document.icons[7] = f.document.icons[0]!
    if (kind === 'foreign') f.document.icons[7]!.index = 435
    if (kind === 'extra') f.document.icons.push({ ...f.document.icons[0]!, index: 839 })
    await assert.rejects(
      api.loadOriginalTownmapNoteIconContent(f.document, {
        async readBytes() {
          throw Error('unexpected read')
        },
      }),
      /required icon set|duplicate icon|note icon index/,
    )
  }
})
test('type order is native constructor order even when the complete descriptor rows are reversed', async () => {
  const f = createTownmapNoteIconFixture()
  f.document.icons.reverse()
  const content = await api.loadOriginalTownmapNoteIconContent(f.document, f.reader)
  assert.deepEqual(
    content.types.map((row: { index: number }) => row.index),
    indexes,
  )
  assert.deepEqual(content.maximumFrameDimensions, { width: 7, height: 5 })
})
test('note and selected brands descriptors and safe asset namespaces stay separate after shared-core refactoring', async () => {
  const f = createTownmapNoteIconFixture(),
    notes = await api.loadOriginalTownmapNoteIconContent(f.document, f.reader)
  const s = createSelectedIconFixture([435]),
    selected = await api.loadOriginalSelectedIconContent(s.document, s.reader)
  assert.throws(() => api.assertOriginalSelectedIconContent(notes), /foreign/)
  assert.throws(() => api.assertOriginalTownmapNoteIconContent(selected), /foreign/)
  await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /profile/)
  await assert.rejects(api.loadOriginalTownmapNoteIconContent(s.document, s.reader), /profile/)
  f.document.icons[0]!.image.path = 'Gfx/2D/SelectedIcons/142/Sprite.png'
  await assert.rejects(
    api.loadOriginalTownmapNoteIconContent(f.document, {
      async readBytes() {
        throw Error('unexpected read')
      },
    }),
    /PNG image/,
  )
})
test('all caller descriptor selectors are captured before the first asynchronous source read', async () => {
  const f = createTownmapNoteIconFixture(),
    names = f.namesBytes
  let resume!: (bytes: Uint8Array) => void,
    first = true
  const pending = api.loadOriginalTownmapNoteIconContent(f.document, {
    async readBytes(name: string) {
      if (first) {
        first = false
        return new Promise<Uint8Array>(resolve => {
          resume = resolve
        })
      }
      return f.files.get(name)
    },
  })
  f.document.names.sha256 = '0'.repeat(64)
  f.document.icons[0]!.frame.width = 1
  f.document.icons[0]!.source.path = 'redirected.art'
  f.document.icons.reverse()
  resume(names)
  const content = await pending
  assert.deepEqual(content.maximumFrameDimensions, { width: 7, height: 5 })
  assert.equal(content.icon(142).frame.width, 7)
})
test('admitted note facts retain no mutable caller descriptor byte or file-map aliases', async () => {
  const f = createTownmapNoteIconFixture(),
    content = await api.loadOriginalTownmapNoteIconContent(f.document, f.reader),
    identity = content.identity
  f.document.icons[0]!.frame.width = 1
  f.document.names.path = 'changed'
  for (const bytes of f.files.values()) bytes.fill(0)
  f.files.clear()
  assert.equal(content.identity, identity)
  assert.deepEqual(content.maximumFrameDimensions, { width: 7, height: 5 })
  assert.equal(content.icon(142).frame.width, 7)
  assert.equal(content.sources[0].path, 'source/TownmapNoteIcons/interface.mes')
})
test('every whole names ART and PNG hash remains independently required for notes', async () => {
  for (const field of ['names', 'source', 'image'] as const) {
    const f = createTownmapNoteIconFixture()
    if (field === 'names') f.document.names.sha256 = '0'.repeat(64)
    else f.document.icons[0]![field].sha256 = '0'.repeat(64)
    await assert.rejects(api.loadOriginalTownmapNoteIconContent(f.document, f.reader), /hash differs/)
  }
})
test('MES supplier association missing files and palette0 are mandatory with no icon fallback', async () => {
  const mismatch = createTownmapNoteIconFixture()
  mismatch.document.icons[0]!.source.sourceEntry = 'art/interface/other.art'
  await assert.rejects(api.loadOriginalTownmapNoteIconContent(mismatch.document, mismatch.reader), /MES row/)
  for (const field of ['source', 'image'] as const) {
    const f = createTownmapNoteIconFixture()
    f.files.delete(f.document.icons[7]![field].path)
    await assert.rejects(api.loadOriginalTownmapNoteIconContent(f.document, f.reader), /missing byte supplier/)
  }
  const f = createTownmapNoteIconFixture(),
    row = f.document.icons[0]!,
    raw = Buffer.from(f.rawArts.get(142)!)
  raw.writeUInt32LE(0, 12)
  raw.writeUInt32LE(1, 16)
  f.files.set(row.source.path, raw)
  row.source.sha256 = sha(raw)
  await assert.rejects(api.loadOriginalTownmapNoteIconContent(f.document, f.reader), /palette0/)
})
test('safe note URLs exact binary dimensions and bounded PNG metadata remain enforced', async () => {
  for (const name of [
    'Gfx/2D/TownmapNoteIcons/../escape.png',
    'Gfx/2D/TownmapNoteIcons/a.b/Sprite.png',
    'Gfx/2D/TownmapNoteIcons/x).png',
  ]) {
    const f = createTownmapNoteIconFixture()
    f.document.icons[0]!.image.path = name
    await assert.rejects(
      api.loadOriginalTownmapNoteIconContent(f.document, {
        async readBytes() {
          throw Error('unexpected read')
        },
      }),
      /PNG image/,
    )
  }
  const dimensions = createTownmapNoteIconFixture()
  dimensions.document.icons[0]!.frame.width = 1
  await assert.rejects(
    api.loadOriginalTownmapNoteIconContent(dimensions.document, dimensions.reader),
    /frame0 dimensions/,
  )
  const large = createTownmapNoteIconFixture()
  large.document.icons[0]!.image.width = 4097
  await assert.rejects(
    api.loadOriginalTownmapNoteIconContent(large.document, {
      async readBytes() {
        throw Error('unexpected read')
      },
    }),
    /bounded PNG/,
  )
})
test('dimension and icon lookup APIs reject forged cloned or nonscalar inputs', async () => {
  const f = createTownmapNoteIconFixture(),
    content = await api.loadOriginalTownmapNoteIconContent(f.document, f.reader)
  assert.throws(() => api.getOriginalTownmapNoteIconDimensions({ ...content }), /foreign/)
  assert.throws(
    () =>
      api.assertOriginalTownmapNoteIconContent({
        icon() {
          return null
        },
      }),
    /foreign/,
  )
  for (const value of [-1, NaN, 1.5, '142']) assert.throws(() => content.icon(value), /signed icon/)
})
