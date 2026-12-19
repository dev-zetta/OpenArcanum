// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine raw source history, Manager allocations and maintained loaded lists.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceFixture =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Queries} from './server/authority/AuthorityStaticReferenceQueries';
    export * from './server/authority/AuthorityStaticReferenceQueries';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-static-reference-queries.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const point = Object.freeze({ low: 258, high: 131 }) // Runtime[131,258], source/original[258,131].
const strings = (handles: readonly { low: number; high: number }[]) =>
  handles.map(handle => `${handle.low}:${handle.high}`)
async function fixture(t: import('node:test').TestContext, settings: any = {}, types: readonly string[] = []) {
  const f = await sourceFixture.createAuthoritySourceGroundWorld(api, settings, types),
    order = f.boot(),
    queries = new api.Queries({ references: f.references, order })
  t.after(() => {
    queries.dispose()
    f.close()
  })
  return { f, order, queries }
}

test('genuine source-loaded query preserves exact UnderAll order and source TEMP_IDs without executing metadata', async t => {
  const { f, queries } = await fixture(t, { staticFlags: 4, staticSceneryFlags: 0x201 }),
    query = queries.queryLocation(point, 0x2000b),
    handles = queries.handles(query),
    statics = f.history.objects
      .filter((row: any) => row.kind === 'static')
      .slice()
      .reverse(),
    registry = f.references.snapshot().rows
  assert.equal(queries.acquiredSectorCount(query), 1)
  assert.deepEqual(
    handles.map(
      (handle: any) =>
        registry.find((row: any) => row.handle.low === handle.low && row.handle.high === handle.high).sourceRowKey,
    ),
    statics.map((row: any) => row.key),
  )
  assert.deepEqual(
    handles.map((handle: any) => queries.readTemporaryId(handle)),
    [2, 1, 0],
  )
  assert.equal(Object.isFrozen(handles), true)
  assert.equal(
    handles.every((handle: object) => Object.isFrozen(handle)),
    true,
  )
  assert.equal(Object.isFrozen(query), true)
  assert.deepEqual(Object.keys(query), ['profile', 'version'])
  queries.cleanupQuery(query)
  assert.deepEqual(queries.diagnostics(), {
    disposed: false,
    activeQueries: 0,
    queriesCreated: 1,
    queriesCleaned: 1,
    sectorPins: 0,
  })
})
test('a genuinely covered empty tile acquires one sector and nested queries own independent pins', async t => {
  const { queries } = await fixture(t),
    empty = { low: 300, high: 190 },
    first = queries.queryLocation(empty, 0x3ffff),
    second = queries.queryLocation(empty, 0x2000b)
  assert.equal(queries.acquiredSectorCount(first), 1)
  assert.equal(queries.acquiredSectorCount(second), 1)
  assert.deepEqual(queries.handles(first), [])
  assert.deepEqual(queries.handles(second), [])
  assert.deepEqual(queries.diagnostics(), {
    disposed: false,
    activeQueries: 2,
    queriesCreated: 2,
    queriesCleaned: 0,
    sectorPins: 2,
  })
  queries.cleanupQuery(first)
  assert.equal(queries.diagnostics().sectorPins, 1)
  assert.throws(() => queries.cleanupQuery(first), /cleaned|forged/)
  queries.cleanupQuery(second)
  assert.equal(queries.diagnostics().activeQueries, 0)
  assert.equal(queries.diagnostics().sectorPins, 0)
})
test('an explicit canonical loaded-map selector needs no invented numeric MapList binding', async t => {
  const { f } = await fixture(t),
    references = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.universe(),
      initialRows: f.initialRows,
      sourceHistory: f.history,
    }),
    order = new api.Ground({ ...f.options, references })
  let mapId = f.map.id,
    getterCalls = 0
  const queries = new api.Queries({ references, order, currentMap: () => mapId })
  t.after(() => {
    queries.dispose()
    order.dispose()
    references.dispose()
  })
  assert.throws(() => references.currentNativeMap(), /native current-map binding is unavailable/)
  const query = queries.queryLocation(point, 0x3ffff)
  assert.equal(queries.handles(query).length > 0, true)
  queries.cleanupQuery(query)
  mapId = 'not-a-canonical-map'
  assert.throws(() => queries.queryLocation(point, 0x3ffff), /outside canonical world/)
  assert.equal(queries.diagnostics().queriesCreated, 1)
  assert.equal(queries.diagnostics().sectorPins, 0)
  const malformed = Object.defineProperty({ references, order }, 'currentMap', {
    get() {
      getterCalls++
      return () => f.map.id
    },
  })
  assert.throws(() => new api.Queries(malformed), /own data/)
  assert.equal(getterCalls, 0)
})
test('ordinary FLAGS filtering excludes Off and Destroyed while Inventory and visibility do not fabricate unlink', async t => {
  const { f, order, queries } = await fixture(t),
    pc = f.references.handleFor(f.player),
    id = strings([pc])[0]
  f.player.base.flags.add(['Inventory', 'DontDraw', 'Invisible'])
  let query = queries.queryLocation(point, 0x3ffff)
  assert.equal(strings(queries.handles(query)).includes(id), true)
  assert.equal((queries.flags(pc) & 0x1000) !== 0, true)
  queries.cleanupQuery(query)
  f.player.scriptOff = true
  query = queries.queryLocation(point, 0x3ffff)
  assert.equal(strings(queries.handles(query)).includes(id), false)
  assert.equal((queries.flags(pc) & 2) !== 0, true)
  queries.cleanupQuery(query)
  f.player.scriptOff = false
  f.player.base.flags.add('Destroyed')
  query = queries.queryLocation(point, 0x3ffff)
  assert.equal(strings(queries.handles(query)).includes(id), false)
  assert.equal((queries.flags(pc) & 1) !== 0, true)
  assert.equal(order.membership(pc).loaded !== null, true)
  queries.cleanupQuery(query)
})
test('source-only flags stay scalar and no TEMP_ID is invented for a modern static query member', async t => {
  const { f, queries } = await fixture(t, {}, ['Scenery']),
    rows = f.references.snapshot().rows,
    metadata = rows.find(
      (row: any) =>
        row.active &&
        row.sourceRowKey &&
        f.history.objects.some((source: any) => source.key === row.sourceRowKey) &&
        f.references.resolve(row.handle) === null,
    )
  assert.ok(metadata)
  assert.equal(Number.isInteger(queries.flags(metadata.handle)), true)
  assert.equal(f.references.resolve(metadata.handle), null)
  const prototype = rows.find((row: any) =>
    f.initialRows.rows.some((source: any) => source.key === row.sourceRowKey && source.kind === 'prototype'),
  )
  assert.ok(prototype)
  assert.throws(() => queries.flags(prototype.handle), /unadmitted/)
  const query = queries.queryLocation(point, 0x2000b),
    modern = f.modern.find((actor: any) => actor.base.type === 'Scenery'),
    handle = f.references.handleFor(modern)
  assert.equal(strings(queries.handles(query)).includes(strings([handle])[0]!), true)
  assert.throws(() => queries.readTemporaryId(handle), /no genuine TEMP_ID/)
  queries.cleanupQuery(query)
  assert.throws(() => queries.readTemporaryId(handle), /live materialized query member/)
})
test('mask, axis, boundary and missing-source admission faults create no pretend acquired query', async t => {
  const { queries } = await fixture(t)
  let getters = 0
  for (const [location, mask] of [
    [{ low: 131, high: 258 }, 0x3ffff],
    [{ low: 320, high: 131 }, 0x3ffff],
    [{ low: 258, high: 192 }, 0x3ffff],
    [{ low: 0xffffffff, high: 131 }, 0x3ffff],
    [point, 4],
  ]) {
    assert.throws(() => queries.queryLocation(location, mask), /coverage|outside|signed32|masks/)
  }
  const malformed = Object.defineProperty({ high: 131 }, 'low', {
    get() {
      getters++
      return 258
    },
  })
  assert.throws(() => queries.queryLocation(malformed, 0x3ffff), /own data/)
  assert.equal(getters, 0)
  assert.deepEqual(queries.diagnostics(), {
    disposed: false,
    activeQueries: 0,
    queriesCreated: 0,
    queriesCleaned: 0,
    sectorPins: 0,
  })
})
test('opaque query tokens cannot cross services or be reconstructed from their public scalar shape', async t => {
  const { f, order, queries } = await fixture(t),
    other = new api.Queries({ references: f.references, order }),
    query = queries.queryLocation(point, 0x3ffff)
  t.after(() => other.dispose())
  const forgedOwner = Object.assign(Object.create(api.Queries.prototype), { assertReferences() {} })
  assert.throws(
    () => api.assertAuthorityStaticReferenceQueries(forgedOwner, f.references),
    /genuine static query owner/,
  )
  const forgedOrder = Object.assign(Object.create(api.Ground.prototype), { assertReferences() {} })
  assert.throws(() => new api.Queries({ references: f.references, order: forgedOrder }), TypeError)
  const originalAssertion = queries.assertReferences
  queries.assertReferences = () => {
    throw Error('public assertion shadow must not be consulted')
  }
  api.assertAuthorityStaticReferenceQueries(queries, f.references)
  queries.assertReferences = originalAssertion
  for (const value of [{ ...query }, Object.freeze({ profile: 'authority-static-reference-query-v1', version: 1 })]) {
    assert.throws(() => queries.handles(value), /foreign|forged/)
    assert.throws(() => queries.cleanupQuery(value), /foreign|forged/)
  }
  assert.throws(() => other.handles(query), /foreign|forged/)
  assert.throws(() => other.cleanupQuery(query), /foreign|forged/)
  assert.equal(queries.diagnostics().sectorPins, 1)
  queries.cleanupQuery(query)
})
test('materialized handles survive later link movement without becoming a reordered current-roster query', async t => {
  const { f, order, queries } = await fixture(t),
    query = queries.queryLocation(point, 0x3ffff),
    before = strings(queries.handles(query)),
    pc = f.references.handleFor(f.player),
    token = {},
    destination = { mapId: f.map.id, location: [132, 258] }
  order.stage(token, { kind: 'loaded-move', handle: pc, tile: destination })
  order.stage(token, { kind: 'find-relocate', handle: pc, pose: destination })
  const movement = order.prepare(token)
  movement.preflightApply()
  f.player.base.location.set(132, 258)
  movement.apply()
  assert.deepEqual(strings(queries.handles(query)), before)
  const after = queries.queryLocation(point, 0x3ffff)
  assert.equal(strings(queries.handles(after)).includes(strings([pc])[0]!), false)
  queries.cleanupQuery(query)
  queries.cleanupQuery(after)
  movement.preflightRollback()
  movement.rollback()
  f.player.base.location.set(131, 258)
})
test('allocation supersession rejects handle reads while acquired nodes and sector pins can still be cleaned', async t => {
  const { f, queries } = await fixture(t),
    query = queries.queryLocation(point, 0x2000b),
    handle = queries.handles(query)[0],
    next = f.references.prepareUniverse(f.manager.entities, f.universe())
  next.preflight()
  next.apply()
  next.publish()
  assert.throws(() => queries.handles(query), /superseded/)
  assert.throws(() => queries.readTemporaryId(handle), /superseded/)
  assert.equal(queries.acquiredSectorCount(query), 1)
  queries.cleanupQuery(query)
  assert.equal(queries.diagnostics().sectorPins, 0)
  assert.equal(queries.diagnostics().activeQueries, 0)
})
test('exact reference pairing uses no map getter and cleanup stays possible after references are disposed', async t => {
  const { f, order, queries } = await fixture(t),
    other = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.universe(),
      initialRows: f.initialRows,
      sourceHistory: f.history,
      currentMap() {
        throw Error('map getter must not run for pairing')
      },
    })
  t.after(() => other.dispose())
  assert.throws(() => new api.Queries({ references: other, order }), /different runtime references/)
  assert.throws(() => queries.assertReferences(other), /different runtime references/)
  queries.assertReferences(f.references)
  const query = queries.queryLocation(point, 0x3ffff)
  f.references.dispose()
  assert.throws(() => queries.handles(query), /disposed/)
  queries.cleanupQuery(query)
  assert.equal(queries.diagnostics().sectorPins, 0)
})
test('disposal revokes outstanding tokens and releases all scalar pins without retaining a live service scope', async t => {
  const { queries } = await fixture(t),
    first = queries.queryLocation(point, 0x3ffff),
    second = queries.queryLocation(point, 0x2000b)
  queries.dispose()
  queries.dispose()
  assert.deepEqual(queries.diagnostics(), {
    disposed: true,
    activeQueries: 0,
    queriesCreated: 2,
    queriesCleaned: 0,
    sectorPins: 0,
  })
  for (const token of [first, second]) assert.throws(() => queries.handles(token), /disposed/)
  assert.throws(() => queries.cleanupQuery(first), /disposed/)
  assert.throws(() => queries.queryLocation(point, 0x3ffff), /disposed/)
})

