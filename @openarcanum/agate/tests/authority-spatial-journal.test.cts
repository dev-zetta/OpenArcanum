// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine raw SEC admission, Manager leases, reference candidates and births.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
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
    export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement';
    export {readAuthorityPartyPlacementGroundStep} from './server/authority/AuthorityPartyPlacementPhysical';
    export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {objectLightOperations} from './server/authority/AuthorityObjectLightOperations';
    export {default as References,prepareAuthorityRuntimeReferenceRegistrationUniverse,withAuthorityRuntimeReferenceRegistrationUniverse} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {captureAuthorityRosterVersion} from './server/authority/AuthorityRosterVersion';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-spatial-journal.ts',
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
const fixture = (settings: any = {}, types: string[] = [], locations: Record<string, [number, number]> = {}) =>
  fixtures.createAuthoritySourceGroundWorld(api, settings, types, locations)
const point = (actor: any) => [actor.base.location.x, actor.base.location.y]
const tile = (f: any, location = [131, 258]) => ({ mapId: f.map.id, location })
const key = (handle: any) => `${handle.low}:${handle.high}`
function move(
  actor: any,
  location: number[],
  offset = [actor.base.offset.x, actor.base.offset.y],
  origin = point(actor),
  oldOffset = [actor.base.offset.x, actor.base.offset.y],
) {
  return {
    actor,
    from: { map: actor.map, location: origin, offset: oldOffset },
    to: { map: actor.map, location, offset },
    reason: 'original-frame',
  }
}
function service(f: any, change = {}) {
  const order = f.boot(change),
    spatial = new api.Spatial({ manager: f.manager, maps: f.maps, references: f.references, order })
  return { order, spatial }
}
function attachBirths(f: any, spatial: any, after?: (value: any) => void) {
  f.setReferenceFinalizer((value: any) => {
    const { reference, context, draft } = value,
      links = spatial.prepareItems(f.ownership.itemSpatialPlan(draft), {
        allocations: reference.allocations,
        registry: context.entityRegistry,
      })
    after?.({ ...value, links })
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

test('explicit equal-pose movement reinserts behind equal keys and rollback restores exact arrays', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const neighbor = f.modern.find((actor: any) => actor.base.type === 'Npc')
  let observe = false,
    neighborReads = 0
  const { order, spatial } = service(f, {
    sourceOffset: (actor: any) => {
      if (observe && actor === neighbor) neighborReads++
      return null
    },
  })
  const before = order.snapshot(),
    mask = (1 << 15) | (1 << 16),
    old = order.queryLoaded(tile(f), mask, 0).map(key),
    actor = f.player
  observe = true
  const pending = spatial.prepareMoves([move(actor, point(actor))])
  observe = false
  assert.equal(neighborReads, 1, 'the splice consumes the destination facts from its before-state audit')
  neighbor.base.offset.set(0, 1)
  try {
    assert.throws(() => pending.preflightApply(), /unjournaled screen offset mutation/)
  } finally {
    neighbor.base.offset.set(0, 0)
  }
  pending.preflightApply()
  pending.apply()
  assert.deepEqual(order.queryLoaded(tile(f), mask, 0).map(key), [old[1], old[0]])
  pending.preflightRollback()
  pending.rollback()
  assert.deepEqual(order.snapshot(), before)
  assert.throws(() => pending.apply(), /retired/)
})

test('brain-owned offset-only frames apply after the authoritative reader and undo before it', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let offset = [0, 0]
  const { order, spatial } = service(f, { sourceOffset: (actor: any) => (actor === f.player ? offset : null) }),
    pending = spatial.prepareMoves([move(f.player, point(f.player), [5, -3])])
  pending.preflightApply()
  offset = [5, -3]
  pending.apply()
  assert.deepEqual(order.read(f.references.handleFor(f.player)).facts.screenOffset, [5, -3])
  pending.preflightRollback()
  pending.rollback()
  offset = [0, 0]
  assert.deepEqual(order.read(f.references.handleFor(f.player)).facts.screenOffset, [0, 0])
})

test('versioned Walk tile crossing rechecks both affected buckets and rewinds their links', async t => {
  const destination: [number, number] = [132, 258]
  const f = await fixture({ ownedRegistry: true }, ['Npc'], { Npc: destination })
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    player = f.player,
    npc = f.modern.find((actor: any) => actor !== player),
    origin = point(player)
  const roster = api.captureAuthorityRosterVersion(f.manager)
  assert.ok(roster)
  const pending = spatial.prepareWalkTile(move(player, destination), roster)
  pending.preflightApply()
  player.base.location.set(...destination)
  npc.base.offset.set(1, 0)
  assert.throws(pending.apply, /unjournaled screen offset mutation/)
  npc.base.offset.set(0, 0)
  pending.apply()
  assert.deepEqual(order.read(f.references.handleFor(player)).pose.location, destination)
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('single-move audits recheck the allocation after a callback-backed pose read', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    movement = move(f.player, [132, 258])
  const neighbor = f.modern.find((actor: any) => actor.base.type === 'Npc'),
    location = neighbor.base.location,
    x = Object.getOwnPropertyDescriptor(location, 'x')!,
    visual = neighbor.visual
  let reads = 0
  Object.defineProperty(location, 'x', {
    configurable: x.configurable,
    enumerable: x.enumerable,
    get() {
      reads++
      neighbor.visual = Object.create(visual)
      return x.value
    },
  })
  try {
    assert.throws(() => spatial.prepareMoves([movement]), /allocation or component (identity|binding)/)
  } finally {
    Object.defineProperty(location, 'x', x)
    neighbor.visual = visual
  }
  assert.ok(reads > 0)
  const retry = spatial.prepareMoves([movement])
  retry.preflightApply()
  retry.discard()
  assert.deepEqual(order.snapshot(), before)
})

test('a player step reviews unrelated actors at preflight and freshly again at apply', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor.base.type === 'Npc')
  const origin = point(player),
    destination = [132, 258]
  let reads = 0
  const { order, spatial } = service(f, {
    sourceOffset: (actor: any) => {
      if (actor === neighbor) reads++
      return null
    },
  })
  const before = order.snapshot(),
    handle = f.references.handleFor(player)
  reads = 0
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  assert.equal(reads, 0, 'preparation does not read the actor outside the destination bucket')
  assert.throws(() => order.assertPreparedRouteRead(pending, order.queryRevision()), /genuine prepared Ground/)
  assert.throws(pending.apply, /requires Ground preflight/)
  pending.preflightApply()
  assert.equal(reads, 1, 'preflight reviews the untouched actor once')

  neighbor.base.offset.set(0, 1)
  try {
    assert.throws(pending.preflightApply, /unjournaled screen offset mutation/)
    assert.throws(pending.apply, /requires Ground preflight/)
  } finally {
    neighbor.base.offset.set(0, 0)
  }

  pending.preflightApply()
  player.base.location.set(...destination)
  neighbor.base.offset.set(0, 1)
  try {
    assert.throws(pending.apply, /unjournaled screen offset mutation/)
  } finally {
    neighbor.base.offset.set(0, 0)
  }
  pending.apply()
  assert.deepEqual(order.read(handle).pose.location, destination)
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('a player step still splices behind equal ordering keys from its destination bucket', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor.base.type === 'Npc')
  let reads = 0
  const { order, spatial } = service(f, {
    sourceOffset: (actor: any) => {
      if (actor === neighbor) reads++
      return null
    },
  })
  const mask = (1 << 15) | (1 << 16),
    expected = order.queryLoaded(tile(f), mask, 0).map(key)
  reads = 0
  const pending = spatial.preparePlayerStep({ ...move(player, point(player)), reason: 'pc-step' })
  assert.equal(reads, 1, 'the destination actor supplies its current splice facts')
  pending.preflightApply()
  pending.apply()
  pending.publish()
  assert.deepEqual(order.queryLoaded(tile(f), mask, 0).map(key), [expected[1], expected[0]])
})

