// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const {
  generate,
  COMBAT_MAP,
  RECOVERY_STATION_ID,
  RECOVERY_SCRIPT_ID,
} = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({
    stdin: {
      contents: "export {createAuthorityServer} from './server/authority/AuthorityServer.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'health-recovery-network.ts',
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
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
})
const sha = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext, lateFault = false) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-health-recovery-')),
    dataPath = path.join(directory, 'data')
  await generate(directory)
  await fs.cp(path.join(root, 'examples/combat-workshop/data/scripts'), path.join(dataPath, 'scripts'), {
    recursive: true,
  })
  if (lateFault) {
    // Edit the actual authored TS, compile it, and update both manifest pins.
    // This is an executable content change, not a stubbed resource callback.
    const filename = path.join(dataPath, 'scripts/manifest.json'),
      manifest = JSON.parse(await fs.readFile(filename, 'utf8'))
    const entry = manifest.scripts.find((row: any) => row.id === RECOVERY_SCRIPT_ID)
    const source = (await fs.readFile(path.join(root, 'examples/combat-workshop/scripts/recovery.ts'), 'utf8')).replace(
      'ctx.shared.variable(0).value =',
      'ctx.game.actions.playScriptEyeCandy(35, adventurer)\n      ctx.shared.variable(0).value =',
    )
    const { build } = await import('esbuild')
    const result = await build({
      stdin: { contents: source, resolveDir: root, sourcefile: 'edited-recovery.ts' },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      alias: { '@openarcanum/script-api': path.join(root, '@openarcanum/agate/dist/script-api.cjs') },
    })
    const bytes = result.outputFiles[0].contents
    await fs.writeFile(path.join(dataPath, 'scripts', entry.source), source)
    await fs.writeFile(path.join(dataPath, 'scripts', entry.compiled), bytes)
    entry.sourceSha256 = sha(source)
    entry.sha256 = sha(bytes)
    await fs.writeFile(filename, JSON.stringify(manifest))
  }
  const server = make({
    dataPath,
    mapId: COMBAT_MAP,
    checkpointPath: path.join(directory, 'checkpoint.json'),
    tickMs: 1000,
  })
  const clients: ReturnType<typeof io>[] = []
  t.after(async () => {
    clients.forEach(client => client.disconnect())
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const ownerMessages: unknown[] = [],
    observerMessages: unknown[] = [],
    observerSnapshots: unknown[] = []
  async function connect(observer: boolean) {
    const client = io(session.url, {
      auth: { version: AUTHORITY_PROTOCOL_VERSION, token: observer ? session.observerToken : session.ownerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    })
    clients.push(client)
    client.on('authority:presentation', message => (observer ? observerMessages : ownerMessages).push(message))
    if (observer) client.on('authority:snapshot', snapshot => observerSnapshots.push(snapshot))
    await new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
      client.connect()
    })
    assert.equal(
      (await client.timeout(3000).emitWithAck('authority:join', { version: AUTHORITY_PROTOCOL_VERSION })).ok,
      true,
    )
    return client
  }
  const owner = await connect(false),
    observer = await connect(true)
  let id = 0
  const command = (type: string, fields: object = {}, client = owner) =>
    client.timeout(3000).emitWithAck('authority:command', {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: ++id,
      actorId: '0',
      type,
      ...fields,
    })
  const move = async (target: number[]) => {
    const ack = await command('move', { target })
    assert.equal(ack.ok, true, ack.message)
    if (ack.status === 'accepted') server.advanceMovement(performance.now() + 120000)
  }
  await move([3, 7])
  return { server, command, owner, observer, ownerMessages, observerMessages, observerSnapshots }
}
function seedWounds(server: AuthorityServer) {
  // A valid damaged checkpoint is the deterministic starting condition. Damage
  // itself is exercised by the existing combat-network and native witnesses.
  const state = server.combat.snapshot()!,
    resources = server.resources.snapshot(),
    actor = resources.actors.find(row => row.id === '0')!
  actor.healthDamage = 9
  actor.fatigueDamage = 7
  actor.fatigueRecoveryAtMs = resources.clockMs + 80000
  const vitals = server.resources.prepareRestore(resources, resources.clockMs),
    actions = server.combat.prepareRestore(state, state.clockMs, undefined, undefined, undefined, vitals)
  vitals.preflightApply()
  vitals.apply()
  actions.apply()
  actions.publish()
  actions.discard()
  vitals.publish()
  vitals.discard()
  server.publish(false)
  return state
}
const combatActor = (server: AuthorityServer) => server.combat.publicView()!.actors.find(row => row.id === '0')!
const eventTurn = () => new Promise<void>(resolve => setImmediate(resolve))

