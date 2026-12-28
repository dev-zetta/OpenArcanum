// SPDX-License-Identifier: GPL-3.0-or-later
// Private Source6 data is optional in a public checkout. If its stage exists,
// this MUST load the actual world; startup errors are failures, never skips.
// The first case is startup-only; the second buys native10079 and uses it.
// Source actors, damage, clocks, scripts and data are never assigned by this test.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { existsSync } = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-salve-17190-attempt6'),
  dataPath = path.join(stage, 'data'),
  privateStagePresent = existsSync(stage),
  MAP = 'Arcanum1-024-fixed',
  TARGET = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const beforeTalkReceipt = process.env.OPENARCANUM_SOURCE_BEFORE_TALK_RECEIPT,
  replaySourceSalve = process.env.OPENARCANUM_SOURCE_REPLAY_SALVE === '1',
  sameServerSalveRestore = process.env.OPENARCANUM_SOURCE_SAME_SERVER_SALVE_RESTORE === '1',
  restoreLabel = process.env.OPENARCANUM_SOURCE_SALVE_RESTORE_LABEL,
  restoreReceipt = process.env.OPENARCANUM_SOURCE_SALVE_RESTORE_RECEIPT,
  restoreReceiptSha = process.env.OPENARCANUM_SOURCE_SALVE_RESTORE_RECEIPT_SHA256,
  restorePendingReceiptSha = process.env.OPENARCANUM_SOURCE_SALVE_PENDING_RECEIPT_SHA256,
  freshSalveRestoreSelected =
    restoreLabel !== undefined ||
    restoreReceipt !== undefined ||
    restoreReceiptSha !== undefined ||
    restorePendingReceiptSha !== undefined
let api: any

// Read the already-materialized baseline report, without retaining another
// complete stage graph beside the actual Server world or asserting old engine
// code pins as a compatibility gate for this current implementation.
async function verifyStage(): Promise<void> {
  assert.equal(await fs.realpath(stage), stage)
  const file = path.join(stage, 'staging-report.json'),
    handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile(), true)
    assert.equal(before.size, 5710169)
    const buffer = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < buffer.length) {
      const read = await handle.read(buffer, count, buffer.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    const after = await handle.stat(),
      current = await fs.stat(file)
    assert.equal(count, before.size)
    for (const value of [after, current])
      assert.deepEqual(
        [value.dev, value.ino, value.size, value.mtimeMs, value.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    const bytes = buffer.subarray(0, count)
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      'f7dd1858e0e533fcc3c1327a389d4b073d1031648e5e2c1f255a9551d2798eb6',
    )
    const report = JSON.parse(bytes.toString('utf8'))
    assert.equal(report.completed, true)
    assert.equal(report.version, 6)
    assert.equal(report.dataPath, dataPath)
    assert.equal(report.profile, 'selected-editor-source-realtime-salve-150-2-17190-v1')
    assert.equal(report.files.length, 27062)
    assert.equal(report.addedFiles.length, 0)
    assert.equal(report.baseFiles, 27062)
    assert.deepEqual(report.source5PreservedExcept, ['rules/ItemSpellExecution.json'])
    assert.equal(report.changedExistingFiles.length, 1)
    assert.equal(report.changedExistingFiles[0].path, 'rules/ItemSpellExecution.json')
    assert.deepEqual(
      [
        report.changedExistingFiles[0].changedField,
        report.changedExistingFiles[0].beforeValue,
        report.changedExistingFiles[0].afterValue,
      ],
      ['profile', 'selected-source-realtime-salve-v1', 'selected-editor-source-realtime-salve-v1'],
    )
    assert.equal(report.sourceInputsUnchanged, true)
    assert.equal(report.originalDataUnchanged, true)
    assert.equal(report.runtimeVerified, false)
    assert.equal(report.worldLoads, 0)
  } finally {
    await handle.close()
  }
}

before(async () => {
  assert.equal(
    process.env.OPENARCANUM_SOURCE_SAME_SERVER_SALVE_RESTORE === undefined || sameServerSalveRestore,
    true,
    'same-server Salve restore opt-in must be exactly1',
  )
  if (!privateStagePresent) {
    assert.equal(
      beforeTalkReceipt === undefined &&
        process.env.OPENARCANUM_SOURCE_BEFORE_TALK_RECEIPT_SHA256 === undefined &&
        !replaySourceSalve &&
        !sameServerSalveRestore &&
        !freshSalveRestoreSelected,
      true,
      'an explicitly selected diagnostic receipt/replay/restore requires the actual Source6 stage',
    )
    return
  }
  await verifyStage()
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {createAuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer'; export {readAuthorityOriginalPickupCounter} from './server/authority/AuthorityOriginalSpellWorld'; export {default as Location} from './shared/Location'; export {readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost'; export {originalEyeCandyArtFrame} from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

async function sourceWorld(t: import('node:test').TestContext, verifiedCheckpointBytes?: Uint8Array) {
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'source-salve-server-')),
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath: path.join(scratch, 'checkpoint.json'),
    }),
    sockets: import('socket.io-client').Socket[] = [],
    privateIds = new Set<string>(),
    transportFaults: string[] = [],
    phaseTotals = new Map<string, { calls: number; ms: number }>(),
    restorePhaseReaders: (() => void)[] = []
  const runtimeErrors: string[] = [],
    originalConsoleError = console.error
  console.error = (...values: unknown[]) => {
    if (runtimeErrors.length < 8)
      runtimeErrors.push(
        values
          .map(value =>
            value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext error]',
          )
          .join(' ')
          .slice(0, 4096),
      )
    Reflect.apply(originalConsoleError, console, values)
  }
  t.after(async () => {
    for (const restore of restorePhaseReaders.reverse()) restore()
    for (const socket of sockets) socket.disconnect()
    try {
      await server.stop()
      assert.equal(server.timer, null)
      assert.equal(server.httpServer?.listening ?? false, false)
      assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
      assert.equal(server.world?.entityManager.dynamicEntities.size ?? 0, 0)
      assert.equal(server.assetLoader?.archives.length ?? 0, 0)
      assert.deepEqual(runtimeErrors, [], 'actual Source world must have no runtime error logs')
    } finally {
      console.error = originalConsoleError
      await fs.rm(scratch, { recursive: true, force: true })
    }
  })
  // Only the opt-in diagnostic supplies already bounded/hash-verified PUBLIC
  // Save bytes. This is a fresh private checkpoint store, never source data.
  if (verifiedCheckpointBytes)
    await fs.writeFile(path.join(scratch, 'checkpoint.json'), verifiedCheckpointBytes, { flag: 'wx' })
  const connection = await server.start()
  // Freeze only the test driver, not Script/NPC/goal policy or any game clock.
  // Later movement/casting cases may pump the actual public simulation below.
  clearInterval(server.timer)
  server.timer = null
  // Optional bounded timing only: delegate every real operation unchanged.
  // No timing hook grants a source capability or replaces a simulation result.
  if (process.env.OPENARCANUM_SOURCE_TRACE_PHASES === '1') {
    const trace = (owner: any, key: string, label: string) => {
      if (!owner || typeof owner[key] !== 'function') return
      const original = owner[key],
        descriptor = Object.getOwnPropertyDescriptor(owner, key)
      owner[key] = function (...args: any[]) {
        const started = performance.now()
        try {
          const result = original.apply(this, args)
          if (label === 'prepareReferenceWorldCommit' && result) {
            return Object.freeze({
              ...result,
              publish() {
                try {
                  return result.publish()
                } catch (error) {
                  const details: string[] = []
                  const visit = (value: unknown, depth: number) => {
                    if (details.length >= 12 || depth > 4) return
                    details.push(
                      (value instanceof Error ? value.name + ': ' + value.message : '[nontext failure]').slice(0, 2048),
                    )
                    if (value instanceof AggregateError)
                      for (const child of value.errors.slice(0, 8)) visit(child, depth + 1)
                  }
                  visit(error, 0)
                  console.error('source publication causes:', JSON.stringify(details))
                  throw error
                }
              },
            })
          }
          return result
        } catch (error) {
          if (label === 'gold.referenceMember')
            console.error('source Gold reference cause:', error instanceof Error ? error.message : '[nontext failure]')
          throw error
        } finally {
          const row = phaseTotals.get(label) ?? { calls: 0, ms: 0 }
          row.calls++
          row.ms += performance.now() - started
          phaseTotals.set(label, row)
        }
      }
      restorePhaseReaders.push(() => {
        if (descriptor) Object.defineProperty(owner, key, descriptor)
        else delete owner[key]
      })
    }
    for (const key of [
      'advanceMovement',
      'refreshOriginalMapLighting',
      'syncAi',
      'itemSpellActionContext',
      'publish',
      'getSnapshot',
      'dispatchCommand',
      'converse',
      'prepareReferenceWorldCommit',
    ])
      trace(server, key, key)
    trace(server.scripts, 'tick', 'scripts.tick')
    trace(server.objectLights, 'advance', 'lights.advance')
    trace(server.npcBirths, 'tick', 'npcBirths.tick')
    trace(server.gold, 'referenceMember', 'gold.referenceMember')
  }
  const drainPhaseTimings = () => {
    const rows = [...phaseTotals].map(([label, row]) => [label, row.calls, Math.round(row.ms)])
    phaseTotals.clear()
    return rows
  }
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
    const lane: any = {
      socket,
      joined: null,
      latest: null,
      health: new Set<number>(),
      visible: [],
      lastVisible: '',
      retired: false,
      healthByEpoch: new Map<number, Set<number>>(),
      retiredEpochs: new Set<number>(),
      lastVisibleEpoch: null,
      minimumEpoch: null,
    }
    socket.on('authority:snapshot', (value: any) => {
      try {
        assert.equal(value.version, 27)
        if (lane.minimumEpoch !== null)
          assert.equal(
            value.scriptEpoch >= lane.minimumEpoch,
            true,
            'public delivery must not return to a retired source epoch',
          )
        lane.latest = value
        const resource = value.resources?.actors.find((row: any) => row.id === TARGET)
        if (resource) {
          lane.health.add(resource.hitPoints)
          if (!lane.healthByEpoch.has(value.scriptEpoch)) {
            assert.equal(lane.healthByEpoch.size < 8, true, 'bounded restored source epochs')
            lane.healthByEpoch.set(value.scriptEpoch, new Set<number>())
          }
          lane.healthByEpoch.get(value.scriptEpoch).add(resource.hitPoints)
        }
        const visible = (value.originalOverlays?.lanes ?? []).filter((row: any) => row.actorId === TARGET)
        const signature = JSON.stringify(
            visible.map((row: any) => [row.kind, row.index, row.effectId, row.frame, row.actorIncarnation]),
          ),
          sameEpoch = lane.lastVisibleEpoch === value.scriptEpoch
        if (visible.length && (!sameEpoch || signature !== lane.lastVisible)) {
          assert.equal(lane.visible.length < 64, true, 'bounded actual source frame trace')
          lane.visible.push({
            epoch: value.scriptEpoch,
            revision: value.revision,
            lanes: visible.map((row: any) => ({
              kind: row.kind,
              index: row.index,
              effectId: row.effectId,
              frame: row.frame,
              scale: row.sourceScale.effectivePercent,
              actorIncarnation: row.actorIncarnation,
            })),
          })
        }
        if (sameEpoch && !visible.length && lane.lastVisible && lane.lastVisible !== '[]') {
          lane.retired = true
          lane.retiredEpochs.add(value.scriptEpoch)
        }
        lane.lastVisible = signature
        lane.lastVisibleEpoch = value.scriptEpoch
        if (token === connection.observerToken && privateIds.size) {
          const serialized = JSON.stringify(value)
          for (const id of privateIds)
            assert.equal(
              serialized.includes(id),
              false,
              'observer must not receive the held/consumed source item identity',
            )
        }
      } catch (error) {
        if (transportFaults.length < 8)
          transportFaults.push(error instanceof Error ? error.message : 'snapshot failure')
      }
    })
    await new Promise<void>((resolve, reject) => {
      const connected = () => {
          socket.off('connect_error', failed)
          resolve()
        },
        failed = (error: Error) => {
          socket.off('connect', connected)
          reject(error)
        }
      socket.once('connect', connected)
      socket.once('connect_error', failed)
      socket.connect()
    })
    const joined = await socket.timeout(12000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    assert.equal(joined.version, 27)
    let nextId = joined.nextCommandId
    const command = async (type: string, fields: Record<string, unknown> = {}) => {
      const snapshot = server.getSnapshot()
      assert.equal(snapshot !== null, true, 'source Server stopped before the real command')
      const started = performance.now()
      try {
        const result = await socket.timeout(12000).emitWithAck('authority:command', {
          version: api.PROTOCOL_VERSION,
          id: nextId++,
          actorId: '0',
          type,
          ...fields,
          ...(snapshot.travel ? { mapEpoch: snapshot.mapEpoch } : {}),
        })
        assert.deepEqual(runtimeErrors, [], 'actual Source ' + type + ' must not log runtime errors')
        if (process.env.OPENARCANUM_SOURCE_TRACE === '1')
          console.log(
            'source command: ' +
              JSON.stringify({
                type,
                elapsedMs: Math.round(performance.now() - started),
                ok: result.ok,
                status: result.status,
                kind: result.result?.kind,
                code: result.code,
              }),
          )
        return result
      } catch (error) {
        if (process.env.OPENARCANUM_SOURCE_TRACE === '1')
          console.log(
            'source command failure: ' +
              JSON.stringify({
                type,
                elapsedMs: Math.round(performance.now() - started),
                stopped: server.stopped,
                status: server.lastCommand?.status,
                code: server.lastCommand?.code,
                phases: drainPhaseTimings(),
              }),
          )
        throw new Error('Actual source ' + type + ' command failed', { cause: error })
      }
    }
    lane.joined = joined
    lane.latest = joined.snapshot
    lane.command = command
    return lane
  }
  const owner = await connect(connection.ownerToken),
    observer = await connect(connection.observerToken)
  const snapshot = () => {
    const value = server.getSnapshot()
    assert.equal(value !== null, true, 'actual source Server halted')
    return value
  }
  const advance = (count: number) => {
    assert.equal(Number.isInteger(count) && count >= 0 && count <= 1200, true)
    for (let index = 0; index < count; index++) {
      // Public commands and real world-entry work consume wall time too.
      // Follow the actual monotonic clock without assigning simulation state;
      // each script/casting/overlay pump retains its own 250ms bound.
      server.advanceSimulation(Math.max(performance.now(), server.scriptTickAt + 250))
      assert.equal(server.stopped, false, 'actual source simulation halted')
    }
  }
  return {
    server,
    connection,
    owner,
    observer,
    snapshot,
    advance,
    privateIds,
    transportFaults,
    drainPhaseTimings,
    checkpointPath: path.join(scratch, 'checkpoint.json'),
  }
}