test('a retained player apply checks each actor binding once for a sealed roster', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player)
  const handle = f.references.handleFor(player),
    destination = [132, 258]
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  pending.preflightApply()
  player.base.location.set(...destination)

  const prototypes = f.manager.prototypes,
    get = prototypes.get,
    prototypeId = String(neighbor.base.prototype)
  let reads = 0
  prototypes.get = function (id: string) {
    if (id === prototypeId) reads++
    return Reflect.apply(get, this, [id])
  }
  f.references.reviewRetainedGroundPopulation = () => {
    throw new Error('replacement combined reader')
  }
  try {
    pending.apply()
  } finally {
    Reflect.deleteProperty(prototypes, 'get')
    Reflect.deleteProperty(f.references, 'reviewRetainedGroundPopulation')
  }
  // The installed Binding and its Universe member each resolve the prototype.
  assert.equal(reads, 2, 'apply does not run a separate initial member review')
  pending.publish()
  assert.deepEqual(order.read(handle).pose.location, destination)
})

test('a combined Ground population review requires coverage and closes its reader', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const handle = f.references.handleFor(f.player)
  let escaped: (() => unknown) | undefined
  assert.throws(
    () =>
      f.references.reviewRetainedGroundPopulation((read: (value: unknown) => unknown) => {
        escaped = () => read(handle)
        read(handle)
        read(handle)
      }),
    /complete actor population/,
  )
  assert.ok(escaped)
  assert.throws(escaped, /review is closed/)
  f.references.assertCurrentAllocationPopulation()
})

