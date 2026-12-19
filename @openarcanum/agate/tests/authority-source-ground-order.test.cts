// SPDX-License-Identifier: GPL-3.0-or-later
// Real raw SEC/mobile admission and genuine Manager/reference allocations.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const NAMES =
  'Wall Portal Container Scenery Projectile Weapon Ammo Armor Gold Food Scroll Key KeyRing Written Generic Pc Npc Trap'.split(
    ' ',
  )
let api: any
let completed = 0
afterEach(async () => {
  const report = (phase: string) => {
    if (process.env.OPENARCANUM_SOURCE_GROUND_MEMORY !== '1') return
    const memory = process.memoryUsage(),
      status =
        process.platform === 'linux' ? (require('node:fs').readFileSync('/proc/self/status', 'utf8') as string) : '',
      vmData = /^VmData:\s+(\d+) kB$/m.exec(status)
    console.log(
      JSON.stringify({
        sourceGroundMemory: {
          case: completed,
          phase,
          rss: memory.rss,
          heapUsed: memory.heapUsed,
          heapTotal: memory.heapTotal,
          external: memory.external,
          arrayBuffers: memory.arrayBuffers,
          vmDataKiB: vmData ? Number(vmData[1]) : null,
        },
      }),
    )
  }
  completed++
  report('after-cleanup')
  await new Promise<void>(resolve => setImmediate(resolve))
  report('after-immediate')
})
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as GameWorld} from './shared/GameWorld'; export {default as GameMap} from './shared/map/GameMap'; export {default as GameEventEmitter} from './shared/misc/EventEmitter';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export {default as StaticQueries} from './server/authority/AuthorityStaticReferenceQueries';
    export {captureAuthorityStaticReferenceRouteScope,queryAuthorityStaticReferenceRouteScopeRows,queryAuthorityStaticReferenceRouteScopeRectangleRows,assertAuthorityStaticReferenceRouteScope,disposeAuthorityStaticReferenceRouteScope} from './server/authority/AuthorityStaticReferenceQueries';
    export {captureAuthoritySourceGroundRouteQuery,assertAuthoritySourceGroundRouteQuery,readAuthoritySourceGroundRouteQueryCount} from './server/authority/AuthoritySourceGroundOrder';
    export * from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalFollowerWorld';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as Manager,captureManagerPlanningAllocation,captureManagerPlanningAllocationFromLease,assertManagerPlanningAllocation,assertManagerPlanningAllocationLifetime,disposeManagerPlanningAllocation} from './shared/entity/Manager';`,
      loader: 'ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-source-ground-order.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const equalHandle = (a: any, b: any) => a?.low === b?.low && a?.high === b?.high
const tile = (f: any, x = 131, y = 258) => ({ mapId: f.map.id, location: [x, y] })
const sector = (f: any, x = 2, y = 4) => ({ mapId: f.map.id, sector: [x, y] })
const address = (actor: any) => ({ mapId: actor.map.id, location: [actor.base.location.x, actor.base.location.y] })
const partition = (pose: any) => ({
  mapId: pose.mapId,
  sector: pose.location.map((coordinate: number) => Math.floor(coordinate / 64)),
})
const handleStrings = (rows: any[]) => rows.map(row => `${row.low}:${row.high}`)
const fixtureSource =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
const fixture = (settings: any = {}, types: readonly string[] = [], locations: Record<string, [number, number]> = {}) =>
  fixtureSource.createAuthoritySourceGroundWorld(api, settings, types, locations)

function registryKey(f: any, sourceKey: string) {
  return f.references.snapshot().rows.find((row: any) => row.sourceRowKey === sourceKey).key
}
function sourceKeys(f: any, handles: any[]) {
  const rows = f.references.snapshot().rows
  return handles.map(handle => rows.find((row: any) => equalHandle(row.handle, handle)).sourceRowKey)
}
function move(f: any, actor: any, pose: any) {
  actor.map = f.maps.get(pose.mapId)
  actor.base.location.set(pose.location[0], pose.location[1])
}
function journal(f: any, ledger: any, actor: any, destination: any, apply = true) {
  const token = {},
    handle = f.references.handleFor(actor),
    before = address(actor)
  ledger.stage(token, { kind: 'loaded-move', handle, tile: destination })
  ledger.stage(token, { kind: 'find-relocate', handle, pose: destination })
  const transaction = ledger.prepare(token)
  transaction.preflightApply()
  if (apply) {
    move(f, actor, destination)
    transaction.apply()
  }
  return { token, transaction, before }
}

test('source arrays are adopted exactly and Find preserves every original row including held and source-only metadata', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    source = f.history.maps[0]
  for (const bucket of source.sectors[0].loaded) {
    const actual = sourceKeys(f, ledger.queryLoaded({ mapId: f.map.id, location: bucket.location }, 0x3ffff, 0)).filter(
      (key: string | null) => key !== null,
    )
    assert.deepEqual(actual, bucket.rows)
  }
  const original = source.find.find((bucket: any) => bucket.sector[0] === 2 && bucket.sector[1] === 4)
  assert.deepEqual(
    sourceKeys(f, ledger.queryFind(sector(f))).filter((key: string | null) => key !== null),
    original.rows,
  )
  const saved = ledger.snapshot(),
    findKeys = saved.find.flatMap((bucket: any) => bucket.keys),
    expected = source.find.flatMap((bucket: any) => bucket.rows.map((key: string) => registryKey(f, key)))
  assert.equal(
    expected.every((key: string) => findKeys.includes(key)),
    true,
  )
  const metadata = f.references
    .snapshot()
    .rows.find(
      (row: any) =>
        row.sourceRowKey &&
        f.history.objects.some((source: any) => source.key === row.sourceRowKey) &&
        f.references.resolve(row.handle) === null,
    )
  assert.ok(metadata)
  assert.equal(findKeys.includes(metadata.key), true)
  assert.equal(f.references.resolve(metadata.handle), null)
  assert.throws(() => ledger.stage({}, { kind: 'find-detach', handle: metadata.handle }), /metadata-only/)
})

test('source UnderAll head splices survive adoption rather than being reinserted or sorted again', async t => {
  const f = await fixture({ staticFlags: 4, staticSceneryFlags: 0x201 })
  t.after(() => f.close())
  const ledger = f.boot(),
    raw = f.history.objects.filter((row: any) => row.kind === 'static'),
    expected = raw.map((row: any) => row.key).reverse()
  assert.deepEqual(sourceKeys(f, ledger.queryLoaded(tile(f), 1 << 3, 0)), expected)
  assert.deepEqual(
    ledger
      .snapshot()
      .loaded.find((row: any) => row.keys.some((key: string) => key === registryKey(f, raw[0].key)))
      .keys.slice(0, 3),
    expected.map((key: string) => registryKey(f, key)),
  )
})

test('complete explicit modern acquisition is mandatory and may deliberately retain no links', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  assert.throws(() => f.boot({ modernInsertions: [] }), /omits an active/)
  assert.throws(
    () => f.boot({ modernInsertions: [f.options.modernInsertions[0], f.options.modernInsertions[0]] }),
    /unique genuine/,
  )
  const source = f.entities[0]
  assert.throws(
    () => f.boot({ modernInsertions: [{ actor: source, loaded: address(source), find: partition(address(source)) }] }),
    /non-source/,
  )
  const ledger = f.boot({
    modernInsertions: f.options.modernInsertions.map((row: any) => ({ actor: row.actor, loaded: null, find: null })),
  })
  for (const actor of f.modern)
    assert.deepEqual(ledger.membership(f.references.handleFor(actor)), { loaded: null, find: null })
  assert.equal(
    sourceKeys(f, ledger.queryLoaded(tile(f), 0x3ffff, 0)).some((key: string | null) => key === null),
    false,
  )
})

test('all eighteen modern types use genuine allocations and explicit source-independent insertion order', async t => {
  const f = await fixture({}, NAMES)
  t.after(() => f.close())
  const ledger = f.boot()
  for (let index = 0; index < 18; index++) {
    const actor = f.modern.find((entity: any) => entity.base.type === NAMES[index]),
      handle = f.references.handleFor(actor),
      rows = ledger.queryLoadedRows(tile(f), 1 << index, 0)
    assert.equal(
      rows.some((row: any) => equalHandle(row.handle, handle) && row.executable && row.sourceRowKey === null),
      true,
    )
  }
  const saved = ledger.snapshot()
  assert.equal(saved.rows.filter((row: any) => row.sourceRowKey === null).length, 18)
})

test('live flag filtering preserves links and does not exclude Inventory or visibility flags', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    handle = f.references.handleFor(f.player)
  f.player.base.flags.add(['Inventory', 'DontDraw', 'Invisible', 'NoBlock'])
  assert.equal(
    ledger.queryLoaded(tile(f), 1 << 15, 3).some((row: any) => equalHandle(row, handle)),
    true,
  )
  f.player.scriptOff = true
  assert.deepEqual(ledger.queryLoaded(tile(f), 1 << 15, 3), [])
  f.player.scriptOff = false
  f.player.base.flags.add('Destroyed')
  assert.deepEqual(ledger.queryLoaded(tile(f), 1 << 15, 3), [])
  assert.equal(ledger.queryLoaded(tile(f), 1 << 15, 0).length, 1)
  assert.equal(ledger.membership(handle).loaded !== null, true)
})

test('same-pose loaded move is a real splice while same-sector Find relocation retains its place', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const ledger = f.boot(),
    actor = f.player,
    beforeFind = ledger.queryFind(sector(f)),
    before = ledger.queryLoaded(tile(f), 0x3ffff, 0),
    handle = f.references.handleFor(actor),
    update = journal(f, ledger, actor, tile(f))
  assert.equal(equalHandle(before[before.length - 1], handle), false)
  const after = ledger
    .queryLoadedRows(tile(f), 0x3ffff, 0)
    .filter((row: any) => row.sourceRowKey === null)
    .map((row: any) => row.handle)
  assert.equal(equalHandle(after[after.length - 1], handle), true)
  assert.deepEqual(handleStrings(ledger.queryFind(sector(f))), handleStrings(beforeFind))
  update.transaction.preflightRollback()
  update.transaction.rollback()
  assert.deepEqual(handleStrings(ledger.queryLoaded(tile(f), 0x3ffff, 0)), handleStrings(before))
  assert.throws(update.transaction.apply, /retired/)
})

test('cross-sector journal changes loaded membership and prepends Find exactly once, with reversible metadata', async t => {
  const f = await fixture({ sectors: 2 })
  t.after(() => f.close())
  const ledger = f.boot(),
    actor = f.player,
    before = ledger.snapshot(),
    target = tile(f, 131, 322),
    handle = f.references.handleFor(actor),
    next = journal(f, ledger, actor, target)
  assert.equal(
    ledger.queryLoaded(target, 1 << 15, 0).some((row: any) => equalHandle(row, handle)),
    true,
  )
  assert.equal(equalHandle(ledger.queryFind(sector(f, 2, 5))[0], handle), true)
  assert.deepEqual(ledger.queryLoaded(tile(f), 1 << 15, 0), [])
  next.transaction.preflight(true)
  next.transaction.rollback()
  move(f, actor, next.before)
  assert.deepEqual(ledger.snapshot(), before)
})

test('physical writes must follow preflight and precede apply; omitted movement invalidates even an empty destination query', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    target = tile(f, 132, 258),
    update = journal(f, ledger, f.player, target, false)
  assert.throws(update.transaction.apply, /unjournaled physical movement/)
  move(f, f.player, target)
  update.transaction.apply()
  update.transaction.publish()
  assert.equal(ledger.queryLoaded(target, 1 << 15, 0).length, 1)
  move(f, f.player, tile(f, 133, 258))
  assert.throws(() => ledger.queryLoaded(tile(f, 133, 258), 0x3ffff, 0), /unjournaled physical movement/)
  assert.throws(() => ledger.queryFind(sector(f)), /unjournaled physical movement/)
})

test('complete source coverage distinguishes an empty loaded tile from an unacquired SEC', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot()
  assert.deepEqual(ledger.queryLoaded(tile(f, 190, 300), 0x3ffff), [])
  assert.throws(() => ledger.queryLoaded(tile(f, 191, 320), 0x3ffff), /complete already-loaded/)
  assert.throws(() => ledger.queryFind(sector(f, 1, 4)), /complete already-loaded/)
  const region = f.map.loadedSectorRegion
  f.map.loadedSectorRegion = { ...region, width: region.width + 1 }
  assert.throws(() => ledger.queryLoaded(tile(f), 0x3ffff), /world geometry/)
  assert.throws(() => f.boot(), /lacks a source SEC/)
  f.map.loadedSectorRegion = region
})

test('Ground rechecks live region identity and JSON hooks even with frozen sector bounds', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const region = f.map.loadedSectorRegion,
    frozen = Object.freeze({ ...region }),
    mutable = { ...region }
  f.map.loadedSectorRegion = frozen
  try {
    const ground = f.boot()
    f.map.loadedSectorRegion = Object.freeze({ ...frozen })
    assert.throws(() => ground.validateCurrent(), /world geometry/)
    f.map.loadedSectorRegion = frozen

    const stringify = JSON.stringify
    JSON.stringify = function (value, replacer, space) {
      assert.equal(this === JSON, true)
      return value === frozen ? 'changed' : Reflect.apply(stringify, this, [value, replacer, space])
    }
    try {
      assert.throws(() => ground.validateCurrent(), /world geometry/)
    } finally {
      JSON.stringify = stringify
    }

    Object.defineProperty(Object.prototype, 'toJSON', {
      configurable: true,
      value() {
        return this === frozen ? 'changed' : this
      },
    })
    try {
      assert.throws(() => ground.validateCurrent(), /world geometry/)
    } finally {
      Reflect.deleteProperty(Object.prototype, 'toJSON')
    }
    ground.validateCurrent()

    f.map.loadedSectorRegion = mutable
    const other = f.boot()
    mutable.width++
    assert.throws(() => other.validateCurrent(), /world geometry/)
    mutable.width--
    other.validateCurrent()
  } finally {
    f.map.loadedSectorRegion = region
  }
})

test('queries retain opaque allocation-table identity without snapshotting or initializing source current IDs', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    original = f.references.snapshot.bind(f.references),
    token = f.references.allocationRevision()
  assert.equal(Object.isFrozen(token), true)
  assert.equal(Reflect.ownKeys(token).length, 0)
  let snapshots = 0
  f.references.snapshot = () => {
    snapshots++
    return original()
  }
  for (let i = 0; i < 20; i++) {
    ledger.queryLoaded(tile(f), 0x3ffff, 0)
    ledger.queryFind(sector(f))
  }
  assert.equal(snapshots, 0)
  const scenery = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    handle = f.references.handleFor(scenery)
  f.references.currentObjectId(handle)
  assert.equal(f.references.allocationRevision() === token, true)
  ledger.queryLoaded(tile(f), 0x3ffff, 0)
  assert.equal(snapshots, 0)
  const changed = f.references.prepareUniverse(f.manager.entities, f.universe())
  changed.preflight()
  changed.apply()
  assert.equal(f.references.allocationRevision() === token, false)
  assert.throws(() => ledger.queryLoaded(tile(f), 0x3ffff), /allocation table changed/)
  changed.rollback()
  changed.discard()
  assert.equal(f.references.allocationRevision() === token, true)
  ledger.validateCurrent()
})

test('a prepared move adopts a replacement reference table only for the same exact allocation universe', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    target = tile(f, 132, 258),
    update = journal(f, ledger, f.player, target, false),
    referenceUpdate = f.references.prepareUniverse(f.manager.entities, f.universe())
  referenceUpdate.preflight()
  move(f, f.player, target)
  referenceUpdate.apply()
  update.transaction.apply()
  assert.equal(ledger.queryLoaded(target, 1 << 15, 0).length, 1)
  update.transaction.preflightRollback()
  referenceUpdate.preflightRollback()
  update.transaction.rollback()
  referenceUpdate.rollback()
  referenceUpdate.discard()
  move(f, f.player, update.before)
  ledger.validateCurrent()
})

test('same-table Ground apply retains leases and still checks untouched allocations', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const ledger = f.boot(),
    before = ledger.snapshot(),
    target = tile(f, 132, 258),
    actor = f.player,
    other = f.modern.find((entity: any) => entity.base.type === 'Generic'),
    update = journal(f, ledger, actor, target, false)
  const revision = f.references.allocationRevision(),
    capture = f.manager.captureEntityAllocation.bind(f.manager)
  let captures = 0
  f.manager.captureEntityAllocation = (entity: any) => {
    captures++
    return capture(entity)
  }
  move(f, actor, target)
  other.base.offset.set(0, 1)
  assert.throws(update.transaction.apply, /unjournaled screen offset mutation/)
  other.base.offset.set(0, 0)
  update.transaction.apply()
  assert.equal(captures, 0)
  assert.equal(f.references.allocationRevision() === revision, true)
  assert.deepEqual(ledger.read(f.references.handleFor(actor)).pose, target)
  update.transaction.preflightRollback()
  update.transaction.rollback()
  move(f, actor, update.before)
  assert.deepEqual(ledger.snapshot(), before)
})

