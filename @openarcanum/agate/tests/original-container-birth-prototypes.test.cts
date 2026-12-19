// SPDX-License-Identifier: GPL-3.0-or-later
// Source-byte fixtures and actual Manager/Prototype APIs. No retail JSON is
// overwritten and no runtime Container or inventory permission is asserted.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalContainerBirthSourceFixture } =
  require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as initializeOriginalInventoryRecipePrototypes,initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export * from './server/authority/OriginalContainerBirthContent';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-common-original-prototypes.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(documents: (recipes: any, containers: any) => Map<string, any> = () => new Map()) {
  const recipes = await originalInventoryRecipesFixture(api).load(),
    containers = await originalContainerBirthSourceFixture(api).load()
  const files = documents(recipes, containers),
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(files.get(id))
        },
      },
    })
  for (const id of files.keys()) await manager.loadPrototype(id, id)
  const notifications: string[] = []
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE])
    manager.messenger.listenTo(kind, () => notifications.push(kind))
  const pools = () =>
    Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]))
  return { recipes, containers, manager, notifications, pools }
}
const canonical = (recipes: any, containers: any) =>
  new Map<string, any>([
    ...recipes.templates.map((template: any) => [String(template.prototypeId), structuredClone(template.sourceRaw)]),
    ['3043', structuredClone(containers.template.sourceRaw)],
  ])

test('missing Container prototype installs complete branded source through one isolated construction', async () => {
  const f = await fixture(),
    registry = f.manager.prototypes,
    pools = f.pools(),
    entityRegistry = f.manager.entities
  const report = api.initializeOriginalBirthPrototypes(f.manager, { containers: f.containers }),
    prototype = f.manager.prototypes.get('3043')
  assert.deepEqual(report.installed, [3043])
  assert.deepEqual(report.normalized, [])
  assert.equal(report.recipeContentIdentity, null)
  assert.equal(report.containerContentIdentity, f.containers.identity)
  assert.ok(f.manager.prototypes !== registry, 'missing source causes one final prototype registry installation')
  assert.equal(registry.size, 0)
  assert.ok(prototype.manager === f.manager, 'source prototype binds the actual authoritative Manager')
  assert.deepEqual(prototype.components.map((token: any) => token.componentName || token.name).sort(), [
    'Base',
    'Container',
    'Spell',
    'Visual',
  ])
  assert.equal(prototype.base.health.points, 117)
  assert.equal(prototype.base.health.adjustment, -8)
  assert.equal(prototype.base.health.damage, 9)
  assert.equal(prototype.base.flags.has('Dynamic'), false)
  assert.equal(prototype.container.flags.has('NeverLocked'), true)
  assert.deepEqual(prototype.container.inventory, [])
  assert.equal(prototype.container.inventoryIndex, 0)
  assert.equal(prototype.container.inventorySource, 0)
  assert.equal(prototype.visual.classes.current.artIdentityVersion, 1)
  assert.equal(prototype.visual.classes.current.rawId, 0x70000000)
  assert.equal(prototype.visual.classes.current.resourcePath, 'Original/container/owned-junk')
  assert.ok(prototype.item === undefined, 'Container prototype receives no Item component')
  assert.ok(f.manager.entities === entityRegistry, 'source installation does not register an entity')
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  report.assertCurrent()
  assert.equal(Object.isFrozen(report), true)
  assert.equal(Object.isFrozen(report.installed), true)
})

