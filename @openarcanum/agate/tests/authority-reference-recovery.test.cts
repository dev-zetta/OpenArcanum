// SPDX-License-Identifier: GPL-3.0-or-later
// Owned SEC/mobile bytes, genuine Manager/reference/loaded-list services.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const source =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export {default as Queries} from './server/authority/AuthorityStaticReferenceQueries';
    export * from './server/authority/AuthorityReferenceUniverse';
    export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory';
    export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';
    export {default as Manager} from './shared/entity/Manager';`,
      loader: 'ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-reference-recovery.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
function cleanup(cell: { current: any }) {
  return () => {
    const f = cell.current
    cell.current = null
    if (!f) return
    try {
      f.queries?.dispose()
      for (const extra of (f.recoveryExtras ?? []).reverse()) extra.dispose()
    } finally {
      f.close()
    }
  }
}
async function fixture(t: import('node:test').TestContext, settings: any = {}) {
  const f = await source.createAuthoritySourceGroundWorld(api, settings)
  t.after(cleanup({ current: f }))
  f.order = f.boot()
  f.queries = new api.Queries({ references: f.references, order: f.order })
  return f
}
const sameHandle = (a: any, b: any) => !!a && !!b && a.low === b.low && a.high === b.high
const handleText = (handle: any) => `${handle.low}:${handle.high}`
function staticActor(f: any, ordinal = 0) {
  const actors = f.entities.filter((entity: any) => entity.base.type === 'Scenery')
  assert.equal(actors.length, 3, 'one owned SEC contains three independently encoded static records')
  const actor = actors[ordinal],
    handle = f.references.handleFor(actor)
  assert.equal(f.references.objectState(handle).temporaryId, ordinal)
  return { actor, handle }
}
function positionId(f: any, ordinal = 0, marker = 0xa7, location?: readonly [number, number], temporaryId = ordinal) {
  const { actor } = staticActor(f, ordinal),
    point = location ?? [actor.base.location.x, actor.base.location.y],
    raw = Buffer.alloc(24, marker)
  raw.writeInt16LE(3)
  raw.writeUInt32LE(point[1], 8)
  raw.writeUInt32LE(point[0], 12)
  raw.writeInt32LE(temporaryId, 16)
  raw.writeUInt32LE(1, 20)
  return raw
}
function staleHandle() {
  const pool = new api.OriginalObjectPool({ initialGeneration: 157, maxSlots: 1 }),
    handle = pool.allocate()
  pool.release(handle)
  assert.equal(pool.isValidHandle(handle), false, 'actual pool release expires the saved current handle')
  return handle
}
function savedReference(raw: Uint8Array, currentHandle = staleHandle(), location = { low: 258, high: 131 }) {
  return {
    currentHandle,
    saved: { rawObjectId: Buffer.from(raw).toString('hex'), location, mapId: 1, reservedTail: '6d7e8f90' },
  }
}
function counters(f: any) {
  const row = f.queries.diagnostics()
  return { active: row.activeQueries, created: row.queriesCreated, cleaned: row.queriesCleaned, pins: row.sectorPins }
}
const unsupported = (error: unknown) =>
  !!error &&
  typeof error === 'object' &&
  [
    'UNSUPPORTED_RUNTIME_REFERENCE',
    'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY',
    'UNSUPPORTED_SOURCE_GROUND_ORDER',
  ].includes(String(Reflect.get(error, 'code')))

test('a genuine global cache hit on another current map precedes the positional map and query gates', async t => {
  const f = await fixture(t)
  f.queries.dispose()
  f.order.dispose()
  f.references.dispose()
  f.initialWorld.dispose()
  const annex = {
      id: 'Owned recovery annex',
      width: 32,
      height: 32,
      entityManager: f.manager,
      world: f.map.world,
      engine: f.map.engine,
    },
    maps = new Map<string, any>([...f.maps, [annex.id, annex]])
  delete f.map.authorityWorld
  api.bindAuthorityWorld(maps, annex)
  const initial = api.captureAuthorityReferenceInitialWorld({
    manager: f.manager,
    maps,
    player: f.player,
    modernInitial: f.modern.slice(1),
    sourceRows: f.initialRows,
    contentIdentity: 'a'.repeat(64),
  })
  let mapReads = 0
  const references = new api.References({
    manager: f.manager,
    maps,
    universe: api.captureAuthorityReferenceUniverse({ initial }),
    initialRows: f.initialRows,
    sourceHistory: f.history,
    contentIdentity: 'a'.repeat(64),
    namespace: '7'.repeat(32),
    currentMap: () => {
      mapReads++
      return { mapId: annex.id, nativeMapId: 2 }
    },
  })
  // Only the original map has admitted SECs. A cache hit must not ask this
  // genuine query owner to manufacture source coverage for the current annex.
  const order = new api.Ground({ ...f.options, maps: f.maps, references }),
    queries = new api.Queries({ references, order })
  f.recoveryExtras = [initial, references, order]
  f.references = references
  f.queries = queries
  const row = references
    .snapshot()
    .rows.find((row: any) => row.rawObjectId.startsWith('0200') && references.resolve(row.handle))
  assert.ok(row, 'fixture includes an allocated source GUID in the original map')
  const found = references.lookupNative(Buffer.from(row.rawObjectId, 'hex'), queries)
  assert.equal(sameHandle(found, row.handle), true)
  assert.equal(references.resolve(found).mapId, f.map.id)
  assert.equal(mapReads, 0, 'valid global hit never reads current map')
  assert.equal(references.lookupCurrent(Buffer.from(row.rawObjectId, 'hex'), annex.id), null)
  const missed = positionId(f, 0)
  assert.equal(references.lookupNative(missed, queries), null)
  assert.equal(mapReads, 1, 'uncached positional key reaches and fails native map equality')
  assert.deepEqual(counters(f), { active: 0, created: 0, cleaned: 0, pins: 0 })
})

test('valid source-only global handles remain metadata and never grant ECS execution or capture', async t => {
  const f = await fixture(t),
    row = f.references
      .snapshot()
      .rows.find(
        (row: any) => row.active && row.rawObjectId.startsWith('0200') && f.references.resolve(row.handle) === null,
      )
  assert.ok(row, 'fixture must retain a real source-only GUID row')
  const found = f.references.lookupNative(Buffer.from(row.rawObjectId, 'hex'), f.queries)
  assert.equal(sameHandle(found, row.handle), true)
  assert.equal(f.references.isValidHandle(found), true)
  assert.equal(f.references.resolve(found), null)
  assert.throws(() => f.references.capture(found, Buffer.alloc(40)), /metadata-only/)
  assert.deepEqual(counters(f), { active: 0, created: 0, cleaned: 0, pins: 0 })
})

test('stale notification recovery cleans its warmup before the distinct positional query and preserves saved bytes', async t => {
  const f = await fixture(t),
    raw = positionId(f, 1),
    original = raw.toString('hex'),
    reference = savedReference(raw),
    trace: { kind: string; mask?: number; active: number; pins: number; cleaned: number }[] = [],
    queryLocation = f.queries.queryLocation.bind(f.queries),
    cleanupQuery = f.queries.cleanupQuery.bind(f.queries)
  assert.equal(f.references.isValidHandle(reference.currentHandle), false)
  // Instrument the genuine service; every token/acquisition/cleanup remains
  // owned by its production methods, without injecting handles or query rows.
  f.queries.queryLocation = (point: any, mask: number) => {
    const before = counters(f)
    trace.push({ kind: 'query', mask, active: before.active, pins: before.pins, cleaned: before.cleaned })
    return queryLocation(point, mask)
  }
  f.queries.cleanupQuery = (token: any) => {
    cleanupQuery(token)
    const after = counters(f)
    trace.push({ kind: 'cleanup', active: after.active, pins: after.pins, cleaned: after.cleaned })
  }
  const result = f.references.validateNotification(reference, f.queries, { clearingObjects: false }),
    target = staticActor(f, 1)
  assert.equal(result.valid, true)
  assert.equal(result.reason, 'accepted')
  assert.equal(sameHandle(result.reference.currentHandle, target.handle), true)
  assert.equal(f.references.resolve(result.reference.currentHandle).entity === target.actor, true)
  assert.deepEqual(result.reference.saved, reference.saved)
  assert.equal(raw.toString('hex'), original)
  assert.deepEqual(trace, [
    { kind: 'query', mask: 0x3ffff, active: 0, pins: 0, cleaned: 0 },
    { kind: 'cleanup', active: 0, pins: 0, cleaned: 1 },
    { kind: 'query', mask: 0x2000b, active: 0, pins: 0, cleaned: 1 },
    { kind: 'cleanup', active: 0, pins: 0, cleaned: 2 },
  ])
  assert.deepEqual(counters(f), { active: 0, created: 2, cleaned: 2, pins: 0 })
  assert.equal(
    f.references.objectState(target.handle).currentIdOrigin,
    'source',
    'recovery alias does not call the lazy current-ID getter',
  )
  assert.equal(f.references.snapshot().cacheInsertions.at(-1).origin, 'positional-recovery')
})

test('positional fallback scans actual loaded order to the first signed TEMP_ID match', async t => {
  const f = await fixture(t),
    observed: number[] = [],
    readTemporaryId = f.queries.readTemporaryId.bind(f.queries)
  f.queries.readTemporaryId = (handle: any) => {
    const temporaryId = readTemporaryId(handle)
    observed.push(temporaryId)
    return temporaryId
  }
  const raw = positionId(f, 1),
    result = f.references.lookupNative(raw, f.queries)
  assert.equal(sameHandle(result, staticActor(f, 1).handle), true)
  assert.deepEqual(observed, [0, 1])
  const negative = positionId(f, 0, 0x6a, undefined, -17),
    before = f.references.snapshot().cacheInsertions.length
  observed.length = 0
  assert.equal(negative.readInt32LE(16), -17)
  assert.equal(f.references.lookupNative(negative, f.queries), null)
  assert.deepEqual(observed, [0, 1, 2])
  assert.equal(f.references.snapshot().cacheInsertions.length, before)
  assert.deepEqual(counters(f), { active: 0, created: 2, cleaned: 2, pins: 0 })
})

test('a recovered positional alias retains its first24 bytes across equivalent padding and a genuine restore', async t => {
  const f = await fixture(t),
    raw = positionId(f, 0, 0x31),
    target = staticActor(f).handle,
    paddingAlias = Buffer.from(raw)
  paddingAlias.fill(0xe9, 2, 8)
  assert.equal(sameHandle(f.references.lookupNative(raw, f.queries), target), true)
  const saved = f.references.snapshot(),
    savedInsertions = structuredClone(saved.cacheInsertions),
    before = counters(f)
  assert.equal(sameHandle(f.references.lookupNative(paddingAlias, f.queries), target), true)
  assert.deepEqual(counters(f), before, 'equivalent cache key avoids another sector query')
  assert.deepEqual(f.references.snapshot().cacheInsertions, savedInsertions)
  assert.equal(
    savedInsertions.at(-1).rawObjectId,
    raw.toString('hex'),
    'cache stores the exact first spelling and padding',
  )
  f.references.lookupNative(positionId(f, 2), f.queries)
  assert.equal(f.references.snapshot().cacheInsertions.length, savedInsertions.length + 1)
  f.queries.dispose()
  f.order.dispose()
  const restore = f.references.prepareRestore(saved, f.manager.entities, f.universe())
  try {
    restore.preflightApply()
    restore.apply()
    restore.publish()
  } finally {
    restore.discard()
  }
  f.order = f.boot()
  f.queries = new api.Queries({ references: f.references, order: f.order })
  assert.deepEqual(f.references.snapshot().cacheInsertions, savedInsertions)
  assert.equal(sameHandle(f.references.lookupNative(paddingAlias, f.queries), target), true)
  assert.equal(f.references.resolve(target).entity === staticActor(f).actor, true)
  assert.deepEqual(counters(f), { active: 0, created: 0, cleaned: 0, pins: 0 })
})

test('current Off handles validate while Destroyed handles reject without losing loaded links', async t => {
  const f = await fixture(t),
    { actor, handle } = staticActor(f),
    reference = savedReference(positionId(f), handle),
    loaded = f.order.membership(handle).loaded
  actor.base.flags.add('Off')
  const off = f.references.validateNotification(reference, f.queries, { clearingObjects: false })
  assert.equal(off.valid, true)
  assert.equal(off.reason, 'accepted')
  assert.equal(sameHandle(off.reference.currentHandle, handle), true)
  actor.base.flags.add('Destroyed')
  const destroyed = f.references.validateNotification(reference, f.queries, { clearingObjects: false })
  assert.equal(destroyed.valid, false)
  assert.equal(destroyed.reason, 'destroyed')
  assert.deepEqual(f.order.membership(handle).loaded, loaded)
  assert.deepEqual(counters(f), { active: 0, created: 0, cleaned: 0, pins: 0 })
})

test('missing SEC admission fails explicitly without leaking its own or a separately held query pin', async t => {
  const f = await fixture(t),
    held = f.queries.queryLocation({ low: 258, high: 131 }, 0x3ffff),
    before = counters(f),
    missing = positionId(f, 0, 0x42, [191, 320])
  assert.deepEqual(before, { active: 1, created: 1, cleaned: 0, pins: 1 })
  assert.throws(() => f.references.lookupNative(missing, f.queries), unsupported)
  assert.deepEqual(counters(f), before, 'rejected acquisition creates neither token nor pin')
  const reference = savedReference(positionId(f), staleHandle(), { low: 320, high: 191 })
  assert.throws(() => f.references.validateNotification(reference, f.queries, { clearingObjects: false }), unsupported)
  assert.deepEqual(counters(f), before, 'failed warmup does not release an unrelated live query')
  f.queries.cleanupQuery(held)
  assert.deepEqual(counters(f), { active: 0, created: 1, cleaned: 1, pins: 0 })
})

test('a covered empty tile is one acquired sector, with no invented TEMP_ID or alias', async t => {
  const f = await fixture(t),
    raw = positionId(f, 0, 0x55, [190, 300]),
    before = f.references.snapshot().cacheInsertions.length
  assert.equal(f.references.lookupNative(raw, f.queries), null)
  assert.deepEqual(counters(f), { active: 0, created: 1, cleaned: 1, pins: 0 })
  assert.equal(f.references.snapshot().cacheInsertions.length, before)
  assert.equal(f.references.lookupDiagnostics().lastReport, null)
})

test('a genuine query service cannot be reused with a different registry owner or a structural clone', async t => {
  const f = await fixture(t),
    other = new api.References({
      manager: f.manager,
      maps: f.maps,
      universe: f.universe(),
      initialRows: f.initialRows,
      sourceHistory: f.history,
      contentIdentity: 'a'.repeat(64),
      namespace: '8'.repeat(32),
      currentMap: () => ({ mapId: f.map.id, nativeMapId: 1 }),
    })
  f.recoveryExtras = [other]
  assert.throws(() => other.lookupNative(positionId(f), f.queries), /different runtime references/)
  assert.throws(() => f.references.lookupNative(positionId(f), { ...f.queries }), /genuine static query owner/)
  const forged = Object.assign(Object.create(api.Queries.prototype), { assertReferences() {} })
  assert.throws(() => f.references.lookupNative(positionId(f), forged), /genuine static query owner/)
  assert.throws(
    () => f.references.validateNotification(savedReference(positionId(f)), forged, { clearingObjects: false }),
    /genuine static query owner/,
  )
  assert.throws(
    () => other.validateNotification(savedReference(positionId(f)), f.queries, { clearingObjects: false }),
    /different runtime references/,
  )
  assert.deepEqual(counters(f), { active: 0, created: 0, cleaned: 0, pins: 0 })
})

test('disposed registries reject saved-null and zero-handle early validation paths', async t => {
  const f = await fixture(t),
    raw = Buffer.alloc(24),
    reference = savedReference(raw, { low: 0, high: 0 })
  f.references.dispose()
  assert.throws(() => f.references.validateNotification(reference, f.queries, { clearingObjects: false }), /disposed/)
  assert.throws(
    () =>
      f.references.validateNotification(savedReference(positionIdBytes(), { low: 0, high: 0 }), f.queries, {
        clearingObjects: false,
      }),
    /disposed/,
  )
  function positionIdBytes() {
    const bytes = Buffer.alloc(24)
    bytes.writeInt16LE(3)
    return bytes
  }
})

test('superseding allocations invalidate materialized readers but their genuine cleanup remains available', async t => {
  const f = await fixture(t),
    query = f.queries.queryLocation({ low: 258, high: 131 }, 0x2000b),
    before = f.queries.handles(query).map(handleText),
    prepared = f.references.prepareUniverse(f.manager.entities, f.universe())
  assert.equal(before.length, 3)
  try {
    prepared.preflightApply()
    prepared.apply()
    prepared.publish()
  } finally {
    prepared.discard()
  }
  assert.throws(() => f.queries.handles(query), unsupported)
  f.queries.cleanupQuery(query)
  assert.deepEqual(counters(f), { active: 0, created: 1, cleaned: 1, pins: 0 })
  assert.throws(() => f.queries.cleanupQuery(query), /cleaned|forged/)
})
