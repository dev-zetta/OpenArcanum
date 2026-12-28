// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit optional actual Source7 route acceptance. Real owner/observer RPCs,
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
  selected = process.env.OPENARCANUM_SOURCE_PC_MOTION_ROUTE === '1',
  rulePath = path.join(dataPath, 'rules/OriginalPcMotion.json'),
  ruleSha = '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37'
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1],
  immediate = () => new Promise<void>(resolve => setImmediate(resolve))
let api: any, clips: any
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
    process.env.OPENARCANUM_SOURCE_PC_MOTION_ROUTE === undefined || selected,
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
          "export {createAuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer'",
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
function chooseEven(
  map: any,
  origin: readonly number[],
): { approach: number[][]; from: number[]; to: number[]; direction: number } {
  // Bounded read-only search for a genuine open rectangle. A public Move must
  // actually walk any approach; no position or passability is ever assigned.
  const queue = [{ point: [...origin], path: [[...origin]] }],
    seen = new Set([origin.join(',')]),
    deltas = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]
  for (let cursor = 0; cursor < queue.length && cursor < 49; cursor++) {
    const row = queue[cursor]!
    for (const [dx, dy, direction] of [
      [1, -1, 2],
      [-1, 1, 6],
    ]) {
      const to = [row.point[0] + dx, row.point[1] + dy]
      if (stepAllowed(map, row.point, to)) return { approach: row.path, from: row.point, to, direction }
    }
    if (row.path.length >= 4) continue
    for (const [dx, dy] of deltas) {
      const to = [row.point[0] + dx, row.point[1] + dy],
        key = to.join(',')
      if (
        seen.has(key) ||
        Math.max(Math.abs(to[0] - origin[0]), Math.abs(to[1] - origin[1])) > 3 ||
        !stepAllowed(map, row.point, to)
      )
        continue
      seen.add(key)
      queue.push({ point: to, path: [...row.path, to] })
    }
  }
  throw Error('No real open East/West source segment within the bounded three-tile approach')
}
async function delivered(ready: () => boolean, label: string): Promise<void> {
  const until = performance.now() + 3000
  while (!ready() && performance.now() < until) await new Promise<void>(resolve => setTimeout(resolve, 5))
  assert.equal(ready(), true, label)
}

