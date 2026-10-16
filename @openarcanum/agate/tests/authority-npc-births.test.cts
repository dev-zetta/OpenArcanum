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
async function fixture(withOriginalAi = false) {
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
  const aiControl = { hour: 15, distance: 0 as number | null, heartbeatOff: false, heartbeatSkip: false, lateFault: false, events: [] as string[], draws: [] as [number, number][] }
  const resolver = { contentIdentity: 'owned-npc-birth-scripts-v1', resolve: (id: string) => id === 'arcanum:2816' ? { id, name: 'Owned generated hook', realm: 'server', entryPoints: { 0() { return { kind: 'run-default' } } } } :
    id === 'owned:npc-heartbeat' ? { id, name: 'Owned orchestration heartbeat', realm: 'server', entryPoints: { 0(ctx: import('../dist-types/shared/scripting/ScriptApi').ServerScriptContext) {
      ctx.shared.variable(33).value++; if (aiControl.heartbeatOff) ctx.game.toggleOff(ctx.attachee!, true)
      return { kind: aiControl.heartbeatSkip ? 'skip-default' : 'run-default' }
    } } } : undefined }
  const scripts: any = Reflect.construct(api.AuthorityScripts, [map, player, resolver, undefined, () => {}])
  for (const member of [input.npc, ...input.children]) { const slots = new Map(); for (const [slot, state] of Object.entries(member.slots) as [string, any][]) { slots.set(Number(slot), structuredClone(state)); if (state.scriptId !== null) scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state) }; scripts.bindings.set(member.sourceId, slots) }
  const content = { copySource: captured, definition: { contentIdentity: 'a'.repeat(64), sourceId: captured.npc.sourceId, mapId: 'Owned', location: [11, 17], packedData: -1200603008, npcFlags: 6815810 }, templateHash: 'b'.repeat(64), birthTileWading: false }
  let reviewed = true
  // This host proves orchestration only. Actual retail physics/equipment/target
  // admission belongs to the separately reviewed production host adapter.
  const flagBits = { WaypointsDay: 2, CheckWield: 64, CheckWeapon: 128, WaypointsBed: 512, Generated: 0x100000, GeneratorRate1: 0x200000, GeneratorRate2: 0x400000 }
  const readFlags = (graph: any) => Object.entries(flagBits).reduce((value, [name, bit]) => graph.npc.npc.flags.has(name) ? value | bit : value, 0)
  const runtime = (graph: any, draft?: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft & { objectIsOff(id: string): boolean }) => ({ npcFlags: readFlags(graph),
    lifecycle: { dead: false, turnBased: false, off: draft ? draft.objectIsOff(graph.npc.id) : (graph.npc.scriptOff ?? graph.npc.base.flags.has('Off')), dontDraw: false,
      stoned: false, unconscious: false, dialogue: false, busy: false, sleeping: false } })
  const preparePhysicalFlags = (graph: any, before: number, after: number) => {
    const flags = graph.npc.npc.flags, descriptor = Object.getOwnPropertyDescriptor(flags, '_set')!, previous = descriptor.value as Set<string>, contents = [...previous]
    const next = new Set(Object.entries(flagBits).filter(([, bit]) => (after & bit) !== 0).map(([name]) => name)), nextContents = [...next]
    let applied = false
    const check = (isAfter: boolean) => { assert.equal(flags._set, isAfter ? next : previous); assert.deepEqual([...previous], contents); assert.deepEqual([...next], nextContents); assert.equal(readFlags(graph), isAfter ? after : before) }
    return { apply() { check(false); Object.defineProperty(flags, '_set', { ...descriptor, value: next }); applied = true },
      preflightRollback() { check(applied) }, rollback() { if (applied) { check(true); Object.defineProperty(flags, '_set', descriptor); applied = false } }, discard() {} }
  }
  // This independently authored social host owns flag truth and save data.
  // The AI snapshot only owns scheduling. Registration/restoration receives
  // the same candidate registry as ownership/scripts, never live-only lookup.
  type SocialRow = { id: string; active: boolean; npcFlags: number }
  let socialRows = new Map<string, SocialRow>()
  const baselineFlags = 0x700042
  const prepareSocial = (next: Map<string, SocialRow>, registry: Map<string, any>, lineage?: () => void) => {
    const previous = socialRows, previousRows = [...previous], nextRows = [...next]
    const writes = [...next.values()].map(row => {
      const npc = registry.get(row.id); assert.ok(npc, 'social uses the exact candidate NPC')
      return preparePhysicalFlags({ npc }, readFlags({ npc }), row.npcFlags)
    })
    let applied = 0, committed = false, published = false
    const check = (after: boolean) => {
      assert.equal(socialRows, after ? next : previous)
      assert.deepEqual([...previous], previousRows); assert.deepEqual([...next], nextRows)
      assert.equal(manager.entities, registry, 'social changes follow common registration')
      lineage?.()
    }
    const preflight = () => { check(committed); for (const write of writes) write.preflightRollback() }
    return { apply() { check(false); try { for (const write of writes) { write.apply(); applied++ }; socialRows = next; committed = true } catch (error) { while (applied) writes[--applied]!.rollback(); throw error } },
      preflightRollback: preflight,
      rollback() { if (published) throw new Error('published owned social'); preflight(); while (applied) writes[--applied]!.rollback(); socialRows = previous; committed = false },
      publish() { assert.equal(committed, true); preflight(); published = true }, discard() { assert.equal(committed, false) } }
  }
  const socialUniverse = (universe: any, saved?: any) => {
    assert.ok(universe.entityRegistry instanceof Map)
    const restored = saved === undefined ? undefined : new Map<string, SocialRow>(saved.flags.map((row: SocialRow) => [row.id, row]))
    if (restored) assert.equal(restored.size, saved.flags.length)
    const next = new Map<string, SocialRow>()
    for (const actor of universe.actors) {
      const existing = restored?.get(actor.id), previous = socialRows.get(actor.id)
      if (restored && actor.active) assert.ok(existing, 'active copy must have saved social flags')
      if (existing) assert.equal(existing.active, actor.active)
      const npcFlags = restored ? existing?.npcFlags ?? baselineFlags : actor.active && previous?.active ? previous.npcFlags : baselineFlags
      assert.equal((npcFlags & ~0x2c0) >>> 0, 0x700002)
      if (!actor.active) assert.equal(npcFlags, baselineFlags, 'inactive future social state resets to source birth flags')
      next.set(actor.id, { id: actor.id, active: actor.active, npcFlags })
    }
    for (const id of restored?.keys() ?? []) assert.ok(next.has(id), 'saved social identity must belong to candidate universe')
    return prepareSocial(next, universe.entityRegistry, () => {
      for (const actor of universe.actors) universe.assertLineage(actor, universe.entityRegistry.get(actor.id))
    })
  }
  const social = { snapshot: () => ({ version: 1, flags: structuredClone([...socialRows.values()]) }),
    readFlags(id: string) {
      const row = socialRows.get(id), npc = manager.entities.get(id); assert.ok(row); assert.ok(npc)
      assert.equal(readFlags({ npc }), row.npcFlags, 'owned social physical flag projection changed')
      return { npcFlags: row.npcFlags, critterFlags2: 0 }
    },
    prepareGeneratedRegistration: (universe: any) => socialUniverse(universe),
    prepareRestore(saved: any, universe: any) { assert.equal(saved.version, 1); return socialUniverse(universe, saved) },
    prepareFlags(graph: any, before: number, after: number) {
      const row = socialRows.get(graph.npc.id); assert.ok(row?.active); assert.equal(row.npcFlags, before)
      return prepareSocial(new Map(socialRows).set(row.id, { ...row, npcFlags: after }), manager.entities)
    },
    assertCurrent(graph: any) { const row = socialRows.get(graph.npc.id); assert.ok(row?.active); assert.equal(readFlags(graph), row.npcFlags) },
  }
  const originalAi = { runtime,
    context(graph: any, clockGameMs: number) { return { ...runtime(graph), clockGameMs, hour: aiControl.hour, nearestDistance: aiControl.distance, sameMap: true, regionPolicy: 'server-loaded-region-v1' } },
    host(graph: any, draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft & { objectIsOff(id: string): boolean }) {
      return { assertCurrent() { social.assertCurrent(graph) },
        heartbeat() { aiControl.events.push('heartbeat'); return draft.invoke({ scriptId: 'owned:npc-heartbeat', attacheeId: graph.npc.id }) },
        readRuntime() { return runtime(graph, draft) }, random(min: number, max: number) { aiControl.draws.push([min, max]); return draft.random(min, max) },
        prepareNpcFlags(before: number, after: number) { return social.prepareFlags(graph, before, after) },
        ...Object.fromEntries(['assertFarIdle', 'assertCheckWieldUnchanged', 'assertHealthyNoFollowers', 'assertPeacefulTargets', 'assertStandpoint', 'assertNoBed', 'assertNoAutoAnimates', 'assertNoOverlap', 'assertNoPickup'].map(name => [name, () => { aiControl.events.push(name) }])) }
    },
  }
  if (withOriginalAi) {
    const prepare = scripts.engine.prepareDraft.bind(scripts.engine)
    scripts.engine.prepareDraft = (callback: (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => void, where: unknown) => prepare((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      const result = callback(draft)
      if (aiControl.lateFault) draft.enlist({ apply() { throw new Error('owned late AI application fault') }, rollback() {} })
      return result
    }, where)
  }
  const service = new api.AuthorityNpcBirths({ content, map, manager, npc: entities[0], children: entities.slice(1), ownership, scripts, clockGameMs: 0, nearestDistance: 0,
    social, ...(withOriginalAi ? { originalAi } : {}), reviewSource: () => reviewed })
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: any) => notifications.push(entity))
  const context = (clockGameMs = 250, extra: any = {}) => ({ clockGameMs, nearestDistance: 0, day: true, generatorDisabled: false, sourceRect: { x: 50, y: 50, width: 10, height: 20 }, viewports: [{ x: 100, y: 100, width: 50, height: 50 }], visibility: 'original-single-viewport', ...extra })
  const snapshot = () => ({ births: service.snapshot(), ownership: ownership.checkpointStates(), scripts: scripts.snapshot(), social: social.snapshot() })
  const restore = (saved: any, clockGameMs = 250, extra: any[] = []) => {
    const resources = service.stageRestore(saved.births, clockGameMs), parent = extra.length ? manager.prepareStagedEntities(extra) : undefined
    const registration = manager.prepareStagedEntities(resources.allocations, parent), sectorsDraft = new api.AuthoritySectorPlacement(), world = resources.prepare(registration, sectorsDraft)
    const inventory = ownership.validateCheckpoint(saved.ownership, sectorsDraft, world.universe), sourceScripts = scripts.prepareRestore(saved.scripts, undefined, world.scripts), sectors = sectorsDraft.prepare(), socialState = social.prepareRestore(saved.social, world.socialUniverse)
    const steps = [registration, inventory, sectors, world, { apply: () => scripts.restore(sourceScripts), rollback: () => scripts.rollbackRestore(sourceScripts) }, socialState]
    let applied = 0, published = false
    const preflight = () => { registration.preflight(); inventory.preflight(true); sectors.preflight(true); world.preflightRollback(); sourceScripts.transaction.preflightRollback(); sourceScripts.metadata.preflight(true); socialState.preflightRollback() }
    return { resources, world, registration, inventory, sourceScripts,
      apply() { try { for (const step of steps) { step.apply(); applied++ }; world.assertApplied(); ownership.validateCurrent() } catch (error) { this.rollback(); throw error } },
      rollback() { if (published) throw new Error('published'); if (applied === steps.length) preflight(); while (applied) steps[--applied].rollback() },
      publish() { preflight(); socialState.publish(); world.publish(); sourceScripts.transaction.flushEffects(); registration.publish(); published = true },
      discard() { sourceScripts.transaction.rollback(); resources.discard() },
    }
  }
  const tickAt = (clockGameMs: number) => {
    assert.ok(clockGameMs >= scripts.engine.clockMs)
    while (scripts.engine.clockMs < clockGameMs) { const tx = scripts.engine.prepareAdvance(Math.min(250, (clockGameMs - scripts.engine.clockMs) / 8)); tx.commit(); tx.flushEffects() }
    return service.tick(context(scripts.engine.clockMs))
  }
  return { input, captured, content, manager, map, player, entities, ownership, scripts, service, context, snapshot, restore, tiles, sectors, notifications, documents, playerRaw,
    aiControl, tickAt, readFlags, social, setReview(value: boolean) { reviewed = value } }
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