test('Ground validation rejects invalid live coordinates and seals only consistent staged links', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    before = ledger.snapshot(),
    actor = f.player,
    location = actor.base.location,
    offset = actor.base.offset
  const x = location.x,
    offsetX = offset.x
  try {
    location.x = x + 0.5
    assert.throws(() => ledger.validateCurrent(), /signed32 coordinate pair required/)
    location.x = f.map.width * 64
    assert.throws(() => ledger.validateCurrent(), /tile outside canonical world/)
    location.x = x
    offset.x = NaN
    assert.throws(() => ledger.validateCurrent(), /signed32 coordinate pair required/)
  } finally {
    location.x = x
    offset.x = offsetX
  }
  const token = {},
    handle = f.references.handleFor(actor)
  ledger.stage(token, { kind: 'pose', handle, pose: tile(f, 132, 258) })
  assert.throws(() => ledger.prepare(token), /candidate loaded link differs from final pose/)
  assert.deepEqual(ledger.snapshot(), before)
})

test('snapshot restoration preserves exact ordered arrays and rejects tampered source universe coverage handles and duplicates', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const ledger = f.boot(),
    before = ledger.snapshot(),
    update = journal(f, ledger, f.player, tile(f, 132, 258))
  update.transaction.publish()
  const moved = ledger.snapshot(),
    restore = ledger.prepareRestore(before)
  restore.preflightApply()
  move(f, f.player, tile(f))
  restore.apply()
  assert.deepEqual(ledger.snapshot(), before)
  restore.preflightRollback()
  restore.rollback()
  move(f, f.player, tile(f, 132, 258))
  assert.deepEqual(ledger.snapshot(), moved)
  const badRows = structuredClone(moved)
  badRows.rows.pop()
  assert.throws(() => ledger.prepareRestore(badRows), /universe is incomplete/)
  const badHandle = structuredClone(moved)
  badHandle.rows[0].handle.high ^= 8
  assert.throws(() => ledger.prepareRestore(badHandle), /handle differs/)
  const duplicate = structuredClone(moved)
  duplicate.loaded[0].keys.push(duplicate.loaded[0].keys[0])
  assert.throws(() => ledger.prepareRestore(duplicate), /duplicate or misplaced/)
  const badCoverage = structuredClone(moved)
  badCoverage.coverage.pop()
  assert.throws(() => ledger.prepareRestore(badCoverage), /coverage differs/)
  assert.deepEqual(ledger.snapshot(), moved)
})

test('source capability and allocation revocation reject copied worlds, expired leases and retained participant use after disposal', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.throws(() => f.boot({ history: { ...f.history } }), /unminted|disposed/)
  let getter = 0
  assert.throws(
    () =>
      f.boot({
        initialRows: {
          get rows() {
            getter++
            return f.initialRows.rows
          },
        },
      }),
    /foreign|unminted/,
  )
  assert.equal(getter, 0)
  const ledger = f.boot(),
    token = {},
    handle = f.references.handleFor(f.player)
  ledger.stage(token, { kind: 'loaded-move', handle, tile: tile(f) })
  const pending = ledger.prepare(token)
  ledger.dispose()
  pending.discard()
  assert.throws(pending.apply, /disposed/)
  assert.throws(() => ledger.snapshot(), /disposed/)
  const live = f.boot(),
    actor = f.entities.find((entity: any) => entity.base.type === 'Scenery')
  f.manager.removeEntity(actor)
  assert.throws(() => live.queryLoaded(tile(f), 0x3ffff, 0), /expired|epoch|registry|allocation/)
})

test('authoritative locomotion offset is an explicit input to future splices without reordering existing arrays', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  let offset: [number, number] = [0, 0]
  const ledger = f.boot({ sourceOffset: (actor: any) => (actor === f.player ? offset : null) }),
    before = ledger.queryLoaded(tile(f), 0x3ffff, 0),
    handle = f.references.handleFor(f.player),
    token = {}
  ledger.stage(token, { kind: 'loaded-move', handle, tile: tile(f), screenOffset: [30, -12] })
  const next = ledger.prepare(token)
  next.preflightApply()
  offset = [30, -12]
  next.apply()
  assert.deepEqual(ledger.queryLoadedRows(tile(f), 1 << 15, 0)[0].facts.screenOffset, offset)
  assert.equal(before.length > 0, true)
  next.publish()
})

test('every staged insertion compares the complete preceding candidate offset prefix and failed apply leaves arrays unchanged', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const ledger = f.boot(),
    actor = f.player,
    other = f.modern.find((entity: any) => entity.base.type === 'Generic'),
    token = {},
    before = ledger.snapshot(),
    actorHandle = f.references.handleFor(actor),
    otherHandle = f.references.handleFor(other)
  // Equal zero keys start PC,Generic. Candidate PC y20 sorts AFTER Generic
  // y0; an old-offset comparison instead appends Generic after PC.
  ledger.stage(token, { kind: 'loaded-move', handle: actorHandle, tile: tile(f), screenOffset: [0, 20] })
  ledger.stage(token, { kind: 'loaded-move', handle: otherHandle, tile: tile(f), screenOffset: [0, 0] })
  const participant = ledger.prepare(token)
  participant.preflightApply()
  assert.throws(participant.apply, /screen offset/)
  assert.deepEqual(ledger.snapshot(), before)
  actor.base.offset.set(0, 20)
  participant.apply()
  const current = ledger
    .queryLoadedRows(tile(f), (1 << 15) | (1 << 14), 0)
    .filter((row: any) => row.sourceRowKey === null)
    .map((row: any) => row.handle)
  assert.deepEqual(handleStrings(current), handleStrings([otherHandle, actorHandle]))
  participant.preflightRollback()
  participant.rollback()
  actor.base.offset.set(0, 0)
  assert.deepEqual(ledger.snapshot(), before)
})

test('in-place Manager additions and genuine pooled ABA invalidate even an empty queried bucket', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    prototype = f.player.base.prototype,
    extra = await f.manager.newEntity('untracked-extra', { Base: { prototype } })
  extra.sourcePath = 'untracked-extra.json'
  extra.map = f.map
  assert.throws(() => ledger.queryLoaded(tile(f, 140, 280), 0x3ffff, 0), /membership changed/)
  f.manager.removeEntity(extra)
  ledger.validateCurrent()
  const actor = f.player,
    id = actor.id,
    sourcePath = actor.sourcePath,
    pose = address(actor)
  f.manager.removeEntity(actor)
  const replacement = await f.manager.newEntity(id, { Base: { prototype, location: pose.location } })
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  assert.equal(replacement === actor, true, 'pooled object itself is reused')
  assert.throws(() => ledger.queryLoaded(tile(f, 140, 280), 0x3ffff, 0), /expired|active epoch|allocation/)
})

test('current ordering fields require real offsets rather than inferred modern zero defaults', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    offset = f.player.base.offset
  f.player.base.offset = null
  assert.throws(() => ledger.queryLoaded(tile(f), 1 << 15, 0), /screen offset requires/)
  f.player.base.offset = offset
  ledger.validateCurrent()
})

test('offset-only and ordering-class mutations invalidate queries while Off and ordinary frame changes retain exact arrays', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    before = ledger.snapshot(),
    actor = f.player
  actor.base.offset.set(0, 1)
  assert.throws(() => ledger.queryLoaded(tile(f, 140, 280), 0x3ffff, 0), /screen offset mutation/)
  actor.base.offset.set(0, 0)
  actor.base.flags.add('Flat')
  assert.throws(() => ledger.queryLoaded(tile(f), 0x3ffff, 0), /ordering input mutation/)
  actor.base.flags.remove('Flat')
  actor.visual.classes.current.frame = 2
  actor.scriptOff = true
  assert.equal(ledger.queryLoaded(tile(f), 1 << 15, 0).length, 1)
  assert.deepEqual(ledger.snapshot().loaded, before.loaded)
  actor.scriptOff = false
  const token = {},
    handle = f.references.handleFor(actor)
  ledger.stage(token, { kind: 'loaded-move', handle, tile: tile(f) })
  const candidate = ledger.prepare(token)
  actor.base.flags.add('Flat')
  assert.throws(candidate.apply, /ordering input mutation/)
  actor.base.flags.remove('Flat')
  candidate.rollback()
  assert.deepEqual(ledger.snapshot(), before)
})

test('source initial offsets must match byte-backed history even when their quantized ordering key is equal', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const source = f.entities.find((entity: any) => entity.base.type === 'Scenery'),
    before = source.base.offset.y
  source.base.offset.set(source.base.offset.x, before + 1)
  assert.throws(() => f.boot(), /initial current ordering fields/)
  source.base.offset.set(source.base.offset.x, before)
  f.boot().validateCurrent()
})

test('direct rollback independently rejects a superseded physical world and retains its applied link state', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    target = tile(f, 132, 258),
    next = journal(f, ledger, f.player, target),
    saved = ledger.snapshot()
  move(f, f.player, tile(f, 133, 258))
  assert.throws(next.transaction.rollback, /unjournaled physical movement/)
  move(f, f.player, target)
  assert.deepEqual(ledger.snapshot(), saved)
  next.transaction.rollback()
  move(f, f.player, next.before)
  ledger.validateCurrent()
})

test('the real follower World consumes maintained raw-source order without using final tile dictionaries', async t => {
  const f = await fixture({}, ['Npc', 'Container', 'Scenery'], {
    Pc: [134, 258],
    Npc: [131, 258],
    Container: [132, 258],
    Scenery: [132, 258],
  })
  t.after(() => f.close())
  const actor = f.modern.find((entity: any) => entity.base.type === 'Npc'),
    crate = f.modern.find((entity: any) => entity.base.type === 'Container'),
    scenery = f.modern.find((entity: any) => entity.base.type === 'Scenery')
  actor.visual.classes.current.type = 'Critter'
  const ledger = f.boot(),
    query = (location: [number, number]) =>
      ledger.queryLoadedRows({ mapId: f.map.id, location }, 0x3ffff, 0).map((row: any) => {
        const execution = f.references.resolve(row.handle)
        assert.ok(execution, 'this reached owned tile has only selected execution rows')
        return execution.entity
      }),
    floor = {
      type: 'Tile',
      blocked: false,
      originalArtId: 0,
      originalBlocking: {
        sectorMask: false,
        artBlocked: false,
        artCause: null,
        grounded: false,
        ignoringOrdinaryTileNames: false,
        associatedTileFlags: 0,
      },
    }
  // Deliberately omit all object dictionaries. Only source-backed loaded links
  // can yield these blockers; the modern fallback would see an empty tile.
  f.map.getTile = () => floor
  const world = api.createOriginalFollowerWorld(f.map, {
      canOpen: () => true,
      sourceOffset: () => null,
      portalPermission() {
        throw new Error('unexpected portal')
      },
      loadedObjectsAt: query,
    }),
    probe = () => world.nearProbe(actor, f.player, [1, 0])
  assert.equal(probe().blockerType, 2)
  crate.scriptOff = true
  assert.equal(probe().blockerType, 3)
  const token = {}
  ledger.stage(token, { kind: 'loaded-unlink', handle: f.references.handleFor(scenery) })
  const unlink = ledger.prepare(token)
  unlink.preflightApply()
  unlink.apply()
  assert.equal(probe().blockerPresent, false)
  unlink.preflightRollback()
  unlink.rollback()
  assert.equal(probe().blockerType, 3)
})

function paired(reference: any, ground: any) {
  let started = false,
    finished = false
  return {
    preflightApply() {
      reference.preflight()
      ground.preflightApply()
    },
    apply() {
      started = true
      reference.apply()
      ground.apply()
    },
    rollback() {
      if (finished) return
      ground.rollback()
      if (started) reference.rollback()
      else reference.discard()
      finished = true
    },
    publish() {
      reference.publish()
      ground.publish()
      finished = true
    },
    discard() {
      ground.discard()
      reference.discard()
    },
  }
}
function admitBirth(f: any, ledger: any, final: any, actor: any) {
  const registry = final.context.entityRegistry,
    rows = api.readAuthorityRuntimeReferenceCandidate(final.reference.allocations, f.references, f.manager, registry),
    member = rows.find((value: any) => value.actor === actor),
    token = {},
    pose = tile(f)
  assert.ok(member)
  ledger.begin(token, final.reference.allocations, registry)
  ledger.stage(token, { kind: 'admit', handle: member.row.handle, pose })
  ledger.stage(token, { kind: 'find-attach', handle: member.row.handle, pose })
  ledger.stage(token, { kind: 'loaded-insert', handle: member.row.handle, tile: pose })
  return { member, ground: ledger.prepare(token) }
}

test('detached operation-time facts preserve intermediate insertion history even when final ECS fields agree', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const ledger = f.boot(),
    token = {},
    registry = f.manager.entities,
    reference = f.references.prepareUniverse(registry, f.universe()),
    pc = f.references.handleFor(f.player),
    generic = f.references.handleFor(f.modern.find((actor: any) => actor.base.type === 'Generic')),
    pcFacts = ledger.read(pc).facts,
    genericFacts = ledger.read(generic).facts
  ledger.begin(token, reference.allocations, registry)
  ledger.stage(token, {
    kind: 'loaded-move',
    handle: pc,
    tile: tile(f),
    facts: { ...pcFacts, id: 'untrusted-label', screenOffset: [0, 20] },
  })
  ledger.stage(token, { kind: 'loaded-move', handle: generic, tile: tile(f), facts: { ...genericFacts } })
  ledger.stage(token, { kind: 'facts', handle: pc, facts: { ...pcFacts } })
  const ground = ledger.prepare(token)
  reference.preflight()
  ground.preflightApply()
  reference.apply()
  ground.apply()
  const order = ledger
    .queryLoadedRows(tile(f), (1 << 14) | (1 << 15), 0)
    .filter((row: any) => row.sourceRowKey === null)
    .map((row: any) => row.handle)
  assert.deepEqual(handleStrings(order), handleStrings([generic, pc]))
  assert.deepEqual(ledger.read(pc).facts.screenOffset, [0, 0])
  assert.equal(ledger.read(pc).key.includes('untrusted-label'), false)
  ground.preflightRollback()
  ground.rollback()
  reference.rollback()
  reference.discard()
  assert.deepEqual(
    handleStrings(
      ledger
        .queryLoadedRows(tile(f), (1 << 14) | (1 << 15), 0)
        .filter((row: any) => row.sourceRowKey === null)
        .map((row: any) => row.handle),
    ),
    handleStrings([pc, generic]),
  )
})

test('facts-only journals share the after-state roster review and reject drift at each phase', async t => {
  const f = await fixture({ fixedInitialStructure: true, ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  let aid = 0x28002000,
    mapReads = 0,
    fallbackCalls = 0
  const ledger = f.boot({ sourceCurrentAid: (actor: any) => (actor === f.player ? aid : null) }),
    pc = f.references.handleFor(f.player),
    neighbor = f.modern.find((actor: any) => actor.base.type === 'Npc'),
    readMap = f.maps.get,
    original = f.references.assertCurrentAllocationPopulation
  const stage = (next: number) => {
    const token = {},
      facts = ledger.read(pc).facts
    ledger.stage(token, { kind: 'facts', handle: pc, facts: { ...facts, currentArtId: next } })
    return token
  }
  const prepare = (next: number) => {
    const transaction = ledger.prepare(stage(next))
    transaction.preflightApply()
    return transaction
  }
  const apply = (next: number, fallback: boolean) => {
    const transaction = prepare(next)
    if (fallback)
      f.references.assertCurrentAllocationPopulation = function () {
        fallbackCalls++
        return original.call(this)
      }
    aid = next
    mapReads = 0
    try {
      transaction.apply()
      const reads = mapReads
      transaction.publish()
      return reads
    } finally {
      delete f.references.assertCurrentAllocationPopulation
      transaction.discard()
    }
  }
  const rejectMove = (actor: typeof f.player, audit: () => void) => {
    const location = actor.base.location,
      x = location.x
    location.x++
    try {
      assert.throws(audit, /unjournaled physical movement/)
    } finally {
      location.x = x
    }
  }
  const unsealed = stage(aid)
  rejectMove(neighbor, () => ledger.prepare(unsealed))
  const sealed = ledger.prepare(stage(aid))
  try {
    rejectMove(neighbor, sealed.preflightApply)
  } finally {
    sealed.discard()
  }
  const ready = prepare(aid)
  try {
    rejectMove(neighbor, ready.apply)
  } finally {
    ready.discard()
  }
  apply(aid + 1, false)

  f.maps.get = function (key: string) {
    mapReads++
    return readMap.call(this, key)
  }
  try {
    const combined = apply(aid + 1, false),
      separate = apply(aid + 1, true)
    assert.equal(fallbackCalls, 1)
    assert.ok(combined < separate, `expected fewer live map reads, got ${combined} and ${separate}`)
    assert.equal(ledger.read(pc).facts.currentArtId, aid)
    const candidate = prepare(aid)
    try {
      rejectMove(f.player, candidate.apply)
    } finally {
      candidate.discard()
    }
    apply(aid + 1, false)
    assert.equal(ledger.read(pc).facts.currentArtId, aid)
  } finally {
    delete f.maps.get
  }
})

test('a sealed roster review catches an earlier actor ID changed by a later member read', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Generic'])
  t.after(() => f.close())
  const refs = f.references,
    selected = f.player,
    later = f.modern[1],
    id = selected.id,
    prototypes = f.manager.prototypes,
    get = prototypes.get,
    laterPrototype = String(later.base.prototype)
  const roster = [...f.manager.entities.values()].map(actor => {
    const { row } = refs.allocationRow(refs.handleFor(actor))
    return { actor, key: row.key, incarnation: row.incarnation }
  })
  const review = refs.createPopulationReview(roster)
  let changes = 0
  prototypes.get = function (key: string) {
    if (key === laterPrototype) {
      changes++
      selected.id = 'changed-by-later-member'
    }
    return get.call(this, key)
  }
  try {
    assert.throws(() => refs.assertPopulationReview(review), /retained roster membership changed/)
    assert.equal(changes, 1)
  } finally {
    delete prototypes.get
    selected.id = id
  }
  refs.assertPopulationReview(review)
})

test('genuine staged births require explicit admission and link events then become leased query rows after finalization', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const ledger = f.boot()
  let actor: any, captured: any
  f.setReferenceFinalizer((final: any) => {
    captured = admitBirth(f, ledger, final, actor)
    return paired(final.reference, captured.ground)
  })
  const born = f.createBirth((_draft: any, entity: any) => {
    actor = entity
  })
  assert.equal(f.references.resolve(captured.member.row.handle), null)
  assert.equal(f.manager.entities.has(actor.id), false)
  born.tx.commit()
  assert.equal(f.manager.captureEntityAllocation(actor).isCurrent(), true)
  assert.equal(
    ledger
      .queryLoaded(tile(f), 1 << captured.member.row.typeId, 0)
      .some((handle: any) => equalHandle(handle, captured.member.row.handle)),
    true,
  )
  assert.equal(
    ledger.queryFind(sector(f)).some((handle: any) => equalHandle(handle, captured.member.row.handle)),
    true,
  )
  born.tx.flushEffects()
  assert.equal(f.references.resolve(captured.member.row.handle).entity === actor, true)
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceCandidate(
        f.lastFinal.reference.allocations,
        f.references,
        f.manager,
        f.manager.entities,
        'installed',
      ),
    /expired/,
  )
  assert.equal(ledger.read(captured.member.row.handle).executable, true)
})

