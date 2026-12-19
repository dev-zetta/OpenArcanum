// SPDX-License-Identifier: GPL-3.0-or-later
// Authored native bytes and real loader brands; no retail payloads or caller
// prototype flags are used as source availability/factory permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './@openarcanum/agate/src/server/authority/OriginalMerchantBuyContent';
    export * from './@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';`,
      resolveDir: root,
      sourcefile: 'owned-merchant-buy-content.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(text?: string) {
  const source = originalInventoryRecipesFixture(api),
    shared = source.descriptor.prototypes.slice(0, 12),
    extras = Array.from({ length: 30 }, (_, index) => 8042 + index),
    basics = [...shared.map((row: any) => row.basicPrototypeId), ...extras],
    ordered = [...basics, basics[0]!, basics[12]!]
  source.rewriteBytes(source.descriptor.recipes.buySource, () =>
    Buffer.from(text ?? `{1}{ALL}\n{5}{${ordered.join(' ')}}\n{6}{ALL}\n`, 'ascii'),
  )
  const recipes = await source.load(),
    sourceIdentity = recipes.identity
  const extraRefs = extras.map(basicPrototypeId => {
    const prototypeId = basicPrototypeId + 20,
      value = native(
        'Armor',
        prototypeId,
        `proto/${String(prototypeId).padStart(6, '0')} - Owned buy-only.pro`,
        'prototype',
        {},
      )
    return {
      basicPrototypeId,
      prototypeId,
      source: source.put(`buy-source/${prototypeId}.pro`, value.bytes),
      facts: source.put(`buy-facts/${prototypeId}.json`, value.record),
    }
  })
  const descriptor: any = {
    format: 'openarcanum-original-merchant-buy-content',
    version: 1,
    profile: 'source-gaylin-merchant-buy-v1',
    sourceProfile: 'installed-inventory-ascii-v1',
    recipeContentIdentity: recipes.identity,
    inventorySource: 5,
    buySource: { ...source.descriptor.recipes.buySource },
    prototypes: [...shared, ...extraRefs].map(row => structuredClone(row)),
  }
  const load = () => api.loadOriginalMerchantBuyContent(descriptor, source.reader, recipes)
  return { source, recipes, sourceIdentity, descriptor, basics, ordered, load }
}

test('complete42-source buy closure preserves ordered duplicates and exact recipe brand without admitting extra births or ART', async () => {
  const f = await fixture(),
    before = structuredClone(f.descriptor),
    content = await f.load(),
    list = api.originalMerchantBuyList(content, 5)
  assert.equal(content.prototypeValidation, 'strict-byte-backed-availability')
  assert.equal(content.prototypes.length, 42)
  assert.equal(content.recipeContentIdentity, f.sourceIdentity)
  assert.equal(f.recipes.identity, f.sourceIdentity)
  assert.equal(f.recipes.templates.length, 39)
  assert.deepEqual(list.prototypes, f.ordered)
  assert.equal(list.all, false)
  assert.equal(list.id, 5)
  assert.equal(content.sourceHashes[f.descriptor.buySource.path], f.recipes.buySource.sha256)
  assert.equal(content.prototypes.filter((row: any) => row.type === 'Armor').length, 30)
  for (const value of [content, content.sourceHashes, content.prototypes, content.prototypes[0], list, list.prototypes])
    assert.equal(Object.isFrozen(value), true)
  assert.deepEqual(f.descriptor, before)
  api.assertOriginalMerchantBuyContent(content, f.recipes)
  assert.equal(Object.hasOwn(content, 'templates'), false)
  assert.equal(Object.hasOwn(content.prototypes[0], 'sourceRaw'), false)
  assert.throws(() => api.originalInventoryRecipeTemplate(f.recipes, 8042), /outside.*recipe/)
  assert.throws(() => api.assertOriginalInventoryRecipeTemplate(content.prototypes[0]), /uncaptured/)
  const reverse = structuredClone(f.descriptor)
  reverse.prototypes.reverse()
  const again = await api.loadOriginalMerchantBuyContent(reverse, f.source.reader, f.recipes)
  assert.equal(content.identity, again.identity)
  assert.deepEqual(again.buyList.prototypes, f.ordered)
})

test('source-only buy brand rejects copies, same-hash catalog aliases, unselected sources and caller factory claims', async () => {
  const f = await fixture(),
    content = await f.load(),
    sameSourceDifferentCapture = await f.source.load()
  assert.equal(sameSourceDifferentCapture.identity, f.recipes.identity)
  assert.throws(() => api.assertOriginalMerchantBuyContent(content, sameSourceDifferentCapture), /another captured/)
  assert.throws(() => api.assertOriginalMerchantBuyContent(structuredClone(content)), /uncaptured/)
  assert.throws(() => api.originalMerchantBuyList(content, 1), /source5/)
  await assert.rejects(
    api.loadOriginalMerchantBuyContent(f.descriptor, f.source.reader, structuredClone(f.recipes)),
    /uncaptured/,
  )
  f.descriptor.prototypes[0].runtimeBirthSupported = true
  await assert.rejects(f.load(), /descriptor/)
})

test('all numeric buy tokens need real PRO bytes, exact facts, native range/type and basic-to-serialized identity', async () => {
  for (const kind of [
    'missing',
    'duplicate',
    'unbound',
    'mapping',
    'range',
    'type',
    'hash',
    'facts',
    'alias',
  ] as const) {
    const f = await fixture(),
      ref = f.descriptor.prototypes[12]
    if (kind === 'missing') f.source.files.delete(ref.source.path)
    if (kind === 'duplicate') f.descriptor.prototypes[13] = structuredClone(ref)
    if (kind === 'unbound') f.descriptor.prototypes.pop()
    if (kind === 'mapping') ref.prototypeId++
    if (kind === 'range') ref.basicPrototypeId = 8293
    if (kind === 'type') {
      const value = native(
        'Food',
        ref.prototypeId,
        `proto/${String(ref.prototypeId).padStart(6, '0')} - Wrong type.pro`,
        'prototype',
        {},
      )
      ref.source = f.source.put(ref.source.path, value.bytes)
      ref.facts = f.source.put(ref.facts.path, value.record)
    }
    if (kind === 'hash') f.source.files.set(ref.source.path, Buffer.alloc(12))
    if (kind === 'facts')
      f.source.rewriteJson(ref.facts, value => {
        value.fields.ITEM_WORTH++
      })
    if (kind === 'alias') {
      const shared = f.descriptor.prototypes[0]
      shared.source = f.source.put('buy-source/same-byte-alias.pro', f.source.files.get(shared.source.path)!)
    }
    await assert.rejects(f.load(), /missing|duplicate|range|mapping|resolve|changed|PRO|facts|v1 source/i, kind)
    assert.equal(f.recipes.identity, f.sourceIdentity, 'rejected buy intake leaves the original recipe brand intact')
  }
})

test('complete buy MES binding and readJson consistency cannot be replaced by a rehashed alternate row or facts getter', async () => {
  const f = await fixture()
  f.descriptor.buySource = f.source.put('buy-source/replacement.mes', Buffer.from('{5}{ALL}'))
  await assert.rejects(f.load(), /captured v1 recipe/)
  const g = await fixture(),
    ref = g.descriptor.prototypes[12]
  await assert.rejects(
    api.loadOriginalMerchantBuyContent(
      g.descriptor,
      {
        ...g.source.reader,
        async readJson(name: string) {
          const value = await g.source.reader.readJson(name)
          if (name === ref.facts.path) (value as any).fields.ITEM_WORTH++
          return value
        },
      },
      g.recipes,
    ),
    /facts.*changed/,
  )
  g.descriptor.recipeContentIdentity = '0'.repeat(64)
  await assert.rejects(g.load(), /recipe source binding/)
})

test('native ALL stops validation immediately, but missing row and unused declarations are never silently normalized', async () => {
  const all = await fixture('{1}{ALL}\n{5}{aLl not-a-prototype}\n')
  all.descriptor.prototypes = []
  const content = await all.load()
  assert.equal(content.buyList.all, true)
  assert.deepEqual(content.buyList.prototypes, [])
  assert.equal(content.prototypes.length, 0)
  const unused = await fixture('{5}{ALL}\n')
  await assert.rejects(unused.load(), /unused declarations/)
  const absent = await fixture('{1}{ALL}\n')
  await assert.rejects(absent.load(), /buy row is absent/)
  const empty = await fixture('{5}{}\n')
  empty.descriptor.prototypes = []
  assert.equal((await empty.load()).buyList.all, false)
  assert.deepEqual((await empty.load()).buyList.prototypes, [])
})

test('derived item condition preserves raw zero/negative HP and rejects signed overflow without changing recipe-v1 identity format', async () => {
  for (const [points, adjustment, damage, maximum, current] of [
    [7, -2, 3, 5, 2],
    [0, 0, 0, 0, 0],
    [-3, -2, -4, -5, -1],
  ]) {
    const source = originalInventoryRecipesFixture(api)
    source.replacePrototype(10057, record => {
      record.fields.HP_PTS = points
      record.fields.HP_ADJ = adjustment
      record.fields.HP_DAMAGE = damage
    })
    const recipes = await source.load(),
      template = api.originalInventoryRecipeTemplate(recipes, 10057)
    assert.deepEqual(template.sale, {
      currentAid: source.groundId,
      hpPoints: points,
      hpAdjustment: adjustment,
      hpDamage: damage,
      hpMaximum: maximum,
      hpCurrent: current,
    })
    assert.equal(Object.isFrozen(template.sale), true)
    const sourceHashes = Object.fromEntries(
      Object.entries(recipes.sourceHashes).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    )
    const { createHash } = require('node:crypto') as typeof import('node:crypto')
    const priorIdentity = createHash('sha256')
      .update(
        JSON.stringify([source.descriptor.profile, source.descriptor.sourceProfile, sourceHashes, recipes.recipes[0]]),
      )
      .digest('hex')
    assert.equal(
      recipes.identity,
      priorIdentity,
      'derived fields add no inputs or changes to the v1 recipe identity algorithm',
    )
  }
  const overflow = originalInventoryRecipesFixture(api)
  overflow.replacePrototype(10057, record => {
    record.fields.HP_PTS = 0x7fffffff
    record.fields.HP_ADJ = 1
  })
  await assert.rejects(overflow.load(), /HP arithmetic.*overflows/)
})