test('a retained player apply catches a component replacement in the Universe lookup', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot()
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player),
    visual = neighbor.visual
  const origin = point(player),
    destination = [132, 258]
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  pending.preflightApply()
  player.base.location.set(...destination)

  const prototypes = f.manager.prototypes,
    get = prototypes.get,
    prototypeId = String(neighbor.base.prototype)
  let reads = 0
  prototypes.get = function (id: string) {
    if (id === prototypeId && ++reads === 2) neighbor.visual = Object.create(visual)
    return Reflect.apply(get, this, [id])
  }
  try {
    assert.throws(pending.apply, /allocation or component binding changed/)
    assert.equal(reads, 2)
  } finally {
    Reflect.deleteProperty(prototypes, 'get')
    neighbor.visual = visual
  }
  pending.apply()
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('a retained player apply rejects a new registry installed during the Universe lookup', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot()
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player)
  const origin = point(player),
    destination = [132, 258]
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  pending.preflightApply()
  player.base.location.set(...destination)

  const registry = f.manager.entities,
    registration = f.manager.prepareStagedEntities([])
  const prototypes = f.manager.prototypes,
    get = prototypes.get,
    prototypeId = String(neighbor.base.prototype)
  let reads = 0
  prototypes.get = function (id: string) {
    if (id === prototypeId && ++reads === 2) registration.apply()
    return Reflect.apply(get, this, [id])
  }
  try {
    assert.throws(pending.apply, /superseded|population universe/)
    assert.equal(f.manager.entities === registration.entityRegistry, true)
  } finally {
    Reflect.deleteProperty(prototypes, 'get')
    registration.rollback()
  }
  assert.equal(f.manager.entities === registry, true)
  pending.apply()
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('a retained player apply refuses actor drift introduced during its Ground audit', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player),
    visual = neighbor.visual
  let changeNeighbor = false
  const { order, spatial } = service(f, {
    sourceOffset: (actor: any) => {
      if (changeNeighbor && actor === player) neighbor.visual = Object.create(visual)
      return null
    },
  })
  const origin = point(player),
    before = order.snapshot(),
    destination = [132, 258]
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  pending.preflightApply()
  player.base.location.set(...destination)
  changeNeighbor = true
  try {
    assert.throws(pending.apply, /allocation or component (identity|binding)/)
  } finally {
    changeNeighbor = false
    neighbor.visual = visual
  }
  pending.apply()
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('a retained player apply honors a custom Ground lease that changes during placement', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player)
  const capture = f.manager.captureEntityAllocation.bind(f.manager)
  let current = true,
    reads = 0
  f.manager.captureEntityAllocation = (actor: any) => {
    const lease = capture(actor)
    return actor === neighbor
      ? {
          isCurrent() {
            reads++
            return current && lease.isCurrent()
          },
        }
      : lease
  }
  const { order, spatial } = service(f),
    before = order.snapshot()
  const origin = point(player),
    destination = [132, 258]
  const pending = spatial.preparePlayerStep({ ...move(player, destination), reason: 'pc-step' })
  pending.preflightApply()
  player.base.location.set(...destination)
  reads = 0
  current = false
  try {
    assert.throws(pending.apply, /linked allocation expired/)
    assert.equal(reads, 1)
  } finally {
    current = true
  }
  pending.apply()
  pending.preflightRollback()
  pending.rollback()
  player.base.location.set(...origin)
  assert.deepEqual(order.snapshot(), before)
})

test('the actual player placement defers unrelated binding checks and rolls back when a placement callback changes one', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const player = f.player,
    neighbor = f.modern.find((actor: any) => actor !== player),
    visual = neighbor.visual
  const origin = point(player),
    destination = [132, 258]
  const sourceTile = { type: 'floor', Pc: { [player.id]: player } },
    targetTile = { type: 'floor' }
  const sector = { entities: new Map([[player.id, player]]) }
  let changeNeighbor = false,
    reads = 0
  f.map.getTile = (x: number, y: number) => {
    if (changeNeighbor) neighbor.visual = Object.create(visual)
    if (y === origin[1]) return x === origin[0] ? sourceTile : x === destination[0] ? targetTile : undefined
  }
  f.map.getSectorFromLocation = () => sector
  const { order, spatial } = service(f, {
    sourceOffset: (actor: any) => {
      if (actor === neighbor) reads++
      return null
    },
  })
  const before = order.snapshot(),
    occupancy = sourceTile.Pc
  const placement = api.preparePartyPlacement(
    [{ entity: player, destination: f.map, position: destination }],
    'distinct',
    undefined,
    'player-step',
  )
  assert.equal(api.readAuthorityPartyPlacementGroundStep(placement)?.phase, 'prepared')
  assert.equal(api.readAuthorityPartyPlacementGroundStep({ ...placement }), null)
  const pending = spatial.preparePlayerStep({ ...placement.movementOperations[0], reason: 'pc-step' }, placement)
  const links = api.prepareAuthorityWorldCommit([pending])
  reads = 0
  links.preflightApply()
  assert.equal(reads, 0, 'the preflight does not run a second roster scan')
  changeNeighbor = true
  try {
    placement.apply()
  } finally {
    changeNeighbor = false
  }
  assert.deepEqual(point(player), destination)
  try {
    assert.throws(links.apply, /allocation or component (identity|binding)/)
    links.rollback()
    placement.rollback()
    assert.equal(neighbor.visual === visual, false)
  } finally {
    neighbor.visual = visual
  }
  assert.deepEqual(point(player), origin)
  assert.equal(sourceTile.Pc === occupancy, true)
  assert.equal(Object.hasOwn(targetTile, 'Pc'), false)
  assert.deepEqual(order.snapshot(), before)
})

