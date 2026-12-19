// SPDX-License-Identifier: GPL-3.0-or-later
// Real Manager allocations and minted provenance. Saved handles alone are data,
// never a replacement for the current allocation/activation capabilities.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const native =
  require('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const historyFixtureSource =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const TYPE_NAMES = [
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
const CONTENT = 'a'.repeat(64)
let api: any
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityRuntimeReferences';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalRuntimeReferences'; export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalGroundReferences';
    export * from './server/authority/OriginalGroundSources'; export {default as Manager} from './shared/entity/Manager'; export * from './shared/entity/Manager'; export {default as GameMap} from './shared/map/GameMap';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * from './server/authority/OriginalPositionNotifications'; export * from './server/authority/AuthorityWorldCommit';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-live-runtime-references.ts',
      loader: 'ts',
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
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex')
const sameHandle = (a: any, b: any) => a?.low === b?.low && a?.high === b?.high
// New tests below retain full registration proofs; this helper prepares a real
// exact empty registration so selected readers can exercise both Map modes.
function selectedCandidate(f: any, unchanged = true) {
  const registration = unchanged ? f.manager.prepareUnchangedEntityRegistration() : f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    universe = api.captureAuthorityReferenceUniverse({ initial: f.initial, registration }),
    candidate = f.references.prepareUniverse(registry, universe, registration)
  return {
    registration,
    registry,
    candidate,
    read: (actor = f.player, phase = 'before', expected = registration) =>
      api.readAuthorityRuntimeReferenceCandidateSelectedMember(
        candidate.allocations,
        f.references,
        f.manager,
        registry,
        actor,
        phase,
        expected,
      ),
  }
}
async function fixture(
  names = TYPE_NAMES,
  worldNamespace = '1'.repeat(32),
  numericMap = true,
  realMaps = false,
  fixedInitialStructure = false,
) {
  const documents = new Map(
    names.map((type, index) => [
      String(1000 + index),
      { Base: { type, prototype: 1000 + index, location: [10 + index, 20 + index], offset: [0, 0], flags: [] } },
    ]),
  )
  if (!names.includes('Pc'))
    documents.set('16086', { Base: { type: 'Pc', prototype: 16086, location: [5, 6], offset: [0, 0], flags: [] } })
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const world = realMaps ? { events, entityManager: manager, gameEngine: manager.gameEngine } : { events },
    a: any = realMaps ? new api.GameMap(world, 'A') : { id: 'A', entityManager: manager, world, engine: { events } },
    b: any = realMaps ? new api.GameMap(world, 'B') : { id: 'B', entityManager: manager, world, engine: { events } },
    maps = new Map([
      ['A', a],
      ['B', b],
    ])
  const scope = api.bindAuthorityWorld(maps, a),
    entities: any[] = []
  for (const [index, [id, document]] of [...documents].entries()) {
    const entity = await manager.newEntity(document.Base.type === 'Pc' ? '0' : `owned:${index}`, {
      Base: { prototype: Number(id) },
    })
    entity.sourcePath = `owned/${document.Base.type}/${id}.json`
    entity.map = index % 2 ? a : b
    entities.push(entity)
  }
  const player = entities.find(e => e.base.type === 'Pc'),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: entities.filter(e => e !== player),
      contentIdentity: CONTENT,
      fixedInitialStructure,
    })
  const mint = () => api.captureAuthorityReferenceUniverse({ initial }),
    universe = mint(),
    references = new api.References({
      manager,
      maps,
      universe,
      namespace: worldNamespace,
      contentIdentity: CONTENT,
      ...(numericMap
        ? { currentMap: () => ({ mapId: scope.activeMap.id, nativeMapId: scope.activeMap === a ? 1 : 2 }) }
        : {}),
    })
  return {
    documents,
    manager,
    a,
    b,
    maps,
    scope,
    entities,
    player,
    initial,
    mint,
    universe,
    references,
    byType: (type: string) => entities.find(e => e.base.type === type),
    close() {
      references.dispose()
      initial.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    },
  }
}
function rowFor(f: any, e: any) {
  const h = f.references.handleFor(e)
  assert.ok(h)
  return f.references.snapshot().rows.find((row: any) => sameHandle(row.handle, h))
}

