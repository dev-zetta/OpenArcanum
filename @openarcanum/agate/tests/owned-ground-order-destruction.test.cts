// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const {
  ownedGroundOrderFixture,
}: {
  ownedGroundOrderFixture: import('./fixtures/owned-ground-order.cts').OwnedGroundOrderFixture
} = require('./fixtures/owned-ground-order.cts')
const {
  MAP_ID,
  GROUND_ITEM_ID: A,
  SECOND_GROUND_ITEM_ID: B,
  RECYCLER_ID,
  DOOR_ID,
} = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..'),
  source = path.join(root, '@openarcanum/agate/src')
const OFFSET = [13, -9] as const
const SCRIPT_ID = 'owned:offset-destruction'
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';",
      resolveDir: source,
      sourcefile: 'owned-ground-order-destruction-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as unknown as { _nodeModulePaths(directory: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})

const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
async function nonzeroOffsetSource(dataPath: string) {
  // Authored input changes happen before loadWorld. The real Manager hydrates
  // this offset; no live pose, resolver, lifecycle or ground-list replacement.
  const itemPath = path.join(dataPath, A),
    document = JSON.parse(await fs.readFile(itemPath, 'utf8'))
  document.Base.offset = [...OFFSET]
  await fs.writeFile(itemPath, JSON.stringify(document))
  const script = `export default {apiVersion:1,id:'${SCRIPT_ID}',name:'Owned offset lifecycle proof',realm:'server',entryPoints:{0(ctx){
    ctx.at(0,'destroy-owned-pebble');
    ctx.attachment.counter(0).value++;
    ctx.game.destroy({id:${JSON.stringify(A)}});
    return {kind:'skip-default'};
  }}};`
  const compiled = script.replace('export default', 'module.exports=')
  await fs.writeFile(path.join(dataPath, 'scripts/offset-destruction.ts'), script)
  await fs.writeFile(path.join(dataPath, 'scripts/offset-destruction.cjs'), compiled)
  const manifestPath = path.join(dataPath, 'scripts/manifest.json'),
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  manifest.scripts.push({
    id: SCRIPT_ID,
    realm: 'server',
    source: 'offset-destruction.ts',
    compiled: 'offset-destruction.cjs',
    sourceSha256: hash(script),
    sha256: hash(compiled),
  })
  await fs.writeFile(manifestPath, JSON.stringify(manifest))
  const bindingsPath = path.join(dataPath, 'rules/ScriptBindings.json'),
    bindings = JSON.parse(await fs.readFile(bindingsPath, 'utf8'))
  bindings.objects[RECYCLER_ID][1].scriptId = SCRIPT_ID
  await fs.writeFile(bindingsPath, JSON.stringify(bindings))
}

async function equalOffsetSource(dataPath: string) {
  await nonzeroOffsetSource(dataPath)
  const itemPath = path.join(dataPath, A),
    document = JSON.parse(await fs.readFile(itemPath, 'utf8'))
  document.Base.offset = [0, 0]
  await fs.writeFile(itemPath, JSON.stringify(document))
}

type Context = Awaited<
  ReturnType<Awaited<ReturnType<import('./fixtures/owned-ground-order.cts').OwnedGroundOrderFixture>>['start']>
>
const entity = (context: Context) => {
  const value = context.server.ownership.items.get(A)?.entity
  assert.ok(value, 'reviewed fixed pebble is present')
  return value
}
const membership = (context: Context) => {
  const snapshot = context.server.groundOrder.snapshot()
  const loaded = snapshot.loaded.find(row => row.ids.includes(A))
  const find = snapshot.find.find(row => row.ids.includes(A))
  return {
    loaded: loaded ? { mapId: loaded.tile.mapId, location: [...loaded.tile.location] } : null,
    find: find ? { mapId: find.sector.mapId, sector: [...find.sector.sector] } : null,
  }
}
const offset = (context: Context) => {
  const value = entity(context).base.offset
  return [value?.x ?? 0, value?.y ?? 0]
}
const hookCalls = (context: Context) =>
  context.server.scripts.snapshot().engine.attachments[`${RECYCLER_ID}#1`].counters[0]
