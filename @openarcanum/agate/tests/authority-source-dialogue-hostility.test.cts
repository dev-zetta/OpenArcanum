// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual Source state. Owned branch tests are in original-npc-hostility.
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
test('actual Source hostility read retains ownership and exact state across commit, undo, failure and optional fresh restore', {
  skip: process.env.OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY !== '1',
  timeout: 240000,
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    data = process.env.OPENARCANUM_SOURCE_DIALOGUE_DATA,
    scripts = process.env.OPENARCANUM_SOURCE_DIALOGUE_SCRIPTS
  assert.ok(data && scripts, 'Provide private declared Native data and its exact script manifest')
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer';export {readAuthorityOriginalNativeDialogueHostility} from './server/authority/AuthorityOriginalSpellWorld'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'source-dialogue-hostility-tests.ts',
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
      scope: 'Actual current Source state; original far-distance eligibility, no full dialogue opening',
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
    const checkpoint = process.env.OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY_CHECKPOINT
    if (checkpoint) {
      const image = JSON.parse(fs.readFileSync(checkpoint, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(image))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(image))
      report.restoredSections = 51
      report.checkpoint = checkpoint
    }
    const world = server.sourceSpellWorld,
      pc = server.player,
      engine = server.scripts.engine,
      target = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === targetId),
      owners = api.readAuthorityServerNativeCombatOwners(server, world),
      digest = () => sections(server.createCheckpoint()),
      publish = (tx: any) => {
        pending.add(tx)
        tx.commit()
        tx.flushEffects()
        pending.delete(tx)
        assert.equal(tx.publicationErrors.length, 0)
      }
    assert.ok(target)
    report.distance = Math.max(
      Math.abs(pc.base.location.x - target.base.location.x),
      Math.abs(pc.base.location.y - target.base.location.y),
    )
    assert.ok(report.distance > 20, 'This witness deliberately records the actual far-distance branch only')
    const before = digest()
    assert.equal(Object.keys(before).length, 51)
    let foreignReads = 0
    const foreign = new Proxy(Object.create(Object.getPrototypeOf(owners.native)), {
      get() {
        foreignReads++
        throw Error('foreign Native supplier')
      },
    })
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.readAuthorityOriginalNativeDialogueHostility(world, server, foreign, target, pc, draft),
      ),
    )
    assert.throws(() =>
      engine.prepareHostDraft((draft: any) =>
        api.readAuthorityOriginalNativeDialogueHostility(world, server, owners.native, pc, target, draft),
      ),
    )
    assert.equal(foreignReads, 0)
    await job()
    assert.deepEqual(digest(), before)
    report.foreignTupleRejectedBeforeSuppliers = true
    const read = (draft: any) =>
      assert.equal(api.readAuthorityOriginalNativeDialogueHostility(world, server, owners.native, target, pc, draft), 0)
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
          throw Error('owned hostility late failure')
        },
        rollback() {},
      })
    })
    pending.add(fault)
    assert.throws(() => fault.commit(), /owned hostility late failure/)
    pending.delete(fault)
    await job()
    assert.deepEqual(digest(), before)
    report.lateFailureSections = 51
    const descriptor = Object.getOwnPropertyDescriptor(world, 'readNativeDialogueHostility')
    let reads = 0
    try {
      Object.defineProperty(world, 'readNativeDialogueHostility', {
        configurable: true,
        get() {
          reads++
          throw Error('shadowed public method')
        },
      })
      publish(engine.prepareHostDraft(read))
      await job()
      assert.equal(reads, 0)
    } finally {
      if (descriptor) Object.defineProperty(world, 'readNativeDialogueHostility', descriptor)
      else Reflect.deleteProperty(world, 'readNativeDialogueHostility')
    }
    assert.deepEqual(digest(), before)
    report.publicGetterIgnored = true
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
    if (process.env.OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY_REPORT)
      fs.writeFileSync(
        process.env.OPENARCANUM_SOURCE_DIALOGUE_HOSTILITY_REPORT,
        JSON.stringify(report, null, 2) + '\n',
        { flag: 'wx' },
      )
  }
})