test('a late geometry callback cannot overwrite a changed physical player step target', async t => {
  const f = await fixture({ ownedRegistry: true })
  t.after(() => f.close())
  const player = f.player,
    origin = point(player),
    destination = [132, 258]
  const sourceTile = { type: 'floor', Pc: { [player.id]: player } },
    targetTile = { type: 'floor' }
  const sector = { entities: new Map([[player.id, player]]) }
  let changeLocation = false
  f.map.getTile = (x: number) => (x === origin[0] ? sourceTile : x === destination[0] ? targetTile : undefined)
  f.map.getSectorFromLocation = () => {
    if (changeLocation) player.base.location.x = origin[0] - 1
    return sector
  }
  const placement = api.preparePartyPlacement(
    [{ entity: player, destination: f.map, position: destination }],
    'distinct',
    undefined,
    'player-step',
  )
  assert.equal(api.readAuthorityPartyPlacementGroundStep(placement)?.phase, 'prepared')
  const occupancy = sourceTile.Pc
  changeLocation = true
  try {
    assert.throws(placement.apply, /write target changed during placement/)
  } finally {
    changeLocation = false
    player.base.location.x = origin[0]
  }
  assert.equal(sourceTile.Pc === occupancy, true)
  assert.equal(Object.hasOwn(targetTile, 'Pc'), false)
})

test('a placement with an unknown write proxy cannot shorten Ground preflight', async t => {
  const f = await fixture({ ownedRegistry: true })
  t.after(() => f.close())
  const player = f.player,
    origin = point(player),
    destination = [132, 258]
  const sourceTile = { type: 'floor', Pc: { [player.id]: player } },
    targetTile = new Proxy({ type: 'floor' }, {})
  const sector = { entities: new Map([[player.id, player]]) }
  f.map.getTile = (x: number) => (x === origin[0] ? sourceTile : x === destination[0] ? targetTile : undefined)
  f.map.getSectorFromLocation = () => sector
  const placement = api.preparePartyPlacement(
    [{ entity: player, destination: f.map, position: destination }],
    'distinct',
    undefined,
    'player-step',
  )
  assert.equal(api.readAuthorityPartyPlacementGroundStep(placement), null)
  placement.rollback()
  assert.deepEqual(point(player), origin)
})

test('cross-sector there-and-back retains both Find relocations despite unchanged final pose', async t => {
  const f = await fixture({ sectors: 2 }, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    sector = { mapId: f.map.id, sector: [2, 4] },
    other = { mapId: f.map.id, sector: [2, 5] },
    old = order.queryFind(sector).map(key),
    oldOther = order.queryFind(other).map(key),
    pc = key(f.references.handleFor(f.player)),
    pending = spatial.prepareMoves([move(f.player, [131, 322]), move(f.player, [131, 258], [0, 0], [131, 322])])
  pending.preflightApply()
  pending.apply()
  assert.deepEqual(order.queryFind(sector).map(key), [pc, ...old.filter((value: string) => value !== pc)])
  assert.deepEqual(point(f.player), [131, 258])
  assert.deepEqual(order.queryFind(other).map(key), oldOther)
  pending.preflightRollback()
  pending.rollback()
  assert.deepEqual(order.queryFind(sector).map(key), old)
})

test('missing same-sector loaded node rejects the operation before a physical write', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const rows = f.options.modernInsertions.map((row: any) => ({ ...row, loaded: null })),
    { order, spatial } = service(f, { modernInsertions: rows }),
    before = order.snapshot()
  assert.throws(() => spatial.prepareMoves([move(f.player, [132, 258])]), /missing its required existing node/)
  assert.deepEqual(point(f.player), [131, 258])
  assert.deepEqual(order.snapshot(), before)
})

test('cross-sector movement uses new insertion Inventory admission while same-sector F12C0 does not', async t => {
  const f = await fixture({ sectors: 2 })
  t.after(() => f.close())
  const { order, spatial } = service(f),
    actor = f.player
  actor.base.flags.add('Inventory')
  const within = spatial.prepareMoves([move(actor, [132, 258])])
  within.preflightApply()
  actor.base.location.set(132, 258)
  within.apply()
  within.publish()
  assert.equal(order.queryLoaded(tile(f, [132, 258]), 1 << 15, 0).length, 1)
  const crossing = spatial.prepareMoves([move(actor, [132, 322])])
  crossing.preflightApply()
  actor.base.location.set(132, 322)
  crossing.apply()
  crossing.publish()
  assert.deepEqual(order.queryLoaded(tile(f, [132, 322]), 1 << 15, 0), [])
  assert.equal(
    order
      .queryFind({ mapId: f.map.id, sector: [2, 5] })
      .some((handle: any) => key(handle) === key(f.references.handleFor(actor))),
    true,
  )
})

test('foreign actors maps stale offsets uncovered targets and Destroyed moves cannot mint links', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    actor = f.player
  const forged = { ...move(actor, [132, 258]), actor: { ...actor } }
  assert.throws(() => spatial.prepareMoves([forged]), /real actor allocation/)
  const foreign = move(actor, [132, 258])
  foreign.to.map = { ...f.map }
  assert.throws(() => spatial.prepareMoves([foreign]), /outside this world/)
  assert.throws(
    () => spatial.prepareMoves([move(actor, [132, 258], [0, 0], point(actor), [1, 0])]),
    /does not continue/,
  )
  assert.throws(() => spatial.prepareMoves([move(actor, [131, 322])]), /already-loaded source coverage/)
  actor.base.flags.add('Destroyed')
  assert.throws(() => spatial.prepareMoves([move(actor, [132, 258])]), /Destroyed movement/)
  actor.base.flags.remove('Destroyed')
  assert.deepEqual(order.snapshot(), before)
})

