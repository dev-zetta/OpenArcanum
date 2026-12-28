// SPDX-License-Identifier: GPL-3.0-or-later
// Optional genuine Source owner compatibility fixture. Only the authored Map
// entry is changed before startup; no NPC/prototype/raw source fields are edited.
// Real item births/transfers/public Use coexist with the enrolled Lukan registry.
// This is not the natural Source4 gameplay or native UI acceptance scenario.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { constants } = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-talk-attempt4'),
  originalData = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_ACTOR_CASTING_CLOCK === '1',
  MAP = 'Arcanum1-024-fixed',
  SPAWN = [84163, 90219],
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  PATIENT = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  mapFile = MAP + '/Map.json',
  STAGE_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
let api: any, report: any
const hashBuffer = Buffer.alloc(128 * 1024) // all stable pin reads are sequential in this one-case fixture
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  json = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const h = await fs.open(file, 'r'),
    buffer = hashBuffer,
    digest = createHash('sha256')
  try {
    const before = await h.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    let read = 0
    for (;;) {
      const row = await h.read(buffer, 0, buffer.length, read)
      if (!row.bytesRead) break
      digest.update(buffer.subarray(0, row.bytesRead))
      read += row.bytesRead
    }
    const key = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(read, before.size)
    assert.deepEqual(key(await h.stat()), key(before))
    assert.deepEqual(key(await fs.stat(file)), key(before))
    return { bytes: read, sha256: digest.digest('hex') }
  } finally {
    await h.close()
  }
}
async function names(directory: string) {
  const files: string[] = [],
    todo = ['']
  for (let i = 0; i < todo.length; i++)
    for (const entry of await fs.readdir(path.join(directory, todo[i]!), { withFileTypes: true })) {
      const name = todo[i] ? todo[i] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) todo.push(name)
      else {
        assert.equal(entry.isFile(), true)
        files.push(name)
      }
      assert.equal(files.length + todo.length < 40000, true)
    }
  return files.sort()
}
async function originalCensus() {
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  assert.deepEqual(await names(originalData), report.files.map((row: any) => row.path).sort())
  for (const row of report.files)
    assert.deepEqual(await pin(path.join(originalData, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of report.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_ACTOR_CASTING_CLOCK === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024), STAGE_PIN)
  report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.dataPath,
      report.files.length,
      report.protectedPublicSaves.length,
    ],
    ['openarcanum-source-lukan-floating-staging', 1, true, originalData, 27283, 8],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalSpeechFacingOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {readAuthorityOriginalSpellCastingAnimationClock,assertAuthoritySourceCastingActorGoalsExcluded} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellCasting'",
          "export {default as Location} from './@openarcanum/agate/src/shared/Location'",
        ].join('\n'),
        resolveDir: root,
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
})
test('genuine enrolled Source Lukan idle and active turns coexist with unrelated public Salve Casting on the same committed clock', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-actor-casting-')),
    dataPath = path.join(directory, 'data'),
    errors: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'clone',
    phaseCount = 0
  const observedAt = performance.now()
  const mark = (value: string) => {
      phase = value
      t.diagnostic('Actor Casting compatibility ' + value)
      if (++phaseCount <= 128)
        console.info(
          'ACTOR_CASTING_PHASE ' +
            JSON.stringify({ phase: value, elapsedMs: Math.round(performance.now() - observedAt) }),
        )
    },
    immediate = () => new Promise<void>(resolve => setImmediate(resolve))
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(v => (v instanceof Error ? v.message : typeof v === 'string' ? v : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const healthy = () => {
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault, null)
    assert.equal(server.scripts.fault, null)
    assert.equal(server.scripts.engine.failure, null)
    assert.deepEqual(errors, [])
  }
  const view = () => {
      healthy()
      return server.getSnapshot()
    },
    scheduler = () => {
      healthy()
      return json(server.sourceSpellWorld.animationSchedulerSnapshot())
    },
    animation = () => {
      healthy()
      const lane = json(server.sourceSpellWorld.actorAnimationSnapshot()),
        common = scheduler()
      assert.equal(lane.profile, 'original-actor-animation-shared-v1')
      return { ...lane, clockNative: common.clockNative, pumpRemainder: common.pumpRemainder }
    },
    casting = () => {
      healthy()
      return json(server.originalSpellCasting.snapshot())
    },
    active = (image: any) => image.cells.filter((row: any) => row.state.actorId === LUKAN && row.state.active),
    word = (image: any) => {
      const rows = image.actors.filter((row: any) => row.actorId === LUKAN)
      assert.equal(rows.length, 1)
      return rows[0].currentAid
    },
    patient = () => {
      const rows = server.resources.snapshot().actors.filter((row: any) => row.id === PATIENT)
      assert.equal(rows.length, 1)
      return rows[0]
    }
  t.after(async () => {
    t.diagnostic('Actor Casting compatibility last phase ' + phase)
    console.info('ACTOR_CASTING_LAST_PHASE ' + phase)
    mark('teardown-begin')
    try {
      for (const socket of sockets) {
        socket.removeAllListeners()
        socket.disconnect()
      }
      if (server) {
        mark('server-stop-before')
        await server.stop()
        mark('server-stop-returned')
        assert.equal(server.timer, null)
        assert.equal(server.httpServer?.listening ?? false, false)
        assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
        assert.equal(server.assetLoader.archives.length, 0)
      }
      mark('teardown-original-census-before')
      await originalCensus()
      mark('teardown-original-census-complete')
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      mark('scratch-cleanup-before')
      await fs.rm(directory, { recursive: true, force: true })
      mark('scratch-cleanup-complete')
    }
  })
  mark('original-census-before')
  await originalCensus()
  mark('original-census-complete')
  await fs.mkdir(dataPath)
  mark('clone-files-before')
  const originalMap = JSON.parse(await fs.readFile(path.join(originalData, mapFile), 'utf8'))
  assert.deepEqual(originalMap.startLocation, [84186, 90107])
  const derivedMap = Buffer.from(JSON.stringify({ ...originalMap, startLocation: SPAWN }, null, 2) + '\n')
  for (const row of report.files) {
    assert.equal(!path.isAbsolute(row.path) && !row.path.split('/').includes('..'), true)
    const target = path.join(dataPath, row.path)
    await fs.mkdir(path.dirname(target), { recursive: true })
    if (row.path === mapFile) await fs.writeFile(target, derivedMap, { flag: 'wx' })
    else
      await fs.copyFile(path.join(originalData, row.path), target, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL)
  }
  mark('clone-files-complete-derived-census-before')
  assert.deepEqual(await names(dataPath), report.files.map((row: any) => row.path).sort())
  for (const row of report.files)
    assert.deepEqual(
      await pin(path.join(dataPath, row.path)),
      row.path === mapFile
        ? { bytes: derivedMap.length, sha256: hash(derivedMap) }
        : { bytes: row.bytes, sha256: row.sha256 },
      row.path,
    )
  mark('derived-census-complete')
  t.diagnostic(
    JSON.stringify({
      authoredLayoutOnly: mapFile,
      original: originalMap.startLocation,
      derived: SPAWN,
      derivedBytes: derivedMap.length,
      derivedSha256: hash(derivedMap),
      unchangedOtherFiles: report.files.length - 1,
    }),
  )
  mark('actual-source-bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  mark('server-start-before')
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  mark('server-start-returned-initial-owner-reads-before')
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
  assert.equal(server.npcRunQueue, null)
  assert.equal(
    server.sourceSpellWorld !== null &&
      server.originalSpellCasting !== null &&
      server.itemBirths !== null &&
      server.nativeItemTransfers !== null,
    true,
  )
  mark('initial-animation-snapshots-before')
  assert.deepEqual([(word(animation()) >>> 11) & 7, active(animation()).length], [6, 0])
  mark('initial-animation-snapshots-returned-resource-before')
  assert.equal(patient().healthDamage, 3)
  mark('initial-resource-returned-socket-before')
  const socket = io(connection.url, {
    auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
    autoConnect: false,
    reconnection: false,
    forceNew: true,
    transports: ['websocket'],
    timeout: 5000,
  })
  sockets.push(socket)
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve)
    socket.once('connect_error', reject)
    socket.connect()
  })
  mark('socket-connected-join-before')
  const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
  assert.equal(joined.ok, true)
  let nextId = joined.nextCommandId ?? 1
  mark('join-returned')
  const command = (type: string, fields: Record<string, unknown> = {}) =>
    socket.timeout(20000).emitWithAck('authority:command', {
      version: api.PROTOCOL_VERSION,
      id: nextId++,
      actorId: '0',
      type,
      ...fields,
      ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
    })
  const success = (ack: any) => {
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  const commit = (action: (draft: any) => void) => {
    const tx = server.scripts.engine.prepareDraft(action)
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    healthy()
  }
  const pump = async (delta: number) => {
    server.advanceSimulation(server.scriptTickAt + delta)
    healthy()
    await immediate()
  }
  const use = (id: string) =>
    command('use-item', {
      itemId: id,
      targetId: PATIENT,
      expectedRevision: view().revision,
      scriptEpoch: view().scriptEpoch,
    })
  const inventory = async () => success(await command('inventory')).result
  const move = async (destination: number[], onMoving?: () => Promise<void>) => {
    mark('public-move-command-before')
    const ack = success(await command('move', { target: destination }))
    mark('public-move-command-returned')
    assert.equal(ack.status, 'accepted')
    assert.equal(Boolean(server.movement), true)
    if (onMoving) await onMoving()
    for (let count = 0; count < 64 && server.movement; count++) await pump(50)
    mark('public-move-pump-complete')
    assert.equal(server.movement, null, 'bounded real native PC route completes')
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], destination)
  }
  mark('genuine-item-birth-and-transfer')
  const ids: string[] = []
  for (const basic of [10059, 10059, 10057]) {
    mark('birth-before-' + basic)
    let id = ''
    commit(draft => {
      id = server.itemBirths.create(basic, MAP, [...SPAWN], draft)
    })
    mark('birth-returned-transfer-before-' + basic)
    assert.equal(typeof id, 'string')
    commit(draft => {
      const transferred = server.nativeItemTransfers.transfer(id, server.player.sourcePath, draft, {
        scriptId: 'engine:actor-casting-compatibility',
        playerId: '0',
        triggererId: '0',
      })
      assert.equal(transferred.ok, true)
    })
    mark('transfer-returned-' + basic)
    ids.push(id)
  }
  mark('inventory-capability-read-before')
  let held = await inventory()
  mark('inventory-capability-read-returned')
  assert.equal(held.items.find((row: any) => row.id === ids[0]).use.profile, 'original-item-spell-use-v1')
  assert.equal(
    held.useTargets.some((row: any) => row.id === PATIENT),
    true,
    'existing client capability exposes native selected Salve Use',
  )
  mark('unsupported-public-use-before')
  assert.equal((await use(ids[2]!)).code, 'UNSUPPORTED_ITEM')
  mark('unsupported-public-use-returned')
  assert.equal(server.originalSpellCasting.hasPending(), false)
  // Choose a genuine short public route to a point outside native range2.
  const actor = [...server.world.entityManager.entities.values()].find((row: any) => row.sourcePath === PATIENT) as any,
    from = [...SPAWN]
  mark('far-route-queries-before')
  let far: number[] | null = null
  for (const [dx, dy] of [
    [-4, 0],
    [0, -4],
    [-4, -1],
    [-3, -3],
    [3, 0],
    [0, 4],
    [-4, 1],
    [-3, 3],
  ]) {
    const at = [actor.base.location.x + dx, actor.base.location.y + dy]
    if (server.map.isTileBlocked(...at) || !server.map.getTile(...at)?.type) continue
    const route = server.map.pathFind.findPath(new api.Location(from), new api.Location(at))
    if (route.length < 2 || route.length > 6 || route.at(-1).x !== at[0] || route.at(-1).y !== at[1]) continue
    if (
      server.originalSpellAdmission.rangeAllows({
        from: { low: at[1], high: at[0] },
        target: actor,
        targetLocation: { low: actor.base.location.y, high: actor.base.location.x },
        range: 2,
      })
    )
      continue
    far = at
    break
  }
  mark('far-route-queries-returned')
  assert.equal(Boolean(far), true, 'covered Source terrain has a short real far-side route')
  mark('public-moving-and-far-use-refusals')
  await move(far!, async () => {
    mark('moving-public-use-before')
    const ack = await use(ids[0]!)
    mark('moving-public-use-returned')
    assert.equal(ack.code, 'BUSY')
  })
  mark('far-public-use-before')
  assert.equal((await use(ids[0]!)).code, 'UNSUPPORTED_PC_MOTION_ITEM_APPROACH')
  mark('far-public-use-returned')
  assert.equal(server.movement, null)
  assert.equal(server.originalSpellCasting.hasPending(), false)
  await move(SPAWN)
  held = await inventory()
  assert.equal(
    held.items.some((row: any) => row.id === ids[0]),
    true,
  )
  mark('public-paused-use-refusal')
  mark('pause-command-before')
  success(await command('pause'))
  mark('pause-command-returned-use-before')
  assert.equal((await use(ids[0]!)).code, 'PAUSED')
  mark('paused-use-returned')
  // A real accepted paused ingress isolates the subsequent public boundary
  // from this slow Source fixture's wall time; no simulation clock is assigned.
  mark('accepted-paused-ingress-before')
  server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt) + 60000)
  healthy()
  mark('accepted-paused-ingress-returned-resume-before')
  success(await command('resume'))
  mark('resume-command-returned')
  mark('public-salve-pending-with-idle-registry')
  const used = success(await use(ids[0]!))
  mark('salve-public-use-returned')
  assert.equal(used.status, 'completed')
  assert.equal(used.result.defaultAction, 'run')
  assert.equal(server.ownership.itemView(ids[0]).destroyed, true)
  assert.equal(server.originalSpellCasting.hasPending(), true)
  mark('pending-owner-snapshots-before')
  const pendingCast = casting(),
    idle = animation()
  mark('pending-owner-snapshots-returned')
  assert.equal(pendingCast.goals.slots.length, 1)
  assert.equal(pendingCast.bindings.length, 1)
  mark('idle-owner-local-drain-refusal')
  assert.throws(() => server.sourceSpellWorld.drainActorAnimation(), /common|shared/i)
  assert.deepEqual(casting(), pendingCast)
  assert.deepEqual(animation(), idle)
  mark('second-public-use-before')
  assert.equal((await use(ids[1]!)).code, 'CASTING_BUSY')
  mark('second-public-use-returned')
  assert.equal(server.ownership.itemView(ids[1]).destroyed, false)
  const owners = api.readAuthorityOriginalSpeechFacingOwners(server)
  assert.throws(
    () =>
      api.assertAuthoritySourceCastingActorGoalsExcluded(owners.casting, owners.world.backend, owners, owners.player),
    /controlled spell parent is not excluded/,
  )
  mark('genuine-enrolled-turn-with-pending-salve')
  const initialWord = word(idle),
    requested = (((initialWord >>> 11) & 7) + 1) % 8
  let turn: any
  mark('enrolled-turn-commit-before')
  commit(draft => {
    turn = server.sourceSpellWorld.requestActorAnimationTurn(LUKAN, requested, draft)
  })
  mark('enrolled-turn-commit-returned')
  assert.deepEqual([turn.registered, turn.scheduled, turn.nativeReturn], [true, true, 1])
  assert.equal(active(animation()).length, 1)
  mark('active-owner-local-drain-refusal')
  assert.throws(() => server.sourceSpellWorld.drainActorAnimation(), /common|shared/i)
  assert.deepEqual(casting(), pendingCast)
  assert.equal(word(animation()), initialWord)
  const both = scheduler(),
    spellSlot = pendingCast.goals.slots[0].slot,
    turnSlot = active(animation())[0].slot
  assert.deepEqual([spellSlot, turnSlot], [0, 1], 'real Source lanes share one first-free physical pool')
  assert.deepEqual(
    both.cells.map((row: any) => [row.slot, row.lane]),
    [
      [0, 'spell'],
      [1, 'turn'],
    ],
  )
  assert.deepEqual(
    both.main.map((event: any) => [event.slot, event.dueNative]),
    [
      [turnSlot, both.clockNative + 5],
      [spellSlot, both.clockNative + 5],
    ],
    'new equal-time MAIN turn precedes older spell',
  )
  t.diagnostic(
    JSON.stringify({
      schedulerScope: 'one genuine Source pool and MAIN queue',
      castingSlot: spellSlot,
      actorSlot: turnSlot,
      eventIds: both.main.map((row: any) => row.eventId),
    }),
  )
  const clock = api.readAuthorityOriginalSpellCastingAnimationClock(server.originalSpellCasting)
  assert.deepEqual([animation().clockNative, animation().pumpRemainder], [clock.clockNative, clock.pumpRemainder])
  mark('public-pause-freezes-both-owners')
  success(await command('pause'))
  mark('both-paused-command-returned-owner-snapshots-before')
  const pausedCast = casting(),
    pausedAnimation = animation(),
    scriptClock = server.scripts.clockMs
  mark('both-paused-owner-snapshots-returned')
  assert.equal(pausedCast.goals.slots.length, 1)
  assert.equal(active(pausedAnimation).length, 1)
  mark('paused-pump-before')
  await pump(10000)
  mark('paused-pump-returned')
  assert.deepEqual(casting(), pausedCast)
  assert.deepEqual(animation(), pausedAnimation)
  assert.equal(server.scripts.clockMs, scriptClock)
  success(await command('resume'))
  mark('one-actual-casting-pump-and-turn-drain')
  await pump(Math.max(1, 5 - pausedCast.goals.pumpRemainder))
  mark('casting-pump-and-turn-drain-returned')
  assert.equal(server.originalSpellCasting.hasPending(), false)
  assert.equal(casting().goals.slots.length, 0)
  assert.equal(server.originalSpellRuns.snapshot().pool.activeCount, 0)
  assert.equal(patient().healthDamage, 0)
  assert.equal((word(animation()) >>> 11) & 7, requested)
  assert.equal(word(animation()) & ~0x3800, initialWord & ~0x3800)
  const healedSequence = server.resources.snapshot().sequence,
    continuations = server.sourceSpellWorld.snapshot().continuations
  assert.equal(continuations.length, 1, 'one actual Salve play creates its paired current-word continuation')
  for (let count = 0; count < 8 && active(animation()).length; count++) {
    mark('turn-completion-pump-before-' + count)
    const before = animation(),
      cell = active(before)[0],
      remaining = cell.state.dueAnimationMs - before.clockNative
    await pump(
      Math.max(1, Math.min(250, Math.max(5 - before.pumpRemainder, Math.ceil(remaining / 8) - before.pumpRemainder))),
    )
    mark('turn-completion-pump-returned-' + count)
  }
  const done = animation()
  assert.equal(active(done).length, 0)
  assert.equal((word(done) >>> 11) & 7, requested)
  assert.equal(
    server.resources.snapshot().sequence,
    healedSequence,
    'later turn callbacks do not heal or replay the cast',
  )
  assert.equal(patient().healthDamage, 0)
  assert.equal(server.sourceSpellWorld.snapshot().continuations.length, 1)
  assert.equal(done.cells.length, 0, 'completed turn releases its common cell')
  const finished = scheduler()
  assert.deepEqual(
    [finished.cells.length, finished.main.length, finished.pending.length, finished.inFlight],
    [0, 0, 0, null],
  )
  assert.equal(finished.scheduled, finished.consumed + finished.cancelled)
  assert.deepEqual(finished.slotGenerations.slice(0, 2), [1, 1])
  assert.throws(() => server.sourceSpellWorld.drainActorAnimation(), /common|shared/i)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
  assert.equal(server.ownership.itemView(ids[1]).destroyed, false)
  healthy()
  mark('complete')
})
