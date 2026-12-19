import type {
  AuthorityEntity,
  AuthorityMap,
  ActorEntity,
  VisualFrame,
} from '../dist-types/server/authority/AuthorityTypes'
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { MAP_ID, DOOR_ID } = require('../../../examples/perception-workshop/generate.cts') as {
  MAP_ID: string
  DOOR_ID: string
}
const root = path.resolve(__dirname, '../../..')
let engine: {
  VERSION: typeof import('../src/shared/AuthorityProtocol').AUTHORITY_PROTOCOL_VERSION
  Doors: typeof import('../dist-types/server/authority/DoorInteractions').default
  Location: typeof import('../dist-types/shared/Location').default
  Flags: typeof import('../dist-types/shared/Flags').default
  createAuthorityServer: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
}
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export {default as Doors} from './server/authority/DoorInteractions'; export {default as Location} from './shared/Location'; export {default as Flags} from './shared/Flags'; export {createAuthorityServer} from './server/authority/AuthorityServer';export {AUTHORITY_PROTOCOL_VERSION as VERSION} from './shared/AuthorityProtocol';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'original-door-test.ts',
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
  engine = compiled.exports
})
const aid = (rotation = 0, frame = 0, door = true) =>
  (0x30000000 | (door ? 0x400 : 0) | (rotation << 11) | (frame << 14)) >>> 0
