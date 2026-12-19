// SPDX-License-Identifier: GPL-3.0-or-later
// Actual authoritative movement over two independently authored raw SECs.
// This covers the sector Script Use substage, not full native notification32.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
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
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {CHECKPOINT_RULES_VERSION} from './server/authority/ContentIdentity';`,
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
interface StoppableServer {
  stop(): Promise<void>
}

// The retained test hook captures only a path and this nullable cell, never
// fixture()'s authored data, create closure or already-stopped Server graphs.
function serverDisposer(directory: string, cell: { current: StoppableServer[] | null }): () => Promise<void> {
  return async () => {
    const servers = cell.current
    cell.current = null
    if (!servers) return
    const pending = servers.splice(0)
    let failed = false,
      failure: unknown
    while (pending.length) {
      // Remove the owner from both registries before awaiting its teardown.
      try {
        await pending.pop()!.stop()
      } catch (error) {
        if (!failed) {
          failed = true
          failure = error
        }
      }
    }
    await fs.rm(directory, { recursive: true, force: true })
    if (failed) throw failure
  }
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
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-sector-script-movement-'))
  const cell: { current: StoppableServer[] | null } = { current: [] },
    servers = cell.current!
  t.after(serverDisposer(directory, cell))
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
    version: AUTHORITY_PROTOCOL_VERSION,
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

for (const version of [2, 3] as const)
  test(`source${version} controlled-PC crossings run sector Use after tile Use and preserve counters`, async t => {
    const f = await fixture(t, { version }),
      session = await f.create(),
      s = session.server,
      actor = s.player
    assert.deepEqual(position(s), [...START])
    assert.equal(state(s).modifiedSectors.length, 0)
    assertRawHeader(s)
    await walk(session, EDGE)
    assert.equal(value(s, 1), 0)
    assert.equal(value(s, 2), 0, 'same-sector movement dispatches no sector script')
    await walk(session, ENTRY)
    assert.deepEqual(position(s), [...ENTRY])
    assert.equal(s.player === actor, true, 'crossing preserves the controlled PC allocation')
    assert.equal(s.lastCommand?.status, 'completed')
    assert.equal(value(s, 9), 12, 'tile Use precedes sector Use')
    assert.equal(value(s, 1), 1)
    assert.equal(value(s, 2), 1)
    assert.equal(value(s, 3), 17)
    assert.equal(header(s).scriptId, 'arcanum:100')
    assert.equal(header(s).flags, 8)
    assert.deepEqual(header(s).counters, [18, 34, 51, 68])
    await walk(session, [193, 258])
    await walk(session, ENTRY)
    assert.equal(value(s, 1), 2, 'tile Use still runs for same-sector re-entry')
    assert.equal(value(s, 2), 1)
    assert.equal(header(s).counters[0], 18, 'sector Use does not run for that re-entry')
    await walk(session, EDGE)
    await walk(session, ENTRY)
    assert.equal(value(s, 2), 2)
    assert.equal(value(s, 3), 18, 'later crossing sees the persisted sector counter')
    assert.equal(header(s).counters[0], 19)
    assertRawHeader(s)
    assertPrivacy(session)
    const messages = session.events.filter(row => row.event === 'authority:presentation')
    assert.equal(messages.length, 2)
    assert.equal(
      messages.every(row => row.room === 'authority:owner' && row.payload.text === PRIVATE_MESSAGE),
      true,
    )
    await s.stop()
    assert.equal(Reflect.get(s, 'sectorScripts') === null, true, 'teardown releases sector state')
  })

for (const mode of ['replace', 'remove'] as const)
  test(`a sector script-ID-only ${mode} survives the next controlled-PC crossing`, async t => {
    const f = await fixture(t, { mode }),
      session = await f.create(),
      s = session.server
    await walk(session, ENTRY)
    assert.equal(value(s, 2), 1)
    assert.deepEqual(header(s).counters, [17, 34, 51, 68], 'ID-only change does not need a counter mutation')
    assert.equal(header(s).scriptId, mode === 'replace' ? 'arcanum:101' : '')
    await walk(session, EDGE)
    await walk(session, ENTRY)
    assert.equal(value(s, 2), 1, 'the original script no longer runs')
    assert.equal(value(s, 5), mode === 'replace' ? 1 : 0, 'only a persisted replacement is invoked')
    assert.equal(header(s).scriptId, mode === 'replace' ? 'arcanum:101' : '')
    assertRawHeader(s)
  })

test('schema42 same and fresh server restore rewinds sector headers and globals and rejects old34', async t => {
  const f = await fixture(t, { version: 3 }),
    session = await f.create(),
    s = session.server,
    empty = s.createCheckpoint()
  assert.equal(empty.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(empty.originalSectorScripts.version, 1)
  assert.equal(empty.originalSectorScripts.modifiedSectors.length, 0)
  assert.equal(empty.rulesVersion, api.CHECKPOINT_RULES_VERSION)
  await walk(session, ENTRY)
  const dirty = s.createCheckpoint(),
    filename = path.join(f.directory, 'saved-sector-checkpoint.json')
  assert.equal(dirty.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(dirty.originalSectorScripts.identity, empty.originalSectorScripts.identity)
  assert.equal(dirty.originalSectorScripts.modifiedSectors.length, 1)
  assert.equal(header(s).counters[0], 18)
  await fs.writeFile(filename, JSON.stringify(dirty))
  s.applyCheckpoint(s.validateCheckpoint(JSON.parse(JSON.stringify(empty))))
  assert.deepEqual(position(s), [...START])
  assert.equal(value(s, 2), 0)
  assert.equal(state(s).modifiedSectors.length, 0)
  s.applyCheckpoint(s.validateCheckpoint(JSON.parse(await fs.readFile(filename, 'utf8'))))
  assert.deepEqual(position(s), [...ENTRY])
  assert.equal(value(s, 2), 1)
  assert.equal(header(s).counters[0], 18)
  const old = { ...dirty, version: 34 }
  delete old.originalSectorScripts
  assert.throws(() => s.validateCheckpoint(old), { code: 'CHECKPOINT_INCOMPATIBLE' })
  for (const kind of ['counter', 'unknown-sector', 'duplicate'] as const) {
    const invalid = JSON.parse(JSON.stringify(dirty))
    if (kind === 'counter') invalid.originalSectorScripts.modifiedSectors[0].header.counters[0] = 256
    if (kind === 'unknown-sector') invalid.originalSectorScripts.modifiedSectors[0].sector = [4, 4]
    if (kind === 'duplicate')
      invalid.originalSectorScripts.modifiedSectors.push(invalid.originalSectorScripts.modifiedSectors[0])
    assert.throws(() => s.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
    assert.equal(value(s, 2), 1)
    assert.equal(header(s).counters[0], 18)
    assert.deepEqual(position(s), [...ENTRY])
  }
  await walk(session, EDGE)
  await walk(session, ENTRY)
  assert.equal(value(s, 2), 2)
  assert.equal(value(s, 3), 18)
  assert.equal(header(s).counters[0], 19)
  const identity = s.contentIdentity
  await s.stop()
  await new Promise<void>(resolve => setImmediate(resolve))
  const fresh = await f.create(),
    next = fresh.server
  assert.equal(next.contentIdentity, identity)
  assert.equal(state(next).modifiedSectors.length, 0)
  next.applyCheckpoint(next.validateCheckpoint(JSON.parse(await fs.readFile(filename, 'utf8'))))
  assert.equal(value(next, 2), 1)
  assert.equal(header(next).counters[0], 18)
  await walk(fresh, EDGE)
  await walk(fresh, ENTRY)
  assert.equal(value(next, 2), 2)
  assert.equal(value(next, 3), 18)
  assert.equal(header(next).counters[0], 19)
  assertRawHeader(next)
})

test('a sector fault rolls back its header shared RNG and message while keeping completed placement and the preceding tile effect', async t => {
  const f = await fixture(t, { mode: 'fault' }),
    session = await f.create(),
    s = session.server,
    before = s.scripts.snapshot().engine
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...ENTRY])
  assert.equal(s.movement === null, true, 'faulted arrival terminalizes the route')
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand?.message ?? '', /getStoryState/)
  assert.equal(value(s, 1), 1, 'the preceding tile invocation already committed')
  assert.equal(value(s, 9), 1)
  assert.equal(value(s, 2), 0)
  assert.equal(value(s, 3), 0)
  assert.equal(state(s).modifiedSectors.length, 0)
  const after = s.scripts.snapshot().engine
  assert.equal(after.rng, before.rng)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
  assert.equal(s.scriptEffects.length, 0)
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
  )
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a quiet sector-only midroute mutation is published by the real tick without a tile message', async t => {
  const f = await fixture(t, { tile: false, quiet: true }),
    session = await f.create(),
    s = session.server
  const ack = await begin(session, [193, 258])
  assert.deepEqual(ack.path, [[...START], [...EDGE], [...ENTRY], [193, 258]])
  const mutation = s.mutationRevision,
    revision = s.revision,
    eventStart = session.events.length
  // Do not call walk()/publish(): they would hide a missing mutation signal.
  s.advanceSimulation(s.movement.startedAt + 2100)
  assert.deepEqual(position(s), [...ENTRY])
  assert.equal(s.movement !== null, true, 'last route step remains pending')
  assert.equal(s.movement.index, 2)
  assert.equal(s.lastCommand?.status, 'accepted')
  assert.equal(value(s, 1), 0)
  assert.equal(value(s, 2), 1)
  assert.equal(header(s).counters[0], 18)
  assert.equal(s.revision > revision, true)
  assert.equal(s.mutationRevision > mutation, true, 'quiet sector commit invalidates private views')
  assert.equal(s.mutationRevision, s.revision)
  assert.equal(
    session.events
      .slice(eventStart)
      .some(
        row =>
          row.room === 'socket:observer' &&
          row.event === 'authority:snapshot' &&
          row.payload.mutationRevision === s.mutationRevision,
      ),
    true,
  )
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
  )
  assertPrivacy(session)
})

test('sector Use follows a tile teleport using the captured crossed-into location and current actor context', async t => {
  const f = await fixture(t, { teleport: true, quiet: true }),
    session = await f.create(),
    s = session.server,
    actor = s.player
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...START], 'the tile script returns the PC to the first sector')
  assert.equal(s.player === actor, true, 'teleport keeps the same controlled PC allocation')
  assert.equal(s.movement === null, true, 'teleport cancels the previous route')
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(value(s, 9), 12)
  assert.equal(value(s, 2), 1, 'the captured entry still selects the second sector script')
  assert.equal(value(s, 4), START[0], 'sector invocation sees the actor pose after the tile teleport')
  assert.equal(header(s).counters[0], 18)
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a real exit arrival commits travel before ordered tile and captured-sector Use', async t => {
  const f = await fixture(t, { exit: true, quiet: true }),
    session = await f.create(),
    s = session.server,
    actor = s.player
  const epoch = s.mapEpoch,
    manager = s.world.entityManager
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...START], 'the actual declared exit has already placed the actor')
  assert.equal(s.mapEpoch, epoch + 1)
  assert.equal(s.player === actor && s.world.entityManager === manager, true)
  assert.equal(s.lastCommand?.status, 'completed')
  assert.equal(s.lastCommand?.result?.kind, 'travel')
  assert.equal(s.lastCommand?.result?.targetId, 'owned:sector-exit')
  assert.equal(s.movement === null, true)
  assert.equal(value(s, 9), 12, 'the completed exit still dispatches tile then sector')
  assert.equal(value(s, 6), START[0], 'tile invocation observes the post-exit actor pose')
  assert.equal(value(s, 4), START[0], 'sector invocation also observes the post-exit actor pose')
  assert.equal(value(s, 1), 1)
  assert.equal(value(s, 2), 1)
  assert.equal(header(s).counters[0], 18)
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a sector script fault after a real exit is SCRIPT_FAILED and retains completed travel and tile effects', async t => {
  const f = await fixture(t, { exit: true, mode: 'fault', quiet: true }),
    session = await f.create(),
    s = session.server
  const actor = s.player,
    epoch = s.mapEpoch,
    before = s.scripts.snapshot().engine
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...START])
  assert.equal(s.mapEpoch, epoch + 1, 'script failure does not undo the completed exit')
  assert.equal(s.player === actor, true)
  assert.equal(s.movement === null, true)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand?.message ?? '', /getStoryState/)
  assert.equal(value(s, 1), 1)
  assert.equal(value(s, 6), START[0])
  assert.equal(value(s, 9), 1, 'the earlier tile transaction remains committed')
  assert.equal(value(s, 2), 0)
  assert.equal(value(s, 3), 0)
  assert.equal(state(s).modifiedSectors.length, 0)
  const after = s.scripts.snapshot().engine
  assert.equal(after.rng, before.rng)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
  assert.equal(s.scriptEffects.length, 0)
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
  )
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a tile fault at a completed crossing skips sector Use and rolls back only that tile transaction', async t => {
  const f = await fixture(t, { tileFault: true, quiet: true }),
    session = await f.create(),
    s = session.server,
    before = s.scripts.snapshot().engine
  await walk(session, ENTRY)
  assert.deepEqual(position(s), [...ENTRY], 'the physical arrival precedes the failed tile transaction')
  assert.equal(s.movement === null, true)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand?.message ?? '', /getStoryState/)
  assert.equal(value(s, 1), 0)
  assert.equal(value(s, 9), 0)
  assert.equal(value(s, 2), 0, 'sector Use is never reached after a tile fault')
  assert.equal(state(s).modifiedSectors.length, 0)
  assert.equal(Reflect.get(s, 'tileScripts').snapshot().modifiedTiles.length, 0)
  const after = s.scripts.snapshot().engine
  assert.equal(after.rng, before.rng)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
  assert.equal(s.scriptEffects.length, 0)
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
  )
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a committed sector teleport prevents the old movement path from consuming its remaining step', async t => {
  const f = await fixture(t, { sectorTeleport: START, quiet: true }),
    session = await f.create(),
    s = session.server,
    actor = s.player
  const ack = await begin(session, [193, 258]),
    oldMovement = s.movement
  assert.deepEqual(ack.path, [[...START], [...EDGE], [...ENTRY], [193, 258]])
  s.advanceMovement(oldMovement.startedAt + 120000, false)
  s.publish()
  assert.deepEqual(position(s), [...START], 'the remaining old route step cannot overwrite the sector teleport')
  assert.equal(s.player === actor, true)
  assert.equal(s.movement === null, true)
  assert.equal(s.lastCommand?.id, ack.id)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'MAP_CHANGED')
  assert.equal(value(s, 9), 12)
  assert.equal(value(s, 1), 1)
  assert.equal(value(s, 2), 1)
  assert.equal(value(s, 4), ENTRY[0])
  assert.equal(header(s).counters[0], 18)
  assertRawHeader(s)
  assertPrivacy(session)
})

test('a sector teleport cancels a real container approach before its stale pending interaction can complete', async t => {
  const secondSectorStart = [193, 258] as const
  const f = await fixture(t, {
      startLocation: secondSectorStart,
      firstSectorScript: { flags: 8, counters: 0x44332211, scriptId: 100 },
      sectorTeleport: secondSectorStart,
      quiet: true,
    }),
    session = await f.create(),
    s = session.server
  const target = f.authored.census.objects.find(row => row.storage === 'mobile' && row.type === 'Container')
  assert.ok(target, 'the owned byte fixture contains the actual first-sector inventory owner')
  const ack = await s.command(session.owner, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: s.lastCommandId + 1,
    actorId: '0',
    mapEpoch: s.mapEpoch,
    type: 'use',
    targetId: target.relativePath,
  })
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.status, 'accepted')
  assert.equal(s.movement?.pendingUseKind, 'container')
  assert.equal(s.movement?.pendingUse?.targetId, target.relativePath)
  const oldMovement = s.movement
  const crossingIndex = oldMovement.path.findIndex(
    (point: number[], index: number, route: number[][]) =>
      index > 0 &&
      (Math.floor(point[0] / 64) !== Math.floor(route[index - 1][0] / 64) ||
        Math.floor(point[1] / 64) !== Math.floor(route[index - 1][1] / 64)),
  )
  assert.equal(crossingIndex > 0, true, 'the accepted container approach really crosses into the first sector')
  const passedTile = oldMovement.path
    .slice(1, crossingIndex + 1)
    .some((point: number[]) => point[0] === ENTRY[0] && point[1] === ENTRY[1])
  s.advanceMovement(oldMovement.startedAt + 120000, false)
  s.publish()
  assert.deepEqual(position(s), [...secondSectorStart])
  assert.equal(s.movement === null, true)
  assert.equal(s.lastCommand?.id, ack.id)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'MAP_CHANGED')
  assert.equal(
    s.lastCommand?.result?.kind === 'container',
    false,
    'the canceled approach never applies its pending container Use',
  )
  assert.equal(value(s, 9), passedTile ? 12 : 2)
  assert.equal(value(s, 1), passedTile ? 1 : 0)
  assert.equal(value(s, 2), 1)
  assert.equal(value(s, 4), EDGE[0])
  const rows = state(s).modifiedSectors
  assert.equal(rows.length, 1)
  assert.deepEqual(rows[0].sector, [2, 4])
  assert.deepEqual(rows[0].header.counters, [18, 34, 51, 68])
  const source = Reflect.get(s, 'groundSources').maps.find((row: { mapId: string }) => row.mapId === MAP)
  assert.equal(
    source.scriptSectors.find((row: any) => row.sector.x === 4 && row.sector.y === 2).sectorScript.counters,
    0x44332211,
  )
  assertPrivacy(session)
})
