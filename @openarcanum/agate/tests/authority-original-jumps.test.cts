// SPDX-License-Identifier: GPL-3.0-or-later
// Real authority/Manager/travel with independent owned native-layout JMP bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const owned = require('../../../examples/travel-workshop/generate.cts')
const { parseOriginalPrototype } =
  require('@openarcanum/original-formats/maps/OriginalObject') as typeof import('@openarcanum/original-formats/maps/OriginalObject')
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {effectiveWading} from './shared/entity/EntityTerrain'; export {default as Location} from './shared/Location';
    export {default as Membership} from './server/authority/PartyMembership'; export {default as Ai} from './server/authority/AuthorityAi';
    export {default as AuthorityTravel} from './server/authority/AuthorityTravel';
    export {loadOriginalJumpPointContent} from './server/authority/OriginalJumpPointContent';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-original-jumps.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
interface Resources {
  server: any
  directory: string | null
}
async function dispose(resources: Resources) {
  const server = resources.server,
    directory = resources.directory
  resources.server = null
  resources.directory = null
  if (server) {
    server.io = undefined
    await server.stop()
  }
  if (directory) await fs.rm(directory, { recursive: true, force: true })
}
type Edit = (directory: string, document: any) => Promise<void>
const hash = (raw: Uint8Array) => crypto.createHash('sha256').update(raw).digest('hex')
const position = (entity: any) => [entity.base.location.x, entity.base.location.y]
const known = (server: any) => server.townmaps.snapshot().players[0].maps
const pointKey = (point: readonly number[]) => point.join(',')
interface Row {
  source: readonly [number, number]
  map: number
  destination: readonly [number, number]
  flags?: number
  padding4?: number
  padding20?: number
}
/** Encode independently: JMP stores original X/Y, while all rows here use the
 * engine's runtime [originalY,originalX] coordinates. */
function jumpBytes(rows: readonly Row[]): Buffer {
  const raw = Buffer.alloc(4 + 32 * rows.length)
  raw.writeInt32LE(rows.length)
  rows.forEach((row, index) => {
    const at = 4 + 32 * index
    raw.writeUInt32LE((row.flags ?? 0) >>> 0, at)
    raw.writeUInt32LE((row.padding4 ?? 0) >>> 0, at + 4)
    raw.writeUInt32LE(row.source[1], at + 8)
    raw.writeUInt32LE(row.source[0], at + 12)
    raw.writeInt32LE(row.map, at + 16)
    raw.writeUInt32LE((row.padding20 ?? 0) >>> 0, at + 20)
    raw.writeUInt32LE(row.destination[1], at + 24)
    raw.writeUInt32LE(row.destination[0], at + 28)
  })
  return raw
}
const campRows = (): Row[] => [
  { source: [3, 1], map: 2, destination: [3, 9] },
  { source: [1, 10], map: -1, destination: [12, 10] },
]
async function writeRows(directory: string, document: any, mapId: string, rows: readonly Row[]) {
  const ref = document.maps.find((row: any) => row.mapId === mapId).jumps,
    raw = jumpBytes(rows)
  await fs.writeFile(path.join(directory, ref.path), raw)
  ref.sha256 = hash(raw)
}
async function fixture(t: import('node:test').TestContext, edit?: Edit) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const resources: Resources = {
    server: null,
    directory: await fs.mkdtemp(path.join(scratch, 'authority-original-jumps-')),
  }
  t.after(() => dispose(resources))
  const directory = resources.directory!
  try {
    await fs.cp(path.join(root, 'examples/travel-workshop/data'), directory, { recursive: true })
    const rulePath = path.join(directory, 'rules/OriginalJumpPoints.json'),
      document = JSON.parse(await fs.readFile(rulePath, 'utf8'))
    if (edit) {
      await edit(directory, document)
      await fs.writeFile(rulePath, JSON.stringify(document))
    }
    resources.server = api.createAuthorityServer({
      dataPath: directory,
      mapId: owned.CAMP_MAP,
      checkpointPath: path.join(directory, 'saved.json'),
    })
    await resources.server.loadWorld()
    const emitted: { room: string; event: string; data: any }[] = []
    resources.server.io = {
      sockets: { sockets: new Map() },
      to(room: string) {
        return {
          emit(event: string, data: unknown) {
            emitted.push({ room, event, data })
          },
        }
      },
    }
    const owner = { data: { joined: true, role: 'owner' } }
    const command = (type: string, fields: object = {}) => {
      const server = resources.server
      return server.command(owner, {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...fields,
      })
    }
    const finish = () => {
      const server = resources.server
      if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    }
    const move = async (target: readonly [number, number]) => {
      const result = await command('move', { target })
      assert.equal(result.ok, true, JSON.stringify(result))
      finish()
      return result
    }
    const go = async (id: string) => {
      const server = resources.server,
        result = await command('travel', { targetId: id, expectedRevision: server.revision })
      assert.equal(result.ok, true, JSON.stringify(result))
      finish()
      return result
    }
    return {
      get server() {
        return resources.server
      },
      directory,
      document,
      command,
      finish,
      move,
      go,
      emitted,
      dispose: () => dispose(resources),
    }
  } catch (error) {
    await dispose(resources)
    throw error
  }
}

