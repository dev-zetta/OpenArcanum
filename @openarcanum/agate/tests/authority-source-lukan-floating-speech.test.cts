// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual declared Source floating-speech transport witness. The stage has an explicitly authored PC
// map entry near unchanged Lukan. The controlled PC template and light rule stay
// original. This does not prove walking from the retail
// starting location, NPC departure, heartbeat/death combat, or queued checkpoints.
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
  stage = path.join(root, 'local-data/workshops/source-lukan-talk-attempt4'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_LUKAN_FLOATING_SPEECH === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  SOGG = MAP + '/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json',
  KEY = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
  SPAWN = [84186, 90107],
  LUKAN_POSE = [84188, 90105]
// Exact Root-closed stage: canonical DLG, complete parent/archive/save guards,
// and separately declared authored demo map entry; no original NPC changes.
const STAGE_REPORT_PIN = { bytes: 5756771, sha256: 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3' }
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any, report: any, dialogue: any
async function bounded(file: string, maximum = 40 * 1024 * 1024): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const initial = await handle.stat()
    assert.equal(initial.isFile() && initial.size <= maximum, true)
    const bytes = Buffer.alloc(initial.size + 1)
    let count = 0
    while (count < bytes.length) {
      const row = await handle.read(bytes, count, bytes.length - count, count)
      if (!row.bytesRead) break
      count += row.bytesRead
    }
    assert.equal(count, initial.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [initial.dev, initial.ino, initial.size, initial.mtimeMs, initial.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_FLOATING_SPEECH === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  assert.equal(
    Number.isSafeInteger(STAGE_REPORT_PIN.bytes) &&
      STAGE_REPORT_PIN.bytes > 0 &&
      /^[a-f0-9]{64}$/.test(STAGE_REPORT_PIN.sha256),
    true,
    'Root must freeze actual derived stage before running',
  )
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(bytes.length, STAGE_REPORT_PIN.bytes)
  assert.equal(hash(bytes), STAGE_REPORT_PIN.sha256)
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles, report.files.length],
    ['openarcanum-source-lukan-floating-staging', 1, true, dataPath, 27281, 27283],
  )
  assert.equal(report.sourceInputsUnchanged, true)
  assert.deepEqual(report.removedFiles, [])
  assert.equal(report.protectedPublicSaves.length, 8)
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-lukan-talk-attempt3/staging-report.json',
    bytes: 5764670,
    sha256: '072428af2e9c4e8c88fed12f94b8b5c496e0af72db0e170bbc9011641483d16a',
  })
  assert.deepEqual(
    report.addedFiles.map((row: any) => row.path),
    ['Original/Fonts/229/Flare12Font.art', 'rules/OriginalFloatingSpeech.json'],
  )
  assert.deepEqual(report.changedExistingFiles, [])
  const declaration = JSON.parse(
      (await bounded(path.join(dataPath, 'rules/OriginalFloatingSpeech.json'), 65536)).toString('utf8'),
    ),
    font = await bounded(path.join(dataPath, declaration.font.path), 21122)
  assert.deepEqual(declaration, {
    version: 1,
    profile: 'source-lukan-literal-bubbles-v1',
    font: {
      path: 'Original/Fonts/229/Flare12Font.art',
      sha256: 'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8',
      byteLength: 21122,
    },
  })
  assert.equal(font.length, 21122)
  assert.equal(hash(font), declaration.font.sha256)
  const document = await bounded(path.join(dataPath, 'rules/dialogues/01041.json'), 256 * 1024)
  assert.equal(document.length, 163547)
  assert.equal(hash(document), '530268aa45db03ab871cb6e9238d99c38901033d2e4b0dc316a119c1031070d3')
  dialogue = JSON.parse(document.toString('utf8'))
  assert.equal(dialogue.records.length, 280)
  assert.equal(dialogue.sha256, 'f831bc7777274fd0c17a93af9caa6961788e1be64959303df5c40b9b17845875')
  const mapDocument = JSON.parse((await bounded(path.join(dataPath, MAP, 'Map.json'))).toString('utf8'))
  assert.deepEqual(mapDocument.startLocation, SPAWN)
  const pcDocument = await bounded(path.join(dataPath, '16086.json'))
  assert.equal(hash(pcDocument), '569096b0bce522a51344ee4c757f99831e6265f3568b22354fed8ee4fbfc4109')
  const lightDocument = await bounded(path.join(dataPath, 'rules/OriginalObjectLights.json'))
  assert.equal(hash(lightDocument), 'b35f9f699f170a38ed8f6d8026236f15a9c71c9e5718dc75e7fcd1fb4349319a')
  const scripts = JSON.parse((await bounded(path.join(dataPath, 'rules/ScriptModule.json'))).toString('utf8'))
  assert.deepEqual(scripts.heartbeatScripts, [])
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION,readAuthorityOriginalSpeechFacingOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          "export {default as SpeechFacing,prepareAuthorityOriginalSpeechFacing as prepareFacing,assertAuthorityOriginalSpeechFacing as assertFacing} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpeechFacing'",
          "export {default as FloatingSpeech} from './@openarcanum/agate/src/server/authority/AuthorityOriginalFloatingSpeech'",
          "export {default as AuthorityClient} from './@openarcanum/agate/src/client/network/AuthorityClient'",
          "export {readOriginalFloatingSpeechState,readOriginalFloatingSpeechEnvelope} from './@openarcanum/agate/src/shared/render/OriginalFloatingSpeech'",
          "export {assertScriptFloatingSpeechRequest} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {originalSocialActor,originalSocialIntCell} from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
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
async function census() {
  const files: string[] = [],
    queue = ['']
  for (let index = 0; index < queue.length; index++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[index]!), { withFileTypes: true })) {
      const relative = queue[index] ? queue[index] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) queue.push(relative)
      else {
        assert.equal(entry.isFile(), true)
        files.push(relative)
      }
      assert.equal(files.length + queue.length < 40000, true)
    }
  assert.deepEqual(files.sort(), report.files.map((row: any) => row.path).sort())
  for (const row of report.files) {
    const bytes = await bounded(path.join(dataPath, row.path))
    assert.equal(bytes.length, row.bytes, row.path)
    assert.equal(hash(bytes), row.sha256, row.path)
  }
  for (const row of report.protectedPublicSaves) {
    const bytes = await bounded(path.join(root, row.path), 32 * 1024 * 1024)
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('actual declared Source Lukan Float400 uses the dedicated socket channel and fresh sessions through same/fresh idle loads', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-lukan-talk-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    sockets: import('socket.io-client').Socket[] = [],
    errors: string[] = [],
    originalError = console.error
  let server: any = null,
    phase = 'bootstrap'
  const sessions = new Set<string>()
  const mark = (name: string) => {
      phase = name
      const message = 'Lukan Talk phase ' + name
      t.diagnostic(message)
      process.stderr.write(message + '\n')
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
  }
  const stop = async () => {
    for (const socket of sockets.splice(0)) {
      socket.removeAllListeners()
      socket.disconnect()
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
    t.diagnostic('Lukan Talk last phase ' + phase)
    try {
      await stop()
      await census()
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
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    healthy()
    assert.equal(server.npcRunQueue, null)
    assert.equal(server.npcAnimationPump, null)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], SPAWN)
    const entryTile = server.map.getTile(SPAWN[0], SPAWN[1])
    assert.equal(Boolean(entryTile?.type), true)
    assert.equal(entryTile.blocked, false)
    const rows = [...server.world.entityManager.entities.values()] as any[],
      target = rows.find(row => row.sourcePath === LUKAN)
    assert.equal(Boolean(target), true)
    assert.equal(target.base.prototype, 17106)
    assert.deepEqual([target.base.location.x, target.base.location.y], LUKAN_POSE)
    assert.equal(
      rows.some(
        row =>
          row !== server.player &&
          row.map === server.map &&
          !row.item?.parent &&
          row.base.location.x === SPAWN[0] &&
          row.base.location.y === SPAWN[1] &&
          !row.base.flags.hasAny(['Off', 'Destroyed', 'Inventory', 'NoBlock']) &&
          row.scriptOff !== true,
      ),
      false,
      'authored demo entry tile has no occupied ground actor',
    )
    const ai = server.ais.get(MAP)
    assert.equal(Boolean(ai), true)
    assert.equal(
      ai.dynamicCatalog.has(LUKAN),
      false,
      'dialogue-only Lukan is outside the admitted follower locomotion catalogue',
    )
    assert.equal(ai.dynamicCatalog.has(SOGG), true, 'actual Sogg follower role remains enrolled')
    assert.equal(server.originalConversations.targets.has(LUKAN), true, 'Lukan remains a genuine conversation target')
    assert.equal(server.scripts.engine.peekBinding(LUKAN + '#9').scriptId, 'arcanum:1041')
    // Actual factory owners, unchanged native Lukan word and the real PC entry.
    // No native Queue/Motion/RunTo is bound by this read-only facing capability.
    const facing = new api.SpeechFacing(server),
      word = target.visual.classes.current,
      rawDescriptor = Object.getOwnPropertyDescriptor(word, 'rawId'),
      playerLocation = server.player.base.location,
      xDescriptor = Object.getOwnPropertyDescriptor(playerLocation, 'x'),
      faceState = () => [
        target.base.location.x,
        target.base.location.y,
        word.rawId,
        playerLocation.x,
        playerLocation.y,
        server.scripts.engine.snapshot().clockMs,
      ],
      beforeFacing = faceState()
    assert.equal(
      rawDescriptor !== undefined && Object.hasOwn(rawDescriptor, 'value') && rawDescriptor.writable === true,
      true,
    )
    assert.equal(
      xDescriptor !== undefined && Object.hasOwn(xDescriptor, 'value') && xDescriptor.writable === true,
      true,
    )
    assert.equal((word.rawId >>> 11) & 7, 6, 'genuine initial word already faces the actual PC corridor')
    try {
      api.assertFacing(facing, {
        manager: server.world.entityManager,
        map: server.map,
        player: server.player,
        scripts: server.scripts,
        resources: server.resources,
        references: server.liveReferences,
        social: server.originalSocial,
      })
      const accepted = server.scripts.engine.prepareDraft((draft: any) =>
        api.prepareFacing(facing, LUKAN, server.player.sourcePath, draft),
      )
      assert.throws(() => facing.dispose(), /release speech drafts/)
      accepted.commit()
      accepted.flushEffects()
      assert.equal(accepted.publicationErrors.length, 0)
      assert.deepEqual(faceState(), beforeFacing, 'native same-direction branch changes no word, pose or game clock')
      // A raw Visual change is projection corruption, not an authoritative turn.
      // The declared registry preserves its admitted immutable Source Visual.
      // Repair the exact descriptor before any later use.
      try {
        Object.defineProperty(word, 'rawId', { ...rawDescriptor!, value: (word.rawId ^ 0x800) >>> 0 })
        assert.throws(
          () => server.scripts.engine.prepareDraft((draft: any) => api.prepareFacing(facing, LUKAN, '0', draft)),
          (error: any) =>
            error.code === 'SCRIPT_FAILED' &&
            error.message ===
              'Original NPC motion content: immutable source Visual selector changed (engine:draft:0)' &&
            error.source?.scriptId === 'engine:draft' &&
            error.source.line === 0,
        )
      } finally {
        Object.defineProperty(word, 'rawId', rawDescriptor!)
      }
      const stale = server.scripts.engine.prepareDraft((draft: any) => api.prepareFacing(facing, LUKAN, '0', draft))
      try {
        Object.defineProperty(playerLocation, 'x', { ...xDescriptor!, value: playerLocation.x + 1 })
        assert.throws(
          () => stale.commit(),
          (error: any) => error instanceof Error && /pose|location|motion|source|admission/i.test(error.message),
          'a real reached PC pose change after preparation must reject before installation',
        )
      } finally {
        Object.defineProperty(playerLocation, 'x', xDescriptor!)
        stale.rollback()
      }
      assert.deepEqual(faceState(), beforeFacing)
      healthy()
    } finally {
      facing.dispose()
    }

    const initialSpeech = api.readOriginalFloatingSpeechState(view().originalFloatingSpeech)
    assert.equal(
      typeof server.scripts.engine.host.floatingSpeech?.floatLine,
      'function',
      'declared Source startup binds the real SDK port',
    )
    assert.match(initialSpeech.sessionId, /^[0-9a-f]{32}$/)
    assert.equal(sessions.has(initialSpeech.sessionId), false)
    sessions.add(initialSpeech.sessionId)
    assert.deepEqual(initialSpeech.actors, [])
    assert.equal(initialSpeech.font.path, 'Original/Fonts/229/Flare12Font.art')

    for (const id of ['326EEB53', '326EEB59', '326EEB5C']) {
      const source = MAP + '/Sector/1315/1407/Npc/' + id + '-FFE5-11D3-8F1D-00E02920220C.json'
      assert.equal(server.scripts.engine.peekBinding(source + '#12').scriptId, 'arcanum:1043')
      assert.equal(server.scripts.engine.peekBinding(source + '#19').scriptId, 'arcanum:2774')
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
      const snapshots: any[] = [],
        invalidations: any[] = [],
        bubbles: any[] = [],
        presentations: any[] = [],
        delivery: any[] = []
      socket.on('authority:snapshot', (value: any) => {
        if (snapshots.length < 128) snapshots.push(value)
        if (delivery.length < 256) delivery.push({ kind: 'snapshot', value })
      })
      socket.on('authority:original-floating-speech', (value: any) => {
        if (bubbles.length < 16) bubbles.push(value)
        if (delivery.length < 256) delivery.push({ kind: 'bubble', value })
      })
      socket.on('authority:presentation', (value: any) => {
        if (presentations.length < 32) presentations.push(value)
      })
      socket.on('authority:inventory-invalidated', (value: any) => {
        if (invalidations.length < 32) invalidations.push(value)
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      snapshots.push(joined.snapshot)
      let id = joined.nextCommandId ?? 1
      return {
        snapshots,
        invalidations,
        bubbles,
        presentations,
        delivery,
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
    if (!ack.ok) t.diagnostic(JSON.stringify({ phase, type, code: ack.code, message: ack.message }))
    assert.equal(ack.ok, true, ack.message)
    healthy()
    return ack
  }
  const bad = async (lane: any, type: string, fields: Record<string, unknown>, code: string) => {
    const ack = await lane.command(type, fields)
    assert.equal(ack.ok, false)
    assert.equal(ack.code, code)
    healthy()
    return ack
  }
  const option = (page: any, sourceId: number) => {
    assert.equal(page.kind, 'conversation')
    assert.equal(page.closed, false)
    assert.equal(page.targetId, LUKAN)
    assert.equal(typeof page.conversationId, 'string')
    const source = dialogue.records.find((row: any) => row.id === sourceId)
    assert.equal(source?.kind, 'pc', 'private source diagnostic row ' + sourceId)
    const matched = page.options.filter((row: any) => row.id === String(sourceId))
    assert.equal(matched.length, 1, 'actual offered response for private source row ' + sourceId)
    assert.equal(typeof matched[0].id, 'string')
    assert.equal(typeof matched[0].text, 'string')
    assert.equal(matched[0].text.trim().length > 0, true)
    return matched[0].id
  }
  const replyFields = (page: any, sourceId: number, revision: number) => ({
    targetId: LUKAN,
    conversationId: page.conversationId,
    optionId: option(page, sourceId),
    expectedRevision: revision,
  })
  const next = async (lane: any, ack: any, sourceId: number) =>
    command(lane, 'reply', replyFields(ack.result, sourceId, view().revision))
  const inventory = async (lane: any) => (await command(lane, 'inventory')).result.items
  const gold = (rows: any[]) => rows.filter(row => row.type === 'Gold').reduce((sum, row) => sum + row.quantity, 0)
  const state = () => ({
    scripts: hash(Buffer.from(JSON.stringify(server.scripts.snapshot()))),
    metadata: hash(Buffer.from(JSON.stringify(server.originalActorMetadata.snapshot()))),
    social: hash(Buffer.from(JSON.stringify(server.originalSocial.snapshot()))),
    campaign: hash(Buffer.from(JSON.stringify(server.originalCampaign.snapshot()))),
    location: [server.player.base.location.x, server.player.base.location.y],
    npc: [...server.world.entityManager.entities.values()]
      .filter((r: any) => r.sourcePath === LUKAN)
      .map((r: any) => [r.base.location.x, r.base.location.y]),
    gold: server.gold.amount('16086.json'),
    keyParent: server.ownership.itemView(KEY).parent,
    experience: server.progression.state.experiencePoints,
    fate: server.progression.state.fatePoints,
    mutationRevision: view().mutationRevision,
    lastCommand: JSON.stringify(view().actors.find((row: any) => row.id === '0').lastCommand),
  })
  const rewards = async (lane: any) => {
    assert.equal(gold(await inventory(lane)), 600)
    assert.equal(server.ownership.itemView(KEY).parent, '16086.json')
    assert.equal(server.ownership.itemView(KEY).entity.base.nameIndex, 4402)
    assert.deepEqual(
      [
        server.progression.state.experiencePoints,
        server.progression.state.fatePoints,
        server.progression.state.unspentPoints,
      ],
      [800, 1, 4],
    )
    const snapshot = server.scripts.engine.snapshot()
    assert.equal(snapshot.shared.flags['arcanum:1015'], 1)
    assert.equal((snapshot.attachments[LUKAN + '#9'].flags >>> 8) & 1, 1)
    assert.equal((snapshot.attachments[LUKAN + '#9'].flags >>> 11) & 1, 1)
    assert.equal(server.originalCampaign.areaKnown('0', 1), true)
    assert.equal(server.originalCampaign.knowsRumor('0', 2186), true)
  }
  const naturalFloat = async (lanes: any, sequence: number) => {
    if (view().pause.paused) {
      await command(lanes.owner, 'resume')
      assert.equal(view().pause.paused, false)
    }
    const before = lanes.owner.bubbles.length,
      observerBefore = lanes.observer.bubbles.length,
      hud = [lanes.owner.presentations.length, lanes.observer.presentations.length],
      originalSocial = JSON.stringify(server.originalSocial.snapshot()),
      word = [...server.world.entityManager.entities.values()].find((r: any) => r.sourcePath === LUKAN).visual.classes
        .current.rawId,
      state = api.readOriginalFloatingSpeechState(view().originalFloatingSpeech),
      sourcePc = api.originalSocialActor(
        api.readAuthorityOriginalSpeechFacingOwners(server).content.catalog,
        server.player.sourcePath,
      ),
      gender = api.originalSocialIntCell(sourcePc, 'CRITTER_STAT_BASE_IDX', 26),
      row = dialogue.records.find((r: any) => r.id === 400)
    assert.equal(gender.kind, 'value')
    assert.equal(
      (server.scripts.engine.peekBinding(LUKAN + '#9').flags >>> 8) & 1,
      1,
      'natural reward enabled the original Talk Float400 branch',
    )
    const ack = await command(lanes.owner, 'talk', { targetId: LUKAN })
    assert.deepEqual([ack.result.kind, ack.result.targetId, ack.result.closed], ['conversation', LUKAN, true])
    assert.equal(ack.result.character.supported, true)
    assert.equal(Array.isArray(ack.result.journal.entries), true)
    for (
      let index = 0;
      index < 1000 && (lanes.owner.bubbles.length === before || lanes.observer.bubbles.length === observerBefore);
      index++
    )
      await immediate()
    assert.equal(lanes.owner.bubbles.length, before + 1)
    assert.equal(lanes.observer.bubbles.length, observerBefore + 1)
    for (const [lane, offset] of [
      [lanes.owner, before],
      [lanes.observer, observerBefore],
    ]) {
      const raw = lane.bubbles[offset],
        event = api.readOriginalFloatingSpeechEnvelope(raw)
      assert.deepEqual(
        [event.version, event.sessionId, event.revision, event.scriptEpoch, event.mapEpoch, event.mapId],
        [api.PROTOCOL_VERSION, state.sessionId, view().revision, view().scriptEpoch, view().mapEpoch, MAP],
      )
      assert.equal(event.lines.length, 1)
      const line = event.lines[0]
      assert.deepEqual(
        [line.sequence, line.style, line.durationSeconds, line.speechId, line.actor.id],
        [sequence, 0, -1, -1, LUKAN],
      )
      assert.equal(line.text, gender.value === 1 ? row.text : row.femaleText)
      const eventAt = lane.delivery.findIndex((r: any) => r.kind === 'bubble' && r.value === raw),
        prior = lane.delivery
          .slice(0, eventAt)
          .reverse()
          .find((r: any) => r.kind === 'snapshot' && r.value.revision === event.revision)
      assert.equal(
        eventAt >= 0 && Boolean(prior),
        true,
        'the same revision snapshot precedes the dedicated bubble event',
      )
      const current = api.readOriginalFloatingSpeechState(prior.value.originalFloatingSpeech)
      assert.equal(current.sessionId, event.sessionId)
      assert.deepEqual(current.actors, [line.actor])
      // Use the actual production client decoder over this genuine socket pair.
      // Its ordinary public-roster join must admit the real Source NPC as well.
      const transportErrors: Error[] = [],
        received: any[] = [],
        mirror = new api.AuthorityClient(
          { protocolVersion: api.PROTOCOL_VERSION },
          {
            onSnapshot() {},
            onError: (error: Error) => transportErrors.push(error),
            onOriginalFloatingSpeech: (batch: any, time: number) => received.push({ batch, time }),
            presentationNow: () => 1234,
          },
        )
      try {
        mirror.receiveSnapshot(prior.value)
        mirror.receiveOriginalFloatingSpeech(raw)
        assert.deepEqual(
          transportErrors.map(error => error.message),
          [],
        )
        assert.equal(received.length, 1)
        assert.equal(received[0].time, 1234)
        assert.equal(received[0].batch.lines[0].actor.id, LUKAN)
      } finally {
        mirror.close()
      }
    }
    assert.deepEqual(
      [lanes.owner.presentations.length, lanes.observer.presentations.length],
      hud,
      'Float400 never uses the HUD presentation channel',
    )
    assert.equal(
      JSON.stringify(server.originalSocial.snapshot()),
      originalSocial,
      'SkipDefault Float invokes no reaction begin/close',
    )
    assert.equal(
      [...server.world.entityManager.entities.values()].find((r: any) => r.sourcePath === LUKAN).visual.classes.current
        .rawId,
      word,
    )
  }
  mark('first-bootstrap')
  let lanes = await start()
  assert.equal(gold(await inventory(lanes.owner)), 400)
  assert.equal(server.ownership.itemView(KEY).parent, LUKAN)
  mark('greeting-and-owner-scope')
  await bad(lanes.observer, 'talk', { targetId: LUKAN }, 'FORBIDDEN')
  let opened = await command(lanes.owner, 'talk', { targetId: LUKAN }),
    page = await next(lanes.owner, opened, 2)
  assert.equal(page.result.nodeId, '16')
  const staleFields = replyFields(opened.result, 2, opened.revision)
  await bad(lanes.owner, 'reply', staleFields, 'STALE_REVISION')
  await bad(lanes.owner, 'reply', { ...staleFields, expectedRevision: view().revision }, 'CONVERSATION_EXPIRED')
  await bad(lanes.observer, 'reply', replyFields(page.result, 21, view().revision), 'FORBIDDEN')
  const closed = await next(lanes.owner, page, 21)
  assert.equal(closed.result.closed, true)
  mark('unskilled-native-refusal')
  opened = await command(lanes.owner, 'talk', { targetId: LUKAN })
  page = await next(lanes.owner, opened, 3)
  page = await next(lanes.owner, page, 28)
  page = await next(lanes.owner, page, 91)
  assert.equal(page.result.nodeId, '144')
  assert.equal((await next(lanes.owner, page, 149)).result.closed, true)
  assert.equal(gold(await inventory(lanes.owner)), 400)
  assert.equal(server.progression.state.experiencePoints, 0)
  mark('natural-persuasion-route')
  const purchase = await command(lanes.owner, 'buy-skill', {
      skillId: 'persuasion',
      expectedRevision: view().revision,
    }),
    skill = purchase.result.character.skills.rows.find((row: any) => row.id === 'persuasion')
  assert.deepEqual([skill.points, skill.value, purchase.result.character.unspentPoints], [1, 4, 4])
  opened = await command(lanes.owner, 'talk', { targetId: LUKAN })
  page = await next(lanes.owner, opened, 3)
  page = await next(lanes.owner, page, 28)
  for (const id of [90, 152, 157, 164, 171, 176, 181, 189, 193, 200, 206, 212, 217, 223])
    page = await next(lanes.owner, page, id)
  assert.equal(page.result.nodeId, '228')
  await rewards(lanes.owner)
  mark('real-scr74-refusal')
  const beforeFailure = state(),
    failed = await bad(lanes.owner, 'reply', replyFields(page.result, 229, view().revision), 'ORIGINAL_DIALOGUE_FAULT')
  assert.equal(typeof failed.message, 'string')
  assert.equal(
    failed.message.includes('RunTo'),
    true,
    'actual attached SCR continuation must reach unavailable queued movement',
  )
  assert.deepEqual(
    state(),
    beforeFailure,
    'failed reply229 rolls back only this reply, including standpoints/local counters/reaction close/RNG; prior reward commits remain',
  )
  await rewards(lanes.owner)
  const closedAfterFault = await command(lanes.owner, 'close-conversation', {
    targetId: LUKAN,
    conversationId: page.result.conversationId,
  })
  assert.equal(closedAfterFault.result.closed, true)
  mark('natural-float400')
  await naturalFloat(lanes, 1)
  // Public option IDs join the exact compiled Source rows; expanded display
  // text may differ from native macros such as E:. All prose remains private.
  for (let index = 0; index < 4; index++) await immediate()
  for (const snapshot of [...lanes.owner.snapshots, ...lanes.observer.snapshots]) {
    const text = JSON.stringify(snapshot)
    assert.equal(text.includes('"conversationId"'), false)
    assert.equal(text.includes('"optionId"'), false)
    for (const row of [opened.result, page.result]) {
      assert.equal(text.includes(JSON.stringify(row.text)), false)
      for (const offered of row.options) assert.equal(text.includes(JSON.stringify(offered.text)), false)
    }
  }
  assert.deepEqual(lanes.observer.invalidations, [])
  mark('same-server-persistence')
  await command(lanes.owner, 'pause')
  assert.equal(view().pause.paused, true)
  await command(lanes.owner, 'save')
  const saved = await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
    savedHash = hash(saved)
  const priorSession = view().originalFloatingSpeech.sessionId,
    priorEvents = [lanes.owner.bubbles.length, lanes.observer.bubbles.length]
  await command(lanes.owner, 'load')
  await rewards(lanes.owner)
  assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), savedHash)
  assert.notEqual(view().originalFloatingSpeech.sessionId, priorSession)
  assert.deepEqual(view().originalFloatingSpeech.actors, [])
  assert.deepEqual(
    [lanes.owner.bubbles.length, lanes.observer.bubbles.length],
    priorEvents,
    'load does not replay ephemeral speech',
  )
  mark('same-server-float400')
  await naturalFloat(lanes, 1)
  mark('fresh-server-persistence')
  await stop()
  lanes = await start()
  assert.equal(gold(await inventory(lanes.owner)), 400)
  assert.equal(server.ownership.itemView(KEY).parent, LUKAN)
  await command(lanes.owner, 'pause')
  await command(lanes.owner, 'load')
  await rewards(lanes.owner)
  assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), savedHash)
  assert.equal(server.npcRunQueue, null)
  healthy()
  assert.deepEqual(
    [lanes.owner.bubbles.length, lanes.observer.bubbles.length],
    [0, 0],
    'fresh load has no presentation replay',
  )
  mark('fresh-server-float400')
  await naturalFloat(lanes, 1)
})
export type {}
