// SPDX-License-Identifier: GPL-3.0-or-later
// Real server movement over independently authored SEC tile-script bytes.
// No native event32/full-position-refresh or retail persistence claim.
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
const START = [130, 258] as const,
  TILE = [131, 258] as const
const PRIVATE_MESSAGE = 'Owned tile private message'
let api: any

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-tile-script-movement.ts',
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
// Allocation leases use WeakRef. Yield a real job boundary between worlds.
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))

const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
const position = (server: any): number[] => [server.player.base.location.x, server.player.base.location.y]
const globals = (server: any) => server.scripts.snapshot().engine.shared.variables as Record<string, number>
const tileState = (server: any) => Reflect.get(server, 'tileScripts').snapshot()
const visits = (server: any): number => globals(server)['arcanum:1'] ?? 0

/** This is editable owned TS, compiled only when the test runs. It uses the
 * normal hashed local module loader, without replacing the script resolver. */
function source(fault: boolean, quiet = false, names = false): string {
  return `// SPDX-License-Identifier: GPL-3.0-or-later
import {defineScript, flow} from '@openarcanum/script-api'

export default defineScript({
  apiVersion: 1,
  id: 'arcanum:42',
  name: 'Owned movement tile',
  realm: 'server',
  entryPoints: {
    0(ctx) {
      ctx.at(0, 'verify-tile-invocation')
      if (ctx.attachee !== null || ctx.extra !== null ||
          ctx.triggerer?.id !== '0' || ctx.triggerer.type !== 'Pc' ||
          ctx.attachment.id !== '' || ctx.attachment.flag(3).value !== 1) {
        throw new Error('Tile Use received the wrong invocation context')
      }
      const originalCounters = [0, 1, 2, 3].map(index => ctx.attachment.counter(index).value)
      if (originalCounters.join(',') !== '17,34,51,68') {
        throw new Error('A previous invocation changed the original tile header')
      }
      ${
        names
          ? `ctx.at(0, 'objIsNamed', 20)
      ctx.shared.variable(90).value = ctx.game.conditions.objIsNamed(ctx.triggerer, 6000) ? 1 : 0
      if (ctx.game.conditions.objIsNamed(ctx.triggerer, 6560)) throw new Error('Only the named Doc may enter that separate source branch')
      ctx.shared.variable(91).value = ctx.number(ctx.shared.variable(91)) + 1
      return flow.runDefault()`
          : ''
      }
      ctx.shared.variable(1).value = ctx.number(ctx.shared.variable(1)) + 1
      ctx.shared.variable(2).value = ctx.attachment.counter(0).value
      ctx.attachment.counter(0).value = 99
      ctx.game.actions.removeThisScript()
      ${quiet ? '' : `ctx.ui.message('${PRIVATE_MESSAGE}', ctx.triggerer.id)`}
      ${
        fault
          ? `ctx.game.random(1, 100)
      ctx.at(7, 'owned-unsupported-call')
      ctx.game.actions.getStoryState(ctx.localNumber(0))`
          : ''
      }
      return flow.skipDefault()
    }
  }
})
`
}

async function fixture(
  t: import('node:test').TestContext,
  version: 2 | 3 = 2,
  fault = false,
  quiet = false,
  names: false | 'valid' | 'missing' = false,
) {
  const scratch = path.join(root, 'local-tmp/tests')
  await fs.mkdir(scratch, { recursive: true })
  const directory = await fs.mkdtemp(path.join(scratch, 'authority-tile-script-movement-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  // The source SEC is original sector[4,2]. Raw tile194 is x2/y3, hence
  // runtime[131,258] after the one original-axis conversion.
  const authored = original.createOriginalTileScriptsFixture({
    version,
    tileScripts: [{ nodeFlags: 0, location: 194, flags: 8, counters: 0x44332211, scriptId: 42, next: 0 }],
    sectorScript: { flags: 0, counters: 0, scriptId: 0 },
  })
  const files = authored.dataFiles
  const put = (name: string, value: unknown) => {
    const bytes =
      typeof value === 'string'
        ? Buffer.from(value)
        : value instanceof Uint8Array
          ? Buffer.from(value)
          : Buffer.from(JSON.stringify(value))
    files.set(name, bytes)
  }
  for (const name of ['16086.json', 'Prototypes/Pc/900001.json', 'rules/Progression.json']) {
    files.set(name, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name)))
  }
  const equipment = JSON.parse(
    await fs.readFile(path.join(root, 'examples/inventory-workshop/data/rules/Equipment.json'), 'utf8'),
  )
  equipment.items = []
  put('rules/Equipment.json', equipment)
  if (names === 'valid') {
    // This independently authored PC prototype retains numeric NAME6000;
    // its sparse instance inherits it through the actual Prototype machinery.
    const file = 'Prototypes/Pc/900001.json',
      prototype = JSON.parse(files.get(file)!.toString())
    prototype.Base.nameIndex = 6000
    put(file, prototype)
  }
  const readable = source(fault, quiet, names !== false),
    { transform } = await import('esbuild')
  const output = await transform(readable, {
    loader: 'ts',
    format: 'cjs',
    platform: 'node',
    target: 'node24',
    sourcefile: 'owned-tile.ts',
  })
  put('scripts/source/42.ts', readable)
  put('scripts/modules/42.cjs', output.code)
  put('scripts/manifest.json', {
    apiVersion: 1,
    scripts: [
      {
        id: 'arcanum:42',
        realm: 'server',
        source: 'source/42.ts',
        compiled: 'modules/42.cjs',
        sourceSha256: hash(readable),
        sha256: hash(output.code),
      },
    ],
    files: [],
  })
  put('rules/ScriptModule.json', { format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' })
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const create = async () => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: MAP,
      checkpointPath: path.join(directory, 'saves/checkpoint.json'),
    })
    servers.push(server)
    await server.loadWorld()
    const events: { room: string; event: string; payload: any }[] = []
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
          ['owned-owner', owner],
          ['owned-observer', observer],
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
    return { server, events, owner, observer }
  }
  return { directory, authored, create }
}