test('walking original source jump tiles preserves live identity and refreshes destination terrain and private discovery', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    manager = s.world.entityManager,
    ownership = s.ownership,
    scripts = s.scripts,
    identity = s.contentIdentity
  const relic = ownership.items.get(owned.RELIC_ID).entity,
    camp = s.map,
    lease = manager.captureEntityAllocation(actor)
  await f.move(owned.CAMP_JUMP_LOCATION)
  assert.equal(s.lastCommand.status, 'completed')
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(actor), owned.CAMP_JUMP_DESTINATION)
  assert.equal(
    actor === s.player && manager === s.world.entityManager && ownership === s.ownership && scripts === s.scripts,
    true,
    'world services and PC allocations survive',
  )
  assert.equal(ownership.items.get(owned.RELIC_ID).entity === relic, true, 'the relic remains the same allocation')
  assert.equal(lease.isCurrent(), true)
  assert.equal(api.effectiveWading(actor), true)
  assert.equal(actor.base.flags.has('Wading'), false)
  assert.equal(s.contentIdentity, identity)
  assert.equal(
    s.map.getTile(...owned.CAMP_JUMP_DESTINATION).Pc['0'] === actor,
    true,
    'destination occupancy is canonical',
  )
  assert.equal(camp.getTile(...owned.CAMP_JUMP_LOCATION).Pc?.['0'] === undefined, true, 'source jump tile is vacated')
  assert.equal(
    known(s).some((row: any) => row.id === 2 && row.cells.length > 0),
    true,
  )
  const privateView = await f.command('townmap')
  assert.equal(privateView.ok, true)
  assert.equal(privateView.result.selected.id, 2)
  assert.equal(Object.hasOwn(s.getSnapshot(), 'townmaps'), false, 'public world snapshot omits character discovery')
  await f.move(owned.RETURN_JUMP_LOCATION)
  assert.equal(s.map === camp && s.player === actor, true, 'return reuses the original map and PC')
  assert.deepEqual(position(actor), owned.RETURN_JUMP_DESTINATION)
  assert.equal(api.effectiveWading(actor), false)
  assert.equal(lease.isCurrent(), true)
})

test('advertised source exits use JMP runtime IDs and -1 relocates within the current map', async t => {
  const f = await fixture(t),
    s = f.server,
    actor = s.player,
    projection = s.travel.projection()
  assert.equal(
    projection.targets.some(
      (row: any) => row.id === owned.CAMP_JUMP_ID && row.destinationMapId === owned.EXPEDITION_MAP,
    ),
    true,
  )
  assert.equal(
    projection.targets.some((row: any) => row.id === owned.SAME_MAP_JUMP_ID && row.destinationMapId === owned.CAMP_MAP),
    true,
  )
  assert.equal(
    projection.targets.some((row: any) => row.id === owned.CAMP_EXIT_ID),
    true,
    'authored exits coexist at other tiles',
  )
  await f.go(owned.SAME_MAP_JUMP_ID)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(actor), owned.SAME_MAP_JUMP_DESTINATION)
  assert.equal(api.effectiveWading(actor), true)
  await f.go(owned.CAMP_JUMP_ID)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(actor), owned.CAMP_JUMP_DESTINATION)
  await f.go(owned.RETURN_JUMP_ID)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(actor), owned.RETURN_JUMP_DESTINATION)
  assert.equal(
    f.emitted.some(row => row.event === 'authority:presentation'),
    false,
    'jump tiles do not forge script messages or callbacks',
  )
})

test('serialized first duplicate wins while raw flags and opaque padding do not gate original jump activation', async t => {
  const f = await fixture(t, async (directory, document) => {
      const first = campRows()[0]!
      first.flags = 0xffffffff
      first.padding4 = 0x12345678
      first.padding20 = 0x87654321
      await writeRows(directory, document, owned.CAMP_MAP, [
        first,
        { source: first.source, map: -1, destination: [12, 10], flags: 0 },
        campRows()[1]!,
      ])
    }),
    s = f.server
  const matches = s.travel
    .projection()
    .targets.filter((row: any) => pointKey(row.location) === pointKey(owned.CAMP_JUMP_LOCATION))
  assert.equal(matches.length, 1)
  assert.equal(matches[0].id, owned.CAMP_JUMP_ID)
  assert.equal(matches[0].destinationMapId, owned.EXPEDITION_MAP)
  await f.move(owned.CAMP_JUMP_LOCATION)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(s.player), owned.CAMP_JUMP_DESTINATION)
})

test('uncovered native destinations are not advertised and walking preserves the completed source step and terrain', async t => {
  const f = await fixture(t, async (directory, document) => {
      await writeRows(directory, document, owned.CAMP_MAP, [
        { source: [12, 10], map: 77, destination: [3, 9] },
        campRows()[1]!,
      ])
    }),
    s = f.server,
    camp = s.map,
    actor = s.player
  assert.equal(
    s.travel.projection().targets.some((row: any) => row.id === owned.CAMP_JUMP_ID),
    false,
  )
  const unavailable = await f.command('travel', { targetId: owned.CAMP_JUMP_ID, expectedRevision: s.revision })
  assert.equal(unavailable.ok, false)
  await f.move([12, 10])
  assert.equal(s.lastCommand.status, 'interrupted')
  assert.equal(s.lastCommand.code, 'TRAVEL_UNAVAILABLE')
  assert.equal(s.map === camp && s.player === actor, true, 'failed destination leaves the completed source placement')
  assert.deepEqual(position(actor), [12, 10])
  assert.equal(camp.getTile(12, 10).Pc['0'] === actor, true)
  assert.equal(api.effectiveWading(actor), true, 'source wet step is not undone')
  assert.equal(
    known(s).some((row: any) => row.id === 2),
    false,
  )
  assert.equal(s.movement === null, true)
  assert.equal(
    f.emitted.some(row => row.event === 'authority:presentation'),
    false,
  )
})

test('empty complete JMP files bind both maps without inventing exits', async t => {
  const f = await fixture(t, async (directory, document) => {
      await writeRows(directory, document, owned.CAMP_MAP, [])
      await writeRows(directory, document, owned.EXPEDITION_MAP, [])
    }),
    s = f.server
  assert.deepEqual(
    s.travel.projection().targets.map((row: any) => row.id),
    [owned.CAMP_EXIT_ID],
  )
  await f.move(owned.CAMP_JUMP_LOCATION)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(s.player), owned.CAMP_JUMP_LOCATION)
  assert.equal(s.lastCommand.status, 'completed')
})

