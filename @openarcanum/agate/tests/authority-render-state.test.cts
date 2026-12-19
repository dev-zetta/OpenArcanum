// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as RenderState} from './server/authority/AuthorityRenderState';
    export {default as Manager} from './shared/entity/Manager'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalObjectColor';
    export {executeOriginalPositionRefresh} from './server/authority/OriginalPositionRefresh';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-render147-state.ts',
      loader: 'ts',
    },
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
async function fixture(prefix = 'owned') {
  const documents: any = {
      16086: {
        Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: ['Dynamic'] },
        Visual: { flags: [] },
      },
      15095: {
        Base: { type: 'Generic', prototype: 15095, location: [7, 8], offset: [0, 0], flags: [] },
        Visual: { flags: [] },
      },
    },
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const a: any = { id: 'A', entityManager: manager, world: { events } },
    b: any = { id: 'B', entityManager: manager, world: { events } },
    maps = new Map([
      ['A', a],
      ['B', b],
    ])
  api.bindAuthorityWorld(maps, a)
  const player = await manager.newEntity('0', { Base: { prototype: 16086 } }),
    other = await manager.newEntity(`${prefix}:item`, { Base: { prototype: 15095 } })
  player.sourcePath = '16086.json'
  player.map = a
  other.sourcePath = 'owned-generic.json'
  other.map = b
  const service = new api.RenderState({ manager, maps, identity: 'a'.repeat(64) }),
    rows = () => [
      { actor: player, key: 'controlled:pc:1', initialWord: 0x06000011 },
      { actor: other, key: 'modern:generic:1', initialWord: 0x81234567 },
    ]
  for (const row of rows()) service.bind(row.actor, row.key, row.initialWord)
  return {
    manager,
    maps,
    a,
    b,
    player,
    other,
    service,
    rows,
    documents,
    close() {
      service.dispose()
      for (const e of [...manager.entities.values()]) manager.removeEntity(e)
    },
  }
}
test('one uint32 owner preserves every bit and never mutates physical Base or Visual flags', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const base = f.player.base.flags.toPlainObject(),
    visual = f.player.visual.flags.toPlainObject()
  assert.equal(f.service.read(f.player), 0x06000011)
  assert.equal(f.service.read(f.other), 0x81234567)
  f.service.write(f.player, 0xffffffff)
  assert.equal(f.service.read(f.player), 0xffffffff)
  assert.equal(f.service.key(f.player), 'controlled:pc:1')
  assert.deepEqual(f.player.base.flags.toPlainObject(), base)
  assert.deepEqual(f.player.visual.flags.toPlainObject(), visual)
  for (const word of [-1, 0x100000000, NaN, 1.5, undefined])
    assert.throws(() => f.service.write(f.player, word), /unsigned/)
})
test('known creation words are mandatory and an arbitrary string key never grants another allocation', async t => {
  const f = await fixture(),
    foreign = await fixture('foreign')
  t.after(() => f.close())
  t.after(() => foreign.close())
  const extra = await f.manager.newEntity('extra', { Base: { prototype: 15095 } })
  extra.sourcePath = 'extra.json'
  extra.map = f.a
  assert.throws(() => f.service.bind(extra, 'modern:extra', undefined), /explicit unsigned/)
  assert.equal(f.service.has(extra), false)
  assert.throws(() => f.service.read(extra), /no admitted/)
  f.service.bind(extra, 'modern:extra', 0)
  assert.equal(f.service.read(extra), 0, 'explicit proved zero is distinct from missing input')
  assert.throws(() => f.service.bind(foreign.other, 'modern:foreign', 1), /exact world/)
  assert.throws(() => f.service.bind(extra, 'modern:duplicate', 1), /duplicate/)
})
test('multiple writes are one reversible participant and canonical map moves do not invalidate the allocation', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const tx = f.service.prepareWrites([
    { actor: f.player, word: 0x80000001 },
    { actor: f.other, word: 0x42 },
  ])
  assert.equal(f.service.read(f.player), 0x06000011)
  tx.preflightApply()
  f.player.map = f.b
  tx.apply()
  assert.equal(f.service.read(f.player), 0x80000001)
  assert.equal(f.service.read(f.other), 0x42)
  tx.preflightRollback()
  tx.rollback()
  f.player.map = f.a
  assert.equal(f.service.read(f.player), 0x06000011)
  assert.equal(f.service.read(f.other), 0x81234567)
  tx.discard()
})
test('a later owner review cannot make apply overwrite a newer render word', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const writes = [{ actor: f.player, word: 0x41, color: 0x123456 }]
  const candidate = f.service.prepareWrites(writes)
  f.service.reviewCandidates(candidate, writes)
  candidate.preflight()
  const prototypes = f.manager.prototypes,
    get = prototypes.get
  let changed = false
  prototypes.get = function (key: string) {
    if (key === '15095' && !changed) {
      changed = true
      f.service.write(f.player, 0x42)
    }
    return get.call(this, key)
  }
  try {
    assert.throws(() => candidate.apply(), /superseded during apply/)
  } finally {
    delete prototypes.get
  }
  candidate.discard()
  assert.equal(changed, true)
  assert.equal(f.service.read(f.player), 0x42)
  assert.equal(f.service.hasAdmittedObjectColors(), false)

  const retry = f.service.prepareWrites(writes)
  retry.preflight()
  retry.apply()
  assert.equal(f.service.read(f.player), 0x41)
  assert.equal(f.service.readColor(f.player), 0x123456)
  assert.equal(f.service.hasAdmittedObjectColors(), true)
  retry.preflightRollback()
  retry.rollback()
  retry.discard()
  assert.equal(f.service.read(f.player), 0x42)
  assert.equal(f.service.hasAdmittedObjectColors(), false)
})
test('a staged real Manager birth binds only after common registration and rolls back before allocation release', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const allocation = f.manager.stageEntity('authority:item:1', { Base: { prototype: 15095 } }),
    entity = allocation.entity
  entity.sourcePath = 'authority:item:1'
  entity.map = f.a
  const registration = f.manager.prepareStagedEntities([allocation]),
    rows = [...f.rows(), { actor: entity, key: 'birth:1:incarnation1', initialWord: 0xa0000042 }],
    tx = f.service.prepareBindings(rows, registration)
  assert.equal(f.service.has(entity), false)
  tx.preflight()
  assert.throws(() => tx.apply(), /installed registration/)
  registration.apply()
  tx.apply()
  assert.equal(f.service.read(entity), 0xa0000042)
  tx.preflightRollback()
  tx.rollback()
  registration.rollback()
  allocation.dispose()
  assert.equal(f.service.has(entity), false)
  assert.equal(f.service.read(f.player), 0x06000011)
  tx.discard()
})
test('complete binding replacement initializes a new explicit activation key without retaining the earlier word', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.service.write(f.other, 0xffffffff)
  const rows = f.rows()
  rows[1] = { actor: f.other, key: 'modern:generic:2', initialWord: 0x45 }
  const tx = f.service.prepareBindings(rows)
  tx.preflight()
  tx.apply()
  tx.publish()
  tx.discard()
  assert.equal(f.service.key(f.other), 'modern:generic:2')
  assert.equal(f.service.read(f.other), 0x45)
  assert.equal(
    f.service.snapshot().words.some((row: any) => row.key === 'modern:generic:1'),
    false,
  )
})
test('one complete population candidate retires omitted words and installs newborn plus existing-owner writes', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const allocation = f.manager.stageEntity('population:new', { Base: { prototype: 15095 } }),
    entity = allocation.entity
  entity.sourcePath = 'population:new'
  const registration = f.manager.prepareStagedEntities([allocation]),
    rows = [f.rows()[0], { actor: entity, key: 'birth:population:1', initialWord: 0x40, mapId: 'A' }],
    tx = f.service.prepareBindings(rows, registration, [
      { actor: f.player, word: 0xf0000001 },
      { actor: entity, word: 0x80000040 },
    ])
  f.service.reviewCandidates(tx, [
    { actor: f.player, word: 0xf0000001 },
    { actor: entity, word: 0x80000040 },
  ])
  assert.equal(f.service.read(f.other), 0x81234567)
  assert.equal(f.service.has(entity), false)
  tx.preflight()
  registration.apply()
  entity.map = f.a
  tx.apply()
  assert.equal(f.service.has(f.other), false)
  assert.equal(f.service.read(entity), 0x80000040)
  assert.equal(f.service.read(f.player), 0xf0000001)
  tx.preflightRollback()
  tx.rollback()
  registration.rollback()
  allocation.dispose()
  tx.discard()
  assert.equal(f.service.read(f.other), 0x81234567)
  assert.equal(f.service.read(f.player), 0x06000011)
  assert.equal(f.service.has(entity), false)
})
test('complete-population writes cannot target a retired allocation or supply duplicate or invalid words', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const rows = [f.rows()[0]],
    before = f.service.snapshot()
  assert.throws(() => f.service.prepareBindings(rows, undefined, [{ actor: f.other, word: 1 }]), /omitted candidate/)
  assert.throws(
    () =>
      f.service.prepareBindings(rows, undefined, [
        { actor: f.player, word: 1 },
        { actor: f.player, word: 2 },
      ]),
    /unique unsigned/,
  )
  assert.throws(
    () => f.service.prepareBindings(rows, undefined, [{ actor: f.player, word: 0x100000000 }]),
    /unique unsigned/,
  )
  assert.deepEqual(f.service.snapshot(), before)
})
test('fresh checkpoint restore remaps stable render keys to genuine fresh allocations with exact words', async t => {
  const old = await fixture('old'),
    fresh = await fixture('fresh')
  t.after(() => old.close())
  t.after(() => fresh.close())
  old.service.write(old.player, 0x87654321)
  old.service.write(old.other, 0x020000ff)
  const saved = old.service.snapshot(),
    tx = fresh.service.prepareRestore(saved, fresh.rows())
  assert.equal(Object.isFrozen(saved), true)
  assert.equal(Object.isFrozen(saved.words[0]), true)
  tx.preflight()
  tx.apply()
  assert.equal(fresh.service.read(fresh.player), 0x87654321)
  assert.equal(fresh.service.read(fresh.other), 0x020000ff)
  assert.equal(old.other === fresh.other, false, 'fresh physical allocation')
  tx.rollback()
  assert.equal(fresh.service.read(fresh.player), 0x06000011)
  tx.discard()
})
test('restore rejects changed union duplicate keys unknown bits types and accessor data without partial writes', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const saved = f.service.snapshot(),
    mutations = [
      (v: any) => {
        v.words.pop()
      },
      (v: any) => {
        v.words.push(v.words[0])
      },
      (v: any) => {
        v.words[0].key = 'foreign'
      },
      (v: any) => {
        v.words[0].word = -1
      },
      (v: any) => {
        v.identity = 'b'.repeat(64)
      },
    ]
  for (const mutate of mutations) {
    const v = structuredClone(saved)
    mutate(v)
    assert.throws(() => f.service.prepareRestore(v, f.rows()), /binding|omitted|identity/)
  }
  const getter = structuredClone(saved)
  let touched = 0
  Object.defineProperty(getter.words[0], 'word', {
    get() {
      touched++
      return 7
    },
  })
  assert.throws(() => f.service.prepareRestore(getter, f.rows()), /own checkpoint/)
  assert.equal(touched, 0)
  assert.equal(f.service.read(f.player), 0x06000011)
  assert.equal(f.service.read(f.other), 0x81234567)
})
test('component prototype source path and map identity changes reject an existing binding', async t => {
  for (const kind of ['base', 'visual', 'prototype', 'source', 'map'] as const) {
    const f = await fixture()
    t.after(() => f.close())
    const e = f.player,
      base = e.base,
      visual = e.visual,
      prototype = f.manager.prototypes.get('16086'),
      source = e.sourcePath,
      map = e.map
    if (kind === 'base') e.base = Object.create(base)
    if (kind === 'visual') e.visual = Object.create(visual)
    if (kind === 'prototype') f.manager.prototypes.set('16086', Object.create(prototype))
    if (kind === 'source') e.sourcePath = 'replaced.json'
    if (kind === 'map') e.map = { ...map }
    assert.throws(() => f.service.read(e), /allocation|component/)
    assert.equal(f.service.has(e), false)
    e.base = base
    e.visual = visual
    f.manager.prototypes.set('16086', prototype)
    e.sourcePath = source
    e.map = map
  }
})
test('pooled Entity reuse cannot inherit its old render word or stable key', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const entity = f.other,
    id = entity.id,
    source = entity.sourcePath
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 15095 } })
  replacement.sourcePath = source
  replacement.map = f.b
  assert.equal(replacement === entity, true, 'real pooled Entity reuse')
  assert.equal(f.service.has(replacement), false)
  assert.throws(() => f.service.read(replacement), /allocation|lease/)
  assert.throws(() => f.service.prepareBindings(f.rows()), /allocation|lease/)
})
test('publication releases a retained participant and later writes invalidate prepared ABA candidates', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const a = f.service.prepareWrites([{ actor: f.player, word: 0x41 }]),
    b = f.service.prepareWrites([{ actor: f.player, word: 0x42 }])
  assert.throws(() => a.apply(), /early preflight/)
  a.preflight()
  b.preflight()
  a.apply()
  a.rollback()
  assert.throws(() => b.apply(), /expired|superseded/)
  a.discard()
  b.discard()
  const c = f.service.prepareWrites([{ actor: f.player, word: 0x43 }])
  c.preflight()
  c.apply()
  c.publish()
  c.discard()
  c.discard()
  assert.equal(f.service.read(f.player), 0x43)
  assert.throws(() => c.rollback(), /expired/)
  const d = f.service.prepareWrites([{ actor: f.player, word: 0x44 }])
  d.preflight()
  f.service.write(f.player, 0x45)
  assert.throws(() => d.apply(), /expired|superseded/)
  d.discard()
  assert.equal(f.service.read(f.player), 0x45)
})
test('all eighteen native families can own render147 without converting it to a lossy Flags enum', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const names = [
    'Wall',
    'Portal',
    'Container',
    'Scenery',
    'Projectile',
    'Weapon',
    'Ammo',
    'Armor',
    'Gold',
    'Food',
    'Scroll',
    'Key',
    'KeyRing',
    'Written',
    'Generic',
    'Pc',
    'Npc',
    'Trap',
  ]
  for (const [index, type] of names.entries()) {
    const prototype = 20000 + index
    f.documents[prototype] = { Base: { type, prototype, location: [1, 2], offset: [0, 0], flags: [] } }
    await f.manager.loadPrototype(String(prototype), String(prototype))
    const e = await f.manager.newEntity('native:' + index, { Base: { prototype } })
    e.sourcePath = 'native/' + index + '.json'
    e.map = f.a
    const word = (0x80000000 | (1 << index)) >>> 0
    f.service.bind(e, 'native-type:' + index, word)
    assert.equal(f.service.read(e), word)
  }
})
test('full refresh and light synchronization share one current render word and final overwrite preserves the ENTRY mask', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const handle = { low: 10, high: 0 },
    zero = { low: 0, high: 0 },
    seen: number[] = [],
    host: any = {
      assertCurrent() {
        f.service.read(f.player)
      },
      readFlags: () => 0,
      readRenderFlags: () => f.service.read(f.player),
      readLocation: () => ({ low: 6, high: 5 }),
      readTypeId: () => 15,
      mode0RenderWriteSuppressed: () => false,
      editor: () => false,
      sinkable: () => false,
      setWading() {},
      clearWading() {},
      writeFlags() {},
      isLocalPc: () => true,
      townmap() {},
      roof() {},
      wall() {},
      camera() {},
      jump() {},
      tileUse() {},
      selected: () => zero,
      localPc: () => handle,
      selectedRefresh() {},
      sectorNotification() {},
      synchronizeLights() {
        f.service.write(f.player, (f.service.read(f.player) | 0x80000000) >>> 0)
        seen.push(f.service.read(f.player))
      },
      writeRenderFlags(_h: any, word: number) {
        f.service.write(f.player, word)
      },
      invalidate() {
        seen.push(f.service.read(f.player))
      },
    }
  api.executeOriginalPositionRefresh(handle, 2, host)
  assert.deepEqual(seen, [0x86000011, 0x11])
  assert.equal(f.service.snapshot().words.find((row: any) => row.key === 'controlled:pc:1').word, 0x11)
})
test('teardown expires words prepared callbacks and saved lookup while retained DTOs contain no entity graph', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const tx = f.service.prepareWrites([{ actor: f.player, word: 1 }]),
    snapshot = f.service.snapshot()
  tx.preflight()
  f.service.dispose()
  f.service.dispose()
  assert.throws(() => f.service.read(f.player), /disposed/)
  assert.throws(() => tx.apply(), /disposed/)
  assert.throws(() => tx.preflightRollback(), /disposed/)
  assert.deepEqual(Object.keys(snapshot).sort(), ['format', 'identity', 'version', 'words'])
  assert.equal(JSON.stringify(snapshot).includes('components'), false)
})
test('partial binding and writes share one candidate while preserving unrelated words and genuine registration', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const allocation = f.manager.stageEntity('born', { Base: { prototype: 15095 } }),
    entity = allocation.entity
  entity.sourcePath = 'born'
  entity.map = f.a
  const registration = f.manager.prepareStagedEntities([allocation]),
    tx = f.service.prepareChanges(
      {
        bind: [{ actor: entity, key: 'birth:partial:1', initialWord: 0x80 }],
        writes: [
          { actor: entity, word: 0x80000080 },
          { actor: f.player, word: 0x55 },
        ],
      },
      registration,
    )
  f.service.reviewCandidate(tx, entity, 0x80000080)
  assert.throws(() => f.service.reviewCandidate({ ...tx }, entity, 0x80000080), /unminted/)
  assert.throws(() => f.service.reviewCandidate(tx, entity, 0x81), /word or allocation/)
  tx.preflight()
  registration.apply()
  tx.apply()
  assert.equal(f.service.read(entity), 0x80000080)
  assert.equal(f.service.read(f.other), 0x81234567)
  f.service.reviewCandidate(tx, f.player, 0x55)
  tx.rollback()
  registration.rollback()
  allocation.dispose()
  tx.discard()
  assert.equal(f.service.read(f.player), 0x06000011)
  assert.equal(f.service.has(entity), false)
  assert.throws(() => f.service.reviewCandidate(tx, f.player, 0x55), /unminted|superseded/)
})
test('a genuine pending allocation may be unplaced until registration but requires its declared canonical destination at apply', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const allocation = f.manager.stageEntity('unplaced', { Base: { prototype: 15095 } }),
    entity = allocation.entity
  entity.sourcePath = 'unplaced'
  const registration = f.manager.prepareStagedEntities([allocation]),
    input = { actor: entity, key: 'birth:unplaced', initialWord: 0x80, mapId: 'A' }
  f.manager.assertStagedEntityRegistration(entity, registration)
  let fakePreflight = 0
  const fake = {
    ...registration,
    preflight() {
      fakePreflight++
    },
  }
  assert.throws(() => f.manager.assertStagedEntityRegistration(entity, fake), /genuine/)
  assert.throws(() => f.service.prepareChanges({ bind: [input] }, fake), /genuine/)
  assert.throws(() => f.service.prepareBindings([...f.rows(), input], fake), /genuine/)
  const saved = structuredClone(f.service.snapshot())
  saved.words.push({ key: input.key, word: input.initialWord })
  assert.throws(() => f.service.prepareRestore(saved, [...f.rows(), input], fake), /genuine/)
  const empty = f.manager.prepareStagedEntities([]),
    emptyFake = {
      ...empty,
      preflight() {
        fakePreflight++
      },
    }
  assert.throws(() => f.manager.assertStagedRegistration(emptyFake), /genuine/)
  assert.throws(() => f.service.prepareChanges({ writes: [{ actor: f.player, word: 0x10 }] }, emptyFake), /genuine/)
  assert.throws(() => f.service.prepareBindings(f.rows(), emptyFake), /genuine/)
  assert.throws(() => f.service.prepareRestore(f.service.snapshot(), f.rows(), emptyFake), /genuine/)
  assert.equal(fakePreflight, 0, 'unminted callback must never run, including empty and full restore paths')
  f.manager.assertStagedRegistration(empty)
  const emptyCandidate = f.service.prepareChanges({ writes: [{ actor: f.player, word: 0x10 }] }, empty)
  emptyCandidate.discard()
  empty.rollback()
  assert.throws(
    () => f.service.prepareChanges({ bind: [{ ...input, mapId: undefined }] }, registration),
    /world allocation/,
  )
  entity.map = { ...f.a }
  assert.throws(() => f.service.prepareChanges({ bind: [input] }, registration), /world allocation/)
  entity.map = undefined
  const tx = f.service.prepareChanges({ bind: [input] }, registration)
  tx.preflight()
  registration.apply()
  assert.throws(() => tx.apply(), /pending map|allocation/)
  entity.map = f.a
  tx.apply()
  assert.equal(f.service.read(entity), 0x80)
  tx.rollback()
  registration.rollback()
  allocation.dispose()
  tx.discard()
})
test('apply and candidate review reject a registered staged allocation published and recycled before its first render lease', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const raw = { Base: { prototype: 15095 } },
    allocation = f.manager.stageEntity('recycled', { ...raw }),
    entity = allocation.entity
  entity.sourcePath = 'recycled'
  const registration = f.manager.prepareStagedEntities([allocation]),
    tx = f.service.prepareChanges(
      { bind: [{ actor: entity, key: 'birth:recycled', initialWord: 0x77, mapId: 'A' }] },
      registration,
    )
  tx.preflight()
  registration.apply()
  entity.map = f.a
  registration.publish()
  f.manager.removeEntity(entity)
  const replacement = await f.manager.newEntity('recycled', raw)
  replacement.sourcePath = 'recycled'
  replacement.map = f.a
  assert.equal(replacement === entity, true, 'real pooled allocation reuse')
  assert.throws(() => tx.apply(), /registration|finished|superseded/)
  assert.throws(() => f.service.reviewCandidate(tx, replacement, 0x77), /registration|finished|superseded/)
  assert.equal(f.service.has(replacement), false)
  assert.equal(f.service.read(f.player), 0x06000011)
  tx.discard()
})
export type OwnedAuthorityRenderTests = never