async function sourceHistoryFixture(worldNamespace = '5'.repeat(32), twoMaps = false, admitHistory = true) {
  const source = await historyFixtureSource.createOriginalSourceHistoryFixture(api),
    pc = { Base: { type: 'Pc', prototype: 900001, location: [131, 257], offset: [0, 0], flags: [] } }
  source.files.set('ownedPc.json', Buffer.from(JSON.stringify(pc)))
  await source.manager.loadPrototype('900001', 'ownedPc.json')
  const player = await source.manager.newEntity('0', { Base: { prototype: 900001 } })
  player.sourcePath = 'ownedPc.json'
  player.map = source.map
  if (twoMaps)
    source.maps.set('History annex', {
      id: 'History annex',
      entityManager: source.manager,
      world: source.map.world,
      engine: source.map.engine,
    })
  api.bindAuthorityWorld(source.maps, source.map)
  const history = api.captureOriginalSourceHistory(source.sources, source.initialRows, source.manager),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: source.manager,
      maps: source.maps,
      player,
      modernInitial: [],
      contentIdentity: CONTENT,
      sourceRows: source.initialRows,
    }),
    nativeMap = { map: source.map, calls: 0, failAt: 0 },
    mint = () => api.captureAuthorityReferenceUniverse({ initial }),
    references = new api.References({
      manager: source.manager,
      maps: source.maps,
      universe: mint(),
      initialRows: source.initialRows,
      ...(admitHistory ? { sourceHistory: history } : {}),
      contentIdentity: CONTENT,
      namespace: worldNamespace,
      currentMap: () => {
        nativeMap.calls++
        if (nativeMap.calls === nativeMap.failAt) throw Error('owned candidate map fault')
        return { mapId: nativeMap.map.id, nativeMapId: nativeMap.map === source.map ? 1 : 2 }
      },
    })
  const result = {
    ...source,
    player,
    history,
    authorityInitial: initial,
    mint,
    references,
    nativeMap,
    close() {
      references.dispose()
      initial.dispose()
      history.dispose()
      source.close()
      source.files.clear()
      source.entries.length = 0
      source.entities.length = 0
      for (const key of Reflect.ownKeys(source)) Reflect.deleteProperty(source, key)
      for (const key of Reflect.ownKeys(result)) Reflect.deleteProperty(result, key)
    },
  }
  return result
}

function spatial(f: any) {
  const population = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    view = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, population)
  return {
    population,
    view,
    snapshot: api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, view, f.manager, f.maps),
  }
}
function memberOf(value: any, type: string) {
  const member = value.rows.find((entry: any) => entry.row.type === type && entry.actor !== null)
  assert.ok(member, 'real allocated member')
  return member
}

test('spatial allocation stamps follow real private retirement and pooled reuse, not restored public IDs', async t => {
  const f = await fixture(['Pc', 'Generic']),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const actor = f.byType('Generic'),
    id = actor.id,
    prototype = actor.base.prototype,
    stamp = api.captureManagerSpatialAllocation(f.manager, actor),
    source = spatial(f),
    member = memberOf(source.snapshot, 'Generic')
  api.assertManagerSpatialAllocation(f.manager, stamp, actor)
  assert.throws(
    () => api.assertManagerSpatialAllocation(f.manager, { ...stamp }, actor),
    /foreign, retired or replaced/,
  )
  assert.throws(() => api.assertManagerSpatialAllocation(other.manager, stamp, actor), /foreign, retired or replaced/)
  assert.throws(
    () => api.captureManagerSpatialAllocation(f.manager, { id, manager: f.manager }),
    /genuine private lifetime/,
  )
  f.manager.removeEntity(actor)
  f.manager.entities.set(id, actor)
  try {
    assert.throws(() => api.assertManagerSpatialAllocation(f.manager, stamp, actor), /foreign, retired or replaced/)
    assert.throws(
      () =>
        api.readAuthorityRuntimeReferenceSpatialMember(f.references, source.view, f.manager, f.maps, member.row.handle),
      /foreign, retired or replaced/,
    )
    assert.equal(
      api.readAuthorityRuntimeReferenceSpatialMember(
        f.references,
        source.view,
        f.manager,
        f.maps,
        memberOf(source.snapshot, 'Pc').row.handle,
      )?.row.type,
      'Pc',
      'unrelated private allocation remains readable',
    )
  } finally {
    f.manager.entities.delete(id)
  }
  const replacement = await f.manager.newEntity(id, { Base: { prototype } })
  replacement.sourcePath = 'replacement/Generic.json'
  replacement.map = f.a
  assert.equal(replacement === actor, true, 'genuine Entity pool reuse')
  assert.throws(() => api.assertManagerSpatialAllocation(f.manager, stamp, replacement), /foreign, retired or replaced/)
  const fresh = api.captureManagerSpatialAllocation(f.manager, replacement)
  api.assertManagerSpatialAllocation(f.manager, fresh, replacement)
  api.disposeManagerSpatialAllocation(f.manager, fresh)
  api.disposeManagerSpatialAllocation(f.manager, fresh)
  assert.throws(() => api.assertManagerSpatialAllocation(f.manager, fresh, replacement), /foreign, retired or replaced/)
})

