// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data witness. Source assets remain private.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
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
test('actual PC dialogue facing owns queued53, reversible motion and canonical word, pause and production-clock completion', {
  skip: process.env.OPENARCANUM_SOURCE_PC_TURN !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide the private declared Native data and script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `
      export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';
      export {stageAuthorityOriginalAnimationClock,stepAuthorityOriginalAnimationEvent} from './server/authority/AuthorityOriginalSpellWorld';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-pc-dialogue-turn-tests.ts',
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
    pending = new Set<any>()
  const server = api.createAuthorityServer({
    dataPath: path.resolve(data),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    scriptManifestPath: path.resolve(scripts),
    soundDirectory: path.join(root, 'local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
    nativeCombat: {
      profile: 'declared-source-native-combat-v1',
      actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
    },
  })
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
      target = [...server.world.entityManager.entities.values()].find(
        (entity: any) =>
          entity.sourcePath === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      ),
      owners = api.readAuthorityServerNativeCombatOwners(server, world)
    assert.ok(target)
    const digest = () => sections(server.createCheckpoint()),
      pose = () => world.pcMotion.snapshot().locomotion.direction,
      cells = () =>
        world.sourceAttackExecutionView(owners.native).scheduler.cells.filter((cell: any) => cell.lane === 'pc-turn'),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      },
      prepareTurn = (draft: any) => world.requestNativeDialoguePlayerTurn(server, owners.native, pc, target, draft)
    let request: any
    const start = pose()
    publish(
      engine.prepareHostDraft((draft: any) => {
        request = prepareTurn(draft)
      }),
    )
    await job()
    assert.equal(request.nativeReturn, 1)
    assert.equal(request.status, 'registered')
    assert.equal(request.registered, true)
    assert.equal(cells().length, 1)
    assert.equal(pose(), start, 'request queues the original goal without replacing the current pose')
    const prefix = digest(),
      advance = (draft: any) => {
        api.stageAuthorityOriginalAnimationClock(world, 5, false, draft)
        api.stepAuthorityOriginalAnimationEvent(world, draft)
      }
    publish(
      engine.prepareHostDraft((draft: any) => {
        const blocked = prepareTurn(draft)
        assert.equal(blocked.status, 'blocked-by-main')
        assert.equal(blocked.nativeReturn, 1)
        assert.equal(blocked.registered, false)
      }),
    )
    await job()
    assert.deepEqual(digest(), prefix)
    const cancel = (draft: any) => {
      assert.equal(world.prepareNativeDialoguePlayerInterruption(server, owners.native, pc, draft), 1)
    }
    const cancelled = engine.prepareHostDraft(cancel)
    pending.add(cancelled)
    cancelled.commit()
    cancelled.rollback()
    pending.delete(cancelled)
    await job()
    assert.deepEqual(digest(), prefix)
    const cancelFault = engine.prepareHostDraft((draft: any) => {
      cancel(draft)
      draft.enlist({
        apply() {
          throw Error('owned PC turn cancellation failure')
        },
        rollback() {},
      })
    })
    pending.add(cancelFault)
    assert.throws(() => cancelFault.commit(), /owned PC turn cancellation failure/)
    pending.delete(cancelFault)
    await job()
    assert.deepEqual(digest(), prefix)
    const undo = engine.prepareHostDraft(advance)
    pending.add(undo)
    undo.commit()
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), prefix)
    const late = engine.prepareHostDraft((draft: any) => {
      advance(draft)
      draft.enlist({
        apply() {
          throw Error('owned PC turn late failure')
        },
        rollback() {},
      })
    })
    pending.add(late)
    assert.throws(() => late.commit(), /owned PC turn late failure/)
    pending.delete(late)
    await job()
    assert.deepEqual(digest(), prefix)
    publish(engine.prepareHostDraft(advance))
    await job()
    const first = pose()
    assert.equal(Math.min((first - start + 8) % 8, (start - first + 8) % 8), 1)
    const output = process.env.OPENARCANUM_SOURCE_PC_TURN_SAVE_PREFIX
    if (output)
      fs.writeFileSync(output + '-active.checkpoint.json', JSON.stringify(server.createCheckpoint(), null, 2) + '\n', {
        flag: 'wx',
      })
    const paused = digest()
    await server.advanceSimulationAsync(server.scriptTickAt + 250)
    await job()
    assert.deepEqual(digest(), paused)
    assert.equal((await server.setPausedAsync({ id: 2, type: 'resume' })).ok, true)
    await job()
    for (let i = 0; i < 8 && cells().length; i++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 50)
      await job()
    }
    assert.equal(cells().length, 0)
    assert.equal(pose(), request.direction)
    assert.equal(Boolean(server.worldFault), false)
    assert.equal((await server.setPausedAsync({ id: 3, type: 'pause' })).ok, true)
    await job()
    const atTarget = digest()
    publish(
      engine.prepareHostDraft((draft: any) => {
        const reached = prepareTurn(draft)
        assert.equal(reached.status, 'at-target')
        assert.equal(reached.nativeReturn, 1)
        assert.equal(reached.registered, false)
      }),
    )
    await job()
    assert.deepEqual(digest(), atTarget)
    if (output)
      fs.writeFileSync(
        output + '-completed.checkpoint.json',
        JSON.stringify(server.createCheckpoint(), null, 2) + '\n',
        { flag: 'wx' },
      )
    assert.equal(server.originalConversations.active, null)
    server.assertHealthyWorld()
    assert.equal(diagnostics.length, 0)
    t.diagnostic(
      JSON.stringify({
        start,
        first,
        target: request.direction,
        nativeReturn: request.nativeReturn,
        undoSections: Object.keys(prefix).length,
        lateFailureSections: Object.keys(prefix).length,
        pausedSections: Object.keys(paused).length,
        atTargetNoMutation: true,
        queuedWithoutPoseWrite: true,
      }),
    )
  } finally {
    for (const tx of pending) tx.rollback()
    try {
      await server.stop()
    } finally {
      console.error = originalError
    }
    assert.equal(server.world.entityManager.entities.size, 0)
    assert.equal(server.assetLoader.archives.length, 0)
    assert.equal(server.timer, null)
  }
})