test('a missing physical install fails apply and its sealed journal remains safely discardable', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    pending = spatial.prepareMoves([move(f.player, [132, 258])])
  pending.preflightApply()
  assert.throws(() => pending.apply(), /unjournaled physical movement/)
  pending.rollback()
  assert.deepEqual(order.snapshot(), before)
})

test('genuine common birth transaction installs and reverses its explicit modern spatial admission', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot()
  attachBirths(f, spatial)
  const born = f.createBirth()
  born.tx.commit()
  const handle = f.references.handleFor(born.entity)
  assert.ok(handle)
  assert.equal(
    order.queryLoaded(tile(f), 0x7fe0, 0).some((value: any) => key(value) === key(handle)),
    true,
  )
  assert.equal(
    order.queryFind({ mapId: f.map.id, sector: [2, 4] }).some((value: any) => key(value) === key(handle)),
    true,
  )
  born.tx.rollback()
  assert.deepEqual(order.snapshot(), before)
  assert.equal(f.references.resolve(handle), null)
})

test('birth pickup held insertion drop and Destroy marking keep each prefix in one real draft', async t => {
  const f = await fixture({ births: true })
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    lifecycle = new api.AuthorityItemLifecycle({
      ownership: f.ownership,
      reviewItem: (actor: any) => f.births.reviewItem(actor),
      invokeHook: () => true,
    })
  let kinds: string[] = [],
    prefixFlags: number[] = [],
    loadedAt: readonly number[] | undefined
  attachBirths(f, spatial, ({ draft }: any) => {
    const rows = f.ownership.itemSpatialPlan(draft).operations
    kinds = rows.map((row: any) => row.kind)
    prefixFlags = rows.slice(0, 4).map((row: any) => row.to.facts.baseFlags)
    loadedAt = rows[2].loadedAt.location
  })
  const born = f.createBirth((draft: any, actor: any, id: string) => {
    f.ownership.stageItemPickup(id, '0', draft)
    f.ownership.stageItemInsertion(id, '0', 0, draft)
    const removal = f.ownership.stageForcedRemoval(id, '0', draft)
    f.ownership.finishDrop(id, removal, { mapId: f.map.id, location: [132, 258] }, draft)
    lifecycle.destroy(id, draft, { scriptId: 'owned:spatial-prefix', playerId: '0', triggererId: '0' })
  })
  assert.deepEqual(kinds, ['admit', 'find-attach', 'world-entry', 'facts', 'pickup', 'held-insert', 'drop', 'destroy'])
  assert.deepEqual(
    prefixFlags,
    [0x434, 0x434, 0x2434, 0x2434],
    'source flags precede Dynamic, and the owned birth SEC is dry',
  )
  assert.deepEqual(loadedAt, [131, 258])
  born.tx.commit()
  const handle = f.references.handleFor(born.entity)
  assert.equal(
    order.queryLoaded(tile(f, [132, 258]), 0x7fe0, 0).some((value: any) => key(value) === key(handle)),
    true,
    'high-level Destroy keeps the loaded allocation node',
  )
  assert.equal(
    order.queryLoaded(tile(f, [132, 258]), 0x7fe0, 3).some((value: any) => key(value) === key(handle)),
    false,
  )
  assert.deepEqual(point(born.entity), [132, 258])
  assert.equal(born.entity.base.flags.has('Destroyed'), true)
  born.tx.rollback()
  assert.deepEqual(order.snapshot(), before)
})

test('unavailable item plans and copied allocation candidate metadata confer no spatial authority', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot()
  assert.throws(
    () =>
      spatial.prepareItems(
        {
          nonce: {},
          operations: [],
          unavailable: [{ actor: f.player, kind: 'destroy', reason: 'missing original offset' }],
        },
        { allocations: {}, registry: f.manager.entities },
      ),
    /without exact native fields/,
  )
  assert.throws(
    () =>
      spatial.prepare([], {
        allocations: { profile: 'prepared-reference-allocations-v1', version: 1 },
        registry: f.manager.entities,
      }),
    /unminted/,
  )
  assert.deepEqual(order.snapshot(), before)
})

