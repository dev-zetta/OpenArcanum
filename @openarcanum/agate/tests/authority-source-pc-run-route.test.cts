// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit optional actual Source7 Run acceptance. Real owner/observer RPCs,
// source ART and canonical world commits; no actor/HP/word/offset injection.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { existsSync } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-salve-17190-attempt7'),
  dataPath = path.join(stage, 'data'),
  MAP = 'Arcanum1-024-fixed',
  selected = process.env.OPENARCANUM_SOURCE_PC_RUN_ROUTE === '1',
  rulePath = path.join(dataPath, 'rules/OriginalPcMotion.json'),
  ruleSha = '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37'
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1],
  immediate = () => new Promise<void>(resolve => setImmediate(resolve))
let api: any,
  clips: any,
  expectedFiles: readonly { path: string; bytes: number; sha256: string }[] = []
async function bounded(file: string, maximum: number): Promise<Buffer> {
  const h = await fs.open(file, 'r')
  try {
    const before = await h.stat()
    assert.equal(before.isFile(), true)
    assert.equal(before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const r = await h.read(bytes, count, bytes.length - count, count)
      if (!r.bytesRead) break
      count += r.bytesRead
    }
    assert.equal(count, before.size)
    for (const now of [await h.stat(), await fs.stat(file)])
      assert.deepEqual(
        [now.dev, now.ino, now.size, now.mtimeMs, now.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await h.close()
  }
}
before(async () => {
  assert.equal(
    process.env.OPENARCANUM_SOURCE_PC_RUN_ROUTE === undefined || selected,
    true,
    'route opt-in must be exactly1',
  )
  if (!selected) return
  assert.equal(existsSync(stage), true, 'explicit actual route requires private Source7')
  assert.equal(await fs.realpath(stage), stage)
  const raw = await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)
  assert.equal(raw.length, 5753420)
  assert.equal(hash(raw), '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff65e426790d2ce506')
  const report = JSON.parse(raw.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.profile, report.dataPath],
    ['openarcanum-source-salve-staging', 7, true, 'selected-editor-source-realtime-salve-150-2-17190-v1', dataPath],
  )
  assert.deepEqual(
    [report.files.length, report.baseFiles, report.addedFiles.length, report.source6Preserved],
    [27131, 27062, 69, true],
  )
  assert.deepEqual(report.changedExistingFiles, [])
  assert.equal(report.motionContentProfile, 'selected-source-pc16086-walk-run-content-v1')
  expectedFiles = report.files
  assert.deepEqual(
    [
      report.sourceInputsUnchanged,
      report.originalDataUnchanged,
      report.protectedPublicSavesUnchanged,
      report.worldLoads,
      report.runtimeVerified,
    ],
    [true, true, true, 0, false],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './server/authority/AuthorityServer'",
          "export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
          "export {default as Location} from './shared/Location'",
          "export {readActorSourcePose} from './client/ClientNpcTypes'",
          "export {parseArt} from '@openarcanum/original-formats/art/BinaryArt'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  const ruleRaw = await bounded(rulePath, 65536)
  assert.equal(ruleRaw.length, 9173)
  assert.equal(hash(ruleRaw), ruleSha)
  const rule = JSON.parse(ruleRaw.toString('utf8'))
  assert.equal(rule.profile, 'selected-source-pc16086-walk-run-content-v1')
  clips = {}
  for (const [gait, name, fps] of [
    ['walk', 'hmmuwxab.ART', 17],
    ['run', 'hmmuwxag.ART', 20],
  ] as const) {
    const source = rule.clips[gait].source
    assert.equal(source.path, 'source/OriginalPcMotion/' + name)
    const bytes = await bounded(path.join(dataPath, source.path), 256 * 1024)
    assert.equal(hash(bytes), source.sha256)
    const parsed = api.parseArt(bytes, source.sourceEntry)
    assert.deepEqual(
      [parsed.header.fps, parsed.storedRotations, parsed.header.framesPerRotation, parsed.header.actionFrame],
      [fps, 8, 10, 9],
    )
    clips[gait] = {
      rawFps: fps,
      motions: Array.from({ length: 8 }, (_, rotation) =>
        parsed.frames
          .filter((frame: any) => frame.rotation === rotation)
          .map((frame: any) => [frame.motion.x, frame.motion.y]),
      ),
    }
  }
})
function own(view: any): any {
  const actor = view.actors.find((row: any) => row.id === '0')
  assert.equal(!!actor, true)
  assert.equal(actor.movement, null)
  return actor
}
function scalar(view: any): any {
  const actor = own(view),
    pose = api.readActorSourcePose(actor)
  assert.equal(!!pose, true)
  return { location: [...actor.location], pose }
}
function stepAllowed(map: any, from: readonly number[], to: readonly number[]): boolean {
  const dx = to[0] - from[0],
    dy = to[1] - from[1]
  if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1 || map.isTileBlocked(to[0], to[1])) return false
  return !dx || !dy || (!map.isTileBlocked(from[0] + dx, from[1]) && !map.isTileBlocked(from[0], from[1] + dy))
}
async function census(): Promise<void> {
  const actual: string[] = [],
    queue = ['']
  for (let i = 0; i < queue.length; i++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[i]!), { withFileTypes: true })) {
      const name = queue[i] ? queue[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false, 'source census rejects symbolic links')
      if (entry.isDirectory()) queue.push(name)
      else {
        assert.equal(entry.isFile(), true)
        actual.push(name)
      }
      assert.equal(actual.length + queue.length <= 40000, true, 'bounded source membership census')
    }
  const wanted = expectedFiles.map(row => row.path).sort()
  actual.sort()
  assert.equal(actual.length, wanted.length, 'complete Source7 membership count is immutable')
  for (let i = 0; i < actual.length; i++) assert.equal(actual[i], wanted[i], 'immutable Source7 member ' + i)
  for (const row of expectedFiles) {
    assert.equal(
      path.posix.normalize(row.path) === row.path && !row.path.startsWith('/') && !row.path.split('/').includes('..'),
      true,
    )
    const raw = await bounded(path.join(dataPath, row.path), 40 * 1024 * 1024)
    assert.equal(raw.length, row.bytes, 'source bytes ' + row.path)
    assert.equal(hash(raw), row.sha256, 'source SHA ' + row.path)
  }
}
function chooseRunPath(server: any, origin: readonly number[]): number[][] {
  // A Pause can legitimately repay up to nine due native frames. Select a
  // genuine longer route so the accepted paused phase must still be Run.
  // At most eighty loaded candidate destinations; no actor or map is changed.
  let checked = 0
  for (let radius = 5; radius <= 7; radius++)
    for (const [dx, dy] of [
      [0, -radius],
      [radius, 0],
      [0, radius],
      [-radius, 0],
      ...Array.from({ length: 2 * radius - 1 }, (_, i) => [i - radius + 1, -radius]),
      ...Array.from({ length: 2 * radius - 1 }, (_, i) => [-radius, i - radius + 1]),
    ]) {
      if (++checked > 80) break
      const target = [origin[0]! + dx!, origin[1]! + dy!]
      if (!server.map.getTile(target[0], target[1])?.type || server.map.isTileBlocked(target[0], target[1])) continue
      const route = server.map.pathFind
        .findPath(new api.Location(origin), new api.Location(target))
        .map((p: any) => [p.x, p.y])
      if (route.length < 6 || route.length > 8 || !same(route[0], origin) || !same(route.at(-1), target)) continue
      let safe = true
      for (let i = 1; i < route.length; i++) {
        const from = route[i - 1],
          to = route[i],
          cells = from[0] !== to[0] && from[1] !== to[1] ? [[from[0], to[1]], [to[0], from[1]], to] : [to]
        if (
          !stepAllowed(server.map, from, to) ||
          cells.some((cell: number[]) => server.travel?.at(cell) || !server.map.getTile(cell[0], cell[1])?.type)
        ) {
          safe = false
          break
        }
      }
      if (safe) return route
    }
  throw Error('No genuine loaded six-to-eight-point Run path in eighty bounded candidates')
}
async function delivered(ready: () => boolean, label: string): Promise<void> {
  const until = performance.now() + 3000
  while (!ready() && performance.now() < until) await new Promise<void>(resolve => setTimeout(resolve, 5))
  assert.equal(ready(), true, label)
}
function flagsAndFatigue(server: any): { fatiguePoints: number; fatigueSequence: number } {
  // The native periodic fatigue branch requires CombatModeActive. This actual
  // selected-world assertion proves that branch remains absent throughout.
  assert.deepEqual([...server.player.critter.flags], [])
  assert.deepEqual([...server.player.spell.flags], [])
  const value = server.resources.readCurrent('0')
  assert.equal(value.profile, 'original-pc64')
  assert.equal(value.life, 'conscious')
  assert.equal(value.fatiguePoints > 0, true)
  return { fatiguePoints: value.fatiguePoints, fatigueSequence: value.fatigueSequence }
}