test('partial or mismatched source coverage and changed source hashes fail real-world admission', async t => {
  for (const kind of ['missing-map', 'map-key', 'hash'] as const) {
    await assert.rejects(
      fixture(t, async (directory, document) => {
        if (kind === 'missing-map') document.maps.pop()
        if (kind === 'map-key') {
          const travelPath = path.join(directory, 'rules/Travel.json'),
            travel = JSON.parse(await fs.readFile(travelPath, 'utf8'))
          travel.maps[0].mapListId = 5010
          await fs.writeFile(travelPath, JSON.stringify(travel))
        }
        if (kind === 'hash') {
          const raw = jumpBytes(campRows())
          raw.writeUInt32LE(7, 4)
          await fs.writeFile(path.join(directory, document.maps[0].jumps.path), raw)
        }
      }),
      /jump.point|Jump.point|source hash|source coverage|declared travel world/,
    )
  }
})

test('an authored tile exit conflicting with an original first match rejects instead of overriding native order', async t => {
  await assert.rejects(
    fixture(t, async directory => {
      const filename = path.join(directory, 'rules/Travel.json'),
        travel = JSON.parse(await fs.readFile(filename, 'utf8'))
      travel.exits.push({
        id: 'travel:owned-conflict',
        mapId: owned.CAMP_MAP,
        location: owned.CAMP_JUMP_LOCATION,
        destinationMapId: owned.CAMP_MAP,
        destination: [3, 5],
        activation: 'tile',
        label: 'Owned conflicting exit',
      })
      await fs.writeFile(filename, JSON.stringify(travel))
    }),
    /conflict.*original|authored exit conflicts/i,
  )
})

test('raw JMP content participates in save identity even when changed flags leave activation unchanged', async t => {
  const first = await fixture(t),
    saved = structuredClone(first.server.createCheckpoint()),
    identity = first.server.contentIdentity
  await first.dispose()
  await new Promise<void>(resolve => setImmediate(resolve))
  const changed = await fixture(t, async (directory, document) => {
      const rows = campRows()
      rows[0]!.flags = 0x80
      await writeRows(directory, document, owned.CAMP_MAP, rows)
    }),
    s = changed.server
  assert.equal(s.contentIdentity !== identity, true, 'raw source change changes content identity')
  assert.throws(() => s.validateCheckpoint(saved), /content|incompatible|checkpoint/i)
  await changed.move(owned.CAMP_JUMP_LOCATION)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
})

test('NPC tile-arrival hooks do not activate PC jump points', async t => {
  const f = await fixture(t),
    s = f.server,
    npc = [...s.world.entityManager.entities.values()].find(
      (entity: any) => entity.sourcePath === owned.GUIDE_ID,
    ) as any
  const origin = position(npc),
    arrival = owned.CAMP_JUMP_LOCATION,
    actor = s.player,
    ai = s.ais.get(owned.CAMP_MAP)
  const onArrival = Reflect.get(ai, 'onTileArrival')
  assert.equal(typeof onArrival, 'function')
  s.map.moveEntity(npc, new api.Location(origin), new api.Location(arrival))
  npc.base.location.set(arrival)
  onArrival.call(ai, npc, arrival)
  assert.equal(npc.map === s.map && actor === s.player, true)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(npc), arrival)
  assert.deepEqual(position(actor), owned.PLAYER_START)
  assert.equal(api.effectiveWading(npc), false)
  assert.equal(s.map.getTile(...arrival).Npc[npc.id] === npc, true, 'NPC remains at the source jump tile')
})

const jumpAtPlayerSpawn: Edit = async (directory, document) => {
  const rows = campRows()
  rows[0]!.source = owned.PLAYER_START
  await writeRows(directory, document, owned.CAMP_MAP, rows)
}

test('prepared actual source travel rejects superseded PC registration before placement', async t => {
  const f = await fixture(t, jumpAtPlayerSpawn),
    s = f.server,
    travel = s.travel,
    actor = s.player,
    manager = s.world.entityManager,
    camp = s.map
  const target = travel.target(owned.CAMP_JUMP_ID)
  assert.equal(!!target, true)
  const pending = travel.prepareExit(target),
    lease = manager.captureEntityAllocation(actor)
  manager.clearEntities()
  assert.equal(lease.isCurrent(), false, 'the Manager retired the live registration')
  assert.throws(() => pending.apply(), /allocation|superseded|authority world/)
  assert.equal(actor.map === camp && s.map === camp, true)
  assert.deepEqual(position(actor), owned.PLAYER_START)
})

test('prepared actual source travel rejects a disposed service before placement', async t => {
  const f = await fixture(t, jumpAtPlayerSpawn),
    s = f.server,
    travel = s.travel,
    actor = s.player,
    camp = s.map
  const disposed = travel.prepareExit(travel.target(owned.CAMP_JUMP_ID))
  travel.dispose()
  assert.throws(() => disposed.apply(), /disposed/)
  assert.throws(() => travel.projection(), /disposed/)
  assert.equal(actor.map === camp && s.map === camp, true)
  assert.deepEqual(position(actor), owned.PLAYER_START)
})

