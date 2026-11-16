// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {before, afterEach, test} = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & {_nodeModulePaths(root: string): string[]}
const owned = require('./fixtures/original-townmaps.cts') as import('./fixtures/original-townmaps.cts').OwnedTownmapFixtures
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const {build} = await import('esbuild')
  const result = await build({stdin: {contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';`,
    resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'owned-authority-townmap.ts'},
    bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron', 'workerpool'], loader: {'.glsl': 'text'}})
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {_compile(source: string, filename: string): void}
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename); api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
async function fixture(t: import('node:test').TestContext) {
  const scratch = path.join(root, 'local-tmp/tests'); await fs.mkdir(scratch, {recursive: true})
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-townmap-')), source = owned.createOwnedTownmapFixture(), servers: any[] = []
  const write = async (name: string, value: unknown) => {
    const file = path.join(directory, name); await fs.mkdir(path.dirname(file), {recursive: true})
    await fs.writeFile(file, value instanceof Uint8Array ? value : JSON.stringify(value))
  }
  await write(`${owned.MAP}/Map.json`, {width: 1, height: 1, startLocation: [10,12]})
  await write(`${owned.MAP}/Sector/0/0/Sector.json`, {tiles: Array.from({length: 64}, () => Array.from({length: 64}, () => ({type: 'Tile', resource: 'owned-floor'}))), lights: [], roof: []})
  await write('Prototypes/Pc/900001.json', {Base: {type: 'Pc', prototype: 900001, location: [0,0], offset: [0,0], flags: []},
    Critter: {flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0}})
  await write('16086.json', {Base: {prototype: 900001, location: [10,12]}})
  for (const [name, bytes] of source.files) await write(name, bytes)
  await write('rules/OriginalTownmaps.json', source.descriptor)
  t.after(async () => {
    for (const server of servers.reverse()) {server.io = undefined; await server.stop()}
    servers.length = 0; source.files.clear(); await fs.rm(directory, {recursive: true, force: true})
  })
  const owner = {data: {joined: true, role: 'owner'}}, observer = {data: {joined: true, role: 'observer'}}
  let id = 0
  const create = () => {const server = api.createAuthorityServer({dataPath: directory, mapId: owned.MAP, checkpointPath: path.join(directory, 'save.json')}); servers.push(server); return server}
  const command = (server: any, type: string, fields: object = {}, socket = owner) => server.command(socket, {version: 27, id: ++id, actorId: '0', type, ...fields})
  return {directory, create, command, owner, observer}
}
test('real authority privately reveals startup cell; observers and public snapshots receive no discovery or raster paths', async t => {
  const f = await fixture(t), server = f.create(); await server.loadWorld()
  const ack = await f.command(server, 'townmap'); assert.equal(ack.ok, true); assert.equal(ack.result.kind, 'townmap')
  assert.deepEqual(ack.result.selected.cells.map((row: any) => row.index), [6]); assert.equal(ack.result.selected.currentCell, 6)
  assert.equal(ack.mapId, owned.MAP); assert.equal(ack.scriptEpoch, server.scriptEpoch); assert.equal(ack.mapEpoch, server.mapEpoch)
  assert.equal((await f.command(server, 'townmap', {}, f.observer)).code, 'FORBIDDEN')
  const snapshot = JSON.stringify(server.getSnapshot())
  assert.equal(snapshot.includes('Townmaps/'), false); assert.equal(snapshot.includes('knownMaps'), false); assert.equal(snapshot.includes('townmaps'), false)
  assert.equal((await f.command(server, 'townmap', {townmapId: 2})).code, 'TOWNMAP_UNAVAILABLE')
  for (const townmapId of [0, .5, '1', undefined, 0x80000000]) assert.equal((await f.command(server, 'townmap', {townmapId})).code, 'INVALID_COMMAND')
})
test('private read remains available while paused or moving; physical movement reveals the next cell and sends only owner invalidation', async t => {
  const f = await fixture(t), server = f.create(); await server.loadWorld()
  server.paused = true; assert.equal((await f.command(server, 'townmap')).ok, true); server.paused = false
  const events: {room: string; event: string; data: any}[] = []
  server.io = {sockets: {sockets: new Map()}, to(room: string) {return {emit(event: string, data: unknown) {events.push({room, event, data})}}}}
  const move = await f.command(server, 'move', {target: [15,12]}); assert.equal(move.ok, true)
  assert.equal((await f.command(server, 'townmap')).ok, true); assert.equal(server.movement !== null, true)
  server.advanceMovement(server.movement.startedAt + 10000, false)
  const view = await f.command(server, 'townmap'); assert.deepEqual(view.result.selected.cells.map((row: any) => row.index), [6,7])
  const invalidations = events.filter(row => row.event === 'authority:townmap'); assert.equal(invalidations.length, 1)
  assert.equal(invalidations[0]!.room, 'authority:owner'); assert.deepEqual(Object.keys(invalidations[0]!.data).sort(), ['actorId','epoch','mapEpoch','mapId','revision','version'])
})
test('actual world checkpoint saves schema39, rewinds discoveries and rejects old/missing/invalid state without changing the world', async t => {
  const f = await fixture(t), server = f.create(); await server.loadWorld()
  const saved = server.createCheckpoint(); assert.equal(saved.version, 71); assert.match(saved.rulesVersion, /townmaps-relocations-jump-points-object-lights-object-terrain-runtime-references-source-ground-order-light-population-townmap-notes-skill-purchases-script-health-recovery-potions-eye-candy-item-decay-canonical-resources-item-spell-goals-live-casting-cancellation-realtime-actions-source-spell-world-source-pc-idle-checkpoints-junk-pile-maintenance-ordinary-item-actions-native-dialogue-rewards-original-script-loops-actor-metadata-native-vicinity-source-npc-idle-checkpoints-scalar-null-selectors-talk-hooks-queued-actor-turns-shared-animation-scheduler-npc-run-checkpoints-npc-movement-registry-source-equipment-source-npc-recurring-agendas-native-npc-pickup-targets-original-apprentice-training-source-pc-resting-standalone-source-resources-source-pc-nonfatal-script-damage-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-source-npc-portal-approach-script-portal-toggle-item-use-request-source-locks-starting-clothing-native-placement-pc-corpse-expiry-v102$/)
  assert.deepEqual(saved.townmaps.players[0].maps[0].cells, [6])
  await f.command(server, 'move', {target: [15,12]}); server.advanceMovement(server.movement.startedAt + 10000, false)
  assert.deepEqual(server.createCheckpoint().townmaps.players[0].maps[0].cells, [6,7])
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.deepEqual(server.createCheckpoint().townmaps.players[0].maps[0].cells, [6]); assert.deepEqual([server.player.base.location.x, server.player.base.location.y], [10,12])
  for (const change of [(value: any) => value.version = 36, (value: any) => delete value.townmaps,
    (value: any) => value.townmaps.players[0].maps[0].cells = [99], (value: any) => value.townmaps = null]) {
    const bad = structuredClone(saved); change(bad)
    assert.throws(() => server.validateCheckpoint(bad), /checkpoint/)
    assert.deepEqual(server.createCheckpoint().townmaps.players[0].maps[0].cells, [6])
  }
})
test('a later checkpoint failure rolls discovery back, and a fresh server restores exactly the saved discoveries', async t => {
  const f = await fixture(t), server = f.create(); await server.loadWorld()
  const saved = server.createCheckpoint()
  await f.command(server, 'move', {target: [15,12]}); server.advanceMovement(server.movement.startedAt + 10000, false)
  const candidate = server.validateCheckpoint(saved), original = server.scripts.restore
  server.scripts.restore = () => {throw Error('owned late checkpoint failure')}
  try {assert.throws(() => server.applyCheckpoint(candidate), /checkpoint/)} finally {server.scripts.restore = original}
  assert.deepEqual(server.createCheckpoint().townmaps.players[0].maps[0].cells, [6,7])
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], [15,12])
  await server.stop(); const fresh = f.create(); await fresh.loadWorld(); fresh.applyCheckpoint(fresh.validateCheckpoint(saved))
  assert.deepEqual(fresh.createCheckpoint().townmaps, saved.townmaps)
  assert.deepEqual((await f.command(fresh, 'townmap')).result.selected.cells.map((row: any) => row.index), [6])
})
