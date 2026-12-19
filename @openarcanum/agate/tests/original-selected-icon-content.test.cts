// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { createSelectedIconFixture } =
  require('./fixtures/original-selected-icons.cts') as import('./fixtures/original-selected-icons.cts').OriginalSelectedIconFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalSelectedIconContent';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-selected-icons.ts',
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
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
test('exact whole names and raw ART produce a frozen safe asset/crop without placeholder fallback', async () => {
  const f = createSelectedIconFixture([435, 436, 437, 786, 832]),
    content = await api.loadOriginalSelectedIconContent(f.document, f.reader)
  api.assertOriginalSelectedIconContent(content)
  assert.deepEqual(content.icon(436), {
    index: 436,
    assetPath: 'asset://Gfx/2D/SelectedIcons/436/Sprite.png',
    imageWidth: 2,
    imageHeight: 5,
    frame: { x: 0, y: 4, width: 2, height: 1 },
  })
  assert.equal(content.icon(839), null)
  assert.equal(Object.isFrozen(content.icon(436)), true)
  assert.equal(Object.isFrozen(content.icon(436).frame), true)
  assert.equal(content.sources.length, 6)
})
test('source text, descriptor and original byte mutation cannot alter an admitted icon', async () => {
  const f = createSelectedIconFixture([436]),
    content = await api.loadOriginalSelectedIconContent(f.document, f.reader),
    identity = content.identity
  f.document.icons[0]!.frame.y = 0
  f.document.icons[0]!.image.path = 'changed.png'
  for (const bytes of f.files.values()) bytes.fill(0)
  f.files.clear()
  assert.equal(content.identity, identity)
  assert.equal(content.icon(436).frame.y, 4)
  assert.equal(content.sources[1].sha256.length, 64)
})
test('MES must select the same case-insensitive explicit interface supplier', async () => {
  const f = createSelectedIconFixture([436])
  f.document.icons[0]!.source.sourceEntry = 'owned/ART/INTERFACE/owned436.art'
  assert.equal((await api.loadOriginalSelectedIconContent(f.document, f.reader)).icon(436).index, 436)
  f.document.icons[0]!.source.sourceEntry = 'art/interface/another.art'
  await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /MES row/)
  const g = createSelectedIconFixture([436])
  g.document.names.sourceEntry = 'mes/interface.mes'
  await assert.rejects(api.loadOriginalSelectedIconContent(g.document, g.reader), /MES source entry/)
})
test('missing names, raw ART or PNG reject rather than substituting another image', async () => {
  for (const target of ['names', 'source', 'image'] as const) {
    const f = createSelectedIconFixture([436]),
      filename = target === 'names' ? f.document.names.path : f.document.icons[0]![target].path
    f.files.delete(filename)
    await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /missing byte supplier/)
  }
  const f = createSelectedIconFixture([436]),
    raw = Buffer.from('{435}{Owned436.ART}')
  f.files.set(f.document.names.path, raw)
  f.document.names.sha256 = sha(raw)
  await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /MES row/)
})
test('each whole supplier and PNG hash is independently required', async () => {
  for (const target of ['names', 'source', 'image'] as const) {
    const f = createSelectedIconFixture([436])
    if (target === 'names') f.document.names.sha256 = '0'.repeat(64)
    else f.document.icons[0]![target].sha256 = '0'.repeat(64)
    await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /hash differs/)
  }
})
test('native palette0 and exact binary frame0 size are mandatory', async () => {
  const absent = createSelectedIconFixture([436]),
    row = absent.document.icons[0]!,
    raw = Buffer.from(absent.rawArts.get(436)!)
  raw.writeUInt32LE(0, 12)
  raw.writeUInt32LE(1, 16)
  absent.files.set(row.source.path, raw)
  row.source.sha256 = sha(raw)
  await assert.rejects(api.loadOriginalSelectedIconContent(absent.document, absent.reader), /palette0/)
  const mismatch = createSelectedIconFixture([436])
  mismatch.document.icons[0]!.frame.width = 1
  await assert.rejects(api.loadOriginalSelectedIconContent(mismatch.document, mismatch.reader), /frame0 dimensions/)
})
test('PNG signature, IHDR dimensions and indexed palette format are checked against descriptor', async () => {
  for (const change of [
    (bytes: Buffer) => {
      bytes[0] = 0
    },
    (bytes: Buffer) => {
      bytes.writeUInt32BE(3, 16)
    },
    (bytes: Buffer) => {
      bytes[25] = 6
    },
  ]) {
    const f = createSelectedIconFixture([436]),
      row = f.document.icons[0]!,
      raw = Buffer.from(f.files.get(row.image.path)!)
    change(raw)
    f.files.set(row.image.path, raw)
    row.image.sha256 = sha(raw)
    await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /PNG/)
  }
})
test('CSS URL syntax, traversal and out-of-image crop data are rejected before source reads', async () => {
  for (const path of [
    'Gfx/2D/SelectedIcons/a b.png',
    'Gfx/2D/SelectedIcons/a\".png',
    'Gfx/2D/SelectedIcons/a).png',
    'Gfx/2D/SelectedIcons/../bad.png',
    'Gfx/2D/SelectedIcons/a.b/Sprite.png',
  ]) {
    const f = createSelectedIconFixture([436])
    f.document.icons[0]!.image.path = path
    await assert.rejects(
      api.loadOriginalSelectedIconContent(f.document, {
        async readBytes() {
          throw Error('unexpected read')
        },
      }),
      /PNG image/,
    )
  }
  const f = createSelectedIconFixture([436])
  f.document.icons[0]!.frame.y = 5
  await assert.rejects(api.loadOriginalSelectedIconContent(f.document, f.reader), /frame crop/)
})
test('unsupported indices, duplicate rows, aliased paths and accessor arrays cannot mint content', async () => {
  const index = createSelectedIconFixture([436])
  index.document.icons[0]!.index = 432
  await assert.rejects(api.loadOriginalSelectedIconContent(index.document, index.reader), /noncritter icon/)
  const duplicate = createSelectedIconFixture([436])
  duplicate.document.icons.push(duplicate.document.icons[0]!)
  await assert.rejects(api.loadOriginalSelectedIconContent(duplicate.document, duplicate.reader), /duplicate icon/)
  const alias = createSelectedIconFixture([435, 436])
  alias.document.icons[1]!.image.path = alias.document.icons[0]!.image.path
  await assert.rejects(api.loadOriginalSelectedIconContent(alias.document, alias.reader), /aliased/)
  const accessor = createSelectedIconFixture([436])
  let reads = 0
  Object.defineProperty(accessor.document.icons, '0', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  await assert.rejects(api.loadOriginalSelectedIconContent(accessor.document, accessor.reader), /own icon data/)
  assert.equal(reads, 0)
})
test('name traversal, descriptor forgeries and non-scalar icon lookups fail explicitly', async () => {
  for (const value of ['../outside.ART', '/absolute.art', 'a b.ART', 'a(1).ART', 'wrong.png'])
    assert.throws(() => api.originalSelectedIconSourceEntry(value), /unsafe/)
  assert.equal(api.originalSelectedIconSourceEntry('Nested\\Owned.ART'), 'art/interface/Nested/Owned.ART')
  assert.throws(
    () =>
      api.assertOriginalSelectedIconContent({
        icon() {
          return null
        },
      }),
    /foreign/,
  )
  const f = createSelectedIconFixture([436]),
    content = await api.loadOriginalSelectedIconContent(f.document, f.reader)
  for (const value of [-1, NaN, 1.5, '436']) assert.throws(() => content.icon(value), /signed icon/)
})
test('supplier byte and image-dimension limits are checked before decode or image allocation', async () => {
  const large = createSelectedIconFixture([436]),
    row = large.document.icons[0]!
  large.files.set(row.source.path, Buffer.alloc(64 * 1024 * 1024 + 1))
  await assert.rejects(api.loadOriginalSelectedIconContent(large.document, large.reader), /byte budget/)
  const dimensions = createSelectedIconFixture([436])
  dimensions.document.icons[0]!.image.width = 4097
  await assert.rejects(
    api.loadOriginalSelectedIconContent(dimensions.document, {
      async readBytes() {
        throw Error('unexpected read')
      },
    }),
    /bounded PNG/,
  )
  const wide = createSelectedIconFixture([436])
  wide.files.set(wide.document.icons[0]!.source.path, new Uint16Array(2048) as any)
  await assert.rejects(api.loadOriginalSelectedIconContent(wide.document, wide.reader), /byte supplier/)
})
test('shared Interface intake preserves selected public identity shape subset admission and index strictness', async () => {
  const f = createSelectedIconFixture([435]),
    content = await api.loadOriginalSelectedIconContent(f.document, f.reader)
  const expected = sha(
    Buffer.from(
      JSON.stringify({ profile: 'native-selected-icons-v1', names: f.document.names, icons: f.document.icons }),
    ),
  )
  assert.equal(content.identity, expected)
  assert.deepEqual(Object.keys(content), ['identity', 'sources', 'icon'])
  assert.equal(content.icon(435).assetPath, 'asset://Gfx/2D/SelectedIcons/435/Sprite.png')
  const wrong = createSelectedIconFixture([435])
  wrong.document.icons[0]!.index = 142
  await assert.rejects(api.loadOriginalSelectedIconContent(wrong.document, wrong.reader), /noncritter icon/)
})