test('actual-world fallback travel guards prepared apply and rollback without a party-placement host', async t => {
  const f = await fixture(t, jumpAtPlayerSpawn),
    s = f.server,
    actor = s.player,
    manager = s.world.entityManager,
    camp = s.map
  const content = Reflect.get(s.travel, 'jumpContent')
  assert.equal(content?.profile, 'native-map-jmp-v1')
  const create = () =>
    new api.AuthorityTravel(s.travel.rules, s.maps, actor, {
      jumpPoints: content,
      activeMap: () => s.map,
      blocked: () => false,
      activate: (map: any) => s.prepareActivation(map),
      canTravel: () => true,
    })
  // Deliberately omit preparePartyTravel: these are the actual source-bound
  // service's independent prepareActorPlacement/activation fallback methods.
  const disposedService = create(),
    disposed = disposedService.prepareExit(disposedService.target(owned.CAMP_JUMP_ID))
  disposedService.dispose()
  assert.throws(() => disposed.apply(), /disposed/)
  assert.throws(() => disposed.rollback(), /disposed/)
  assert.equal(actor.map === camp && s.map === camp, true, 'disposal prevents fallback placement')
  assert.deepEqual(position(actor), owned.PLAYER_START)
  const service = create(),
    pending = service.prepareExit(service.target(owned.CAMP_JUMP_ID))
  const lease = manager.captureEntityAllocation(actor)
  try {
    manager.clearEntities()
    assert.equal(lease.isCurrent(), false, 'the Manager retired the live registration')
    assert.throws(() => pending.apply(), /allocation|superseded|authority world/)
    assert.throws(() => pending.rollback(), /allocation|superseded|authority world/)
  } finally {
    service.dispose()
  }
  assert.equal(actor.map === camp && s.map === camp, true, 'superseded registration prevents fallback placement')
  assert.deepEqual(position(actor), owned.PLAYER_START)
  assert.equal(camp.getTile(...owned.PLAYER_START).Pc['0'] === actor, true, 'source occupancy is retained')
  assert.equal(
    s.maps.get(owned.EXPEDITION_MAP).getTile(...owned.CAMP_JUMP_DESTINATION).Pc?.['0'] === undefined,
    true,
    'destination stays empty',
  )
})

test('real travelling party and item allocations survive source-backed exits', async t => {
  const f = await fixture(t),
    s = f.server,
    npc = [...s.world.entityManager.entities.values()].find(
      (entity: any) => entity.sourcePath === owned.GUIDE_ID,
    ) as any
  const definitions = [
    {
      objectId: owned.GUIDE_ID,
      policy: 'engine-hybrid-follow-v1',
      home: position(npc),
      label: 'Owned jump traveller',
      followDistance: 1,
      commandRange: 32,
      stepGameMs: 80,
      thinkGameMs: 80,
      switchMargin: 0.1,
      minCommitGameMs: 80,
    },
  ]
  const aiRules = JSON.parse(await fs.readFile(path.join(f.directory, 'rules/AiProfiles.json'), 'utf8'))
  for (const [id, old] of s.ais as Map<string, any>) {
    const replacement = new api.Ai(
      s.maps.get(id),
      aiRules,
      new Map([['0', s.player]]),
      Reflect.get(old, 'isOpaque'),
      Reflect.get(old, 'navigation'),
      Reflect.get(old, 'reviewedBindings'),
      Reflect.get(old, 'combat'),
      definitions,
      undefined,
      Reflect.get(old, 'onTileArrival'),
    )
    old.dispose()
    s.ais.set(id, replacement)
  }
  s.ai = s.ais.get(s.mapId)
  const party = new api.Membership([
    { id: '0', type: 'Pc' },
    { id: owned.GUIDE_ID, type: 'Npc' },
  ])
  const membership = party.prepareBatch([{ kind: 'join', npcId: owned.GUIDE_ID, leaderId: '0', mode: 'force' }])
  const migration = api.Ai.prepareWorldFollowers(s.ais, membership.candidate, s.scripts.clockMs)
  membership.apply()
  migration.apply()
  s.originalSocial = { party, finalizeDraft() {} }
  const actor = s.player,
    relic = s.ownership.items.get(owned.RELIC_ID).entity
  await f.go(owned.CAMP_JUMP_ID)
  assert.equal(npc.map === actor.map && actor === s.player, true)
  assert.equal(api.effectiveWading(npc), true)
  assert.equal(api.effectiveWading(actor), true)
  assert.equal(
    s.ownership.items.get(owned.RELIC_ID).entity === relic,
    true,
    'unmoved source item retains its allocation',
  )
  await f.go(owned.RETURN_JUMP_ID)
  assert.equal(npc.map === actor.map, true)
  assert.equal(api.effectiveWading(npc), false)
})

test('same and fresh checkpoints preserve jump destination state without re-exploration', async t => {
  const persisted = await fixture(t),
    p = persisted.server
  await persisted.go(owned.CAMP_JUMP_ID)
  const saved = structuredClone(p.createCheckpoint()),
    identity = p.contentIdentity
  saved.objectTerrain.objects.find((row: any) => row.id === '0').wading = false
  saved.townmaps.players[0].maps = [{ id: 1, cells: [36] }]
  await persisted.go(owned.RETURN_JUMP_ID)
  p.applyCheckpoint(p.validateCheckpoint(saved))
  assert.equal(p.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(p.player), owned.CAMP_JUMP_DESTINATION)
  assert.equal(api.effectiveWading(p.player), false)
  assert.deepEqual(known(p), [{ id: 1, cells: [36] }])
  await persisted.dispose()
  await new Promise<void>(resolve => setImmediate(resolve))
  const fresh = await fixture(t),
    reopened = fresh.server
  assert.equal(reopened.contentIdentity, identity)
  reopened.applyCheckpoint(reopened.validateCheckpoint(saved))
  assert.equal(reopened.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(reopened.player), owned.CAMP_JUMP_DESTINATION)
  assert.equal(api.effectiveWading(reopened.player), false)
  assert.deepEqual(known(reopened), [{ id: 1, cells: [36] }])
})

// The ordering world uses real SEC suppliers and one inert Scenery record per
// map to give the Reference registry genuine admitted source rows.
const ORDER_START = [63, 5] as const,
  ORDER_JUMP = [64, 5] as const,
  ORDER_ARRIVAL = [66, 8] as const
