// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit optional actual Source7 interaction-approach acceptance. One genuine
// world, owner/observer RPCs and source ART; no actor/flags/clock/data injection.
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
  selected = process.env.OPENARCANUM_SOURCE_PC_APPROACHES === '1',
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
    process.env.OPENARCANUM_SOURCE_PC_APPROACHES === undefined || selected,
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

const DOOR =
    MAP + '/Sector/1315/1409/Portal/static-b89ac203af28a701a648f7305fe2e6d7a9c5ffb555752e02bdba06ef168dd432.json',
  CONTAINER = MAP + '/Sector/1315/1409/Container/3C4EB679-13CA-11D4-8F1D-00E02920220C.json',
  SOGG = MAP + '/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json',
  CONTAINER_ITEMS = [
    MAP + '/Sector/1315/1409/Gold/E4EFE15E-453B-11D4-8F1D-00E02920220C.json',
    MAP + '/Sector/1315/1409/Armor/E4EFE15D-453B-11D4-8F1D-00E02920220C.json',
  ]
const distance = (a: readonly number[], b: readonly number[]) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))
async function delivered(ready: () => boolean, label: string): Promise<void> {
  const until = performance.now() + 3000
  while (!ready() && performance.now() < until) await new Promise<void>(resolve => setTimeout(resolve, 5))
  assert.equal(ready(), true, label)
}
function publicPrivacy(snapshot: any): void {
  const container = snapshot.containers.find((row: any) => row.id === CONTAINER)
  assert.equal(!!container, true)
  assert.equal(Object.hasOwn(container, 'items'), false, 'public container summary has no private item rows')
  const result = own(snapshot).lastCommand?.result
  if (result) {
    assert.equal(Object.hasOwn(result, 'items'), false)
    assert.equal(Object.hasOwn(result, 'options'), false)
    assert.equal(Object.hasOwn(result, 'text'), false)
  }
}

