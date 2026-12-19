// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source links and allocations; detached lifecycle plans are data.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const fixtures =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export {default as Spatial} from './server/authority/AuthoritySpatialJournal';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spatial-lifecycle.ts',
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
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
const fixture = (settings: any = {}, types: string[] = [], locations: Record<string, [number, number]> = {}) =>
  fixtures.createAuthoritySourceGroundWorld(api, settings, types, locations)
const tile = (f: any, location = [131, 258]) => ({ mapId: f.map.id, location })
const key = (h: any) => `${h.low}:${h.high}`
function services(f: any, options = {}) {
  const order = f.boot(options),
    spatial = new api.Spatial({ manager: f.manager, maps: f.maps, references: f.references, order })
  return { order, spatial }
}
function phases(birth: any) {
  const actor = birth.actor,
    final = birth.to,
    created = { ...final, facts: { ...final.facts, baseFlags: final.facts.baseFlags & ~0x2000 & ~0x20000 } },
    entered = { ...created, facts: { ...created.facts, baseFlags: created.facts.baseFlags | 0x2000 } }
  return [
    { kind: 'admit', actor, from: null, to: created },
    { kind: 'find-attach', actor, from: created, to: created },
    { kind: 'world-entry', actor, from: created, to: entered, loadedAt: { map: final.map, location: final.location } },
    { kind: 'facts', actor, from: entered, to: final },
  ]
}
function installBirths(
  f: any,
  spatial: any,
  transform: (operations: any[], value: any) => any[] = rows => rows,
  lateFault = false,
) {
  f.setReferenceFinalizer((value: any) => {
    const { reference, context, draft } = value,
      birth = f.ownership.itemSpatialPlan(draft).operations[0],
      operations = transform(phases(birth), value),
      links = spatial.prepare(operations, { allocations: reference.allocations, registry: context.entityRegistry })
    let referenceApplied = false,
      linksStarted = false,
      linksApplied = false
    return {
      preflightApply() {
        reference.preflightApply()
        links.preflightApply()
      },
      apply() {
        reference.apply()
        referenceApplied = true
        linksStarted = true
        links.apply()
        linksApplied = true
        if (lateFault) throw Error('owned post-lifecycle fault')
      },
      preflightRollback() {
        if (linksApplied) links.preflightRollback()
        if (referenceApplied) reference.preflightRollback()
      },
      rollback() {
        if (linksStarted) {
          links.rollback()
          linksStarted = false
          linksApplied = false
        }
        if (referenceApplied) {
          reference.rollback()
          referenceApplied = false
        }
      },
      publish() {
        links.publish()
        reference.publish()
      },
      discard() {
        links.discard()
        reference.discard()
      },
    }
  })
}
async function heldFixture() {
  const f = await fixture({}, ['Generic'], { Generic: [195, 258] }),
    actor = f.modern[1]
  actor.base.flags.add('Inventory')
  const modernInsertions = f.options.modernInsertions.map((row: any) =>
      row.actor === actor ? { ...row, loaded: null, find: null } : row,
    ),
    { order, spatial } = services(f, { modernInsertions }),
    handle = f.references.handleFor(actor),
    facts = order.read(handle).facts,
    state = { map: f.map, location: [195, 258], offset: [0, 0], parent: 'owned:holder', facts }
  return { f, actor, order, spatial, handle, state }
}

test('separate real-allocation admit Find world-entry and final facts install once and roll back exact source arrays', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = services(f),
    before = order.snapshot()
  installBirths(f, spatial)
  const born = f.createBirth()
  assert.equal(f.references.handleFor(born.entity), null)
  born.tx.commit()
  const handle = f.references.handleFor(born.entity),
    row = order.read(handle)
  assert.equal(row.executable, true)
  assert.deepEqual(row.loaded, tile(f))
  assert.deepEqual(row.find, { mapId: f.map.id, sector: [2, 4] })
  assert.equal(
    order.queryLoaded(tile(f), 0x7fe0, 0).some((h: any) => key(h) === key(handle)),
    true,
  )
  born.tx.rollback()
  assert.deepEqual(order.snapshot(), before)
  assert.equal(f.references.resolve(handle), null)
})

test('construction cannot omit Find or attach it twice and failures leave no speculative links', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = services(f),
    before = order.snapshot()
  installBirths(f, spatial, rows => rows.filter(row => row.kind !== 'find-attach'))
  assert.throws(() => f.createBirth(), /completed Find creation/)
  assert.deepEqual(order.snapshot(), before)
  installBirths(f, spatial, rows => [rows[0], rows[1], rows[1], ...rows.slice(2)])
  assert.throws(() => f.createBirth(), /no existing Find link/)
  assert.deepEqual(order.snapshot(), before)
  installBirths(f, spatial, rows => [rows[0]])
  assert.throws(() => f.createBirth(), /omitted its explicit Find/)
  assert.deepEqual(order.snapshot(), before)
})