const ORDER_MESSAGE = 'Owned source jump tile committed'
type CompetingTeleport = 'none' | 'runtime-valid' | 'runtime-uncovered' | 'original-uncovered'
interface OrderOptions {
  competing?: CompetingTeleport
  sectorFault?: boolean
  uncovered?: boolean
}
const scriptValue = (server: any, id: number) => server.scripts.snapshot().engine.shared.variables[`arcanum:${id}`] ?? 0
const tileMarkers = (server: any) => Reflect.get(server, 'tileScripts').snapshot().modifiedTiles
const sectorMarkers = (server: any) => Reflect.get(server, 'sectorScripts').snapshot().modifiedSectors
function orderScript(id: number, body: string): string {
  return `// SPDX-License-Identifier: GPL-3.0-or-later
import {defineScript, flow} from '@openarcanum/script-api'

export default defineScript({apiVersion:1,id:'arcanum:${id}',name:'Owned original jump ordering ${id}',realm:'server',
  entryPoints:{0(ctx){
    if(ctx.attachee!==null || ctx.extra!==null || ctx.triggerer?.id!=='0' || ctx.triggerer.type!=='Pc') {
      throw new Error('Wrong original jump position invocation')
    }
    ${body}
    return flow.skipDefault()
  }}
})
`
}
function orderScripts(options: OrderOptions): [number, string][] {
  const competing = options.competing ?? 'none'
  const teleport =
    competing === 'runtime-valid'
      ? `ctx.game.teleport(ctx.triggerer!,${JSON.stringify(owned.CAMP_MAP)},[20,20])`
      : competing === 'runtime-uncovered'
        ? `ctx.game.teleport(ctx.triggerer!,'Uncovered owned map',[20,20])`
        : competing === 'original-uncovered'
          ? `ctx.game.actions.teleport(ctx.triggerer!,5199,20,20)`
          : ''
  return [
    [
      42,
      orderScript(
        42,
        `
    if(ctx.attachment.counter(0).value!==17) throw new Error('Tile header was rebound')
    ctx.shared.variable(1).value=ctx.number(ctx.shared.variable(1))+1
    ctx.shared.variable(9).value=ctx.number(ctx.shared.variable(9))*10+1
    ctx.shared.variable(11).value=ctx.triggerer!.location![0]
    ctx.attachment.counter(0).value=99
    ctx.game.actions.removeThisScript()
    ctx.ui.message('${ORDER_MESSAGE}',ctx.triggerer!.id)
    ${teleport}`,
      ),
    ],
    [43, orderScript(43, `ctx.shared.variable(91).value=ctx.number(ctx.shared.variable(91))+1`)],
    [
      44,
      orderScript(
        44,
        `
    ctx.shared.variable(2).value=ctx.number(ctx.shared.variable(2))+1
    ctx.shared.variable(3).value=ctx.attachment.counter(0).value
    ctx.shared.variable(9).value=ctx.number(ctx.shared.variable(9))*10+2
    ctx.shared.variable(12).value=ctx.triggerer!.location![0]
    ctx.attachment.counter(0).value=ctx.attachment.counter(0).value+1
    ${
      options.sectorFault
        ? `ctx.ui.message('Owned failed sector must roll back',ctx.triggerer!.id)
    ctx.game.random(1,100)
    ctx.at(7,'owned-late-sector-fault')
    ctx.game.actions.getStoryState(ctx.localNumber(0))`
        : ''
    }`,
      ),
    ],
    [45, orderScript(45, `ctx.shared.variable(92).value=ctx.number(ctx.shared.variable(92))+1`)],
  ]
}
async function orderFixture(t: import('node:test').TestContext, options: OrderOptions = {}) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const resources: Resources = {
    server: null,
    directory: await fs.mkdtemp(path.join(scratch, 'authority-original-jump-order-')),
  }
  t.after(() => dispose(resources))
  const directory = resources.directory!
  try {
    const base = path.join(root, '@openarcanum/asset-converter/dist/src/maps')
    const writer = require(path.join(base, 'OriginalRegionWriter.cjs')),
      maps = require(path.join(base, 'OriginalMap.cjs'))
    const ground = require(path.join(base, 'OriginalGroundArt.cjs')),
      aggregate = require(path.join(base, 'OriginalMobileAggregate.cjs'))
    const { encodeSourceHistoryScenery } =
      require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
    const sceneryAid = 0x20000000,
      scenerySource = {
        sourceEntry: 'Owned/proto/history-scenery.pro',
        bytes: encodeSourceHistoryScenery('prototype', { CURRENT_AID: sceneryAid, AID: sceneryAid, SCENERY_FLAGS: 1 }),
      }
    const sceneryPrototype = parseOriginalPrototype(scenerySource.bytes, scenerySource.sourceEntry)
    const sceneryRecord = encodeSourceHistoryScenery('static', {
      LOCATION: { kind: 'int64', low: 10, high: 10 },
      FLAGS: 1 << 10,
    })
    const files = new Map<string, Buffer>(),
      put = (name: string, value: unknown) => {
        const raw =
          typeof value === 'string'
            ? Buffer.from(value)
            : value instanceof Uint8Array
              ? Buffer.from(value)
              : Buffer.from(JSON.stringify(value))
        files.set(name, raw)
        return { path: name, sha256: hash(raw) }
      }
    const words = (values: readonly number[]) => {
      const raw = Buffer.alloc(values.length * 4)
      values.forEach((value, index) => raw.writeUInt32LE(value >>> 0, index * 4))
      return raw
    }
    const mapList = Buffer.from(`{5000}{${owned.CAMP_MAP},5,63,Type:START_MAP}\n{5001}{${owned.EXPEDITION_MAP},8,66}\n`)
    const registry = maps.parseOriginalMapList(mapList, 'Owned/rules/MapList.mes'),
      sourceMaps: object[] = [],
      jumpMaps: object[] = []
    const tileAid = ground.encodeOriginalGroundArtId({
      type: 0,
      base: 0,
      transition: 0,
      points: 15,
      random: 0,
      outdoor: 1,
      flippableBase: 1,
      flippableTransition: 1,
      palette: 0,
      opaque: 0,
      flip: 0,
    })
    for (const [mapIndex, mapId] of [owned.CAMP_MAP, owned.EXPEDITION_MAP].entries()) {
      const originalPrefix = `Owned/maps/${mapId}/`
      const sectors = [0, 1].map(runtimeSectorX => {
        const nodes: number[][] = []
        const objects = runtimeSectorX === 0 ? [sceneryRecord] : []
        if (runtimeSectorX === 1) {
          nodes.push([0, 5, 8, 0x44332211, mapIndex === 0 ? 42 : 43, 0])
          // Distinct source and destination entry coordinates detect both an
          // accidental current-map lookup and an extra destination Use pass.
          if (mapIndex === 1) nodes.push([0, 2 * 64 + 8, 0, 0, 43, 0])
        }
        return {
          sourceEntry: `${originalPrefix}${(BigInt(runtimeSectorX) << 26n).toString()}.sec`,
          bytes: Buffer.concat([
            words([0]),
            words(Array.from({ length: 4096 }, () => tileAid)),
            words([1, 0xaa0002, nodes.length]),
            ...nodes.map(words),
            words(runtimeSectorX === 1 ? [8, 0x44332211, mapIndex === 0 ? 44 : 45] : [0, 0, 0]),
            ...objects,
            words([objects.length]),
          ]),
        }
      })
      const mobile = {
        sourceEntry: `Owned/maps/${aggregate.originalMobileAggregateBasename(mapId)}`,
        bytes: Buffer.from('102132435465768798a9bacbdcedfe0f', 'hex'),
      }
      // Original PRP X/Y become the runtime's two horizontal SECs through
      // the writer and legacy Map.json/GameMap axis boundary together.
      const properties = Buffer.alloc(24)
      properties.writeBigInt64LE(64n, 8)
      properties.writeBigInt64LE(128n, 16)
      const output = writer.prepareOriginalNativeAggregateRegion({
        sourceProfile: 'owned-jump-ordering',
        mapName: mapId,
        registry,
        propertiesSource: { sourceEntry: `${originalPrefix}map.prp`, bytes: properties },
        sectorSources: sectors,
        aggregateSource: mobile,
        prototypes: new Map([[sceneryPrototype.prototype, sceneryPrototype]]),
        loadedSectorRegion: { x: 0, y: 0, width: 2, height: 1 },
        startLocation: mapIndex === 0 ? ORDER_START : ORDER_ARRIVAL,
        tileNames: ground.parseOriginalTileNames('{0}{aaa/n 0}'),
        facadeNames: ground.parseOriginalFacadeNames('{0}{OwnedFacade}'),
        resolveArt: (raw: number) => {
          assert.equal(raw, sceneryAid)
          return {
            sourceEntry: 'art/owned/history-scenery.ART',
            resourcePath: 'Original/owned/history-scenery',
            visual: {
              type: 'Scenery',
              artIdentityVersion: 1,
              resourcePath: 'Original/owned/history-scenery',
              rawId: raw,
              stage: 'North',
              frame: 0,
            },
            provenance: { owned: true },
          }
        },
      })
      for (const [name, raw] of output.files) files.set(name, Buffer.from(raw))
      const sources = [...sectors, mobile, scenerySource].map((source, index) => ({
        ...put(`source/order/${mapIndex}/${index}.bin`, source.bytes),
        sourceEntry: source.sourceEntry,
      }))
      sourceMaps.push({ mapId, census: put(`${mapId}/OriginalGroundCensus.json`, output.groundCensus), sources })
      const rows: Row[] =
        mapIndex === 0 ? [{ source: ORDER_JUMP, map: options.uncovered ? 77 : 2, destination: ORDER_ARRIVAL }] : []
      jumpMaps.push({
        mapId,
        mapListKey: 5000 + mapIndex,
        jumps: { ...put(`source/order/${mapIndex}/map.jmp`, jumpBytes(rows)), sourceEntry: `${originalPrefix}map.jmp` },
      })
    }
    put('rules/OriginalGroundSources.json', {
      format: 'openarcanum-original-ground-sources',
      version: 2,
      maps: sourceMaps,
    })
    put('rules/OriginalJumpPoints.json', {
      format: 'openarcanum-original-jump-points',
      version: 1,
      profile: 'native-map-jmp-v1',
      mapList: { ...put('source/order/MapList.mes', mapList), sourceEntry: 'Owned/rules/MapList.mes' },
      maps: jumpMaps,
    })
    put('rules/Travel.json', {
      format: 'openarcanum-travel',
      version: 1,
      entryMapId: owned.CAMP_MAP,
      maps: [
        { id: owned.CAMP_MAP, mapListId: 5000 },
        { id: owned.EXPEDITION_MAP, mapListId: 5001 },
      ],
      exits: [],
    })
    for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json'])
      files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
    const equipment = JSON.parse(
      await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
    )
    equipment.items = []
    put('rules/Equipment.json', equipment)
    const { transform } = await import('esbuild'),
      entries: object[] = []
    for (const [id, readable] of orderScripts(options)) {
      const compiled = await transform(readable, {
        loader: 'ts',
        format: 'cjs',
        platform: 'node',
        target: 'node24',
        sourcefile: `owned-jump-${id}.ts`,
      })
      put(`scripts/source/${id}.ts`, readable)
      put(`scripts/modules/${id}.cjs`, compiled.code)
      entries.push({
        id: `arcanum:${id}`,
        realm: 'server',
        source: `source/${id}.ts`,
        compiled: `modules/${id}.cjs`,
        sourceSha256: hash(Buffer.from(readable)),
        sha256: hash(Buffer.from(compiled.code)),
      })
    }
    put('scripts/manifest.json', { apiVersion: 1, scripts: entries, files: [] })
    put('rules/ScriptModule.json', {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/manifest.json',
    })
    for (const [name, raw] of files) {
      const filename = path.join(directory, name)
      await fs.mkdir(path.dirname(filename), { recursive: true })
      await fs.writeFile(filename, raw)
    }
    const events: { room: string; event: string; data: any }[] = []
    const owner = { data: { joined: true, role: 'owner' } },
      observer = { data: { joined: true, role: 'observer' } }
    const create = async () => {
      resources.server = api.createAuthorityServer({
        dataPath: directory,
        mapId: owned.CAMP_MAP,
        checkpointPath: path.join(directory, 'saved.json'),
      })
      await resources.server.loadWorld()
      const admittedMaps = resources.server.referenceSourceRows.rows
        .filter((row: any) => row.kind === 'static')
        .map((row: any) => row.mapId)
      assert.deepEqual(
        admittedMaps.sort(),
        [owned.CAMP_MAP, owned.EXPEDITION_MAP].sort(),
        'both maps admit their owned static source row',
      )
      resources.server.io = {
        sockets: { sockets: new Map() },
        to(room: string) {
          return {
            emit(event: string, data: unknown) {
              events.push({ room, event, data })
            },
          }
        },
      }
      return resources.server
    }
    await create()
    const command = (type: string, fields: object = {}) => {
      const server = resources.server
      return server.command(owner, {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...fields,
      })
    }
    const move = async (target: readonly [number, number]) => {
      const accepted = await command('move', { target: [...target] })
      assert.equal(accepted.ok, true, JSON.stringify(accepted))
      const server = resources.server
      if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
      return accepted
    }
    return {
      get server() {
        return resources.server
      },
      command,
      move,
      events,
      observer,
      create,
      stop: async () => {
        const server = resources.server
        resources.server = null
        if (server) {
          server.io = undefined
          await server.stop()
        }
      },
    }
  } catch (error) {
    await dispose(resources)
    throw error
  }
}
function assertNoDestinationUse(server: any): void {
  assert.equal(scriptValue(server, 91), 0, 'destination tile Use did not run')
  assert.equal(scriptValue(server, 92), 0, 'destination sector Use did not run')
}
function assertCommittedSource(server: any): void {
  assert.equal(scriptValue(server, 1), 1)
  assert.equal(scriptValue(server, 2), 1)
  assert.equal(scriptValue(server, 9), 12, 'source tile then sector execute in order')
  assert.equal(scriptValue(server, 11), ORDER_JUMP[0])
  assert.equal(scriptValue(server, 12), ORDER_JUMP[0], 'both callbacks see the source pose')
  assert.deepEqual(tileMarkers(server), [{ mapId: owned.CAMP_MAP, location: [...ORDER_JUMP] }])
  const dirty = sectorMarkers(server)
  assert.equal(dirty.length, 1)
  assert.equal(dirty[0].mapId, owned.CAMP_MAP)
  assert.deepEqual(dirty[0].sector, [1, 0])
  assert.equal(dirty[0].header.scriptId, 'arcanum:44')
  assert.deepEqual(dirty[0].header.counters, [18, 34, 51, 68])
  assertNoDestinationUse(server)
}