function retained(context: Context, expected: ReturnType<typeof entity>) {
  assert.ok(entity(context) === expected, 'same-world restore keeps the exact fixed allocation')
  assert.ok(
    context.server.world.entityManager.entities.get(expected.id) === expected,
    'Manager keeps the exact fixed allocation',
  )
}
async function use(context: Context, id: string) {
  const result = await context.command('use', { targetId: id })
  assert.equal(result.ok, true, 'ordinary Use accepted')
  if (result.status === 'accepted') context.finish()
  assert.equal(context.server.lastCommand.id, result.id)
  assert.equal(
    context.server.lastCommand.status,
    'completed',
    'ordinary Use completed without a lifecycle/publication fault',
  )
}
async function save(context: Context, checkpointPath: string) {
  assert.equal((await context.command('save')).ok, true)
  const text = await fs.readFile(checkpointPath, 'utf8'),
    checkpoint = JSON.parse(text)
  assert.equal(checkpoint.version, checkpointSchemaVersion)
  assert.ok(checkpoint.groundOrder, 'saved links are persisted separately from ownership')
  return { text, checkpoint }
}
async function load(context: Context, checkpointPath: string, text: string) {
  await fs.writeFile(checkpointPath, text)
  assert.equal((await context.command('load')).ok, true, 'ordinary load restores combined physical/order state')
  assert.equal(await fs.readFile(checkpointPath, 'utf8'), text, 'load does not rewrite the saved history')
  context.server.groundOrder.validateCurrent()
}
function tombstone(context: Context, hadGroundNode: boolean) {
  const value = entity(context),
    links = membership(context),
    state = context.server.ownership.checkpointStates()
  assert.equal(context.server.ownership.isDestroyed(A), true)
  assert.equal(value.base.flags.has('Destroyed'), true)
  assert.equal(value.base.flags.has('Inventory'), false)
  assert.equal(value.item.parent, null)
  assert.deepEqual(offset(context), [0, 0], 'destruction zeros the real physical offset')
  assert.equal(
    links.loaded !== null,
    hadGroundNode,
    'destruction preserves prior loaded membership without inventing a held node',
  )
  assert.ok(links.find !== null, 'the retained allocation still has its Find node')
  assert.equal(state.destroyed.filter(row => row.id === A).length, 1)
  assert.equal(
    state.owners.find(row => row.id === '16086.json').items.some(row => row.id === A),
    false,
  )
  assert.equal(
    context.server.getSnapshot().groundItems.some(row => row.id === A),
    false,
    'Destroyed is excluded from the public floor result',
  )
  if (links.loaded) {
    assert.equal(links.loaded.mapId, MAP_ID)
    assert.deepEqual(links.loaded.location, [value.base.location.x, value.base.location.y])
  }
}

test('nonzero-offset ground destruction retains its loaded node and rewinds physical offset/order on same and fresh authorities', async t => {
  const f = await ownedGroundOrderFixture(make, t, nonzeroOffsetSource),
    context = await f.start(),
    original = entity(context)
  const authored = await fs.readFile(path.join(f.dataPath, A), 'utf8')
  assert.deepEqual(offset(context), [...OFFSET], 'source offset reached the actual Manager allocation')
  const baseline = membership(context)
  assert.ok(baseline.loaded !== null)
  const alive = await save(context, f.checkpointPath)
  await use(context, RECYCLER_ID)
  assert.equal(hookCalls(context), 1, 'the owned Use hook committed once')
  tombstone(context, true)
  const destroyed = await save(context, f.checkpointPath)
  await load(context, f.checkpointPath, alive.text)
  retained(context, original)
  assert.equal(context.server.ownership.isDestroyed(A), false)
  assert.deepEqual(offset(context), [...OFFSET], 'resurrection restores the exact nonzero source offset')
  assert.deepEqual(membership(context), baseline)
  assert.equal(hookCalls(context), 0, 'attachment state rewinds with the same transaction')
  await load(context, f.checkpointPath, destroyed.text)
  retained(context, original)
  tombstone(context, true)
  assert.equal(hookCalls(context), 1)
  await context.server.stop()
  const fresh = await f.start()
  assert.ok(entity(fresh) !== original, 'fresh authority has its own fixed allocation')
  await load(fresh, f.checkpointPath, destroyed.text)
  tombstone(fresh, true)
  await load(fresh, f.checkpointPath, alive.text)
  assert.equal(fresh.server.ownership.isDestroyed(A), false)
  assert.deepEqual(offset(fresh), [...OFFSET])
  assert.deepEqual(membership(fresh), baseline)
  assert.equal(
    await fs.readFile(path.join(f.dataPath, A), 'utf8'),
    authored,
    'destruction and restoration never rewrite source metadata',
  )
})

