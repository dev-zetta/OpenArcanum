// SPDX-License-Identifier: GPL-3.0-or-later
// Owned kernel/bitmap/wire fixtures. Original-world acceptance is separate.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
const { ownedWrittenFixture } =
  require('./fixtures/written-reader.cts') as import('./fixtures/written-reader.cts').OwnedWrittenFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './shared/scripting/ScriptApi'",
          "export * from './shared/written/OriginalWrittenAssets'",
          "export * from './shared/written/WrittenImage'",
          "export * from './shared/written/WrittenPresentationEvent'",
          "export * from './client/ClientWrittenBitmap'",
          "export * from './server/authority/OriginalWrittenReading'",
          "export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
function imageFixture() {
  const f = ownedWrittenFixture(),
    image = f.art(668, 400, 1),
    file = 'owned/image.ART'
  f.files.set(file, image)
  const mes = Buffer.concat([f.files.get('owned/interface.mes')!, Buffer.from('\n{788}{ownedImage.ART}\n')])
  f.files.set('owned/interface.mes', mes)
  return {
    ...f,
    declaration: {
      ...f.declaration,
      version: 2,
      interfaceMes: { path: 'owned/interface.mes', sha256: f.hash(mes) },
      images: [{ id: 788, sourceEntry: 'art/interface/ownedImage.ART', path: file, sha256: f.hash(image) }],
    },
  }
}
function doc(kind: string, row: number) {
  return kind === 'image'
    ? { profile: 'original-written-image-v1', kind: 'image', imageId: row }
    : api.readOriginalWritten(new Map([[row, kind === 'book' ? '37l Owned book.' : '28l Owned plaque.']]), kind, row)
}
function fixture(handler: (ctx: any) => any, options: any = {}) {
  const effects: any[] = [],
    calls: any[] = [],
    player = { id: 'pc', type: 'Pc', mapId: 'Owned', location: [1, 1] },
    npc = { id: 'npc', type: 'Npc', mapId: 'Owned', location: [2, 1] },
    objects = new Map([
      ['pc', player],
      ['npc', npc],
    ])
  let engine: any
  const definition = api.defineScript({
    apiVersion: 1,
    id: 'owned:written',
    name: 'Owned written hooks',
    realm: 'server',
    entryPoints: { 0: handler },
  })
  const host = {
    getObject: (id: string) => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: (effect: any, recipientId: any) => effects.push({ effect, recipientId }),
    ...(options.noHost
      ? {}
      : {
          written: {
            prepare(kind: string, row: number, recipient: string | null, draft: any) {
              engine.assertDraft(draft)
              calls.push([kind, row, recipient])
              if (options.prepare) return options.prepare(kind, row, recipient, draft)
              if (recipient !== 'pc') return null
              return { type: 'written', targetId: 'pc', assetsIdentity: 'a'.repeat(64), document: doc(kind, row) }
            },
          },
        }),
    ...options.host,
  }
  engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-written-kernel',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    seed: 1,
  })
  return {
    engine,
    effects,
    calls,
    player,
    npc,
    run: () => engine.prepare({ scriptId: definition.id, attacheeId: 'npc', triggererId: 'pc', playerId: 'pc' }),
  }
}
test('legacy64/65/114 prepare private documents and publish in order only after commit', () => {
  const f = fixture(ctx => {
    ctx.game.actions.writtenUiStartBook(1000, ctx.triggerer)
    ctx.game.actions.writtenUiStartImage(788, ctx.triggerer)
    ctx.game.actions.startWrittenUi(1020, ctx.triggerer)
    return api.flow.skipDefault()
  })
  const tx = f.run()
  assert.deepEqual(f.calls, [
    ['book', 1000, 'pc'],
    ['image', 788, 'pc'],
    ['plaque', 1020, 'pc'],
  ])
  assert.deepEqual(f.effects, [])
  tx.commit()
  assert.deepEqual(f.effects, [])
  tx.flushEffects()
  assert.deepEqual(
    f.effects.map(v => [v.effect.document.kind, v.recipientId]),
    [
      ['book', 'pc'],
      ['image', 'pc'],
      ['plaque', 'pc'],
    ],
  )
  f.engine.dispose()
})
test('named APIs retain the legacy operations and null/noncontrolled targets never broadcast', () => {
  const f = fixture(ctx => {
    ctx.game.showBook(null, 1000)
    ctx.game.showImage(ctx.attachee, 788)
    ctx.game.showPlaque(ctx.triggerer, 1020)
    return api.flow.runDefault()
  })
  const tx = f.run()
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.calls, [
    ['book', 1000, null],
    ['image', 788, 'npc'],
    ['plaque', 1020, 'pc'],
  ])
  assert.equal(f.effects.length, 1)
  assert.equal(f.effects[0].recipientId, 'pc')
  f.engine.dispose()
})
test('a later script fault rolls back shared state and discards earlier written effects', () => {
  const f = fixture(ctx => {
    ctx.shared.variable(7).value = 99
    ctx.game.showBook(ctx.triggerer, 1000)
    throw Error('owned late fault')
  })
  const before = f.engine.snapshot()
  assert.throws(() => f.run(), /owned late fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  f.engine.dispose()
})
test('missing, asynchronous or wrong-recipient/mode hosts fault with original operation identity', () => {
  const cases = [
    { noHost: true },
    { prepare: () => Promise.resolve(null) },
    {
      prepare: () => ({
        type: 'written',
        targetId: 'npc',
        assetsIdentity: 'a'.repeat(64),
        document: doc('book', 1000),
      }),
    },
    {
      prepare: () => ({
        type: 'written',
        targetId: 'pc',
        assetsIdentity: 'a'.repeat(64),
        document: doc('plaque', 1000),
      }),
    },
  ]
  for (const config of cases) {
    const f = fixture(ctx => {
        ctx.at(12, 'writtenUiStartBook', 64)
        ctx.shared.variable(7).value = 9
        ctx.game.showBook(ctx.triggerer, 1000)
        return api.flow.runDefault()
      }, config),
      before = f.engine.snapshot()
    assert.throws(
      () => f.run(),
      (e: any) => e.source?.operation === 'writtenUiStartBook' && e.source?.opcode === 64 && e.source?.line === 12,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    f.engine.dispose()
  }
})
test('numeric errors are detected before resolving the FIRST recipient', () => {
  for (const name of ['writtenUiStartBook', 'writtenUiStartImage', 'startWrittenUi']) {
    const f = fixture(
      ctx => {
        ctx.game.actions[name]('not a number', { kind: 'selection', selector: 999, quantifier: 'every' })
        return api.flow.runDefault()
      },
      {
        host: {
          select() {
            assert.fail('recipient must not be selected before numeric validation')
          },
        },
      },
    )
    assert.throws(() => f.run(), /number|numeric|operand/i)
    assert.deepEqual(f.calls, [])
    f.engine.dispose()
  }
})
test('version2 image sources bind interface MES, hashes and independent immutable bitmap presentation', async () => {
  const f = imageFixture(),
    assets = await api.loadOriginalWrittenAssets(f.declaration, f.reader),
    document = api.readWrittenPresentationDocument(doc('image', 788))
  const pages = api.prepareWrittenPages(assets, document)
  assert.equal(pages.count, 1)
  assert.equal(pages.document.kind, 'image')
  const first = pages.spread(0)
  assert.equal(first.bitmap.width, 668)
  assert.equal(first.bitmap.height, 400)
  assert.equal(first.text, 'Illustration')
  assert.deepEqual(Array.from(first.bitmap.pixels.subarray(0, 4)), [221, 187, 136, 255])
  first.bitmap.pixels.fill(0)
  assert.equal(pages.spread(0).bitmap.pixels[3], 255)
  assert.throws(() => pages.spread(1))
  assets.dispose()
  assert.throws(() => pages.spread(0), /disposed/)
  const ordinary = ownedWrittenFixture(),
    v1 = await api.loadOriginalWrittenAssets(ordinary.declaration, ordinary.reader)
  assert.deepEqual(v1.images, [])
  assert.throws(() => v1.validateDocument(document), /image/)
  assert.notEqual(v1.identity, assets.identity)
  v1.dispose()
})
test('image intake captures all source refs before await and rejects undeclared or confused bitmaps', async () => {
  const f = imageFixture(),
    assets = await api.loadOriginalWrittenAssets(f.declaration, {
      async readBytes(p: string) {
        f.declaration.images[0]!.path = 'changed'
        return f.reader.readBytes(p)
      },
    })
  assert.equal(assets.images[0].path, 'owned/image.ART')
  assets.dispose()
  for (const change of [
    (v: any) => (v.images[0].id = 477),
    (v: any) => (v.images[0].sha256 = '0'.repeat(64)),
    (v: any) => (v.images[0].sourceEntry = 'art/interface/wrong.ART'),
    (v: any) => (v.version = 1),
  ]) {
    const f = imageFixture()
    change(f.declaration)
    await assert.rejects(api.loadOriginalWrittenAssets(f.declaration, f.reader))
  }
  for (const value of [
    { ...doc('image', 788), url: 'https://invalid.example' },
    { ...doc('image', 788), imageId: -1 },
    { ...doc('image', 788), imageId: 8192 },
  ])
    assert.throws(() => api.readWrittenPresentationDocument(value))
})
test('private written envelopes are detached and validate exact mode, map, protocol and typed data', () => {
  const event = {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    epoch: 1,
    sequence: 1,
    revision: 4,
    type: 'written',
    targetId: 'pc',
    mapId: 'Owned',
    mapEpoch: 1,
    assetsIdentity: 'a'.repeat(64),
    document: doc('book', 1000),
  }
  const detached = api.readAuthorityPresentation(event)
  assert.ok(Object.isFrozen(detached))
  assert.ok(Object.isFrozen(detached.document))
  assert.equal(detached.document.kind, 'book')
  const image = api.readAuthorityPresentation({ ...event, document: doc('image', 788) })
  assert.equal(image.document.imageId, 788)
  for (const change of [
    (v: any) => v.version--,
    (v: any) => (v.mapEpoch = 0),
    (v: any) => (v.assetsIdentity = 'bad'),
    (v: any) => (v.url = 'bad'),
    (v: any) => (v.document = { ...doc('image', 788), sourceEntry: 'outside' }),
  ]) {
    const value = structuredClone(event)
    change(value)
    assert.throws(() => api.readAuthorityPresentation(value), /Invalid authoritative/)
  }
  let getters = 0
  const value = { ...event }
  Object.defineProperty(value, 'document', {
    enumerable: true,
    get() {
      getters++
      return event.document
    },
  })
  assert.throws(() => api.readAuthorityPresentation(value))
  assert.throws(() =>
    api.readAuthorityPresentation(
      new Proxy(event, {
        ownKeys() {
          getters++
          return []
        },
      }),
    ),
  )
  assert.equal(getters, 0)
  assert.deepEqual(
    api.readAuthorityPresentation({
      version: api.AUTHORITY_PROTOCOL_VERSION,
      epoch: 1,
      sequence: 2,
      revision: 4,
      type: 'message',
      text: 'Owned message',
    }),
    {
      version: api.AUTHORITY_PROTOCOL_VERSION,
      epoch: 1,
      sequence: 2,
      revision: 4,
      type: 'message',
      text: 'Owned message',
    },
  )
})

test('written presentation budget faults before any gameplay or presentation publication', () => {
  const f = fixture(ctx => {
      ctx.shared.variable(7).value++
      for (let n = 0; n < 65; n++) ctx.game.showBook(ctx.triggerer, 1000)
      return api.flow.runDefault()
    }),
    before = f.engine.snapshot()
  assert.throws(() => f.run(), /Too many written/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  f.engine.dispose()
})
