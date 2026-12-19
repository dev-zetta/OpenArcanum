import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const syncFs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { decodeScriptSlots } = require('../tools/recover-scripts.cts')
const { MAP_ID, SCRIPTED_DOOR_ID, NPC_ID, PATROLLER_ID } = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let Location: typeof import('../dist-types/shared/Location').default
let Scripts: typeof import('../dist-types/server/authority/AuthorityScripts').default
let protocolVersion: typeof import('../src/shared/AuthorityProtocol').AUTHORITY_PROTOCOL_VERSION
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer.ts'; export {default as Location} from './shared/Location.ts'; export {default as Scripts} from './server/authority/AuthorityScripts.ts'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-script-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as unknown as { _nodeModulePaths(directory: string): string[] })._nodeModulePaths(root)
  const execute = compiled as unknown as { _compile(source: string, filename: string): void }
  execute._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  Location = compiled.exports.Location
  Scripts = compiled.exports.Scripts
  protocolVersion = compiled.exports.AUTHORITY_PROTOCOL_VERSION
})
const digest = (value: string | Buffer) => crypto.createHash('sha256').update(value).digest('hex')
const heartbeatSourceId = (mode: string) =>
  NPC_ID.slice(0, NPC_ID.lastIndexOf('/') + 1) + `owned-heartbeat-${mode}.json`
async function fixture(t, fault = false, heartbeatModes: readonly string[] = []) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-scripts-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  // Required heartbeat actors enter through real files and Manager allocation
  // before loadWorld seals membership; no post-capture aliases are invented.
  for (let index = 0; index < heartbeatModes.length; index++) {
    const mode = heartbeatModes[index]!
    assert.match(mode, /^(run|skip|fault|inactive|empty)$/)
    const raw = JSON.parse(await fs.readFile(path.join(directory, NPC_ID), 'utf8'))
    raw.Base.location = [8 + index, 7]
    raw.Npc = { conversationSupported: false }
    await fs.writeFile(path.join(directory, heartbeatSourceId(mode)), JSON.stringify(raw))
  }
  if (fault) {
    const manifestPath = path.join(directory, 'scripts/manifest.json')
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
    const entry = manifest.scripts.find(value => value.id === 'workshop:door')
    const code = `module.exports = {id:'workshop:door',name:'Owned failure witness',realm:'server',entryPoints:{0(ctx){
      ctx.shared.variable(0).value = 99; ctx.game.toggleOff({id:${JSON.stringify(NPC_ID)}},true); ctx.ui.message('must roll back');
      ctx.at(9); ctx.game.actions.getStoryState(ctx.localNumber(0)); return {kind:'run-default'}; }}};`
    await fs.writeFile(path.join(directory, 'scripts', entry.compiled), code)
    entry.sha256 = digest(code)
    await fs.writeFile(manifestPath, JSON.stringify(manifest))
  }
  const server = make({ dataPath: directory, mapId: MAP_ID, checkpointPath: path.join(directory, 'save.json') })
  await server.loadWorld()
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const messages: { room: string; event: string; payload: unknown }[] = []
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, payload: unknown) {
      messages.push({ room: 'socket:owner', event, payload })
    },
  }
  server.io = {
    sockets: { sockets: new Map([['owned-owner', owner]]) },
    close(callback: () => void) {
      callback()
    },
    to(room: string) {
      return {
        emit(event: string, payload: unknown) {
          messages.push({ room, event, payload })
        },
      }
    },
  } as unknown as AuthorityServer['io']
  // No HTTP server is needed for deterministic command/tick tests.
  move(server, [10, 5])
  return {
    server,
    directory,
    messages,
    command(type: string, fields: object = {}) {
      return server.command(owner, {
        version: protocolVersion,
        id: server.lastCommandId + 1,
        actorId: '0',
        type,
        ...fields,
      })
    },
  }
}
function move(server: AuthorityServer, coordinates: [number, number]) {
  const origin = new Location(server.player.base.location.x, server.player.base.location.y),
    target = new Location(coordinates)
  server.map.moveEntity(server.player, origin, target)
  server.player.base.location.set(coordinates)
}