test('world-entry requested LOCATION must equal the captured object pose and have loaded coverage', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = services(f),
    before = order.snapshot()
  installBirths(f, spatial, rows =>
    rows.map(row => (row.kind === 'world-entry' ? { ...row, loadedAt: { map: f.map, location: [132, 258] } } : row)),
  )
  assert.throws(() => f.createBirth(), /requested sector context differs/)
  assert.deepEqual(order.snapshot(), before)
  installBirths(f, spatial, rows =>
    rows.map(row =>
      row.kind === 'world-entry' ? { ...row, loadedAt: { map: { ...f.map }, location: [131, 258] } } : row,
    ),
  )
  assert.throws(() => f.createBirth(), /outside this world/)
  assert.deepEqual(order.snapshot(), before)
})

test('canonical uncovered child Find attachment parent rewrite and held insertion never fabricate loaded coverage', async t => {
  const { f, actor, order, spatial, handle, state } = await heldFixture()
  t.after(() => f.close())
  const before = order.snapshot(),
    parented = { ...state, parent: 'owned:copied-parent' }
  const pending = spatial.prepare([
    { kind: 'find-attach', actor, from: state, to: state },
    { kind: 'facts', actor, from: state, to: parented },
    { kind: 'held-insert', actor, from: parented, to: parented },
  ])
  pending.preflightApply()
  pending.apply()
  assert.equal(order.read(handle).loaded, null)
  assert.deepEqual(order.read(handle).find, { mapId: f.map.id, sector: [3, 4] })
  assert.throws(() => order.queryFind({ mapId: f.map.id, sector: [3, 4] }), /already-loaded source coverage/)
  assert.throws(() => order.queryLoaded(tile(f, [195, 258]), 1 << 14), /already-loaded source coverage/)
  pending.preflightRollback()
  pending.rollback()
  assert.deepEqual(order.snapshot(), before)
})

test('uncovered child world-entry is rejected even though its canonical Find metadata is admitted', async t => {
  const { f, actor, order, spatial, state } = await heldFixture()
  t.after(() => f.close())
  const before = order.snapshot(),
    entered = { ...state, facts: { ...state.facts, baseFlags: state.facts.baseFlags | 0x2000 } }
  assert.throws(
    () =>
      spatial.prepare([
        { kind: 'find-attach', actor, from: state, to: state },
        { kind: 'world-entry', actor, from: state, to: entered, loadedAt: { map: f.map, location: state.location } },
      ]),
    /already-loaded source coverage/,
  )
  assert.deepEqual(order.snapshot(), before)
})

test('drop can start at an uncovered canonical held pose then relocate Find and insert into a covered tile', async t => {
  const { f, actor, order, spatial, handle, state } = await heldFixture()
  t.after(() => f.close())
  const before = order.snapshot(),
    arrived = {
      ...state,
      location: [131, 258],
      offset: [0, 0],
      parent: null,
      facts: { ...state.facts, baseFlags: state.facts.baseFlags & ~0x1000, screenOffset: [0, 0] },
    },
    pending = spatial.prepare([
      { kind: 'find-attach', actor, from: state, to: state },
      { kind: 'drop', actor, from: state, to: arrived },
    ])
  pending.preflightApply()
  actor.base.flags.remove('Inventory')
  actor.base.location.set(131, 258)
  pending.apply()
  assert.deepEqual(order.read(handle).find, { mapId: f.map.id, sector: [2, 4] })
  assert.equal(
    order.queryLoaded(tile(f), 1 << 14, 0).some((h: any) => key(h) === key(handle)),
    true,
  )
  pending.preflightRollback()
  pending.rollback()
  actor.base.location.set(195, 258)
  actor.base.flags.add('Inventory')
  assert.deepEqual(order.snapshot(), before)
})

test('lifecycle facts must continue the accepted flags parent offset and type at every prefix', async t => {
  const { f, actor, order, spatial, state } = await heldFixture()
  t.after(() => f.close())
  const before = order.snapshot()
  assert.throws(
    () =>
      spatial.prepare([
        {
          kind: 'facts',
          actor,
          from: { ...state, facts: { ...state.facts, baseFlags: state.facts.baseFlags | 2 } },
          to: state,
        },
      ]),
    /captured prefix facts/,
  )
  const next = { ...state, parent: 'owned:new-parent' }
  assert.throws(
    () =>
      spatial.prepare([
        { kind: 'facts', actor, from: state, to: next },
        { kind: 'facts', actor, from: state, to: state },
      ]),
    /captured prefix facts or parent/,
  )
  assert.throws(
    () =>
      spatial.prepare([
        {
          kind: 'facts',
          actor,
          from: state,
          to: { ...state, offset: [1, 0], facts: { ...state.facts, screenOffset: [1, 0] } },
        },
      ]),
    /metadata cannot move/,
  )
  assert.throws(
    () =>
      spatial.prepare([
        {
          kind: 'find-attach',
          actor,
          from: state,
          to: { ...state, facts: { ...state.facts, baseFlags: state.facts.baseFlags | 2 } },
        },
      ]),
    /unchanged state/,
  )
  assert.deepEqual(order.snapshot(), before)
})

test('a post-lifecycle fault rolls back source arrays before the real birth metadata and allocations', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = services(f),
    before = order.snapshot(),
    registry = f.manager.entities
  installBirths(f, spatial, rows => rows, true)
  const born = f.createBirth()
  assert.throws(() => born.tx.commit(), /owned post-lifecycle fault/)
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(order.snapshot(), before)
  assert.equal(f.references.handleFor(born.entity), null)
})
