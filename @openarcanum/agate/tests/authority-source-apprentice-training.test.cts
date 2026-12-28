// SPDX-License-Identifier: GPL-3.0-or-later
// Optional genuine Source Server/socket integration. No edited actor stats,
// service-host substitute, direct fee/training call, or manual due-callback drain.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-npc-training-attempt1'),
  dataPath = path.join(stage, 'data'),
  parent = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
  selected = process.env.OPENARCANUM_SOURCE_APPRENTICE_TRAINING === '1',
  MAP = 'Arcanum1-024-fixed',
  SEED = MAP + '/Sector/1314/1409/Npc/E15F5BEB-54BF-4531-82DA-84DA2BC623FC.json',
  PARENT = { bytes: 5794622, sha256: '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f' },
  added = [
    {
      path: 'rules/OriginalDialogueServiceContent.json',
      bytes: 294,
      sha256: '1aed71a663b1740dffb17f22a6d182d0e3bd10244e4be93a44b42b4580406f50',
    },
    {
      path: 'source/mes/skill.mes',
      bytes: 2190,
      sha256: 'b5e049984b25b610626263f835e2884e8a8f60999724aea6ec62d955b393d814',
    },
  ]
let api: any,
  parentReport: any,
  stageReportPin: { bytes: number; sha256: string },
  censusPin: { bytes: number; sha256: string }
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  copy = (value: any) => JSON.parse(JSON.stringify(value))
async function pin(file: string, maximum = 40 * 1024 * 1024) {
  const handle = await fs.open(file, 'r'),
    digest = createHash('sha256'),
    buffer = Buffer.alloc(128 * 1024)
  let count = 0
  try {
    const initial = await handle.stat()
    assert.equal(initial.isFile() && initial.size <= maximum, true, 'bounded ordinary input ' + file)
    for (;;) {
      const row = await handle.read(buffer, 0, buffer.length, count)
      if (!row.bytesRead) break
      digest.update(buffer.subarray(0, row.bytesRead))
      count += row.bytesRead
    }
    const id = (s: any) => [s.dev, s.ino, s.size, s.mtimeMs, s.ctimeMs]
    assert.equal(count, initial.size)
    assert.deepEqual(id(await handle.stat()), id(initial))
    assert.deepEqual(id(await fs.stat(file)), id(initial))
    return { bytes: count, sha256: digest.digest('hex') }
  } finally {
    await handle.close()
  }
}
async function names(directory: string) {
  const files: string[] = [],
    todo = ['']
  for (let index = 0; index < todo.length; index++)
    for (const entry of await fs.readdir(path.join(directory, todo[index]!), { withFileTypes: true })) {
      const name = todo[index] ? todo[index] + '/' + entry.name : entry.name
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
async function census() {
  assert.deepEqual(await pin(path.join(parent, 'staging-report.json'), 8 * 1024 * 1024), PARENT)
  const wanted = [...parentReport.files, ...added]
  assert.deepEqual(await names(dataPath), wanted.map((row: any) => row.path).sort())
  for (const row of wanted)
    assert.deepEqual(await pin(path.join(dataPath, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  for (const row of parentReport.protectedPublicSaves)
    assert.deepEqual(await pin(path.join(root, row.path)), { bytes: row.bytes, sha256: row.sha256 }, row.path)
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 32768), stageReportPin)
  assert.deepEqual(await pin(path.join(stage, 'copy-census.jsonl'), 8 * 1024 * 1024), censusPin)
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_APPRENTICE_TRAINING === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.deepEqual(await pin(path.join(parent, 'staging-report.json'), 8 * 1024 * 1024), PARENT)
  parentReport = JSON.parse(await fs.readFile(path.join(parent, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [parentReport.format, parentReport.completed, parentReport.files.length, parentReport.protectedPublicSaves.length],
    ['openarcanum-source-npc-roster-staging', true, 27415, 8],
  )
  stageReportPin = { bytes: 1897, sha256: 'bf2d52005bc5523704ad7c769dade9aac4be9c132097ca1bcc4684ef0f8662af' }
  assert.deepEqual(await pin(path.join(stage, 'staging-report.json'), 32768), stageReportPin)
  const report = JSON.parse(await fs.readFile(path.join(stage, 'staging-report.json'), 'utf8'))
  assert.deepEqual(
    [
      report.format,
      report.version,
      report.completed,
      report.dataPath,
      report.parentDataPath,
      report.copiedFiles,
      report.added.length,
    ],
    ['openarcanum-private-training-source-stage', 1, true, dataPath, path.join(parent, 'data'), 27415, 2],
  )
  assert.deepEqual({ bytes: report.parentReport.bytes, sha256: report.parentReport.sha256 }, PARENT)
  assert.deepEqual(
    report.added.map((row: any) => ({ path: row.relativePath, bytes: row.bytes, sha256: row.sha256 })),
    added,
  )
  censusPin = await pin(path.join(stage, 'copy-census.jsonl'), 8 * 1024 * 1024)
  assert.deepEqual(censusPin, { bytes: report.copyCensus.bytes, sha256: report.copyCensus.sha256 })
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {originalReactionPrice} from './@openarcanum/agate/src/server/trade/OriginalBarterRules'",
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
test('actual retained generated Gaylin public T10 apprentice training debits real Gold, survives a due AI callback, rollback retry and fresh SaveLoad', {
  skip: !selected,
  timeout: 1200000,
}, async t => {
  await census()
  await fs.mkdir(path.join(root, 'local-tmp/tests'), { recursive: true })
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-training-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    sockets: import('socket.io-client').Socket[] = [],
    consoleError = console.error
  let server: any = null,
    connection: any = null,
    command: (type: string, fields?: Record<string, unknown>) => Promise<any>,
    targetId = '',
    frames = 0,
    frameObservations = 0
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value =>
            value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext error]',
          )
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(consoleError, console, values)
  }
  const immediate = () => new Promise<void>(resolve => setImmediate(resolve)),
    network = () => {
      const rows: {
          connected: boolean
          joined: boolean
          writeBufferPackets: number
          transportWritable: boolean
          bufferedBytes: number
        }[] = [],
        actual = server?.io?.sockets.sockets
      for (const socket of actual?.values() ?? []) {
        if (rows.length === 8) break
        const connection = socket.conn,
          buffered = connection?.transport?.socket?.bufferedAmount
        rows.push({
          connected: socket.connected === true,
          joined: socket.data.joined === true,
          writeBufferPackets: Array.isArray(connection?.writeBuffer) ? connection.writeBuffer.length : 0,
          transportWritable: connection?.transport?.writable === true,
          bufferedBytes: typeof buffered === 'number' && Number.isFinite(buffered) ? buffered : 0,
        })
      }
      return { serverSockets: actual?.size ?? 0, socketRows: rows }
    },
    mark = (phase: string, fields: Record<string, unknown> = {}) => {
      const { rss, heapUsed, heapTotal, external, arrayBuffers } = process.memoryUsage()
      console.info(
        'SOURCE_APPRENTICE_TRAINING ' +
          JSON.stringify({
            phase,
            ...fields,
            heap: { rss, heapUsed, heapTotal, external, arrayBuffers },
            network: network(),
          }),
      )
    },
    healthy = () => {
      assert.deepEqual(errors, [])
      assert.equal(server.stopped, false)
      assert.equal(server.worldFault === null, true, 'World remains healthy')
      assert.equal(server.scripts.fault === null, true, 'Script scheduler remains healthy')
      assert.equal(server.scripts.engine.failure === null, true, 'Script engine remains healthy')
    },
    disconnect = async () => {
      const before = network(),
        closing = sockets.splice(0),
        settled = closing.map(socket => {
          const id = socket.id,
            actual = id ? server?.io?.sockets.sockets.get(id) : undefined
          if (!actual) return Promise.resolve()
          return new Promise<void>((resolve, reject) => {
            const done = () => {
                clearTimeout(timer)
                actual.removeListener('disconnect', done)
                resolve()
              },
              timer = setTimeout(() => {
                actual.removeListener('disconnect', done)
                reject(new Error('Actual server socket disconnect did not settle'))
              }, 5000)
            actual.once('disconnect', done)
          }).then(() => {
            assert.equal(actual.connected === false, true, 'actual server socket is disconnected')
            assert.equal(
              server.io.sockets.sockets.has(id),
              false,
              'actual server namespace releases disconnected socket',
            )
          })
        })
      for (const socket of closing) socket.disconnect()
      await Promise.all(settled)
      await immediate()
      const after = network()
      mark('sockets-settled', { before, after })
      assert.equal(after.serverSockets, 0, 'no disconnected Source audience remains before frame batches')
    },
    stop = async () => {
      await disconnect()
      if (!server) return
      await server.stop()
      assert.equal(server.timer === null, true, 'Server timer released')
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      server = null
    },
    view = () => server.getSnapshot(),
    tier = () => server.originalCampaign.skillTraining('0', 10),
    births = () => copy(server.npcBirths.snapshot()),
    born = () => {
      const rows = births().retained
      assert.equal(rows.length, 1)
      assert.equal(rows[0].active, true)
      return rows[0]
    },
    actor = () => {
      const entity = server.world.entityManager.entities.get(targetId)
      assert.ok(entity)
      return entity
    },
    pcMoney = () => server.gold.amount(server.player.sourcePath),
    npcMoney = () => server.gold.recipientPile(targetId)?.quantity ?? 0,
    held = () =>
      server.ownership.inventoryOwnerView(targetId).entries.map((row: any) => {
        const item = server.ownership.itemView(row.id)
        return [row.id, row.slot, item.parent, item.invLocation, item.entity.base.type]
      }),
    image = () => ({
      tier: tier(),
      pc: pcMoney(),
      npc: npcMoney(),
      cache: actor().critter.goldId,
      held: held(),
      registry: [...server.world.entityManager.entities.keys()],
      points: server.progression.view().unspentPoints,
      skill: copy(server.progression.view().skills.rows.find((row: any) => row.id === 'heal')),
    }),
    step = async (dt: number) => {
      assert.equal(Number.isInteger(dt) && dt >= 10 && dt <= 250, true)
      const before = server.scripts.clockMs,
        at = server.scriptTickAt
      assert.equal(Number.isFinite(at), true)
      const trace = frameObservations < 64 && (frames < 8 || frames % 16 === 0)
      if (trace) {
        frameObservations++
        mark('normal-frame-before', { frame: frames + 1, dt, clock: before, movementPresent: server.movement !== null })
      }
      assert.equal(server.io.sockets.sockets.size, 0, 'normal frame batch begins after actual disconnect')
      server.advanceSimulation(at + dt)
      frames++
      healthy()
      assert.equal(server.scriptTickAt, at + dt)
      assert.equal(server.scripts.clockMs, before + dt * 8)
      assert.equal(server.calendar.snapshot().clockGameMs, server.scripts.clockMs)
      assert.equal(server.sourceSpellWorld.animationSchedulerSnapshot().clockNative, server.scripts.clockMs)
      // Real timer frames are separate Node jobs: settle ordinary I/O and temporary WeakRef kept-object lifetimes, without forcing GC or advancing another frame.
      await immediate()
      if (trace)
        mark('normal-frame-after', {
          frame: frames,
          dt,
          clock: server.scripts.clockMs,
          movementPresent: server.movement !== null,
        })
    },
    reconnect = async () => {
      await disconnect()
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
      let id = joined.nextCommandId ?? 1
      command = (type, fields = {}) =>
        socket.timeout(20000).emitWithAck('authority:command', {
          version: api.PROTOCOL_VERSION,
          id: id++,
          actorId: '0',
          type,
          ...fields,
          ...(view().travel ? { mapEpoch: view().mapEpoch } : {}),
        })
    },
    begin = async () => {
      server = api.createAuthorityServer({
        dataPath,
        mapId: MAP,
        tickMs: 1000,
        checkpointPath,
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
        npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
      })
      connection = await server.start()
      clearInterval(server.timer)
      server.timer = null
      healthy()
      await reconnect()
    },
    ok = async (type: string, fields: Record<string, unknown> = {}) => {
      const ack = await command(type, fields)
      assert.equal(ack.ok, true, String(ack.code) + ': ' + String(ack.message))
      return ack
    },
    page = (ack: any, options?: string[]) => {
      assert.equal(ack.result.kind, 'conversation')
      assert.equal(ack.result.closed, false)
      assert.equal(ack.result.targetId, targetId)
      assert.equal(typeof ack.result.text, 'string')
      assert.equal(ack.result.text.length > 0 && ack.result.text.length <= 2048, true)
      if (options)
        assert.deepEqual(
          ack.result.options.map((row: any) => row.id),
          options,
        )
      return ack
    },
    reply = async (ack: any, optionId: string) =>
      page(
        await ok('reply', {
          targetId,
          conversationId: ack.result.conversationId,
          optionId,
          expectedRevision: view().revision,
        }),
      ),
    close = async (ack: any) => {
      const done = await ok('close-conversation', { targetId, conversationId: ack.result.conversationId })
      assert.equal(done.result.closed, true)
    },
    menu = async () => {
      const start = page(await ok('talk', { targetId }))
      assert.equal(
        start.result.options.some((row: any) => row.id === '3'),
        true,
        'actual Gaylin DLG offers original T:10 row3',
      )
      const training = await reply(start, '3')
      page(training, ['training:0', 'forget'])
      assert.equal(server.originalConversations.active.service.phase, 'training')
      assert.equal(
        training.result.options[0].text,
        'Heal',
        'archived source MES skill label reaches the public generated response exactly',
      )
      return training
    },
    quote = async () => {
      const payment = await reply(await menu(), 'training:0')
      page(payment, ['yes', 'no'])
      assert.equal(server.originalConversations.active.service.phase, 'payment')
      const fee = server.originalConversations.active.service.choices.find((row: any) => row.id === 'yes').control
          .amount,
        adjusted = api.originalReactionPrice(100, server.originalSocial.generatedNpcReaction(targetId))
      assert.equal(fee, adjusted === 1 ? 2 : adjusted)
      assert.equal(Number.isSafeInteger(fee) && fee > 0, true)
      assert.equal(payment.result.text.includes(String(fee)), true)
      assert.equal(tier(), 0, 'temporary original training eligibility probe is reset')
      return { payment, fee }
    }
  t.after(async () => {
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
    } finally {
      console.error = consoleError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  // Bound first-world allocation roots to a completed async invocation.
  // Only detached checkpoint images and scalars survive into fresh bootstrap.
  const firstWorldScenario = async () => {
    await begin()
    mark('started')
    assert.equal(tier(), 0)
    assert.equal(pcMoney(), 400)
    const initial = await ok('character'),
      initialHeal = initial.result.skills.rows.find((row: any) => row.id === 'heal')
    assert.equal(initialHeal.points, 0)
    assert.deepEqual(initial.result.skills.basicTraining, {
      profile: 'original-basic-training-v1',
      tiers: Array(12).fill(0),
    })
    const purchased = await ok('buy-skill', { skillId: 'heal', expectedRevision: view().revision }),
      rank = purchased.result.character.skills.rows.find((row: any) => row.id === 'heal')
    assert.deepEqual(
      [rank.points, rank.value, purchased.result.character.unspentPoints],
      [1, 4, initial.result.unspentPoints - 1],
    )
    assert.equal(server.originalCampaign.player('0').skills[10] & 0x3f, 1)
    assert.deepEqual(
      purchased.result.character.skills.basicTraining,
      initial.result.skills.basicTraining,
      'CP purchase changes rank, not training',
    )
    const initialRegistry = server.world.entityManager.entities,
      initialSize = initialRegistry.size
    assert.equal(births().retained.length, 0)
    await disconnect()
    for (let attempt = 0; births().retained.length === 0 && attempt < 8; attempt++) await step(250)
    const retained = born()
    targetId = retained.birth.id
    assert.equal(retained.birth.sourceId, SEED)
    assert.equal(targetId !== SEED, true)
    assert.equal(server.world.entityManager.entities.size, initialSize + 8)
    for (const [id, entity] of initialRegistry)
      assert.equal(
        server.world.entityManager.entities.get(id) === entity,
        true,
        'normal birth retains initial allocation ' + id,
      )
    assert.equal(actor().base.prototype, 17139)
    assert.equal(actor().base.flags.has('Off'), false)
    assert.equal(actor().sourcePath, targetId)
    assert.equal(server.scripts.engine.peekBinding(targetId + '#9').scriptId, 'arcanum:2816')
    assert.equal(
      view().conversationTargets.some((row: any) => row.id === targetId),
      true,
    )
    assert.equal(actor().critter.goldId, null)
    assert.equal(npcMoney(), 0)
    assert.equal(held().length, 7)
    mark('generated-target', { targetId, clock: server.scripts.clockMs })
    await reconnect()
    const entranceId =
        MAP + '/Sector/1314/1409/Portal/static-841213ce1851178cefaebe9b63993c424d2167c9d1aefb4acf08576f7d13c43f.json',
      entranceRows = [...server.world.entityManager.entities.values()].filter(
        (entity: any) => entity.id === entranceId || entity.sourcePath === entranceId,
      )
    mark('public-front-entrance-resolved', { matches: entranceRows.length })
    assert.equal(entranceRows.length, 1, 'actual public entrance resolves once by runtime or source identity')
    const entrance = entranceRows[0],
      entranceRuntimeId = 'static-841213ce1851178cefaebe9b63993c424d2167c9d1aefb4acf08576f7d13c43f',
      entranceView = () => {
        const rows = view().doors.filter((row: any) => row.id === entranceId)
        assert.equal(rows.length, 1)
        return rows[0]
      },
      entranceCurrent = () => {
        assert.equal(entrance.id, entranceRuntimeId)
        assert.equal(entrance.sourcePath, entranceId)
        assert.equal(entrance.base.type, 'Portal')
        assert.equal(entrance.map === server.map, true)
        assert.equal(server.world.entityManager.entities.get(entrance.id) === entrance, true)
        assert.deepEqual([entrance.base.location.x, entrance.base.location.y], [84111, 90218])
        assert.equal(entrance.portal.flags.has('NeverLocked'), true)
        assert.equal(entrance.portal.flags.has('Jammed'), false)
        assert.deepEqual(entranceView().location, [84111, 90218])
        assert.equal(entranceView().locked, false)
        assert.equal(entranceView().usable, true)
      }
    entranceCurrent()
    assert.equal(entrance.portalOpen, false)
    assert.equal(entranceView().open, false)
    assert.equal(server.map.isTileBlocked(84111, 90218), true)
    mark('public-front-entrance-validated')
    mark('closed-npc-use-before')
    const beforeClosedUse = [server.player.base.location.x, server.player.base.location.y],
      closedUse = await command('use', { targetId })
    mark('closed-npc-use-returned', {
      ok: closedUse.ok === true,
      code: typeof closedUse.code === 'string' ? closedUse.code.slice(0, 128) : '[nontext]',
    })
    assert.equal(closedUse.ok, false)
    assert.equal(closedUse.code, 'NO_PATH', 'closed source room has no original Talk Near1 route')
    assert.equal(server.movement === null, true, 'no pooled movement remains after refused NPC use')
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], beforeClosedUse)
    entranceCurrent()
    assert.equal(entrance.portalOpen, false)
    healthy()
    mark('public-front-entrance-use-before')
    const opening = await ok('use', { targetId: entranceId }),
      doorFramesBefore = frames
    mark('public-front-entrance-use-returned', { accepted: opening.status === 'accepted' })
    await disconnect()
    for (let attempt = 0; (server.movement || entrance.portalOpen !== true) && attempt < 512; attempt++) await step(250)
    assert.equal(server.movement === null, true, 'bounded actual public entrance approach completes')
    if (opening.status === 'accepted') {
      assert.equal(server.lastCommand.id, opening.id)
      assert.equal(server.lastCommand.status, 'completed', server.lastCommand.message)
    }
    entranceCurrent()
    assert.equal(entrance.portalOpen, true)
    assert.equal(entranceView().open, true)
    assert.equal(
      server.map.isTileBlocked(84111, 90218),
      false,
      'genuine public source Portal Use opens the previously blocked entrance',
    )
    healthy()
    mark('public-front-entrance-opened', {
      doorId: entranceId,
      location: [84111, 90218],
      normalFrames: frames - doorFramesBefore,
      clock: server.scripts.clockMs,
    })
    await reconnect()
    const approach = await ok('use', { targetId })
    await disconnect()
    for (let attempt = 0; server.movement && attempt < 512; attempt++) await step(250)
    assert.equal(server.movement === null, true, 'bounded actual public Talk approach completes')
    if (approach.status === 'accepted') {
      assert.equal(server.lastCommand.id, approach.id)
      assert.equal(server.lastCommand.status, 'completed', server.lastCommand.message)
    }
    healthy()
    await reconnect()
    mark('approached', { frames, clock: server.scripts.clockMs })
    const unpaid = image(),
      refused = await quote(),
      returned = await reply(refused.payment, 'no')
    assert.equal(returned.result.nodeId, '82')
    assert.deepEqual(image(), unpaid)
    await close(returned)
    const wallet = server.gold.recipientPile(server.player.sourcePath)
    assert.ok(wallet)
    const dropped = await ok('drop', {
      itemId: wallet.id,
      quantity: wallet.quantity,
      expectedRevision: view().revision,
    })
    assert.equal(pcMoney(), 0)
    assert.equal(typeof dropped.result.gold.droppedId, 'string')
    const noFunds = await quote(),
      denied = await reply(noFunds.payment, 'yes')
    page(denied, ['acknowledge'])
    assert.equal(tier(), 0)
    assert.equal(pcMoney(), 0)
    assert.equal(npcMoney(), 0)
    assert.equal(actor().critter.goldId, null)
    const resumed = await reply(denied, 'acknowledge')
    assert.equal(resumed.result.nodeId, '82')
    await close(resumed)
    await ok('pickup', { targetId: dropped.result.gold.droppedId, expectedRevision: view().revision })
    assert.equal(pcMoney(), 400)
    mark('funds-rechecked')
    const { payment, fee } = await quote(),
      before = image(),
      registry = server.world.entityManager.entities,
      rollbackState = {
        campaign: server.originalCampaign.snapshot(),
        social: server.originalSocial.snapshot(),
        script: server.scripts.engine.snapshot(),
      },
      activeCursor = server.originalConversations.active,
      host = server.scripts.engine.host,
      descriptor = Object.getOwnPropertyDescriptor(host, 'prepareFinalizedWorld'),
      original = host.prepareFinalizedWorld,
      fault = new Error('Owned genuine apprentice fee late common apply fault')
    let faultReached = 0
    Object.defineProperty(host, 'prepareFinalizedWorld', {
      configurable: true,
      writable: true,
      value: function (...args: any[]) {
        const actual = Reflect.apply(original, this, args) as any
        assert.ok(actual, 'real fee joins World finalizer')
        return {
          rollbackBarrier: true,
          preflightApply() {
            actual.preflightApply()
          },
          apply() {
            actual.apply()
            faultReached++
            throw fault
          },
          preflightRollback() {
            actual.preflightRollback()
          },
          rollback() {
            actual.rollback()
          },
          publish() {
            actual.publish()
          },
          discard() {
            actual.discard()
          },
        }
      },
    })
    let failed: any
    try {
      failed = await command('reply', {
        targetId,
        conversationId: payment.result.conversationId,
        optionId: 'yes',
        expectedRevision: view().revision,
      })
    } finally {
      if (descriptor) Object.defineProperty(host, 'prepareFinalizedWorld', descriptor)
      else Reflect.deleteProperty(host, 'prepareFinalizedWorld')
    }
    assert.equal(faultReached, 1)
    assert.equal(failed.ok, false)
    assert.equal(failed.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.equal(failed.message.includes(fault.message), true)
    assert.deepEqual(image(), before)
    assert.equal(server.world.entityManager.entities === registry, true)
    assert.deepEqual(server.originalCampaign.snapshot(), rollbackState.campaign)
    assert.deepEqual(server.originalSocial.snapshot(), rollbackState.social)
    assert.deepEqual(server.scripts.engine.snapshot(), rollbackState.script)
    assert.equal(
      server.originalConversations.active === activeCursor,
      true,
      'failed payment retains the actual offered cursor',
    )
    healthy()
    mark('late-fault-rolled-back')
    const trained = await reply(payment, 'yes')
    page(trained, ['acknowledge'])
    assert.equal(tier(), 1)
    assert.equal(pcMoney(), 400 - fee)
    assert.equal(npcMoney(), fee)
    const pile = server.gold.recipientPile(targetId)
    assert.ok(pile)
    assert.equal(actor().critter.goldId, pile.id)
    const trainedView = {
      profile: 'original-basic-training-v1',
      tiers: initial.result.skills.basicTraining.tiers.map((value: number, index: number) =>
        index === 10 ? 1 : value,
      ),
    }
    assert.deepEqual(
      trained.result.character.skills.basicTraining,
      trainedView,
      'actual paid reply carries the character panel training facts',
    )
    assert.equal(held().length, 8)
    assert.deepEqual(held().slice(0, 7), before.held)
    assert.equal(held().filter((row: any) => row[0] === pile.id).length, 1)
    assert.equal(server.ownership.itemView(pile.id).parent, targetId)
    assert.equal(server.ownership.itemView(pile.id).entity.base.prototype, 9076)
    const continuation = await reply(trained, 'acknowledge')
    assert.equal(continuation.result.nodeId, '82')
    await close(continuation)
    mark('paid-apprentice', { fee, pc: pcMoney(), npc: npcMoney(), pileId: pile.id })
    const paid = image(),
      already = await reply(await menu(), 'training:0')
    page(already, ['acknowledge'])
    assert.deepEqual(image(), paid)
    const alreadyReturn = await reply(already, 'acknowledge')
    assert.equal(alreadyReturn.result.nodeId, '82')
    await close(alreadyReturn)
    await disconnect()
    const beforeAi = born().ai
    assert.ok(beforeAi)
    assert.equal(beforeAi.nextDueGameMs > server.scripts.clockMs, true)
    for (let attempt = 0; born().ai.callbacks === beforeAi.callbacks && attempt < 4; attempt++)
      await step(Math.min(250, Math.max(10, Math.ceil((beforeAi.nextDueGameMs - server.scripts.clockMs) / 8))))
    const afterAi = born().ai
    assert.equal(afterAi.callbacks, beforeAi.callbacks + 1)
    assert.equal(afterAi.nextDueGameMs > server.scripts.clockMs, true)
    assert.equal(server.gold.recipientPile(targetId).id, pile.id)
    assert.equal(npcMoney(), fee)
    assert.equal(tier(), 1)
    assert.equal(pcMoney() + npcMoney(), 400)
    healthy()
    mark('real-born-ai-after-training', {
      callbacksBefore: beforeAi.callbacks,
      callbacksAfter: afterAi.callbacks,
      clock: server.scripts.clockMs,
    })
    await reconnect()
    await ok('pause')
    await ok('save')
    const savedPin = await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES),
      saved = image(),
      savedBorn = born()
    await ok('load')
    assert.deepEqual(image(), saved)
    assert.deepEqual(born(), savedBorn)
    assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
    assert.deepEqual((await ok('character')).result.skills.basicTraining, trainedView)
    mark('retained-public-load')
    return {
      saved: copy(saved),
      savedBorn: copy(savedBorn),
      savedPin: { bytes: savedPin.bytes, sha256: savedPin.sha256 },
      trainedView: copy(trainedView),
      fee,
    }
  }
  const { saved, savedBorn, savedPin, trainedView, fee } = await firstWorldScenario()
  await stop()
  await immediate()
  await begin()
  await ok('pause')
  await ok('load')
  // Independent JSON reads do not promise registry insertion order across boots.
  const fresh = image()
  assert.deepEqual(
    { ...fresh, registry: [...fresh.registry].sort() },
    { ...saved, registry: [...saved.registry].sort() },
  )
  assert.deepEqual(born(), savedBorn)
  assert.equal(actor().sourcePath, targetId)
  assert.equal(server.scripts.engine.peekBinding(targetId + '#9').scriptId, 'arcanum:2816')
  assert.deepEqual(await pin(checkpointPath, api.MAX_CHECKPOINT_BYTES), savedPin)
  const restoredCharacter = (await ok('character')).result
  assert.equal(restoredCharacter.skills.rows.find((row: any) => row.id === 'heal').points, 1)
  assert.deepEqual(restoredCharacter.skills.basicTraining, trainedView)
  assert.equal(pcMoney() + npcMoney(), 400)
  healthy()
  mark('complete', {
    fee,
    frames,
    tier: tier(),
    pc: pcMoney(),
    npc: npcMoney(),
    callbacks: born().ai.callbacks,
    normalFromBoot: true,
    sourceStatsEdited: false,
    ownerReconnectedAroundFrameBatches: true,
    continuousClientSession: false,
  })
  t.diagnostic(
    'real Source generated Gaylin/current Dialog9 accepted public T10 apprentice Heal after public CP purchase; No, actual zero funds, late World apply undo/retry, first real Gold pile and due retained AI plus retained/fresh public SaveLoad preserved the supported state',
  )
})
