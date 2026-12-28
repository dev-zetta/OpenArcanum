// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
import type { ItemEntity, Position } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION: version } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { removeOwnedGroundOrder } = require('./fixtures/legacy-owned-ground.cts') as {
  removeOwnedGroundOrder: import('./fixtures/legacy-owned-ground.cts').RemoveOwnedGroundOrder
}
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const {
  MAP_ID,
  RECYCLER_ID,
  GROUND_ITEM_ID,
  GROUND_ITEM_LABEL,
  BOX_ID,
  TOKEN_ID,
  TOKEN_LABEL,
  KEY_ID,
  PRIZE_ID,
  PRIZE_LABEL,
} = require('../../../examples/inventory-workshop/generate.cts')

const root = path.resolve(__dirname, '../../..')
let rulesVersion: string
// Socket payloads are deliberately inspected as untrusted wire values rather
// than borrowing the server's private checkpoint or inventory implementation.
type Wire = any
interface Client {
  socket: ReturnType<typeof io>
  snapshots: Wire[]
  presentations: Wire[]
  invalidations: Wire[]
  events: { kind: 'snapshot' | 'inventory-invalidated'; value: Wire }[]
  nextId: number
}
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number
let readNativeContainers: typeof import('../dist-types/shared/entity/NativeContainerProjection').readNativeContainerSnapshot
let containerDocumentText: typeof import('../dist-types/shared/entity/NativeContainerPresentation').nativeContainerDocumentText

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents:
        "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {CHECKPOINT_RULES_VERSION} from './server/authority/ContentIdentity';\n" +
        "export {readNativeContainerSnapshot} from './shared/entity/NativeContainerProjection';\n" +
        "export {nativeContainerDocumentText} from './shared/entity/NativeContainerPresentation';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'item-lifecycle-network-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as unknown as { _nodeModulePaths(directory: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
  rulesVersion = compiled.exports.CHECKPOINT_RULES_VERSION
  readNativeContainers = compiled.exports.readNativeContainerSnapshot
  containerDocumentText = compiled.exports.nativeContainerDocumentText
})

type Hook = 'destroy-veto' | 'remove-skip' | 'remove-fault'
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
async function installHooks(dataPath: string, hook: Hook) {
  const manifestPath = path.join(dataPath, 'scripts/manifest.json')
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  const bindingsPath = path.join(dataPath, 'rules/ScriptBindings.json')
  const bindings = JSON.parse(await fs.readFile(bindingsPath, 'utf8'))
  const slots: Record<number, object> = {}
  for (const [slot, name] of [
    [2, 'destroy'],
    [28, 'remove'],
  ] as const) {
    const body = `ctx.attachment.counter(0).value++;
      ctx.shared.data.hookOrder=(ctx.shared.data.hookOrder??'')+'${name}';
      ctx.shared.data.${name}Triggerer=ctx.triggerer.id;
      ctx.shared.data.${name}Attachee=ctx.attachee.id;
      ctx.shared.data.${name}Destroyed=ctx.game.isDestroyed(ctx.attachee);
      ctx.ui.message('${name} lifecycle hook private',ctx.attachee.id);
      ${slot === 28 && hook === 'remove-fault' ? 'ctx.game.actions.getStoryState(ctx.localNumber(0));' : ''}
      return {kind:'${(slot === 2 && hook === 'destroy-veto') || (slot === 28 && hook === 'remove-skip') ? 'skip-default' : 'run-default'}'};`
    const source = `export default {id:'owned:lifecycle-${name}',name:'Owned lifecycle ${name}',realm:'server',entryPoints:{0(ctx){${body}}}};`
    const compiled = source.replace('export default', 'module.exports=')
    await fs.writeFile(path.join(dataPath, 'scripts', `lifecycle-${name}.ts`), source)
    await fs.writeFile(path.join(dataPath, 'scripts', `lifecycle-${name}.cjs`), compiled)
    manifest.scripts.push({
      id: `owned:lifecycle-${name}`,
      realm: 'server',
      source: `lifecycle-${name}.ts`,
      compiled: `lifecycle-${name}.cjs`,
      sourceSha256: hash(source),
      sha256: hash(compiled),
    })
    slots[slot] = { scriptId: `owned:lifecycle-${name}`, flags: 0, counters: [0, 0, 0, 0] }
  }
  bindings.objects[GROUND_ITEM_ID] = slots
  await fs.writeFile(manifestPath, JSON.stringify(manifest))
  await fs.writeFile(bindingsPath, JSON.stringify(bindings))
}

