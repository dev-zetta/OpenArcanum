// One authenticated intention approaches, then dispatches one existing melee strike.
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { generate, COMBAT_MAP, NPC_ID } = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let protocol: number
let place: typeof import('../dist-types/server/authority/AuthorityPartyPlacement').preparePartyPlacement
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createAuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer.ts'; export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'combat-approach-network.ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  protocol = compiled.exports.PROTOCOL_VERSION
  place = compiled.exports.preparePartyPlacement
})
const point = (entity: { base: { location: { x: number; y: number } } }): [number, number] => [
  entity.base.location.x,
  entity.base.location.y,
]
async function fixture(t: import('node:test').TestContext, { movingNpc = false } = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-combat-approach-network-'))
  await generate(directory)
  await fs.cp(path.join(root, 'examples/combat-workshop/data/scripts'), path.join(directory, 'data/scripts'), {
    recursive: true,
  })
  if (!movingNpc) {
    const file = path.join(directory, 'data', NPC_ID),
      npc = JSON.parse(await fs.readFile(file, 'utf8'))
    delete npc.Npc.aiProfile
    await fs.writeFile(file, JSON.stringify(npc))
    await fs.writeFile(
      path.join(directory, 'data/rules/AiProfiles.json'),
      JSON.stringify({ format: 'openarcanum-ai-profiles', version: 1, profiles: [] }),
    )
  }
  const checkpointPath = path.join(directory, 'checkpoint.json'),
    server = make({ dataPath: path.join(directory, 'data'), mapId: COMBAT_MAP, checkpointPath, tickMs: 1000 })
  const clients: ReturnType<typeof io>[] = []
  t.after(async () => {
    for (const client of clients) client.disconnect()
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const observed: unknown[] = []
  async function connect(observer = false) {
    const client = io(session.url, {
      auth: { version: protocol, token: observer ? session.observerToken : session.ownerToken },
      transports: ['websocket'],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    })
    clients.push(client)
    if (observer) client.on('authority:snapshot', value => observed.push(value))
    await new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
      client.connect()
    })
    assert.equal((await client.timeout(3000).emitWithAck('authority:join', { version: protocol })).ok, true)
    return client
  }
  const owner = await connect(),
    observer = await connect(true)
  let id = 0
  const command = (type: string, fields: object = {}, client = owner) =>
    client
      .timeout(3000)
      .emitWithAck('authority:command', { version: protocol, id: ++id, actorId: '0', type, ...fields })
  const change = (type: string, fields: object = {}, client = owner) =>
    command(type, { expectedRevision: server.revision, ...fields }, client)
  const last = () =>
    Reflect.get(server, 'lastCommand') as {
      id: number
      type?: string
      targetId?: string
      status: string
      message?: string
      code?: string
    }
  const state = () => {
    const value = server.combat.snapshot()
    assert.ok(value)
    return value
  }
  const playerAction = () => server.combat.publicView()!.actors.find(row => row.id === '0')!.action
  const npc = () => [...server.map.entityManager.entities.values()].find(entity => entity.sourcePath === NPC_ID)!
  let movementClock = performance.now()
  const finishMovement = (publish = true) => {
    movementClock = Math.max(movementClock, performance.now(), server.movement?.startedAt ?? 0) + 120000
    return server.advanceMovement(movementClock, publish)
  }
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) server.advanceSimulation(server.scriptTickAt + 100)
  }
  const until = (predicate: () => boolean, maximum = 200) => {
    for (let i = 0; i < maximum && !predicate(); i++) tick()
    assert.equal(predicate(), true, 'bounded ordinary server frames reached the condition')
  }
  return {
    server,
    checkpointPath,
    command,
    change,
    last,
    state,
    playerAction,
    npc,
    finishMovement,
    tick,
    until,
    owner,
    observer,
    observed,
  }
}

