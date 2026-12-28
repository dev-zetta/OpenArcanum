// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual Source Server regression for a first Gold registration and H
// request in one draft. The positive fee is authored; this is not a menu-price,
// positive HP recovery, native PC Walk, or active-goal Save acceptance test.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const ROOT = path.resolve(__dirname, '../../..'),
  MAP = 'Arcanum1-024-fixed',
  DATA = path.join(ROOT, 'local-data/workshops/source-npc-healing-attempt1/data'),
  ACTOR = MAP + '/Sector/1314/1409/Npc/77DF4103-12FE-11D4-8F1D-00E02920220C.json',
  enabled = process.env.OPENARCANUM_SOURCE_HEALING_FEE_QUEUE === '1',
  FEE = 25,
  immediate = () => new Promise<void>(resolve => setImmediate(resolve)),
  detached = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

test('Source H first fee registration and same-draft queue reverse together before publication and retry', {
  skip: !enabled,
  timeout: 300000,
}, async t => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        resolveDir: ROOT,
        sourcefile: 'source-healing-fee-queue-regression-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  assert.equal(built.outputFiles.length, 1)
  assert.equal(built.outputFiles[0]!.contents.byteLength <= 16 * 1024 * 1024, true)
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(ROOT)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  const api: any = compiled.exports,
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'source-healing-fee-queue-')),
    server = api.createAuthorityServer({
      dataPath: DATA,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath: path.join(directory, 'checkpoint.json'),
    })
  let connection: any,
    socket: ReturnType<typeof io> | null = null,
    commandId = 1,
    mapEpoch: number | null = null,
    pending: any = null
  const healthy = () => {
    assert.equal(server.stopped, false)
    assert.equal(server.worldFault === null, true)
    assert.equal(server.scripts.fault === null, true)
  }
  const disconnect = async () => {
    if (!socket) return
    const client = socket
    socket = null
    const actual = server.io?.sockets.sockets.get(client.id)
    let timer: ReturnType<typeof setTimeout> | undefined
    const settled = actual
      ? new Promise<void>((resolve, reject) => {
          timer = setTimeout(() => reject(Error('actual server disconnect did not settle')), 5000)
          actual.once('disconnect', () => {
            clearTimeout(timer)
            resolve()
          })
        })
      : Promise.resolve()
    client.disconnect()
    await settled
    await immediate()
    assert.equal(server.io.sockets.sockets.size, 0)
  }
  const connect = async () => {
    const client = io(connection.url, {
      auth: { version: api.PROTOCOL_VERSION, token: connection.ownerToken },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    socket = client
    await new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
      client.connect()
    })
    const joined = await client.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    commandId = joined.nextCommandId ?? 1
    assert.equal(joined.snapshot.mapId, MAP)
    assert.equal(Number.isSafeInteger(joined.snapshot.mapEpoch) && joined.snapshot.mapEpoch > 0, true)
    mapEpoch = joined.snapshot.mapEpoch
  }
  t.after(async () => {
    try {
      if (pending) pending.rollback()
    } finally {
      await disconnect()
      await server.stop()
      await immediate()
      assert.equal(server.timer === null, true)
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  connection = await server.start()
  clearInterval(server.timer)
  server.timer = null
  healthy()
  assert.equal(server.options.pcMotion === undefined, true)
  assert.equal(server.scripts.engine.randomProfile, 'original-lcg15-v1')
  assert.deepEqual(
    [
      server.resources.readCurrent('0').profile,
      server.resources.readCurrent('0').hitPoints,
      server.player.base.health.damage,
    ],
    ['original-pc64', 30, 0],
  )
  const manager = server.world.entityManager,
    actors = [...manager.entities.values()].filter((entity: any) => entity.sourcePath === ACTOR)
  assert.equal(actors.length, 1)
  const actor: any = actors[0]
  assert.deepEqual([actor.base.prototype, actor.base.location.x, actor.base.location.y], [17102, 84148, 90208])
  const target: [number, number] = [84149, 90208]
  assert.equal(server.map.isTileBlocked(...target), false)
  await connect()
  assert.equal(Number.isSafeInteger(mapEpoch) && mapEpoch! > 0, true)
  const move = await socket!.timeout(20000).emitWithAck('authority:command', {
    version: api.PROTOCOL_VERSION,
    id: commandId++,
    actorId: '0',
    type: 'move',
    target,
    mapEpoch,
  })
  assert.equal(move.ok, true, String(move.code) + ': ' + String(move.message))
  assert.equal(move.status, 'accepted')
  assert.equal(Array.isArray(move.path), true)
  assert.equal(move.path.length >= 2 && move.path.length <= 129, true)
  assert.deepEqual(move.path.at(-1), target)
  await disconnect()
  let moveFrames = 0
  const maximumMoveFrames = 4 * (move.path.length - 1) + 4
  for (; server.movement !== null && moveFrames < maximumMoveFrames; moveFrames++) {
    server.advanceSimulation(server.scriptTickAt + 250)
    await immediate()
    healthy()
  }
  assert.equal(server.movement === null, true)
  assert.deepEqual([server.player.base.location.x, server.player.base.location.y], target)
  assert.deepEqual([actor.base.location.x, actor.base.location.y], [84148, 90208])
  assert.equal(server.resources.readCurrent('0').hitPoints, 30)
  const roster = () => {
    const view = server.ownership.inventoryOwnerView(ACTOR)
    assert.equal(view.entity === actor, true)
    return {
      inventoryIndex: view.inventoryIndex,
      entries: view.entries.map((entry: any) => {
        const item = server.ownership.itemView(entry.id)
        assert.equal(item !== null, true)
        assert.equal(item.parent, ACTOR)
        assert.equal(item.projectedInventory, true)
        assert.equal(item.destroyed, false)
        return {
          id: entry.id,
          slot: entry.slot,
          type: item.entity.base.type,
          prototype: item.entity.base.prototype,
          invLocation: item.invLocation,
          ...(item.entity.base.type === 'Generic' ? { rawUses: item.entity.generic.usageCountRemaining } : {}),
        }
      }),
    }
  }
  const initialRoster = roster()
  assert.equal(initialRoster.inventoryIndex, 7)
  assert.equal(initialRoster.entries.length, 7)
  const kit = initialRoster.entries.find((entry: any) => entry.prototype === 15199)
  assert.equal(kit !== undefined, true)
  assert.equal(kit.rawUses, 10)
  const references = server.liveReferences
  const execution = (entity: any) => {
    const handle = references.handleFor(entity)
    assert.equal(handle !== null, true)
    const row = references.resolve(handle)
    assert.equal(row?.entity === entity, true)
    return {
      handle: { low: handle.low, high: handle.high },
      key: row.key,
      incarnation: row.incarnation,
      mapId: row.mapId,
      typeId: row.typeId,
      prototypeId: row.prototypeId,
    }
  }
  const body = () => {
    const snapshot = server.getSnapshot(undefined, performance.now()),
      rows = snapshot.npcs.filter((row: any) => row.id === ACTOR)
    assert.equal(rows.length, 1)
    const value = rows[0].sourceBody
    assert.equal(value?.profile, 'source-npc17102-healing-body-v1')
    assert.deepEqual(value.screenOffset, [0, 0])
    return detached(value)
  }
  // Only detached gameplay fields are compared. Manager allocation serials,
  // Script/Reference lifetime epochs, cache history and publication revisions
  // can advance through a genuine apply/undo and are not gameplay authority.
  const image = () =>
    detached({
      scripts: server.scripts.engine.snapshot(),
      resources: server.resources.snapshot(),
      ownership: server.ownership.checkpointStates(),
      gold: server.gold.checkpoint(),
      roster: roster(),
      pcGold: server.gold.amount(server.player.id),
      npcGold: server.gold.amount(ACTOR),
      npcGoldCache: actor.critter.goldId,
      registry: [...manager.entities].map(([id, entity]: any) => ({ id, sourcePath: entity.sourcePath })),
      pcReference: execution(server.player),
      npcReference: execution(actor),
      body: body(),
      pc: [server.player.base.location.x, server.player.base.location.y],
      npc: [actor.base.location.x, actor.base.location.y],
      sourcePcDamage: server.player.base.health.damage,
      rawCurrentAid: actor.visual.getCurrent().rawId,
    })
  const originalRegistry = manager.entities,
    before = image()
  assert.equal(before.npcGold, 0)
  assert.equal(before.npcGoldCache, null)
  assert.equal(before.pcGold >= FEE, true)
  const prepare = () =>
    server.scripts.engine.prepareDraft(
      (draft: any) => {
        const attachmentId = ACTOR + '#9',
          binding = draft.attachmentBinding(attachmentId)
        assert.equal(binding !== undefined && binding !== null, true)
        assert.equal(binding.scriptId, 'arcanum:1280')
        const invocation = Object.freeze({
          scriptId: binding.scriptId,
          attachmentId,
          attachmentPoint: 9,
          attacheeId: ACTOR,
          triggererId: '0',
          extraId: null,
          playerId: '0',
        })
        server.gold.stageRecipient(ACTOR, draft)
        assert.equal(server.gold.scriptTransfer(server.player.id, ACTOR, FEE, draft, invocation), true)
        server.stageNpcHealingSkill(ACTOR, kit.id, 0, draft, invocation)
      },
      { scriptId: 'engine:source-healing-fee-queue-regression', line: 0 },
    )
  const paid = () => {
    healthy()
    assert.equal(manager.entities === originalRegistry, false)
    assert.equal(manager.entities.size, originalRegistry.size + 1)
    assert.equal(server.gold.amount(server.player.id), before.pcGold - FEE)
    assert.equal(server.gold.amount(ACTOR), FEE)
    const rows = roster()
    assert.equal(rows.inventoryIndex, 8)
    assert.equal(rows.entries.length, 8)
    assert.deepEqual(rows.entries.slice(0, 7), initialRoster.entries)
    const added = rows.entries[7]
    assert.equal(added.type, 'Gold')
    assert.equal(added.prototype, 9076)
    assert.equal(added.id, actor.critter.goldId)
    const held = server.ownership.itemView(added.id)
    assert.equal(manager.entities.get(held.entity.id) === held.entity, true)
    const handle = references.handleFor(held.entity)
    assert.equal(handle !== null, true)
    assert.equal(references.resolve(handle)?.entity === held.entity, true)
    assert.deepEqual(execution(server.player), before.pcReference)
    assert.deepEqual(execution(actor), before.npcReference)
    assert.deepEqual(server.resources.snapshot(), before.resources)
    assert.equal(server.scripts.engine.snapshot().rng, before.scripts.rng)
    assert.deepEqual(body(), before.body)
    assert.equal(server.player.base.health.damage, 0)
    return { id: added.id, entityId: held.entity.id, handle: { low: handle.low, high: handle.high } }
  }
  pending = prepare()
  assert.equal(manager.entities === originalRegistry, true)
  pending.commit()
  const transient = paid()
  assert.equal(pending.publicationErrors.length, 0)
  // No flush occurs before this genuine outer rollback: H and its real Ref
  // candidate must rewind before Gold metadata/Ownership/physical registration.
  pending.preflightRollback()
  pending.rollback()
  pending = null
  healthy()
  assert.equal(manager.entities === originalRegistry, true)
  assert.equal(manager.entities.has(transient.entityId), false)
  assert.equal(references.resolve(transient.handle), null)
  assert.deepEqual(image(), before)
  pending = prepare()
  pending.commit()
  paid()
  pending.flushEffects()
  assert.equal(pending.publicationErrors.length, 0)
  pending = null
  healthy()
  assert.equal(server.gold.amount(server.player.id), before.pcGold - FEE)
  assert.equal(server.gold.amount(ACTOR), FEE)
  const clock = server.scripts.clockMs
  server.advanceSimulation(server.scriptTickAt + 10)
  await immediate()
  healthy()
  assert.equal(server.scripts.clockMs, clock + 80)
  assert.equal(server.resources.readCurrent('0').hitPoints, 30)
  assert.equal(server.player.base.health.damage, 0)
  assert.equal(roster().entries.length, 8)
  execution(actor)
  execution(server.player)
  body()
  console.info(
    'source-healing-fee-queue-regression',
    JSON.stringify({
      moveFrames,
      fee: FEE,
      reversibleCommit: true,
      originalRegistryRestored: true,
      sameOwnerRetryPublished: true,
      normalFramesAfterRetry: 1,
      publicMenuPriceClaim: false,
    }),
  )
})