test('attachment recovery preserves all four byte counters and explicit empty slots', () => {
  const value = {
    elementSize: 12,
    entries: [
      { slot: 19, value: 'efcdab89010203044e0b0000' },
      { slot: 1, value: '000000000000000000000000' },
    ],
  }
  assert.deepEqual(decodeScriptSlots(value), {
    19: { scriptId: 'arcanum:2894', flags: 0x89abcdef, counters: [1, 2, 3, 4] },
    1: { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
  })
  assert.throws(() =>
    decodeScriptSlots({ elementSize: 12, entries: [{ slot: 36, value: '000000000000000000000000' }] }),
  )
  assert.throws(() => decodeScriptSlots({ elementSize: 12, entries: [{ slot: 1, value: '0000000000000000ffffffff' }] }))
})
test('physical script slot proofs retain a genuine actor across an unrelated registry generation and its rollback', async t => {
  const f = await fixture(t),
    engine = f.server.scripts!.engine,
    manager = f.server.world.entityManager,
    object = engine.host.getObject(SCRIPTED_DOOR_ID)!,
    proof = engine.host.attachmentSlot!(object, 12)!,
    before = manager.entities
  assert.ok(proof)
  proof.validate()
  const registration = manager.prepareStagedEntities([])
  try {
    registration.preflight()
    registration.apply()
    assert.equal(manager.entities === before, false)
    proof.validate()
    registration.rollback()
    assert.equal(manager.entities === before, true)
    proof.validate()
  } finally {
    registration.rollback()
  }
  f.server.scripts!.dispose()
  assert.throws(() => proof.validate(), /superseded/)
})
test('Examine resolves live slot0, commits veto effects privately, and rolls back a later fault', async t => {
  const f = await fixture(t),
    messages: unknown[] = []
  const source = '// Owned Examine attachment transaction witness\n',
    compiled = `module.exports={apiVersion:1,id:'owned:examine',name:'Owned Examine',realm:'server',entryPoints:{0(ctx){
    const before=ctx.number(ctx.attachment.counter(0));ctx.attachment.counter(0).value=before+1;
    ctx.shared.variable(73).value=ctx.number(ctx.shared.variable(73))+1;
    ctx.ui.message(ctx.triggerer.id+' examines '+ctx.attachee.id);
    if(before===2){ctx.at(27);ctx.game.actions.getStoryState(ctx.localNumber(0));}
    return {kind:before===0?'skip-default':'run-default'};
  }}};`
  await fs.writeFile(path.join(f.directory, 'scripts/examine.ts'), source)
  await fs.writeFile(path.join(f.directory, 'scripts/examine.cjs'), compiled)
  const manifest = path.join(f.directory, 'scripts/examine-manifest.json')
  await fs.writeFile(
    manifest,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: 'owned:examine',
          realm: 'server',
          source: 'examine.ts',
          compiled: 'examine.cjs',
          sourceSha256: digest(source),
          sha256: digest(compiled),
        },
      ],
    }),
  )
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    descriptor: null,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: { [SCRIPTED_DOOR_ID]: { 0: { scriptId: 'owned:examine', flags: 0, counters: [0, 0, 0, 0] } } },
    },
    effects(effect) {
      messages.push(effect)
    },
  })
  t.after(() => scripts.dispose())
  assert.equal(scripts.prepareExamine(NPC_ID, '0'), null, 'empty Examine slot permits caller default')
  const first = scripts.prepareExamine(SCRIPTED_DOOR_ID, '0')!
  assert.equal(first.runDefault, false)
  assert.equal(messages.length, 0)
  first.commit()
  first.flushEffects()
  assert.equal(scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 1)
  assert.equal(messages.length, 1)
  assert.match(JSON.stringify(messages[0]), /0 examines/)
  const second = scripts.prepareExamine(SCRIPTED_DOOR_ID, '0')!
  assert.equal(second.runDefault, true)
  second.commit()
  second.flushEffects()
  assert.equal(scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 2)
  const before = scripts.snapshot()
  assert.throws(() => scripts.prepareExamine(SCRIPTED_DOOR_ID, '0'), /getStoryState/)
  assert.deepEqual(scripts.snapshot(), before)
  assert.equal(messages.length, 2)
  assert.throws(() => scripts.prepareExamine(SCRIPTED_DOOR_ID, NPC_ID), /unavailable/)
  scripts.dispose()
  assert.throws(() => scripts.prepareExamine(SCRIPTED_DOOR_ID, '0'), /unavailable/)
})
test('owned original-style Use commits veto state privately, runs idle timers, and allows the second default action', async t => {
  const f = await fixture(t),
    door = f.server.doors.states.get(SCRIPTED_DOOR_ID)!,
    guide = [...f.server.map.entityManager.entities.values()].find(entity => entity.sourcePath === NPC_ID)!
  const first = await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  assert.equal(first.ok, true)
  assert.ok('result' in first && 'defaultAction' in first.result)
  assert.equal(first.result.defaultAction, 'skip')
  assert.equal(door.open, false)
  assert.equal(guide.scriptOff, true)
  const snapshots = f.messages.filter(row => row.event === 'authority:snapshot')
  assert.ok(snapshots.length > 0)
  assert.ok(
    snapshots.every(row => row.room === 'socket:owner'),
    'world snapshots use the stable joined socket',
  )
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#1`)!.counters[0], 1)
  const notices = f.messages.filter(row => row.event === 'authority:presentation')
  assert.equal(notices.length, 1)
  assert.equal(notices[0].room, 'authority:owner')
  assert.match((notices[0].payload as { text: string }).text, /refuses/)
  assert.equal(JSON.stringify(f.server.getSnapshot()).includes('workshop:0'), false)
  assert.equal(f.server.movement, null)
  const now = f.server.scriptTickAt
  for (let step = 1; step <= 4; step++) f.server.advanceSimulation(now + step * 250)
  assert.equal(f.messages.filter(row => row.event === 'authority:presentation').length, 2)
  const second = await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  assert.equal(second.ok, true)
  assert.equal(door.open, true)
  assert.equal(guide.scriptOff, false)
})
test('a named unsupported operation rolls back script globals, Off, messages and the door default', async t => {
  const f = await fixture(t, true),
    before = f.server.scripts.snapshot()
  const result = await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  assert.equal(result.ok, false)
  assert.ok('code' in result && 'message' in result)
  assert.equal(result.code, 'SCRIPT_FAULT')
  assert.match(result.message, /getStoryState/)
  assert.deepEqual(f.server.scripts.snapshot(), before)
  assert.equal(f.server.doors.states.get(SCRIPTED_DOOR_ID)!.open, false)
  assert.equal(
    f.messages.some(row => row.event === 'authority:presentation'),
    false,
  )
})
test('checkpoints atomically retain script data, timers, Off and counters; restoration starts a new presentation epoch', async t => {
  const f = await fixture(t)
  await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  const saved = f.server.createCheckpoint(),
    epoch = f.server.scriptEpoch
  assert.equal(saved.version, 91)
  assert.equal(saved.scripts.engine.scheduled.length, 1)
  await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  f.server.applyCheckpoint(f.server.validateCheckpoint(saved))
  assert.equal(f.server.scriptEpoch, epoch + 1)
  assert.equal(f.server.scriptSequence, 0)
  assert.deepEqual(f.server.scripts.snapshot(), saved.scripts)
  assert.equal(f.server.getSnapshot()!.scriptObjects.find(row => row.id === NPC_ID)!.off, true)
  assert.equal(f.server.doors.states.get(SCRIPTED_DOOR_ID)!.open, false)
  const invalid = structuredClone(saved)
  invalid.scripts.engine.off[NPC_ID] = 'false' as unknown as boolean
  assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
  const wrongType = structuredClone(saved)
  wrongType.scripts.engine.off[SCRIPTED_DOOR_ID] = false
  assert.throws(() => f.server.validateCheckpoint(wrongType), { code: 'CHECKPOINT_INVALID' })
  assert.deepEqual(f.server.scripts.snapshot(), saved.scripts)
})
test('idle script time freezes during pause and checkpoint IO without catching up afterward', async t => {
  const f = await fixture(t)
  await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  await f.command('pause')
  const clock = f.server.scripts.snapshot().engine.clockMs,
    now = f.server.scriptTickAt
  f.server.advanceSimulation(now + 10000)
  assert.equal(f.server.scripts.snapshot().engine.clockMs, clock)
  await f.command('resume')
  f.server.checkpointBusy = true
  f.server.advanceSimulation(now + 11000)
  assert.equal(f.server.scripts.snapshot().engine.clockMs, clock)
  f.server.checkpointBusy = false
  f.server.advanceSimulation(now + 11050)
  assert.equal(f.server.scripts.snapshot().engine.clockMs, clock + 400)
})
const retail = path.join(root, 'local-data/scripts/arcanum/dist/manifest.json')
test('local original Bates heartbeat disables guards once, removes only heartbeat and survives restore', {
  skip: !syncFs.existsSync(retail),
}, async t => {
  const server = make({ dataPath: path.join(root, 'local-data'), initialScriptFlags: { arcanum: { 2676: 1 } } })
  await server.loadWorld()
  t.after(() => server.stop())
  const guardId = 'Bates Mansion Lev 2/Sector/1/1/Npc/83A4A3DE-E89C-4A33-9109-0D83E510A4CF.json'
  const guard = [...server.map.entityManager.entities.values()].find(entity => entity.sourcePath === guardId)!
  const dialog = server.scripts.engine.binding(`${guardId}#9`)
  for (let n = 0; n < 8; n++) server.advanceSimulation(server.scriptTickAt + 250)
  assert.equal(guard.scriptOff, true)
  assert.equal(server.scripts.engine.binding(`${guardId}#19`)!.scriptId, '')
  assert.deepEqual(server.scripts.engine.binding(`${guardId}#9`), dialog)
  const saved = server.createCheckpoint()
  server.applyCheckpoint(server.validateCheckpoint(saved))
  for (let n = 0; n < 8; n++) server.advanceSimulation(server.scriptTickAt + 250)
  assert.equal(guard.scriptOff, true)
})

