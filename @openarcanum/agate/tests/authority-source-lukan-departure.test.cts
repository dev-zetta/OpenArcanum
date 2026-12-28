// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual Source dialogue229 -> original1041 SCR74 departure.
// Parent authored Map entry is retained exactly; only its owned Float declaration
// is omitted to exclude a competing NPC word writer. No retail scripts, DLG,
// MOB/prototype records or raw source bytes are rewritten.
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
  selected = process.env.OPENARCANUM_SOURCE_LUKAN_DEPARTURE === '1',
  MAP = 'Arcanum1-024-fixed',
  SPAWN = [84186, 90107],
  TARGET = [84168, 90081],
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  KEY = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
  mapFile = MAP + '/Map.json',
  FLOATING = 'rules/OriginalFloatingSpeech.json',
  STAGE_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
let api: any, report: any, dialogue: any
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
async function readPinnedDialogue(file: string, expected: { bytes: number; sha256: string }) {
  const h = await fs.open(file, 'r')
  try {
    const before = await h.stat()
    assert.equal(before.isFile() && before.size <= 256 * 1024, true)
    assert.equal(before.size, expected.bytes)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const row = await h.read(bytes, count, bytes.length - count, count)
      if (!row.bytesRead) break
      count += row.bytesRead
    }
    assert.equal(count, expected.bytes)
    const content = bytes.subarray(0, count)
    assert.equal(hash(content), expected.sha256)
    const key = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.deepEqual(key(await h.stat()), key(before))
    assert.deepEqual(key(await fs.stat(file)), key(before))
    return JSON.parse(content.toString('utf8'))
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
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_DEPARTURE === undefined || selected, true)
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
  const dlg = report.files.find((row: any) => row.path === 'rules/dialogues/01041.json'),
    expected = { bytes: 163547, sha256: '530268aa45db03ab871cb6e9238d99c38901033d2e4b0dc316a119c1031070d3' }
  assert.ok(dlg)
  assert.deepEqual({ bytes: dlg.bytes, sha256: dlg.sha256 }, expected)
  dialogue = await readPinnedDialogue(path.join(originalData, dlg.path), expected)
  assert.equal(dialogue.records.length, 280)
  assert.equal(dialogue.sha256, 'f831bc7777274fd0c17a93af9caa6961788e1be64959303df5c40b9b17845875')
  const continuation = dialogue.records.find((row: any) => row.id === 229)
  assert.deepEqual([continuation.kind, continuation.target], ['pc', -3])
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunPumpCell,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {prepareAuthorityWorldCommit} from './@openarcanum/agate/src/server/authority/AuthorityWorldCommit'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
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