async function selectedJournalFixture(t: any, types: string[] = []) {
  const f = await fixture({}, types),
    { order, spatial } = service(f),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    review = <T,>(body: () => T): T => body(),
    universe = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initialWorld, registration }, review),
    reference = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
      f.references,
      registry,
      universe,
      registration,
      review,
    )
  t.after(() => {
    try {
      reference.discard()
    } finally {
      try {
        registration.rollback()
      } finally {
        universe.dispose()
        f.close()
      }
    }
  })
  return {
    f,
    order,
    spatial,
    registration,
    registry,
    reference,
    candidate: { allocations: reference.allocations, registry, selectedRegistration: registration },
    run<T>(body: () => T): T {
      return api.withAuthorityRuntimeReferenceRegistrationUniverse(f.references, reference, review, body)
    },
  }
}
test('genuine registered spatial selection reads each operation actor once in first occurrence order and keeps full Ground begin', async t => {
  const s = await selectedJournalFixture(t, ['Npc', 'Npc', 'Npc', 'Npc', 'Npc', 'Npc', 'Npc']),
    { f, order, spatial, registry } = s,
    actors = f.modern,
    before = order.snapshot(),
    originalBegin = order.begin,
    ownBegin = Object.getOwnPropertyDescriptor(order, 'begin'),
    ownGet = Object.getOwnPropertyDescriptor(registry, 'get'),
    nativeGet = Map.prototype.get,
    expected = actors.map((actor: any) => actor.id),
    seen: string[] = [],
    operations = [
      ...actors.map((actor: any) => ({ kind: 'move', movement: move(actor, point(actor)) })),
      { kind: 'move', movement: move(actors[0], point(actors[0])) },
    ]
  let groundBegins = 0,
    links: any,
    tupleGetters = 0,
    swapped = false
  const allocationDescriptor = Object.getOwnPropertyDescriptor(s.candidate, 'allocations')!,
    registryDescriptor = Object.getOwnPropertyDescriptor(s.candidate, 'registry')!
  const restoreGet = () => {
    if (ownGet) Object.defineProperty(registry, 'get', ownGet)
    else Reflect.deleteProperty(registry, 'get')
  }
  Object.defineProperty(registry, 'get', {
    configurable: true,
    value: function (id: string) {
      seen.push(id)
      if (!swapped) {
        swapped = true
        Object.defineProperty(s.candidate, 'allocations', {
          configurable: true,
          get() {
            tupleGetters++
            return allocationDescriptor.value
          },
        })
        Object.defineProperty(s.candidate, 'registry', {
          configurable: true,
          get() {
            tupleGetters++
            return registryDescriptor.value
          },
        })
      }
      return Reflect.apply(nativeGet, this, [id])
    },
  })
  Object.defineProperty(order, 'begin', {
    configurable: true,
    value: function (...args: unknown[]) {
      groundBegins++
      restoreGet()
      return Reflect.apply(originalBegin, this, args)
    },
  })
  try {
    s.run(() => {
      links = spatial.prepare(operations, s.candidate)
      links.preflightApply()
    })
    assert.deepEqual(seen, expected)
    assert.equal(actors.length, 8)
    assert.equal(groundBegins, 1)
    assert.equal(swapped, true)
    assert.equal(tupleGetters, 0, 'selected reads and full Ground.begin retain the upfront actual DATA tuple')
    links.discard()
    assert.deepEqual(order.snapshot(), before)
  } finally {
    restoreGet()
    Object.defineProperty(s.candidate, 'allocations', allocationDescriptor)
    Object.defineProperty(s.candidate, 'registry', registryDescriptor)
    if (ownBegin) Object.defineProperty(order, 'begin', ownBegin)
    else Reflect.deleteProperty(order, 'begin')
    links?.discard()
  }
})
test('registered spatial selection rejects option operation and nested getters before dispatch and foreign actors before Ground', async t => {
  const s = await selectedJournalFixture(t),
    other = await fixture(),
    { f, spatial, order } = s
  t.after(() => other.close())
  const ordinary = { kind: 'move', movement: move(f.player, point(f.player)) },
    before = order.snapshot()
  let getters = 0,
    begins = 0
  const originalBegin = order.begin,
    descriptor = Object.getOwnPropertyDescriptor(order, 'begin')
  Object.defineProperty(order, 'begin', {
    configurable: true,
    value: function (...args: unknown[]) {
      begins++
      return Reflect.apply(originalBegin, this, args)
    },
  })
  try {
    const option = {
      allocations: s.reference.allocations,
      registry: s.registry,
      get selectedRegistration() {
        getters++
        return s.registration
      },
    }
    assert.throws(() => spatial.prepare([ordinary], option), /option requires own DATA/)
    const allocations = { ...s.candidate }
    Object.defineProperty(allocations, 'allocations', {
      get() {
        getters++
        return s.reference.allocations
      },
    })
    assert.throws(() => spatial.prepare([ordinary], allocations), /own DATA field/)
    const kind: any = { movement: ordinary.movement }
    Object.defineProperty(kind, 'kind', {
      get() {
        getters++
        return 'move'
      },
    })
    s.run(() => assert.throws(() => spatial.prepare([kind], s.candidate), /own DATA field/))
    const movement = { ...ordinary.movement }
    Object.defineProperty(movement, 'from', {
      get() {
        getters++
        return ordinary.movement.from
      },
    })
    s.run(() => assert.throws(() => spatial.prepare([{ kind: 'move', movement }], s.candidate), /own DATA field/))
    s.run(() =>
      assert.throws(
        () => spatial.prepare([{ kind: 'move', movement: move(other.player, point(other.player)) }], s.candidate),
        /outside the genuine final universe/,
      ),
    )
    assert.equal(getters, 0)
    assert.equal(begins, 0)
    assert.deepEqual(order.snapshot(), before)
    let links: any
    s.run(() => {
      links = spatial.prepare([ordinary], s.candidate)
    })
    links.discard()
    assert.equal(begins, 1)
  } finally {
    if (descriptor) Object.defineProperty(order, 'begin', descriptor)
    else Reflect.deleteProperty(order, 'begin')
  }
})
test('registered selected actor map still refuses an untouched actor physical drift through full Ground validation', async t => {
  const s = await selectedJournalFixture(t, ['Npc']),
    { f, order, spatial } = s,
    other = f.modern[1],
    before = order.snapshot(),
    old = other.base.offset.x
  s.run(() => {
    try {
      other.base.offset.x = old + 1
      assert.throws(
        () => spatial.prepare([{ kind: 'move', movement: move(f.player, point(f.player)) }], s.candidate),
        /unjournaled screen offset mutation/,
      )
    } finally {
      other.base.offset.x = old
    }
  })
  assert.deepEqual(order.snapshot(), before)
  let links: any
  s.run(() => {
    links = spatial.prepare([{ kind: 'move', movement: move(f.player, point(f.player)) }], s.candidate)
    links.preflightApply()
  })
  links.discard()
  assert.deepEqual(order.snapshot(), before)
})