async function fixture(t: import('node:test').TestContext, hook?: Hook, mutate?: (dataPath: string) => Promise<void>) {
  const dataPath = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-item-lifecycle-network-'))
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), dataPath, { recursive: true })
  await removeOwnedGroundOrder(dataPath)
  if (hook) await installHooks(dataPath, hook)
  if (mutate) await mutate(dataPath)
  const servers: AuthorityServer[] = [],
    clients: Client[] = []
  t.after(async () => {
    for (const client of clients) client.socket.disconnect()
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(dataPath, { recursive: true, force: true })
  })
  async function start() {
    const server = make({ dataPath, mapId: MAP_ID, tickMs: 20 })
    servers.push(server)
    const session = await server.start()
    async function connect(role: 'owner' | 'observer' = 'owner') {
      const socket = io(session.url, {
        auth: { version, token: role === 'owner' ? session.ownerToken : session.observerToken },
        transports: ['websocket'],
        autoConnect: false,
        reconnection: false,
        forceNew: true,
        timeout: 2000,
      })
      const client: Client = { socket, snapshots: [], presentations: [], invalidations: [], events: [], nextId: 1 }
      clients.push(client)
      socket.on('authority:snapshot', value => {
        client.snapshots.push(value)
        client.events.push({ kind: 'snapshot', value })
      })
      socket.on('authority:presentation', value => client.presentations.push(value))
      socket.on('authority:inventory-invalidated', value => {
        client.invalidations.push(value)
        client.events.push({ kind: 'inventory-invalidated', value })
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      return client
    }
    return { server, connect }
  }
  return { dataPath, start, ...(await start()) }
}

const join = (client: Client): Promise<Wire> => client.socket.timeout(3000).emitWithAck('authority:join', { version })
function command(client: Client, type: string, fields: object = {}, id = client.nextId++): Promise<Wire> {
  return client.socket.timeout(3000).emitWithAck('authority:command', { version, id, actorId: '0', type, ...fields })
}
const actor = (snapshot: Wire) => snapshot.actors.find((value: Wire) => value.id === '0')
async function snapshotWhere(client: Client, predicate: (snapshot: Wire) => boolean, timeout = 8000): Promise<Wire> {
  const existing = client.snapshots.find(predicate)
  if (existing) return existing
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer)
      client.socket.off('authority:snapshot', receive)
    }
    const receive = (value: Wire) => {
      if (predicate(value)) {
        cleanup()
        resolve(value)
      }
    }
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('Expected item lifecycle snapshot did not arrive'))
    }, timeout)
    client.socket.on('authority:snapshot', receive)
  })
}
async function settle(client: Client, type: string, fields: object = {}): Promise<Wire> {
  const result = await command(client, type, fields)
  if (!result.ok || result.status !== 'accepted') return result
  const snapshot = await snapshotWhere(
    client,
    value => actor(value).lastCommand?.id === result.id && !actor(value).movement,
  )
  const last = actor(snapshot).lastCommand
  return { ...result, ...last, ok: last.status === 'completed', revision: snapshot.revision }
}
async function complete(client: Client, type: string, fields: object = {}) {
  const result = await settle(client, type, fields)
  assert.equal(result.ok, true, result.message)
  return result
}
async function pickUp(server: AuthorityServer, owner: Client) {
  await complete(owner, 'use', { targetId: GROUND_ITEM_ID })
  const picked = await command(owner, 'pickup', { targetId: GROUND_ITEM_ID, expectedRevision: server.revision })
  assert.equal(picked.ok, true, picked.message)
  assert.equal(
    picked.result.inventory.items.some((row: Wire) => row.id === GROUND_ITEM_ID),
    true,
  )
  return picked
}
const entity = (server: AuthorityServer): ItemEntity => {
  const rows = [...server.map.entityManager.entities.values()].filter(row => row.sourcePath === GROUND_ITEM_ID)
  assert.equal(rows.length, 1, 'the authored stable object remains registered exactly once')
  return rows[0] as ItemEntity
}
const lifecycle = (location: Position, destroyed: boolean) => ({
  version: 1,
  objects: [{ id: GROUND_ITEM_ID, mapId: MAP_ID, location, destroyed }],
})
function publicState(snapshot: Wire) {
  assert.equal(snapshot.version, version)
  assert.deepEqual(Object.keys(snapshot.itemLifecycle).sort(), ['objects', 'version'])
  assert.equal(snapshot.itemLifecycle.version, 1)
  assert.equal(snapshot.itemLifecycle.objects.length, 1)
  for (const row of snapshot.itemLifecycle.objects) {
    assert.deepEqual(Object.keys(row).sort(), ['destroyed', 'id', 'location', 'mapId'])
    assert.equal(row.id, GROUND_ITEM_ID)
    assert.equal(row.mapId, MAP_ID)
    assert.equal(typeof row.destroyed, 'boolean')
    assert.ok(Array.isArray(row.location) && row.location.length === 2 && row.location.every(Number.isSafeInteger))
  }
  const nativeContainers = readNativeContainers(snapshot.nativeContainers)
  for (const template of nativeContainers.templates) {
    assert.equal(
      template.templateHash,
      hash(containerDocumentText(template.document)),
      'public Container template has its canonical hash',
    )
  }
  const text = JSON.stringify(snapshot)
  for (const value of [TOKEN_ID, TOKEN_LABEL, KEY_ID, PRIZE_ID, PRIZE_LABEL])
    assert.equal(text.includes(value), false, 'private held/container identity leaked')
  // The strict wire codec admits public rendering name metadata in this exact
  // template field. Keep every other field, and the full identity scan above.
  const fieldText = JSON.stringify({
    ...snapshot,
    nativeContainers: {
      ...nativeContainers,
      templates: nativeContainers.templates.map(template => {
        const { nameIndex: _approvedTemplateName, ...Base } = template.document.Base
        return { ...template, document: { ...template.document, Base } }
      }),
    },
  })
  for (const key of [
    'inventory',
    'ownership',
    'parent',
    'slot',
    'invLocation',
    'nameIndex',
    'nameId',
    'keyId',
    'canDrop',
    'weight',
    'hookOrder',
    'destroyTriggerer',
  ]) {
    assert.equal(fieldText.includes(`"${key}":`), false, `public snapshot exposed ${key}`)
  }
  if (!snapshot.groundItems.some((row: Wire) => row.id === GROUND_ITEM_ID)) {
    const { itemLifecycle: _approvedKnownObject, ...floorAndActions } = snapshot
    const publicActions = JSON.stringify(floorAndActions)
    assert.equal(
      publicActions.includes(GROUND_ITEM_ID),
      false,
      'a held or destroyed public object appears only in its approved lifecycle roster',
    )
    assert.equal(
      publicActions.includes(GROUND_ITEM_LABEL),
      false,
      'floor and action summaries do not expose the private held item label',
    )
  }
}
function rejection(result: Wire, code: string) {
  assert.equal(result.ok, false)
  assert.equal(result.code, code)
  assert.equal(result.version, version)
}
function privateInvalidations(client: Client, count: number) {
  assert.equal(client.invalidations.length, count)
  for (const value of client.invalidations) {
    assert.deepEqual(
      Object.keys(value).sort(),
      ['epoch', 'revision', 'version'],
      'the private refresh event carries no item/holder identities',
    )
    assert.equal(value.version, version)
    assert.ok(Number.isSafeInteger(value.epoch) && value.epoch >= 0)
    assert.ok(Number.isSafeInteger(value.revision) && value.revision >= 0)
    const index = client.events.findIndex(event => event.kind === 'inventory-invalidated' && event.value === value)
    const previous = client.events
      .slice(0, index)
      .filter(event => event.kind === 'snapshot')
      .at(-1)?.value
    assert.ok(previous, 'an owner receives the committed snapshot before the private invalidation')
    assert.equal(previous.revision, value.revision)
    assert.equal(previous.scriptEpoch, value.epoch)
  }
}
async function inventory(client: Client) {
  const result = await command(client, 'inventory')
  assert.equal(result.ok, true, result.message)
  return result.result
}
function preservedObject(server: AuthorityServer, expected: ItemEntity, destroyed: boolean, location?: Position) {
  assert.equal(entity(server), expected)
  assert.equal(expected.base.prototype, 900007)
  assert.equal(expected.sourcePath, GROUND_ITEM_ID)
  assert.equal(expected.base.flags.has('Destroyed'), destroyed)
  assert.equal(expected.base.flags.has('Off'), false, 'destruction is not an Off alias')
  if (destroyed) {
    assert.equal(expected.ground, false)
    assert.equal(expected.item.parent, null)
    assert.equal(expected.item.invLocation, -1)
    assert.equal(expected.base.flags.has('Inventory'), false)
    assert.deepEqual([expected.base.offset?.x, expected.base.offset?.y], [0, 0])
    if (location) assert.deepEqual([expected.base.location.x, expected.base.location.y], location)
  }
}
async function save(client: Client, dataPath: string): Promise<Wire> {
  const result = await command(client, 'save')
  assert.equal(result.ok, true, result.message)
  const value = JSON.parse(await fs.readFile(path.join(dataPath, 'saves/local-checkpoint.json'), 'utf8'))
  assert.equal(value.version, checkpointSchemaVersion)
  assert.equal(value.rulesVersion, rulesVersion)
  assert.equal(Object.hasOwn(value.scripts.engine, 'destroyed'), false, 'ownership alone persists tombstones')
  return value
}
async function load(client: Client, dataPath: string, checkpoint: Wire) {
  await fs.writeFile(path.join(dataPath, 'saves/local-checkpoint.json'), JSON.stringify(checkpoint))
  const result = await command(client, 'load')
  assert.equal(result.ok, true, result.message)
  return result
}