test('far owned attack intentions authenticate once and approach before exactly one existing melee strike', async t => {
  const f = await fixture(t),
    before = f.state(),
    vitals = f.server.resources.snapshot()
  assert.equal((await f.command('combat', {}, f.observer)).code, 'FORBIDDEN')
  assert.equal((await f.change('attack', { targetId: NPC_ID }, f.observer)).code, 'FORBIDDEN')
  assert.equal((await f.change('attack', { targetId: NPC_ID, damage: 99 })).code, 'INVALID_COMMAND')
  assert.equal(
    (await f.change('attack', { targetId: NPC_ID, expectedRevision: f.server.revision + 1 })).code,
    'STALE_REVISION',
  )
  const view = await f.command('combat')
  assert.equal(view.ok, true)
  assert.equal(view.result.targets.find((row: { id: string }) => row.id === NPC_ID).attackable, true)
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.status, 'accepted')
  assert.equal(ack.result.kind, 'combat')
  assert.equal(ack.result.busy, true)
  assert.equal(ack.result.canCancel, true)
  assert.ok(Array.isArray(ack.path) && ack.path.length > 1 && ack.path.length <= 129)
  assert.ok(f.server.movement)
  assert.deepEqual(f.state(), before, 'walking does not create a CombatAction or consume RNG')
  assert.deepEqual(f.server.resources.snapshot(), vitals)
  const duplicate = await f.owner.timeout(3000).emitWithAck('authority:command', {
    version: protocol,
    id: ack.id,
    actorId: '0',
    type: 'attack',
    targetId: NPC_ID,
    expectedRevision: f.server.revision,
  })
  assert.equal(duplicate.code, 'REPLAYED_COMMAND')
  f.finishMovement()
  assert.equal(f.server.movement, null)
  assert.equal(f.last().id, ack.id)
  assert.equal(f.last().type, 'attack')
  assert.equal(f.last().status, 'completed')
  assert.equal(f.playerAction()!.targetId, NPC_ID)
  assert.equal(f.state().nextActionId, before.nextActionId + 1)
  assert.equal(f.state().rngState, before.rngState)
  f.finishMovement()
  assert.equal(f.state().nextActionId, before.nextActionId + 1, 'terminal route dispatch does not repeat')
  f.tick(40)
  assert.equal(f.state().nextActionId, before.nextActionId + 1, 'one click does not start autoattack')
  assert.equal(f.playerAction(), null)
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.ok(f.observed.length)
  for (const value of f.observed) {
    const text = JSON.stringify(value)
    for (const secret of ['pendingAttack', 'targetLease', 'rngState', 'meleeSkill', 'criticalEffects'])
      assert.equal(text.includes(secret), false, secret)
  }
})

test('retained attack approach permits combat reads and cancellation while unrelated movement remains busy', async t => {
  const f = await fixture(t),
    before = f.state(),
    vitals = f.server.resources.snapshot(),
    origin = point(f.server.player)
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true, ack.message)
  const read = await f.command('combat')
  assert.equal(read.ok, true)
  assert.equal(read.result.busy, true)
  assert.equal(read.result.canCancel, true)
  assert.equal((await f.command('move', { target: [4, 4] })).code, 'BUSY')
  assert.equal((await f.change('attack', { targetId: NPC_ID })).code, 'BUSY')
  assert.equal((await f.change('cancel-attack', {}, f.observer)).code, 'FORBIDDEN')
  const cancelled = await f.change('cancel-attack')
  assert.equal(cancelled.ok, true, cancelled.message)
  assert.equal(f.server.movement, null)
  assert.deepEqual(point(f.server.player), origin)
  assert.deepEqual(f.state(), before)
  assert.deepEqual(f.server.resources.snapshot(), vitals)
  f.finishMovement()
  assert.equal(f.playerAction(), null)
  assert.equal((await f.change('cancel-attack')).code, 'CANNOT_CANCEL_ATTACK')
  const move = await f.command('move', { target: [4, 4] })
  assert.equal(move.ok, true)
  assert.equal(move.status, 'accepted')
  assert.equal((await f.command('combat')).code, 'BUSY')
  assert.equal((await f.change('cancel-attack')).code, 'BUSY', 'ordinary movement is not a combat approach capability')
  f.finishMovement()
  assert.equal(f.playerAction(), null)
})