test('a default action failure after script commit rolls back counters, custom data, Off and effects', async t => {
  const f = await fixture(t)
  await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  const before = f.server.scripts.snapshot(),
    messageCount = f.messages.filter(row => row.event === 'authority:presentation').length
  const original = f.server.doors.prepareApply.bind(f.server.doors)
  f.server.doors.prepareApply = (pending, actor) => {
    const prepared = original(pending, actor)
    if (prepared.code !== undefined) return prepared
    return {
      ...prepared,
      transaction: {
        apply() {
          prepared.transaction.apply()
          throw new Error('default failed after partial application')
        },
        rollback() {
          prepared.transaction.rollback()
        },
      },
    }
  }
  const result = await f.command('use', { targetId: SCRIPTED_DOOR_ID })
  assert.equal(result.ok, false)
  assert.ok('code' in result)
  assert.equal(result.code, 'SCRIPT_FAULT')
  assert.deepEqual(f.server.scripts.snapshot(), before)
  assert.equal(f.server.doors.states.get(SCRIPTED_DOOR_ID)!.open, false)
  assert.equal(f.messages.filter(row => row.event === 'authority:presentation').length, messageCount)
})

test('later heartbeat faults preserve publication of earlier committed Off changes and expose one diagnostic', async t => {
  const f = await fixture(t)
  const guide = [...f.server.map.entityManager.entities.values()].find(entity => entity.sourcePath === NPC_ID)!
  const secondId = PATROLLER_ID,
    second = [...f.server.map.entityManager.entities.values()].find(entity => entity.sourcePath === secondId)
  assert.equal(
    !!second && second !== guide && second.base.type === 'Npc',
    true,
    'second heartbeat uses the real loaded patroller',
  )
  const entries = []
  for (const [id, code] of [
    ['test:good', "ctx.game.toggleOff(ctx.attachee,true); return {kind:'skip-default'}"],
    ['test:bad', 'ctx.at(12); ctx.game.actions.getStoryState(ctx.localNumber(0))'],
  ]) {
    const stem = id.split(':')[1],
      source = `// owned ${id} fixture`,
      compiled = `module.exports={id:${JSON.stringify(id)},name:'owned',realm:'server',entryPoints:{0(ctx){${code}}}}`
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.ts`), source)
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.cjs`), compiled)
    entries.push({
      id,
      realm: 'server',
      source: `${stem}.ts`,
      compiled: `${stem}.cjs`,
      sourceSha256: digest(source),
      sha256: digest(compiled),
    })
  }
  const manifest = path.join(f.directory, 'scripts', 'heartbeat-manifest.json')
  await fs.writeFile(manifest, JSON.stringify({ apiVersion: 1, scripts: entries }))
  const binding = scriptId => ({ 19: { scriptId, flags: 0, counters: [0, 0, 0, 0] } })
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: { [NPC_ID]: binding('test:good'), [secondId]: binding('test:bad') },
    },
    descriptor: {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/heartbeat-manifest.json',
      heartbeatScripts: ['test:good', 'test:bad'],
    },
    effects() {},
  })
  const due = scripts.snapshot()
  due.heartbeats.forEach(row => {
    row.remainingMs = 0
  })
  scripts.restore(scripts.prepareRestore(due))
  const diagnostics: unknown[][] = []
  const previous = console.error
  console.error = (...args: unknown[]) => {
    diagnostics.push(args)
  }
  try {
    assert.equal(scripts.tick(0, f.server.player), true)
    assert.equal(guide.scriptOff, true)
    assert.equal(scripts.fault?.code, 'UNSUPPORTED_OPERATION')
    assert.match(scripts.fault!.message, /test:bad:12 getStoryState/)
    assert.equal(scripts.tick(250, f.server.player), false)
    assert.equal(diagnostics.length, 1)
    assert.doesNotThrow(
      () => scripts.prepareRestore(scripts.snapshot()),
      'a halted scheduler still produces a valid checkpoint',
    )
  } finally {
    console.error = previous
    scripts.dispose()
  }
})