test('spell traversal masks select genuine ordered walls/portals and obstacle types without enrolling loose items', async t => {
  const { f, queries } = await fixture(t, {}, [
      'Wall',
      'Portal',
      'Container',
      'Scenery',
      'Projectile',
      'Food',
      'Generic',
      'Npc',
      'Trap',
    ]),
    all = queries.queryLocation(point, 0x3ffff),
    registry = f.references.snapshot().rows,
    types = (handles: readonly any[]) =>
      handles.map(
        handle => registry.find((row: any) => row.handle.low === handle.low && row.handle.high === handle.high).typeId,
      ),
    full = queries.handles(all),
    narrow = queries.queryLocation(point, 3),
    obstacles = queries.queryLocation(point, 0x3801f)
  assert.deepEqual(
    strings(queries.handles(narrow)),
    strings(full.filter((handle: any) => [0, 1].includes(types([handle])[0]))),
  )
  assert.deepEqual([...types(queries.handles(narrow))].sort(), [0, 1])
  const reached = types(queries.handles(obstacles))
  assert.equal(reached.includes(9), false)
  assert.equal(reached.includes(14), false)
  for (const type of [0, 1, 2, 3, 4, 15, 16, 17]) assert.equal(reached.includes(type), true)
  assert.deepEqual(
    strings(queries.handles(obstacles)),
    strings(full.filter((handle: any) => [0, 1, 2, 3, 4, 15, 16, 17].includes(types([handle])[0]))),
  )
  for (const query of [obstacles, narrow, all]) queries.cleanupQuery(query)
  assert.deepEqual(queries.diagnostics(), {
    disposed: false,
    activeQueries: 0,
    queriesCreated: 3,
    queriesCleaned: 3,
    sectorPins: 0,
  })
})