test('a genuine new roster cannot silently acquire links or escape a failed finalization through a copied capability', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const ledger = f.boot(),
    before = ledger.snapshot()
  let actor: any
  f.setReferenceFinalizer((final: any) => {
    const bad = {}
    assert.throws(() => ledger.begin(bad, { ...final.reference.allocations }, final.context.entityRegistry), /unminted/)
    const token = {}
    ledger.begin(token, final.reference.allocations, final.context.entityRegistry)
    assert.throws(() => ledger.prepare(token), /explicit admission/)
    ledger.discard(token)
    return final.reference
  })
  const skipped = f.createBirth((_draft: any, entity: any) => {
    actor = entity
  })
  skipped.tx.rollback()
  assert.deepEqual(ledger.snapshot(), before)
  assert.equal(f.manager.entities.has(actor.id), false)
  f.setReferenceFinalizer((final: any) => paired(final.reference, admitBirth(f, ledger, final, actor).ground))
  const failed = f.createBirth((draft: any, entity: any) => {
    actor = entity
    draft.enlist({
      apply() {
        throw Error('owned lifecycle-prefix failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.tx.commit(), /owned lifecycle-prefix failure/)
  assert.deepEqual(ledger.snapshot(), before)
  assert.equal(f.references.handleFor(actor), null)
})

test('source ledger restore keeps omitted genuine birth futures inactive and fresh restore never fabricates their Entity', async t => {
  const old = await fixture({ births: true }),
    fresh = await fixture({ births: true })
  t.after(() => old.close())
  t.after(() => fresh.close())
  const ledger = old.boot(),
    freshLedger = fresh.boot(),
    before = old.saveBirths(),
    beforeGround = ledger.snapshot()
  let actor: any, activeHandle: any
  old.setReferenceFinalizer((final: any) => {
    const value = admitBirth(old, ledger, final, actor)
    activeHandle = value.member.row.handle
    return paired(final.reference, value.ground)
  })
  const birth = old.createBirth((_draft: any, entity: any) => {
    actor = entity
  })
  birth.tx.commit()
  birth.tx.flushEffects()
  const key = ledger.read(activeHandle).key,
    rewind = old.prepareBirthRestore(before, ({ reference, registration }: any) =>
      ledger.prepareRestore(beforeGround, {
        allocations: reference.allocations,
        registry: registration.entityRegistry,
      }),
    )
  rewind.apply()
  rewind.publish()
  const inert = ledger.snapshot().rows.find((row: any) => row.key === key)
  assert.ok(inert)
  assert.equal(inert.active, false)
  assert.equal(inert.pose, null)
  assert.equal(inert.screenOffset, null)
  assert.equal(old.references.resolve(activeHandle), null)
  assert.equal(
    ledger.snapshot().loaded.some((row: any) => row.keys.includes(key)),
    false,
  )
  const saved = old.saveBirths(),
    savedGround = ledger.snapshot(),
    load = fresh.prepareBirthRestore(saved, ({ reference, registration }: any) =>
      freshLedger.prepareRestore(savedGround, {
        allocations: reference.allocations,
        registry: registration.entityRegistry,
      }),
    )
  load.apply()
  load.publish()
  assert.equal(fresh.manager.entities.has(actor.id), false)
  const restored = freshLedger.snapshot().rows.find((row: any) => row.key === key)
  assert.equal(restored.active, false)
  assert.equal(restored.pose, null)
  assert.equal(fresh.references.resolve(restored.handle), null)
  let replayActor: any, replayHandle: any
  fresh.setReferenceFinalizer((final: any) => {
    const value = admitBirth(fresh, freshLedger, final, replayActor)
    replayHandle = value.member.row.handle
    return paired(final.reference, value.ground)
  })
  const replay = fresh.createBirth((_draft: any, entity: any) => {
    replayActor = entity
  })
  replay.tx.commit()
  replay.tx.flushEffects()
  assert.equal(equalHandle(replayHandle, activeHandle), false)
  assert.equal(equalHandle(replayHandle, restored.handle), false)
  assert.equal(
    freshLedger.queryLoaded(tile(fresh), 1 << 9, 0).some((handle: any) => equalHandle(handle, replayHandle)),
    true,
  )
  assert.equal(fresh.references.resolve(activeHandle), null)
})

test('immutable Ground facts reuse preserves every authoritative offset call and fresh live flags and artwork', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let calls = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (actor === f.player) calls++
        return null
      },
    }),
    handle = f.references.handleFor(f.player)
  calls = 0
  const first = ledger.read(handle),
    second = ledger.read(handle)
  assert.equal(calls, 4, 'each row read still calls the authoritative supplier twice')
  assert.equal(second.facts === first.facts, true, 'only the immutable equal scalar DTO is reused')
  assert.equal(Object.isFrozen(first.facts) && Object.isFrozen(first.facts.screenOffset), true)
  calls = 0
  const queried = ledger.queryLoadedRows(tile(f), 1 << 15, 0)
  assert.equal(calls, 3, 'the whole pose guard and both bucket reads remain fresh')
  assert.equal(queried.find((row: any) => equalHandle(row.handle, handle)).facts === first.facts, true)
  f.player.scriptOff = true
  const off = ledger.read(handle).facts
  assert.equal(off === first.facts, false)
  assert.equal((off.baseFlags & 2) !== 0, true)
  f.player.scriptOff = false
  const current = f.player.visual.getCurrent(),
    descriptor = Object.getOwnPropertyDescriptor(current, 'rawId'),
    raw = current.rawId,
    next = (raw + 1) >>> 0
  try {
    current.rawId = 0
    const positiveZero = ledger.read(handle).facts
    current.rawId = -0
    const negativeZero = ledger.read(handle).facts
    assert.equal(Object.is(negativeZero.currentArtId, -0), true)
    assert.equal(negativeZero === positiveZero, false)
    current.rawId = next
    const changed = ledger.read(handle).facts
    assert.equal(changed.currentArtId, next)
    assert.equal(changed === off, false)
    assert.equal(ledger.read(handle).facts === changed, true)
    for (const invalid of [-1, Number.NaN, Infinity]) {
      current.rawId = invalid
      assert.throws(() => ledger.read(handle), /current artwork must be a DWORD or null/)
    }
    current.rawId = next
    assert.equal(
      ledger.read(handle).facts === changed,
      true,
      'an invalid fresh word never replaces the private prior DTO',
    )
  } finally {
    if (descriptor) Object.defineProperty(current, 'rawId', descriptor)
    else Reflect.deleteProperty(current, 'rawId')
  }
  assert.equal(ledger.read(handle).facts.currentArtId, raw)
})
test('facts memo never hides exact offset or ordering changes and refreshes current Scenery flags', async t => {
  const f = await fixture({}, ['Scenery'])
  t.after(() => f.close())
  let offset: [number, number] = [0, 0]
  const ledger = f.boot({ sourceOffset: (actor: any) => (actor === f.player ? offset : null) }),
    handle = f.references.handleFor(f.player),
    baseline = ledger.read(handle).facts,
    scenery = f.modern.find((actor: any) => actor.base.type === 'Scenery'),
    sceneryHandle = f.references.handleFor(scenery),
    prior = ledger.read(sceneryHandle).facts,
    flags = scenery.scenery.flags,
    had = flags.has('SoundSmall')
  offset = [-0, 0]
  const negativeZero = ledger.read(handle).facts
  assert.equal(Object.is(negativeZero.screenOffset[0], -0), true)
  assert.equal(negativeZero === baseline, false)
  offset = [0, 0]
  assert.equal(Object.is(ledger.read(handle).facts.screenOffset[0], 0), true)
  offset = [0, 1]
  assert.throws(() => ledger.read(handle), /screen offset mutation/)
  assert.throws(() => ledger.read(handle), /screen offset mutation/)
  offset = [0, 0]
  assert.deepEqual(ledger.read(handle).facts.screenOffset, baseline.screenOffset)
  f.player.base.flags.add('Flat')
  try {
    assert.throws(() => ledger.read(handle), /ordering input mutation/)
    assert.throws(() => ledger.read(handle), /ordering input mutation/)
  } finally {
    f.player.base.flags.remove('Flat')
  }
  if (had) flags.remove('SoundSmall')
  else flags.add('SoundSmall')
  try {
    const changed = ledger.read(sceneryHandle).facts
    assert.equal(changed === prior, false)
    assert.equal(changed.sceneryFlags, (prior.sceneryFlags ^ 0x40) >>> 0)
    assert.equal(ledger.read(sceneryHandle).facts === changed, true)
  } finally {
    if (had) flags.add('SoundSmall')
    else flags.remove('SoundSmall')
  }
  assert.deepEqual(ledger.read(sceneryHandle).facts, prior)
  ledger.validateCurrent()
})
test('warm facts still reject later callback pose mutation and fresh unadmitted registry members', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const other = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = f.player.base.location.x
  let armed = false,
    mutations = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === other) {
          armed = false
          mutations++
          f.player.base.location.x = x + 1
        }
        return null
      },
    }),
    handle = f.references.handleFor(f.player)
  ledger.read(handle)
  ledger.queryLoadedRows(tile(f), 1 << 15, 0)
  armed = true
  try {
    assert.throws(() => ledger.queryLoadedRows(tile(f), 1 << 15, 0), /unjournaled physical movement/)
    assert.equal(mutations, 1)
  } finally {
    armed = false
    f.player.base.location.x = x
  }
  ledger.read(handle)
  const extra = await f.manager.newEntity('unadmitted-memo-extra', {
    Base: { prototype: f.player.base.prototype, location: [131, 258] },
  })
  extra.sourcePath = 'unadmitted-memo-extra.json'
  extra.map = f.map
  try {
    assert.throws(
      () => ledger.queryLoadedRows(tile(f, 140, 280), 1 << 15, 0),
      /membership changed without acquisition admission/,
    )
  } finally {
    f.manager.removeEntity(extra)
  }
  ledger.validateCurrent()
  assert.equal(ledger.read(handle).facts.type, 15)
})

test('dynamic canonical current AID reflects installed words without changing immutable Visual data and refuses invalid words or faults', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const actor = f.modern.find((row: any) => row.base.type === 'Npc'),
    raw = actor.visual.getCurrent().rawId
  let supplied: any = raw,
    fault: Error | null = null
  const ledger = f.boot({
      sourceCurrentAid: (row: any) => {
        if (row !== actor) return null
        if (fault) throw fault
        return supplied
      },
    }),
    handle = f.references.handleFor(actor)
  const first = ledger.read(handle).facts
  supplied = (raw ^ (3 << 11)) >>> 0
  const turned = ledger.read(handle).facts
  assert.equal(turned.currentArtId, supplied)
  assert.equal(turned === first, false)
  assert.equal(
    ledger.queryLoadedRows(tile(f), 1 << 16, 0).find((row: any) => equalHandle(row.handle, handle)).facts.currentArtId,
    supplied,
  )
  assert.equal(actor.visual.getCurrent().rawId, raw, 'canonical word does not mutate the authored Visual rawId')
  for (const word of [0, 0xffffffff]) {
    supplied = word
    assert.equal(ledger.read(handle).facts.currentArtId, word)
  }
  for (const bad of [-1, 0x100000000, 1.5, NaN, Infinity, '1', Promise.resolve(1)]) {
    supplied = bad
    assert.throws(() => ledger.read(handle), /canonical current AID must be uint32 or absent/)
    supplied = raw
    assert.equal(ledger.read(handle).facts.currentArtId, raw, 'repair makes a fresh full read pass')
  }
  fault = new Error('owned canonical AID read fault')
  assert.throws(
    () => ledger.read(handle),
    (error: unknown) => error === fault,
  )
  fault = null
  supplied = raw
  ledger.validateCurrent()
  assert.equal(actor.visual.getCurrent().rawId, raw)
})
test('absent and null canonical readers preserve artwork fallback while raw planning refuses any dynamic reader before invoking it', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const plain = f.boot(),
    handle = f.references.handleFor(f.player),
    raw = f.player.visual.getCurrent().rawId
  let calls = 0
  const dynamic = f.boot({
    sourceCurrentAid: () => {
      calls++
      return null
    },
  })
  assert.equal(plain.read(handle).facts.currentArtId, raw)
  assert.equal(dynamic.read(handle).facts.currentArtId, raw)
  assert.deepEqual(dynamic.read(handle).facts, plain.read(handle).facts)
  const population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references)
  try {
    const before = calls
    for (const capture of [
      () => dynamic.capturePlanningImage(population),
      () => dynamic.capturePlanningImageForNpc(population),
      () => dynamic.capturePlanningImageWithReferenceHistory(population),
    ])
      assert.throws(capture, /dynamic current-AID planning supplement is unavailable/)
    assert.equal(calls, before, 'planning refusal never invokes the dynamic AID supplier')
    const cap = plain.capturePlanningImage(population)
    try {
      assert.equal(
        plain.readPlanningImage(cap).rows.length > 0,
        true,
        'the ordinary absent-reader planning path remains available',
      )
    } finally {
      plain.disposePlanningImage(cap)
    }
  } finally {
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, population)
  }
  assert.equal(dynamic.read(handle).facts.currentArtId, raw)
  dynamic.validateCurrent()
  plain.validateCurrent()
})

test('planning allocation renewal authenticates the original private lease and rejects same-object pooled ABA without ambient dispatch', async t => {
  const f = await fixture({}, ['Generic'])
  t.after(() => f.close())
  const actor = f.player,
    other = f.modern.find((value: any) => value !== actor),
    registry = f.manager.entities,
    lease = api.Manager.prototype.captureEntityAllocation.call(f.manager, actor),
    foreign = api.Manager.prototype.captureEntityAllocation.call(f.manager, other),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    apply = Reflect.apply
  let dispatches = 0,
    stamp: any
  const poison = () => {
      dispatches++
      throw Error('ambient planning allocation dispatch')
    },
    saved = [
      [Object, 'getOwnPropertyDescriptor', descriptor(Object, 'getOwnPropertyDescriptor')],
      [Object, 'hasOwn', descriptor(Object, 'hasOwn')],
      [Object, 'freeze', descriptor(Object, 'freeze')],
      [Reflect, 'apply', descriptor(Reflect, 'apply')],
      [globalThis, 'WeakRef', descriptor(globalThis, 'WeakRef')],
      [Function.prototype, 'call', descriptor(Function.prototype, 'call')],
    ] as const
  try {
    for (const [target, key, before] of saved) define(target, key, { ...before, value: poison })
    stamp = api.captureManagerPlanningAllocationFromLease(f.manager, actor, registry, lease)
  } finally {
    for (const [target, key, before] of saved) if (before) apply(define, Object, [target, key, before])
  }
  assert.equal(dispatches, 0)
  api.assertManagerPlanningAllocation(f.manager, stamp, actor, registry)
  const idBefore = descriptor(actor, 'id'),
    valueBefore = descriptor(Object.prototype, 'value'),
    actualId = actor.id
  let idGetters = 0,
    inheritedValueGetters = 0,
    idFailure: unknown
  assert.ok(idBefore)
  define(actor, 'id', {
    configurable: true,
    get() {
      idGetters++
      return actualId
    },
  })
  define(Object.prototype, 'value', {
    configurable: true,
    get() {
      inheritedValueGetters++
      return actualId
    },
  })
  try {
    try {
      api.captureManagerPlanningAllocationFromLease(f.manager, actor, registry, lease)
    } catch (error) {
      idFailure = error
    }
  } finally {
    if (valueBefore) define(Object.prototype, 'value', valueBefore)
    else Reflect.deleteProperty(Object.prototype, 'value')
    define(actor, 'id', idBefore)
  }
  assert.equal(idGetters, 0)
  assert.equal(inheritedValueGetters, 0)
  assert.match(String((idFailure as Error | undefined)?.message), /requires exact id DATA/)
  api.assertManagerPlanningAllocation(f.manager, stamp, actor, registry)
  let getters = 0
  const copied = Object.defineProperty({ ...lease }, 'isCurrent', {
    get() {
      getters++
      throw Error('unreached copied lease getter')
    },
    configurable: true,
  })
  for (const value of [copied, foreign, null, Object.freeze({})])
    assert.throws(
      () => api.captureManagerPlanningAllocationFromLease(f.manager, actor, registry, value),
      /original allocation lease.*foreign|expired|replaced/,
    )
  assert.equal(getters, 0)
  const id = actor.id,
    sourcePath = actor.sourcePath,
    prototype = actor.base.prototype,
    position = [actor.base.location.x, actor.base.location.y]
  f.manager.removeEntity(actor)
  const replacement = await f.manager.newEntity(id, { Base: { prototype, location: position } })
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  assert.equal(replacement === actor, true, 'genuine pool reuses the same Entity object')
  assert.throws(
    () => api.captureManagerPlanningAllocationFromLease(f.manager, replacement, registry, lease),
    /original allocation lease.*expired|replaced/,
  )
  assert.throws(
    () => api.assertManagerPlanningAllocation(f.manager, stamp, replacement, registry),
    /foreign|expired|replaced/,
  )
  api.disposeManagerPlanningAllocation(f.manager, stamp)
  const current = api.Manager.prototype.captureEntityAllocation.call(f.manager, replacement),
    next = api.captureManagerPlanningAllocationFromLease(f.manager, replacement, registry, current)
  api.assertManagerPlanningAllocation(f.manager, next, replacement, registry)
  api.disposeManagerPlanningAllocation(f.manager, next)
})