test('reviewed heartbeat outcomes gate AI, survive restore, allow removed slots and fail closed on faults', async t => {
  const modes = ['run', 'skip', 'fault', 'inactive', 'empty'],
    f = await fixture(t, false, modes)
  for (const mode of modes) {
    const id = heartbeatSourceId(mode),
      entity = [...f.server.map.entityManager.entities.values()].find(value => value.sourcePath === id)
    assert.equal(!!entity && entity.base.type === 'Npc', true, 'heartbeat mode uses a real loaded NPC')
  }
  const entries = []
  for (const [id, code] of [
    ['owned:run', "return {kind:'run-default'}"],
    [
      'owned:skip',
      "const counter=ctx.attachment.counter(0); counter.value++; if(counter.value>=2)ctx.attachment.remove(); return {kind:'skip-default'}",
    ],
    ['owned:fault', "ctx.at(8);ctx.game.actions.getStoryState(ctx.localNumber(0)); return {kind:'run-default'}"],
    ['owned:inactive', "return {kind:'run-default'}"],
  ]) {
    const stem = id.split(':')[1],
      source = `// owned heartbeat ${id}`,
      compiled = `module.exports={id:${JSON.stringify(id)},name:'Owned heartbeat gate',realm:'server',entryPoints:{0(ctx){${code}}}}`
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.ts`), source)
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.cjs`), compiled)
    entries.push({
      id,
      realm: 'server',
      source: `${stem}.ts`,
      compiled: `${stem}.cjs`,
      sourceSha256: digest(source),
      sha256: digest(compiled),
    })
  }
  const manifest = path.join(f.directory, 'scripts', 'owned-gate-manifest.json')
  await fs.writeFile(manifest, JSON.stringify({ apiVersion: 1, scripts: entries }))
  const binding = scriptId => ({ 19: { scriptId, flags: 0, counters: [0, 0, 0, 0] } })
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: Object.fromEntries(
        modes.map(mode => [heartbeatSourceId(mode), binding(mode === 'empty' ? null : `owned:${mode}`)]),
      ),
    },
    descriptor: {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/owned-gate-manifest.json',
      heartbeatScripts: ['owned:run', 'owned:skip', 'owned:fault'],
    },
    effects() {},
  })
  t.after(() => scripts.dispose())
  for (const mode of ['run', 'skip', 'fault', 'inactive'])
    assert.equal(scripts.canRunAi(heartbeatSourceId(mode)), false)
  assert.equal(scripts.canRunAi(heartbeatSourceId('empty')), true)
  assert.equal(scripts.canRunAi('unattached-object'), true)
  const due = scripts.snapshot()
  assert.equal(due.version, 2)
  for (const row of due.heartbeats) row.remainingMs = row.objectId === heartbeatSourceId('fault') ? 10000 : 0
  scripts.restore(scripts.prepareRestore(due))
  scripts.tick(0, f.server.player)
  assert.equal(scripts.canRunAi(heartbeatSourceId('run')), true)
  assert.equal(scripts.canRunAi(heartbeatSourceId('skip')), false)
  assert.equal(scripts.canRunAi(heartbeatSourceId('inactive')), false)
  const saved = scripts.snapshot()
  assert.equal(saved.aiPermissions[heartbeatSourceId('run')].allowed, true)
  assert.equal(saved.aiPermissions[heartbeatSourceId('skip')].allowed, false)
  const missing = structuredClone(saved)
  delete missing.aiPermissions[heartbeatSourceId('run')]
  assert.throws(() => scripts.prepareRestore(missing), /scheduler checkpoint/)
  const malformed = structuredClone(saved)
  malformed.aiPermissions[heartbeatSourceId('skip')].allowed = 'true' as unknown as boolean
  assert.throws(() => scripts.prepareRestore(malformed), /scheduler checkpoint/)
  const removing = structuredClone(saved)
  removing.heartbeats.find(row => row.objectId === heartbeatSourceId('skip')).remainingMs = 0
  scripts.restore(scripts.prepareRestore(removing))
  scripts.tick(0, f.server.player)
  assert.equal(scripts.engine.binding(heartbeatSourceId('skip') + '#19').scriptId, '')
  assert.equal(scripts.canRunAi(heartbeatSourceId('skip')), true)
  scripts.restore(scripts.prepareRestore(saved))
  assert.equal(scripts.canRunAi(heartbeatSourceId('skip')), false)
  const fault = structuredClone(saved)
  for (const row of fault.heartbeats) row.remainingMs = row.objectId === heartbeatSourceId('fault') ? 0 : 10000
  scripts.restore(scripts.prepareRestore(fault))
  const errors: unknown[][] = [],
    prior = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args)
  }
  try {
    scripts.tick(0, f.server.player)
    scripts.tick(250, f.server.player)
  } finally {
    console.error = prior
  }
  assert.equal(errors.length, 1)
  assert.equal(scripts.fault.code, 'UNSUPPORTED_OPERATION')
  for (const mode of modes) assert.equal(scripts.canRunAi(heartbeatSourceId(mode)), false)
  assert.equal(scripts.canRunAi('unattached-object'), false)
})

