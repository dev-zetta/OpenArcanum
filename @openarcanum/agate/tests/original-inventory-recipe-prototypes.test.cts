// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager/Prototype with loader-branded authored PRO/MES/ART bytes.
// This fixture grants no admission to a retail source world.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalInventoryRecipesFixture } = require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const built = await build({ stdin: { contents: `export {default as initializeOriginalInventoryRecipePrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export * from './server/authority/OriginalInventoryRecipeContent';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Prototype} from './shared/entity/Prototype';
    export {default as Components} from './shared/entity/components';`, resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-native-recipe-prototypes.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'] })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, file: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename); api = compiled.exports
})
interface Options { missing?: readonly number[]; omit?: readonly number[]; raw?(id: number, raw: any): void }
async function fixture(options: Options = {}) {
  const source = originalInventoryRecipesFixture(api), catalog = await source.load(), documents = new Map<string, unknown>()
  for (const template of catalog.templates) {
    if (options.missing?.includes(template.prototypeId)) continue
    const raw: any = structuredClone(template.sourceRaw)
    if (options.omit?.includes(template.prototypeId)) { delete raw.Base.location; delete raw.Item.parent }
    options.raw?.(template.prototypeId, raw); documents.set(String(template.prototypeId), raw)
  }
  const notifications: string[] = [], manager = new api.Manager({ options: { headless: true }, events: new EventEmitter(),
    assetLoader: { async loadJsonFile(id: string) { return structuredClone(documents.get(id)) } } })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  for (const kind of [api.Manager.COMPONENT_ADDED, api.Manager.ENTITY_CREATED, api.Manager.ENTITY_REMOVE]) manager.messenger.listenTo(kind, () => notifications.push(kind))
  const pools = () => Object.fromEntries(Object.entries(manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]))
  return { source, catalog, manager, documents, notifications, pools }
}
const allIds = (): number[] => [...Array.from({ length: 35 }, (_, index) => 10077 + index), 14082, 14083, 15085, 15086]

test('only a branded captured catalog and a headless real Manager initialize native prototypes', async () => {
  const f = await fixture(), registry = f.manager.prototypes, pools = f.pools()
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, structuredClone(f.catalog)), /uncaptured|content/)
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes({ ...f.manager }, f.catalog), /Manager|headless/)
  f.manager.systems.set('legacy', {})
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /Manager|headless/)
  f.manager.systems.clear()
  assert.ok(f.manager.prototypes === registry, 'rejected initialization leaves the exact prototype registry')
  assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0)
})

test('all missing canonical prototypes materialize from native bytes without real pool, query or event writes', async () => {
  const f = await fixture({ missing: allIds() }), registry = f.manager.prototypes, pools = f.pools(), group = f.manager.queryComponents([api.Components.Item]), fired = f.manager.messenger.fired
  const initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.equal(initialized.contentIdentity, f.catalog.identity); assert.deepEqual(initialized.installed, allIds()); assert.deepEqual(initialized.normalized, [])
  assert.ok(f.manager.prototypes !== registry, 'all canonical prototypes install with one replacement registry')
  assert.equal(registry.size, 0); assert.equal(f.manager.prototypes.size, 39)
  assert.ok(f.manager.queryComponents([api.Components.Item]) === group, 'prototype installation preserves the exact query group')
  assert.equal(group.length, 0); assert.equal(f.manager.entities.size, 0); assert.equal(f.manager.messenger.fired, fired)
  assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0); initialized.assertCurrent()
  const allocations: any[] = []
  try {
    for (const template of f.catalog.templates) {
      const prototype = f.manager.prototypes.get(String(template.prototypeId))
      assert.ok(prototype instanceof api.Prototype, 'canonical source becomes a real Prototype')
      assert.ok(prototype.manager === f.manager, 'canonical source belongs to the exact authoritative Manager')
      assert.equal(prototype.item.parent, null); assert.deepEqual([prototype.base.location.x, prototype.base.location.y], [0, 0])
      const raw: any = structuredClone(template.sourceRaw); raw.Base.prototype = template.prototypeId
      const allocation = f.manager.stageEntity(`owned:prototype:${template.prototypeId}`, raw); allocations.push(allocation)
      assert.equal(allocation.entity.base.type, template.type); assert.equal(allocation.entity.item.parent, null)
      assert.equal(allocation.entity.item.weight, 9); assert.equal(allocation.entity.item.magicWeightAdj, -3)
    }
  } finally { for (const allocation of allocations.reverse()) allocation.dispose() }
  initialized.assertCurrent(); assert.equal(f.manager.entities.size, 0); assert.equal(f.notifications.length, 0)
  assert.equal(Object.values(f.pools()).every(value => value === 0), true)
})

test('32 prototypes with native-null omissions and 7 absent sources normalize atomically', async () => {
  const ids = allIds(), missing = ids.slice(0, 7), omitted = ids.slice(7), f = await fixture({ missing, omit: omitted }), previous = f.manager.prototypes, pools = f.pools()
  const old = new Map<string, import('../dist-types/shared/entity/Prototype').default>(previous), unrelated = new api.Prototype(f.manager); unrelated.loadComponents({ Base: { type: 'Scenery', prototype: 4001, flags: [], location: [1, 2], offset: [0, 0] } })
  previous.set('4001', unrelated); const beforePools = f.pools()
  const initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.deepEqual(initialized.installed, missing); assert.deepEqual(initialized.normalized, omitted)
  assert.ok(f.manager.prototypes !== previous, 'normalization publishes one complete replacement registry')
  assert.ok(f.manager.prototypes.get('4001') === unrelated, 'unrelated prototype keeps its exact reference')
  for (const id of omitted) {
    const oldPrototype = old.get(String(id)), current = f.manager.prototypes.get(String(id))
    assert.ok(current !== oldPrototype, 'only an admitted omission receives a replacement Prototype')
    assert.equal(Object.hasOwn(Reflect.get(oldPrototype.base, '_originalData'), 'location'), false); assert.equal(Object.hasOwn(Reflect.get(oldPrototype.item, '_originalData'), 'parent'), false)
    assert.equal(current.item._originalData.parent, null); assert.deepEqual(current.base._originalData.location, { x: 0, y: 0 })
  }
  assert.deepEqual(f.pools(), beforePools); assert.equal(f.notifications.length, 1, 'only the independently created unrelated Base component notified')
  assert.equal(Object.keys(pools).length > 0, true); initialized.assertCurrent()
})

test('already exact prototypes preserve their registry and component references on repeated initialization', async () => {
  const f = await fixture(), registry = f.manager.prototypes, first = registry.get(String(allIds()[0])), component = first.item, pools = f.pools()
  const initial = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), again = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog)
  assert.deepEqual(initial.installed, []); assert.deepEqual(initial.normalized, [])
  assert.ok(f.manager.prototypes === registry, 'exact native prototypes preserve the original registry')
  assert.ok(f.manager.prototypes.get(String(allIds()[0])) === first, 'exact native prototype reference is preserved')
  assert.ok(first.item === component, 'exact native component reference is preserved')
  initial.assertCurrent(); again.assertCurrent(); assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0)
})

test('one final serialized mismatch rejects all earlier missing and omitted prototypes before registration', async () => {
  const ids = allIds(), f = await fixture({ missing: [ids[0]!], omit: [ids[1]!], raw(id, raw) { if (id === ids.at(-1)) raw.Item.unreviewedInheritedValue = 17 } })
  const registry = f.manager.prototypes, pools = f.pools(), omitted = registry.get(String(ids[1]))
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /serialized|fields|source/)
  assert.ok(f.manager.prototypes === registry, 'last mismatch cannot replace the original registry')
  assert.equal(registry.has(String(ids[0])), false); assert.ok(registry.get(String(ids[1])) === omitted, 'earlier omission keeps its exact unmodified prototype')
  assert.equal(Object.hasOwn(omitted.item._originalData, 'parent'), false); assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0)
})

test('missing nonaliases, extra components, wrong values and current-only tampering fail source closure', async () => {
  for (const change of [
    (raw: any) => { delete raw.Item.invLocation },
    (raw: any) => { delete raw.Base.offset },
    (raw: any) => { raw.Item.parent = 'invented-owner' },
    (raw: any) => { raw.Base.location = [1, 0] },
    (raw: any) => { raw.Gold = { quantity: 1 } },
  ]) {
    const firstId = allIds()[0]!, f = await fixture({ raw(id, raw) { if (id === firstId) change(raw) } }), registry = f.manager.prototypes, pools = f.pools()
    assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /source|closure|fields|native/)
    assert.ok(f.manager.prototypes === registry, 'unsupported serialized shape leaves the exact registry')
    assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0)
  }
  const f = await fixture(), registry = f.manager.prototypes, prototype = registry.get(String(allIds()[0]))
  prototype.item.weight = 10
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /current|fields|source/)
  assert.ok(f.manager.prototypes === registry, 'current component tampering leaves the original registry')
  assert.equal(prototype.item._originalData.weight, 9); assert.equal(f.notifications.length, 0)
})

test('the returned source pin rejects changed flags, replacement component identities and same-content registry swaps', async () => {
  for (const mutate of [
    (f: any, prototype: any) => { prototype.base.flags.add('Destroyed') },
    (f: any, prototype: any) => { prototype.item = { ...prototype.item } },
    (f: any) => { f.manager.prototypes = new Map(f.manager.prototypes) },
    (f: any, prototype: any) => { prototype.item._originalData = structuredClone(prototype.item._originalData) },
  ]) {
    const f = await fixture(), initialized = api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), prototype = f.manager.prototypes.get(String(allIds()[0]))
    mutate(f, prototype); assert.throws(() => initialized.assertCurrent(), /superseded|replaced|closure|fields|source/)
  }
})

test('an unwritable registry rejects initialization before any canonical source allocation', async () => {
  const f = await fixture({ missing: allIds() }), registry = f.manager.prototypes, pools = f.pools()
  Object.defineProperty(f.manager, 'prototypes', { value: registry, writable: false, configurable: false, enumerable: true })
  assert.throws(() => api.initializeOriginalInventoryRecipePrototypes(f.manager, f.catalog), /writable/)
  assert.ok(f.manager.prototypes === registry, 'unwritable registry retains the exact original reference')
  assert.deepEqual(f.pools(), pools); assert.equal(f.notifications.length, 0)
})