test('finite Route query purpose keeps complete poses and selected ordering while the old empty-bucket API retains global ordering review', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic')
  let unrelatedCalls = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (actor === unrelated) unrelatedCalls++
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    unrelated.base.offset.set(0, 1)
    unrelatedCalls = 0
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(
        q.routeHandles(token).some((value: any) => equalHandle(value, f.references.handleFor(f.player))),
        true,
      )
    } finally {
      q.cleanupRouteQuery(token)
    }
    assert.equal(unrelatedCalls, 0, 'the new finite purpose does not call unselected ordering suppliers')
    assert.throws(() => ledger.queryLoadedRows(tile(f, 150, 290), 0x1800c, 3), /screen offset mutation/)
    assert.equal(unrelatedCalls, 1, 'the original public query keeps its global ordering guarantee')
  } finally {
    unrelated.base.offset.set(0, 0)
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route query rejects an offset-provider pose mutation before a later Visual provider can repair it', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    visual = f.player.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'getCurrent'),
    original = visual.getCurrent
  let armed = false,
    injected = 0,
    repairs = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === f.player && injected === 0) {
          injected++
          unrelated.base.location.x = x + 1
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  Object.defineProperty(visual, 'getCurrent', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed && injected > 0) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(original, this, args)
    },
  })
  try {
    armed = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(injected, 1, 'the actual selected offset supplier was reached')
    assert.equal(repairs, 0, 'the next Visual supplier must not run after relevant pose drift')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(visual, 'getCurrent', descriptor)
    else Reflect.deleteProperty(visual, 'getCurrent')
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route query captures physical DATA before getters and rejects copied query or unauthorized cap creation', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const actor = f.modern.find((value: any) => value.base.type === 'Generic'),
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  let getters = 0
  try {
    assert.throws(() => api.captureAuthoritySourceGroundRouteQuery(ledger, q), /capture|active/i)
    assert.throws(
      () =>
        api.assertAuthoritySourceGroundRouteQuery(ledger, {
          profile: 'authority-source-ground-route-query-v1',
          version: 1,
        }),
      /foreign|expired|Route query/i,
    )
    for (const [target, key] of [
      [actor, 'map'],
      [actor.base.location, 'x'],
    ] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(target, key),
        value = target[key]
      Object.defineProperty(target, key, {
        configurable: true,
        get() {
          getters++
          return value
        },
      })
      try {
        assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /DATA|accessor|descriptor/i)
      } finally {
        if (descriptor) Object.defineProperty(target, key, descriptor)
        else Reflect.deleteProperty(target, key)
      }
    }
    assert.equal(getters, 0)
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.throws(() => q.routeHandles({ ...token }), /foreign|cleaned|forged/i)
      assert.equal(q.routeHandles(token).length > 0, true)
    } finally {
      q.cleanupRouteQuery(token)
    }
  } finally {
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route query joins the original Ground lease before capture and current allocation tokens after same-object pooled ABA', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    actor = f.player,
    id = actor.id,
    sourcePath = actor.sourcePath,
    prototype = actor.base.prototype,
    pose = address(actor)
  let token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
  try {
    const extra = await f.manager.newEntity('route-purpose-unadmitted', { Base: { prototype, location: [140, 280] } })
    extra.sourcePath = 'route-purpose-unadmitted.json'
    extra.map = f.map
    try {
      assert.throws(() => q.routeHandles(token), /DATA|membership|allocation/i)
    } finally {
      q.cleanupRouteQuery(token)
      f.manager.removeEntity(extra)
    }
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    f.manager.removeEntity(actor)
    const replacement = await f.manager.newEntity(id, { Base: { prototype, location: pose.location } })
    replacement.sourcePath = sourcePath
    replacement.map = f.map
    assert.equal(replacement === actor, true, 'actual pool reuses the same Entity object')
    assert.throws(() => q.routeHandles(token), /DATA|allocation|expired|replaced/i)
    q.cleanupRouteQuery(token)
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /original allocation lease.*expired|replaced/i,
    )
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
  } finally {
    q.dispose()
  }
})

test('finite Route materialization refuses disposal by its current-map provider and releases local acquisition before token installation', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot()
  let armed = false,
    disposed = 0,
    q: any
  q = new api.StaticQueries({
    references: f.references,
    order: ledger,
    currentMap: () => {
      if (armed) {
        disposed++
        q.dispose()
      }
      return f.map.id
    },
  })
  armed = true
  assert.throws(
    () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
    /disposed|scope|changed|lifetime|superseded/i,
  )
  assert.equal(disposed, 1)
  assert.deepEqual(q.diagnostics(), {
    disposed: true,
    activeQueries: 0,
    queriesCreated: 0,
    queriesCleaned: 0,
    sectorPins: 0,
  })
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /disposed/i)
  assert.equal(
    ledger.queryLoadedRows(tile(f), 0x1800c, 3).length > 0,
    true,
    'original Ground remains live after disposed Static materialization',
  )
  const retry = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    const token = retry.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(retry.routeHandles(token).length > 0, true)
    } finally {
      retry.cleanupRouteQuery(token)
    }
  } finally {
    retry.dispose()
  }
  // The LAST allocationRevision callback has no subsequent provider to
  // notice disposed Static state. Forward every read to the real owner.
  const revisionDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRevision'),
    originalRevision = f.references.allocationRevision
  let reads = 0,
    disposeAt = Infinity,
    last: any
  Object.defineProperty(f.references, 'allocationRevision', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      reads++
      const result = Reflect.apply(originalRevision, this, args)
      if (reads === disposeAt) last.dispose()
      return result
    },
  })
  try {
    last = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
    const before = reads,
      calibrated = last.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      perQuery = reads - before
    last.cleanupRouteQuery(calibrated)
    assert.equal(perQuery > 0, true)
    disposeAt = reads + perQuery
    assert.throws(
      () => last.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /disposed|scope|changed|lifetime|superseded/i,
    )
    assert.equal(reads, disposeAt, 'dispose during the final identical actual revision read')
    assert.deepEqual(last.diagnostics(), {
      disposed: true,
      activeQueries: 0,
      queriesCreated: 1,
      queriesCleaned: 1,
      sectorPins: 0,
    })
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    if (revisionDescriptor) Object.defineProperty(f.references, 'allocationRevision', revisionDescriptor)
    else Reflect.deleteProperty(f.references, 'allocationRevision')
    last?.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
  ledger.dispose()
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
})

test('finite Route raw tuple proof precedes the private lifetime-only leaf without changing the full Manager assertion', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    actor = f.player,
    registry = f.manager.entities,
    lease = api.Manager.prototype.captureEntityAllocation.call(f.manager, actor),
    stamp = api.captureManagerPlanningAllocationFromLease(f.manager, actor, registry, lease),
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
    id = actor.id
  try {
    actor.id = id + '-unregistered'
    api.assertManagerPlanningAllocationLifetime(f.manager, stamp, actor, registry)
    assert.throws(() => api.assertManagerPlanningAllocation(f.manager, stamp, actor, registry), /membership changed/)
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|identity|membership/i)
    assert.throws(
      () => api.assertManagerPlanningAllocationLifetime(f.manager, { ...stamp }, actor, registry),
      /foreign|expired|replaced/,
    )
  } finally {
    actor.id = id
    q.cleanupRouteQuery(token)
    q.dispose()
    api.disposeManagerPlanningAllocation(f.manager, stamp)
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route selected returned rawId is genuine DATA and refuses an accessor without invoking it', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    current = f.player.visual.getCurrent(),
    descriptor = Object.getOwnPropertyDescriptor(current, 'rawId'),
    value = current.rawId
  let getters = 0
  Object.defineProperty(current, 'rawId', {
    configurable: true,
    get() {
      getters++
      return value
    },
  })
  try {
    assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /DATA|accessor|descriptor/i)
    assert.equal(getters, 0)
  } finally {
    if (descriptor) Object.defineProperty(current, 'rawId', descriptor)
    else Reflect.deleteProperty(current, 'rawId')
  }
  try {
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(q.routeHandles(token).length > 0, true)
    } finally {
      q.cleanupRouteQuery(token)
    }
  } finally {
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route materializes the same verified selected facts once and refuses an initially invalid offset before a later repair', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let armed = false,
    firstValid = true,
    calls = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (!armed || actor !== f.player) return null
        calls++
        return calls === 1 ? (firstValid ? [0, 0] : [0, 1]) : firstValid ? [0, 1] : [0, 0]
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    armed = true
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(calls, 1, 'a hypothetical second unverified provider value is never materialized')
      assert.equal(q.routeHandles(token).length > 0, true)
    } finally {
      q.cleanupRouteQuery(token)
    }
    calls = 0
    firstValid = false
    assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /screen offset mutation/)
    assert.equal(calls, 1, 'a later provider must not repair the first invalid selected value')
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    q.dispose()
  }
  ledger.validateCurrent()
})

// The shared boundaries below are synchronous within fixed defining-owner code.
// Observable returned DTO reads retain their original next-provider BEFORE fence.
test('finite Route provider sequences stop allocation DTO pose mutation before a later lease lookup can repair it', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    allocation = f.references.allocationRow,
    allocationDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRow'),
    registry = f.manager.entities,
    get = registry.get,
    getDescriptor = Object.getOwnPropertyDescriptor(registry, 'get')
  let armed = false,
    injected = 0,
    repairs = 0
  Object.defineProperty(f.references, 'allocationRow', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      const result = Reflect.apply(allocation, this, args) as
        | import('../dist-types/server/authority/AuthorityRuntimeReferences').AuthorityRuntimeReferenceCandidateRow
        | null
      if (!armed || !result || result.actor !== f.player) return result
      return {
        actor: result.actor,
        get row() {
          if (injected === 0) {
            injected++
            unrelated.base.location.x = x + 1
          }
          return result.row
        },
      }
    },
  })
  Object.defineProperty(registry, 'get', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed && injected > 0) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(get, this, args)
    },
  })
  const q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    armed = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(injected, 1, 'the actual returned allocation DTO was observed')
    assert.equal(repairs, 0, 'the lease or later provider cannot repair the DTO mutation before its fresh prefix')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (allocationDescriptor) Object.defineProperty(f.references, 'allocationRow', allocationDescriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    if (getDescriptor) Object.defineProperty(registry, 'get', getDescriptor)
    else Reflect.deleteProperty(registry, 'get')
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route provider sequences close a Visual pose mutation before the next current-AID provider can repair it', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    visual = f.player.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'getCurrent'),
    original = visual.getCurrent
  let armed = false,
    injected = 0,
    repairs = 0
  const ledger = f.boot({
      sourceCurrentAid: (actor: any) => {
        if (armed && actor === f.player) {
          repairs++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  Object.defineProperty(visual, 'getCurrent', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      const result = Reflect.apply(original, this, args)
      if (armed) {
        injected++
        unrelated.base.location.x = x + 1
      }
      return result
    },
  })
  try {
    armed = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(injected, 1)
    assert.equal(repairs, 0, 'a fresh closing proof separates Visual from current-AID')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(visual, 'getCurrent', descriptor)
    else Reflect.deleteProperty(visual, 'getCurrent')
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route provider sequences close throwing offset callbacks and retain both failures without invoking a later repair provider', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    visual = f.player.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'getCurrent'),
    original = visual.getCurrent,
    sourceFault = Error('actual selected offset failure')
  let armed = false,
    mutate = false,
    calls = 0,
    repairs = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === f.player) {
          calls++
          if (mutate) unrelated.base.location.x = x + 1
          throw sourceFault
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  Object.defineProperty(visual, 'getCurrent', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(original, this, args)
    },
  })
  try {
    armed = true
    for (const shouldMutate of [false, true]) {
      mutate = shouldMutate
      calls = 0
      let failure: unknown
      try {
        q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
      } catch (error) {
        failure = error
      } finally {
        unrelated.base.location.x = x
      }
      assert.equal(calls, 1)
      assert.equal(repairs, 0)
      if (shouldMutate) {
        const retainsFault = (value: unknown, depth = 0): boolean =>
          value === sourceFault ||
          (depth < 4 &&
            value instanceof AggregateError &&
            value.errors.slice(0, 8).some(error => retainsFault(error, depth + 1)))
        assert.equal(failure instanceof AggregateError, true)
        assert.equal(
          retainsFault(failure),
          true,
          'the genuine callback fault is retained through Ground and Static closing proof failures',
        )
      } else assert.equal(failure === sourceFault, true, 'a clean closing proof propagates the exact callback fault')
      assert.equal(q.diagnostics().activeQueries, 0)
      assert.equal(q.diagnostics().sectorPins, 0)
      assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    }
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(visual, 'getCurrent', descriptor)
    else Reflect.deleteProperty(visual, 'getCurrent')
    q.dispose()
  }
  ledger.validateCurrent()
})

// Static's narrower sequencing keeps every real provider closing barrier and
// does not treat returned LOCATION DTO fields as callback-free code.
test('finite Static Route sequences stop current-map pose mutation before revision can repair it', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    revision = f.references.allocationRevision,
    descriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRevision')
  let armed = false,
    injected = 0,
    repairs = 0
  const q = new api.StaticQueries({
    references: f.references,
    order: ledger,
    currentMap: () => {
      if (armed) {
        injected++
        unrelated.base.location.x = x + 1
      }
      return f.map.id
    },
  })
  Object.defineProperty(f.references, 'allocationRevision', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed && injected > 0) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(revision, this, args)
    },
  })
  try {
    armed = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(injected, 1)
    assert.equal(repairs, 0, 'current-map closing proof precedes any later revision provider')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(f.references, 'allocationRevision', descriptor)
    else Reflect.deleteProperty(f.references, 'allocationRevision')
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Static Route keeps a fresh revision prefix after an observable returned LOCATION field', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    freeze = Object.freeze,
    freezeDescriptor = Object.getOwnPropertyDescriptor(Object, 'freeze'),
    revision = f.references.allocationRevision,
    revisionDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRevision')
  let armed = false,
    swaps = 0,
    getters = 0,
    repairs = 0,
    failure: unknown
  Object.defineProperty(f.references, 'allocationRevision', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed && getters > 0) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(revision, this, args)
    },
  })
  Object.defineProperty(Object, 'freeze', {
    ...freezeDescriptor,
    value(value: any) {
      if (
        armed &&
        swaps === 0 &&
        value &&
        typeof value === 'object' &&
        Object.hasOwn(value, 'low') &&
        Object.hasOwn(value, 'high') &&
        value.low === 258 &&
        value.high === 131
      ) {
        swaps++
        return {
          high: 131,
          get low() {
            getters++
            unrelated.base.location.x = x + 1
            return 258
          },
        }
      }
      return freeze(value)
    },
  })
  try {
    armed = true
    try {
      q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    } catch (error) {
      failure = error
    }
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (freezeDescriptor) Object.defineProperty(Object, 'freeze', freezeDescriptor)
    if (revisionDescriptor) Object.defineProperty(f.references, 'allocationRevision', revisionDescriptor)
    else Reflect.deleteProperty(f.references, 'allocationRevision')
  }
  try {
    assert.equal(swaps, 1, 'the real words helper returned the substituted LOCATION record')
    assert.equal(getters, 1)
    assert.equal(repairs, 0, 'tile DTO reads must be fenced before the real revision callback')
    assert.match(String((failure as Error | undefined)?.message), /Raw planning DATA|physical movement|LOCATION|pose/i)
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Static Route closes every captured Ground failure outside its inner provider observations', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((value: any) => value.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    stringify = JSON.stringify,
    descriptor = Object.getOwnPropertyDescriptor(JSON, 'stringify'),
    sourceFault = Error('actual selected Ground ordering failure')
  let armed = false,
    injected = 0,
    disposeOnFault = false,
    q: any
  // NoBlock changes selected facts without changing native ordering. Both
  // throwing attempts leave its old facts cache untouched, so each real
  // ordering computation is reached; no Ground result is forged.
  f.player.base.flags.add('NoBlock')
  Object.defineProperty(JSON, 'stringify', {
    ...descriptor,
    value(value: any, ...args: any[]) {
      if (armed && injected === 0 && Array.isArray(value) && value.length >= 4 && value[0] === 15) {
        injected++
        unrelated.base.location.x = x + 1
        if (disposeOnFault) q.dispose()
        throw sourceFault
      }
      return Reflect.apply(stringify, JSON, [value, ...args])
    },
  })
  try {
    for (const shouldDispose of [false, true]) {
      q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
      disposeOnFault = shouldDispose
      injected = 0
      let failure: unknown
      try {
        armed = true
        try {
          q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
        } catch (error) {
          failure = error
        }
      } finally {
        armed = false
        unrelated.base.location.x = x
      }
      try {
        const leaves = (value: unknown, depth = 0): unknown[] =>
            value instanceof AggregateError && depth < 4
              ? value.errors.slice(0, 8).flatMap(error => leaves(error, depth + 1))
              : [value],
          errors = leaves(failure)
        assert.equal(injected, 1, 'the actual selected ordering callback threw after pose drift')
        assert.equal(
          errors.some(error => error === sourceFault),
          true,
        )
        assert.equal(
          errors.some(
            error => error !== sourceFault && /Raw planning DATA/.test(String((error as Error | undefined)?.message)),
          ),
          true,
          'outer Static Raw closing proof is still attempted on every Ground throw',
        )
        if (shouldDispose)
          assert.equal(
            errors.some(
              error =>
                (error as { code?: unknown } | undefined)?.code === 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY' &&
                /scope ended/.test(String((error as Error | undefined)?.message)),
            ),
            true,
            'Static closing lifetime is attempted even after Raw closing failure',
          )
        assert.equal(q.diagnostics().activeQueries, 0)
        assert.equal(q.diagnostics().sectorPins, 0)
        assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
      } finally {
        q.dispose()
      }
    }
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(JSON, 'stringify', descriptor)
    q?.dispose()
  }
  const retry = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    const token = retry.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(retry.routeHandles(token).length > 0, true)
    } finally {
      retry.cleanupRouteQuery(token)
    }
  } finally {
    f.player.base.flags.remove('NoBlock')
    retry.dispose()
  }
  ledger.validateCurrent()
})