test('shared-only heartbeat and equal-count delayed script mutations invalidate views while clock-only ticks do not', async t => {
  const f = await fixture(t)
  const scriptId = 'owned:persistent-change',
    source = '// Owned shared-state scheduler regression'
  const compiled = `module.exports={id:${JSON.stringify(scriptId)},name:'Owned persistent mutation',realm:'server',entryPoints:{
    0(ctx){ctx.shared.variable(0).value++;return {kind:'run-default'}},
    10(ctx){ctx.shared.variable(1).value++;ctx.game.schedule(${JSON.stringify(scriptId)},8,10,{attacheeId:ctx.attachee.id});return {kind:'run-default'}},
    20(ctx){ctx.game.schedule(${JSON.stringify(scriptId)},8,10,{attacheeId:ctx.attachee.id});return {kind:'run-default'}}}}`
  await fs.writeFile(path.join(f.directory, 'scripts', 'persistent-change.ts'), source)
  await fs.writeFile(path.join(f.directory, 'scripts', 'persistent-change.cjs'), compiled)
  const manifest = path.join(f.directory, 'scripts', 'persistent-manifest.json')
  await fs.writeFile(
    manifest,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: scriptId,
          realm: 'server',
          source: 'persistent-change.ts',
          compiled: 'persistent-change.cjs',
          sourceSha256: digest(source),
          sha256: digest(compiled),
        },
      ],
    }),
  )
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: {
        [NPC_ID]: {
          19: { scriptId, flags: 0, counters: [0, 0, 0, 0] },
        },
      },
    },
    descriptor: {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/persistent-manifest.json',
      heartbeatScripts: [scriptId],
    },
    effects() {},
  })
  const bootstrap = scripts.engine.prepare({ scriptId, entryLine: 20, attacheeId: NPC_ID, playerId: '0' })
  bootstrap.commit()
  const due = scripts.snapshot()
  due.heartbeats[0].remainingMs = 0
  scripts.restore(scripts.prepareRestore(due))
  f.server.scripts.dispose()
  f.server.scripts = scripts
  const initialFloor = f.server.mutationRevision
  f.server.advanceSimulation(f.server.scriptTickAt + 1)
  assert.equal(scripts.snapshot().engine.shared.variables['owned:0'], 1)
  assert.ok(f.server.mutationRevision > initialFloor)
  assert.deepEqual(scripts.publicObjects(), [])
  assert.equal(
    f.messages.some(row => row.event === 'authority:presentation'),
    false,
  )
  const heartbeatFloor = f.server.mutationRevision,
    clock = scripts.clockMs
  f.server.advanceSimulation(f.server.scriptTickAt + 1)
  assert.equal(scripts.clockMs, clock + 8)
  assert.equal(f.server.mutationRevision, heartbeatFloor)
  const timerOnly = scripts.snapshot()
  timerOnly.heartbeats[0].remainingMs = 10000
  scripts.restore(scripts.prepareRestore(timerOnly))
  const view = await f.command('character'),
    pendingCount = scripts.snapshot().engine.scheduled.length
  for (let index = 0; index < 4; index++) f.server.advanceSimulation(f.server.scriptTickAt + 250)
  assert.equal(scripts.snapshot().engine.shared.variables['owned:0'], 1, 'heartbeat is not due again')
  assert.equal(scripts.snapshot().engine.shared.variables['owned:1'], 1)
  assert.equal(
    scripts.snapshot().engine.scheduled.length,
    pendingCount,
    'the delayed call replaces itself without changing queue length',
  )
  assert.ok(f.server.mutationRevision > heartbeatFloor)
  const stale = await f.command('buy-attribute', { statId: 'strength', expectedRevision: view.revision })
  assert.equal(stale.ok, false)
  assert.ok('code' in stale)
  assert.equal(stale.code, 'STALE_REVISION')
})

