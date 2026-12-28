// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source baseline plus a private queued RunTo route after both idle restores.
// Gold/Planner/Standing/same+fresh checkpoint coverage and the protected census remain.
// The actual Server retains its finite writer/presentation policy; World constructs
// Queue and the native planner/goal callbacks supply every path/physical write.
// Shared clock acceptance and selected-event dispatch use the genuine World;
// the actual Server finalizer prepares Core last and installs it first.
// This grants no public SCR/SDK route or default Server pump activation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-rotation-attempt2'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_NPC_QUEUED_RUN === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
// Exact closed Root-only stage2 report. Its producer performed full original
// archive/parent/save before+after guards; this test independently checks its census.
const STAGE_REPORT_PIN = { bytes: 7360109, sha256: 'e2dd4026625bda80197c4c1410800370a48f53d533235a0cc3567f125c7e0558' }
let api: any, report: any
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function bounded(file: string, maximum = 40 * 1024 * 1024): Promise<Buffer> {
  const handle = await fs.open(file, 'r')
  try {
    const before = await handle.stat()
    assert.equal(before.isFile() && before.size <= maximum, true)
    const bytes = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < bytes.length) {
      const read = await handle.read(bytes, count, bytes.length - count, count)
      if (!read.bytesRead) break
      count += read.bytesRead
    }
    assert.equal(count, before.size)
    for (const after of [await handle.stat(), await fs.stat(file)])
      assert.deepEqual(
        [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
        [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
      )
    return bytes.subarray(0, count)
  } finally {
    await handle.close()
  }
}
before(async () => {
  assert.equal(process.env.OPENARCANUM_SOURCE_NPC_QUEUED_RUN === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(
    Number.isSafeInteger(STAGE_REPORT_PIN.bytes) &&
      STAGE_REPORT_PIN.bytes > 0 &&
      /^[a-f0-9]{64}$/.test(STAGE_REPORT_PIN.sha256),
    true,
    'exact closed rotation stage report pin required',
  )
  assert.equal(bytes.length, STAGE_REPORT_PIN.bytes)
  assert.equal(hash(bytes), STAGE_REPORT_PIN.sha256)
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-lukan-rotation-staging', 1, true, dataPath, 27279],
  )
  assert.equal(report.files.length, 27280)
  assert.equal(report.protectedPublicSaves.length, 8)
  assert.deepEqual(report.parentReport, {
    path: 'local-data/workshops/source-lukan-motion-attempt1/staging-report.json',
    bytes: 7380543,
    sha256: '4b2c96a864fda0e46e2a58a5201e67f36b764571e12923d91e33ffd3e3b1c5fd',
  })
  assert.deepEqual(report.baseReport, report.parentReport)
  assert.deepEqual(report.removedFiles, [])
  assert.deepEqual(report.addedFiles, [
    {
      path: 'source/OriginalNpcMotion/hmmv1xaa.ART',
      bytes: 16657,
      sha256: '496d8853840866705d4c535753fed261fa0730c8b46ce61b81f32883f1e7a914',
    },
  ])
  assert.deepEqual(report.changedExistingFiles, [
    {
      path: 'rules/OriginalNpcMotion.json',
      bytes: 14958,
      sha256: '7e53383dce380eeeac4887695b8d527aa2cb8730e4de47782aed73381231c35d',
    },
  ])
  assert.equal(report.sourceInputsUnchanged, true)
  const parent = await bounded(path.join(root, report.parentReport.path), 8 * 1024 * 1024)
  assert.equal(parent.length, report.parentReport.bytes)
  assert.equal(hash(parent), report.parentReport.sha256)
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {prepareAuthorityWorldCommit} from './@openarcanum/agate/src/server/authority/AuthorityWorldCommit'",
          "export {default as RouteWorld} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRouteWorld'",
          "export {default as AnimationPump} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAnimationPump'",
          "export {captureOriginalRouteTerrainCatalog} from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain'",
          "export {inspectAuthorityOriginalNpcRunQueue,readAuthorityOriginalNpcRunGoalSlot} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRunQueue'",
          "export {assertAuthorityOriginalNpcRouteSceneryGoalPolicy,stageAuthorityOriginalAnimationClock,stepAuthorityOriginalAnimationEvent,drainAuthorityOriginalAnimationScheduler,readAuthorityOriginalAnimationView,snapshotAuthorityOriginalAnimationScheduler} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {readAuthorityOriginalNpcMotionInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs'",
          "export {default as AuthorityOriginalNpcPlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcPlannerInputs'",
          "export {readAuthorityResourceRevision} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
          "export {assertAuthorityOriginalNpcRouteCastingGoalPolicy,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'",
          "export {AUTHORITY_PROTOCOL_VERSION as PROTOCOL_VERSION} from './@openarcanum/agate/src/shared/AuthorityProtocol'",
          "export {readGoldGroundTransferOutcome} from './@openarcanum/agate/src/shared/network/GoldGroundTransfer'",
        ].join('\n'),
        resolveDir: root,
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function census() {
  const files: string[] = [],
    queue = ['']
  for (let index = 0; index < queue.length; index++)
    for (const entry of await fs.readdir(path.join(dataPath, queue[index]!), { withFileTypes: true })) {
      const relative = queue[index] ? queue[index] + '/' + entry.name : entry.name
      assert.equal(entry.isSymbolicLink(), false)
      if (entry.isDirectory()) queue.push(relative)
      else {
        assert.equal(entry.isFile(), true)
        files.push(relative)
      }
      assert.equal(files.length + queue.length < 40000, true)
    }
  assert.deepEqual(files.sort(), report.files.map((row: any) => row.path).sort())
  for (const row of report.files) {
    const bytes = await bounded(path.join(dataPath, row.path))
    assert.equal(bytes.length, row.bytes, row.path)
    assert.equal(hash(bytes), row.sha256, row.path)
  }
  for (const row of report.protectedPublicSaves) {
    const bytes = await bounded(path.join(root, row.path))
    assert.equal(bytes.length, row.bytes)
    assert.equal(hash(bytes), row.sha256)
  }
}
test('actual Source baseline survives same/fresh checkpoints before genuine queued six-tile NPC RunTo', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-npc-queued-run-')),
    checkpointPath = path.join(directory, 'checkpoint.json'),
    errors: string[] = [],
    transportFaults: string[] = [],
    originalError = console.error,
    sockets: import('socket.io-client').Socket[] = []
  let server: any = null,
    phase = 'first:bootstrap'
  const mark = (name: string) => {
      phase = name
      t.diagnostic('NPC rotation phase ' + name)
    },
    immediate = () => new Promise<void>(resolve => setImmediate(resolve))
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value => (value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext]'))
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(originalError, console, values)
  }
  const live = (current: any) => {
    assert.equal(current.stopped, false)
    assert.equal(current.scripts.fault, null)
    assert.deepEqual(errors, [])
  }
  const view = (current: any) => {
    live(current)
    return current.getSnapshot()
  }
  const epoch = (current: any) => Number(api.readAuthorityResourceRevision(current.resources).split('/')[0])
  const plannerOptions = (current: any) => ({
    manager: current.world.entityManager,
    map: current.map,
    player: current.player,
    actor: current.npcMotionActor,
    scripts: current.scripts,
    resources: current.resources,
    ownership: current.ownership,
    inputs: current.npcMotionInputs,
    catalog: current.originalSocial.options.catalog,
    groundSources: current.groundSources,
  })
  const plannerProof = (current: any, planner: any, draft?: any) => {
    const reading = api.readAuthorityOriginalNpcPlannerInputs(planner, draft),
      held = current.ownership.ownedEntries(LUKAN).map((row: any) => current.ownership.itemView(row.id, draft)),
      worn = held.filter((row: any) => row.entity.base.prototype === 8090),
      carried = held.filter((row: any) => row.entity.base.prototype === 8152)
    assert.equal(worn.length, 1)
    assert.equal(carried.length, 1)
    assert.deepEqual(
      [
        reading.profile,
        reading.actorId,
        reading.sourcePath,
        reading.strength,
        reading.fireResistance,
        reading.avoidFire,
      ],
      ['selected-source-lukan17106-planner-fire-v1', current.npcMotionActor.id, LUKAN, 10, 3, true],
    )
    assert.deepEqual(
      [
        worn[0].invLocation,
        worn[0].entity.item.magicTechComplexity,
        worn[0].entity.armor.resistanceAdjustment.fire,
        worn[0].entity.armor.magicResistanceAdjustment.fire,
      ],
      [1006, 0, 3, 0],
    )
    assert.equal(carried[0].invLocation, 0)
    assert.deepEqual(
      reading.equipment,
      Array.from({ length: 9 }, (_, i) => ({
        slot: 1000 + i,
        itemId: i === 6 ? worn[0].entity.sourcePath : null,
        type: i === 6 ? 'Armor' : null,
      })),
    )
    assert.equal(
      reading.equipment.some((row: any) => row.itemId === carried[0].entity.sourcePath),
      false,
    )
  }
  const npcProof = (current: any) => {
    const reading = api.readAuthorityOriginalNpcMotionInputs(current.npcMotionInputs, current.npcMotionActor),
      image = current.npcMotionOwner.idleCheckpointSnapshot(),
      publicNpc = view(current).npcs.find((row: any) => row.id === LUKAN)
    assert.equal(Boolean(publicNpc), true)
    assert.deepEqual(publicNpc.location, image.location)
    assert.deepEqual(publicNpc.sourcePose, current.npcMotionOwner.sourcePose())
    assert.equal(reading.life, 'conscious')
    assert.equal(reading.weight > 0, true)
    const bindings = {
      manager: current.world.entityManager,
      maps: current.maps,
      map: current.map,
      player: current.player,
      scripts: current.scripts,
      resources: current.resources,
      references: current.liveReferences,
      ownership: current.ownership,
      social: current.originalSocial,
      catalog: current.originalSocial.options.catalog,
      actor: current.npcMotionActor,
      motion: current.npcMotionOwner,
      inputs: current.npcMotionInputs,
    }
    api.assertAuthorityOriginalNpcRouteCastingGoalPolicy(current.sourceSpellWorld, bindings)
    api.assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded(current.sourceSpellWorld, bindings)
    assert.throws(
      () =>
        api.assertAuthorityOriginalNpcRouteCastingGoalPolicy(current.sourceSpellWorld, { ...bindings, references: {} }),
      /another source world/,
    )
    assert.throws(
      () => current.sourceSpellWorld.bindSourceCasting(current.originalSpellCasting),
      /unbound Source casting policy/,
    )
    const planner = new api.AuthorityOriginalNpcPlannerInputs(plannerOptions(current))
    try {
      plannerProof(current, planner)
    } finally {
      planner.dispose()
    }
    return {
      weight: reading.weight,
      capacity: reading.capacity,
      life: reading.life,
      hitPoints: reading.hitPoints,
      fatiguePoints: reading.fatiguePoints,
    }
  }
  const rows = (inventory: any) =>
    inventory.items
      .map((row: any) => ({ id: row.id, type: row.type, quantity: row.quantity }))
      .sort((a: any, b: any) => a.id.localeCompare(b.id))
  const start = async () => {
    server = api.createAuthorityServer({
      dataPath,
      mapId: MAP,
      tickMs: 1000,
      checkpointPath,
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
    })
    const connection = await server.start()
    clearInterval(server.timer)
    server.timer = null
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
      let latest: any = null
      socket.on('authority:snapshot', (snapshot: any) => {
        try {
          assert.equal(snapshot.version, api.PROTOCOL_VERSION)
          latest = snapshot
        } catch (error) {
          if (transportFaults.length < 8)
            transportFaults.push(error instanceof Error ? error.message : 'snapshot failed')
        }
      })
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version: api.PROTOCOL_VERSION })
      assert.equal(joined.ok, true)
      latest = joined.snapshot
      let id = joined.nextCommandId ?? 1
      return {
        latest: () => latest,
        command: async (type: string, fields: Record<string, unknown> = {}) =>
          socket.timeout(20000).emitWithAck('authority:command', {
            version: api.PROTOCOL_VERSION,
            id: id++,
            actorId: '0',
            type,
            ...fields,
            ...(view(server).travel ? { mapEpoch: view(server).mapEpoch } : {}),
          }),
      }
    }
    return { owner: await connect(connection.ownerToken), observer: await connect(connection.observerToken) }
  }
  const stop = async () => {
    for (const socket of sockets.splice(0)) {
      socket.removeAllListeners()
      socket.disconnect()
    }
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.sourceSpellWorld, null)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    t.diagnostic('NPC rotation last phase ' + phase)
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
      assert.deepEqual(transportFaults, [])
    } finally {
      console.error = originalError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const command = async (current: any, lane: any, type: string, fields: Record<string, unknown> = {}) => {
    const result = await lane.command(type, fields)
    if (!result.ok)
      t.diagnostic(
        JSON.stringify({
          phase,
          type,
          code: result.code ?? null,
          checkpointFailure: (current.checkpointFailure ?? []).slice(0, 4),
        }),
      )
    assert.equal(result.ok, true, result.message)
    live(current)
    return result
  }
  const inventory = async (current: any, lane: any) => (await command(current, lane, 'inventory')).result
  const pause = async (current: any, lane: any) => {
    await command(current, lane, 'pause')
    assert.equal(view(current).pause.paused, true)
  }
  const resume = async (current: any, lane: any) => {
    await command(current, lane, 'resume')
    assert.equal(view(current).pause.paused, false)
  }
  const commit = (current: any, transaction: any) => {
    transaction.commit()
    transaction.flushEffects()
    assert.equal(transaction.publicationErrors.length, 0)
    live(current)
  }
  const adjacent = (current: any) => {
    const actor = current.npcMotionActor,
      from = current.npcMotionOwner.snapshot().location,
      actors = [...current.world.entityManager.entities.values()] as any[]
    const blocked = (x: number, y: number) => {
      const tile = current.map.getTile(x, y)
      if (!tile?.type || tile.blocked) return true
      return actors.some(
        other =>
          other !== actor &&
          other.map === current.map &&
          other.base.location.x === x &&
          other.base.location.y === y &&
          ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(other.base.type) &&
          !other.base.flags.hasAny(['Off', 'Destroyed', 'Inventory', 'NoBlock']) &&
          !other.scriptOff &&
          other.combatLife !== 'dead' &&
          !(other.base.type === 'Portal' && other.portalOpen === true),
      )
    }
    const target = (
      [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const
    )
      .map(([dx, dy]) => [from[0] + dx, from[1] + dy])
      .find(point => !blocked(point[0]!, point[1]!))
    assert.equal(Boolean(target), true, 'real source NPC has a loaded clear cardinal neighbor')
    return target!
  }
  const runNpc = async (current: any, lane: any, target: readonly number[], name: string) => {
    mark(name + ':begin')
    const owner = current.npcMotionOwner,
      planner = new api.AuthorityOriginalNpcPlannerInputs(plannerOptions(current))
    try {
      commit(
        current,
        current.scripts.engine.prepareDraft(
          (draft: any) => {
            plannerProof(current, planner, draft)
            owner.stageBeginSegment(target, draft, true)
          },
          { scriptId: 'engine:source-npc-item-flags', line: 0 },
        ),
      )
      await resume(current, lane)
      let centered = false
      for (let frame = 0; frame < 96; frame++) {
        current.advanceSimulation(current.scriptTickAt + (frame === 0 ? 0 : 50))
        live(current)
        const clock = current.scripts.clockMs,
          registry = current.world.entityManager.entities
        assert.equal(current.calendar.snapshot().clockGameMs, clock)
        let result: any
        commit(
          current,
          current.scripts.engine.prepareDraft(
            (draft: any) => {
              plannerProof(current, planner, draft)
              result = owner.stageFrame(draft)
            },
            { scriptId: 'engine:source-npc-item-frame', line: 0 },
          ),
        )
        assert.equal(current.scripts.clockMs, clock)
        assert.equal(current.world.entityManager.entities === registry, true)
        assert.equal(['advanced', 'not-due'].includes(result.status), true)
        if (result.segmentCompleted) {
          centered = true
          break
        }
        await immediate()
      }
      assert.equal(centered, true)
      commit(
        current,
        current.scripts.engine.prepareDraft(
          (draft: any) => {
            plannerProof(current, planner, draft)
            owner.stageFinishSegment(draft)
          },
          { scriptId: 'engine:source-npc-item-flags', line: 0 },
        ),
      )
      assert.deepEqual(owner.snapshot().location, target)
      await pause(current, lane)
      npcProof(current)
      mark(name + ':centered')
    } finally {
      planner.dispose()
    }
  }
  const rotateNpc = (current: any, name: string) => {
    mark(name + ':one-octant')
    const owner = current.npcMotionOwner,
      world = current.sourceSpellWorld,
      actor = current.npcMotionActor,
      before = owner.idleCheckpointSnapshot(),
      physical = [actor.base.location.x, actor.base.location.y],
      offset = [...owner.sourceOffset(actor)],
      supplier = actor.visual.classes.current.rawId,
      clock = current.scripts.clockMs,
      registry = current.world.entityManager.entities,
      references = current.liveReferences.allocationRevision(),
      resourceEpoch = epoch(current),
      scriptEpoch = current.scriptEpoch,
      requested = (((before.currentAid >>> 11) & 7) + 1) & 7,
      nextWord = ((before.currentAid & ~0x3800) | (requested << 11)) >>> 0,
      planner = new api.AuthorityOriginalNpcPlannerInputs(plannerOptions(current))
    const stable = () => ({
      image: owner.idleCheckpointSnapshot(),
      pose: owner.sourcePose(),
      location: [actor.base.location.x, actor.base.location.y],
      offset: [...owner.sourceOffset(actor)],
      light: JSON.stringify(current.objectLights.snapshot()),
      clock: current.scripts.clockMs,
    })
    const stage = (draft: any) => {
      assert.equal(draft.gameClockMs(), clock)
      plannerProof(current, planner, draft)
      const result = world.stageNpcRotationStep(requested, draft)
      assert.equal(draft.gameClockMs(), clock, 'one native callback does not advance the Script clock')
      assert.deepEqual([actor.base.location.x, actor.base.location.y], physical, 'staging rotates no physical location')
      assert.deepEqual(owner.sourceOffset(actor), offset, 'staging rotates no screen offset')
      return result
    }
    try {
      assert.deepEqual(offset, [0, 0])
      assert.deepEqual(owner.sourcePose().animation, null)
      // Owned failure injection wraps the actual Server common participant after
      // its real Motion/CurrentAid/Light/Pool apply. It grants no actor/word state.
      const stateBeforeFault = stable(),
        descriptor = Object.getOwnPropertyDescriptor(current, 'prepareNpcMotionWorldCommit'),
        original = current.prepareNpcMotionWorldCommit
      let preparedCommon = 0,
        faulted = false
      Object.defineProperty(current, 'prepareNpcMotionWorldCommit', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          const common = Reflect.apply(original, current, args)
          preparedCommon++
          return api.prepareAuthorityWorldCommit([
            common,
            {
              preflightApply() {},
              apply() {
                faulted = true
                throw Error('owned late Source rotation common fault')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ])
        },
      })
      try {
        const failed = current.scripts.engine.prepareDraft(
          (draft: any) => {
            stage(draft)
          },
          { scriptId: 'engine:source-npc-rotation-fault', line: 0 },
        )
        assert.throws(() => failed.commit(), /owned late Source rotation common fault/)
      } finally {
        if (descriptor) Object.defineProperty(current, 'prepareNpcMotionWorldCommit', descriptor)
        else delete current.prepareNpcMotionWorldCommit
      }
      assert.deepEqual([preparedCommon, faulted], [1, true])
      live(current)
      assert.deepEqual(
        stable(),
        stateBeforeFault,
        'late common undo restores actual word, pose, offset and light snapshot',
      )
      let result: any
      commit(
        current,
        current.scripts.engine.prepareDraft(
          (draft: any) => {
            result = stage(draft)
          },
          { scriptId: 'engine:source-npc-rotation', line: 0 },
        ),
      )
      assert.deepEqual([result.status, result.nativeReturn, result.currentAid], ['written', 1, nextWord])
      const rotated = owner.idleCheckpointSnapshot(),
        publicNpc = view(current).npcs.find((row: any) => row.id === LUKAN)
      assert.equal(rotated.currentAid, nextWord)
      assert.equal(rotated.revision, before.revision + 1)
      assert.equal(
        (rotated.currentAid & ~0x3800) >>> 0,
        (before.currentAid & ~0x3800) >>> 0,
        'Standing frame/base/palette bits are preserved',
      )
      assert.deepEqual(publicNpc.location, physical)
      assert.deepEqual(publicNpc.sourcePose, owner.sourcePose())
      assert.deepEqual(publicNpc.sourcePose, { screenOffset: [0, 0], direction: requested, animation: null })
      assert.deepEqual([actor.base.location.x, actor.base.location.y], physical)
      assert.deepEqual(owner.sourceOffset(actor), offset)
      assert.equal(actor.visual.classes.current.rawId, supplier, 'the native Visual supplier remains immutable')
      const equalBefore = stable(),
        lightRevision = current.objectLights.readProjectionRevision()
      mark(name + ':equal-callback')
      commit(
        current,
        current.scripts.engine.prepareDraft(
          (draft: any) => {
            result = stage(draft)
          },
          { scriptId: 'engine:source-npc-rotation-equal', line: 0 },
        ),
      )
      assert.deepEqual([result.status, result.nativeReturn, result.currentAid], ['at-target', 0, nextWord])
      assert.deepEqual(stable(), equalBefore, 'equal-at-entry completes without a second word/revision/light write')
      assert.equal(current.objectLights.readProjectionRevision(), lightRevision)
      assert.equal(current.world.entityManager.entities === registry, true)
      assert.equal(current.liveReferences.allocationRevision(), references)
      assert.equal(epoch(current), resourceEpoch)
      assert.equal(current.scriptEpoch, scriptEpoch)
      assert.equal(current.scripts.clockMs, clock)
      npcProof(current)
      mark(name + ':complete')
      return nextWord
    } finally {
      planner.dispose()
    }
  }
  const queuedRun = async (current: any, lane: any) => {
    // The preserved fresh baseline ends paused. Resume through the real owner
    // command BEFORE capturing the experimental animation clock/Queue.
    await resume(current, lane)
    assert.equal(current.paused, false)
    mark('fresh:queued-route-bind')
    const world = current.sourceSpellWorld,
      actor = current.npcMotionActor,
      owner = current.npcMotionOwner,
      planner = new api.AuthorityOriginalNpcPlannerInputs(plannerOptions(current)),
      terrain = api.captureOriginalRouteTerrainCatalog(current.itemBirthTerrains),
      options = {
        manager: current.world.entityManager,
        maps: current.maps,
        map: current.map,
        player: current.player,
        actor,
        scripts: current.scripts,
        resources: current.resources,
        references: current.liveReferences,
        ground: current.sourceGroundOrder,
        sources: current.groundSources,
        world,
        inputs: current.npcMotionInputs,
        planner,
        motion: owner,
        terrain,
        portals: current.originalPortals,
        doors: current.doors,
        ownership: current.ownership,
        social: current.originalSocial,
        catalog: current.originalSocial.options.catalog,
      },
      route = new api.RouteWorld(options)
    let pump: any = null
    try {
      assert.equal(options.portals !== null, true, 'the actual Server PortalActions owner is retained')
      assert.equal(terrain.sourceTerrainIdentity, current.itemBirthTerrains.identity)
      assert.equal(terrain.sectors.length, 13, 'the genuine v2 source terrain covers the loaded window')
      api.assertAuthorityOriginalNpcRouteSceneryGoalPolicy(world, options)
      plannerProof(current, planner)
      const origin = { low: actor.base.location.y, high: actor.base.location.x },
        candidates: any[] = [],
        scoutingRegistry = current.world.entityManager.entities,
        scoutingReferences = current.liveReferences.allocationRevision(),
        scoutingGround = current.sourceGroundOrder.queryRevision(),
        scoutingClock = current.scripts.clockMs,
        scoutingResource = api.readAuthorityResourceRevision(current.resources),
        scoutingWord = owner.readCurrentAid(actor),
        scoutingRng = current.scripts.engine.snapshot().rng
      let probeCount = 0
      const probe = (read: (draft: any) => any) => {
        assert.equal(++probeCount <= 144, true, 'at most four directions, six cells and six native ports per cell')
        let result: any
        // ONE actual Route port per real draft keeps host-side full-roster
        // checks within the unchanged Script1000 budget. No guard is omitted.
        const transaction = current.scripts.engine.prepareDraft(
          (draft: any) => {
            result = read(draft)
          },
          { scriptId: 'engine:source-npc-route-target', line: probeCount },
        )
        transaction.rollback()
        assert.equal(current.world.entityManager.entities === scoutingRegistry, true)
        assert.equal(current.liveReferences.allocationRevision() === scoutingReferences, true)
        assert.equal(current.sourceGroundOrder.queryRevision(), scoutingGround)
        assert.equal(current.scripts.clockMs, scoutingClock)
        assert.equal(api.readAuthorityResourceRevision(current.resources), scoutingResource)
        assert.deepEqual([actor.base.location.x, actor.base.location.y], [origin.high, origin.low])
        assert.equal(owner.readCurrentAid(actor), scoutingWord)
        assert.equal(current.scripts.engine.snapshot().rng, scoutingRng)
        return result
      }
      // This selects only a destination. Each acquired read is independently
      // abandoned; the later Queue still calculates its own full native path.
      for (const direction of [0, 2, 4, 6]) {
        let at = origin,
          clear = true
        for (let step = 0; step < 6; step++) {
          const next = probe(draft => route.adjacent(at, direction, draft))
          if (
            next === null ||
            probe(draft => route.terrainBlocked(next, 0, draft)) !== 0 ||
            probe(draft => route.terrainSlippery(next, draft)) !== 0 ||
            probe(draft => route.collisionBlocked({ location: at, rotation: direction, flags: 0 }, draft)).blocked !==
              0 ||
            probe(draft => route.destinationBlocked(next, draft)) ||
            probe(draft => route.firstRestriction(next, draft)) !== null
          ) {
            clear = false
            break
          }
          at = next
        }
        if (clear) {
          candidates.push({ direction, target: { low: at.low, high: at.high } })
          break
        }
      }
      assert.equal(candidates.length > 0, true, 'genuine source window has a clear six-tile native corridor')
      const target = candidates[0].target,
        expected = [target.high, target.low],
        distance = Math.max(Math.abs(target.low - origin.low), Math.abs(target.high - origin.high)),
        registry = current.world.entityManager.entities,
        ids = [...registry.keys()],
        referenceRevision = current.liveReferences.allocationRevision(),
        resources = current.resources.snapshot(),
        resourceEpoch = epoch(current),
        scriptEpoch = current.scriptEpoch,
        beforeWord = owner.readCurrentAid(actor),
        savedBytes = await bounded(checkpointPath, 32 * 1024 * 1024)
      assert.equal(distance, 6)
      assert.equal(distance > 3, true, 'destination exceeds the native opaque literal3')
      const queue = world.bindNpcRunQueue({ ...options, route })
      pump = new api.AnimationPump({ world, queue, queueOptions: { ...options, route } })
      const initialClock = pump.readClock(),
        rngBefore = current.scripts.engine.snapshot().rng
      assert.equal(pump.policyIdentity.includes('source-shared-animation-v1:world-core-clock2'), true)
      assert.throws(() => pump.stageClock(1, false, {}), /common World/)
      assert.throws(() => pump.drainCurrent(), /common World/)
      mark('fresh:queued-request')
      commit(
        current,
        current.scripts.engine.prepareDraft(
          (draft: any) => {
            assert.equal(pump.request(target, 3, draft), true)
          },
          { scriptId: 'engine:source-npc-queued-request', line: 0 },
        ),
      )
      const admitted = api.readAuthorityOriginalNpcRunGoalSlot(queue, world, null),
        initialCommon = api.readAuthorityOriginalAnimationView(world)
      assert.equal(admitted.generation, 1)
      assert.equal(admitted.slot, 0)
      assert.equal(admitted.commonCell !== null && admitted.commonCell !== undefined, true)
      assert.deepEqual(
        [admitted.commonCell.slot, admitted.commonCell.lane, admitted.commonCell.subject],
        [0, 'run', LUKAN],
      )
      assert.deepEqual(
        initialCommon.cells.map((row: any) => [row.slot, row.lane, row.subject]),
        [[0, 'run', LUKAN]],
      )
      assert.deepEqual(
        initialCommon.main.map((row: any) => [row.slot, row.dueNative]),
        [[0, initialClock.clockNative + 5]],
      )
      assert.deepEqual(api.inspectAuthorityOriginalNpcRunQueue(queue).state.frames[0].target, target)
      assert.equal(api.inspectAuthorityOriginalNpcRunQueue(queue).state.dueAnimationMs, initialClock.clockNative + 5)
      const seenGoals = new Set<number>(),
        points = new Set<string>(),
        words = new Set<number>()
      let operations = 0,
        events = 0,
        finished = false
      for (let tick = 0; tick < 256; tick++) {
        const before = api.inspectAuthorityOriginalNpcRunQueue(queue).state
        for (const frame of before.frames) seenGoals.add(frame.goal)
        points.add(JSON.stringify([actor.base.location.x, actor.base.location.y]))
        words.add(owner.readCurrentAid(actor))
        const scriptBefore = current.scripts.clockMs
        assert.equal(current.paused, false, 'the actual Source world is resumed')
        // Accept the common animation clock BEFORE scheduled SCR work, using
        // the actual Source Engine ingress. The Server prepares physical lane
        // work first, then seals Core and installs it before those real lanes.
        commit(
          current,
          current.scripts.engine.prepareAdvance(
            50,
            (draft: any) => {
              draft.enlist(current.calendar.prepareAdvance(draft.gameClockMs()))
              assert.equal(current.eyeCandyPool.usesOriginalOverlayWords, true)
              current.eyeCandyPool.stageAdvance(50, current.paused, draft)
            },
            (draft: any) => {
              api.stageAuthorityOriginalAnimationClock(world, 50, current.paused, draft)
            },
          ),
        )
        assert.equal(current.scripts.clockMs, scriptBefore + 400)
        assert.equal(current.calendar.snapshot().clockGameMs, current.scripts.clockMs)
        const clock = current.scripts.clockMs,
          calendar = current.calendar.snapshot(),
          accepted = pump.readClock(),
          selected = api.readAuthorityOriginalAnimationView(world)
        assert.equal(selected.phase, 'pumping')
        const head =
          selected.inFlight ?? (selected.main[0]?.dueNative <= selected.clockNative ? selected.main[0] : null)
        if (head) {
          let dispatched: any
          // No key, slot, numeric time, callback or route is supplied. The
          // captured World port selects its actual current MAIN/in-flight head.
          commit(
            current,
            current.scripts.engine.prepareDraft(
              (draft: any) => {
                dispatched = api.stepAuthorityOriginalAnimationEvent(world, draft)
              },
              { scriptId: 'engine:source-npc-queued-boundary', line: 0 },
            ),
          )
          assert.equal(dispatched !== null, true)
          assert.deepEqual(
            [dispatched.lane, dispatched.subject, dispatched.eventId, dispatched.dueNative, dispatched.continuation],
            ['run', LUKAN, head.eventId, head.dueNative, selected.inFlight !== null],
          )
          operations++
          if (!dispatched.continuation) events++
          for (const frame of api.inspectAuthorityOriginalNpcRunQueue(queue).state.frames) seenGoals.add(frame.goal)
          points.add(JSON.stringify([actor.base.location.x, actor.base.location.y]))
          words.add(owner.readCurrentAid(actor))
          assert.equal(current.scripts.clockMs, clock)
          assert.deepEqual(current.calendar.snapshot(), calendar)
          assert.deepEqual(pump.readClock(), accepted)
        }
        // The genuine World continues retained callback processes in fresh
        // drafts and closes/merges the pump. Queue/Pump local drain is refused.
        const result = api.drainAuthorityOriginalAnimationScheduler(world),
          after = api.inspectAuthorityOriginalNpcRunQueue(queue).state
        operations += result.operations
        events += result.events
        assert.equal(api.readAuthorityOriginalAnimationView(world).phase, 'idle')
        assert.equal(current.scripts.clockMs, clock, 'native callback boundaries do not advance Script time')
        assert.deepEqual(current.calendar.snapshot(), calendar)
        assert.deepEqual(pump.readClock(), accepted, 'native callbacks use the one already accepted animation clock')
        for (const frame of after.frames) seenGoals.add(frame.goal)
        points.add(JSON.stringify([actor.base.location.x, actor.base.location.y]))
        words.add(owner.readCurrentAid(actor))
        current.publish(false)
        live(current)
        const publicNpc = view(current).npcs.find((row: any) => row.id === LUKAN)
        assert.equal(Boolean(publicNpc), true)
        assert.deepEqual(publicNpc.location, [actor.base.location.x, actor.base.location.y])
        assert.deepEqual(publicNpc.sourcePose, owner.sourcePose())
        if (!after.active && after.process === null) {
          finished = true
          break
        }
        await immediate()
      }
      assert.equal(finished, true, 'the actual native Queue frees its slot after the full route')
      const final = api.inspectAuthorityOriginalNpcRunQueue(queue).state
      assert.deepEqual([actor.base.location.x, actor.base.location.y], expected)
      assert.deepEqual(owner.sourceOffset(actor), [0, 0])
      assert.equal(final.flags, 0)
      assert.equal(final.path.flags, 1)
      assert.deepEqual(final.frames, [])
      assert.equal(seenGoals.has(0x37), true)
      assert.equal(seenGoals.has(5), true)
      assert.equal(points.size > 3, true, 'actual common commits publish multiple route cells')
      assert.equal(
        [...words].some(word => ((word >>> 6) & 31) === 6),
        true,
        'actual Run word/frame is observed between accepted events',
      )
      assert.equal(
        (owner.readCurrentAid(actor) & ~0x3800) >>> 0,
        (beforeWord & ~0x3800) >>> 0,
        'root cleanup restores original animation/frame/palette',
      )
      const finalCommon = api.snapshotAuthorityOriginalAnimationScheduler(world)
      assert.deepEqual(
        [
          finalCommon.phase,
          finalCommon.cells.length,
          finalCommon.main.length,
          finalCommon.pending.length,
          finalCommon.inFlight,
        ],
        ['idle', 0, 0, 0, null],
      )
      assert.equal(finalCommon.scheduled, finalCommon.consumed + finalCommon.cancelled)
      assert.equal(finalCommon.consumed, events, 'exclusive event continuations do not pop/consume a second event')
      assert.equal(finalCommon.slotGenerations[0], 1)
      assert.equal(operations > 0 && events > 0, true)
      assert.notEqual(current.scripts.engine.snapshot().rng, rngBefore, 'native footstep lookup consumes the saved RNG')
      assert.equal(current.world.entityManager.entities === registry, true)
      assert.deepEqual([...registry.keys()], ids)
      assert.equal(current.liveReferences.allocationRevision(), referenceRevision)
      assert.equal(epoch(current), resourceEpoch)
      assert.equal(current.scriptEpoch, scriptEpoch)
      assert.deepEqual(
        current.resources.snapshot(),
        resources,
        'the explicit inactive AP policy does not debit Source resources',
      )
      assert.deepEqual(
        await bounded(checkpointPath, 32 * 1024 * 1024),
        savedBytes,
        'queued private state does not rewrite the prior idle checkpoint',
      )
      const motionImage = world.npcMotionCheckpointSnapshot(),
        queueImage = world.npcRunCheckpointSnapshot()
      assert.equal(motionImage.profile, 'selected-source-npc17106-queued-motion-checkpoint-v1')
      assert.deepEqual(motionImage.location, expected)
      assert.equal(motionImage.currentAid, owner.readCurrentAid(actor))
      assert.deepEqual(queueImage.state, final)
      t.diagnostic(
        'actual queued Source route ' +
          JSON.stringify({
            origin: [origin.high, origin.low],
            target: expected,
            distance,
            operations,
            events,
            points: points.size,
            goals: [...seenGoals].sort((a, b) => a - b),
            generation: api.readAuthorityOriginalNpcRunGoalSlot(queue, world, null).generation,
            policy: pump.policyIdentity,
          }),
      )
      mark('fresh:queued-route-complete')
    } finally {
      pump?.dispose()
      route.dispose()
      planner.dispose()
    }
  }
  const first = await (async () => {
    const lanes = await start(),
      initial = await inventory(server, lanes.owner),
      gold = initial.items.filter((row: any) => row.type === 'Gold')
    assert.equal(gold.length, 1)
    const held = gold[0]
    assert.deepEqual(
      [held.prototypeId, held.transfer?.profile, held.canDrop],
      [9076, 'original-gold-transfer-v1', true],
    )
    assert.equal(Number.isInteger(held.quantity) && held.quantity > 3, true)
    await pause(server, lanes.owner)
    const beforeNpc = npcProof(server)
    await resume(server, lanes.owner)
    mark('first:natural-partial-drop-setup')
    const drop = await command(server, lanes.owner, 'drop', {
        itemId: held.id,
        quantity: 3,
        expectedRevision: view(server).revision,
      }),
      dropped = api.readGoldGroundTransferOutcome(drop.result.gold, 'drop')
    assert.equal(dropped.sourceId, held.id)
    assert.equal(dropped.quantity, 3)
    assert.notEqual(dropped.droppedId, held.id)
    const target = view(server).nativePickupTargets.find((row: any) => row.id === dropped.droppedId)
    assert.equal(Boolean(target), true)
    assert.deepEqual([target.type, target.prototypeId], ['Gold', 9076])
    assert.equal(Object.hasOwn(target, 'quantity'), false)
    assert.deepEqual(target.location, [server.player.base.location.x, server.player.base.location.y])
    assert.equal(
      (await lanes.observer.command('pickup', { targetId: target.id, expectedRevision: view(server).revision })).code,
      'FORBIDDEN',
    )
    const registry = server.world.entityManager.entities,
      ids = [...registry.keys()],
      resourceEpoch = epoch(server),
      scriptEpoch = server.scriptEpoch,
      npcBefore = npcProof(server),
      heldFlags = server.ownership.ownedEntries(LUKAN).map((row: any) => {
        const item = server.ownership.itemView(row.id).entity
        return { id: row.id, type: item.base.type, prototypeId: item.base.prototype, flags: item.base.flags }
      })
    assert.equal(heldFlags.length > 0, true)
    mark('first:allocation-free-pickup')
    const pickup = await command(server, lanes.owner, 'pickup', {
        targetId: target.id,
        expectedRevision: view(server).revision,
      }),
      outcome = api.readGoldGroundTransferOutcome(pickup.result.gold, 'pickup')
    assert.deepEqual(
      [outcome.sourceId, outcome.quantity, outcome.merged, outcome.heldId],
      [target.id, 3, true, held.id],
    )
    assert.equal(
      server.world.entityManager.entities === registry,
      true,
      'zero-allocation pickup keeps the actual registry object',
    )
    assert.deepEqual([...registry.keys()], ids, 'no allocations are added, removed or reordered by this pickup')
    assert.equal(epoch(server), resourceEpoch)
    assert.equal(server.scriptEpoch, scriptEpoch)
    const changed = heldFlags.map((row: any) => ({
      id: row.id,
      type: row.type,
      prototypeId: row.prototypeId,
      changed: server.ownership.itemView(row.id).entity.base.flags !== row.flags,
    }))
    t.diagnostic('Original held item Flags ' + JSON.stringify(changed))
    // The captured Key participates in the native writer. Original carried
    // Armor has a separate profile and retains its exact Flags objects.
    assert.deepEqual(
      changed
        .map(({ type, prototypeId, changed }: any) => ({ type, prototypeId, changed }))
        .sort((a: any, b: any) => a.prototypeId - b.prototypeId),
      [
        { type: 'Armor', prototypeId: 8090, changed: false },
        { type: 'Armor', prototypeId: 8152, changed: false },
        { type: 'Key', prototypeId: 12080, changed: true },
      ],
    )
    assert.deepEqual(npcProof(server), npcBefore)
    assert.deepEqual(npcProof(server), beforeNpc)
    assert.equal(pickup.result.inventory.items.find((row: any) => row.id === held.id).quantity, held.quantity)
    assert.equal(
      view(server).nativePickupTargets.some((row: any) => row.id === target.id),
      false,
    )
    await pause(server, lanes.owner)
    const origin = [...server.npcMotionOwner.snapshot().location],
      destination = adjacent(server)
    await runNpc(server, lanes.owner, destination, 'first:post-pickup-run')
    const rotatedWord = rotateNpc(server, 'first:source-rotation')
    mark('same:save')
    await command(server, lanes.owner, 'save')
    const savedBytes = await bounded(checkpointPath, 32 * 1024 * 1024),
      document = JSON.parse(savedBytes.toString('utf8')),
      savedNpc = document.originalNpcMotion,
      savedInventory = rows(await inventory(server, lanes.owner))
    assert.equal(document.version, 71)
    assert.equal(document.originalNpcMovement, null)
    assert.equal(document.originalNpcRun, null)
    assert.deepEqual(savedNpc.actor.location, destination)
    assert.deepEqual(savedNpc.motion, server.npcMotionOwner.idleCheckpointSnapshot())
    assert.equal(savedNpc.motion.currentAid, rotatedWord)
    await runNpc(server, lanes.owner, origin, 'same:move-away')
    const oldEpoch = epoch(server),
      oldScript = server.scriptEpoch
    mark('same:load')
    await command(server, lanes.owner, 'load')
    assert.equal(epoch(server), oldEpoch + 1)
    assert.equal(server.scriptEpoch, oldScript + 1)
    assert.deepEqual(server.npcMotionOwner.idleCheckpointSnapshot(), savedNpc.motion)
    assert.equal(server.npcMotionOwner.idleCheckpointSnapshot().currentAid, rotatedWord)
    npcProof(server)
    assert.equal(view(server).npcs.find((row: any) => row.id === LUKAN).sourcePose.direction, (rotatedWord >>> 11) & 7)
    assert.deepEqual(rows(await inventory(server, lanes.owner)), savedInventory)
    await runNpc(server, lanes.owner, origin, 'same:post-load-run')
    assert.deepEqual(await bounded(checkpointPath, 32 * 1024 * 1024), savedBytes)
    return { savedBytes, savedNpc, savedInventory, origin, destination: [...destination], rotatedWord }
  })()
  await stop()
  mark('fresh:bootstrap')
  await (async () => {
    const lanes = await start()
    await pause(server, lanes.owner)
    mark('fresh:load')
    await command(server, lanes.owner, 'load')
    assert.deepEqual(server.npcMotionOwner.idleCheckpointSnapshot(), first.savedNpc.motion)
    assert.equal(server.npcMotionOwner.idleCheckpointSnapshot().currentAid, first.rotatedWord)
    npcProof(server)
    assert.equal(
      view(server).npcs.find((row: any) => row.id === LUKAN).sourcePose.direction,
      (first.rotatedWord >>> 11) & 7,
    )
    assert.deepEqual(rows(await inventory(server, lanes.owner)), first.savedInventory)
    await runNpc(server, lanes.owner, first.origin, 'fresh:post-load-run')
    assert.deepEqual(await bounded(checkpointPath, 32 * 1024 * 1024), first.savedBytes)
    await queuedRun(server, lanes.owner)
  })()
  await stop()
  await census()
  assert.deepEqual(errors, [])
  assert.deepEqual(transportFaults, [])
})
export type {}
