// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned =
  require('./fixtures/original-townmaps.cts') as import('./fixtures/original-townmaps.cts').OwnedTownmapFixtures
const icons =
  require('./fixtures/original-townmap-note-icons.cts') as import('./fixtures/original-townmap-note-icons.cts').OriginalTownmapNoteIconFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalTownmapContent';
    export * from './server/authority/OriginalTownmapNoteIconContent';
    export {default as State} from './server/authority/OriginalTownmapState';
    export {default as AuthorityTownmaps} from './server/authority/AuthorityTownmaps';
    export {default as Manager} from './shared/entity/Manager';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-townmap-note-state.ts',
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
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function content(highId = false) {
  const fixture = owned.createOwnedTownmapFixture(),
    note = icons.createTownmapNoteIconFixture()
  if (highId) {
    const ref = fixture.descriptor.townmaps[1]!.tmi,
      bytes = Buffer.from(fixture.files.get(ref.path)!)
    bytes.writeInt32LE(9, 8)
    fixture.files.set(ref.path, bytes)
    ref.sha256 = sha(bytes)
    fixture.descriptor.townmaps[1]!.townmapId = 9
    const mes = Buffer.from('{0}{<none>}\n{1}{Owned town [w:1]}\n{9}{Other town}\n')
    fixture.files.set(fixture.mes.path, mes)
    fixture.mes.sha256 = sha(mes)
  }
  for (const [packed, townmap] of [
    [1, highId ? 9 : 2],
    [2, 0],
  ]) {
    const raw = Buffer.from(fixture.files.get(fixture.sector.path)!)
    raw.writeInt32LE(townmap!, raw.length - 28)
    const ref = { path: `Townmaps/${packed}.sec`, sourceEntry: `maps/Owned townmap/${packed}.sec`, sha256: sha(raw) }
    fixture.files.set(ref.path, raw)
    fixture.descriptor.sectors.push({ mapId: owned.MAP, sector: ref })
  }
  return {
    original: await api.loadOriginalTownmapContent(fixture.descriptor, fixture.reader),
    noteIcons: await api.loadOriginalTownmapNoteIconContent(note.document, note.reader),
  }
}
async function state(highId = false) {
  const source = await content(highId)
  return { ...source, state: new api.State(source.original, ['a', 'b'], { noteIcons: source.noteIcons }) }
}
const add = (state: any, id: number, coords: readonly [number, number], text = 'Owned landmark', player = 'a') => {
  const pending = state.prepareNaturalNote(player, id, coords, text)
  pending.apply()
  return pending
}
async function world(
  t: import('node:test').TestContext,
  options: { location?: readonly [number, number]; notes?: boolean } = {},
) {
  const source = await content(),
    events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return name === 'pc.json'
            ? {
                Base: { prototype: 900001, type: 'Pc', flags: [], location: [0, 0], offset: [0, 0] },
                Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
              }
            : {
                Base: { prototype: 900002, type: 'Scenery', flags: [], location: [0, 0], offset: [0, 0] },
                Scenery: { flags: ['MarksTownmap'] },
              }
        },
      },
    })
  await manager.loadPrototype('900001', 'pc.json')
  await manager.loadPrototype('900002', 'scenery.json')
  const map: any = { id: owned.MAP, entityManager: manager, engine: { events }, world: { events } },
    maps = new Map([[owned.MAP, map]])
  api.bindAuthorityWorld(maps, map)
  const player = await manager.newEntity('0', { Base: { prototype: 900001, location: options.location ?? [10, 12] } })
  const target = await manager.newEntity('landmark', {
    Base: { prototype: 900002, location: options.location ?? [10, 12] },
  })
  player.sourcePath = 'pc.json'
  target.sourcePath = 'landmark.json'
  player.map = map
  target.map = map
  const service = new api.AuthorityTownmaps({
    content: source.original,
    manager,
    player,
    maps,
    noteIcons: options.notes === false ? null : source.noteIcons,
  })
  t.after(() => {
    service.dispose()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  return { ...source, manager, map, maps, player, target, service }
}

test('natural notes are character-private detached records, independent of discovered cells', async () => {
  const f = await state(),
    pending = f.state.prepareNaturalNote('a', 1, [100, 50], 'Caf\u00e9 landmark')
  assert.equal(pending.added, true)
  assert.deepEqual(f.state.knownMapIds('a'), [])
  pending.apply()
  assert.deepEqual(f.state.player('a').maps, [])
  assert.deepEqual(f.state.knownMapIds('a'), [1])
  assert.deepEqual(f.state.knownMapIds('b'), [])
  const note = f.state.notes('a', 1)[0]
  assert.deepEqual(note, {
    id: 0,
    flags: 2,
    coords: [100, 50],
    field10: [0, 0],
    rect: { x: 100, y: 50, width: 210, height: 50 },
    type: 3,
    text: 'Caf\u00e9 landmark',
  })
  assert.equal(Object.isFrozen(note), true)
  assert.equal(Object.isFrozen(note.coords), true)
  assert.equal(f.state.snapshot().version, 2)
  assert.equal(f.state.snapshot().noteContentIdentity, f.noteIcons.identity)
})

test('duplicate lookup uses reverse order and inclusive odd-frame radii before assigning a different cached ID', async () => {
  const f = await state()
  add(f.state, 1, [100, 50], 'first')
  add(f.state, 1, [106, 54], 'last')
  assert.equal(f.state.findNote('a', [103, 52]).id, 1)
  const duplicate = f.state.prepareNaturalNote('a', 2, [103, 52], '\0unused text')
  assert.equal(duplicate.duplicateId, 1)
  assert.equal(duplicate.changed, false)
  duplicate.apply()
  assert.equal(f.state.player('a').mode2.cachedTownmapId, 1)
  assert.equal(f.state.player('a').mode2.nextId, 2)
  assert.equal(f.state.findNote('a', [104, 50]), null)
})

test('full insertion preserves the preceding cached-map assignment without incrementing the ID counter', async () => {
  const f = await state()
  for (let index = 0; index < 199; index++) add(f.state, 1, [index * 10, 20], String(index))
  const full = f.state.prepareNaturalNote('a', 2, [3000, 20], 'full')
  assert.equal(full.added, false)
  assert.equal(full.full, true)
  assert.equal(full.changed, true)
  full.apply()
  assert.equal(f.state.player('a').mode2.cachedTownmapId, 2)
  assert.equal(f.state.player('a').mode2.nextId, 199)
  assert.equal(f.state.notes('a', 2).length, 199)
  assert.equal(f.state.notes('a', 1).length, 0)
  const restored = new api.State(f.original, ['a', 'b'], { noteIcons: f.noteIcons })
  restored.prepareRestore(f.state.snapshot()).apply()
  assert.equal(restored.notes('a', 2).length, 199)
})

test('same-ID reload rereads existing backing; missing and explicitly empty files differ; clear preserves nextId', async () => {
  const f = await state()
  add(f.state, 1, [100, 50], 'saved')
  f.state.prepareNoteClear('a').apply()
  f.state.prepareNoteReload('a', 1).apply()
  add(f.state, 1, [110, 50], 'unsaved')
  f.state.prepareNoteReload('a', 1).apply()
  assert.deepEqual(
    f.state.notes('a', 1).map((n: any) => n.text),
    ['saved'],
  )
  assert.equal(f.state.player('a').mode2.nextId, 1)
  f.state.prepareNoteReload('a', 2).apply()
  assert.equal(f.state.player('a').mode2.nextId, 1)
  assert.deepEqual(f.state.notes('a', 2), [])
  f.state.prepareNoteClear('a').apply()
  const savedEmpty = f.state.player('a').mode2.backing.find((row: any) => row.townmapId === 2)
  assert.equal(savedEmpty.nextId, 1)
  assert.deepEqual(savedEmpty.notes, [])
  f.state.prepareNoteReload('a', 2).apply()
  add(f.state, 2, [0, 0], 'unsaved empty-file replacement')
  f.state.prepareNoteReload('a', 2).apply()
  assert.deepEqual(f.state.notes('a', 2), [])
  assert.equal(f.state.player('a').mode2.nextId, 1)
})

test('native save admission uses the full MES row count rather than the number or maximum key of admitted TMIs', async () => {
  const f = await state(true)
  assert.equal(f.original.nameCount, 3)
  assert.equal(f.original.townmaps.length, 2)
  add(f.state, 9, [0, 0])
  f.state.prepareNoteClear('a').apply()
  const cache = f.state.player('a').mode2
  assert.equal(cache.cachedTownmapId, 0)
  assert.equal(cache.nextId, 1)
  assert.deepEqual(cache.backing, [])
})

test('completed-sector discovery and reload share one reversible epoch; same-sector moves do not reread backing', async () => {
  const f = await state(),
    origin = { mapId: owned.MAP, x: 0, y: 0 }
  f.state.prepareCompletedPosition('a', { sector: origin, townmapId: 1, cellIndex: 6 }).apply()
  add(f.state, 1, [100, 50], 'saved')
  f.state.prepareNoteClear('a').apply()
  f.state.prepareNoteReload('a', 1).apply()
  add(f.state, 1, [110, 50], 'unsaved')
  f.state.prepareCompletedPosition('a', { sector: origin, townmapId: 1, cellIndex: 7 }).apply()
  assert.equal(f.state.notes('a', 1).length, 2)
  assert.deepEqual(f.state.player('a').maps[0].cells, [6, 7])
  const entry = f.state.prepareCompletedPosition('a', {
    sector: { mapId: owned.MAP, x: 1, y: 0 },
    townmapId: 1,
    cellIndex: null,
  })
  entry.apply()
  assert.equal(f.state.notes('a', 1).length, 1)
  entry.preflightRollback()
  entry.rollback()
  assert.equal(f.state.notes('a', 1).length, 2)
  assert.deepEqual(f.state.player('a').completedSector, origin)
  const stale = f.state.prepareNoteReload('a', 1),
    later = f.state.prepareNoteClear('a')
  later.apply()
  later.rollback()
  assert.throws(() => stale.apply(), /superseded/)
})

test('note counter wraps signed32 and checkpoint validation rejects malformed natural-note state without invoking getters', async () => {
  const f = await state(),
    empty = structuredClone(f.state.snapshot())
  empty.players[0].mode2.nextId = 0x7fffffff
  f.state.prepareRestore(empty).apply()
  add(f.state, 1, [0, 0])
  add(f.state, 1, [10, 0])
  assert.deepEqual(
    f.state.notes('a', 1).map((row: any) => row.id),
    [0x7fffffff, -0x80000000],
  )
  const saved = f.state.snapshot(),
    fresh = new api.State(f.original, ['a', 'b'], { noteIcons: f.noteIcons })
  fresh.prepareRestore(saved).apply()
  for (const change of [
    (v: any) => (v.noteContentIdentity = '0'.repeat(64)),
    (v: any) => v.players[0].mode2.nextId++,
    (v: any) => (v.players[0].mode2.notes[0].field10[0] = 1),
    (v: any) => v.players[0].mode2.notes[0].rect.width++,
    (v: any) => (v.players[0].mode2.notes[0].text = 'x'.repeat(250)),
    (v: any) => (v.players[0].mode2.notes[0].type = 2),
  ]) {
    const invalid = structuredClone(saved)
    change(invalid)
    assert.throws(() => fresh.prepareRestore(invalid), /townmap/)
    assert.equal(fresh.snapshot() === saved, false)
  }
  let observed = 0
  const invalid = structuredClone(saved)
  Object.defineProperty(invalid.players[0].mode2.notes[0], 'text', {
    get() {
      observed++
      return 'unsafe'
    },
  })
  assert.throws(() => fresh.prepareRestore(invalid), /own data/)
  assert.equal(observed, 0)
  for (const text of ['x'.repeat(250), '\0', '\u{1f600}', '\u0080', '\u0081', '\u009f'])
    assert.throws(() => f.state.prepareNaturalNote('a', 1, [1000, 1000], text), /CP1252/)
})

test('genuine Scenery host uses fresh NULL-observer description and exposes a real source icon without changing flags', async t => {
  const f = await world(t),
    flags = [...f.target.base.flags],
    seen: unknown[] = []
  f.service.prepareRefresh(f.player, [10, 12]).apply()
  const pending = f.service.prepareSceneryNote(f.target, (target: any, observer: unknown) => {
    seen.push(target === f.target, observer)
    return 'Owned source landmark'
  })
  assert.deepEqual(seen, [true, null])
  assert.equal(pending.added, true)
  pending.apply()
  const selected = f.service.projection().selected
  assert.equal(selected.notes[0].text, 'Owned source landmark')
  assert.deepEqual(selected.notes[0].coords, [100, 50])
  assert.equal(selected.notes[0].icon.index, 143)
  assert.equal(selected.notes[0].icon.frame.width, 3)
  assert.equal(selected.notes[0].icon.imageHeight > selected.notes[0].icon.frame.height, true)
  const repeat = f.service.prepareSceneryNote(f.target, () => {
    throw Error('duplicate must not describe')
  })
  repeat.apply()
  assert.equal(repeat.reason, 'duplicate')
  assert.equal(repeat.changed, false)
  assert.deepEqual([...f.target.base.flags], flags)
})

test('notes can make a source-declared townmap known without discovering or inventing its missing raster cells', async t => {
  const f = await world(t, { location: [10, 76] })
  f.service.prepareRefresh(f.player, [10, 76]).apply()
  assert.deepEqual(f.service.projection().knownMaps, [])
  f.service.prepareSceneryNote(f.target, () => 'Beyond TMI bounds').apply()
  const view = f.service.projection(2)
  assert.deepEqual(view.knownMaps, [{ id: 2, label: 'Other town' }])
  assert.deepEqual(view.selected.cells, [])
  assert.deepEqual(view.selected.notes[0].coords, [0, 0])
  assert.equal(view.selected.currentCell, undefined)
  assert.deepEqual(f.service.snapshot().players[0].maps, [])
})

test('different or zero SEC townmap IDs do not describe; missing SEC and unavailable note profile remain explicit', async t => {
  const f = await world(t),
    g = await world(t, { location: [10, 140], notes: false })
  f.target.base.location.set([10, 76])
  const different = f.service.prepareSceneryNote(f.target, () => {
    throw Error('different map must not describe')
  })
  different.apply()
  assert.equal(different.reason, 'different-townmap')
  assert.equal(different.changed, false)
  const zero = g.service.prepareSceneryNote(g.target, () => {
    throw Error('zero map must not describe')
  })
  zero.apply()
  assert.equal(zero.reason, 'no-townmap')
  assert.deepEqual(zero.diagnostics, ['no-townmap'])
  f.target.base.location.set([10, 220])
  assert.throws(() => f.service.prepareSceneryNote(f.target, () => 'missing'), /source sector/)
  const unavailable = await world(t, { notes: false })
  assert.throws(() => unavailable.service.prepareSceneryNote(unavailable.target, () => 'unavailable'), /note icons/)
  unavailable.service.prepareRefresh(unavailable.player, [10, 12]).apply()
  assert.deepEqual(unavailable.service.projection().selected.notes, [])
})

test('note candidates reject replaced poses, stale allocations and reentrant or async descriptions before publication', async t => {
  const f = await world(t),
    before = f.service.snapshot()
  const pending = f.service.prepareSceneryNote(f.target, () => 'owned')
  f.target.base.location.set([11, 12])
  assert.throws(() => pending.apply(), /superseded/)
  assert.equal(f.service.snapshot() === before, true)
  f.target.base.location.set([10, 12])
  assert.throws(() => f.service.prepareSceneryNote(f.target, async () => 'async'), /synchronous/)
  assert.throws(
    () =>
      f.service.prepareSceneryNote(f.target, () => {
        f.service.prepareSceneryNote(f.target, () => 'nested')
        return 'outer'
      }),
    /nonreentrant/,
  )
  const retired = f.service.prepareSceneryNote(f.target, () => 'retired')
  f.manager.removeEntity(f.target)
  assert.throws(() => retired.apply(), /superseded/)
  assert.equal(f.service.snapshot() === before, true)
})

test('same and fresh host restore retain creation text, while a late checkpoint rollback restores both cache and backing', async t => {
  const f = await world(t),
    fresh = await world(t)
  f.service.prepareRefresh(f.player, [10, 12]).apply()
  f.service.prepareSceneryNote(f.target, () => 'at creation').apply()
  const saved = f.service.snapshot()
  f.target.base.location.set([11, 12])
  f.service.prepareSceneryNote(f.target, () => 'later').apply()
  const before = f.service.snapshot(),
    restore = f.service.prepareRestore(saved)
  restore.apply()
  assert.equal(f.service.projection().selected.notes.length, 1)
  restore.preflightRollback()
  restore.rollback()
  assert.equal(f.service.snapshot() === before, true)
  fresh.service.prepareRestore(saved).apply()
  assert.equal(fresh.service.projection().selected.notes[0].text, 'at creation')
  assert.equal(fresh.service.projection().selected.notes.length, 1)
})
