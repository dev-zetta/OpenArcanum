// SPDX-License-Identifier: GPL-3.0-or-later
// Actual server bootstrap and quiescent transaction over owned PRO/ART/terrain.
// Retail Source-world/rendered playback is a separate acceptance check.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityServerContainerBirthFixture } =
  require('./fixtures/authority-server-container-births.cts') as import('./fixtures/authority-server-container-births.cts').OwnedAuthorityServerContainerBirthFixtures
const { originalBloodBirthFixture } =
  require('./fixtures/original-blood-births.cts') as import('./fixtures/original-blood-births.cts').OwnedOriginalBloodBirthFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';export * from './server/authority/AuthorityBloodBirths';export * from './server/authority/AuthorityRuntimeReferences';export * from './server/authority/AuthorityReferenceUniverse';export * from './server/authority/AuthorityItemTransactions';export * from './server/authority/OriginalBloodBirthContent';export * from './server/authority/OriginalContainerBirthContent';export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';export {default as Manager} from './shared/entity/Manager';export * from '@openarcanum/original-formats/maps/OriginalEntityProjection';export * from '@openarcanum/original-formats/art/OriginalVisualArt';export * from '@openarcanum/original-formats/art/BinaryArt';export * from '@openarcanum/original-formats/mes/OriginalMes';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-server-blood.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