test('explicit native offset reorders the loaded node without moving LOCATION or Find and rewinds exactly', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  let offset = [0, 0]
  const { order, spatial } = service(f, { sourceOffset: (actor: any) => (actor === f.player ? offset : null) }),
    actor = f.player,
    handle = f.references.handleFor(actor),
    initial = order.read(handle),
    before = order.snapshot(),
    findBefore = order.queryFind({ mapId: f.map.id, sector: [2, 4] }).map(key),
    from = { map: f.map, location: point(actor), offset: [0, 0], parent: null, facts: initial.facts },
    to = { ...from, offset: [5, -3], facts: { ...from.facts, screenOffset: [5, -3] } },
    operation = { kind: 'offset', actor, from, to },
    pending = spatial.prepareItems({ nonce: {}, operations: [operation], unavailable: [] })
  const lights = api.objectLightOperations([operation])
  assert.deepEqual(
    lights.map((row: any) => (row.kind === 'offset' ? [row.kind, row.offset] : [row.kind, row.mask])),
    [
      ['mask-render', 0xf9ffffff],
      ['offset', [5, -3]],
    ],
  )
  pending.preflightApply()
  offset = [5, -3]
  pending.apply()
  assert.deepEqual(order.read(handle).pose.location, point(actor))
  assert.deepEqual(order.read(handle).facts.screenOffset, [5, -3])
  assert.deepEqual(order.queryFind({ mapId: f.map.id, sector: [2, 4] }).map(key), findBefore)
  pending.preflightRollback()
  pending.rollback()
  offset = [0, 0]
  assert.deepEqual(order.snapshot(), before)
})
test('native offset operation cannot smuggle LOCATION parent or other fact changes through metadata', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const { order, spatial } = service(f),
    actor = f.player,
    initial = order.read(f.references.handleFor(actor)),
    before = order.snapshot(),
    from = { map: f.map, location: point(actor), offset: [0, 0], parent: null, facts: initial.facts },
    to = { ...from, offset: [1, 2], facts: { ...from.facts, screenOffset: [1, 2] } }
  for (const altered of [
    { ...to, location: [132, 258] },
    { ...to, parent: 'foreign' },
    { ...to, facts: { ...to.facts, baseFlags: to.facts.baseFlags ^ 2 } },
  ])
    assert.throws(
      () =>
        spatial.prepareItems({
          nonce: {},
          operations: [{ kind: 'offset', actor, from, to: altered }],
          unavailable: [],
        }),
      /preserve LOCATION/,
    )
  assert.throws(
    () => spatial.prepareItems({ nonce: {}, operations: [{ kind: 'facts', actor, from, to }], unavailable: [] }),
    /metadata cannot move/,
  )
  assert.deepEqual(order.snapshot(), before)
})

test('a detached facts batch reviews unrelated poses once in preparation and again at preflight and apply', async t => {
  const f = await fixture({ ownedRegistry: true }, ['Npc'])
  t.after(() => f.close())
  const actor = f.player,
    neighbor = f.modern.find((entity: any) => entity !== actor)
  const origin = point(neighbor),
    startAid = 0x28002000
  let aid = startAid,
    neighborReads = 0,
    driftDuringRead = false
  const { order, spatial } = service(f, {
    sourceCurrentAid: (entity: any) => (entity === actor ? aid : null),
    sourceOffset: (entity: any) => {
      if (entity === neighbor) neighborReads++
      if (entity === actor && driftDuringRead) neighbor.base.location.x = origin[0] + 1
      return null
    },
  })
  const before = order.snapshot(),
    handle = f.references.handleFor(actor),
    row = order.read(handle)
  const from = {
    map: f.map,
    location: row.pose.location,
    offset: row.facts.screenOffset,
    parent: null,
    facts: row.facts,
  }
  const first = { ...from, facts: { ...from.facts, currentArtId: startAid + 1 } }
  const last = { ...from, facts: { ...from.facts, currentArtId: startAid + 2 } }
  const prepare = () =>
    spatial.prepare([
      { kind: 'facts', actor, from, to: first },
      { kind: 'facts', actor, from: first, to: last },
    ])
  driftDuringRead = true
  try {
    assert.throws(prepare, /unjournaled physical movement/)
  } finally {
    driftDuringRead = false
    neighbor.base.location.set(...origin)
  }
  neighborReads = 0
  const pending = prepare()
  try {
    assert.equal(neighborReads, 1)
    neighbor.base.location.x++
    try {
      assert.throws(pending.preflightApply, /unjournaled physical movement/)
    } finally {
      neighbor.base.location.set(...origin)
    }
    pending.preflightApply()
    aid = last.facts.currentArtId
    neighbor.base.location.x++
    try {
      assert.throws(pending.apply, /unjournaled physical movement/)
    } finally {
      neighbor.base.location.set(...origin)
    }
    pending.apply()
    assert.equal(order.read(handle).facts.currentArtId, aid)
    pending.preflightRollback()
    pending.rollback()
  } finally {
    aid = startAid
    pending.discard()
  }
  assert.deepEqual(order.snapshot(), before)
})