test('heartbeat replacement cannot inherit another script permission and unreviewed code never runs automatically', async t => {
  const f = await fixture(t),
    entries = []
  for (const [id, code] of [
    [
      'owned:original-hb',
      "const counter=ctx.attachment.counter(0);counter.value++;ctx.shared.variable(0).value++;if(counter.value>=2)ctx.attachment.replace('owned:unreviewed-hb');return {kind:'run-default'}",
    ],
    ['owned:unreviewed-hb', "ctx.shared.variable(1).value++;return {kind:'run-default'}"],
    ['owned:reviewed-hb', "ctx.shared.variable(2).value++;return {kind:'run-default'}"],
  ]) {
    const stem = id.split(':')[1],
      source = `// Owned heartbeat replacement ${id}`
    const compiled = `module.exports={id:${JSON.stringify(id)},name:'Owned replacement gate',realm:'server',entryPoints:{
      0(ctx){${code}},30(ctx){ctx.attachment.replace('owned:reviewed-hb');return {kind:'run-default'}}}}`
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.ts`), source)
    await fs.writeFile(path.join(f.directory, 'scripts', `${stem}.cjs`), compiled)
    entries.push({
      id,
      realm: 'server',
      source: `${stem}.ts`,
      compiled: `${stem}.cjs`,
      sourceSha256: digest(source),
      sha256: digest(compiled),
    })
  }
  const manifest = path.join(f.directory, 'scripts', 'replacement-manifest.json')
  await fs.writeFile(manifest, JSON.stringify({ apiVersion: 1, scripts: entries }))
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: {
        [NPC_ID]: {
          19: { scriptId: 'owned:original-hb', flags: 0, counters: [0, 0, 0, 0] },
        },
      },
    },
    descriptor: {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/replacement-manifest.json',
      heartbeatScripts: ['owned:original-hb', 'owned:reviewed-hb'],
    },
    effects() {},
  })
  t.after(() => scripts.dispose())
  function heartbeat() {
    const due = scripts.snapshot()
    due.heartbeats[0].remainingMs = 0
    scripts.restore(scripts.prepareRestore(due))
    scripts.tick(0, f.server.player)
  }
  heartbeat()
  assert.equal(scripts.canRunAi(NPC_ID), true)
  assert.deepEqual(scripts.snapshot().aiPermissions[NPC_ID], { scriptId: 'owned:original-hb', allowed: true })
  heartbeat()
  assert.equal(scripts.engine.binding(`${NPC_ID}#19`).scriptId, 'owned:unreviewed-hb')
  assert.equal(scripts.canRunAi(NPC_ID), false, 'RunDefault belonged to the old handler, not its replacement')
  assert.equal(scripts.snapshot().engine.shared.variables['owned:0'], 2)
  assert.doesNotThrow(() => scripts.prepareRestore(scripts.snapshot()))
  heartbeat()
  assert.equal(scripts.snapshot().engine.shared.variables['owned:1'] ?? 0, 0, 'unreviewed replacement must not execute')
  assert.equal(scripts.canRunAi(NPC_ID), false)
  const replace = scripts.engine.prepare({
    scriptId: 'owned:unreviewed-hb',
    entryLine: 30,
    attachmentId: `${NPC_ID}#19`,
    attachmentPoint: 19,
    attacheeId: NPC_ID,
    playerId: '0',
  })
  replace.commit()
  assert.equal(scripts.engine.binding(`${NPC_ID}#19`).scriptId, 'owned:reviewed-hb')
  assert.equal(scripts.canRunAi(NPC_ID), false, 'reviewed code awaits its own successful heartbeat')
  assert.doesNotThrow(() => scripts.prepareRestore(scripts.snapshot()))
  heartbeat()
  assert.equal(scripts.snapshot().engine.shared.variables['owned:2'], 1)
  assert.equal(scripts.canRunAi(NPC_ID), true)
  assert.deepEqual(scripts.snapshot().aiPermissions[NPC_ID], { scriptId: 'owned:reviewed-hb', allowed: true })
})

type SchedulerInternals = {
  heartbeats: { objectId: string; attachmentId: string; remainingMs: number }[]
  aiPermissions: Record<string, { scriptId: string; allowed: boolean }>
  rng: number
  tickFailure: Error | null
}
async function haltedRestoreFixture(t: import('node:test').TestContext) {
  const f = await fixture(t),
    id = 'owned:restore-heartbeat'
  const source = '// Owned scheduler rollback witness'
  const compiled = `module.exports={id:'${id}',name:'Owned scheduler rollback witness',realm:'server',entryPoints:{0(ctx){ctx.at(7);ctx.game.actions.getStoryState(ctx.localNumber(0));}}}`
  await fs.writeFile(path.join(f.directory, 'scripts/restore-heartbeat.ts'), source)
  await fs.writeFile(path.join(f.directory, 'scripts/restore-heartbeat.cjs'), compiled)
  const manifest = path.join(f.directory, 'scripts/restore-heartbeat-manifest.json')
  await fs.writeFile(
    manifest,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id,
          realm: 'server',
          source: 'restore-heartbeat.ts',
          compiled: 'restore-heartbeat.cjs',
          sourceSha256: digest(source),
          sha256: digest(compiled),
        },
      ],
    }),
  )
  const scripts = await Scripts.load({
    map: f.server.map,
    player: f.server.player,
    dataPath: f.directory,
    manifestPath: manifest,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: {
        [NPC_ID]: {
          19: { scriptId: id, flags: 0, counters: [0, 0, 0, 0] },
        },
      },
    },
    descriptor: {
      format: 'openarcanum-script-module',
      version: 1,
      manifest: 'scripts/restore-heartbeat-manifest.json',
      heartbeatScripts: [id],
    },
    effects() {},
  })
  f.server.scripts.dispose()
  f.server.scripts = scripts
  const due = scripts.snapshot()
  due.heartbeats[0].remainingMs = 0
  scripts.restore(scripts.prepareRestore(due))
  const prior = console.error
  console.error = () => {}
  try {
    scripts.tick(0, f.server.player)
  } finally {
    console.error = prior
  }
  assert.equal(scripts.fault?.code, 'UNSUPPORTED_OPERATION')
  const state = scripts as unknown as SchedulerInternals
  const candidate = scripts.snapshot()
  candidate.heartbeats[0].remainingMs = 777
  candidate.rng = state.rng === 1 ? 2 : 1
  candidate.aiPermissions[NPC_ID].allowed = true
  return { ...f, scripts, state, candidate }
}

