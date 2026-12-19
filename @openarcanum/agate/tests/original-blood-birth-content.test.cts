// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalBloodBirthFixture } =
  require('./fixtures/original-blood-births.cts') as import('./fixtures/original-blood-births.cts').OwnedOriginalBloodBirthFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export * from './server/authority/OriginalBloodBirthContent';export * from './server/authority/OriginalInventoryRecipePrototypes';export {default as Manager} from './shared/entity/Manager';export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-blood-content.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
test('blood catalog proves complete PRO projection and ART without granting Item or allocation roles', async () => {
  const f = originalBloodBirthFixture(api),
    c = await f.load()
  api.assertOriginalBloodBirthContent(c)
  api.assertOriginalBloodBirthTemplate(c.template, c)
  assert.equal(c.template.type, 'Scenery')
  assert.equal(c.template.basicPrototypeId, 4028)
  assert.equal(c.template.prototypeId, 4048)
  assert.equal(c.template.sourceRaw.Item, undefined)
  assert.equal(c.template.sourceRaw.Projectile, undefined)
  assert.deepEqual(c.template.sourceRaw.Base.location, [0, 0])
  assert.equal(Object.isFrozen(c.template.sourceRaw.Scenery), true)
  assert.throws(() => api.assertOriginalBloodBirthContent(structuredClone(c)), /genuine/)
  assert.throws(() => api.assertOriginalBloodBirthTemplate({ ...c.template }), /genuine/)
})
test('blood descriptor refuses bad IDs unsafe paths extra properties and aliased ART before reading bytes', async () => {
  for (const mutate of [
    (d: any) => (d.prototype.basicPrototypeId = 4048),
    (d: any) => (d.prototype.source.path = '../unsafe.pro'),
    (d: any) => (d.extra = true),
    (d: any) => d.visual.arts.push({ ...d.visual.arts[0] }),
  ]) {
    const f = originalBloodBirthFixture(api),
      d = structuredClone(f.descriptor)
    mutate(d)
    await assert.rejects(() => api.loadOriginalBloodBirthContent(d, f.reader), /descriptor|duplicate/)
  }
})
test('blood intake rejects changed source bytes runtime projection and JSON suppliers', async () => {
  const f = originalBloodBirthFixture(api)
  f.files.get(f.descriptor.prototype.source.path)![20] ^= 1
  await assert.rejects(() => f.load(), /source changed/)
  const g = originalBloodBirthFixture(api)
  await assert.rejects(
    () =>
      api.loadOriginalBloodBirthContent(g.descriptor, {
        ...g.reader,
        async readJson() {
          return {}
        },
      }),
    /JSON reader/,
  )
  const h = originalBloodBirthFixture(api)
  h.files.delete(h.descriptor.visual.arts[0]!.file.path)
  await assert.rejects(() => h.load(), /missing\/bounded/)
})
test('blood canonical normalization preserves the actual null LOCATION lineage and creates no world objects', async () => {
  const f = originalBloodBirthFixture(api),
    c = await f.load(),
    manager = new api.Manager({
      options: { headless: true },
      events: new EventEmitter(),
      assetLoader: {
        async loadJsonFile() {
          return structuredClone(f.runtime)
        },
      },
    })
  await manager.loadPrototype('4048', 'blood.json')
  const old = manager.prototypes.get('4048'),
    identity = manager.sourceDocumentIdentity(old),
    notifications: string[] = []
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => notifications.push('created'))
  const report = api.initializeOriginalBirthPrototypes(manager, { blood: c })
  assert.deepEqual(report.normalized, [4048])
  assert.deepEqual(report.installed, [])
  assert.equal(report.bloodContentIdentity, c.identity)
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(manager, manager.prototypes.get('4048')), identity)
  assert.equal(manager.entities.size, 0)
  assert.equal(notifications.length, 0)
  report.assertCurrent()
  api.assertOriginalBloodBirthPrototype(manager, c.template)
  const pools = Object.fromEntries(Object.entries(manager.poolStats()).map(([k, v]: [string, any]) => [k, v.used]))
  const a = manager.stageEntity('owned:blood', {
    ...structuredClone(c.template.sourceRaw),
    Base: { ...structuredClone(c.template.sourceRaw.Base), location: [12, 13] },
  })
  assert.equal(a.entity.base.type, 'Scenery')
  assert.equal(a.entity.item, undefined)
  assert.equal(a.entity.scenery.flags.has('NoAutoAnimate'), true)
  assert.equal(manager.entities.has('owned:blood'), false)
  a.dispose()
  assert.deepEqual(
    Object.fromEntries(Object.entries(manager.poolStats()).map(([k, v]: [string, any]) => [k, v.used])),
    pools,
  )
})
test('blood normalization rejects a changed serialized field and never replaces unrelated prototypes', async () => {
  const f = originalBloodBirthFixture(api),
    c = await f.load(),
    raw = structuredClone(f.runtime)
  raw.Scenery.respawnDelay = 3
  const manager = new api.Manager({
    options: { headless: true },
    events: new EventEmitter(),
    assetLoader: {
      async loadJsonFile() {
        return raw
      },
    },
  })
  await manager.loadPrototype('4048', 'changed.json')
  const registry = manager.prototypes
  assert.throws(() => api.initializeOriginalBirthPrototypes(manager, { blood: c }), /differ/)
  assert.equal(manager.prototypes === registry, true)
})

test('blood frame lookup retains Source identity and rejects unknown encoded frames', async () => {
  const f = originalBloodBirthFixture(api),
    c = await f.load(),
    a = api.readOriginalBloodArtFrame(c, 0x40000000)
  assert.equal(a.aid, 0x40000000)
  assert.equal(a.framesPerRotation, 1)
  assert.equal(a.visual.frame, 0)
  assert.equal(api.readOriginalBloodArtFrame(c, a.aid) === a, true)
  assert.throws(() => api.readOriginalBloodArtFrame(structuredClone(c), a.aid), /genuine/)
  assert.throws(() => api.readOriginalBloodArtFrame(c, 0x40004000), /frame|ART/)
  assert.throws(() => api.readOriginalBloodArtFrame(c, 0x40000001), /source|ART/)
})