test('native route masks acquire ordered Wall, Portal and critter rows separately', async t => {
  const { f, queries } = await fixture(t, {}, [
      'Wall',
      'Portal',
      'Container',
      'Scenery',
      'Projectile',
      'Food',
      'Generic',
      'Npc',
      'Trap',
    ]),
    all = queries.queryLocation(point, 0x3ffff),
    registry = f.references.snapshot().rows,
    full = queries.handles(all),
    type = (handle: any) =>
      registry.find((row: any) => row.handle.low === handle.low && row.handle.high === handle.high).typeId
  try {
    for (const [mask, expected] of [
      [1, [0]],
      [2, [1]],
      [0x18000, [15, 16]],
    ] as const) {
      const query = queries.queryLocation(point, mask)
      try {
        const selected = queries.handles(query)
        assert.deepEqual(
          strings(selected),
          strings(full.filter((handle: any) => (expected as readonly number[]).includes(type(handle)))),
        )
        assert.deepEqual([...new Set(selected.map(type))].sort(), expected)
        assert.equal(queries.acquiredSectorCount(query), 1)
      } finally {
        queries.cleanupQuery(query)
      }
    }
  } finally {
    queries.cleanupQuery(all)
  }
  assert.deepEqual(queries.diagnostics(), {
    disposed: false,
    activeQueries: 0,
    queriesCreated: 4,
    queriesCleaned: 4,
    sectorPins: 0,
  })
})