test('actual Source7 native Walk Use approaches reach final Stand once before door action private container Inspect and original Talk', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  const caseStarted = performance.now()
  await census()
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-pc-approaches-')),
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
    originalError = console.error,
    actions: any[] = [],
    arrivals: any[] = [],
    lanes: any[] = [],
    stageTimes: { stage: string; elapsedMs: number }[] = []
  let loopStage = 'startup',
    stageStarted = caseStarted,
    lastProgress: any = null
  const enterStage = (stage: string) => {
    assert.equal(stageTimes.length < 8, true, 'bounded scalar stage timing trace')
    stageTimes.push({ stage: loopStage, elapsedMs: Math.round(performance.now() - stageStarted) })
    loopStage = stage
    stageStarted = performance.now()
  }
  const progress = (phase: string) =>
    t.diagnostic(
      'actual approach ' +
        phase +
        ' ' +
        JSON.stringify({
          stage: loopStage,
          stageElapsedMs: Math.round(performance.now() - stageStarted),
          elapsedMs: Math.round(performance.now() - caseStarted),
          ticks,
          last: lastProgress,
          completedStages: stageTimes,
        }),
    )
  let restoreAction: (() => void) | undefined,
    restoreArrival: (() => void) | undefined,
    doorCommand: number | null = null,
    ticks = 0,
    totalPoints = 0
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
    progress('teardown-progress')
    restoreAction?.()
    restoreArrival?.()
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
      assert.equal(existsSync(checkpointPath), false, 'this scenario never requests or writes a Save')
      await census()
      assert.equal(hash(await bounded(rulePath, 65536)), ruleSha)
      assert.equal(
        hash(await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)),
        '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff65e426790d2ce506',
      )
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
  const motion = server.sourceSpellWorld.pcMotion,
    handle = server.liveReferences.handleFor(server.player),
    door = server.doors.states.get(DOOR)
  assert.equal(!!handle, true)
  assert.equal(!!door, true)
  assert.equal(door.entity.base.prototype, 2028)
  assert.equal(door.open, false)
  assert.deepEqual([door.entity.base.location.x, door.entity.base.location.y], [84196, 90234])
  assert.deepEqual([...door.entity.portal.flags], [])
  assert.equal(server.originalPortals.supports(DOOR), true, 'actual native Portal action owns the selected source door')
  const container = server.containers.states.get(CONTAINER),
    sogg = server.originalConversations.targets.get(SOGG)
  assert.equal(!!container, true)
  assert.equal(!!sogg, true)
  assert.equal(container.entity.base.prototype, 3044)
  assert.deepEqual([container.entity.base.location.x, container.entity.base.location.y], [84194, 90226])
  assert.deepEqual([...container.entity.container.flags].sort(), ['Locked', 'NeverLocked'])
  assert.equal(
    server.containers.policy(container).code,
    undefined,
    'genuine NeverLocked source policy admits this actual container',
  )
  assert.deepEqual([sogg.entity.base.location.x, sogg.entity.base.location.y], [84191, 90239])
  assert.equal(server.scripts.engine.peekBinding(SOGG + '#9')?.scriptId, 'arcanum:1644')
  const view = () => {
    const snapshot = lanes[0]?.latest
    assert.equal(!!snapshot, true, 'actual joined owner snapshot required')
    assert.equal(server.stopped, false)
    server.assertHealthyWorld()
    assert.equal(snapshot.revision, server.revision, 'view must use the exact current published revision')
    assert.equal(snapshot.mapId, server.mapId)
    assert.equal(snapshot.scriptEpoch, server.scriptEpoch)
    assert.equal(snapshot.mapEpoch, server.travel ? server.mapEpoch : undefined)
    assert.equal(lanes.length, 2)
    for (const lane of lanes)
      assert.equal(
        lane.socket.connected && lane.socket.id === lane.socketId,
        true,
        'actual approach audience cannot reconnect',
      )
    assert.deepEqual(snapshot.movementModes, ['walk', 'run'])
    assert.equal(snapshot.checkpoint.supported, true)
    assert.deepEqual(errors, [])
    assert.deepEqual(transportFaults, [])
    publicPrivacy(snapshot)
    return snapshot
  }
  const deliveredCurrent = async (label: string) => {
    const revision = server.revision,
      mapId = server.mapId,
      scriptEpoch = server.scriptEpoch,
      mapEpoch = server.travel ? server.mapEpoch : undefined
    await delivered(
      () =>
        lanes.length === 2 &&
        lanes.every(
          lane =>
            lane.latest?.revision === revision &&
            lane.latest.mapId === mapId &&
            lane.latest.scriptEpoch === scriptEpoch &&
            lane.latest.mapEpoch === mapEpoch,
        ),
      label,
    )
    assert.equal(server.revision, revision)
    assert.equal(server.mapId, mapId)
    assert.equal(server.scriptEpoch, scriptEpoch)
    assert.equal(server.travel ? server.mapEpoch : undefined, mapEpoch)
  }
  const physical = (snapshot: any) => {
    const value = scalar(snapshot),
      word = motion.sourceCurrentAid(server.player)
    assert.equal(
      server.liveReferences.handleFor(server.player) === handle,
      true,
      'same selected runtime handle survives genuine registry changes',
    )
    assert.equal(server.liveReferences.resolve(handle)?.entity === server.player, true)
    assert.equal(
      server.map.getTile(...value.location).Pc['0'] === server.player,
      true,
      'real tile occupancy matches the current logical source pose',
    )
    assert.equal(server.player.visual.classes.current.rawId, 0x28002000, 'source Visual remains immutable provenance')
    assert.deepEqual(
      [server.player.base.offset.x, server.player.base.offset.y],
      [0, 0],
      'the native motor owns its private accepted offset',
    )
    assert.equal((word >>> 6) & 31, value.pose.animation ? 1 : 0)
    assert.equal((word >>> 14) & 31, value.pose.animation?.frame ?? 0)
    if (value.pose.animation) {
      assert.equal(value.pose.animation.mode, 'walk')
      assert.equal(value.pose.animation.frameDurationMs, 58)
    }
    return value
  }
  // Delegating host observations never replace action results or change source
  // actors, pending goals or simulation state. Restore exact descriptors first
  // on teardown. Only scalar/pose DTOs are retained.
  const action = server.applyUse,
    actionDescriptor = Object.getOwnPropertyDescriptor(server, 'applyUse')
  server.applyUse = function (service: any, pending: any) {
    assert.equal(actions.length < 16, true, 'bounded actual action trace')
    const beforePose = motion.sourcePose(),
      word = motion.sourceCurrentAid(this.player),
      beforeOpen = door.open,
      row = {
        targetId: String(pending.targetId),
        location: [this.player.base.location.x, this.player.base.location.y],
        pose: beforePose,
        word,
        commandId: this.lastCommand?.id ?? null,
        beforeOpen,
        afterOpen: beforeOpen,
        code: null as string | null,
      }
    const result: any = Reflect.apply(action, this, [service, pending])
    row.afterOpen = door.open
    row.code = result.code ?? null
    actions.push(row)
    assert.equal(beforePose.animation, null, 'pending Use runs only after genuine native Stand')
    assert.deepEqual(beforePose.screenOffset, [0, 0], 'pending Use runs at final target center')
    assert.equal((word >>> 6) & 31, 0)
    assert.equal((word >>> 14) & 31, 0)
    return result
  }
  restoreAction = () => {
    if (actionDescriptor) Object.defineProperty(server, 'applyUse', actionDescriptor)
    else delete server.applyUse
  }
  const terrain = server.executePositionTerrain,
    terrainDescriptor = Object.getOwnPropertyDescriptor(server, 'executePositionTerrain')
  server.executePositionTerrain = function (actor: any, point: readonly number[]) {
    if (actor === this.player && doorCommand !== null && this.lastCommand?.id === doorCommand) {
      assert.equal(arrivals.length < 64, true, 'bounded real door-route crossing trace')
      const state = motion.snapshot()
      arrivals.push({
        location: [...point],
        segmentCompleted: state.segmentCompleted,
        actionCalls: actions.length,
        doorOpen: door.open,
      })
      assert.equal(actions.length, 0, 'no pending door Use action fires at an intermediate physical crossing')
      assert.equal(door.open, false)
    }
    return Reflect.apply(terrain, this, [actor, point])
  }
  restoreArrival = () => {
    if (terrainDescriptor) Object.defineProperty(server, 'executePositionTerrain', terrainDescriptor)
    else delete server.executePositionTerrain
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
        publicPrivacy(snapshot)
        const value = scalar(snapshot)
        lane.latest = snapshot
        assert.equal(lane.observations.length < 512, true, 'bounded actual approach socket trace')
        assert.equal(
          value.pose.animation === null || value.pose.animation.mode === 'walk',
          true,
          'Use never silently inherits the Run preference',
        )
        lane.observations.push({
          revision: snapshot.revision,
          location: value.location,
          mode: value.pose.animation?.mode ?? null,
          frame: value.pose.animation?.frame ?? null,
          offset: [...value.pose.screenOffset],
          commandId: own(snapshot).lastCommand?.id ?? null,
          status: own(snapshot).lastCommand?.status ?? null,
          doorOpen: snapshot.doors.find((row: any) => row.id === DOOR)?.open ?? null,
        })
      } catch (error) {
        if (transportFaults.length < 8)
          transportFaults.push(error instanceof Error ? error.message : 'Approach snapshot failed')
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
    publicPrivacy(joined.snapshot)
    lane.latest = joined.snapshot
    lane.socket = socket
    lane.socketId = socket.id
    lanes.push(lane)
    let id = joined.nextCommandId ?? 1
    lane.command = async (type: string, fields: Record<string, unknown> = {}) => {
      const input = {
        version: api.PROTOCOL_VERSION,
        id: id++,
        actorId: '0',
        type,
        ...fields,
        ...(lane.latest.travel ? { mapEpoch: lane.latest.mapEpoch } : {}),
      }
      const result = await socket.timeout(12000).emitWithAck('authority:command', input)
      if (result.ok)
        await deliveredCurrent(
          'both actual audiences receive current ' + type + ' publication before its next assertion',
        )
      return result
    }
    return lane
  }
  const ackDiagnostic = (phase: string, ack: any) => {
    const value = {
      phase,
      id: ack?.id ?? null,
      ok: ack?.ok ?? null,
      status: ack?.status ?? null,
      code: ack?.code ?? null,
      message: typeof ack?.message === 'string' ? ack.message.slice(0, 1024) : null,
      targetId: typeof ack?.targetId === 'string' ? ack.targetId.slice(0, 1024) : null,
      pathPoints: Array.isArray(ack?.path) ? ack.path.length : null,
    }
    t.diagnostic('actual approach ACK ' + JSON.stringify(value))
    return JSON.stringify(value)
  }
  const owner = await connect(connection.ownerToken),
    observer = await connect(connection.observerToken),
    initial = physical(view())
  assert.deepEqual(initial.location, [84191, 90237], 'unchanged genuine Source7 spawn')
  assert.equal(initial.pose.animation, null)
  assert.deepEqual(initial.pose.screenOffset, [0, 0])
  const pump = async (delta = 250) => {
    assert.equal(++ticks <= 384, true, 'bounded normal host advances across all three actual approaches')
    const route = server.movement,
      index = route?.index
    server.advanceSimulation(
      delta === 0 ? server.scriptTickAt : Math.max(performance.now(), server.scriptTickAt + delta),
    )
    await immediate()
    await deliveredCurrent('both actual audiences receive current manual-advance publication')
    const snapshot = view(),
      value = scalar(snapshot),
      command = own(snapshot).lastCommand
    if (route && server.movement) {
      assert.equal(server.movement === route, true, 'one genuine accepted route survives this advance')
      assert.equal(server.movement.index >= index, true, 'accepted route index is monotonic')
    }
    lastProgress = {
      revision: snapshot.revision,
      id: command?.id ?? null,
      status: command?.status ?? null,
      clock: server.scripts.clockMs,
      index: server.movement?.index ?? null,
      location: value.location,
      frame: value.pose.animation?.frame ?? 0,
      offset: [...value.pose.screenOffset],
    }
    if (ticks % 8 === 0) progress('progress')
    return snapshot
  }
  const prepared = (service: any, targetId: string) => {
    const result =
      service === server.doors
        ? service.prepareApproach(targetId, server.player)
        : service.prepare(targetId, server.player)
    assert.equal(result.code, undefined, String(result.message ?? 'no source approach'))
    const route = result.path.map((p: readonly number[]) => [...p])
    assert.equal(route.length >= 1 && route.length <= 64, true)
    assert.deepEqual(route[0], physical(view()).location)
    for (let i = 1; i < route.length; i++)
      assert.equal(
        stepAllowed(server.map, route[i - 1], route[i]),
        true,
        'service path remains a real traversable adjacent source route',
      )
    totalPoints += route.length
    assert.equal(totalPoints <= 128, true, 'bounded total read-only service route points')
    return { route, pending: result.pending }
  }
  const waitTerminal = async (id: number, label: string) => {
    let snapshot = view()
    for (let n = 0; server.movement && n < 192; n++) snapshot = await pump()
    assert.equal(server.movement, null, label + ' finishes within its bounded native driver budget')
    const terminal = own(snapshot).lastCommand,
      value = physical(snapshot)
    assert.equal(terminal.id, id)
    assert.equal(terminal.type, 'use')
    assert.equal(terminal.status, 'completed', String(terminal.code ?? 'no-code'))
    assert.equal(value.pose.animation, null)
    assert.deepEqual(value.pose.screenOffset, [0, 0])
    assert.equal(motion.snapshot().runRequested, false)
    await delivered(
      () =>
        [owner, observer].every(
          lane => own(lane.latest).lastCommand?.id === id && own(lane.latest).lastCommand?.status === 'completed',
        ),
      label + ' completion delivered to both sockets',
    )
    for (const lane of [owner, observer]) assert.deepEqual(scalar(lane.latest), value)
    return { snapshot, terminal, value }
  }
  // 1. The ordinary source door is far from the unchanged spawn. Its first
  // Use must actually walk, preserve the old closed state and run only at center.
  enterStage('door-approach')
  const doorPlan = prepared(server.doors, DOOR)
  assert.equal(doorPlan.route.length >= 4, true, 'selected first door has a genuine delayed approach')
  const forbidden = await observer.command('use', { targetId: DOOR })
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.code, 'FORBIDDEN')
  const doorAck = await owner.command('use', { targetId: DOOR })
  assert.equal(doorAck.ok, true)
  assert.equal(doorAck.status, 'accepted')
  assert.equal(doorAck.targetId, DOOR)
  assert.deepEqual(doorAck.path, doorPlan.route)
  doorCommand = doorAck.id
  const announced = physical(view())
  assert.equal(announced.pose.animation.mode, 'walk')
  assert.equal(announced.pose.animation.frame, 0)
  assert.equal((motion.sourceCurrentAid(server.player) >>> 6) & 31, 1)
  assert.equal(motion.snapshot().runRequested, false)
  assert.equal(door.open, false)
  assert.equal(actions.length, 0)
  const firstView = await pump(0),
    first = physical(firstView),
    dx = first.location[0] - announced.location[0],
    dy = first.location[1] - announced.location[1],
    rawDelta = clips.walk.motions[announced.pose.direction][1]
  assert.equal(first.pose.animation.mode, 'walk')
  assert.equal(first.pose.animation.frame, 1)
  assert.equal(clips.walk.rawFps, 17)
  assert.deepEqual(
    [
      40 * (dx - dy) + first.pose.screenOffset[0] - announced.pose.screenOffset[0],
      20 * (dx + dy) + first.pose.screenOffset[1] - announced.pose.screenOffset[1],
    ],
    rawDelta,
    'first genuine approach displacement equals independently parsed native Walk ART',
  )
  assert.equal(actions.length, 0)
  assert.equal(door.open, false)
  const pause = await owner.command('pause')
  assert.equal(pause.ok, true)
  const frozen = physical(view()),
    privateFrozen = motion.snapshot(),
    clock = server.scripts.clockMs
  assert.equal(view().pause.paused, true)
  assert.equal(own(view()).lastCommand.id, doorAck.id)
  assert.equal(frozen.pose.animation.mode, 'walk')
  assert.equal(actions.length, 0)
  assert.equal(door.open, false)
  await pump()
  await pump()
  assert.deepEqual(physical(view()), frozen)
  assert.deepEqual(motion.snapshot(), privateFrozen)
  assert.equal(server.scripts.clockMs, clock)
  await delivered(
    () => owner.latest?.pause?.paused === true && observer.latest?.pause?.paused === true,
    'both sockets observe the pending Use pause',
  )
  for (const lane of [owner, observer]) assert.deepEqual(scalar(lane.latest), frozen)
  assert.equal((await owner.command('resume')).ok, true)
  const opened = await waitTerminal(doorAck.id, 'actual door Use')
  doorCommand = null
  assert.deepEqual(opened.value.location, doorAck.path.at(-1))
  assert.equal(opened.terminal.targetId, DOOR)
  assert.equal(opened.terminal.result.targetId, DOOR)
  assert.equal(opened.terminal.result.open, true)
  assert.equal(door.open, true)
  assert.equal(actions.length, 1)
  assert.equal(actions[0].targetId, DOOR)
  assert.equal(actions[0].commandId, doorAck.id)
  assert.deepEqual(actions[0].location, doorAck.path.at(-1))
  assert.deepEqual([actions[0].beforeOpen, actions[0].afterOpen, actions[0].code], [false, true, null])
  assert.equal(arrivals.length > 0, true)
  assert.equal(
    arrivals.some(row => row.segmentCompleted === false),
    true,
    'real noncenter crossings cannot apply the pending action',
  )
  assert.equal(
    arrivals.every(row => row.actionCalls === 0 && row.doorOpen === false),
    true,
  )
  await pump()
  await pump()
  assert.equal(actions.length, 1, 'idle ticks never replay the completed door action')
  assert.equal(door.open, true)
  enterStage('door-near-actions')
  for (const nextOpen of [false, true]) {
    const ack = await owner.command('use', { targetId: DOOR })
    assert.equal(ack.ok, true, ackDiagnostic('near-door-open-' + nextOpen, ack))
    assert.equal(ack.status, 'completed')
    assert.deepEqual(ack.path, [opened.value.location])
    assert.equal(ack.result.open, nextOpen)
    assert.equal(door.open, nextOpen)
    assert.equal(physical(view()).pose.animation, null)
  }
  assert.equal(actions.length, 3)
  t.diagnostic(
    'actual Source7 delayed native door Use ' +
      JSON.stringify({
        id: doorAck.id,
        path: doorAck.path,
        firstFrame: first.pose.animation.frame,
        firstOffset: first.pose.screenOffset,
        pausedFrame: frozen.pose.animation.frame,
        pausedOffset: frozen.pose.screenOffset,
        arrivalCount: arrivals.length,
        noncenterArrivals: arrivals.filter(row => !row.segmentCompleted).length,
        actionCalls: actions.length,
        finalLocation: opened.value.location,
      }),
  )
  // 2. Existing container permission/signature rules choose the source path;
  // only the owner's later Inspect acknowledgement discloses its two item rows.
  enterStage('container-approach')
  const containerPlan = prepared(server.containers, CONTAINER)
  assert.equal(containerPlan.route.length > 1, true)
  const containerAck = await owner.command('use', { targetId: CONTAINER })
  assert.equal(containerAck.ok, true, ackDiagnostic('container-use', containerAck))
  assert.equal(containerAck.status, 'accepted')
  assert.deepEqual(containerAck.path, containerPlan.route)
  const reachedContainer = await waitTerminal(containerAck.id, 'actual container Use')
  assert.deepEqual(reachedContainer.value.location, containerAck.path.at(-1))
  assert.deepEqual(reachedContainer.terminal.result, { kind: 'container', targetId: CONTAINER })
  enterStage('container-inspect')
  const inspected = await owner.command('inspect', { targetId: CONTAINER })
  assert.equal(inspected.ok, true, ackDiagnostic('container-inspect', inspected))
  assert.equal(inspected.status, 'completed')
  assert.equal(inspected.result.kind, 'container')
  assert.equal(inspected.result.targetId, CONTAINER)
  assert.equal(Array.isArray(inspected.result.items), true)
  assert.equal(inspected.result.items.length, 2)
  assert.deepEqual(inspected.result.items.map((row: any) => row.id).sort(), [...CONTAINER_ITEMS].sort())
  const denied = await observer.command('inspect', { targetId: CONTAINER })
  assert.equal(denied.ok, false)
  assert.equal(denied.code, 'FORBIDDEN')
  assert.equal(Object.hasOwn(denied, 'result'), false)
  await delivered(
    () => own(observer.latest).lastCommand?.id === inspected.id,
    'observer receives only the public Inspect summary',
  )
  publicPrivacy(observer.latest)
  assert.deepEqual(own(observer.latest).lastCommand.result, { kind: 'container', targetId: CONTAINER })
  t.diagnostic(
    'actual Source7 private container approach ' +
      JSON.stringify({
        id: containerAck.id,
        path: containerAck.path,
        inspectId: inspected.id,
        privateItemCount: inspected.result.items.length,
        observerForbidden: denied.code,
      }),
  )
  // 3. Already-near Talk<5 and an initially-far Talk's MoveNear1 child are
  // separate native contracts. This phase starts far away and uses the actual
  // service's source-backed chosen path, never a hardcoded pose or radius4 goal.
  enterStage('speaker-approach')
  const beforeSpeaker = physical(view()),
    speakerPoint = [sogg.entity.base.location.x, sogg.entity.base.location.y]
  assert.equal(
    distance(beforeSpeaker.location, speakerPoint) >= 5,
    true,
    'container endpoint is genuinely outside immediate original Talk range',
  )
  const speakerPlan = prepared(server.originalConversations, SOGG)
  assert.equal(speakerPlan.route.length > 1, true)
  assert.equal(
    distance(speakerPlan.route.at(-1), speakerPoint) <= 1,
    true,
    'initially-far native Talk chooses its MoveNear1 endpoint, not the immediate Talk radius',
  )
  const speakerAck = await owner.command('use', { targetId: SOGG })
  assert.equal(speakerAck.ok, true, ackDiagnostic('speaker-use', speakerAck))
  assert.equal(speakerAck.status, 'accepted')
  assert.deepEqual(speakerAck.path, speakerPlan.route)
  const reachedSpeaker = await waitTerminal(speakerAck.id, 'actual source speaker Use')
  assert.deepEqual(reachedSpeaker.value.location, speakerAck.path.at(-1))
  assert.deepEqual(reachedSpeaker.terminal.result, { kind: 'conversation', targetId: SOGG })
  enterStage('speaker-talk')
  const talked = await owner.command('talk', { targetId: SOGG })
  assert.equal(talked.ok, true, ackDiagnostic('speaker-talk', talked))
  assert.equal(talked.status, 'completed')
  assert.equal(talked.result.kind, 'conversation')
  assert.equal(talked.result.targetId, SOGG)
  assert.equal(typeof talked.result.text, 'string')
  assert.equal(talked.result.text.length > 0, true)
  assert.equal(Array.isArray(talked.result.options) && talked.result.options.length <= 64, true)
  assert.equal(typeof talked.result.conversationId, 'string')
  const talkFinal = physical(view())
  assert.deepEqual(talkFinal.location, reachedSpeaker.value.location)
  assert.equal(talkFinal.pose.animation, null)
  assert.deepEqual(talkFinal.pose.screenOffset, [0, 0])
  await delivered(
    () => own(observer.latest).lastCommand?.id === talked.id,
    'public Talk completion is delivered without the private dialogue page',
  )
  publicPrivacy(observer.latest)
  assert.equal(Object.hasOwn(observer.latest, 'conversation'), false)
  assert.equal(actions.filter(row => row.targetId === DOOR).length, 3)
  assert.equal(actions.filter(row => row.targetId === CONTAINER).length, 1)
  assert.equal(actions.filter(row => row.targetId === SOGG).length, 1)
  enterStage('finished')
  server.sourceSpellWorld.backend.validate()
  assert.equal(server.liveReferences.resolve(handle)?.entity === server.player, true)
  t.diagnostic(
    'actual Source7 original speaker approach and Talk ' +
      JSON.stringify({
        id: speakerAck.id,
        path: speakerAck.path,
        speakerId: SOGG,
        terminalDistance: distance(talkFinal.location, speakerPoint),
        talkId: talked.id,
        privateOptionCount: talked.result.options.length,
        ticks,
        totalPoints,
      }),
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