test('nonzero-offset held destruction stays unlinked and restores the held pose/offset without fabricating a floor node', async t => {
  const f = await ownedGroundOrderFixture(make, t, nonzeroOffsetSource),
    context = await f.start(),
    original = entity(context)
  assert.deepEqual(offset(context), [...OFFSET])
  await use(context, A)
  const picked = await context.command('pickup', { targetId: A, expectedRevision: context.server.revision })
  assert.equal(picked.ok, true, 'the real pickup establishes private possession')
  assert.equal(entity(context).item.parent, '16086.json')
  assert.equal(membership(context).loaded === null, true)
  const heldLinks = membership(context),
    held = await save(context, f.checkpointPath)
  await use(context, RECYCLER_ID)
  assert.equal(hookCalls(context), 1)
  tombstone(context, false)
  const destroyed = await save(context, f.checkpointPath)
  await load(context, f.checkpointPath, held.text)
  retained(context, original)
  assert.equal(context.server.ownership.isDestroyed(A), false)
  assert.equal(entity(context).item.parent, '16086.json')
  assert.deepEqual(offset(context), [...OFFSET], 'held resurrection still restores its source offset')
  assert.deepEqual(membership(context), heldLinks)
  assert.equal(membership(context).loaded === null, true)
  await load(context, f.checkpointPath, destroyed.text)
  retained(context, original)
  tombstone(context, false)
  await context.server.stop()
  const fresh = await f.start()
  assert.ok(entity(fresh) !== original)
  await load(fresh, f.checkpointPath, destroyed.text)
  tombstone(fresh, false)
  await load(fresh, f.checkpointPath, held.text)
  assert.equal(entity(fresh).item.parent, '16086.json')
  assert.deepEqual(offset(fresh), [...OFFSET])
  assert.deepEqual(membership(fresh), heldLinks)
  assert.equal(membership(fresh).loaded === null, true)
})