async function walk(session: { server: any; owner: unknown }, target: readonly [number, number]) {
  const { server, owner } = session
  const accepted = await server.command(owner, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: server.lastCommandId + 1,
    actorId: '0',
    type: 'move',
    target: [...target],
  })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  assert.equal(accepted.status, 'accepted')
  assert.equal(server.movement !== null, true, 'accepted walk owns a route')
  const commandId = server.movement.commandId
  server.advanceMovement(server.movement.startedAt + 1100, false)
  server.publish()
  return commandId
}

function assertOriginalHeader(server: any): void {
  const record = Reflect.get(server, 'groundSources').maps.find((row: { mapId: string }) => row.mapId === MAP)
    .scriptSectors[0].tileScripts[0]
  assert.equal(record.location, 194)
  assert.equal(record.flags, 8)
  assert.equal(record.counters, 0x44332211)
  assert.equal(record.scriptId, 42)
  assert.equal(
    Object.keys(server.scripts.snapshot().engine.attachments).length,
    0,
    'tile Use installs no object attachment',
  )
}
function assertPublicPrivacy(session: { server: any; observer: object }): void {
  const publicView = session.server.getSnapshot(session.observer),
    serialized = JSON.stringify(publicView)
  assert.equal(Object.hasOwn(publicView, 'originalTileScripts'), false)
  assert.equal(Object.hasOwn(publicView, 'scripts'), false)
  assert.equal(serialized.includes(PRIVATE_MESSAGE), false, 'private tile text stays out of public snapshots')
  assert.equal(serialized.includes('modifiedTiles'), false, 'tile modification state stays private')
  assert.equal(serialized.includes('arcanum:1'), false, 'shared script globals stay private')
}

for (const version of [2, 3] as const)
  test(`real source${version} PC walking executes tile Use again after removeThisScript and SkipDefault`, async t => {
    const f = await fixture(t, version),
      session = await f.create(),
      s = session.server,
      actor = s.player
    assert.deepEqual(position(s), [...START])
    assert.equal(visits(s), 0)
    assert.equal(tileState(s).modifiedTiles.length, 0)
    assertOriginalHeader(s)
    const first = await walk(session, TILE)
    assert.deepEqual(position(s), [...TILE])
    assert.equal(s.player === actor, true, 'tile Use preserves the PC allocation')
    assert.equal(s.lastCommand?.id, first)
    assert.equal(s.lastCommand?.status, 'completed')
    assert.equal(s.movement === null, true, 'SkipDefault does not retain or veto the reached route')
    assert.equal(visits(s), 1)
    assert.equal(globals(s)['arcanum:2'], 17)
    assert.deepEqual(tileState(s).modifiedTiles, [{ mapId: MAP, location: [...TILE] }])
    assertOriginalHeader(s)
    await walk(session, START)
    assert.equal(visits(s), 1, 'walking off a scripted tile does not execute it')
    await walk(session, TILE)
    assert.equal(visits(s), 2)
    assert.equal(globals(s)['arcanum:2'], 17, 're-entry begins from the original counter byte')
    assert.equal(tileState(s).modifiedTiles.length, 1)
    assertOriginalHeader(s)
    assertPublicPrivacy(session)
    const messages = session.events.filter(row => row.event === 'authority:presentation')
    assert.equal(messages.length, 2)
    assert.equal(
      messages.every(
        row => row.room === 'authority:owner' && row.payload.text === PRIVATE_MESSAGE && row.payload.targetId === '0',
      ),
      true,
      'tile messages are private owner events',
    )
    await s.stop()
    assert.equal(Reflect.get(s, 'tileScripts') === null, true, 'stop releases the tile service')
  })