test('actual private Source6 starts the selected editor-source Salve world and serves owner inventory without authored Combat', {
  skip: !privateStagePresent,
  timeout: 180000,
}, async t => {
  const f = await sourceWorld(t),
    initial = f.owner.joined.snapshot
  assert.equal(f.connection.version, 27)
  assert.equal(f.owner.joined.role, 'owner')
  assert.equal(f.observer.joined.role, 'observer')
  assert.equal(initial.mapId, MAP)
  assert.equal(initial.combat, undefined)
  assert.deepEqual(initial.actors.find((row: any) => row.id === '0').location, [84191, 90237])
  assert.equal(f.server.combat.supported, false)
  assert.equal(f.server.combat.has(TARGET), false)
  assert.equal(f.server.ownedItemSpellBackend, null)
  assert.equal(f.server.ownedSpellLights, null)
  assert.equal(f.server.sourceSpellWorld !== null, true)
  assert.equal(f.server.originalSpellAdmission !== null, true)
  assert.equal(f.server.originalSpellAdmission.profile, 'editor-source-occupancy-spell-admission-v1')
  assert.equal(f.server.sourceHistory === null, true, 'editor occupancy must not mint native source history')
  assert.equal(f.server.sourceGroundOrder === null, true, 'editor occupancy must not mint native ground order')
  assert.equal(f.server.sourceSpellWorld.backend.policyIdentity, 'source-pc16086-npc17190-salve20-v1:editor-occupancy')
  assert.equal(f.server.eyeCandyPool.usesOriginalOverlayWords, true)
  const projected = initial.resources.actors
    .filter((row: any) => row.id === '0' || row.id === TARGET)
    .map((row: any) => [
      row.id,
      row.profile,
      row.hitPoints,
      row.maxHitPoints,
      row.fatiguePoints,
      row.maxFatigue,
      row.life,
    ])
  assert.deepEqual(projected, [
    ['0', 'original-pc64', 30, 30, 30, 30, 'conscious'],
    [TARGET, 'original-npc82-68', 55, 58, 50, 50, 'conscious'],
  ])
  const targetPose = initial.npcs.find((row: any) => row.id === TARGET)
  assert.deepEqual(targetPose.location, [84164, 90219])
  assert.equal(initial.originalOverlays.profile, 'selected-source-overlay-presentation-v1')
  assert.equal(initial.originalOverlays.lanes.length, 0)
  const words = f.server.sourceSpellWorld.snapshot()
  assert.equal(words.profile, 'selected-source-salve-current-words-v1')
  assert.equal(words.actors.length, 2)
  assert.equal(words.continuations.length, 0)
  for (const actor of words.actors)
    assert.deepEqual([...actor.fore, ...actor.back, ...actor.underlay], Array(18).fill(0xffffffff))
  assert.equal(f.server.originalSpellCasting.hasPending(), false)

  const inventory = await f.owner.command('inventory')
  assert.equal(inventory.ok, true)
  assert.equal(inventory.result.kind, 'inventory')
  assert.equal(inventory.result.ownerId, '16086.json')
  assert.equal(inventory.result.items.length > 0, true, 'real native startup inventory must be present')
  assert.deepEqual(
    inventory.result.useTargets.map((row: any) => row.id),
    [TARGET],
  )
  for (const item of inventory.result.items.filter((row: any) => row.use?.profile === 'original-item-spell-use-v1')) {
    assert.equal(item.prototypeId, 10079)
    assert.deepEqual(item.use.targetIds, [TARGET])
  }
  // The real default starter contains Gold/clothing, not a forged held Salve.
  // A subsequent gameplay case must acquire10079 through ordinary commerce.
  const forbidden = await f.observer.command('inventory')
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.code, 'FORBIDDEN')
  assert.equal(Object.hasOwn(forbidden, 'result'), false)
  for (const publicView of [f.owner.joined.snapshot, f.observer.joined.snapshot]) {
    assert.equal(Object.hasOwn(publicView, 'inventory'), false)
    assert.equal(Object.hasOwn(publicView, 'originalOverlayWords'), false)
  }
  assert.equal(f.snapshot().resources.actors.find((row: any) => row.id === TARGET).hitPoints, 55)
  // Exercise the real installed Server finalizer without unrelated generator
  // scheduling: a genuine active Script draft advances only the word clock.
  const pool = f.server.sourceSpellWorld.pool,
    beforeWords = f.server.sourceSpellWorld.snapshot(),
    capture = f.server.captureReferenceUniverse,
    descriptor = Object.getOwnPropertyDescriptor(f.server, 'captureReferenceUniverse')
  let captures = 0
  f.server.captureReferenceUniverse = function (options: any) {
    captures++
    return capture.call(this, options)
  }
  try {
    const idle = f.server.scripts.engine.prepareDraft((draft: any) => {
      assert.equal(pool.stageAdvance(100, false, draft), false)
    })
    idle.commit()
    idle.flushEffects()
    assert.equal(idle.publicationErrors.length, 0)
    const afterIdle = f.server.sourceSpellWorld.snapshot()
    assert.equal(captures, 0, 'clock-only source draft must not rebuild the reference/light population')
    assert.equal(afterIdle.animationMs, beforeWords.animationMs + 100)
    assert.equal(afterIdle.fractionMs, beforeWords.fractionMs)
    assert.equal(afterIdle.sequence, beforeWords.sequence)
    assert.equal(afterIdle.continuations.length, 0)
    assert.equal(
      f.server.sourceSpellWorld.currentPresentation({
        epoch: f.server.scriptEpoch,
        revision: f.server.revision,
        mapId: MAP,
        mapEpoch: f.server.mapEpoch,
      }).lanes.length,
      0,
    )
    // An empty scalar clear remains a genuine ordered native invalidation.
    // It must still take the common reference/light path exactly once.
    const clear = f.server.scripts.engine.prepareDraft((draft: any) => {
      pool.stageRemoveOverlay(TARGET, 6, 0, draft)
    })
    clear.commit()
    clear.flushEffects()
    assert.equal(clear.publicationErrors.length, 0)
    const afterClear = f.server.sourceSpellWorld.snapshot()
    assert.equal(captures, 1, 'even an empty clear must retain the common reference/light prefix')
    assert.equal(afterClear.animationMs, afterIdle.animationMs)
    assert.equal(afterClear.sequence, afterIdle.sequence + 1)
    assert.equal(afterClear.continuations.length, 0)
    assert.equal(f.snapshot().resources.actors.find((row: any) => row.id === TARGET).hitPoints, 55)
  } finally {
    if (descriptor) Object.defineProperty(f.server, 'captureReferenceUniverse', descriptor)
    else delete f.server.captureReferenceUniverse
  }
  const counterWorld = f.server.sourceSpellWorld
  assert.equal(
    api.readAuthorityOriginalPickupCounter(counterWorld),
    1,
    'actual Source Server initialized its private word',
  )
  const stopped = f.server.stop()
  assert.equal(f.server.stopped, true)
  assert.throws(
    () => api.readAuthorityOriginalPickupCounter(counterWorld),
    { code: 'INVALID_ORIGINAL_PICKUP_COUNTER' },
    'Stop retires the word synchronously before asynchronous teardown',
  )
  await stopped
  assert.throws(() => api.readAuthorityOriginalPickupCounter(counterWorld), /world disposed/)
})