test('public lifecycle privacy audit permits only canonical Container template name metadata', () => {
  // A detached wire fixture exercises the privacy audit without loading a
  // world or granting the template any Container gameplay capability.
  const document = {
    Base: {
      type: 'Container',
      prototype: 3043,
      flags: ['Dynamic'],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: 9017,
      descIndex: 9017,
    },
    Visual: {
      classes: {
        current: {
          type: 'Container',
          artIdentityVersion: 1,
          resourcePath: 'Original/container/workshop_pile',
          rawId: 0x70000000,
          stage: 'North',
          rotation: 0,
          frame: 0,
          palette: 0,
          variant: 0,
          flipped: false,
          originalFlags: 0,
        },
      },
      render: { flags: [] },
    },
  }
  const templateHash = hash(containerDocumentText(document))
  const snapshot: Wire = {
    version,
    itemLifecycle: lifecycle([4, 7], false),
    groundItems: [{ id: GROUND_ITEM_ID }],
    nativeContainers: {
      version: 1,
      templates: [{ prototypeId: 3043, type: 'Container', templateHash, document }],
      objects: [
        {
          id: 'authority:container:1',
          prototypeId: 3043,
          templateHash,
          mapId: MAP_ID,
          location: [3, 9],
          offset: [0, 0],
          wading: false,
          state: 'visible',
        },
      ],
    },
  }
  assert.doesNotThrow(() => publicState(snapshot))
  const rejected: [string, (value: Wire) => void, RegExp][] = [
    [
      'private Base inventory',
      value => {
        value.nativeContainers.templates[0].document.Base.inventory = []
      },
      /Invalid authoritative native container/,
    ],
    [
      'private Container component',
      value => {
        value.nativeContainers.templates[0].document.Container = { inventory: [] }
      },
      /Invalid authoritative native container/,
    ],
    [
      'private object parent',
      value => {
        value.nativeContainers.objects[0].parent = '0'
      },
      /Invalid authoritative native container/,
    ],
    [
      'unapproved nameIndex placement',
      value => {
        value.nameIndex = 9017
      },
      /public snapshot exposed nameIndex/,
    ],
    [
      'noncanonical template hash',
      value => {
        value.nativeContainers.templates[0].templateHash = '0'.repeat(64)
        value.nativeContainers.objects[0].templateHash = '0'.repeat(64)
      },
      /canonical hash/,
    ],
    [
      'private identity inside approved scalar metadata',
      value => {
        const template = value.nativeContainers.templates[0]
        template.document.Base.category = TOKEN_ID
        template.templateHash = hash(containerDocumentText(template.document))
        value.nativeContainers.objects[0].templateHash = template.templateHash
      },
      /private held\/container identity leaked/,
    ],
  ]
  for (const [name, mutate, message] of rejected) {
    const forged = structuredClone(snapshot)
    mutate(forged)
    assert.throws(() => publicState(forged), message, name)
  }
})

