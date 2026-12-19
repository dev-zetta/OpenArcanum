// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data witness. No original assets are redistributed here.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
  targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const job = () => new Promise<void>(resolve => setImmediate(resolve))
function canonical(value: any): any {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [key, canonical(value[key])]),
    )
  return value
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
test('actual Source dialogue combat-exit uses server interest, loaded NPC focus, PC state and physical goals', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_COMBAT_EXIT !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS,
    sourceRoute = process.env.OPENARCANUM_SOURCE_DIALOGUE_COMBAT_EXIT_ROUTE === 'source'
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `
      export {createAuthorityServer,readAuthorityServerNativeCombatOwners,readAuthorityNativeDialogueVicinityServices,readAuthoritySourceDialogueVicinityServices} from './server/authority/AuthorityServer';
      export {canAuthoritySourceDialoguePlayerExitCombat,setAuthorityOriginalPcCombatMode,readAuthorityOriginalPcCombatMode,requestAuthorityOriginalSourcePcAttack,readAuthorityOriginalSourcePcAttackRequest} from './server/authority/AuthorityOriginalSpellWorld';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-dialogue-combat-exit-tests.ts',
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
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0].text, mod.filename)
  const api = mod.exports as any,
    diagnostics: string[] = [],
    originalError = console.error,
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
    report: any = {
      completed: false,
      sourceRoute,
      scope:
        '4B3D90 with approved server interest-region vicinity. Actual Native combat state supplies the fixture; Source eligibility receives no Native argument and grants no writer. Not retail TIG-window parity or complete567460 opening.',
    }
  console.error = (...args: any[]) => {
    diagnostics.push(args.map(String).join(' '))
    originalError(...args)
  }
  try {
    await server.loadWorld()
    await job()
    assert.equal((await server.setPausedAsync({ id: 1, type: 'pause' })).ok, true)
    await job()
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      target = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === targetId),
      owners = api.readAuthorityServerNativeCombatOwners(server, world),
      digest = () => sections(server.createCheckpoint()),
      evaluate = (draft: any) =>
        sourceRoute
          ? api.canAuthoritySourceDialoguePlayerExitCombat(world, server, pc, draft)
          : world.canNativeDialoguePlayerExitCombat(server, owners.native, pc, draft),
      interrupt = (draft: any) => world.prepareNativeDialoguePlayerInterruption(server, owners.native, pc, draft),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      }
    assert.ok(target)
    const before = digest(),
      sectionCount = Object.keys(before).length
    assert.equal(sectionCount, 54)
    publish(engine.prepareHostDraft((draft: any) => assert.equal(evaluate(draft), 1)))
    await job()
    assert.deepEqual(digest(), before)
    report.modeOffNoMutationSections = sectionCount
    let foreignReads = 0
    const foreign = new Proxy(Object.create(Object.getPrototypeOf(owners.native)), {
      get() {
        foreignReads++
        throw Error('foreign Native supplier')
      },
    })
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) => world.canNativeDialoguePlayerExitCombat(server, foreign, pc, draft)),
    )
    assert.equal(foreignReads, 0)
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        world.canNativeDialoguePlayerExitCombat(server, owners.native, target, draft),
      ),
    )
    report.foreignTupleRejectedBeforeSuppliers = true
    if (sourceRoute) {
      let reads = 0
      const foreign = new Proxy(
        {},
        {
          get() {
            reads++
            throw Error('foreign Source exit role')
          },
          getPrototypeOf() {
            reads++
            throw Error('foreign Source exit prototype')
          },
        },
      )
      for (const args of [
        [foreign, server, pc],
        [world, foreign, pc],
        [world, server, foreign],
      ])
        assert.throws(() =>
          engine.prepareHostDraft((draft: any) => api.canAuthoritySourceDialoguePlayerExitCombat(...args, draft)),
        )
      assert.equal(reads, 0)
      report.foreignSourceRolesRejected = true
    }
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true),
      ),
    )
    await job()
    const enabled = digest()
    const installedQueries = Object.getOwnPropertyDescriptor(server, 'staticReferenceQueries')!
    let queryGetterReads = 0
    Object.defineProperty(server, 'staticReferenceQueries', {
      configurable: true,
      get() {
        queryGetterReads++
        throw Error('foreign query getter')
      },
    })
    try {
      assert.throws(() =>
        engine.prepareHostDraft((draft: any) =>
          sourceRoute
            ? api.readAuthoritySourceDialogueVicinityServices(server, world, pc, draft, {})
            : api.readAuthorityNativeDialogueVicinityServices(server, world, owners.native, pc, draft),
        ),
      )
      assert.throws(() => engine.prepareHostDraft((draft: any) => evaluate(draft)))
      assert.equal(queryGetterReads, 0)
    } finally {
      Object.defineProperty(server, 'staticReferenceQueries', installedQueries)
    }
    await job()
    assert.deepEqual(digest(), enabled)
    report.unscopedAndAccessorServicesRejectedBeforeGetters = true
    const queries = server.staticReferenceQueries,
      queryPrefix = queries.diagnostics()
    for (let attempt = 0; attempt < 2; attempt++) {
      publish(engine.prepareHostDraft((draft: any) => assert.equal(evaluate(draft), 1)))
      await job()
      assert.deepEqual(digest(), enabled)
      const observation = world.nativeDialogueCombatExitObservation(server, owners.native)
      assert.equal(observation.profile, 'approved-interest-regions-v1')
      assert.ok(observation.nearby.length > 0)
      assert.deepEqual(
        observation.focusReads.map((row: any) => row.id),
        observation.nearby,
      )
      assert.equal(queries.diagnostics().activeQueries, queryPrefix.activeQueries)
      report.allowedVicinity = {
        nearby: observation.nearby,
        focusReads: observation.focusReads,
        checks: observation.checks,
        playerLocation: [pc.base.location.x, pc.base.location.y],
        declaredTargetLocation: [target.base.location.x, target.base.location.y],
      }
      if (sourceRoute) {
        publish(
          engine.prepareHostDraft((draft: any) =>
            assert.equal(world.canNativeDialoguePlayerExitCombat(server, owners.native, pc, draft), 1),
          ),
        )
        await job()
        assert.deepEqual(world.nativeDialogueCombatExitObservation(server, owners.native), observation)
        assert.deepEqual(digest(), enabled)
        report.nativeParityChecks = (report.nativeParityChecks ?? 0) + 1
      }
    }
    assert.equal(queries.diagnostics().queriesCreated, queryPrefix.queriesCreated + (sourceRoute ? 4 : 2))
    assert.equal(queries.diagnostics().queriesCleaned, queryPrefix.queriesCleaned + (sourceRoute ? 4 : 2))
    report.allowedVicinityNoMutationSections = sectionCount
    const vicinityUndo = engine.prepareHostDraft((draft: any) => assert.equal(evaluate(draft), 1))
    pending.add(vicinityUndo)
    vicinityUndo.commit()
    vicinityUndo.rollback()
    pending.delete(vicinityUndo)
    await job()
    assert.deepEqual(digest(), enabled)
    const vicinityFault = engine.prepareHostDraft((draft: any) => {
      assert.equal(evaluate(draft), 1)
      draft.enlist({
        apply() {
          throw Error('owned vicinity late failure')
        },
        rollback() {},
      })
    })
    pending.add(vicinityFault)
    assert.throws(() => vicinityFault.commit(), /owned vicinity late failure/)
    pending.delete(vicinityFault)
    await job()
    assert.deepEqual(digest(), enabled)
    assert.equal(queries.diagnostics().activeQueries, queryPrefix.activeQueries)
    report.vicinityUndoAndFailureSections = sectionCount
    const exit = (draft: any) => {
      assert.equal(evaluate(draft), 1)
      world.leavePcCombatMode(owners.native, draft)
    }
    const exitUndo = engine.prepareHostDraft(exit)
    pending.add(exitUndo)
    exitUndo.commit()
    assert.equal(api.readAuthorityOriginalPcCombatMode(world, pc).enabled, false)
    exitUndo.rollback()
    pending.delete(exitUndo)
    await job()
    assert.deepEqual(digest(), enabled)
    const exitFault = engine.prepareHostDraft((draft: any) => {
      exit(draft)
      draft.enlist({
        apply() {
          throw Error('owned allowed-exit late failure')
        },
        rollback() {},
      })
    })
    pending.add(exitFault)
    assert.throws(() => exitFault.commit(), /owned allowed-exit late failure/)
    pending.delete(exitFault)
    await job()
    assert.deepEqual(digest(), enabled)
    publish(engine.prepareHostDraft(exit))
    await job()
    assert.equal(api.readAuthorityOriginalPcCombatMode(world, pc).enabled, false)
    assert.equal(queries.diagnostics().activeQueries, queryPrefix.activeQueries)
    report.allowedCombatExit = { committed: true, undoSections: sectionCount, lateFailureSections: sectionCount }
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true),
      ),
    )
    await job()
    publish(engine.prepareHostDraft((draft: any) => assert.equal(interrupt(draft), 1)))
    await job()
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 1),
      ),
    )
    await job()
    assert.equal(api.readAuthorityOriginalSourcePcAttackRequest(world, pc).length, 1)
    const attack = digest()
    publish(engine.prepareHostDraft((draft: any) => assert.equal(evaluate(draft), 0)))
    await job()
    assert.deepEqual(digest(), attack)
    report.actualAttackGoalRefusalSections = sectionCount
    const late = engine.prepareHostDraft((draft: any) => {
      assert.equal(evaluate(draft), 0)
      draft.enlist({
        apply() {
          throw Error('owned combat-exit late failure')
        },
        rollback() {},
      })
    })
    pending.add(late)
    assert.throws(() => late.commit(), /owned combat-exit late failure/)
    pending.delete(late)
    await job()
    assert.deepEqual(digest(), attack)
    report.lateFailureSections = sectionCount
    const undo = engine.prepareHostDraft((draft: any) => assert.equal(evaluate(draft), 0))
    pending.add(undo)
    undo.commit()
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), attack)
    report.appliedUndoSections = sectionCount
    assert.equal(server.originalConversations.active, null)
    server.assertHealthyWorld()
    assert.equal(diagnostics.length, 0)
    report.noDialogueOpened = true
    report.completed = true
  } finally {
    for (const tx of pending) tx.rollback()
    await server.stop()
    console.error = originalError
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.timer, null)
    report.cleanTeardown = true
    report.diagnostics = diagnostics
    t.diagnostic(JSON.stringify(report))
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_DIALOGUE_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