test('native jump runs byte-backed source tile and sector Use before travel and never runs destination Use', async t => {
  const f = await orderFixture(t),
    s = f.server,
    actor = s.player,
    lease = s.world.entityManager.captureEntityAllocation(actor)
  assert.equal(s.map.width, 2)
  assert.equal(s.map.height, 1)
  assert.deepEqual(s.map.loadedSectorRegion, { x: 0, y: 0, width: 2, height: 1 })
  await f.move([65, 5])
  assert.equal(s.lastCommand.status, 'completed')
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(actor), [...ORDER_ARRIVAL])
  assert.equal(s.player === actor, true, 'source callbacks and travel retain the PC')
  assert.equal(lease.isCurrent(), true)
  assert.equal(s.movement === null, true, 'the remaining source route is cancelled')
  assertCommittedSource(s)
  const messages = f.events.filter(row => row.event === 'authority:presentation')
  assert.equal(messages.length, 1)
  assert.equal(messages[0].room, 'authority:owner')
  assert.equal(messages[0].data.text, ORDER_MESSAGE)
  const serialized = JSON.stringify(s.getSnapshot(f.observer))
  assert.equal(
    serialized.includes(ORDER_MESSAGE) || serialized.includes('modifiedSectors') || serialized.includes('arcanum:1'),
    false,
    'public observers receive no private source effects',
  )
})