const SHOP_DOOR =
  MAP + '/Sector/1314/1410/Portal/static-559a44ae2b394160a6ffb979a8e50bc0cfed731ae31a5ff99eec05d8862e71d6.json'
const MERCHANT_SEED = MAP + '/Sector/1314/1409/Npc/E15F5BEB-54BF-4531-82DA-84DA2BC623FC.json'
const immediate = () => new Promise<void>(resolve => setImmediate(resolve))
function success(value: any, label: string): any {
  assert.equal(
    value.ok,
    true,
    `${label}: ${String(value.code ?? 'no-code')} ${String(value.message ?? '').slice(0, 400)}`,
  )
  assert.equal(value.version, 27)
  return value
}
function patient(f: any): any {
  return f.snapshot().resources.actors.find((row: any) => row.id === TARGET)
}
async function pumpUntil(f: any, ready: () => boolean, label: string, maximum = 1200): Promise<void> {
  const started = performance.now()
  for (let index = 0; index <= maximum; index++) {
    assert.deepEqual(f.transportFaults, [])
    if (ready()) {
      if (process.env.OPENARCANUM_SOURCE_TRACE === '1')
        console.log(`source progress: ${label}; steps=${index}; elapsedMs=${Math.round(performance.now() - started)}`)
      return
    }
    assert.equal(index < maximum, true, label + ' exceeded the bounded simulation steps')
    const tickStarted = performance.now()
    f.drainPhaseTimings()
    f.advance(1)
    await immediate()
    if (process.env.OPENARCANUM_SOURCE_TRACE === '1' && (index === 0 || (index + 1) % 10 === 0)) {
      const movement = f.server.movement
      console.log(
        `source progress: ${label}; steps=${index + 1}; tickMs=${Math.round(performance.now() - tickStarted)}; elapsedMs=${Math.round(performance.now() - started)}; routeIndex=${movement?.index ?? 'none'}; routeLength=${movement?.path.length ?? 0}; movementMs=${movement ? Math.round(f.server.scriptTickAt - movement.startedAt) : 'none'}`,
      )
      if (process.env.OPENARCANUM_SOURCE_TRACE_PHASES === '1')
        console.log('source phases (inclusive milliseconds): ' + JSON.stringify(f.drainPhaseTimings()))
    }
  }
}
async function delivered(f: any, ready: () => boolean, label: string): Promise<void> {
  const until = performance.now() + 2000
  while (!ready() && performance.now() < until) {
    assert.deepEqual(f.transportFaults, [])
    await new Promise<void>(resolve => setTimeout(resolve, 5))
  }
  assert.deepEqual(f.transportFaults, [])
  assert.equal(ready(), true, label)
}
async function completeApproach(f: any, ack: any, label: string): Promise<void> {
  success(ack, label)
  assert.equal(
    ack.status === 'accepted' || ack.status === 'completed',
    true,
    label + ' must use the real approach protocol',
  )
  if (ack.status === 'accepted') await pumpUntil(f, () => f.server.movement === null, label)
  const terminal = f.server.lastCommand
  assert.equal(terminal.id, ack.id, label + ' command identity')
  assert.equal(
    terminal.status,
    'completed',
    `${label}: ${String(terminal.code ?? 'no-code')} ${String(terminal.message ?? '').slice(0, 300)}`,
  )
}
function advertisedMerchant(f: any): any {
  const view = f.snapshot(),
    templates = view.generatedNpcs.templates.filter((row: any) => row.sourceId === MERCHANT_SEED)
  assert.equal(templates.length, 1, 'the exact real merchant generator template must be advertised')
  const template = templates[0],
    copies = view.generatedNpcs.objects.filter(
      (row: any) =>
        row.sourceId === MERCHANT_SEED &&
        row.templateHash === template.templateHash &&
        row.mapId === MAP &&
        row.off === false,
    )
  assert.equal(copies.length <= 1, true, 'do not choose among duplicate live source merchants')
  if (!copies.length) return null
  const copy = copies[0],
    targets = view.conversationTargets.filter((row: any) => row.id === copy.id)
  if (!targets.length) return null
  assert.equal(targets.length, 1)
  assert.equal(targets[0].kind, 'conversation')
  assert.equal(targets[0].label, 'Gaylin')
  assert.deepEqual(targets[0].location, copy.location)
  assert.notEqual(copy.id, MERCHANT_SEED)
  return { id: copy.id, location: [...copy.location], templateHash: template.templateHash }
}
async function checkpointSummary(f: any): Promise<any> {
  const before = await fs.stat(f.checkpointPath)
  assert.equal(before.isFile(), true)
  assert.equal(before.size > 0 && before.size <= 16 * 1024 * 1024, true)
  const bytes = await fs.readFile(f.checkpointPath)
  assert.equal(bytes.length, before.size)
  const image = JSON.parse(bytes.toString('utf8')),
    target = image.resources.actors.find((row: any) => row.id === TARGET),
    words = image.originalOverlayWords
  assert.equal(image.version, 71)
  assert.equal(words.profile, 'selected-source-salve-current-words-v1')
  // Return detached small summaries; do not retain several complete checkpoint
  // graphs alongside the real Source world.
  return {
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    version: image.version,
    damage: target.healthDamage,
    runs: image.originalSpellRuns.pool.activeCount,
    consumed: image.originalSpellRuns.runs.map((row: any) => row.consumed),
    goals: image.originalSpellCasting.goals.slots.length,
    bindings: image.originalSpellCasting.bindings.length,
    actorWords: words.actors.map((row: any) => ({
      id: row.id,
      fore: [...row.fore],
      back: [...row.back],
      underlay: [...row.underlay],
    })),
    continuations: words.continuations.length,
    animationMs: words.animationMs,
  }
}
async function retainCheckpoint(f: any, label: 'before-talk' | 'pending' | 'active'): Promise<void> {
  if (process.env.OPENARCANUM_SOURCE_CAPTURE_CHECKPOINTS !== '1') return
  const parent = path.join(root, 'local-data/test-results/2026-10-19-source-spell-world')
  await fs.mkdir(parent, { recursive: true })
  f.artifactDirectory ??= await fs.mkdtemp(path.join(parent, 'source-gameplay-'))
  const summary = await checkpointSummary(f),
    file = path.join(f.artifactDirectory, label + '.checkpoint.json')
  await fs.copyFile(f.checkpointPath, file)
  const bytes = await fs.readFile(file)
  assert.equal(bytes.length, summary.bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), summary.sha256)
  // A retained diagnostic image is not acceptance of the remaining gameplay,
  // or of same/fresh-host Load. Those require their own witnessed assertions.
  const receipt = {
    format: 'source-gameplay-checkpoint-diagnostic-v1',
    label,
    stageSha256: 'f7dd1858e0e533fcc3c1327a389d4b073d1031648e5e2c1f255a9551d2798eb6',
    file,
    summary,
    gameplayAccepted: false,
    restoreAccepted: false,
  }
  await fs.writeFile(path.join(f.artifactDirectory, label + '.receipt.json'), JSON.stringify(receipt, null, 2) + '\n')
  console.log(
    'source checkpoint retained: ' + JSON.stringify({ label, file, bytes: summary.bytes, sha256: summary.sha256 }),
  )
}