test('mixed missing recipe and Container templates share one registry and compatible final proof', async () => {
  const f = await fixture(),
    before = f.manager.prototypes,
    pools = f.pools()
  const report = api.initializeOriginalBirthPrototypes(f.manager, { recipes: f.recipes, containers: f.containers }),
    registry = f.manager.prototypes
  assert.equal(report.installed.length, f.recipes.templates.length + 1)
  assert.equal(report.installed.includes(3043), true)
  assert.equal(report.recipeContentIdentity, f.recipes.identity)
  assert.equal(report.containerContentIdentity, f.containers.identity)
  assert.equal(registry.size, f.recipes.templates.length + 1)
  assert.equal(before.size, 0)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
  report.assertCurrent()
  const recipeOnly = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.recipes)
  assert.ok(f.manager.prototypes === registry, 'recipe compatibility pass preserves the common final registry')
  report.assertCurrent()
  recipeOnly.assertCurrent()
  assert.deepEqual(Object.keys(recipeOnly).sort(), ['assertCurrent', 'contentIdentity', 'installed', 'normalized'])
  assert.equal(recipeOnly.contentIdentity, f.recipes.identity)
  assert.deepEqual(recipeOnly.installed, [])
})

test('already exact loaded prototypes preserve every exact reference and the existing registry', async () => {
  const f = await fixture(canonical),
    registry = f.manager.prototypes,
    rows = [...registry],
    pools = f.pools()
  const report = api.initializeOriginalBirthPrototypes(f.manager, { recipes: f.recipes, containers: f.containers })
  assert.ok(f.manager.prototypes === registry, 'fully exact source keeps the original registry')
  assert.deepEqual(report.installed, [])
  assert.deepEqual(report.normalized, [])
  assert.ok(
    rows.every(([id, value]) => f.manager.prototypes.get(id) === value),
    'all exact loaded prototype references are preserved',
  )
  report.assertCurrent()
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('only byte-proved null LOCATION and empty Container inventory aliases may normalize', async () => {
  const f = await fixture((recipes, containers) => {
      const documents = canonical(recipes, containers),
        raw = documents.get('3043')
      delete raw.Base.location
      delete raw.Container.inventory
      return documents
    }),
    registry = f.manager.prototypes,
    previous = registry.get('3043'),
    recipe = registry.get(String(f.recipes.templates[0].prototypeId)),
    pools = f.pools()
  const report = api.initializeOriginalBirthPrototypes(f.manager, { recipes: f.recipes, containers: f.containers }),
    current = f.manager.prototypes.get('3043')
  assert.deepEqual(report.installed, [])
  assert.deepEqual(report.normalized, [3043])
  assert.ok(current !== previous, 'normalization constructs a separate canonical source prototype')
  assert.ok(
    f.manager.prototypes.get(String(f.recipes.templates[0].prototypeId)) === recipe,
    'normalization preserves exact item prototypes',
  )
  assert.ok(
    !Object.hasOwn(previous.base._originalData, 'location') &&
      !Object.hasOwn(previous.container._originalData, 'inventory'),
    'normalization does not mutate the old loaded serialized prototype',
  )
  assert.equal(current.base.location.x, 0)
  assert.equal(current.base.location.y, 0)
  assert.deepEqual(current.container.inventory, [])
  report.assertCurrent()
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('legacy Container differences reject mixed installation atomically before any registry or pool write', async () => {
  for (const mutate of [
    (raw: any) => {
      delete raw.Spell
    },
    (raw: any) => {
      delete raw.Base.blockingMask
    },
    (raw: any) => {
      raw.Visual.render.color = 'rgba(171,171,171,171)'
    },
    (raw: any) => {
      raw.Visual.light = { color: 'rgba(171,171,171,171)', flags: '00000000' }
    },
    (raw: any) => {
      raw.Visual.classes.current = {
        category: 'JunkPile',
        name: 'gjunk',
        resource: 'gjunk.ART',
        type: 'Container',
        flipped: false,
      }
    },
    (raw: any) => {
      delete raw.Container.inventoryIndex
    },
    (raw: any) => {
      delete raw.Container.inventorySource
    },
  ]) {
    const f = await fixture((_recipes, containers) => {
      const raw = structuredClone(containers.template.sourceRaw)
      mutate(raw)
      return new Map([['3043', raw]])
    })
    const registry = f.manager.prototypes,
      prototype = registry.get('3043'),
      pools = f.pools()
    assert.throws(
      () => api.initializeOriginalBirthPrototypes(f.manager, { recipes: f.recipes, containers: f.containers }),
      /closure|fields|native|component/,
    )
    assert.ok(f.manager.prototypes === registry, 'legacy mismatch leaves exact registry installed')
    assert.ok(f.manager.prototypes.get('3043') === prototype, 'legacy mismatch never overwrites loaded Container')
    assert.equal(registry.size, 1)
    assert.deepEqual(f.pools(), pools)
    assert.equal(f.notifications.length, 0)
  }
})

test('cloned catalogs, forged templates and accessor catalog arguments grant no source installation', async () => {
  const f = await fixture(),
    registry = f.manager.prototypes,
    pools = f.pools()
  for (const catalogs of [
    {},
    { recipes: structuredClone(f.recipes) },
    { containers: structuredClone(f.containers) },
    { recipes: f.recipes, containers: { ...f.containers, template: f.containers.template } },
    { recipes: null, containers: f.containers },
    { containers: f.containers, callerPermission: true },
  ]) {
    assert.throws(() => api.initializeOriginalBirthPrototypes(f.manager, catalogs), /catalog|uncaptured|source/)
    assert.ok(f.manager.prototypes === registry, 'unbranded input keeps the exact registry')
    assert.equal(registry.size, 0)
  }
  let calls = 0
  const accessors = Object.defineProperty({}, 'containers', {
    enumerable: true,
    get() {
      calls++
      return f.containers
    },
  })
  assert.throws(() => api.initializeOriginalBirthPrototypes(f.manager, accessors), /catalog/)
  assert.equal(calls, 0)
  assert.deepEqual(f.pools(), pools)
  assert.equal(f.notifications.length, 0)
})

test('source reports reject equal-content registry aliases and replaced template allocations', async () => {
  const f = await fixture(),
    report = api.initializeOriginalBirthPrototypes(f.manager, { recipes: f.recipes, containers: f.containers }),
    registry = f.manager.prototypes
  f.manager.prototypes = new Map(registry)
  assert.throws(() => report.assertCurrent(), /registry/)
  f.manager.prototypes = registry
  report.assertCurrent()
  const prototype = registry.get('3043')
  registry.set('3043', registry.get(String(f.recipes.templates[0].prototypeId)))
  assert.throws(() => report.assertCurrent(), /prototype/)
  registry.set('3043', prototype)
  report.assertCurrent()
})

test('source reports pin complete serialized/current closure and component identities', async () => {
  for (const kind of ['serialized', 'current', 'flags', 'component', 'extra-component', 'constructor-list'] as const) {
    const f = await fixture(),
      report = api.initializeOriginalBirthPrototypes(f.manager, { containers: f.containers }),
      prototype = f.manager.prototypes.get('3043')
    if (kind === 'serialized') prototype.container._originalData.inventorySource = 5
    if (kind === 'current') prototype.base.health.points = 118
    if (kind === 'flags') prototype.base.flags.add('Off')
    if (kind === 'component') prototype.container = { ...prototype.container }
    if (kind === 'extra-component') prototype.scenery = {}
    if (kind === 'constructor-list') prototype.components.push(prototype.components[0])
    assert.throws(() => report.assertCurrent(), /closure|identity|fields|component/)
  }
})

test('live managers and structural factories cannot receive static source initialization', async () => {
  const f = await fixture()
  assert.throws(
    () => api.initializeOriginalBirthPrototypes({ ...f.manager }, { containers: f.containers }),
    /headless|Manager/,
  )
  f.manager.gameEngine.options.headless = false
  assert.throws(() => api.initializeOriginalBirthPrototypes(f.manager, { containers: f.containers }), /headless/)
  assert.equal(f.manager.prototypes.size, 0)
  assert.equal(f.notifications.length, 0)
})
