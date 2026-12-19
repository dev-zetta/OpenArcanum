// SPDX-License-Identifier: GPL-3.0-or-later
// Actual authoritative movement over two independently authored raw SECs.
// This covers the sector Script Use substage, not full native notification32.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const original =
  require('./fixtures/original-tile-scripts.cts') as import('./fixtures/original-tile-scripts.cts').OwnedOriginalTileScriptsFixtures
const root = path.resolve(__dirname, '../../..'),
  MAP = original.MAP
const START = [190, 258] as const,
  EDGE = [191, 258] as const,
  ENTRY = [192, 258] as const
const PRIVATE_MESSAGE = 'Owned sector private message'
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {CHECKPOINT_SCHEMA_VERSION, createAuthorityServer} from './server/authority/AuthorityServer';
    export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-sector-script-movement.ts',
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
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const position = (s: any): number[] => [s.player.base.location.x, s.player.base.location.y]
const variables = (s: any): Record<string, number> => s.scripts.snapshot().engine.shared.variables
const value = (s: any, id: number): number => variables(s)[`arcanum:${id}`] ?? 0
const state = (s: any) => Reflect.get(s, 'sectorScripts').snapshot()
type Mode = 'counter' | 'replace' | 'remove' | 'fault'
interface FixtureOptions {
  version?: 2 | 3
  mode?: Mode
  tile?: boolean
  quiet?: boolean
  teleport?: boolean
  tileFault?: boolean
  exit?: boolean
  sectorTeleport?: readonly [number, number]
  startLocation?: readonly [number, number]
  firstSectorScript?: import('./fixtures/original-tile-scripts.cts').OwnedTileScriptHeader
  terrain?: boolean
}
interface Session {
  server: any
  owner: any
  observer: any
  travel: boolean
  events: { room: string; event: string; payload: any }[]
}

const contextCheck = `if (ctx.attachee !== null || ctx.extra !== null || ctx.attachment.id !== '' ||
          ctx.triggerer?.id !== '0' || ctx.triggerer.type !== 'Pc') {
        throw new Error('Wrong sector/tile invocation context')
      }`
function moduleSource(id: number, body: string): string {
  return `// SPDX-License-Identifier: GPL-3.0-or-later
import {defineScript, flow} from '@openarcanum/script-api'

export default defineScript({
  apiVersion: 1, id: 'arcanum:${id}', name: 'Owned sector witness ${id}', realm: 'server',
  entryPoints: {
    0(ctx) {
      ${contextCheck}
      ${body}
      return flow.skipDefault()
    }
  }
})
`
}
function sources(options: FixtureOptions): [number, string][] {
  const mode = options.mode ?? 'counter'
  let tileBody = `ctx.shared.variable(1).value = ctx.number(ctx.shared.variable(1)) + 1
      ctx.shared.variable(9).value = ctx.number(ctx.shared.variable(9)) * 10 + 1
      ${options.teleport ? `ctx.game.teleport(ctx.triggerer!, ${JSON.stringify(MAP)}, [190, 258])` : ''}`
  if (options.exit) tileBody += `\n      ctx.shared.variable(6).value = ctx.triggerer!.location![0]`
  if (options.tileFault)
    tileBody += `\n      ctx.attachment.counter(0).value = 99
      ctx.ui.message('Owned tile failure must remain private', ctx.triggerer!.id)
      ctx.game.random(1, 100)
      ctx.at(7, 'owned-tile-unsupported-operation')
      ctx.game.actions.getStoryState(ctx.localNumber(0))`
  const tile = moduleSource(42, tileBody)
  const edit =
    mode === 'replace'
      ? `ctx.game.actions.changeThisScriptToScript(101)`
      : mode === 'remove'
        ? `ctx.game.actions.removeThisScript()`
        : `ctx.attachment.counter(0).value = previousCounter + 1`
  let sectorBody = `ctx.at(0, 'owned-sector-use')
      if (ctx.attachment.flag(3).value !== 1 || ctx.attachment.counter(1).value !== 34 ||
          ctx.attachment.counter(2).value !== 51 || ctx.attachment.counter(3).value !== 68) {
        throw new Error('Sector header lost its source flags/counters')
      }
      const previousCounter = ctx.attachment.counter(0).value
      ctx.shared.variable(2).value = ctx.number(ctx.shared.variable(2)) + 1
      ctx.shared.variable(3).value = previousCounter
      ctx.shared.variable(4).value = ctx.triggerer!.location![0]
      ctx.shared.variable(9).value = ctx.number(ctx.shared.variable(9)) * 10 + 2
      ${edit}
      ${options.quiet ? '' : `ctx.ui.message('${PRIVATE_MESSAGE}', ctx.triggerer!.id)`}
      ${
        mode === 'fault'
          ? `ctx.game.random(1, 100)
      ctx.at(7, 'owned-sector-unsupported-operation')
      ctx.game.actions.getStoryState(ctx.localNumber(0))`
          : ''
      }`
  if (options.sectorTeleport)
    sectorBody += `\n      ctx.game.teleport(ctx.triggerer!, ${JSON.stringify(MAP)}, ${JSON.stringify(options.sectorTeleport)})`
  const sector = moduleSource(100, sectorBody)
  const replacement = moduleSource(101, `ctx.shared.variable(5).value = ctx.number(ctx.shared.variable(5)) + 1`)
  return [
    [42, tile],
    [100, sector],
    [101, replacement],
  ]
}