test('actual Source7 public Run uses verified ART native frame and offset with paused same-command completion and unchanged ordinary fatigue', {
  skip: !selected,
  timeout: 150000,
}, async t => {
  await census()
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-pc-run-route-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    }),
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    transportFaults: string[] = [],
    originalError = console.error
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext error]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    try {
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.sourceSpellWorld, null)
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
      assert.equal(existsSync(checkpointPath), false)
      await census()
      assert.equal(hash(await bounded(rulePath, 65536)), ruleSha)
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  assert.equal(connection.version, api.PROTOCOL_VERSION)
  assert.equal(api.PROTOCOL_VERSION, 25)
  const view = () => {
    const snapshot = server.getSnapshot()
    assert.equal(!!snapshot, true)
    assert.equal(server.stopped, false)
    assert.deepEqual(snapshot.movementModes, ['walk', 'run'])
    assert.equal(snapshot.checkpoint.supported, true)
    assert.deepEqual(errors, [])
    assert.deepEqual(transportFaults, [])
    return snapshot
  }
  const connect = async (token: string) => {
    const socket = io(connection.url, {
      auth: { version: api.PROTOCOL_VERSION, token },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    sockets.push(socket)
    const lane: any = { latest: null, observations: [] }
    socket.on('authority:snapshot', (snapshot: any) => {
      try {
        assert.equal(snapshot.version, api.PROTOCOL_VERSION)
        assert.deepEqual(snapshot.movementModes, ['walk', 'run'])
        const value = scalar(snapshot)
        lane.latest = snapshot
        assert.equal(lane.observations.length < 256, true, 'bounded source Run delivery trace')
        lane.observations.push({
          revision: snapshot.revision,
          location: value.location,
          mode: value.pose.animation?.mode ?? null,
          frame: value.pose.animation?.frame ?? null,
          offset: [...value.pose.screenOffset],
          commandId: own(snapshot).lastCommand?.id ?? null,
          status: own(snapshot).lastCommand?.status ?? null,
        })
      } catch (error) {
        if (transportFaults.length < 8)
          transportFaults.push(error instanceof Error ? error.message : 'Run snapshot failed')
      }
    })
    await new Promise<void>((resolve, reject) => {
      const connected = () => {
          socket.off('connect_error', failed)
          resolve()
        },
        failed = (error: Error) => {
          socket.off('connect', connected)
          reject(error)
        }
      socket.once('connect', connected)
      socket.once('connect_error', failed)
      socket.connect()
    })
    const joined = await socket.timeout(12000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    assert.equal(joined.version, api.PROTOCOL_VERSION)
    assert.deepEqual(joined.snapshot.movementModes, ['walk', 'run'])
    lane.latest = joined.snapshot
    scalar(joined.snapshot)
    let id = joined.nextCommandId ?? 1
    const payload = (type: string, fields: Record<string, unknown>) => ({
      version: api.PROTOCOL_VERSION,
      id,
      actorId: '0',
      type,
      ...fields,
      ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
    })
    lane.rawMove = (fields: Record<string, unknown>) =>
      socket.timeout(12000).emitWithAck('authority:command', payload('move', fields))
    lane.command = async (type: string, fields: Record<string, unknown> = {}) => {
      const input = payload(type, fields)
      id++
      return socket.timeout(12000).emitWithAck('authority:command', input)
    }
    return lane
  }
  const owner = await connect(connection.ownerToken),
    observer = await connect(connection.observerToken),
    initial = scalar(view()),
    motion = server.sourceSpellWorld.pcMotion,
    fatigue = flagsAndFatigue(server),
    planned = chooseRunPath(server, initial.location)
  assert.equal(initial.pose.animation, null)
  assert.deepEqual(initial.pose.screenOffset, [0, 0])
  assert.equal(motion.snapshot().runRequested, false)
  assert.equal(Object.hasOwn(view(), 'pcMotion'), false)
  assert.equal(Object.hasOwn(own(view()), 'currentAid'), false)
  const foreign = await observer.command('move', { target: planned.at(-1), runRequested: true })
  assert.equal(foreign.ok, false)
  assert.equal(foreign.code, 'FORBIDDEN')
  const previous = await owner.rawMove({ version: 16, target: planned.at(-1), runRequested: true })
  assert.equal(previous.ok, false)
  assert.equal(previous.code, 'VERSION_MISMATCH')
  const malformed = await owner.rawMove({ target: planned.at(-1), runRequested: 'true' })
  assert.equal(malformed.ok, false)
  assert.equal(malformed.code, 'INVALID_COMMAND')
  assert.equal(malformed.id, previous.id)
  assert.equal(server.movement, null)
  assert.deepEqual(scalar(view()), initial)
  assert.deepEqual(flagsAndFatigue(server), fatigue)
  const ack = await owner.command('move', { target: planned.at(-1), runRequested: true })
  assert.equal(ack.ok, true)
  assert.equal(ack.status, 'accepted')
  assert.equal(ack.id, malformed.id, 'old protocol and invalid Run schema did not consume the command ID')
  assert.deepEqual(ack.path, planned)
  assert.equal(ack.path.length >= 6 && ack.path.length <= 8, true)
  const announced = scalar(view()),
    accepted = motion.snapshot(),
    word = motion.sourceCurrentAid(server.player)
  assert.equal(server.movement.runRequested, true)
  assert.equal(accepted.runRequested, true)
  assert.equal(announced.pose.animation.mode, 'run')
  assert.equal(announced.pose.animation.frame, 0)
  assert.equal(announced.pose.animation.frameDurationMs, 50)
  assert.equal((word >>> 6) & 31, 6, 'genuine CURRENT_AID selects native Run6')
  assert.equal((word >>> 14) & 31, 0)
  assert.equal(
    server.player.visual.classes.current.rawId,
    0x28002000,
    'immutable source Stand descriptor is provenance',
  )
  t.diagnostic(
    'actual Source7 Run route ' +
      JSON.stringify({
        id: ack.id,
        path: ack.path,
        direction: announced.pose.direction,
        rawRunFps: clips.run.rawFps,
        frameDurationMs: 50,
        fatiguePoints: fatigue.fatiguePoints,
      }),
  )
  const pump = async (delta = 250) => {
    server.advanceSimulation(
      delta === 0 ? server.scriptTickAt : Math.max(performance.now(), server.scriptTickAt + delta),
    )
    assert.equal(server.stopped, false)
    assert.deepEqual(errors, [])
    await immediate()
    view()
  }
  // Native delay0 produces exactly frame1 at the unchanged Script clock. A
  // real Run delta may cross a logical tile: compare world-screen displacement
  // using the renderer's fixed tile basis, rather than pretend no crossing.
  await pump(0)
  const first = scalar(view()),
    dx = first.location[0] - announced.location[0],
    dy = first.location[1] - announced.location[1],
    raw = clips.run.motions[announced.pose.direction][1]
  assert.equal(first.pose.animation.mode, 'run')
  assert.equal(first.pose.animation.frame, 1)
  assert.equal(first.pose.animation.frameDurationMs, 50)
  assert.deepEqual(
    [
      40 * (dx - dy) + first.pose.screenOffset[0] - announced.pose.screenOffset[0],
      20 * (dx + dy) + first.pose.screenOffset[1] - announced.pose.screenOffset[1],
    ],
    raw,
    'actual accepted first-frame displacement equals independent raw Run ART delta',
  )
  assert.equal(raw[0] !== 0 || raw[1] !== 0, true)
  assert.equal((motion.sourceCurrentAid(server.player) >>> 6) & 31, 6)
  assert.equal((motion.sourceCurrentAid(server.player) >>> 14) & 31, 1)
  assert.equal((await owner.command('pause')).ok, true)
  const frozen = scalar(view()),
    privateFrozen = motion.snapshot(),
    clock = server.scripts.clockMs
  assert.equal(view().pause.paused, true)
  assert.equal(frozen.pose.animation.mode, 'run', 'selected route remains active when public Pause is accepted')
  assert.equal(privateFrozen.runRequested, true)
  assert.equal(own(view()).lastCommand.id, ack.id)
  await pump()
  await pump()
  assert.deepEqual(scalar(view()), frozen)
  assert.deepEqual(motion.snapshot(), privateFrozen)
  assert.equal(server.scripts.clockMs, clock)
  assert.deepEqual(flagsAndFatigue(server), fatigue)
  await delivered(
    () => owner.latest?.pause?.paused === true && observer.latest?.pause?.paused === true,
    'both sockets observe paused Run',
  )
  for (const lane of [owner, observer]) assert.deepEqual(scalar(lane.latest), frozen)
  t.diagnostic(
    'actual paused Run ' +
      JSON.stringify({
        id: ack.id,
        location: frozen.location,
        frame: frozen.pose.animation.frame,
        offset: frozen.pose.screenOffset,
        clock,
        acceptedRequest: privateFrozen.runRequested,
      }),
  )
  assert.equal((await owner.command('resume')).ok, true)
  assert.equal(own(view()).lastCommand.id, ack.id)
  for (let n = 0; server.movement && n < 96; n++) await pump()
  assert.equal(server.movement, null, 'real Run completes through the existing bounded native driver')
  const terminal = own(view()).lastCommand,
    finished = scalar(view()),
    privateFinished = motion.snapshot(),
    terminalWord = motion.sourceCurrentAid(server.player)
  assert.equal(terminal.id, ack.id)
  assert.equal(terminal.status, 'completed', String(terminal.code ?? 'no-code'))
  assert.deepEqual(finished.location, ack.path.at(-1))
  assert.equal(finished.pose.animation, null)
  assert.deepEqual(finished.pose.screenOffset, [0, 0])
  assert.equal(privateFinished.runRequested, false, 'normal source finish retires the genuine accepted native request')
  assert.equal((terminalWord >>> 6) & 31, 0)
  assert.equal((terminalWord >>> 14) & 31, 0)
  assert.deepEqual(flagsAndFatigue(server), fatigue)
  assert.equal(server.player.visual.classes.current.rawId, 0x28002000)
  assert.deepEqual([server.player.base.offset.x, server.player.base.offset.y], [0, 0])
  await delivered(
    () =>
      [owner, observer].every(
        lane => own(lane.latest).lastCommand.id === ack.id && own(lane.latest).lastCommand.status === 'completed',
      ),
    'owner and observer receive the same Run command completion',
  )
  for (const lane of [owner, observer]) {
    assert.deepEqual(scalar(lane.latest), finished)
    assert.equal(
      lane.observations.some((row: any) => row.commandId === ack.id && row.mode === 'run'),
      true,
    )
  }
  for (const type of ['save', 'load']) {
    const refusal = await owner.command(type)
    assert.equal(refusal.ok, false)
    assert.equal(refusal.code, 'BUSY')
  }
  t.diagnostic(
    'actual completed Run ' +
      JSON.stringify({
        id: ack.id,
        location: finished.location,
        acceptedRequest: privateFinished.runRequested,
        fatiguePoints: fatigue.fatiguePoints,
        status: terminal.status,
      }),
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
