// SPDX-License-Identifier: GPL-3.0-or-later
// Optional private retail evidence: genuine Server bootstrap and one adjacent
// motor segment plus paused idle persistence. This is not native RunTo admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  stage = path.join(root, 'local-data/workshops/source-lukan-motion-attempt1'),
  dataPath = path.join(stage, 'data'),
  selected = process.env.OPENARCANUM_SOURCE_LUKAN_MOTION === '1',
  MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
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
  assert.equal(process.env.OPENARCANUM_SOURCE_LUKAN_MOTION === undefined || selected, true)
  if (!selected) return
  assert.equal(await fs.realpath(stage), stage)
  const bytes = await bounded(path.join(stage, 'staging-report.json'), 8 * 1024 * 1024)
  assert.equal(bytes.length, 7380543)
  assert.equal(hash(bytes), '4b2c96a864fda0e46e2a58a5201e67f36b764571e12923d91e33ffd3e3b1c5fd')
  report = JSON.parse(bytes.toString('utf8'))
  assert.deepEqual(
    [report.format, report.version, report.completed, report.dataPath, report.baseFiles],
    ['openarcanum-source-lukan-motion-staging', 1, true, dataPath, 27144],
  )
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
          "export {readAuthorityOriginalNpcMotionInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcMotionInputs'",
          "export {readAuthorityResourceRevision} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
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
test('actual source Lukan carrying and adjacent Run frames publish through the real Server persist idle motion through same and fresh Server generations without admitting RunTo', {
  skip: !selected,
  timeout: 600000,
}, async t => {
  await census()
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/source-lukan-motion-')),
    errors: string[] = [],
    consoleError = console.error
  let server: any = null,
    phase = 'first:bootstrap'
  const mark = (name: string) => {
    phase = name
    t.diagnostic('NPC checkpoint phase ' + name)
  }
  console.error = (...values: unknown[]) => {
    if (errors.length < 8)
      errors.push(
        values
          .map(value =>
            value instanceof Error ? value.message : typeof value === 'string' ? value : '[nontext error]',
          )
          .join(' ')
          .slice(0, 2048),
      )
    Reflect.apply(consoleError, console, values)
  }
  const stop = async () => {
    if (!server) return
    await server.stop()
    assert.equal(server.timer, null)
    assert.equal(server.httpServer?.listening ?? false, false)
    assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    server = null
  }
  t.after(async () => {
    t.diagnostic('NPC checkpoint last phase ' + phase)
    try {
      await stop()
      await census()
      assert.deepEqual(errors, [])
    } finally {
      console.error = consoleError
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  assert.equal(server.setPaused({ id: 1, type: 'pause', actorId: '0' }).ok, true)
  const commit = (current: any, tx: any) => {
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
    assert.equal(current.stopped, false)
  }
  const publicNpc = (current: any) => current.getSnapshot().npcs.find((row: any) => row.id === LUKAN)
  const checkpoint = async (
    current: any,
    command: { id: number; type: 'save' | 'load'; actorId: string },
    name: string,
  ) => {
    mark(name)
    const result = await current.checkpoint(command)
    if (!result.ok)
      t.diagnostic(
        JSON.stringify({
          phase: name,
          code: result.code ?? null,
          checkpointFailure: (Array.isArray(current.checkpointFailure) ? current.checkpointFailure : [])
            .slice(0, 4)
            .map((value: unknown) => (typeof value === 'string' ? value.slice(0, 512) : '[nontext]')),
        }),
      )
    return result
  }
  let hostCommandId = 1000
  const paused = (current: any, value: boolean) => {
    assert.equal(current.setPaused({ id: hostCommandId++, type: value ? 'pause' : 'resume', actorId: '0' }).ok, true)
    assert.equal(current.stopped, false, 'host must remain live after its pause/resume clock flush')
    assert.deepEqual(errors, [], 'host clock services must not halt during pause/resume')
  }
  const frameAtServerClock = (current: any, elapsed: number, update: (draft: any) => void) => {
    // The genuine host owns clock/calendar/generators/combat/AI. Only dispatch
    // this private NPC frame manually; it is not an automatic goal/motor pump.
    current.advanceSimulation(current.scriptTickAt + elapsed)
    assert.equal(current.stopped, false)
    assert.equal(current.scripts.fault, null)
    const clock = current.scripts.clockMs,
      references = current.liveReferences.allocationRevision()
    assert.equal(current.calendar.snapshot().clockGameMs, clock)
    commit(
      current,
      current.scripts.engine.prepareDraft(update, { scriptId: 'engine:source-npc-frame-at-host-clock', line: 0 }),
    )
    assert.equal(current.scripts.clockMs, clock, 'manual NPC frame does not advance a second game clock')
    assert.equal(current.calendar.snapshot().clockGameMs, clock)
    assert.equal(
      current.liveReferences.allocationRevision(),
      references,
      'manual frame retains its current genuine reference generation',
    )
  }
  const moveNpc = (current: any, destination: readonly number[], name: string) => {
    mark(name + ':begin')
    const owner = current.npcMotionOwner
    commit(
      current,
      current.scripts.engine.prepareDraft(
        (draft: any) => {
          owner.stageBeginSegment(destination, draft, true)
        },
        { scriptId: 'engine:source-npc-checkpoint', line: 0 },
      ),
    )
    assert.throws(() => current.createCheckpoint(), /CHECKPOINT|NPC|checkpoint/i)
    mark(name + ':host-clock-and-frames')
    paused(current, false)
    let centered = false
    for (let frame = 0; frame < 96; frame++) {
      let step: any
      frameAtServerClock(current, frame === 0 ? 0 : 50, (draft: any) => {
        step = owner.stageFrame(draft)
      })
      assert.equal(['advanced', 'not-due'].includes(step.status), true)
      if (step.segmentCompleted) {
        centered = true
        break
      }
    }
    assert.equal(centered, true)
    commit(
      current,
      current.scripts.engine.prepareDraft(
        (draft: any) => {
          owner.stageFinishSegment(draft)
        },
        { scriptId: 'engine:source-npc-checkpoint', line: 0 },
      ),
    )
    assert.deepEqual(owner.snapshot().location, destination)
    paused(current, true)
    mark(name + ':centered')
  }
  const first = await (async () => {
    const actors = [...server.world.entityManager.entities.values()] as any[],
      matches = actors.filter(actor => actor.sourcePath === LUKAN)
    assert.equal(matches.length, 1, 'one actual source Lukan allocation')
    assert.equal(
      [...server.ais.values()].some((ai: any) => ai.snapshots().some((row: any) => row.id === LUKAN)),
      false,
      'selected NPC has one movement owner',
    )
    const actor = matches[0],
      motion = server.npcMotionOwner,
      inputs = server.npcMotionInputs,
      reading = api.readAuthorityOriginalNpcMotionInputs(inputs, actor),
      sourceWord = actor.visual.classes.current.rawId,
      sourceOffset = [actor.base.offset.x, actor.base.offset.y],
      start = motion.snapshot()
    assert.deepEqual(
      [
        actor.base.prototype,
        sourceWord,
        sourceOffset,
        reading.strength,
        reading.dexterity,
        reading.life,
        reading.hitPoints,
        reading.fatiguePoints,
      ],
      [17106, 0x28103010, [0, 0], 10, 10, 'conscious', 38, 36],
    )
    assert.equal(reading.weight > 0, true, 'actual NPC inventory is nonempty')
    const held = server.ownership.ownedEntries(LUKAN).map((row: any) => server.ownership.itemView(row.id).entity)
    assert.equal(
      held.some((item: any) => item.base.type === 'Armor') && held.some((item: any) => item.base.type === 'Key'),
      true,
    )
    assert.equal(
      reading.weight,
      held.reduce((sum: number, item: any) => sum + item.item.weight, 0),
    )
    assert.deepEqual(publicNpc(server).sourcePose, motion.sourcePose())
    mark('first:idle-image')
    const initialImage = server.createCheckpoint()
    assert.equal(initialImage.version, 71)
    assert.equal(initialImage.originalNpcMotion.actor.id, LUKAN)
    assert.deepEqual(initialImage.originalNpcMotion.actor.location, start.location)
    assert.deepEqual(initialImage.originalNpcMotion.motion, motion.idleCheckpointSnapshot())
    const clear = (x: number, y: number) => {
      const tile = server.map.getTile(x, y)
      if (!tile?.type || tile.blocked) return false
      return !actors.some(
        other =>
          other !== actor &&
          other.map === server.map &&
          other.base.location.x === x &&
          other.base.location.y === y &&
          ['Wall', 'Portal', 'Npc', 'Pc', 'Scenery', 'Container'].includes(other.base.type) &&
          !other.base.flags.has('Off') &&
          !other.base.flags.has('Destroyed') &&
          !other.base.flags.has('Inventory') &&
          !other.base.flags.has('NoBlock') &&
          !other.scriptOff &&
          other.combatLife !== 'dead' &&
          !(other.base.type === 'Portal' && other.portalOpen === true),
      )
    }
    const [x, y] = start.location,
      target = (
        [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ] as const
      )
        .map(([dx, dy]) => [x + dx, y + dy])
        .find(([tx, ty]) => clear(tx!, ty!) && clear(tx!, y) && clear(x, ty!))
    assert.equal(Boolean(target), true, 'actual loaded source has an unobstructed adjacent segment')
    mark('first-run:begin')
    commit(
      server,
      server.scripts.engine.prepareDraft(
        (draft: any) => {
          motion.stageBeginSegment(target, draft, true)
        },
        { scriptId: 'engine:source-npc-pilot', line: 0 },
      ),
    )
    assert.equal(motion.snapshot().locomotion.mode, 'run')
    assert.equal(motion.snapshot().runRequested, true)
    assert.throws(
      () => server.createCheckpoint(),
      /CHECKPOINT|NPC|checkpoint/i,
      'an active segment cannot be omitted from Save',
    )
    assert.deepEqual(publicNpc(server).sourcePose, motion.sourcePose())
    mark('first-run:host-clock-and-frames')
    paused(server, false)
    let completed = false,
      advanced = 0,
      crossings = 0
    for (let frame = 0; frame < 96; frame++) {
      let result: any
      frameAtServerClock(server, frame === 0 ? 0 : 50, (draft: any) => {
        result = motion.stageFrame(draft)
      })
      assert.equal(
        result.status === 'advanced' || result.status === 'not-due',
        true,
        'source segment should remain clear',
      )
      if (result.status === 'advanced') advanced++
      crossings += result.crossings
      assert.deepEqual(publicNpc(server).sourcePose, motion.sourcePose())
      assert.deepEqual(
        [actor.visual.classes.current.rawId, [actor.base.offset.x, actor.base.offset.y]],
        [sourceWord, sourceOffset],
      )
      if (result.segmentCompleted) {
        completed = true
        break
      }
    }
    assert.deepEqual([completed, advanced > 0, crossings > 0], [true, true, true])
    assert.deepEqual(motion.snapshot().location, target)
    commit(
      server,
      server.scripts.engine.prepareDraft(
        (draft: any) => {
          motion.stageFinishSegment(draft)
        },
        { scriptId: 'engine:source-npc-pilot', line: 0 },
      ),
    )
    assert.deepEqual([motion.snapshot().locomotion.mode, motion.snapshot().locomotion.screenOffset], [null, [0, 0]])
    assert.deepEqual(publicNpc(server).location, target)
    assert.deepEqual(publicNpc(server).sourcePose, motion.sourcePose())
    paused(server, true)
    mark('first-run:centered-image')
    const idle = server.createCheckpoint(),
      saved = idle.originalNpcMotion
    assert.deepEqual(saved.actor.location, target)
    assert.deepEqual(saved.motion, motion.idleCheckpointSnapshot())
    assert.equal((await checkpoint(server, { id: 2, type: 'save', actorId: '0' }, 'same:save')).ok, true)
    const savedBytes = await fs.readFile(path.join(directory, 'checkpoint.json')),
      savedDocument = JSON.parse(savedBytes.toString('utf8'))
    assert.deepEqual(savedDocument.originalNpcMotion, saved)
    const stable = () => ({
      location: [server.npcMotionActor.base.location.x, server.npcMotionActor.base.location.y],
      pose: server.npcMotionOwner.sourcePose(),
      image: server.npcMotionOwner.idleCheckpointSnapshot(),
      epoch: Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]),
      scriptEpoch: server.scriptEpoch,
    })
    mark('forgery:physical-mismatch')
    const disagree = structuredClone(savedDocument)
    disagree.originalNpcMotion.actor.location[0]++
    assert.throws(() => server.validateCheckpoint(disagree), { code: 'CHECKPOINT_INVALID' })
    mark('forgery:PC-overlap')
    const overlap = structuredClone(savedDocument)
    overlap.originalNpcMotion.actor.location = [...overlap.actor.location]
    overlap.originalNpcMotion.motion.location = [...overlap.actor.location]
    assert.throws(() => server.validateCheckpoint(overlap), { code: 'CHECKPOINT_INVALID' })
    mark('forgery:accessor')
    let getterCalls = 0
    const accessor = structuredClone(savedDocument)
    Object.defineProperty(accessor.originalNpcMotion.actor, 'location', {
      get() {
        getterCalls++
        return target
      },
      enumerable: true,
      configurable: true,
    })
    assert.throws(() => server.validateCheckpoint(accessor), { code: 'CHECKPOINT_INVALID' })
    assert.equal(getterCalls, 0)
    mark('forgery:old-schema')
    const oldSchema = structuredClone(savedDocument)
    oldSchema.version = 53
    assert.throws(() => server.validateCheckpoint(oldSchema), { code: 'CHECKPOINT_INCOMPATIBLE' })
    moveNpc(server, start.location, 'same:moveback-before-fault')
    mark('same:late-fault-prepare')
    const beforeUndo = stable(),
      candidate = server.validateCheckpoint(savedDocument),
      actualReferences = candidate.objectReferences
    candidate.objectReferences = {
      ...actualReferences,
      apply() {
        actualReferences.apply()
        throw new Error('owned late checkpoint fault after genuine common Source apply')
      },
    }
    mark('same:late-fault-apply')
    assert.throws(() => server.applyCheckpoint(candidate), { code: 'CHECKPOINT_INVALID' })
    mark('same:late-fault-undone')
    assert.deepEqual(stable(), beforeUndo, 'late undo restores physical pose, word and both generation epochs')
    const oldEpoch = Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]),
      oldScriptEpoch = server.scriptEpoch
    assert.equal((await checkpoint(server, { id: 3, type: 'load', actorId: '0' }, 'same:load')).ok, true)
    assert.equal(Number(api.readAuthorityResourceRevision(server.resources).split('/')[0]), oldEpoch + 1)
    assert.equal(server.scriptEpoch, oldScriptEpoch + 1)
    mark('same:load-public-pose')
    assert.deepEqual(server.npcMotionOwner.idleCheckpointSnapshot(), saved.motion)
    assert.deepEqual(publicNpc(server).location, target)
    assert.deepEqual(publicNpc(server).sourcePose, server.npcMotionOwner.sourcePose())
    moveNpc(server, start.location, 'same:post-load-run')
    assert.deepEqual(await fs.readFile(path.join(directory, 'checkpoint.json')), savedBytes)
    return { savedBytes, saved, origin: [...start.location], target: [...target!] }
  })()
  const { savedBytes, saved, origin, target } = first
  mark('first:stop')
  await stop()
  mark('fresh:bootstrap')
  server = api.createAuthorityServer({
    dataPath,
    mapId: MAP,
    tickMs: 1000,
    checkpointPath: path.join(directory, 'checkpoint.json'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
  })
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  assert.equal(server.setPaused({ id: 1, type: 'pause', actorId: '0' }).ok, true)
  assert.equal((await checkpoint(server, { id: 2, type: 'load', actorId: '0' }, 'fresh:load')).ok, true)
  mark('fresh:load-public-pose')
  assert.deepEqual(server.npcMotionOwner.idleCheckpointSnapshot(), saved.motion)
  assert.deepEqual(publicNpc(server).location, target)
  assert.deepEqual(publicNpc(server).sourcePose, server.npcMotionOwner.sourcePose())
  moveNpc(server, origin, 'fresh:post-load-run')
  assert.deepEqual(await fs.readFile(path.join(directory, 'checkpoint.json')), savedBytes)
  for (const id of report.resourceActors.actorIds)
    assert.equal(
      server.scripts.snapshot().heartbeats.some((row: any) => row.objectId === id),
      false,
      'no heartbeat admitted by motor bootstrap',
    )
  assert.equal(server.scripts.engine.failure, null)
  await stop()
  await census()
  assert.deepEqual(errors, [])
})
export type {}