test('actual recycler Use consumes only a legitimately picked-up NAME and restores live/tombstone identity on same and fresh socket hosts', {
  timeout: 30000,
}, async t => {
  const f = await fixture(t),
    owner = await f.connect(),
    observer = await f.connect('observer')
  const first = await join(owner)
  await join(observer)
  assert.deepEqual(first.snapshot.itemLifecycle, lifecycle([4, 7], false))
  assert.equal(
    first.snapshot.scriptTargets.some((row: Wire) => row.id === RECYCLER_ID),
    true,
  )
  const object = entity(f.server),
    base = object.base,
    item = object.item
  const authored = await fs.readFile(path.join(f.dataPath, GROUND_ITEM_ID))
  const untouched = await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.deepEqual(untouched.result, { kind: 'script', targetId: RECYCLER_ID, defaultAction: 'skip' })
  assert.deepEqual((await inventory(owner)).items, [])
  assert.equal(f.server.ownership.isDestroyed(GROUND_ITEM_ID), false)
  privateInvalidations(owner, 0)
  privateInvalidations(observer, 0)
  assert.match(owner.presentations.at(-1).text, /Pick up the nearby workshop pebble/)
  const picked = await pickUp(f.server, owner)
  const live = await save(owner, f.dataPath)
  assert.deepEqual(live.ownership.destroyed, [])
  assert.equal(live.ownership.items.find((row: Wire) => row.id === GROUND_ITEM_ID).parent, '16086.json')
  const used = await complete(owner, 'use', { targetId: RECYCLER_ID })
  const playerLocation = actor(f.server.getSnapshot()).location
  const dropLocation: Position = [playerLocation[0], playerLocation[1]]
  assert.doesNotThrow(
    () => f.server.ownership.validateCurrent(),
    'the complete ownership ledger remains valid after destruction',
  )
  assert.deepEqual((await inventory(owner)).items, [])
  privateInvalidations(owner, 1)
  privateInvalidations(observer, 0)
  assert.deepEqual(f.server.getSnapshot()!.groundItems, [])
  preservedObject(f.server, object, true, dropLocation)
  assert.equal(object.base, base)
  assert.equal(object.item, item)
  assert.match(owner.presentations.at(-1).text, /station recycled your pebble/)
  const destroyedPublic = await snapshotWhere(
    observer,
    row => row.revision >= used.revision && row.itemLifecycle.objects[0].destroyed,
  )
  assert.deepEqual(destroyedPublic.itemLifecycle, lifecycle(dropLocation, true))
  const destroyed = await save(owner, f.dataPath)
  assert.deepEqual(destroyed.ownership.destroyed, [{ id: GROUND_ITEM_ID, location: dropLocation }])
  assert.deepEqual(
    destroyed.ownership.items.find((row: Wire) => row.id === GROUND_ITEM_ID),
    {
      id: GROUND_ITEM_ID,
      parent: null,
      groundLocation: null,
      nativePose: { mapId: MAP_ID, location: dropLocation, offset: [0, 0] },
    },
  )
  assert.equal(destroyed.scripts.engine.shared.variables['lifecycle:0'], 1)
  const beforeRetry = JSON.stringify(f.server.ownership.checkpointStates())
  rejection(await command(owner, 'use', { targetId: RECYCLER_ID }, used.id), 'REPLAYED_COMMAND')
  rejection(
    await command(owner, 'pickup', { targetId: GROUND_ITEM_ID, expectedRevision: picked.revision }),
    'STALE_REVISION',
  )
  rejection(
    await command(owner, 'pickup', { targetId: GROUND_ITEM_ID, expectedRevision: f.server.revision }),
    'UNKNOWN_TARGET',
  )
  await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.match(owner.presentations.at(-1).text, /already been recycled/)
  assert.equal(JSON.stringify(f.server.ownership.checkpointStates()), beforeRetry)
  privateInvalidations(owner, 1)
  privateInvalidations(observer, 0)

  await load(owner, f.dataPath, live)
  preservedObject(f.server, object, false)
  assert.deepEqual(
    (await inventory(owner)).items.map((row: Wire) => row.id),
    [GROUND_ITEM_ID],
  )
  privateInvalidations(owner, 2)
  privateInvalidations(observer, 0)
  await load(owner, f.dataPath, destroyed)
  preservedObject(f.server, object, true, dropLocation)
  assert.deepEqual((await inventory(owner)).items, [])
  privateInvalidations(owner, 3)
  privateInvalidations(observer, 0)
  assert.deepEqual(
    await fs.readFile(path.join(f.dataPath, GROUND_ITEM_ID)),
    authored,
    'live asset bytes are never rewritten',
  )
  for (const snapshot of [...owner.snapshots, ...observer.snapshots]) publicState(snapshot)
  assert.deepEqual(observer.presentations, [], 'script text and hook details are private owner effects')

  await f.server.stop()
  for (const checkpoint of [live, destroyed]) {
    await fs.writeFile(path.join(f.dataPath, 'saves/local-checkpoint.json'), JSON.stringify(checkpoint))
    const fresh = await f.start(),
      freshOwner = await fresh.connect(),
      freshObserver = await fresh.connect('observer')
    await join(freshOwner)
    await join(freshObserver)
    const freshObject = entity(fresh.server)
    assert.notEqual(freshObject, object)
    const restored = await command(freshOwner, 'load')
    assert.equal(restored.ok, true, restored.message)
    const isDestroyed = checkpoint.ownership.destroyed.length !== 0
    preservedObject(fresh.server, freshObject, isDestroyed, isDestroyed ? dropLocation : undefined)
    assert.deepEqual(
      (await inventory(freshOwner)).items.map((row: Wire) => row.id),
      isDestroyed ? [] : [GROUND_ITEM_ID],
    )
    assert.deepEqual(fresh.server.ownership.checkpointStates(), checkpoint.ownership)
    privateInvalidations(freshOwner, isDestroyed ? 1 : 0)
    privateInvalidations(freshObserver, 0)
    for (const snapshot of [...freshOwner.snapshots, ...freshObserver.snapshots, (await join(freshObserver)).snapshot])
      publicState(snapshot)
    assert.deepEqual(freshObserver.presentations, [])
    await fresh.server.stop()
  }
})