test('spatial views bind the actual owner tuple and exact genuine Population and expose allocation-only rows', async t => {
  const f = await fixture(['Pc', 'Scenery']),
    other = await fixture(['Pc'])
  t.after(() => f.close())
  t.after(() => other.close())
  const s = spatial(f),
    second = api.captureAuthorityRuntimeReferencePlanningPopulation(f.references),
    member = memberOf(s.snapshot, 'Scenery')
  assert.equal(
    Object.isFrozen(s.snapshot) &&
      Object.isFrozen(s.snapshot.rows) &&
      Object.isFrozen(member) &&
      Object.isFrozen(member.row) &&
      Object.isFrozen(member.row.handle),
    true,
  )
  assert.equal(member.actor.deref() === f.byType('Scenery'), true)
  assert.deepEqual(
    Object.keys(member.row).sort(),
    [
      'key',
      'memberKey',
      'originKind',
      'originKey',
      'sourceRowKey',
      'mapId',
      'type',
      'typeId',
      'prototypeId',
      'active',
      'incarnation',
      'handle',
      'rawObjectId',
    ].sort(),
  )
  assert.equal(s.snapshot.allocationRevision === f.references.allocationRevision(), true)
  api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps, s.population)
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps, second),
    /owner tuple changed/,
  )
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, other.manager, f.maps),
    /owner tuple changed/,
  )
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, new Map(f.maps)),
    /owner tuple changed/,
  )
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(other.references, s.view, other.manager, other.maps),
    /foreign or disposed/,
  )
  assert.throws(
    () => api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, { ...s.population }),
    /parent population is foreign/,
  )
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, { ...s.view }, f.manager, f.maps),
    /foreign or disposed/,
  )
  let reads = 0
  assert.throws(
    () =>
      api.assertAuthorityRuntimeReferenceSpatialView(
        f.references,
        {
          get profile() {
            reads++
            return s.view.profile
          },
        },
        f.manager,
        f.maps,
      ),
    /foreign or disposed/,
  )
  assert.throws(
    () =>
      api.readAuthorityRuntimeReferenceSpatialMember(f.references, s.view, f.manager, f.maps, {
        get low() {
          reads++
          return member.row.handle.low
        },
        high: member.row.handle.high,
      }),
    /own DATA words/,
  )
  assert.equal(reads, 0, 'forged input accessors never execute')
  assert.equal(
    api.readAuthorityRuntimeReferenceSpatialMember(f.references, s.view, f.manager, f.maps, { low: 0, high: 0 }),
    null,
  )
})

