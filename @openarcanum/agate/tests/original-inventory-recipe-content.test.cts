// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored recipe/PRO/ART fixtures; no retail payloads.
import type {
  OriginalInventoryRecipeContent,
  OriginalInventoryRecipeReader,
  OriginalInventoryRecipeTemplate,
} from '../dist-types/server/authority/OriginalInventoryRecipeContent'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { originalInventoryRecipesFixture } =
  require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures
type Api = typeof import('../dist-types/server/authority/OriginalInventoryRecipeContent')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent.ts')],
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const fixture = () => originalInventoryRecipesFixture(api),
  hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const component = (raw: unknown, name: string) => Reflect.get(raw as object, name) as Record<string, any>
test('absent recipe declaration requires no source reader or content capability', async () => {
  assert.equal(
    await api.loadOriginalInventoryRecipes(null, undefined as unknown as OriginalInventoryRecipeReader),
    null,
  )
  assert.equal(
    await api.loadOriginalInventoryRecipes(undefined, undefined as unknown as OriginalInventoryRecipeReader),
    null,
  )
})
test('version2 admits explicit byte-backed birth-only templates without adding them to recipe5', async () => {
  const f = fixture(),
    original = await f.load()
  f.addNewspaper()
  const content = await f.load()
  assert.equal(content.templates.length, 40)
  assert.equal(api.originalInventoryRecipeTemplate(content, 14064).prototypeId, 14084)
  assert.deepEqual(content.recipes, original.recipes)
  assert.notEqual(content.identity, original.identity)
  assert.equal(
    content.recipes[0]!.entries.some(row => row.prototype === 14064),
    false,
  )
})
test('birth-only selection cannot reuse stock IDs, omit declarations, forge templates or relax null attachments', async () => {
  for (const kind of ['stock', 'missing', 'duplicate', 'version1', 'scripts'] as const) {
    const f = fixture()
    f.addNewspaper()
    if (kind === 'stock') f.descriptor.birthOnlyPrototypes = [10057]
    if (kind === 'missing') f.descriptor.birthOnlyPrototypes = []
    if (kind === 'duplicate') f.descriptor.birthOnlyPrototypes = [14064, 14064]
    if (kind === 'version1') f.descriptor.version = 1
    if (kind === 'scripts')
      f.replacePrototype(14064, record => {
        const bytes = Buffer.alloc(12)
        bytes.writeInt32LE(77, 8)
        record.fields.SCRIPTS_IDX = {
          kind: 'sparse-array',
          elementSize: 12,
          serializedBitsetId: 1,
          mask: [1, 0],
          entries: [{ slot: 0, bytes: bytes.toString('hex'), value: bytes.toString('hex') }],
        }
      })
    await assert.rejects(f.load())
  }
})
test('version3 preserves byte-backed birth-only script headers including explicit nil slots and counters', async () => {
  const f = fixture()
  f.addNewspaper()
  f.descriptor.version = 3
  f.replacePrototype(14064, record => {
    const active = Buffer.alloc(12),
      empty = Buffer.alloc(12)
    active.writeUInt32LE(0x80000001)
    active.set([2, 3, 4, 5], 4)
    active.writeInt32LE(77, 8)
    empty.writeUInt32LE(7)
    empty.set([9, 8, 7, 6], 4)
    record.fields.SCRIPTS_IDX = {
      kind: 'sparse-array',
      elementSize: 12,
      serializedBitsetId: 1,
      mask: [(1 << 1) | (1 << 19), 0],
      entries: [
        { slot: 1, bytes: active.toString('hex'), value: active.toString('hex') },
        { slot: 19, bytes: empty.toString('hex'), value: empty.toString('hex') },
      ],
    }
  })
  const content = await f.load(),
    template = api.originalInventoryRecipeTemplate(content, 14064)
  assert.equal(template.attachmentProof.kind, 'native-array')
  assert.deepEqual(template.slots, {
    '1': { scriptId: 'arcanum:77', flags: 0x80000001, counters: [2, 3, 4, 5] },
    '19': { scriptId: null, flags: 7, counters: [9, 8, 7, 6] },
  })
  assert.deepEqual(template.fields.SCRIPTS_IDX, f.records.get(14064)!.fields.SCRIPTS_IDX)
  assert.equal(template.attachmentProof.sourceSpan, template.sourceRecord.fieldSpans.SCRIPTS_IDX)
  assert.ok(Object.isFrozen(template.slots['1']!.counters))
  // The explicit profile does not broaden the stock recipe's attachment policy.
  f.replacePrototype(10057, record => {
    record.fields.SCRIPTS_IDX = template.fields.SCRIPTS_IDX
  })
  await assert.rejects(f.load(), /null script attachments/)
})
test('full selected recipe preserves46ordered entries,39byte-backed templates and both complete MES sources', async () => {
  const f = fixture(),
    baseline = structuredClone(f.descriptor),
    content = await f.load(),
    recipe = api.originalInventoryRecipe(content, 5)
  assert.equal(content.source.rows.length, 123)
  assert.equal(content.source.text, f.sourceText)
  assert.equal(content.buySource.text, f.buyText)
  assert.deepEqual(recipe.gold, { minimum: 27, maximum: 93 })
  assert.deepEqual(
    recipe.entries,
    f.entries.map((row, index) => ({ index, ...row })),
  )
  assert.equal(content.templates.length, 39)
  assert.deepEqual(f.descriptor, baseline)
  const food = api.originalInventoryRecipeTemplate(content, 10057),
    written = api.originalInventoryRecipeTemplate(content, 14062),
    generic = api.originalInventoryRecipeTemplate(content, 15065)
  assert.equal(food.prototypeId, 10077)
  assert.equal(food.type, 'Food')
  assert.equal(food.contentIdentity, content.identity)
  assert.equal(food.fields.ITEM_SPELL_1, 172)
  assert.equal(food.fields.ITEM_MANA_STORE, 31)
  assert.equal(component(food.sourceRaw, 'Item').spellManaStore, 7)
  assert.equal(component(food.sourceRaw, 'Item').discipline, 12)
  assert.deepEqual(food.weight, { base: 9, magicAdjustment: -3 })
  assert.equal(food.barter.magicTechComplexity, -16)
  assert.equal(component(written.sourceRaw, 'Written').textEndLine, 64)
  assert.equal(component(generic.sourceRaw, 'Generic').usageCountRemaining, 8)
  assert.deepEqual(food.footprint, { columns: 2, rows: 2 })
  assert.equal(food.groundArt.width, 3)
  assert.equal(food.inventoryArt.width, 49)
  assert.deepEqual(food.sourceFlags, ['CanUseBox', 'NeedsTarget'])
  assert.equal(food.fields.SCRIPTS_IDX, null)
  assert.deepEqual(food.slots, {})
  assert.equal(food.attachmentProof.kind, 'native-null')
  assert.deepEqual(component(food.sourceRaw, 'Base').location, [0, 0])
  assert.deepEqual(component(food.sourceRaw, 'Base').offset, [0, 0])
  assert.equal(component(food.sourceRaw, 'Item').parent, null)
  assert.equal(component(food.sourceRaw, 'Item').groundTransferSupported, undefined)
  assert.equal(component(food.sourceRaw, 'Item').canTake, undefined)
  for (const value of [
    content,
    content.source.rows,
    food,
    food.sourceRecord,
    food.fields,
    food.sourceRaw,
    food.sourceRaw.Item,
    food.slots,
    food.sourceFlags,
    food.footprint,
  ])
    assert.ok(Object.isFrozen(value))
  api.assertOriginalInventoryRecipeContent(content)
  api.assertOriginalInventoryRecipeTemplate(food, content)
})
test('brands and selected closure reject copied definitions, unselected rows, forged templates and cross-catalog templates', async () => {
  const first = await fixture().load(),
    second = await fixture().load(),
    template = api.originalInventoryRecipeTemplate(first, 10057)
  assert.throws(() => api.assertOriginalInventoryRecipeContent(structuredClone(first)), /uncaptured/)
  assert.throws(() => api.assertOriginalInventoryRecipeTemplate(structuredClone(template)), /uncaptured/)
  assert.throws(() => api.assertOriginalInventoryRecipeTemplate({ ...template, callerReviewed: true }), /uncaptured/)
  assert.throws(() => api.assertOriginalInventoryRecipeTemplate(template, second), /another captured/)
  assert.throws(() => api.originalInventoryRecipe(first, 1), /admitted selection/)
  assert.throws(() => api.originalInventoryRecipeTemplate(first, 10096), /admitted recipe closure/)
  assert.throws(() => api.originalInventoryRecipeTemplate(structuredClone(first), 10057), /uncaptured/)
})
test('identity ignores descriptor catalogue iteration while retaining recipe order and full source byte identity', async () => {
  const f = fixture(),
    first = await f.load()
  f.descriptor.prototypes.reverse()
  f.descriptor.visualSources.arts.reverse()
  const second = await f.load()
  assert.equal(first.identity, second.identity)
  assert.deepEqual(first.recipes, second.recipes)
  f.rewriteBytes(f.descriptor.recipes.buySource, bytes =>
    Buffer.concat([bytes, Buffer.from('// independent source comment\n')]),
  )
  const third = await f.load()
  assert.notEqual(third.identity, first.identity)
  assert.deepEqual(third.recipes, first.recipes)
})
test('missing, duplicate, unsafe, unsupported and caller-authored permissions cannot replace strict source declarations', async () => {
  for (const kind of [
    'missing',
    'duplicate',
    'mapping',
    'path',
    'permission',
    'selection',
    'profile',
    'extra-art',
  ] as const) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'missing') d.prototypes.pop()
    if (kind === 'duplicate') d.prototypes[1] = d.prototypes[0]
    if (kind === 'mapping') d.prototypes[0].prototypeId++
    if (kind === 'path') d.prototypes[0].source.path = '../source.pro'
    if (kind === 'permission') d.prototypes[0].runtimeBirthSupported = true
    if (kind === 'selection') d.recipes.selectedIds = [1, 5]
    if (kind === 'profile') d.sourceProfile = 'caller-reviewed'
    if (kind === 'extra-art') d.visualSources.arts.push({ ...d.visualSources.arts[0], rawId: 0x60000010 })
    await assert.rejects(f.load(), /descriptor|mapping|duplicate|closure|ART/i, kind)
  }
})
test('source MES continuity, every selected pair and exact prototype closure survive rehashing checks', async () => {
  for (const kind of [
    'row-gap',
    'row-order',
    'missing-entry',
    'unbound-prototype',
    'malformed',
    'wide',
    'duplicate-row',
  ] as const) {
    const f = fixture(),
      ref = f.descriptor.recipes.source
    f.rewriteBytes(ref, bytes => {
      let text = bytes.toString('ascii')
      if (kind === 'row-gap') text = text.replace('{123}', '{124}')
      if (kind === 'row-order')
        text = text.replace('{122}', '{124}').replace('{123}', '{122}').replace('{124}', '{123}')
      if (kind === 'missing-entry') text = text.replace('100,10057', '')
      if (kind === 'unbound-prototype') text = text.replace('100,10057', '100,10096')
      if (kind === 'malformed') text += '{124}'
      if (kind === 'wide') return Buffer.concat([bytes, Buffer.from([0xe9])])
      if (kind === 'duplicate-row') text += '{123}{Owned:0,0}'
      return Buffer.from(text, 'ascii')
    })
    await assert.rejects(f.load(), /continuous|closure|prototype|MES|ASCII/i, kind)
  }
})
test('complete native facts, source spans, null attachments and native parent are independently reparsed', async () => {
  for (const kind of ['mana', 'span', 'hash', 'native-hooks', 'native-parent', 'wrong-type', 'native-bytes'] as const) {
    const f = fixture(),
      declaration = f.descriptor.prototypes[0]
    if (kind === 'mana') f.rewriteJson(declaration.facts, value => value.fields.ITEM_MANA_STORE++)
    if (kind === 'span') f.rewriteJson(declaration.facts, value => value.fieldSpans.ITEM_PARENT.offset++)
    if (kind === 'hash') f.rewriteJson(declaration.facts, value => (value.sourceSha256 = '0'.repeat(64)))
    if (kind === 'native-hooks')
      f.replacePrototype(10057, value => {
        const bytes = Buffer.alloc(12)
        bytes.writeInt32LE(77, 8)
        value.fields.SCRIPTS_IDX = {
          kind: 'sparse-array',
          elementSize: 12,
          serializedBitsetId: 1,
          mask: [1, 0],
          entries: [{ slot: 0, value: bytes.toString('hex'), bytes: bytes.toString('hex') }],
        }
      })
    if (kind === 'native-parent')
      f.replacePrototype(10057, value => {
        const bytes = Buffer.alloc(24)
        bytes.writeInt16LE(1)
        bytes.writeUInt32LE(10077, 8)
        value.fields.ITEM_PARENT = formats.decodeOriginalObjectId(bytes)
      })
    if (kind === 'wrong-type') f.rewriteJson(declaration.facts, value => (value.type = 'Generic'))
    if (kind === 'native-bytes') {
      const bytes = f.files.get(declaration.source.path)!
      bytes[0] ^= 1
      declaration.source.sha256 = hash(bytes)
    }
    await assert.rejects(f.load(), /native|prototype|attachments|parent|version/i, kind)
  }
})
test('inventory footprint requires actual icon pixels, selected frame/palette and original MES filename', async () => {
  for (const kind of ['filename', 'mes', 'pixels', 'hash', 'wrong-role', 'missing-icon'] as const) {
    const f = fixture(),
      art = f.descriptor.visualSources.arts[1]
    if (kind === 'filename') art.sourceEntry = 'art/item/wrong.ART'
    if (kind === 'mes') f.rewriteBytes(f.descriptor.visualSources.itemInventory, () => Buffer.from('{0}{wrong.ART}'))
    if (kind === 'pixels') f.rewriteBytes(art.file, bytes => bytes.subarray(0, bytes.length - 1))
    if (kind === 'hash') art.file.sha256 = '0'.repeat(64)
    if (kind === 'wrong-role') f.replacePrototype(10057, value => (value.fields.ITEM_INV_AID = f.groundId))
    if (kind === 'missing-icon') f.descriptor.visualSources.arts.pop()
    await assert.rejects(f.load(), /ART|frame|palette|pixels|truncated|changed/i, kind)
  }
})
test('borrowed source buffers and late descriptor mutation cannot supersede the immutable captured proof', async () => {
  const f = fixture(),
    source = f.descriptor.prototypes[0],
    readBytes = f.reader.readBytes,
    readJson = f.reader.readJson
  let borrowed: Buffer | undefined
  f.reader.readBytes = async name => {
    if (name === source.source.path) {
      borrowed = f.files.get(name)!
      return borrowed
    }
    return readBytes(name)
  }
  f.reader.readJson = async name => {
    const value = await readJson(name)
    if (name === source.facts.path && borrowed) {
      borrowed.fill(0)
      f.descriptor.recipes.selectedIds = [1]
    }
    return value
  }
  const result = await f.load()
  assert.equal(api.originalInventoryRecipe(result, 5).entries.length, 46)
  assert.equal(result.templates[0]!.type, 'Food')
  const g = fixture(),
    json = g.reader.readJson,
    target = g.descriptor.prototypes[0].facts
  g.reader.readJson = async name => {
    const value = await json(name)
    if (name === target.path) Reflect.set(value as object, 'version', 1)
    return value
  }
  await assert.rejects(g.load(), /JSON changed during capture/)
})
