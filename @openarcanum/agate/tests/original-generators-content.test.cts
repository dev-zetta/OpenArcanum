// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored binary fixtures; no retail objects or artwork.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/authority/OriginalGenerators.ts'",
      resolveDir: root,
      sourcefile: 'owned-generator-content.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const { originalGeneratorFixture, native, oid, sparse, ids } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
const fixture = () => originalGeneratorFixture(api)
test('absent source generator declaration does not access source data', async () => {
  const reader = {
    async readBytes() {
      throw new Error('unexpected')
    },
    async readJson() {
      throw new Error('unexpected')
    },
  }
  assert.equal(await api.loadOriginalGenerators(undefined, reader), null)
  assert.equal(await api.loadOriginalGenerators(null, reader), null)
})
test('shared readers keep thin converter exports and all original native type layouts', () => {
  const fs = require('node:fs') as typeof import('node:fs')
  for (const name of ['OriginalObject', 'OriginalEntityProjection'])
    assert.ok(
      fs
        .readFileSync(path.resolve(__dirname, `../../asset-converter/lib/src/maps/${name}.cts`), 'utf8')
        .includes(`export * from '@openarcanum/original-formats/maps/${name}'`),
    )
  for (const schema of formats.ORIGINAL_OBJECT_SCHEMAS) {
    const p = native(schema.name, 123, 'owned/full.pro', 'prototype', {})
    assert.deepEqual(formats.encodeOriginalObject(p.record), p.bytes)
  }
})
test('complete source admission reparses bytes, preserves null slots/caches/quarantine, and hashes actual sanitized presentation', async () => {
  const f = fixture(),
    before = JSON.stringify(f.descriptor),
    result = await f.load()
  assert.equal(result.copySource.children.length, 7)
  assert.equal(result.copySource.npc.slots[9].scriptId, 'arcanum:2816')
  assert.deepEqual(result.copySource.npc.slots[35], { scriptId: null, flags: 3, counters: [4, 3, 2, 1] })
  assert.equal(result.copySource.npc.raw.Critter.goldId, null)
  assert.equal(result.copySource.npc.raw.Critter.arrowsId, f.descriptor.children[6].sourceId)
  assert.equal(result.copySource.npc.raw.Visual.classes.current.race, 'Human')
  assert.equal(result.copySource.npc.raw.Critter.stats.race, 'Human')
  assert.equal(result.reviewedUnlistedItems.length, 1)
  assert.equal(result.reviewedUnlistedItems[0].raw.Item.invLocation, 1004)
  assert.ok(!result.sourceIds.includes(result.reviewedUnlistedItems[0].sourceId))
  assert.equal(result.definition.packedData, -1200603008)
  assert.equal(result.definition.npcFlags, 6815810)
  assert.deepEqual(result.artFrame, { rotation: 4, frame: 0, width: 3, height: 4, hotspot: [1, 3] })
  assert.equal(result.birthTileWading, false)
  assert.match(result.templateHash, /^[0-9a-f]{64}$/)
  assert.equal(Object.isFrozen(result.copySource.npc.raw), true)
  assert.equal(Object.isFrozen(result.effectiveFields), true)
  assert.equal(JSON.stringify(f.descriptor), before)
  assert.ok(f.jsonReads.includes(f.descriptor.seed.runtime.path))
  assert.equal((await f.load()).identity, result.identity)
  f.reader.entities.get(f.descriptor.seed.sourceId).base.nameIndex = 99
  assert.equal(result.copySource.npc.raw.Base.nameIndex, 0)
})
test('strict declaration rejects unknown fields, unsafe paths, duplicate members and unsupported profile before admission', async () => {
  for (const kind of [
    'unknown',
    'version',
    'profile',
    'path',
    'extra-child',
    'duplicate-child',
    'duplicate-art',
    'prototype',
    'unknown-art-family',
  ]) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'unknown') d.callerReviewed = true
    if (kind === 'version') d.version = 2
    if (kind === 'profile') d.sourceProfile = 'packed-native-parity'
    if (kind === 'path') d.seed.source.path = '../source.mob'
    if (kind === 'extra-child') d.children.push(d.children[0])
    if (kind === 'duplicate-child') d.children[1] = d.children[0]
    if (kind === 'duplicate-art') d.visualSources.arts.push(d.visualSources.arts[0])
    if (kind === 'prototype') d.prototypes[0].prototypeId = 17140
    if (kind === 'unknown-art-family') d.visualSources.arts[0].rawId = 0x40000000
    await assert.rejects(f.load(), /Original generators|Original NPC copy/, kind)
  }
})
test('rehashing forged complete facts cannot bypass native source/spans/inheritance validation', async () => {
  for (const kind of ['field', 'span', 'presence', 'source-hash', 'prototype', 'effective-null', 'extra-field']) {
    const f = fixture()
    f.rewrite(f.descriptor.seed.facts, value => {
      if (kind === 'field') value.mobile.fields.NPC_WAIT = 9
      if (kind === 'span') value.mobile.fieldSpans.NPC_FLAGS.offset++
      if (kind === 'presence') value.mobile.fieldSpans.LOCATION.presence = 0
      if (kind === 'source-hash') value.mobile.sourceSha256 = '0'.repeat(64)
      if (kind === 'prototype') value.prototype.fields.NAME = 99
      if (kind === 'effective-null') value.effectiveFields.CRITTER_GOLD = { kind: 'null', raw: '0'.repeat(48) }
      if (kind === 'extra-field') value.effectiveFields.UNREVIEWED_FIELD = 0
    })
    await assert.rejects(f.load(), /native source|native inheritance/, kind)
  }
})
test('rehashing runtime aliases or adding capability cannot replace original initialization semantics', async () => {
  for (const kind of [
    'inventory-source',
    'child-order',
    'cache',
    'parent',
    'art-fallback',
    'capability',
    'extra-component',
    'prototype-alias',
  ]) {
    const f = fixture(),
      ref =
        kind === 'parent'
          ? f.descriptor.children[0].runtime
          : kind === 'prototype-alias'
            ? f.descriptor.prototypes[0].runtime
            : f.descriptor.seed.runtime
    f.rewrite(ref, value => {
      if (kind === 'inventory-source') value.Critter.inventorySource = 5
      if (kind === 'child-order') value.Critter.inventory.reverse()
      if (kind === 'cache') value.Critter.goldId = f.descriptor.children[0].sourceId
      if (kind === 'parent') value.Item.parent = null
      if (kind === 'art-fallback') value.Visual.classes.current.race = 'Elf'
      if (kind === 'capability') value.Critter.equipmentSupported = true
      if (kind === 'extra-component') value.Authority = {}
      if (kind === 'prototype-alias') value.Npc.generatorData = -1
    })
    await assert.rejects(f.load(), /projection differs/, kind)
  }
})
test('source admission rejects wrong loaded identity, metadata or aliases even when JSON is valid', async () => {
  for (const kind of ['missing', 'duplicate-world', 'role', 'map', 'component', 'capability', 'pose', 'parent']) {
    const f = fixture(),
      id = f.descriptor.seed.sourceId,
      entity = f.reader.entities.get(id)
    if (kind === 'missing') f.reader.entities.delete(id)
    if (kind === 'duplicate-world') f.reader.world.push(f.reader.world[0])
    if (kind === 'role') f.reader.world[0].role = 'controlled-prototype'
    if (kind === 'map') f.reader.world[0].mapId = 'Elsewhere'
    if (kind === 'component') entity.components.pop()
    if (kind === 'capability') entity.critter.equipmentSupported = true
    if (kind === 'pose') entity.base.location.x++
    if (kind === 'parent') f.reader.entities.get(f.descriptor.children[0].sourceId).item.parent = null
    await assert.rejects(f.load(), /loaded|ECS|duplicate/, kind)
  }
})
test('birth metadata and ART bounds are computed from source bytes, not caller booleans', async () => {
  for (const kind of [
    'wading',
    'metadata',
    'raw-tile',
    'location',
    'sector',
    'art-filename',
    'art-pixels',
    'missing-mask',
    'unused-art',
  ]) {
    const f = fixture(),
      d = f.descriptor
    if (kind === 'wading') d.birthTile.wading = true
    if (kind === 'metadata') d.birthTile.metadata = 2
    if (kind === 'raw-tile') d.birthTile.rawId++
    if (kind === 'location') d.birthTile.location[0]++
    if (kind === 'sector') d.birthTile.sourceEntry = 'owned/1.sec'
    if (kind === 'art-filename') d.visualSources.arts[0].sourceEntry = 'art/critter/wrong.ART'
    if (kind === 'art-pixels') {
      const ref = d.visualSources.arts[0].file,
        b = Buffer.from(f.files.get(ref.path)!)
      b[b.length - 1] = 18
      f.files.set(ref.path, b)
    }
    if (kind === 'missing-mask') {
      const ref = d.visualSources.missingArt,
        b = Buffer.from(f.files.get(ref.path)!)
      b.writeUInt32LE(0xffffffff, 4)
      f.files.set(ref.path, b)
      ref.sha256 = hash(b)
    }
    if (kind === 'unused-art') d.visualSources.arts.push({ ...d.visualSources.arts[1], rawId: 603987969 })
    await assert.rejects(f.load(), /birth|ART|art|input|mask|Original/, kind)
  }
})
test('captured JSON must equal owned hashed bytes and retained result does not alias reader buffers', async () => {
  const f = fixture(),
    old = f.reader.readJson
  f.reader.readJson = async p => {
    const value = await old(p)
    if (p === f.descriptor.seed.facts.path) value.mobile.fields.NAME = 999
    return value
  }
  await assert.rejects(f.load(), /JSON changed during capture/)
  const g = fixture(),
    result = await g.load()
  for (const b of g.files.values()) b.fill(0)
  assert.equal(result.copySource.npc.raw.Base.type, 'Npc')
  assert.deepEqual(result.artFrame.hotspot, [1, 3])
})
test('actual native unsupported script/initializer changes still reject after source/facts/runtime are consistently re-imported', async () => {
  for (const kind of ['auto-level', 'attachment', 'inventory-source']) {
    const f = fixture(),
      d = f.descriptor.seed,
      old = f.records[0],
      fields = structuredClone(old.fields)
    if (kind === 'auto-level') fields.CRITTER_AUTO_LEVEL_SCHEME = 93
    if (kind === 'inventory-source') fields.CRITTER_INVENTORY_SOURCE = 5
    if (kind === 'attachment') {
      const state = Buffer.alloc(12)
      state.writeInt32LE(99, 8)
      fields.SCRIPTS_IDX = sparse(12, [{ slot: 0, bytes: state }])
    }
    const b = formats.encodeOriginalObject({ ...old, fields }),
      parsed = formats.parseOriginalMobile(b, old.sourceEntry)
    f.files.set(d.source.path, b)
    d.source.sha256 = hash(b)
    f.rewrite(d.facts, value => {
      value.mobile = parsed
      value.effectiveFields = formats.resolveOriginalEntityFields(parsed, value.prototype)
    })
    if (kind === 'auto-level' || kind === 'inventory-source') {
      const property = kind === 'auto-level' ? 'levelScheme' : 'inventorySource',
        value = kind === 'auto-level' ? 93 : 5
      f.rewrite(d.runtime, raw => {
        raw.Critter[property] = value
      })
      f.reader.entities.get(d.sourceId).critter[property] = value
    }
    await assert.rejects(f.load(), /initialization branch|script attachment|inventory\/cache identity/, kind)
  }
})
test('source terrain wading is derived positively and any same-tile native callback rejects bounded initialization', async () => {
  const f = fixture(),
    ref = f.descriptor.birthTile.tileNames,
    bytes = Buffer.from('{0}{own 5}\n{200}{own/s 5}')
  f.files.set(ref.path, bytes)
  ref.sha256 = hash(bytes)
  f.descriptor.birthTile.metadata = 2
  f.descriptor.birthTile.wading = true
  assert.equal((await f.load()).birthTileWading, true)
  const g = fixture(),
    tile = g.descriptor.birthTile,
    sector = formats.parseOriginalSector(g.files.get(tile.sector.path)!, tile.sourceEntry),
    location = 10 * 64 + 12
  const withHook = formats.encodeOriginalSector({
    ...sector,
    tileScripts: [
      {
        ordinal: 0,
        nodeFlags: 0,
        location,
        x: 12,
        y: 10,
        flags: 0,
        counters: 0,
        scriptId: 44,
        next: 0,
        source: { offset: 0, length: 24 },
      },
    ],
  })
  g.files.set(tile.sector.path, withHook)
  tile.sector.sha256 = hash(withHook)
  await assert.rejects(g.load(), /absence of callback differs/)
})
test('final admission rechecks earlier source ECS and world metadata after asynchronous content reads', async () => {
  for (const kind of ['alias', 'registry', 'world']) {
    const f = fixture(),
      read = f.reader.readBytes,
      id = f.descriptor.seed.sourceId
    f.reader.readBytes = async p => {
      const value = await read(p)
      if (p === f.descriptor.birthTile.tileNames.path) {
        if (kind === 'alias') f.reader.entities.get(id).critter.inventorySource = 5
        if (kind === 'registry') f.reader.entities.delete(id)
        if (kind === 'world') f.reader.world[0].prototype = 17140
      }
      return value
    }
    await assert.rejects(f.load(), /changed during capture/, kind)
  }
})

test('source-facing list/flag/location adapters preserve native alias comparison', async () => {
  const f = fixture(),
    entity = f.reader.entities.get(f.descriptor.seed.sourceId)
  entity.npc.waypoints = {
    toPlainObject() {
      return []
    },
  }
  assert.equal((await f.load()).sourceIds.length, 8)
  entity.npc.waypoints = {
    toPlainObject() {
      return [[1, 2]]
    },
  }
  await assert.rejects(f.load(), /loaded ECS/)
})

test('converter compatibility wrappers resolve the same compiled shared function instances', async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents:
        "export * from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';export * as projection from './@openarcanum/asset-converter/lib/src/maps/OriginalEntityProjection.cts'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    external: ['@openarcanum/original-formats/*'],
  })
  const compiled = new Module(__filename + '.shared.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.shared.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0].text, compiled.filename)
  const exported = compiled.exports as typeof formats & { projection: typeof formats }
  assert.equal(exported.parseOriginalMobile, formats.parseOriginalMobile)
  assert.equal(exported.projection.prepareOriginalEntityRegion, formats.prepareOriginalEntityRegion)
})