test('spatial reads retain the admitted snapshot while public projection damage remains a full-boundary refusal', async t => {
  const f = await fixture(['Pc', 'Scenery'])
  t.after(() => f.close())
  const s = spatial(f),
    actor = f.byType('Scenery'),
    member = memberOf(s.snapshot, 'Scenery'),
    id = Object.getOwnPropertyDescriptor(actor, 'id')!,
    registry = Object.getOwnPropertyDescriptor(f.manager, 'entities')!
  let registryReads = 0
  try {
    Object.defineProperty(actor, 'id', { ...id, value: id.value + ':projection-damage' })
    Object.defineProperty(f.manager, 'entities', {
      configurable: true,
      enumerable: registry.enumerable,
      get() {
        registryReads++
        throw Error('public registry projection provider invoked')
      },
    })
    api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps)
    assert.equal(
      api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, s.view, f.manager, f.maps) === s.snapshot,
      true,
    )
    assert.equal(
      api.readAuthorityRuntimeReferenceSpatialMember(f.references, s.view, f.manager, f.maps, member.row.handle) ===
        member,
      true,
    )
    assert.equal(member.row.key, memberOf(s.snapshot, 'Scenery').row.key)
    assert.equal(registryReads, 0, 'private selected read never consults public registry projection')
    assert.throws(
      () => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, s.population),
      /Raw planning DATA:/,
    )
    assert.equal(registryReads, 0, 'full raw boundary refuses the descriptor without invoking it')
  } finally {
    Object.defineProperty(f.manager, 'entities', registry)
    Object.defineProperty(actor, 'id', id)
  }
  api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, s.population)
  assert.equal(
    api.readAuthorityRuntimeReferenceSpatialMember(f.references, s.view, f.manager, f.maps, member.row.handle) ===
      member,
    true,
  )
})

test('actual Reference registry apply and rollback never revive a view and genuine rewind mints a new generation', async t => {
  const f = await fixture(['Pc', 'Scenery'])
  t.after(() => f.close())
  const s = spatial(f),
    registration = f.manager.prepareUnchangedEntityRegistration(),
    universe = api.captureAuthorityReferenceUniverse({ initial: f.initial, registration }),
    prepared = f.references.prepareUniverse(registration.entityRegistry, universe, registration),
    rewind = api.prepareAuthorityRuntimeReferencePlanningRewind(f.references, s.population, prepared)
  prepared.preflightApply()
  api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps)
  assert.throws(
    () => api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, s.population),
    /quiescent manager.maps tuple/,
  )
  registration.apply()
  prepared.apply()
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps),
    /parent population is foreign, disposed or superseded/,
  )
  prepared.preflightRollback()
  prepared.rollback()
  registration.rollback()
  prepared.discard()
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps),
    /parent population is foreign, disposed or superseded/,
  )
  const next = api.rebaseAuthorityRuntimeReferencePlanningAfterRewind(f.references, rewind),
    view = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, next),
    snapshot = api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, view, f.manager, f.maps)
  assert.equal(snapshot.generation, s.snapshot.generation + 2, 'one real apply plus one real rollback')
  assert.equal(
    snapshot.allocationRevision === s.snapshot.allocationRevision,
    true,
    'restored State allocation identity with monotonic view generation',
  )
  assert.deepEqual(
    snapshot.rows.map((m: any) => [m.row.key, m.row.handle.low, m.row.handle.high, m.row.incarnation]),
    s.snapshot.rows.map((m: any) => [m.row.key, m.row.handle.low, m.row.handle.high, m.row.incarnation]),
  )
  api.assertAuthorityRuntimeReferenceSpatialView(f.references, view, f.manager, f.maps, next)
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps),
    /parent population is foreign, disposed or superseded/,
  )
  api.disposeAuthorityRuntimeReferencePlanningRewind(f.references, rewind)
})