test('checkpoint scheduler metadata restores exact references after the final sector participant fails', async t => {
  const f = await haltedRestoreFixture(t),
    before = f.scripts.snapshot()
  const keys = ['heartbeats', 'rng', 'aiPermissions', 'tickFailure'] as const
  const descriptors = keys.map(key => Object.getOwnPropertyDescriptor(f.state, key))
  const oldHeartbeat = f.state.heartbeats[0],
    oldPermission = f.state.aiPermissions[NPC_ID],
    oldFailure = f.state.tickFailure
  const checkpoint = f.server.createCheckpoint()
  checkpoint.scripts = f.candidate
  const candidate = f.server.validateCheckpoint(checkpoint)
  const prepare = candidate.sectors.prepare.bind(candidate.sectors)
  let witnessedRestoredMetadata = false
  candidate.sectors.prepare = () => {
    const sector = prepare()
    return {
      ...sector,
      preflight(after) {
        if (after) {
          witnessedRestoredMetadata =
            f.state.tickFailure === null && f.state.rng === f.candidate.rng && f.state.aiPermissions[NPC_ID].allowed
          throw new Error('Owned final sector restore failure')
        }
        sector.preflight(after)
      },
    }
  }
  assert.throws(() => f.server.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
  assert.equal(witnessedRestoredMetadata, true)
  assert.deepEqual(f.scripts.snapshot(), before)
  for (const [index, key] of keys.entries())
    assert.deepEqual(Object.getOwnPropertyDescriptor(f.state, key), descriptors[index], key)
  assert.equal(f.state.heartbeats[0], oldHeartbeat)
  assert.equal(f.state.aiPermissions[NPC_ID], oldPermission)
  assert.equal(f.state.tickFailure, oldFailure)
  assert.equal(f.scripts.canRunAi(NPC_ID), false, 'the original halted diagnostic still gates AI')
  assert.equal(
    f.messages.some(row => row.event === 'authority:presentation'),
    false,
  )
})

test('restore metadata application faults roll back engine, saved clocks, permissions and the halted diagnostic', async t => {
  const f = await haltedRestoreFixture(t),
    before = f.scripts.snapshot(),
    failure = f.state.tickFailure
  const heartbeats = f.state.heartbeats,
    permissions = f.state.aiPermissions
  const prepared = f.scripts.prepareRestore(f.candidate)
  const metadata = (prepared as unknown as { metadata: { apply(): void } }).metadata
  const apply = metadata.apply.bind(metadata)
  metadata.apply = () => {
    apply()
    throw new Error('Owned late metadata application failure')
  }
  assert.throws(() => f.scripts.restore(prepared), /Owned late metadata application failure/)
  assert.deepEqual(f.scripts.snapshot(), before)
  assert.equal(f.state.heartbeats, heartbeats)
  assert.equal(f.state.aiPermissions, permissions)
  assert.equal(f.state.tickFailure, failure)
  assert.throws(() => f.scripts.restore(prepared), /already used/)
  const rollback = f.scripts as unknown as { rollbackRestore(value: unknown): void }
  assert.doesNotThrow(() => rollback.rollbackRestore(prepared))
})

test('restore metadata rejects stale content and superseded rollback before changing engine or newer scheduler state', async t => {
  const f = await haltedRestoreFixture(t),
    before = f.scripts.snapshot()
  const stale = f.scripts.prepareRestore(f.candidate)
  f.state.heartbeats[0].remainingMs--
  const current = f.scripts.snapshot()
  assert.throws(() => f.scripts.restore(stale), /metadata contents changed/)
  assert.deepEqual(f.scripts.snapshot(), current)
  f.state.heartbeats[0].remainingMs++
  assert.deepEqual(f.scripts.snapshot(), before)

  const restored = f.scripts.prepareRestore(f.candidate)
  f.scripts.restore(restored)
  const candidateHeartbeats = f.state.heartbeats,
    candidatePermissions = f.state.aiPermissions
  const later = f.scripts.engine.prepareAdvance(0)
  later.commit()
  const newer = f.scripts.snapshot(),
    rollback = f.scripts as unknown as { rollbackRestore(value: unknown): void }
  assert.throws(() => rollback.rollbackRestore(restored), { code: 'STALE_TRANSACTION' })
  assert.deepEqual(f.scripts.snapshot(), newer)
  assert.equal(f.state.heartbeats, candidateHeartbeats)
  assert.equal(f.state.aiPermissions, candidatePermissions)
})

test('restore metadata checks writability during preparation without blessing a partial engine candidate', async t => {
  const f = await haltedRestoreFixture(t),
    before = f.scripts.snapshot()
  Object.defineProperty(f.state, 'rng', { value: f.state.rng, configurable: false, writable: false, enumerable: true })
  assert.throws(() => f.scripts.prepareRestore(f.candidate), /not writable/)
  assert.deepEqual(f.scripts.snapshot(), before)
})

// Independently authored complete eight-object graphs isolate registry guards
// from retail data, runtime file hashing, game timing and transport timeouts.
class ScriptRegistryMap<K, V> extends Map<K, V> {
  iterationPasses = 0
  override [Symbol.iterator]() {
    this.iterationPasses++
    return super[Symbol.iterator]()
  }
}
function scriptRegistryFixture(t: import('node:test').TestContext, fixedCount = 2) {
  type Entity = import('../dist-types/server/authority/AuthorityTypes').AuthorityEntity
  type MapType = import('../dist-types/server/authority/AuthorityTypes').AuthorityMap
  const manager = { entities: new ScriptRegistryMap<string, Entity>() },
    map = { id: 'Owned registry', entityManager: manager } as unknown as MapType
  const entity = (id: string, type: string, parent?: string): Entity =>
    ({
      id,
      sourcePath: id,
      map,
      base: {
        type,
        prototype: type === 'Npc' ? 17139 : 1,
        location: { x: 7, y: 13 },
        flags: { has: () => false, hasAny: () => false },
      },
      ...(['Pc', 'Npc'].includes(type) ? { critter: { inventory: [], inventoryIndex: 0 } } : { item: { parent } }),
    }) as unknown as Entity
  const player = entity('0', 'Pc')
  manager.entities.set(player.id, player)
  for (let index = 0; index < fixedCount; index++) {
    const fixed = entity(`fixed-${index}`, 'Scenery')
    manager.entities.set(fixed.id, fixed)
  }
  const resolver: import('../dist-types/shared/scripting/ScriptApi').ScriptResolver = {
    contentIdentity: digest('owned-linear-script-registry'),
    resolve: () => undefined,
  }
  const scripts = Reflect.construct(Scripts as unknown as Function, [
    map,
    player,
    resolver,
    undefined,
    () => {
      throw new Error('No hooks or presentation belong to registry validation')
    },
  ]) as import('../dist-types/server/authority/AuthorityScripts').default
  for (let index = 0; index < fixedCount; index++)
    scripts.bindings.set(`fixed-${index}`, new Map([[1, { scriptId: null, flags: 0, counters: [0, 0, 0, 0] }]]))
  const npc = entity('owned-generated', 'Npc'),
    objects = [
      npc,
      ...['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'].map((kind, index) =>
        entity(`owned-generated#child:${index}`, kind, npc.id),
      ),
    ]
  const prior = manager.entities,
    registry = new ScriptRegistryMap(manager.entities)
  for (const object of objects) registry.set(object.id, object)
  const input: import('../dist-types/server/authority/AuthorityScripts').GeneratedScriptObjects = {
    objects,
    entityRegistry: registry,
    attachments: objects.map(object => ({
      objectId: object.id,
      slots: { '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] } },
    })),
  }
  t.after(() => scripts.dispose())
  return { manager, scripts, input, prior, registry, entity }
}
for (const target of ['prior', 'candidate'] as const)
  for (const change of ['insert', 'reorder', 'replace'] as const) {
    test(`generated script preflight rejects ${change} in ${target} registry before any commit`, t => {
      const f = scriptRegistryFixture(t),
        before = f.scripts.snapshot(),
        bindings = f.scripts.bindings,
        prepared = f.scripts.prepareGeneratedRegistration(f.input)
      f.manager.entities = f.registry
      const registry = target === 'prior' ? f.prior : f.registry
      if (change === 'insert') registry.set('unrelated', f.entity('unrelated', 'Scenery'))
      if (change === 'reorder') {
        const [id, value] = registry.entries().next().value!
        registry.delete(id)
        registry.set(id, value)
      }
      if (change === 'replace') registry.set('fixed-0', { ...registry.get('fixed-0')! })
      assert.throws(() => prepared.apply(), /Generated script registry or object identity changed/)
      assert.equal(f.scripts.bindings, bindings)
      assert.deepEqual(f.scripts.snapshot(), before)
    })
  }
test('generated script guards retain nested binding counters and detached-registry rollback checks', t => {
  const nested = scriptRegistryFixture(t),
    before = nested.scripts.snapshot(),
    prepare = nested.scripts.prepareGeneratedRegistration(nested.input)
  nested.manager.entities = nested.registry
  nested.scripts.bindings.get('fixed-0')!.get(1)!.counters[0] = 7
  assert.throws(() => prepare.apply(), /metadata contents changed/)
  assert.deepEqual(nested.scripts.snapshot(), before)
  const f = scriptRegistryFixture(t),
    prepared = f.scripts.prepareGeneratedRegistration(f.input)
  f.manager.entities = f.registry
  prepared.apply()
  const committed = f.scripts.snapshot(),
    bindings = f.scripts.bindings
  f.prior.set('unrelated-late', f.entity('unrelated-late', 'Scenery'))
  assert.throws(() => prepared.rollback(), /Generated script registry or object identity changed/)
  assert.equal(f.scripts.bindings, bindings)
  assert.deepEqual(f.scripts.snapshot(), committed)
})
test('large generated script registry uses one current ordered iteration per registry in every preflight', t => {
  const f = scriptRegistryFixture(t, 2048)
  f.prior.iterationPasses = 0
  f.registry.iterationPasses = 0
  const prepared = f.scripts.prepareGeneratedRegistration(f.input)
  assert.ok(f.prior.iterationPasses <= 2, 'capture plus initial preflight must stay linear')
  assert.ok(f.registry.iterationPasses <= 2)
  f.manager.entities = f.registry
  prepared.apply()
  for (let round = 0; round < 2; round++) {
    f.prior.iterationPasses = 0
    f.registry.iterationPasses = 0
    prepared.preflightRollback()
    assert.ok(f.prior.iterationPasses <= 1, 'detached previous Map must use at most one fresh ordered pass')
    assert.ok(f.registry.iterationPasses <= 1, 'current Map must use at most one fresh ordered pass')
  }
  prepared.rollback()
  assert.equal(f.scripts.bindings.has('owned-generated'), false)
})
