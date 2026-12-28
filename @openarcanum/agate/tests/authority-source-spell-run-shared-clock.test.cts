// SPDX-License-Identifier: GPL-3.0-or-later
// Optional genuine Source PC spell + physical NPC Run shared-owner fixture.
// Derived data changes only authored Map start and omits the owned floating-
// speech declaration, because the current profile excludes an overlapping NPC
// word writer. All retail raw/prototype/MOB bytes remain unchanged.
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
  selected = process.env.OPENARCANUM_SOURCE_SPELL_RUN_CLOCK === '1',
  MAP = 'Arcanum1-024-fixed',
  SPAWN = [84163, 90219],
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  PATIENT = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
  mapFile = MAP + '/Map.json',
  FLOATING = 'rules/OriginalFloatingSpeech.json',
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
  assert.equal(process.env.OPENARCANUM_SOURCE_SPELL_RUN_CLOCK === undefined || selected, true)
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
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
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

test('genuine Source PC Salve in physical slot0 coexists with a physical two-tile Lukan Run in shared slot1', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-spell-run-')),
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
      t.diagnostic('Spell Run shared clock ' + value)
      if (++phaseCount <= 96)
        console.info(
          'SPELL_RUN_PHASE ' + JSON.stringify({ phase: value, elapsedMs: Math.round(performance.now() - observedAt) }),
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
    casting = () => {
      healthy()
      return json(server.originalSpellCasting.snapshot())
    },
    queued = () => {
      healthy()
      return api.inspectAuthorityOriginalNpcRunQueue(server.npcRunQueue).state
    },
    counts = () => api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue),
    motion = () => {
      healthy()
      return server.npcMotionOwner.snapshot()
    },
    patient = () => {
      const rows = server.resources.snapshot().actors.filter((row: any) => row.id === PATIENT)
      assert.equal(rows.length, 1)
      return rows[0]
    }
  t.after(async () => {
    t.diagnostic('Spell Run shared clock last phase ' + phase)
    console.info('SPELL_RUN_LAST_PHASE ' + phase)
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
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  mark('original-census-before')
  await originalCensus()
  mark('original-census-complete')
  await fs.mkdir(dataPath)
  const originalMap = JSON.parse(await fs.readFile(path.join(originalData, mapFile), 'utf8'))
  assert.deepEqual(originalMap.startLocation, [84186, 90107])
  const derivedMap = Buffer.from(JSON.stringify({ ...originalMap, startLocation: SPAWN }, null, 2) + '\n'),
    floating = report.files.find((row: any) => row.path === FLOATING)
  assert.equal(Boolean(floating), true, 'parent declaration is explicitly inventoried before its fixture-only omission')
  for (const row of report.files) {
    assert.equal(!path.isAbsolute(row.path) && !row.path.split('/').includes('..'), true)
    if (row.path === FLOATING) continue
    const target = path.join(dataPath, row.path)
    await fs.mkdir(path.dirname(target), { recursive: true })
    if (row.path === mapFile) await fs.writeFile(target, derivedMap, { flag: 'wx' })
    else
      await fs.copyFile(path.join(originalData, row.path), target, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL)
  }
  mark('clone-files-complete-derived-census-before')
  assert.deepEqual(
    await names(dataPath),
    report.files
      .filter((row: any) => row.path !== FLOATING)
      .map((row: any) => row.path)
      .sort(),
  )
  for (const row of report.files) {
    if (row.path === FLOATING) continue
    assert.deepEqual(
      await pin(path.join(dataPath, row.path)),
      row.path === mapFile
        ? { bytes: derivedMap.length, sha256: hash(derivedMap) }
        : { bytes: row.bytes, sha256: row.sha256 },
      row.path,
    )
  }
  t.diagnostic(
    JSON.stringify({
      authoredMap: {
        path: mapFile,
        before: originalMap.startLocation,
        after: SPAWN,
        bytes: derivedMap.length,
        sha256: hash(derivedMap),
      },
      omittedOwnedDeclaration: { path: FLOATING, bytes: floating.bytes, sha256: floating.sha256 },
      unchangedOtherFiles: report.files.length - 2,
    }),
  )
  mark('actual-source-bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
    npcRun: { profile: 'selected-source-lukan-native-run-clock2-v1' },
  })
  const connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  mark('server-start-returned')
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
  assert.equal(server.npcMotionActor.sourcePath, LUKAN)
  assert.equal(server.sourceSpellWorld.actorAnimationSnapshot(), null)
  assert.equal(
    Boolean(
      server.npcRunQueue &&
        server.npcAnimationPump &&
        server.npcRunRoute &&
        server.npcMotionOwner &&
        server.originalSpellCasting &&
        server.itemBirths &&
        server.nativeItemTransfers,
    ),
    true,
  )
  assert.equal(
    view().originalFloatingSpeech === undefined,
    true,
    'fixture does not enroll a competing floating-speech actor owner',
  )
  const initialPatient = json(patient()),
    initialMotion = json(motion())
  assert.equal(initialPatient.healthDamage, 3)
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
  const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
  assert.equal(joined.ok, true)
  let nextId = joined.nextCommandId ?? 1
  const command = (type: string, fields: Record<string, unknown> = {}) => {
    const current = view()
    return socket.timeout(20000).emitWithAck('authority:command', {
      version: api.PROTOCOL_VERSION,
      id: nextId++,
      actorId: '0',
      type,
      ...fields,
      ...(current.travel ? { mapEpoch: current.mapEpoch } : {}),
    })
  }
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
  mark('genuine-two-tile-route-query')
  let target: { low: number; high: number } | null = null,
    routeDirection = -1
  // Read only the real retained Source route. Roll back this query draft; no
  // location, path byte, item metadata, Core grant or animation clock is supplied.
  const probe = server.scripts.engine.prepareDraft((draft: any) => {
    const route = server.npcRunRoute,
      origin = { low: initialMotion.location[1], high: initialMotion.location[0] }
    for (const direction of [6, 0, 2, 4, 1, 3, 5, 7]) {
      let prior = origin,
        clear = true
      for (let n = 0; n < 2; n++) {
        const next = route.adjacent(prior, direction, draft)
        if (
          !next ||
          route.terrainBlocked(next, 0, draft) !== 0 ||
          route.terrainSlippery(next, draft) !== 0 ||
          route.collisionBlocked({ location: prior, rotation: direction, flags: 0 }, draft).blocked !== 0 ||
          route.destinationBlocked(next, draft) ||
          route.firstRestriction(next, draft) !== null
        ) {
          clear = false
          break
        }
        prior = { low: next.low, high: next.high }
      }
      if (clear) {
        target = prior
        routeDirection = direction
        break
      }
    }
  })
  probe.rollback()
  healthy()
  assert.equal(Boolean(target), true, 'covered actual Lukan vicinity has a clear two-tile native route')
  assert.equal(
    Math.max(Math.abs(target!.high - initialMotion.location[0]), Math.abs(target!.low - initialMotion.location[1])),
    2,
  )
  assert.deepEqual(json(motion()), initialMotion, 'route preparation rollback preserves actual Source motion')
  mark('genuine-item-birth-and-transfer')
  let itemId = ''
  commit(draft => {
    itemId = server.itemBirths.create(10059, MAP, [...SPAWN], draft)
  })
  assert.equal(typeof itemId, 'string')
  commit(draft => {
    assert.equal(
      server.nativeItemTransfers.transfer(itemId, server.player.sourcePath, draft, {
        scriptId: 'engine:source-spell-run-compatibility',
        playerId: '0',
        triggererId: '0',
      }).ok,
      true,
    )
  })
  const inventory = success(await command('inventory')).result
  assert.equal(inventory.items.find((row: any) => row.id === itemId).use.profile, 'original-item-spell-use-v1')
  assert.equal(
    inventory.useTargets.some((row: any) => row.id === PATIENT),
    true,
  )
  // A real accepted paused ingress isolates deterministic Source deltas from
  // slow fixture setup. No script/casting clock or performance provider is set.
  success(await command('pause'))
  server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt) + 60000)
  healthy()
  success(await command('resume'))
  mark('public-salve-cast-physical-slot0')
  const current = view(),
    used = success(
      await command('use-item', {
        itemId,
        targetId: PATIENT,
        expectedRevision: current.revision,
        scriptEpoch: current.scriptEpoch,
      }),
    )
  assert.deepEqual([used.status, used.result.defaultAction], ['completed', 'run'])
  assert.equal(server.ownership.itemView(itemId).destroyed, true)
  assert.equal(server.originalSpellCasting.hasPending(), true)
  const pendingCast = casting(),
    spellOnly = scheduler()
  assert.equal(pendingCast.goals.slots.length, 1)
  assert.equal(pendingCast.bindings.length, 1)
  assert.deepEqual(
    spellOnly.cells.map((row: any) => [row.slot, row.lane, row.subject]),
    [[0, 'spell', server.player.sourcePath]],
  )
  assert.equal(pendingCast.goals.slots[0].slot, 0)
  mark('actual-two-tile-run-physical-slot1')
  let accepted = false
  commit(draft => {
    accepted = server.npcAnimationPump.request(target!, 3, draft)
  })
  assert.equal(accepted, true)
  const both = scheduler(),
    run = queued(),
    pumpBefore = json(counts())
  assert.equal(run.active, true)
  assert.equal(run.process, null)
  assert.deepEqual(run.frames[0].target, target)
  assert.deepEqual(
    both.cells.map((row: any) => [row.slot, row.lane, row.subject]),
    [
      [0, 'spell', server.player.sourcePath],
      [1, 'run', LUKAN],
    ],
    'actual Source owners share first-free physical cells',
  )
  assert.deepEqual(
    both.main.map((event: any) => [event.slot, event.dueNative]),
    [
      [1, both.clockNative + 5],
      [0, both.clockNative + 5],
    ],
    'new equal-time MAIN Run precedes older Salve event',
  )
  assert.deepEqual(
    [pumpBefore.generation, pumpBefore.activeCount, pumpBefore.queuedType2, pumpBefore.scheduled],
    [1, 1, 1, 1],
  )
  t.diagnostic(
    JSON.stringify({
      scope: 'actual Source PC spell plus physical Lukan Run',
      spellSlot: 0,
      runSlot: 1,
      routeDirection,
      from: initialMotion.location,
      target,
      eventOrder: both.main.map((row: any) => ({ slot: row.slot, eventId: row.eventId, dueNative: row.dueNative })),
    }),
  )
  mark('public-pause-freezes-both-pending-lanes')
  success(await command('pause'))
  const pausedCommon = scheduler(),
    pausedCast = casting(),
    pausedRun = json(queued()),
    pausedMotion = json(motion()),
    pausedScript = server.scripts.clockMs,
    pausedCalendar = json(server.calendar.snapshot())
  await pump(10000)
  assert.deepEqual(scheduler(), pausedCommon)
  assert.deepEqual(casting(), pausedCast)
  assert.deepEqual(queued(), pausedRun)
  assert.deepEqual(json(motion()), pausedMotion)
  assert.equal(server.scripts.clockMs, pausedScript)
  assert.deepEqual(json(server.calendar.snapshot()), pausedCalendar)
  assert.equal(patient().healthDamage, initialPatient.healthDamage)
  success(await command('resume'))
  mark('actual-common-clock-physical-drain')
  const seenLocations = new Set<string>([initialMotion.location.join(',')]),
    seenGoals = new Set<number>()
  let pumps = 0,
    sawGait = false
  for (; pumps < 32 && (server.originalSpellCasting.hasPending() || queued().active || queued().process); pumps++) {
    for (const frame of queued().frames) seenGoals.add(frame.goal)
    await pump(50)
    const now = motion()
    seenLocations.add(now.location.join(','))
    if (((now.currentAid >>> 6) & 31) === 6) sawGait = true
  }
  assert.equal(server.originalSpellCasting.hasPending(), false, 'bounded real common drain completes the actual Salve')
  const finishedRun = queued(),
    finishedMotion = motion(),
    finishedCommon = scheduler(),
    finishedPump = counts(),
    healed = json(patient())
  assert.deepEqual(
    [finishedRun.active, finishedRun.process, finishedRun.frames.length],
    [false, null, 0],
    'bounded real common drain completes physical Run and reverse cleanup',
  )
  assert.deepEqual(finishedMotion.location, [target!.high, target!.low])
  assert.deepEqual(
    [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
    finishedMotion.location,
  )
  assert.equal(
    finishedMotion.revision > initialMotion.revision,
    true,
    'actual retained Source Motion applied physical boundaries',
  )
  assert.equal(seenLocations.size >= 2, true)
  assert.deepEqual(finishedMotion.locomotion.screenOffset, [0, 0])
  assert.equal(finishedMotion.locomotion.mode, null)
  assert.equal((finishedMotion.currentAid >>> 6) & 31, 0, 'completed physical route has actual Standing animation')
  assert.equal(healed.healthDamage, 0)
  assert.equal(healed.healthSequence, initialPatient.healthSequence + 1, 'actual Salve heals this patient exactly once')
  assert.equal(casting().goals.slots.length, 0)
  assert.equal(casting().bindings.length, 0)
  assert.equal(server.originalSpellRuns.snapshot().pool.activeCount, 0)
  assert.deepEqual(
    [
      finishedCommon.phase,
      finishedCommon.cells.length,
      finishedCommon.main.length,
      finishedCommon.pending.length,
      finishedCommon.inFlight,
    ],
    ['idle', 0, 0, 0, null],
  )
  assert.equal(finishedCommon.scheduled, finishedCommon.consumed + finishedCommon.cancelled)
  assert.deepEqual(finishedCommon.slotGenerations.slice(0, 2), [1, 1])
  assert.deepEqual([finishedPump.activeCount, finishedPump.queuedType2, finishedPump.freed], [0, 0, 1])
  assert.equal(finishedPump.scheduled, finishedPump.consumed + finishedPump.cancelled)
  assert.equal(
    server.eyeCandyPool.currentWordSnapshot().continuations.length,
    1,
    'one native Salve play creates one current-word continuation',
  )
  for (let n = 0; n < 2; n++) await pump(50)
  assert.equal(patient().healthSequence, healed.healthSequence, 'idle common pumps do not replay the heal')
  assert.equal(patient().healthDamage, 0)
  assert.equal(server.eyeCandyPool.currentWordSnapshot().continuations.length, 1)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
  t.diagnostic(
    JSON.stringify({
      pumps,
      seenLocations: [...seenLocations],
      seenGoals: [...seenGoals],
      sampledRunGait: sawGait,
      finalLocation: finishedMotion.location,
      common: {
        scheduled: finishedCommon.scheduled,
        consumed: finishedCommon.consumed,
        cancelled: finishedCommon.cancelled,
      },
      run: finishedPump,
    }),
  )
  healthy()
  mark('complete')
})