test('finite Static Route rejects disposal during a successful captured Ground query before installing its token', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let armed = false,
    disposed = 0,
    q: any
  const ledger = f.boot({
    sourceCurrentAid: (actor: any) => {
      if (armed && actor === f.player) {
        disposed++
        q.dispose()
      }
      return null
    },
  })
  q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    armed = true
    assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /disposed|scope|changed|lifetime/i)
    assert.equal(disposed, 1)
    assert.deepEqual(q.diagnostics(), {
      disposed: true,
      activeQueries: 0,
      queriesCreated: 0,
      queriesCleaned: 0,
      sectorPins: 0,
    })
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    q.dispose()
  }
  assert.equal(
    ledger.queryLoadedRows(tile(f), 0x1800c, 3).length > 0,
    true,
    'Ground remains genuine and usable after Static retirement',
  )
  const retry = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  try {
    const token = retry.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(retry.routeHandles(token).length > 0, true)
    } finally {
      retry.cleanupRouteQuery(token)
    }
  } finally {
    retry.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

// Distinct physical lookup dependencies preserve actual lookups and allocation
// lifetimes; they do not make an unrelated, unvisited JS prototype a pose fact.
test('finite Route physical lookup ignores an unvisited point prototype but freshly rejects its current coordinate drift', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const actor = f.modern.find((value: any) => value.base.type === 'Generic'),
    point = actor.base.location,
    prototype = Object.getPrototypeOf(point),
    x = point.x,
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
    xd = Object.getOwnPropertyDescriptor(point, 'x'),
    yd = Object.getOwnPropertyDescriptor(point, 'y')
  try {
    assert.equal(
      !!xd && Object.hasOwn(xd, 'value') && !!yd && Object.hasOwn(yd, 'value'),
      true,
      'this genuine point supplies both coordinates as own DATA',
    )
    Object.setPrototypeOf(point, Object.create(prototype))
    assert.equal(
      q.routeHandles(token).length > 0,
      true,
      'an unvisited prototype is not a dependency of own coordinate lookup',
    )
    point.x = x + 1
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|physical movement|LOCATION|pose/i)
    point.x = x
    assert.equal(q.routeHandles(token).length > 0, true, 'repair is freshly observed without a cached verdict')
  } finally {
    point.x = x
    Object.setPrototypeOf(point, prototype)
    q.cleanupRouteQuery(token)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route physical lookup preserves own-shadow dependencies and refuses a coordinate accessor before invocation', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const actor = f.modern.find((value: any) => value.base.type === 'Generic'),
    point = actor.base.location,
    x = point.x,
    descriptor = Object.getOwnPropertyDescriptor(point, 'x'),
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
  let getters = 0
  try {
    assert.equal(
      !!descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable === true,
      true,
      'the real instance coordinate is replaceable own DATA',
    )
    Reflect.deleteProperty(point, 'x')
    assert.equal(point.x, x, 'the genuine loader fallback supplies the same coordinate')
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|physical movement|LOCATION|pose/i)
    Object.defineProperty(point, 'x', descriptor!)
    assert.equal(q.routeHandles(token).length > 0, true)
    Object.defineProperty(point, 'x', {
      configurable: true,
      get() {
        getters++
        return x
      },
    })
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|accessor|descriptor|pose/i)
    assert.equal(getters, 0, 'fresh lookup inspection must refuse the accessor before executing it')
  } finally {
    if (descriptor) Object.defineProperty(point, 'x', descriptor)
    q.cleanupRouteQuery(token)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route physical lookup retains the complete inactive executable universe after a genuine omitted-birth rewind', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const ledger = f.boot(),
    before = f.saveBirths(),
    beforeGround = ledger.snapshot()
  let actor: any, activeHandle: any
  f.setReferenceFinalizer((final: any) => {
    const value = admitBirth(f, ledger, final, actor)
    activeHandle = value.member.row.handle
    return paired(final.reference, value.ground)
  })
  const birth = f.createBirth((_draft: any, entity: any) => {
    actor = entity
  })
  birth.tx.commit()
  birth.tx.flushEffects()
  const key = ledger.read(activeHandle).key,
    rewind = f.prepareBirthRestore(before, ({ reference, registration }: any) =>
      ledger.prepareRestore(beforeGround, {
        allocations: reference.allocations,
        registry: registration.entityRegistry,
      }),
    )
  rewind.apply()
  rewind.publish()
  const inactive = ledger.snapshot().rows.find((row: any) => row.key === key),
    x = actor.base.location.x
  assert.equal(inactive.active, false)
  assert.equal(inactive.pose, null)
  assert.equal(
    f.manager.entities.get(actor.id) === actor,
    true,
    'the genuine inactive future still has its physical allocation',
  )
  const q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
  try {
    actor.base.location.x = x + 1
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|physical movement|LOCATION|pose/i)
    actor.base.location.x = x
    assert.equal(q.routeHandles(token).length > 0, true)
  } finally {
    actor.base.location.x = x
    q.cleanupRouteQuery(token)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route physical lookup pins the genuine GameMap manager-getter prototype before any repair getter runs', async t => {
  const f = await fixture({ realGameMap: true }, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const map = f.map,
    prototype = Object.getPrototypeOf(map),
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
  let getters = 0
  try {
    assert.equal(map instanceof api.GameMap, true)
    assert.equal(map.world instanceof api.GameWorld, true)
    assert.equal(map.entityManager === f.manager, true)
    assert.equal(map.world.maps === f.maps, true)
    assert.equal(prototype === api.GameMap.prototype, true)
    assert.equal(
      Object.getOwnPropertyDescriptor(map, 'entityManager'),
      undefined,
      'the actual GameMap uses its known prototype getter',
    )
    const replacement = Object.create(prototype)
    Object.defineProperty(replacement, 'entityManager', {
      configurable: true,
      get() {
        getters++
        Object.setPrototypeOf(map, prototype)
        return f.manager
      },
    })
    Object.setPrototypeOf(map, replacement)
    assert.throws(() => q.routeHandles(token), /Raw planning DATA|prototype|pose/i)
    assert.equal(getters, 0, 'the captured map prototype policy rejects before a public getter can repair it')
    Object.setPrototypeOf(map, prototype)
    assert.equal(q.routeHandles(token).length > 0, true)
  } finally {
    Object.setPrototypeOf(map, prototype)
    q.cleanupRouteQuery(token)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route cohort lifetimes ignore unrelated genuine staged allocation churn inside a selected provider', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const extra = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    prototype = extra.base.prototype
  let armed = false,
    churns = 0,
    visible = false
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === f.player) {
          armed = false
          const staged = f.manager.stageEntity('route-cohort-private-stage', { Base: { prototype } })
          try {
            churns++
            visible = f.manager.entities.has(staged.entity.id)
          } finally {
            staged.dispose()
          }
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  let held: any, next: any
  try {
    held = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    for (let i = 0; i < 2; i++) {
      const staged = f.manager.stageEntity('route-cohort-outside-stage', { Base: { prototype } })
      try {
        assert.equal(f.manager.entities.has(staged.entity.id), false)
      } finally {
        staged.dispose()
      }
    }
    assert.equal(
      q.routeHandles(held).length > 0,
      true,
      'an unrelated unregistered allocation must not revoke the original cohort',
    )
    armed = true
    next = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    assert.equal(churns, 1)
    assert.equal(visible, false, 'the real staged allocation remains outside the execution registry')
    assert.equal(q.routeHandles(next).length > 0, true)
    assert.equal(q.routeHandles(held).length > 0, true)
  } finally {
    armed = false
    if (next) q.cleanupRouteQuery(next)
    if (held) q.cleanupRouteQuery(held)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route cohort lifetimes close actual member retirement before a later provider and refuse the original lease after pooled ABA', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const member = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    id = member.id,
    sourcePath = member.sourcePath,
    prototype = member.base.prototype,
    pose = address(member),
    visual = f.player.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'getCurrent'),
    original = visual.getCurrent
  let armed = false,
    retired = 0,
    laterCalls = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === f.player && retired === 0) {
          retired++
          f.manager.removeEntity(member)
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  Object.defineProperty(visual, 'getCurrent', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed && retired) laterCalls++
      return Reflect.apply(original, this, args)
    },
  })
  try {
    armed = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      (error: unknown) => {
        if (!(error instanceof AggregateError)) return false
        let visited = 0,
          leaves = 0
        const stale = (value: unknown, depth: number): boolean => {
          if (++visited > 16 || depth > 4) return false
          if (value instanceof AggregateError) {
            if (!Array.isArray(value.errors) || value.errors.length < 2 || value.errors.length > 4) return false
            for (const child of value.errors) if (!stale(child, depth + 1)) return false
            return true
          }
          if (!(value instanceof Error)) return false
          leaves++
          return (
            (value as Error & { code?: unknown }).code === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
            /Raw planning DATA: .*Map.*(expired|changed|membership|order)/i.test(value.message)
          )
        }
        return stale(error, 0) && leaves >= 2
      },
    )
    assert.equal(retired, 1)
    assert.equal(laterCalls, 0, 'fresh closing proof must reject retirement before the next actual Visual provider')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    armed = false
    const replacement = await f.manager.newEntity(id, { Base: { prototype, location: pose.location } })
    replacement.sourcePath = sourcePath
    replacement.map = f.map
    assert.equal(replacement === member, true, 'the actual pool reuses the same Entity after retirement')
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /original allocation lease.*expired|replaced/i,
    )
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    armed = false
    if (descriptor) Object.defineProperty(visual, 'getCurrent', descriptor)
    else Reflect.deleteProperty(visual, 'getCurrent')
    q.dispose()
  }
})

test('finite Route cohort cleanup retires stale birth-link generations and failed materialization then admits genuine rollback and retry', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const fault = Error('owned cohort materialization fault')
  let armed = false,
    actor: any
  const ledger = f.boot({
      sourceOffset: (current: any) => {
        if (armed && current === f.player) throw fault
        return null
      },
    }),
    before = ledger.snapshot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  f.setReferenceFinalizer((final: any) => paired(final.reference, admitBirth(f, ledger, final, actor).ground))
  let held: any, pending: any
  try {
    held = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    const birth = f.createBirth((_draft: any, entity: any) => {
      actor = entity
    })
    pending = birth.tx
    birth.tx.commit()
    assert.throws(
      () => q.routeHandles(held),
      /Raw planning DATA|changed|superseded|epoch|allocation|cohort|pending|quarantined/i,
    )
    q.cleanupRouteQuery(held)
    held = undefined
    birth.tx.rollback()
    pending = undefined
    assert.deepEqual(ledger.snapshot(), before)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    armed = true
    let observed: unknown
    try {
      q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    } catch (error) {
      observed = error
    }
    assert.equal(observed === fault, true, 'a clean genuine provider fault is preserved after both cleanup paths')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    armed = false
    const restored = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(q.routeHandles(restored).length > 0, true)
    } finally {
      q.cleanupRouteQuery(restored)
    }
    const retry = f.createBirth((_draft: any, entity: any) => {
      actor = entity
    })
    pending = retry.tx
    retry.tx.commit()
    retry.tx.flushEffects()
    pending = undefined
    const current = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(q.routeHandles(current).length > 0, true)
    } finally {
      q.cleanupRouteQuery(current)
    }
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    ledger.validateCurrent()
  } finally {
    armed = false
    try {
      if (pending) pending.rollback()
    } finally {
      if (held) q.cleanupRouteQuery(held)
      q.dispose()
    }
  }
})

test('finite Route rejects an exposed installed Entry accessor armed by actual flags before an offset provider can repair its mutation', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    remove = Reflect.deleteProperty,
    weakDescriptor = describe(WeakMap.prototype, 'get')!,
    nativeWeakGet = weakDescriptor.value as typeof WeakMap.prototype.get
  let enabled = false,
    armed = false,
    inertReads = 0,
    armedReads = 0,
    iterations = 0,
    mutations = 0,
    offsetCalls = 0,
    repairs = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (enabled && actor === f.player) {
          offsetCalls++
          if (mutations) {
            repairs++
            unrelated.base.location.x = x
          }
        }
        return null
      },
    }),
    handle = f.references.handleFor(f.player),
    facts = ledger.read(handle).facts
  let entry: object | undefined,
    exposures = 0,
    ambiguous = false
  // Forward the actual legacy cache lookup during a real snapshot. Selecting
  // by its already returned DTO identity avoids inspecting unknown WeakMap keys.
  try {
    define(WeakMap.prototype, 'get', {
      ...weakDescriptor,
      value: function (this: WeakMap<object, unknown>, key: object) {
        const value = apply(nativeWeakGet, this, [key])
        if (value === facts) {
          exposures++
          if (entry && entry !== key) ambiguous = true
          entry = key
        }
        return value
      },
    })
    ledger.snapshot()
  } finally {
    define(WeakMap.prototype, 'get', weakDescriptor)
  }
  assert.equal(
    exposures > 0 && !ambiguous && !!entry,
    true,
    'real snapshot exposed exactly one installed Entry for the actual facts DTO',
  )
  assert.equal(describe(entry!, 'key')?.value === facts.id, true, 'the exposed key belongs to the real selected row')
  const type = describe(entry!, 'typeId')!,
    actorSlot = describe(entry!, 'actor')!,
    nativeDeref = WeakRef.prototype.deref,
    flags = f.player.base.flags,
    iteratorDescriptor = describe(flags, Symbol.iterator),
    nativeIterator = flags[Symbol.iterator],
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  assert.equal(type.value, 15)
  assert.equal(type.configurable, true)
  assert.equal(apply(nativeDeref, actorSlot.value, []) === f.player, true)
  let failure: unknown, unexpected: any
  try {
    try {
      define(entry!, 'typeId', {
        configurable: true,
        enumerable: type.enumerable,
        get() {
          if (!armed) {
            inertReads++
            return type.value
          }
          armedReads++
          if (mutations === 0) {
            mutations++
            unrelated.base.location.x = x + 1
          }
          return type.value
        },
      })
      define(flags, Symbol.iterator, {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          const iterator = apply(nativeIterator, this, args)
          // Both unchanged actor/type joins read this real Entry inertly first.
          // Arm only in the subsequent genuine flags callback, inside its fence.
          if (enabled && !armed && inertReads >= 2) {
            iterations++
            armed = true
          }
          return iterator
        },
      })
      enabled = true
      try {
        unexpected = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
      } catch (error) {
        failure = error
      }
    } finally {
      enabled = false
      armed = false
      unrelated.base.location.x = x
      define(entry!, 'typeId', type)
      if (iteratorDescriptor) define(flags, Symbol.iterator, iteratorDescriptor)
      else remove(flags, Symbol.iterator)
      if (unexpected) q.cleanupRouteQuery(unexpected)
    }
    assert.equal(inertReads >= 2, true, 'the actual exposed installed Entry reached both unchanged actor joins')
    assert.equal(iterations, 1, 'the genuine selected flags callback armed the Entry getter after those joins')
    assert.equal(
      failure instanceof Error,
      true,
      'Raw own-DATA selection must refuse the accessor instead of calling it',
    )
    assert.match((failure as Error).message, /Raw planning DATA.*(DATA|accessor|descriptor)/i)
    assert.equal(armedReads, 0, 'the armed Entry getter must not execute after the preceding flags close')
    assert.equal(mutations, 0)
    assert.equal(offsetCalls, 0)
    assert.equal(repairs, 0, 'a later real offset supplier must not repair the skipped fence')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(q.routeHandles(token).length > 0, true)
    } finally {
      q.cleanupRouteQuery(token)
    }
  } finally {
    enabled = false
    armed = false
    unrelated.base.location.x = x
    define(entry!, 'typeId', type)
    if (iteratorDescriptor) define(flags, Symbol.iterator, iteratorDescriptor)
    else remove(flags, Symbol.iterator)
    q.dispose()
  }
  ledger.validateCurrent()
})