test('original Flat flag reinserts a loaded critter ahead of standing actors and preserves Find with exact undo', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    mask = (1 << 15) | (1 << 16),
    old = order.queryLoaded(tile(f), mask, 0),
    actor = [...f.manager.entities.values()].find((e: any) => e !== f.player && e.base.type === 'Npc')
  assert.ok(actor)
  const handle = f.references.handleFor(actor),
    at = order.read(handle),
    from = { map: f.map, location: at.pose.location, offset: at.facts.screenOffset, parent: null, facts: at.facts },
    to = { ...from, facts: { ...from.facts, baseFlags: from.facts.baseFlags | 4 } },
    find = order.queryFind({ mapId: f.map.id, sector: [2, 4] }).map(key)
  const pending = spatial.prepare([{ kind: 'flat', actor, from, to }])
  pending.preflightApply()
  actor.base.flags.add('Flat')
  pending.apply()
  assert.deepEqual(order.queryLoaded(tile(f), mask, 0).map(key), [
    key(handle),
    ...old.map(key).filter((v: string) => v !== key(handle)),
  ])
  assert.deepEqual(order.queryFind({ mapId: f.map.id, sector: [2, 4] }).map(key), find)
  pending.preflightRollback()
  pending.rollback()
  actor.base.flags.remove('Flat')
  assert.deepEqual(order.snapshot(), before)
})
test('original Flat equal writes still reinsert behind equal Flat nodes and a later clear restores ordinary order', async t => {
  const f = await fixture({}, ['Npc'])
  t.after(() => f.close())
  f.player.base.flags.add('Flat')
  const npc = [...f.manager.entities.values()].find((e: any) => e !== f.player && e.base.type === 'Npc')
  npc.base.flags.add('Flat')
  const { order, spatial } = service(f),
    mask = (1 << 15) | (1 << 16),
    before = order.snapshot(),
    old = order.queryLoaded(tile(f), mask, 0).map(key),
    handle = f.references.handleFor(f.player),
    at = order.read(handle),
    from = { map: f.map, location: at.pose.location, offset: at.facts.screenOffset, parent: null, facts: at.facts },
    pending = spatial.prepare([{ kind: 'flat', actor: f.player, from, to: from }])
  pending.preflightApply()
  pending.apply()
  assert.deepEqual(order.queryLoaded(tile(f), mask, 0).map(key), [
    ...old.filter((v: string) => v !== key(handle)),
    key(handle),
  ])
  pending.preflightRollback()
  pending.rollback()
  assert.deepEqual(order.snapshot(), before)
  const to = { ...from, facts: { ...from.facts, baseFlags: from.facts.baseFlags & ~4 } },
    clear = spatial.prepare([{ kind: 'flat', actor: f.player, from, to }])
  clear.preflightApply()
  f.player.base.flags.remove('Flat')
  clear.apply()
  assert.equal(order.read(handle).facts.baseFlags & 4, 0)
  assert.equal(key(order.queryLoaded(tile(f), mask, 0).at(-1)), key(handle))
  clear.preflightRollback()
  clear.rollback()
  f.player.base.flags.add('Flat')
  assert.deepEqual(order.snapshot(), before)
})
test('Flat journal refuses unrelated flag pose and parent changes or a missing loaded node before mutation', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const { order, spatial } = service(f),
    before = order.snapshot(),
    at = order.read(f.references.handleFor(f.player)),
    from = { map: f.map, location: at.pose.location, offset: at.facts.screenOffset, parent: null, facts: at.facts }
  for (const to of [
    { ...from, facts: { ...from.facts, baseFlags: from.facts.baseFlags | 0x404 } },
    { ...from, parent: 'owner' },
    { ...from, location: [132, 258] },
  ])
    assert.throws(
      () => spatial.prepare([{ kind: 'flat', actor: f.player, from, to }]),
      /Flat operation|metadata cannot move/,
    )
  assert.throws(
    () =>
      spatial.prepare([
        {
          kind: 'facts',
          actor: f.player,
          from,
          to: { ...from, facts: { ...from.facts, baseFlags: from.facts.baseFlags | 4 } },
        },
      ]),
    /Flat bit changes require/,
  )
  assert.deepEqual(order.snapshot(), before)
  const g = await fixture()
  t.after(() => g.close())
  const rows = g.options.modernInsertions.map((row: any) => ({ ...row, loaded: null })),
    b = service(g, { modernInsertions: rows }),
    row = b.order.read(g.references.handleFor(g.player)),
    empty = { map: g.map, location: row.pose.location, offset: row.facts.screenOffset, parent: null, facts: row.facts }
  assert.throws(
    () =>
      b.spatial.prepare([
        {
          kind: 'flat',
          actor: g.player,
          from: empty,
          to: { ...empty, facts: { ...empty.facts, baseFlags: empty.facts.baseFlags | 4 } },
        },
      ]),
    /required existing loaded node/,
  )
})
