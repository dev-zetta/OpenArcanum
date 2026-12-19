// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored Manager/source-copy fixtures; no original payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
// Keep exact reference checks without formatting the cyclic ECS graph on failure.
const sameObject = (actual: object | null | undefined, expected: object | null | undefined, detail: string) =>
  assert.ok(actual === expected, detail)
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalNpcCopyEcs';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-npc-source-members.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function source() {
  // Independently authored source-shaped documents. No original payloads.
  const seedId = 'Owned/Sector/0/0/Npc/seed.json',
    types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({
    sourceId: `Owned/source/${type}/child-${slot}.json`,
    sourceSha256: String(slot + 1).repeat(64),
    slots: slot === 2 ? { '1': { scriptId: null, flags: 3, counters: [4, 3, 2, 1] } } : {},
    raw: {
      Base: {
        type,
        prototype: prototypes[slot],
        location: slot === 6 ? [70, 17] : [12 + slot, 18],
        offset: [slot ? -slot * 2 : 0, slot * 3],
        flags: ['Inventory', 'Flat', 'NoBlock'],
      },
      Item: { parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) },
    },
  }))
  return {
    profile: 'source-gaylin-generator-copy-v1',
    npc: {
      sourceId: seedId,
      sourceSha256: 'a'.repeat(64),
      slots: {
        '9': { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] },
        '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
      },
      raw: {
        Base: {
          type: 'Npc',
          prototype: 17139,
          location: [11, 17],
          offset: [0, 0],
          flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
        },
        Critter: {
          inventory: children.map((child, slot) => ({ id: child.sourceId, slot })),
          inventoryIndex: 7,
          inventorySource: 0,
          goldId: null,
          arrowsId: children[6]!.sourceId,
          bulletsId: null,
          powerCellsId: null,
          fuelId: null,
          flags: [],
          effectIds: [79, 330, 66],
          effectCauses: [2, 9, 0],
        },
        Npc: {
          flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'],
          generatorData: -1200603008,
          substituteInventoryId: 'Owned/source/Container/stock.json',
          standpointDay: [10, 16],
          standpointNight: [10, 15],
          waypoints: [],
        },
        Visual: {
          render: { flags: [] },
          classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } },
        },
      },
    },
    children,
  }
}
async function fixture(t: import('node:test').TestContext, identify = false) {
  const input = source(),
    captured = api.captureOriginalNpcCopySource(input),
    events = new EventEmitter(),
    documents = new Map<string, any>()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const playerRaw = {
    Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    Pc: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          weapon: 'Unarmed',
          shield: 'None',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
        },
      },
      render: { flags: [] },
    },
  }
  documents.set('16086', playerRaw)
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(key: string) {
        return structuredClone(documents.get(key))
      },
    },
  })
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    entities: any[] = [],
    notifications: any[] = []
  const key = (x: number, y: number) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`
  const map = {
    id: 'Owned',
    world: { events },
    entityManager: manager,
    width: 2,
    height: 1,
    getTile(x: number, y: number) {
      return tiles.get(`${x},${y}`)
    },
    getSectorFromLocation(location: any) {
      return sectors.get(key(location.x, location.y))
    },
  }
  const attach = (entity: any, sourceId: string) => {
    entity.map = map
    entity.sourcePath = sourceId
    const { x, y } = entity.base.location,
      tile = tiles.get(`${x},${y}`) || { type: 'floor' },
      sector = sectors.get(key(x, y)) || { entities: new Map() }
    tiles.set(`${x},${y}`, tile)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    sectors.set(key(x, y), sector)
    sector.entities.set(entity.id, entity)
  }
  const player = await manager.newEntity('0', structuredClone(playerRaw))
  attach(player, '16086.json')
  for (const member of [input.npc, ...input.children]) {
    const entity = await manager.newEntity(member.sourceId, structuredClone(member.raw))
    attach(entity, member.sourceId)
    entities.push(entity)
  }
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 4000 })
  ownership.validateCurrent()
  const resolver = {
    contentIdentity: 'owned-source-members-v1',
    resolve: (id: string) =>
      id === 'arcanum:2816'
        ? {
            id,
            name: 'Owned hook',
            realm: 'server',
            entryPoints: {
              0() {
                return { kind: 'run-default' }
              },
            },
          }
        : undefined,
  }
  const scripts: any = Reflect.construct(api.AuthorityScripts, [map, player, resolver, undefined, () => {}])
  for (const member of [input.npc, ...input.children]) {
    const slots = new Map()
    for (const [slot, state] of Object.entries(member.slots) as [string, any][]) {
      slots.set(Number(slot), structuredClone(state))
      if (state.scriptId !== null) scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state)
    }
    scripts.bindings.set(member.sourceId, slots)
  }
  const content = {
    copySource: captured,
    definition: {
      contentIdentity: 'a'.repeat(64),
      sourceId: captured.npc.sourceId,
      mapId: 'Owned',
      location: [11, 17],
      packedData: -1200603008,
      npcFlags: 6815810,
    },
    templateHash: 'b'.repeat(64),
    birthTileWading: false,
  }
  let reviewed = true
  const service = new api.AuthorityNpcBirths({
    content,
    map,
    manager,
    npc: entities[0],
    children: entities.slice(1),
    ownership,
    scripts,
    clockGameMs: 0,
    nearestDistance: 0,
    reviewSource: () => reviewed,
  })
  const lookups: any[] = []
  if (identify)
    ownership.bindIdentificationProfile((entity: any) => {
      const member = service.sourceMember(entity)
      if (!member || member.role !== 'item') return null
      const source = captured.children.find((source: any) => source.sourceId === member.sourceId)
      assert.ok(source, 'exact sourceCopies member supplies immutable flags')
      lookups.push({ entity, member, registered: manager.entities.get(entity.id) === entity })
      return source.raw.Item.flags
    })
  const context = () => ({
    clockGameMs: 250,
    nearestDistance: 0,
    day: true,
    generatorDisabled: false,
    sourceRect: { x: 50, y: 50, width: 10, height: 20 },
    viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport',
  })
  const snapshot = () => ({
    births: service.snapshot(),
    ownership: ownership.checkpointStates(),
    scripts: scripts.snapshot(),
  })
  const restore = (saved: any, clockGameMs = 250, extra: any[] = []) => {
    const resources = service.stageRestore(saved.births, clockGameMs),
      registration = manager.prepareStagedEntities([...extra, ...resources.allocations]),
      sectorsDraft = new api.AuthoritySectorPlacement()
    let world: any,
      inventory: any,
      sourceScripts: any,
      sectors: any,
      applied = 0,
      published = false
    try {
      world = resources.prepare(registration, sectorsDraft)
      inventory = ownership.validateCheckpoint(saved.ownership, sectorsDraft, world.universe)
      sourceScripts = scripts.prepareRestore(saved.scripts, undefined, world.scripts)
      sectors = sectorsDraft.prepare()
    } catch (error) {
      resources.discard()
      throw error
    }
    const steps = [
      registration,
      inventory,
      sectors,
      world,
      { apply: () => scripts.restore(sourceScripts), rollback: () => scripts.rollbackRestore(sourceScripts) },
    ]
    const preflight = () => {
      registration.preflight()
      inventory.preflight(true)
      sectors.preflight(true)
      world.preflightRollback()
      sourceScripts.transaction.preflightRollback()
      sourceScripts.metadata.preflight(true)
    }
    return {
      resources,
      world,
      registration,
      inventory,
      apply() {
        try {
          for (const step of steps) {
            step.apply()
            applied++
          }
          world.assertApplied()
          ownership.validateCurrent()
        } catch (error) {
          this.rollback()
          throw error
        }
      },
      rollback() {
        if (published) throw new Error('published')
        if (applied === steps.length) preflight()
        while (applied) steps[--applied].rollback()
      },
      publish() {
        preflight()
        world.publish()
        sourceScripts.transaction.flushEffects()
        registration.publish()
        published = true
      },
      discard() {
        sourceScripts.transaction.rollback()
        resources.discard()
      },
    }
  }
  t.after(() => {
    service.dispose()
    scripts.dispose()
  })
  return {
    input,
    captured,
    content,
    manager,
    map,
    player,
    entities,
    ownership,
    scripts,
    service,
    context,
    snapshot,
    restore,
    lookups,
    documents,
    pools: () => Object.fromEntries(Object.entries(manager.poolStats()).map(([key, value]: any) => [key, value.used])),
    setReview(value: boolean) {
      reviewed = value
    },
  }
}
const birth = async (t: import('node:test').TestContext, identify = false) => {
  const f = await fixture(t, identify)
  f.service.tick(f.context())
  return f
}
const copiedNpc = (f: Awaited<ReturnType<typeof fixture>>) =>
  f.manager.entities.get(f.service.projection().objects[0].id)

test('live sourceMember returns exact immutable eight-member lineage, excludes seed/PC/lookalikes and grants no access', async t => {
  const f = await birth(t),
    npc = copiedNpc(f),
    members = [npc, ...npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id))]
  for (const [index, entity] of members.entries()) {
    const member = f.service.sourceMember(entity),
      expected = index ? f.captured.children[index - 1] : f.captured.npc
    assert.deepEqual(Object.keys(member).sort(), ['active', 'graph', 'ownerId', 'role', 'sourceId', 'templateHash'])
    assert.ok(Object.isFrozen(member))
    assert.equal(member.active, true)
    assert.equal(member.ownerId, npc.id)
    assert.equal(member.sourceId, expected.sourceId)
    assert.equal(member.templateHash, f.content.templateHash)
    assert.equal(member.role, index ? 'item' : 'npc')
    sameObject(member.graph.objects[index], entity, `exact source member object ${index}`)
    assert.equal(member.graph.sourceCopies.get(expected.sourceId), entity.id)
    sameObject(
      f.service.sourceMember(Object.create(entity)),
      null,
      'matching inherited properties are not an allocated member',
    )
  }
  for (const entity of [f.player, ...f.entities])
    sameObject(f.service.sourceMember(entity), null, 'unallocated or revoked object has no lineage')
  assert.equal(f.ownership.actorInventory().items.length, 0)
})

test('fresh members resolve before ownership identification capture using the combined uncommitted registry', async t => {
  const source = await birth(t, true),
    saved = source.snapshot(),
    fresh = await fixture(t, true),
    pools = fresh.pools()
  const extraRaw = {
    Base: { type: 'Scenery', prototype: 999, location: [10, 17], offset: [0, 0], flags: [] },
    Scenery: { flags: [] },
  }
  fresh.documents.set('999', extraRaw)
  await fresh.manager.loadPrototype('999', '999')
  const extra = fresh.manager.stageEntity('owned-extra', extraRaw)
  extra.entity.map = fresh.map
  extra.entity.sourcePath = extra.entity.id
  const tx = fresh.restore(saved, 250, [extra]),
    id = saved.births.retained[0].birth.id,
    npc = tx.world.entities.get(id),
    composite = {
      ...tx.world.universe,
      records: new Map(tx.world.universe.records),
      retained: new Map(tx.world.universe.retained),
    }
  assert.equal(fresh.manager.entities.has(id), false)
  sameObject(
    tx.world.entities.get(extra.entity.id),
    extra.entity,
    'combined candidate registry includes the exact extra allocation',
  )
  assert.equal(fresh.lookups.length, 7)
  assert.ok(fresh.lookups.every(row => !row.registered && row.member.active && row.member.role === 'item'))
  for (const row of fresh.lookups)
    assert.equal(fresh.service.sourceMember(row.entity, composite).sourceId, row.member.sourceId)
  assert.equal(fresh.service.sourceMember(npc, composite).role, 'npc')
  tx.apply()
  tx.publish()
  assert.equal(
    fresh.service.sourceMember(npc, composite).active,
    true,
    'published Gold composite keeps exact token and owners',
  )
  sameObject(fresh.manager.entities.get(id), npc, 'fresh restore publishes the reserved NPC object')
  assert.ok(fresh.pools().entity > pools.entity)
})

test('retained inactive future members keep lineage, candidate reactivation differs from current live admission and restores exact objects', async t => {
  const f = await fixture(t, true),
    before = f.snapshot()
  f.service.tick(f.context())
  const saved = f.snapshot(),
    npc = copiedNpc(f),
    child = f.manager.entities.get(npc.critter.inventory[0].id),
    pool = f.pools()
  const rewind = f.restore(before, 0),
    retiredUniverse = rewind.world.universe
  assert.equal(f.service.sourceMember(npc).active, true)
  assert.equal(f.service.sourceMember(npc, retiredUniverse).active, false)
  assert.equal(retiredUniverse.owners.has(npc.id), false, 'inactive lineage is not recipient ownership')
  rewind.apply()
  rewind.publish()
  assert.equal(f.service.sourceMember(npc).active, false)
  assert.equal(f.service.sourceMember(child).active, false)
  assert.equal(f.service.sourceMember(npc, retiredUniverse).active, false)
  const replay = f.restore(saved),
    activeUniverse = replay.world.universe
  assert.equal(f.service.sourceMember(npc).active, false)
  assert.equal(f.service.sourceMember(npc, activeUniverse).active, true)
  replay.apply()
  replay.publish()
  assert.equal(f.service.sourceMember(npc).active, true)
  assert.equal(f.service.sourceMember(npc, activeUniverse).active, true)
  assert.throws(() => f.service.sourceMember(npc, retiredUniverse), /expired source member universe/)
  sameObject(f.manager.entities.get(child.id), child, 'rewind and reactivation retain the exact child object')
  assert.deepEqual(f.pools(), pool)
})

test('fresh inactive checkpoint metadata resolves without granting an owner, then reactivation retains those same objects', async t => {
  const source = await fixture(t, true),
    before = source.snapshot()
  source.service.tick(source.context())
  const active = source.snapshot()
  const rewind = source.restore(before, 0)
  rewind.apply()
  rewind.publish()
  const inactive = source.snapshot()
  const f = await fixture(t, true),
    restored = f.restore(inactive, 0),
    id = inactive.births.retained[0].birth.id,
    npc = restored.world.entities.get(id)
  assert.ok(f.lookups.every(row => row.member.active === false))
  assert.equal(f.service.sourceMember(npc, restored.world.universe).active, false)
  restored.apply()
  restored.publish()
  assert.equal(f.ownership.owners.has(id), false)
  assert.equal(f.service.sourceMember(npc).active, false)
  const replay = f.restore(active)
  replay.apply()
  replay.publish()
  sameObject(f.manager.entities.get(id), npc, 'reactivation retains the exact NPC object')
  assert.equal(f.service.sourceMember(npc).active, true)
})

test('discard and actual Manager pool reuse revoke pending membership and its generated token', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    baseline = f.pools(),
    tx = f.restore(saved),
    universe = tx.world.universe,
    allocations = [...tx.resources.allocations],
    objects = allocations.map((allocation: any) => allocation.entity)
  assert.ok(objects.every(entity => f.service.sourceMember(entity) !== null))
  tx.discard()
  assert.deepEqual(f.pools(), baseline)
  for (const entity of objects)
    sameObject(f.service.sourceMember(entity), null, 'unallocated or revoked object has no lineage')
  assert.throws(() => f.service.sourceMember(objects[0], universe), /expired source member universe/)
  const unrelated = objects.map((_, index) => {
    const allocation = f.manager.stageEntity(`owned-reused-${index}`, structuredClone(f.input.children[0].raw))
    allocation.entity.map = f.map
    allocation.entity.sourcePath = allocation.entity.id
    return allocation
  })
  assert.ok(
    unrelated.some(allocation => objects.includes(allocation.entity)),
    'the real Entity pool reused an old reserved object',
  )
  for (const allocation of unrelated)
    sameObject(f.service.sourceMember(allocation.entity), null, 'unrelated reused allocation has no lineage')
  for (const allocation of unrelated) allocation.dispose()
  assert.deepEqual(f.pools(), baseline)
})

test('rollback preserves the prior live member partition, and discarded retry scopes cannot approve later genuine reused allocations', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    before = f.snapshot(),
    first = f.restore(saved),
    oldUniverse = first.world.universe,
    reserved = first.resources.allocations.map((allocation: any) => allocation.entity)
  first.apply()
  const appliedNpc = first.world.entities.get(saved.births.retained[0].birth.id),
    appliedOwner = f.ownership.owners.get(appliedNpc.id)
  assert.equal(f.service.sourceMember(appliedNpc).active, true)
  f.ownership.owners.set(appliedNpc.id, { ...appliedOwner })
  assert.throws(() => f.service.sourceMember(appliedNpc), /current source owner partition changed/)
  assert.throws(() => f.service.sourceMember(appliedNpc, oldUniverse), /current source owner partition changed/)
  f.ownership.owners.set(appliedNpc.id, appliedOwner)
  first.rollback()
  first.discard()
  assert.deepEqual(f.snapshot(), before)
  const retry = f.restore(saved),
    npc = retry.world.entities.get(saved.births.retained[0].birth.id)
  assert.ok(retry.resources.allocations.some((allocation: any) => reserved.includes(allocation.entity)))
  assert.throws(() => f.service.sourceMember(npc, oldUniverse), /expired source member universe/)
  assert.equal(f.service.sourceMember(npc, retry.world.universe).active, true)
  retry.apply()
  retry.publish()
  assert.equal(f.service.sourceMember(npc).active, true)
})

test('wrong sourceCopies mapping/order, changed source closure and replaced canonical entities fail closed', async t => {
  const f = await birth(t),
    npc = copiedNpc(f),
    member = f.service.sourceMember(npc),
    graph = member.graph,
    entries = [...graph.sourceCopies]
  graph.sourceCopies.set(entries[0][0], entries[1][1])
  assert.throws(() => f.service.sourceMember(npc), /mapping was superseded/)
  graph.sourceCopies.set(entries[0][0], entries[0][1])
  const first = entries[0]
  graph.sourceCopies.delete(first[0])
  graph.sourceCopies.set(first[0], first[1])
  assert.throws(() => f.service.sourceMember(npc), /mapping was superseded/)
  graph.sourceCopies.clear()
  for (const entry of entries) graph.sourceCopies.set(...entry)
  const oldParent = f.entities[1].item.parent
  f.entities[1].item.parent = 'forged-source-parent'
  assert.throws(() => f.service.sourceMember(npc), /source closure/)
  f.entities[1].item.parent = oldParent
  f.manager.entities.set(npc.id, Object.create(npc))
  assert.throws(() => f.service.sourceMember(npc), {
    message: 'Authoritative NPC births: source member scope was superseded',
  })
  f.manager.entities.set(npc.id, npc)
  assert.equal(f.service.sourceMember(npc).sourceId, f.captured.npc.sourceId)
})

test('candidate token, exact owners and captured combined registry reject substitutions without disturbing live lookup', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    tx = f.restore(saved),
    id = saved.births.retained[0].birth.id,
    npc = tx.world.entities.get(id),
    universe = tx.world.universe
  assert.throws(() => f.service.sourceMember(npc, { ...universe, generated: {} }), /unreviewed/)
  assert.throws(() => f.service.sourceMember(npc, { ...universe, owners: new Map(universe.owners) }), /unreviewed/)
  const entries = [...universe.owners]
  universe.owners.delete(id)
  assert.throws(() => f.service.sourceMember(npc, universe), /scope was superseded/)
  universe.owners.clear()
  for (const entry of entries) universe.owners.set(...entry)
  const registry = tx.world.entities,
    original = registry.get(f.player.id)
  registry.set(f.player.id, Object.create(original))
  assert.throws(() => f.service.sourceMember(npc, universe), /scope was superseded/)
  registry.set(f.player.id, original)
  assert.equal(f.service.sourceMember(npc, universe).active, true)
  tx.discard()
  sameObject(f.service.sourceMember(npc), null, 'discarded or disposed NPC has no lineage')
})

test('published lineage follows a later legitimate Gold registry and stops when the coordinator is disposed', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    tx = f.restore(saved),
    npc = tx.world.entities.get(saved.births.retained[0].birth.id),
    composite = { ...tx.world.universe }
  tx.apply()
  tx.publish()
  const oldRegistry = f.manager.entities,
    replacement = new Map(oldRegistry)
  f.manager.entities = replacement
  assert.equal(f.service.sourceMember(npc, composite).active, true)
  assert.equal(f.service.sourceMember(npc).active, true)
  f.service.dispose()
  sameObject(f.service.sourceMember(npc, composite), null, 'disposed coordinator revokes the candidate lineage')
  sameObject(f.service.sourceMember(npc), null, 'discarded or disposed NPC has no lineage')
})

test('published live and candidate lookups reject a changed current ownership partition', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    tx = f.restore(saved),
    npc = tx.world.entities.get(saved.births.retained[0].birth.id),
    child = tx.world.entities.get(npc.critter.inventory[0].id)
  tx.apply()
  tx.publish()
  const owner = f.ownership.owners.get(npc.id)
  f.ownership.owners.set(npc.id, { ...owner })
  assert.throws(() => f.service.sourceMember(npc), /current source owner partition changed/)
  assert.throws(() => f.service.sourceMember(child, tx.world.universe), /current source owner partition changed/)
  f.ownership.owners.set(npc.id, owner)
  assert.equal(f.service.sourceMember(npc).active, true)
  const entries = [...f.ownership.owners]
  f.ownership.owners.delete(npc.id)
  assert.throws(() => f.service.sourceMember(child), /current source owner partition changed/)
  f.ownership.owners.clear()
  for (const entry of entries) f.ownership.owners.set(...entry)
  assert.equal(f.service.sourceMember(child).role, 'item')
})

test('dispose cancels an unused fresh scope and restores pools before opaque handles can be reused', async t => {
  const source = await birth(t),
    saved = source.snapshot(),
    f = await fixture(t),
    pools = f.pools(),
    tx = f.restore(saved),
    entities = tx.resources.allocations.map((row: any) => row.entity)
  f.service.dispose()
  assert.deepEqual(f.pools(), pools)
  for (const entity of entities)
    sameObject(f.service.sourceMember(entity), null, 'unallocated or revoked object has no lineage')
  sameObject(
    f.service.sourceMember(entities[0], tx.world.universe),
    null,
    'disposed coordinator revokes an unused scope',
  )
  tx.discard()
  assert.deepEqual(f.pools(), pools)
})