async function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-sector-script-movement-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const authored = original.createOriginalSectorScriptsFixture({
    version: options.version ?? 2,
    startLocation: options.startLocation ?? START,
    firstSectorScript: options.firstSectorScript ?? { flags: 0, counters: 0, scriptId: 0 },
    secondSectorScript: { flags: 8, counters: 0x44332211, scriptId: 100 },
    secondTileScripts:
      options.tile === false ? [] : [{ nodeFlags: 0, location: 2, flags: 0, counters: 0, scriptId: 42, next: 0 }],
    ...(options.terrain
      ? {
          groundOverrides: [{ location: ENTRY, rawId: 0x00400180 }],
          tileNamesMes: '{0}{dry 0}\n{1}{wet/s 2}\n{100}{out 0}\n{200}{ind 0}\n{300}{inf 0}\n',
        }
      : {}),
  })
  const files = authored.dataFiles
  const put = (name: string, input: unknown) =>
    files.set(
      name,
      typeof input === 'string'
        ? Buffer.from(input)
        : input instanceof Uint8Array
          ? Buffer.from(input)
          : Buffer.from(JSON.stringify(input)),
    )
  if (options.terrain) {
    const names = Buffer.from('{0}{dry 0}\n{1}{wet/s 2}\n{100}{out 0}\n{200}{ind 0}\n{300}{inf 0}\n')
    put('source/tilename.mes', names)
    put('rules/OriginalPositionTerrain.json', {
      format: 'openarcanum-original-position-terrain',
      version: 1,
      profile: 'original-sec-tile-metadata-v1',
      sectors: authored.sectorSources.map(sector => ({
        mapId: MAP,
        sector: authored.references.find(row => row.sourceEntry === sector.sourceEntry),
        tileNames: { path: 'source/tilename.mes', sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) },
      })),
    })
  }
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json']) {
    files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  }
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  put('rules/Equipment.json', equipment)
  const { transform } = await import('esbuild'),
    entries: object[] = []
  for (const [id, readable] of sources(options)) {
    const output = await transform(readable, {
      loader: 'ts',
      format: 'cjs',
      platform: 'node',
      target: 'node24',
      sourcefile: `owned-sector-${id}.ts`,
    })
    put(`scripts/source/${id}.ts`, readable)
    put(`scripts/modules/${id}.cjs`, output.code)
    entries.push({
      id: `arcanum:${id}`,
      realm: 'server',
      source: `source/${id}.ts`,
      compiled: `modules/${id}.cjs`,
      sourceSha256: hash(readable),
      sha256: hash(output.code),
    })
  }
  put('scripts/manifest.json', { apiVersion: 1, scripts: entries, files: [] })
  put('rules/ScriptModule.json', { format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' })
  const travel = !!(options.teleport || options.sectorTeleport || options.exit)
  if (travel)
    put('rules/Travel.json', {
      format: 'openarcanum-travel',
      version: 1,
      entryMapId: MAP,
      maps: [{ id: MAP, mapListId: 5000 }],
      exits: options.exit
        ? [
            {
              id: 'owned:sector-exit',
              mapId: MAP,
              location: [...ENTRY],
              destinationMapId: MAP,
              destination: [...START],
              activation: 'tile',
              label: 'Owned same-map exit',
            },
          ]
        : [],
    })
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const create = async (): Promise<Session> => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: MAP,
      checkpointPath: path.join(directory, 'saves/sector.json'),
    })
    servers.push(server)
    await server.loadWorld()
    const events: Session['events'] = []
    const owner = {
      data: { joined: true, role: 'owner' },
      emit(event: string, payload: unknown) {
        events.push({ room: 'socket:owner', event, payload })
      },
    }
    const observer = {
      data: { joined: true, role: 'observer' },
      emit(event: string, payload: unknown) {
        events.push({ room: 'socket:observer', event, payload })
      },
    }
    server.io = {
      sockets: {
        sockets: new Map([
          ['owner', owner],
          ['observer', observer],
        ]),
      },
      close(done: () => void) {
        done()
      },
      to(room: string) {
        return {
          emit(event: string, payload: unknown) {
            events.push({ room, event, payload })
          },
        }
      },
    }
    return { server, owner, observer, events, travel }
  }
  return { directory, authored, create }
}
async function begin(session: Session, target: readonly [number, number]) {
  const s = session.server
  const ack = await s.command(session.owner, {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    id: s.lastCommandId + 1,
    actorId: '0',
    type: 'move',
    target: [...target],
    ...(session.travel ? { mapEpoch: s.mapEpoch } : {}),
  })
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.status, 'accepted')
  assert.equal(s.movement !== null, true, 'accepted command owns a route')
  return ack
}
async function walk(session: Session, target: readonly [number, number]) {
  const ack = await begin(session, target),
    s = session.server
  s.advanceMovement(s.movement.startedAt + 120000, false)
  s.publish()
  return ack
}
function header(s: any) {
  const rows = state(s).modifiedSectors
  assert.equal(rows.length, 1)
  assert.equal(rows[0].mapId, MAP)
  assert.deepEqual(rows[0].sector, [3, 4])
  return rows[0].header
}
function assertRawHeader(s: any): void {
  const source = Reflect.get(s, 'groundSources').maps.find((row: { mapId: string }) => row.mapId === MAP)
  assert.equal(source.scriptSectors.length, 2)
  const raw = source.scriptSectors.find((row: any) => row.sector.x === 4 && row.sector.y === 3).sectorScript
  assert.equal(raw.flags, 8)
  assert.equal(raw.counters, 0x44332211)
  assert.equal(raw.scriptId, 100)
  assert.equal(Object.keys(s.scripts.snapshot().engine.attachments).length, 0, 'sector Use installs no object slot')
}
function assertPrivacy(session: Session): void {
  const view = session.server.getSnapshot(session.observer),
    text = JSON.stringify(view)
  assert.equal(Object.hasOwn(view, 'originalSectorScripts'), false)
  assert.equal(Object.hasOwn(view, 'scripts'), false)
  assert.equal(text.includes('modifiedSectors'), false)
  assert.equal(text.includes(PRIVATE_MESSAGE), false)
  assert.equal(text.includes('arcanum:2'), false)
}