// The real legacy snapshot cache can expose an installed Entry. Keep that
// existing boundary honest; these observers forward the genuine operations.
function exposedInstalledRouteEntry(ledger: any, handle: any): { entry: any; entries: Map<string, any>; key: string } {
  const facts = ledger.read(handle).facts,
    define = Object.defineProperty,
    describe = Object.getOwnPropertyDescriptor,
    apply = Reflect.apply,
    weak = describe(WeakMap.prototype, 'get')!,
    nativeWeakGet = weak.value as typeof WeakMap.prototype.get,
    map = describe(Map.prototype, 'get')!,
    nativeMapGet = map.value as typeof Map.prototype.get
  let entry: any,
    entries: Map<string, any> | undefined,
    ambiguous = false
  try {
    define(WeakMap.prototype, 'get', {
      ...weak,
      value: function (this: WeakMap<object, unknown>, key: object) {
        const value = apply(nativeWeakGet, this, [key])
        if (value === facts) {
          if (entry && entry !== key) ambiguous = true
          entry = key
        }
        return value
      },
    })
    ledger.snapshot()
  } finally {
    define(WeakMap.prototype, 'get', weak)
  }
  assert.equal(!!entry && !ambiguous, true, 'the real snapshot cache exposes one installed Entry')
  try {
    define(Map.prototype, 'get', {
      ...map,
      value: function (this: Map<string, any>, key: string) {
        const value = apply(nativeMapGet, this, [key])
        if (value === entry) {
          if (entries && entries !== this) ambiguous = true
          entries = this
        }
        return value
      },
    })
    ledger.read(handle)
  } finally {
    define(Map.prototype, 'get', map)
  }
  assert.equal(!!entries && !ambiguous, true, 'the real Ground lookup exposes that Entry owner Map')
  const key = describe(entry, 'key')!.value as string
  assert.equal(key, facts.id)
  assert.equal(apply(nativeMapGet, entries, [key]) === entry, true)
  return { entry, entries: entries!, key }
}
function observeActualSelectedLease(f: any, onLease: () => void): () => void {
  const allocation = f.references.allocationRow,
    allocationDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRow'),
    registry = f.manager.entities,
    get = registry.get,
    getDescriptor = Object.getOwnPropertyDescriptor(registry, 'get'),
    id = f.player.id
  let actorCompared = false
  Object.defineProperty(f.references, 'allocationRow', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      const result = Reflect.apply(allocation, this, args) as any
      if (result?.actor !== f.player) return result
      // The real actor comparison immediately precedes the unchanged full lease
      // opening. The following ordinary registry get is inside genuine isCurrent.
      return {
        row: result.row,
        get actor() {
          actorCompared = true
          return result.actor
        },
      }
    },
  })
  Object.defineProperty(registry, 'get', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      const result = Reflect.apply(get, this, args)
      if (actorCompared && args[0] === id) {
        actorCompared = false
        onLease()
      }
      return result
    },
  })
  return () => {
    if (allocationDescriptor) Object.defineProperty(f.references, 'allocationRow', allocationDescriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    if (getDescriptor) Object.defineProperty(registry, 'get', getDescriptor)
    else Reflect.deleteProperty(registry, 'get')
  }
}

test('finite Route actual lease closing proof stops a pose mutation before pose, flags or offset can repair it', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    flags = f.player.base.flags,
    iterator = flags[Symbol.iterator],
    iteratorDescriptor = Object.getOwnPropertyDescriptor(flags, Symbol.iterator)
  let enabled = false,
    leaseCalls = 0,
    mutations = 0,
    laterFlags = 0,
    laterOffset = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (enabled && mutations && actor === f.player) {
          laterOffset++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    restore = observeActualSelectedLease(f, () => {
      if (enabled && mutations === 0) {
        leaseCalls++
        mutations++
        unrelated.base.location.x = x + 1
      }
    })
  Object.defineProperty(flags, Symbol.iterator, {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      if (enabled && mutations) {
        laterFlags++
        unrelated.base.location.x = x
      }
      return Reflect.apply(iterator, this, args)
    },
  })
  try {
    enabled = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(leaseCalls, 1)
    assert.equal(mutations, 1)
    assert.equal(laterFlags, 0)
    assert.equal(laterOffset, 0, 'the actual lease closing proof precedes every next provider')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    enabled = false
    unrelated.base.location.x = x
    restore()
    if (iteratorDescriptor) Object.defineProperty(flags, Symbol.iterator, iteratorDescriptor)
    else Reflect.deleteProperty(flags, Symbol.iterator)
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route accessor and Proxy Entry eligibility retains the full opening while mutable own DATA still works', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    handle = f.references.handleFor(f.player),
    exposed = exposedInstalledRouteEntry(ledger, handle),
    entry = exposed.entry,
    active = Object.getOwnPropertyDescriptor(entry, 'active')!,
    nativeSet = Map.prototype.set,
    freeze = Object.freeze
  let enabled = false,
    armed = false,
    armedReads = 0,
    mutations = 0,
    offsetCalls = 0,
    descriptorTraps = 0
  const q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    restore = observeActualSelectedLease(f, () => {
      if (enabled) armed = true
    }),
    freezeDescriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!
  // A #pose callback would repair the unrelated mutation if its opening were
  // incorrectly skipped after observable Entry eligibility reads.
  Object.defineProperty(Object, 'freeze', {
    ...freezeDescriptor,
    value(value: any) {
      if (enabled && mutations && value && value.mapId === f.map.id && value.location) {
        offsetCalls++
        unrelated.base.location.x = x
      }
      return freeze(value)
    },
  })
  const readActive = () => {
    if (armed) {
      armedReads++
      if (!mutations) {
        mutations++
        unrelated.base.location.x = x + 1
      }
    }
    return active.value
  }
  try {
    for (const kind of ['accessor', 'frozen-accessor', 'proxy'] as const) {
      armed = false
      armedReads = mutations = offsetCalls = descriptorTraps = 0
      let replacement: any
      if (kind === 'accessor') {
        replacement = entry
        Object.defineProperty(entry, 'active', { configurable: true, enumerable: active.enumerable, get: readActive })
      } else if (kind === 'frozen-accessor') {
        replacement = { ...entry }
        Object.defineProperty(replacement, 'active', {
          configurable: true,
          enumerable: active.enumerable,
          get: readActive,
        })
        freeze(replacement)
      } else
        replacement = new Proxy(
          { ...entry },
          {
            get(target, key, receiver) {
              return key === 'active' ? readActive() : Reflect.get(target, key, receiver)
            },
            getOwnPropertyDescriptor(target, key) {
              if (armed) descriptorTraps++
              return Reflect.getOwnPropertyDescriptor(target, key)
            },
          },
        )
      Reflect.apply(nativeSet, exposed.entries, [exposed.key, replacement])
      enabled = true
      try {
        assert.throws(
          () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
          /Raw planning DATA|physical movement|LOCATION|pose/i,
        )
        assert.equal(armed, true, kind + ' reached the genuine lease')
        assert.equal(armedReads, 1)
        assert.equal(mutations, 1)
        assert.equal(offsetCalls, 0, 'the fallback opening refuses before a repair callback')
        if (kind === 'proxy') assert.equal(descriptorTraps, 0, 'Proxy eligibility never invokes an own-descriptor trap')
        assert.equal(q.diagnostics().activeQueries, 0)
        assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
      } finally {
        enabled = false
        armed = false
        unrelated.base.location.x = x
        Object.defineProperty(entry, 'active', active)
        Reflect.apply(nativeSet, exposed.entries, [exposed.key, entry])
      }
    }
    const lease = Object.getOwnPropertyDescriptor(entry, 'lease')!
    try {
      Object.defineProperty(entry, 'lease', { ...lease, value: null })
      assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /installed original allocation lease/)
    } finally {
      Object.defineProperty(entry, 'lease', lease)
    }
    assert.equal(
      api.readAuthoritySourceGroundRouteQueryCount(ledger),
      0,
      'a missing original lease cannot mint a Route proof',
    )
    const mutable = { ...entry }
    assert.equal(Object.isFrozen(mutable), false)
    Reflect.apply(nativeSet, exposed.entries, [exposed.key, mutable])
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(
        q.routeHandles(token).some((row: any) => equalHandle(row, handle)),
        true,
      )
    } finally {
      q.cleanupRouteQuery(token)
      Reflect.apply(nativeSet, exposed.entries, [exposed.key, entry])
    }
  } finally {
    enabled = false
    armed = false
    unrelated.base.location.x = x
    Object.defineProperty(entry, 'active', active)
    Reflect.apply(nativeSet, exposed.entries, [exposed.key, entry])
    restore()
    Object.defineProperty(Object, 'freeze', freezeDescriptor)
    q.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('finite Route rereads exposed Entry pose after a genuine pose callback replaces its own DATA', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let enabled = false,
    afterLease = false,
    replacements = 0,
    offsetCalls = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (enabled && actor === f.player) offsetCalls++
        return null
      },
    }),
    handle = f.references.handleFor(f.player),
    { entry } = exposedInstalledRouteEntry(ledger, handle),
    pose = Object.getOwnPropertyDescriptor(entry, 'pose')!,
    before = pose.value,
    wrong = { mapId: before.mapId, location: [before.location[0] + 1, before.location[1]] },
    freeze = Object.freeze,
    descriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    restore = observeActualSelectedLease(f, () => {
      if (enabled) afterLease = true
    })
  Object.defineProperty(Object, 'freeze', {
    ...descriptor,
    value(value: any) {
      if (
        enabled &&
        afterLease &&
        replacements === 0 &&
        value &&
        value.mapId === before.mapId &&
        Array.isArray(value.location) &&
        value.location[0] === before.location[0] &&
        value.location[1] === before.location[1]
      ) {
        replacements++
        Object.defineProperty(entry, 'pose', { ...pose, value: wrong })
      }
      return freeze(value)
    },
  })
  try {
    enabled = true
    assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), /unjournaled physical movement/)
    assert.equal(afterLease, true)
    assert.equal(replacements, 1)
    assert.equal(offsetCalls, 0, 'the fresh post-provider Entry pose read rejects before facts providers')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  } finally {
    enabled = false
    Object.defineProperty(entry, 'pose', pose)
    restore()
    Object.defineProperty(Object, 'freeze', descriptor)
    q.dispose()
  }
  assert.equal(
    Object.getOwnPropertyDescriptor(entry, 'pose')!.configurable,
    true,
    'the candidate does not freeze or brand exposed Entry records',
  )
  ledger.validateCurrent()
})

// Preserve the defining Reference DTO itself on the ordinary branch. Clearing
// the arm before forwarding also excludes genuine allocationRow internals.
function observeOriginalRouteDtoLease(
  f: any,
  onLease: () => void,
  wrap?: (result: any) => any,
): { restore(): void; returns(): number; leases(): number } {
  const apply = Reflect.apply,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    allocation = f.references.allocationRow,
    allocationDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRow'),
    registry = f.manager.entities,
    get = registry.get,
    getDescriptor = Object.getOwnPropertyDescriptor(registry, 'get'),
    id = f.player.id
  let armed = false,
    returned = 0,
    leases = 0
  define(f.references, 'allocationRow', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      armed = false
      const result = apply(allocation, this, args) as any
      if (result?.actor !== f.player) return result
      returned++
      armed = true
      return wrap ? wrap(result) : result
    },
  })
  define(registry, 'get', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      const result = apply(get, this, args)
      if (armed && args[0] === id) {
        armed = false
        leases++
        onLease()
      }
      return result
    },
  })
  return {
    returns: () => returned,
    leases: () => leases,
    restore() {
      armed = false
      if (allocationDescriptor) define(f.references, 'allocationRow', allocationDescriptor)
      else remove(f.references, 'allocationRow')
      if (getDescriptor) define(registry, 'get', getDescriptor)
      else remove(registry, 'get')
    },
  }
}