test('recycling preserves an unrelated held token while observers receive only the approved public item lifecycle projection', {
  timeout: 16000,
}, async t => {
  const f = await fixture(t),
    owner = await f.connect(),
    observer = await f.connect('observer')
  await join(owner)
  await join(observer)
  await complete(owner, 'use', { targetId: BOX_ID })
  const taken = await command(owner, 'take-all', { targetId: BOX_ID, expectedRevision: f.server.revision })
  assert.equal(taken.ok, true, taken.message)
  assert.equal(
    taken.result.inventory.items.some((row: Wire) => row.id === TOKEN_ID),
    true,
  )
  await pickUp(f.server, owner)
  await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.deepEqual(
    (await inventory(owner)).items.map((row: Wire) => row.id),
    [TOKEN_ID],
  )
  privateInvalidations(owner, 1)
  privateInvalidations(observer, 0)
  const late = await f.connect('observer')
  publicState((await join(late)).snapshot)
  for (const snapshot of [...owner.snapshots, ...observer.snapshots, ...late.snapshots]) publicState(snapshot)
  assert.deepEqual(observer.presentations, [])
  assert.deepEqual(late.presentations, [])
  privateInvalidations(late, 0)
})

test('Destroy2 veto keeps ownership and commits only permitted hook effects; RemoveItem28 SkipDefault cannot veto deletion', {
  timeout: 22000,
}, async t => {
  for (const hook of ['destroy-veto', 'remove-skip'] as const) {
    const f = await fixture(t, hook),
      owner = await f.connect(),
      observer = await f.connect('observer')
    await join(owner)
    await join(observer)
    await pickUp(f.server, owner)
    const object = entity(f.server)
    await complete(owner, 'use', { targetId: RECYCLER_ID })
    const state = f.server.scripts.snapshot().engine
    const data = state.shared.data.owned.value
    const destroyed = hook === 'remove-skip'
    assert.equal(data.hookOrder, destroyed ? 'destroyremove' : 'destroy')
    assert.equal(data.destroyTriggerer, GROUND_ITEM_ID)
    assert.equal(data.destroyAttachee, GROUND_ITEM_ID)
    assert.equal(data.destroyDestroyed, false)
    assert.equal(state.attachments[`${GROUND_ITEM_ID}#2`].counters[0], 1)
    assert.equal(state.attachments[`${GROUND_ITEM_ID}#28`].counters[0], destroyed ? 1 : 0)
    if (destroyed) {
      assert.equal(data.removeTriggerer, '0')
      assert.equal(data.removeAttachee, GROUND_ITEM_ID)
      assert.equal(data.removeDestroyed, false, 'RemoveItem notification precedes the Destroyed flag')
    }
    assert.deepEqual(
      (await inventory(owner)).items.map((row: Wire) => row.id),
      destroyed ? [] : [GROUND_ITEM_ID],
    )
    privateInvalidations(owner, destroyed ? 1 : 0)
    privateInvalidations(observer, 0)
    preservedObject(f.server, object, destroyed)
    assert.equal(f.server.ownership.isDestroyed(GROUND_ITEM_ID), destroyed)
    assert.equal(
      owner.presentations.filter(row => row.text.includes('lifecycle hook private')).length,
      destroyed ? 2 : 1,
    )
    assert.deepEqual(observer.presentations, [])
    for (const snapshot of [...owner.snapshots, ...observer.snapshots]) publicState(snapshot)
  }
})