const wetState = (s: any): boolean =>
  s.getSnapshot().critterTerrain.objects.find((row: { id: string }) => row.id === '0').wading
test('actual movement refreshes Wading on wet arrival then clears it on dry arrival without changing source flags', async t => {
  const f = await fixture(t, { terrain: true, quiet: true }),
    session = await f.create(),
    s = session.server
  const sourceFlags = [...s.player.base.flags]
  assert.equal(wetState(s), false)
  await walk(session, ENTRY)
  assert.equal(wetState(s), true)
  assert.equal(s.player.terrainWading, true)
  assert.deepEqual([...s.player.base.flags], sourceFlags)
  assert.equal(value(s, 9), 12)
  await walk(session, [193, 258])
  assert.equal(wetState(s), false)
  assert.equal(s.player.terrainWading, false)
  assert.deepEqual([...s.player.base.flags], sourceFlags)
})

test('Wading samples the captured source before an exit, then refreshes its actual dry destination', async t => {
  const f = await fixture(t, { terrain: true, exit: true, quiet: true }),
    session = await f.create(),
    s = session.server
  const terrain = Reflect.get(s, 'positionTerrain'),
    prepare = terrain.prepareRefresh.bind(terrain)
  const samples: { point: number[]; wet: boolean }[] = []
  terrain.prepareRefresh = (actor: any, point: readonly [number, number]) => {
    const pending = prepare(actor, point)
    return {
      ...pending,
      apply() {
        pending.apply()
        samples.push({ point: [...point], wet: wetState(s) })
      },
    }
  }
  await walk(session, ENTRY)
  assert.deepEqual(samples, [
    { point: [...EDGE], wet: false },
    { point: [...ENTRY], wet: true },
    { point: [...START], wet: false },
  ])
  assert.deepEqual(position(s), [...START])
  assert.equal(wetState(s), false, 'committed relocation samples the dry destination')
  assert.equal(value(s, 6), START[0])
  assert.equal(s.lastCommand?.result?.kind, 'travel')
  await walk(session, EDGE)
  assert.equal(wetState(s), false)
})