test('schema35 real server checkpoints rewind tile markers and globals and restore both in a fresh world', async t => {
  const f = await fixture(t, 3),
    session = await f.create(),
    s = session.server
  const empty = s.createCheckpoint()
  assert.equal(empty.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(empty.originalTileScripts.version, 1)
  assert.equal(empty.originalTileScripts.modifiedTiles.length, 0)
  await walk(session, TILE)
  const dirty = s.createCheckpoint()
  assert.equal(dirty.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(dirty.originalTileScripts.identity, empty.originalTileScripts.identity)
  assert.deepEqual(dirty.originalTileScripts.modifiedTiles, [{ mapId: MAP, location: [...TILE] }])
  assert.equal(dirty.scripts.engine.shared.variables['arcanum:1'], 1)
  assert.equal(dirty.scripts.engine.shared.variables['arcanum:2'], 17)
  const savedFile = path.join(f.directory, 'saved-tile-checkpoint.json')
  await fs.writeFile(savedFile, JSON.stringify(dirty))
  s.applyCheckpoint(s.validateCheckpoint(JSON.parse(JSON.stringify(empty))))
  assert.deepEqual(position(s), [...START])
  assert.equal(visits(s), 0)
  assert.equal(tileState(s).modifiedTiles.length, 0)
  s.applyCheckpoint(s.validateCheckpoint(JSON.parse(await fs.readFile(savedFile, 'utf8'))))
  assert.deepEqual(position(s), [...TILE])
  assert.equal(visits(s), 1)
  assert.equal(globals(s)['arcanum:2'], 17)
  assert.equal(tileState(s).modifiedTiles.length, 1)
  assertOriginalHeader(s)
  const old = { ...dirty, version: 33 }
  delete old.originalTileScripts
  assert.throws(() => s.validateCheckpoint(old), { code: 'CHECKPOINT_INCOMPATIBLE' })
  for (const markers of [
    [{ mapId: MAP, location: [132, 258] }],
    [
      { mapId: MAP, location: [...TILE] },
      { mapId: MAP, location: [...TILE] },
    ],
  ]) {
    const invalid = JSON.parse(JSON.stringify(dirty))
    invalid.originalTileScripts.modifiedTiles = markers
    assert.throws(() => s.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
    assert.equal(visits(s), 1)
    assert.equal(tileState(s).modifiedTiles.length, 1)
    assert.deepEqual(position(s), [...TILE])
  }
  await walk(session, START)
  await walk(session, TILE)
  assert.equal(visits(s), 2)
  assert.equal(globals(s)['arcanum:2'], 17)
  const identity = s.contentIdentity
  await s.stop()
  // A real job boundary expires leases before the next independent server.
  await new Promise<void>(resolve => setImmediate(resolve))
  const fresh = await f.create(),
    next = fresh.server
  assert.equal(next.contentIdentity, identity)
  assert.equal(visits(next), 0)
  assert.equal(tileState(next).modifiedTiles.length, 0)
  next.applyCheckpoint(next.validateCheckpoint(JSON.parse(await fs.readFile(savedFile, 'utf8'))))
  assert.deepEqual(position(next), [...TILE])
  assert.equal(visits(next), 1)
  assert.equal(tileState(next).modifiedTiles.length, 1)
  await walk(fresh, START)
  await walk(fresh, TILE)
  assert.equal(visits(next), 2)
  assert.equal(globals(next)['arcanum:2'], 17)
  assertOriginalHeader(next)
  assertPublicPrivacy(fresh)
})

test('an unsupported reached tile script rolls back effects and RNG while the completed move remains', async t => {
  const f = await fixture(t, 2, true),
    session = await f.create(),
    s = session.server,
    before = s.scripts.snapshot().engine
  const commandId = await walk(session, TILE),
    after = s.scripts.snapshot().engine
  assert.deepEqual(position(s), [...TILE], 'script failure does not reverse the preceding completed step')
  assert.equal(s.lastCommand?.id, commandId)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand?.message ?? '', /getStoryState/)
  assert.equal(s.movement === null, true, 'the failed script terminalizes the route')
  assert.equal(visits(s), 0)
  assert.equal(after.shared.variables['arcanum:2'], undefined)
  assert.equal(after.rng, before.rng)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
  assert.equal(Object.keys(after.attachments).length, 0)
  assert.equal(tileState(s).modifiedTiles.length, 0)
  assertOriginalHeader(s)
  assertPublicPrivacy(session)
  assert.equal(s.scriptEffects.length, 0)
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
  )
})

test('a quiet shared-state tile reached midroute publishes a mutation through the real simulation tick', async t => {
  const f = await fixture(t, 2, false, true),
    session = await f.create(),
    s = session.server
  const accepted = await s.command(session.owner, {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: s.lastCommandId + 1,
    actorId: '0',
    type: 'move',
    target: [132, 258],
  })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  assert.equal(accepted.status, 'accepted')
  assert.deepEqual(accepted.path, [[...START], [...TILE], [132, 258]])
  assert.equal(s.movement !== null, true, 'the two-step command owns a route')
  const afterCommand = s.mutationRevision,
    previousRevision = s.revision,
    beforeEvents = session.events.length
  // Exercise the regular tick. Calling walk()/publish() here would itself
  // request a mutation and hide the intermediate-tile publication regression.
  s.advanceSimulation(s.movement.startedAt + 1100)
  assert.deepEqual(position(s), [...TILE])
  assert.equal(s.movement !== null, true, 'the final route step remains pending')
  assert.equal(s.movement.index, 1)
  assert.equal(s.lastCommand?.status, 'accepted')
  assert.equal(visits(s), 1)
  assert.equal(globals(s)['arcanum:2'], 17)
  assert.deepEqual(tileState(s).modifiedTiles, [{ mapId: MAP, location: [...TILE] }])
  assertOriginalHeader(s)
  assert.equal(s.revision > previousRevision, true, 'the intermediate step publishes a snapshot')
  assert.equal(
    s.mutationRevision > afterCommand,
    true,
    'quiet tile effects invalidate private views before the route finishes',
  )
  assert.equal(s.mutationRevision, s.revision)
  const newEvents = session.events.slice(beforeEvents)
  assert.equal(
    newEvents.some(
      row =>
        row.room === 'socket:observer' &&
        row.event === 'authority:snapshot' &&
        row.payload.mutationRevision === s.mutationRevision,
    ),
    true,
    'observers receive the committed mutation revision',
  )
  assert.equal(
    session.events.some(row => row.event === 'authority:presentation'),
    false,
    'the quiet script queues no presentation event',
  )
  assert.equal(s.scriptEffects.length, 0)
  assertPublicPrivacy(session)
})

test('real tile movement uses numeric inherited PC NAME and leaves the Doc6560 branch untaken', async t => {
  const f = await fixture(t, 2, false, false, 'valid'),
    session = await f.create(),
    s = session.server
  assert.equal(Object.hasOwn(s.player.base, 'nameIndex'), false)
  assert.equal(s.player.base.nameIndex, 6000)
  const commandId = await walk(session, TILE)
  assert.deepEqual(position(s), [...TILE])
  assert.equal(s.lastCommand?.id, commandId)
  assert.equal(s.lastCommand?.status, 'completed')
  assert.equal(s.movement === null, true)
  assert.equal(globals(s)['arcanum:90'], 1)
  assert.equal(globals(s)['arcanum:91'], 1)
  assert.equal(
    tileState(s).modifiedTiles.length,
    0,
    'the nonmatching Doc predicate returns default without removing the source tile',
  )
  assertOriginalHeader(s)
  assertPublicPrivacy(session)
  await walk(session, START)
  await walk(session, TILE)
  assert.equal(globals(s)['arcanum:91'], 2, 'the unchanged original tile script runs again on real re-entry')
  assert.equal(s.lastCommand?.status, 'completed')
  assertOriginalHeader(s)
})

test('a reached tile with missing numeric NAME still interrupts honestly and rolls back predicate effects', async t => {
  const f = await fixture(t, 2, false, false, 'missing'),
    session = await f.create(),
    s = session.server,
    before = s.scripts.snapshot().engine
  const commandId = await walk(session, TILE),
    after = s.scripts.snapshot().engine
  assert.deepEqual(position(s), [...TILE])
  assert.equal(s.lastCommand?.id, commandId)
  assert.equal(s.lastCommand?.status, 'interrupted')
  assert.equal(s.lastCommand?.code, 'SCRIPT_FAILED')
  assert.match(s.lastCommand?.message ?? '', /NAME is unavailable.*arcanum:42:0 objIsNamed/)
  assert.equal(s.movement === null, true)
  assert.equal(globals(s)['arcanum:90'], undefined)
  assert.equal(globals(s)['arcanum:91'], undefined)
  assert.equal(after.rng, before.rng)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(tileState(s).modifiedTiles.length, 0)
  assertOriginalHeader(s)
  assertPublicPrivacy(session)
})
