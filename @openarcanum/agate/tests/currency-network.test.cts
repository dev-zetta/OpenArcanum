// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { generate, MAP_ID, CASHIER_ID, BOX_ID } = require('../../../examples/economy-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let checkpointSchemaVersion: number, version: number
before(async () => {
  const { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION, PROTOCOL_VERSION} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'currency-network-tests.ts',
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
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
  version = compiled.exports.PROTOCOL_VERSION
})
type Client = {
  socket: ReturnType<typeof io>
  nextId: number
  invalidations: any[]
  presentations: any[]
  snapshots: any[]
}
async function fixture(t: import('node:test').TestContext, edit?: (dataPath: string) => Promise<void>) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-currency-network-'))
  const { dataPath } = await generate(directory)
  if (edit) await edit(dataPath)
  const servers: AuthorityServer[] = [],
    clients: Client[] = []
  t.after(async () => {
    for (const client of clients) client.socket.disconnect()
    for (const server of servers.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const start = async () => {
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
      })
      const client: Client = { socket, nextId: 1, invalidations: [], presentations: [], snapshots: [] }
      clients.push(client)
      socket.on('authority:snapshot', value => client.snapshots.push(value))
      socket.on('authority:inventory-invalidated', value => client.invalidations.push(value))
      socket.on('authority:presentation', value => client.presentations.push(value))
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(3000).emitWithAck('authority:join', { version })
      assert.equal(joined.ok, true)
      return client
    }
    return { server, connect }
  }
  return { dataPath, start, ...(await start()) }
}
async function command(client: Client, type: string, fields: object = {}) {
  const result = await client.socket
    .timeout(3000)
    .emitWithAck('authority:command', { version, actorId: '0', id: client.nextId++, type, ...fields })
  if (result.status !== 'accepted') return result
  const last = () => client.snapshots.at(-1)?.actors.find((row: any) => row.id === '0')?.lastCommand
  if (last()?.id === result.id && last()?.status !== 'accepted')
    return { ...result, ...last(), ok: last().status === 'completed' }
  return new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => {
      client.socket.off('authority:snapshot', receive)
      reject(new Error(`Currency ${type} did not finish`))
    }, 10000)
    const receive = (value: any) => {
      const row = value.actors.find((actor: any) => actor.id === '0')?.lastCommand
      if (row?.id === result.id && row.status !== 'accepted') {
        clearTimeout(timer)
        client.socket.off('authority:snapshot', receive)
        resolve({ ...result, ...row, ok: row.status === 'completed' })
      }
    }
    client.socket.on('authority:snapshot', receive)
  })
}
async function use(client: Client) {
  const result = await command(client, 'use', { targetId: CASHIER_ID })
  assert.equal(result.ok, true, result.message)
  return result
}
async function inventory(client: Client) {
  const result = await command(client, 'inventory')
  assert.equal(result.ok, true, result.message)
  return result.result
}
const goldRows = async (client: Client) => (await inventory(client)).items.filter((row: any) => row.type === 'Gold')
const piles = (server: AuthorityServer) =>
  [...server.map.entityManager.entities.values()].filter(row => row.base.type === 'Gold')
async function load(client: Client, dataPath: string, value: unknown) {
  await fs.mkdir(path.join(dataPath, 'saves'), { recursive: true })
  await fs.writeFile(path.join(dataPath, 'saves/local-checkpoint.json'), JSON.stringify(value))
  return command(client, 'load')
}