type SalvePhase = 'pending' | 'active'
interface SalveCapture {
  readonly label: SalvePhase
  readonly bytes: Buffer
  readonly sha256: string
  readonly consumedItemId: string
  readonly playerPoint: number[]
  readonly words: any
  readonly resourceHash: string
  readonly runsHash: string
  readonly castingHash: string
  readonly scriptClock: number
  readonly publicLanes: any[]
}
const dataHash = (value: unknown) =>
  createHash('sha256')
    .update(JSON.stringify(value) ?? assert.fail('detached checkpoint data required'))
    .digest('hex')
function publicSalveLanes(lanes: readonly any[]): any[] {
  return lanes
    .map(row => ({
      actorId: row.actorId,
      kind: row.kind,
      index: row.index,
      effectId: row.effectId,
      playSequence: row.playSequence,
      beginAnimationMs: row.beginAnimationMs,
      rotation: row.rotation,
      frame: row.frame,
      sourceScale: { ...row.sourceScale },
    }))
    .sort((a, b) => a.actorId.localeCompare(b.actorId) || a.kind.localeCompare(b.kind) || a.index - b.index)
}
/** This reader grants no runtime capability: only public Load can validate and
 * install these exact genuinely saved bytes in the real Source world. */
function salveCheckpoint(
  bytes: Buffer,
  label: SalvePhase,
  consumedItemId: unknown,
  expectedVersion: 55 | 58 | 62 = 62,
): SalveCapture {
  assert.equal(bytes.length > 0 && bytes.length <= 16 * 1024 * 1024, true)
  assert.equal(
    typeof consumedItemId === 'string' && consumedItemId.length > 0 && consumedItemId.length <= 1024,
    true,
    'the actual consumed Salve identity must be retained',
  )
  const image = JSON.parse(bytes.toString('utf8')),
    words = image.originalOverlayWords,
    runs = image.originalSpellRuns,
    casting = image.originalSpellCasting,
    target = image.resources.actors.filter((row: any) => row.id === TARGET),
    publicLanes: any[] = []
  assert.equal(image.format, 'openarcanum-local-checkpoint')
  assert.equal(image.version, expectedVersion)
  assert.equal(image.mapId, MAP)
  if (expectedVersion === 62) {
    assert.equal(Object.hasOwn(image, 'originalNpcHealing'), true)
    assert.equal(image.originalNpcHealing, null)
  }
  assert.equal(
    typeof image.rulesVersion === 'string' && image.rulesVersion.length > 0 && image.rulesVersion.length <= 1024,
    true,
  )
  assert.match(image.contentIdentity, /^[a-f0-9]{64}$/)
  assert.equal(image.actor.id, '0')
  assert.equal(
    Array.isArray(image.actor.location) &&
      image.actor.location.length === 2 &&
      image.actor.location.every((n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0),
    true,
  )
  assert.equal(target.length, 1)
  assert.equal(target[0].healthDamage, label === 'pending' ? 3 : 0)
  assert.equal(
    image.ownership.destroyed.filter((row: any) => row.id === consumedItemId).length,
    1,
    'saved consumed Salve must have exactly one real ownership tombstone',
  )
  assert.equal(
    image.ownership.owners.some((row: any) => row.items.some((item: any) => item.id === consumedItemId)),
    false,
    'a consumed Salve cannot remain in a saved inventory',
  )
  assert.equal(runs.pool.activeCount, label === 'pending' ? 1 : 0)
  assert.equal(runs.runs.length, label === 'pending' ? 1 : 0)
  assert.equal(casting.goals.slots.length, label === 'pending' ? 1 : 0)
  assert.equal(casting.bindings.length, label === 'pending' ? 1 : 0)
  if (label === 'pending') {
    assert.equal(runs.runs[0].consumed, true)
    assert.equal(runs.runs[0].origin.sourceId, consumedItemId)
    assert.equal(casting.bindings[0].runSlot, runs.runs[0].slot)
    assert.equal(casting.goals.slots[0].spellRunId, runs.runs[0].slot)
  }
  assert.equal(words.version, 1)
  assert.equal(words.profile, 'selected-source-salve-current-words-v1')
  assert.equal(words.mapId, MAP)
  assert.deepEqual(
    words.actors.map((row: any) => row.id),
    ['0', TARGET],
  )
  assert.equal(words.continuations.length, label === 'pending' ? 0 : 1)
  for (const actor of words.actors) {
    assert.equal(actor.fore.length, 7)
    assert.equal(actor.back.length, 7)
    assert.equal(actor.underlay.length, 4)
    assert.equal(actor.foreOwners.length, 7)
    assert.equal(actor.backOwners.length, 7)
    assert.deepEqual(actor.underlay, Array(4).fill(0xffffffff))
    for (const kind of ['fore', 'back'] as const)
      for (let index = 0; index < 7; index++) {
        const word = actor[kind][index],
          owner = actor[kind + 'Owners'][index]
        if (word === 0xffffffff) {
          assert.equal(owner, null)
          continue
        }
        assert.equal(label, 'active')
        assert.equal(actor.id, TARGET)
        const plays = words.continuations.filter((row: any) => row.effectId === owner)
        assert.equal(plays.length, 1)
        const play = plays[0]
        assert.equal(play.actorId, actor.id)
        assert.equal(play[kind], index)
        assert.equal(play.nativeScaleCode, 4)
        assert.equal(play.rotation, 4)
        publicLanes.push({
          actorId: actor.id,
          kind,
          index,
          effectId: play.effectId,
          playSequence: play.playSequence,
          beginAnimationMs: play.beginAnimationMs,
          rotation: play.rotation,
          frame: api.originalEyeCandyArtFrame(word),
          sourceScale: {
            profile: 'selected-source-overlay-scale-v1',
            nativeCode: 4,
            actorPercent: 100,
            effectivePercent: 100,
          },
        })
      }
  }
  assert.equal(publicLanes.length, label === 'pending' ? 0 : 2)
  return {
    label,
    bytes,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    consumedItemId: consumedItemId as string,
    playerPoint: [...image.actor.location],
    words,
    resourceHash: dataHash(image.resources),
    runsHash: dataHash(runs),
    castingHash: dataHash(casting),
    scriptClock: image.scripts.engine.clockMs,
    publicLanes: publicSalveLanes(publicLanes),
  }
}
async function captureSalveCheckpoint(f: any, label: SalvePhase, itemId: string): Promise<SalveCapture> {
  return salveCheckpoint(await stableDiagnosticBytes(f.checkpointPath, 16 * 1024 * 1024), label, itemId)
}
function epochHasHealth(lane: any, epoch: number, hp: number): boolean {
  return lane.healthByEpoch.get(epoch)?.has(hp) === true
}
function epochHasVisible(lane: any, epoch: number): boolean {
  return lane.visible.some((row: any) => row.epoch === epoch)
}
/** Public same/fresh Load; all comparisons are detached scalar/native images.
 * Pause may finish a real frame first. The selected Save must still win. */
async function loadSalveCheckpoint(
  t: import('node:test').TestContext,
  f: any,
  input: SalveCapture,
  mode: 'same-server' | 'fresh-server',
): Promise<number> {
  f.privateIds.add(input.consumedItemId)
  const manager = f.server.world.entityManager,
    player = f.server.player,
    target = [...manager.entities.values()].find((row: any) => row.sourcePath === TARGET)
  assert.equal(!!target, true)
  success(await f.owner.command('pause'), mode + ' ' + input.label + ' public Pause')
  const prior = f.snapshot(),
    priorIncarnations = new Map(prior.spellEyeCandy.actors.map((row: any) => [row.id, row.incarnation]))
  assert.equal(prior.pause.paused, true)
  success(await f.owner.command('load'), mode + ' ' + input.label + ' public Load')
  const restored = f.snapshot(),
    epoch = restored.scriptEpoch
  assert.equal(restored.pause.paused, true)
  assert.equal(epoch, prior.scriptEpoch + 1)
  assert.equal(restored.resources.epoch, prior.resources.epoch + 1)
  if (prior.travel) assert.equal(restored.mapEpoch, prior.mapEpoch + 1)
  assert.equal(f.server.player === player, true)
  assert.equal([...manager.entities.values()].find((row: any) => row.sourcePath === TARGET) === target, true)
  for (const actor of [player, target]) {
    const handle = f.server.liveReferences.handleFor(actor)
    assert.equal(!!handle, true)
    assert.equal(f.server.liveReferences.resolve(handle).entity === actor, true)
  }
  assert.deepEqual(restored.actors.find((row: any) => row.id === '0').location, input.playerPoint)
  assert.equal(f.server.movement === null, true)
  assert.equal(restored.combat, undefined)
  assert.equal(patient(f).hitPoints, input.label === 'pending' ? 55 : 58)
  assert.equal(patient(f).maxHitPoints, 58)
  assert.equal(target.base.health.damage, 3, 'immutable native damage is not the mutable restore writer')
  assert.equal(
    dataHash(f.server.resources.snapshot()),
    input.resourceHash,
    'exact saved canonical damage/sequences/clock',
  )
  assert.equal(
    dataHash(f.server.originalSpellRuns.snapshot()),
    input.runsHash,
    'exact saved native run cells and historical consumed origin',
  )
  assert.equal(
    dataHash(f.server.originalSpellCasting.snapshot()),
    input.castingHash,
    'exact saved scheduler/deadline/binding image',
  )
  assert.equal(
    dataHash(f.server.sourceSpellWorld.snapshot()),
    dataHash(input.words),
    'exact saved18-word lanes/owners/continuation order/fraction/clock',
  )
  assert.equal(f.server.scripts.snapshot().engine.clockMs, input.scriptClock)
  assert.equal(f.server.originalSpellCasting.hasPending(), input.label === 'pending')
  assert.deepEqual(
    publicSalveLanes(restored.originalOverlays.lanes),
    input.publicLanes,
    'current lane frames come from saved words, never absolute age',
  )
  assert.equal(restored.originalOverlays.epoch, epoch)
  assert.equal(restored.originalOverlays.animationMs, input.words.animationMs)
  assert.equal(restored.originalOverlays.sequence, input.words.sequence)
  for (const id of ['0', TARGET]) {
    const actor = restored.spellEyeCandy.actors.find((row: any) => row.id === id)
    assert.equal(!!actor, true)
    assert.match(actor.incarnation, /^[a-f0-9]{32}$/)
    assert.notEqual(actor.incarnation, priorIncarnations.get(id), 'restored public actor incarnation must be fresh')
    for (const lane of restored.originalOverlays.lanes.filter((row: any) => row.actorId === id))
      assert.equal(lane.actorIncarnation, actor.incarnation)
  }
  await delivered(
    f,
    () => f.owner.latest?.scriptEpoch === epoch && f.observer.latest?.scriptEpoch === epoch,
    'both real sockets receive the restored Salve epoch',
  )
  for (const lane of [f.owner, f.observer]) {
    assert.deepEqual(publicSalveLanes(lane.latest.originalOverlays.lanes), input.publicLanes)
    assert.equal(
      lane.latest.resources.actors.find((row: any) => row.id === TARGET).hitPoints,
      input.label === 'pending' ? 55 : 58,
    )
    assert.equal(JSON.stringify(lane.latest).includes(input.consumedItemId), false)
    lane.minimumEpoch = epoch
  }
  const held = success(await f.owner.command('inventory'), 'restored consumed Salve private inventory')
  assert.equal(
    held.result.items.some((row: any) => row.id === input.consumedItemId),
    false,
  )
  assert.equal(f.server.ownership.itemView(input.consumedItemId)?.destroyed, true)
  assert.equal(
    createHash('sha256')
      .update(await stableDiagnosticBytes(f.checkpointPath, 16 * 1024 * 1024))
      .digest('hex'),
    input.sha256,
    'public Load must not rewrite its selected image',
  )
  t.diagnostic(
    `${mode} ${input.label} public Load restored exact run/goal/word/clock image; checkpoint ${input.sha256}`,
  )
  success(await f.owner.command('resume'), mode + ' ' + input.label + ' public Resume')
  return epoch
}
async function finishRestoredSalve(
  t: import('node:test').TestContext,
  f: any,
  input: SalveCapture,
  epoch: number,
): Promise<void> {
  if (input.label === 'pending')
    await pumpUntil(
      f,
      () => !f.server.originalSpellCasting.hasPending(),
      'restored pending source cast finishes naturally',
      100,
    )
  assert.equal(patient(f).hitPoints, 58)
  await delivered(
    f,
    () => [f.owner, f.observer].every(lane => epochHasHealth(lane, epoch, 58) && epochHasVisible(lane, epoch)),
    'both current-epoch sockets witness the restored Heal/current lanes',
  )
  const lanes = f.snapshot().originalOverlays.lanes
  assert.equal(lanes.length, 2)
  assert.deepEqual(lanes.map((row: any) => row.kind).sort(), ['back', 'fore'])
  assert.equal(new Set(lanes.map((row: any) => row.effectId)).size, 1)
  if (input.label === 'active')
    assert.deepEqual(
      lanes.map((row: any) => row.effectId),
      input.publicLanes.map((row: any) => row.effectId),
      'active Load preserves historical effect identity',
    )
  const sequence = f.server.resources.snapshot().sequence
  await pumpUntil(
    f,
    () => f.server.sourceSpellWorld.snapshot().continuations.length === 0,
    'restored native paired lanes retire naturally',
    32,
  )
  await delivered(
    f,
    () => f.owner.retiredEpochs.has(epoch) && f.observer.retiredEpochs.has(epoch),
    'both current-epoch sockets witness restored native retirement',
  )
  f.advance(2)
  await immediate()
  const words = f.server.sourceSpellWorld.snapshot(),
    runs = f.server.originalSpellRuns.snapshot(),
    casting = f.server.originalSpellCasting.snapshot()
  for (const row of words.actors)
    assert.deepEqual([...row.fore, ...row.back, ...row.underlay], Array(18).fill(0xffffffff))
  assert.equal(words.continuations.length, 0)
  assert.equal(runs.pool.activeCount, 0)
  assert.equal(runs.runs.length, 0)
  assert.equal(casting.goals.slots.length, 0)
  assert.equal(casting.bindings.length, 0)
  assert.equal(patient(f).hitPoints, 58)
  assert.equal(f.server.resources.snapshot().sequence, sequence, 'retired restored execution must not heal twice')
  const held = success(await f.owner.command('inventory'), 'finished restored private inventory')
  assert.equal(
    held.result.items.some((row: any) => row.id === input.consumedItemId),
    false,
  )
  assert.equal(
    held.result.useTargets.some((row: any) => row.id === TARGET),
    false,
  )
  assert.equal(f.snapshot().combat, undefined)
  assert.deepEqual(f.transportFaults, [])
  t.diagnostic(
    `${input.label} restore finished in its own epoch${epoch}; consumed Salve remains absent, ${input.label === 'pending' ? 'restored cast heals55→58' : 'saved healed58 survives'} and current902 retire naturally; no pixel/native-save parity claim`,
  )
}
async function nativeApproachPatient(f: any): Promise<void> {
  const point = f.snapshot().npcs.find((row: any) => row.id === TARGET).location,
    range = f.server.itemSpellContent.definition(150).range
  assert.equal(range, 2)
  const origin = [f.server.player.base.location.x, f.server.player.base.location.y],
    candidates: any[] = []
  for (let dy = -range; dy <= range; dy++)
    for (let dx = -range; dx <= range; dx++) {
      const destination = [point[0] + dx, point[1] + dy]
      if (f.server.map.isTileBlocked(...destination)) continue
      if (
        !f.server.originalSpellAdmission.rangeAllows({
          from: { low: destination[1], high: destination[0] },
          target: [...f.server.map.entityManager.entities.values()].find((row: any) => row.sourcePath === TARGET),
          targetLocation: { low: point[1], high: point[0] },
          range,
        })
      )
        continue
      const route = f.server.map.pathFind.findPath(f.server.player.base.location, new api.Location(destination))
      if (
        route.length &&
        route[0].x === origin[0] &&
        route[0].y === origin[1] &&
        route.at(-1).x === destination[0] &&
        route.at(-1).y === destination[1]
      )
        candidates.push({ destination, length: route.length })
    }
  candidates.sort(
    (a, b) => a.length - b.length || a.destination[1] - b.destination[1] || a.destination[0] - b.destination[0],
  )
  assert.equal(
    candidates.length > 0,
    true,
    'a real current A* route must reach native range2; no teleport or synthetic blocker fallback',
  )
  const chosen = candidates[0]
  if (chosen.length > 1)
    await completeApproach(
      f,
      await f.owner.command('move', { target: chosen.destination }),
      'public source patient Move',
    )
  assert.deepEqual([f.server.player.base.location.x, f.server.player.base.location.y], chosen.destination)
  const target = [...f.server.map.entityManager.entities.values()].find((row: any) => row.sourcePath === TARGET),
    now = [target.base.location.x, target.base.location.y]
  assert.equal(
    f.server.originalSpellAdmission.rangeAllows({
      from: { low: chosen.destination[1], high: chosen.destination[0] },
      target,
      targetLocation: { low: now[1], high: now[0] },
      range,
    }),
    true,
  )
  // The real ray has NO hypothetical-parent override. Only query it now that
  // the actual public Move installed the real parent LOCATION.
  assert.equal(
    f.server.originalSpellAdmission.rayAllows({
      parent: f.server.player,
      target,
      targetLocation: { low: now[1], high: now[0] },
    }),
    true,
    'the actual arrived parent must pass selected editor occupancy admission ray',
  )
}

/** Exact public Talk→barter→Buy→patient Move→Use/Heal/current902 continuation.
 * Both entry paths arrive through real commands or a verified public Load;
 * this helper grants no item, actor, movement, source field or clock state. */
async function sourceSalveContinuation(t: import('node:test').TestContext, f: any, merchant: any): Promise<void> {
  const talk = success(await f.owner.command('talk', { targetId: merchant.id }), 'public original Talk')
  let page = talk.result,
    revision = talk.revision
  assert.equal(page.kind, 'conversation')
  assert.equal(page.targetId, merchant.id)
  const dialogue = JSON.parse(await fs.readFile(path.join(dataPath, 'rules/dialogues/02816.json'), 'utf8'))
  assert.equal(dialogue.id, 2816)
  assert.equal(dialogue.records.length, 191)
  const sourceBarter = new Map(
    dialogue.records
      .filter((row: any) => row.kind === 'pc' && row.text === 'B:')
      .map((row: any) => [String(row.id), row]),
  )
  assert.equal(sourceBarter.size, 13)
  for (let count = 0; page.kind === 'conversation' && count < 8; count++) {
    const choices = page.options.filter((row: any) => sourceBarter.has(String(row.id)))
    assert.equal(choices.length, 1, 'only one currently offered canonical source B: response may select barter')
    const reply = success(
      await f.owner.command('reply', {
        targetId: merchant.id,
        conversationId: page.conversationId,
        optionId: String(choices[0].id),
        expectedRevision: revision,
      }),
      'public canonical barter Reply',
    )
    page = reply.result
    revision = reply.revision
  }
  assert.equal(page.kind, 'merchant')
  assert.equal(page.closed, false)
  assert.equal(page.targetId, merchant.id)
  const salve = page.items.find((row: any) => row.type === 'Food' && row.prototypeId === 10079),
    offer = page.offers?.find((row: any) => row.itemId === salve?.id)
  assert.equal(!!salve && !!offer, true, 'the actual merchant must offer native10079; no recipe/stock insertion')
  assert.equal(Number.isSafeInteger(offer.price) && offer.price > 0, true)
  assert.equal(page.pcGold >= offer.price, true)
  const goldBefore = page.pcGold
  t.diagnostic('source commerce: public opaque-offer Buy10079')
  const purchase = success(
    await f.owner.command('buy-merchant', {
      targetId: merchant.id,
      sessionId: page.sessionId,
      offerId: offer.offerId,
      expectedRevision: revision,
    }),
    'public Salve Buy',
  )
  assert.equal(purchase.result.kind, 'merchant')
  assert.equal(purchase.result.pcGold, goldBefore - offer.price)
  f.privateIds.add(salve.id)
  success(
    await f.owner.command('close-merchant', { targetId: merchant.id, sessionId: purchase.result.sessionId }),
    'public merchant close',
  )
  let held = success(await f.owner.command('inventory'), 'real held inventory')
  const item = held.result.items.find((row: any) => row.id === salve.id)
  assert.equal(item?.prototypeId, 10079)
  assert.equal(item.use.profile, 'original-item-spell-use-v1')
  assert.deepEqual(item.use.targetIds, [TARGET])
  const view = f.server.ownership.itemView(salve.id),
    facet = f.server.merchantInventoryHost.itemSpellSource(view.entity)
  assert.deepEqual(api.readOriginalItemSpellSource(facet, view.entity).slots, [150, 10000, 10000, 10000, 10000])
  t.diagnostic('source use: ordinary Move to actual native range2 then actual parent ray')
  await nativeApproachPatient(f)
  assert.equal(patient(f).hitPoints, 55)
  success(await f.owner.command('save'), 'public baseline Save')
  const baseline = await checkpointSummary(f)
  assert.equal(baseline.damage, 3)
  assert.equal(baseline.runs, 0)
  assert.equal(baseline.goals, 0)
  assert.equal(baseline.continuations, 0)
  for (const row of baseline.actorWords)
    assert.deepEqual([...row.fore, ...row.back, ...row.underlay], Array(18).fill(0xffffffff))
  held = success(await f.owner.command('inventory'), 'fresh pre-Use private inventory')
  assert.equal(
    held.result.items.some((row: any) => row.id === salve.id),
    true,
  )
  t.diagnostic('source use: real Use consumes while the genuine run/goal remains pending')
  const use = success(
    await f.owner.command('use-item', {
      itemId: salve.id,
      targetId: TARGET,
      expectedRevision: held.revision,
      scriptEpoch: f.snapshot().scriptEpoch,
    }),
    'public source Salve Use',
  )
  assert.equal(use.status, 'completed')
  assert.equal(use.result.defaultAction, 'run')
  assert.equal(
    use.result.inventory.items.some((row: any) => row.id === salve.id),
    false,
  )
  assert.equal(f.server.originalSpellCasting.hasPending(), true)
  assert.equal(patient(f).hitPoints, 55)
  success(await f.owner.command('save'), 'public pending Save')
  const pending = await checkpointSummary(f)
  await retainCheckpoint(f, 'pending')
  assert.equal(pending.damage, 3)
  assert.equal(pending.runs, 1)
  assert.deepEqual(pending.consumed, [true])
  assert.equal(pending.goals, 1)
  assert.equal(pending.bindings, 1)
  assert.equal(pending.continuations, 0)
  if (sameServerSalveRestore) {
    const input = await captureSalveCheckpoint(f, 'pending', salve.id)
    await pumpUntil(
      f,
      () => !f.server.originalSpellCasting.hasPending(),
      'original pending timeline finishes before same-server rewind',
      100,
    )
    assert.equal(patient(f).hitPoints, 58)
    await pumpUntil(
      f,
      () => f.server.sourceSpellWorld.snapshot().continuations.length === 0,
      'original pending timeline retires before same-server rewind',
      32,
    )
    await loadSalveCheckpoint(t, f, input, 'same-server')
  }
  t.diagnostic('source use: real Script/goal pump heals the native injury and publishes current902')
  await pumpUntil(
    f,
    () => !f.server.originalSpellCasting.hasPending(),
    'the actual source casting goal must finish',
    100,
  )
  assert.equal(patient(f).hitPoints, 58)
  assert.equal(patient(f).maxHitPoints, 58)
  const sourceNpc = [...f.server.map.entityManager.entities.values()].find((row: any) => row.sourcePath === TARGET)
  assert.equal(
    sourceNpc.base.health.damage,
    3,
    'immutable source damage seed stays separate from canonical mutable Resources',
  )
  const after = success(await f.owner.command('inventory'), 'post-Heal private inventory')
  assert.equal(
    after.result.items.some((row: any) => row.id === salve.id),
    false,
  )
  assert.equal(
    after.result.useTargets.some((row: any) => row.id === TARGET),
    false,
    'healed source NPC no longer grants the wounded-target capability',
  )
  const healedEpoch = f.snapshot().scriptEpoch
  await delivered(
    f,
    () =>
      f.owner.health.has(58) &&
      f.observer.health.has(58) &&
      f.owner.visible.length > 0 &&
      f.observer.visible.length > 0 &&
      [f.owner, f.observer].every(lane => epochHasHealth(lane, healedEpoch, 58) && epochHasVisible(lane, healedEpoch)),
    'both genuine sockets must receive source Heal and current overlay lanes in this epoch',
  )
  const current = f.snapshot(),
    definition = current.spellEyeCandy.catalog.definitions.find((row: any) => row.id === 902),
    lanes = current.originalOverlays.lanes.filter((row: any) => row.actorId === TARGET)
  assert.equal(!!definition, true)
  assert.equal(lanes.length, 2)
  assert.deepEqual(lanes.map((row: any) => row.kind).sort(), ['back', 'fore'])
  assert.equal(
    lanes.every(
      (row: any) =>
        row.sourceScale.nativeCode === 4 &&
        row.sourceScale.actorPercent === 100 &&
        row.sourceScale.effectivePercent === 100,
    ),
    true,
  )
  assert.equal(f.owner.visible.at(-1).lanes[0].effectId, f.observer.visible.at(-1).lanes[0].effectId)
  success(await f.owner.command('save'), 'public active-effect Save')
  const active = await checkpointSummary(f)
  await retainCheckpoint(f, 'active')
  assert.equal(active.damage, 0)
  assert.equal(active.runs, 0)
  assert.equal(active.goals, 0)
  assert.equal(active.continuations, 1)
  assert.equal(
    active.actorWords.find((row: any) => row.id === TARGET).fore.some((word: number) => word !== 0xffffffff),
    true,
  )
  if (sameServerSalveRestore) {
    const input = await captureSalveCheckpoint(f, 'active', salve.id)
    await pumpUntil(
      f,
      () => f.server.sourceSpellWorld.snapshot().continuations.length === 0,
      'original active lanes retire before same-server rewind',
      32,
    )
    assert.equal(f.snapshot().originalOverlays.lanes.length, 0)
    await loadSalveCheckpoint(t, f, input, 'same-server')
  }
  const finalEpoch = f.snapshot().scriptEpoch
  await pumpUntil(
    f,
    () => f.server.sourceSpellWorld.snapshot().continuations.length === 0,
    'native paired overlay continuation retires naturally',
    32,
  )
  await delivered(
    f,
    () =>
      f.owner.retired &&
      f.observer.retired &&
      f.owner.retiredEpochs.has(finalEpoch) &&
      f.observer.retiredEpochs.has(finalEpoch),
    'both public current-lane images must show native retirement in this epoch',
  )
  const final = f.server.sourceSpellWorld.snapshot()
  for (const row of final.actors)
    assert.deepEqual([...row.fore, ...row.back, ...row.underlay], Array(18).fill(0xffffffff))
  assert.equal(patient(f).hitPoints, 58)
  assert.equal(f.snapshot().combat, undefined)
  assert.deepEqual(f.transportFaults, [])
  t.diagnostic(
    `source result: native10079 price${offer.price}; initial3 damage cleared55→58; pending image${pending.bytes}bytes; ${sameServerSalveRestore ? 'same-server pending+active public Load witnessed' : 'no pending/active cast restore'}; no pixel acceptance`,
  )
}

test('actual Source6 commerce buys native Salve150 and public Use consumes it before source NPC55→58 and authoritative902 lanes', {
  skip: !privateStagePresent,
  timeout: 300000,
}, async t => {
  const f = await sourceWorld(t)
  assert.deepEqual(f.snapshot().actors[0].location, [84191, 90237])
  assert.equal(patient(f).hitPoints, 55)
  assert.equal(f.snapshot().combat, undefined)
  t.diagnostic('source commerce: ordinary shop door Use from original spawn')
  const door = f.snapshot().doors.find((row: any) => row.id === SHOP_DOOR)
  assert.equal(door?.usable, true, 'the genuine shop doorway must be publicly usable')
  assert.deepEqual(door.location, [84154, 90258])
  if (!door.open)
    await completeApproach(f, await f.owner.command('use', { targetId: SHOP_DOOR }), 'public source shop door Use')
  assert.equal(f.snapshot().doors.find((row: any) => row.id === SHOP_DOOR).open, true)
  await pumpUntil(
    f,
    () => advertisedMerchant(f) !== null,
    'the normal source generator must advertise current Gaylin',
    100,
  )
  const merchant = advertisedMerchant(f)
  t.diagnostic('source commerce: real advertised merchant approach and Talk')
  await completeApproach(f, await f.owner.command('use', { targetId: merchant.id }), 'public source merchant approach')
  if (process.env.OPENARCANUM_SOURCE_CAPTURE_CHECKPOINTS === '1') {
    success(await f.owner.command('save'), 'public diagnostic pre-Talk Save')
    await retainCheckpoint(f, 'before-talk')
  }
  await sourceSalveContinuation(t, f, merchant)
})

/** Read a selected local diagnostic input to the initial size plus one byte;
 * concurrent growth/drift is refused before any real world is constructed. */
async function stableDiagnosticBytes(filename: string, maximum: number): Promise<Buffer> {
  assert.equal(path.isAbsolute(filename), true, 'diagnostic input path must be absolute')
  assert.equal(await fs.realpath(filename), filename, 'diagnostic input must be its own canonical path')
  const handle = await fs.open(filename, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile(), true)
    assert.equal(before.size > 0 && before.size <= maximum, true, 'bounded diagnostic input size')
    const buffer = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < buffer.length) {
      const read = await handle.read(buffer, count, buffer.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    const after = await handle.stat(),
      current = await fs.stat(filename)
    assert.equal(count, before.size, 'diagnostic input length changed')
    for (const row of [after, current])
      assert.deepEqual(
        [row.dev, row.ino, row.size, row.mtimeMs, row.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return buffer.subarray(0, count)
  } finally {
    await handle.close()
  }
}
async function selectedBeforeTalkCheckpoint(): Promise<{
  bytes: Buffer
  checkpointSha256: string
  playerPoint: number[]
  merchant: { id: string; sourceId: string; mapId: string; location: number[] }
}> {
  assert.equal(
    typeof beforeTalkReceipt === 'string' && beforeTalkReceipt.length > 0,
    true,
    'explicit diagnostic receipt path required',
  )
  const filename = beforeTalkReceipt!,
    expectedReceiptSha = process.env.OPENARCANUM_SOURCE_BEFORE_TALK_RECEIPT_SHA256,
    parent = path.join(root, 'local-data/test-results/2026-10-19-source-spell-world'),
    relative = path.relative(parent, filename)
  assert.equal(
    typeof expectedReceiptSha === 'string' && /^[a-f0-9]{64}$/.test(expectedReceiptSha),
    true,
    'Root must supply the independently inspected receipt SHA256',
  )
  assert.equal(
    !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative),
    true,
    'receipt must be within the retained private diagnostic output',
  )
  assert.equal(path.basename(filename), 'before-talk.receipt.json')
  assert.match(path.basename(path.dirname(filename)), /^source-gameplay-[A-Za-z0-9_-]+$/)
  const receiptBytes = await stableDiagnosticBytes(filename, 65536)
  assert.equal(createHash('sha256').update(receiptBytes).digest('hex'), expectedReceiptSha)
  const receipt = JSON.parse(receiptBytes.toString('utf8'))
  assert.deepEqual(
    Object.keys(receipt).sort(),
    ['format', 'label', 'stageSha256', 'file', 'summary', 'gameplayAccepted', 'restoreAccepted'].sort(),
  )
  assert.equal(receipt.format, 'source-gameplay-checkpoint-diagnostic-v1')
  assert.equal(receipt.label, 'before-talk')
  assert.equal(receipt.stageSha256, 'f7dd1858e0e533fcc3c1327a389d4b073d1031648e5e2c1f255a9551d2798eb6')
  assert.equal(receipt.gameplayAccepted, false)
  assert.equal(receipt.restoreAccepted, false)
  assert.equal(receipt.file, path.join(path.dirname(filename), 'before-talk.checkpoint.json'))
  assert.equal(
    Number.isSafeInteger(receipt.summary.bytes) &&
      receipt.summary.bytes > 0 &&
      receipt.summary.bytes <= 16 * 1024 * 1024,
    true,
  )
  assert.match(receipt.summary.sha256, /^[a-f0-9]{64}$/)
  const bytes = await stableDiagnosticBytes(receipt.file, 16 * 1024 * 1024),
    checkpointSha256 = createHash('sha256').update(bytes).digest('hex')
  assert.equal(bytes.length, receipt.summary.bytes)
  assert.equal(checkpointSha256, receipt.summary.sha256)
  const image = JSON.parse(bytes.toString('utf8')),
    words = image.originalOverlayWords,
    target = image.resources.actors.filter((row: any) => row.id === TARGET),
    births = image.originalGenerators.retained.filter((row: any) => row.active && row.birth.sourceId === MERCHANT_SEED)
  assert.equal(image.format, 'openarcanum-local-checkpoint')
  assert.equal(image.version, 55)
  assert.equal(image.mapId, MAP)
  assert.equal(
    typeof image.rulesVersion === 'string' && image.rulesVersion.length > 0 && image.rulesVersion.length <= 1024,
    true,
  )
  assert.match(image.contentIdentity, /^[a-f0-9]{64}$/)
  assert.equal(image.actor.id, '0')
  const point = (value: any) =>
    Array.isArray(value) && value.length === 2 && value.every((part: any) => Number.isSafeInteger(part) && part >= 0)
  assert.equal(point(image.actor.location), true)
  assert.equal(target.length, 1)
  assert.equal(target[0].healthDamage, 3)
  assert.equal(image.originalSpellRuns.pool.activeCount, 0)
  assert.equal(image.originalSpellRuns.runs.length, 0)
  assert.equal(image.originalSpellCasting.goals.slots.length, 0)
  assert.equal(image.originalSpellCasting.bindings.length, 0)
  assert.equal(words.profile, 'selected-source-salve-current-words-v1')
  assert.equal(words.continuations.length, 0)
  assert.equal(words.actors.length, 2)
  assert.deepEqual(
    words.actors.map((row: any) => row.id),
    ['0', TARGET],
  )
  for (const row of words.actors)
    assert.deepEqual([...row.fore, ...row.back, ...row.underlay], Array(18).fill(0xffffffff))
  assert.equal(births.length, 1, 'selected public Save must contain its one active genuine Gaylin copy')
  const birth = births[0].birth
  assert.equal(typeof birth.id === 'string' && birth.id.length > 0 && birth.id.length <= 1024, true)
  assert.equal(birth.sourceId, MERCHANT_SEED)
  assert.equal(birth.mapId, MAP)
  assert.equal(point(birth.location), true)
  assert.equal(image.originalGenerators.generator.births.filter((row: any) => row.id === birth.id).length, 1)
  // Detached scalar expectations only; the full parsed Save graph is released
  // before the one fresh real Server/world is loaded.
  return {
    bytes,
    checkpointSha256,
    playerPoint: [...image.actor.location],
    merchant: { id: birth.id, sourceId: birth.sourceId, mapId: birth.mapId, location: [...birth.location] },
  }
}

test('explicit retained pre-Talk public Save loads in one fresh Source6 Server before retrying ordinary Talk', {
  skip:
    beforeTalkReceipt === undefined &&
    process.env.OPENARCANUM_SOURCE_BEFORE_TALK_RECEIPT_SHA256 === undefined &&
    !replaySourceSalve,
  timeout: replaySourceSalve ? 180000 : 120000,
}, async t => {
  const input = await selectedBeforeTalkCheckpoint(),
    f = await sourceWorld(t, input.bytes),
    manager = f.server.world.entityManager,
    player = f.server.player,
    target = [...manager.entities.values()].find((row: any) => row.sourcePath === TARGET)
  assert.equal(!!target, true)
  assert.equal(f.snapshot().combat, undefined)
  // Pause is the ordinary administrative intention. It may commit its one
  // real frame before suspension; Load then installs only the saved image.
  success(await f.owner.command('pause'), 'fresh diagnostic public Pause')
  const prior = f.snapshot()
  assert.equal(prior.pause.paused, true)
  success(await f.owner.command('load'), 'fresh diagnostic public Load')
  const restored = f.snapshot(),
    merchant = advertisedMerchant(f)
  assert.equal(restored.pause.paused, true)
  assert.equal(restored.scriptEpoch, prior.scriptEpoch + 1)
  assert.equal(restored.resources.epoch, prior.resources.epoch + 1)
  if (prior.travel) assert.equal(restored.mapEpoch, prior.mapEpoch + 1)
  assert.equal(f.server.player === player, true)
  assert.equal([...manager.entities.values()].find((row: any) => row.sourcePath === TARGET) === target, true)
  for (const actor of [player, target]) {
    const handle = f.server.liveReferences.handleFor(actor)
    assert.equal(!!handle, true)
    assert.equal(f.server.liveReferences.resolve(handle).entity === actor, true)
  }
  assert.deepEqual(restored.actors.find((row: any) => row.id === '0').location, input.playerPoint)
  assert.deepEqual(restored.npcs.find((row: any) => row.id === TARGET).location, [84164, 90219])
  const selected = restored.resources.actors
    .filter((row: any) => row.id === '0' || row.id === TARGET)
    .map((row: any) => [row.id, row.profile, row.hitPoints, row.maxHitPoints, row.life])
  assert.deepEqual(selected, [
    ['0', 'original-pc64', 30, 30, 'conscious'],
    [TARGET, 'original-npc82-68', 55, 58, 'conscious'],
  ])
  assert.equal(f.server.movement === null, true)
  assert.equal(f.server.originalSpellCasting.hasPending(), false)
  assert.equal(restored.originalOverlays.lanes.length, 0)
  const words = f.server.sourceSpellWorld.snapshot()
  assert.equal(words.continuations.length, 0)
  for (const row of words.actors)
    assert.deepEqual([...row.fore, ...row.back, ...row.underlay], Array(18).fill(0xffffffff))
  assert.equal(merchant !== null, true)
  assert.equal(merchant.id, input.merchant.id)
  assert.deepEqual(merchant.location, input.merchant.location)
  assert.equal(
    restored.generatedNpcs.objects.find((row: any) => row.id === merchant.id).sourceId,
    input.merchant.sourceId,
  )
  const merchantActor = [...manager.entities.values()].find((row: any) => row.sourcePath === merchant.id),
    merchantHandle = f.server.liveReferences.handleFor(merchantActor)
  assert.equal(!!merchantActor && !!merchantHandle, true)
  assert.equal(f.server.liveReferences.resolve(merchantHandle).entity === merchantActor, true)
  await delivered(
    f,
    () =>
      f.owner.latest?.scriptEpoch === restored.scriptEpoch && f.observer.latest?.scriptEpoch === restored.scriptEpoch,
    'both genuine sockets receive the fresh restored epoch',
  )
  t.diagnostic(
    'fresh diagnostic Load witnessed exact saved position/selected source actors/empty words/merchant; checkpoint ' +
      input.checkpointSha256,
  )
  success(await f.owner.command('resume'), 'fresh diagnostic public Resume')
  if (replaySourceSalve) {
    await sourceSalveContinuation(t, f, merchant)
    t.diagnostic(
      'explicit replay used the same public Salve continuation after verified pre-Talk Load; ' +
        (sameServerSalveRestore
          ? 'same-server pending+active Load branches completed'
          : 'no pending/active cast restore') +
        '; no pixel acceptance',
    )
    return
  }
  const talk = success(await f.owner.command('talk', { targetId: merchant.id }), 'fresh diagnostic ordinary Talk')
  assert.equal(talk.result.kind, 'conversation')
  assert.equal(talk.result.targetId, merchant.id)
  assert.deepEqual(f.transportFaults, [])
  t.diagnostic('fresh pre-Talk Load and Talk only; no Salve purchase, pending cast restore, Heal or pixel acceptance')
})

/** Explicit one-world fresh pending/active replay. Existing diagnostic receipt
 * bytes remain unchanged, including captures made by the applied replay1. */
async function retainedSalveCheckpoint(
  label: SalvePhase,
  filename: string,
  expectedReceiptSha: unknown,
): Promise<{ bytes: Buffer; receipt: any }> {
  assert.equal(
    typeof expectedReceiptSha === 'string' && /^[a-f0-9]{64}$/.test(expectedReceiptSha),
    true,
    'Root must independently inspect and pin the selected Salve receipt',
  )
  const parent = path.join(root, 'local-data/test-results/2026-10-19-source-spell-world'),
    relative = path.relative(parent, filename)
  assert.equal(
    !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative),
    true,
    'receipt must be within retained Source gameplay diagnostics',
  )
  assert.equal(path.basename(filename), label + '.receipt.json')
  assert.match(path.basename(path.dirname(filename)), /^source-gameplay-[A-Za-z0-9_-]+$/)
  const receiptBytes = await stableDiagnosticBytes(filename, 65536)
  assert.equal(createHash('sha256').update(receiptBytes).digest('hex'), expectedReceiptSha)
  const receipt = JSON.parse(receiptBytes.toString('utf8'))
  assert.deepEqual(
    Object.keys(receipt).sort(),
    ['format', 'label', 'stageSha256', 'file', 'summary', 'gameplayAccepted', 'restoreAccepted'].sort(),
  )
  assert.equal(receipt.format, 'source-gameplay-checkpoint-diagnostic-v1')
  assert.equal(receipt.label, label)
  assert.equal(receipt.stageSha256, 'f7dd1858e0e533fcc3c1327a389d4b073d1031648e5e2c1f255a9551d2798eb6')
  assert.equal(receipt.gameplayAccepted, false)
  assert.equal(receipt.restoreAccepted, false)
  assert.equal(receipt.file, path.join(path.dirname(filename), label + '.checkpoint.json'))
  assert.equal(
    Number.isSafeInteger(receipt.summary.bytes) &&
      receipt.summary.bytes > 0 &&
      receipt.summary.bytes <= 16 * 1024 * 1024,
    true,
  )
  assert.match(receipt.summary.sha256, /^[a-f0-9]{64}$/)
  const bytes = await stableDiagnosticBytes(receipt.file, 16 * 1024 * 1024)
  assert.equal(bytes.length, receipt.summary.bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), receipt.summary.sha256)
  return { bytes, receipt }
}
function joinSalveReceipt(receipt: any, input: SalveCapture): void {
  const label = input.label
  assert.equal(receipt.summary.version, 54)
  assert.equal(receipt.summary.damage, label === 'pending' ? 3 : 0)
  assert.equal(receipt.summary.runs, label === 'pending' ? 1 : 0)
  assert.deepEqual(receipt.summary.consumed, label === 'pending' ? [true] : [])
  assert.equal(receipt.summary.goals, label === 'pending' ? 1 : 0)
  assert.equal(receipt.summary.bindings, label === 'pending' ? 1 : 0)
  assert.equal(receipt.summary.continuations, input.words.continuations.length)
  assert.equal(receipt.summary.animationMs, input.words.animationMs)
  assert.deepEqual(
    receipt.summary.actorWords,
    input.words.actors.map((row: any) => ({ id: row.id, fore: row.fore, back: row.back, underlay: row.underlay })),
  )
}
async function selectedSalveCheckpoint(): Promise<SalveCapture> {
  assert.equal(restoreLabel === 'pending' || restoreLabel === 'active', true, 'select exactly pending or active')
  assert.equal(
    typeof restoreReceipt === 'string' && restoreReceipt.length > 0,
    true,
    'explicit Salve checkpoint receipt path required',
  )
  const label = restoreLabel as SalvePhase,
    selected = await retainedSalveCheckpoint(label, restoreReceipt!, restoreReceiptSha),
    pending =
      label === 'pending'
        ? selected
        : await retainedSalveCheckpoint(
            'pending',
            path.join(path.dirname(restoreReceipt!), 'pending.receipt.json'),
            restorePendingReceiptSha,
          ),
    pendingImage = JSON.parse(pending.bytes.toString('utf8')),
    // The consumed identity comes from the actual saved historical run, not
    // an authored item id or a guessed remaining inventory entry.
    pendingInput = salveCheckpoint(
      pending.bytes,
      'pending',
      pendingImage.originalSpellRuns.runs[0]?.origin.sourceId,
      55,
    )
  joinSalveReceipt(pending.receipt, pendingInput)
  if (label === 'pending') return pendingInput
  const input = salveCheckpoint(selected.bytes, 'active', pendingInput.consumedItemId, 55)
  joinSalveReceipt(selected.receipt, input)
  assert.deepEqual(
    input.playerPoint,
    pendingInput.playerPoint,
    'same-directory public captures must retain the actual stationary caster',
  )
  for (const key of ['mapId', 'sourceIdentity', 'catalogIdentity', 'definitionIdentity'])
    assert.equal(input.words[key], pendingInput.words[key])
  assert.equal(input.words.animationMs >= pendingInput.words.animationMs, true)
  assert.equal(
    input.words.sequence,
    pendingInput.words.sequence + 1,
    'one genuine Salve play follows the saved pending cast',
  )
  assert.equal(input.words.continuations[0].playSequence, input.words.sequence)
  assert.equal(input.words.continuations[0].beginAnimationMs >= pendingInput.words.animationMs, true)
  assert.equal(input.scriptClock >= pendingInput.scriptClock, true)
  // Only bytes plus detached small selected facts escape; both complete parsed
  // images are released before constructing the one fresh Server/world.
  return input
}

test('explicit retained pending or active public Save loads in one fresh Source6 Server and finishes Salve naturally', {
  skip: !freshSalveRestoreSelected,
  timeout: 120000,
}, async t => {
  const input = await selectedSalveCheckpoint(),
    f = await sourceWorld(t, input.bytes)
  assert.equal(patient(f).hitPoints, 55, 'fresh source starts from the genuine immutable injury before public Load')
  const epoch = await loadSalveCheckpoint(t, f, input, 'fresh-server')
  await finishRestoredSalve(t, f, input, epoch)
  if (sameServerSalveRestore)
    await finishRestoredSalve(t, f, input, await loadSalveCheckpoint(t, f, input, 'same-server'))
})

export type {}
