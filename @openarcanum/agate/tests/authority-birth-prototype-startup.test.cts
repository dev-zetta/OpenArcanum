// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Server bootstrap over owned PRO/ART/terrain suppliers. The initial
// Container deliberately uses a converted canonical PRO with reviewed native
// null omissions, rather than substituting a reference-universe test double.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityServerContainerBirthFixture } =
  require('./fixtures/authority-server-container-births.cts') as import('./fixtures/authority-server-container-births.cts').OwnedAuthorityServerContainerBirthFixtures
let api: any

before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {loadOriginalContainerBirthContent} from './server/authority/OriginalContainerBirthContent';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export {captureAuthorityReferenceUniverse,readAuthorityReferenceUniverse} from './server/authority/AuthorityReferenceUniverse';
    export {default as Prototype} from './shared/entity/Prototype';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-birth-prototype-startup.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

async function fixture(t: import('node:test').TestContext, options: { badTerrain?: boolean } = {}) {
  const f = await authorityServerContainerBirthFixture(api, t),
    catalog = await f.source.load(),
    raw = structuredClone(catalog.template.sourceRaw)
  delete raw.Base.location
  delete raw.Container.inventory
  const prototypePath = path.join(f.directory, 'Prototypes/Container/3043.json'),
    sourcePath = `${f.mapId}/Sector/0/0/Container/owned-initial-native-null-pile.json`
  await fs.mkdir(path.dirname(prototypePath), { recursive: true })
  await fs.writeFile(prototypePath, JSON.stringify(raw))
  const filename = path.join(f.directory, sourcePath)
  await fs.mkdir(path.dirname(filename), { recursive: true })
  await fs.writeFile(
    filename,
    JSON.stringify({
      Base: { prototype: 3043, location: [8, 10], offset: [0, 0] },
      Container: { inventory: [], inventoryIndex: 0 },
    }),
  )
  if (options.badTerrain)
    await fs.writeFile(
      path.join(f.directory, 'rules/OriginalItemBirthTerrain.json'),
      JSON.stringify({ format: 'owned-invalid-terrain' }),
    )
  return { ...f, catalog, raw, sourcePath }
}
function initialContainer(server: any, sourcePath: string): any {
  const rows = [...server.world.entityManager.entities.values()].filter(
    (entity: any) => entity.sourcePath === sourcePath,
  )
  assert.equal(rows.length, 1, 'one genuine initial allocation has the declared source path')
  return rows[0]
}

test('actual startup normalizes native-null canonical fields before initial instances and reference captures', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  const manager = server.world.entityManager,
    canonical = manager.prototypes.get('3043'),
    entity = initialContainer(server, f.sourcePath)
  assert.deepEqual(server.inventoryRecipePrototypes.normalized, [3043])
  assert.equal(Object.hasOwn(f.raw.Base, 'location'), false)
  assert.equal(Object.hasOwn(f.raw.Container, 'inventory'), false)
  assert.deepEqual([canonical.base.location.x, canonical.base.location.y], [0, 0])
  assert.deepEqual(canonical.container.inventory, [])
  assert.equal(
    Reflect.get(entity.base, '_prototype') === canonical.base,
    true,
    'Base borrows the final canonical component from its first allocation',
  )
  assert.equal(
    Reflect.get(entity.container, '_prototype') === canonical.container,
    true,
    'Container never keeps a retired pre-normalization alias',
  )
  assert.equal(Reflect.get(entity.visual, '_prototype') === canonical.visual, true)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], [8, 10])
  assert.deepEqual(entity.container.inventory, [])
  const handle = server.liveReferences.handleFor(entity)
  assert.equal(handle !== null, true)
  assert.equal(server.liveReferences.resolve(handle).entity === entity, true)
  const universe = server.captureReferenceUniverse()
  try {
    const rows = api.readAuthorityReferenceUniverse(universe, manager, manager.entities),
      selected = rows.filter((row: any) => row.entity === entity)
    assert.equal(selected.length, 1)
    assert.equal(selected[0].lineage.kind, 'initial-modern')
    selected[0].assertCurrent()
  } finally {
    universe.dispose()
  }
  const transaction = f.birth(server)
  f.publish(server, transaction)
  const born = manager.entities.get('authority:container:1'),
    bornHandle = server.liveReferences.handleFor(born)
  assert.equal(born !== undefined && born !== entity, true)
  assert.equal(Reflect.get(born.base, '_prototype') === canonical.base, true)
  assert.equal(server.liveReferences.resolve(bornHandle).entity === born, true)
  assert.equal(
    server.inventoryRecipePrototypes.normalized.length,
    1,
    'birth does not replace a captured canonical template again',
  )
})

test('a later equal-content canonical replacement still revokes the actual startup reference universe', async t => {
  const f = await fixture(t),
    server = f.create()
  await server.loadWorld()
  const manager = server.world.entityManager,
    canonical = manager.prototypes.get('3043'),
    entity = initialContainer(server, f.sourcePath),
    universe = server.captureReferenceUniverse(),
    member = api
      .readAuthorityReferenceUniverse(universe, manager, manager.entities)
      .find((row: any) => row.entity === entity),
    replacement = new api.Prototype(manager)
  replacement.loadComponents(structuredClone(f.catalog.template.sourceRaw))
  member.assertCurrent()
  manager.prototypes.set('3043', replacement)
  try {
    assert.throws(() => member.assertCurrent(), /allocation or component binding changed/)
    assert.throws(() => server.captureReferenceUniverse(), /allocation or component binding changed/)
    assert.throws(() => server.inventoryRecipePrototypes.assertCurrent(), /replaced/)
  } finally {
    manager.prototypes.set('3043', canonical)
    universe.dispose()
  }
  assert.equal(
    manager.entities.get(entity.id) === entity,
    true,
    'the rejected registry substitution did not replace the allocation',
  )
})

test('later terrain admission failure revokes captured startup proofs and releases the failed world on stop', async t => {
  const f = await fixture(t, { badTerrain: true }),
    server = f.create()
  await assert.rejects(server.loadWorld(), (error: unknown) => error instanceof Error && /terrain/i.test(error.message))
  const initial = server.referenceInitial,
    manager = server.world.entityManager
  assert.deepEqual(server.inventoryRecipePrototypes.normalized, [3043])
  assert.equal(initial !== null, true)
  assert.equal(server.maps.size > 0 && manager.entities.size > 0, true)
  assert.equal(
    server.startingInventoryPending === null && server.liveReferences === null && server.containerBirths === null,
    true,
    'canonical admission alone grants no startup or birth runtime',
  )
  const universe = api.captureAuthorityReferenceUniverse({ initial }),
    registry = manager.entities
  assert.equal(api.readAuthorityReferenceUniverse(universe, manager, registry).length, manager.entities.size)
  await server.stop()
  assert.equal(server.referenceInitial === null && server.inventoryRecipePrototypes === null, true)
  assert.equal(server.maps.size, 0)
  assert.equal(manager.entities.size, 0)
  assert.throws(
    () => api.readAuthorityReferenceUniverse(universe, manager, registry),
    /initial|expired|binding|registry/,
  )
  assert.throws(() => api.captureAuthorityReferenceUniverse({ initial }), /unminted or disposed initial world/)
  universe.dispose()
  assert.equal(server.stopped, true)
})

module.exports = {}