for (const competing of ['runtime-valid', 'runtime-uncovered', 'original-uncovered'] as const) {
  test(`reserved native jump suppresses a competing ${competing} source teleport while committing other source effects`, async t => {
    const f = await orderFixture(t, { competing }),
      s = f.server
    await f.move(ORDER_JUMP)
    assert.equal(s.lastCommand.status, 'completed')
    assert.equal(s.mapId, owned.EXPEDITION_MAP)
    assert.deepEqual(position(s.player), [...ORDER_ARRIVAL])
    assertCommittedSource(s)
    assert.equal(
      f.events.filter(row => row.event === 'authority:presentation' && row.data.text === ORDER_MESSAGE).length,
      1,
    )
  })
}

test('a late source sector fault preserves the earlier tile commit and consumes the already reserved native jump', async t => {
  const f = await orderFixture(t, { sectorFault: true }),
    s = f.server,
    before = s.scripts.snapshot().engine
  await f.move([65, 5])
  assert.equal(s.lastCommand.status, 'interrupted')
  assert.equal(s.lastCommand.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand.message, /getStoryState/)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(s.player), [...ORDER_ARRIVAL])
  assert.equal(s.movement === null, true)
  assert.equal(scriptValue(s, 1), 1)
  assert.equal(scriptValue(s, 2), 0)
  assert.equal(scriptValue(s, 9), 1)
  assert.deepEqual(tileMarkers(s), [{ mapId: owned.CAMP_MAP, location: [...ORDER_JUMP] }])
  assert.equal(sectorMarkers(s).length, 0)
  assert.equal(s.scripts.snapshot().engine.rng, before.rng)
  assertNoDestinationUse(s)
  const messages = f.events.filter(row => row.event === 'authority:presentation')
  assert.deepEqual(
    messages.map(row => row.data.text),
    [ORDER_MESSAGE],
  )
  assert.equal(
    messages.every(row => row.room === 'authority:owner'),
    true,
  )
})

