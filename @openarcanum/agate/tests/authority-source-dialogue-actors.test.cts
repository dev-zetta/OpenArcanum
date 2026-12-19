// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data witness; no Source actor, position or RNG is substituted.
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
test('actual Source actor preparation composes combat exit, interruption, facing and current concealment reads atomically', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_ACTORS !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';export {setAuthorityOriginalPcCombatMode,readAuthorityOriginalPcCombatMode,prepareAuthorityOriginalSourceDialogueActors} from './server/authority/AuthorityOriginalSpellWorld'`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-dialogue-actors-tests.ts',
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
    diagnostics: string[] = [],
    oldError = console.error,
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
      scope:
        'Joined567460 actor sequence on the actual unconcealed Source PC and William; not DLG/application or reached concealment-effect acceptance',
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
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      target = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === targetId),
      owners = api.readAuthorityServerNativeCombatOwners(server, world),
      digest = () => sections(server.createCheckpoint()),
      turns = () =>
        world.sourceAttackExecutionView(owners.native).scheduler.cells.filter((cell: any) => cell.lane === 'pc-turn'),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      }
    assert.ok(target)
    const initial = digest()
    let foreignReads = 0
    const foreign = new Proxy(Object.create(Object.getPrototypeOf(owners.native)), {
      get() {
        foreignReads++
        throw Error('foreign Native supplier')
      },
    })
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.prepareAuthorityOriginalSourceDialogueActors(world, server, foreign, pc, target, draft),
      ),
    )
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.prepareAuthorityOriginalSourceDialogueActors(world, server, owners.native, target, pc, draft),
      ),
    )
    assert.equal(foreignReads, 0)
    await job()
    assert.deepEqual(digest(), initial)
    report.foreignTupleRejectedBeforeSuppliers = true
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true),
      ),
    )
    await job()
    const enabled = digest(),
      direction = world.pcMotion.snapshot().locomotion.direction
    const prepare = (draft: any) => {
      assert.equal(world.prepareNativeDialogueAdmission(server, owners.native, target, pc, draft), 0)
      assert.equal(world.canNativeDialoguePlayerExitCombat(server, owners.native, pc, draft), 1)
      world.leavePcCombatMode(owners.native, draft)
      // The caller owns the intervening DLG/application lifetime; this witness
      // invokes only the native actor sequence and never manufactures a page.
      api.prepareAuthorityOriginalSourceDialogueActors(world, server, owners.native, pc, target, draft)
    }
    const undo = engine.prepareHostDraft(prepare)
    pending.add(undo)
    undo.commit()
    assert.equal(api.readAuthorityOriginalPcCombatMode(world, pc).enabled, false)
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), enabled)
    report.appliedUndoSections = 51
    const fault = engine.prepareHostDraft((draft: any) => {
      prepare(draft)
      draft.enlist({
        apply() {
          throw Error('owned actor preparation late failure')
        },
        rollback() {},
      })
    })
    pending.add(fault)
    assert.throws(() => fault.commit(), /owned actor preparation late failure/)
    pending.delete(fault)
    await job()
    assert.deepEqual(digest(), enabled)
    report.lateFailureSections = 51
    const methods = [
        'prepareNativeDialogueActors',
        'prepareNativeDialoguePlayerInterruption',
        'requestNativeDialoguePlayerTurn',
      ],
      descriptors = methods.map(key => Object.getOwnPropertyDescriptor(world, key))
    let shadowReads = 0
    try {
      for (const key of methods)
        Object.defineProperty(world, key, {
          configurable: true,
          get() {
            shadowReads++
            throw Error('replaced dialogue method')
          },
        })
      publish(engine.prepareHostDraft(prepare))
      await job()
      assert.equal(shadowReads, 0)
      report.publicMethodGettersIgnored = true
    } finally {
      methods.forEach((key, index) => {
        const descriptor = descriptors[index]
        if (descriptor) Object.defineProperty(world, key, descriptor)
        else Reflect.deleteProperty(world, key)
      })
    }
    assert.equal(api.readAuthorityOriginalPcCombatMode(world, pc).enabled, false)
    assert.equal(turns().length, 1)
    assert.equal(
      world.pcMotion.snapshot().locomotion.direction,
      direction,
      'facing remains queued; no direct pose replacement',
    )
    report.queuedFacing = true
    report.combatExitCommitted = true
    report.beforeDirection = direction
    const active = server.createCheckpoint()
    report.activeSections = Object.keys(sections(active)).length
    const output = process.env.OPENARCANUM_SOURCE_DIALOGUE_ACTORS_SAVE_PREFIX
    if (output) {
      report.checkpoint = output + '-active.checkpoint.json'
      fs.writeFileSync(report.checkpoint, JSON.stringify(active, null, 2) + '\n', { flag: 'wx' })
    }
    const paused = digest()
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    assert.deepEqual(digest(), paused)
    report.pausedSections = 51
    assert.equal(server.originalConversations.active, null)
    server.assertHealthyWorld()
    assert.equal(diagnostics.length, 0)
    report.noDialogueOpened = true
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
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_ACTORS_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_DIALOGUE_ACTORS_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
