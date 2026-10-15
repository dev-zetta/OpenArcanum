// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored copy/coordinator fixtures; no retail payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'), Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'), { build } = await import('esbuild')
  const result = await build({ stdin: { contents: `export {default as Manager} from './shared/entity/Manager';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export * from './server/authority/OriginalNpcCopyEcs';
    export {createAuthorityServer} from './server/authority/AuthorityServer';`, resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-authority-npc-births.ts' },
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'], loader: { '.glsl': 'text' } })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & { _compile(source: string, filename: string): void }; compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); api = compiled.exports
})
function source() {
  // Independently authored source-shaped documents. No original payloads.
  const seedId = 'Owned/Sector/0/0/Npc/seed.json', types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({ sourceId: `Owned/source/${type}/child-${slot}.json`, sourceSha256: String(slot + 1).repeat(64),
    slots: slot === 2 ? { '1': { scriptId: null, flags: 3, counters: [4, 3, 2, 1] } } : {},
    raw: { Base: { type, prototype: prototypes[slot], location: slot === 6 ? [70, 17] : [12 + slot, 18], offset: [slot ? -slot * 2 : 0, slot * 3], flags: ['Inventory', 'Flat', 'NoBlock'] },
      Item: { parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) } } }))
  return { profile: 'source-gaylin-generator-copy-v1', npc: { sourceId: seedId, sourceSha256: 'a'.repeat(64),
    slots: { '9': { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] }, '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] } },
    raw: { Base: { type: 'Npc', prototype: 17139, location: [11, 17], offset: [0, 0], flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'] },
      Critter: { inventory: children.map((child, slot) => ({ id: child.sourceId, slot })), inventoryIndex: 7, inventorySource: 0, goldId: null,
        arrowsId: children[6]!.sourceId, bulletsId: null, powerCellsId: null, fuelId: null, flags: [],
        effectIds: [79, 330, 66], effectCauses: [2, 9, 0] },
      Npc: { flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'], generatorData: -1200603008,
        substituteInventoryId: 'Owned/source/Container/stock.json', standpointDay: [10, 16], standpointNight: [10, 15], waypoints: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } } } } }, children }
}
async function fixture() {
  const input = source(), captured = api.captureOriginalNpcCopySource(input), events = new EventEmitter(), documents = new Map<string, any>()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const playerRaw = { Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] }, Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] }, Pc: { flags: [] }, Visual: { classes: { current: { type: 'Critter', race: 'Human', gender: 'Male', armor: 'Underwear', weapon: 'Unarmed', shield: 'None', animation: 'Stand', stage: 'South', frame: 0 } }, render: { flags: [] } } }
  documents.set('16086', playerRaw)
  const manager = new api.Manager({ options: { headless: true }, events, assetLoader: { async loadJsonFile(key: string) { return structuredClone(documents.get(key)) } } })
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const tiles = new Map<string, any>(), sectors = new Map<string, any>(), entities: any[] = [], notifications: any[] = []
  const key = (x: number, y: number) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`
  const map = { id: 'Owned', world: { events }, entityManager: manager, width: 2, height: 1,
    getTile(x: number, y: number) { return tiles.get(`${x},${y}`) }, getSectorFromLocation(location: any) { return sectors.get(key(location.x, location.y)) } }
  const attach = (entity: any, sourceId: string) => { entity.map = map; entity.sourcePath = sourceId; const { x, y } = entity.base.location, tile = tiles.get(`${x},${y}`) || { type: 'floor' }, sector = sectors.get(key(x, y)) || { entities: new Map() }
    tiles.set(`${x},${y}`, tile); (tile[entity.base.type] ||= {})[entity.id] = entity; sectors.set(key(x, y), sector); sector.entities.set(entity.id, entity) }
  const player = await manager.newEntity('0', structuredClone(playerRaw)); attach(player, '16086.json')
  for (const member of [input.npc, ...input.children]) { const entity = await manager.newEntity(member.sourceId, structuredClone(member.raw)); attach(entity, member.sourceId); entities.push(entity) }
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 4000 }); ownership.validateCurrent()
  const resolver = { contentIdentity: 'owned-npc-birth-scripts-v1', resolve: (id: string) => id === 'arcanum:2816' ? { id, name: 'Owned generated hook', realm: 'server', entryPoints: { 0() { return { kind: 'run-default' } } } } : undefined }
  const scripts: any = Reflect.construct(api.AuthorityScripts, [map, player, resolver, undefined, () => {}])
  for (const member of [input.npc, ...input.children]) { const slots = new Map(); for (const [slot, state] of Object.entries(member.slots) as [string, any][]) { slots.set(Number(slot), structuredClone(state)); if (state.scriptId !== null) scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state) }; scripts.bindings.set(member.sourceId, slots) }
  const content = { copySource: captured, definition: { contentIdentity: 'a'.repeat(64), sourceId: captured.npc.sourceId, mapId: 'Owned', location: [11, 17], packedData: -1200603008, npcFlags: 6815810 }, templateHash: 'b'.repeat(64), birthTileWading: false }
  let reviewed = true
  const service = new api.AuthorityNpcBirths({ content, map, manager, npc: entities[0], children: entities.slice(1), ownership, scripts, clockGameMs: 0, nearestDistance: 0, reviewSource: () => reviewed })
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: any) => notifications.push(entity))
  const context = (clockGameMs = 250, extra: any = {}) => ({ clockGameMs, nearestDistance: 0, day: true, generatorDisabled: false, sourceRect: { x: 50, y: 50, width: 10, height: 20 }, viewports: [{ x: 100, y: 100, width: 50, height: 50 }], visibility: 'original-single-viewport', ...extra })
  const snapshot = () => ({ births: service.snapshot(), ownership: ownership.checkpointStates(), scripts: scripts.snapshot() })
  const restore = (saved: any, clockGameMs = 250, extra: any[] = []) => {
    const resources = service.stageRestore(saved.births, clockGameMs), parent = extra.length ? manager.prepareStagedEntities(extra) : undefined
    const registration = manager.prepareStagedEntities(resources.allocations, parent), sectorsDraft = new api.AuthoritySectorPlacement(), world = resources.prepare(registration, sectorsDraft)
    const inventory = ownership.validateCheckpoint(saved.ownership, sectorsDraft, world.universe), sourceScripts = scripts.prepareRestore(saved.scripts, undefined, world.scripts), sectors = sectorsDraft.prepare()
    const steps = [registration, inventory, sectors, world, { apply: () => scripts.restore(sourceScripts), rollback: () => scripts.rollbackRestore(sourceScripts) }]
    let applied = 0, published = false
    const preflight = () => { registration.preflight(); inventory.preflight(true); sectors.preflight(true); world.preflightRollback(); sourceScripts.transaction.preflightRollback(); sourceScripts.metadata.preflight(true) }
    return { resources, world, registration, inventory, sourceScripts,
      apply() { try { for (const step of steps) { step.apply(); applied++ }; world.assertApplied(); ownership.validateCurrent() } catch (error) { this.rollback(); throw error } },
      rollback() { if (published) throw new Error('published'); if (applied === steps.length) preflight(); while (applied) steps[--applied].rollback() },
      publish() { preflight(); world.publish(); sourceScripts.transaction.flushEffects(); registration.publish(); published = true },
      discard() { sourceScripts.transaction.rollback(); resources.discard() },
    }
  }
  return { input, captured, content, manager, map, player, entities, ownership, scripts, service, context, snapshot, restore, tiles, sectors, notifications, documents, playerRaw, setReview(value: boolean) { reviewed = value } }
}

test('original delay and visibility gate register nothing early, then publish one atomic eight-object graph with private children', async () => {
  const f = await fixture(), before = f.snapshot(), registry = f.manager.entities
  assert.equal(f.service.tick(f.context(249)), false); assert.equal(f.manager.entities, registry); assert.deepEqual(f.snapshot(), before)
  assert.equal(f.service.tick(f.context(250)), true); assert.equal(f.manager.entities.size, 17); assert.equal(f.notifications.length, 8)
  const projection = f.service.projection(), npc = f.manager.entities.get(projection.objects[0].id)
  assert.equal(projection.templates.length, 1); assert.equal(projection.objects.length, 1); assert.equal(projection.objects[0].off, false)
  assert.equal(npc.critter.inventory.length, 7); assert.equal(f.ownership.ownedEntries(npc.id).length, 7)
  assert.equal(f.scripts.hasDialogHook(npc.id), true); assert.deepEqual(f.scripts.bindings.get(npc.id).get(10), { scriptId: null, flags: 0, counters: [0, 0, 0, 0] })
  for (const child of npc.critter.inventory) assert.equal(JSON.stringify(projection).includes(child.id), false)
  assert.deepEqual(f.ownership.actorInventory().items, []); f.scripts.dispose(); f.service.dispose()
})
test('on-screen source gate schedules retry without creating objects and unsupported first AI faults at its exact saved deadline', async () => {
  const f = await fixture(), before = f.manager.entities
  assert.equal(f.service.tick(f.context(250, { viewports: [{ x: 0, y: 0, width: 100, height: 100 }] })), false); assert.equal(f.manager.entities, before)
  const next = f.service.snapshot().generator.nextCheckGameMs
  assert.equal(f.service.tick(f.context(next)), true)
  const birth = f.service.snapshot().retained[0].birth
  assert.equal(f.service.tick(f.context(birth.initialAiDueGameMs - 1)), false)
  assert.throws(() => f.service.tick(f.context(birth.initialAiDueGameMs)), (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_AI')
  assert.equal(f.service.projection().objects.length, 1); f.scripts.dispose(); f.service.dispose()
})
test('late script-registration failure restores exact registries, ownership, sectors and allocator counts before retry', async () => {
  const f = await fixture(), before = f.snapshot(), registry = f.manager.entities, owners = f.ownership.owners, items = f.ownership.items, pools = f.manager.poolStats(), sectorRefs = [...f.sectors.values()].map(sector => sector.entities), register = f.scripts.prepareGeneratedRegistration.bind(f.scripts)
  f.scripts.prepareGeneratedRegistration = (value: any) => { const original = register(value); return { ...original, apply() { throw new Error('owned last-stage failure') } } }
  assert.throws(() => f.service.tick(f.context()), /owned last-stage failure/)
  assert.equal(f.manager.entities, registry); assert.equal(f.ownership.owners, owners); assert.equal(f.ownership.items, items); assert.deepEqual(f.snapshot(), before)
  assert.deepEqual([...f.sectors.values()].map(sector => sector.entities), sectorRefs); assert.deepEqual(f.manager.poolStats(), pools); assert.equal(f.notifications.length, 0)
  f.scripts.prepareGeneratedRegistration = register; assert.equal(f.service.tick(f.context()), true); f.scripts.dispose(); f.service.dispose()
})
test('rewind retains exact objects off and replay reactivates them without seed flash, duplicate allocation or lost child state', async () => {
  const f = await fixture(), prebirth = f.snapshot(); f.service.tick(f.context()); const born = f.snapshot(), row = f.service.projection().objects[0], npc = f.manager.entities.get(row.id), children = npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)), pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0); rewind.apply(); rewind.publish()
  assert.equal(f.manager.entities.get(row.id), npc); assert.equal(f.service.projection().objects[0].off, true); assert.equal(f.scripts.hasDialogHook(row.id), false); assert.equal(f.ownership.owners.has(row.id), false)
  const replay = f.restore(born); replay.apply(); replay.publish()
  assert.equal(f.manager.entities.get(row.id), npc); assert.equal(f.service.projection().objects[0].off, false); assert.equal(f.scripts.hasDialogHook(row.id), true)
  assert.deepEqual(npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)), children); assert.deepEqual(f.manager.poolStats(), pools); assert.equal(f.notifications.length, 8)
  f.scripts.dispose(); f.service.dispose()
})
test('fresh checkpoint restoration stages common registration before ownership/scripts and preserves saved instance state', async () => {
  const f = await fixture(); f.service.tick(f.context()); const saved = f.snapshot(), id = f.service.projection().objects[0].id
  const fresh = await fixture(), tx = fresh.restore(saved)
  assert.equal(fresh.manager.entities.size, 9); assert.equal(tx.resources.allocations.length, 8); assert.equal(tx.world.entities.get(id).id, id)
  tx.apply(); tx.publish(); assert.equal(fresh.manager.entities.size, 17); assert.notEqual(fresh.manager.entities.get(id), f.manager.entities.get(id))
  assert.deepEqual(fresh.snapshot(), saved); assert.equal(fresh.service.projection().objects[0].off, false); assert.equal(fresh.notifications.length, 8)
  f.scripts.dispose(); f.service.dispose(); fresh.scripts.dispose(); fresh.service.dispose()
})
test('source review and malformed retained checkpoints reject without leaking reserved objects or pending-state poison', async () => {
  const f = await fixture(), baseline = f.snapshot(), registry = f.manager.entities, pools = f.manager.poolStats()
  f.setReview(false); assert.throws(() => f.service.tick(f.context()), /source initialization review/); assert.equal(f.manager.entities, registry); assert.deepEqual(f.manager.poolStats(), pools)
  f.setReview(true); f.service.tick(f.context()); const born = f.snapshot(), bad = structuredClone(born); bad.births.retained[0].birth.id += '-forged'
  assert.throws(() => f.service.stageRestore(bad.births, 250), /saved birth/)
  const restore = f.restore(baseline, 0); restore.apply(); restore.publish(); assert.equal(f.service.projection().objects[0].off, true)
  f.scripts.dispose(); f.service.dispose()
})
async function serverFixture(t: import('node:test').TestContext) {
  const fs = require('node:fs/promises') as typeof import('node:fs/promises'), os = require('node:os') as typeof import('node:os')
  const { zip } = require('../../../examples/inventory-workshop/generate.cts') as { zip(entries: [string, Buffer][]): Buffer }
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-owned-npc-birth-server-')), files = new Map<string, Buffer>(), input = source(), servers: any[] = []
  // Canonical sector paths are authored here for the real GameWorld loader.
  input.children.forEach((child: any, index: number) => { const [x, y] = child.raw.Base.location; child.sourceId = `Owned/Sector/${Math.floor(x / 64)}/${Math.floor(y / 64)}/${child.raw.Base.type}/owned-child-${index}.json` })
  input.npc.raw.Critter.inventory = input.children.map((child: any, slot: number) => ({ id: child.sourceId, slot })); input.npc.raw.Critter.arrowsId = input.children[6]!.sourceId
  const put = (name: string, value: unknown) => files.set(name, Buffer.from(JSON.stringify(value)))
  const playerRaw = { Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] }, Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] }, Pc: { flags: [] },
    Visual: { classes: { current: { type: 'Critter', race: 'Human', gender: 'Male', armor: 'Underwear', weapon: 'Unarmed', shield: 'None', animation: 'Stand', stage: 'South', frame: 0 } }, render: { flags: [] } } }
  put('16086.json', playerRaw); put('Prototypes/Pc/16086.json', playerRaw); put('Owned/Map.json', { width: 2, height: 2, startLocation: [10, 17] })
  for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) put(`Owned/Sector/${x}/${y}/Sector.json`, { tiles: Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({ type: 'Tile', resource: 'owned-floor' }))), lights: [], roof: [] })
  for (const member of [input.npc, ...input.children]) { put(member.sourceId, member.raw); put(`Prototypes/${member.raw.Base.type}/${member.raw.Base.prototype}.json`, member.raw) }
  files.set('archives/Prototypes.zip', zip([...files].filter(([name]) => name.startsWith('Prototypes/')))); files.set('archives/Owned.zip', zip([...files].filter(([name]) => name.startsWith('Owned/'))))
  for (const [name, bytes] of files) { const p = path.join(directory, name); await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, bytes) }
  t.after(async () => { for (const server of servers.reverse()) await server.stop(); await fs.rm(directory, { recursive: true, force: true }) })
  const create = async () => {
    const server = api.createAuthorityServer({ dataPath: directory, mapId: 'Owned', tickMs: 1000 }); servers.push(server); await server.loadWorld()
    const manager = server.map.entityManager, all = [...manager.entities.values()] as any[], npc = all.find(entity => entity.sourcePath === input.npc.sourceId), children = input.children.map((child: any) => all.find(entity => entity.sourcePath === child.sourceId))
    assert.ok(npc); assert.ok(children.every(Boolean)); server.scripts.dispose()
    const resolver = { contentIdentity: 'owned-server-generated-scripts-v1', resolve: (id: string) => id === 'arcanum:2816' ? { id, name: 'Owned generated hook', realm: 'server', entryPoints: { 0() { return { kind: 'run-default' } } } } : undefined }
    server.scripts = Reflect.construct(api.AuthorityScripts, [server.map, server.player, resolver, undefined, () => {}])
    for (const member of [input.npc, ...input.children]) { const slots = new Map(); for (const [slot, state] of Object.entries(member.slots) as [string, any][]) { slots.set(Number(slot), structuredClone(state)); if (state.scriptId !== null) server.scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state) }; server.scripts.bindings.set(member.sourceId, slots) }
    const content = { copySource: api.captureOriginalNpcCopySource(input), definition: { contentIdentity: 'c'.repeat(64), sourceId: input.npc.sourceId, mapId: 'Owned', location: [11, 17], packedData: -1200603008, npcFlags: 6815810 }, templateHash: 'd'.repeat(64), birthTileWading: false }
    server.npcBirths = new api.AuthorityNpcBirths({ content, map: server.map, manager, npc, children, ownership: server.ownership, scripts: server.scripts, clockGameMs: 0, nearestDistance: 0, reviewSource: () => true })
    return server
  }
  const birth = (server: any, time = 250) => { const advance = server.scripts.engine.prepareAdvance(time - server.scripts.clockMs); advance.commit(); advance.flushEffects(); const changed = server.npcBirths.tick({ clockGameMs: time, nearestDistance: 0, day: true, generatorDisabled: false, sourceRect: { x: 50, y: 50, width: 10, height: 20 }, viewports: [{ x: 100, y: 100, width: 50, height: 50 }], visibility: 'original-single-viewport' }); server.syncAi(); return changed }
  return { create, birth }
}
test('real authority checkpoint path saves before birth, rewinds retained identities, replays and restores into a fresh host', async t => {
  const f = await serverFixture(t), server = await f.create(), before = server.createCheckpoint()
  assert.equal(before.originalGenerators.retained.length, 0); assert.equal(f.birth(server), true)
  const born = server.createCheckpoint(), id = server.npcBirths.projection().objects[0].id, entity = server.map.entityManager.entities.get(id), childIds = entity.critter.inventory.map((row: any) => row.id)
  server.applyCheckpoint(server.validateCheckpoint(before)); assert.equal(server.npcBirths.projection().objects[0].off, true); assert.equal(server.map.entityManager.entities.get(id), entity)
  server.applyCheckpoint(server.validateCheckpoint(born)); assert.equal(server.npcBirths.projection().objects[0].off, false); assert.equal(server.map.entityManager.entities.get(id), entity)
  const fresh = await f.create(); fresh.applyCheckpoint(fresh.validateCheckpoint(born)); assert.notEqual(fresh.map.entityManager.entities.get(id), entity)
  assert.deepEqual(fresh.map.entityManager.entities.get(id).critter.inventory.map((row: any) => row.id), childIds)
  for (const view of [server.getSnapshot(), fresh.getSnapshot()]) { assert.equal(view.generatedNpcs.objects.length, 1); for (const child of childIds) assert.equal(JSON.stringify(view).includes(child), false) }
})
test('real authority final checkpoint validation failure releases staged births and leaves original world byte-identical', async t => {
  const f = await serverFixture(t), source = await f.create(); f.birth(source); const saved = source.createCheckpoint(), target = await f.create(), before = target.createCheckpoint(), manager = target.map.entityManager, registry = manager.entities, pools = manager.poolStats()
  // Valid birth/ownership/script staging reaches the last actor placement check.
  const invalid = structuredClone(saved); invalid.actor.location = [-1, 17]
  assert.throws(() => target.validateCheckpoint(invalid), (error: any) => error.code === 'CHECKPOINT_INVALID')
  assert.equal(manager.entities, registry); assert.deepEqual(manager.poolStats(), pools); assert.equal(target.npcBirths.projection().objects.length, 0)
  const after = target.createCheckpoint(); delete before.savedAt; delete after.savedAt; assert.deepEqual(after, before)
  target.applyCheckpoint(target.validateCheckpoint(saved)); assert.equal(target.npcBirths.projection().objects.length, 1)
})
test('replaying a later branch reuses the retained birth ID with its new exact creation/first-AI deadlines', async () => {
  const f = await fixture(), prebirth = f.snapshot(); f.service.tick(f.context(250)); const id = f.service.projection().objects[0].id, entity = f.manager.entities.get(id), pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0); rewind.apply(); rewind.publish()
  assert.equal(f.service.tick(f.context(300)), true); assert.equal(f.service.projection().objects[0].id, id); assert.equal(f.manager.entities.get(id), entity)
  const saved = f.service.snapshot().retained[0].birth; assert.equal(saved.createdAtGameMs, 300); assert.equal(saved.initialAiDueGameMs, 550)
  assert.equal(f.service.projection().objects[0].off, false); assert.deepEqual(f.manager.poolStats(), pools)
  f.scripts.dispose(); f.service.dispose()
})
test('fresh host restores an inactive retained future graph and its later birth becomes visible using exact retained objects', async t => {
  const f = await serverFixture(t), source = await f.create(), prebirth = source.createCheckpoint(); f.birth(source)
  const id = source.npcBirths.projection().objects[0].id; source.applyCheckpoint(source.validateCheckpoint(prebirth)); const inactive = source.createCheckpoint()
  const fresh = await f.create(); fresh.applyCheckpoint(fresh.validateCheckpoint(inactive)); const entity = fresh.map.entityManager.entities.get(id), pools = fresh.map.entityManager.poolStats()
  assert.ok(entity); assert.equal(fresh.npcBirths.projection().objects[0].off, true)
  assert.equal(f.birth(fresh, 300), true); assert.equal(fresh.map.entityManager.entities.get(id), entity); assert.equal(fresh.npcBirths.projection().objects[0].off, false)
  assert.deepEqual(fresh.map.entityManager.poolStats(), pools); assert.equal(fresh.scripts.hasDialogHook(id), true)
  const branch = fresh.npcBirths.snapshot().retained[0].birth; assert.equal(branch.createdAtGameMs, 300); assert.equal(branch.initialAiDueGameMs, 550)
})

test('stopping with an unused validated checkpoint releases pending births before clearing the world', async t => {
  const f = await serverFixture(t), source = await f.create(); f.birth(source); const saved = source.createCheckpoint(), target = await f.create(), manager = target.map.entityManager, pools = manager.poolStats()
  const candidate = target.validateCheckpoint(saved); assert.equal(candidate.npcResources.allocations.length, 8); assert.ok(manager.poolStats().entity.used > pools.entity.used)
  await target.stop(); assert.equal(manager.entities.size, 0); assert.equal(manager.dynamicEntities.size, 0)
  assert.deepEqual(manager.poolStats(), pools, 'pending birth allocations return to pre-validation pool usage')
  assert.throws(() => target.applyCheckpoint(candidate), /checkpoint|disposed|closed|registry|world/i)
})
test('restored AI positions, reservations and diagonal corners use staged active NPCs and exclude inactive retained ghosts', async t => {
  const f = await serverFixture(t), source = await f.create(), before = source.createCheckpoint(); f.birth(source); const active = source.createCheckpoint(), bornId = source.npcBirths.projection().objects[0].id
  source.applyCheckpoint(source.validateCheckpoint(before)); const inactive = source.createCheckpoint(), seedId = source.npcBirths.projection().templates[0].sourceId
  for (const [enabled, saved] of [[true, active], [false, inactive]] as const) {
    const target = await f.create(), candidate = target.validateCheckpoint(saved), registry = candidate.npcBirths.entities
    assert.equal(target.map.entityManager.entities.has(bornId), false, 'the collision target exists only in the staged registry')
    const probes = [
      { positions: new Map([[seedId, [11, 17]]]), reservations: [], segments: [], off: { [seedId]: false } },
      { positions: new Map(), reservations: [[11, 17]], segments: [], off: {} },
      { positions: new Map(), reservations: [], segments: [{ id: seedId, from: [10, 17], to: [11, 18] }], off: {} },
    ]
    for (const probe of probes) {
      // Private validator seam checks occupancy separately from AI policy/catalog
      // admission; it does not grant the hidden source seed a behavior profile.
      const validate = () => target.validateAiPlacements(target.map, { ...probe, pendingDoors: [] }, { transaction: { candidate: { off: probe.off } } }, { lifeById: {} }, new Map(), target.map, [10, 17], probe.positions, new Map(), registry, candidate.npcBirths.off)
      if (enabled) assert.throws(validate, (error: any) => error.code === 'CHECKPOINT_INVALID')
      else assert.doesNotThrow(validate)
    }
    assert.equal(target.checkpointLocationBlocked(11, 17, new Map(), candidate.npcBirths.off, new Map(), undefined, {}, target.map, new Map(), registry), enabled)
    candidate.scripts.transaction.rollback(); candidate.npcResources.discard()
  }
})
