// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source owners. Requests below use the real Dialog9/Engine
// queue seam; they do not claim a second public menu, fee or rendered client.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const ROOT = path.resolve(__dirname, '../../..'),
  MAP = 'Arcanum1-024-fixed',
  DATA = path.join(ROOT, 'local-data/workshops/source-npc-healing-attempt1/data'),
  ACTOR = MAP + '/Sector/1314/1409/Npc/77DF4103-12FE-11D4-8F1D-00E02920220C.json',
  enabled = process.env.OPENARCANUM_SOURCE_HEALING_ACTIVE_CHECKPOINT === '1',
  options = { skip: !enabled, timeout: 300000 },
  immediate = () => new Promise<void>(resolve => setImmediate(resolve)),
  copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T,
  digest = (value: unknown) =>
    crypto
      .createHash('sha256')
      .update(
        JSON.stringify(value, (_key, item) => {
          // Persisted object property order and JavaScript prototypes carry no game
          // state. Keep every key/value and array position in the comparison.
          if (item !== null && typeof item === 'object' && !Array.isArray(item))
            return Object.fromEntries(
              Object.keys(item)
                .sort()
                .map(key => [key, item[key]]),
            )
          return item
        }),
      )
      .digest('hex')
let api: any
before(async () => {
  if (!enabled) return
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer,PROTOCOL_VERSION} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {default as HealingQueue} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcHealingAnimation'",
          "export {default as GenericUses} from './@openarcanum/agate/src/server/authority/AuthorityOriginalGenericUses'",
          "export {default as SectorPlacement} from './@openarcanum/agate/src/server/authority/AuthoritySectorPlacement'",
          "export {default as Ai} from './@openarcanum/agate/src/server/authority/AuthorityAi'",
          "export {originalRandomBetween} from './@openarcanum/agate/src/shared/scripting/OriginalRandom'",
          "export {CHECKPOINT_RULES_VERSION} from './@openarcanum/agate/src/server/authority/ContentIdentity'",
        ].join('\n'),
        resolveDir: ROOT,
        sourcefile: 'source-active-healing-checkpoint-api.ts',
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
  api = compiled.exports
})
async function checkpointPath(t: import('node:test').TestContext) {
  const parent = path.join(ROOT, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'source-active-healing-checkpoint-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  return path.join(directory, 'checkpoint.json')
}
function healthy(server: any) {
  assert.equal(server.stopped, false)
  assert.equal(server.worldFault === null, true)
  assert.equal(server.scripts.fault === null, true)
}
function commit(tx: any) {
  try {
    tx.commit()
  } catch (error) {
    tx.rollback()
    throw error
  }
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
interface CleanupSlot {
  close: (() => Promise<void>) | null
}
async function releaseFixture(slot: CleanupSlot) {
  if (slot.close) await slot.close()
}
// This callback is created outside fixture's lexical scope and retains ONLY
// the small slot. Successful close clears the last registered World reference.
function fixtureCleanup(t: import('node:test').TestContext): CleanupSlot {
  const slot: CleanupSlot = { close: null }
  t.after(releaseFixture.bind(null, slot))
  return slot
}
async function fixture(t: import('node:test').TestContext, file: string) {
  const cleanup = fixtureCleanup(t),
    server = api.createAuthorityServer({
      dataPath: DATA,
      mapId: MAP,
      tickMs: 1000,
      allowPause: true,
      checkpointPath: file,
    })
  let socket: ReturnType<typeof io> | null = null,
    connection: any,
    commandId = 1,
    mapEpoch: number | null = null,
    queue: any = null,
    closed = false
  const disconnect = async () => {
    if (!socket) return
    const client = socket
    socket = null
    const actual = server.io?.sockets.sockets.get(client.id)
    let timer: ReturnType<typeof setTimeout> | undefined
    const settled = actual
      ? new Promise<void>((resolve, reject) => {
          timer = setTimeout(() => reject(Error('actual disconnect did not settle')), 5000)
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
    await disconnect()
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
  const command = async (type: string, fields: object = {}) => {
    if (!socket) await connect()
    assert.equal(Number.isSafeInteger(mapEpoch) && mapEpoch! > 0, true)
    return socket!.timeout(20000).emitWithAck('authority:command', {
      version: api.PROTOCOL_VERSION,
      id: commandId++,
      actorId: '0',
      type,
      ...fields,
      mapEpoch,
    })
  }
  const ok = async (type: string, fields: object = {}) => {
    const reply = await command(type, fields)
    assert.equal(reply.ok, true, String(reply.code) + ': ' + String(reply.message))
    healthy(server)
    return reply
  }
  const close = async () => {
    if (closed) return
    await disconnect()
    await server.stop()
    await immediate()
    assert.equal(server.timer === null, true)
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    closed = true
    cleanup.close = null
  }
  // Install before startup; failed construction/cleanup keeps the real close
  // available to the registered outer callback for its later cleanup attempt.
  cleanup.close = close
  // Transparent observation of the ACTUAL defining-owner operation exposes
  // its receiver only to this fixture. Every original method still executes;
  // no owner, host, draft or grant is constructed by the test.
  const prototype = api.HealingQueue.prototype,
    descriptor = Object.getOwnPropertyDescriptor(prototype, 'stageClock')!
  Object.defineProperty(prototype, 'stageClock', {
    ...descriptor,
    value: function (this: any, ...args: any[]) {
      assert.equal(queue === null || queue === this, true)
      queue = this
      return Reflect.apply(descriptor.value, this, args)
    },
  })
  try {
    connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
    healthy(server)
    server.advanceSimulation(server.scriptTickAt + 1)
    await immediate()
    healthy(server)
  } finally {
    Object.defineProperty(prototype, 'stageClock', descriptor)
  }
  assert.equal(queue !== null, true)
  assert.equal(server.scripts.engine.randomProfile, 'original-lcg15-v1')
  assert.equal(server.options.pcMotion === undefined, true)
  assert.deepEqual(
    [
      server.resources.readCurrent('0').profile,
      server.resources.readCurrent('0').hitPoints,
      server.player.base.health.damage,
      server.gold.amount('0'),
    ],
    ['original-pc64', 30, 0, 400],
  )
  const actors = [...server.world.entityManager.entities.values()].filter((entity: any) => entity.sourcePath === ACTOR)
  assert.equal(actors.length, 1)
  const actor: any = actors[0]
  assert.deepEqual([actor.base.prototype, actor.base.location.x, actor.base.location.y], [17102, 84148, 90208])
  const frame = async (delta = 10) => {
    assert.equal(Number.isInteger(delta) && delta >= 0 && delta <= 250, true)
    server.advanceSimulation(server.scriptTickAt + delta)
    await immediate()
    healthy(server)
  }
  const pause = async () => {
    await ok('pause')
    assert.equal(server.paused, true)
  }
  const resume = async () => {
    await ok('resume')
    assert.equal(server.paused, false)
  }
  const image = () => {
    const saved = server.createCheckpoint()
    assert.equal(saved.version, 71)
    assert.equal(saved.rulesVersion, api.CHECKPOINT_RULES_VERSION)
    assert.equal(saved.originalNpcHealing.version, 2)
    assert.equal(saved.originalNpcHealing.profile, 'source-npc17102-healing-checkpoint-v2')
    return saved
  }
  const save = async () => {
    assert.equal(server.paused, true)
    await ok('save')
    const stat = await fs.stat(file)
    assert.equal(stat.isFile() && stat.size > 0 && stat.size <= 32 * 1024 * 1024, true)
    const bytes = await fs.readFile(file),
      saved = JSON.parse(bytes.toString('utf8'))
    assert.equal(saved.version, 71)
    assert.equal(saved.originalNpcHealing.version, 2)
    return { saved, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length }
  }
  const load = async () => {
    assert.equal(server.paused, true)
    await ok('load')
    await connect()
    healthy(server)
    return image()
  }
  const firstKit = () => {
    const owner = server.ownership.inventoryOwnerView(ACTOR)
    assert.equal(owner.entity === actor, true)
    for (const entry of owner.entries) {
      const row = server.ownership.itemView(entry.id)
      if (row.entity.base.prototype === 15199)
        return { id: entry.id, sourcePath: row.entity.sourcePath, entity: row.entity }
    }
    throw Error('no actual kit')
  }
  const request = (fee = 0) => {
    assert.equal(server.paused, false)
    const kit = firstKit(),
      rng = server.scripts.engine.snapshot().rng
    commit(
      server.scripts.engine.prepareDraft(
        (draft: any) => {
          const attachmentId = ACTOR + '#9',
            binding = draft.attachmentBinding(attachmentId)
          assert.equal(binding?.scriptId, 'arcanum:1280')
          const invocation = Object.freeze({
            scriptId: binding.scriptId,
            attachmentId,
            attachmentPoint: 9,
            attacheeId: ACTOR,
            triggererId: '0',
            extraId: null,
            playerId: '0',
          })
          if (fee) {
            server.gold.stageRecipient(ACTOR, draft)
            assert.equal(server.gold.scriptTransfer('0', ACTOR, fee, draft, invocation), true)
          }
          server.stageNpcHealingSkill(ACTOR, kit.id, 0, draft, invocation)
        },
        { scriptId: 'engine:source-active-healing-checkpoint', line: 0 },
      ),
    )
    healthy(server)
    assert.equal(queue.hasGoal(), true)
    const first = api.originalRandomBetween(rng, 1, 100),
      second = api.originalRandomBetween(first.seed, 1, 100)
    return {
      kit: kit.sourcePath,
      first: first.value,
      second: second.value,
      rngBefore: rng,
      rngAfter: second.seed,
      success: first.value <= 95,
    }
  }
  const wound = () => {
    assert.equal(server.paused, false)
    const port = server.scripts.engine.host.resources?.damage
    assert.equal(typeof port, 'function')
    const rng = server.scripts.engine.snapshot().rng
    const invocation = Object.freeze({
      scriptId: 'engine:source-active-healing-wound',
      entryLine: 0,
      attachmentPoint: 1,
      triggererId: '0',
      attacheeId: null,
      extraId: null,
      playerId: '0',
    })
    commit(
      server.scripts.engine.prepareDraft(
        (draft: any) => {
          port('0', 10, 3, draft, invocation)
        },
        { scriptId: invocation.scriptId, line: 0 },
      ),
    )
    assert.equal(server.resources.readCurrent('0').hitPoints, 20)
    assert.equal(server.player.base.health.damage, 0)
    assert.equal(server.scripts.engine.snapshot().rng, rng)
  }
  const approach = async () => {
    assert.equal(server.paused, false)
    const target: [number, number] = [84149, 90208]
    assert.equal(server.map.isTileBlocked(...target), false)
    const move = await ok('move', { target })
    assert.equal(move.status, 'accepted')
    assert.equal(move.path.length >= 2 && move.path.length <= 129, true)
    await disconnect()
    for (let i = 0; server.movement && i < 4 * (move.path.length - 1) + 4; i++) await frame(250)
    assert.equal(server.movement === null, true)
    assert.deepEqual([server.player.base.location.x, server.player.base.location.y], target)
  }
  const until = async (predicate: () => boolean, maximum = 500, delta = 10) => {
    for (let i = 0; i < maximum; i++) {
      if (predicate()) return i
      await frame(delta)
    }
    assert.equal(predicate(), true, 'genuine Source continuation reached its bounded phase')
    return maximum
  }
  const queueImage = () => queue.checkpoint()
  return {
    server,
    actor,
    queue,
    file,
    close,
    command,
    ok,
    connect,
    disconnect,
    frame,
    pause,
    resume,
    image,
    save,
    load,
    firstKit,
    request,
    wound,
    approach,
    until,
    queueImage,
  }
}
function logical(saved: any) {
  const h = copy(saved.originalNpcHealing),
    q = h.queue,
    s = q.scheduler,
    scratch = s.physicalScratch
  return {
    healing: {
      ...h,
      queue: { ...q, scheduler: { ...s, physicalScratch: { length: scratch.length, sha256: digest(scratch) } } },
    },
    scripts: {
      clockMs: saved.scripts.engine.clockMs,
      rng: saved.scripts.engine.rng,
      profile: saved.scripts.engine.randomProfile,
      scheduled: saved.scripts.engine.scheduled,
      sha256: digest(saved.scripts),
    },
    resources: digest(saved.resources),
    ownership: digest(saved.ownership),
    currency: saved.currency,
    calendar: saved.originalCalendar,
    actor: saved.actor,
    ai: digest(saved.ai),
    references: digest(saved.objectReferences),
  }
}
function count(saved: any, kit: string) {
  return saved.originalNpcHealing.uses.kits.find((row: any) => row.sourcePath === kit)?.usageCountRemaining ?? 10
}
function pose(queue: any) {
  return queue.readPose()
}
function idle(saved: any) {
  const q = saved.originalNpcHealing.queue,
    s = q.scheduler
  assert.equal(q.cell, null)
  assert.deepEqual([s.phase, s.cells.length, s.main.length, s.pending.length, s.inFlight], ['idle', 0, 0, 0, null])
}

test(
  'Source active scheduled H public Save restores fresh and retained before the effect exactly once',
  options,
  async t => {
    const file = await checkpointPath(t)
    async function firstWorld() {
      const f = await fixture(t, file)
      try {
        await f.approach()
        f.wound()
        const request = f.request(25)
        await f.until(() => {
          const p = pose(f.queue)
          return p.action === 12 && p.frame >= 1 && p.frame <= 6
        })
        await f.pause()
        const original = await f.save()
        assert.equal(original.saved.originalNpcHealing.queue.cell !== null, true)
        assert.equal(count(original.saved, request.kit), 10)
        assert.equal(f.server.scripts.engine.snapshot().rng, request.rngBefore)
        const finish = async () => {
          await f.resume()
          await f.until(() => !f.queue.hasGoal())
          await f.pause()
          const completed = f.image()
          idle(completed)
          assert.equal(f.server.resources.readCurrent('0').hitPoints, request.success ? 30 : 20)
          assert.equal(count(completed, request.kit), 9)
          assert.equal(completed.scripts.engine.rng, request.rngAfter)
          assert.deepEqual([f.server.gold.amount('0'), f.server.gold.amount(ACTOR)], [375, 25])
          return completed
        }
        const terminal = logical(await finish())
        const restored = await f.load()
        assert.deepEqual(logical(restored), logical(original.saved))
        assert.deepEqual(logical(await finish()), terminal)
        return { original, request, terminal }
      } finally {
        await f.close()
      }
    }
    const saved = await firstWorld()
    await immediate()
    const f = await fixture(t, file)
    try {
      await f.pause()
      const restored = await f.load()
      assert.deepEqual(logical(restored), logical(saved.original.saved))
      await f.resume()
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      assert.deepEqual(logical(f.image()), saved.terminal)
      assert.equal(f.server.resources.readCurrent('0').hitPoints, saved.request.success ? 30 : 20)
      assert.equal(count(f.image(), saved.request.kit), 9)
      const bytes = await fs.readFile(file)
      assert.equal(bytes.length, saved.original.bytes)
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), saved.original.sha256)
    } finally {
      await f.close()
    }
  },
)

test(
  'Source post-effect active H public restore preserves consumed RNG and charge without replay',
  options,
  async t => {
    const file = await checkpointPath(t)
    async function firstWorld() {
      const f = await fixture(t, file)
      try {
        await f.approach()
        f.wound()
        const request = f.request()
        await f.until(() => f.queue.hasGoal() && f.server.scripts.engine.snapshot().rng === request.rngAfter)
        await f.pause()
        assert.equal(f.queue.hasGoal(), true)
        const original = await f.save()
        assert.equal(count(original.saved, request.kit), 9)
        assert.equal(original.saved.scripts.engine.rng, request.rngAfter)
        assert.equal(f.server.resources.readCurrent('0').hitPoints, request.success ? 30 : 20)
        await f.resume()
        await f.until(() => !f.queue.hasGoal())
        await f.pause()
        const terminal = logical(f.image())
        await f.load()
        assert.deepEqual(logical(f.image()), logical(original.saved))
        await f.resume()
        await f.until(() => !f.queue.hasGoal())
        await f.pause()
        assert.deepEqual(logical(f.image()), terminal)
        assert.equal(count(f.image(), request.kit), 9)
        assert.equal(f.server.scripts.engine.snapshot().rng, request.rngAfter)
        return { original, request, terminal }
      } finally {
        await f.close()
      }
    }
    const saved = await firstWorld()
    await immediate()
    const f = await fixture(t, file)
    try {
      await f.pause()
      await f.load()
      assert.deepEqual(logical(f.image()), logical(saved.original.saved))
      await f.resume()
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      assert.deepEqual(logical(f.image()), saved.terminal)
      assert.equal(count(f.image(), saved.request.kit), 9)
      assert.equal(f.server.scripts.engine.snapshot().rng, saved.request.rngAfter)
    } finally {
      await f.close()
    }
  },
)

test(
  'Source last-use H destruction retains the exact kit lineage through fresh and retained active restore',
  options,
  async t => {
    const file = await checkpointPath(t)
    async function firstWorld() {
      const f = await fixture(t, file)
      try {
        await f.approach()
        const original = f.firstKit(),
          entity = original.entity
        assert.equal(entity.generic.usageCountRemaining, 10)
        // Spend the actual canonical budget through real queued attempts. Master
        // training suppresses failure-fumbles; this profile charges one each time.
        for (let remaining = 9; remaining >= 1; remaining--) {
          const request = f.request()
          assert.equal(request.kit, original.sourcePath)
          await f.until(() => !f.queue.hasGoal(), 500, 250)
          await f.pause()
          assert.equal(count(f.image(), original.sourcePath), remaining)
          assert.equal(entity.generic.usageCountRemaining, 10)
          assert.equal(f.server.ownership.isDestroyed(original.id), false)
          await f.resume()
        }
        const handle = f.server.liveReferences.handleFor(entity)
        assert.equal(handle !== null, true)
        const request = f.request()
        assert.equal(request.kit, original.sourcePath)
        await f.until(() => f.queue.hasGoal() && f.server.ownership.isDestroyed(original.id))
        assert.equal(f.server.scripts.engine.snapshot().rng, request.rngAfter)
        await f.pause()
        assert.equal(f.queue.hasGoal(), true)
        const saved = await f.save(),
          cell = saved.saved.originalNpcHealing.queue.cell
        assert.equal(cell !== null, true)
        assert.equal(cell.kitSourcePath, original.sourcePath)
        assert.deepEqual(cell.references.kit.handle, { low: handle.low, high: handle.high })
        assert.equal(count(saved.saved, original.sourcePath), 1, 'exhaustion destroys instead of writing zero')
        assert.equal(
          saved.saved.ownership.destroyed.some((row: any) => row.id === original.id),
          true,
        )
        assert.equal(
          f.server.world.entityManager.entities.get(entity.id) === entity,
          true,
          'actual destroyed Source allocation remains retained',
        )
        assert.equal(f.server.liveReferences.allocationRow(handle)?.actor === entity, true)
        assert.equal(f.firstKit().sourcePath !== original.sourcePath, true)
        const next = f.firstKit().sourcePath
        const finish = async () => {
          await f.resume()
          await f.until(() => !f.queue.hasGoal())
          await f.pause()
          const terminal = f.image()
          idle(terminal)
          assert.equal(count(terminal, original.sourcePath), 1)
          assert.equal(count(terminal, next), 10)
          assert.equal(f.server.ownership.isDestroyed(original.id), true)
          assert.equal(terminal.scripts.engine.rng, request.rngAfter)
          return logical(terminal)
        }
        const terminal = await finish()
        await f.load()
        assert.deepEqual(logical(f.image()), logical(saved.saved))
        assert.equal(f.server.ownership.isDestroyed(original.id), true)
        assert.equal(f.server.liveReferences.allocationRow(handle)?.actor === entity, true)
        assert.deepEqual(await finish(), terminal)
        return {
          saved,
          terminal,
          oldKit: original.sourcePath,
          oldId: original.id,
          next,
          handle: { low: handle.low, high: handle.high },
        }
      } finally {
        await f.close()
      }
    }
    const accepted = await firstWorld()
    await immediate()
    const f = await fixture(t, file)
    try {
      await f.pause()
      await f.load()
      assert.deepEqual(logical(f.image()), logical(accepted.saved.saved))
      const retained = f.server.liveReferences.allocationRow(accepted.handle)
      assert.equal(retained?.actor !== null && retained?.actor !== undefined, true)
      assert.equal(retained.actor.sourcePath, accepted.oldKit)
      assert.equal(f.server.ownership.isDestroyed(accepted.oldId), true)
      assert.equal(retained.actor.generic.usageCountRemaining, 10)
      assert.equal(f.firstKit().sourcePath, accepted.next)
      await f.resume()
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      assert.deepEqual(logical(f.image()), accepted.terminal)
      await f.resume()
      const request = f.request()
      assert.equal(request.kit, accepted.next)
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      assert.equal(count(f.image(), accepted.oldKit), 1)
      assert.equal(count(f.image(), accepted.next), 9)
      assert.equal(f.server.ownership.isDestroyed(accepted.oldId), true)
      assert.equal(retained.actor.generic.usageCountRemaining, 10)
    } finally {
      await f.close()
    }
  },
)

function late(candidate: any, callback: () => void) {
  const owner = candidate.sectors,
    prepare = owner.prepare
  let calls = 0
  Object.defineProperty(owner, 'prepare', {
    configurable: true,
    value: () => {
      const actual = Reflect.apply(prepare, owner, []) as any
      return {
        apply: () => actual.apply(),
        rollback: () => actual.rollback(),
        preflight: (after: boolean) => {
          actual.preflight(after)
          if (after && calls++ === 0) callback()
        },
      }
    },
  })
  return () => calls
}

test('Source active H restores rewind real early and late faults and retain the genuine retry', options, async t => {
  const f = await fixture(t, await checkpointPath(t))
  try {
    await f.approach()
    f.wound()
    f.request(25)
    await f.until(() => {
      const p = pose(f.queue)
      return p.action === 12 && p.frame >= 1 && p.frame <= 6
    })
    await f.pause()
    const original = await f.save()
    await f.resume()
    await f.until(() => !f.queue.hasGoal())
    await f.pause()
    const before = logical(f.image()),
      registry = f.server.world.entityManager.entities,
      epoch = f.server.scriptEpoch
    const early = f.server.validateCheckpoint(copy(original.saved)),
      actual = early.resources
    early.resources = {
      ...actual,
      apply: () => {
        actual.apply()
        throw Error('owned active restore early observer')
      },
    }
    assert.throws(
      () => f.server.applyCheckpoint(early),
      error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
    )
    healthy(f.server)
    assert.equal(f.server.world.entityManager.entities === registry, true)
    assert.equal(f.server.scriptEpoch, epoch)
    assert.deepEqual(logical(f.image()), before)
    const after = f.server.validateCheckpoint(copy(original.saved)),
      calls = late(after, () => {
        throw undefined
      })
    let threw = false,
      code: unknown
    try {
      f.server.applyCheckpoint(after)
    } catch (error) {
      threw = true
      code = (error as { code?: unknown }).code
    }
    assert.equal(threw, true)
    assert.equal(code, 'CHECKPOINT_INVALID')
    assert.equal(calls() > 0, true)
    healthy(f.server)
    assert.equal(f.server.world.entityManager.entities === registry, true)
    assert.equal(f.server.scriptEpoch, epoch)
    assert.deepEqual(logical(f.image()), before)
    await f.load()
    assert.deepEqual(logical(f.image()), logical(original.saved))
    await f.resume()
    await f.until(() => !f.queue.hasGoal())
    await f.pause()
    assert.deepEqual(logical(f.image()), before)
  } finally {
    await f.close()
  }
})

test(
  'Source active H candidate rejects copied defining-owner inputs and malformed images before writes',
  options,
  async t => {
    const f = await fixture(t, await checkpointPath(t))
    try {
      await f.approach()
      f.request()
      await f.until(() => {
        const p = pose(f.queue)
        return p.action === 12 && p.frame >= 1 && p.frame <= 6
      })
      await f.pause()
      const original = await f.save(),
        before = logical(f.image())
      const mutations: [string, (saved: any) => void][] = [
        [
          'old schema',
          saved => {
            saved.version = 62
          },
        ],
        [
          'old nested idle profile',
          saved => {
            saved.originalNpcHealing.version = 1
            saved.originalNpcHealing.profile = 'source-npc17102-healing-idle-checkpoint-v1'
          },
        ],
        [
          'foreign animation identity',
          saved => {
            saved.originalNpcHealing.queue.contentIdentity = '0'.repeat(64)
          },
        ],
        [
          'stale common generation',
          saved => {
            saved.originalNpcHealing.queue.cell.common.generation++
          },
        ],
        [
          'foreign retained kit',
          saved => {
            saved.originalNpcHealing.queue.cell.kitSourcePath = 'foreign-kit'
          },
        ],
        [
          'wrong actual Doc script',
          saved => {
            saved.originalNpcHealing.queue.cell.invocation.scriptId = 'foreign-dialog'
          },
        ],
      ]
      for (const [label, mutate] of mutations) {
        const bad = copy(original.saved)
        mutate(bad)
        assert.throws(
          () => f.server.validateCheckpoint(bad),
          error => ['CHECKPOINT_INVALID', 'CHECKPOINT_INCOMPATIBLE'].includes((error as { code: string }).code),
          label,
        )
        healthy(f.server)
        assert.deepEqual(logical(f.image()), before, label)
      }
      const prototype = api.HealingQueue.prototype,
        descriptor = Object.getOwnPropertyDescriptor(prototype, 'prepareCheckpointRestore')!
      for (const key of ['allocations', 'resources', 'ownership', 'scripts']) {
        let calls = 0
        Object.defineProperty(prototype, 'prepareCheckpointRestore', {
          ...descriptor,
          value: function (this: any, input: unknown, context: any) {
            calls++
            return Reflect.apply(descriptor.value, this, [input, { ...context, [key]: { ...context[key] } }])
          },
        })
        try {
          assert.throws(
            () => f.server.validateCheckpoint(copy(original.saved)),
            error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
          )
        } finally {
          Object.defineProperty(prototype, 'prepareCheckpointRestore', descriptor)
        }
        assert.equal(calls, 1)
        healthy(f.server)
        assert.deepEqual(logical(f.image()), before)
      }
      await f.load()
      assert.deepEqual(logical(f.image()), before)
      await f.resume()
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      idle(f.image())
    } finally {
      await f.close()
    }
  },
)

test('Source active H late Source revocation blocks the entire upstream restore rewind', options, async t => {
  const f = await fixture(t, await checkpointPath(t))
  try {
    await f.approach()
    f.request()
    await f.until(() => {
      const p = pose(f.queue)
      return p.action === 12 && p.frame >= 1 && p.frame <= 6
    })
    await f.pause()
    const original = await f.save()
    await f.resume()
    await f.until(() => !f.queue.hasGoal())
    await f.pause()
    const epoch = f.server.scriptEpoch
    const candidate = f.server.validateCheckpoint(copy(original.saved)),
      calls = late(candidate, () => {
        f.actor.base.flags.add('Off')
        throw Error('owned active Source observer')
      })
    assert.throws(
      () => f.server.applyCheckpoint(candidate),
      error => (error as { code?: unknown }).code === 'CHECKPOINT_INVALID',
    )
    assert.equal(calls() > 0, true)
    assert.equal(f.server.worldFault instanceof AggregateError, true)
    assert.equal(f.server.scriptEpoch, epoch + 1)
    assert.equal(f.server.scripts.engine.snapshot().clockMs, original.saved.scripts.engine.clockMs)
    assert.equal(f.actor.base.flags.has('Off'), true)
    assert.throws(() => f.server.createCheckpoint())
  } finally {
    f.actor.base.flags.remove('Off')
    await f.close()
  }
})

test(
  'Source owner-level committed H pump restores real participants before normal Server clock acceptance',
  options,
  async t => {
    const f = await fixture(t, await checkpointPath(t))
    let uses: any = null
    try {
      await f.approach()
      f.wound()
      const prototype = api.GenericUses.prototype,
        descriptor = Object.getOwnPropertyDescriptor(prototype, 'readSelectedKit')!
      Object.defineProperty(prototype, 'readSelectedKit', {
        ...descriptor,
        value: function (this: any, ...args: any[]) {
          assert.equal(uses === null || uses === this, true)
          uses = this
          return Reflect.apply(descriptor.value, this, args)
        },
      })
      let request: ReturnType<typeof f.request>
      try {
        request = f.request()
      } finally {
        Object.defineProperty(prototype, 'readSelectedKit', descriptor)
      }
      assert.equal(uses !== null, true)
      assert.equal(f.server.paused, false)
      // These are actual committed Engine/Queue/finalWorld operations while
      // unpaused. No UI command can interleave JS inside drain(), and this test
      // does NOT claim a public Save during a callback or force a paused flag.
      commit(
        f.server.scripts.engine.prepareDraft(
          (draft: any) => {
            f.queue.stageClock(10, false, draft)
          },
          { scriptId: 'engine:source-active-pump-clock', line: 0 },
        ),
      )
      let step: any = null
      commit(
        f.server.scripts.engine.prepareDraft(
          (draft: any) => {
            step = f.queue.stepEvent(draft)
          },
          { scriptId: 'engine:source-active-pump-step', line: 0 },
        ),
      )
      assert.equal(step !== null, true)
      const captured = {
        queue: copy(f.queue.checkpoint()),
        scripts: copy(f.server.scripts.snapshot()),
        resources: copy(f.server.resources.snapshot()),
        ownership: copy(f.server.ownership.checkpointStates()),
        references: copy(f.server.liveReferences.snapshot()),
        ai: copy(api.Ai.snapshotWorld(f.server.ais)),
        ground: copy(f.server.sourceGroundOrder.snapshot()),
        objectLights: f.server.objectLights ? copy(f.server.objectLights.snapshot()) : null,
        uses: copy(uses.snapshot()),
        calendar: copy(f.server.calendar.snapshot()),
      }
      assert.equal(captured.queue.scheduler.phase, 'pumping')
      assert.equal(captured.queue.scheduler.inFlight !== null, true)
      assert.equal(captured.queue.cell.state.process !== null, true)
      assert.equal(captured.scripts.engine.rng, request!.rngBefore)
      f.queue.drain()
      await f.until(() => !f.queue.hasGoal())
      const before = {
        queue: copy(f.queue.checkpoint()),
        scripts: copy(f.server.scripts.snapshot()),
        resources: copy(f.server.resources.snapshot()),
        ownership: copy(f.server.ownership.checkpointStates()),
        references: copy(f.server.liveReferences.snapshot()),
        ai: copy(api.Ai.snapshotWorld(f.server.ais)),
        ground: copy(f.server.sourceGroundOrder.snapshot()),
        objectLights: f.server.objectLights ? copy(f.server.objectLights.snapshot()) : null,
        uses: copy(uses.snapshot()),
        calendar: copy(f.server.calendar.snapshot()),
      }
      assert.equal(before.scripts.engine.rng, request!.rngAfter)
      const prepare = () => {
        const server = f.server,
          registry = server.world.entityManager.entities,
          sectors = new api.SectorPlacement(),
          ownership = server.ownership.validateCheckpoint(copy(captured.ownership), sectors),
          physical = sectors.prepare(),
          resources = server.resources.prepareRestore(copy(captured.resources), captured.scripts.engine.clockMs),
          worldAi = api.Ai.prepareWorldRestore(server.ais, copy(captured.ai), captured.scripts.engine.clockMs),
          scripts = server.scripts.prepareRestore(copy(captured.scripts)),
          calendar = server.calendar.prepareRestore(copy(captured.calendar), captured.scripts.engine.clockMs),
          universe = server.captureReferenceUniverse(),
          references = server.liveReferences.prepareRestore(copy(captured.references), registry, universe),
          counts = uses.prepareRestore(copy(captured.uses)),
          links = server.sourceGroundOrder.prepareRestore(copy(captured.ground), {
            allocations: references.allocations,
            registry,
          }),
          worldReferences = server.prepareReferenceWorldCommit(references, registry, {
            links,
            ...(server.objectLights ? { restore: copy(captured.objectLights) } : {}),
          })
        assert.equal(server.combat.snapshot(), null, 'standalone profile has no independent Combat clock')
        for (const prepared of worldAi.byMap.values())
          assert.equal(prepared.positions.size, 0, 'this Source fixture has no AI actors requiring physical placement')
        assert.equal(ownership.terrainFlags !== undefined, true)
        const healing = f.queue.prepareCheckpointRestore(copy(captured.queue), {
          allocations: references.allocations,
          registry,
          resources,
          ownership: ownership.terrainFlags,
          scripts,
        })
        // The real Server common composes References and SourceGroundOrder once.
        // H consumes raw allocations, not a hand-built journal or wrapper token.
        // Every value above is the actual defining-owner prepared participant.
        // No Server envelope is hand-built and no snapshot becomes a context token.
        const apply = () => {
          physical.preflight(false)
          ownership.preflight(false)
          resources.preflightApply()
          calendar.preflightApply?.()
          worldReferences.preflightApply()
          counts.preflightApply()
          healing.preflightApply()
          ownership.apply()
          physical.apply()
          resources.apply()
          worldAi.apply()
          calendar.apply()
          server.scripts.restore(scripts)
          worldReferences.apply()
          counts.apply()
          healing.apply()
        }
        const undo = () => {
          healing.preflightRollback()
          counts.preflightRollback()
          worldReferences.preflightRollback()
          resources.preflightRollback()
          healing.rollback()
          counts.rollback()
          worldReferences.rollback()
          server.scripts.rollbackRestore(scripts)
          calendar.rollback()
          worldAi.rollback()
          resources.rollback()
          physical.rollback()
          ownership.rollback()
          healing.discard()
          counts.discard()
          worldReferences.discard()
          calendar.discard()
          resources.discard()
        }
        const publish = () => {
          healing.publish()
          counts.publish()
          calendar.publish()
          resources.publish()
          worldReferences.publish()
          healing.discard()
          counts.discard()
          worldReferences.discard()
          calendar.discard()
          resources.discard()
        }
        return { apply, undo, publish }
      }
      const reversible = prepare()
      reversible.apply()
      reversible.undo()
      healthy(f.server)
      assert.deepEqual(copy(f.queue.checkpoint()), before.queue)
      assert.deepEqual(copy(f.server.scripts.snapshot()), before.scripts)
      assert.deepEqual(copy(f.server.resources.snapshot()), before.resources)
      assert.deepEqual(copy(uses.snapshot()), before.uses)
      assert.deepEqual(copy(f.server.ownership.checkpointStates()), before.ownership)
      assert.deepEqual(copy(f.server.calendar.snapshot()), before.calendar)
      assert.deepEqual(copy(f.server.sourceGroundOrder.snapshot()), before.ground)
      assert.deepEqual(copy(api.Ai.snapshotWorld(f.server.ais)), before.ai)
      const retry = prepare()
      retry.apply()
      retry.publish()
      healthy(f.server)
      assert.deepEqual(copy(f.queue.checkpoint()), captured.queue)
      assert.deepEqual(copy(f.server.scripts.snapshot()), captured.scripts)
      assert.deepEqual(copy(f.server.resources.snapshot()), captured.resources)
      assert.deepEqual(copy(uses.snapshot()), captured.uses)
      assert.deepEqual(copy(f.server.calendar.snapshot()), captured.calendar)
      assert.deepEqual(copy(f.server.sourceGroundOrder.snapshot()), captured.ground)
      assert.deepEqual(copy(api.Ai.snapshotWorld(f.server.ais)), captured.ai)
      // Without the Server prefix-drain this actual restored pumping image makes
      // stageClock fail. No synthetic pump or fake scheduler stand-in is used.
      await f.frame(10)
      assert.equal(f.queue.checkpoint().scheduler.phase, 'idle')
      await f.until(() => !f.queue.hasGoal())
      await f.pause()
      const finished = f.image()
      idle(finished)
      assert.equal(count(finished, request!.kit), 9)
      assert.equal(f.server.scripts.engine.snapshot().rng, request!.rngAfter)
      assert.equal(f.server.resources.readCurrent('0').hitPoints, request!.success ? 30 : 20)
    } finally {
      await f.close()
    }
  },
)
test(
  'Source destroyed-kit freed post-interrupt tail restores retained and fresh through actual owners',
  options,
  async t => {
    const file = await checkpointPath(t)
    // firstWorld returns only detached snapshots, never Source owners or receipts.
    const capture = (f: any, uses: any) => ({
      queue: copy(f.queue.checkpoint()),
      scripts: copy(f.server.scripts.snapshot()),
      resources: copy(f.server.resources.snapshot()),
      ownership: copy(f.server.ownership.checkpointStates()),
      references: copy(f.server.liveReferences.snapshot()),
      ai: copy(api.Ai.snapshotWorld(f.server.ais)),
      ground: copy(f.server.sourceGroundOrder.snapshot()),
      objectLights: f.server.objectLights ? copy(f.server.objectLights.snapshot()) : null,
      uses: copy(uses.snapshot()),
      calendar: copy(f.server.calendar.snapshot()),
      social: digest(f.server.originalSocial.snapshot()),
    })
    const observe = (prototype: any, name: string, body: () => any) => {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, name)!
      let owner: any = null
      Object.defineProperty(prototype, name, {
        ...descriptor,
        value: function (this: any, ...args: any[]) {
          assert.equal(owner === null || owner === this, true)
          owner = this
          return Reflect.apply(descriptor.value, this, args)
        },
      })
      try {
        const result = body()
        assert.equal(owner !== null, true)
        return { owner, result }
      } finally {
        Object.defineProperty(prototype, name, descriptor)
      }
    }
    const restorePair = (f: any, uses: any, saved: any) => {
      const server = f.server,
        registry = server.world.entityManager.entities,
        sectors = new api.SectorPlacement(),
        ownership = server.ownership.validateCheckpoint(copy(saved.ownership), sectors),
        physical = sectors.prepare(),
        resources = server.resources.prepareRestore(copy(saved.resources), saved.scripts.engine.clockMs),
        worldAi = api.Ai.prepareWorldRestore(server.ais, copy(saved.ai), saved.scripts.engine.clockMs),
        scripts = server.scripts.prepareRestore(copy(saved.scripts)),
        calendar = server.calendar.prepareRestore(copy(saved.calendar), saved.scripts.engine.clockMs),
        universe = server.captureReferenceUniverse(),
        references = server.liveReferences.prepareRestore(copy(saved.references), registry, universe),
        counts = uses.prepareRestore(copy(saved.uses)),
        links = server.sourceGroundOrder.prepareRestore(copy(saved.ground), {
          allocations: references.allocations,
          registry,
        }),
        worldReferences = server.prepareReferenceWorldCommit(references, registry, {
          links,
          ...(server.objectLights ? { restore: copy(saved.objectLights) } : {}),
        })
      assert.equal(server.combat.snapshot(), null, 'standalone profile has no independent Combat clock')
      for (const prepared of worldAi.byMap.values())
        assert.equal(prepared.positions.size, 0, 'this Source fixture has no AI actors requiring physical placement')
      assert.equal(ownership.terrainFlags !== undefined, true)
      const healing = f.queue.prepareCheckpointRestore(copy(saved.queue), {
        allocations: references.allocations,
        registry,
        resources,
        ownership: ownership.terrainFlags,
        scripts,
      })
      const apply = () => {
        physical.preflight(false)
        ownership.preflight(false)
        resources.preflightApply()
        worldReferences.preflightApply()
        counts.preflightApply()
        healing.preflightApply()
        ownership.apply()
        physical.apply()
        resources.apply()
        worldAi.apply()
        calendar.apply()
        server.scripts.restore(scripts)
        worldReferences.apply()
        counts.apply()
        healing.apply()
      }
      const undo = () => {
        healing.preflightRollback()
        counts.preflightRollback()
        worldReferences.preflightRollback()
        resources.preflightRollback()
        healing.rollback()
        counts.rollback()
        worldReferences.rollback()
        server.scripts.rollbackRestore(scripts)
        calendar.rollback()
        worldAi.rollback()
        resources.rollback()
        physical.rollback()
        ownership.rollback()
        healing.discard()
        counts.discard()
        worldReferences.discard()
        calendar.discard()
        resources.discard()
      }
      const publish = () => {
        healing.publish()
        counts.publish()
        calendar.publish()
        resources.publish()
        worldReferences.publish()
        healing.discard()
        counts.discard()
        worldReferences.discard()
        calendar.discard()
        resources.discard()
      }
      return { apply, undo, publish }
    }
    const stable = (f: any, uses: any) => ({
      hp: f.server.resources.readCurrent('0').hitPoints,
      rawDamage: f.server.player.base.health.damage,
      rng: f.server.scripts.engine.snapshot().rng,
      uses: digest(uses.snapshot()),
      ownership: digest(f.server.ownership.checkpointStates()),
      social: digest(f.server.originalSocial.snapshot()),
      ground: digest(f.server.sourceGroundOrder.snapshot()),
      pcGold: f.server.gold.amount('0'),
      npcGold: f.server.gold.amount(ACTOR),
    })
    const retainedKit = (f: any, saved: any, kit: string) => {
      const reference = saved.queue.cell.references.kit,
        member = f.server.liveReferences.allocationRow(reference.handle)
      assert.equal(member?.actor !== null && member?.actor !== undefined, true)
      assert.equal(member.actor.sourcePath, kit)
      assert.equal(member.actor.generic.usageCountRemaining, 10)
      assert.equal(f.server.ownership.isDestroyed(kit), true)
      assert.equal(f.server.world.entityManager.entities.get(member.actor.id) === member.actor, true)
      assert.deepEqual(
        {
          key: member.row.key,
          incarnation: member.row.incarnation,
          handle: member.row.handle,
          currentObjectId: member.row.currentObjectId,
          rawObjectId: member.row.rawObjectId,
          typeId: member.row.typeId,
          prototypeId: member.row.prototypeId,
          active: member.row.active,
        },
        {
          key: reference.key,
          incarnation: reference.incarnation,
          handle: reference.handle,
          currentObjectId: reference.currentObjectId,
          rawObjectId: reference.rawObjectId,
          typeId: reference.typeId,
          prototypeId: reference.prototypeId,
          active: reference.active,
        },
      )
      return member.actor
    }
    const freed = (f: any, saved: any) => {
      const q = copy(f.queue.checkpoint()),
        cell = q.cell
      assert.equal(cell !== null, true)
      assert.equal(cell.freed, true)
      assert.equal(cell.state.active, false)
      assert.equal(cell.state.process?.phase, 'post-interrupt')
      assert.equal(cell.state.frames.length, 0)
      assert.equal(q.scheduler.phase, 'pumping')
      assert.equal(q.scheduler.inFlight !== null, true)
      assert.deepEqual([f.queue.readPose().action, f.queue.readPose().frame], [0, 0])
      assert.deepEqual(q, saved.queue)
    }
    const unchangedFile = async (expected: any) => {
      const handle = await fs.open(file, 'r'),
        hash = crypto.createHash('sha256')
      let length = 0
      try {
        for await (const bytes of handle.createReadStream({ autoClose: false })) {
          length += bytes.length
          assert.equal(length <= 32 * 1024 * 1024, true)
          hash.update(bytes)
        }
      } finally {
        await handle.close()
      }
      assert.deepEqual([length, hash.digest('hex')], [expected.bytes, expected.sha256])
    }
    async function firstWorld() {
      const f = await fixture(t, file)
      try {
        await f.approach()
        const original = f.firstKit(),
          kit = original.sourcePath,
          rawEntity = original.entity
        for (let remaining = 9; remaining >= 1; remaining--) {
          const request = f.request()
          assert.equal(request.kit, kit)
          await f.until(() => !f.queue.hasGoal(), 500, 250)
          await f.pause()
          assert.equal(count(f.image(), kit), remaining)
          await f.resume()
        }
        const observed = observe(api.GenericUses.prototype, 'readSelectedKit', () => f.request()),
          uses = observed.owner,
          request = observed.result
        assert.equal(request.kit, kit)
        await f.until(() => f.queue.hasGoal() && f.server.ownership.isDestroyed(kit))
        await f.pause()
        const base = await f.save()
        assert.equal(base.saved.version, 71)
        assert.equal(base.saved.originalNpcHealing.queue.cell !== null, true)
        assert.equal(count(base.saved, kit), 1)
        assert.equal(f.server.scripts.engine.snapshot().rng, request.rngAfter)
        assert.equal(rawEntity.generic.usageCountRemaining, 10)
        await f.resume()
        assert.equal(f.server.paused, false)
        // Continue the already charged request through real committed operations.
        // No paused flag, frame, clock or full Server envelope is patched.
        let steps = 0,
          clocks = 0,
          reached = false
        for (let budget = 0; budget < 1000; budget++) {
          const q = f.queue.checkpoint(),
            cell = q.cell
          if (cell?.freed) {
            assert.equal(cell.state.process?.phase, 'post-interrupt')
            reached = true
            break
          }
          assert.equal(cell !== null, true, 'actual retained H cell must survive to native free')
          const s = q.scheduler
          if (s.phase === 'idle') {
            commit(
              f.server.scripts.engine.prepareDraft(
                (draft: any) => {
                  f.queue.stageClock(250, false, draft)
                },
                { scriptId: 'engine:source-freed-tail-clock', line: 0 },
              ),
            )
            clocks++
          } else if (s.inFlight || (s.pumpEvents < 501 && s.main[0]?.dueNative <= s.clockNative)) {
            let result: any = null
            commit(
              f.server.scripts.engine.prepareDraft(
                (draft: any) => {
                  result = f.queue.stepEvent(draft)
                },
                { scriptId: 'engine:source-freed-tail-step', line: 0 },
              ),
            )
            assert.equal(result !== null, true)
            steps++
          } else f.queue.drain() // No due event: actual owner only merges/closes pump.
        }
        assert.equal(reached, true, 'actual Source VM reaches native freed/post-interrupt continuation')
        assert.equal(steps > 0, true)
        const saved = capture(f, uses),
          beforeStable = stable(f, uses)
        assert.equal(
          saved.social,
          digest(base.saved.originalSocial),
          'public base already owns destruction/CheckWield state',
        )
        assert.equal(saved.uses.kits.find((row: any) => row.sourcePath === kit)?.usageCountRemaining, 1)
        assert.equal(saved.scripts.engine.rng, request.rngAfter)
        assert.equal(beforeStable.pcGold, 400)
        assert.equal(beforeStable.npcGold, 0)
        freed(f, saved)
        assert.equal(retainedKit(f, saved, kit) === rawEntity, true)
        f.queue.drain()
        assert.equal(f.queue.hasGoal(), false)
        const terminal = capture(f, uses)
        const reversible = restorePair(f, uses, saved)
        reversible.apply()
        reversible.undo()
        healthy(f.server)
        assert.deepEqual(copy(f.queue.checkpoint()), terminal.queue)
        assert.equal(digest(f.server.scripts.snapshot()), digest(terminal.scripts))
        assert.equal(digest(uses.snapshot()), digest(terminal.uses))
        assert.equal(digest(f.server.ownership.checkpointStates()), digest(terminal.ownership))
        assert.deepEqual(copy(f.server.sourceGroundOrder.snapshot()), terminal.ground)
        assert.deepEqual(copy(api.Ai.snapshotWorld(f.server.ais)), terminal.ai)
        const retry = restorePair(f, uses, saved)
        retry.apply()
        retry.publish()
        healthy(f.server)
        freed(f, saved)
        assert.deepEqual(copy(api.Ai.snapshotWorld(f.server.ais)), saved.ai)
        assert.equal(retainedKit(f, saved, kit) === rawEntity, true)
        assert.deepEqual(stable(f, uses), beforeStable)
        const clock = f.server.scripts.clockMs,
          native = saved.queue.scheduler.clockNative
        await f.frame(10)
        assert.equal(f.queue.hasGoal(), false)
        assert.equal(f.server.scripts.clockMs, clock + 80)
        assert.equal(f.queue.checkpoint().scheduler.clockNative, native + 80)
        assert.deepEqual(stable(f, uses), beforeStable)
        await f.pause()
        idle(f.image())
        await unchangedFile(base)
        console.info(
          'source-freed-tail-retained',
          JSON.stringify({ steps, clocks, kit, oldUses: 1, publicIntracallbackSaveClaim: false }),
        )
        return { base, saved, stable: beforeStable, kit }
      } finally {
        await f.close()
      }
    }
    const accepted = await firstWorld()
    await immediate()
    const f = await fixture(t, file)
    try {
      await f.pause()
      // PUBLIC Load consumes the untouched post-effect schema63 base. Only later
      // actual owner snapshots restore the committed freed tail, not a fake Save.
      const prototype = api.GenericUses.prototype,
        descriptor = Object.getOwnPropertyDescriptor(prototype, 'prepareRestore')!
      let uses: any = null
      Object.defineProperty(prototype, 'prepareRestore', {
        ...descriptor,
        value: function (this: any, ...args: any[]) {
          assert.equal(uses === null || uses === this, true)
          uses = this
          return Reflect.apply(descriptor.value, this, args)
        },
      })
      try {
        await f.load()
      } finally {
        Object.defineProperty(prototype, 'prepareRestore', descriptor)
      }
      assert.equal(uses !== null, true)
      assert.equal(f.server.ownership.isDestroyed(accepted.kit), true)
      assert.equal(digest(f.server.originalSocial.snapshot()), accepted.saved.social)
      const physical = restorePair(f, uses, accepted.saved)
      physical.apply()
      physical.publish()
      healthy(f.server)
      freed(f, accepted.saved)
      assert.deepEqual(copy(api.Ai.snapshotWorld(f.server.ais)), accepted.saved.ai)
      assert.deepEqual(stable(f, uses), accepted.stable)
      const old = retainedKit(f, accepted.saved, accepted.kit)
      assert.equal(f.firstKit().sourcePath !== accepted.kit, true, 'fresh restore cannot resurrect or reselect old kit')
      await f.resume()
      const clock = f.server.scripts.clockMs,
        native = accepted.saved.queue.scheduler.clockNative
      await f.frame(10)
      assert.equal(f.queue.hasGoal(), false)
      assert.equal(f.server.scripts.clockMs, clock + 80)
      assert.equal(f.queue.checkpoint().scheduler.clockNative, native + 80)
      assert.deepEqual(stable(f, uses), accepted.stable)
      assert.equal(retainedKit(f, accepted.saved, accepted.kit) === old, true)
      await f.pause()
      idle(f.image())
      await unchangedFile(accepted.base)
      console.info(
        'source-freed-tail-fresh',
        JSON.stringify({
          kit: accepted.kit,
          oldUses: 1,
          postInterruptResumed: true,
          publicBaseLoad: true,
          publicIntracallbackSaveClaim: false,
        }),
      )
    } finally {
      await f.close()
    }
  },
)
export type {}
