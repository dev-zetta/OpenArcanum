// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit optional actual Source7 checkpoint acceptance. Real owner/observer RPCs,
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
  selected = process.env.OPENARCANUM_SOURCE_PC_CHECKPOINT === '1',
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
    process.env.OPENARCANUM_SOURCE_PC_CHECKPOINT === undefined || selected,
    true,
    'route opt-in must be exactly1',
  )
  if (!selected) return
  assert.equal(existsSync(stage), true, 'explicit actual route requires private Source7')
  assert.equal(await fs.realpath(stage), stage)
  const raw = await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)
  assert.equal(raw.length, 5753420)
  assert.equal(hash(raw), '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff66e426790d2ce506')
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
          "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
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
  MAP + '/Sector/1315/1409/Portal/static-b89ac203af28a701a648f7305fe2e6d7a9c5ffb555752e02bdba06ef168dd432.json'
test('actual Source7 public idle checkpoints restore Run and Door progress with private inventory in the same and a fresh server', {
  skip: !selected,
  timeout: 210000,
}, async t => {
  await census()
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-pc-checkpoint-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    transportFaults: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null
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
  const stop = async () => {
    for (const socket of sockets.splice(0)) socket.disconnect()
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.sourceSpellWorld, null)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const view = () => {
    const value = server.getSnapshot()
    assert.equal(server.stopped, false)
    assert.equal(value.checkpoint.supported, true)
    return value
  }
  const start = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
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
      let latest: any = null
      socket.on('authority:snapshot', (snapshot: any) => {
        try {
          assert.equal(snapshot.version, api.PROTOCOL_VERSION)
          scalar(snapshot)
          latest = snapshot
        } catch (error) {
          if (transportFaults.length < 8)
            transportFaults.push(error instanceof Error ? error.message : 'checkpoint snapshot failed')
        }
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      latest = joined.snapshot
      let id = joined.nextCommandId ?? 1
      return {
        latest: () => latest,
        command: async (type: string, fields: Record<string, unknown> = {}) =>
          socket.timeout(20000).emitWithAck('authority:command', {
            version: api.PROTOCOL_VERSION,
            id: id++,
            actorId: '0',
            type,
            ...fields,
            ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
          }),
      }
    }
    return { owner: await connect(connection.ownerToken), observer: await connect(connection.observerToken) }
  }
  const pump = async () => {
    server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
    await immediate()
    assert.equal(server.stopped, false)
    assert.deepEqual(errors, [])
  }
  const finish = async (id: number) => {
    for (let n = 0; server.movement && n < 40; n++) await pump()
    assert.equal(server.movement, null, 'bounded Source route must finish')
    const completed = own(view()).lastCommand
    assert.equal(completed.id, id)
    assert.equal(completed.status, 'completed', String(completed.code ?? ''))
    const pose = scalar(view())
    assert.equal(pose.pose.animation, null)
    assert.deepEqual(pose.pose.screenOffset, [0, 0])
    return pose
  }
  const inventory = async (lane: any) => {
    const result = await lane.command('inventory')
    assert.equal(result.ok, true, result.message)
    return result.result
  }
  const inventoryRows = (value: any) =>
    value.items
      .map((row: any) => ({ id: row.id, type: row.type, quantity: row.quantity }))
      .sort((a: any, b: any) => a.id.localeCompare(b.id))
  const first = await start(),
    origin = scalar(view()),
    target = [origin.location[0], origin.location[1] - 1]
  assert.equal(server.map.isTileBlocked(target[0], target[1]), false)
  assert.equal((await first.observer.command('save')).code, 'FORBIDDEN')
  assert.equal((await first.owner.command('save')).code, 'BUSY', 'unpaused Source Save requires explicit Pause')
  assert.equal(existsSync(checkpointPath), false)
  const run = await first.owner.command('move', { target, runRequested: true })
  assert.equal(run.ok, true, run.message)
  assert.equal(run.status, 'accepted')
  assert.equal(scalar(view()).pose.animation.mode, 'run')
  const movingBefore = server.sourceSpellWorld.pcMotion.snapshot()
  assert.equal((await first.owner.command('save')).code, 'BUSY')
  assert.deepEqual(
    server.sourceSpellWorld.pcMotion.snapshot(),
    movingBefore,
    'refused Save must not cancel or snap the route',
  )
  const arrived = await finish(run.id)
  assert.deepEqual(arrived.location, target)
  const doorUse = await first.owner.command('use', { targetId: DOOR })
  assert.equal(doorUse.ok, true, doorUse.message)
  assert.equal(doorUse.status, 'accepted')
  assert.equal(doorUse.path.length > 2, true)
  const opened = await finish(doorUse.id),
    checkpointLocation = opened.location,
    away = doorUse.path.at(-2)
  assert.equal(server.doors.states.get(DOOR).open, true)
  assert.equal(!!away, true)
  assert.equal((await first.owner.command('pause')).ok, true)
  const held = await inventory(first.owner),
    savedRows = inventoryRows(held),
    gold = held.items.find((row: any) => row.type === 'Gold')
  assert.equal(!!gold, true, 'actual Source starting inventory contains Gold')
  const save = await first.owner.command('save')
  assert.equal(save.ok, true, save.message)
  const savedBytes = await fs.readFile(checkpointPath),
    saved = JSON.parse(savedBytes.toString('utf8'))
  assert.equal(saved.version, 71)
  assert.equal(saved.originalPcMotion.version, 1)
  assert.deepEqual(saved.actor.location, checkpointLocation)
  assert.deepEqual(saved.originalPcMotion.motion.location, checkpointLocation)
  assert.equal(saved.originalPcMotion.motion.contentIdentity, server.sourceSpellWorld.pcMotionContentIdentity)
  assert.deepEqual(Object.keys(saved.originalPcMotion).sort(), ['currentAid', 'motion', 'version'])
  const savedPose = scalar(view()),
    savedWord = server.sourceSpellWorld.pcMotion.sourceCurrentAid(server.player),
    savedClock = saved.scripts.engine.clockMs,
    beforeEpoch = api.readAuthorityResourceRevision(server.resources).split('/')[0],
    beforeScriptEpoch = view().scriptEpoch
  assert.equal((await first.owner.command('resume')).ok, true)
  const closed = await first.owner.command('use', { targetId: DOOR })
  assert.equal(closed.ok, true, closed.message)
  assert.equal(closed.status, 'completed')
  assert.equal(server.doors.states.get(DOOR).open, false)
  const returnMove = await first.owner.command('move', { target: away })
  assert.equal(returnMove.ok, true, returnMove.message)
  await finish(returnMove.id)
  assert.equal((await first.owner.command('pause')).ok, true)
  const load = await first.owner.command('load')
  assert.equal(load.ok, true, load.message)
  assert.deepEqual(scalar(view()), savedPose)
  assert.deepEqual(inventoryRows(await inventory(first.owner)), savedRows)
  assert.equal(server.doors.states.get(DOOR).open, true, 'Load rewinds the real near-door mutation')
  assert.equal(server.sourceSpellWorld.pcMotion.sourceCurrentAid(server.player), savedWord)
  assert.equal(Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]), Number(beforeEpoch) + 1)
  assert.equal(view().scriptEpoch, beforeScriptEpoch + 1)
  assert.equal(view().pause.paused, true)
  assert.equal(server.scripts.clockMs, savedClock, 'file IO does not advance the paused restored script clock')
  assert.equal(own(view()).lastCommand.id, load.id)
  assert.equal(own(view()).lastCommand.type, 'load')
  assert.equal(
    (await first.owner.command('examine', { targetId: null, scriptEpoch: beforeScriptEpoch })).code,
    'STALE_SCRIPT_EPOCH',
  )
  assert.deepEqual(await fs.readFile(checkpointPath), savedBytes, 'Load does not rewrite checkpoint bytes')
  t.diagnostic(
    'same-server Source checkpoint ' +
      JSON.stringify({
        version: saved.version,
        location: checkpointLocation,
        word: savedWord,
        doorOpen: true,
        resourceEpoch: api.readAuthorityResourceRevision(server.resources).split('/')[0],
        scriptEpoch: view().scriptEpoch,
        inventory: savedRows.length,
      }),
  )
  await stop()
  const fresh = await start()
  assert.deepEqual(scalar(view()).location, origin.location)
  assert.equal((await fresh.owner.command('pause')).ok, true)
  const freshEpoch = api.readAuthorityResourceRevision(server.resources).split('/')[0],
    freshLoad = await fresh.owner.command('load')
  assert.equal(freshLoad.ok, true, freshLoad.message)
  assert.deepEqual(scalar(view()), savedPose)
  assert.deepEqual(inventoryRows(await inventory(fresh.owner)), savedRows)
  assert.equal(server.doors.states.get(DOOR).open, true)
  assert.equal(server.sourceSpellWorld.pcMotion.sourceCurrentAid(server.player), savedWord)
  assert.equal(Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]), Number(freshEpoch) + 1)
  assert.equal((await fresh.owner.command('resume')).ok, true)
  const afterLoad = await fresh.owner.command('move', { target: away, runRequested: true })
  assert.equal(afterLoad.ok, true, afterLoad.message)
  assert.equal(scalar(view()).pose.animation.mode, 'run')
  await finish(afterLoad.id)
  assert.deepEqual(scalar(view()).location, away)
  t.diagnostic(
    'fresh-server Source checkpoint ' +
      JSON.stringify({
        restoredLocation: checkpointLocation,
        nextMove: afterLoad.id,
        completedAt: away,
        doorOpen: true,
        inventory: savedRows.length,
      }),
  )
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