test('late RemoveItem hook failure rolls back the same draft inventory, tombstone, counters and private effects', {
  timeout: 16000,
}, async t => {
  const f = await fixture(t, 'remove-fault'),
    owner = await f.connect(),
    observer = await f.connect('observer')
  await join(owner)
  await join(observer)
  await pickUp(f.server, owner)
  // Approach through a normal Use first: the failing action may walk to the
  // station, but none of its staged lifecycle or presentation effects commit.
  const object = entity(f.server),
    base = object.base,
    item = object.item
  const before = f.server.ownership.checkpointStates()
  const state = f.server.scripts.snapshot().engine
  const presentationCount = owner.presentations.length
  const failure = await settle(owner, 'use', { targetId: RECYCLER_ID })
  rejection(failure, 'SCRIPT_FAULT')
  assert.match(failure.message, /getStoryState/)
  assert.deepEqual(f.server.ownership.checkpointStates(), before)
  assert.deepEqual(
    (await inventory(owner)).items.map((row: Wire) => row.id),
    [GROUND_ITEM_ID],
  )
  preservedObject(f.server, object, false)
  assert.equal(object.base, base)
  assert.equal(object.item, item)
  const after = f.server.scripts.snapshot().engine
  assert.deepEqual(after.shared, state.shared)
  assert.deepEqual(after.players, state.players)
  assert.deepEqual(after.attachments, state.attachments)
  assert.deepEqual(after.scheduled, state.scheduled)
  assert.equal(owner.presentations.length, presentationCount)
  privateInvalidations(owner, 0)
  privateInvalidations(observer, 0)
  assert.deepEqual(observer.presentations, [])
  rejection(await command(owner, 'use', { targetId: RECYCLER_ID }, failure.id), 'REPLAYED_COMMAND')
  const checkpoint = await save(owner, f.dataPath)
  assert.deepEqual(checkpoint.ownership.destroyed, [])
  for (const snapshot of [...owner.snapshots, ...observer.snapshots]) publicState(snapshot)
})