test('pause retains an attack approach and save load remain busy without modifying the previous checkpoint', async t => {
  const f = await fixture(t)
  assert.equal((await f.command('save')).ok, true)
  const bytes = await fs.readFile(f.checkpointPath)
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true)
  const route = f.server.movement,
    before = f.state()
  assert.equal((await f.command('pause')).ok, true)
  // Pause first settles the actual pre-pause frame, then freezes that boundary.
  const frozen = f.state(),
    origin = point(f.server.player)
  assert.equal(frozen.rngState, before.rngState)
  assert.equal(frozen.nextActionId, before.nextActionId)
  f.tick(5)
  f.finishMovement()
  assert.equal(f.server.movement === route, true)
  assert.deepEqual(point(f.server.player), origin)
  assert.deepEqual(f.state(), frozen)
  assert.equal((await f.command('save')).code, 'BUSY')
  assert.equal((await f.command('load')).code, 'BUSY')
  assert.deepEqual(await fs.readFile(f.checkpointPath), bytes)
  assert.equal((await f.command('resume')).ok, true)
  f.finishMovement()
  assert.equal(f.server.movement, null)
  assert.equal(f.state().nextActionId, before.nextActionId + 1)
  assert.equal((await f.command('pause')).ok, true)
  assert.equal(
    (await f.command('save')).ok,
    true,
    'existing mid-strike checkpoint support remains after approach retires',
  )
  const saved = JSON.parse(await fs.readFile(f.checkpointPath, 'utf8'))
  assert.ok(saved.combat.actors.find((row: { id: string }) => row.id === '0').action)
  assert.equal(JSON.stringify(saved).includes('pendingAttack'), false)
})

test('a genuinely placed moving target ends the old route early without a second strike', async t => {
  const f = await fixture(t),
    target = f.npc(),
    manager = f.server.map.entityManager as unknown as import('../dist-types/shared/entity/Manager').default,
    lease = manager.captureEntityAllocation(target as unknown as import('../dist-types/shared/entity/Entity').default),
    before = f.state(),
    origin = point(f.server.player)
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true)
  const oldEnd = ack.path.at(-1)
  const destination: [number, number] = [origin[0] + 2, origin[1]]
  assert.equal(f.server.map.isTileBlocked(...destination), false)
  const placement = place([{ entity: target, destination: f.server.map, position: destination }])
  placement.apply()
  assert.equal(lease.isCurrent(), true)
  assert.deepEqual(point(target), destination)
  for (let n = 0; n < 3 && f.server.movement; n++) f.finishMovement()
  assert.equal(f.server.movement, null)
  assert.equal(f.last().status, 'completed')
  assert.notDeepEqual(point(f.server.player), oldEnd, 'stop on current reach, not the obsolete destination')
  assert.equal(
    Math.abs(point(f.server.player)[0] - destination[0]) + Math.abs(point(f.server.player)[1] - destination[1]),
    1,
  )
  assert.equal(f.playerAction()!.targetId, NPC_ID)
  assert.equal(f.state().nextActionId, before.nextActionId + 1)
  f.finishMovement()
  assert.equal(f.state().nextActionId, before.nextActionId + 1)
})

test('real allocation replacement cannot inherit an accepted approach even with the same source path', async t => {
  const f = await fixture(t),
    target = f.npc(),
    manager = f.server.map.entityManager as unknown as import('../dist-types/shared/entity/Manager').default,
    lease = manager.captureEntityAllocation(target as unknown as import('../dist-types/shared/entity/Entity').default),
    state = Reflect.get(f.server.combat, 'state')
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true)
  const id = target.id,
    prototype = target.base.prototype,
    location = point(target)
  manager.removeEntity(target as unknown as import('../dist-types/shared/entity/Entity').default)
  const replacement = await manager.newEntity(id, { Base: { prototype, location } })
  replacement.sourcePath = NPC_ID
  replacement.map = f.server.map as never
  assert.equal(lease.isCurrent(), false)
  assert.doesNotThrow(() => f.finishMovement(false))
  assert.equal(f.server.movement, null)
  assert.equal(f.last().status, 'interrupted')
  assert.equal(
    Reflect.get(f.server.combat, 'state') === state,
    true,
    'no action or RNG state installed for a replacement',
  )
  assert.throws(() => f.server.combat.validateCurrent(), /content changed|allocation|bound|unavailable|seed/i)
})