test('owned original-AI coordinator saves scheduling separately from shared social flags through same/fresh restore', async () => {
  const f = await fixture(true)
  assert.equal(f.tickAt(249), false); assert.equal(f.tickAt(250), true)
  const id = f.service.projection().objects[0].id, npc = f.manager.entities.get(id), beforeRng = f.scripts.engine.snapshot().rng
  assert.equal(f.tickAt(499), false); assert.deepEqual(f.aiControl.events, []); assert.equal(f.scripts.engine.clockMs, 499)
  assert.equal(f.tickAt(500), true)
  const state = f.service.snapshot().retained[0].ai
  assert.equal(f.service.snapshot().version, 3); assert.equal(state.version, 2); assert.equal(Object.hasOwn(state, 'npcFlags'), false)
  assert.equal(state.callbacks, 1); assert.equal(state.clockGameMs, 500); assert.equal(state.nextDueGameMs, 750)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700202); assert.equal(f.readFlags({ npc }), 0x700202); assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
  assert.notEqual(f.scripts.engine.snapshot().rng, beforeRng); assert.deepEqual(f.aiControl.draws, [[1, 100]])
  const saved = f.snapshot(), pools = f.manager.poolStats(); f.aiControl.events.length = 0; f.tickAt(750)
  const repeatedEvents = Array.from<string>(f.aiControl.events)
  assert.equal(repeatedEvents.includes('assertStandpoint'), true); assert.equal(repeatedEvents.includes('assertNoBed'), false)
  const same = f.restore(saved, 500); same.apply(); same.publish()
  assert.deepEqual(f.snapshot(), saved); assert.equal(f.manager.entities.get(id), npc); assert.deepEqual(f.manager.poolStats(), pools)
  const fresh = await fixture(true), restored = fresh.restore(saved, 500); restored.apply(); restored.publish()
  assert.deepEqual(fresh.snapshot(), saved); assert.notEqual(fresh.manager.entities.get(id), npc)
  assert.equal(fresh.readFlags({ npc: fresh.manager.entities.get(id) }), 0x700202)
  f.scripts.dispose(); f.service.dispose(); fresh.scripts.dispose(); fresh.service.dispose()
})
test('owned heartbeat default/Off decisions are read from the current script draft before generic maintenance', async () => {
  for (const mode of ['off', 'skip'] as const) {
    const f = await fixture(true); f.tickAt(250); const beforeRng = f.scripts.engine.snapshot().rng
    f.aiControl.heartbeatOff = mode === 'off'; f.aiControl.heartbeatSkip = mode === 'skip'
    assert.equal(f.tickAt(500), true)
    const row = f.service.snapshot().retained[0], npc = f.manager.entities.get(row.birth.id)
    assert.equal(row.ai.callbacks, 1); assert.equal(row.ai.nextDueGameMs, 750); assert.equal(Object.hasOwn(row.ai, 'npcFlags'), false)
    assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
    assert.equal(f.readFlags({ npc }), 0x700042); assert.equal(f.service.projection().objects[0].off, mode === 'off')
    assert.deepEqual(f.aiControl.draws, []); assert.equal(f.scripts.engine.snapshot().rng, beforeRng); assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
    assert.equal(f.aiControl.events.includes('assertCheckWieldUnchanged'), false)
    f.scripts.dispose(); f.service.dispose()
  }
})
test('late enclosing original-AI failure restores physical flags, heartbeat effects, RNG and saved deadline before retry', async () => {
  const f = await fixture(true); f.tickAt(250); f.tickAt(499)
  const clock = f.scripts.engine.prepareAdvance(0.125); clock.commit(); clock.flushEffects(); assert.equal(f.scripts.engine.clockMs, 500)
  const before = f.snapshot(), id = f.service.projection().objects[0].id, npc = f.manager.entities.get(id), registry = f.manager.entities, pools = f.manager.poolStats(), notifications = f.notifications.length
  f.aiControl.lateFault = true
  assert.throws(() => f.service.tick(f.context(500)), /owned late AI application fault/)
  assert.deepEqual(f.snapshot(), before); assert.equal(f.readFlags({ npc }), 0x700042); assert.equal(f.manager.entities, registry); assert.deepEqual(f.manager.poolStats(), pools); assert.equal(f.notifications.length, notifications)
  f.aiControl.lateFault = false; assert.equal(f.service.tick(f.context(500)), true); assert.equal(f.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1); f.scripts.dispose(); f.service.dispose()
})
test('rewind resets retained future AI/flags, then later rebirth reuses the graph with a new native first deadline', async () => {
  const f = await fixture(true), prebirth = f.snapshot(); f.tickAt(250); f.tickAt(500)
  const id = f.service.projection().objects[0].id, npc = f.manager.entities.get(id), children = npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)), pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0); rewind.apply(); rewind.publish()
  const future = f.service.snapshot().retained[0]
  assert.equal(future.active, false); assert.equal(future.ai.callbacks, 0); assert.equal(future.ai.clockGameMs, 250); assert.equal(future.ai.nextDueGameMs, 500)
  assert.equal(f.readFlags({ npc }), 0x700042); assert.equal(f.service.projection().objects[0].off, true); assert.equal(f.scripts.engine.clockMs, 0)
  assert.equal(f.tickAt(300), true); assert.equal(f.manager.entities.get(id), npc); assert.equal(f.service.projection().objects[0].off, false)
  const branch = f.service.snapshot().retained[0]; assert.equal(branch.birth.createdAtGameMs, 300); assert.equal(branch.ai.callbacks, 0); assert.equal(branch.ai.nextDueGameMs, 550)
  assert.equal(f.tickAt(549), false); assert.equal(f.tickAt(550), true); assert.equal(f.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.service.snapshot().retained[0].ai.nextDueGameMs, 800); assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
  assert.deepEqual(npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)), children); assert.deepEqual(f.manager.poolStats(), pools); assert.equal(f.notifications.length, 8)
  f.scripts.dispose(); f.service.dispose()
})
test('fresh inactive-AI checkpoint preserves canonical birth identity, resets visibility and rejects forged future work', async () => {
  const source = await fixture(true), prebirth = source.snapshot(); source.tickAt(250); source.tickAt(500)
  const rewind = source.restore(prebirth, 0); rewind.apply(); rewind.publish(); const inactive = source.snapshot(), fresh = await fixture(true)
  const restored = fresh.restore(inactive, 0); restored.apply(); restored.publish()
  const id = fresh.service.projection().objects[0].id, npc = fresh.manager.entities.get(id), pools = fresh.manager.poolStats()
  assert.equal(fresh.service.projection().objects[0].off, true); assert.equal(fresh.readFlags({ npc }), 0x700042)
  const forged = structuredClone(inactive); forged.births.retained[0].ai.callbacks = 1
  assert.throws(() => fresh.service.stageRestore(forged.births, 0), /predates|inactive AI/); assert.equal(fresh.manager.entities.get(id), npc); assert.deepEqual(fresh.manager.poolStats(), pools)
  assert.equal(fresh.tickAt(300), true); assert.equal(fresh.service.projection().objects[0].off, false); assert.equal(fresh.manager.entities.get(id), npc)
  assert.equal(fresh.service.snapshot().retained[0].ai.nextDueGameMs, 550); assert.equal(fresh.tickAt(550), true)
  assert.equal(fresh.service.snapshot().retained[0].ai.callbacks, 1); assert.equal(fresh.readFlags({ npc }), 0x700202)
  source.scripts.dispose(); source.service.dispose(); fresh.scripts.dispose(); fresh.service.dispose()
})
test('far loaded-region AI retains flags/RNG and resumes near work at its saved recurrence', async () => {
  const f = await fixture(true); f.tickAt(250); f.aiControl.distance = 31; const rng = f.scripts.engine.snapshot().rng
  assert.equal(f.tickAt(500), false, 'saved far callback/deadline alone does not invalidate unrelated capabilities'); const far = f.service.snapshot().retained[0].ai
  assert.equal(far.callbacks, 1); assert.equal(far.nextDueGameMs, 5500); assert.equal(Object.hasOwn(far, 'npcFlags'), false); assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
  assert.deepEqual(f.aiControl.draws, []); assert.equal(f.aiControl.events.includes('heartbeat'), false); assert.equal(f.scripts.engine.snapshot().rng, rng)
  const savedFar = f.snapshot(), fresh = await fixture(true), restoreFar = fresh.restore(savedFar, 500)
  restoreFar.apply(); restoreFar.publish(); assert.deepEqual(fresh.snapshot(), savedFar)
  assert.equal(fresh.tickAt(5499), false); assert.equal(fresh.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.tickAt(5499), false); f.aiControl.distance = 0; assert.equal(f.tickAt(5500), true)
  const near = f.service.snapshot().retained[0].ai; assert.equal(near.callbacks, 2); assert.equal(near.nextDueGameMs, 5750); assert.equal(Object.hasOwn(near, 'npcFlags'), false); assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700202)
  assert.deepEqual(f.aiControl.draws, [[1, 100]]); f.scripts.dispose(); f.service.dispose(); fresh.scripts.dispose(); fresh.service.dispose()
})
test('birth/AI snapshots reject obsolete mirrored flags while social owns current and inactive future flag restoration', async () => {
  const f = await fixture(true), prebirth = f.snapshot(); f.tickAt(250); f.tickAt(500)
  const saved = f.snapshot(), id = f.service.projection().objects[0].id, pools = f.manager.poolStats()
  const forged = structuredClone(saved); (forged.births.retained[0]!.ai as any).npcFlags = 0x700042
  assert.throws(() => f.service.stageRestore(forged.births, 500), /saved content\/state\/deadline/)
  assert.deepEqual(f.manager.poolStats(), pools); assert.deepEqual(f.snapshot(), saved)
  const oldEnvelope = structuredClone(saved.births); oldEnvelope.version = 2
  assert.throws(() => f.service.stageRestore(oldEnvelope, 500), /checkpoint envelope/)
  const rewind = f.restore(prebirth, 0); rewind.apply(); rewind.publish()
  assert.deepEqual(f.social.snapshot().flags, [{ id, active: false, npcFlags: 0x700042 }])
  assert.equal(f.readFlags({ npc: f.manager.entities.get(id) }), 0x700042)
  assert.equal(f.service.snapshot().retained[0].ai.callbacks, 0)
  f.scripts.dispose(); f.service.dispose()
})
test('failed final social registration rolls back the complete newborn graph before retry', async () => {
  const f = await fixture(true), before = f.snapshot(), registry = f.manager.entities, pools = f.manager.poolStats(), original = f.social.prepareGeneratedRegistration
  f.social.prepareGeneratedRegistration = universe => { const prepared = original(universe); return { ...prepared, apply() { throw new Error('owned social registration failure') } } }
  assert.throws(() => f.tickAt(250), /owned social registration failure/)
  // The clock advance precedes birth, but no birth/private social state commits.
  assert.deepEqual(f.service.snapshot(), before.births); assert.deepEqual(f.social.snapshot(), before.social)
  assert.equal(f.manager.entities, registry); assert.deepEqual(f.manager.poolStats(), pools); assert.deepEqual(f.notifications, [])
  f.social.prepareGeneratedRegistration = original; assert.equal(f.service.tick(f.context(250)), true)
  assert.equal(f.social.snapshot().flags[0]!.active, true); f.scripts.dispose(); f.service.dispose()
})
test('external allowed flag edits are rejected by social truth before an AI callback or saved snapshot', async () => {
  const f = await fixture(true); f.tickAt(250)
  const id = f.service.projection().objects[0].id, npc = f.manager.entities.get(id), original = npc.npc.flags._set
  npc.npc.flags._set.add('WaypointsBed')
  assert.throws(() => f.service.snapshot(), /owned social physical flag projection changed/)
  assert.throws(() => f.tickAt(499), /owned social physical flag projection changed/)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
  assert.equal(npc.npc.flags._set, original)
  original.delete('WaypointsBed'); assert.equal(f.service.snapshot().retained[0].ai.callbacks, 0)
  f.scripts.dispose(); f.service.dispose()
})
