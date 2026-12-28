// SPDX-License-Identifier: GPL-3.0-or-later
// Optional actual source world. This proves the CP purchase and its use by the
// original DLG condition evaluator. Separate trusted-host calls exercise native
// reward/gift services in this actual world, without claiming the retail route.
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
  stage = path.join(root, 'local-data/workshops/source-character-skills-attempt1'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_CHARACTER_SKILLS === '1',
  MAP = 'Arcanum1-024-fixed',
  SOGG = MAP + '/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json',
  KEY = MAP + '/Sector/1315/1407/Key/A1EECF78-09B5-11D4-8F1D-00E02920220C.json',
  dialogue = path.join(
    root,
    'local-data/research/original-key-gifts-2026-10-17/key-lifecycle-attempt2/route-source/dlg/01041Lukan.dlg',
  )
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any, report: any, lukan: any
async function bounded(file: string, maximum: number): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const read = await handle.read(bytes, count, bytes.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    assert.equal(count, before.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_CHARACTER_SKILLS === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024)
  assert.equal(bytes.length, 5726956)
  assert.equal(hash(bytes), 'e4b47b5921de0e8f673f73590d444ccaad2321d375bf45c0d51588a1060f7791')
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.files.length, report.baseFiles],
    ['openarcanum-source-character-skills-staging', 1, true, dataPath, 27141, 27140],
  )
  assert.deepEqual(report.changedExistingFiles, [])
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {parseOriginalDialogue} from './@openarcanum/asset-converter/lib/src/scripts/OriginalDialogue.cts'",
          "export {compileOriginalDialogue} from './@openarcanum/agate/src/server/dialogue/OriginalDialogueSyntax'",
          "export {evaluateOriginalDialogueConditions} from './@openarcanum/agate/src/server/dialogue/OriginalDialogueRuntime'",
          "export {MAX_CHECKPOINT_BYTES} from './@openarcanum/agate/src/server/authority/CheckpointStore'",
          "export {originalSocialActor,originalSocialIntCell} from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
          "export {default as ScriptEngine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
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
  const dlg = await bounded(dialogue, 65536)
  assert.equal(dlg.length, 34290)
  assert.equal(hash(dlg), 'f831bc7777274fd0c17a93af9caa6961788e1be64959303df5c40b9b17845875')
  lukan = api.compileOriginalDialogue(
    api.parseOriginalDialogue(dlg, {
      sourceEntry: 'dlg/01041Lukan.dlg',
      sourceProfile: 'original-retail-source',
      expectedSha256: hash(dlg),
    }),
  )
  assert.equal(lukan.records.length, 280)
})
async function census(): Promise<void> {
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
  const wanted = report.files.map((row: any) => row.path).sort()
  files.sort()
  assert.equal(files.length, wanted.length)
  for (let index = 0; index < files.length; index++) assert.equal(files[index], wanted[index])
  for (const row of report.files) {
    const bytes = await bounded(path.join(dataPath, row.path), 40 * 1024 * 1024)
    assert.equal(bytes.length, row.bytes, row.path)
    assert.equal(hash(bytes), row.sha256, row.path)
  }
  for (const row of report.protectedPublicSaves) {
    const bytes = await bounded(path.join(root, row.path), 32 * 1024 * 1024)
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('source idle skill purchases, original PS gates and trusted-host native rewards and fixed Key persist on fresh servers', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-character-skills-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    sockets: import('socket.io-client').Socket[] = [],
    consoleError = console.error
  let server: any = null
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
    } finally {
      console.error = consoleError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const view = () => server.getSnapshot()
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
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      const invalidations: any[] = []
      socket.on('authority:inventory-invalidated', event => invalidations.push(event))
      let id = joined.nextCommandId ?? 1
      return {
        invalidations,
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
  const skill = async (lane: any) =>
    lane.command('buy-skill', { skillId: 'persuasion', expectedRevision: view().revision })
  const character = async (lane: any) => {
    const ack = await lane.command('character')
    assert.equal(ack.ok, true, ack.message)
    return ack.result
  }
  const rank = (value: any) => value.skills.rows.find((row: any) => row.id === 'persuasion')
  const facts = () => {
    let result: any
    const prepared = server.scripts.engine.prepareDraft((draft: any) => {
      const social = server.originalSocial.draft(server.player, draft)
      result = social.facts(SOGG, 0)
      for (const participant of social.prepare()) draft.enlist(participant)
    })
    prepared.rollback()
    return result
  }
  const gates = (expected: number) => {
    const current = facts()
    assert.equal(current.skillLevels[11], expected)
    for (const [id, allowed] of [
      [90, expected >= 4],
      [101, expected >= 4],
      [91, expected <= 3],
      [102, expected <= 3],
    ]) {
      const row = lukan.records.find((value: any) => value.id === id)
      assert.equal(row.kind, 'pc')
      assert.equal(
        api.evaluateOriginalDialogueConditions(row.conditions, current),
        allowed,
        'original Lukan condition row ' + id,
      )
    }
    const source = api.originalSocialActor(server.originalSocial.options.catalog, '16086.json')
    assert.deepEqual(api.originalSocialIntCell(source, 'CRITTER_BASIC_SKILL_IDX', 11), { kind: 'value', value: 0 })
    assert.equal(server.originalCampaign.player('0').skills[11] & 0x3f, expected / 4)
  }
  let lanes = await start()
  const initial = await character(lanes.owner)
  assert.deepEqual([rank(initial).points, rank(initial).value, initial.unspentPoints], [0, 0, 5])
  gates(0)
  assert.equal((await skill(lanes.observer)).code, 'FORBIDDEN')
  assert.equal((await lanes.owner.command('pause')).ok, true)
  assert.equal((await skill(lanes.owner)).code, 'PAUSED')
  assert.equal((await lanes.owner.command('resume')).ok, true)
  const from = view().actors.find((row: any) => row.id === '0').location,
    target = [
      [from[0], from[1] - 1],
      [from[0] - 1, from[1]],
      [from[0] + 1, from[1]],
    ].find(point => !server.map.isTileBlocked(point[0], point[1]))
  assert.equal(!!target, true)
  const movement = await lanes.owner.command('move', { target, runRequested: false })
  assert.equal(movement.ok, true, movement.message)
  assert.equal((await skill(lanes.owner)).code, 'BUSY')
  for (let count = 0; server.movement && count < 40; count++)
    server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
  assert.equal(server.movement, null)
  const bought = await skill(lanes.owner)
  assert.equal(bought.ok, true, bought.message)
  assert.deepEqual(
    [rank(bought.result.character).points, rank(bought.result.character).value, bought.result.character.unspentPoints],
    [1, 4, 4],
  )
  gates(4)
  assert.deepEqual(server.lastCommand.result, { kind: 'buy-skill' })
  const second = await skill(lanes.owner)
  assert.equal(second.code, 'SKILL_STAT_LIMIT')
  assert.deepEqual([rank(await character(lanes.owner)).points, server.progression.state.unspentPoints], [1, 4])
  const inventory = async () => {
    const ack = await lanes.owner.command('inventory')
    assert.equal(ack.ok, true, ack.message)
    return ack.result.items
  }
  const gold = (rows: any[]) => rows.filter(row => row.type === 'Gold').reduce((sum, row) => sum + row.quantity, 0)
  assert.equal(gold(await inventory()), 400)
  const initialKey = server.ownership.itemView(KEY)
  assert.equal(initialKey.parent, LUKAN)
  assert.equal(initialKey.entity.base.nameIndex, 4402)
  const diagnostic = {
    dialogueId: 1041,
    sourceEntry: 'owned/source-service-acceptance.dlg',
    sourceProfile: 'owned-source-service-acceptance',
    sourceSha256: '0'.repeat(64),
    recordId: 1,
    source: { offset: 0, line: 1, column: 1 },
    fieldIndex: 6,
    fieldOffset: 0,
  }
  const pendingRewards = server.scripts.engine.prepareDraft((draft: any) => {
    const social = server.originalSocial.draft(server.player, draft)
    social.effect(SOGG, { kind: 'adjust-party-money', amount: 200, diagnostic })
    social.effect(SOGG, { kind: 'award-experience', experienceId: 1, diagnostic })
    social.effect(SOGG, { kind: 'grant-fate-point', diagnostic })
    assert.equal(
      server.scripts.engine.host.stats.read('0', 20, draft),
      1,
      'later source stat20 reads the pending Fate bank',
    )
    server.dialogueItemGifts.transfer(
      LUKAN,
      { nameId: 4402, direction: 'npc-and-substitute-to-pc' },
      draft,
      {
        directFollowers: (id: string) => social.activeFollowers(id),
        leaderId: (id: string) => social.leaderId(id),
        pcLeaderId: (id: string) => social.pcLeaderId(id),
        substituteInventory: () => {
          assert.fail('selected native Key requires no substitute')
        },
      },
      { scriptId: 'arcanum:1041', attachmentPoint: 9, attacheeId: LUKAN, triggererId: '0', playerId: '0' },
    )
    for (const participant of social.prepare()) draft.enlist(participant)
  })
  assert.equal(server.gold.amount('16086.json'), 400)
  assert.equal(server.ownership.itemView(KEY).parent, LUKAN)
  pendingRewards.commit()
  pendingRewards.flushEffects()
  assert.deepEqual(pendingRewards.publicationErrors, [])
  server.publish()
  const rewardRevision = view().revision
  for (
    let count = 0;
    count < 200 && !lanes.owner.invalidations.some((event: any) => event.revision === rewardRevision);
    count++
  )
    await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(
    lanes.owner.invalidations.some((event: any) => event.revision === rewardRevision),
    true,
  )
  assert.deepEqual(lanes.observer.invalidations, [], 'private reward invalidation never reaches observers')
  for (const event of lanes.owner.invalidations)
    assert.deepEqual(Object.keys(event).sort(), ['epoch', 'revision', 'version'])
  assert.equal(gold(await inventory()), 600)
  assert.equal(
    (await inventory()).some((row: any) => row.id === KEY && row.type === 'Key'),
    true,
  )
  assert.deepEqual(
    [
      server.progression.state.experiencePoints,
      server.progression.state.fatePoints,
      server.player.critter.stats.fatePoints,
    ],
    [800, 1, 0],
  )
  const foreign = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-foreign-fate-read', resolve: () => undefined },
    host: {
      getObject: (id: string) => (id === '0' ? { id, type: 'Pc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
  })
  try {
    assert.throws(
      () => foreign.prepareDraft((draft: any) => server.scripts.engine.host.stats.read('0', 20, draft)),
      /active draft/,
    )
  } finally {
    foreign.dispose()
  }
  server.progression.state.fatePoints = 2
  try {
    assert.throws(() => server.originalSocial.readReviewedFatePoints(), /progression/)
  } finally {
    server.progression.state.fatePoints = 1
  }
  assert.equal(server.originalSocial.readReviewedFatePoints(), 1)
  assert.equal(server.ownership.itemView(KEY).parent, '16086.json')
  gates(4)
  assert.equal((await lanes.owner.command('pause')).ok, true)
  assert.equal((await lanes.owner.command('save')).ok, true)
  const saved = await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES),
    document = JSON.parse(saved.toString('utf8'))
  assert.equal(document.version, 71)
  assert.equal(document.character.fatePoints, 1)
  assert.deepEqual(document.character.skills.points, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0])
  assert.equal((await lanes.owner.command('load')).ok, true)
  gates(4)
  assert.deepEqual(
    [
      server.gold.amount('16086.json'),
      server.progression.state.experiencePoints,
      server.progression.state.fatePoints,
      server.ownership.itemView(KEY).parent,
    ],
    [600, 800, 1, '16086.json'],
  )
  assert.equal((await lanes.owner.command('resume')).ok, true)
  assert.deepEqual([rank(await character(lanes.owner)).points, server.progression.state.unspentPoints], [1, 4])
  await stop()
  lanes = await start()
  gates(0)
  assert.equal((await lanes.owner.command('pause')).ok, true)
  assert.equal((await lanes.owner.command('load')).ok, true)
  gates(4)
  assert.deepEqual(
    [
      server.gold.amount('16086.json'),
      server.progression.state.experiencePoints,
      server.progression.state.fatePoints,
      server.ownership.itemView(KEY).parent,
    ],
    [600, 800, 1, '16086.json'],
  )
  assert.equal((await lanes.owner.command('resume')).ok, true)
  assert.deepEqual([rank(await character(lanes.owner)).points, server.progression.state.unspentPoints], [1, 4])
  assert.equal(hash(await bounded(checkpointPath, api.MAX_CHECKPOINT_BYTES)), hash(saved))
  assert.equal(server.stopped, false)
  assert.deepEqual(errors, [])
})
export type {}