test('genuine Source lazy current-ID cache writes preserve allocation snapshots while generic parent epoch expires', async t => {
  const f = await sourceHistoryFixture()
  t.after(() => f.close())
  const s = spatial(f),
    member = memberOf(s.snapshot, 'Scenery'),
    handle = member.row.handle,
    before = f.references.objectState(handle),
    cacheCount = f.references.snapshot().cacheInsertions.length
  assert.equal(before.currentObjectId.slice(0, 4), '0000', 'actual retained NULL static current ID')
  const current = Buffer.from(f.references.currentObjectId(handle)).toString('hex'),
    after = f.references.objectState(handle)
  assert.equal(current.slice(0, 4), '0300')
  assert.equal(after.modified, 1)
  assert.equal(f.references.snapshot().cacheInsertions.length, cacheCount + 1)
  assert.throws(
    () => api.assertAuthorityRuntimeReferencePlanningPopulation(f.references, s.population),
    /foreign, expired or changed planning population/,
  )
  api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps, s.population)
  assert.equal(
    api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, s.view, f.manager, f.maps) === s.snapshot,
    true,
  )
  assert.equal(
    api.readAuthorityRuntimeReferenceSpatialMember(f.references, s.view, f.manager, f.maps, handle) === member,
    true,
  )
  assert.equal(Object.hasOwn(member.row, 'currentObjectId'), false)
  assert.equal(Object.hasOwn(member.row, 'modified'), false)
  const second = api.captureAuthorityRuntimeReferenceSpatialView(f.references, f.manager, f.maps, s.population)
  assert.equal(
    api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, second, f.manager, f.maps).generation,
    s.snapshot.generation,
  )
})

test('parent Population revokes borrowed views before actual child cleanup reentry and disposal is idempotent', async t => {
  const f = await fixture(['Pc', 'Scenery'])
  t.after(() => f.close())
  const s = spatial(f),
    nativeCall = Function.prototype.call,
    nativeApply = Reflect.apply,
    nativeWeakGet = WeakMap.prototype.get
  let entered = 0,
    rejected = 0
  try {
    Function.prototype.call = function (this: Function, thisArg: unknown, ...args: unknown[]) {
      if (this === nativeWeakGet && (args[0] as any)?.profile === 'authority-reference-universe-planning-stamp-v1') {
        entered++
        try {
          api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps)
        } catch (error) {
          if ((error as Error).message.includes('parent population is foreign, disposed or superseded')) rejected++
        }
      }
      return nativeApply(nativeCall, this, [thisArg, ...args])
    } as typeof Function.prototype.call
    api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, s.population)
  } finally {
    Function.prototype.call = nativeCall
  }
  assert.ok(entered > 0, 'real Universe child cleanup window reached')
  assert.equal(rejected, entered, 'borrowed view already revoked while parent record still exists')
  assert.throws(
    () => api.assertAuthorityRuntimeReferenceSpatialView(f.references, s.view, f.manager, f.maps),
    /parent population is foreign, disposed or superseded/,
  )
  api.disposeAuthorityRuntimeReferenceSpatialView(f.references, s.view)
  api.disposeAuthorityRuntimeReferenceSpatialView(f.references, s.view)
  const fresh = spatial(f)
  f.references.dispose()
  assert.throws(
    () => api.readAuthorityRuntimeReferenceSpatialSnapshot(f.references, fresh.view, f.manager, f.maps),
    /foreign or disposed/,
  )
  api.disposeAuthorityRuntimeReferenceSpatialView(f.references, fresh.view)
  api.disposeAuthorityRuntimeReferencePlanningPopulation(f.references, fresh.population)
})

async function releasedSpatialFixture() {
  const f = await fixture(['Pc', 'Scenery']),
    s = spatial(f),
    weak = [new WeakRef(f.references), new WeakRef(f.manager), new WeakRef(f.byType('Scenery'))]
  f.close()
  return { view: s.view, snapshot: s.snapshot, weak }
}
test('retained spatial DTOs and tokens do not retain disposed owners or actor graphs', async t => {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  if (!gc) {
    t.skip('requires --expose-gc')
    return
  }
  const retained = await releasedSpatialFixture()
  for (let attempt = 0; attempt < 80; attempt++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc()
    if (retained.weak.every(value => value.deref() === undefined)) break
  }
  assert.equal(
    retained.weak.every(value => value.deref() === undefined),
    true,
    'disposed owner/Manager/actor collected despite retained view and snapshot',
  )
  assert.equal(Object.isFrozen(retained.snapshot.rows), true)
  assert.equal(retained.view.profile, 'authority-runtime-reference-spatial-view-v1')
})
export type {}