async function fixture(t: import('node:test').TestContext) {
  const f = await authorityServerContainerBirthFixture(api, t),
    source = originalBloodBirthFixture(api),
    descriptor = structuredClone(source.descriptor),
    prefix = 'source/OwnedBlood/'
  const relocate = (v: any): void => {
    if (v && typeof v === 'object')
      for (const [key, value] of Object.entries(v)) {
        if (key === 'path' && typeof value === 'string' && source.files.has(value)) v[key] = prefix + value
        else relocate(value)
      }
  }
  relocate(descriptor)
  for (const [name, bytes] of source.files) {
    const filename = path.join(f.directory, prefix + name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  await fs.writeFile(path.join(f.directory, 'rules/OriginalBloodBirths.json'), JSON.stringify(descriptor))
  return { ...f, source, descriptor }
}
const pools = (s: any) =>
  Object.fromEntries(Object.entries(s.world.entityManager.poolStats()).map(([k, v]: [string, any]) => [k, v.used]))
const samePools = (a: Record<string, number>, b: Record<string, number>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => (a[k] ?? 0) === (b[k] ?? 0))
test('actual server loads and normalizes blood before initial allocation capture and binds its real world services', async t => {
  const f = await fixture(t),
    s = f.create()
  await s.loadWorld()
  const m = s.world.entityManager,
    blood = s.bloodBirths
  assert.ok(blood)
  blood.assertBindings(m, s.scripts.engine, s.ownership)
  assert.equal(s.inventoryRecipePrototypes.installed.includes(4048), true)
  assert.equal(m.prototypes.get('4048').base.type, 'Scenery')
  assert.equal(m.prototypes.get('4048').item, undefined)
  assert.equal(blood.counts().committed, 0)
  assert.equal(blood.counts().pending, 0)
  assert.equal(s.inventoryRecipePrototypes.bloodContentIdentity, s.bloodBirthContent.identity)
  const universe = s.captureReferenceUniverse()
  api.readAuthorityReferenceUniverse(universe, m, m.entities)
  universe.dispose()
  await s.stop()
  assert.equal(s.bloodBirths, null)
  assert.equal(s.bloodBirthContent, null)
  assert.throws(() => blood.counts(), /disposed/)
  assert.equal(m.entities.size, 0)
})
test('actual server finalizer publishes quiescent blood allocation offset and reserved reference together', async t => {
  const f = await fixture(t),
    s = f.create()
  await s.loadWorld()
  const m = s.world.entityManager,
    registry = m.entities,
    events: string[] = []
  m.messenger.listenTo(api.Manager.ENTITY_CREATED, () => events.push('created'))
  let id = '',
    reading: any
  const tx = s.scripts.engine.prepareHostDraft((d: any) => {
    id = api.createAuthorityBloodBirth(s.bloodBirths, 4028, f.mapId, [6, 10], d)
    api.setAuthorityPendingBloodOffset(s.bloodBirths, id, [3, -4], d)
    const token = api.reserveAuthorityPendingBloodReference(s.liveReferences, s.bloodBirths, id, d)
    reading = api.readAuthorityPendingBloodReference(s.liveReferences, token, d)
    assert.equal(m.entities.has(id), false)
    assert.equal(s.liveReferences.resolve(reading.row.handle), null)
  })
  assert.equal(m.entities === registry, true)
  assert.equal(events.length, 0)
  assert.equal(s.getSnapshot().nativeBlood.objects.length, 0)
  tx.commit()
  const e = m.entities.get(id)
  assert.equal(e.base.type, 'Scenery')
  assert.deepEqual([e.base.location.x, e.base.location.y], [6, 10])
  assert.deepEqual([e.base.offset.x, e.base.offset.y], [3, -4])
  assert.equal(e.projectile, undefined)
  assert.equal(e.item, undefined)
  assert.equal(s.liveReferences.resolve(reading.row.handle).entity === e, true)
  assert.equal(s.ownership.itemView(id), null)
  assert.equal(s.liveReferences.lookupCurrent(Buffer.from(reading.row.rawObjectId, 'hex'), f.mapId).executable, true)
  assert.equal(events.length, 0)
  tx.flushEffects()
  assert.equal(events.length, 1)
  const publicView = s.getSnapshot().nativeBlood
  assert.equal(publicView.templates.length, 1)
  assert.equal(publicView.objects.length, 1)
  assert.equal(publicView.objects[0].id, id)
  assert.equal(publicView.objects[0].state, 'visible')
  assert.deepEqual(publicView.objects[0].offset, [3, -4])
  assert.equal(publicView.templates[0].document.Scenery.flags.join(','), 'NoAutoAnimate,UnderAll')
  for (const key of ['Spell', 'Item', 'Critter', 'scripts'])
    assert.equal(Object.hasOwn(publicView.templates[0].document, key), false)
})
test('failure after actual blood world apply restores references registry pools RNG and notifications', async t => {
  const f = await fixture(t),
    s = f.create()
  await s.loadWorld()
  const m = s.world.entityManager,
    registry = m.entities,
    refs = s.liveReferences.snapshot(),
    used = pools(s),
    rng = s.scripts.engine.snapshot(),
    original = s.prepareReferenceWorldCommit
  let applied = false,
    events = 0
  m.messenger.listenTo(api.Manager.ENTITY_CREATED, () => events++)
  s.prepareReferenceWorldCommit = function (...args: any[]) {
    const work = Reflect.apply(
      original,
      this,
      args,
    ) as import('../dist-types/server/authority/AuthoritySpatialOperations').PreparedAuthoritySpatialMoves
    return {
      ...work,
      apply() {
        work.apply()
        applied = true
        throw Error('owned late blood world fault')
      },
    }
  }
  const tx = s.scripts.engine.prepareHostDraft((d: any) => {
    const id = api.createAuthorityBloodBirth(s.bloodBirths, 4028, f.mapId, [6, 10], d)
    api.reserveAuthorityPendingBloodReference(s.liveReferences, s.bloodBirths, id, d)
    d.random(1, 100)
  })
  assert.throws(() => tx.commit(), /owned late blood world fault/)
  assert.equal(applied, true)
  assert.equal(m.entities === registry, true)
  assert.deepEqual(s.liveReferences.snapshot(), refs)
  assert.equal(samePools(pools(s), used), true)
  assert.deepEqual(s.scripts.engine.snapshot(), rng)
  assert.equal(events, 0)
  assert.equal(s.bloodBirths.counts().pending, 0)
  assert.equal(s.bloodBirths.counts().committed, 0)
  assert.equal(s.getSnapshot().nativeBlood.objects.length, 0)
})
test('blood catalog changes actual content identity and absence keeps its service disabled', async t => {
  const f = await fixture(t),
    g = await fixture(t)
  await fs.rm(path.join(g.directory, 'rules/OriginalBloodBirths.json'))
  const a = f.create(),
    b = g.create()
  await a.loadWorld()
  await b.loadWorld()
  assert.equal(b.bloodBirths, null)
  assert.equal(b.world.entityManager.prototypes.has('4048'), false)
  assert.notEqual(a.contentIdentity, b.contentIdentity)
  assert.equal(b.getSnapshot().nativeBlood, undefined)
})
test('actual checkpoint service refuses unserialized blood instead of saving or restoring a partial world', async t => {
  const f = await fixture(t),
    s = f.create()
  await s.loadWorld()
  const saved = s.createCheckpoint(),
    tx = s.scripts.engine.prepareHostDraft((d: any) => {
      api.createAuthorityBloodBirth(s.bloodBirths, 4028, f.mapId, [6, 10], d)
    })
  tx.commit()
  tx.flushEffects()
  assert.throws(() => s.createCheckpoint(), /blood state.*serialization/)
  assert.throws(() => s.validateCheckpoint(saved), /blood state.*serialization/)
})
test('blood snapshots use the defining owner route and reject fields changed outside the authoritative transaction', async t => {
  const f = await fixture(t),
    s = f.create()
  await s.loadWorld()
  let id = ''
  const tx = s.scripts.engine.prepareHostDraft((d: any) => {
    id = api.createAuthorityBloodBirth(s.bloodBirths, 4028, f.mapId, [6, 10], d)
  })
  tx.commit()
  tx.flushEffects()
  const e = s.world.entityManager.entities.get(id)
  s.bloodBirths.publicObjects = () => {
    throw Error('shadowed owner reader')
  }
  const view = s.getSnapshot().nativeBlood
  assert.equal(view.objects[0].id, id)
  assert.equal(Object.hasOwn(view.templates[0].document.Base, 'health'), false)
  const current = e.visual.classes.current,
    frame = current.frame
  current.frame = 3
  assert.throws(() => s.getSnapshot(), /blood fields differ/)
  current.frame = frame
  assert.equal(s.getSnapshot().nativeBlood.objects.length, 1)
})
export type {}