test('finite Route original own-DATA allocation DTO still closes a lease mutation before later repair', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    flags = f.player.base.flags,
    iterator = flags[Symbol.iterator],
    descriptor = Object.getOwnPropertyDescriptor(flags, Symbol.iterator)
  let enabled = false,
    mutations = 0,
    flagRepairs = 0,
    offsetRepairs = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (enabled && mutations && actor === f.player) {
          offsetRepairs++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    observer = observeOriginalRouteDtoLease(f, () => {
      if (enabled && mutations === 0) {
        mutations++
        unrelated.base.location.x = x + 1
      }
    })
  Object.defineProperty(flags, Symbol.iterator, {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      if (enabled && mutations) {
        flagRepairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(iterator, this, args)
    },
  })
  try {
    enabled = true
    assert.throws(
      () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
      /Raw planning DATA|physical movement|LOCATION|pose/i,
    )
    assert.equal(observer.returns() > 0, true)
    assert.equal(observer.leases(), 1)
    assert.equal(mutations, 1)
    assert.equal(flagRepairs, 0)
    assert.equal(offsetRepairs, 0, 'the actual lease still closes before all later repair providers')
    assert.equal(q.diagnostics().activeQueries, 0)
    assert.equal(q.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    enabled = false
    unrelated.base.location.x = x
    const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
    try {
      assert.equal(
        q.routeHandles(token).some((row: any) => equalHandle(row, f.references.handleFor(f.player))),
        true,
      )
    } finally {
      q.cleanupRouteQuery(token)
    }
  } finally {
    enabled = false
    unrelated.base.location.x = x
    observer.restore()
    if (descriptor) Object.defineProperty(flags, Symbol.iterator, descriptor)
    else Reflect.deleteProperty(flags, Symbol.iterator)
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route allocation DTO and row getters or Proxies retain the opening before a real lease can repair', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  let enabled = false,
    mutations = 0,
    gapReads = 0,
    repairs = 0,
    descriptorTraps = 0
  const mutate = () => {
    if (enabled) {
      gapReads++
      if (mutations === 0) {
        mutations++
        unrelated.base.location.x = x + 1
      }
    }
  }
  try {
    for (const kind of ['dto-getter', 'dto-proxy', 'row-getter', 'row-proxy'] as const) {
      mutations = gapReads = repairs = descriptorTraps = 0
      const observer = observeOriginalRouteDtoLease(
        f,
        () => {
          if (enabled && mutations) {
            repairs++
            unrelated.base.location.x = x
          }
        },
        result => {
          if (kind === 'dto-getter')
            return {
              row: result.row,
              get actor() {
                mutate()
                return result.actor
              },
            }
          if (kind === 'dto-proxy')
            return new Proxy(result, {
              get(target, key, receiver) {
                if (key === 'actor') mutate()
                return Reflect.get(target, key, receiver)
              },
              getOwnPropertyDescriptor(target, key) {
                descriptorTraps++
                return Reflect.getOwnPropertyDescriptor(target, key)
              },
            })
          if (kind === 'row-getter')
            return {
              actor: result.actor,
              row: {
                ...result.row,
                get key() {
                  mutate()
                  return result.row.key
                },
              },
            }
          return {
            actor: result.actor,
            row: new Proxy(result.row, {
              get(target, key, receiver) {
                if (key === 'key') mutate()
                return Reflect.get(target, key, receiver)
              },
              getOwnPropertyDescriptor(target, key) {
                descriptorTraps++
                return Reflect.getOwnPropertyDescriptor(target, key)
              },
            }),
          }
        },
      )
      try {
        enabled = true
        assert.throws(
          () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
          /Raw planning DATA|physical movement|LOCATION|pose/i,
        )
        assert.equal(observer.returns() > 0, true)
        assert.equal(gapReads, 1)
        assert.equal(mutations, 1)
        assert.equal(observer.leases(), 0)
        assert.equal(repairs, 0, kind + ' stops before the real lease repair')
        assert.equal(descriptorTraps, 0, 'Proxy eligibility cannot execute descriptor traps')
        assert.equal(q.diagnostics().activeQueries, 0)
        assert.equal(q.diagnostics().sectorPins, 0)
        assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
      } finally {
        enabled = false
        unrelated.base.location.x = x
        observer.restore()
      }
    }
    const inherited = observeOriginalRouteDtoLease(
      f,
      () => {},
      result => ({ row: Object.create(result.row), actor: result.actor }),
    )
    try {
      const token = q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c)
      try {
        assert.equal(q.routeHandles(token).length > 0, true)
      } finally {
        q.cleanupRouteQuery(token)
      }
    } finally {
      inherited.restore()
    }
  } finally {
    enabled = false
    unrelated.base.location.x = x
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route exposed Entry getter and Proxy gap reads stop before a genuine lease repair', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    ledger = f.boot(),
    handle = f.references.handleFor(f.player),
    { entry, entries, key } = exposedInstalledRouteEntry(ledger, handle),
    actor = Object.getOwnPropertyDescriptor(entry, 'actor')!,
    set = Map.prototype.set,
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  let enabled = false,
    armed = false,
    gapReads = 0,
    mutations = 0,
    repairs = 0,
    descriptorTraps = 0
  const readActor = () => {
    if (enabled && armed) {
      gapReads++
      if (mutations === 0) {
        mutations++
        unrelated.base.location.x = x + 1
      }
    }
    return actor.value
  }
  try {
    for (const kind of ['getter', 'proxy'] as const) {
      armed = false
      gapReads = mutations = repairs = descriptorTraps = 0
      const observer = observeOriginalRouteDtoLease(
        f,
        () => {
          if (enabled && mutations) {
            repairs++
            unrelated.base.location.x = x
          }
        },
        result => {
          if (enabled) armed = true
          return result
        },
      )
      if (kind === 'getter')
        Object.defineProperty(entry, 'actor', { configurable: true, enumerable: actor.enumerable, get: readActor })
      else
        Reflect.apply(set, entries, [
          key,
          new Proxy(entry, {
            get(target, name, receiver) {
              return name === 'actor' ? readActor() : Reflect.get(target, name, receiver)
            },
            getOwnPropertyDescriptor(target, name) {
              if (armed) descriptorTraps++
              return Reflect.getOwnPropertyDescriptor(target, name)
            },
          }),
        ])
      try {
        enabled = true
        assert.throws(
          () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
          /Raw planning DATA|physical movement|LOCATION|pose/i,
        )
        assert.equal(armed, true)
        assert.equal(gapReads > 0, true)
        assert.equal(mutations, 1)
        assert.equal(observer.leases(), 0)
        assert.equal(repairs, 0)
        assert.equal(descriptorTraps, 0, 'an exposed Proxy Entry cannot run descriptor probes')
        assert.equal(q.diagnostics().activeQueries, 0)
        assert.equal(q.diagnostics().sectorPins, 0)
        assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
      } finally {
        enabled = false
        armed = false
        unrelated.base.location.x = x
        Object.defineProperty(entry, 'actor', actor)
        Reflect.apply(set, entries, [key, entry])
        observer.restore()
      }
    }
  } finally {
    enabled = false
    armed = false
    unrelated.base.location.x = x
    Object.defineProperty(entry, 'actor', actor)
    Reflect.apply(set, entries, [key, entry])
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Route keeps native weak-receiver and allocation mismatch refusal before later DTO actor or lease reads', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const ledger = f.boot(),
    handle = f.references.handleFor(f.player),
    { entry } = exposedInstalledRouteEntry(ledger, handle),
    actor = Object.getOwnPropertyDescriptor(entry, 'actor')!,
    q = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  let actorReads = 0,
    rowReads = 0
  try {
    const badWeak = observeOriginalRouteDtoLease(
      f,
      () => {},
      result => {
        Object.defineProperty(entry, 'actor', { ...actor, value: {} })
        return {
          get row() {
            rowReads++
            return result.row
          },
          get actor() {
            actorReads++
            return result.actor
          },
        }
      },
    )
    try {
      assert.throws(() => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c), TypeError)
      assert.equal(rowReads, 0)
      assert.equal(actorReads, 0)
      assert.equal(badWeak.leases(), 0)
      assert.equal(q.diagnostics().activeQueries, 0)
      assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    } finally {
      Object.defineProperty(entry, 'actor', actor)
      badWeak.restore()
    }
    const mismatch = observeOriginalRouteDtoLease(
      f,
      () => {},
      result => ({
        row: { ...result.row, key: 'unmatched-owned-negative' },
        get actor() {
          actorReads++
          return result.actor
        },
      }),
    )
    try {
      assert.throws(
        () => q.queryRouteLocation({ low: 258, high: 131 }, 0x1800c),
        /linked allocation or active epoch changed/,
      )
      assert.equal(actorReads, 0)
      assert.equal(mismatch.leases(), 0)
      assert.equal(q.diagnostics().activeQueries, 0)
      assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    } finally {
      mismatch.restore()
    }
  } finally {
    Object.defineProperty(entry, 'actor', actor)
    q.dispose()
  }
  ledger.validateCurrent()
})

test('finite Static invocation pickup masks preserve actual canonical item and Container order with fresh exclusion and physical proofs', async t => {
  let mapFault: Error | null = null
  const f = await fixture({}, NAMES, { Npc: [140, 280] })
  t.after(() => f.close())
  const ledger = f.boot(),
    queries = new api.StaticQueries({
      references: f.references,
      order: ledger,
      currentMap: () => {
        if (mapFault) throw mapFault
        return f.map.id
      },
    }),
    at = { low: 258, high: 131 },
    all = () => ledger.queryLoadedRows(tile(f), 0x3ffff, 3),
    select = (rows: any[], mask: number) => rows.filter(row => (mask & (1 << row.facts.type)) !== 0),
    image = (rows: any[]) =>
      rows.map(row => ({
        key: row.key,
        incarnation: row.incarnation,
        handle: row.handle,
        sourceRowKey: row.sourceRowKey,
        type: row.facts.type,
      })),
    verify = (rows: any[], mask: number) => {
      assert.deepEqual(image(rows), image(select(all(), mask)))
      for (const row of rows) {
        const member = f.references.allocationRow(row.handle)
        assert.ok(member)
        assert.equal(member.row.key, row.key)
        assert.equal(member.row.incarnation, row.incarnation)
        assert.equal(member.row.active, true)
        if (row.executable) {
          assert.ok(member.actor)
          assert.equal(f.manager.entities.get(member.actor.id) === member.actor, true)
        }
        assert.deepEqual(row.pose, tile(f))
        assert.equal(Object.isFrozen(row), true)
      }
    },
    weapon = f.modern.find((actor: any) => actor.base.type === 'Weapon'),
    ammo = f.modern.find((actor: any) => actor.base.type === 'Ammo'),
    other = f.modern.find((actor: any) => actor.base.type === 'Npc'),
    oldX = other.base.location.x
  let scope: any
  try {
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    const revisionDescriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRevision'),
      revision = f.references.allocationRevision,
      captureFault = Error('genuine Static scope capture revision fault')
    let reads = 0
    Object.defineProperty(f.references, 'allocationRevision', {
      configurable: true,
      writable: true,
      value: function () {
        Reflect.apply(revision, this, [])
        reads++
        throw captureFault
      },
    })
    try {
      assert.throws(
        () => api.captureAuthorityStaticReferenceRouteScope(queries),
        (error: unknown) => error === captureFault,
      )
    } finally {
      if (revisionDescriptor) Object.defineProperty(f.references, 'allocationRevision', revisionDescriptor)
      else Reflect.deleteProperty(f.references, 'allocationRevision')
    }
    assert.equal(reads > 0, true)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    assert.equal(queries.diagnostics().activeQueries, 0)
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 1)
    api.assertAuthorityStaticReferenceRouteScope(queries, scope)
    const items = api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 0x7fe0),
      containers = api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 4)
    verify(items, 0x7fe0)
    verify(containers, 4)
    for (let type = 5; type <= 14; type++) {
      const actor = f.modern.find((value: any) => value.base.type === NAMES[type]),
        handle = f.references.handleFor(actor)
      assert.equal(
        items.some((row: any) => equalHandle(row.handle, handle)),
        true,
        'actual admitted ' + NAMES[type] + ' belongs to7FE0',
      )
    }
    const container = f.modern.find((actor: any) => actor.base.type === 'Container')
    assert.equal(
      containers.some((row: any) => equalHandle(row.handle, f.references.handleFor(container))),
      true,
    )
    assert.equal(
      items.every((row: any) => row.facts.type >= 5 && row.facts.type <= 14),
      true,
    )
    assert.equal(
      containers.every((row: any) => row.facts.type === 2),
      true,
    )
    weapon.base.flags.add('Off')
    ammo.base.flags.add('Destroyed')
    const filtered = api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 0x7fe0)
    verify(filtered, 0x7fe0)
    assert.equal(
      filtered.some(
        (row: any) =>
          equalHandle(row.handle, f.references.handleFor(weapon)) ||
          equalHandle(row.handle, f.references.handleFor(ammo)),
      ),
      false,
      'same invocation freshly applies exclusion3',
    )
    weapon.base.flags.remove('Off')
    ammo.base.flags.remove('Destroyed')
    verify(api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 0x7fe0), 0x7fe0)
    assert.throws(() => api.queryAuthorityStaticReferenceRouteScopeRows(queries, { ...scope }, at, 0x7fe0))
    assert.throws(() => queries.queryRouteLocation(at, 4), /finite Route masks/)
    assert.throws(() => queries.queryLocation(at, 0x7fe0), /proved locked query masks/)
    const foreign = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
      foreignScope = api.captureAuthorityStaticReferenceRouteScope(foreign)
    try {
      assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(queries, foreignScope), /foreign|forged/)
      api.disposeAuthorityStaticReferenceRouteScope(queries, foreignScope)
      api.assertAuthorityStaticReferenceRouteScope(foreign, foreignScope)
      assert.equal(
        api.readAuthoritySourceGroundRouteQueryCount(ledger),
        2,
        'foreign disposal cannot retire the actual other owner scope',
      )
    } finally {
      api.disposeAuthorityStaticReferenceRouteScope(foreign, foreignScope)
      foreign.dispose()
    }
    const fault = Error('actual canonical map provider failure')
    mapFault = fault
    try {
      assert.throws(
        () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 4),
        (error: unknown) => error === fault,
      )
    } finally {
      mapFault = null
    }
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 1)
    verify(api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 4), 4)
    other.base.location.x = oldX + 1
    assert.throws(
      () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, at, 4),
      (error: unknown) => {
        let nodes = 0
        const leaves: Error[] = [],
          visit = (value: unknown, depth: number): boolean => {
            if (++nodes > 16 || depth > 4) return false
            if (value instanceof AggregateError)
              return value.errors.length > 0 && value.errors.every((row: unknown) => visit(row, depth + 1))
            if (value instanceof Error) {
              leaves.push(value)
              return true
            }
            return false
          }
        return (
          visit(error, 0) &&
          leaves.length > 0 &&
          leaves.every(
            (value: any) => value.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /Raw planning DATA/.test(value.message),
          )
        )
      },
    )
    other.base.location.x = oldX
  } finally {
    other.base.location.x = oldX
    weapon.base.flags.remove('Off')
    ammo.base.flags.remove('Destroyed')
    if (scope) {
      api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
      assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(queries, scope), /disposed|forged/)
      api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    }
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  assert.equal(queries.diagnostics().activeQueries, 0)
  assert.equal(queries.diagnostics().sectorPins, 0)
  const retry = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    fresh = api.captureAuthorityStaticReferenceRouteScope(retry)
  try {
    verify(api.queryAuthorityStaticReferenceRouteScopeRows(retry, fresh, at, 0x7fe0), 0x7fe0)
    verify(api.queryAuthorityStaticReferenceRouteScopeRows(retry, fresh, at, 4), 4)
  } finally {
    api.disposeAuthorityStaticReferenceRouteScope(retry, fresh)
    retry.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('genuine Static rectangle rows match native single-cell chronology and preserve provider fault and global pose closure', async t => {
  const f = await fixture({}, ['Npc', 'Weapon', 'Ammo', 'Container', 'Key', 'Generic'], {
    Npc: [130, 259],
    Weapon: [132, 257],
    Ammo: [132, 257],
    Container: [132, 259],
    Key: [131, 259],
    Generic: [140, 280],
  })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    visual = f.player.visual,
    descriptor = Object.getOwnPropertyDescriptor(visual, 'getCurrent'),
    current = visual.getCurrent,
    fault = Error('actual rectangle selected offset failure'),
    first = { low: 257, high: 130 },
    last = { low: 259, high: 132 },
    image = (rows: readonly any[]) =>
      rows.map(row => ({
        key: row.key,
        incarnation: row.incarnation,
        handle: row.handle,
        sourceRowKey: row.sourceRowKey,
        executable: row.executable,
        pose: row.pose,
        facts: row.facts,
        loaded: row.loaded,
        find: row.find,
      }))
  let armed = false,
    mutate = false,
    calls = 0,
    repairs = 0,
    scope: any
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === f.player) {
          calls++
          if (mutate) unrelated.base.location.x = x + 1
          throw fault
        }
        return null
      },
    }),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    rectangle = (token: any, a: any, b: any, mask: number) =>
      api.queryAuthorityStaticReferenceRouteScopeRectangleRows(queries, token, a, b, mask),
    singles = (owner: any, token: any, mask: number) => {
      const rows: any[] = []
      for (let high = first.high; high <= last.high; high++)
        for (let low = first.low; low <= last.low; low++)
          rows.push(...api.queryAuthorityStaticReferenceRouteScopeRows(owner, token, { low, high }, mask))
      return rows
    },
    verify = (token: any, mask: number) => {
      const expected = singles(queries, token, mask),
        actual = rectangle(token, first, last, mask)
      assert.deepEqual(image(actual), image(expected))
      for (const row of actual) {
        const allocation = f.references.allocationRow(row.handle)
        assert.ok(allocation)
        assert.equal(allocation.row.key, row.key)
        assert.equal(allocation.row.incarnation, row.incarnation)
        assert.equal(allocation.row.active, true)
      }
      return actual
    }
  Object.defineProperty(visual, 'getCurrent', {
    configurable: true,
    writable: true,
    value(...args: any[]) {
      if (armed) {
        repairs++
        unrelated.base.location.x = x
      }
      return Reflect.apply(current, this, args)
    },
  })
  try {
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
    const critters = verify(scope, 0x18000),
      items = verify(scope, 0x7fe0),
      containers = verify(scope, 4),
      npc = f.modern.find((actor: any) => actor.base.type === 'Npc'),
      key = f.modern.find((actor: any) => actor.base.type === 'Key'),
      weapon = f.modern.find((actor: any) => actor.base.type === 'Weapon'),
      ammo = f.modern.find((actor: any) => actor.base.type === 'Ammo')
    assert.deepEqual(
      critters.map((row: any) => row.handle),
      [f.references.handleFor(npc), f.references.handleFor(f.player)],
      'high is the outer native coordinate, so the later low259 NPC precedes low258 PC',
    )
    assert.deepEqual(
      verify(scope, 0x10000).map((row: any) => row.handle),
      [f.references.handleFor(npc)],
      'theft NPC mask excludes the controlled PC while retaining native chronology',
    )
    npc.base.flags.add('Off')
    try {
      assert.deepEqual(verify(scope, 0x10000), [], 'theft keeps the original Off exclusion')
    } finally {
      npc.base.flags.remove('Off')
    }
    assert.equal(
      equalHandle(items[0].handle, f.references.handleFor(key)),
      true,
      'high131 item precedes high132 even when its low coordinate is greater',
    )
    const sameCell = api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, { low: 257, high: 132 }, 0x7fe0)
    assert.equal(sameCell.length, 2, 'two actual allocations share one canonical loaded bucket')
    assert.deepEqual(
      items.slice(1).map((row: any) => row.handle),
      sameCell.map((row: any) => row.handle),
      'the batch retains the genuine per-bucket insertion order',
    )
    assert.equal(
      items.some((row: any) => equalHandle(row.handle, f.references.handleFor(weapon))),
      true,
    )
    assert.equal(
      items.some((row: any) => equalHandle(row.handle, f.references.handleFor(ammo))),
      true,
    )
    assert.equal(containers.length, 1)
    assert.deepEqual(
      rectangle(scope, { low: 260, high: 134 }, { low: 261, high: 135 }, 0x18000),
      [],
      'covered empty buckets stay an actual empty observation',
    )
    assert.throws(
      () => rectangle(scope, { low: 319, high: 191 }, { low: 320, high: 192 }, 0x18000),
      /coverage|covered|sector/i,
      'an empty coordinate outside the admitted SEC region is not silently skipped',
    )
    weapon.base.flags.add('Off')
    ammo.base.flags.add('Destroyed')
    try {
      const filtered = verify(scope, 0x7fe0)
      assert.equal(
        filtered.some(
          (row: any) =>
            equalHandle(row.handle, f.references.handleFor(weapon)) ||
            equalHandle(row.handle, f.references.handleFor(ammo)),
        ),
        false,
      )
    } finally {
      weapon.base.flags.remove('Off')
      ammo.base.flags.remove('Destroyed')
    }
    verify(scope, 0x7fe0)
    armed = true
    for (const changePose of [false, true]) {
      mutate = changePose
      calls = repairs = 0
      let failure: unknown
      try {
        rectangle(scope, first, last, 0x18000)
      } catch (error) {
        failure = error
      } finally {
        unrelated.base.location.x = x
      }
      assert.equal(calls, 1, 'one actual selected PC offset provider faults')
      assert.equal(repairs, 0, 'a later actual Visual provider cannot repair unrelated pose drift')
      if (!changePose)
        assert.equal(failure === fault, true, 'fresh healthy closing proofs preserve the exact callback fault')
      else {
        let nodes = 0
        const leaves: Error[] = [],
          visit = (value: unknown, depth: number): boolean => {
            if (++nodes > 32 || depth > 4) return false
            if (value instanceof AggregateError)
              return value.errors.length > 0 && value.errors.every((entry: unknown) => visit(entry, depth + 1))
            if (value instanceof Error) {
              leaves.push(value)
              return true
            }
            return false
          }
        assert.equal(visit(failure, 0), true)
        assert.equal(leaves.includes(fault), true)
        assert.equal(
          leaves.some(
            (value: any) => value.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /Raw planning DATA/.test(value.message),
          ),
          true,
        )
        assert.equal(
          leaves.every(
            (value: any) =>
              value === fault ||
              (value.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /Raw planning DATA/.test(value.message)),
          ),
          true,
          'only the actual callback fault and fresh physical closing failures are permitted',
        )
      }
      armed = false
      api.assertAuthorityStaticReferenceRouteScope(queries, scope)
      verify(scope, 0x18000)
      armed = true
    }
    armed = false
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(visual, 'getCurrent', descriptor)
    else Reflect.deleteProperty(visual, 'getCurrent')
    if (scope) api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    assert.equal(queries.diagnostics().activeQueries, 0)
    assert.equal(queries.diagnostics().sectorPins, 0)
    assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
    queries.dispose()
  }
  const retry = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    fresh = api.captureAuthorityStaticReferenceRouteScope(retry)
  try {
    assert.deepEqual(
      image(api.queryAuthorityStaticReferenceRouteScopeRectangleRows(retry, fresh, first, last, 0x18000)),
      image(singles(retry, fresh, 0x18000)),
    )
  } finally {
    api.disposeAuthorityStaticReferenceRouteScope(retry, fresh)
    retry.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('genuine snapshot bucket exposure cannot turn rectangle empty skips into mutate and repair callbacks', async t => {
  const f = await fixture({}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const ledger = f.boot(),
    unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    valuesDescriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'values')!,
    values = Map.prototype.values,
    get = Map.prototype.get,
    has = Map.prototype.has,
    set = Map.prototype.set,
    remove = Map.prototype.delete,
    seen: any[] = []
  let image: any
  Object.defineProperty(Map.prototype, 'values', {
    ...valuesDescriptor,
    value: function (...args: any[]) {
      seen.push(this)
      return Reflect.apply(values, this, args)
    },
  })
  try {
    image = ledger.snapshot()
  } finally {
    Object.defineProperty(Map.prototype, 'values', valuesDescriptor)
  }
  const witness = image.loaded[0],
    witnessKey = JSON.stringify([witness.tile.mapId, ...witness.tile.location]),
    maps = [...new Set(seen)].filter(value => Reflect.apply(get, value, [witnessKey]) === witness.keys)
  assert.equal(maps.length, 1, 'the transparent real snapshot hook exposes the one actual loaded-bucket Map')
  const loaded = maps[0],
    first = { low: 260, high: 134 },
    last = { low: 261, high: 134 },
    firstKey = JSON.stringify([f.map.id, first.high, first.low]),
    lastKey = JSON.stringify([f.map.id, last.high, last.low]),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id })
  assert.equal(Reflect.apply(has, loaded, [firstKey]), false)
  assert.equal(Reflect.apply(has, loaded, [lastKey]), false)
  let scope: any,
    mutations = 0,
    repairs = 0
  const change = () => {
      mutations++
      unrelated.base.location.x = x + 1
      return 0
    },
    repair = () => {
      repairs++
      unrelated.base.location.x = x
      return 0
    }
  try {
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
    assert.deepEqual(api.queryAuthorityStaticReferenceRouteScopeRectangleRows(queries, scope, first, last, 0x18000), [])
    for (const proxy of [false, true]) {
      mutations = repairs = 0
      const bad = proxy
          ? new Proxy([], {
              get(target, key, receiver) {
                if (key === 'length') return change()
                return Reflect.get(target, key, receiver)
              },
            })
          : Object.defineProperty({}, 'length', { get: change }),
        later = Object.defineProperty({}, 'length', { get: repair })
      Reflect.apply(set, loaded, [firstKey, bad])
      Reflect.apply(set, loaded, [lastKey, later])
      try {
        assert.throws(
          () => api.queryAuthorityStaticReferenceRouteScopeRectangleRows(queries, scope, first, last, 0x18000),
          (error: any) =>
            error?.code === 'UNSUPPORTED_SOURCE_GROUND_ORDER' && /Route rectangle bucket/.test(error.message),
        )
      } finally {
        Reflect.apply(remove, loaded, [firstKey])
        Reflect.apply(remove, loaded, [lastKey])
        unrelated.base.location.x = x
      }
      assert.equal(mutations, 0, 'the first exposed bucket cannot execute its length getter or Proxy trap')
      assert.equal(repairs, 0, 'the next empty bucket cannot hide the first callback mutation by repairing it')
      api.assertAuthorityStaticReferenceRouteScope(queries, scope)
      assert.deepEqual(
        api.queryAuthorityStaticReferenceRouteScopeRectangleRows(queries, scope, first, last, 0x18000),
        [],
        'the same real scope works again after canonical bucket restoration',
      )
    }
  } finally {
    Reflect.apply(remove, loaded, [firstKey])
    Reflect.apply(remove, loaded, [lastKey])
    unrelated.base.location.x = x
    if (scope) api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    assert.equal(queries.diagnostics().activeQueries, 0)
    assert.equal(queries.diagnostics().sectorPins, 0)
    queries.dispose()
    seen.length = 0
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

const routePrefixRows = (rows: readonly any[]) =>
  rows.map(row => ({
    key: row.key,
    sourceRowKey: row.sourceRowKey,
    incarnation: row.incarnation,
    handle: [row.handle.low, row.handle.high],
    executable: row.executable,
    pose: JSON.parse(JSON.stringify(row.pose)),
    facts: JSON.parse(JSON.stringify(row.facts)),
    loaded: JSON.parse(JSON.stringify(row.loaded)),
    find: JSON.parse(JSON.stringify(row.find)),
  }))
const routePrefixMask = 0x1800c,
  routePrefixAt = { low: 258, high: 131 }
function prefixStats(ledger: any): { native: number; fallback: number; faults: number } {
  const value = ledger.routePrefixDiagnostics()
  assert.equal(Object.isFrozen(value), true)
  return value
}

test('ordinary Source Route prefix uses genuine sealed fixed rows and preserves full fallback output provider order and unknown Error code dispatch', async t => {
  const f = await fixture({ fixedInitialStructure: true, ownedRegistry: true })
  t.after(() => f.close())
  const offsets: string[] = [],
    ledger = f.boot({
      sourceOffset: (actor: any) => {
        offsets.push(actor.id)
        return null
      },
    }),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries),
    read = () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, routePrefixAt, routePrefixMask),
    descriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRow'),
    original = f.references.allocationRow,
    apply = Reflect.apply,
    rowsByKey = new Map(
      f.references.snapshot().rows.map((row: any) => [row.key, row.handle.low + ':' + row.handle.high]),
    ),
    bucket = ledger
      .snapshot()
      .loaded.find(
        (row: any) => row.tile.mapId === f.map.id && row.tile.location[0] === 131 && row.tile.location[1] === 258,
      )
  assert.equal(!!bucket, true, 'actual canonical loaded bucket exists')
  const expectedAllocations = bucket.keys.flatMap((key: string) => [rowsByKey.get(key), rowsByKey.get(key)])
  try {
    offsets.length = 0
    const initial = prefixStats(ledger),
      native = routePrefixRows(read()),
      chronology = [...offsets],
      afterNative = prefixStats(ledger)
    assert.equal(native.length > 0, true)
    assert.equal(
      afterNative.native > initial.native,
      true,
      'actual Source/history/fixed row native arm executed without a registration frame',
    )
    assert.equal(typeof (f.manager.entities as any).set, 'undefined', 'real Manager installed a readonly generation')
    const allocations: string[] = []
    Object.defineProperty(f.references, 'allocationRow', {
      configurable: true,
      writable: true,
      value: function (this: any, input: any) {
        allocations.push(input.low + ':' + input.high)
        return apply(original, this, [input])
      },
    })
    offsets.length = 0
    const beforeFallback = prefixStats(ledger),
      fallback = routePrefixRows(read()),
      afterFallback = prefixStats(ledger)
    assert.deepEqual(fallback, native)
    assert.deepEqual(offsets, chronology, 'ordinary Source offset callback chronology is unchanged')
    assert.deepEqual(
      allocations,
      expectedAllocations,
      'both original allocation readers preserve every canonical bucket row, including metadata-only rows',
    )
    assert.equal(afterFallback.native, beforeFallback.native, 'unknown public allocation method gets no native upgrade')
    assert.equal(afterFallback.fallback > beforeFallback.fallback, true)
    if (descriptor) Object.defineProperty(f.references, 'allocationRow', descriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    const code = Object.getOwnPropertyDescriptor(Object.prototype, 'code')
    let codeEffects = 0
    try {
      Object.defineProperty(Object.prototype, 'code', {
        configurable: true,
        get() {
          codeEffects++
          return undefined
        },
        set() {
          codeEffects++
        },
      })
      const beforeCode = prefixStats(ledger)
      assert.deepEqual(routePrefixRows(read()), native)
      const afterCode = prefixStats(ledger)
      assert.equal(
        afterCode.native,
        beforeCode.native,
        'unproved inherited semantic Error code assignment declines native',
      )
      assert.equal(afterCode.fallback > beforeCode.fallback, true)
      assert.equal(codeEffects, 0, 'metadata admission and healthy old body do not execute inherited error accessors')
    } finally {
      if (code) Object.defineProperty(Object.prototype, 'code', code)
      else Reflect.deleteProperty(Object.prototype, 'code')
    }
    const beforeRetry = prefixStats(ledger)
    assert.deepEqual(routePrefixRows(read()), native)
    assert.equal(
      prefixStats(ledger).native > beforeRetry.native,
      true,
      'fresh exact dispatch recovers native on the same genuine read scope',
    )
  } finally {
    if (descriptor) Object.defineProperty(f.references, 'allocationRow', descriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('ordinary Source Route prefix revokes before unknown offset faults and preserves undefined physical close cleanup and honest retry', async t => {
  const f = await fixture({ fixedInitialStructure: true, ownedRegistry: true }, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    selected = f.entities.find((actor: any) => actor.base.location.x === 131 && actor.base.location.y === 258)
  assert.equal(!!selected, true, 'real source bucket supplies a selected source actor')
  let armed = false,
    offsets = 0,
    repairs = 0
  const ledger = f.boot({
      sourceOffset: (actor: any) => {
        if (armed && actor === selected) {
          offsets++
          unrelated.base.location.x = x + 1
          throw undefined
        }
        return null
      },
      sourceCurrentAid: (actor: any) => {
        if (armed && actor === selected && offsets) {
          repairs++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries),
    read = () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, routePrefixAt, routePrefixMask)
  try {
    const before = prefixStats(ledger),
      expected = routePrefixRows(read())
    assert.equal(prefixStats(ledger).native > before.native, true)
    armed = true
    let threw = false,
      observed: unknown
    try {
      read()
    } catch (error) {
      threw = true
      observed = error
    } finally {
      armed = false
      unrelated.base.location.x = x
    }
    const leaves = (value: unknown, depth = 0): unknown[] =>
        value instanceof AggregateError && depth < 8
          ? value.errors.slice(0, 8).flatMap(error => leaves(error, depth + 1))
          : [value],
      errors = leaves(observed)
    assert.equal(threw, true)
    assert.equal(offsets, 1)
    assert.equal(repairs, 0, 'no later AID callback can repair a failed ordinary Source offset provider')
    assert.equal(errors[0], undefined, 'actual thrown undefined remains first')
    assert.equal(
      errors.some(error => (error as any)?.code === 'UNSUPPORTED_RAW_PLANNING_DATA'),
      true,
      'complete unrelated-actor pose close is attempted after the primary',
    )
    api.assertAuthorityStaticReferenceRouteScope(queries, scope)
    assert.deepEqual(routePrefixRows(read()), expected, 'same actual scope remains usable after physical repair')
  } finally {
    armed = false
    unrelated.base.location.x = x
    api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('ordinary Source Route prefix latches unknown allocation getter fallback before self repair and any later pose repair', async t => {
  const f = await fixture({ fixedInitialStructure: true, ownedRegistry: true }, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x,
    descriptor = Object.getOwnPropertyDescriptor(f.references, 'allocationRow'),
    original = f.references.allocationRow
  let armed = false,
    getters = 0,
    repairs = 0
  const ledger = f.boot({
      sourceOffset: () => {
        if (armed && getters) {
          repairs++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries),
    read = () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, routePrefixAt, routePrefixMask)
  try {
    const initial = prefixStats(ledger),
      expected = routePrefixRows(read())
    assert.equal(prefixStats(ledger).native > initial.native, true)
    Object.defineProperty(f.references, 'allocationRow', {
      configurable: true,
      get() {
        getters++
        Object.defineProperty(f.references, 'allocationRow', { configurable: true, writable: true, value: original })
        unrelated.base.location.x = x + 1
        return original
      },
    })
    const before = prefixStats(ledger)
    armed = true
    assert.throws(read, /Raw planning DATA|physical movement|LOCATION|pose/i)
    assert.equal(getters, 1, 'only the actual original public lookup invokes its unknown getter')
    assert.equal(repairs, 0)
    assert.equal(
      prefixStats(ledger).native,
      before.native,
      'a getter cannot self repair into native authority in its current row',
    )
    assert.equal(prefixStats(ledger).fallback > before.fallback, true)
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(f.references, 'allocationRow', descriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    api.assertAuthorityStaticReferenceRouteScope(queries, scope)
    assert.deepEqual(routePrefixRows(read()), expected)
    assert.equal(prefixStats(ledger).native > before.native, true, 'honest future query re-admits fresh originals')
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (descriptor) Object.defineProperty(f.references, 'allocationRow', descriptor)
    else Reflect.deleteProperty(f.references, 'allocationRow')
    api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})

test('ordinary Source Route prefix reads an escaped Scope reference getter only inside its original allocation provider', async t => {
  const f = await fixture({ fixedInitialStructure: true, ownedRegistry: true }, ['Generic', 'Food'], {
    Generic: [140, 280],
  })
  t.after(() => f.close())
  const unrelated = f.modern.find((actor: any) => actor.base.type === 'Generic'),
    x = unrelated.base.location.x
  let armed = false,
    installed = false,
    getters = 0,
    repairs = 0,
    escaped: any,
    referenceDescriptor: PropertyDescriptor | undefined,
    atInstall: { native: number; fallback: number; faults: number } | undefined
  const ledger = f.boot({
      sourceOffset: function (this: any) {
        escaped = this
        if (armed && !installed) {
          installed = true
          referenceDescriptor = Object.getOwnPropertyDescriptor(this, 'references')
          assert.ok(referenceDescriptor && 'value' in referenceDescriptor)
          assert.equal(
            referenceDescriptor.value === f.references,
            true,
            'the genuine provider receiver owns its actual Reference supplier',
          )
          const scope = this,
            descriptor = referenceDescriptor
          Object.defineProperty(scope, 'references', {
            configurable: true,
            get() {
              getters++
              Object.defineProperty(scope, 'references', descriptor)
              unrelated.base.location.x = x + 1
              return f.references
            },
          })
          atInstall = prefixStats(ledger)
        } else if (armed && getters) {
          repairs++
          unrelated.base.location.x = x
        }
        return null
      },
    }),
    queries = new api.StaticQueries({ references: f.references, order: ledger, currentMap: () => f.map.id }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries),
    read = () => api.queryAuthorityStaticReferenceRouteScopeRows(queries, scope, routePrefixAt, routePrefixMask)
  try {
    const initial = prefixStats(ledger),
      expected = routePrefixRows(read())
    assert.equal(prefixStats(ledger).native > initial.native, true)
    armed = true
    assert.throws(read, /Raw planning DATA|physical movement|LOCATION|pose/i)
    assert.equal(installed, true, 'an earlier real offset callback exposes and changes only its actual Scope receiver')
    assert.equal(
      getters,
      1,
      'the next original allocation lookup invokes the getter once inside its full provider fence',
    )
    assert.equal(repairs, 0, 'no later ordinary offset callback can hide the getter mutation')
    assert.ok(atInstall)
    assert.equal(
      prefixStats(ledger).native,
      atInstall.native,
      'an accessor cannot self repair into native admission before its provider close',
    )
    assert.equal(
      prefixStats(ledger).fallback > atInstall.fallback,
      true,
      'the accessor branch executes the original generic prefix',
    )
    armed = false
    unrelated.base.location.x = x
    if (referenceDescriptor) Object.defineProperty(escaped, 'references', referenceDescriptor)
    api.assertAuthorityStaticReferenceRouteScope(queries, scope)
    assert.deepEqual(routePrefixRows(read()), expected)
    assert.equal(
      prefixStats(ledger).native > atInstall.native,
      true,
      'a later honest query refreshes native eligibility',
    )
  } finally {
    armed = false
    unrelated.base.location.x = x
    if (referenceDescriptor) Object.defineProperty(escaped, 'references', referenceDescriptor)
    api.disposeAuthorityStaticReferenceRouteScope(queries, scope)
    queries.dispose()
  }
  assert.equal(api.readAuthoritySourceGroundRouteQueryCount(ledger), 0)
  ledger.validateCurrent()
})