test('owned recovery uses the canonical ledger, commits both resources with the script, and keeps messages private', async t => {
  const f = await fixture(t),
    wounded = seedWounds(f.server),
    before = f.server.combat.snapshot()!
  const originalBase = f.server.player.base.health,
    originalCritter = f.server.player.critter
  const clock = f.server.scripts.clockMs,
    revision = f.server.revision
  assert.equal((await f.command('use', { targetId: RECOVERY_STATION_ID }, f.observer)).code, 'FORBIDDEN')
  const ack = await f.command('use', { targetId: RECOVERY_STATION_ID })
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.status, 'completed')
  assert.equal(ack.result.kind, 'script')
  const after = f.server.combat.snapshot()!,
    actor = combatActor(f.server)
  assert.equal(actor.health, actor.maxHealth)
  assert.equal(actor.fatigue, actor.maxFatigue)
  assert.equal(f.server.resources.snapshot().actors.find(row => row.id === '0')!.fatigueRecoveryAtMs, null)
  assert.equal(after.rngState, wounded.rngState)
  assert.equal(after.nextActionId, before.nextActionId)
  assert.equal(after.clockMs, before.clockMs)
  assert.equal(f.server.scripts.clockMs, clock)
  assert.ok(f.server.revision > revision)
  assert.equal(f.server.player.base.health === originalBase, true, 'no shadow write into original Base.health')
  assert.equal(f.server.player.critter === originalCritter, true, 'no component replacement')
  assert.equal(f.server.scripts.snapshot().engine.shared.variables['combat:0'], 1)
  await eventTurn()
  assert.ok(JSON.stringify(f.ownerMessages).includes('restored your health and fatigue'))
  assert.deepEqual(f.observerMessages, [])
  const projected = JSON.stringify(f.observerSnapshots)
  assert.equal(projected.includes('combat:0'), false)
  assert.equal(projected.includes('rngState'), false)
  const full = await f.command('use', { targetId: RECOVERY_STATION_ID })
  assert.equal(full.ok, true)
  assert.equal(f.server.scripts.snapshot().engine.shared.variables['combat:0'], 1)
  assert.deepEqual(f.server.combat.snapshot(), after, 'a full-stat use is a resource no-op')
})

test('recovery checkpoint and rewind preserve damage, timer, script state and exact RNG without granting resurrection', async t => {
  const f = await fixture(t)
  seedWounds(f.server)
  const wounded = f.server.createCheckpoint(),
    epoch = f.server.scriptEpoch
  assert.equal((await f.command('save')).ok, true)
  assert.equal((await f.command('use', { targetId: RECOVERY_STATION_ID })).ok, true)
  const recovered = f.server.createCheckpoint()
  assert.equal((await f.command('load')).ok, true)
  assert.ok(f.server.scriptEpoch > epoch)
  assert.deepEqual(f.server.combat.snapshot(), wounded.combat)
  assert.deepEqual(f.server.resources.snapshot(), wounded.resources)
  assert.equal(f.server.scripts.snapshot().engine.shared.variables['combat:0'] ?? 0, 0)
  assert.equal((await f.command('use', { targetId: RECOVERY_STATION_ID })).ok, true)
  assert.deepEqual(f.server.combat.snapshot(), recovered.combat)
  assert.deepEqual(f.server.resources.snapshot(), recovered.resources)
  f.server.applyCheckpoint(f.server.validateCheckpoint(recovered))
  assert.deepEqual(f.server.combat.snapshot(), recovered.combat)
  assert.deepEqual(f.server.resources.snapshot(), recovered.resources)
  assert.equal((await f.command('pause')).ok, true)
  assert.equal((await f.command('use', { targetId: RECOVERY_STATION_ID })).code, 'PAUSED')
})

test('an edited recovery script reaching unsupported retail FX rolls back both resources, RNG and script state', async t => {
  const f = await fixture(t, true)
  seedWounds(f.server)
  const combat = f.server.combat.snapshot(),
    resources = f.server.resources.snapshot(),
    script = f.server.scripts.snapshot(),
    revision = f.server.revision
  const ack = await f.command('use', { targetId: RECOVERY_STATION_ID })
  assert.equal(ack.ok, false)
  assert.equal(ack.code, 'SCRIPT_FAULT')
  assert.match(ack.message, /playScriptEyeCandy|120/)
  assert.deepEqual(f.server.combat.snapshot(), combat)
  assert.deepEqual(f.server.resources.snapshot(), resources)
  assert.deepEqual(f.server.scripts.snapshot(), script)
  assert.equal(f.server.revision, revision)
  await eventTurn()
  assert.deepEqual(f.ownerMessages, [])
  assert.deepEqual(f.observerMessages, [])
})
