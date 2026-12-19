// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data witness. No original assets are redistributed here.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const selected = process.env.OPENARCANUM_SOURCE_DIALOGUE_PLAYER === '1'
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const targetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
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
test('actual Native player dialogue interruption cancels idle and attack through their defining owners and reverses atomically', {
  skip: !selected,
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
      export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';
      export {setAuthorityOriginalPcCombatMode,requestAuthorityOriginalSourcePcAttack,readAuthorityOriginalSourcePcAttackRequest,cancelAuthorityOriginalSourcePcAttack} from './server/authority/AuthorityOriginalSpellWorld';
      export {readAuthorityResourceActor} from './server/authority/AuthorityResources';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-dialogue-player-tests.ts',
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
    originalError = console.error
  const server = api.createAuthorityServer({
    dataPath: path.resolve(data),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    scriptManifestPath: path.resolve(scripts),
    soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
  })
  const pending = new Set<any>(),
    report: any = { completed: false, scope: 'actual player424070(3,0,1), not complete567460 opening' }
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
      owners = api.readAuthorityServerNativeCombatOwners(server, world)
    assert.ok(target)
    const digest = () => sections(server.createCheckpoint()),
      interrupt = (draft: any) => world.prepareNativeDialoguePlayerInterruption(server, owners.native, pc, draft),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      },
      requests = () => api.readAuthorityOriginalSourcePcAttackRequest(world, pc),
      playerCells = () =>
        world
          .sourceAttackExecutionView(owners.native)
          .scheduler.cells.filter((cell: any) => cell.subject === pc.sourcePath),
      hp = () => [pc, target].map(actor => api.readAuthorityResourceActor(server.resources, actor).hitPoints)
    const before = digest(),
      initialHp = hp()
    assert.equal(Object.keys(before).length, 54)
    publish(engine.prepareHostDraft((draft: any) => assert.equal(interrupt(draft), 1)))
    await job()
    assert.deepEqual(digest(), before)
    report.idleReadNoMutation = true
    let foreignReads = 0
    const foreign = new Proxy(Object.create(Object.getPrototypeOf(owners.native)), {
      get() {
        foreignReads++
        throw Error('foreign Native supplier')
      },
    })
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        world.prepareNativeDialoguePlayerInterruption(server, foreign, pc, draft),
      ),
    )
    assert.equal(foreignReads, 0)
    report.foreignNativeRejectedBeforeSuppliers = true
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        world.prepareNativeDialoguePlayerInterruption(server, owners.native, target, draft),
      ),
    )
    const reversible = async (name: string) => {
      const prefix = digest(),
        tx = engine.prepareHostDraft((draft: any) => assert.equal(interrupt(draft), 1))
      pending.add(tx)
      tx.commit()
      tx.rollback()
      pending.delete(tx)
      await job()
      assert.deepEqual(digest(), prefix)
      const late = engine.prepareHostDraft((draft: any) => {
        assert.equal(interrupt(draft), 1)
        draft.enlist({
          apply() {
            throw Error('owned dialogue player late failure')
          },
          rollback() {},
        })
      })
      pending.add(late)
      assert.throws(() => late.commit(), /owned dialogue player late failure/)
      pending.delete(late)
      await job()
      assert.deepEqual(digest(), prefix)
      report[name] = {
        appliedUndoSections: Object.keys(prefix).length,
        lateFailureSections: Object.keys(prefix).length,
      }
    }
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, true, draft), true),
      ),
    )
    await job()
    assert.equal(
      playerCells().some((cell: any) => cell.lane === 'fidget'),
      true,
    )
    await reversible('fidget')
    publish(engine.prepareHostDraft((draft: any) => assert.equal(interrupt(draft), 1)))
    await job()
    assert.equal(
      playerCells().some((cell: any) => cell.lane === 'fidget'),
      false,
    )
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 1),
      ),
    )
    await job()
    assert.equal(requests().length, 1)
    await reversible('attack')
    publish(engine.prepareHostDraft((draft: any) => assert.equal(interrupt(draft), 1)))
    await job()
    assert.equal(requests().length, 0)
    // Retain the ordinary Cancel command's type-specific arbitration after
    // sharing its defining cleanup interpreter with dialogue priority3.
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.requestAuthorityOriginalSourcePcAttack(world, pc, target, -1, draft), 1),
      ),
    )
    await job()
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.cancelAuthorityOriginalSourcePcAttack(world, pc, draft), 1),
      ),
    )
    await job()
    assert.equal(requests().length, 0)
    report.ordinaryCancelRegression = true
    publish(
      engine.prepareHostDraft((draft: any) =>
        assert.equal(api.setAuthorityOriginalPcCombatMode(world, pc, false, draft), true),
      ),
    )
    await job()
    assert.deepEqual(hp(), initialHp)
    assert.equal(server.originalConversations.active, null)
    server.assertHealthyWorld()
    assert.equal(diagnostics.length, 0)
    report.noDialogueOpened = true
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_CHECKPOINT)
      fs.writeFileSync(
        process.env.OPENARCANUM_SOURCE_DIALOGUE_CHECKPOINT,
        JSON.stringify(server.createCheckpoint(), null, 2) + '\n',
        { flag: 'wx' },
      )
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