test('a late existing strike transaction failure rolls back the strike while preserving committed approach placement', async t => {
  const f = await fixture(t),
    before = f.state(),
    vitals = f.server.resources.snapshot(),
    origin = point(f.server.player),
    sentinel = new Error('genuine approach strike late apply fault'),
    original = f.server.combat.attack
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true)
  f.server.combat.attack = function (...args: Parameters<typeof original>) {
    const tx = original.apply(this, args)
    return {
      ...tx,
      apply() {
        tx.apply()
        throw sentinel
      },
    }
  }
  try {
    assert.doesNotThrow(() => f.finishMovement())
  } finally {
    f.server.combat.attack = original
  }
  assert.equal(f.server.movement, null)
  assert.equal(f.last().status, 'interrupted')
  assert.match(f.last().message || '', /genuine approach strike late apply fault/)
  assert.notDeepEqual(
    point(f.server.player),
    origin,
    'already committed physical steps are not undone by a later combat transaction refusal',
  )
  assert.deepEqual(f.state(), before)
  assert.deepEqual(f.server.resources.snapshot(), vitals)
  const retry = await f.change('attack', { targetId: NPC_ID })
  assert.equal(retry.ok, true, retry.message)
  assert.equal(retry.status, 'completed')
  assert.equal(f.state().nextActionId, before.nextActionId + 1)
})
// Moving the same allocation must not reset its pursuit budget.
test('sixteen genuine target replans retain the one approach and the seventeenth refuses without a strike', async t => {
  const f = await fixture(t),
    target = f.npc(),
    origin = point(f.server.player),
    initial = point(target),
    manager = f.server.map.entityManager as unknown as import('../dist-types/shared/entity/Manager').default,
    lease = manager.captureEntityAllocation(target as unknown as import('../dist-types/shared/entity/Entity').default),
    before = f.state(),
    vitals = f.server.resources.snapshot()
  const alternate: [number, number] = [initial[0], initial[1] + 1]
  assert.equal(f.server.map.isTileBlocked(...alternate), false, 'actual second target cell is loaded and free')
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true, ack.message)
  assert.equal(ack.status, 'accepted')
  for (let index = 0; index < 17; index++) {
    const destination = index % 2 === 0 ? alternate : initial,
      placement = place([{ entity: target, destination: f.server.map, position: destination }])
    placement.preflightApply()
    placement.apply()
    assert.equal(lease.isCurrent(), true)
    assert.equal(f.npc() === target, true)
    f.finishMovement()
    assert.deepEqual(point(f.server.player), origin, 'replanning never credits elapsed time from the obsolete route')
    assert.equal(f.playerAction(), null)
    if (index < 16) {
      assert.equal(f.server.movement !== null, true, `replan ${index + 1} remains within the finite budget`)
      assert.equal(f.last().id, ack.id)
      assert.equal(f.last().type, 'attack')
      assert.equal(f.last().status, 'accepted')
    } else {
      assert.equal(f.server.movement, null)
      assert.equal(f.last().id, ack.id)
      assert.equal(f.last().type, 'attack')
      assert.equal(f.last().status, 'interrupted')
      assert.equal(f.last().code, 'APPROACH_LIMIT')
    }
  }
  assert.deepEqual(f.state(), before, 'no CombatAction allocation or combat RNG was consumed')
  assert.deepEqual(f.server.resources.snapshot(), vitals)
  f.finishMovement()
  assert.deepEqual(f.state(), before, 'a refused continuation cannot resume itself')
})

test('an approach strike whose undo barrier fails stops the world before another intention', async t => {
  const f = await fixture(t),
    original = f.server.combat.attack
  const ack = await f.change('attack', { targetId: NPC_ID })
  assert.equal(ack.ok, true)
  f.server.combat.attack = function (...args: Parameters<typeof original>) {
    const tx = original.apply(this, args)
    return {
      ...tx,
      apply() {
        tx.apply()
        throw new Error('late strike apply fault')
      },
      rollback() {
        throw new Error('strike undo barrier refused')
      },
    }
  }
  assert.throws(
    () => f.finishMovement(),
    (error: unknown) =>
      error instanceof AggregateError &&
      /could not cross its undo barrier/.test(error.message) &&
      error.errors.length === 2,
  )
  assert.equal(f.server.stopped, true, 'a partially committed unrewindable strike cannot remain playable')
  const refused = f.server.command(
    { data: { joined: true, role: 'owner' } },
    {
      version: protocol,
      id: ack.id + 1,
      actorId: '0',
      type: 'attack',
      targetId: NPC_ID,
      expectedRevision: f.server.revision,
    },
  )
  assert.equal((refused as { code?: string }).code, 'SERVER_STOPPED')
  await f.server.stop()
})
