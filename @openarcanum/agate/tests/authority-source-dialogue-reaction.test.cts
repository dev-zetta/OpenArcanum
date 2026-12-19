// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in private original data; contains no retail dialogue or balance table.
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
test('actual William dialogue content preserves Aloof reaction, source injury and atomic read lifetime', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_REACTION !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide private declared Native data with original1329, name and racial-reaction content')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {createAuthorityServer} from './server/authority/AuthorityServer'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-dialogue-reaction-tests.ts',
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
  const server = mod.exports.createAuthorityServer({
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
      scope: 'Actual original content/reaction projection; no automatic conversation acceptance',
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
    const pc = server.player,
      social = server.originalSocial,
      engine = server.scripts.engine,
      definition = server.originalConversations.targets.get(targetId),
      digest = () => sections(server.createCheckpoint()),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      }
    assert.equal(definition?.entity?.base.prototype, 17190)
    assert.equal(definition.scriptId, 'arcanum:1329')
    assert.equal(definition.label, 'William Radcliffe')
    assert.equal(social.snapshot().flags.find((row: any) => row.id === targetId).npcFlags, 0x20002)
    const before = digest()
    assert.equal(Object.keys(before).length, 51)
    const read = (draft: any) => {
      const context = social.draft(pc, draft),
        facts = context.facts(targetId, 0),
        greeting = context.greeting(targetId)
      assert.equal(facts.reaction, 50)
      assert.equal(greeting.reaction, 50)
      assert.equal(greeting.npcRace, 4)
      assert.equal(greeting.pcRace, 0)
      assert.equal(greeting.npcName, 'William Radcliffe')
      assert.equal(social.readNativeAgendaReaction(targetId, draft), 50)
      assert.equal(social.readNativeAgendaStat(targetId, 4, draft), 7)
      assert.equal(social.readNativeAgendaStat(targetId, 19, draft), -150)
    }
    publish(engine.prepareHostDraft(read))
    await job()
    assert.deepEqual(digest(), before)
    report.readCommitSections = 51
    const undo = engine.prepareHostDraft(read)
    pending.add(undo)
    undo.commit()
    undo.rollback()
    pending.delete(undo)
    await job()
    assert.deepEqual(digest(), before)
    report.appliedUndoSections = 51
    const fault = engine.prepareHostDraft((draft: any) => {
      read(draft)
      draft.enlist({
        apply() {
          throw Error('owned Source social read late failure')
        },
        rollback() {},
      })
    })
    pending.add(fault)
    assert.throws(() => fault.commit(), /owned Source social read late failure/)
    pending.delete(fault)
    await job()
    assert.deepEqual(digest(), before)
    report.lateFailureSections = 51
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
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_REACTION_REPORT)
      fs.writeFileSync(
        process.env.OPENARCANUM_SOURCE_DIALOGUE_REACTION_REPORT,
        JSON.stringify(report, null, 2) + '\n',
        { flag: 'wx' },
      )
  }
})
