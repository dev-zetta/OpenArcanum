// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored original-format fixtures; no retail files or payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: [
        "export * from './@openarcanum/agate/src/server/authority/OriginalStartup.ts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as social from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-original-startup-content.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const { hash, artwork, originalStartupFixture } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const fixture = () => originalStartupFixture(api)

test('startup ART metadata selects rotation-major frames across sparse palette slots and owns returned dimensions', () => {
  const frames = Array.from({ length: 24 }, (_, index) => ({ width: 3 + index, height: 7 + index }))
  const bytes = artwork(frames, { rotations: 8, palettes: [0, 2, 3] }),
    before = Buffer.from(bytes)
  const result = api.originalStartupArtFrame(bytes, 7, 2)
  assert.deepEqual(result, { width: 26, height: 30 })
  assert.equal(Object.isFrozen(result), true)
  assert.deepEqual(bytes, before)
  bytes.fill(0)
  assert.deepEqual(result, { width: 26, height: 30 })
  const single = artwork([
    { width: 9, height: 4 },
    { width: 5, height: 11 },
  ])
  assert.deepEqual(api.originalStartupArtFrame(single, 0, 1), { width: 5, height: 11 })
  assert.throws(() => api.originalStartupArtFrame(single, 1, 0), /selected frame/)
})
test('startup ART metadata rejects malformed headers, missing palettes and invalid selected indices', () => {
  const source = artwork([{ width: 3, height: 2 }])
  for (const kind of [
    'short',
    'flags',
    'bpp',
    'count0',
    'negative-count',
    'count-limit',
    'palettes',
    'rotation',
    'fractional-frame',
    'missing-frame',
  ]) {
    let bytes = Buffer.from(source),
      rotation = 0,
      frame = 0
    if (kind === 'short') bytes = bytes.subarray(0, 131)
    if (kind === 'flags') bytes.writeUInt32LE(0x40, 0)
    if (kind === 'bpp') bytes.writeUInt32LE(16, 8)
    if (kind === 'count0') bytes.writeInt32LE(0, 32)
    if (kind === 'negative-count') bytes.writeInt32LE(-1, 32)
    if (kind === 'count-limit') bytes.writeInt32LE(4097, 32)
    if (kind === 'palettes') bytes.writeUInt32LE(0, 12)
    if (kind === 'rotation') rotation = 8
    if (kind === 'fractional-frame') frame = 0.5
    if (kind === 'missing-frame') frame = 1
    assert.throws(() => api.originalStartupArtFrame(bytes, rotation, frame), /source ART/, kind)
  }
  assert.throws(() => api.originalStartupArtFrame({ byteLength: source.length }, 0, 0), /source ART input/)
})
test('startup ART validates every frame table row and complete payload boundaries, including unselected rotations', () => {
  const source = artwork(
    Array.from({ length: 8 }, () => ({ width: 4, height: 3 })),
    { rotations: 8 },
  )
  const table = 132 + 1024,
    last = table + 7 * 28
  for (const kind of [
    'table',
    'pixels',
    'zero-width',
    'width-limit',
    'pixel-limit',
    'empty-payload',
    'oversized-payload',
    'tail',
  ]) {
    let bytes = Buffer.from(source)
    if (kind === 'table') bytes = bytes.subarray(0, last + 27)
    if (kind === 'pixels') bytes = bytes.subarray(0, bytes.length - 1)
    if (kind === 'zero-width') bytes.writeUInt32LE(0, last)
    if (kind === 'width-limit') bytes.writeUInt32LE(16385, last)
    if (kind === 'pixel-limit') {
      bytes.writeUInt32LE(16384, last)
      bytes.writeUInt32LE(16384, last + 4)
    }
    if (kind === 'empty-payload') bytes.writeUInt32LE(0, last + 8)
    if (kind === 'oversized-payload') bytes.writeUInt32LE(0xffffffff, last + 8)
    if (kind === 'tail') bytes = Buffer.concat([bytes, Buffer.from([0])])
    assert.throws(() => api.originalStartupArtFrame(bytes, 0, 0), /source ART/, kind)
  }
})
test('startup ART bounded frame-count maximum and sliced Uint8Array inputs retain exact selection', () => {
  const bytes = artwork(Array.from({ length: 4096 }, () => ({ width: 1, height: 1 })))
  const backing = Buffer.concat([Buffer.alloc(17), bytes, Buffer.alloc(23)]),
    view = new Uint8Array(backing.buffer, backing.byteOffset + 17, bytes.length)
  assert.deepEqual(api.originalStartupArtFrame(view, 0, 4095), { width: 1, height: 1 })
  assert.throws(() => api.originalStartupArtFrame(view, 0, 4096), /source ART input/)
})
test('absent startup opt-in returns null without reading content or requiring dialogue services', async () => {
  let reads = 0
  const reader = {
    world: [],
    async readBytes() {
      reads++
      throw new Error('unexpected byte read')
    },
    async readJson() {
      reads++
      throw new Error('unexpected JSON read')
    },
  }
  assert.equal(await api.loadOriginalStartup(undefined, reader), null)
  assert.equal(await api.loadOriginalStartup(null, reader), null)
  assert.equal(reads, 0)
})
test('complete owned startup loader captures source/catalog/templates/ART and derives400Gold with4000carry without allocating objects', async () => {
  const f = fixture(),
    before = JSON.stringify(f.descriptor),
    result = await f.load()
  assert.equal(result.content.goldQuantity, 400)
  assert.equal(result.content.clothingPermission, 0)
  assert.equal(result.carryCapacity, 4000)
  assert.equal(result.content.actorId, '16086.json')
  assert.equal(result.content.sourceProfile, 'owned-starter-sequence')
  assert.deepEqual(result.templates.gold.footprint, { columns: 2, rows: 1 })
  assert.deepEqual(result.templates.clothing.footprint, { columns: 2, rows: 2 })
  assert.equal(result.templates.gold.raw.Item.weight, 1)
  assert.equal(result.templates.clothing.raw.Item.weight, 40)
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.templates.clothing.raw.Item), true)
  assert.equal(JSON.stringify(f.descriptor), before)
  assert.ok(f.jsonReads.includes('rules/social.json'))
  assert.deepEqual(
    new Set(f.jsonReads),
    new Set([
      'rules/social-module.json',
      'rules/social.json',
      'rules/starter.json',
      'source/9076.json',
      'source/8069.json',
      'source/8130.json',
      'templates/9076.json',
      'templates/8069.json',
      'templates/8130.json',
    ]),
  )
  const replay = await f.load()
  assert.equal(replay.content.identity, result.content.identity)
  f.files.get('templates/8069.json')!.fill(0)
  assert.equal(result.templates.clothing.raw.Item.weight, 40)
})
test('startup descriptor rejects unknown fields, actors, profiles, prototype mappings and unsafe paths before IO', async () => {
  for (const kind of [
    'extra',
    'version',
    'actor',
    'profile',
    'missing-template',
    'extra-template',
    'basic',
    'traversal',
    'absolute',
    'backslash',
    'colon',
    'hash',
    'inventory-rotation',
    'inventory-frame',
  ]) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'extra') d.goldQuantity = 999
    if (kind === 'version') d.version = 2
    if (kind === 'actor') d.actorId = '0'
    if (kind === 'profile') d.sourceProfile = 'bad profile'
    if (kind === 'missing-template') delete d.templates.clothing
    if (kind === 'extra-template') d.templates.extra = d.templates.gold
    if (kind === 'basic') d.templates.gold.basicPrototypeId = 9076
    if (kind === 'traversal') d.starter.path = '../starter.json'
    if (kind === 'absolute') d.starter.path = '/starter.json'
    if (kind === 'backslash') d.starter.path = 'rules\\starter.json'
    if (kind === 'colon') d.starter.path = 'rules:starter.json'
    if (kind === 'hash') d.starter.sha256 = 'A'.repeat(64)
    if (kind === 'inventory-rotation') d.templates.gold.inventoryArt.rotation = 1
    if (kind === 'inventory-frame') d.templates.gold.inventoryArt.frame = 1
    await assert.rejects(f.load(), /module declaration/, kind)
    assert.deepEqual(f.byteReads, [], kind)
  }
})
test('startup rejects missing/changed bytes, malformed hashed JSON and divergent content-identity JSON capture', async () => {
  for (const kind of ['missing', 'wrong-hash', 'malformed-json', 'json-capture', 'art-hash', 'catalog-hash']) {
    const f = fixture(),
      ref = f.descriptor.socialModule
    if (kind === 'missing') f.files.delete(ref.path)
    if (kind === 'wrong-hash') ref.sha256 = '0'.repeat(64)
    if (kind === 'malformed-json') {
      const bytes = Buffer.from('{')
      f.files.set(ref.path, bytes)
      ref.sha256 = hash(bytes)
      f.reader.readJson = async () => ({})
    }
    if (kind === 'json-capture') f.reader.readJson = async () => ({ unrelated: true })
    if (kind === 'art-hash') f.descriptor.permissionArt.sha256 = '0'.repeat(64)
    if (kind === 'catalog-hash')
      f.rewrite(ref, value => {
        value.sha256 = '0'.repeat(64)
      })
    await assert.rejects(f.load(), /missing\/changed|not JSON|capture differs/, kind)
  }
})
test('startup rejects source module/profile/world mismatch and never assumes moderate/default actor facts', async () => {
  for (const kind of [
    'social-format',
    'social-extra',
    'starter-profile',
    'world',
    'source-background',
    'source-strength',
    'source-gold-cache',
  ]) {
    const f = fixture()
    if (kind === 'social-format')
      f.rewrite(f.descriptor.socialModule, value => {
        value.format = 'other'
      })
    if (kind === 'social-extra')
      f.rewrite(f.descriptor.socialModule, value => {
        value.extra = true
      })
    if (kind === 'starter-profile') f.descriptor.sourceProfile = 'owned-other-starter'
    if (kind === 'world') f.reader.world = []
    if (kind.startsWith('source-')) {
      const bytes = JSON.parse(f.files.get('rules/social.json')!.toString('utf8')),
        fields = bytes.actors[0].fields
      if (kind === 'source-background') fields.PC_BACKGROUND = 1
      if (kind === 'source-strength') {
        const cell = fields.CRITTER_STAT_BASE_IDX.entries[0]
        cell.bytes = '09000000'
        cell.value = cell.bytes
      }
      if (kind === 'source-gold-cache') fields.CRITTER_GOLD = undefined
      f.files.set('rules/social.json', Buffer.from(JSON.stringify(bytes)))
      f.rewrite(f.descriptor.socialModule, value => {
        value.sha256 = hash(f.files.get('rules/social.json')!)
      })
    }
    await assert.rejects(f.load(), /social|profile|schema|field|catalog|carrying|starting|world|actor|registry/i, kind)
  }
})
test('startup compares decoded ART dimensions and source IDs, then rejects source/runtime/template drift', async () => {
  for (const kind of [
    'body-dimensions',
    'inventory-dimensions',
    'body-identity',
    'facts-format',
    'facts-art',
    'raw-weight',
    'raw-components',
    'clothing-profile',
  ]) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'body-dimensions') d.permissionArt.width++
    if (kind === 'inventory-dimensions') d.templates.gold.inventoryArt.height++
    if (kind === 'body-identity') d.permissionArt.rawId++
    if (kind === 'facts-format')
      f.rewrite(d.templates.gold.sourceFacts, value => {
        value.format = 'openarcanum-original-starting-clothing'
      })
    if (kind === 'facts-art')
      f.rewrite(d.templates.gold.sourceFacts, value => {
        value.fields.ITEM_INV_AID++
      })
    if (kind === 'raw-weight')
      f.rewrite(d.templates.gold.runtime, value => {
        value.Item.weight = 99
      })
    if (kind === 'raw-components')
      f.rewrite(d.templates.gold.runtime, value => {
        value.Critter = { goldId: null }
      })
    if (kind === 'clothing-profile')
      f.rewrite(d.templates.clothing.sourceFacts, value => {
        value.sourceSha256 = '0'.repeat(64)
      })
    await assert.rejects(f.load(), /source|dimensions|identity|projection|components|clothing/, kind)
  }
})
test('startup owns checked JSON bytes before awaiting the independent JSON capture', async () => {
  const expected = await fixture().load()
  for (const target of ['rules/social-module.json', 'templates/9076.json']) {
    const f = fixture(),
      original = f.reader.readJson,
      backing = f.files.get(target)!,
      originalBytes = Buffer.from(backing)
    let mutated = false
    f.reader.readJson = async filename => {
      const captured = await original(filename)
      if (filename === target) {
        await Promise.resolve()
        backing.fill(0)
        mutated = true
      }
      return captured
    }
    const actual = await f.load()
    assert.equal(mutated, true, target)
    assert.notDeepEqual(backing, originalBytes, target)
    assert.equal(actual.content.identity, expected.content.identity, target)
    assert.deepEqual(actual.templates, expected.templates, target)
  }
})
test('startup owns nested starter source bytes while parallel clothing reads remain pending', async () => {
  const f = fixture(),
    expected = await fixture().load(),
    read = f.reader.readBytes
  const background = f.files.get('source/background.mes')!,
    before = Buffer.from(background)
  let pendingClothingRead = false,
    mutated = false
  f.reader.readBytes = async filename => {
    if (filename === 'source/8069.json' && !pendingClothingRead) {
      pendingClothingRead = true
      // The background read and its hash have completed, while Promise.all
      // still waits for this independent clothing source read.
      await new Promise<void>(resolve => setImmediate(resolve))
      background.fill(0)
      mutated = true
    }
    return read(filename)
  }
  const actual = await f.load()
  assert.equal(mutated, true)
  assert.notDeepEqual(background, before)
  assert.equal(actual.content.goldQuantity, 400)
  assert.equal(actual.content.identity, expected.content.identity)
  assert.deepEqual(actual.templates, expected.templates)
})