test('an unavailable native destination still commits source callbacks after the completed source step', async t => {
  const f = await orderFixture(t, { uncovered: true }),
    s = f.server,
    camp = s.map
  assert.equal(s.travel.projection().targets.length, 0)
  await f.move([65, 5])
  assert.equal(s.lastCommand.status, 'interrupted')
  assert.equal(s.lastCommand.code, 'TRAVEL_UNAVAILABLE')
  assert.equal(s.map === camp, true, 'missing destination retains source placement')
  assert.deepEqual(position(s.player), [...ORDER_JUMP])
  assert.equal(s.movement === null, true)
  assertCommittedSource(s)
  assert.equal(camp.getTile(...ORDER_JUMP).Pc['0'] === s.player, true, 'the completed source occupancy remains')
})

test('cancelled or disposed native reservations cannot relocate a real source-bound PC', async t => {
  const f = await fixture(t, async (directory, document) => {
      const rows = campRows()
      rows[0]!.source = [3, 5]
      await writeRows(directory, document, owned.CAMP_MAP, rows)
    }),
    s = f.server
  const first = s.travel.reserveOriginalJump(owned.PLAYER_START)
  assert.equal(first?.id, owned.CAMP_JUMP_ID)
  const competing = [{ targetId: '0', mapId: 'Uncovered owned map', location: [1, 1], coordinates: 'runtime' }]
  const stale = s.travel.prepareTeleports(competing, [])
  first.cancel()
  first.cancel()
  assert.throws(() => first.complete(), /cancelled|consumed/)
  assert.throws(() => stale.apply(), /no longer current/)
  const next = s.travel.reserveOriginalJump(owned.PLAYER_START)
  assert.equal(next?.id, owned.CAMP_JUMP_ID)
  const suppressed = s.travel.prepareTeleports(competing, [])
  suppressed.apply()
  assert.throws(() => suppressed.apply(), /replayed/)
  first.cancel()
  s.travel.dispose()
  assert.throws(() => next.complete(), /cancelled|consumed|disposed/)
  next.cancel()
  assert.throws(() => suppressed.preflightRollback(), /disposed/)
  assert.throws(() => suppressed.rollback(), /disposed/)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(s.player), owned.PLAYER_START)
  assert.equal(s.movement === null, true)
})

test('checkpoint placement on a native source tile runs no callbacks or jump until the PC leaves and re-enters', async t => {
  const f = await orderFixture(t),
    s = f.server
  // Capture a coherent placement, including the native Ground links. Editing
  // the top-level actor coordinates would leave those links at the old pose.
  const place = (location: readonly [number, number]) => {
    const relocation = s.travel.prepareTeleports(
      [{ targetId: s.player.id, mapId: owned.CAMP_MAP, location: [...location], coordinates: 'runtime' }],
      [],
    )
    relocation.apply()
    relocation.publish?.()
  }
  place(ORDER_JUMP)
  const saved = structuredClone(s.createCheckpoint())
  assert.equal(saved.sourceGroundOrder.coverage.length, 4, 'empty supplied sectors retain coverage')
  assert.ok(
    saved.sourceGroundOrder.find.every((bucket: any) => bucket.keys.length > 0),
    'checkpoint writes occupied Find buckets only',
  )
  place(ORDER_START)
  s.applyCheckpoint(s.validateCheckpoint(saved))
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.deepEqual(position(s.player), [...ORDER_JUMP])
  assert.equal(scriptValue(s, 1), 0)
  assert.equal(scriptValue(s, 2), 0)
  assert.equal(tileMarkers(s).length, 0)
  assert.equal(sectorMarkers(s).length, 0)
  assertNoDestinationUse(s)
  assert.equal(
    f.events.some(row => row.event === 'authority:presentation'),
    false,
  )
  const same = await f.command('move', { target: [...ORDER_JUMP] })
  assert.equal(same.ok, true)
  assert.equal(same.status, 'completed')
  const standing = await f.command('travel', { targetId: owned.CAMP_JUMP_ID, expectedRevision: s.revision })
  assert.equal(standing.ok, false)
  assert.match(standing.message, /leave|re.enter/i)
  assert.equal(s.mapId, owned.CAMP_MAP)
  assert.equal(scriptValue(s, 1), 0)
  await f.move(ORDER_START)
  await f.move(ORDER_JUMP)
  assert.equal(s.mapId, owned.EXPEDITION_MAP)
  assertCommittedSource(s)
  const dirty = structuredClone(s.createCheckpoint()),
    identity = s.contentIdentity
  await f.stop()
  await new Promise<void>(resolve => setImmediate(resolve))
  const reopened = await f.create()
  assert.equal(reopened.contentIdentity, identity)
  reopened.applyCheckpoint(reopened.validateCheckpoint(dirty))
  assert.equal(reopened.mapId, owned.EXPEDITION_MAP)
  assert.deepEqual(position(reopened.player), [...ORDER_ARRIVAL])
  assertCommittedSource(reopened)
  assert.equal(
    f.events.filter(row => row.event === 'authority:presentation').length,
    1,
    'fresh restore does not replay source or destination callbacks',
  )
})