test('real cashier creates/transfers/spends Gold, publishes only private quantities and restores same/fresh ECS identities', {
  timeout: 45000,
}, async t => {
  const f = await fixture(t),
    owner = await f.connect(),
    observer = await f.connect('observer'),
    initial = f.server.createCheckpoint()
  assert.equal(initial.version, checkpointSchemaVersion)
  assert.equal(initial.currency!.allocator, 1)
  assert.deepEqual(await goldRows(owner), [])
  assert.equal(initial.originalGenerators, null)
  await use(owner)
  assert.equal(f.server.gold!.amount('0'), 37)
  const first = piles(f.server)[0]!,
    components = { base: first.base, item: first.item, gold: first.gold }
  assert.deepEqual(
    (await goldRows(owner)).map((row: any) => row.quantity),
    [37],
  )
  assert.equal((await inventory(owner)).carrying.weight, 0)
  const granted = f.server.createCheckpoint()
  assert.equal(granted.currency!.births.length, 1)
  await use(owner)
  assert.equal(f.server.gold!.amount('0'), 25)
  assert.equal(f.server.gold!.amount(BOX_ID), 12)
  const holder = f.server.ownership.items.get(first.sourcePath)!.entity.item.parent
  assert.equal(holder, '16086.json')
  await use(owner)
  assert.equal(f.server.gold!.amount('0'), 0)
  assert.equal(f.server.ownership.isDestroyed(first.sourcePath), true)
  assert.equal(first.gold!.quantity, 25, 'exhaustion retains its positive source quantity')
  await use(owner)
  assert.equal(f.server.gold!.amount('0'), 4)
  const saved = f.server.createCheckpoint()
  assert.equal(saved.currency!.births.length, 3)
  assert.equal(saved.ownership.destroyed.length, 1)
  assert.strictEqual(first.base, components.base)
  assert.strictEqual(first.item, components.item)
  assert.strictEqual(first.gold, components.gold)
  const second = piles(f.server).find(row => row.item?.parent === '16086.json')!
  const publicText = JSON.stringify(f.server.getSnapshot())
  for (const row of piles(f.server))
    assert.equal(publicText.includes(row.sourcePath), false, 'private Gold IDs must not enter public snapshots')
  assert.equal(observer.invalidations.length, 0)
  assert.equal(observer.presentations.length, 0)
  assert.ok(owner.invalidations.length >= 4)
  assert.ok(owner.invalidations.every(row => Object.keys(row).sort().join(',') === 'epoch,revision,version'))
  assert.ok(owner.presentations.some(row => /37 workshop Gold/.test(row.text)))
  assert.equal((await load(owner, f.dataPath, initial)).ok, true)
  assert.equal(f.server.gold!.amount('0'), 0)
  assert.equal(piles(f.server).length, 3, 'future born identities remain retained while inactive')
  assert.deepEqual(await goldRows(owner), [])
  assert.equal((await load(owner, f.dataPath, saved)).ok, true)
  assert.equal(f.server.gold!.amount('0'), 4)
  assert.strictEqual(
    piles(f.server).find(row => row.sourcePath === second.sourcePath),
    second,
  )
  assert.equal((await load(owner, f.dataPath, granted)).ok, true)
  assert.equal(f.server.gold!.amount('0'), 37)
  assert.strictEqual(
    piles(f.server).find(row => row.sourcePath === first.sourcePath),
    first,
  )
  const fresh = await f.start(),
    freshOwner = await fresh.connect()
  const scheduled = structuredClone(saved)
  scheduled.scripts.engine.nextCall = 2
  scheduled.scripts.engine.scheduled.push({
    id: 'call:1',
    dueMs: scheduled.scripts.engine.clockMs + 800000,
    invocation: {
      scriptId: 'currency:cashier',
      triggererId: '0',
      attacheeId: CASHIER_ID,
      extraId: second.sourcePath,
      playerId: '0',
    },
  })
  assert.equal((await load(freshOwner, f.dataPath, scheduled)).ok, true)
  assert.equal(fresh.server.gold!.amount('0'), 4)
  assert.equal(fresh.server.gold!.amount(BOX_ID), 12)
  assert.deepEqual(fresh.server.createCheckpoint().currency, scheduled.currency)
  const restoredCall = fresh.server.scripts.engine.snapshot().scheduled[0]
  assert.ok(restoredCall.invocation)
  assert.equal(restoredCall.invocation.extraId, second.sourcePath)
})

test('failed script creation releases reserved ECS IDs and pools so a later attempt can retry', {
  timeout: 30000,
}, async t => {
  const f = await fixture(t, async dataPath => {
    const filename = path.join(dataPath, 'scripts/manifest.json'),
      manifest = JSON.parse(await fs.readFile(filename, 'utf8'))
    const row = manifest.scripts.find((value: any) => value.id === 'currency:cashier')
    const source =
      "export default {id:'currency:cashier',name:'Owned faulting cashier',realm:'server',entryPoints:{0(ctx){ctx.game.adjustGold(ctx.triggerer,37);ctx.game.actions.getStoryState(ctx.localNumber(0));}}};"
    const compiled = source.replace('export default', 'module.exports=')
    await fs.writeFile(path.join(dataPath, 'scripts', row.source), source)
    await fs.writeFile(path.join(dataPath, 'scripts', row.compiled), compiled)
    row.sourceSha256 = crypto.createHash('sha256').update(source).digest('hex')
    row.sha256 = crypto.createHash('sha256').update(compiled).digest('hex')
    await fs.writeFile(filename, JSON.stringify(manifest))
  })
  // Capture the initial zero balance before any owner can receive a change
  // notification. The assertions below are specific to the aborted scripts.
  f.server.publish(false)
  const owner = await f.connect(),
    before = f.server.createCheckpoint()
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await command(owner, 'use', { targetId: CASHIER_ID })
    assert.equal(result.ok, false)
    assert.match(result.message, /getStoryState/)
    assert.equal(piles(f.server).length, 0)
    assert.equal(f.server.gold!.amount('0'), 0)
    assert.deepEqual(f.server.createCheckpoint().currency, before.currency)
    assert.deepEqual(await goldRows(owner), [])
  }
  assert.equal(owner.presentations.length, 0)
  assert.equal(owner.invalidations.length, 0)
})

test('malformed or later-invalid Gold checkpoints fail without leaving newborn entities or cache writes', {
  timeout: 30000,
}, async t => {
  const f = await fixture(t),
    owner = await f.connect()
  await use(owner)
  const saved = f.server.createCheckpoint()
  const fresh = await f.start(),
    client = await fresh.connect(),
    before = fresh.server.createCheckpoint()
  const malformed = structuredClone(saved)
  malformed.currency!.caches[0].goldId = 'missing'
  assert.equal((await load(client, f.dataPath, malformed)).code, 'CHECKPOINT_INVALID')
  assert.equal(piles(fresh.server).length, 0)
  const badPlacement = structuredClone(saved)
  badPlacement.actor.location = [-1, -1]
  assert.equal((await load(client, f.dataPath, badPlacement)).code, 'CHECKPOINT_INVALID')
  assert.equal(piles(fresh.server).length, 0)
  assert.deepEqual(fresh.server.createCheckpoint().currency, before.currency)
  assert.equal((await load(client, f.dataPath, saved)).ok, true)
  assert.equal(fresh.server.gold!.amount('0'), 37)
  const old = structuredClone(saved)
  old.version = 19
  assert.equal((await load(client, f.dataPath, old)).code, 'CHECKPOINT_INCOMPATIBLE')
})