test('same-tile destruction reinserts behind an equal-key neighbour and saves, restores and rolls back that exact order', async t => {
  const f = await ownedGroundOrderFixture(make, t, equalOffsetSource),
    context = await f.start(),
    { server } = context
  const first = entity(context),
    second = server.ownership.items.get(B)!.entity,
    destination: [number, number] = [5, 5]
  for (const id of [A, B]) {
    await use(context, id)
    assert.equal((await context.command('pickup', { targetId: id, expectedRevision: server.revision })).ok, true)
  }
  const moved = await context.command('move', { target: destination })
  assert.equal(moved.ok, true)
  if (moved.status === 'accepted') context.finish()
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], destination)
  for (const id of [A, B])
    assert.equal((await context.command('drop', { itemId: id, expectedRevision: server.revision })).ok, true)
  const physicalOrder = (host: Context['server']) =>
    host.groundOrder
      .snapshot()
      .loaded.find(
        row =>
          row.tile.mapId === MAP_ID &&
          row.tile.location[0] === destination[0] &&
          row.tile.location[1] === destination[1],
      )!
      .ids.filter(id => id === A || id === B)
  assert.deepEqual(physicalOrder(server), [A, B])
  assert.deepEqual(offset(context), [0, 0])
  assert.deepEqual([second.base.offset?.x ?? 0, second.base.offset?.y ?? 0], [0, 0])
  const alive = await save(context, f.checkpointPath)
  await use(context, RECYCLER_ID)
  tombstone(context, true)
  assert.deepEqual([first.base.location.x, first.base.location.y], destination, 'destruction retains equal LOCATION')
  assert.deepEqual(physicalOrder(server), [B, A], 'explicit zero-offset relocation reinserts the existing loaded node')
  assert.deepEqual(
    server.groundOrder.ledger.queryLoaded({ mapId: MAP_ID, location: destination }, 1 << 14, 3),
    [B],
    'query filters the tombstone without unlinking it',
  )
  const destroyed = await save(context, f.checkpointPath),
    destroyedOrder = structuredClone(server.groundOrder.snapshot())

  // A late failure occurs after the candidate order/physical ownership apply.
  // Both metadata and exact physical collection references must rewind.
  const candidate = server.validateCheckpoint(alive.checkpoint),
    registry = server.world.entityManager.entities,
    bucket = server.map.getTile(...destination).Generic,
    door = server.doors.states.get(DOOR_ID)!
  server.doors.states.set(
    DOOR_ID,
    new Proxy(door, {
      defineProperty() {
        throw new Error('owned same-tile destruction late door fault')
      },
    }),
  )
  try {
    assert.throws(() => server.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
  } finally {
    server.doors.states.set(DOOR_ID, door)
  }
  assert.deepEqual(server.groundOrder.snapshot(), destroyedOrder)
  assert.equal(server.world.entityManager.entities === registry, true, 'rollback preserves exact Manager registry')
  assert.equal(
    server.map.getTile(...destination).Generic === bucket,
    true,
    'rollback preserves exact physical tile bucket',
  )
  tombstone(context, true)

  await load(context, f.checkpointPath, alive.text)
  assert.deepEqual(physicalOrder(server), [A, B])
  retained(context, first)
  assert.equal(
    server.ownership.items.get(B)!.entity === second,
    true,
    'same-world restore retains neighbour allocation',
  )
  await load(context, f.checkpointPath, destroyed.text)
  assert.deepEqual(physicalOrder(server), [B, A])
  tombstone(context, true)
  await server.stop()
  const fresh = await f.start()
  await load(fresh, f.checkpointPath, destroyed.text)
  assert.deepEqual(physicalOrder(fresh.server), [B, A])
  tombstone(fresh, true)
  await load(fresh, f.checkpointPath, alive.text)
  assert.deepEqual(physicalOrder(fresh.server), [A, B])
  assert.equal(fresh.server.ownership.isDestroyed(A), false)
})

/** Observe real physical writes without replacing any retained allocation or
 * descriptor. The spy is synchronous and restored before assertions escape. */
function physicalWrites(targets: readonly unknown[], action: () => void): number {
  const watched = new Set(targets),
    original = Object.defineProperty
  let writes = 0
  try {
    Object.defineProperty = (object, key, descriptor) => {
      if (watched.has(object)) writes++
      return original(object, key, descriptor)
    }
    action()
  } finally {
    Object.defineProperty = original
  }
  return writes
}

function supersedeOwnedLinks(context: Context): void {
  // Explicitly reviewed owned history may change even at the identical pose;
  // do not manufacture a native initializer or mutate physical ownership.
  const value = entity(context),
    token = {},
    ledger = context.server.groundOrder.ledger
  ledger.stage(token, {
    kind: 'loaded-move',
    id: A,
    tile: { mapId: MAP_ID, location: [value.base.location.x, value.base.location.y] },
  })
  const transaction = ledger.prepare(token, context.server.world.entityManager.entities)
  transaction.preflight(false)
  transaction.apply()
  ledger.discard(token)
}

