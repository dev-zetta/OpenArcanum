// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalProjectileBirthFixture } =
  require('./fixtures/original-projectile-births.cts') as import('./fixtures/original-projectile-births.cts').OwnedOriginalProjectileBirthFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export * from './server/authority/OriginalProjectileBirthContent';export * from './server/authority/OriginalInventoryRecipePrototypes';export {default as Manager} from './shared/entity/Manager';export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-content.ts',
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
test('projectile catalog proves complete PRO projection and ART without granting Item or allocation roles', async () => {
  const f = originalProjectileBirthFixture(api),
    c = await f.load()
  api.assertOriginalProjectileBirthContent(c)
  api.assertOriginalProjectileBirthTemplate(c.template, c)
  assert.equal(c.template.type, 'Projectile')
  assert.equal(c.template.basicPrototypeId, 5028)
  assert.equal(c.template.prototypeId, 5048)
  assert.equal(c.template.sourceRaw.Item, undefined)
  assert.equal(c.template.sourceRaw.Projectile.parentWeaponId, null)
  assert.deepEqual(c.template.sourceRaw.Base.location, [0, 0])
  assert.equal(Object.isFrozen(c.template.sourceRaw.Projectile), true)
  assert.throws(() => api.assertOriginalProjectileBirthContent(structuredClone(c)), /genuine/)
  assert.throws(() => api.assertOriginalProjectileBirthTemplate({ ...c.template }), /genuine/)
})
test('projectile descriptor refuses bad IDs unsafe paths extra properties and aliased ART before reading bytes', async () => {
  for (const mutate of [
    (d: any) => (d.prototype.basicPrototypeId = 5048),
    (d: any) => (d.prototype.source.path = '../unsafe.pro'),
    (d: any) => (d.extra = true),
    (d: any) => d.visual.arts.push({ ...d.visual.arts[0] }),
  ]) {
    const f = originalProjectileBirthFixture(api),
      d = structuredClone(f.descriptor)
    mutate(d)
    await assert.rejects(() => api.loadOriginalProjectileBirthContent(d, f.reader), /descriptor|duplicate/)
  }
})
test('projectile intake rejects changed source bytes runtime projection and JSON suppliers', async () => {
  const f = originalProjectileBirthFixture(api)
  f.files.get(f.descriptor.prototype.source.path)![20] ^= 1
  await assert.rejects(() => f.load(), /source changed/)
  const g = originalProjectileBirthFixture(api)
  await assert.rejects(
    () =>
      api.loadOriginalProjectileBirthContent(g.descriptor, {
        ...g.reader,
        async readJson() {
          return {}
        },
      }),
    /JSON reader/,
  )
  const h = originalProjectileBirthFixture(api)
  h.files.delete(h.descriptor.visual.arts[0]!.file.path)
  await assert.rejects(() => h.load(), /missing\/bounded/)
})
test('projectile canonical normalization preserves the actual null LOCATION lineage and creates no world objects', async () => {
  const f = originalProjectileBirthFixture(api),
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
  await manager.loadPrototype('5048', 'projectile.json')
  const old = manager.prototypes.get('5048'),
    identity = manager.sourceDocumentIdentity(old),
    notifications: string[] = []
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => notifications.push('created'))
  const report = api.initializeOriginalBirthPrototypes(manager, { projectiles: c })
  assert.deepEqual(report.normalized, [5048])
  assert.deepEqual(report.installed, [])
  assert.equal(report.projectileContentIdentity, c.identity)
  assert.equal(api.originalCanonicalPrototypeSourceDocumentIdentity(manager, manager.prototypes.get('5048')), identity)
  assert.equal(manager.entities.size, 0)
  assert.equal(notifications.length, 0)
  report.assertCurrent()
  api.assertOriginalProjectileBirthPrototype(manager, c.template)
  const pools = Object.fromEntries(Object.entries(manager.poolStats()).map(([k, v]: [string, any]) => [k, v.used]))
  const a = manager.stageEntity('owned:projectile', {
    ...structuredClone(c.template.sourceRaw),
    Base: { ...structuredClone(c.template.sourceRaw.Base), location: [12, 13] },
  })
  assert.equal(a.entity.base.type, 'Projectile')
  assert.equal(a.entity.item, undefined)
  assert.equal(a.entity.projectile.hitLoc, 0)
  assert.equal(manager.entities.has('owned:projectile'), false)
  a.dispose()
  assert.deepEqual(
    Object.fromEntries(Object.entries(manager.poolStats()).map(([k, v]: [string, any]) => [k, v.used])),
    pools,
  )
})
test('projectile normalization rejects a changed serialized field and never replaces unrelated prototypes', async () => {
  const f = originalProjectileBirthFixture(api),
    c = await f.load(),
    raw = structuredClone(f.runtime)
  raw.Projectile.hitLoc = 3
  const manager = new api.Manager({
    options: { headless: true },
    events: new EventEmitter(),
    assetLoader: {
      async loadJsonFile() {
        return raw
      },
    },
  })
  await manager.loadPrototype('5048', 'changed.json')
  const registry = manager.prototypes
  assert.throws(() => api.initializeOriginalBirthPrototypes(manager, { projectiles: c }), /differ/)
  assert.equal(manager.prototypes === registry, true)
})