test('actual Source reply229 executes unchanged1041 repeated SCR74 and completes the full Lukan departure with rollback and checkpoints', {
  skip: !selected,
  timeout: 1200000,
}, async t => {
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-lukan-departure-')),
    dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    originalError = console.error,
    roster = ['326EEB53', '326EEB59', '326EEB5C'].map(
      id => MAP + '/Sector/1315/1407/Npc/' + id + '-FFE5-11D3-8F1D-00E02920220C.json',
    )
  let server: any = null,
    phase = 'original-census',
    phaseCount = 0,
    initialMotionRevision = 0
  const enteredAt = performance.now(),
    immediate = () => new Promise<void>(resolve => setImmediate(resolve)),
    mark = (name: string) => {
      phase = name
      t.diagnostic('Lukan departure ' + name)
      if (++phaseCount <= 96)
        process.stderr.write(
          'LUKAN_DEPARTURE_PHASE ' +
            JSON.stringify({ phase: name, elapsedMs: Math.round(performance.now() - enteredAt) }) +
            '\n',
        )
    }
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
    },
    view = () => {
      healthy()
      return server.getSnapshot()
    },
    json = (input: any) => JSON.parse(JSON.stringify(input)),
    hashImage = (input: any) => hash(Buffer.from(JSON.stringify(input))),
    queued = () => api.inspectAuthorityOriginalNpcRunQueue(server.npcRunQueue).state,
    motion = () => json(server.sourceSpellWorld.npcMotionCheckpointSnapshot()),
    core = () => json(server.sourceSpellWorld.animationSchedulerSnapshot()),
    counts = () => json(api.readAuthorityOriginalNpcRunPumpCell(server.npcRunQueue)),
    metadata = () => json(server.originalActorMetadata.snapshot()),
    pose = () => [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
    stable = () => ({
      scripts: hashImage(server.scripts.snapshot()),
      metadata: hashImage(metadata()),
      social: hashImage(server.originalSocial.snapshot()),
      campaign: hashImage(server.originalCampaign.snapshot()),
      run: hashImage(server.sourceSpellWorld.npcRunCheckpointSnapshot()),
      motion: hashImage(motion()),
      core: hashImage(core()),
      gold: server.gold.amount('16086.json'),
      keyParent: server.ownership.itemView(KEY).parent,
      experience: server.progression.state.experiencePoints,
      fate: server.progression.state.fatePoints,
      location: pose(),
      mutationRevision: view().mutationRevision,
      lastCommand: JSON.stringify(view().actors.find((r: any) => r.id === '0').lastCommand),
    })
  const stop = async () => {
    for (const s of sockets.splice(0)) {
      s.removeAllListeners()
      s.disconnect()
    }
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    t.diagnostic('Lukan departure last phase ' + phase)
    process.stderr.write('LUKAN_DEPARTURE_LAST_PHASE ' + phase + '\n')
    try {
      await stop()
      await originalCensus()
      assert.deepEqual(errors, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const start = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      scriptManifestPath: path.join(dataPath, 'scripts/arcanum/manifest.json'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
      npcRun: { profile: 'selected-source-lukan-scripted-run-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    healthy()
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
    assert.equal(server.npcMotionActor.sourcePath, LUKAN)
    assert.equal(Boolean(server.npcAnimationPump && server.npcRunQueue && server.npcRunRoute), true)
    assert.equal(view().originalFloatingSpeech, undefined)
    assert.equal(server.scripts.engine.peekBinding(LUKAN + '#9').scriptId, 'arcanum:1041')
    for (const id of roster) {
      assert.equal(server.scripts.engine.peekBinding(id + '#12').scriptId, 'arcanum:1043')
      assert.equal(server.scripts.engine.peekBinding(id + '#19').scriptId, 'arcanum:2774')
    }
    assert.deepEqual(
      metadata()
        .standpoints.map((r: any) => r.id)
        .sort(),
      [...roster].sort(),
    )
    assert.equal(
      typeof server.scripts.engine.host.queuedMovement?.runTo,
      'function',
      'new opt-in profile binds the real Source host',
    )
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
      const leaks: string[] = []
      socket.on('authority:snapshot', (value: any) => {
        latest = value
        const text = JSON.stringify(value)
        if (leaks.length < 4 && (text.includes('"conversationId"') || text.includes('"optionId"')))
          leaks.push('private conversation field')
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
        leaks,
        command: (type: string, fields: Record<string, unknown> = {}) =>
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
  const command = async (lane: any, type: string, fields: Record<string, unknown> = {}) => {
      const ack = await lane.command(type, fields)
      if (!ack.ok)
        t.diagnostic(
          JSON.stringify({
            phase,
            type,
            code: ack.code,
            message: ack.message,
            checkpointFailure: (server.checkpointFailure ?? []).slice(0, 4),
          }),
        )
      assert.equal(ack.ok, true, ack.message)
      healthy()
      return ack
    },
    bad = async (lane: any, type: string, fields: Record<string, unknown>, code: string) => {
      const ack = await lane.command(type, fields)
      assert.deepEqual([ack.ok, ack.code], [false, code])
      healthy()
      return ack
    }
  const option = (page: any, id: number) => {
      assert.deepEqual([page.kind, page.closed, page.targetId], ['conversation', false, LUKAN])
      assert.equal(typeof page.conversationId, 'string')
      assert.equal(dialogue.records.find((r: any) => r.id === id)?.kind, 'pc')
      const rows = page.options.filter((r: any) => r.id === String(id))
      assert.equal(rows.length, 1)
      assert.equal(typeof rows[0].text, 'string')
      assert.equal(rows[0].text.trim().length > 0, true)
      return rows[0].id
    },
    fields = (page: any, id: number) => ({
      targetId: LUKAN,
      conversationId: page.conversationId,
      optionId: option(page, id),
      expectedRevision: view().revision,
    }),
    next = (lane: any, page: any, id: number) => command(lane, 'reply', fields(page.result, id)),
    rewards = async (lane: any) => {
      const rows = (await command(lane, 'inventory')).result.items
      assert.equal(
        rows.filter((r: any) => r.type === 'Gold').reduce((n: number, r: any) => n + r.quantity, 0),
        600,
      )
      assert.equal(server.ownership.itemView(KEY).parent, '16086.json')
      assert.deepEqual(
        [
          server.progression.state.experiencePoints,
          server.progression.state.fatePoints,
          server.progression.state.unspentPoints,
        ],
        [800, 1, 4],
      )
      const s = server.scripts.engine.snapshot()
      assert.equal(s.shared.flags['arcanum:1015'], 1)
      assert.equal((s.attachments[LUKAN + '#9'].flags >>> 8) & 1, 1)
      assert.equal((s.attachments[LUKAN + '#9'].flags >>> 11) & 1, 1)
      assert.equal(server.originalCampaign.areaKnown('0', 1), true)
      assert.equal(server.originalCampaign.knowsRumor('0', 2186), true)
    }
  const pump = async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 6))
    const previous = server.scriptTickAt,
      before = server.scripts.clockMs,
      paused = server.paused,
      now = performance.now(),
      accepted = Math.min(250, Math.max(0, Math.round(now - previous)))
    assert.equal(now >= previous, true)
    server.advanceSimulation(now)
    healthy()
    assert.equal(server.scripts.clockMs - before, paused ? 0 : accepted * 8)
    assert.equal(core().clockNative <= server.scripts.clockMs, true)
    await immediate()
  }
  mark('original-census')
  await originalCensus()
  await fs.mkdir(dataPath)
  const parentMap = JSON.parse(await fs.readFile(path.join(originalData, mapFile), 'utf8'))
  assert.deepEqual(parentMap.startLocation, SPAWN)
  const floating = report.files.find((r: any) => r.path === FLOATING)
  assert.ok(floating)
  for (const row of report.files) {
    assert.equal(!path.isAbsolute(row.path) && !row.path.split('/').includes('..'), true)
    if (row.path === FLOATING) continue
    const target = path.join(dataPath, row.path)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.copyFile(path.join(originalData, row.path), target, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL)
  }
  assert.deepEqual(
    await names(dataPath),
    report.files
      .filter((r: any) => r.path !== FLOATING)
      .map((r: any) => r.path)
      .sort(),
  )
  for (const row of report.files)
    if (row.path !== FLOATING)
      assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  t.diagnostic(
    JSON.stringify({
      omittedOwnedDeclaration: { path: FLOATING, bytes: floating.bytes, sha256: floating.sha256 },
      changedExistingFiles: [],
      unchangedFiles: report.files.length - 1,
      authoredParentMapEntry: SPAWN,
    }),
  )
  mark('actual-source-bootstrap')
  let lanes = await start()
  assert.deepEqual(pose(), [84188, 90105])
  assert.equal(queued().active, false)
  initialMotionRevision = motion().revision
  assert.equal(server.gold.amount('16086.json'), 400)
  assert.equal(server.ownership.itemView(KEY).parent, LUKAN)
  await bad(lanes.observer, 'talk', { targetId: LUKAN }, 'FORBIDDEN')
  mark('natural-first-meeting')
  const greeting = await command(lanes.owner, 'talk', { targetId: LUKAN }),
    introduced = await next(lanes.owner, greeting, 2)
  assert.equal(introduced.result.nodeId, '16')
  assert.equal((await next(lanes.owner, introduced, 21)).result.closed, true)
  assert.equal(server.gold.amount('16086.json'), 400)
  assert.equal(server.progression.state.experiencePoints, 0)
  mark('natural-persuasion-rewards')
  const purchase = await command(lanes.owner, 'buy-skill', {
      skillId: 'persuasion',
      expectedRevision: view().revision,
    }),
    skill = purchase.result.character.skills.rows.find((r: any) => r.id === 'persuasion')
  assert.deepEqual([skill.points, skill.value, purchase.result.character.unspentPoints], [1, 4, 4])
  let page = await command(lanes.owner, 'talk', { targetId: LUKAN })
  page = await next(lanes.owner, page, 3)
  page = await next(lanes.owner, page, 28)
  for (const id of [90, 152, 157, 164, 171, 176, 181, 189, 193, 200, 206, 212, 217, 223])
    page = await next(lanes.owner, page, id)
  assert.equal(page.result.nodeId, '228')
  await rewards(lanes.owner)
  await bad(lanes.observer, 'reply', fields(page.result, 229), 'FORBIDDEN')
  {
    const physicalRoster: {
      sourcePath: string
      runtimeId: string
      allocationKey: string
      incarnation: number
      handleLow: number
      handleHigh: number
      location: [number, number]
    }[] = []
    let scanned = 0
    for (const [runtimeId, actor] of server.world.entityManager.entities) {
      assert.equal(++scanned <= 40000, true, 'bounded actual Manager roster')
      if (!roster.includes(actor.sourcePath)) continue
      assert.equal(runtimeId, actor.id)
      assert.equal(actor.base.type, 'Npc')
      assert.equal(actor.map === server.map, true)
      assert.equal(
        physicalRoster.some(row => row.sourcePath === actor.sourcePath),
        false,
        'each exact source path identifies one real allocation',
      )
      const allocation = server.liveReferences.allocationFor(actor)
      assert.equal(allocation?.actor === actor, true)
      assert.equal(allocation.row.active, true)
      physicalRoster.push({
        sourcePath: actor.sourcePath,
        runtimeId,
        allocationKey: allocation.row.key,
        incarnation: allocation.row.incarnation,
        handleLow: allocation.row.handle.low,
        handleHigh: allocation.row.handle.high,
        location: [actor.base.location.x, actor.base.location.y],
      })
    }
    assert.deepEqual(
      physicalRoster.map(row => row.sourcePath).sort(),
      [...roster].sort(),
      'all three original NPC identities are present exactly once before reply229',
    )
    const assertRosterUnmoved = () => {
      for (const row of physicalRoster) {
        const actor = server.world.entityManager.entities.get(row.runtimeId)
        assert.ok(actor, 'actual runtime allocation ' + row.sourcePath)
        assert.equal(actor.id, row.runtimeId)
        assert.equal(actor.sourcePath, row.sourcePath)
        assert.equal(actor.map === server.map, true)
        const allocation = server.liveReferences.allocationFor(actor)
        assert.equal(allocation?.actor === actor, true)
        assert.equal(allocation.row.active, true)
        assert.deepEqual(
          [allocation.row.key, allocation.row.incarnation, allocation.row.handle.low, allocation.row.handle.high],
          [row.allocationKey, row.incarnation, row.handleLow, row.handleHigh],
          'the fresh private binding review preserves the exact allocation lifetime',
        )
        assert.deepEqual(
          [actor.base.location.x, actor.base.location.y],
          row.location,
          'queued requests/standpoints do not replace physical pose ' + row.sourcePath,
        )
      }
    }
    const engine = server.scripts.engine,
      host = engine.host,
      queuedDescriptor = Object.getOwnPropertyDescriptor(host, 'queuedMovement')!,
      actual = host.queuedMovement,
      selectDescriptor = Object.getOwnPropertyDescriptor(host, 'select')!,
      actualSelect = host.select,
      finalDescriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld')!,
      actualFinal = host.prepareFinalizedWorld
    let requestRows: { targetId: string | null; first: number; second: number }[] = [],
      selectedIds: string[][] = [],
      lateApply = false,
      injectFault = true
    Object.defineProperty(host, 'queuedMovement', {
      ...queuedDescriptor,
      value: Object.freeze({
        runTo(targetId: string | null, first: number, second: number, draft: any) {
          assert.equal(requestRows.length < 128, true)
          requestRows.push({ targetId, first, second })
          return Reflect.apply(actual.runTo, actual, [targetId, first, second, draft])
        },
      }),
    })
    Object.defineProperty(host, 'select', {
      ...selectDescriptor,
      value: function (selector: number, ...args: any[]) {
        const result = Reflect.apply(actualSelect, host, [selector, ...args]) as any[]
        if (selector === 8) {
          assert.equal(selectedIds.length < 8, true)
          selectedIds.push(result.map((r: any) => r.id))
        }
        return result
      },
    })
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      ...finalDescriptor,
      value: function (...args: any[]) {
        const result = Reflect.apply(actualFinal, host, args)
        if (!injectFault) return result
        assert.ok(result, 'the actual natural Run has a common prepared receipt')
        return api.prepareAuthorityWorldCommit([
          result,
          {
            preflightApply() {},
            apply() {
              lateApply = true
              throw Error('owned late natural Lukan departure fault')
            },
            preflightRollback() {},
            rollback() {},
            publish() {},
            discard() {},
          },
        ])
      },
    })
    const assertRequests = () => {
      assert.equal(selectedIds.length, 1, 'the unchanged script executes its real selector8 once')
      const ids = selectedIds[0]!
      assert.equal(new Set(ids).size, ids.length)
      assert.equal(ids.length > 0, true)
      const reachedNpcIds = [...new Set([LUKAN, ...ids.filter(id => roster.includes(id))])]
      assert.deepEqual(
        reachedNpcIds.sort(),
        [...roster].sort(),
        'the explicit attachee and actual selected NPCs cover the genuine three-actor standpoint roster',
      )
      assert.equal(
        requestRows.length,
        ids.length + 1,
        'row7 requests once, row12 repeats for every actual selected actor',
      )
      for (const row of requestRows) assert.deepEqual(row, { targetId: LUKAN, first: 90081, second: 84168 })
    }
    try {
      mark('natural229-late-apply-rollback')
      const before = stable()
      const failed = await bad(lanes.owner, 'reply', fields(page.result, 229), 'ORIGINAL_DIALOGUE_FAULT')
      assert.equal(typeof failed.message, 'string')
      assert.equal(lateApply, true)
      assertRequests()
      assert.deepEqual(
        stable(),
        before,
        'the real enclosing failure undoes close/reaction, standpoints, Script state, Core/Queue and physical state; committed rewards remain',
      )
      assertRosterUnmoved()
      await rewards(lanes.owner)
      requestRows = []
      selectedIds = []
      injectFault = false
      mark('natural229-retry')
      const closed = await next(lanes.owner, page, 229)
      assert.equal(closed.result.closed, true)
      assertRequests()
      assert.equal(queued().active, true)
      assert.equal(queued().process, null)
      const live = core(),
        cells = live.cells.filter((r: any) => r.lane === 'run' && r.subject === LUKAN),
        counter = counts()
      assert.equal(cells.length, 1)
      assert.deepEqual(
        [counter.generation, counter.scheduled, counter.consumed, counter.queuedType2, counter.freed],
        [1, 1, 0, 1, 0],
      )
      assert.deepEqual(
        [queued().frames[0].goal, queued().frames[0].target, queued().frames[0].opaque7],
        [0x37, { low: 90081, high: 84168 }, 3],
      )
      for (const row of metadata().standpoints) {
        assert.deepEqual(row.day, TARGET)
        assert.deepEqual(row.night, TARGET)
      }
      await bad(lanes.owner, 'reply', fields(page.result, 229), 'CONVERSATION_EXPIRED')
    } finally {
      Object.defineProperty(host, 'queuedMovement', queuedDescriptor)
      Object.defineProperty(host, 'select', selectDescriptor)
      Object.defineProperty(host, 'prepareFinalizedWorld', finalDescriptor)
    }
    assertRosterUnmoved()
  } // release host observation references before the later fresh bootstrap
  mark('full-native-departure-route')
  const visited = new Set<string>([pose().join(',')])
  let pumps = 0
  for (; pumps < 512 && (queued().active || queued().process); pumps++) {
    assert.equal(
      performance.now() - enteredAt < 1100000,
      true,
      'full route remains bounded without shortening the requested destination',
    )
    await pump()
    visited.add(pose().join(','))
    if (pumps && pumps % 32 === 0) mark('native-route-pump-' + pumps)
  }
  const q = queued(),
    m = motion(),
    c = core(),
    counter = counts()
  assert.deepEqual([q.active, q.process, q.frames.length], [false, null, 0])
  assert.deepEqual(pose(), TARGET)
  assert.deepEqual(m.location, TARGET)
  assert.deepEqual(m.locomotion.screenOffset, [0, 0])
  assert.equal(m.locomotion.mode, null)
  assert.equal((m.currentAid >>> 6) & 31, 0)
  assert.equal(Math.max(Math.abs(84188 - TARGET[0]), Math.abs(90105 - TARGET[1])), 24)
  assert.equal(
    m.revision >= initialMotionRevision + 24,
    true,
    'the genuine Motion owner advanced native frame revisions across the full destination distance',
  )
  assert.deepEqual([c.phase, c.cells.length, c.main.length, c.pending.length, c.inFlight], ['idle', 0, 0, 0, null])
  assert.equal(counter.freed, 1)
  assert.equal(counter.scheduled, counter.consumed + counter.cancelled + counter.queuedType2)
  assert.equal(counter.queuedType2, 0)
  assert.equal(c.scheduled, c.consumed + c.cancelled)
  assert.equal(
    visited.size > 1,
    true,
    'the unchanged24tile destination is reached through physical crossings, not a pose replacement',
  )
  const packetStart = performance.now(),
    delivered = (lane: any) => {
      const rows = lane.latest()?.npcs?.filter((r: any) => r.id === LUKAN) ?? []
      return rows.length === 1 && rows[0].location[0] === TARGET[0] && rows[0].location[1] === TARGET[1]
    }
  while (![lanes.owner, lanes.observer].every(delivered) && performance.now() - packetStart < 20000)
    await new Promise<void>(resolve => setTimeout(resolve, 20))
  for (const lane of [lanes.owner, lanes.observer]) {
    assert.deepEqual(lane.leaks, [])
    assert.equal(delivered(lane), true, 'actual final source-ID pose is delivered to both sockets')
    const actor = lane.latest().npcs.find((r: any) => r.id === LUKAN)
    assert.ok(actor)
    assert.deepEqual(actor.location, TARGET)
    assert.deepEqual(actor.sourcePose.screenOffset, [0, 0])
  }
  t.diagnostic(
    JSON.stringify({
      phase: 'full-arrival',
      pumps,
      visited: [...visited],
      final: pose(),
      counts: counter,
      rng: server.scripts.engine.snapshot().rng,
    }),
  )
  mark('public-completed-save-load')
  await command(lanes.owner, 'pause')
  await command(lanes.owner, 'save')
  const saved = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES)
  let document: any = JSON.parse(await fs.readFile(checkpointPath, 'utf8'))
  assert.equal(document.version, 71)
  assert.equal(document.originalNpcMovement, null)
  assert.deepEqual(document.originalNpcMotion.motion.location, TARGET)
  assert.equal(document.originalNpcRun.state.active, false)
  assert.equal(document.originalNpcRun.state.process, null)
  document = null // release the complete saved graph before fresh Server bootstrap
  const finalRng = server.scripts.engine.snapshot().rng,
    finalCounts = counts()
  await command(lanes.owner, 'load')
  assert.deepEqual(pose(), TARGET)
  assert.deepEqual(counts(), finalCounts)
  await rewards(lanes.owner)
  mark('fresh-public-completed-load')
  await stop()
  lanes = await start()
  await command(lanes.owner, 'pause')
  await command(lanes.owner, 'load')
  assert.deepEqual(pose(), TARGET)
  assert.deepEqual(counts(), finalCounts)
  assert.equal(server.scripts.engine.snapshot().rng, finalRng)
  await rewards(lanes.owner)
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), saved)
  await command(lanes.owner, 'resume')
  for (let n = 0; n < 2; n++) await pump()
  assert.deepEqual(pose(), TARGET)
  assert.equal(queued().active, false)
  assert.equal(queued().process, null)
  assert.deepEqual(counts(), finalCounts)
  assert.equal(server.scripts.engine.snapshot().rng, finalRng)
  for (const row of metadata().standpoints) {
    assert.deepEqual(row.day, TARGET)
    assert.deepEqual(row.night, TARGET)
  }
  healthy()
  mark('complete')
})
export type {}