test('a failed tile script retains completed wet placement and terrain while rolling back its own effects', async t => {
  const f = await fixture(t, { terrain: true, tileFault: true, quiet: true }),
    session = await f.create(),
    s = session.server
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...ENTRY])
  assert.equal(wetState(s), true)
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.equal(s.movement === null, true)
  assert.equal(value(s, 1), 0)
  assert.equal(value(s, 2), 0)
})

test('quiet Wading changes publish during the real tick before route completion', async t => {
  const f = await fixture(t, {
      terrain: true,
      tile: false,
      quiet: true,
      firstSectorScript: { flags: 0, counters: 0, scriptId: 0 },
    }),
    session = await f.create(),
    s = session.server
  await begin(session, [193, 258])
  const before = s.mutationRevision
  s.advanceSimulation(s.movement.startedAt + 2100)
  assert.deepEqual(position(s), [...ENTRY])
  assert.equal(s.movement !== null, true)
  assert.equal(wetState(s), true)
  assert.equal(s.mutationRevision > before, true)
  assert.equal(
    session.events.some(
      row =>
        row.event === 'authority:snapshot' &&
        row.room === 'socket:observer' &&
        row.payload.critterTerrain.objects.some(
          (entry: { id: string; wading: boolean }) => entry.id === '0' && entry.wading,
        ),
    ),
    true,
  )
})

test('terrain checkpoints preserve an independently saved bit on same and fresh servers at a dry exit destination', async t => {
  const f = await fixture(t, { terrain: true, exit: true, quiet: true }),
    session = await f.create(),
    s = session.server
  const dry = s.createCheckpoint()
  await walk(session, ENTRY)
  const destination = structuredClone(s.createCheckpoint())
  assert.equal(destination.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.deepEqual(destination.actor.location, [...START])
  assert.equal(destination.objectTerrain.objects.find((row: { id: string }) => row.id === '0').wading, false)
  // Independently authored saved state may retain a bit awaiting refresh. The
  // codec must preserve it rather than deriving it from the restored dry pose.
  // This synthetic checkpoint is not claimed as the exit's produced snapshot.
  const wet = structuredClone(destination)
  wet.objectTerrain.objects.find((row: { id: string }) => row.id === '0').wading = true
  s.applyCheckpoint(s.validateCheckpoint(dry))
  assert.equal(wetState(s), false)
  s.applyCheckpoint(s.validateCheckpoint(wet))
  assert.equal(wetState(s), true)
  for (const change of ['missing', 'extra', 'boolean', 'version'] as const) {
    const bad = structuredClone(wet)
    if (change === 'missing') delete bad.objectTerrain
    if (change === 'extra') bad.objectTerrain.objects.push({ id: 'unpublished-npc', wading: true })
    if (change === 'boolean') bad.objectTerrain.objects[0].wading = 1
    if (change === 'version') bad.version = api.CHECKPOINT_SCHEMA_VERSION - 1
    assert.throws(() => s.validateCheckpoint(bad), {
      code: change === 'version' ? 'CHECKPOINT_INCOMPATIBLE' : 'CHECKPOINT_INVALID',
    })
    assert.equal(wetState(s), true)
  }
  await s.stop()
  await new Promise<void>(resolve => setImmediate(resolve))
  const fresh = await f.create()
  fresh.server.applyCheckpoint(fresh.server.validateCheckpoint(wet))
  assert.deepEqual(position(fresh.server), [...START])
  assert.equal(wetState(fresh.server), true)
  await walk(fresh, EDGE)
  assert.equal(wetState(fresh.server), false)
})