test('an initially private container item is legitimately acquired and consumed without entering public lifecycle state', {
  timeout: 16000,
}, async t => {
  const f = await fixture(t, undefined, async dataPath => {
    // This disposable owned source keeps the original reciprocal container
    // inventory. Only its authored whole Generic lifecycle is opted in; the
    // player still has to approach the box and take the item normally.
    const filename = path.join(dataPath, 'Prototypes/Generic/900003.json')
    const token = JSON.parse(await fs.readFile(filename, 'utf8'))
    const pebble = JSON.parse(await fs.readFile(path.join(dataPath, 'Prototypes/Generic/900007.json'), 'utf8'))
    token.Item.groundTransferSupported = true
    token.Visual = pebble.Visual
    await fs.writeFile(filename, JSON.stringify(token))
    const source = `export default {id:'owned:private-recycler',name:'Owned private recycler',realm:'server',entryPoints:{0(ctx){ctx.game.destroyItemNamed(${token.Base.nameIndex},ctx.triggerer);return {kind:'skip-default'};}}};`
    const compiled = source.replace('export default', 'module.exports=')
    await fs.writeFile(path.join(dataPath, 'scripts/private-recycler.ts'), source)
    await fs.writeFile(path.join(dataPath, 'scripts/private-recycler.cjs'), compiled)
    const manifestPath = path.join(dataPath, 'scripts/manifest.json')
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
    manifest.scripts.push({
      id: 'owned:private-recycler',
      realm: 'server',
      source: 'private-recycler.ts',
      compiled: 'private-recycler.cjs',
      sourceSha256: hash(source),
      sha256: hash(compiled),
    })
    await fs.writeFile(manifestPath, JSON.stringify(manifest))
    const bindingsPath = path.join(dataPath, 'rules/ScriptBindings.json')
    const bindings = JSON.parse(await fs.readFile(bindingsPath, 'utf8'))
    bindings.objects[RECYCLER_ID][1].scriptId = 'owned:private-recycler'
    await fs.writeFile(bindingsPath, JSON.stringify(bindings))
  })
  const owner = await f.connect(),
    observer = await f.connect('observer')
  const joined = await join(owner)
  await join(observer)
  const publicRoster = joined.snapshot.itemLifecycle
  assert.equal(
    publicRoster.objects.some((row: Wire) => row.id === TOKEN_ID),
    false,
  )
  const token = [...f.server.map.entityManager.entities.values()].find(row => row.sourcePath === TOKEN_ID) as ItemEntity
  assert.equal(token.item.parent, BOX_ID)
  await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.equal(token.base.flags.has('Destroyed'), false, 'a NAME search cannot remotely consume a container item')
  privateInvalidations(owner, 0)
  await complete(owner, 'use', { targetId: BOX_ID })
  const taken = await command(owner, 'take-all', { targetId: BOX_ID, expectedRevision: f.server.revision })
  assert.equal(taken.ok, true, taken.message)
  assert.deepEqual(
    taken.result.inventory.items.map((row: Wire) => row.id),
    [TOKEN_ID],
  )
  assert.equal(token.item.parent, '16086.json')
  privateInvalidations(owner, 0)
  await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.deepEqual((await inventory(owner)).items, [], 'the owner refresh sees the consumed private item removed')
  assert.equal(token.base.flags.has('Destroyed'), true)
  assert.equal(token.item.parent, null)
  assert.equal(
    f.server.map.entityManager.entities.get(token.id),
    token,
    'the private stable identity remains registered',
  )
  assert.deepEqual(
    f.server.getSnapshot()!.itemLifecycle,
    publicRoster,
    'private destruction does not expand or alter the public item roster',
  )
  privateInvalidations(owner, 1)
  privateInvalidations(observer, 0)
  await complete(owner, 'use', { targetId: RECYCLER_ID })
  assert.deepEqual((await inventory(owner)).items, [])
  privateInvalidations(owner, 1)
  privateInvalidations(observer, 0)
  const late = await f.connect('observer')
  publicState((await join(late)).snapshot)
  privateInvalidations(late, 0)
  for (const snapshot of [...owner.snapshots, ...observer.snapshots, ...late.snapshots]) publicState(snapshot)
  assert.deepEqual(observer.presentations, [])
  assert.deepEqual(late.presentations, [])
})