test('actual Source7 PC Walk uses native frames partial crossings pause exact completion and interruption over real owner observer sockets', {
  skip: !selected,
  timeout: 150000,
}, async t => {
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-pc-route-')),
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
  let restoreTerrain: (() => void) | undefined, restoreGenerators: (() => void) | undefined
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
    restoreTerrain?.()
    restoreGenerators?.()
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
      assert.equal(existsSync(checkpointPath), false, 'refused Save never writes a private checkpoint')
      assert.equal(hash(await bounded(rulePath, 65536)), ruleSha)
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  // Observe genuine runtime generator commits without changing RNG, clocks,
  // allocation or movement. The same owner must retain its exact private phase.
  const registrations: any[] = [],
    generators = server.advanceOriginalGenerators,
    generatorDescriptor = Object.getOwnPropertyDescriptor(server, 'advanceOriginalGenerators')
  server.advanceOriginalGenerators = function (clockGameMs: number) {
    const manager = this.world.entityManager,
      beforeRegistry = manager.entities,
      owner = this.sourceSpellWorld.pcMotion,
      before = owner.snapshot(),
      beforeWord = owner.sourceCurrentAid(this.player),
      beforeRoute = this.movement,
      beforeIndex = beforeRoute?.index ?? null,
      births = new Set(this.npcBirths.snapshot().retained.map((row: any) => row.birth.id)),
      beforeSize = beforeRegistry.size
    const changed = Reflect.apply(generators, this, [clockGameMs])
    if (manager.entities !== beforeRegistry) {
      assert.equal(registrations.length < 16, true, 'bounded genuine registry trace')
      assert.deepEqual(
        owner.snapshot(),
        before,
        'registry publication retains native frame, deadline, location and offset',
      )
      assert.equal(
        owner.sourceCurrentAid(this.player),
        beforeWord,
        'registry publication retains the genuine current ART word',
      )
      assert.equal(this.sourceSpellWorld.pcMotion === owner, true, 'the same motion owner survives registration')
      assert.equal(this.movement === beforeRoute, true, 'registry publication does not replace the accepted route')
      assert.equal(this.movement?.index ?? null, beforeIndex, 'registry publication does not advance route center')
      const born = this.npcBirths.snapshot().retained.filter((row: any) => row.active && !births.has(row.birth.id))
      assert.equal(born.length > 0 && born.length <= 8, true, 'changed registry belongs to actual generator births')
      for (const row of born) {
        const actor = manager.entities.get(row.birth.id)
        assert.equal(!!actor, true)
        assert.equal(actor.sourcePath, row.birth.id)
        assert.equal(actor.base.type, 'Npc')
      }
      assert.equal(manager.entities.size > beforeSize, true)
      registrations.push({
        clockGameMs,
        activeRoute: !!beforeRoute,
        frame: before.locomotion.mode === null ? null : before.locomotion.frame,
        offset: [...before.locomotion.screenOffset],
        birthIds: born.map((row: any) => row.birth.id),
        sourceIds: born.map((row: any) => row.birth.sourceId),
        beforeSize,
        afterSize: manager.entities.size,
      })
    }
    return changed
  }
  restoreGenerators = () => {
    if (generatorDescriptor) Object.defineProperty(server, 'advanceOriginalGenerators', generatorDescriptor)
    else delete server.advanceOriginalGenerators
  }
  assert.equal(connection.version, api.PROTOCOL_VERSION)
  assert.equal(server.sourceSpellWorld.pcMotion.profile, 'selected-source-pc16086-private-walk-v1')
  const view = () => {
    const snapshot = server.getSnapshot()
    assert.equal(!!snapshot, true, 'actual Source Server remains live')
    assert.equal(server.stopped, false)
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
        const row = scalar(snapshot)
        lane.latest = snapshot
        assert.equal(lane.observations.length < 256, true, 'bounded source pose delivery trace')
        lane.observations.push({
          revision: snapshot.revision,
          location: row.location,
          frame: row.pose.animation?.frame ?? null,
          offset: [...row.pose.screenOffset],
        })
      } catch (error) {
        if (transportFaults.length < 8)
          transportFaults.push(error instanceof Error ? error.message : 'source snapshot failed')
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
    lane.latest = joined.snapshot
    scalar(joined.snapshot)
    let id = joined.nextCommandId ?? 1
    lane.command = async (type: string, fields: Record<string, unknown> = {}) => {
      const current = view()
      return socket.timeout(12000).emitWithAck('authority:command', {
        version: api.PROTOCOL_VERSION,
        id: id++,
        actorId: '0',
        type,
        ...fields,
        ...(current.travel ? { mapEpoch: current.mapEpoch } : {}),
      })
    }
    return lane
  }
  const owner = await connect(connection.ownerToken),
    observer = await connect(connection.observerToken),
    initial = scalar(view()),
    motion = server.sourceSpellWorld.pcMotion
  assert.equal(initial.pose.animation, null)
  assert.deepEqual(initial.pose.screenOffset, [0, 0])
  assert.equal(view().checkpoint.supported, true)
  assert.equal(Object.hasOwn(view(), 'pcMotion'), false)
  assert.equal(
    Object.hasOwn(own(view()), 'currentAid'),
    false,
    'private current-word authority stays off the public actor',
  )
  for (const type of ['save', 'load']) {
    const ack = await owner.command(type)
    assert.equal(ack.ok, false)
    assert.equal(ack.code, 'BUSY')
  }
  const foreign = await observer.command('move', { target: initial.location })
  assert.equal(foreign.ok, false)
  assert.equal(foreign.code, 'FORBIDDEN')
  const crossings: any[] = [],
    terrain = server.executePositionTerrain,
    descriptor = Object.getOwnPropertyDescriptor(server, 'executePositionTerrain')
  server.executePositionTerrain = function (actor: any, ...args: any[]) {
    const result = Reflect.apply(terrain, this, [actor, ...args])
    if (actor === this.player) {
      assert.equal(crossings.length < 32, true, 'bounded real position callback trace')
      const state = motion.snapshot(),
        route = this.movement
      crossings.push({
        location: [...state.location],
        offset: [...state.locomotion.screenOffset],
        direction: state.locomotion.direction,
        frame: state.locomotion.frame,
        awaiting: state.locomotion.awaitingCenter,
        completed: state.segmentCompleted,
        index: route?.index ?? null,
        commandId: route?.commandId ?? null,
      })
    }
    return result
  }
  restoreTerrain = () => {
    if (descriptor) Object.defineProperty(server, 'executePositionTerrain', descriptor)
    else delete server.executePositionTerrain
  }
  const pump = async (delta = 250) => {
    server.advanceSimulation(
      delta === 0 ? server.scriptTickAt : Math.max(performance.now(), server.scriptTickAt + delta),
    )
    assert.equal(server.stopped, false, 'real source simulation did not halt')
    assert.deepEqual(errors, [])
    await immediate()
    view()
  }
  const complete = async (ack: any, label: string) => {
    assert.equal(ack.ok, true, label)
    assert.equal(ack.status, 'accepted')
    assert.equal(ack.path.length >= 2 && ack.path.length <= 8, true)
    for (let i = 1; i < ack.path.length; i++)
      assert.equal(
        Math.max(Math.abs(ack.path[i][0] - ack.path[i - 1][0]), Math.abs(ack.path[i][1] - ack.path[i - 1][1])),
        1,
      )
    for (let n = 0; server.movement && n < 96; n++) await pump()
    assert.equal(server.movement, null, label + ' completes within bounded real native frame pumps')
    const terminal = own(view()).lastCommand
    assert.equal(terminal.id, ack.id)
    assert.equal(terminal.status, 'completed', String(terminal.code ?? 'no-code'))
    assert.deepEqual(scalar(view()).location, ack.path.at(-1))
    assert.equal(scalar(view()).pose.animation, null)
    assert.deepEqual(scalar(view()).pose.screenOffset, [0, 0])
    await delivered(
      () =>
        owner.latest?.actors[0]?.lastCommand?.id === ack.id &&
        owner.latest.actors[0].lastCommand.status === 'completed' &&
        observer.latest?.actors[0]?.lastCommand?.id === ack.id &&
        observer.latest.actors[0].lastCommand.status === 'completed',
      'both sockets receive exact native completion',
    )
  }
  const plan = chooseEven(server.map, initial.location)
  t.diagnostic(
    'actual source route ' +
      JSON.stringify({
        initial: initial.location,
        approach: plan.approach,
        target: plan.to,
        direction: plan.direction,
      }),
  )
  if (!same(plan.from, initial.location))
    await complete(
      await owner.command('move', { target: plan.from }),
      'ordinary public approach to open native segment',
    )
  assert.deepEqual(scalar(view()).location, plan.from)
  assert.equal(stepAllowed(server.map, plan.from, plan.to), true)
  crossings.length = 0
  const ack = await owner.command('move', { target: plan.to })
  assert.equal(ack.ok, true)
  assert.equal(ack.status, 'accepted')
  assert.deepEqual(ack.path, [plan.from, plan.to])
  const announced = scalar(view())
  assert.equal(announced.pose.direction, plan.direction)
  assert.equal(announced.pose.animation.mode, 'walk')
  assert.equal(announced.pose.animation.frame, 0)
  // Native delay0 makes exactly frame1 due at the unchanged Script clock.
  // Do this BEFORE Pause: Pause legitimately advances through its own instant.
  // Raw ART motion, not a fabricated clip or pose, supplies this witness.
  await pump(0)
  const first = scalar(view()),
    delta = clips.walk.motions[plan.direction][1]
  assert.equal(first.pose.animation.frame, 1)
  assert.deepEqual(first.location, plan.from)
  assert.deepEqual(first.pose.screenOffset, delta)
  assert.equal((motion.sourceCurrentAid(server.player) >>> 14) & 31, 1)
  const movingSave = await owner.command('save')
  assert.equal(movingSave.ok, false)
  assert.equal(movingSave.code, 'BUSY')
  const pause = await owner.command('pause')
  assert.equal(pause.ok, true)
  // Freeze the phase actually accepted by Pause, which may have consumed more
  // due frames. No frame1 assumption survives the public pause boundary.
  const frozen = scalar(view()),
    clock = server.scripts.clockMs
  await pump()
  await pump()
  assert.deepEqual(scalar(view()), frozen)
  assert.equal(server.scripts.clockMs, clock)
  assert.equal(view().pause.paused, true)
  t.diagnostic(
    'actual paused source phase ' +
      JSON.stringify({
        location: frozen.location,
        frame: frozen.pose.animation?.frame ?? null,
        offset: frozen.pose.screenOffset,
        clock,
      }),
  )
  assert.equal((await owner.command('resume')).ok, true)
  await complete(ack, 'selected even-direction public native Move')
  const reached = crossings.filter(row => row.commandId === ack.id)
  assert.equal(reached.length, 2, 'actual source East/West clip reaches both partial logical tiles')
  assert.equal(same(reached[0].location, plan.to), false)
  assert.deepEqual(reached[1].location, plan.to)
  for (const row of reached) {
    assert.equal(row.index, 0, 'route index waits for target-center completion')
    assert.equal(row.completed, false)
    assert.equal(row.awaiting, true)
  }
  assert.equal(
    owner.observations.some((row: any) => row.frame !== null),
    true,
  )
  assert.equal(
    observer.observations.some((row: any) => row.frame !== null),
    true,
  )
  assert.equal(server.player.visual.classes.current.rawId, 0x28002000)
  assert.deepEqual([server.player.base.offset.x, server.player.base.offset.y], [0, 0])
  // Exercise a real center-only route continuation, rather than infer it from
  // several separate one-segment commands. Search at most the16 ring2 cells.
  const multiOrigin = scalar(view()).location
  let multiTarget: number[] | undefined
  for (let dx = -2; dx <= 2 && !multiTarget; dx++)
    for (let dy = -2; dy <= 2; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue
      const target = [multiOrigin[0] + dx, multiOrigin[1] + dy]
      if (!server.map.getTile(target[0], target[1])?.type || server.map.isTileBlocked(target[0], target[1])) continue
      const path = server.map.pathFind
        .findPath(new api.Location(multiOrigin), new api.Location(target))
        .map((point: any) => [point.x, point.y])
      if (path.length < 3 || path.length > 8 || !same(path.at(-1), target)) continue
      let safe = true
      for (let i = 1; i < path.length; i++) {
        const from = path[i - 1],
          to = path[i],
          cells = from[0] !== to[0] && from[1] !== to[1] ? [[from[0], to[1]], [to[0], from[1]], to] : [to]
        if (!stepAllowed(server.map, from, to) || cells.some((cell: number[]) => server.travel?.at(cell))) {
          safe = false
          break
        }
      }
      if (safe) {
        multiTarget = target
        break
      }
    }
  assert.equal(!!multiTarget, true, 'bounded loaded source map supplies a real multi-segment route')
  const multiAck = await owner.command('move', { target: multiTarget })
  assert.equal(multiAck.ok, true)
  assert.equal(multiAck.path.length >= 3, true)
  await complete(multiAck, 'multi-segment public native Move')
  t.diagnostic(
    'actual multi-segment source route ' +
      JSON.stringify({ id: multiAck.id, path: multiAck.path, terminal: own(view()).lastCommand.status }),
  )
  const at = scalar(view()).location
  let blocked: number[] | undefined,
    checked = 0
  // The selected route can end in an open field. Search only loaded real
  // cells, in bounded rings, rather than assume a blocker within two tiles.
  for (let radius = 1; radius <= 32 && !blocked; radius++)
    for (let dx = -radius; dx <= radius && !blocked; dx++)
      for (let dy = -radius; dy <= radius; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue
        assert.equal(++checked <= 4224, true, 'bounded real blocker lookup')
        const to = [at[0] + dx, at[1] + dy]
        if (server.map.getTile(to[0], to[1])?.type && server.map.isTileBlocked(to[0], to[1])) {
          blocked = to
          break
        }
      }
  assert.equal(!!blocked, true, 'loaded source occupancy supplies a real blocked destination within32tiles')
  const refused = await owner.command('move', { target: blocked })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'BLOCKED')
  assert.deepEqual(scalar(view()).location, at)
  assert.equal(server.movement, null)
  const returnAck = await owner.command('move', { target: plan.from })
  assert.equal(returnAck.ok, true)
  assert.equal(returnAck.status, 'accepted')
  await pump(0)
  const accepted = scalar(view()),
    route = server.movement
  assert.equal(!!route, true)
  assert.equal(accepted.pose.animation.mode, 'walk')
  // This is an explicit trusted-host cancellation of a real active route, not
  // an invented dynamic obstacle or a bypass of the public movement RPC.
  assert.equal(server.interruptNativeMovement(route, 'BLOCKED', 'Explicit test-host route interruption'), true)
  server.publish()
  const interrupted = scalar(view())
  assert.equal(server.movement, null)
  assert.equal(own(view()).lastCommand.id, returnAck.id)
  assert.equal(own(view()).lastCommand.status, 'interrupted')
  assert.equal(own(view()).lastCommand.code, 'BLOCKED')
  assert.equal(interrupted.pose.animation, null)
  assert.deepEqual(interrupted.location, accepted.location)
  assert.deepEqual(interrupted.pose.screenOffset, accepted.pose.screenOffset)
  await pump()
  await pump()
  assert.deepEqual(scalar(view()), interrupted, 'interrupted phase neither restarts nor recenters on later clocks')
  await delivered(
    () =>
      owner.latest?.actors[0]?.lastCommand?.id === returnAck.id &&
      owner.latest.actors[0].lastCommand.status === 'interrupted' &&
      observer.latest?.actors[0]?.lastCommand?.id === returnAck.id &&
      observer.latest.actors[0].lastCommand.status === 'interrupted',
    'both sockets receive actual interrupted route',
  )
  for (const type of ['save', 'load']) {
    const result = await owner.command(type)
    assert.equal(result.ok, false)
    assert.equal(result.code, 'BUSY')
  }
  assert.equal(
    registrations.length > 0,
    true,
    'actual Source7 runtime must witness a genuine changed registry, not a fixed-roster fallback',
  )
  t.diagnostic('actual source generator registry continuation ' + JSON.stringify(registrations))
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
