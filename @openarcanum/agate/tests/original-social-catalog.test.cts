// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native source records and MES rows; no retail payloads.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../dist-types/server/dialogue/OriginalSocialCatalog'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let objects: typeof Objects, converter: typeof Converter, runtime: typeof Runtime
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  // Reader and assertion share one module instance and its private capture set.
  const bundle = await build({
    stdin: {
      contents: [
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-social-catalog.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0]!.text, compiled.filename)
  ;({ objects, converter, runtime } = compiled.exports)
})
const fixture = () =>
  (
    require('./fixtures/original-merchant.cts') as {
      originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
    }
  ).originalMerchantFixture({ objects, converter, runtime })
test('a complete byte and world validated social read receives an immutable private capture brand', () => {
  const owned = fixture(),
    f = owned.prepared()
  runtime.assertOriginalSocialCatalog(f.catalog)
  for (const value of [
    f.catalog,
    f.catalog.registry,
    f.catalog.actors,
    f.catalog.actors[0]!,
    f.catalog.actors[0]!.fields,
    f.catalog.actors[0]!.schema,
    f.catalog.aiPackets.rows,
    f.catalog.effectRules.rows,
  ])
    assert.equal(Object.isFrozen(value), true)
  assert.equal(runtime.originalSocialActor(f.catalog, owned.npcPath).prototype, 17139)
  const reread = runtime.readOriginalSocialCatalog(f.output.bytes, f.output.descriptor, [...f.world].reverse())
  runtime.assertOriginalSocialCatalog(reread)
  assert.equal(reread === f.catalog, false, 'each completed read captures a distinct immutable catalogue')
  assert.deepEqual(
    reread.actors.map(row => [row.sourcePath, row.mapId, row.prototype]),
    f.catalog.actors.map(row => [row.sourcePath, row.mapId, row.prototype]),
  )
})
test('serialized copies and fabricated social catalogues cannot borrow a completed read brand', () => {
  const f = fixture().prepared()
  const unbranded = [
    structuredClone(f.catalog),
    JSON.parse(Buffer.from(f.output.bytes).toString('utf8')),
    { ...f.catalog },
    Object.freeze({ ...f.catalog }),
    Object.create(f.catalog),
    f.output.descriptor,
    {},
    null,
    undefined,
  ]
  for (const value of unbranded)
    assert.throws(() => runtime.assertOriginalSocialCatalog(value), /Uncaptured original social catalog/)
  runtime.assertOriginalSocialCatalog(f.catalog)
})
test('catalogue bytes and loaded world must pass the reader before a source read can be captured', () => {
  const f = fixture().prepared(),
    changed = Buffer.from(f.output.bytes)
  changed[0] = changed[0]! ^ 1
  assert.throws(() => runtime.readOriginalSocialCatalog(changed, f.output.descriptor, f.world), /Catalog bytes differ/)
  const otherWorld = f.world.map((row, index) => (index === 0 ? { ...row, mapId: 'Other' } : row))
  assert.throws(
    () => runtime.readOriginalSocialCatalog(f.output.bytes, f.output.descriptor, otherWorld),
    /Loaded object differs/,
  )
  assert.throws(
    () => runtime.assertOriginalSocialCatalog(JSON.parse(Buffer.from(f.output.bytes).toString('utf8'))),
    /Uncaptured original social catalog/,
  )
  runtime.assertOriginalSocialCatalog(f.catalog)
})