test('a superseded owned destruction draft rejects before registration or physical ownership writes', async t => {
  const f = await ownedGroundOrderFixture(make, t, equalOffsetSource),
    context = await f.start(),
    { server } = context
  const value = entity(context),
    prepared = server.scripts.prepareUse(RECYCLER_ID, server.player.id)
  assert.ok(prepared, 'owned recycler hook prepared a real destruction draft')
  const before = {
    ownership: server.ownership.checkpointStates(),
    scripts: server.scripts.snapshot(),
    links: server.groundOrder.snapshot(),
  }
  supersedeOwnedLinks(context)
  assert.deepEqual(
    server.groundOrder.snapshot(),
    before.links,
    'equal-pose reinsertion still supersedes the prior ledger allocation',
  )
  const registry = server.world.entityManager.entities,
    location = value.base.location,
    offset = value.base.offset,
    tile = server.map.getTile(location.x, location.y),
    bucket = tile.Generic
  const count = physicalWrites(
    [server.world.entityManager, server.player.critter, value, value.base, value.item, location, offset, tile],
    () => {
      assert.throws(() => prepared.commit(), /ground transaction was superseded/)
    },
  )
  assert.equal(count, 0, 'stale ledger fails before the first physical write')
  assert.equal(server.world.entityManager.entities === registry, true, 'no registry publication')
  assert.equal(tile.Generic === bucket, true, 'no physical bucket installation')
  assert.deepEqual(server.ownership.checkpointStates(), before.ownership)
  assert.deepEqual(server.scripts.snapshot(), before.scripts)
  assert.deepEqual(server.groundOrder.snapshot(), before.links)
  assert.equal(hookCalls(context), 0, 'failed destruction never commits its attachment counter')
  server.groundOrder.validateCurrent()
})

test('a stale checkpoint ground candidate rejects before actor placement prepares or writes', async t => {
  const f = await ownedGroundOrderFixture(make, t, equalOffsetSource),
    context = await f.start(),
    { server } = context
  const saved = server.createCheckpoint()
  saved.actor.location = [5, 4] // Loaded clear floor, distinct from the live PC.
  const candidate = server.validateCheckpoint(saved)
  supersedeOwnedLinks(context)
  const value = entity(context),
    registry = server.world.entityManager.entities,
    actorLocation = server.player.base.location,
    actorTile = server.map.getTile(actorLocation.x, actorLocation.y),
    actorBucket = actorTile.Pc,
    itemLocation = value.base.location,
    itemTile = server.map.getTile(itemLocation.x, itemLocation.y),
    itemBucket = itemTile.Generic
  const before = {
    ownership: server.ownership.checkpointStates(),
    scripts: server.scripts.snapshot(),
    links: server.groundOrder.snapshot(),
    location: [actorLocation.x, actorLocation.y],
    epoch: server.scriptEpoch,
  }
  // The validated checkpoint targets a different location. Its stale ledger
  // must reject before actor placement or activation starts any physical write.
  const count = physicalWrites(
    [
      server,
      server.world.entityManager,
      server.player,
      server.player.base,
      server.player.critter,
      actorLocation,
      value,
      value.base,
      value.item,
      itemLocation,
      actorTile,
      itemTile,
    ],
    () => {
      assert.throws(
        () => server.applyCheckpoint(candidate),
        (error: any) =>
          error.code === 'CHECKPOINT_INVALID' && /ground transaction was superseded/.test(error.cause?.message),
      )
    },
  )
  assert.equal(count, 0, 'stale ground preflight precedes actor, activation and ownership writes')
  assert.equal(server.world.entityManager.entities === registry, true, 'stale checkpoint retains registry')
  assert.equal(actorTile.Pc === actorBucket, true, 'stale checkpoint retains actor bucket')
  assert.equal(itemTile.Generic === itemBucket, true, 'stale checkpoint retains item bucket')
  assert.deepEqual(server.ownership.checkpointStates(), before.ownership)
  assert.deepEqual(server.scripts.snapshot(), before.scripts)
  assert.deepEqual(server.groundOrder.snapshot(), before.links)
  assert.deepEqual([actorLocation.x, actorLocation.y], before.location)
  assert.equal(server.scriptEpoch, before.epoch)
})