const visual = (rotation = 0, frame = 0, door = true): VisualFrame => ({
  type: 'Portal',
  artIdentityVersion: 1,
  rawId: aid(rotation, frame, door),
  rotation: 0,
  stage: 'North',
  frame,
})
function flags(names: string[] = []) {
  const value = new engine.Flags()
  value.set(names)
  return value
}
function fixture(current: VisualFrame, portalFlags: string[] = [], baseFlags: string[] = [], sourceWindows = false) {
  const map = {
    id: 'Owned',
    width: 1,
    height: 1,
    entityManager: { entities: new Map() },
    isTileBlocked: () => false,
    pathFind: { findPath: () => [] },
  } as unknown as AuthorityMap
  const entity: AuthorityEntity = {
    id: 'door',
    sourcePath: 'Owned/Sector/0/0/Portal/door.json',
    map,
    base: { type: 'Portal', prototype: 1001, location: new engine.Location(5, 5), flags: flags(baseFlags) },
    portal: { flags: flags(portalFlags), keyID: 0 },
    visual: { getCurrent: () => current },
  }
  const actor = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, location: new engine.Location(4, 5), flags: flags() },
    critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
  } as ActorEntity
  ;(map.entityManager.entities as typeof map.entityManager.entities & Map<string, unknown>).set(entity.id, entity)
  ;(map.entityManager.entities as typeof map.entityManager.entities & Map<string, unknown>).set(actor.id, actor)
  return { map, entity, actor, doors: new engine.Doors(map, sourceWindows ? { sourceWindows: true } : {}) }
}
test('original doors use raw requested rotation and source frame independently of physical atlas direction', () => {
  for (const rotation of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const descriptor = visual(rotation),
      before = structuredClone(descriptor),
      f = fixture(descriptor),
      state = f.doors.states.get(f.entity.sourcePath)!
    assert.ok(state)
    assert.equal(state.open, false)
    assert.equal(state.artSupported, true)
    assert.equal(state.openFrame, [0, 1, 6, 7].includes(rotation) ? 6 : 3)
    assert.deepEqual(descriptor, before)
    assert.equal(f.entity.portalOpen, false)
  }
  const open = fixture(visual(2, 3))
  assert.equal(open.doors.states.get(open.entity.sourcePath)!.open, true)
  assert.equal(open.entity.portalOpen, true)
})
test('source windows and malformed original descriptors cannot borrow a legacy Door category', () => {
  for (const descriptor of [
    { ...visual(0, 0, false), category: 'Door' },
    { ...visual(), rawId: -1, category: 'Door' },
    { ...visual(), rawId: 0x40000400, category: 'Door' },
    { ...visual(), rawId: undefined, category: 'Door' },
    { ...visual(), type: 'Scenery', category: 'Door' },
  ]) {
    const f = fixture(descriptor)
    assert.equal(f.doors.states.size, 0)
    assert.equal(f.entity.portalOpen, undefined)
  }
  const unsupported = fixture(visual(2, 31))
  assert.equal(
    unsupported.doors.policy(unsupported.doors.states.get(unsupported.entity.sourcePath)!).code,
    'UNSUPPORTED_DOOR',
  )
  assert.equal(unsupported.entity.portalOpen, undefined)
})
test('legacy side/stage descriptors and source flag precedence remain compatible', () => {
  const legacy = fixture({ type: 'Portal', category: 'Door', side: 2, stage: 3 }),
    old = legacy.doors.states.get(legacy.entity.sourcePath)!
  assert.equal(old.open, true)
  assert.equal(old.openFrame, 3)
  const source = fixture(visual(), ['Locked', 'NeverLocked']),
    state = source.doors.states.get(source.entity.sourcePath)!
  assert.deepEqual(source.doors.policy(state), { locked: false })
  const prepared = source.doors.prepare(source.entity.sourcePath, source.actor)
  assert.ok('pending' in prepared)
  const opened = source.doors.apply(prepared.pending, source.actor)
  assert.equal('result' in opened, true)
  assert.equal(source.entity.portalOpen, true)
  assert.deepEqual([...source.entity.portal!.flags], ['Locked', 'NeverLocked'])
})
test('native opt-in Window state keeps its own zero/one frames and never borrows legacy Door identity', () => {
  for (const rotation of [0, 1, 2, 3, 4, 5, 6, 7])
    for (const frame of [0, 1]) {
      const descriptor = visual(rotation, frame, false),
        f = fixture(descriptor, [], [], true),
        state = f.doors.states.get(f.entity.sourcePath)!
      assert.ok(state)
      assert.equal(f.doors.isDoor(f.entity), false)
      assert.equal(state.openFrame, 1)
      assert.equal(state.closedFrame, 0)
      assert.equal(state.open, frame !== 0)
      assert.equal(f.entity.portalOpen, frame !== 0)
      const metadata = f.doors.sourcePortal(f.entity.sourcePath)
      assert.ok(metadata)
      assert.equal(metadata.rawId, aid(rotation, frame, false))
      assert.equal(metadata.openFrame, 1)
      const before = structuredClone(descriptor)
      f.doors.applyCheckpoint(new Map([[f.entity.sourcePath, frame === 0]]))
      assert.equal(f.entity.portalOpen, frame === 0)
      assert.deepEqual(descriptor, before)
    }
  const malformed = fixture({ ...visual(2, 0, false), rawId: -1, category: 'Door' }, [], [], true)
  assert.equal(malformed.doors.states.size, 0)
})
test('original source open/close transactions and checkpoint poses preserve descriptor and component flags', () => {
  const descriptor = visual(6),
    f = fixture(descriptor),
    state = f.doors.states.get(f.entity.sourcePath)!,
    initial = structuredClone(descriptor)
  const prepared = f.doors.prepare(f.entity.sourcePath, f.actor)
  assert.ok('pending' in prepared)
  const open = f.doors.prepareApply(prepared.pending, f.actor)
  assert.ok('transaction' in open)
  open.transaction.apply()
  assert.equal(state.open, true)
  assert.equal(f.entity.portalOpen, true)
  open.transaction.rollback()
  assert.equal(state.open, false)
  assert.equal(f.entity.portalOpen, false)
  f.doors.applyCheckpoint(new Map([[f.entity.sourcePath, true]]))
  assert.equal(state.open, true)
  assert.equal(f.entity.portalOpen, true)
  assert.deepEqual(descriptor, initial)
  assert.deepEqual([...f.entity.portal!.flags], [])
})
async function hostFixture(t: import('node:test').TestContext, sourceDoor = true) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-original-door-'))
  await fs.cp(path.join(root, 'examples/perception-workshop/data'), directory, { recursive: true })
  const file = path.join(directory, DOOR_ID),
    data = JSON.parse(await fs.readFile(file, 'utf8'))
  data.Visual = { classes: { current: visual(2, 0, sourceDoor) } }
  await fs.writeFile(file, JSON.stringify(data))
  const source =
      "export default {id:'owned:original-door',name:'Owned original door',realm:'server',entryPoints:{0(ctx){ctx.attachment.counter(0).value++;ctx.shared.data.used=(ctx.shared.data.used??0)+1;return {kind:'run-default'};}}};",
    compiled = source.replace('export default', 'module.exports='),
    hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
  await fs.mkdir(path.join(directory, 'scripts'))
  await fs.writeFile(path.join(directory, 'scripts/use.ts'), source)
  await fs.writeFile(path.join(directory, 'scripts/use.cjs'), compiled)
  await fs.writeFile(
    path.join(directory, 'scripts/manifest.json'),
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: 'owned:original-door',
          realm: 'server',
          source: 'use.ts',
          compiled: 'use.cjs',
          sourceSha256: hash(source),
          sha256: hash(compiled),
        },
      ],
    }),
  )
  await fs.writeFile(
    path.join(directory, 'rules/ScriptModule.json'),
    JSON.stringify({ format: 'openarcanum-script-module', version: 1, manifest: 'scripts/manifest.json' }),
  )
  await fs.writeFile(
    path.join(directory, 'rules/ScriptBindings.json'),
    JSON.stringify({
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: { [DOOR_ID]: { 1: { scriptId: 'owned:original-door', flags: 0, counters: [0, 0, 0, 0] } } },
    }),
  )
  const server = engine.createAuthorityServer({
    dataPath: directory,
    mapId: MAP_ID,
    checkpointPath: path.join(directory, 'save.json'),
  })
  await server.loadWorld()
  const publications: { room: string; event: string; payload: unknown }[] = []
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, payload: unknown) {
      publications.push({ room: 'socket:owner', event, payload })
    },
  }
  server.io = {
    sockets: { sockets: new Map([['owned-owner', owner]]) },
    close(done: () => void) {
      done()
    },
    to(room: string) {
      return {
        emit(event: string, payload: unknown) {
          publications.push({ room, event, payload })
        },
      }
    },
  } as unknown as AuthorityServer['io']
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const command = (type: 'use' | 'save' | 'load', fields: object = {}) =>
    server.command(owner, { version: engine.VERSION, id: server.lastCommandId + 1, actorId: '0', type, ...fields })
  return { server, command, publications }
}
test('real authoritative Use runs a recovered hook once and opens/closes an original descriptor with correct pose', async t => {
  const { server, command } = await hostFixture(t),
    state = server.doors.states.get(DOOR_ID)!,
    descriptor = state.entity.visual.getCurrent()
  assert.ok(state)
  assert.equal(state.openFrame, 3)
  assert.equal(server.getSnapshot()!.doors.find(row => row.id === DOOR_ID)!.open, false)
  const opened = await command('use', { targetId: DOOR_ID })
  assert.equal(opened.ok, true)
  if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
  assert.equal(server.lastCommand!.status, 'completed')
  assert.equal(state.open, true)
  assert.equal(state.entity.portalOpen, true)
  assert.equal(server.scripts.snapshot().engine.shared.data.owned.value.used, 1)
  assert.equal(server.scripts.snapshot().engine.attachments[`${DOOR_ID}#1`].counters[0], 1)
  assert.equal((await command('save')).ok, true)
  assert.equal((await command('use', { targetId: DOOR_ID })).ok, true)
  assert.equal(state.open, false)
  assert.equal((await command('load')).ok, true)
  assert.equal(state.open, true)
  assert.equal(descriptor.rawId, aid(2))
  assert.equal(descriptor.stage, 'North')
})
test('real authoritative source Window remains excluded even through a legacy prototype Door category', async t => {
  const { server, command } = await hostFixture(t, false)
  assert.equal(server.doors.states.has(DOOR_ID), false)
  const response = await command('use', { targetId: DOOR_ID })
  assert.ok('code' in response)
  assert.equal(response.code, 'UNKNOWN_TARGET')
})