test('native color145 and render147 commit undo retry and restore as one allocation-owned pair', async t => {
  const f = await fixture(),
    fresh = await fixture('fresh-color')
  t.after(() => f.close())
  t.after(() => fresh.close())
  assert.equal(f.service.readColor(f.player), null)
  const rows = [{ actor: f.player, word: 0x23000001, color: 0xfff6e0 }],
    tx = f.service.prepareWrites(rows)
  f.service.reviewCandidates(tx, rows)
  assert.throws(() => f.service.reviewCandidates(tx, [{ ...rows[0], color: 0 }]), /color/)
  tx.preflight()
  assert.equal(f.service.readColor(f.player), null)
  tx.apply()
  assert.equal(f.service.readColor(f.player), 0xfff6e0)
  assert.equal(f.service.read(f.player), 0x23000001)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(f.service.readColor(f.player), null)
  assert.equal(f.service.read(f.player), 0x06000011)
  tx.discard()
  const retry = f.service.prepareWrites(rows)
  retry.preflight()
  retry.apply()
  retry.publish()
  retry.discard()
  f.service.write(f.player, 0x01000001)
  assert.equal(f.service.readColor(f.player), 0xfff6e0, 'cache invalidation preserves its last RGB value')
  const saved = f.service.snapshot()
  assert.equal(saved.version, 2)
  const restore = fresh.service.prepareRestore(saved, fresh.rows())
  restore.preflight()
  restore.apply()
  assert.equal(fresh.service.readColor(fresh.player), 0xfff6e0)
  assert.equal(fresh.service.read(fresh.player), 0x01000001)
  restore.rollback()
  restore.discard()
  assert.equal(fresh.service.readColor(fresh.player), null)
})
test('color writes reject invalid RGB foreign actors stale candidates and incomplete checkpoints', async t => {
  const f = await fixture(),
    other = await fixture('foreign-color')
  t.after(() => f.close())
  t.after(() => other.close())
  for (const color of [-1, 0x1000000, NaN, 1.5])
    assert.throws(() => f.service.prepareWrites([{ actor: f.player, word: 0, color }]), /color/)
  assert.throws(() => f.service.prepareWrites([{ actor: other.player, word: 0, color: 0 }]), /no admitted/)
  const a = f.service.prepareWrites([{ actor: f.player, word: 0x02000000, color: 0 }]),
    stale = f.service.prepareWrites([{ actor: f.player, word: 0x02000000, color: 1 }])
  a.preflight()
  stale.preflight()
  a.apply()
  a.publish()
  a.discard()
  assert.throws(() => stale.apply(), /expired|superseded/)
  stale.discard()
  assert.equal(f.service.readColor(f.player), 0, 'explicit black is distinct from unknown')
  for (const mutate of [
    (v: any) => delete v.words[0].color,
    (v: any) => (v.words[0].color = 0x1000000),
    (v: any) => (v.version = 1),
  ]) {
    const saved = structuredClone(f.service.snapshot())
    mutate(saved)
    assert.throws(() => f.service.prepareRestore(saved, f.rows()))
  }
  f.service.dispose()
  assert.throws(() => f.service.readColor(f.player), /disposed/)
})
test('native point refresh preserves cache gates tint channel order outdoor comparison and alpha ownership', () => {
  const events: string[] = [],
    make = (changes: any = {}) => ({
      renderWord: () => 0,
      color: () => null,
      blitFlags: () => 0,
      objectFlags: () => 0,
      objectType: () => 15,
      writeAlpha: (i: number, v: number) => {
        events.push('alpha:' + i + ':' + v)
      },
      fadeMask: () => {
        events.push('fade')
        return 0x80
      },
      pointColor: () => {
        events.push('point')
        return { rgb: 0xffffff, outdoor: 0xffffff }
      },
      forceSingleColor: () => false,
      ...changes,
    })
  assert.deepEqual(api.refreshOriginalPointObjectColor(make()), { word: 0x03000000, color: 0xffffff, refreshed: true })
  assert.deepEqual(events, ['point'])
  events.length = 0
  assert.deepEqual(
    api.refreshOriginalPointObjectColor(
      make({
        renderWord: () => 0x03000000,
        color: () => 0x123456,
        pointColor: () => {
          throw Error('cached point must not resample')
        },
      }),
    ),
    { word: 0x03000000, color: 0x123456, refreshed: false },
  )
  assert.equal(
    api.refreshOriginalPointObjectColor(make({ pointColor: () => ({ rgb: 0x123456, outdoor: 0x654321 }) })).word,
    0x23000000,
  )
  assert.equal(api.refreshOriginalPointObjectColor(make({ objectFlags: () => 0x10000000 })).color, 0x0080ff)
  assert.equal(api.refreshOriginalPointObjectColor(make({ objectFlags: () => 0x20000000 })).color, 0x00ff00)
  assert.equal(
    api.refreshOriginalPointObjectColor(make({ objectFlags: () => 0x30000000 })).color,
    0x0080ff,
    'blue tint has native branch precedence',
  )
  assert.equal(api.refreshOriginalPointObjectColor(make({ forceSingleColor: () => true })).word, 0x23000000)
  events.length = 0
  const alpha = api.refreshOriginalPointObjectColor(make({ objectFlags: () => 0x240 }))
  assert.deepEqual(events, ['alpha:0:128', 'fade', 'point'])
  assert.equal(alpha.word, 0x03000080)
  assert.throws(() => api.refreshOriginalPointObjectColor(make({ objectType: () => 0 })), /surface owner/)
  assert.throws(() => api.refreshOriginalPointObjectColor(make({ objectType: () => 1 })), /surface owner/)
  assert.throws(
    () => api.refreshOriginalPointObjectColor(make({ renderWord: () => 0x01000000, objectType: () => 0 })),
    /surface owner/,
  )
  assert.throws(() => api.refreshOriginalPointObjectColor(make({ objectType: () => 18 })), /Unknown/)
  assert.deepEqual(
    api.refreshOriginalPointObjectColor(
      make({
        blitFlags: () => 0x10,
        color: () => 0x112233,
        pointColor: () => {
          throw Error('transparent bypass')
        },
      }),
    ),
    { word: 0x03000000, color: 0x112233, refreshed: false },
  )
})
test('Portal object color uses its admitted half-tile sampler while walls remain unsupported', () => {
  let samples = 0
  const host = {
    renderWord: () => 0,
    color: () => null,
    blitFlags: () => 0,
    objectFlags: () => 0,
    objectType: () => 1,
    writeAlpha: () => {
      throw Error('unexpected alpha')
    },
    fadeMask: () => {
      throw Error('unexpected fade')
    },
    forceSingleColor: () => false,
    pointColor: () => {
      samples++
      return { rgb: 0x123456, outdoor: 0xffffff }
    },
  }
  assert.deepEqual(api.refreshOriginalPortalObjectColor(host), { word: 0x23000000, color: 0x123456, refreshed: true })
  assert.equal(samples, 1)
  assert.deepEqual(
    api.refreshOriginalPortalObjectColor({ ...host, renderWord: () => 0x23000000, color: () => 0x123456 }),
    { word: 0x23000000, color: 0x123456, refreshed: false },
  )
  assert.equal(samples, 1)
  assert.equal(api.refreshOriginalPortalObjectColor({ ...host, objectFlags: () => 0x10000000 }).color, 0x001a56)
  for (const type of [0, 2, 16])
    assert.throws(() => api.refreshOriginalPortalObjectColor({ ...host, objectType: () => type }), /surface owner/)
})
test('RGB24 brightness matches all 768 channel entries executed from original x87 instructions under Wine', () => {
  const bytes = Buffer.alloc(768),
    { createHash } = require('node:crypto') as typeof import('node:crypto')
  for (let channel = 0; channel < 3; channel++)
    for (let value = 0; value < 256; value++)
      bytes[channel * 256 + value] = api.originalObjectBrightness24(value << (16 - channel * 8))
  //52C9B0+58AF74, original constants, channel maxima255, PC53 and PC64.
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    'e67ed232b2526cd1e71f2d78afc6863dc9a1a5ee155f47e7b26bcb9b928a28ce',
  )
  assert.equal(api.originalObjectBrightness24(0xffffff), 254)
  assert.equal(api.originalObjectBrightness24(0xfffff6), 253)
  for (const color of [-1, 0x1000000, NaN, 1.5]) assert.throws(() => api.originalObjectBrightness24(color), /RGB24/)
})

test('color-presence metadata follows apply undo null reset and teardown without granting an allocation', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(f.service.hasAdmittedObjectColors(), false)
  const tx = f.service.prepareWrites([{ actor: f.player, word: 1, color: 0 }])
  tx.preflight()
  assert.equal(f.service.hasAdmittedObjectColors(), false)
  tx.apply()
  assert.equal(f.service.hasAdmittedObjectColors(), true)
  tx.rollback()
  tx.discard()
  assert.equal(f.service.hasAdmittedObjectColors(), false)
  const value = f.service.prepareWrites([{ actor: f.other, word: 1, color: 1 }])
  value.preflight()
  value.apply()
  value.publish()
  value.discard()
  assert.equal(f.service.hasAdmittedObjectColors(), true)
  const reset = f.service.prepareWrites([{ actor: f.other, word: 1, color: null }])
  reset.preflight()
  reset.apply()
  reset.publish()
  reset.discard()
  assert.equal(f.service.hasAdmittedObjectColors(), false)
  f.service.dispose()
  assert.throws(() => f.service.hasAdmittedObjectColors(), /disposed/)
})
