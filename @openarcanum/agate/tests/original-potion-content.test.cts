// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalPotionsFixture } =
  require('./fixtures/original-potions.cts') as import('./fixtures/original-potions.cts').OwnedOriginalPotionsFixtures
type Api = typeof import('../dist-types/server/authority/OriginalPotionContent')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/server/authority/OriginalPotionContent.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
test('absent potion catalog makes no source claim and requires no reader', async () => {
  assert.equal(await api.loadOriginalPotionContent(null, undefined as never), null)
  assert.equal(await api.loadOriginalPotionContent(undefined, undefined as never), null)
})
test('all four real Food identities retain complete raw PROs, scripted Use counters, labels and ART geometry', async () => {
  const f = originalPotionsFixture(api),
    before = structuredClone(f.descriptor),
    content = await f.load()
  assert.equal(content.profile, 'original-scripted-potions-v1')
  assert.deepEqual(
    content.templates.map(row => row.prototypeId),
    f.ids,
  )
  assert.equal(content.script.id, 'owned:30282')
  assert.equal(content.script.source.id, 30282)
  assert.equal(content.script.source.rows.length, 1)
  assert.deepEqual(
    content.templates.map(row => row.use.counters),
    f.counters,
  )
  for (const [index, template] of content.templates.entries()) {
    assert.equal(template.type, 'Food')
    assert.equal(template.label, `Owned potion ${f.ids[index]}`)
    assert.equal(template.sourceRecord.storage, 'prototype')
    assert.equal(template.sourceRecord.type, 'Food')
    assert.equal(template.use.scriptId, 'owned:30282')
    assert.equal(template.use.flags, 0)
    assert.equal(template.fields.ITEM_MAGIC_TECH_COMPLEXITY, f.counters[index]![3])
    assert.equal(template.complexity, f.counters[index]![3])
    assert.deepEqual(template.weight, { base: 10, magicAdjustment: 0 })
    assert.deepEqual(template.footprint, { columns: 2, rows: 2 })
    assert.equal(template.inventoryArt.width, 49)
    assert.equal(template.inventoryArt.height, 33)
    assert.equal(template.groundArt.width, 7)
    assert.equal(template.identification.initiallyIdentified, true)
    assert.ok(template.sourceFlags.includes('NoRangedUse'))
    for (const value of [
      template,
      template.fields,
      template.sourceRaw,
      template.sourceRecord,
      template.use,
      template.use.counters,
    ])
      assert.ok(Object.isFrozen(value))
  }
  assert.deepEqual(f.descriptor, before)
  assert.equal(content.items.length, 4)
  api.assertOriginalPotionContent(content)
  api.assertOriginalPotionTemplate(content.templates[0], content)
})
test('only private source brands and the selected four-template closure grant catalog lookup', async () => {
  const first = await originalPotionsFixture(api).load(),
    second = await originalPotionsFixture(api).load()
  assert.throws(() => api.assertOriginalPotionContent(structuredClone(first)), /genuine/)
  assert.throws(() => api.assertOriginalPotionTemplate(structuredClone(first.templates[0])), /genuine/)
  assert.throws(() => api.assertOriginalPotionTemplate(first.templates[0], second), /another/)
  assert.throws(() => api.originalPotionTemplate(first, 10079), /four-potion/)
  assert.equal(api.originalPotionTemplate(first, 10155).type, 'Food')
})
test('explicit initial placements preserve ground offsets or held parent without inferring native MOB lineage', async () => {
  for (const held of [false, true]) {
    const f = originalPotionsFixture(api, { held }),
      content = await f.load(),
      item = content.items[0]!
    const raw = item.document as Record<string, Record<string, unknown>>
    assert.deepEqual(raw.Base!.location, [12, 10])
    assert.deepEqual(raw.Base!.offset, [7, -3])
    assert.equal(raw.Item!.parent, held ? f.actorId : null)
    assert.equal((raw.Base!.flags as string[]).includes('Inventory'), held)
    assert.equal(Object.hasOwn(item, 'mobile'), false)
  }
})
test('hashes bind whole source bytes, not merely decoded fields or a same-numbered attachment', async () => {
  for (const selected of ['script', 'prototype', 'art', 'description', 'placement']) {
    const f = originalPotionsFixture(api),
      d = f.descriptor,
      ref =
        selected === 'script'
          ? d.script.source
          : selected === 'prototype'
            ? d.prototypes[0].source
            : selected === 'art'
              ? d.visualSources.arts[0].source
              : selected === 'description'
                ? d.description
                : d.items[0].document
    f.files.get(ref.path)![0] ^= 1
    await assert.rejects(f.load(), /hash changed/, selected)
  }
})
test('same-hash source filenames cannot override the exact item MES selector', async () => {
  const f = originalPotionsFixture(api)
  f.descriptor.visualSources.arts[0].source.sourceEntry = 'art/item/foreign.ART'
  await assert.rejects(f.load(), /exact MES selector/)
})
test('whole art MES suppliers admit native star prefixes without altering bytes or source hashes', async () => {
  const f = originalPotionsFixture(api)
  for (const ref of [f.descriptor.visualSources.itemGround, f.descriptor.visualSources.itemInventory]) {
    const before = f.files.get(ref.path)!,
      bytes = Buffer.concat([Buffer.from('outside bytes\r\n*'), before, Buffer.from('unbraced annotation\r\n')])
    ref.sha256 = f.put(ref.path, bytes).sha256
  }
  const content = await f.load()
  assert.equal(content.templates[0]?.groundArt.sourceEntry, 'art/item/owned-potion-ground.ART')
  for (const ref of [f.descriptor.visualSources.itemGround, f.descriptor.visualSources.itemInventory]) {
    assert.equal(content.sourceHashes[ref.path], ref.sha256)
    const original = Buffer.from(f.files.get(ref.path)!)
    f.files.get(ref.path)![0] ^= 1
    await assert.rejects(f.load(), /source hash changed/)
    f.files.set(ref.path, original)
  }
})
test('art tables reject duplicate native addresses and malformed field recovery without weakening descriptions', async () => {
  for (const suffix of ['{0}{foreign.ART}', '{1}{nested{value}', '{1}{truncated']) {
    const f = originalPotionsFixture(api),
      ref = f.descriptor.visualSources.itemGround
    ref.sha256 = f.put(ref.path, Buffer.concat([f.files.get(ref.path)!, Buffer.from(suffix)])).sha256
    await assert.rejects(f.load(), { code: 'UNSUPPORTED_ORIGINAL_MES' })
  }
  const f = originalPotionsFixture(api),
    ref = f.descriptor.description
  ref.sha256 = f.put(ref.path, Buffer.concat([Buffer.from('*'), f.files.get(ref.path)!])).sha256
  await assert.rejects(f.load(), /Original object description: invalid MES syntax/)
})
test('source item family, Use slot, counters and effect fields cannot be weakened into generic empty-slot admission', async () => {
  for (const kind of ['counter', 'no-slot', 'spell', 'flags', 'complexity'] as const) {
    const f = originalPotionsFixture(api)
    f.replacePrototype(10094, value => {
      if (kind === 'counter') {
        const entry = value.fields.SCRIPTS_IDX.entries[0],
          bytes = Buffer.from(entry.bytes, 'hex')
        bytes[4]++
        entry.bytes = bytes.toString('hex')
        entry.value = entry.bytes
      }
      if (kind === 'no-slot') value.fields.SCRIPTS_IDX = null
      if (kind === 'spell') value.fields.ITEM_SPELL_1 = 150
      if (kind === 'flags') value.fields.ITEM_FLAGS = 0
      if (kind === 'complexity') value.fields.ITEM_MAGIC_TECH_COMPLEXITY = 0
    })
    await assert.rejects(f.load(), /Use attachment|spell path|complexity/, kind)
  }
})
test('full source projection rejects added permissions, missing components and altered fixed placement facts', async () => {
  for (const kind of ['permission', 'component', 'weight', 'inventory-flag', 'pose'] as const) {
    const f = originalPotionsFixture(api)
    f.rewrite(f.descriptor.items[0].document, value => {
      if (kind === 'permission') value.Item.groundTransferSupported = true
      if (kind === 'component') delete value.Food
      if (kind === 'weight') value.Item.weight++
      if (kind === 'inventory-flag') value.Base.flags.push('Inventory')
      if (kind === 'pose') value.Base.offset = [0x80000000, 0]
    })
    await assert.rejects(f.load(), /differs from complete|invalid fixed/, kind)
  }
})
test('catalog rejects missing, duplicate, unsafe and caller-authored declarations before source reads', async () => {
  for (const kind of ['missing', 'duplicate', 'extra', 'path', 'namespace', 'family'] as const) {
    const f = originalPotionsFixture(api),
      d = f.descriptor
    if (kind === 'missing') d.prototypes.pop()
    if (kind === 'duplicate') d.prototypes[1] = d.prototypes[0]
    if (kind === 'extra') d.items[0].reviewed = true
    if (kind === 'path') d.script.source.path = '../source.scr'
    if (kind === 'namespace') d.script.id = 'owned:123'
    if (kind === 'family') d.prototypes[0].prototypeId = 10079
    await assert.rejects(f.load(), /descriptor|duplicate|prototype source/, kind)
    if (['missing', 'extra', 'path', 'namespace'].includes(kind)) assert.equal(f.reads.length, 0)
  }
})
test('captured options and byte arrays are detached across asynchronous reader turns', async () => {
  const f = originalPotionsFixture(api),
    original = f.reader.readBytes.bind(f.reader)
  let first = true
  const content = await api.loadOriginalPotionContent(f.descriptor, {
    ...f.reader,
    async readBytes(name: string) {
      if (first) {
        first = false
        f.descriptor.items.length = 0
        f.descriptor.script.id = 'changed:30282'
      }
      return original(name)
    },
  })
  assert.equal(content?.items.length, 4)
  assert.equal(content?.script.id, 'owned:30282')
  f.files.clear()
  assert.equal(content?.templates[0]?.complexity, 50)
})
test('malformed byte suppliers and malformed source script code reject without a partial capability', async () => {
  const f = originalPotionsFixture(api)
  await assert.rejects(
    api.loadOriginalPotionContent(f.descriptor, {
      ...f.reader,
      async readBytes() {
        return new Uint16Array(100) as unknown as Uint8Array
      },
    }),
    /missing or oversized/,
  )
  const ref = f.descriptor.script.source,
    bytes = Buffer.from(f.files.get(ref.path)!)
  bytes.writeInt32LE(0x7fffffff, 108)
  const replacement = f.put(ref.path, bytes)
  ref.sha256 = replacement.sha256
  await assert.rejects(f.load(), /Unknown SCR opcode/)
})
test('source identity includes provenance and whole bytes while catalog enumeration is irrelevant', async () => {
  const f = originalPotionsFixture(api),
    first = await f.load()
  f.descriptor.prototypes.reverse()
  f.descriptor.visualSources.arts.reverse()
  f.descriptor.items.reverse()
  assert.equal((await f.load()).identity, first.identity)
  f.descriptor.script.source.sourceEntry = 'scr/30282DifferentOwnedName.scr'
  assert.notEqual((await f.load()).identity, first.identity)
})
