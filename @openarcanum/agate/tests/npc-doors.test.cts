import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { MAP_ID, SENTINEL_ID, DOOR_ID } = require('../../../examples/perception-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let permissions: typeof import('../dist-types/server/authority/AiPackets').loadAiDoorPermissions
let protocolVersion: number
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer'; export {loadAiDoorPermissions} from './server/authority/AiPackets';export {AUTHORITY_PROTOCOL_VERSION}from './shared/AuthorityProtocol';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'npc-door-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  permissions = compiled.exports.loadAiDoorPermissions
  protocolVersion = compiled.exports.AUTHORITY_PROTOCOL_VERSION
})
const hash = (bytes: string) => crypto.createHash('sha256').update(bytes).digest('hex')
type Hooks = 'run' | 'unlock-veto' | 'use-veto' | 'fault' | 'off' | 'pc-state'
async function fixture(t: import('node:test').TestContext, hook?: Hooks, allowed = true) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-npc-doors-'))
  await fs.cp(path.join(root, 'examples/perception-workshop/data'), directory, { recursive: true })
  await fs.writeFile(
    path.join(directory, 'rules/AiPackets.json'),
    JSON.stringify({ format: 'openarcanum-ai-packets', version: 1, packets: [{ id: 0, canOpenDoors: allowed }] }),
  )
  if (hook) {
    const entries: object[] = [],
      slots: Record<number, object> = {}
    await fs.mkdir(path.join(directory, 'scripts'))
    for (const [slot, name] of [
      [3, 'unlock'],
      [1, 'use'],
    ] as const) {
      const body = `ctx.attachment.counter(0).value++;
        ctx.shared.data.${name}Triggerer=ctx.triggerer.id;ctx.shared.data.${name}Extra=ctx.extra?.id??null;
        ctx.shared.data.order=(ctx.shared.data.order??'')+'${name}';ctx.ui.message('${name} private',ctx.attachee.id);
        ${slot === 1 && hook === 'fault' ? 'ctx.game.actions.getStoryState(ctx.localNumber(0));' : ''}
        ${slot === 1 && hook === 'off' ? 'ctx.game.toggleOff(ctx.triggerer,true);' : ''}
        ${slot === 1 && hook === 'pc-state' ? 'ctx.player.variable(0).value++;' : ''}
        return {kind:'${hook === `${name}-veto` ? 'skip-default' : 'run-default'}'};`
      const source = `export default {id:'owned:${name}',name:'Owned ${name}',realm:'server',entryPoints:{0(ctx){${body}}}};`
      const compiled = source.replace('export default', 'module.exports=')
      await fs.writeFile(path.join(directory, 'scripts', `${name}.ts`), source)
      await fs.writeFile(path.join(directory, 'scripts', `${name}.cjs`), compiled)
      entries.push({
        id: `owned:${name}`,
        realm: 'server',
        source: `${name}.ts`,
        compiled: `${name}.cjs`,
        sourceSha256: hash(source),
        sha256: hash(compiled),
      })
      slots[slot] = { scriptId: `owned:${name}`, flags: 0, counters: [0, 0, 0, 0] }
    }
    await fs.writeFile(
      path.join(directory, 'scripts/manifest.json'),
      JSON.stringify({ apiVersion: 1, scripts: entries }),
    )
    await fs.writeFile(
      path.join(directory, 'rules/ScriptModule.json'),
      JSON.stringify({ format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' }),
    )
    await fs.writeFile(
      path.join(directory, 'rules/ScriptBindings.json'),
      JSON.stringify({ format: 'openarcanum-script-bindings', version: 1, objects: { [DOOR_ID]: slots } }),
    )
  }
  const server = make({ dataPath: directory, mapId: MAP_ID, checkpointPath: path.join(directory, 'save.json') })
  await server.loadWorld()
  const publications: { room: string; event: string; value: unknown }[] = []
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, value: unknown) {
      publications.push({ room: 'socket:owner', event, value })
    },
  }
  server.io = {
    sockets: { sockets: new Map([['owned-owner', owner]]) },
    close(callback: () => void) {
      callback()
    },
    to(room: string) {
      return {
        emit(event: string, value: unknown) {
          publications.push({ room, event, value })
        },
      }
    },
  } as unknown as AuthorityServer['io']
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const actor = [...server.map.entityManager.entities.values()].find(value => value.sourcePath === SENTINEL_ID)!
  return {
    server,
    actor,
    publications,
    door: server.doors.states.get(DOOR_ID)!,
    ticks(count = 1) {
      for (let i = 0; i < count; i++) server.advanceSimulation(server.scriptTickAt + 250)
    },
    command(type: string, fields: object = {}) {
      return server.command(owner, {
        version: protocolVersion,
        id: server.lastCommandId + 1,
        actorId: '0',
        type,
        ...fields,
      })
    },
    besideDoor() {
      const state = server.ai.snapshot()
      state.brains[0].location = [7, 5]
      server.ai.prepareRestore(state, state.clockMs).apply()
    },
    open() {
      return server.aiDoors.ensureOpen(actor, { id: DOOR_ID, location: [6, 5] })
    },
  }
}
test('AI packet permissions are explicit numeric identities without packet-zero fallback', () => {
  assert.equal(permissions(null).size, 0)
  const catalog = {
    format: 'openarcanum-ai-packets',
    version: 1,
    packets: [
      { id: 0, canOpenDoors: true },
      { id: 19, canOpenDoors: false },
    ],
  }
  const rows = permissions(catalog)
  assert.equal(rows.get(0), true)
  assert.equal(rows.get(19), false)
  assert.equal(rows.get(99), undefined)
  for (const packet of [
    { id: -1, canOpenDoors: true },
    { id: 0, canOpenDoors: 1 },
    { id: '0', canOpenDoors: true },
    { id: 0, canOpenDoors: true, other: true },
  ]) {
    assert.throws(() => permissions({ ...catalog, packets: [packet] }))
  }
  assert.throws(() => permissions({ ...catalog, packets: [catalog.packets[0], catalog.packets[0]] }))
})
test('NPC opening runs Unlock then Use with NPC scope and identities, once; presentation anchors are not recipients', async t => {
  const f = await fixture(t, 'run')
  f.besideDoor()
  assert.deepEqual(f.open(), { opened: true })
  assert.equal(f.door.open, true)
  assert.equal(f.actor.scriptOff, undefined)
  const saved = f.server.scripts.snapshot()
  assert.equal(saved.engine.shared.data.owned.value.order, 'unlockuse')
  assert.equal(saved.engine.shared.data.owned.value.unlockTriggerer, SENTINEL_ID)
  assert.equal(saved.engine.shared.data.owned.value.unlockExtra, null)
  assert.equal(saved.engine.shared.data.owned.value.useExtra, SENTINEL_ID)
  assert.equal(saved.engine.players[SENTINEL_ID], undefined, 'NPCs cannot acquire PC state')
  assert.equal(saved.engine.players['0'], undefined)
  f.server.publish()
  assert.equal(
    f.publications.some(row => row.event === 'authority:presentation'),
    false,
  )
  assert.deepEqual(f.open(), { opened: false })
  assert.deepEqual(f.server.scripts.snapshot(), saved)
  assert.equal(f.door.entity.portalOpen, true)
})
test('Near Unlock permission runs only slot3 and retains a veto without opening or running Use', async t => {
  for (const hook of ['run', 'unlock-veto', 'use-veto', 'fault'] as const) {
    const f = await fixture(t, hook),
      before = f.server.scripts.snapshot()
    const prepared = f.server.scripts.prepareNpcUnlock(DOOR_ID, f.actor)!
    assert.equal(prepared.runDefault, hook !== 'unlock-veto')
    assert.deepEqual(f.server.scripts.snapshot(), before)
    prepared.commit()
    const state = f.server.scripts.snapshot().engine
    assert.equal(state.shared.data.owned.value.order, 'unlock')
    assert.equal(state.attachments[`${DOOR_ID}#3`].counters[0], 1)
    assert.equal(state.attachments[`${DOOR_ID}#1`].counters[0], 0)
    assert.equal(f.door.open, false)
    assert.equal(state.players[SENTINEL_ID], undefined)
    assert.equal(state.players['0'], undefined)
    prepared.rollback()
    assert.deepEqual(f.server.scripts.snapshot(), before)
    const completed = f.server.scripts.prepareNpcUnlock(DOOR_ID, f.actor)!
    completed.commit()
    completed.flushEffects()
    assert.equal(f.server.scripts.snapshot().engine.shared.data.owned.value.order, 'unlock')
    assert.throws(() => completed.rollback(), /Published script effects/)
  }
})
test('Unlock veto suppresses Use, Use veto retains both permitted effects, and either blocks opening', async t => {
  for (const hook of ['unlock-veto', 'use-veto'] as const) {
    const f = await fixture(t, hook)
    f.besideDoor()
    assert.equal(f.open().code, 'SCRIPT_VETO')
    assert.equal(f.door.open, false)
    const state = f.server.scripts.snapshot().engine
    assert.equal(state.shared.data.owned.value.order, hook === 'unlock-veto' ? 'unlock' : 'unlockuse')
    assert.equal(state.attachments[`${DOOR_ID}#1`].counters[0], hook === 'unlock-veto' ? 0 : 1)
  }
})
test('a later hook fault rolls back earlier counters, character/shared state and all door effects', async t => {
  const f = await fixture(t, 'fault')
  f.besideDoor()
  const before = f.server.scripts.snapshot()
  assert.equal(f.open().code, 'SCRIPT_FAULT')
  assert.equal(f.door.open, false)
  assert.deepEqual(f.server.scripts.snapshot(), before)
  assert.deepEqual(f.server.scriptEffects, [])
})
test('an NPC hook cannot read implicit PC state or impersonate the controlled character', async t => {
  const f = await fixture(t, 'pc-state')
  f.besideDoor()
  const before = f.server.scripts.snapshot()
  const result = f.open()
  assert.equal(result.code, 'SCRIPT_FAULT')
  assert.match(result.message!, /PC variables require a PC/)
  assert.deepEqual(f.server.scripts.snapshot(), before)
  assert.equal(f.door.open, false)
})
test('a hook disabling its acting NPC keeps its script effects and cannot open the door', async t => {
  const f = await fixture(t, 'off')
  f.besideDoor()
  assert.equal(f.open().code, 'SCRIPT_VETO')
  assert.equal(f.actor.scriptOff, true)
  assert.equal(f.door.open, false)
  assert.equal(f.server.scripts.snapshot().engine.shared.data.owned.value.order, 'unlockuse')
})
test('permission revocation, absent packet, locks, obstacles and stale identities cannot grant a route or opening', async t => {
  const f = await fixture(t)
  f.besideDoor()
  assert.equal(f.server.aiDoors.canPlan(f.actor, 6, 5), true)
  f.actor.npc!.aiData = 19
  assert.equal(f.open().code, 'DOOR_DENIED')
  f.actor.npc!.aiData = 999
  assert.equal(f.server.aiDoors.canPlan(f.actor, 6, 5), false)
  f.actor.npc!.aiData = 0
  const flags = f.door.entity.portal.flags
  f.door.entity.portal.flags = {
    has: name => name === 'Locked',
    hasAny: names => names.includes('Locked'),
    *[Symbol.iterator]() {
      yield 'Locked'
    },
  }
  assert.equal(f.open().code, 'DOOR_DENIED')
  f.door.entity.portal.flags = flags
  const tile = f.server.map.getTile(6, 5)!
  tile.blocked = true
  assert.equal(f.open().code, 'DOOR_DENIED')
  tile.blocked = false
  assert.equal(f.server.aiDoors.ensureOpen(f.actor, { id: DOOR_ID, location: [6, 4] }).code, 'TARGET_CHANGED')
  const replacement = { ...f.actor },
    registry = f.server.map.entityManager.entities
  assert.throws(
    () => (registry as typeof registry & Map<string, unknown>).set(f.actor.id, replacement),
    TypeError,
    'sealed membership refuses a forged replacement at the write boundary',
  )
  assert.equal(
    f.server.map.entityManager.entities === registry && registry.get(f.actor.id) === f.actor,
    true,
    'failed write preserves the genuine registered allocation',
  )
  assert.equal(f.server.aiDoors.ensureOpen(replacement, { id: DOOR_ID, location: [6, 5] }).code, 'OUT_OF_RANGE')
  assert.equal(f.door.open, false)
})
test('autonomous opening publishes a world mutation without a player command and pending saves never replay completed hooks', async t => {
  const f = await fixture(t, 'run')
  assert.equal(
    (
      await f.command('companion-order', {
        targetId: SENTINEL_ID,
        order: 'follow',
        expectedRevision: f.server.revision,
      })
    ).ok,
    true,
  )
  const commandId = f.server.lastCommandId,
    initialFloor = f.server.mutationRevision
  let pending
  for (let i = 0; i < 32; i++) {
    f.ticks()
    const brain = f.server.ai.snapshot().brains[0]
    if (brain.pendingDoor) {
      pending = f.server.createCheckpoint()
      break
    }
  }
  assert.ok('maps' in pending.ai)
  assert.ok(pending)
  assert.equal(pending.version, 91)
  assert.equal(pending.ai.version, 2)
  assert.equal(pending.ai.maps[0].state.version, 4)
  assert.equal(f.door.open, false)
  assert.equal(f.server.lastCommandId, commandId)
  assert.equal(f.server.mutationRevision, initialFloor, 'approach poses do not expire unrelated views')
  f.ticks()
  assert.equal(f.door.open, true)
  assert.ok(f.server.mutationRevision > initialFloor)
  assert.equal(f.server.lastCommandId, commandId)
  const done = f.server.createCheckpoint(),
    count = done.scripts.engine.attachments[`${DOOR_ID}#3`].counters[0]
  assert.ok('maps' in done.ai)
  assert.equal(count, 1)
  assert.equal(done.ai.maps[0].state.brains[0].pendingDoor, null)
  const disabled = f.server.scripts.engine.snapshot()
  disabled.off[SENTINEL_ID] = true
  f.server.scripts.engine.prepareRestore(disabled).commit()
  assert.equal(f.actor.scriptOff, true)
  f.server.applyCheckpoint(f.server.validateCheckpoint(pending))
  assert.equal(f.door.open, false)
  assert.equal(f.actor.scriptOff, false, 'pending capability validation uses saved Off state, not the live actor')
  f.ticks()
  assert.equal(f.door.open, true)
  assert.equal(f.server.scripts.snapshot().engine.attachments[`${DOOR_ID}#3`].counters[0], 1)
  f.server.applyCheckpoint(f.server.validateCheckpoint(done))
  f.ticks(4)
  assert.equal(f.server.scripts.snapshot().engine.attachments[`${DOOR_ID}#3`].counters[0], 1)
  const invalid = structuredClone(pending)
  invalid.ai.maps[0].state.brains[0].pendingDoor.id = 'unknown-door'
  assert.throws(() => f.server.validateCheckpoint(invalid), { code: 'CHECKPOINT_INVALID' })
})
