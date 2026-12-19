// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Source speech-facing prelude; no synthetic actor, position or word.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto'),
  Module = require('node:module') as typeof import('node:module')
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
  targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const job = () => new Promise<void>(resolve => setImmediate(resolve))
function canonical(value: any): any {
  return Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, canonical(value[key])]),
        )
      : value
}
function sections(image: any) {
  return Object.fromEntries(
    Object.keys(image)
      .filter(key => key !== 'savedAt')
      .sort()
      .map(key => [
        key,
        createHash('sha256')
          .update(JSON.stringify(canonical(image[key])))
          .digest('hex'),
      ]),
  )
}
test('actual William speech facing preserves native queue order, repeated-speech suppression and exact rollback', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';export {prepareAuthorityOriginalNativeDialogueSpeechFacing} from './server/authority/AuthorityOriginalSpellWorld';export {readAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid';export {originalSpellRotationBetween} from './server/authority/OriginalSpellGeometry';export {default as ActorAnimation} from './server/authority/AuthorityOriginalActorAnimation'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-dialogue-speech-tests.ts',
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  const api = mod.exports as any,
    server = api.createAuthorityServer({
      dataPath: path.resolve(data),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      scriptManifestPath: path.resolve(scripts),
      soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
    }),
    pending = new Set<any>(),
    diagnostics: string[] = [],
    oldError = console.error,
    report: any = {
      completed: false,
      scope: 'Actual live NPC physical speech prelude; no page, bubble, audio or rendered-facing acceptance',
    }
  console.error = (...args: any[]) => {
    diagnostics.push(args.map(String).join(' '))
    oldError(...args)
  }
  try {
    await server.loadWorld()
    await job()
    assert.equal((await server.setPausedAsync({ id: 1, type: 'pause' })).ok, true)
    await job()
    const checkpoint = process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_CHECKPOINT
    if (checkpoint) {
      const image = JSON.parse(fs.readFileSync(checkpoint, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restoredSections = 54
    }
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      target = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === targetId),
      owners = api.readAuthorityServerNativeCombatOwners(server, world),
      aid = world.sourceAttackCurrentAidOwner(),
      digest = () => sections(server.createCheckpoint()),
      word = () => api.readAuthorityOriginalCurrentAid(aid, target),
      turns = () =>
        world
          .sourceAttackExecutionView(owners.native)
          .scheduler.cells.filter((cell: any) => cell.lane === 'turn' && cell.subject === targetId),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      }
    assert.ok(target)
    const before = digest(),
      beforeWord = word()
    assert.equal(Object.keys(before).length, 54)
    let foreignReads = 0
    const prepare = (draft: any) =>
      api.prepareAuthorityOriginalNativeDialogueSpeechFacing(world, server, owners.native, target, pc, draft)
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_COMPLETED_RESTORE === '1') {
      assert.ok(checkpoint, 'completed-word verification requires a genuine saved world')
      const requested = api.originalSpellRotationBetween(
          { low: target.base.location.y, high: target.base.location.x },
          { low: pc.base.location.y, high: pc.base.location.x },
        ),
        npc = server.getSnapshot().npcs.find((row: any) => row.id === targetId)
      assert.equal(turns().length, 0)
      assert.equal((beforeWord >>> 11) & 7, requested)
      assert.ok(npc)
      assert.equal(npc.sourcePose, null)
      assert.equal(npc.sourceBody.profile, 'source-npc-body-v1')
      assert.equal(npc.sourceBody.currentAid, beforeWord)
      publish(engine.prepareHostDraft(prepare))
      await job()
      assert.deepEqual(digest(), before)
      report.completedWordRestored = true
      report.publicDirection = requested
      report.sameDirectionSpeechSections = 54
      report.completed = true
      return
    }
    const foreign = new Proxy(Object.create(Object.getPrototypeOf(owners.native)), {
      get() {
        foreignReads++
        throw Error('foreign Native supplier')
      },
    })
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.prepareAuthorityOriginalNativeDialogueSpeechFacing(world, server, foreign, target, pc, draft),
      ),
    )
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.prepareAuthorityOriginalNativeDialogueSpeechFacing(world, server, owners.native, pc, target, draft),
      ),
    )
    assert.equal(foreignReads, 0)
    await job()
    assert.deepEqual(digest(), before)
    report.foreignTupleRejectedBeforeSuppliers = true
    const undo = engine.prepareHostDraft(prepare)
    pending.add(undo)
    undo.commit()
    assert.equal(word(), beforeWord)
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), before)
    report.appliedUndoSections = 54
    const fault = engine.prepareHostDraft((draft: any) => {
      prepare(draft)
      draft.enlist({
        apply() {
          throw Error('owned speech facing late failure')
        },
        rollback() {},
      })
    })
    pending.add(fault)
    assert.throws(() => fault.commit(), /owned speech facing late failure/)
    pending.delete(fault)
    await job()
    assert.deepEqual(digest(), before)
    report.lateFailureSections = 54
    const shadows: [[object, string], ...[object, string][]] = [
        [world, 'prepareNativeDialogueSpeechFacing'],
        [api.ActorAnimation.prototype, 'hasHeader8ZeroGoal'],
        [api.ActorAnimation.prototype, 'interrupt'],
        [api.ActorAnimation.prototype, 'requestTurn'],
      ],
      descriptors = shadows.map(([owner, key]) => Object.getOwnPropertyDescriptor(owner, key))
    let shadowReads = 0
    try {
      for (const [owner, key] of shadows)
        Object.defineProperty(owner, key, {
          configurable: true,
          get() {
            shadowReads++
            throw Error('shadowed facing dispatcher')
          },
        })
      publish(engine.prepareHostDraft(prepare))
      await job()
      assert.equal(shadowReads, 0)
    } finally {
      shadows.forEach(([owner, key], index) => {
        const descriptor = descriptors[index]
        if (descriptor) Object.defineProperty(owner, key, descriptor)
        else Reflect.deleteProperty(owner, key)
      })
    }
    assert.equal(word(), beforeWord)
    assert.equal(turns().length, 1)
    report.capturedDispatchersIgnoreGetters = true
    report.queuedWithoutDirectWordReplacement = true
    const active = digest()
    publish(engine.prepareHostDraft(prepare))
    await job()
    assert.deepEqual(digest(), active)
    report.repeatedSpeechSections = 54
    const output = process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_SAVE_PREFIX
    if (output) {
      report.checkpoint = output + '-active.checkpoint.json'
      fs.writeFileSync(report.checkpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', { flag: 'wx' })
    }
    const paused = digest()
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    assert.deepEqual(digest(), paused)
    report.pausedSections = 54
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_RUN === '1') {
      const location = [target.base.location.x, target.base.location.y],
        offset = [target.base.offset.x, target.base.offset.y],
        initial = word(),
        requested = api.originalSpellRotationBetween(
          { low: location[1], high: location[0] },
          { low: pc.base.location.y, high: pc.base.location.x },
        ),
        directions = [(initial >>> 11) & 7]
      assert.notEqual(directions[0], requested)
      assert.equal((await server.setPausedAsync({ id: 2, type: 'resume' })).ok, true)
      await job()
      let frames = 0
      while (turns().length && frames < 40) {
        await server.advanceSimulationAsync(server.scriptTickAt + 25)
        await job()
        frames++
        server.assertHealthyWorld()
        const current = word(),
          direction = (current >>> 11) & 7
        assert.equal((current & ~0x3800) >>> 0, (initial & ~0x3800) >>> 0)
        assert.deepEqual([target.base.location.x, target.base.location.y], location)
        assert.deepEqual([target.base.offset.x, target.base.offset.y], offset)
        if (direction !== directions.at(-1)) {
          assert.ok([1, 7].includes((direction - directions.at(-1)! + 8) % 8))
          directions.push(direction)
        }
      }
      assert.equal(turns().length, 0)
      assert.equal((word() >>> 11) & 7, requested)
      assert.ok(directions.length > 1)
      assert.equal((await server.setPausedAsync({ id: 3, type: 'pause' })).ok, true)
      await job()
      report.normalFrames = frames
      report.frameMs = 25
      report.directions = directions
      report.completedNativeTurn = true
      if (output) {
        report.completedCheckpoint = output + '-completed.checkpoint.json'
        fs.writeFileSync(report.completedCheckpoint, JSON.stringify(server.createCheckpoint(), null, 2) + '\n', {
          flag: 'wx',
        })
      }
    }
    assert.equal(server.originalConversations.active, null)
    server.assertHealthyWorld()
    assert.equal(diagnostics.length, 0)
    report.completed = true
  } finally {
    for (const tx of pending) tx.rollback()
    await server.stop()
    console.error = oldError
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.timer, null)
    report.cleanTeardown = true
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_DIALOGUE_SPEECH_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
